import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCatJob, crc8, frame, parseCatNotification } from '../src/print/cat.js';

const bitmap = (height, dots = []) => {
  const data = new Uint8Array(384 * height);
  for (const [x, y] of dots) data[y * 384 + x] = 1;
  return { width: 384, height, data };
};

/** Split a job back into frames, checking lengths, checksums and terminators. */
function parse(job) {
  const out = [];
  for (let i = 0; i < job.length; ) {
    assert.equal(job[i], 0x51);
    assert.equal(job[i + 1], 0x78);
    const n = job[i + 4] | (job[i + 5] << 8);
    const payload = [...job.subarray(i + 6, i + 6 + n)];
    assert.equal(job[i + 6 + n], crc8(payload));
    assert.equal(job[i + 7 + n], 0xff);
    out.push({ cmd: job[i + 2], payload });
    i += 8 + n;
  }
  return out;
}

test('frames match bytes captured from real printers', () => {
  assert.deepEqual(frame(0xa3, [0]), [0x51, 0x78, 0xa3, 0, 1, 0, 0, 0, 0xff]);
  assert.equal(crc8([0x10]), 0x70); // "buffer full" frame ends with 10 70 FF
});

test('MX06 job: LSB-first rows between the lattice frames, fed with blank rows', () => {
  const frames = parse(buildCatJob(bitmap(2, [[0, 0], [383, 1]]), { extraFeed: 40, name: 'MX06-1234' }));
  const start = frames.findIndex((f) => f.cmd === 0xa6);
  const end = frames.findLastIndex((f) => f.cmd === 0xa6);
  assert.equal(end - start, 3);
  assert.equal(frames[start + 1].payload[0], 0x01);
  assert.equal(frames[start + 2].payload[47], 0x80);
  assert.equal(frames.filter((f) => f.cmd === 0xa1).length, 0);
  assert.equal(frames.slice(end).filter((f) => f.cmd === 0xa2).length, 140);
});

test('darkness sets the heating energy, up to the maximum', () => {
  const energy = (darkness) => {
    const [lo, hi] = parse(buildCatJob(bitmap(1), { darkness })).find((f) => f.cmd === 0xaf).payload;
    return lo | (hi << 8);
  };
  assert.ok(energy(undefined) > 0x6000);
  assert.equal(energy(10), 0xffff);
  assert.equal(energy(99), 0xffff);
  assert.ok(energy(1) < energy(5));
});

test('other models use the feed command', () => {
  const frames = parse(buildCatJob(bitmap(1), { extraFeed: 200, name: 'GB01' }));
  assert.deepEqual(frames.find((f) => f.cmd === 0xa1).payload, [300 & 0xff, 1]);
});

test('notifications: flow control and faults', () => {
  assert.deepEqual(parseCatNotification(Uint8Array.from([0x51, 0x78, 0xae, 1, 1, 0, 0x10, 0x70, 0xff])), { paused: true });
  assert.deepEqual(parseCatNotification(Uint8Array.from([0x51, 0x78, 0xae, 1, 1, 0, 0, 0, 0xff])), { paused: false });
  assert.match(parseCatNotification(Uint8Array.from([0x51, 0x78, 0xa3, 1, 1, 0, 1, 7, 0xff])).error, /papier/);
  assert.equal(parseCatNotification(Uint8Array.from([1, 2])), null);
});
