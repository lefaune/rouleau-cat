/**
 * Pure astronomical moon phase calculation (synodic month, no network).
 * Reference new moon: 2000-01-06 18:14 UTC.
 */
const REF_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14, 0);
const SYNODIC_MONTH = 29.530588853;

export const PHASE_LABELS = [
  'Nouvelle lune',
  'Premier croissant',
  'Premier quartier',
  'Gibbeuse croissante',
  'Pleine lune',
  'Gibbeuse décroissante',
  'Dernier quartier',
  'Dernier croissant',
];

/**
 * Moon phase for a given date.
 * @param {Date} [date]
 * @returns {{ phase: number, age: number, illumination: number, index: number, label: string }}
 */
export function moonPhase(date = new Date()) {
  // Evaluate at local noon so the phase is stable throughout the calendar day.
  const noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
  const days = (noon.getTime() - REF_NEW_MOON) / 86400000;
  const age = ((days % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  const phase = age / SYNODIC_MONTH;
  const illumination = Math.round(((1 - Math.cos(phase * Math.PI * 2)) / 2) * 100);
  const index = Math.floor((phase * 8 + 0.5) % 8);
  return { phase, age, illumination, index, label: PHASE_LABELS[index] };
}
