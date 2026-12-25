import { defineConfig } from 'vite';

// Relative base so the build works from any sub-path (GitHub Pages, YunoHost, a USB stick…).
export default defineConfig({
  base: './',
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
