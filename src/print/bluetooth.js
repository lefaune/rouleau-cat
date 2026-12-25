/**
 * Direct printing over Web Bluetooth (Chrome / Edge / Opera only).
 *
 * Two families, recognised by the GATT service found once connected:
 *   cat printers (MX06…)  service 0xAE30 · write 0xAE01 · notify 0xAE02  → `cat.js`
 *   Phomemo T02           service 0xFF00 · write 0xFF02 · notify 0xFF03  → `raster.js`
 *
 * ⚠️ A BLE peripheral accepts one central at a time: a phone app (or the macOS
 * bridge) holding the printer hides it from the browser.
 */
import { CAT_NAMES, buildCatJob, frame, parseCatNotification } from './cat.js';
import { buildJob } from './raster.js';

/** Service cat printers advertise; the one that prints is 0xAE30. */
const CAT_ADVERTISED = 0xaf30;
const CHUNK = 128;
const CHUNK_DELAY = 20;
/** The printer asked to wait and never asked to go on: give up after this long. */
const STALL_MS = 30_000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const FAMILIES = {
  cat: {
    service: 0xae30,
    write: 0xae01,
    notify: 0xae02,
    queries: [Uint8Array.from(frame(0xa3, [0]))],
    job: buildCatJob,
    onNotify(p, bytes) {
      const msg = parseCatNotification(bytes);
      if (!msg) return;
      if ('paused' in msg) p.paused = msg.paused;
      else {
        p.fault = msg.error;
        p.lowBattery = msg.lowBattery;
      }
    },
  },
  t02: {
    service: 0xff00,
    write: 0xff02,
    notify: 0xff03,
    queries: [Uint8Array.from([0x1f, 0x11, 0x11]), Uint8Array.from([0x1f, 0x11, 0x08])], // paper, battery
    job: buildJob,
    onNotify(p, bytes) {
      if (bytes[0] !== 0x1a || bytes.length < 3) return;
      if (bytes[1] === 0x06) p.fault = bytes[2] === 0x88 ? 'Plus de papier dans la T02' : null;
      if (bytes[1] === 0x04) p.battery = { 0xa4: 0, 0xa3: 3, 0xa2: 5, 0xa1: 10 }[bytes[2]] ?? bytes[2];
    },
  },
};

export const isBluetoothAvailable = () => typeof navigator !== 'undefined' && 'bluetooth' in navigator;

/** One printer connection, reused between prints. */
export class BlePrinter extends EventTarget {
  device = null;
  family = null;
  writeChar = null;
  battery = null; // percent, T02 only
  lowBattery = false;
  fault = null; // message to show, or null
  paused = false;

  get connected() {
    return Boolean(this.device?.gatt?.connected && this.writeChar);
  }

  get name() {
    return this.device?.name ?? 'imprimante';
  }

  /**
   * Must be called from a user gesture (click).
   * @param {{ showAll?: boolean }} [o] showAll: list every Bluetooth device, for a printer with an unknown name
   */
  async connect({ showAll = false } = {}) {
    if (!isBluetoothAvailable()) throw new Error('Web Bluetooth indisponible dans ce navigateur');
    if (!this.device) {
      const optionalServices = Object.values(FAMILIES).map((f) => f.service);
      const device = await navigator.bluetooth.requestDevice(
        showAll
          ? { acceptAllDevices: true, optionalServices }
          : {
              filters: [
                ...[...CAT_NAMES, 'T02'].map((namePrefix) => ({ namePrefix })),
                ...[CAT_ADVERTISED, ...optionalServices].map((s) => ({ services: [s] })),
              ],
              optionalServices,
            },
      );
      device.addEventListener('gattserverdisconnected', () => {
        this.writeChar = null;
        this.dispatchEvent(new Event('disconnected'));
      });
      this.device = device;
    }
    if (!this.device.gatt.connected) await this.device.gatt.connect();
    this.paused = false;

    let service;
    for (const family of Object.values(FAMILIES)) {
      try {
        service = await this.device.gatt.getPrimaryService(family.service);
        this.family = family;
        break;
      } catch (err) {
        if (err?.name !== 'NotFoundError') throw err;
      }
    }
    if (!service) {
      const { name } = this;
      this.device.gatt.disconnect();
      this.device = null; // let the next click pick another device
      throw new Error(`« ${name} » n'utilise pas un protocole d'impression connu`);
    }

    try {
      const notify = await service.getCharacteristic(this.family.notify);
      notify.addEventListener('characteristicvaluechanged', ({ target: { value: v } }) =>
        this.family.onNotify(this, new Uint8Array(v.buffer, v.byteOffset, v.byteLength)),
      );
      await notify.startNotifications();
    } catch {
      // Without notifications we still print, only blind to the printer's state.
    }
    this.writeChar = await service.getCharacteristic(this.family.write);
    this.dispatchEvent(new Event('connected'));
    return this;
  }

  async #write(bytes) {
    if (!this.writeChar) throw new Error("L'imprimante s'est déconnectée");
    if (this.writeChar.properties.writeWithoutResponse) await this.writeChar.writeValueWithoutResponse(bytes);
    else await this.writeChar.writeValueWithResponse(bytes);
  }

  async #waitWhilePaused() {
    const since = Date.now();
    while (this.paused) {
      if (this.fault) throw new Error(this.fault);
      if (!this.writeChar) throw new Error("L'imprimante s'est déconnectée");
      if (Date.now() - since > STALL_MS) {
        this.paused = false;
        throw new Error("L'imprimante ne répond plus : éteignez-la puis rallumez-la");
      }
      await sleep(50);
    }
  }

  /**
   * Print a Bitmap.
   * @param {import('../engine/bitmap.js').Bitmap} bitmap
   * @param {{ density?: number, extraFeed?: number, showAll?: boolean, onProgress?: (ratio: number) => void }} [o]
   */
  async print(bitmap, { density = 2, extraFeed = 0, showAll = false, onProgress } = {}) {
    if (!this.connected) await this.connect({ showAll });
    this.fault = null;
    for (const q of this.family.queries) {
      await this.#write(q);
      await sleep(250);
    }
    if (this.fault) throw new Error(this.fault);

    const job = this.family.job(bitmap, { density, extraFeed, name: this.name });
    for (let off = 0; off < job.length; off += CHUNK) {
      await this.#waitWhilePaused();
      await this.#write(job.subarray(off, off + CHUNK));
      await sleep(CHUNK_DELAY);
      onProgress?.(Math.min(1, (off + CHUNK) / job.length));
      if (this.fault) throw new Error(this.fault);
    }
  }

  /** Disconnect and forget the device, so that the next print asks again. */
  forget() {
    this.device?.gatt?.disconnect();
    this.device = null;
  }
}
