/**
 * Album of the day, from orph.ee's public catalogue (`app-catalogue.json`, the light list the site writes for
 * its Android app: the ~1000 latest classical releases, no user data). Shared by the Netlify Function and the
 * Vite dev middleware. Runs server-side only: orph.ee sends no CORS headers, and a cover drawn on a canvas
 * from a foreign origin would taint it, so the cover is returned inline as a data URL.
 */
export const CATALOGUE_URL = 'https://orph.ee/app-catalogue.json';
const TIMEOUT_MS = 8000;
const MAX_CATALOGUE_BYTES = 8 * 1024 * 1024;
const MAX_COVER_BYTES = 1024 * 1024;

export class OrpheeError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code; // 'bad-request' | 'empty' | 'network'
  }
}

/** FNV-1a, 32 bits: a stable number from a string. */
export function hash(s) {
  let h = 0x811c9dc5;
  for (const ch of String(s)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Keeps only albums the ticket can print: a title, an artist and a slug that makes a page URL. */
export function usable(albums) {
  return (Array.isArray(albums) ? albums : []).filter(
    (a) => a && typeof a.title === 'string' && a.title && typeof a.artist === 'string' && a.artist && /^[a-zA-Z0-9_-]+$/.test(a.slug ?? ''),
  );
}

/** Same seed, same album: the draw of the day is stable, and a different seed gives another record. */
export function pickAlbum(albums, seed) {
  const list = usable(albums);
  if (!list.length) throw new OrpheeError('empty', 'Le catalogue d’orph.ee est vide.');
  return list[hash(seed) % list.length];
}

export const albumUrl = (slug) => `https://orph.ee/album/${slug}`;

/** Deezer cover hosts only (https): the function must not become an open image proxy. */
export function isCoverUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && !u.port && !u.username && (u.hostname === 'dzcdn.net' || u.hostname.endsWith('.dzcdn.net'));
  } catch {
    return false;
  }
}

async function get(url) {
  try {
    return await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new OrpheeError('network', 'orph.ee ne répond pas.');
  }
}

async function readLimited(res, max) {
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.length > max) throw new OrpheeError('network', 'Réponse trop volumineuse.');
  return buf;
}

async function fetchCover(raw) {
  if (!isCoverUrl(raw)) return null;
  try {
    const res = await get(raw);
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !/^image\/(jpeg|png|webp)/.test(type)) return null;
    const buf = await readLimited(res, MAX_COVER_BYTES);
    return `data:${type.split(';')[0]};base64,${Buffer.from(buf).toString('base64')}`;
  } catch {
    return null; // the ticket still prints, without the cover
  }
}

/**
 * @param {{ seed: string }} q
 * @returns {Promise<{ album: object, url: string, cover: string|null }>}
 */
export async function fetchPick({ seed }) {
  const s = String(seed ?? '');
  if (!s || s.length > 64) throw new OrpheeError('bad-request', 'Tirage invalide.');
  const res = await get(CATALOGUE_URL);
  if (!res.ok) throw new OrpheeError('network', `orph.ee a répondu ${res.status}.`);
  let catalogue;
  try {
    catalogue = JSON.parse(new TextDecoder().decode(await readLimited(res, MAX_CATALOGUE_BYTES)));
  } catch (err) {
    throw err instanceof OrpheeError ? err : new OrpheeError('network', 'Catalogue illisible.');
  }
  const album = pickAlbum(catalogue.albums, s);
  const { id, slug, title, artist, label, date, composers, cover } = album;
  return { album: { id, slug, title, artist, label, date, composers }, url: albumUrl(slug), cover: await fetchCover(cover) };
}
