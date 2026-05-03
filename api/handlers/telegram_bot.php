<?php
/**
 * Telegram Webhook Handler
 * Receives inline button callbacks from the bot
 * 
 * Called via: /api/index.php?route=telegram/webhook
 */

$raw = file_get_contents('php://input');
$update = json_decode($raw, true);

if (isset($update['callback_query'])) {
    $callback = $update['callback_query'];
    $data = json_decode($callback['data'], true);
    
    // Security check: Only allow Admin Chat ID or verify token if needed
    // Assuming TELEGRAM_ADMIN_CHAT_ID is set in config.
    // If Admin chat ID doesn't match the one who clicked, ignore.
    if ($callback['message']['chat']['id'] != TELEGRAM_ADMIN_CHAT_ID && $callback['from']['id'] != TELEGRAM_ADMIN_CHAT_ID) {
        http_response_code(403);
        exit;
    }

    if ($data && isset($data['action']) && $data['action'] === 'complete_order') {
        $orderId = (int)$data['order_id'];
        $db = getDB();
        
        // Ensure paid and pending/processing
        $stmt = $db->prepare('SELECT status, payment_status FROM orders WHERE id = ?');
        $stmt->execute(array($orderId));
        $order = $stmt->fetch();
        
        if ($order && $order['payment_status'] === 'paid' && $order['status'] !== 'completed') {
            // Fulfill the order
            $db->prepare('UPDATE orders SET status = "completed" WHERE id = ?')
               ->execute(array($orderId));
               
            // Call Telegram to edit the message (remove the button and append status)
            $url = 'https://api.telegram.org/bot' . TELEGRAM_BOT_TOKEN . '/editMessageText';
            
            $newText = $callback['message']['text'] . "\n\n✔️ <b>FULFILLED MANUALLY</b>";
            $postFields = array(
                'chat_id'    => $callback['message']['chat']['id'],
                'message_id' => $callback['message']['message_id'],
                'text'       => $newText,
                'parse_mode' => 'HTML',
                'reply_markup' => json_encode(array("inline_keyboard" => array())) // Removes the button
            );
            
            $ch = curl_init($url);
            curl_setopt($ch, CURLOPT_POST, true);
            curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($postFields));
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_exec($ch);
            curl_close($ch);
            
            // Acknowledge the callback alert (smooth UI feedback on mobile)
            $ansUrl = 'https://api.telegram.org/bot' . TELEGRAM_BOT_TOKEN . '/answerCallbackQuery';
            file_get_contents($ansUrl . '?callback_query_id=' . $callback['id'] . '&text=Order+Completed+Successfully');
        } else {
            // Already completed or invalid
             $ansUrl = 'https://api.telegram.org/bot' . TELEGRAM_BOT_TOKEN . '/answerCallbackQuery';
             file_get_contents($ansUrl . '?callback_query_id=' . $callback['id'] . '&text=Order+cannot+be+completed');
        }
    }
}

jsonResponse(array('success' => true));
