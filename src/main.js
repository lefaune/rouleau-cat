/**
 * Miaouleau — app shell.
 * The home page shows the ticket of the day; a module page renders its controls, rebuilds the ticket on every
 * change, and sends the result to the printer (Bluetooth or PNG).
 */
import './ui/kit/kit.js';
import './fonts.js';
import './styles.css';

import { PAPERS, PRINT_WIDTH, dotsToMm, estimatePrintSeconds, mmToDots } from './engine/constants.js';
import { renderTicket } from './engine/render.js';
import { SAVEABLE_PARTS, buildCustomTicket, defaultsOfPart, isSaveableModule } from './modules/custom-ticket.js';
import { MODULES, buildTicket } from './modules/index.js';
import {
  addTicket,
  createTicket,
  duplicateTicket,
  normalizeTickets,
  removeTicket,
  ticketSlug,
  ticketTitle,
  updateTicket,
} from './modules/tickets-model.js';
import { BlePrinter, isBluetoothAvailable } from './print/bluetooth.js';
import { DEFAULT_DARKNESS } from './print/cat.js';
import { downloadPNG } from './print/system.js';
import { applyLayers } from './engine/layers.js';
import { showAccount, showSignIn } from './ui/account.js';
import { confirmAction } from './ui/confirm.js';
import { renderControls } from './ui/controls.js';
import { createEditor } from './ui/editor.js';
import { mountHome } from './ui/home.js';
import { select as selectLayer } from './ui/studio.js';
import { mountTicketComposer } from './ui/ticket-composer.js';
import { store } from './store.js';

// Who is signed in, and their settings from the server: before anything reads a setting.
// Signed out, the sign-in page is all there is: it reloads the page once it succeeds.
const access = await store.init();
if (access !== 'ready') {
  document.documentElement.classList.toggle('rc-dark', window.matchMedia('(prefers-color-scheme: dark)').matches);
  showSignIn(document.querySelector('#account'), access);
  await new Promise(() => {});
}

/* ---------- Small helpers ---------- */

const $ = (sel) => document.querySelector(sel);

