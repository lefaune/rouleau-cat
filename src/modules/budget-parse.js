/**
 * Budget brick: pure parsing, no DOM. Reads tables copied from a spreadsheet (tab-separated, or CSV with
 * quotes) and finds the monthly charges and the ones that end soon. French formats: « 1 134,66 € »,
 * « sept. 2026 », « 01/12/2026 ». Nothing here knows about a particular sheet beyond its column titles.
 */

const MONTHS = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];
const MONTH_NAMES = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const strip = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Split a text into rows of cells. Tabs win; else « ; » or « , ». Quoted cells may hold the separator. */
export function parseRows(input) {
  const src = String(input ?? '').replace(/\r\n?/g, '\n').trim();
  if (!src) return [];
  const first = src.split('\n')[0];
  const sep = first.includes('\t') ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) (row.push(cell), (cell = ''));
    else if (c === '\n') (row.push(cell), rows.push(row), (row = []), (cell = ''));
    else cell += c;
  }
  row.push(cell);
  rows.push(row);
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
}

/** « 1 134,66 € », « -15,59 € », « - » → number or null. */
export function money(s) {
  const t = String(s ?? '')
    .replace(/[\s\u00a0\u202f]/g, '')
    .replace('€', '')
    .replace('−', '-')
    .replace(/^\\/, '');
  if (!/\d/.test(t)) return null;
  const n = Number.parseFloat(t.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** A month as year*12+month0, from « sept. 2026 », « septembre 2026 », « 01/12/2026 » or « 2026-12 ». */
export function monthIndex(s) {
  const t = strip(String(s ?? '').trim());
  if (!t) return null;
  let m = t.match(/^(?:\d{1,2}\/)?(\d{1,2})\/(\d{4})$/);
  if (m) return Number(m[2]) * 12 + Number(m[1]) - 1;
  m = t.match(/^(\d{4})-(\d{1,2})/);
  if (m) return Number(m[1]) * 12 + Number(m[2]) - 1;
  m = t.match(/^([a-z]+)\.?\s+(\d{4})$/);
  if (m) {
    const i = MONTHS.findIndex((x) => strip(x) === m[1].slice(0, strip(x).length) && m[1].startsWith(strip(x)));
    if (i >= 0) return Number(m[2]) * 12 + i;
  }
  return null;
}

export const monthLabel = (idx) => `${MONTH_NAMES[idx % 12]} ${Math.floor(idx / 12)}`;
export const shortMonth = (idx) => `${MONTHS[idx % 12]} ${String(Math.floor(idx / 12)).slice(2)}`;

const find = (headers, ...needles) => headers.findIndex((h) => needles.some((n) => h.includes(n)));

/**
 * Turn a pasted table into charges: { name, amount, start, end, kind }.
 * `fixed`: columns « Poste » / « Montant mensuel ». `loan`: « Mensualité J→G » (works, loans…).
 * Finished rows (status « Terminé ») are dropped.
 */
export function parseCharges(input, kind) {
  const rows = parseRows(input);
  if (rows.length < 2) return [];
  const headers = rows[0].map(strip);
  const name = 0;
  const amount = kind === 'loan' ? find(headers, 'mensualite j', 'mensualite') : find(headers, 'montant mensuel', 'montant');
  const start = find(headers, 'debut');
  const end = find(headers, 'fin');
  const status = find(headers, 'statut');
  if (amount < 0) return [];
  const out = [];
  for (const r of rows.slice(1)) {
    if (!r[name] || strip(r[name]) === 'total') continue;
    if (status >= 0 && strip(r[status]).startsWith('termin')) continue;
    const a = money(r[amount]);
    if (a === null || a === 0) continue;
    out.push({
      name: r[name],
      amount: a,
      start: start >= 0 ? monthIndex(r[start]) : null,
      end: end >= 0 ? monthIndex(r[end]) : null,
      kind,
    });
  }
  return out;
}

/** What is due in month `ref`, and what stops within `horizon` months (this month's payment included). */
export function budgetPoint(charges, ref, horizon = 3) {
  const due = charges.filter((c) => (c.start === null || c.start <= ref) && (c.end === null || c.end >= ref));
  const ending = due.filter((c) => c.end !== null && c.end < ref + horizon).sort((a, b) => a.end - b.end || a.name.localeCompare(b.name, 'fr'));
  const total = due.reduce((s, c) => s + c.amount, 0);
  const freed = ending.reduce((s, c) => s + c.amount, 0);
  return { due, ending, total: Math.round(total * 100) / 100, freed: Math.round(freed * 100) / 100 };
}

export const euros = (n) =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\u00a0\u202f]/g, ' ')} €`;
