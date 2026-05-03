<?php
/**
 * Admin Chat Handler — inbox, messages, send, mark-read
 * Variables from router: $method, $routeId, $routeAction
 *   route=admin/chat               → list conversations
 *   route=admin/chat/{id}          → get messages
 *   route=admin/chat/{id}/read     → mark read
 *   route=admin/chat/send          → send reply
 */
$db = getDB();

// ── GET /api/admin/chat — list conversations ───────
if ($method === 'GET' && !$routeId) {
    $rows = $db->query(
        "SELECT c.id, c.user_id, c.status, c.last_message_at, c.created_at,
                u.email AS user_email,
                (SELECT content FROM messages
                 WHERE conversation_id = c.id ORDER BY id DESC LIMIT 1) AS last_message,
                (SELECT sender_type FROM messages
                 WHERE conversation_id = c.id ORDER BY id DESC LIMIT 1) AS last_sender,
                (SELECT COUNT(*) FROM messages
                 WHERE conversation_id = c.id
                 AND sender_type = 'user' AND is_read = 0) AS unread_count
         FROM conversations c
         JOIN users u ON c.user_id = u.id
         ORDER BY c.last_message_at DESC"
    )->fetchAll();

    $conversations = array();
    foreach ($rows as $r) {
        $emailParts = explode('@', $r['user_email']);
        $conversations[] = array(
            'id'              => (int) $r['id'],
            'user_id'         => (int) $r['user_id'],
            'user_name'       => $emailParts[0] ? $emailParts[0] : 'User #' . $r['user_id'],
            'user_email'      => $r['user_email'],
            'status'          => $r['status'],
            'last_message'    => $r['last_message'],
            'last_sender'     => $r['last_sender'],
            'last_message_at' => $r['last_message_at'],
            'unread_count'    => (int) $r['unread_count'],
        );
    }

    jsonResponse(array('conversations' => $conversations));
}

// ── GET /api/admin/chat/{id} — get messages ────────
if ($method === 'GET' && $routeId && $routeAction !== 'read') {
    $convId = (int) $routeId;
    $after = isset($_GET['after']) ? (int) $_GET['after'] : 0;

    // Verify conversation exists
    $check = $db->prepare('SELECT id FROM conversations WHERE id = ?');
    $check->execute(array($convId));
    if (!$check->fetch()) jsonError('Conversation not found', 404);

    $msgStmt = $db->prepare(
        'SELECT id, sender_type, sender_id, content, is_read, created_at
         FROM messages
         WHERE conversation_id = ? AND id > ?
         ORDER BY created_at ASC
         LIMIT 200'
    );
    $msgStmt->execute(array($convId, $after));
    $messages = $msgStmt->fetchAll();

    // Mark user messages as read by admin
    $db->prepare(
        'UPDATE messages SET is_read = 1
         WHERE conversation_id = ? AND sender_type = "user" AND is_read = 0'
    )->execute(array($convId));

    $result = array();
    foreach ($messages as $m) {
        $result[] = array(
            'id'          => (int) $m['id'],
            'sender_type' => $m['sender_type'],
            'sender_id'   => (int) $m['sender_id'],
            'content'     => $m['content'],
            'is_read'     => (bool) $m['is_read'],
            'created_at'  => $m['created_at'],
        );
    }

    jsonResponse(array('messages' => $result));
}

// ── PUT /api/admin/chat/{id}/read — mark read ──────
if ($method === 'PUT' && $routeId && $routeAction === 'read') {
    $convId = (int) $routeId;

    $db->prepare(
        'UPDATE messages SET is_read = 1
         WHERE conversation_id = ? AND sender_type = "user" AND is_read = 0'
    )->execute(array($convId));

    jsonResponse(array('success' => true));
}

// ── POST /api/admin/chat/send — admin reply ────────
if ($method === 'POST' && ($routeId === 'send' || $routeAction === 'send')) {
    $body = getBody();
    $convId  = isset($body['conversation_id']) ? (int) $body['conversation_id'] : 0;
    $content = isset($body['content']) ? trim($body['content']) : '';

    if ($convId <= 0) jsonError('conversation_id is required');
    if ($content === '') jsonError('Message content is required');
    if (mb_strlen($content) > 1000) jsonError('Message too long (max 1000 chars)');

    // Verify conversation exists
    $check = $db->prepare('SELECT id FROM conversations WHERE id = ?');
    $check->execute(array($convId));
    if (!$check->fetch()) jsonError('Conversation not found', 404);

    $adminId = (int) $_SESSION['user_id'];

    // Insert message
    $db->prepare(
        'INSERT INTO messages (conversation_id, sender_type, sender_id, content)
         VALUES (?, "admin", ?, ?)'
    )->execute(array($convId, $adminId, $content));
    $msgId = (int) $db->lastInsertId();

    // Update conversation timestamp
    $db->prepare(
        'UPDATE conversations SET last_message_at = NOW() WHERE id = ?'
    )->execute(array($convId));

    jsonResponse(array(
        'message' => array(
            'id'          => $msgId,
            'sender_type' => 'admin',
            'content'     => $content,
            'created_at'  => date('Y-m-d\TH:i:s'),
        ),
    ), 201);
}

jsonError('Not found', 404);
