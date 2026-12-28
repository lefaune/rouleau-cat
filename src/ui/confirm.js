/**
 * Native modal confirmation dialog for destructive actions (e.g. deleting a custom ticket).
 * Uses <dialog>.showModal() so the browser manages top layer, inert background, Esc, and focus return.
 */

let dialog = null;
let heading = null;
let message = null;
let cancelBtn = null;
let confirmBtn = null;

function ensureDialog() {
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.className = 'rc-confirm-dialog';
  dialog.setAttribute('aria-labelledby', 'rc-confirm-title');

  heading = document.createElement('h1');
  heading.id = 'rc-confirm-title';
  heading.className = 'rc-confirm-title';

  message = document.createElement('p');
  message.className = 'rc-confirm-body';

  const form = document.createElement('form');
  form.method = 'dialog';
  form.className = 'rc-confirm-actions';

  cancelBtn = document.createElement('button');
  cancelBtn.type = 'submit';
  cancelBtn.value = 'cancel';
  cancelBtn.className = 'rc-confirm-btn';
  cancelBtn.autofocus = true;

  confirmBtn = document.createElement('button');
  confirmBtn.type = 'submit';
  confirmBtn.value = 'confirm';
  confirmBtn.className = 'rc-confirm-btn rc-confirm-danger';

  form.append(cancelBtn, confirmBtn);
  dialog.append(heading, message, form);
  document.body.append(dialog);
  return dialog;
}

/**
 * Ask the user to confirm a destructive action.
 * @param {{ title: string, body?: string, confirmLabel?: string, cancelLabel?: string }} o
 * @returns {Promise<boolean>}
 */
export function confirmAction({ title, body = '', confirmLabel = 'Supprimer', cancelLabel = 'Annuler' }) {
  const dlg = ensureDialog();
  heading.textContent = title;
  message.textContent = body;
  message.hidden = !body;
  cancelBtn.textContent = cancelLabel;
  confirmBtn.textContent = confirmLabel;
  dlg.returnValue = '';

  return new Promise((resolve) => {
    dlg.addEventListener(
      'close',
      () => {
        const confirmed = dlg.returnValue === 'confirm';
        dlg.returnValue = '';
        resolve(confirmed);
      },
      { once: true },
    );
    dlg.showModal();
    cancelBtn.focus();
  });
}
