/**
 * The home page: the ticket of the day with its print button, today's plate,
 * the user's saved custom tickets ("Mes tickets"), and an index of every module.
 * Built with DOM calls, never innerHTML.
 */
import { summarizeTicket } from '../modules/custom-ticket.js';
import { SIGNATURES } from '../modules/signature-data.js';
import { ticketTitle } from '../modules/tickets-model.js';
import { pickDaily } from '../services/wiki.js';
import { plate } from './plates.js';
import { symbol } from './symbols.js';

/** Category (a line of small caps) and old sign of each module. */
const CATS = {
  weather: ['Quotidien', 'soleil'],
  air: ['Quotidien', 'jupiter'],
  agenda: ['Quotidien', 'soleil'],
  ephemeride: ['Astronomie', 'soleil'],
  fete: ['Quotidien', 'annuelle'],
  republicain: ['Herbier', 'annuelle'],
  saison: ['Herbier', 'feuille'],
  rebours: ['Quotidien', 'saturne'],
  courses: ['Quotidien', 'brin'],
  notes: ['Quotidien', 'brin'],
  ciel: ['Astronomie', 'lune'],
  regle: ['Outils', 'mars'],
  qr: ['Outils', 'mars'],
  photo: ['Loisirs', 'venus'],
  oracle: ['Loisirs', 'venus'],
  album: ['Musique', 'lune'],
  signature: ['Herbier', 'feuille'],
  tirage: ['Création', 'brin'],
};
const ORNAMENT = ['annuelle', 'mars', 'jupiter', 'saturne', 'venus', 'lune', 'soleil', 'feuille', 'brin'];

const el = (tag, attrs = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== false) node.setAttribute(k, v === true ? '' : String(v));
  node.append(...children);
  return node;
};

const longDate = (d) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/**
 * @param {HTMLElement} container
 * @param {{
 *   modules: object[],
 *   canPrint: boolean,
 *   onNewTicket: () => void,
 *   onPrintTicket: (ticket: object, button: HTMLElement) => void,
 *   onDuplicateTicket: (ticket: object) => void,
 *   onDeleteTicket: (ticket: object) => void,
 * }} o
 */
