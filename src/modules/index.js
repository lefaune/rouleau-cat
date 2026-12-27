/**
 * Module registry.
 *
 * A module is a plain object:
 *   {
 *     id, label, icon,            // icon = Font Awesome Free name
 *     group?: 'dev',              // tools for tuning the app itself
 *     description,
 *     defaults: { ...values },
 *     controls: [ ...schema ],    // see src/ui/controls.js
 *     build(values) => blocks[]   // may be async (APIs, images…)
 *   }
 *
 * Planned modules are listed with `soon: true` so the navigation shows the roadmap.
 *
 * Composable modules implement `blocks(values)` instead of `build`: the ticket without its signature.
 * `buildTicket` adds the shared footer (unless the module sets `footer: false`), and the morning ticket
 * stacks the `blocks` of several modules under a single footer. Modules with `composable: false`
 * (QR, dev tools) keep a plain `build`.
 *   panel?(container, { values, onChange })  replaces the generic controls (the morning ticket's composer)
 */
import { footer } from './footer.js';
import morning from './morning.js';
import { PARTS } from './registry.js';

const part = (id) => PARTS.find((m) => m.id === id);

export const MODULES = [
  morning,
  part('weather'),
  part('air'),
  part('agenda'),
  part('ephemeride'),
  part('fete'),
  part('republicain'),
  part('saison'),
  part('rebours'),
  part('courses'),
  part('notes'),
  part('ciel'),
  part('regle'),
  part('qr'),
  part('photo'),
  part('oracle'),
  part('album'),
  part('signature'),
  part('tirage'),
];

export const moduleById = (id) => MODULES.find((m) => m.id === id && !m.soon) ?? MODULES[0];

/** The blocks of a whole ticket for a module. */
export async function buildTicket(mod, values) {
  if (!mod.blocks) return mod.build(values);
  const blocks = await mod.blocks(values);
  return mod.footer === false ? blocks : [...blocks, ...footer()];
}
