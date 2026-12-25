# Rouleau — notes for AI agents

## Context

- Personal project. Target printer: a cat printer, model MX06 (384 dots wide, 203 dpi, 1-bit, continuous roll). The Phomemo T02 of the original project (clawfire/rouleau) still works.
- Cat printer protocol: `src/print/cat.js`, tests in `tests/cat.test.js`.
- T02 companion driver: https://github.com/clawfire/phomemo-t02-macos (the wire protocol in `src/print/raster.js` mirrors its `t02bridge/protocol.py`; keep them in sync).
- UI language: French. Code, comments and repo docs: English.

## Design system

- UI is built with the in-house `<rc-*>` components of `src/ui/kit/` (native controls in a shadow root). No UI dependency: do not bring Web Awesome back.
- Icons are Font Awesome Free SVGs bundled at build time: a new icon name must be added to the list in `src/ui/kit/icons.js`.
- Light/dark follows the OS (`src/main.js`). Use the `--rc-*` tokens and `rc-*` layout utilities of `kit.css`; literal colours only there, plus `--paper` and the ink in `src/styles.css`.

## Engine rules

- Modules return blocks; they never touch pixels directly (use the `draw` block if needed).
- Text → threshold. Images and greys → dither. Never dither text.
- Bitmaps are 1 byte per pixel, `1 = burn`. Packing to printer bytes happens only in `print/raster.js` (MSB first) and `print/cat.js` (LSB first).
- Keep everything 384 px wide; no horizontal inset by default (the printer has physical margins).
- Typography: use `TYPE` from `src/fonts.js`. Text ≥ 18 px. Section headers are black bands (`invert`), solid at max density; `frame` for outlined bands.
- Default dither: Atkinson. Checkboxes must be drawn, not typed.
- Modules return `blocks(values)` (the ticket without its signature); `buildTicket()` in `modules/index.js` adds the shared footer. The morning ticket stacks the `blocks` of any module not flagged `composable: false` (QR and dev tools are). Its composition is saved per user (`sections` in `rouleau:module:morning`, shape and legacy migration in `modules/morning-model.js`).
- Editable modules (photo lab) set `editable: true` with `layers(values)` (text/sticker layers burnt into the bitmap by `engine/layers.js` after `renderTicket`) and `targets(values)` (photo rectangles to pan/zoom); `ui/editor.js` drives them on the preview. `transient: [keys]` values (photos) never reach localStorage. Stickers are the bundled Font Awesome icons (`engine/icons.js`). Modules can add first-level cards with `source` / `layersCard`.
- ⌘P output is split into pages of max 297 mm (driver "Ticket 48 mm" size), cut on block boundaries (`engine/paginate.js`). Bluetooth and PNG are not limited.

## Removed on purpose

The owner dropped these modules of the original project: quote, focus, workout (Hevy), Basecamp ideas, Vinted parcel, moving box, furniture label, badges, GitHub / Jira.

## Added

- Budget brick (`budget.js`, pure parsing in `budget-parse.js`): reads tables pasted from a spreadsheet, nothing fetched, text stays in localStorage.
- Album of the day (`src/orphee/core.js`): orph.ee's public `app-catalogue.json` and a Deezer cover are fetched server-side by `/api/orphee` (Netlify function, Vite middleware in dev), because orph.ee sends no CORS headers. Never read orph.ee's private data files.
- Daily tickets: painting (`tableau.js`) and creature (`creature.js`) read Wikipédia from the browser (`services/wiki.js`); botanical plate (`planche.js`) and Midjourney draw (`tirage.js`) use no network.
