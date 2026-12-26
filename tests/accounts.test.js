// Runs the real PHP API on PHP's built-in server, on a throwaway copy.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { solveCaptcha } from '../src/services/captcha.js';

const skip = spawnSync('php', ['-v']).status !== 0 && 'php is not installed';
const PORT = 20000 + (process.pid % 20000);
const BASE = `http://127.0.0.1:${PORT}/api`;

/** A browser: keeps its cookie. */
function client() {
  let cookie = '';
  const call = async (name, body, headers = { 'X-Miaouleau': '1' }) => {
    const res = await fetch(`${BASE}/${name}.php`, { method: body ? 'POST' : 'GET', headers: { ...headers, cookie }, body: body && JSON.stringify(body) });
    const set = res.headers.getSetCookie().at(-1);
    if (set) cookie = set.split(';')[0];
    return { status: res.status, data: await res.json().catch(() => null), set };
  };
  call.cookie = () => cookie;
  call.useCookie = (c) => (cookie = c);
  return call;
}

test('accounts', { skip }, async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'miaouleau-'));
  cpSync('public/api', join(root, 'api'), { recursive: true });
  const server = spawn('php', ['-S', `127.0.0.1:${PORT}`, '-t', root], { stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } });
  t.after(() => {
    server.kill();
    rmSync(root, { recursive: true, force: true });
  });
  const admin = client();
  for (let i = 0; ; i++) {
    try {
      await admin('session');
      break;
    } catch (err) {
      if (i > 50) throw err;
      await new Promise((r) => setTimeout(r, 50));
    }
  }
  const PASS = 'un mot de passe';
  const codeFile = join(root, 'api/code-installation.php');

  await t.test('the first administrator needs the code written on the server, once', async () => {
    assert.deepEqual((await admin('session')).data, { user: null, setup: true, signup: true });
    const code = readFileSync(codeFile, 'utf8').match(/CODE : (\S+)/)[1];
    const web = await fetch(`${BASE}/code-installation.php`);
    assert.equal(web.status, 404);
    assert.ok(!(await web.text()).includes(code));
    assert.equal((await admin('session', { action: 'setup', code: 'faux', login: 'chef', password: PASS })).status, 403);
    assert.equal((await admin('session', { action: 'setup', code, login: 'chef', password: 'court' })).status, 400);
    const ok = await admin('session', { action: 'setup', code, login: 'Chef', password: PASS });
    assert.equal(ok.status, 200);
    assert.match(ok.set, /HttpOnly/i);
    assert.match(ok.set, /SameSite=Strict/i);
    assert.equal(existsSync(codeFile), false);
    assert.equal((await client()('session', { action: 'setup', code, login: 'pirate', password: PASS })).status, 409);
    assert.deepEqual((await admin('session')).data, { user: { login: 'chef', admin: true }, setup: false, signup: true });
  });

  const lea = client();
  await t.test('only an administrator manages accounts; strangers get nothing', async () => {
    assert.equal((await admin('users', { action: 'create', login: 'lea', password: PASS, admin: false })).status, 200);
    assert.equal((await admin('users', { action: 'create', login: 'lea', password: PASS })).status, 409);
    assert.equal((await lea('session', { action: 'login', login: 'lea', password: PASS })).status, 200);
    assert.equal((await lea('users')).status, 403);
    assert.equal((await lea('users', { action: 'create', login: 'x1', password: PASS, admin: true })).status, 403);
    assert.equal((await lea('users', { action: 'delete', login: 'chef' })).status, 403);
    assert.equal((await admin('users', { action: 'delete', login: 'chef' })).status, 400);
    const stranger = client();
    for (const name of ['settings', 'users', 'gcal', 'orphee']) assert.equal((await stranger(name)).status, 401, name);
    assert.equal((await stranger('gcal', { path: '/calendar/ical/a/public/basic.ics' })).status, 401);
    assert.equal((await lea('gcal', { path: '/calendar/ical/a/public/basic.ics\n' })).status, 400);
    assert.equal((await lea('gcal', { path: '//evil.example/basic.ics' })).status, 400);
    // The old SSO header must mean nothing now.
    assert.equal((await stranger('settings', undefined, { 'Ynh-User': 'chef' })).status, 401);
    assert.ok(!JSON.stringify((await admin('users')).data).includes('$2y$'));
  });

  await t.test('settings are per account, and writes need our header', async () => {
    assert.equal((await admin('settings', { login: 'chef', settings: { print: { darkness: 7 } } })).status, 200);
    assert.deepEqual((await admin('settings')).data.settings, { print: { darkness: 7 } });
    assert.deepEqual((await lea('settings')).data.settings, {});
    assert.equal((await admin('settings', { login: 'chef', settings: {} }, {})).status, 403);
    assert.equal((await lea('settings', { login: 'chef', settings: {} })).status, 409);
  });

  await t.test('files on disk: hidden folder, guarded, no clear password or token', async () => {
    const dir = join(root, '.data');
    const all = readdirSync(dir).filter((f) => f.endsWith('.php'));
    for (const f of all) {
      const text = readFileSync(join(dir, f), 'utf8');
      assert.ok(text.startsWith('<?php http_response_code(404); exit; ?>'), f);
      assert.ok(!text.includes(PASS) && !text.includes(admin.cookie().split('=')[1]), f);
      const web = await fetch(`http://127.0.0.1:${PORT}/.data/${f}`);
      assert.equal(await web.text(), '', f);
    }
  });

  await t.test('sessions end on sign-out, new password, disabling and deletion', async () => {
    const other = client();
    await other('session', { action: 'login', login: 'lea', password: PASS });
    assert.equal((await lea('users', { action: 'password', current: 'mauvais mot', password: 'un autre mot' })).status, 403);
    assert.equal((await lea('users', { action: 'password', current: PASS, password: 'un autre mot' })).status, 200);
    assert.equal((await lea('settings')).status, 200);
    assert.equal((await other('settings')).status, 401);

    const old = lea.cookie();
    await lea('session', { action: 'logout' });
    lea.useCookie(old);
    assert.equal((await lea('settings')).status, 401);

    await lea('session', { action: 'login', login: 'lea', password: 'un autre mot' });
    await lea('settings', { login: 'lea', settings: { secret: 1 } });
    await admin('users', { action: 'disable', login: 'lea' });
    assert.equal((await lea('settings')).status, 401);
    assert.equal((await lea('session', { action: 'login', login: 'lea', password: 'un autre mot' })).status, 401);
    await admin('users', { action: 'enable', login: 'lea' });
    await admin('users', { action: 'reset', login: 'lea', password: PASS });
    assert.equal((await lea('session', { action: 'login', login: 'lea', password: PASS })).status, 200);

    await admin('users', { action: 'delete', login: 'lea' });
    assert.equal((await lea('settings')).status, 401);
    await admin('users', { action: 'create', login: 'lea', password: PASS });
    await lea('session', { action: 'login', login: 'lea', password: PASS });
    assert.deepEqual((await lea('settings')).data.settings, {}, 'a new account must not inherit old settings');
  });

  await t.test('open sign-up: needs a fresh captcha each time, and never makes an administrator', async () => {
    const zoe = client();
    const solve = async () => solveCaptcha((await zoe('signup')).data);
    const wanted = { login: 'zoe', password: PASS };
    assert.equal((await zoe('signup', wanted)).status, 400, 'no captcha');
    const captcha = await solve();
    assert.equal((await zoe('signup', { ...wanted, captcha: { ...captcha, number: (captcha.number + 1) % 2000 } })).status, 400, 'wrong number');
    assert.equal((await zoe('signup', { ...wanted, captcha: { ...captcha, expires: captcha.expires + 9999 } })).status, 400, 'forged expiry');
    assert.equal((await zoe('signup', { ...wanted, captcha }, {})).status, 403, 'no CSRF header');
    const both = await Promise.all([client()('signup', { login: 'twin1', password: PASS, captcha }), client()('signup', { login: 'twin2', password: PASS, captcha })]);
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 400], 'one captcha, one account, even in parallel');

    assert.equal((await zoe('signup', { login: 'chef', password: PASS, captcha: await solve() })).status, 409, 'cannot take an existing login');
    assert.equal((await zoe('signup', { ...wanted, admin: true, captcha: await solve() })).status, 200);
    assert.deepEqual((await zoe('session')).data.user, { login: 'zoe', admin: false });
    assert.equal((await zoe('users')).status, 403);
    assert.equal((await admin('users')).data.users.find((u) => u.login === 'zoe').signup, true);

    for (let i = 0; i < 3; i++) assert.equal((await client()('signup', { login: `bot${i}`, password: PASS, captcha: await solve() })).status, 200);
    assert.equal((await client()('signup', { login: 'bot9', password: PASS, captcha: await solve() })).status, 429, 'five accounts a day per address');

    writeFileSync(join(root, 'api/config.php'), "<?php return ['signup' => false];");
    assert.equal((await client()('session')).data.signup, false);
    assert.equal((await client()('signup')).status, 403);
    rmSync(join(root, 'api/config.php'));
  });

  await t.test('an account keeps ten sessions at most', async () => {
    for (let i = 0; i < 12; i++) assert.equal((await client()('session', { action: 'login', login: 'zoe', password: PASS })).status, 200);
    const zoe = JSON.parse(readFileSync(join(root, '.data/users.json.php'), 'utf8').split('\n')[1]).zoe.id;
    const sessions = readdirSync(join(root, '.data')).filter((f) => f.startsWith('session-') && readFileSync(join(root, '.data', f), 'utf8').includes(zoe));
    assert.equal(sessions.length, 10);
  });

  await t.test('signing in to your own account does not give more guesses at someone else’s', async () => {
    rmSync(join(root, '.data/attempts.json.php'));
    let guesses = 0;
    for (let i = 0; i < 30; i++) {
      if ((await client()('session', { action: 'login', login: 'chef', password: 'au hasard' })).status === 401) guesses++;
      if (i % 5 === 4) await client()('session', { action: 'login', login: 'zoe', password: PASS });
    }
    assert.equal(guesses, 10);
    rmSync(join(root, '.data/attempts.json.php'));
  });

  await t.test('guessing passwords is limited, even in parallel', async () => {
    const guess = client();
    const tries = await Promise.all(Array.from({ length: 14 }, () => guess('session', { action: 'login', login: 'chef', password: 'au hasard' })));
    assert.equal(tries.filter((r) => r.status === 401).length, 10);
    assert.equal(tries.filter((r) => r.status === 429).length, 4);
    assert.equal((await admin('settings')).status, 200, 'a signed-in person is not affected');
  });

  await t.test('a damaged accounts file never reopens the installation', async () => {
    writeFileSync(join(root, '.data/users.json.php'), 'abîmé');
    assert.equal((await client()('session')).status, 500);
    assert.equal(existsSync(codeFile), false);
  });
});
