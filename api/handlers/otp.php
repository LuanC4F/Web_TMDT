<?php
/**
 * OTP Handler — send and verify OTP codes
 * Routes:
 *   POST /api/otp/send     → send OTP to email
 *   POST /api/otp/verify   → verify OTP code
 */
require_once __DIR__ . '/../helpers/email.php';

$db = getDB();

// ── POST /api/otp/send ─────────────────────
if ($method === 'POST' && $routeAction === 'send') {
    $body  = getBody();
    $email = trim(isset($body['email']) ? $body['email'] : '');
    $type  = isset($body['type']) ? $body['type'] : 'register';

    if (!$email) jsonError('Email is required');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) jsonError('Invalid email format');
    if (!in_array($type, array('register', 'change_email'))) jsonError('Invalid OTP type');

    // For register: check email not already taken
    if ($type === 'register') {
        $stmt = $db->prepare('SELECT id FROM users WHERE email = ?');
        $stmt->execute(array($email));
        if ($stmt->fetch()) jsonError('An account with this email already exists', 409);
    }

    // Rate limit: max 3 OTPs per email per 10 minutes
    $stmt = $db->prepare(
        "SELECT COUNT(*) AS cnt FROM otp_codes
         WHERE email = ? AND created_at > DATE_SUB(NOW(), INTERVAL 10 MINUTE)"
    );
    $stmt->execute(array($email));
    $row = $stmt->fetch();
    if ($row && (int)$row['cnt'] >= 3) {
        jsonError('Too many OTP requests. Please wait 10 minutes.', 429);
    }

    // Generate OTP
    $code = generateOtp();
    $expiresAt = date('Y-m-d H:i:s', time() + 600); // 10 minutes

    // Save to DB
    $db->prepare(
        'INSERT INTO otp_codes (email, code, type, expires_at) VALUES (?, ?, ?, ?)'
    )->execute(array($email, $code, $type, $expiresAt));

    // Send email
    $sent = sendOtpEmail($email, $code, $type);

    if (!$sent) {
        // Fallback: if mail() fails, log but still respond OK
        // The OTP is in DB, admin can check if needed
        error_log("OTP email failed for: $email (code: $code)");
    }

    jsonResponse(array(
        'message' => 'OTP sent to ' . $email,
        'expires_in' => 600,
    ));
}

// ── POST /api/otp/verify ───────────────────
if ($method === 'POST' && $routeAction === 'verify') {
    $body  = getBody();
    $email = trim(isset($body['email']) ? $body['email'] : '');
    $code  = trim(isset($body['code']) ? $body['code'] : '');
    $type  = isset($body['type']) ? $body['type'] : 'register';

    if (!$email || !$code) jsonError('Email and OTP code are required');

    // Find valid OTP
    $stmt = $db->prepare(
        "SELECT id FROM otp_codes
         WHERE email = ? AND code = ? AND type = ? AND used = 0 AND expires_at > NOW()
         ORDER BY id DESC LIMIT 1"
    );
    $stmt->execute(array($email, $code, $type));
    $otp = $stmt->fetch();

    if (!$otp) {
        jsonError('Invalid or expired OTP code', 400);
    }

    // Mark OTP as used
    $db->prepare('UPDATE otp_codes SET used = 1 WHERE id = ?')
       ->execute(array($otp['id']));

    // Store verified email in session for registration
    if (session_status() === PHP_SESSION_NONE) session_start();
    $_SESSION['otp_verified_email'] = $email;
    $_SESSION['otp_verified_type']  = $type;
    $_SESSION['otp_verified_at']    = time();

    jsonResponse(array(
        'message' => 'Email verified successfully',
        'verified' => true,
    ));
}

jsonError('Not found', 404);
