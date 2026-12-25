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

// Relative base so the build works from any sub-path (GitHub Pages, YunoHost My Webapp, a USB stick…).
export default defineConfig({
  base: './',
  plugins: [orpheeDev],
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
