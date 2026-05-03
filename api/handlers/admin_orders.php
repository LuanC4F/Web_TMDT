<?php
/**
 * Admin Orders Handler — list, detail, update status
 * Variables from router: $method, $routeId
 * Admin auth already verified by router
 */
$db = getDB();

// ── GET /api/admin/orders — List ────────────
if ($method === 'GET' && !$routeId) {
    $rows = $db->query(
        'SELECT o.id, o.order_code, o.total_amount, o.status, o.payment_status,
                o.payment_method, o.created_at,
                u.email AS user_email,
                p.display_name AS user_name
         FROM orders o
         JOIN users u ON o.user_id = u.id
         LEFT JOIN profiles p ON u.id = p.user_id
         ORDER BY o.created_at DESC'
    )->fetchAll();

    jsonResponse(array(
        'orders' => array_map(function ($o) {
            $o['total_amount'] = (float) $o['total_amount'];
            return $o;
        }, $rows),
    ));
}

// ── GET /api/admin/orders/:id — Detail ──────
if ($method === 'GET' && $routeId) {
    $stmt = $db->prepare(
        'SELECT o.*, u.email AS user_email, p.display_name AS user_name
         FROM orders o
         JOIN users u ON o.user_id = u.id
         LEFT JOIN profiles p ON u.id = p.user_id
         WHERE o.id = ?'
    );
    $stmt->execute(array($routeId));
    $order = $stmt->fetch();

    if (!$order) jsonError('Order not found', 404);

    $stmt = $db->prepare(
        'SELECT product_name_snapshot AS name, price_snapshot AS price,
                quantity, duration_label_snapshot AS duration,
                delivery_method_snapshot AS delivery
         FROM order_items WHERE order_id = ?'
    );
    $stmt->execute(array($routeId));
    $items = $stmt->fetchAll();

    $order['total_amount'] = (float) $order['total_amount'];
    $order['items'] = array_map(function ($i) {
        $i['price']    = (float) $i['price'];
        $i['quantity'] = (int) $i['quantity'];
        return $i;
    }, $items);

    jsonResponse(array('order' => $order));
}

// ── PUT /api/admin/orders/:id — Update ──────
if ($method === 'PUT' && $routeId) {
    $body    = getBody();
    $updates = array();
    $values  = array();

    $status = isset($body['status']) ? $body['status'] : null;
    if ($status && in_array($status, array('pending', 'paid', 'processing', 'completed', 'cancelled'))) {
        $updates[] = 'status = ?';
        $values[]  = $status;
    }

    $payment = isset($body['payment_status']) ? $body['payment_status'] : null;
    if ($payment && in_array($payment, array('unpaid', 'paid', 'refunded'))) {
        $updates[] = 'payment_status = ?';
        $values[]  = $payment;
    }

    if (array_key_exists('payment_method', $body)) {
        $updates[] = 'payment_method = ?';
        $values[]  = $body['payment_method'];
    }
    if (array_key_exists('note', $body)) {
        $updates[] = 'note = ?';
        $values[]  = $body['note'];
    }

    if (empty($updates)) jsonError('No valid fields to update');

    $values[] = $routeId;
    $db->prepare('UPDATE orders SET ' . implode(', ', $updates) . ' WHERE id = ?')
        ->execute($values);

    jsonResponse(array('message' => 'Order updated'));
}

jsonError('Method not allowed', 405);
