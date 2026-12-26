<?php
// Shared helpers for the Miaouleau API (PHP 8.2+, no database, no dependency). Not meant to be called directly.
//
// Storage: small JSON files in the data directory (`.data` next to the site: YunoHost's nginx refuses dot paths).
// Each file also starts with a PHP exit line, so it stays unreadable even if a server did serve the folder.
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    http_response_code(404);
    exit;
}

ini_set('display_errors', '0');

const GUARD = "<?php http_response_code(404); exit; ?>\n";
const SESSION_SECONDS = 30 * 86400;
const PASSWORD_MIN = 10;
const PASSWORD_MAX = 72; // bcrypt ignores anything after 72 bytes
const ATTEMPT_WINDOW = 15 * 60;
const SESSIONS_PER_USER = 10;

/** Optional overrides: copy config.sample.php to config.php. */
function config(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $file = __DIR__ . '/config.php';
        $cfg = is_file($file) ? (array) require $file : [];
    }
    return $cfg;
}

/** Can anyone create an account? Yes, unless config.php says 'signup' => false. */
function signup_open(): bool
{
    return (config()['signup'] ?? true) === true;
}

function max_users(): int
{
    return (int) (config()['max_users'] ?? 200);
}

function send(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(int $status, string $code, string $message): never
{
    send(['error' => ['code' => $code, 'message' => $message]], $status);
}

/* ---------- Files ---------- */

function data_dir(): string
{
    $dir = rtrim((string) (config()['data_dir'] ?? dirname(__DIR__) . '/.data'), '/');
    if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
        fail(500, 'storage', 'Le dossier des données n’est pas accessible en écriture.');
    }
    return $dir;
}

/** Decoded content, or null if the file does not exist. A damaged file stops everything: never treat it as empty. */
function read_data(string $name, bool $assoc = true): mixed
{
    $file = data_dir() . "/$name.json.php";
    if (!is_file($file)) {
        return null;
    }
    $raw = @file_get_contents($file);
    $data = $raw !== false && str_starts_with($raw, GUARD) ? json_decode(substr($raw, strlen(GUARD)), $assoc) : null;
    if ($data === null) {
        fail(500, 'storage', 'Un fichier de données est illisible sur le serveur.');
    }
    return $data;
}

/** Atomic: written aside, then renamed over the old file. */
function write_data(string $name, mixed $data): void
{
    $dir = data_dir();
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    $tmp = "$dir/tmp-" . bin2hex(random_bytes(8)) . '.php';
    $bytes = GUARD . $json;
    if (@file_put_contents($tmp, $bytes) !== strlen($bytes) || !chmod($tmp, 0600) || !rename($tmp, "$dir/$name.json.php")) {
        @unlink($tmp);
        fail(500, 'storage', 'Le dossier des données n’est pas accessible en écriture.');
    }
}

function delete_data(string $name): void
{
    @unlink(data_dir() . "/$name.json.php");
}

/** Hold the exclusive lock `$name` until the returned handle is closed, or the request ends. */
function lock(string $name): mixed
{
    static $held = [];
    $fh = @fopen(data_dir() . "/$name.lock", 'c');
    if ($fh === false || !flock($fh, LOCK_EX)) {
        fail(500, 'storage', 'Le dossier des données n’est pas accessible en écriture.');
    }
    return $held[] = $fh;
}

/* ---------- Requests ---------- */

function is_local(): bool
{
    return in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)
        && preg_match('/^(localhost|127\.0\.0\.1)(:\d+)?$/', $_SERVER['HTTP_HOST'] ?? '') === 1;
}

function is_https(): bool
{
    return !in_array(strtolower((string) ($_SERVER['HTTPS'] ?? '')), ['', 'off'], true);
}

/**
 * A POST from our own page, with its decoded JSON body.
 * The X-Miaouleau header is the CSRF protection: another site, even on a sibling subdomain, cannot add it without
 * a CORS permission that this API never gives.
 */
function post_body(int $max = 16384): stdClass
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        fail(405, 'method', 'Méthode non permise.');
    }
    if (($_SERVER['HTTP_X_MIAOULEAU'] ?? '') !== '1') {
        fail(403, 'forbidden', 'Requête refusée.');
    }
    $raw = file_get_contents('php://input', false, null, 0, $max + 1);
    if ($raw === false || strlen($raw) > $max) {
        fail(413, 'too-large', 'Envoi trop volumineux.');
    }
    $body = json_decode($raw, false);
    if (!$body instanceof stdClass) {
        fail(400, 'bad-request', 'Requête illisible.');
    }
    return $body;
}

function field(stdClass $body, string $key): string
{
    $v = $body->$key ?? '';
    return is_string($v) ? $v : '';
}

/* ---------- Users: { login: { id, hash, admin, disabled, rev, created, signup? } } ---------- */

function users(): array
{
    return read_data('users') ?? [];
}

/** Has the first administrator been created? */
function installed(): bool
{
    return read_data('users') !== null;
}

function valid_login(string $raw): string
{
    $login = strtolower(trim($raw));
    if (preg_match('/^[a-z][a-z0-9._-]{1,31}$/D', $login) !== 1) {
        fail(400, 'login', 'Identifiant : 2 à 32 caractères, lettres sans accent, chiffres, point ou tiret, en commençant par une lettre.');
    }
    return $login;
}

function check_new_password(string $password): void
{
    if (strlen($password) < PASSWORD_MIN || strlen($password) > PASSWORD_MAX || str_contains($password, "\0")) {
        fail(400, 'password', 'Mot de passe : entre ' . PASSWORD_MIN . ' et ' . PASSWORD_MAX . ' caractères.');
    }
}

