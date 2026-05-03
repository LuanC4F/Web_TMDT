<?php
/**
 * Auth Handler — login, register, logout, me
 * Variables from router: $method, $routeAction
 */
$db = getDB();

switch ($routeAction) {

    // ── Register ────────────────────────────
    case 'register':
        if ($method !== 'POST') jsonError('Method not allowed', 405);

        $body = getBody();
        $email    = trim(isset($body['email']) ? $body['email'] : '');
        $password = isset($body['password']) ? $body['password'] : '';
        $name     = isset($body['display_name']) ? $body['display_name'] : '';

        if (!$email || !$password) jsonError('Email and password are required');
        if (strlen($password) < 6)  jsonError('Password must be at least 6 characters');

        // Check OTP verification in session
        if (!isset($_SESSION['otp_verified_email']) 
            || $_SESSION['otp_verified_email'] !== $email
            || $_SESSION['otp_verified_type'] !== 'register') {
            jsonError('Please verify your email with OTP first', 403);
        }
        // OTP must be verified within last 30 minutes
        if (time() - (int)$_SESSION['otp_verified_at'] > 1800) {
            jsonError('OTP verification expired. Please request a new code.', 403);
        }

        $stmt = $db->prepare('SELECT id FROM users WHERE email = ?');
        $stmt->execute(array($email));
        if ($stmt->fetch()) jsonError('An account with this email already exists', 409);

        $hash = password_hash($password, PASSWORD_BCRYPT, array('cost' => 12));

        $stmt = $db->prepare('INSERT INTO users (email, password_hash, role, status, email_verified_at) VALUES (?, ?, ?, ?, NOW())');
        $stmt->execute(array($email, $hash, 'user', 'active'));
        $userId = (int) $db->lastInsertId();

        $displayName = $name ? $name : explode('@', $email)[0];
        $stmt = $db->prepare('INSERT INTO profiles (user_id, display_name) VALUES (?, ?)');
        $stmt->execute(array($userId, $displayName));

        $db->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?')->execute(array($userId));

        // Clear OTP session data
        unset($_SESSION['otp_verified_email'], $_SESSION['otp_verified_type'], $_SESSION['otp_verified_at']);

        setSession($userId, $email, 'user');

        jsonResponse(array(
            'user' => array(
                'id' => $userId,
                'email' => $email,
                'role' => 'user',
                'display_name' => $displayName,
            ),
        ), 201);
        break;

    // ── Login ───────────────────────────────
    case 'login':
        if ($method !== 'POST') jsonError('Method not allowed', 405);

        $body = getBody();
        $email    = trim(isset($body['email']) ? $body['email'] : '');
        $password = isset($body['password']) ? $body['password'] : '';

        if (!$email || !$password) jsonError('Email and password are required');

        $stmt = $db->prepare(
            'SELECT u.*, p.display_name FROM users u
             LEFT JOIN profiles p ON u.id = p.user_id
             WHERE u.email = ?'
        );
        $stmt->execute(array($email));
        $user = $stmt->fetch();

        if (!$user) jsonError('Invalid email or password', 401);
        if ($user['status'] === 'blocked') jsonError('Your account has been blocked', 403);
        if (!password_verify($password, $user['password_hash'])) {
            jsonError('Invalid email or password', 401);
        }

        $db->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?')->execute(array($user['id']));

        setSession((int)$user['id'], $user['email'], $user['role']);

        $dname = $user['display_name'] ? $user['display_name'] : explode('@', $user['email'])[0];
        jsonResponse(array(
            'user' => array(
                'id'           => (int) $user['id'],
                'email'        => $user['email'],
                'role'         => $user['role'],
                'display_name' => $dname,
            ),
        ));
        break;

    // ── Logout ──────────────────────────────
    case 'logout':
        clearSession();
        jsonResponse(array('message' => 'Logged out'));
        break;

    // ── Me ───────────────────────────────────
    case 'me':
        if ($method !== 'GET') jsonError('Method not allowed', 405);
        $userId = requireAuth();

        $stmt = $db->prepare(
            'SELECT u.id, u.email, u.role, u.status,
                    p.display_name, p.phone, p.avatar_url
             FROM users u
             LEFT JOIN profiles p ON u.id = p.user_id
             WHERE u.id = ?'
        );
        $stmt->execute(array($userId));
        $row = $stmt->fetch();

        if (!$row) jsonError('User not found', 404);
        jsonResponse(array('user' => $row));
        break;

    default:
        jsonError('Unknown auth action', 404);
}
