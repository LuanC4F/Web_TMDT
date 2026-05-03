<?php
/**
 * Webhook Handler — PayOS payment confirmation
 * Called by PayOS servers — NO user auth required!
 * Variables from router: $method, $routeAction
 */
$db = getDB();

/**
 * Send Telegram notification to admin
 */
function sendTelegramNotification($message, $replyMarkup = null) {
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
}

/**
 * Verify PayOS webhook signature
 */
function verifyWebhookSignature($data, $signature) {
    // Sort data keys alphabetically
    ksort($data);

    $parts = array();
    foreach ($data as $key => $value) {
        // PayOS treats null as empty string in signature
        if ($value === null) $value = '';
        $parts[] = $key . '=' . $value;
    }

    $signData = implode('&', $parts);
    $computed = hash_hmac('sha256', $signData, PAYOS_CHECKSUM_KEY);

    return hash_equals($computed, $signature);
}

// ── POST /api/webhook/payos ──────────────────
if ($method === 'POST' && $routeAction === 'payos') {
    $raw  = file_get_contents('php://input');
    $body = json_decode($raw, true);

    if (!$body || !isset($body['data']) || !isset($body['signature'])) {
        jsonError('Invalid webhook payload', 400);
    }

    $data      = $body['data'];
    $signature = $body['signature'];

    // Verify signature
    if (!verifyWebhookSignature($data, $signature)) {
        jsonError('Invalid signature', 400);
    }

    $payosCode   = isset($data['orderCode']) ? (int) $data['orderCode'] : 0;
    $code        = isset($data['code']) ? $data['code'] : '';
    $paymentDesc = isset($data['desc']) ? $data['desc'] : '';

    // Convert PayOS orderCode back to our order ID
    $orderId = $payosCode - PAYOS_ORDER_OFFSET;

    if ($orderId < 1) {
        // Not a web order (might be from Telegram bot)
        jsonResponse(array('success' => true, 'message' => 'Ignored — not a web order'));
    }

    // Fetch order
    $stmt = $db->prepare(
        'SELECT o.id, o.order_code, o.total_amount, o.payment_status, o.metadata,
                u.email AS user_email,
                p.display_name AS user_name
         FROM orders o
         JOIN users u ON o.user_id = u.id
         LEFT JOIN profiles p ON u.id = p.user_id
         WHERE o.id = ?'
    );
    $stmt->execute(array($orderId));
    $order = $stmt->fetch();

    if (!$order) {
        jsonResponse(array('success' => true, 'message' => 'Order not found'));
    }

    // Payment successful
    if ($code === '00') {
        // Only update if not already paid (idempotent)
        if ($order['payment_status'] !== 'paid') {
            $db->prepare(
                'UPDATE orders SET payment_status = ?, status = ?, payment_method = ? WHERE id = ?'
            )->execute(array('paid', 'processing', 'payos', $orderId));

            // Get order items for notification
            $stmt = $db->prepare(
                'SELECT product_name_snapshot AS name, quantity, price_snapshot AS price
                 FROM order_items WHERE order_id = ?'
            );
            $stmt->execute(array($orderId));
            $items = $stmt->fetchAll();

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

            // Send Telegram notification
            $message = "💰 <b>New Payment Received!</b>\n\n"
                     . "📦 Order: <code>{$order['order_code']}</code>\n"
                     . "👤 Customer: {$customerName}\n"
                     . "📧 Email: {$order['user_email']}"
                     . $metaText . "\n"
                     . "💵 Total: <b>{$totalFormatted}₫</b>\n"
                     . "\n📋 Items:{$itemsText}\n"
                     . "\n✅ Status: PAID via PayOS"
                     . "\n🔗 Dashboard: " . SITE_URL . "/admin";

            sendTelegramNotification($message, $replyMarkup);
        }
    }

    jsonResponse(array('success' => true));
}

// ── Confirm webhook URL (PayOS verification ping) ─────────
if ($method === 'GET' && $routeAction === 'payos') {
    jsonResponse(array('success' => true, 'message' => 'Webhook endpoint active'));
}

jsonError('Method not allowed', 405);
