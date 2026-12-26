/**
 * Settings, one JSON object per key.
 *
 * On the server: they belong to the signed-in account (api/settings.php). localStorage, under the login, is only
 * a cache that keeps `get` and `set` synchronous; signing out clears it.
 * `npm run dev` has no PHP: no account, settings stay in this browser.
 * Call `await store.init()` once before the first `get`.
 */
import { api } from './services/api.js';

const LOCAL = !!import.meta.env?.DEV;

let user = null; // { login, admin }
let prefix = 'miaouleau:local:';
let state = 'local'; // 'local' | 'synced' | 'saving' | 'error' | 'expired'
const listeners = new Set();

const notify = () => {
  for (const fn of listeners) fn({ user: user?.login ?? null, state });
};
const setState = (next) => {
  state = next;
  notify();
};

const cachedKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(prefix));

function snapshot() {
  const out = {};
  for (const k of cachedKeys()) {
    try {
      out[k.slice(prefix.length)] = JSON.parse(localStorage.getItem(k));
    } catch {
      /* skip a corrupt entry */
    }
  }
  return out;
}

let timer = null;
let pushing = Promise.resolve();

/** Send everything now. Pushes run one after the other, so the last change always wins. */
function push(options) {
  clearTimeout(timer);
  timer = null;
  pushing = pushing.then(async () => {
    try {
      await api('settings', { login: user.login, settings: snapshot() }, options);
      if (!timer) setState('synced');
    } catch (err) {
      setState(err.status === 401 || err.status === 409 ? 'expired' : 'error');
    }
  });
  return pushing;
}

export const store = {
  get user() {
    return user;
  },

  /** @returns {Promise<'ready'|'signin'|'signin-only'|'setup'|'down'>} */
  async init() {
    if (LOCAL) return 'ready';
    try {
      const session = await api('session');
      if (session.setup) return 'setup';
      if (!session.user) return session.signup ? 'signin' : 'signin-only';
      const { settings } = await api('settings');
      user = session.user;
      prefix = `miaouleau:${user.login}:`;
      // The server's copy is the truth: drop whatever this browser had kept.
      for (const k of cachedKeys()) localStorage.removeItem(k);
      for (const [k, v] of Object.entries(settings)) localStorage.setItem(prefix + k, JSON.stringify(v));
      state = 'synced';
      window.addEventListener('pagehide', () => timer && push({ keepalive: true }));
      return 'ready';
    } catch (err) {
      return err.status === 401 ? 'signin' : 'down';
    }
  },

  /** Save what is pending, close the session, and leave nothing of this account in the browser. */
  async signOut() {
    if (timer) await push();
    await pushing;
    await api('session', { action: 'logout' });
    for (const k of cachedKeys()) localStorage.removeItem(k);
    localStorage.removeItem('miaouleau:geo');
    location.assign(location.pathname);
  },

  /** { user, state }: the login, and whether the last change reached the server. */
  onChange(fn) {
    listeners.add(fn);
    fn({ user: user?.login ?? null, state });
    return () => listeners.delete(fn);
  },

  get(key, fallback) {
    try {
      const raw = localStorage.getItem(prefix + key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
    } catch {
      return { ...fallback };
    }
  },

  set(key, value) {
    try {
      localStorage.setItem(prefix + key, JSON.stringify(value));
    } catch {
      // Private mode or storage disabled: settings just won't persist.
    }
    if (!user) return;
    setState('saving');
    clearTimeout(timer);
    timer = setTimeout(push, 800);
  },
};
