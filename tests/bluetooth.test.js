import assert from 'node:assert/strict';
import test from 'node:test';
import { BlePrinter } from '../src/print/bluetooth.js';

const uuid = (n) => `0000${n.toString(16)}-0000-1000-8000-00805f9b34fb`;
const notFound = () => Object.assign(new Error('nothing'), { name: 'NotFoundError' });

/** Fake Web Bluetooth with one device. `failures` = connection attempts that fail first. */
function fake({ services, failures = 0, available = true, cancel = false }) {
  const log = { requests: [], connects: 0, written: 0 };
  const device = new EventTarget();
  device.name = 'MX06';
  const char = () => Object.assign(new EventTarget(), {
    properties: { writeWithoutResponse: true },
    startNotifications: async () => {},
    writeValueWithoutResponse: async (b) => void (log.written += b.length),
  });
  device.gatt = {
    connected: false,
    async connect() {
      log.connects++;
      if (log.connects <= failures) throw new Error('Connection attempt failed.');
      this.connected = true;
    },
    disconnect() {
      if (!this.connected) return;
      this.connected = false;
      device.dispatchEvent(new Event('gattserverdisconnected'));
    },
    async getPrimaryServices() {
      if (!services.length) throw notFound();
      return services.map((s) => ({ uuid: uuid(s), getCharacteristic: async () => char() }));
    },
  };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      bluetooth: {
        getAvailability: async () => available,
        requestDevice: async (o) => {
          log.requests.push(o);
          if (cancel || !available) throw notFound();
          return device;
        },
      },
    },
  });
  return log;
}

const ticket = { width: 384, height: 1, data: new Uint8Array(384) };

test('retries a failed connection, then prints', async () => {
  const log = fake({ services: [0xae30], failures: 2 });
  await new BlePrinter().print(ticket);
  assert.equal(log.connects, 3);
  assert.ok(log.written > 48);
});

test('units exposing AF30 are cat printers, also when every device is listed', async () => {
  const log = fake({ services: [0xaf30] });
  await new BlePrinter().connect({ showAll: true });
  assert.equal(log.requests[0].acceptAllDevices, true);
  for (const s of [0xae30, 0xaf30, 0xff00]) assert.ok(log.requests[0].optionalServices.includes(s));
});

test('an unknown device is named with its services, forgotten, and no "disconnected" hides the message', async () => {
  const log = fake({ services: [0x18f0] });
  const printer = new BlePrinter();
  let events = 0;
  printer.addEventListener('disconnected', () => events++);
  await assert.rejects(printer.connect(), /MX06.*18f0/);
  await assert.rejects(printer.connect());
  assert.equal(log.requests.length, 2);
  assert.equal(events, 0);
});

test('a printer that stays unreachable is forgotten too', async () => {
  const log = fake({ services: [0xae30], failures: 99 });
  const printer = new BlePrinter();
  await assert.rejects(printer.connect(), /Connexion à « MX06 » impossible/);
  assert.equal(printer.device, null);
  assert.equal(log.connects, 3);
});

test('Bluetooth off and closed list are told apart', async () => {
  fake({ services: [], available: false });
  await assert.rejects(new BlePrinter().connect(), /désactivé/);
  fake({ services: [], cancel: true });
  await assert.rejects(new BlePrinter().connect(), { name: 'NotFoundError' });
});
