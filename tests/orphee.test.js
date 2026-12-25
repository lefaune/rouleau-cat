import assert from 'node:assert/strict';
import test from 'node:test';
import { OrpheeError, albumUrl, fetchPick, isCoverUrl, pickAlbum, usable } from '../src/orphee/core.js';

const albums = Array.from({ length: 50 }, (_, i) => ({ id: String(i), slug: `artiste-album-${i}`, title: `Album ${i}`, artist: 'Artiste', cover: 'https://cdn-images.dzcdn.net/x/500x500.jpg' }));

test('pickAlbum is stable per seed and varies across seeds', () => {
  assert.equal(pickAlbum(albums, '2026-12-25#0').id, pickAlbum(albums, '2026-12-25#0').id);
  const seen = new Set(Array.from({ length: 20 }, (_, i) => pickAlbum(albums, `2026-12-25#${i}`).id));
  assert.ok(seen.size > 5);
});

test('usable drops entries that cannot make a page URL', () => {
  assert.equal(usable([{ title: 'a', artist: 'b', slug: '../x' }, { title: 'a', artist: 'b' }, albums[0], null]).length, 1);
  assert.throws(() => pickAlbum([], 's'), OrpheeError);
  assert.equal(albumUrl('a-b'), 'https://orph.ee/album/a-b');
});

test('isCoverUrl only allows https Deezer CDN hosts', () => {
  assert.equal(isCoverUrl('https://cdn-images.dzcdn.net/images/cover/x/500x500.jpg'), true);
  assert.equal(isCoverUrl('http://cdn-images.dzcdn.net/x.jpg'), false);
  assert.equal(isCoverUrl('https://dzcdn.net.evil.com/x.jpg'), false);
  assert.equal(isCoverUrl('https://evil.com/dzcdn.net'), false);
  assert.equal(isCoverUrl('https://127.0.0.1/x.jpg'), false);
  assert.equal(isCoverUrl('nope'), false);
});

test('fetchPick returns the album with its cover inlined, and survives a missing cover', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async (url) =>
    String(url).endsWith('app-catalogue.json')
      ? new Response(JSON.stringify({ v: 1, albums }), { headers: { 'content-type': 'application/json' } })
      : new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } });
  try {
    const r = await fetchPick({ seed: 'd#0' });
    assert.match(r.url, /^https:\/\/orph\.ee\/album\/artiste-album-\d+$/);
    assert.match(r.cover, /^data:image\/jpeg;base64,AQID$/);
    assert.equal(r.album.cover, undefined);
    globalThis.fetch = async (url) => (String(url).endsWith('.json') ? new Response(JSON.stringify({ albums })) : new Response('x', { status: 404 }));
    assert.equal((await fetchPick({ seed: 'd#0' })).cover, null);
    await assert.rejects(fetchPick({ seed: '' }), { code: 'bad-request' });
  } finally {
    globalThis.fetch = real;
  }
});