const debounce = (fn, ms) => {
  let t;
  const wrapped = (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
  wrapped.cancel = () => clearTimeout(t);
  return wrapped;
};

/* ---------- Colour scheme follows the OS ---------- */

const scheme = window.matchMedia('(prefers-color-scheme: dark)');
const applyScheme = () => {
  document.documentElement.classList.toggle('rc-dark', scheme.matches);
  document.documentElement.classList.toggle('rc-light', !scheme.matches);
};
scheme.addEventListener('change', applyScheme);
applyScheme();

/* ---------- State ---------- */

const state = {
  module: null,
  values: {},
  print: { paper: 'ticket', feedMm: 0, darkness: DEFAULT_DARKNESS, ...store.get('print', {}) },
  bitmap: null,
  renderId: 0,
};

const printer = new BlePrinter();

/* ---------- Pages ---------- */

const MORNING = MODULES.find((m) => m.id === 'morning');

/** The signed-in user and whether their last change reached the server. */
store.onChange(({ user, state: sync }) => {
  const chip = $('#user-chip');
  if (!user) {
    chip.textContent = 'mode local · ce navigateur';
    return;
  }
  chip.textContent = `${user} · ${{ synced: 'enregistré', saving: 'enregistrement…', error: 'non enregistré', expired: 'session expirée, rechargez' }[sync] ?? ''}`;
  chip.dataset.sync = sync;
});

// A visible way in: an administrator must find where accounts are created.
if (store.user) {
  $('#account-link').textContent = store.user.admin ? 'Comptes' : 'Mon compte';
  $('#account-link').hidden = false;
}

/* ---------- Custom tickets ---------- */

const getTickets = () => normalizeTickets(store.get('tickets', { items: [] }), defaultsOfPart);
const saveTickets = (items) => store.set('tickets', { items });
const findTicket = (id) => getTickets().find((t) => t.id === id) ?? null;

async function renderCustomTicketBitmap(ticket) {
  const cacheId = `ticket:${ticket.id}`;
  const key = `${new Date().toDateString()}|${JSON.stringify(ticket)}`;
  const hit = bitmapCache.get(cacheId);
  if (hit?.key === key) return hit.bitmap;
  const bitmap = await renderTicket(await buildCustomTicket(ticket));
  bitmapCache.set(cacheId, { key, bitmap });
  return bitmap;
}

async function printCustomTicket(ticket, btn) {
  btn.loading = true;
  try {
    setStatus(`Préparation de « ${ticketTitle(ticket)} »…`);
    const bitmap = await renderCustomTicketBitmap(ticket);
    await sendToPrinter(bitmap, btn);
  } catch (err) {
    console.error(err);
    setStatus(`Rendu impossible : ${err.message}`, 'danger');
    btn.loading = false;
  }
}

function createAndOpenTicket(opts) {
  const ticket = createTicket(opts);
  saveTickets(addTicket(getTickets(), ticket));
  location.hash = `ticket/${encodeURIComponent(ticket.id)}`;
}

async function deleteCustomTicket(ticket, { returnHome = false } = {}) {
  const ok = await confirmAction({
    title: `Supprimer « ${ticketTitle(ticket)} » ?`,
    body: 'Ce ticket sera définitivement supprimé de ta liste.',
    confirmLabel: 'Supprimer',
    cancelLabel: 'Annuler',
  });
  if (!ok) return;
  saveTickets(removeTicket(getTickets(), ticket.id));
  bitmapCache.delete(`ticket:${ticket.id}`);
  if (returnHome) {
    location.hash = '';
  } else if (home) {
    home.renderTickets(getTickets());
  }
}

function customTicketModule(ticket) {
  return {
    id: `ticket:${ticket.id}`,
    isCustomTicket: true,
    ticketId: ticket.id,
    label: ticketTitle(ticket),
    description: 'Ticket personnalisé : combine un ou plusieurs modules avec leurs propres réglages, à imprimer individuellement.',
    panel: (container, ctx) =>
      mountTicketComposer(container, {
        ...ctx,
        parts: SAVEABLE_PARTS,
        defaultsOf: defaultsOfPart,
        onDuplicate: () => {
          const copy = duplicateTicket(ctx.values);
          saveTickets(addTicket(getTickets(), copy));
          location.hash = `ticket/${encodeURIComponent(copy.id)}`;
        },
        onDelete: () => deleteCustomTicket(ctx.values, { returnHome: true }),
      }),
    build: (v) => buildCustomTicket(v),
  };
}

let home = null;
/** Last rendered bitmap per module id, keyed by day + values, so switching tabs is instant. */
const bitmapCache = new Map();
const cacheKey = (mod, values) => (mod.transient?.length ? null : `${new Date().toDateString()}|${JSON.stringify(values)}`);

function paintHome(bitmap) {
  state.homeBitmap = bitmap;
  bitmap.toCanvas(home.canvas);
  home.meta.textContent = `${bitmap.height} px · ${Math.round(dotsToMm(bitmap.height))} mm · ~${Math.max(1, Math.round(estimatePrintSeconds(bitmap.height)))} s`;
}

/** Home: the ticket of the day (the morning ticket as composed by this user), custom tickets, and the index of modules. */
async function showHome() {
  scheduleRender.cancel();
  state.module = null;
  $('#account').hidden = true;
  $('.workspace').hidden = true;
  $('#print-actions').hidden = true;
  const main = $('#home');
  main.hidden = false;
  document.title = 'Miaouleau';
  if (!home) {
    home = mountHome(main, {
      modules: MODULES,
      canPrint: isBluetoothAvailable(),
      onNewTicket: () => createAndOpenTicket({ title: 'Nouveau ticket' }),
      onPrintTicket: (ticket, btn) => printCustomTicket(ticket, btn),
      onDuplicateTicket: (ticket) => {
        const copy = duplicateTicket(ticket);
        saveTickets(addTicket(getTickets(), copy));
        home.renderTickets(getTickets());
      },
      onDeleteTicket: (ticket) => deleteCustomTicket(ticket),
    });
    home.printButton.addEventListener('click', () => sendToPrinter(state.homeBitmap, home.printButton));
    home.status.textContent = $('#ble-status').textContent;
    if (!isBluetoothAvailable()) home.printButton.disabled = true;
  }
  home.renderTickets(getTickets());
  const id = ++state.renderId;
  try {
    const values = store.get(`module:${MORNING.id}`, MORNING.defaults);
    const key = cacheKey(MORNING, values);
    const hit = bitmapCache.get(MORNING.id);
    if (key && hit?.key === key) {
      paintHome(hit.bitmap);
      return;
    }
    const bitmap = await renderTicket(await buildTicket(MORNING, values));
    if (id !== state.renderId) return;
    if (key) bitmapCache.set(MORNING.id, { key, bitmap });
    paintHome(bitmap);
  } catch (err) {
    console.error(err);
    home.status.textContent = `Rendu impossible : ${err.message}`;
  }
}

/** Values a module flags `transient` (a photo…) live for the session only: never written to localStorage. */
const sessionStash = {};
function persist(mod, values) {
  if (mod.isCustomTicket) {
    const patch = {
      title: values.title,
      showHeader: Boolean(values.showHeader),
      showDate: Boolean(values.showDate),
      sections: values.sections ?? [],
    };
    saveTickets(updateTicket(getTickets(), mod.ticketId, patch));
    const title = ticketTitle(values);
    $('#module-title').textContent = title;
    document.title = `${title} · Miaouleau`;
    return;
  }
  const rest = { ...values };
  for (const key of mod.transient ?? []) {
    (sessionStash[mod.id] ??= {})[key] = rest[key];
    delete rest[key];
  }
  store.set(`module:${mod.id}`, rest);
}

function selectModule(id) {
  scheduleRender.cancel();
  if (id === 'compte' && store.user) {
    state.module = null;
    state.renderId++;
    $('#home').hidden = true;
    $('.workspace').hidden = true;
    $('#print-actions').hidden = true;
    document.title = 'Compte · Miaouleau';
    return showAccount($('#account'), store.user, () => store.signOut());
  }
  if (id.startsWith('ticket/')) {
    const ticketId = decodeURIComponent(id.slice('ticket/'.length));
    const ticket = findTicket(ticketId);
    if (!ticket) return showHome();
    const mod = customTicketModule(ticket);
    $('#account').hidden = true;
    $('#home').hidden = true;
    $('.workspace').hidden = false;
    $('#print-actions').hidden = false;
    $('#back-link').textContent = '← Accueil';
    $('#save-ticket-wrap').hidden = true;
    state.renderId++;
    state.module = mod;
    state.values = ticket;
    selectLayer(null);
    $('#module-title').textContent = mod.label;
    $('#module-description').textContent = mod.description;
    document.title = `${mod.label} · Miaouleau`;
    renderModuleControls();
    render();
    return;
  }
  const mod = MODULES.find((m) => m.id === id && !m.soon);
  if (!mod) return showHome();
  $('#account').hidden = true;
  $('#home').hidden = true;
  $('.workspace').hidden = false;
  $('#print-actions').hidden = false;
  $('#back-link').textContent = '← Tous les modules';
  $('#save-ticket-wrap').hidden = !isSaveableModule(mod);
  state.renderId++; // a home render still running must not draw over this page
  state.module = mod;
  state.values = { ...store.get(`module:${mod.id}`, mod.defaults), ...sessionStash[mod.id] };
  selectLayer(null);
  $('#module-title').textContent = mod.label;
  $('#module-description').textContent = mod.description ?? '';
  document.title = `${mod.label} · Miaouleau`;
  renderModuleControls();
  render();
}

/**
 * Module controls can be a static schema or an async function of the values
 * (e.g. a routine picker that needs an API key first).
 */
async function renderModuleControls() {
  const mod = state.module;
  const container = $('#module-controls');
  if (mod.panel) {
    $('#module-source-card').hidden = true;
    $('#module-layers-card').hidden = true;
    mod.panel(container, {
      values: state.values,
      onChange: (values) => {
        persist(mod, values);
        scheduleRender();
      },
    });
    return;
  }
  // Modules can add first-level cards before "Réglages": `source` (the photo) and `layersCard` (text, stickers).
  const rerender = () => {
    renderModuleControls();
    scheduleRender();
  };
  for (const [key, id] of [['source', 'source'], ['layersCard', 'layers']]) {
    const def = mod[key];
    $(`#module-${id}-card`).hidden = !def;
    if (!def) continue;
    $(`#module-${id}-title`).textContent = def.title;
    $(`#module-${id}-icon`).setAttribute('name', def.icon ?? 'image');
    renderControls($(`#module-${id}`), def.controls(state.values), state.values, (values) => {
      persist(mod, values);
      scheduleRender();
    }, rerender);
  }
  let schema = mod.controls ?? [];
  if (typeof schema === 'function') {
    const result = schema(state.values);
    if (result instanceof Promise) {
      container.replaceChildren(Object.assign(document.createElement('rc-spinner'), {}));
      try {
        schema = await result;
      } catch (err) {
        schema = [{ type: 'callout', variant: 'danger', text: err.message ?? String(err) }];
      }
      if (state.module !== mod) return; // user switched module meanwhile
    } else {
      schema = result;
    }
  }
  renderControls(
    container,
    schema,
    state.values,
    (values) => {
      persist(mod, values);
      scheduleRender();
    },
    () => {
      renderModuleControls();
      scheduleRender();
    },
  );
}

/* ---------- Rendering ---------- */

async function render() {
  const mod = state.module;
  if (!mod) return; // back on the home page
  const id = ++state.renderId;
  const spinner = $('#rendering');
  const key = cacheKey(mod, state.values);
  const hit = bitmapCache.get(mod.id);
  if (key && hit?.key === key) {
    spinner.hidden = true;
    state.bitmap = hit.bitmap;
    showPreview(hit.bitmap, mod.turn?.(state.values));
    editor.sync();
    updateMeta(hit.bitmap);
    return;
  }
  spinner.hidden = false;
  try {
    const blocks = await buildTicket(mod, state.values);
    const bitmap = await renderTicket(blocks);
    // Free layers (text, stickers) are burnt into the bitmap itself, so print, PNG and ⌘P include them.
    if (mod.layers) await applyLayers(bitmap, mod.layers(state.values));
    if (id !== state.renderId) return; // a newer render started meanwhile
    if (key) bitmapCache.set(mod.id, { key, bitmap });
    state.bitmap = bitmap;
    showPreview(bitmap, mod.turn?.(state.values));
    editor.sync();
    updateMeta(bitmap);
  } catch (err) {
    console.error(err);
    setStatus(`Rendu impossible : ${err.message}`, 'danger');
  } finally {
    if (id === state.renderId) spinner.hidden = true;
  }
}

/**
 * Draw the ticket in the preview. A module that prints sideways (badges) can ask for `turn`:
 * the bitmap printed turned 90° clockwise ('cw') or counter-clockwise ('ccw') is shown upright and flat.
 * The bitmap itself, used for printing and the PNG, is never touched.
 */
function showPreview(bitmap, turn) {
  const canvas = $('#ticket');
  const paper = $('#paper');
  bitmap.toCanvas(canvas);
  if (turn === 'cw' || turn === 'ccw') {
    const printed = document.createElement('canvas');
    printed.width = canvas.width;
    printed.height = canvas.height;
    printed.getContext('2d').drawImage(canvas, 0, 0);
    const { width: w, height: h } = printed;
    canvas.width = h;
    canvas.height = w;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    // Inverse of the rotation used to print: cw → (x, y) ↦ (y, w - x); ccw → (x, y) ↦ (h - y, x).
    if (turn === 'cw') ctx.setTransform(0, -1, 1, 0, 0, w);
    else ctx.setTransform(0, 1, -1, 0, h, 0);
    ctx.drawImage(printed, 0, 0);
  }
  paper.dataset.flat = turn ? 'true' : 'false';
  paper.style.setProperty('--flat-ratio', String(canvas.width / PRINT_WIDTH));
}

const scheduleRender = debounce(render, 120);

/** Re-render as fast as renders finish (dragging on the preview): never queue more than one behind. */
let live = { busy: false, again: false };
function liveRender() {
  if (live.busy) {
    live.again = true;
    return;
  }
  live.busy = true;
  render().finally(() => {
    live.busy = false;
    if (live.again) {
      live.again = false;
      liveRender();
    }
  });
}

const editor = createEditor({
  canvas: $('#ticket'),
  overlay: $('#ticket-overlay'),
  module: () => state.module,
  values: () => state.values,
  onChange: () => {
    persist(state.module, state.values);
    liveRender();
  },
  onCommit: () => renderModuleControls(), // sliders follow what was dragged
});

function updateMeta(bitmap) {
  const mm = dotsToMm(bitmap.height);
  const tags = [
    `${bitmap.height} px`,
    mm >= 100 ? `${(mm / 10).toFixed(1)} cm` : `${Math.round(mm)} mm`,
    `~${Math.max(1, Math.round(estimatePrintSeconds(bitmap.height)))} s`,
  ];
  $('#ticket-meta').replaceChildren(
    ...tags.map((t) => {
      const tag = document.createElement('rc-tag');
      tag.setAttribute('size', 's');
      tag.setAttribute('appearance', 'outlined');
      tag.setAttribute('variant', 'neutral');
      tag.textContent = t;
      return tag;
    }),
  );
}

/* ---------- Print settings ---------- */

const PRINT_CONTROLS = [
  {
    type: 'slider',
    key: 'darkness',
    label: 'Intensité',
    hint: 'Plus haut : plus foncé. Baissez si les détails bavent ou si l’imprimante chauffe.',
    min: 1,
    max: 10,
  },
  {
    type: 'slider',
    key: 'feedMm',
    label: 'Avance après impression (mm)',
    hint: 'Pour pouvoir déchirer sans couper le bas du ticket.',
    min: 0,
    max: 30,
    step: 5,
  },
  {
    type: 'switch',
    key: 'showAll',
    label: 'Montrer tous les appareils Bluetooth',
    hint: "À activer si votre imprimante n'apparaît pas dans la liste.",
  },
];

function setStatus(message, variant = 'neutral') {
  const callout = $('#ble-callout');
  callout.setAttribute('variant', variant);
  const icon = callout.querySelector('rc-icon');
  icon.setAttribute(
    'name',
    { success: 'circle-check', danger: 'triangle-exclamation', warning: 'triangle-exclamation' }[variant] ?? 'circle-info',
  );
  $('#ble-status').textContent = message;
  if (home) home.status.textContent = message;
}

/* ---------- Actions ---------- */

/** After a successful print or export: let the module move on (next box number…), then the coffee. */
function afterPrint() {
  if (state.module.afterPrint) {
    state.module.afterPrint(state.values);
    persist(state.module, state.values);
    renderModuleControls();
    liveRender();
  }
}

const fileName = () => {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  const slug = state.module.isCustomTicket ? `ticket-${ticketSlug(state.values)}` : state.module.id;
  return `miaouleau-${slug}-${stamp}.png`;
};

$('#btn-save-ticket').addEventListener('click', () => {
  const mod = state.module;
  if (!mod || mod.isCustomTicket || !isSaveableModule(mod)) return;
  createAndOpenTicket({
    title: mod.label,
    sections: [{ module: mod.id, values: state.values }],
  });
});

$('#btn-png').addEventListener('click', async () => {
  if (!state.bitmap) return;
  await downloadPNG(state.bitmap, fileName());
  afterPrint();
});

/** Send a bitmap to the printer over Bluetooth; `btn` shows the busy state. */
async function sendToPrinter(bitmap, btn) {
  if (!bitmap) return;
  btn.loading = true;
  try {
    if (!printer.connected) setStatus("Recherche de l'imprimante…");
    await printer.print(bitmap, {
      density: (PAPERS[state.print.paper] ?? PAPERS.ticket).density,
      darkness: Number(state.print.darkness) || DEFAULT_DARKNESS,
      extraFeed: mmToDots(Number(state.print.feedMm) || 0),
      showAll: state.print.showAll,
      onProgress: (r) => setStatus(`Envoi… ${Math.round(r * 100)} %`),
    });
    const battery = printer.battery != null ? ` · batterie ${printer.battery} %` : printer.lowBattery ? ' · batterie faible' : '';
    setStatus(`Envoyé à ${printer.name}${battery}`, 'success');
    if (state.module) afterPrint();
  } catch (err) {
    if (err?.name === 'NotFoundError') setStatus("Aucune imprimante sélectionnée. Si la vôtre n'apparaît pas, activez « Montrer tous les appareils ».", 'neutral');
    else setStatus(err.message ?? String(err), 'danger');
  } finally {
    btn.loading = false;
  }
}

$('#btn-ble').addEventListener('click', (e) => sendToPrinter(state.bitmap, e.currentTarget));

printer.addEventListener('disconnected', () => setStatus('Imprimante déconnectée.', 'neutral'));

/* ---------- Zoom ---------- */

const zoom = $('#zoom');
zoom.value = store.get('ui', { zoom: 'fit' }).zoom;
$('#paper').dataset.zoom = zoom.value;
zoom.addEventListener('change', () => {
  $('#paper').dataset.zoom = zoom.value;
  store.set('ui', { zoom: zoom.value });
});

/* ---------- Collapsible panels ---------- */

const panels = store.get('panels', { closed: [] });
for (const panel of document.querySelectorAll('rc-details.panel')) {
  panel.open = !panels.closed.includes(panel.dataset.panel);
  const remember = () => {
    const closed = new Set(panels.closed);
    if (panel.open) closed.delete(panel.dataset.panel);
    else closed.add(panel.dataset.panel);
    panels.closed = [...closed];
    store.set('panels', panels);
  };
  panel.addEventListener('rc-after-show', (e) => e.target === panel && remember());
  panel.addEventListener('rc-after-hide', (e) => e.target === panel && remember());
}

/* ---------- Boot ---------- */

renderControls($('#print-controls'), PRINT_CONTROLS, state.print, (values) => store.set('print', values));

if (!isBluetoothAvailable()) {
  $('#btn-ble').disabled = true;
  setStatus("Ce navigateur n'a pas Web Bluetooth (Chrome ou Edge requis). Le PNG reste disponible.", 'warning');
} else {
  setStatus('Bluetooth direct depuis Chrome ou Edge. Fermez d’abord l’application mobile de l’imprimante : elle n’accepte qu’une connexion à la fois.');
}

window.addEventListener('hashchange', () => selectModule(location.hash.slice(1)));
selectModule(location.hash.slice(1));
