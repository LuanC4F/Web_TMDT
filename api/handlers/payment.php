<?php
/**
 * Payment Handler — Create PayOS payment link, check status
 * Variables from router: $method, $routeAction, $routeId
 */
$db     = getDB();
$userId = requireAuth();

/**
 * Create PayOS HMAC signature for payment creation
 */
function createPayosSignature($amount, $cancelUrl, $description, $orderCode, $returnUrl) {
    $data = "amount={$amount}&cancelUrl={$cancelUrl}&description={$description}&orderCode={$orderCode}&returnUrl={$returnUrl}";
    return hash_hmac('sha256', $data, PAYOS_CHECKSUM_KEY);
}

// ── POST /api/payment/create ─────────────────
if ($method === 'POST' && $routeAction === 'create') {
    $body    = getBody();
    $orderId = (int) (isset($body['order_id']) ? $body['order_id'] : 0);

    if (!$orderId) jsonError('order_id is required');

    // Verify order belongs to this user and is unpaid
    $stmt = $db->prepare(
        'SELECT id, order_code, total_amount, payment_status, user_id
         FROM orders WHERE id = ? AND user_id = ?'
    );
    $stmt->execute(array($orderId, $userId));
    $order = $stmt->fetch();

    if (!$order) jsonError('Order not found', 404);
    if ($order['payment_status'] === 'paid') jsonError('Order is already paid');

    // Get order items for PayOS
    $stmt = $db->prepare(
        'SELECT product_name_snapshot AS name, quantity, price_snapshot AS price
         FROM order_items WHERE order_id = ?'
    );
    $stmt->execute(array($orderId));
    $items = $stmt->fetchAll();

    $payosItems = array();
    foreach ($items as $item) {
        $payosItems[] = array(
            'name'     => $item['name'],
            'quantity' => (int) $item['quantity'],
            'price'    => (int) $item['price'],
        );
    }

    // Create unique PayOS order code (offset to avoid Telegram bot conflicts)
    $payosOrderCode = PAYOS_ORDER_OFFSET + $orderId;
    $amount         = (int) $order['total_amount'];
    $description    = 'KhoBau ' . $order['order_code'];
    // PayOS description max 25 chars — truncate
    if (strlen($description) > 25) {
        $description = substr($description, 0, 25);
    }
    $returnUrl = SITE_URL . '/receipt.html';
    $cancelUrl = SITE_URL . '/';

    $signature = createPayosSignature($amount, $cancelUrl, $description, $payosOrderCode, $returnUrl);

    $payosData = array(
        'orderCode'   => $payosOrderCode,
        'amount'      => $amount,
        'description' => $description,
        'items'       => $payosItems,
        'returnUrl'   => $returnUrl,
        'cancelUrl'   => $cancelUrl,
        'signature'   => $signature,
    );

    // Call PayOS API
    $ch = curl_init('https://api-merchant.payos.vn/v2/payment-requests');
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payosData));
    curl_setopt($ch, CURLOPT_HTTPHEADER, array(
        'Content-Type: application/json',
        'x-client-id: ' . PAYOS_CLIENT_ID,
        'x-api-key: ' . PAYOS_API_KEY,
    ));
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_TIMEOUT, 30);
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlError = curl_error($ch);
    curl_close($ch);

    if ($curlError) {
        jsonError('Payment service unavailable: ' . $curlError, 502);
    }

    $result = json_decode($response, true);

    if (!$result || $result['code'] !== '00') {
        $msg = isset($result['desc']) ? $result['desc'] : 'Unknown PayOS error';
        jsonError('Payment creation failed: ' . $msg, 502);
    }

    $data = $result['data'];

    // Store PayOS reference in order
    $db->prepare('UPDATE orders SET payment_method = ? WHERE id = ?')
        ->execute(array('payos', $orderId));

    jsonResponse(array(
        'checkoutUrl'    => $data['checkoutUrl'],
        'qrCode'         => $data['qrCode'],
        'payosOrderCode' => $payosOrderCode,
        'amount'         => $amount,
        'order_code'     => $order['order_code'],
    ));
}

