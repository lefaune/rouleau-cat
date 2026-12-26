<?php
// Open sign-up: anyone can create an ordinary account, never an administrator.
// GET  → a captcha challenge (_captcha.php)
// POST { login, password, captcha: { salt, expires, signature, number } }: creates the account and signs in
declare(strict_types=1);
require __DIR__ . '/_lib.php';
require __DIR__ . '/_captcha.php';

const DAY = 86400;
const SIGNUPS_PER_ADDRESS = 5; // a day
const SIGNUPS_PER_DAY = 30;    // for the whole site

if (!signup_open()) {
    fail(403, 'closed', 'Les inscriptions sont fermées.');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') {
    count_hits(['captcha:' . client_address() => [60, ATTEMPT_WINDOW]]);
    send(captcha_challenge());
}

$body = post_body();
count_hits(['signup-try:' . client_address() => [20, ATTEMPT_WINDOW]]);
if (!is_https() && !is_local()) {
    fail(400, 'https', 'La création du compte demande une adresse en https.');
}
$login = valid_login(field($body, 'login'));
$password = field($body, 'password');
check_new_password($password);
captcha_check($body->captcha ?? null); // before saying whether a login exists
if (isset(users()[$login])) {
    fail(409, 'exists', 'Cet identifiant existe déjà. Choisissez-en un autre.');
}
if (count(users()) >= max_users()) {
    fail(403, 'full', 'Il n’y a plus de place pour de nouveaux comptes.');
}
count_hits(['signup:' . client_address() => [SIGNUPS_PER_ADDRESS, DAY], 'signup' => [SIGNUPS_PER_DAY, DAY]]);
$user = ['signup' => true] + new_user($password, false); // slow on purpose, so before the lock

lock('users');
$users = users();
if (isset($users[$login])) {
    fail(409, 'exists', 'Cet identifiant existe déjà. Choisissez-en un autre.');
}
if (count($users) >= max_users()) {
    fail(403, 'full', 'Il n’y a plus de place pour de nouveaux comptes.');
}
$users[$login] = $user;
write_data('users', $users);
start_session($user);
send(['ok' => true]);
