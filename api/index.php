<?php
/**
 * KhoBau Digital — PHP API Router
 * Called via: /api/index.php?route=products
 */

// Catch fatal errors and output JSON instead of blank page
error_reporting(E_ALL);
ini_set('display_errors', 0);

set_exception_handler(function($e) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(array(
        'error' => 'Server error',
        'debug' => $e->getMessage(),
        'file'  => basename($e->getFile()),
        'line'  => $e->getLine(),
    ));
    exit;
});

set_error_handler(function($severity, $message, $file, $line) {
    throw new ErrorException($message, 0, $severity, $file, $line);
});

require_once __DIR__ . '/config.php';

$route  = isset($_GET['route']) ? $_GET['route'] : '';
$method = getMethod();
$parts  = array_values(array_filter(explode('/', trim($route, '/'))));
$seg0   = isset($parts[0]) ? $parts[0] : '';
$seg1   = isset($parts[1]) ? $parts[1] : null;
$seg2   = isset($parts[2]) ? $parts[2] : null;
$seg3   = isset($parts[3]) ? $parts[3] : null;

// Make route context available to handlers
$routeId    = null;
$routeAction = null;

switch ($seg0) {

    // ── Auth ────────────────────────────────
    case 'auth':
        $routeAction = $seg1; // login | register | logout | me
        require __DIR__ . '/handlers/auth.php';
        break;

    // ── Products ────────────────────────────
    case 'products':
        $routeId = $seg1; // optional product ID
        require __DIR__ . '/handlers/products.php';
        break;

    // ── Cart ────────────────────────────────
    case 'cart':
        $routeAction = $seg1; // null | 'items'
        $routeId     = $seg2; // cart_item ID
        require __DIR__ . '/handlers/cart.php';
        break;

    // ── OTP ─────────────────────────────────
    case 'otp':
        $routeAction = $seg1; // send | verify
        require __DIR__ . '/handlers/otp.php';
        break;

    // ── Chat (Customer) ─────────────────────
    case 'chat':
        $routeAction = $seg1; // send | messages | unread
        require __DIR__ . '/handlers/chat.php';
        break;

    // ── Orders ──────────────────────────────
    case 'orders':
        $routeId = $seg1; // optional order ID
        require __DIR__ . '/handlers/orders.php';
        break;

    // ── Profile ─────────────────────────────
    case 'profile':
        $routeAction = $seg1; // null | 'password'
        require __DIR__ . '/handlers/profile.php';
        break;

    // ── Vouchers ────────────────────────────
    case 'vouchers':
        $routeAction = $seg1; // validate
        require __DIR__ . '/handlers/vouchers.php';
        break;

    // ── Payment (PayOS) ─────────────────────
    case 'payment':
        $routeAction = $seg1; // create | status
        $routeId     = $seg2; // order ID (for status)
        require __DIR__ . '/handlers/payment.php';
        break;

    // ── Webhook (PUBLIC — no auth!) ─────────
    case 'webhook':
        $routeAction = $seg1; // payos
        require __DIR__ . '/handlers/webhook.php';
        break;

    // ── Telegram Bot Webhook ────────────────
    case 'telegram':
        if ($seg1 === 'webhook') {
            require __DIR__ . '/handlers/telegram_bot.php';
            exit;
        }
        jsonError('Unknown telegram route', 404);
        break;

    // ── Admin ───────────────────────────────
    case 'admin':
        requireAdmin();
        $adminSection = $seg1; // products | users | orders
        $routeId      = $seg2; // entity ID
        $routeAction  = $seg3; // sub-action (e.g. 'reset-password')

        switch ($adminSection) {
            case 'dashboard':
                require __DIR__ . '/handlers/admin_dashboard.php';
                break;
            case 'products':
                require __DIR__ . '/handlers/admin_products.php';
                break;
            case 'users':
                require __DIR__ . '/handlers/admin_users.php';
                break;
            case 'orders':
                require __DIR__ . '/handlers/admin_orders.php';
                break;
            case 'vouchers':
                require __DIR__ . '/handlers/admin_vouchers.php';
                break;
            case 'chat':
                $routeId     = $seg2; // conversation ID or 'send'
                $routeAction = $seg3; // 'read' sub-action
                require __DIR__ . '/handlers/admin_chat.php';
                break;
            default:
                jsonError('Unknown admin section', 404);
        }
        break;

    default:
        jsonError('Route not found', 404);
}
