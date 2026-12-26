<?php
// Album of the day: pure helpers, mirrored from src/orphee/core.js (keep both in sync: same seed, same album).
declare(strict_types=1);

if (basename($_SERVER['SCRIPT_NAME'] ?? '') === '_orphee.php') {
    http_response_code(404);
    exit;
}

/** FNV-1a, 32 bits, over Unicode code points: a stable number from a string. */
function orphee_hash(string $s): int
{
    $h = 0x811c9dc5;
    // iconv rather than mbstring, which is not always installed.
    foreach (unpack('N*', (string) @iconv('UTF-8', 'UCS-4BE', $s)) ?: [] as $code) {
        $h ^= $code;
        $h = ($h * 0x01000193) & 0xFFFFFFFF;
    }
    return $h;
}

/** Albums the ticket can print: a title, an artist and a slug that makes a page URL. */
function orphee_usable(mixed $albums): array
{
    if (!is_array($albums)) {
        return [];
    }
    return array_values(array_filter($albums, static fn ($a) => is_array($a)
        && is_string($a['title'] ?? null) && $a['title'] !== ''
        && is_string($a['artist'] ?? null) && $a['artist'] !== ''
        && is_string($a['slug'] ?? null) && preg_match('/^[a-zA-Z0-9_-]+$/D', $a['slug']) === 1));
}

function orphee_pick(mixed $albums, string $seed): ?array
{
    $list = orphee_usable($albums);
    return $list === [] ? null : $list[orphee_hash($seed) % count($list)];
}

/** Deezer cover hosts only (https): this must not become an open image proxy. */
function orphee_is_cover_url(string $raw): bool
{
    $u = parse_url($raw);
    if ($u === false || ($u['scheme'] ?? '') !== 'https' || isset($u['port']) || isset($u['user']) || isset($u['pass'])) {
        return false;
    }
    $host = strtolower($u['host'] ?? '');
    return $host === 'dzcdn.net' || str_ends_with($host, '.dzcdn.net');
}

/** GET a URL, at most $max bytes; null on any failure. No redirects for a cover: they could lead off the allowed host. */
function orphee_get(string $url, int $max, int $redirects = 3): ?array
{
    $ctx = stream_context_create(['http' => ['timeout' => 8, 'follow_location' => $redirects > 0 ? 1 : 0, 'max_redirects' => $redirects + 1, 'ignore_errors' => true]]);
    $body = @file_get_contents($url, false, $ctx, 0, $max + 1);
    if ($body === false || strlen($body) > $max) {
        return null;
    }
    $status = 0;
    $type = '';
    foreach ($http_response_header ?? [] as $h) {
        if (preg_match('#^HTTP/\S+ (\d{3})#', $h, $m) === 1) {
            $status = (int) $m[1];
        } elseif (stripos($h, 'content-type:') === 0) {
            $type = strtolower(trim(substr($h, 13)));
        }
    }
    return ['status' => $status, 'type' => $type, 'body' => $body];
}
