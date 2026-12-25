/** Dialog with a grid of sticker icons. `pickSticker()` resolves with an icon name, or null if dismissed. */
import { STICKERS } from '../engine/icons.js';

let dialog;
let done = null;

function build() {
  dialog = document.createElement('rc-dialog');
  dialog.setAttribute('label', 'Choisir un sticker');
  const grid = document.createElement('div');
  grid.className = 'sticker-grid';
  for (const name of STICKERS) {
    const btn = document.createElement('rc-button');
    btn.setAttribute('appearance', 'plain');
    btn.setAttribute('aria-label', name);
    btn.dataset.icon = name;
    const icon = document.createElement('rc-icon');
    icon.setAttribute('name', name);
    icon.style.fontSize = 'var(--rc-font-size-2xl)';
    btn.append(icon);
    grid.append(btn);
  }
  dialog.append(grid);
  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('rc-button');
    if (!btn) return;
    finish(btn.dataset.icon);
    dialog.open = false;
  });
  dialog.addEventListener('rc-after-hide', (e) => {
    if (e.target === dialog) finish(null);
  });
  document.body.append(dialog);
}

function finish(value) {
  const resolve = done;
  done = null;
  resolve?.(value);
}

export function pickSticker() {
  if (!dialog) build();
  finish(null);
  return new Promise((resolve) => {
    done = resolve;
    dialog.open = true;
  });
}
