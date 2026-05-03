<?php
/**
 * Admin Users Handler — list, detail, update status, reset password
 * Variables from router: $method, $routeId, $routeAction
 * Admin auth already verified by router
 */
$db = getDB();

// ── PUT /api/admin/users/:id/reset-password ─
if ($method === 'PUT' && $routeId && $routeAction === 'reset-password') {
    $body = getBody();
    $newPassword = isset($body['new_password']) ? $body['new_password'] : '';

    if (strlen($newPassword) < 6) jsonError('Password must be at least 6 characters');

    $hash = password_hash($newPassword, PASSWORD_BCRYPT, array('cost' => 12));
    $db->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute(array($hash, $routeId));

    jsonResponse(array('message' => 'Password reset successfully'));
}

// ── GET /api/admin/users — List ─────────────
if ($method === 'GET' && !$routeId) {
    $rows = $db->query(
        'SELECT u.id, u.email, u.role, u.status, u.last_login_at, u.created_at,
                p.display_name, p.phone,
                (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count
         FROM users u
         LEFT JOIN profiles p ON u.id = p.user_id
         ORDER BY u.created_at DESC'
    )->fetchAll();

    jsonResponse(array(
        'users' => array_map(function ($u) {
            $u['order_count'] = (int) $u['order_count'];
            return $u;
        }, $rows),
    ));
}

// ── GET /api/admin/users/:id — Detail ───────
if ($method === 'GET' && $routeId) {
    $stmt = $db->prepare(
        'SELECT u.id, u.email, u.role, u.status, u.last_login_at, u.created_at,
                p.display_name, p.phone, p.avatar_url, p.note
         FROM users u
         LEFT JOIN profiles p ON u.id = p.user_id
         WHERE u.id = ?'
    );
    $stmt->execute(array($routeId));
    $user = $stmt->fetch();

    if (!$user) jsonError('User not found', 404);

    $stmt = $db->prepare(
        'SELECT id, order_code, total_amount, status, payment_status, created_at
         FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20'
    );
    $stmt->execute(array($routeId));
    $orders = $stmt->fetchAll();

    jsonResponse(array(
        'user'   => $user,
        'orders' => array_map(function ($o) {
            $o['total_amount'] = (float) $o['total_amount'];
            return $o;
        }, $orders),
    ));
}

// ── PUT /api/admin/users/:id — Update status ─
if ($method === 'PUT' && $routeId && !$routeAction) {
    $body = getBody();
    $updates = array();
    $values  = array();

    $status = isset($body['status']) ? $body['status'] : null;
    $role   = isset($body['role']) ? $body['role'] : null;

    if ($status && in_array($status, array('active', 'blocked'))) {
        $updates[] = 'status = ?';
        $values[]  = $status;
    }
    if ($role && in_array($role, array('admin', 'user'))) {
        $updates[] = 'role = ?';
        $values[]  = $role;
    }

    if (empty($updates)) jsonError('No valid fields to update');

    $values[] = $routeId;
    $db->prepare('UPDATE users SET ' . implode(', ', $updates) . ' WHERE id = ?')
        ->execute($values);

    jsonResponse(array('message' => 'User updated'));
}

jsonError('Method not allowed', 405);
