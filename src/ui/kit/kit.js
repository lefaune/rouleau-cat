/**
 * Miaouleau's own components (`<rc-*>`): thin custom elements around native controls, no dependency.
 *
 * - Form fields share `label`, `hint`, `value` / `checked` and fire `input` / `change` on the host.
 * - `<rc-details>` and `<rc-dialog>` fire `rc-show`, `rc-hide`, `rc-after-show`, `rc-after-hide` (not bubbling).
 * - `<rc-tag>`, `<rc-badge>`, `<rc-callout>`, `<rc-card>`, `<rc-spinner>` are plain tags styled in `kit.css`.
 */
import './kit.css';
import shadowCss from './shadow.css?inline';
import { iconSvg } from './icons.js';

const sheet = new CSSStyleSheet();
sheet.replaceSync(shadowCss);

class Base extends HTMLElement {
  static html = '';
  /** Focusing the host focuses the native control inside. Off when the host itself takes the focus. */
  static delegatesFocus = true;
  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open', delegatesFocus: this.constructor.delegatesFocus });
    root.adoptedStyleSheets = [sheet];
    root.innerHTML = this.constructor.html;
  }
  $(sel) {
    return this.shadowRoot.querySelector(sel);
  }
  connectedCallback() {
    this.sync();
  }
  attributeChangedCallback() {
    this.sync();
  }
  sync() {}
}

/** Boolean properties mirrored by an attribute. */
function reflect(cls, ...names) {
  for (const name of names) {
    Object.defineProperty(cls.prototype, name, {
      get() {
        return this.hasAttribute(name);
      },
      set(on) {
        this.toggleAttribute(name, Boolean(on));
      },
    });
  }
}

/* ---------- Icon, button ---------- */

class Icon extends Base {
  static observedAttributes = ['name', 'family', 'label'];
  sync() {
    this.shadowRoot.innerHTML = iconSvg(this.getAttribute('name'), this.getAttribute('family')) ?? '';
    const svg = this.$('svg');
    if (!svg) return;
    svg.setAttribute('fill', 'currentColor');
    const label = this.getAttribute('label');
    if (label) {
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', label);
    } else svg.setAttribute('aria-hidden', 'true');
  }
}

class Button extends Base {
  static observedAttributes = ['href', 'target', 'rel', 'disabled', 'loading', 'aria-label'];
  static html = '<slot name="start"></slot><slot></slot>';
  sync() {
    const link = this.hasAttribute('href');
    let base = this.$('.base');
    if (base?.localName !== (link ? 'a' : 'button')) {
      const next = document.createElement(link ? 'a' : 'button');
      next.className = 'base';
      next.setAttribute('part', 'base');
      next.innerHTML = Button.html;
      this.shadowRoot.replaceChildren(next);
      base = next;
    }
    for (const a of ['href', 'target', 'rel', 'aria-label']) {
      if (this.hasAttribute(a)) base.setAttribute(a, this.getAttribute(a));
      else base.removeAttribute(a);
    }
    if (!link) {
      base.type = 'button';
      base.disabled = this.disabled || this.loading;
    }
    base.setAttribute('aria-busy', String(this.loading));
  }
}
reflect(Button, 'disabled', 'loading');

/* ---------- Form fields ---------- */

const FIELD = (control) => `
  <label class="field">
    <span class="label" part="form-control-label"></span>
    ${control}
    <span class="hint"></span>
  </label>`;

/** Wraps the native control marked `.control`. */
class Field extends Base {
  static observedAttributes = ['label', 'hint'];
  constructor() {
    super();
    this.control = this.$('.control');
    // `input` crosses the shadow boundary by itself, `change` does not.
    this.control?.addEventListener('change', () => this.dispatchEvent(new Event('change', { bubbles: true })));
  }
  /** Attributes handed over to the native control. */
  static passed = [];
  sync() {
    for (const part of ['label', 'hint']) {
      const node = this.$(`.${part}`);
      if (!node) continue;
      node.textContent = this.getAttribute(part) ?? '';
      node.hidden = !node.textContent;
    }
    for (const a of this.constructor.passed) if (this.hasAttribute(a)) this.control.setAttribute(a, this.getAttribute(a));
  }
  get value() {
    return this.control.value;
  }
  set value(v) {
    this.control.value = v ?? '';
  }
}

