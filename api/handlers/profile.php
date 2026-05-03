<?php
/**
 * Profile Handler — get profile, update profile, change password
 * Variables from router: $method
 * Routes:
 *   GET    /api/profile              → get profile
 *   PUT    /api/profile              → update profile fields
 *   POST   /api/profile/password     → change password
 */
$db     = getDB();
$userId = requireAuth();

// ── GET /api/profile ────────────────────────
if ($method === 'GET' && !$routeAction) {
    $stmt = $db->prepare(
        "SELECT u.id, u.email, u.role, u.status, u.created_at, u.last_login_at,
                u.email_verified_at,
                p.display_name, p.phone, p.address, p.date_of_birth, p.avatar_url
         FROM users u
         LEFT JOIN profiles p ON u.id = p.user_id
         WHERE u.id = ?"
    );
    $stmt->execute(array($userId));
    $row = $stmt->fetch();

    if (!$row) jsonError('User not found', 404);

    jsonResponse(array('profile' => array(
        'id'                => (int) $row['id'],
        'email'             => $row['email'],
        'role'              => $row['role'],
        'status'            => $row['status'],
        'email_verified'    => !empty($row['email_verified_at']),
        'display_name'      => $row['display_name'] ? $row['display_name'] : '',
        'phone'             => $row['phone'] ? $row['phone'] : '',
        'address'           => $row['address'] ? $row['address'] : '',
        'date_of_birth'     => $row['date_of_birth'] ? $row['date_of_birth'] : '',
        'avatar_url'        => $row['avatar_url'] ? $row['avatar_url'] : '',
        'created_at'        => $row['created_at'],
        'last_login_at'     => $row['last_login_at'],
    )));
}

// ── PUT /api/profile ────────────────────────
if ($method === 'PUT' && !$routeAction) {
    $body = getBody();

    $displayName = isset($body['display_name']) ? trim($body['display_name']) : null;
    $phone       = isset($body['phone']) ? trim($body['phone']) : null;
    $address     = isset($body['address']) ? trim($body['address']) : null;
    $dob         = isset($body['date_of_birth']) ? trim($body['date_of_birth']) : null;

    // Validation
    if ($displayName !== null && mb_strlen($displayName) > 120) {
        jsonError('Display name too long (max 120 chars)');
    }
    if ($phone !== null && mb_strlen($phone) > 30) {
        jsonError('Phone number too long (max 30 chars)');
    }
    if ($address !== null && mb_strlen($address) > 500) {
        jsonError('Address too long (max 500 chars)');
    }
    if ($dob !== null && $dob !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $dob)) {
        jsonError('Invalid date format (use YYYY-MM-DD)');
    }

    // Check if profile row exists
    $stmt = $db->prepare('SELECT id FROM profiles WHERE user_id = ?');
    $stmt->execute(array($userId));

    if (!$stmt->fetch()) {
        // Create profile row
        $dn = $displayName !== null ? $displayName : '';
        $db->prepare(
            'INSERT INTO profiles (user_id, display_name, phone, address, date_of_birth) VALUES (?, ?, ?, ?, ?)'
        )->execute(array($userId, $dn, $phone, $address, $dob ? $dob : null));
    } else {
        // Update existing
        $updates = array();
        $values  = array();

        if ($displayName !== null) { $updates[] = 'display_name = ?'; $values[] = $displayName; }
        if ($phone !== null)       { $updates[] = 'phone = ?';        $values[] = $phone; }
        if ($address !== null)     { $updates[] = 'address = ?';      $values[] = $address; }
        if ($dob !== null)         { $updates[] = 'date_of_birth = ?'; $values[] = $dob === '' ? null : $dob; }

        if (!empty($updates)) {
            $values[] = $userId;
            $db->prepare('UPDATE profiles SET ' . implode(', ', $updates) . ' WHERE user_id = ?')
                ->execute($values);
        }
    }

    // Update session display name if changed
    if ($displayName !== null) {
        $_SESSION['user_display_name'] = $displayName;
    }

    jsonResponse(array('message' => 'Profile updated'));
}

// ── POST /api/profile/password ──────────────
if ($method === 'POST' && $routeAction === 'password') {
    $body = getBody();
    $currentPwd = isset($body['current_password']) ? $body['current_password'] : '';
    $newPwd     = isset($body['new_password']) ? $body['new_password'] : '';
    $confirmPwd = isset($body['confirm_password']) ? $body['confirm_password'] : '';

    if (!$currentPwd || !$newPwd) jsonError('Current and new password are required');
    if (strlen($newPwd) < 6) jsonError('New password must be at least 6 characters');
    if ($newPwd !== $confirmPwd) jsonError('Passwords do not match');

    // Verify current password
    $stmt = $db->prepare('SELECT password_hash FROM users WHERE id = ?');
    $stmt->execute(array($userId));
    $user = $stmt->fetch();

    if (!$user || !password_verify($currentPwd, $user['password_hash'])) {
        jsonError('Current password is incorrect', 403);
    }

    // Update password
    $newHash = password_hash($newPwd, PASSWORD_BCRYPT, array('cost' => 12));
    $db->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
       ->execute(array($newHash, $userId));

    jsonResponse(array('message' => 'Password changed successfully'));
}

jsonError('Not found', 404);
