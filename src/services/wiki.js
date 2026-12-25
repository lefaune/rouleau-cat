/**
 * Wikipedia helpers for the "du jour" tickets (painting, creature).
 * The REST summary endpoint is CORS-enabled and needs no key. Pure text helpers are exported
 * separately so they can be tested with plain Node.
 */

export class WikiError extends Error {}

/** Abbreviations after which a full stop does not end a sentence. */
const ABBREV = /(?:\b(?:av|apr|env|vers|St|Ste|Mme|Mlle|Dr|dit|cf|etc|n°|ca|c|J|-C|J\.-C|p|pp|fol|vol|éd)|\b[A-ZÀ-Ý])\.$/;

/** Drops the parentheses (pronunciations, dates in other scripts, footnote marks) that crowd a 48 mm ticket. */
export function tidy(extract) {
  return String(extract ?? '')
    .replace(/\s*\[[^\]]*\]/g, '')
    .replace(/\s*\([^()]*\)/g, '')
    .replace(/\s*\([^()]*\)/g, '')
    .replace(/[  ]/g, ' ')
    .replace(/\s+([,;.])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** The first `n` sentences of a text, never more than `maxChars` (whole sentences only, at least one). */
export function sentences(extract, n = 2, maxChars = 300) {
  const parts = [];
  let current = '';
  for (const word of tidy(extract).split(' ')) {
    current = current ? `${current} ${word}` : word;
    const ends = /[.!?…»]$/.test(word) && !ABBREV.test(word);
    if (ends) {
      parts.push(current);
      current = '';
    }
  }
  if (current) parts.push(current);
  const out = [];
  for (const s of parts.slice(0, n)) {
    if (out.length && [...out, s].join(' ').length > maxChars) break;
    out.push(s);
  }
  return out.join(' ');
}

/** A Wikimedia thumbnail URL at another width (only widths Wikimedia serves: 250, 330, 500, 960…). */
export const thumbAt = (url, px = 500) => String(url).replace(/\/\d+px-/, `/${px}px-`);

/**
 * Summary of an article: { title, extract, image }. `image` is a thumbnail URL or null.
 * @throws {WikiError} when the page does not exist or the network fails.
 */
export async function summary(page, { lang = 'fr', px = 500, fetcher = fetch } = {}) {
  let res;
  try {
    res = await fetcher(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page.replace(/ /g, '_'))}`, {
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new WikiError('Wikipédia est injoignable.');
  }
  if (!res.ok) throw new WikiError(`Page introuvable : ${page}`);
  const data = await res.json();
  if (data.type === 'disambiguation' || !data.extract) throw new WikiError(`Page sans résumé : ${page}`);
  const thumb = data.thumbnail?.source;
  return { title: data.title, extract: data.extract, image: thumb ? thumbAt(thumb, px) : null };
}

/** Loads an image for the canvas (CORS, so it can be read back). Resolves null if it cannot be loaded. */
export function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Local calendar day number: the same everywhere on a given date, +1 every midnight. */
export const dayNumber = (date = new Date()) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);

/** Entry of the day in a list; `shift` moves along the list (the « Un autre » button). */
export const pickDaily = (list, date = new Date(), shift = 0) => {
  const n = list.length;
  return (((dayNumber(date) + Number(shift || 0)) % n) + n) % n;
};

/**
 * Walks the list from the day's entry until one loads. `load(entry)` resolves a result or null/throws.
 * @returns {Promise<{ entry: object, data: any }|null>}
 */
export async function firstThatLoads(list, start, load, tries = 6) {
  for (let i = 0; i < Math.min(tries, list.length); i++) {
    const entry = list[(start + i) % list.length];
    try {
      const data = await load(entry);
      if (data) return { entry, data };
    } catch {
      /* try the next one */
    }
  }
  return null;
}
