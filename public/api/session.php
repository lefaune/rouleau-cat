<?php
// GET  → { user: { login, admin } | null, setup: bool, signup: bool }
// POST { action: "login", login, password } | { action: "logout" }
// POST { action: "setup", code, login, password }: creates the first administrator, once.
//
// The setup code is written on the server (api/code-installation.php), where only someone with SFTP access can
// read it: a stranger who finds the site first cannot take the administrator account.
declare(strict_types=1);
require __DIR__ . '/_lib.php';

const CODE_FILE = __DIR__ . '/code-installation.php';

function setup_code(): ?string
{
    $raw = is_file(CODE_FILE) ? (string) file_get_contents(CODE_FILE) : '';
    return preg_match('/CODE : ([0-9a-f-]{19})/', $raw, $m) === 1 ? $m[1] : null;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') {
    $setup = !installed();
    if ($setup && setup_code() === null) {
        $code = implode('-', str_split(bin2hex(random_bytes(8)), 4));
        $text = "<?php http_response_code(404); exit;\n// Miaouleau : code pour créer le compte administrateur. Ce fichier s'efface ensuite.\n// CODE : $code\n";
        lock('users');
        if (setup_code() === null && @file_put_contents(CODE_FILE, $text) !== strlen($text)) {
            fail(500, 'storage', 'Le dossier api n’est pas accessible en écriture.');
        }
        @chmod(CODE_FILE, 0600);
    }
    $user = $setup ? null : current_user();
    send(['user' => $user === null ? null : ['login' => $user['login'], 'admin' => $user['admin']], 'setup' => $setup, 'signup' => signup_open()]);
}

$body = post_body();
switch (field($body, 'action')) {
    case 'login':
        $login = substr(strtolower(trim(field($body, 'login'))), 0, 64);
        count_attempt($login);
        $user = users()[$login] ?? null;
        // Same work for an unknown login, so the answer time does not tell which logins exist.
        $ok = password_verify(field($body, 'password'), $user['hash'] ?? '$2y$12$QJ3c0rOlAJb3PSu.IOpUpOnuzJOVuQA9mOKP0DNxuCDv6aQI8qB96');
        if (!$ok || $user === null || $user['disabled']) {
            fail(401, 'login', 'Identifiant ou mot de passe incorrect.');
        }
        clear_attempts($login);
        start_session($user);
        send(['ok' => true]);

    case 'setup':
        count_attempt('');
        lock('users');
        if (installed()) {
            fail(409, 'installed', 'Le compte administrateur existe déjà.');
        }
        $code = setup_code();
        if ($code === null || !hash_equals($code, strtolower(trim(field($body, 'code'))))) {
            fail(403, 'code', 'Code d’installation incorrect.');
        }
        if (!is_https() && !is_local()) {
            fail(400, 'https', 'La création du compte demande une adresse en https.');
        }
        $login = valid_login(field($body, 'login'));
        $user = new_user(field($body, 'password'), true);
        write_data('users', [$login => $user]);
        @unlink(CODE_FILE);
        clear_attempts('');
        start_session($user);
        send(['ok' => true]);

    case 'logout':
        end_session();
        send(['ok' => true]);
}
fail(400, 'bad-request', 'Requête illisible.');
