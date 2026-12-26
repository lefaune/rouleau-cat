/**
 * Sign-in, open sign-up, creation of the first administrator, and the account page (password, sign-out, management of the
 * accounts for an administrator). Native inputs, not rc-*: password managers do not look into shadow roots.
 */
import { api } from '../services/api.js';
import { solveCaptcha } from '../services/captcha.js';

const el = (tag, attrs = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== false) node.setAttribute(k, v === true ? '' : String(v));
  node.append(...children);
  return node;
};

const input = (label, name, attrs = {}) => el('label', {}, [label, el('input', { name, required: true, ...attrs })]);
const loginInput = (attrs = {}) => input('Identifiant', 'login', { autocapitalize: 'none', spellcheck: 'false', maxlength: 32, autocomplete: 'username', ...attrs });
const newPassword = (label = 'Mot de passe (10 caractères minimum)') => input(label, 'password', { type: 'password', autocomplete: 'new-password', minlength: 10, maxlength: 72 });
const button = (label, onClick) => {
  const b = el('button', { type: 'button' }, [label]);
  b.addEventListener('click', onClick);
  return b;
};

/** A form that sends its fields to `submit` and shows the outcome under them. */
function form(fields, label, submit) {
  const message = el('p', { class: 'account-message', role: 'status' });
  const send = el('button', { type: 'submit' }, [label]);
  const f = el('form', {}, [...fields, send, message]);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    send.disabled = true;
    message.textContent = '';
    try {
      const done = await submit(Object.fromEntries(new FormData(f)));
      message.dataset.kind = 'ok';
      message.textContent = done ?? '';
      f.reset();
    } catch (err) {
      message.dataset.kind = 'error';
      message.textContent = err.message;
    } finally {
      send.disabled = false;
    }
  });
  return f;
}

/**
 * « Je ne suis pas un robot »: one native checkbox, nothing to read, hear or solve. Ticking it starts the
 * computation; `answer()` waits for it, and starts over when the last answer was already sent.
 */
function captcha() {
  const status = el('p', { class: 'account-message', role: 'status' });
  const box = el('input', { type: 'checkbox', name: 'human', required: true, 'aria-describedby': 'captcha-hint' });
  const FRESH = 10 * 60e3; // the server accepts an answer for 15 minutes
  let current = null;
  const start = () => {
    status.textContent = 'Vérification en cours, quelques secondes…';
    const run = { at: Date.now() };
    run.answer = (async () => solveCaptcha(await api('signup')))();
    run.answer.then(
      () => current === run && (status.textContent = 'Vérification réussie.'),
      () => {
        if (current !== run) return;
        current = null;
        status.textContent = 'La vérification n’a pas abouti. Elle recommencera à l’envoi du formulaire.';
      },
    );
    current = run;
    return run;
  };
  box.addEventListener('change', () => box.checked && !current && start());
  return {
    fields: [
      el('label', { class: 'account-check' }, [box, 'Je ne suis pas un robot']),
      el('p', { id: 'captcha-hint', class: 'rc-body-s' }, ['Votre appareil fait un petit calcul. Vous n’avez rien à lire, à écouter ni à recopier.']),
      status,
    ],
    answer: () => (current && Date.now() - current.at < FRESH ? current : start()).answer,
    used() {
      current = null;
      status.textContent = '';
    },
  };
}

function showSignUp(container, back) {
  const heading = el('h1', { class: 'rc-heading-l', tabindex: '-1' }, ['Créer un compte']);
  const check = captcha();
  container.replaceChildren(
    heading,
    form([loginInput({ minlength: 2 }), newPassword(), ...check.fields], 'Créer mon compte', async ({ login, password }) => {
      const answer = await check.answer();
      try {
        await api('signup', { login, password, captcha: answer });
      } finally {
        check.used();
      }
      location.reload();
    }),
    el('p', {}, ['Notez bien votre mot de passe : Miaouleau ne demande pas d’adresse e-mail, et seul l’administrateur peut vous en donner un nouveau.']),
    el('div', { class: 'account-actions' }, [button('J’ai déjà un compte', back)]),
  );
  heading.focus();
}

/** @param {'signin'|'signin-only'|'setup'|'down'} mode */
export function showSignIn(container, mode) {
  container.hidden = false;
  const title = (t) => el('h1', { class: 'rc-heading-l' }, [t]);
  if (mode === 'down') {
    container.replaceChildren(title('Serveur indisponible'), el('p', {}, ['Miaouleau n’arrive pas à lire vos réglages. Vérifiez que PHP est activé, puis réessayez.']), button('Réessayer', () => location.reload()));
    return;
  }
  if (mode === 'setup') {
    container.replaceChildren(
      title('Créer le compte administrateur'),
      el('p', {}, ['Ouvrez par SFTP le fichier www/api/code-installation.php sur votre serveur et recopiez le code qu’il contient. Il prouve que ce serveur est le vôtre.']),
      form([input('Code d’installation', 'code', { autocomplete: 'off', spellcheck: 'false' }), loginInput(), newPassword()], 'Créer mon compte', async (v) => {
        await api('session', { action: 'setup', ...v });
        location.reload();
      }),
    );
    return;
  }
  container.replaceChildren(
    title('Connexion'),
    form([loginInput(), input('Mot de passe', 'password', { type: 'password', autocomplete: 'current-password' })], 'Se connecter', async (v) => {
      await api('session', { action: 'login', ...v });
      location.reload();
    }),
    mode === 'signin'
      ? el('section', {}, [
          el('h2', { class: 'rc-heading-m' }, ['Pas encore de compte ?']),
          el('div', { class: 'account-actions' }, [button('Créer un compte', () => showSignUp(container, () => showSignIn(container, mode)))]),
        ])
      : el('p', {}, ['Pas encore de compte ? L’administrateur les crée : une fois connecté, bouton « Comptes » en haut de la page.']),
  );
}

