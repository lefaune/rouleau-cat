import assert from 'node:assert/strict';
import test from 'node:test';
import { ARTISTS, CATEGORIES, draw } from '../src/modules/tirage-data.js';
import { PHASE_LABELS, moonPhase } from '../src/services/moon.js';
import { dayNumber, firstThatLoads, pickDaily, sentences, summary, thumbAt, tidy } from '../src/services/wiki.js';

test('tidy: drops parentheses and footnote marks', () => {
  assert.equal(tidy('Le mujina (en japonais : 貉) est un blaireau [1] rusé .'), 'Le mujina est un blaireau rusé.');
});

test('sentences: whole sentences, abbreviations do not split', () => {
  const text = 'Peint vers 1500 av. J.-C. par un maître. Il mesure 2 m. Il est célèbre ! Il est ailleurs.';
  assert.equal(sentences(text, 1, 500), 'Peint vers 1500 av. J.-C. par un maître.');
  assert.equal(sentences(text, 2, 500), 'Peint vers 1500 av. J.-C. par un maître. Il mesure 2 m.');
});

test('sentences: keeps at least the first sentence even when it is long', () => {
  const long = 'Mot '.repeat(100).trim() + '. Court.';
  assert.ok(sentences(long, 2, 50).endsWith('Mot.'));
});

test('thumbAt: swaps the width', () => {
  assert.equal(thumbAt('https://upload.wikimedia.org/x/thumb/a/ab/F.jpg/320px-F.jpg', 500), 'https://upload.wikimedia.org/x/thumb/a/ab/F.jpg/500px-F.jpg');
});

test('pickDaily: stable within a day, moves with the date and the shift, always in range', () => {
  const list = ['a', 'b', 'c'];
  const d = new Date(2026, 11, 25, 8);
  assert.equal(pickDaily(list, d), pickDaily(list, new Date(2026, 11, 25, 23, 59)));
  assert.equal(dayNumber(new Date(2026, 11, 26)) - dayNumber(d), 1);
  assert.equal(pickDaily(list, d, 1), (pickDaily(list, d) + 1) % 3);
  assert.ok(pickDaily(list, d, -7) >= 0);
});

test('summary: maps the REST payload, rejects missing pages and disambiguations', async () => {
  const ok = async () => ({ ok: true, json: async () => ({ title: 'T', extract: 'E.', thumbnail: { source: 'https://u/thumb/a/F.jpg/320px-F.jpg' } }) });
  assert.deepEqual(await summary('Un titre', { fetcher: ok }), { title: 'T', extract: 'E.', image: 'https://u/thumb/a/F.jpg/500px-F.jpg' });
  await assert.rejects(summary('x', { fetcher: async () => ({ ok: false }) }));
  await assert.rejects(summary('x', { fetcher: async () => ({ ok: true, json: async () => ({ type: 'disambiguation', extract: 'x' }) }) }));
});

test('firstThatLoads: skips failures and wraps around the list', async () => {
  const got = await firstThatLoads(['a', 'b', 'c'], 2, async (e) => (e === 'b' ? 'ok' : e === 'c' ? Promise.reject(new Error('no')) : null));
  assert.deepEqual(got, { entry: 'b', data: 'ok' });
  assert.equal(await firstThatLoads(['a'], 0, async () => null), null);
});

test('tirage guardrails hold over many seeds', () => {
  const crowded = new Set(ARTISTS.filter((a) => a.tags.includes('crowded')).map((a) => a.name));
  const fantastic = new Set(ARTISTS.filter((a) => a.tags.includes('fantastic')).map((a) => a.name));
  for (let seed = 1; seed <= 2000; seed++) {
    for (const category of ['random', ...CATEGORIES.map((c) => c.id)]) {
      const d = draw(seed, { category });
      assert.ok(d.artists.length >= 2 && d.artists.length <= 3);
      assert.equal(new Set(d.artists).size, d.artists.length);
      assert.ok(d.artists.filter((a) => fantastic.has(a)).length <= 1);
      if (d.category.minimal) {
        assert.equal(d.artists.length, 2);
        assert.ok(!d.artists.some((a) => crowded.has(a)));
      }
      if (category !== 'random') assert.equal(d.category.id, category);
      assert.ok(d.prompt.includes('--ar 16:9 --v 9 --no '));
      assert.ok(d.prompt.length < 600);
    }
  }
});

test('tirage: same seed, same draw; different seeds vary', () => {
  assert.equal(draw(42).prompt, draw(42).prompt);
  assert.ok(new Set(Array.from({ length: 50 }, (_, i) => draw(i).prompt)).size > 40);
  assert.ok(draw(7, { ratio: '9:16', version: '8' }).prompt.includes('--ar 9:16 --v 8'));
});

test('moonPhase: computes known new/full moons and valid labels', () => {
  const newMoon = moonPhase(new Date(2000, 0, 6));
  assert.equal(newMoon.label, 'Nouvelle lune');
  assert.ok(newMoon.illumination <= 3);

  const fullMoon = moonPhase(new Date(2000, 0, 21));
  assert.equal(fullMoon.label, 'Pleine lune');
  assert.ok(fullMoon.illumination >= 97);

  for (let day = 1; day <= 30; day++) {
    const m = moonPhase(new Date(2026, 11, day));
    assert.ok(PHASE_LABELS.includes(m.label));
    assert.ok(m.illumination >= 0 && m.illumination <= 100);
    assert.ok(m.phase >= 0 && m.phase < 1);
  }
});
