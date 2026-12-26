<?php
declare(strict_types=1);
// Copy OUTSIDE the public web root, chmod 600/640; never commit real credentials.
return [
    'host' => '127.0.0.1',
    'port' => 3306,
    'database' => 'roznegar',
    'username' => 'roznegar_api',
    'password' => 'SET_A_PRIVATE_RANDOM_PASSWORD',
    // Capacitor Android runs at this origin. Add the exact HTTPS web origin if needed.
    'allowed_origins' => ['https://localhost'],
    'session_days' => 90,
];