function hash_new_password(string $password): string
{
    check_new_password($password);
    return password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
}

function new_user(string $password, bool $admin): array
{
    return ['id' => bin2hex(random_bytes(8)), 'hash' => hash_new_password($password), 'admin' => $admin, 'disabled' => false, 'rev' => 1, 'created' => gmdate('Y-m-d')];
}

/* ---------- Limits ---------- */

function client_address(): string
{
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
    $bin = @inet_pton($ip);
    // One IPv6 subscriber owns a whole /64.
    return $bin !== false && strlen($bin) === 16 ? bin2hex(substr($bin, 0, 8)) : $ip;
}

/**
 * Count one hit on each key, refused past its limit. Counted before the work is done, so that parallel requests
 * cannot slip through.
 * @param array<string, array{int, int}> $rules key => [maximum, seconds]
 */
function count_hits(array $rules): void
{
    $lock = lock('attempts');
    $now = time();
    $all = array_filter(read_data('attempts') ?? [], static fn ($a) => $a['until'] > $now);
    foreach ($rules as $name => [$max, $seconds]) {
        $key = hash('sha256', (string) $name);
        $a = $all[$key] ?? ['n' => 0, 'until' => $now + $seconds];
        if ($a['n'] >= $max) {
            $wait = $a['until'] - $now;
            header("Retry-After: $wait");
            fail(429, 'slow-down', 'Trop d’essais. Réessayez dans ' . ($wait > 5400 ? ceil($wait / 3600) . ' h.' : max(1, (int) ceil($wait / 60)) . ' min.'));
        }
        $a['n']++;
        $all[$key] = $a;
    }
    write_data('attempts', $all);
    flock($lock, LOCK_UN);
}

/** One password attempt. The limit per login is loose: a stranger should not lock the owner out easily. */
function count_attempt(string $login): void
{
    count_hits(['ip:' . client_address() => [10, ATTEMPT_WINDOW], "login:$login" => [60, ATTEMPT_WINDOW]]);
}

/**
 * After the right password: forget the attempts on this login, and give back only this one to the address.
 * Clearing the address would let anyone with an account of their own guess someone else's password forever.
 */
function clear_attempts(string $login): void
{
    $lock = lock('attempts');
    $all = read_data('attempts') ?? [];
    unset($all[hash('sha256', "login:$login")]);
    $ip = hash('sha256', 'ip:' . client_address());
    if (isset($all[$ip])) {
        $all[$ip]['n'] = max(0, $all[$ip]['n'] - 1);
    }
    write_data('attempts', $all);
    flock($lock, LOCK_UN);
}

/** The relays (gcal, orphee) make this server fetch things: enough for a person, not for a script. */
function count_relay(array $user): void
{
    count_hits(["relay:{$user['id']}" => [60, ATTEMPT_WINDOW]]);
}

/* ---------- Sessions: the cookie holds a random token, the server only its hash ---------- */

function session_name_of(string $token): string
{
    return 'session-' . hash('sha256', $token);
}

/**
 * Over https, the __Host- prefix makes the browser refuse a cookie of this name set by a sibling subdomain, which
 * could otherwise sign someone into an account that is not theirs.
 */
function cookie_name(): string
{
    return is_https() ? '__Host-miaouleau' : 'miaouleau_session';
}

function set_session_cookie(string $value, int $expires): void
{
    setcookie(cookie_name(), $value, ['expires' => $expires, 'path' => '/', 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Strict']);
}

function start_session(array $user): void
{
    if (!is_https() && !is_local()) {
        fail(400, 'https', 'La connexion demande une adresse en https.');
    }
    end_session();
    $mine = [];
    foreach (glob(data_dir() . '/session-*.json.php') ?: [] as $file) {
        $since = (int) @filemtime($file);
        if ($since < time() - SESSION_SECONDS) {
            @unlink($file);
        } elseif (str_contains((string) @file_get_contents($file), "\"id\":\"{$user['id']}\"")) {
            $mine[$file] = $since;
        }
    }
    arsort($mine); // the oldest sessions of this account make room for the new one
    foreach (array_slice(array_keys($mine), SESSIONS_PER_USER - 1) as $file) {
        @unlink($file);
    }
    $token = bin2hex(random_bytes(32));
    $expires = time() + SESSION_SECONDS;
    write_data(session_name_of($token), ['id' => $user['id'], 'rev' => $user['rev'], 'expires' => $expires]);
    set_session_cookie($token, $expires);
}

function session_token(): ?string
{
    $token = $_COOKIE[cookie_name()] ?? null;
    return is_string($token) && preg_match('/^[0-9a-f]{64}$/D', $token) === 1 ? $token : null;
}

function end_session(): void
{
    $token = session_token();
    if ($token !== null) {
        delete_data(session_name_of($token));
        set_session_cookie('', 1);
    }
}

/** The signed-in user with their login, or null. A new password (rev), a disabled or deleted account ends sessions. */
function current_user(): ?array
{
    $token = session_token();
    $s = $token === null ? null : read_data(session_name_of($token));
    if ($s === null || $s['expires'] < time()) {
        return null;
    }
    foreach (users() as $login => $u) {
        if ($u['id'] === $s['id']) {
            return !$u['disabled'] && $u['rev'] === $s['rev'] ? ['login' => (string) $login] + $u : null;
        }
    }
    return null;
}

function require_user(): array
{
    return current_user() ?? fail(401, 'unauthorized', 'Connectez-vous pour continuer.');
}

function require_admin(): array
{
    $user = require_user();
    if (!$user['admin']) {
        fail(403, 'forbidden', 'Réservé à l’administrateur.');
    }
    return $user;
}
