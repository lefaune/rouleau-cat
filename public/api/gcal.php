<?php
// POST { path: "/calendar/ical/<id>/private-<key>/basic.ics" } → the iCal feed.
// POST, so that the secret address stays out of the web server's logs.
// Google Calendar sends no CORS headers, so the browser cannot read a feed directly.
// Only calendar.google.com iCal paths are relayed, and only for a signed-in user.
declare(strict_types=1);
require __DIR__ . '/_lib.php';

$user = require_user();
$path = field(post_body(), 'path');
if (preg_match('#^/calendar/ical/[A-Za-z0-9%@._-]+/(public|private-[A-Za-z0-9]+)/basic\.ics$#D', $path) !== 1) {
    send(['error' => ['code' => 'bad-request', 'message' => 'Adresse iCal invalide.']], 400);
}

count_relay($user);
$ctx = stream_context_create(['http' => ['timeout' => 8, 'follow_location' => 0, 'ignore_errors' => true, 'header' => "Accept: text/calendar\r\n"]]);
$body = @file_get_contents('https://calendar.google.com' . $path, false, $ctx, 0, 8 * 1024 * 1024);
$status = 0;
foreach ($http_response_header ?? [] as $h) {
    if (preg_match('#^HTTP/\S+ (\d{3})#', $h, $m) === 1) {
        $status = (int) $m[1];
    }
}
if ($body === false || $status !== 200) {
    send(['error' => ['code' => 'network', 'message' => 'Google Agenda ne répond pas.']], 502);
}
header('Content-Type: text/calendar; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
echo $body;
