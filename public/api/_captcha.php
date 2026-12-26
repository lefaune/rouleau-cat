<?php
// The sign-up captcha: a proof of work. The visitor ticks a box and their browser computes for a second or two;
// there is no picture, sound, puzzle or time limit to deal with, and no third party.
// It makes mass sign-up expensive rather than impossible: the limits in signup.php do the rest.
//
// The server picks a number below MAX and publishes only PBKDF2(number, salt). The browser tries them all
// (src/services/captcha.js). The challenge is signed, so nothing is stored until it is used, once.
declare(strict_types=1);

if (basename($_SERVER['SCRIPT_NAME'] ?? '') === '_captcha.php') {
    http_response_code(404);
    exit;
}

const CAPTCHA_MAX = 2000;
const CAPTCHA_ITERATIONS = 5000;
const CAPTCHA_SECONDS = 15 * 60;

function captcha_secret(): string
{
    $lock = lock('captcha');
    $secret = read_data('captcha-secret');
    if ($secret === null) {
        $secret = bin2hex(random_bytes(32));
        write_data('captcha-secret', $secret);
    }
    flock($lock, LOCK_UN);
    return $secret;
}

function captcha_key(int $number, string $salt): string
{
    return hash_pbkdf2('sha256', (string) $number, $salt, CAPTCHA_ITERATIONS, 64);
}

function captcha_sign(string $salt, int $expires, string $key): string
{
    return hash_hmac('sha256', "$salt|$expires|$key", captcha_secret());
}

function captcha_challenge(): array
{
    $salt = bin2hex(random_bytes(16));
    $expires = time() + CAPTCHA_SECONDS;
    $key = captcha_key(random_int(0, CAPTCHA_MAX - 1), $salt);
    return ['salt' => $salt, 'expires' => $expires, 'key' => $key, 'signature' => captcha_sign($salt, $expires, $key), 'max' => CAPTCHA_MAX, 'iterations' => CAPTCHA_ITERATIONS];
}

/** Accepts a solved challenge once; refuses anything else. */
function captcha_check(mixed $answer): void
{
    $refuse = static fn () => fail(400, 'captcha', 'La vérification anti-robot a échoué ou expiré. Renvoyez le formulaire.');
    if (!$answer instanceof stdClass) {
        $refuse();
    }
    $salt = field($answer, 'salt');
    $expires = $answer->expires ?? null;
    $number = $answer->number ?? null;
    if (!is_int($expires) || !is_int($number) || $number < 0 || $number >= CAPTCHA_MAX || $expires < time() || preg_match('/^[0-9a-f]{32}$/D', $salt) !== 1) {
        $refuse();
    }
    if (!hash_equals(captcha_sign($salt, $expires, captcha_key($number, $salt)), field($answer, 'signature'))) {
        $refuse();
    }
    $lock = lock('captcha');
    $used = array_filter(read_data('captcha-used') ?? [], static fn ($until) => $until >= time());
    if (isset($used["s$salt"])) {
        $refuse();
    }
    $used["s$salt"] = $expires;
    write_data('captcha-used', $used);
    flock($lock, LOCK_UN);
}
