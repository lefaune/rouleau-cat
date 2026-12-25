/**
 * Old botanical and planetary signs, drawn as thin strokes: the marks of the home page.
 * Static markup only (no user text goes through here), parsed into real SVG nodes.
 */
const NS = 'http://www.w3.org/2000/svg';

export const SYMBOLS = {
  annuelle: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
  mars: '<circle cx="10" cy="14" r="6"/><path d="M14.3 9.7 20 4M14 4h6v6"/>',
  venus: '<circle cx="12" cy="9" r="5"/><path d="M12 14v8M8 18h8"/>',
  lune: '<path d="M16 3a9 9 0 1 0 5 15A7 7 0 0 1 16 3z"/>',
  soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  jupiter: '<path d="M5 5c4 0 6 2 6 5 0 3-3 5-7 5h16M16 5v17"/>',
  saturne: '<path d="M8 3v18M4 7h8M8 12c4-3 9-1 9 4 0 3-2 4-4 5"/>',
  feuille: '<path d="M5 19C5 9 12 4 20 4c0 8-5 15-15 15zM5 19l9-9"/>',
  brin: '<path d="M12 22V6M12 6c-4 0-6-2-6-4 4 0 6 2 6 4zM12 6c4 0 6-2 6-4-4 0-6 2-6 4zM12 13c-4 0-6-2-6-4 4 0 6 2 6 4zM12 13c4 0 6-2 6-4-4 0-6 2-6 4zM12 20c-3 0-5-1.5-5-3 3 0 5 1.5 5 3zM12 20c3 0 5-1.5 5-3-3 0-5 1.5-5 3z"/>',
};

/** Build an <svg> element from a static inner markup string. */
export function svg(markup, { viewBox = '0 0 24 24', size = 24, stroke = 1.6, label = '' } = {}) {
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="${NS}" viewBox="${viewBox}" width="${size}" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${markup}</svg>`,
    'image/svg+xml',
  );
  const node = document.importNode(doc.documentElement, true);
  if (label) {
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', label);
  } else {
    node.setAttribute('aria-hidden', 'true');
  }
  return node;
}

export const symbol = (name, size = 24) => svg(SYMBOLS[name] ?? SYMBOLS.feuille, { size });
