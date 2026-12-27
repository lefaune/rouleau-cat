/**
 * The home page: the ticket of the day with its print button, today's plate, and an index of every module.
 * Built with DOM calls, never innerHTML.
 */
import { pickDaily } from '../services/wiki.js';
import { SIGNATURES } from '../modules/signature-data.js';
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
 * @param {{ modules: object[] }} o  every module; the morning ticket is the one on the page, the rest are listed
 * @returns {{ canvas: HTMLCanvasElement, printButton: HTMLElement, status: HTMLElement, meta: HTMLElement }}
 */
export function mountHome(container, { modules }) {
  const today = new Date();
  const [name, latin, , kind, sign, use] = SIGNATURES[pickDaily(SIGNATURES, today, 0)];

  const canvas = el('canvas', { 'aria-label': 'Aperçu du ticket du jour', role: 'img', class: 'home-ticket' });
  const printButton = el('rc-button', { variant: 'brand', size: 'l', class: 'home-print' }, ['Imprimer le ticket du jour']);
  printButton.prepend(el('rc-icon', { slot: 'start', name: 'bluetooth-b', family: 'brands' }));
  const status = el('p', { class: 'home-status', role: 'status' });
  const meta = el('p', { class: 'home-meta' });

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
      el('section', { class: 'home-ticket-col', 'aria-label': 'Ticket du jour' }, [
        el('h2', { class: 'home-label' }, ['Ticket du jour']),
        el('div', { class: 'home-paper' }, [canvas]),
        printButton,
        status,
        meta,
        el('a', { class: 'home-compose', href: '#morning' }, ['Composer ce ticket']),
      ]),
      el('section', { 'aria-label': 'Modules' }, [el('h2', { class: 'home-label' }, ['Tous les modules']), el('ol', { class: 'home-index' }, cards)]),
    ]),
  );
  return { canvas, printButton, status, meta };
}

