<?php
// Accounts: one's own password, and management by an administrator. Open sign-up is in signup.php.
// POST { action: "password", current, password }            anyone, for themselves
// GET  → { users: [{ login, admin, disabled, created, signup }] }    administrator, like all the actions below
// POST { action: "create", login, password, admin }
// POST { action: "reset", login, password } | { action: "disable" | "enable" | "delete", login }
declare(strict_types=1);
require __DIR__ . '/_lib.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') {
    require_admin();
    $list = [];
    foreach (users() as $login => $u) {
        $list[] = ['login' => (string) $login, 'admin' => $u['admin'], 'disabled' => $u['disabled'], 'created' => $u['created'], 'signup' => $u['signup'] ?? false];
    }
    send(['users' => $list]);
}

$body = post_body();
$action = field($body, 'action');

if ($action === 'password') {
    $me = require_user();
    count_attempt($me['login']);
    if (!password_verify(field($body, 'current'), $me['hash'])) {
        fail(403, 'password', 'Le mot de passe actuel est incorrect.');
    }
    $hash = hash_new_password(field($body, 'password'));
    lock('users');
    $me = require_user(); // again under the lock: the account may have changed meanwhile
    $users = users();
    $users[$me['login']]['hash'] = $hash;
    $users[$me['login']]['rev']++; // signs out every other device
    write_data('users', $users);
    clear_attempts($me['login']);
    start_session($users[$me['login']]);
    send(['ok' => true]);
}

require_admin();
$login = valid_login(field($body, 'login'));
lock('users');
$me = require_admin();
$users = users();

if ($action === 'create') {
    if (isset($users[$login])) {
        fail(409, 'exists', 'Cet identifiant existe déjà.');
    }
    $users[$login] = new_user(field($body, 'password'), ($body->admin ?? false) === true);
    write_data('users', $users);
    send(['ok' => true]);
}

if (!isset($users[$login])) {
    fail(404, 'unknown', 'Ce compte n’existe pas.');
}
if ($login === $me['login']) {
    // So there is always one administrator left.
    fail(400, 'self', 'Votre propre compte ne se gère pas ici.');
}
$id = $users[$login]['id'];
switch ($action) {
    case 'reset':
        $users[$login]['hash'] = hash_new_password(field($body, 'password'));
        $users[$login]['rev']++;
        break;
    case 'disable':
        $users[$login]['disabled'] = true;
        $users[$login]['rev']++;
        break;
    case 'enable':
        $users[$login]['disabled'] = false;
        break;
    case 'delete':
        unset($users[$login]);
        break;
    default:
        fail(400, 'bad-request', 'Requête illisible.');
}
write_data('users', $users);
if ($action === 'delete') {
    delete_data("settings-$id");
}
send(['ok' => true]);
