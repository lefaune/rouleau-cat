/**
 * Countdown calculations for predetermined recurring events and custom target dates.
 * Uses calendar-day UTC arithmetic so DST changes never shift day counts.
 */

export const PRESETS = [
  { id: 'weekend', label: 'Prochain week-end' },
  { id: 'nouvel_an', label: 'Nouvel An', month: 0, day: 1 },
  { id: 'st_valentin', label: 'Saint-Valentin', month: 1, day: 14 },
  { id: 'printemps', label: 'Printemps', month: 2, day: 20 },
  { id: 'premier_mai', label: '1er mai', month: 4, day: 1 },
  { id: 'ete', label: 'Solstice d’été · Fête de la musique', month: 5, day: 21 },
  { id: 'quatorze_juillet', label: '14 juillet', month: 6, day: 14 },
  { id: 'automne', label: 'Automne', month: 8, day: 22 },
  { id: 'halloween', label: 'Halloween', month: 9, day: 31 },
  { id: 'hiver', label: 'Solstice d’hiver', month: 11, day: 21 },
  { id: 'noel', label: 'Noël', month: 11, day: 25 },
  { id: 'custom', label: 'Évènement personnalisé…' },
];

const utcDay = (y, m, d) => Date.UTC(y, m, d);

/** Parse "YYYY-MM-DD" or "DD/MM/YYYY" to a local Date, or null if invalid. */
export function parseTargetDate(raw) {
  const s = String(raw ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  return null;
}

/** Whole calendar days from `from` to `target` (can be negative if `target` is in the past). */
export function daysBetween(from, target) {
  const a = utcDay(from.getFullYear(), from.getMonth(), from.getDate());
  const b = utcDay(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((b - a) / 86400000);
}

/**
 * Resolve a preset (or custom date) to { label, targetDate, daysLeft }.
 */
export function resolveCountdown(presetId, { from = new Date(), customTitle = '', customDate = '' } = {}) {
  if (presetId === 'custom') {
    const target = parseTargetDate(customDate);
    if (!target) return null;
    return {
      label: String(customTitle ?? '').trim() || 'Évènement',
      targetDate: target,
      daysLeft: daysBetween(from, target),
    };
  }

  if (presetId === 'weekend') {
    const dow = from.getDay(); // 0=Sun .. 6=Sat
    const add = dow === 6 || dow === 0 ? 0 : 6 - dow;
    const target = new Date(from.getFullYear(), from.getMonth(), from.getDate() + add);
    return { label: 'Week-end', targetDate: target, daysLeft: add };
  }

  const preset = PRESETS.find((p) => p.id === presetId && p.month !== undefined) ?? PRESETS[1];
  let target = new Date(from.getFullYear(), preset.month, preset.day);
  if (daysBetween(from, target) < 0) {
    target = new Date(from.getFullYear() + 1, preset.month, preset.day);
  }
  return {
    label: preset.label,
    targetDate: target,
    daysLeft: daysBetween(from, target),
  };
}
