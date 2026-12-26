/**
 * Calendar reader for ICS feeds (Google Calendar "secret address in iCal format",
 * or any other .ics URL). Recurring events, exceptions and time zones are
 * expanded with ical.js.
 *
 * Google sends no CORS headers: in dev, calendar.google.com goes through `/gcal` (vite.config.js proxy);
 * in production, through api/gcal.php on the server. Other hosts are fetched directly, which only works
 * for those that allow the origin.
 */
import ICAL from 'ical.js';

export class CalendarError extends Error {}

const MAX_OCCURRENCES = 20000; // safety net for very old daily recurrences

/** What we actually fetch, as [url, options]: webcal:// → https://, Google via the dev proxy or our server. */
function resolveUrl(raw) {
  let url;
  try {
    url = new URL(raw.trim().replace(/^webcal:/i, 'https:'));
  } catch {
    throw new CalendarError('Adresse iCal invalide.');
  }
  if (url.hostname === 'calendar.google.com') {
    if (import.meta.env.DEV) return [`/gcal${url.pathname}${url.search}`];
    // The path is the secret: in the body, so that no server log keeps it.
    const headers = { 'Content-Type': 'application/json', 'X-Miaouleau': '1' };
    return [new URL('api/gcal.php', document.baseURI).href, { method: 'POST', headers, body: JSON.stringify({ path: url.pathname }) }];
  }
  return [url.href];
}

const FEED_TTL = 5 * 60e3; // a feed is downloaded once per 5 minutes, not once per keystroke
const feeds = new Map(); // url and body → { at, promise }

async function fetchFeed(raw) {
  const [url, options] = resolveUrl(raw);
  const key = url + (options?.body ?? '');
  const hit = feeds.get(key);
  if (hit && Date.now() - hit.at < FEED_TTL) return hit.promise;
  const promise = (async () => {
    let res;
    try {
      res = await fetch(url, options);
    } catch {
      throw new CalendarError('Agenda injoignable (réseau ou CORS). Connectez-vous, ou lancez `npm run dev` pour passer par le proxy.');
    }
    if (!res.ok) throw new CalendarError(`L'agenda a répondu ${res.status}. Vérifie l'adresse secrète.`);
    return res.text();
  })();
  feeds.set(key, { at: Date.now(), promise });
  promise.catch(() => feeds.delete(key));
  return promise;
}

/** Forget downloaded feeds (e.g. after editing the calendar). */
export const clearCalendarCache = () => feeds.clear();

/** ical.js time → JS Date. Floating dates (all-day) become local midnight. */
function toDate(time) {
  return time.isDate ? new Date(time.year, time.month - 1, time.day) : time.toJSDate();
}

/**
 * Events overlapping [from, to) in one ICS feed, sorted by start.
 * @returns {{ title: string, start: Date, end: Date, allDay: boolean, location: string }[]}
 */
export function eventsBetween(icsText, from, to) {
  let root;
  try {
    root = new ICAL.Component(ICAL.parse(icsText));
  } catch {
    throw new CalendarError("Ce n'est pas un agenda iCal valide.");
  }
  for (const vtz of root.getAllSubcomponents('vtimezone')) {
    try {
      ICAL.TimezoneService.register(vtz);
    } catch {
      // Already registered by an earlier feed.
    }
  }

  const all = root.getAllSubcomponents('vevent').map((v) => new ICAL.Event(v));
  const masters = new Map();
  for (const e of all) if (!e.recurrenceId) masters.set(e.uid, e);
  for (const e of all) if (e.recurrenceId) masters.get(e.uid)?.relateException(e);

  const out = [];
  const push = (item, start, end) => {
    if (item.component.getFirstPropertyValue('status') === 'CANCELLED') return;
    const s = toDate(start);
    const e = toDate(end);
    if (e <= from || s >= to) return;
    out.push({
      title: item.summary || '(sans titre)',
      start: s,
      end: e,
      allDay: start.isDate,
      location: item.location || '',
    });
  };

  for (const master of masters.values()) {
    if (!master.isRecurring()) {
      push(master, master.startDate, master.endDate);
      continue;
    }
    const it = master.iterator();
    for (let n = 0, next = it.next(); next && n < MAX_OCCURRENCES; next = it.next(), n++) {
      const d = master.getOccurrenceDetails(next);
      if (toDate(d.startDate) >= to) break;
      push(d.item, d.startDate, d.endDate);
    }
  }
  return out.sort((a, b) => a.start - b.start || a.title.localeCompare(b.title, 'fr'));
}

/**
 * Events of the local days [day, day + days) across several ICS URLs.
 * One failing feed does not hide the others: its error is returned in `errors`.
 */
export async function agenda(urls, day, days = 1) {
  const from = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const to = new Date(day.getFullYear(), day.getMonth(), day.getDate() + days);
  const events = [];
  const errors = [];
  for (const url of urls) {
    try {
      events.push(...eventsBetween(await fetchFeed(url), from, to));
    } catch (err) {
      errors.push(err instanceof CalendarError ? err.message : String(err));
    }
  }
  events.sort((a, b) => a.start - b.start);
  return { events, errors };
}