export function showAccount(container, user, signOut) {
  container.hidden = false;
  const status = el('p', { class: 'account-message', role: 'status', 'data-kind': 'error' });
  container.replaceChildren(
    el('header', { class: 'rc-stack rc-gap-xs' }, [
      el('a', { class: 'back-link', href: '#' }, ['← Accueil']),
      el('h1', { class: 'rc-heading-l' }, [user.login]),
      el('p', {}, [user.admin ? 'Administrateur' : 'Compte personnel']),
    ]),
    el('div', { class: 'account-actions' }, [button('Se déconnecter', () => signOut().catch((err) => (status.textContent = err.message)))]),
    status,
    ...(user.admin ? [adminSection(user)] : []),
    el('section', {}, [
      el('h2', { class: 'rc-heading-m' }, ['Changer mon mot de passe']),
      form(
        [
          el('input', { type: 'text', name: 'username', autocomplete: 'username', value: user.login, hidden: true }),
          input('Mot de passe actuel', 'current', { type: 'password', autocomplete: 'current-password' }),
          newPassword('Nouveau mot de passe (10 caractères minimum)'),
        ],
        'Changer le mot de passe',
        async ({ current, password }) => {
          await api('users', { action: 'password', current, password });
          return 'Mot de passe changé. Vos autres appareils sont déconnectés.';
        },
      ),
    ]),
  );
}

function adminSection(me) {
  const list = el('div', { class: 'rc-stack rc-gap-xs' });
  const message = el('p', { class: 'account-message', role: 'status' });

  const act = async (body, done) => {
    message.textContent = '';
    try {
      await api('users', body);
      message.dataset.kind = 'ok';
      message.textContent = done;
    } catch (err) {
      message.dataset.kind = 'error';
      message.textContent = err.message;
    }
    await refresh();
  };

  const row = (u) => {
    const kind = [u.admin && 'administrateur', u.signup && 'inscription libre', u.disabled && 'désactivé', u.login === me.login && 'vous'].filter(Boolean).join(', ');
    const line = el('div', { class: 'account-row' }, [el('span', {}, [el('strong', {}, [u.login]), kind ? ` · ${kind}` : ''])]);
    if (u.login === me.login) return line;
    line.append(
      button('Nouveau mot de passe', () => {
        const f = form([newPassword(`Nouveau mot de passe de ${u.login}`)], 'Enregistrer', async ({ password }) => {
          await api('users', { action: 'reset', login: u.login, password });
          return 'Enregistré. Transmettez-le à la personne : elle est déconnectée partout.';
        });
        line.after(f);
        f.querySelector('input').focus();
      }),
      button(u.disabled ? 'Réactiver' : 'Désactiver', () => act({ action: u.disabled ? 'enable' : 'disable', login: u.login }, `${u.login} : compte ${u.disabled ? 'réactivé' : 'désactivé'}.`)),
    );
    // Two clicks to delete: the first one only arms the button.
    const del = button('Supprimer', () => {
      if (del.dataset.armed) return act({ action: 'delete', login: u.login }, `${u.login} : compte et réglages supprimés.`);
      del.dataset.armed = 'true';
      del.textContent = 'Supprimer aussi ses réglages ?';
    });
    line.append(del);
    return line;
  };

  async function refresh() {
    try {
      list.replaceChildren(...(await api('users')).users.map(row));
    } catch (err) {
      list.replaceChildren(el('p', { class: 'account-message', 'data-kind': 'error' }, [err.message]));
    }
  }
  refresh();

  return el('section', {}, [
    el('h2', { class: 'rc-heading-m' }, ['Créer un compte']),
    form(
      [loginInput({ autocomplete: 'off' }), newPassword('Mot de passe provisoire (10 caractères minimum)'), el('label', { class: 'account-check' }, [el('input', { type: 'checkbox', name: 'admin' }), 'Administrateur'])],
      'Créer le compte',
      async ({ login, password, admin }) => {
        await api('users', { action: 'create', login, password, admin: admin === 'on' });
        await refresh();
        return 'Compte créé. La personne pourra changer son mot de passe après connexion.';
      },
    ),
    el('h2', { class: 'rc-heading-m' }, ['Comptes existants']),
    list,
    message,
  ]);
}
