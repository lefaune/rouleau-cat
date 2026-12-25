# Rouleau

A small web app that generates things to print on a Bluetooth thermal printer with a 48 mm, 384-dot, 203 dpi head: **cat printers** (MX06 and its relatives) and the **Phomemo T02**.

Fork of [clawfire/rouleau](https://github.com/clawfire/rouleau) by Thibault Milan (MIT). It drops the paid Web Awesome Pro dependency, adds the cat printer driver and keeps fewer modules.

Built with vanilla JS, [Vite](https://vite.dev) and a handful of in-house components (`src/ui/kit`). Fonts and icons are bundled: no account, no tracking, no CDN. Weather comes from Open-Meteo, some daily tickets from Wikipédia and orph.ee; calendar calls go through a rewrite because Google sends no CORS headers.

## Quick start

```bash
npm install
npm run dev        # netlify dev: http://localhost:8888, with the /gcal rewrite of netlify.toml
npm run dev:vite   # plain Vite on http://localhost:5173 (its own proxy for /gcal)
npm run build      # static site in dist/, deployable anywhere
```

## Printing

Three outputs, from the header bar:

| Button | How it reaches the printer | Notes |
|---|---|---|
| **Imprimer** | Web Bluetooth, straight from the browser | Chrome / Edge only. The printer family is recognised once connected. |
| **⌘P** | T02 on a Mac only: system print dialog → `Phomemo T02` queue of [phomemo-t02-macos](https://github.com/clawfire/phomemo-t02-macos) | The "Ticket 48 mm" paper size is 297 mm max: longer tickets are split into pages at block boundaries. |
| **PNG** | 1-bit PNG, 384 px wide | `t02 print rouleau-*.png`, or keep it for later. |

A BLE printer accepts one connection at a time: close the phone app (or the macOS bridge) first. If your printer is not in the browser's list, switch on *Montrer tous les appareils Bluetooth* in the print settings.

Cat printers: MX05, MX06, MX08, MX09, MX10, MX11, MXTP, GB01, GB02, GB03, GT01, YT01, PD01 and SC03 speak the same protocol (`src/print/cat.js`). The code targets the **MX06**; printing works on a real one; adjust *Intensité* if it comes out too light or too dark.

## Architecture

```
module.build(values) ─► blocks[] ─► renderTicket() ─► Bitmap (1-bit, 384 px)
                                                        ├─► preview canvas
                                                        ├─► PNG
                                                        └─► cat printer or T02 job ─► Bluetooth
```

```
src/
├── engine/
│   ├── constants.js   # 384 dots, 203 dpi, mm ↔ dots
│   ├── bitmap.js      # 1-bit image, stacking, PNG export
│   ├── dither.js      # Atkinson, Floyd–Steinberg, Bayer, halftone, threshold
│   ├── blocks.js      # text, row, rule, space, image, gradient, draw
│   └── render.js      # blocks → Bitmap (loads fonts first)
├── print/
│   ├── cat.js         # cat printer wire protocol (MX06…)
│   ├── raster.js      # T02 wire protocol (port of t02bridge/protocol.py)
│   ├── bluetooth.js   # Web Bluetooth transport
│   └── system.js      # ⌘P and PNG download
├── modules/
│   ├── index.js       # registry
│   ├── specimen.js    # font specimen ticket
│   ├── morning.js     # composer: weather, agenda, priorities, games…
│   ├── qr.js          # Wi-Fi, vCard, URL, SMS, call… QR codes
│   ├── bujo.js        # bullet journal: habit tracker, week, day, key
│   └── oracle.js      # 8-ball, tarot, dice, fortune cookie (+ oracle-draw.js)
├── ui/kit/            # rc-* components, tokens, bundled icons
├── ui/controls.js     # control schema → form components
├── fonts.js           # font registry (all SIL OFL)
└── main.js            # app shell
```

### The one rule

**Text is thresholded, images are dithered.** Dithering text makes it fizzle on a thermal head; thresholding a photo flattens it. Blocks know which one they are.

### Writing a module

```js
// src/modules/hello.js
import { text, rule } from '../engine/blocks.js';

export default {
  id: 'hello',
  label: 'Hello',
  icon: 'hand',                       // Font Awesome Free name, listed in ui/kit/icons.js
  description: 'A tiny example.',
  defaults: { name: 'world' },
  controls: [{ type: 'text', key: 'name', label: 'Name' }],
  build: (v) => [
    text(`Hello ${v.name}!`, { family: 'Archivo Black', size: 40, align: 'center' }),
    rule({ style: 'zigzag' }),
  ],
};
```

Then add it to `MODULES` in `src/modules/index.js`. Add `group: 'dev'` to a module meant for tuning Rouleau itself (like the font specimen): it goes into the collapsed *Développeurs* section of the menu. `build` may be `async` (fetch an API, load an image…).

Control types: `text`, `textarea`, `slider`, `switch`, `checkboxes`, `radio`, `select`, `image` (shrunk JPEG data URL), `button`, `callout`. A module can export `turn(values)` (`'cw'` | `'ccw'`) when it prints sideways: the preview then shows the ticket upright and flat.

Block builders: `text` (options include `invert` for black bands, `frame` for outlined ones), `check` (drawn checkbox row, optional write-in line), `lines` (handwriting lines), `row` (key ……… value), `rule` (`solid` · `dashed` · `dotted` · `zigzag`), `space`, `image` (dithered), `gradient`, `draw` (raw Canvas 2D).

## Modules

### Ticket du matin

Date, then the sections you pick and drag into order: **weather**, **agenda**, **three priorities** (drawn checkboxes, empty ones become write-in lines), games, oracle… Optional first name for the greeting.

- **Weather**: [Open-Meteo](https://open-meteo.com) (free, no key). Uses the browser position (allow it once, it is remembered for 6 h), or the city you type. Shows max / min, sky, rain chance, wind, 9h / 14h / 19h temperatures and sunrise / sunset.
- **Agenda**: paste the *secret address in iCal format* of your Google Calendar (Calendar settings › Integrate calendar), one per line. No OAuth. Recurring events, exceptions, cancellations and time zones are handled by [ical.js](https://github.com/kewisch/ical.js). Optionally add tomorrow. Google sends no CORS headers: `npm run dev` rewrites `/gcal` to `calendar.google.com`. The secret address gives read access to your calendar, so it stays in your browser's localStorage only.
- Without an iCal address, the preview shows a demo agenda.

### QR utilitaires

Wi-Fi, contact (vCard), link, free text, SMS, call, e-mail, WhatsApp, GPS position. Each type has its own form and produces the format a phone camera understands (`WIFI:…`, vCard 3.0, `SMSTO:…`, `tel:`, `mailto:`, `geo:`). Reserved characters are escaped; accents and emoji go through as UTF-8.

- The code is drawn module by module at an **integer** size (never under 3 dots per module, never wider than the paper), thresholded and never dithered. A grey module would not scan; the matrix comes from [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT).
- Size in mm and error correction (L / M / Q / H) are adjustable; a dense code (a full vCard is 69 × 69 modules) comes out larger than requested rather than unreadable.
- The useful details are printed under the code (network and password, name and number…), so the paper still makes sense without scanning it.
- Checked end to end: every payload type, at every correction level, and the rendered ticket bitmaps decode back to the exact payload (jsQR), including at half resolution.

### L'oracle

A ticket that answers a question, with the answer *drawn* (all in Canvas 2D, black on white, thresholded):

- **Magic 8-ball**: a black ball with its glare and its "8", the answer (Oui / Peut-être / Non + the sentence) in the round window. 17 answers.
- **Tarot**: the 22 major arcana, printed as real cards (double frame, numeral, an emblem drawn for each arcanum, name band). One card or past · present · future; a reversed card is printed upside down as a whole, and its keywords are printed under it, the right way up.
- **Dice**: real dice. A d6 has its pips, the others are drawn as polyhedra (d4 triangle, d8 and d10 diamonds, d12 pentagon with facets, d20 hexagon, d100 as a d10 with two or three digits), 1 to 8 of them, with the total.
- **Fortune cookie**: a broken cookie holding the paper slip with the fortune and six lucky numbers.

The draw is seeded: the preview and the print show the same answer until you press *Tirer à nouveau*. Drawings live in `src/modules/oracle-draw.js`.

### Bullet journal

Stickers for a bullet journal, drawn on **the grid of your notebook** (*Pas de la grille*: 5 mm = the dot grid of a Leuchtturm1917, i.e. 40 dots; for a ruled notebook, measure ten line gaps and divide by ten). Everything is built in whole cells, so rows and columns land on the dots of the page. The strips run along the tape, with the 48 mm of the head across the page.

- **Suivi d'habitudes**: *month* (one row per day, 28–31) or *week* (Mon → Sun, taller rows with the date of each). Up to 7 habits at 5 mm (fewer on a wider grid), their names written along the top; weekends in black; empty circles, dots or blank cells to fill in.
- **Semaine**: Mon → Sun with the ISO week number and the dates, **3 ruled lines a day** for tasks and notes (1 to 6), weekend days in black. Optionally fed by your Google Calendar (the iCal addresses typed in the morning ticket are reused): the week's events fill the first lines.
- **Journée**: big date, three priorities with drawn checkboxes, then ruled lines with a dot where the bullet goes (rapid logging).
- **Légende**: the key to your bullets (task, event, note, done, migrated, scheduled, priority), with your own words if you want.
- *Date de référence* picks the month, week or day (empty = today).

### Tickets du jour

Point budget (tables pasted from a spreadsheet, kept in the browser), album of the day ([orph.ee](https://orph.ee), through the `/api/orphee` relay), painting and creature of the day (Wikipédia), botanical plate and Midjourney prompt (no network). All but the Midjourney prompt can be stacked in the morning ticket.

### Spécimen de fonts

Every house font at several sizes, plus the dithering comparison.

## Print notes (tested on paper, on a T02)

| Topic | Verdict |
|---|---|
| Fonts | Atkinson Hyperlegible (body), Departure Mono (mono, receipts, tickets), Archivo Black (titles, best symbols). All SIL OFL. |
| Text size | 18 px minimum (≈ 2.3 mm). Bold doesn't bleed. Departure Mono: multiples of 11 px, so 22 px min. |
| Dithering | Atkinson by default (pure whites). Bayer and threshold work well; Floyd–Steinberg never reaches pure white; halftone is meh. |
| Solid black | Solid at max density (receipt paper); greyish at lower densities. `frame` gives an outlined band instead. |
| Checkboxes | Glyphs are too small: draw them. |
| Margins | The T02 is not borderless, so no side inset by default. |
| Density | Receipt paper → max (4). Sticker paper → dark (3). Pick the paper in the app. |

Use the `TYPE` presets from `src/fonts.js` in modules rather than raw font names.

## Suggest a module

Have an idea for a ticket, a badge, a sticker? Open a [module suggestion](https://github.com/clawfire/rouleau/issues/new?template=module-suggestion.yml) (a GitHub account is needed; the suggestion is public). The in-app page *Et plus encore* explains the project, links the macOS driver ([phomemo-t02-macos](https://github.com/clawfire/phomemo-t02-macos), written with Claude's help) and lists what leaves the browser.
