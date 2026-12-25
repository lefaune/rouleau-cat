/**
 * "Buy me a coffee" dialog, shown after a successful print (Bluetooth or ⌘P).
 * The checkbox opts out for good (`rouleau:coffee` in localStorage).
 */
import { COFFEE } from './about.js';
import { store } from '../store.js';

let dialog;
let optOut;

function build() {
  dialog = document.createElement('rc-dialog');
  dialog.setAttribute('label', 'Ton ticket est sorti !');
  dialog.innerHTML = `
    <div class="rc-stack rc-gap-m">
      <p>Rouleau est gratuit et le restera. Si ce ticket t’a servi ou fait sourire, tu peux m’offrir un café.</p>
      <rc-checkbox size="s">Je jure devant le dieu du café que je t’en ai déjà offert un</rc-checkbox>
    </div>
    <div slot="footer" class="rc-stack rc-gap-m" style="inline-size: 100%">
      <div class="rc-cluster rc-gap-s" style="justify-content: flex-end">
        <rc-button appearance="plain" data-dialog="close">Plus tard</rc-button>
        <rc-button variant="brand" appearance="accent" href="${COFFEE}" target="_blank" rel="noopener noreferrer">
          <rc-icon slot="start" name="mug-hot"></rc-icon>
          Offrir un café
        </rc-button>
      </div>
      <a href="#about">Découvre pourquoi j’ai fait cet outil, propose un module, et plus encore…</a>
    </div>`;
  optOut = dialog.querySelector('rc-checkbox');
  // Any way out (button, link, Esc, backdrop) saves the checkbox; links just close the dialog.
  dialog.addEventListener('click', (e) => e.target.closest('rc-button[href], a[href]') && (dialog.open = false));
  dialog.addEventListener('rc-after-hide', (e) => {
    if (e.target !== dialog) return;
    if (optOut.checked) store.set('coffee', { done: true });
  });
  document.body.append(dialog);
}

/** Offer a coffee, unless the user swore they already did. */
export function offerCoffee() {
  if (store.get('coffee', { done: false }).done) return;
  if (!dialog) build();
  if (dialog.open) return;
  optOut.checked = false;
  dialog.open = true;
}
