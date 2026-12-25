<?php
// GET api/me.php → { user: "name" | null }
declare(strict_types=1);
require __DIR__ . '/_lib.php';

send(['user' => current_user()]);
