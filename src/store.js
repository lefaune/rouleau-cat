/**
 * Settings, one JSON object per key.
 *
 * Signed in (YunoHost's SSO, read through api/me.php): the keys live in localStorage under the user's name, as a
 * cache, and every change is also sent to api/settings.php, so the settings follow the person from one device to
 * the next. Signed out, or with no server (npm run dev): localStorage only, in this browser.
 * `get` and `set` stay synchronous; call `await store.init()` once before the first `get`.
 */
const API = (name) => new URL(`api/${name}`, document.baseURI).href;
const HEADERS = { 'X-Miaouleau': '1', 'Content-Type': 'application/json' };

let user = null;
let prefix = 'miaouleau:';
let loaded = false; // never push before the server's copy was read: a stale cache would overwrite it
let state = 'local'; // 'local' | 'synced' | 'saving' | 'error'
const listeners = new Set();

const setState = (next) => {
  state = next;
  for (const fn of listeners) fn({ user, state });
};

const keyOf = (key) => `${prefix}${key}`;

/** Every key of the current user's cache, without the prefix. */
function localKeys() {
  const out = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(prefix)) {
      try {
        out[k.slice(prefix.length)] = JSON.parse(localStorage.getItem(k));
      } catch {
        /* skip a corrupt entry */
      }
    }
  }
  return out;
}

let timer = null;
let pushing = Promise.resolve();
function schedulePush() {
  if (!user) return;
  if (!loaded) return setState('error');
  setState('saving');
  clearTimeout(timer);
  timer = setTimeout(() => {
    pushing = pushing.then(async () => {
      try {
        const res = await fetch(API('settings.php'), { method: 'PUT', headers: HEADERS, credentials: 'same-origin', body: JSON.stringify({ settings: localKeys() }) });
        setState(res.ok ? 'synced' : 'error');
      } catch {
        setState('error');
      }
    });
  }, 800);
}

async function getJson(name, ms = 4000) {
  const res = await fetch(API(name), { credentials: 'same-origin', signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

export const store = {
  /** Find out who is signed in and load their settings. Never throws: on any failure the app works locally. */
  async init() {
    try {
      const me = await getJson('me.php');
      if (!me?.user) return;
      user = me.user;
      prefix = `miaouleau:${user}:`;
      const { settings } = await getJson('settings.php');
      loaded = true;
      const remote = settings && typeof settings === 'object' ? settings : {};
      if (Object.keys(remote).length) {
        for (const [k, v] of Object.entries(remote)) localStorage.setItem(keyOf(k), JSON.stringify(v));
        setState('synced');
      } else {
        schedulePush(); // first sign-in: nothing on the server yet, so keep what this browser has
        setState('synced');
      }
    } catch {
      // No API (dev server, static hosting) or the server is down: local only, and the cache of this user if any.
      if (user) setState('error');
    }
  },

  /** { user, state }: who is signed in, and whether the last save reached the server. */
  onChange(fn) {
    listeners.add(fn);
    fn({ user, state });
    return () => listeners.delete(fn);
  },

  get(key, fallback) {
    try {
      const raw = localStorage.getItem(keyOf(key));
      return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
    } catch {
      return { ...fallback };
    }
  },

  set(key, value) {
    try {
      localStorage.setItem(keyOf(key), JSON.stringify(value));
    } catch {
      // Private mode or storage disabled: settings just won't persist.
    }
    schedulePush();
  },
};