class Input extends Field {
  static html = FIELD('<span class="row"><input class="control"><button type="button" class="step reveal" hidden></button></span>');
  static passed = ['type', 'placeholder', 'autocomplete', 'inputmode'];
  constructor() {
    super();
    const reveal = this.$('.reveal');
    this.paintReveal = () => {
      const hidden = this.control.type === 'password';
      reveal.innerHTML = iconSvg(hidden ? 'eye' : 'eye-slash');
      reveal.setAttribute('aria-label', hidden ? 'Afficher' : 'Masquer');
    };
    reveal.addEventListener('click', () => {
      this.control.type = this.control.type === 'password' ? 'text' : 'password';
      this.paintReveal();
    });
  }
  sync() {
    super.sync();
    this.paintReveal?.();
    this.$('.reveal').hidden = !this.hasAttribute('password-toggle');
  }
}

class Textarea extends Field {
  static html = FIELD('<textarea class="control"></textarea>');
  static passed = ['rows', 'placeholder'];
}

class DateInput extends Field {
  static html = FIELD('<input class="control" type="date">');
}

class NumberInput extends Field {
  static html = FIELD(`<span class="row">
    <button type="button" class="step" data-by="-1" aria-label="Moins">${iconSvg('minus')}</button>
    <input class="control" type="number">
    <button type="button" class="step" data-by="1" aria-label="Plus">${iconSvg('plus')}</button>
  </span>`);
  static passed = ['min', 'max', 'step', 'inputmode'];
  constructor() {
    super();
    for (const btn of this.shadowRoot.querySelectorAll('.step')) {
      btn.addEventListener('click', () => {
        if (btn.dataset.by === '1') this.control.stepUp();
        else this.control.stepDown();
        this.dispatchEvent(new Event('input', { bubbles: true }));
        this.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
  }
}

class Slider extends Field {
  static html = FIELD('<span class="row"><input class="control" type="range"><output></output></span>');
  static passed = ['min', 'max', 'step'];
  #wanted = null;
  constructor() {
    super();
    this.control.addEventListener('input', () => {
      this.#wanted = this.control.value;
      this.#paint();
    });
  }
  #paint() {
    this.$('output').textContent = this.control.value;
  }
  sync() {
    super.sync();
    // The native range clamps to its bounds: apply the value again once they are known.
    if (this.#wanted !== null) this.control.value = this.#wanted;
    this.#paint();
  }
  get value() {
    return Number(this.control.value);
  }
  set value(v) {
    this.#wanted = v;
    this.sync();
  }
}

class Select extends Field {
  static html = FIELD('<select class="control"></select>');
  #wanted = '';
  constructor() {
    super();
    this.control.addEventListener('change', () => (this.#wanted = this.control.value));
  }
  sync() {
    super.sync();
    const options = [...this.querySelectorAll('rc-option')].map((o) => new Option(o.textContent, o.getAttribute('value')));
    const known = options.some((o) => o.value === this.#wanted);
    if (!known) {
      const none = new Option(this.getAttribute('placeholder') ?? '', '');
      none.disabled = true;
      options.unshift(none);
    }
    this.control.replaceChildren(...options);
    this.control.value = known ? this.#wanted : '';
  }
  get value() {
    return this.control.value;
  }
  set value(v) {
    this.#wanted = String(v ?? '');
    this.sync();
  }
}

class FileInput extends Field {
  static html = FIELD('<input class="control" type="file">');
  static passed = ['accept'];
  get files() {
    return this.control.files;
  }
  setCustomValidity(message) {
    this.control.setCustomValidity(message);
  }
  reportValidity() {
    return this.control.reportValidity();
  }
}

class Checkbox extends Field {
  static html = `<label class="check"><input class="control" type="checkbox"><span><slot></slot><span class="hint"></span></span></label>`;
  get checked() {
    return this.control.checked;
  }
  set checked(on) {
    this.control.checked = Boolean(on);
  }
}

class Switch extends Checkbox {
  static html = Checkbox.html.replace('type="checkbox"', 'type="checkbox" role="switch"');
}

const GROUP = (role) => `
  <div class="field" role="${role}" aria-labelledby="label">
    <span class="label" id="label" part="form-control-label"></span>
    <div class="options"><slot></slot></div>
    <span class="hint"></span>
  </div>`;

class CheckboxGroup extends Field {
  static html = GROUP('group');
}

class Radio extends Base {
  static delegatesFocus = false;
  constructor() {
    super();
    this.shadowRoot.innerHTML = '<slot></slot>';
  }
  sync() {
    this.setAttribute('role', 'radio');
  }
}

class RadioGroup extends Field {
  static html = GROUP('radiogroup');
  #value = null;
  constructor() {
    super();
    this.addEventListener('click', (e) => this.#pick(e.target.closest('rc-radio')));
    this.addEventListener('keydown', (e) => {
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      const radio = e.target.closest('rc-radio');
      if (!radio || (!by && e.key !== ' ' && e.key !== 'Enter')) return;
      e.preventDefault();
      const all = this.#radios();
      const next = by ? all[(all.indexOf(radio) + by + all.length) % all.length] : radio;
      next.focus();
      this.#pick(next);
    });
  }
  #radios() {
    return [...this.querySelectorAll('rc-radio')];
  }
  #pick(radio) {
    if (!radio || radio.getAttribute('value') === this.value) return;
    this.value = radio.getAttribute('value');
    this.dispatchEvent(new Event('input', { bubbles: true }));
    this.dispatchEvent(new Event('change', { bubbles: true }));
  }
  sync() {
    super.sync();
    const radios = this.#radios();
    const current = radios.find((r) => r.getAttribute('value') === this.value);
    radios.forEach((r, i) => {
      r.setAttribute('aria-checked', String(r === current));
      r.tabIndex = r === current || (!current && i === 0) ? 0 : -1;
    });
  }
  get value() {
    return this.#value ?? this.getAttribute('value');
  }
  set value(v) {
    this.#value = String(v);
    this.sync();
  }
}

/* ---------- Disclosure, dialog ---------- */

class Details extends Base {
  static observedAttributes = ['summary', 'open'];
  static html = `<details>
    <summary part="summary"><slot name="summary"></slot><span class="chevron">${iconSvg('chevron-down')}</span></summary>
    <div part="content"><slot></slot></div>
  </details>`;
  constructor() {
    super();
    const native = this.$('details');
    native.addEventListener('toggle', () => {
      this.open = native.open;
      for (const type of native.open ? ['rc-show', 'rc-after-show'] : ['rc-hide', 'rc-after-hide']) this.dispatchEvent(new Event(type));
    });
  }
  sync() {
    this.$('slot[name=summary]').textContent = this.getAttribute('summary') ?? '';
    this.$('details').open = this.open;
  }
}
reflect(Details, 'open');

class Dialog extends Base {
  static observedAttributes = ['label', 'open'];
  static html = `<dialog aria-labelledby="title">
    <header><h2 id="title"></h2><button type="button" class="step" data-close aria-label="Fermer">${iconSvg('xmark')}</button></header>
    <div class="body"><slot></slot></div>
    <footer><slot name="footer"></slot></footer>
  </dialog>`;
  constructor() {
    super();
    const native = this.$('dialog');
    native.addEventListener('close', () => {
      this.open = false;
      this.dispatchEvent(new Event('rc-after-hide'));
    });
    // A click on the dialog element itself is a click on the backdrop (its content covers all the rest).
    native.addEventListener('click', (e) => (e.target === native || e.target.closest('[data-close]')) && native.close());
    this.addEventListener('click', (e) => e.target.closest('[data-dialog="close"]') && native.close());
  }
  sync() {
    const native = this.$('dialog');
    this.$('h2').textContent = this.getAttribute('label') ?? '';
    if (!this.isConnected || native.open === this.open) return;
    if (this.open) native.showModal();
    else native.close();
  }
}
reflect(Dialog, 'open');

for (const [tag, cls] of Object.entries({
  icon: Icon,
  button: Button,
  input: Input,
  textarea: Textarea,
  'date-input': DateInput,
  'number-input': NumberInput,
  slider: Slider,
  select: Select,
  'file-input': FileInput,
  checkbox: Checkbox,
  switch: Switch,
  'checkbox-group': CheckboxGroup,
  radio: Radio,
  'radio-group': RadioGroup,
  details: Details,
  dialog: Dialog,
})) customElements.define(`rc-${tag}`, cls);
