# Miaouleau

A small web app that prints the ticket of the day, and other small things, on a Bluetooth thermal printer: a **cat printer** (MX06 and relatives, 48 mm, 384 dots, 203 dpi, 1 bit).

Made for one person, one printer. It started as a fork of [clawfire/rouleau](https://github.com/clawfire/rouleau) by Thibault Milan (MIT, see `LICENSE`) and was then rebuilt from a blank page.

Vanilla JS, [Vite](https://vite.dev), a few in-house components (`src/ui/kit`). Fonts and icons are bundled. The UI is in French.

## What is in it

The home page shows **today's ticket** (the morning ticket, composed by each person) with a print button, then the other modules:

Weather (today & tomorrow, moon phase), air quality / UV / pollens, agenda, ephemeris, name day (Fête du jour), French Republican calendar, seasonal fruits & vegetables, countdown, shopping list, lined notes, evening sky map, 203 dpi ruler, QR codes, photo lab, oracle, album of the day (orph.ee), plant of signature, Midjourney draw.

## Quick start

```bash
npm install
npm run dev     # http://localhost:5173 (no PHP: settings stay in this browser)
npm test
npm run build   # site in dist/, with the PHP of public/api/ inside
```

## Accounts and hosting

It runs on any PHP 8.2+ host, for example [YunoHost](https://yunohost.org) with My Webapp. Miaouleau has its own accounts: an administrator creates them, and each one has its own settings, kept on the server. No database. See [docs/yunohost.md](docs/yunohost.md) (in French).

## Printing

**Imprimer** sends the ticket over Web Bluetooth (Chrome or Edge, HTTPS). Close the printer's phone app first: a BLE printer accepts one connection at a time. **PNG** saves a 1-bit image. The cat printer protocol is in `src/print/cat.js`; *Intensité* sets how dark it prints (10 is the maximum).

## Architecture

```
module.blocks(values) ─► blocks[] ─► renderTicket() ─► Bitmap (1-bit, 384 px)
                                                         ├─► preview canvas
                                                         ├─► PNG
                                                         └─► cat printer ─► Bluetooth
```

See `AGENTS.md` for the rules of the engine and the design system.

## Licence

Miaouleau is a fork of [Rouleau](https://github.com/clawfire/rouleau), © 2026 Thibault Milan, under the MIT licence (`LICENSE`). The app says so at the bottom of every page, and the build puts that licence and those of the bundled fonts, icons and libraries in `assets/licences.txt`.
