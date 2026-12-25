<?php
// GET api/orphee.php?seed=2026-12-25#0 → { album, url, cover } or { error: { code, message } }
// orph.ee's public catalogue (app-catalogue.json, no user data) and a Deezer cover, fetched server-side because
// orph.ee sends no CORS headers. Twin of src/orphee/core.js.
declare(strict_types=1);
require __DIR__ . '/_lib.php';
require __DIR__ . '/_orphee.php';

if (current_user() === null) {
    send(['error' => ['code' => 'unauthorized', 'message' => 'Connectez-vous pour tirer un album.']], 401);
}
$seed = (string) ($_GET['seed'] ?? '');
if ($seed === '' || strlen($seed) > 64) {
    send(['error' => ['code' => 'bad-request', 'message' => 'Tirage invalide.']], 400);
}

$res = orphee_get('https://orph.ee/app-catalogue.json', 8 * 1024 * 1024);
if ($res === null) {
    send(['error' => ['code' => 'network', 'message' => 'orph.ee ne répond pas.']], 502);
}
if ($res['status'] !== 200) {
    send(['error' => ['code' => 'network', 'message' => "orph.ee a répondu {$res['status']}."]], 502);
}
$catalogue = json_decode($res['body'], true);
$album = is_array($catalogue) ? orphee_pick($catalogue['albums'] ?? null, $seed) : null;
if ($album === null) {
    send(['error' => ['code' => 'empty', 'message' => 'Le catalogue d’orph.ee est vide.']], 502);
}

$cover = null;
$coverUrl = (string) ($album['cover'] ?? '');
if ($coverUrl !== '' && orphee_is_cover_url($coverUrl)) {
    $img = orphee_get($coverUrl, 1024 * 1024);
    if ($img !== null && $img['status'] === 200 && preg_match('#^image/(jpeg|png|webp)#', $img['type']) === 1) {
        $cover = 'data:' . explode(';', $img['type'])[0] . ';base64,' . base64_encode($img['body']);
    }
}
$keep = array_intersect_key($album, array_flip(['id', 'slug', 'title', 'artist', 'label', 'date', 'composers']));
send(['album' => $keep, 'url' => 'https://orph.ee/album/' . $album['slug'], 'cover' => $cover]);
