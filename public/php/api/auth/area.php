<?php
declare(strict_types=1);
require_once __DIR__ . '/../../config/auth.php';

auth_api(['PATCH'], function (): void {
    $user = require_authenticated_user();
    require_csrf();
    $data = auth_body(['area']);
    $profile = auth_activate_area($user, $data['area'] ?? null);
    send_json(['success' => true, 'data' => $profile]);
});
