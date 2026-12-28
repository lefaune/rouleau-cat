/**
 * Pure data model for user-created custom tickets (single-module presets or multi-module compositions).
 * No DOM, no storage — directly testable with Node.
 *
 * Stored under the `tickets` store key:
 *   { items: [{ id, title, showHeader, showDate, sections: [{ uid, module, values }] }] }
 */

let counter = 0;
const uid = (prefix) => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

export const newTicketId = () => uid('t');
export const newSectionUid = () => uid('s');

const clone = (v) => (typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)));

/**
 * Normalize a stored ticket against the current registry of saveable modules.
 * Unknown modules are dropped; duplicate modules are allowed (e.g. two QR codes or two countdowns).
 * @param {object} raw
 * @param {(id: string) => object|null} defaultsOf
 */
export function normalizeTicket(raw, defaultsOf) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const list = Array.isArray(src.sections) ? src.sections : [];
  const sections = list
    .filter((s) => s && typeof s.module === 'string' && defaultsOf(s.module) !== null)
    .map((s) => ({
      uid: typeof s.uid === 'string' && s.uid ? s.uid : newSectionUid(),
      module: s.module,
      values: { ...clone(defaultsOf(s.module)), ...(s.values && typeof s.values === 'object' ? clone(s.values) : {}) },
    }));
  return {
    id: typeof src.id === 'string' && src.id ? src.id : newTicketId(),
    title: typeof src.title === 'string' ? src.title : '',
    showHeader: Boolean(src.showHeader),
    showDate: Boolean(src.showDate),
    sections,
  };
}

/** Normalize the full list stored under `tickets.items`. */
export function normalizeTickets(raw, defaultsOf) {
  const items = Array.isArray(raw?.items) ? raw.items : [];
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const t = normalizeTicket(item, defaultsOf);
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    out.push(t);
  }
  return out;
}

/**
 * Create a new custom ticket. By default, no header is printed (`showHeader: false`).
 * @param {{ title?: string, sections?: Array<{ module: string, values?: object }>, showHeader?: boolean, showDate?: boolean }} [opts]
 */
export function createTicket({ title = 'Nouveau ticket', sections = [], showHeader = false, showDate = false } = {}) {
  return {
    id: newTicketId(),
    title,
    showHeader: Boolean(showHeader),
    showDate: Boolean(showDate),
    sections: sections.map((s) => ({
      uid: newSectionUid(),
      module: s.module,
      values: s.values ? clone(s.values) : {},
    })),
  };
}

/** Duplicate an existing ticket with a new id, fresh section uids, and deep-cloned values. */
export function duplicateTicket(ticket) {
  const base = String(ticket.title ?? '').trim() || 'Ticket';
  return {
    id: newTicketId(),
    title: `${base} (copie)`,
    showHeader: Boolean(ticket.showHeader),
    showDate: Boolean(ticket.showDate),
    sections: (ticket.sections ?? []).map((s) => ({
      uid: newSectionUid(),
      module: s.module,
      values: clone(s.values ?? {}),
    })),
  };
}

export const addTicket = (tickets, ticket) => [...tickets, ticket];

export const updateTicket = (tickets, id, patch) =>
  tickets.map((t) => (t.id === id ? { ...t, ...patch } : t));

export const removeTicket = (tickets, id) => tickets.filter((t) => t.id !== id);

/** Add a module section to a custom ticket. Duplicate modules are allowed. */
export const addCustomSection = (sections, module, values = {}) => [
  ...sections,
  { uid: newSectionUid(), module, values: clone(values) },
];

export const removeCustomSection = (sections, sectionUid) => sections.filter((s) => s.uid !== sectionUid);

/** Move section `sectionUid` so it ends up at index `to`. */
export function moveCustomSection(sections, sectionUid, to) {
  const from = sections.findIndex((s) => s.uid === sectionUid);
  if (from < 0) return sections;
  const next = [...sections];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, item);
  return next;
}

/** Short display title for a ticket, falling back when blank. */
export const ticketTitle = (ticket) => String(ticket?.title ?? '').trim() || 'Ticket sans titre';

/** Slugified filename fragment from a ticket title. */
export const ticketSlug = (ticket) =>
  ticketTitle(ticket)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'ticket';
