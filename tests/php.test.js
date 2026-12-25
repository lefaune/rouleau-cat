import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { hash } from '../src/orphee/core.js';

const php = spawnSync('php', ['-v']);
const skip = php.status !== 0 && 'php is not installed';

// The server picks the album: its hash must give the same number as the JS twin, or "album du jour" would differ.
test('PHP orphee_hash equals the JS hash', { skip }, () => {
  const seeds = ['2026-12-25#0', '2026-12-25#7', 'é-ß-日本', 'a'];
  const code = `require 'public/api/_orphee.php'; echo json_encode(array_map('orphee_hash', json_decode($argv[1])));`;
  const out = spawnSync('php', ['-r', code, JSON.stringify(seeds)], { encoding: 'utf8' });
  assert.equal(out.status, 0, out.stderr);
  assert.deepEqual(JSON.parse(out.stdout), seeds.map(hash));
});
