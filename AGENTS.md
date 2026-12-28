# Miaouleau — notes for AI agents

## Context

- Personal app, named Miaouleau (the GitHub repo is still `lefaune/rouleau-cat`). Target printer: a cat printer, model MX06 (384 dots wide, 203 dpi, 1-bit, continuous roll).
- Cat printer protocol: `src/print/cat.js`, tests in `tests/cat.test.js`. This driver is proven on the owner's real MX06: keep it.
- UI language: French. Code, comments and repo docs: English.
- `LICENSE` keeps Thibault Milan's copyright (the project is a fork of clawfire/rouleau). The footer of every page says so and links `assets/licences.txt`, which `vite.config.js` builds from `LICENSE` and the licences of every bundled dependency. Keep all three: a new dependency or font needs its licence there.
- Hosting: YunoHost with My Webapp, open to visitors (`docs/yunohost.md`, in French for the owner). No Netlify, no database.
- Accounts are Miaouleau's own (the owner refused YunoHost's SSO), with open sign-up (`signup.php`, ordinary accounts only, no approval: the owner's choice) and management by an administrator. Sign-up needs the accessible captcha of `_captcha.php` / `src/services/captcha.js` (a proof of work, no puzzle, no third party) and is limited per address, per day and in total. All of the security is in `public/api/` (`_lib.php`: files, sessions, attempts): every endpoint but `session.php` and `signup.php` starts with `require_user()` or `require_admin()`, every write goes through `post_body()`. The first administrator needs a code written on the server. `tests/accounts.test.js` runs the real PHP. `npm run dev` has no PHP and no account.

## Design system

- UI is built with the in-house `<rc-*>` components of `src/ui/kit/` (native controls in a shadow root). No UI dependency: do not bring Web Awesome back.
- Icons are Font Awesome Free SVGs bundled at build time: a new icon name must be added to the list in `src/ui/kit/icons.js`.
- Look: "herbier": sage and moss tones, square corners, thick ink borders, Archivo Black titles, old botanical/planetary signs (`src/ui/symbols.js`) and hatched engravings (`src/ui/plates.js`, `src/modules/signature-draw.js`). Light/dark follows the OS (`src/main.js`). Use the `--rc-*` tokens and `rc-*` layout utilities of `kit.css`; literal colours only there, plus `--paper` and the ink in `src/styles.css`.
- Navigation: no sidebar. `#` is the home page (`src/ui/home.js`: ticket of the day, plate of the day, custom tickets « Mes tickets », module index); `#<module id>` is a module page; `#ticket/<id>` edits a custom ticket.

## Engine rules

- Modules return blocks; they never touch pixels directly (use the `draw` block if needed).
- Text → threshold. Images and greys → dither. Never dither text.
- Bitmaps are 1 byte per pixel, `1 = burn`. Packing to printer bytes happens only in `print/raster.js` (MSB first) and `print/cat.js` (LSB first).
- Keep everything 384 px wide; no horizontal inset by default (the printer has physical margins).
- Typography: use `TYPE` from `src/fonts.js`. Text ≥ 18 px. Section headers are black bands (`invert`), solid at max density; `frame` for outlined bands.
- Default dither: Atkinson. Checkboxes must be drawn, not typed.
- Modules return `blocks(values)` (the ticket without its signature); `buildTicket()` in `modules/index.js` adds the shared footer. The morning ticket stacks the `blocks` of any module not flagged `composable: false` (QR and dev tools are). Its composition is saved per user (`sections` in the `module:morning` setting, shape in `modules/morning-model.js`).
- Custom individual tickets (« Mes tickets », `modules/tickets-model.js`, `modules/custom-ticket.js`, `ui/ticket-composer.js`) are saved per user under the `tickets` setting (`{ items: [...] }`). Unlike the morning ticket, they accept any non-transient module (including `qr`, `regle`, `tirage`), allow duplicate modules, and print no header by default (`showHeader: false`).
- Editable modules (photo lab) set `editable: true` with `layers(values)` (text/sticker layers burnt into the bitmap by `engine/layers.js` after `renderTicket`) and `targets(values)` (photo rectangles to pan/zoom); `ui/editor.js` drives them on the preview. `transient: [keys]` values (photos) never reach localStorage. Stickers are the bundled Font Awesome icons (`engine/icons.js`). Modules can add first-level cards with `source` / `layersCard`.
- The signature at the bottom of every ticket (`modules/footer.js`) is a small ASCII cat and « Imprimé avec Miaouleau ».

## Removed on purpose

The owner dropped: quote, focus, workout (Hevy), Basecamp ideas, Vinted parcel, moving box, furniture label, badges, GitHub / Jira, budget, games (Sudoku, Star Battle, Numberlink), priorities, font specimen, bullet journal (`bujo`), painting of the day (`tableau`), creature of the day (`creature`), botanical plate (`planche`), the « Et plus encore » page and the coffee dialog, ⌘P system printing (T02), and the Netlify setup.

## Modules

weather (today/tomorrow + moon phase), air (Open-Meteo Air Quality: EAQI, UV, pollens), agenda, ephemeride, fete (French name day), republicain (French Republican calendar), saison (seasonal fruits & vegetables), rebours (multi-event countdown), courses (shopping checklist), notes (lined writing sheets), ciel (1-bit evening sky map), regle (203 dpi ruler, non-composable), qr, photo, oracle, album, signature (plant of signature), tirage. The home page ticket is the morning ticket (`morning.js`), stacking the composable ones (no duplicate sections).

- Album of the day (`src/orphee/core.js`, twin in `public/api/orphee.php`): orph.ee's public `app-catalogue.json` and a Deezer cover are fetched server-side, because orph.ee sends no CORS headers. The JS and PHP hash must agree (`tests/php.test.js`). Never read orph.ee's private data files.
- Google Calendar feeds go through `public/api/gcal.php` (POST: the address is secret and must stay out of logs; Vite proxy `/gcal` in dev).
- Daily/offline tickets: `fete.js`, `republicain.js`, `saison.js`, `rebours.js`, `regle.js`, `signature.js`, and `tirage.js` use no network; `ephemeride.js` and `ciel.js` geocode city names via Open-Meteo with an offline Paris fallback.
