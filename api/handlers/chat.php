<?php
/**
 * Chat Handler — Customer side
 * Routes: POST send, GET messages, GET unread
 * Variables from router: $method, $routeAction
 */
$db = getDB();
$userId = requireAuth();

// ── POST /api/chat/send ────────────────────────────
if ($method === 'POST' && $routeAction === 'send') {
    $body = getBody();
    $content = isset($body['content']) ? trim($body['content']) : '';

    if ($content === '') jsonError('Message content is required');
    if (mb_strlen($content) > 1000) jsonError('Message too long (max 1000 chars)');

    // Rate limit: max 1 message per second
    $lastMsg = $db->prepare(
        'SELECT m.created_at FROM messages m
         JOIN conversations c ON m.conversation_id = c.id
         WHERE c.user_id = ? AND m.sender_type = "user"
         ORDER BY m.id DESC LIMIT 1'
    );
    $lastMsg->execute(array($userId));
    $last = $lastMsg->fetch();
    if ($last && (time() - strtotime($last['created_at'])) < 1) {
        jsonError('Please wait before sending another message', 429);
    }

    // Find or create conversation
    $stmt = $db->prepare('SELECT id FROM conversations WHERE user_id = ?');
    $stmt->execute(array($userId));
    $conv = $stmt->fetch();

    if (!$conv) {
        $db->prepare(
            'INSERT INTO conversations (user_id, last_message_at) VALUES (?, NOW())'
        )->execute(array($userId));
        $convId = (int) $db->lastInsertId();
    } else {
        $convId = (int) $conv['id'];
    }

    // Insert message
    $db->prepare(
        'INSERT INTO messages (conversation_id, sender_type, sender_id, content)
         VALUES (?, "user", ?, ?)'
    )->execute(array($convId, $userId, $content));
    $msgId = (int) $db->lastInsertId();

    // Update conversation timestamp
    $db->prepare(
        'UPDATE conversations SET last_message_at = NOW(), status = "open" WHERE id = ?'
    )->execute(array($convId));

    // Fetch user info for Telegram notification
    $userStmt = $db->prepare('SELECT email FROM users WHERE id = ?');
    $userStmt->execute(array($userId));
    $user = $userStmt->fetch();
    $userEmail = $user ? $user['email'] : 'unknown';
    $userName = $user ? explode('@', $user['email'])[0] : 'User';

    // ── Respond FIRST, then send Telegram (non-blocking) ──
    // This ensures the user gets instant UI feedback
    $responseData = array(
        'message' => array(
            'id'          => $msgId,
            'sender_type' => 'user',
            'content'     => $content,
            'created_at'  => date('Y-m-d\TH:i:s'),
        ),
    );
    http_response_code(201);
    echo json_encode($responseData, JSON_UNESCAPED_UNICODE);

    // Flush output to client immediately
    if (function_exists('fastcgi_finish_request')) {
        fastcgi_finish_request();
    } else {
        if (ob_get_level() > 0) ob_end_flush();
        flush();
    }

    // Now send Telegram notification (client already received response)
    try {
        $preview = mb_strlen($content) > 100 ? mb_substr($content, 0, 100) . '...' : $content;
        $text = "💬 Tin nhắn mới từ khách hàng!\n\n"
              . "👤 {$userName} ({$userEmail})\n"
              . "📝 \"{$preview}\"\n\n"
              . "🔗 Trả lời: " . SITE_URL . "/admin (tab Chat)";

        $tgUrl = 'https://api.telegram.org/bot' . TELEGRAM_BOT_TOKEN . '/sendMessage';
        $ch = curl_init($tgUrl);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query(array(
            'chat_id' => TELEGRAM_ADMIN_CHAT_ID,
            'text'    => $text,
        )));
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 5);
        curl_exec($ch);
        curl_close($ch);
    } catch (Exception $e) {
        // Telegram failure should never affect chat
    }
    exit;
}

// ── GET /api/chat/messages?after=0 ─────────────────
if ($method === 'GET' && $routeAction === 'messages') {
    $after = isset($_GET['after']) ? (int) $_GET['after'] : 0;

    // Find user's conversation
    $stmt = $db->prepare('SELECT id FROM conversations WHERE user_id = ?');
    $stmt->execute(array($userId));
    $conv = $stmt->fetch();

    if (!$conv) {
        jsonResponse(array('messages' => array()));
    }

    $convId = (int) $conv['id'];

    // Fetch messages
    $msgStmt = $db->prepare(
        'SELECT id, sender_type, content, is_read, created_at
         FROM messages
         WHERE conversation_id = ? AND id > ?
         ORDER BY created_at ASC
         LIMIT 100'
    );
    $msgStmt->execute(array($convId, $after));
    $messages = $msgStmt->fetchAll();

    // Mark admin messages as read
    $db->prepare(
        'UPDATE messages SET is_read = 1
         WHERE conversation_id = ? AND sender_type = "admin" AND is_read = 0'
    )->execute(array($convId));

    // Cast types
    $result = array();
    foreach ($messages as $m) {
        $result[] = array(
            'id'          => (int) $m['id'],
            'sender_type' => $m['sender_type'],
            'content'     => $m['content'],
            'is_read'     => (bool) $m['is_read'],
            'created_at'  => $m['created_at'],
        );
    }

    jsonResponse(array('messages' => $result));
}

// ── GET /api/chat/unread ───────────────────────────
if ($method === 'GET' && $routeAction === 'unread') {
    $stmt = $db->prepare(
        'SELECT COUNT(*) AS cnt FROM messages m
         JOIN conversations c ON m.conversation_id = c.id
         WHERE c.user_id = ? AND m.sender_type = "admin" AND m.is_read = 0'
    );
    $stmt->execute(array($userId));
    $row = $stmt->fetch();

    jsonResponse(array('unread' => (int) $row['cnt']));
}

jsonError('Not found', 404);
