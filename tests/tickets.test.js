import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addCustomSection,
  addTicket,
  createTicket,
  duplicateTicket,
  moveCustomSection,
  normalizeTicket,
  normalizeTickets,
  removeCustomSection,
  removeTicket,
  ticketSlug,
  ticketTitle,
  updateTicket,
} from '../src/modules/tickets-model.js';

const defaultsOf = (id) =>
  ({
    qr: { qrType: 'url', url: '', sizeMm: 40 },
    courses: { title: 'Courses', items: '' },
    weather: { city: 'Paris' },
  })[id] ?? null;

test('tickets-model: createTicket defaults to no header and deep-clones section values', () => {
  const source = { qrType: 'wifi', wifiSsid: 'Maison' };
  const t = createTicket({ title: 'Wi-Fi invités', sections: [{ module: 'qr', values: source }] });
  assert.ok(t.id.startsWith('t'));
  assert.equal(t.title, 'Wi-Fi invités');
  assert.equal(t.showHeader, false);
  assert.equal(t.showDate, false);
  assert.equal(t.sections.length, 1);
  assert.equal(t.sections[0].module, 'qr');
  assert.equal(t.sections[0].values.wifiSsid, 'Maison');

  // Mutating original object does not mutate the ticket
  source.wifiSsid = 'Autre';
  assert.equal(t.sections[0].values.wifiSsid, 'Maison');
});

test('tickets-model: normalizeTicket drops unknown modules, merges defaults, and allows duplicates', () => {
  const norm = normalizeTicket(
    {
      id: 't1',
      title: 'Deux QR',
      sections: [
        { uid: 's1', module: 'qr', values: { url: 'https://a.example' } },
        { uid: 's2', module: 'unknown_mod', values: {} },
        { uid: 's3', module: 'qr', values: { url: 'https://b.example' } },
      ],
    },
    defaultsOf,
  );
  assert.equal(norm.id, 't1');
  assert.equal(norm.showHeader, false);
  assert.equal(norm.sections.length, 2);
  assert.deepEqual(
    norm.sections.map((s) => s.values.url),
    ['https://a.example', 'https://b.example'],
  );
  // Defaults merged in
  assert.equal(norm.sections[0].values.sizeMm, 40);
  assert.equal(norm.sections[1].values.qrType, 'url');
});

test('tickets-model: normalizeTickets deduplicates ticket ids and handles missing data', () => {
  assert.deepEqual(normalizeTickets(null, defaultsOf), []);
  const list = normalizeTickets(
    {
      items: [
        { id: 'dup', title: 'Premier', sections: [] },
        { id: 'dup', title: 'Doublon', sections: [] },
        { id: 'ok', title: 'Second', sections: [{ module: 'weather', values: { city: 'Lyon' } }] },
      ],
    },
    defaultsOf,
  );
  assert.deepEqual(
    list.map((t) => t.title),
    ['Premier', 'Second'],
  );
});

test('tickets-model: duplicateTicket produces independent copy with new ids', () => {
  const orig = createTicket({
    title: 'Courses samedi',
    showHeader: true,
    sections: [{ module: 'courses', values: { items: 'Pain\nLait' } }],
  });
  const copy = duplicateTicket(orig);
  assert.notEqual(copy.id, orig.id);
  assert.equal(copy.title, 'Courses samedi (copie)');
  assert.equal(copy.showHeader, true);
  assert.equal(copy.sections.length, 1);
  assert.notEqual(copy.sections[0].uid, orig.sections[0].uid);

  copy.sections[0].values.items = 'Beurre';
  assert.equal(orig.sections[0].values.items, 'Pain\nLait');
});

test('tickets-model: CRUD and section ordering helpers', () => {
  const t1 = createTicket({ title: 'A' });
  const t2 = createTicket({ title: 'B' });
  let list = addTicket([], t1);
  list = addTicket(list, t2);
  assert.equal(list.length, 2);

  list = updateTicket(list, t1.id, { title: 'A modifié' });
  assert.equal(list[0].title, 'A modifié');

  list = removeTicket(list, t1.id);
  assert.deepEqual(
    list.map((t) => t.id),
    [t2.id],
  );

  let sections = addCustomSection([], 'qr', { url: '1' });
  sections = addCustomSection(sections, 'courses', { items: '2' });
  sections = addCustomSection(sections, 'qr', { url: '3' });
  assert.equal(sections.length, 3);

  const moved = moveCustomSection(sections, sections[2].uid, 0);
  assert.deepEqual(
    moved.map((s) => s.values.url ?? s.values.items),
    ['3', '1', '2'],
  );

  const removed = removeCustomSection(moved, moved[1].uid);
  assert.deepEqual(
    removed.map((s) => s.values.url ?? s.values.items),
    ['3', '2'],
  );
});

test('tickets-model: ticketTitle and ticketSlug handle empty and accented titles', () => {
  assert.equal(ticketTitle({ title: '  ' }), 'Ticket sans titre');
  assert.equal(ticketTitle({ title: 'Été & Café' }), 'Été & Café');
  assert.equal(ticketSlug({ title: 'Été & Café !' }), 'ete-cafe');
  assert.equal(ticketSlug({ title: '   ' }), 'ticket-sans-titre');
});
