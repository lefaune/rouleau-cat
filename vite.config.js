import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { OrpheeError, fetchPick } from './src/orphee/core.js';

// Dev-only twin of public/api/orphee.php (the PHP is what runs in production).
const orpheeDev = {
  name: 'miaouleau-orphee-dev',
  configureServer(server) {
    server.middlewares.use('/api/orphee', async (req, res) => {
      const q = new URL(req.url, 'http://localhost').searchParams;
      const send = (status, data) => {
        res.statusCode = status;
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(data));
      };
      try {
        send(200, await fetchPick({ seed: q.get('seed') }));
      } catch (err) {
        const e = err instanceof OrpheeError ? err : new OrpheeError('network', 'Erreur inattendue côté serveur.');
        send(e.code === 'bad-request' ? 400 : 502, { error: { code: e.code, message: e.message } });
      }
    });
  },
};

/** assets/licences.txt: the original project's licence, then those of everything the build bundles. */
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').trim();
function licences() {
  const mit = read('./LICENSE');
  const parts = [['Miaouleau, fork de Rouleau (https://github.com/clawfire/rouleau)', mit]];
  const { dependencies } = JSON.parse(read('./package.json'));
  for (const name of [...Object.keys(dependencies), '@fortawesome/fontawesome-free']) {
    const dir = `./node_modules/${name}`;
    const file = ['LICENSE', 'LICENSE.txt'].map((f) => `${dir}/${f}`).find((f) => existsSync(new URL(f, import.meta.url)));
    // qrcode-generator (MIT) ships its notice in the source header only.
    const text = file ? read(file) : name === 'qrcode-generator' ? mit.replace(/^Copyright.*$/m, 'Copyright (c) 2009 Kazuhiko Arase') : null;
    if (!text) throw new Error(`No licence found for ${name}: add it to licences() in vite.config.js`);
    parts.push([`${name} (https://www.npmjs.com/package/${name})`, text]);
  }
  parts.push(['Departure Mono', read('./src/assets/fonts/departure-mono/LICENSE')]);
  return `\uFEFF${parts.map(([title, text]) => `${'='.repeat(78)}\n${title}\n${'='.repeat(78)}\n\n${text}\n`).join('\n')}`;
}
const licencesFile = {
  name: 'miaouleau-licences',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'assets/licences.txt', source: licences() });
  },
  configureServer(server) {
    server.middlewares.use('/assets/licences.txt', (_req, res) => {
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      res.end(licences());
    });
  },
};

/**
 * Content Security Policy of the built page: only our own scripts run, even if some text ever got through as markup.
 * Built page only: the dev server needs inline scripts. connect-src stays open to https because an agenda can be on
 * any host that allows it. YunoHost's nginx already sends the anti-framing header, which a <meta> cannot.
 */
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https://upload.wikimedia.org",
  "connect-src 'self' https:",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
const cspMeta = {
  name: 'miaouleau-csp',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
};

// Relative base so the build works from any sub-path (GitHub Pages, YunoHost My Webapp, a USB stick…).
export default defineConfig({
  base: './',
  plugins: [orpheeDev, licencesFile, cspMeta],
  build: {
    target: 'es2022',
  },
  server: {
    proxy: {
      // Google Calendar iCal feeds (secret address) send no CORS headers: /gcal/calendar/ical/... → https://calendar.google.com/calendar/ical/...
      '/gcal': {
        target: 'https://calendar.google.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/gcal/, ''),
      },
    },
  },
});
