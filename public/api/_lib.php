<?php
// Shared helpers for the Miaouleau API (PHP 8, no dependency). Not meant to be called directly.
declare(strict_types=1);

if (basename($_SERVER['SCRIPT_NAME'] ?? '') === '_lib.php') {
    http_response_code(404);
    exit;
}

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

function send(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * The signed-in user, or null.
 * YunoHost's SSO (SSOwat) injects the `Ynh-User` header after checking the login; it strips any copy sent by a
 * client. Older YunoHost versions set REMOTE_USER instead. Names are limited to what a YunoHost login can be.
 * Set 'dev_user' in config.php to test without SSO.
 */
function current_user(): ?string
{
    $raw = $_SERVER['HTTP_YNH_USER'] ?? $_SERVER['REMOTE_USER'] ?? config()['dev_user'] ?? null;
    if (!is_string($raw)) {
        return null;
    }
    $raw = strtolower(trim($raw));
    return preg_match('/^[a-z0-9._-]{1,64}$/', $raw) === 1 ? $raw : null;
}

/** State-changing requests must carry a header that a cross-site form or image cannot add. */
function require_xhr(): void
{
    if (($_SERVER['HTTP_X_MIAOULEAU'] ?? '') !== '1') {
        send(['error' => ['code' => 'forbidden', 'message' => 'Requête refusée.']], 403);
    }
}

function data_dir(): string
{
    return rtrim((string) (config()['data_dir'] ?? dirname(__DIR__) . '/data'), '/');
}