export function mountHome(container, { modules, canPrint, onNewTicket, onPrintTicket, onDuplicateTicket, onDeleteTicket }) {
  const today = new Date();
  const [name, latin, , kind, sign, use] = SIGNATURES[pickDaily(SIGNATURES, today, 0)];

  const canvas = el('canvas', { 'aria-label': 'Aperçu du ticket du jour', role: 'img', class: 'home-ticket' });
  const printButton = el('rc-button', { variant: 'brand', size: 'l', class: 'home-print' }, ['Imprimer le ticket du jour']);
  printButton.prepend(el('rc-icon', { slot: 'start', name: 'bluetooth-b', family: 'brands' }));
  const status = el('p', { class: 'home-status', role: 'status' });
  const meta = el('p', { class: 'home-meta' });

  const newTicketBtn = el('rc-button', { variant: 'brand', size: 's' }, [
    el('rc-icon', { slot: 'start', name: 'plus' }),
    'Nouveau ticket',
  ]);
  newTicketBtn.addEventListener('click', onNewTicket);

  const ticketsBody = el('div', { class: 'home-tickets-body' });

  function renderTickets(tickets) {
    if (!tickets.length) {
      ticketsBody.replaceChildren(
        el('div', { class: 'home-tickets-empty' }, [
          el('p', {}, [
            'Crée tes propres tickets — un seul module enregistré (code QR, liste de courses, compte à rebours…) ou plusieurs combinés — pour les imprimer individuellement en un clic.',
          ]),
        ]),
      );
      return;
    }

    const items = tickets.map((ticket) => {
      const title = ticketTitle(ticket);
      const summary = summarizeTicket(ticket);

      const printBtn = el('rc-button', { variant: 'brand', size: 's', disabled: !canPrint }, [
        el('rc-icon', { slot: 'start', name: 'bluetooth-b', family: 'brands' }),
        'Imprimer',
        el('span', { class: 'visually-hidden' }, [` ${title}`]),
      ]);
      printBtn.addEventListener('click', () => onPrintTicket(ticket, printBtn));

      const editLink = el('a', { class: 'home-ticket-edit', href: `#ticket/${encodeURIComponent(ticket.id)}` }, [
        el('rc-icon', { name: 'pen' }),
        'Modifier',
        el('span', { class: 'visually-hidden' }, [` ${title}`]),
      ]);

      const dupBtn = el('rc-button', { size: 's', appearance: 'plain', variant: 'neutral' }, [
        el('rc-icon', { name: 'copy', label: `Dupliquer ${title}` }),
      ]);
      dupBtn.addEventListener('click', () => onDuplicateTicket(ticket));

      const delBtn = el('rc-button', { size: 's', appearance: 'plain', variant: 'neutral' }, [
        el('rc-icon', { name: 'trash', label: `Supprimer ${title}` }),
      ]);
      delBtn.addEventListener('click', () => onDeleteTicket(ticket));

      return el('li', {}, [
        el('article', { class: 'home-ticket-card' }, [
          el('div', { class: 'home-ticket-info' }, [
            el('h3', { class: 'home-ticket-title' }, [
              el('a', { href: `#ticket/${encodeURIComponent(ticket.id)}` }, [title]),
            ]),
            el('p', { class: 'home-ticket-summary' }, [summary]),
          ]),
          el('div', { class: 'home-ticket-actions' }, [
            printBtn,
            editLink,
            el('span', { class: 'home-ticket-icons' }, [dupBtn, delBtn]),
          ]),
        ]),
      ]);
    });

    ticketsBody.replaceChildren(el('ul', { class: 'home-tickets-grid', role: 'list' }, items));
  }

  const cards = modules
    .filter((m) => m.id !== 'morning')
    .map((m, i) => {
      const [category, sign] = CATS[m.id] ?? ['Autre', 'feuille'];
      return el('li', {}, [
        el('a', { class: 'home-card', href: `#${m.id}` }, [
          el('span', { class: 'home-card-n' }, [String(i + 1).padStart(2, '0')]),
          el('span', { class: 'home-card-sign' }, [symbol(sign, 26)]),
          el('span', { class: 'home-card-title' }, [m.label]),
          el('span', { class: 'home-card-cat' }, [category]),
          el('span', { class: 'home-card-desc' }, [m.description ?? '']),
        ]),
      ]);
    });

  container.replaceChildren(
    el('header', { class: 'home-top' }, [
      el('div', {}, [
        el('h1', { id: 'home-title', class: 'home-title' }, ['miaouleau']),
        el('p', { class: 'home-sub' }, [longDate(today)]),
        el('div', { class: 'home-ornament', 'aria-hidden': 'true' }, ORNAMENT.map((s) => symbol(s, 22))),
      ]),
      el('figure', { class: 'home-plate' }, [
        plate(kind, { width: 96, label: `Gravure : ${name}` }),
        el('figcaption', {}, [
          el('b', {}, ['Plante à signature']),
          el('br'),
          el('i', {}, [latin]),
          ` · ${name}`,
          el('br'),
          `${sign} ${use}`,
        ]),
      ]),
    ]),
    el('div', { class: 'home-cols' }, [
      el('section', { class: 'home-ticket-col', 'aria-labelledby': 'home-daily-heading' }, [
        el('h2', { id: 'home-daily-heading', class: 'home-label' }, ['Ticket du jour']),
        el('div', { class: 'home-paper' }, [canvas]),
        printButton,
        status,
        meta,
        el('a', { class: 'home-compose', href: '#morning' }, ['Composer ce ticket']),
      ]),
      el('div', { class: 'home-right' }, [
        el('section', { class: 'home-tickets-section', 'aria-labelledby': 'home-tickets-heading' }, [
          el('div', { class: 'home-tickets-head' }, [
            el('h2', { id: 'home-tickets-heading', class: 'home-label' }, ['Mes tickets']),
            newTicketBtn,
          ]),
          ticketsBody,
        ]),
        el('section', { 'aria-labelledby': 'home-modules-heading' }, [
          el('h2', { id: 'home-modules-heading', class: 'home-label' }, ['Tous les modules']),
          el('ol', { class: 'home-index' }, cards),
        ]),
      ]),
    ]),
  );
  return { canvas, printButton, status, meta, renderTickets };
}
