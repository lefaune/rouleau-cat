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

/** Service cat printers advertise. The one that prints is normally 0xAE30, but some units expose this one instead. */
const CAT_ADVERTISED = 0xaf30;
/** Services of other thermal printers: we cannot print on them, only name them in the error message. */
const OTHER_SERVICES = [0xae00, 0xae3a, 0x18f0, 0xffe0, 0xfff0, '49535343-fe7d-4ae5-8fa9-9fafd205e455', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2'];
const CONNECT_TRIES = 3;
const STEP_TIMEOUT_MS = 12_000;
const CHUNK = 128;
const CHUNK_DELAY = 20;
/** The printer asked to wait and never asked to go on: give up after this long. */
const STALL_MS = 30_000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Windows can leave a GATT call pending for ever when the printer is out of reach. */
const inTime = (promise, what) => {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`délai dépassé (${what})`)), STEP_TIMEOUT_MS);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
};

const FAMILIES = {
  cat: {
    services: [0xae30, CAT_ADVERTISED],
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
    services: [0xff00],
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

/** Same as BluetoothUUID.getService: 16-bit number → full UUID. */
const fullUuid = (id) => (typeof id === 'number' ? `0000${id.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb` : id);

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
  #printing = false;
  #listening = new WeakSet();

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
    if (!this.device) this.device = await this.#choose(showAll);

    // The first attempts often fail on Windows, while the printer wakes up.
    let failure;
    for (let i = 0; i < CONNECT_TRIES; i++) {
      if (i) await sleep(600 * i);
      try {
        await this.#open();
        this.dispatchEvent(new Event('connected'));
        return this;
      } catch (err) {
        failure = err;
        console.warn('[miaouleau] connection attempt failed', err);
        this.writeChar = null;
        this.device.gatt.disconnect();
        if (err.unsupported) break;
      }
    }
    const { name } = this;
    this.device = null; // the next click shows the list again
    if (failure.unsupported) throw failure;
    throw new Error(`Connexion à « ${name} » impossible. Éteignez puis rallumez l'imprimante, fermez son application mobile, et réessayez. (${failure.message})`);
  }

  async #choose(showAll) {
    const printing = Object.values(FAMILIES).flatMap((f) => f.services);
    const optionalServices = [...printing, ...OTHER_SERVICES];
    let device;
    try {
      device = await navigator.bluetooth.requestDevice(
        showAll
          ? { acceptAllDevices: true, optionalServices }
          : {
              filters: [...[...CAT_NAMES, 'T02'].map((namePrefix) => ({ namePrefix })), ...printing.map((s) => ({ services: [s] }))],
              optionalServices,
            },
      );
    } catch (err) {
      // "No adapter" and "list closed" are the same NotFoundError: tell them apart.
      if (err?.name === 'NotFoundError' && !(await navigator.bluetooth.getAvailability?.().catch(() => true) ?? true)) {
        throw new Error('Le Bluetooth de cet ordinateur est absent ou désactivé');
      }
      throw err;
    }
    device.addEventListener('gattserverdisconnected', () => {
      const wasReady = Boolean(this.writeChar);
      this.writeChar = null;
      // While connecting or printing, the error that follows says more than "disconnected".
      if (wasReady && !this.#printing) this.dispatchEvent(new Event('disconnected'));
    });
    return device;
  }

  async #open() {
    const { gatt } = this.device;
    await inTime(gatt.connect(), 'connexion');
    this.paused = false;
    const found = await inTime(gatt.getPrimaryServices(), 'lecture des services').catch((err) => {
      if (err?.name === 'NotFoundError') return [];
      throw err;
    });
    let service;
    for (const family of Object.values(FAMILIES)) {
      service = family.services.map((id) => found.find((s) => s.uuid === fullUuid(id))).find(Boolean);
      if (!service) continue;
      this.family = family;
      break;
    }
    if (!service) {
      const seen = found.map((s) => s.uuid.replace(/^0000(....)-0000-1000-8000-00805f9b34fb$/, '$1')).join(', ') || 'aucun';
      throw Object.assign(new Error(`« ${this.name} » n'utilise pas un protocole d'impression connu (services trouvés : ${seen})`), { unsupported: true });
    }

    const write = await inTime(service.getCharacteristic(this.family.write), "canal d'écriture");
    try {
      const notify = await service.getCharacteristic(this.family.notify);
      if (!this.#listening.has(notify)) {
        this.#listening.add(notify);
        notify.addEventListener('characteristicvaluechanged', ({ target: { value: v } }) =>
          this.family.onNotify(this, new Uint8Array(v.buffer, v.byteOffset, v.byteLength)),
        );
      }
      await inTime(notify.startNotifications(), 'notifications');
    } catch (err) {
      // Without notifications we still print, only blind to the printer's state.
      console.warn('[miaouleau] no notifications', err);
    }
    if (!gatt.connected) throw new Error("l'imprimante a coupé la connexion");
    this.writeChar = write;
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
   * @param {{ density?: number, darkness?: number, extraFeed?: number, showAll?: boolean, onProgress?: (ratio: number) => void }} [o]
   */
  async print(bitmap, { density = 2, darkness, extraFeed = 0, showAll = false, onProgress } = {}) {
    if (!this.connected) await this.connect({ showAll });
    this.#printing = true;
    try {
      this.fault = null;
      for (const q of this.family.queries) {
        await this.#write(q);
        await sleep(250);
      }
      if (this.fault) throw new Error(this.fault);

      const job = this.family.job(bitmap, { density, darkness, extraFeed, name: this.name });
      for (let off = 0; off < job.length; off += CHUNK) {
        await this.#waitWhilePaused();
        await this.#write(job.subarray(off, off + CHUNK));
        await sleep(CHUNK_DELAY);
        onProgress?.(Math.min(1, (off + CHUNK) / job.length));
        if (this.fault) throw new Error(this.fault);
      }
    } finally {
      this.#printing = false;
    }
  }

  /** Disconnect and forget the device, so that the next print asks again. */
  forget() {
    this.device?.gatt?.disconnect();
    this.device = null;
  }
}
