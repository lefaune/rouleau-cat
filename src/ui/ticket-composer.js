/**
 * Panel of a custom ticket: name, optional header toggle (off by default),
 * then one card per module section that can be dragged, reordered, removed, and unfolded
 * to show that module's own settings. Unlike the morning ticket, any saveable module can be
 * added — including QR codes, ruler, etc., and even multiple times in the same ticket.
 */
import { addCustomSection, moveCustomSection, normalizeTicket, removeCustomSection } from '../modules/tickets-model.js';
import { store } from '../store.js';
import { renderControls } from './controls.js';

const el = (tag, attrs = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== false) node.setAttribute(k, v === true ? '' : String(v));
  node.append(...children);
  return node;
};

const iconButton = (icon, label, onClick) => {
  const btn = el('rc-button', { size: 's', appearance: 'plain', variant: 'neutral' }, [el('rc-icon', { name: icon, label })]);
  btn.addEventListener('click', onClick);
  return btn;
};

/**
 * @param {HTMLElement} container
 * @param {{
 *   values: object,
 *   onChange: (values: object) => void,
 *   onDuplicate: () => void,
 *   onDelete: () => void,
 *   parts: object[],
 *   defaultsOf: (id: string) => object|null,
 * }} o
 */
export function mountTicketComposer(container, { values, onChange, onDuplicate, onDelete, parts, defaultsOf }) {
  const normalized = normalizeTicket(values, defaultsOf);
  values.title = normalized.title;
  values.showHeader = normalized.showHeader;
  values.showDate = normalized.showDate;
  let sections = normalized.sections;
  values.sections = sections;

  // Open the single section automatically when a ticket starts with just one module (e.g. saved from a module page).
  const open = new Set(sections.length === 1 ? [sections[0].uid] : []);
  const byId = (id) => parts.find((m) => m.id === id);

  const commit = () => {
    values.sections = sections;
    onChange(values);
  };

  /* ---------- Ticket title & optional header ---------- */

  const head = el('div', { class: 'rc-stack rc-gap-l' });
  const renderHead = () => {
    const schema = [
      { type: 'text', key: 'title', label: 'Nom du ticket', placeholder: 'ex. Wi-Fi invités, Courses, Soirée…' },
      {
        type: 'switch',
        key: 'showHeader',
        label: 'Afficher un en-tête sur le ticket',
        hint: 'Désactivé par défaut : seules les sections choisies sont imprimées.',
        refresh: true,
      },
    ];
    if (values.showHeader) {
      schema.push({ type: 'switch', key: 'showDate', label: 'Afficher la date sous le titre' });
    }
    renderControls(
      head,
      schema,
      values,
      () => onChange(values),
      () => {
        renderHead();
        onChange(values);
      },
    );
  };
  renderHead();

  /* ---------- Sections list & module picker ---------- */

  const list = el('div', { class: 'composer-list' });
  const picker = el(
    'rc-select',
    { label: 'Ajouter un module', placeholder: 'Choisir un module…', size: 's' },
    parts.map((m) => el('rc-option', { value: m.id }, [m.label])),
  );

  picker.addEventListener('change', () => {
    const mod = byId(picker.value);
    if (!mod) return;
    // Start from the user's saved settings for that module (cities, calendar URL, etc.).
    const seed = store.get(`module:${mod.id}`, mod.defaults);
    sections = addCustomSection(sections, mod.id, seed);
    open.add(sections.at(-1).uid);
    picker.value = '';
    commit();
    paint();
  });

  /* ---------- Ticket actions (duplicate / delete) ---------- */

  const dupBtn = el('rc-button', { size: 's', appearance: 'outlined', variant: 'neutral' }, [
    el('rc-icon', { slot: 'start', name: 'copy' }),
    'Dupliquer',
  ]);
  dupBtn.addEventListener('click', onDuplicate);

  const delBtn = el('rc-button', { size: 's', appearance: 'outlined', variant: 'danger' }, [
    el('rc-icon', { slot: 'start', name: 'trash' }),
    'Supprimer',
  ]);
  delBtn.addEventListener('click', onDelete);

  const actions = el('div', { class: 'rc-cluster rc-gap-s ticket-composer-actions' }, [dupBtn, delBtn]);

  container.replaceChildren(head, list, picker, actions);

  /* ---------- Settings of one section ---------- */

  function mountSettings(box, mod, inst) {
    const token = {};
    box._token = token;
    const draw = async () => {
      let schema = mod.controls ?? [];
      if (typeof schema === 'function') {
        const result = schema(inst.values);
        if (result instanceof Promise) {
          box.replaceChildren(el('rc-spinner'));
          try {
            schema = await result;
          } catch (err) {
            schema = [{ type: 'callout', variant: 'danger', text: err.message ?? String(err) }];
          }
          if (box._token !== token) return;
        } else {
          schema = result;
        }
      }
      renderControls(box, schema, inst.values, commit, draw);
    };
    draw();
  }

  /* ---------- Cards ---------- */

  function card(inst, index) {
    const mod = byId(inst.module);
    const settings = el('div', { class: 'rc-stack rc-gap-l' });
    const details = el('rc-details', { summary: 'Réglages', appearance: 'plain', size: 's' }, [settings]);
    let mounted = false;
    const ensureMounted = () => {
      if (mounted) return;
      mounted = true;
      mountSettings(settings, mod, inst);
    };
    if (open.has(inst.uid)) {
      details.toggleAttribute('open', true);
      ensureMounted();
    }
    details.addEventListener('rc-show', () => {
      open.add(inst.uid);
      ensureMounted();
    });
    details.addEventListener('rc-hide', () => open.delete(inst.uid));

    const grip = el('span', { class: 'composer-grip', title: 'Glisser pour déplacer' }, [el('rc-icon', { name: 'grip-vertical', label: 'Déplacer' })]);
    const bar = el('div', { class: 'composer-bar' }, [
      grip,
      el('span', { class: 'composer-name' }, [el('rc-icon', { name: mod.icon }), mod.label]),
      iconButton('arrow-up', `Monter ${mod.label}`, () => move(inst.uid, index - 1)),
      iconButton('arrow-down', `Descendre ${mod.label}`, () => move(inst.uid, index + 1)),
      iconButton('trash', `Retirer ${mod.label}`, () => {
        sections = removeCustomSection(sections, inst.uid);
        commit();
        paint();
      }),
    ]);
    const node = el('div', { class: 'composer-card', 'data-uid': inst.uid }, [bar, details]);

    grip.addEventListener('pointerdown', () => (node.draggable = true));
    node.addEventListener('dragend', () => {
      node.draggable = false;
      node.classList.remove('dragging');
      clearMarks();
    });
    node.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', inst.uid);
      e.dataTransfer.effectAllowed = 'move';
      node.classList.add('dragging');
    });
    return node;
  }

  function move(uid, to) {
    sections = moveCustomSection(sections, uid, to);
    commit();
    paint();
  }

  /* ---------- Drag and drop ---------- */

  const cardsOtherThan = (uid) => [...list.querySelectorAll('.composer-card')].filter((c) => c.dataset.uid !== uid);
  const clearMarks = () => list.querySelectorAll('.drop-before, .drop-end').forEach((n) => n.classList.remove('drop-before', 'drop-end'));
  const indexAt = (uid, y) => cardsOtherThan(uid).filter((c) => y > c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2).length;

  list.addEventListener('dragover', (e) => {
    const uid = list.querySelector('.dragging')?.dataset.uid;
    if (!uid) return;
    e.preventDefault();
    clearMarks();
    const others = cardsOtherThan(uid);
    const at = indexAt(uid, e.clientY);
    (others[at] ?? list).classList.add(others[at] ? 'drop-before' : 'drop-end');
  });
  list.addEventListener('drop', (e) => {
    const uid = e.dataTransfer.getData('text/plain');
    if (!sections.some((s) => s.uid === uid)) return;
    e.preventDefault();
    move(uid, indexAt(uid, e.clientY));
  });

  function paint() {
    list.replaceChildren(...sections.map(card));
    if (!sections.length) list.append(el('p', { class: 'composer-empty' }, ['Aucun module : ajoute-en un ci-dessous.']));
  }
  paint();
}
