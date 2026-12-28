/**
 * Custom tickets: any user-defined ticket composed of one or more saveable modules
 * (all non-transient modules, including QR codes, ruler, shopping lists, countdowns, etc.).
 * No header is printed by default; an optional title/date header can be enabled per ticket.
 */
import { rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { footer } from './footer.js';
import { fontsReady } from './morning-draw.js';
import { PARTS } from './registry.js';
import { normalizeTicket, ticketTitle } from './tickets-model.js';

/** Modules that can be saved in a custom ticket (everything except dev tools and transient-only photo). */
export const SAVEABLE_PARTS = PARTS.filter((m) => !m.soon && m.group !== 'dev' && !m.transient?.length);

export const partById = (id) => SAVEABLE_PARTS.find((m) => m.id === id) ?? null;
export const defaultsOfPart = (id) => partById(id)?.defaults ?? null;
export const isSaveableModule = (mod) => Boolean(mod && SAVEABLE_PARTS.some((m) => m.id === mod.id));

const longDate = (d) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/** Human-readable summary of the modules inside a ticket, for cards on the home page. */
export function summarizeTicket(ticket) {
  const sections = ticket?.sections ?? [];
  if (!sections.length) return 'Aucun module';
  const labels = sections.map((s) => partById(s.module)?.label).filter(Boolean);
  return labels.length ? labels.join(' · ') : 'Aucun module';
}

/**
 * Build the full list of blocks (including footer when appropriate) for a custom ticket.
 * @param {object} rawTicket
 */
export async function buildCustomTicket(rawTicket) {
  const ticket = normalizeTicket(rawTicket, defaultsOfPart);
  const blocks = [];

  if (ticket.showHeader) {
    await fontsReady();
    blocks.push(text(ticketTitle(ticket), TYPE.section));
    if (ticket.showDate) {
      blocks.push(space(4), text(longDate(new Date()), { ...TYPE.caption, align: 'center' }), rule({ style: 'zigzag', thickness: 2 }));
    }
  }

  if (!ticket.sections.length) {
    if (blocks.length) blocks.push(space(8));
    blocks.push(text('Ajoute au moins un module dans les réglages.', { ...TYPE.caption, align: 'center' }));
    return [...blocks, ...footer()];
  }

  const results = await Promise.all(
    ticket.sections.map(async (section) => {
      const mod = partById(section.module);
      if (!mod) return [];
      try {
        return mod.blocks ? await mod.blocks(section.values) : await mod.build(section.values);
      } catch (err) {
        console.error(err);
        return [text(`${mod.label} : ${err.message ?? err}`, TYPE.caption)];
      }
    }),
  );

  for (const part of results) {
    if (!part?.length) continue;
    if (blocks.length) blocks.push(space(6));
    blocks.push(...part);
  }

  // Respect a standalone module's `footer: false` (e.g. calibrated ruler) when no header was added.
  const singleMod = ticket.sections.length === 1 && !ticket.showHeader ? partById(ticket.sections[0].module) : null;
  if (singleMod?.footer === false) return blocks;
  return [...blocks, ...footer()];
}
