<?php
// GET api/settings.php → { settings: { key: value, … } }   the signed-in user's settings
// PUT api/settings.php  { settings: { … } }                 replaces them (header X-Miaouleau: 1 required)
//
// One file per user in the data directory. Each file starts with a PHP exit line, so even if the web server
// ever served it, nobody would read the settings (they can hold a private calendar address).
declare(strict_types=1);
require __DIR__ . '/_lib.php';

const GUARD = "<?php http_response_code(404); exit; ?>\n";
const MAX_BYTES = 512 * 1024;

$user = current_user();
if ($user === null) {
    send(['error' => ['code' => 'unauthorized', 'message' => 'Connectez-vous pour enregistrer vos réglages.']], 401);
}

$dir = data_dir();
$file = "$dir/$user.json.php";

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $settings = new stdClass();
    if (is_file($file)) {
        $json = substr((string) file_get_contents($file), strlen(GUARD));
        $decoded = json_decode($json, false);
        if (is_object($decoded)) {
            $settings = $decoded;
        }
    }
    send(['settings' => $settings]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'PUT') {
    header('Allow: GET, PUT');
    send(['error' => ['code' => 'method', 'message' => 'Méthode non permise.']], 405);
}

require_xhr();
$body = file_get_contents('php://input', false, null, 0, MAX_BYTES + 1);
if ($body === false || strlen($body) > MAX_BYTES) {
    send(['error' => ['code' => 'too-large', 'message' => 'Réglages trop volumineux.']], 413);
}
$data = json_decode($body, false);
if (!is_object($data) || !isset($data->settings) || !is_object($data->settings)) {
    send(['error' => ['code' => 'bad-request', 'message' => 'Réglages illisibles.']], 400);
}

if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
    send(['error' => ['code' => 'storage', 'message' => 'Le dossier des réglages n’est pas accessible en écriture.']], 500);
}
$tmp = tempnam($dir, 'tmp');
if ($tmp === false || file_put_contents($tmp, GUARD . json_encode($data->settings, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) === false) {
    send(['error' => ['code' => 'storage', 'message' => 'Le dossier des réglages n’est pas accessible en écriture.']], 500);
}
chmod($tmp, 0640);
rename($tmp, $file);
send(['ok' => true]);