// ── POST /api/payment/free — Zero-amount orders (voucher covers full amount) ──
if ($method === 'POST' && $routeAction === 'free') {
    $body    = getBody();
    $orderId = (int) (isset($body['order_id']) ? $body['order_id'] : 0);

    if (!$orderId) jsonError('order_id is required');

    $stmt = $db->prepare(
        'SELECT o.id, o.order_code, o.total_amount, o.payment_status, o.metadata,
                u.email AS user_email,
                p.display_name AS user_name
         FROM orders o
         JOIN users u ON o.user_id = u.id
         LEFT JOIN profiles p ON u.id = p.user_id
         WHERE o.id = ? AND o.user_id = ?'
    );
    $stmt->execute(array($orderId, $userId));
    $order = $stmt->fetch();

    if (!$order) jsonError('Order not found', 404);
    if ($order['payment_status'] === 'paid') jsonError('Order is already paid');
    if ((float) $order['total_amount'] > 0) jsonError('Order amount is not zero');

    // Mark as paid (free) and keep pending for fulfillment
    $db->prepare(
        'UPDATE orders SET payment_status = ?, status = ?, payment_method = ? WHERE id = ?'
    )->execute(array('paid', 'pending', 'free', $orderId));

    // Send Telegram notification (same as PayOS webhook flow)
    $itemStmt = $db->prepare(
        'SELECT product_name_snapshot AS name, quantity, price_snapshot AS price
         FROM order_items WHERE order_id = ?'
    );
    $itemStmt->execute(array($orderId));
    $items = $itemStmt->fetchAll();

    $itemsText = '';
    foreach ($items as $item) {
        $priceFormatted = number_format((float)$item['price'], 0, '', '.');
        $itemsText .= "\n  • {$item['name']} x{$item['quantity']} — {$priceFormatted}₫";
    }

    $totalFormatted = number_format((float)$order['total_amount'], 0, '', '.');
    $customerName   = $order['user_name'] ? $order['user_name'] : $order['user_email'];

    $metadata = json_decode($order['metadata'], true);
    $metaText = "";
    $replyMarkup = null;

    if ($metadata && isset($metadata['service_email'])) {
        $metaText .= "\n🛠 <b>YouTube Email:</b> {$metadata['service_email']}";
        $metaText .= "\n⏳ <b>Duration:</b> " . str_replace('_', ' ', $metadata['subscription_duration']);

        $callbackData = json_encode(array(
            "action" => "complete_order",
            "order_id" => $orderId
        ));

        $replyMarkup = json_encode(array(
            "inline_keyboard" => array(
                array(
                    array("text" => "✅ Mark as Done", "callback_data" => $callbackData)
                )
            )
        ));
    }

    $message = "🎁 <b>New FREE Order!</b>\n\n"
             . "📦 Order: <code>{$order['order_code']}</code>\n"
             . "👤 Customer: {$customerName}\n"
             . "📧 Email: {$order['user_email']}"
             . $metaText . "\n"
             . "💵 Total: <b>{$totalFormatted}₫</b> (Voucher applied)\n"
             . "\n📋 Items:{$itemsText}\n"
             . "\n🏷 Status: FREE ORDER (100% voucher)";

    // Reuse sendTelegramNotification from webhook.php
    $url = 'https://api.telegram.org/bot' . TELEGRAM_BOT_TOKEN . '/sendMessage';
    $postFields = array(
        'chat_id'    => TELEGRAM_ADMIN_CHAT_ID,
        'text'       => $message,
        'parse_mode' => 'HTML',
    );
    if ($replyMarkup) {
        $postFields['reply_markup'] = $replyMarkup;
    }
    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($postFields));
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_TIMEOUT, 10);
    curl_exec($ch);
    curl_close($ch);

    jsonResponse(array(
        'message' => 'Free order confirmed',
        'order_code' => $order['order_code'],
    ));
}

// ── GET /api/payment/status/{order_id} ────────
if ($method === 'GET' && $routeAction === 'status' && $routeId) {
    $stmt = $db->prepare(
        'SELECT id, order_code, payment_status, status
         FROM orders WHERE id = ? AND user_id = ?'
    );
    $stmt->execute(array($routeId, $userId));
    $order = $stmt->fetch();

    if (!$order) jsonError('Order not found', 404);

    jsonResponse(array(
        'order_id'       => (int) $order['id'],
        'order_code'     => $order['order_code'],
        'payment_status' => $order['payment_status'],
        'status'         => $order['status'],
    ));
}

jsonError('Method not allowed', 405);
