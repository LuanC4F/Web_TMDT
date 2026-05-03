<?php
/**
 * KhoBau Digital — Configuration (EXAMPLE)
 * 
 * Copy this file to config.php and fill in your real values.
 * ⚠️ NEVER commit config.php to Git!
 */

// ── Database ─────────────────────────────
define('DB_HOST', 'localhost');
define('DB_NAME', 'your_database_name');
define('DB_USER', 'your_db_user');
define('DB_PASS', 'your_db_password');

// ── Site ──────────────────────────────────
define('SITE_URL', 'https://your-domain.com');

// ── PayOS Payment Gateway ────────────────
define('PAYOS_CLIENT_ID',    'your_payos_client_id');
define('PAYOS_API_KEY',      'your_payos_api_key');
define('PAYOS_CHECKSUM_KEY', 'your_payos_checksum_key');
define('PAYOS_ORDER_OFFSET', 1000000); // Offset to avoid conflicts with other systems

// ── Telegram Bot ─────────────────────────
define('TELEGRAM_BOT_TOKEN',    'your_telegram_bot_token');
define('TELEGRAM_ADMIN_CHAT_ID', 'your_admin_chat_id');

// ── SMTP (Gmail App Password) ────────────
define('SMTP_HOST', 'smtp.gmail.com');
define('SMTP_PORT', 465);
define('SMTP_USER', 'your_email@gmail.com');
define('SMTP_PASS', 'your_app_password');
define('SMTP_FROM_NAME', 'KhoBau Digital');

// ── Session Config ───────────────────────
ini_set('session.cookie_httponly', '1');
ini_set('session.cookie_secure', '1');
ini_set('session.cookie_samesite', 'Lax');
ini_set('session.gc_maxlifetime', '86400');
session_set_cookie_params(86400, '/', '', true, true);
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// ── Database Connection (PDO Singleton) ──
function getDB() {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        $pdo = new PDO($dsn, DB_USER, DB_PASS, array(
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ));
    }
    return $pdo;
}

// ── Response Helpers ─────────────────────
function jsonResponse($data, $code = 200) {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function jsonError($message, $code = 400) {
    jsonResponse(array('error' => $message), $code);
}

function getBody() {
    return json_decode(file_get_contents('php://input'), true) ?: array();
}

// ── Auth Helpers ─────────────────────────
function setSession($userId, $email, $role) {
    $_SESSION['user_id']    = $userId;
    $_SESSION['user_email'] = $email;
    $_SESSION['user_role']  = $role;
}

function clearSession() {
    session_unset();
    session_destroy();
}

function requireAuth() {
    if (!isset($_SESSION['user_id'])) {
        jsonError('Unauthorized', 401);
    }
    return (int) $_SESSION['user_id'];
}

function requireAdmin() {
    requireAuth();
    if (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'admin') {
        jsonError('Forbidden', 403);
    }
}
