/** Client of api/orphee.php (or the Vite dev middleware, in dev): the album of the day from orph.ee. */
export class OrpheeUnavailable extends Error {}

const load = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/** @returns {Promise<{ album: object, url: string, image: HTMLImageElement|null }>} */
export async function albumOfTheDay(seed) {
  let res;
  try {
    res = await fetch(import.meta.env.DEV ? `/api/orphee?seed=${encodeURIComponent(seed)}` : new URL(`api/orphee.php?seed=${encodeURIComponent(seed)}`, document.baseURI).href, { credentials: 'same-origin' });
  } catch {
    throw new OrpheeUnavailable('Impossible de joindre orph.ee.');
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* handled below */
  }
  if (!res.ok || !data?.album) throw new OrpheeUnavailable(data?.error?.message ?? 'orph.ee est indisponible.');
  return { album: data.album, url: data.url, image: data.cover ? await load(data.cover) : null };
}
