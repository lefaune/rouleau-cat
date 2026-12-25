<?php
// GET  → { settings: { key: value, … } }   the signed-in user's settings
// POST { login, settings: { … } }          replaces them; `login` is who the page thinks is signed in
declare(strict_types=1);
require __DIR__ . '/_lib.php';

$user = require_user();
$name = 'settings-' . $user['id']; // the id, not the login: a new account never inherits an old one's settings

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') {
    send(['settings' => read_data($name, false) ?? new stdClass()]);
}

$body = post_body(512 * 1024);
if (!($body->settings ?? null) instanceof stdClass) {
    fail(400, 'bad-request', 'Réglages illisibles.');
}
if (field($body, 'login') !== $user['login']) {
    fail(409, 'other-user', 'Un autre compte est connecté dans ce navigateur. Rechargez la page.');
}
write_data($name, $body->settings);
send(['ok' => true]);
