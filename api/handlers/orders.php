<?php
/**
 * Orders Handler — checkout, order history, order detail
 * Variables from router: $method, $routeId
 */
$db     = getDB();
$userId = requireAuth();

function generateOrderCode() {
    $ts   = strtoupper(base_convert((string) time(), 10, 36));
    $rand = strtoupper(bin2hex(random_bytes(3)));
    return "KB-{$ts}-{$rand}";
}

// ── POST /api/orders — Checkout ─────────────
if ($method === 'POST' && !$routeId) {
    try {
        $db->beginTransaction();

        $stmt = $db->prepare('SELECT id FROM carts WHERE user_id = ? AND status = ? LIMIT 1');
        $stmt->execute(array($userId, 'active'));
        $cart = $stmt->fetch();

        if (!$cart) {
            $db->rollBack();
            jsonError('No active cart found');
        }
        $cartId = (int) $cart['id'];

        $stmt = $db->prepare(
            'SELECT ci.id, ci.product_id, ci.quantity, ci.price_snapshot,
                    p.name, p.slug, p.price, p.stock_quantity, p.is_active,
                    p.duration_label, p.delivery_method, p.activation_time, p.support_note
             FROM cart_items ci
             JOIN products p ON ci.product_id = p.id
             WHERE ci.cart_id = ?'
        );
        $stmt->execute(array($cartId));
        $items = $stmt->fetchAll();

        if (empty($items)) {
            $db->rollBack();
            jsonError('Cart is empty');
        }

        foreach ($items as $item) {
            if (!$item['is_active']) {
                $db->rollBack();
                jsonError("{$item['name']} is no longer available");
            }
            if ($item['stock_quantity'] < $item['quantity']) {
                $db->rollBack();
                jsonError("Insufficient stock for {$item['name']}");
            }
        }

        $totalAmount = 0;
        foreach ($items as $i) {
            $totalAmount += (float) $i['price'] * (int) $i['quantity'];
        }

        $body = getBody();
        $orderCode = generateOrderCode();
        $noteValue = isset($body['note']) ? $body['note'] : null;

        // Handle metadata
        $metadataValue = null;
        if (isset($body['metadata']) && is_array($body['metadata'])) {
            $safeMetadata = array(
                'service_email' => filter_var($body['metadata']['service_email'], FILTER_SANITIZE_EMAIL),
                'subscription_duration' => in_array($body['metadata']['subscription_duration'], array('1_month', '3_months')) 
                    ? $body['metadata']['subscription_duration'] 
                    : '1_month'
            );
            $metadataValue = json_encode($safeMetadata, JSON_UNESCAPED_UNICODE);
        }

        // Voucher support
        $voucherId = null;
        $discountAmount = 0;
        $voucherCode = isset($body['voucher_code']) ? strtoupper(trim($body['voucher_code'])) : '';

        if ($voucherCode) {
            $vstmt = $db->prepare(
                'SELECT id, discount_amount, max_uses, used_count, is_active
                 FROM vouchers WHERE code = ?'
            );
            $vstmt->execute(array($voucherCode));
            $voucher = $vstmt->fetch();

            if ($voucher && $voucher['is_active'] && $voucher['used_count'] < $voucher['max_uses']) {
                $voucherId = (int) $voucher['id'];

                // Check product-specific voucher
                $vpStmt = $db->prepare('SELECT product_id FROM voucher_products WHERE voucher_id = ?');
                $vpStmt->execute(array($voucherId));
                $linkedPids = $vpStmt->fetchAll(PDO::FETCH_COLUMN);

                if (!empty($linkedPids)) {
                    // Calculate qualifying items subtotal
                    $qualifyingTotal = 0;
                    foreach ($items as $i) {
                        if (in_array($i['product_id'], $linkedPids)) {
                            $qualifyingTotal += (float) $i['price'] * (int) $i['quantity'];
                        }
                    }

                    if ($qualifyingTotal <= 0) {
                        // No qualifying items — skip voucher
                        $voucherId = null;
                    } else {
                        // Cap discount at qualifying items subtotal
                        $discountAmount = min((float) $voucher['discount_amount'], $qualifyingTotal);
                        $totalAmount = max(0, $totalAmount - $discountAmount);
                    }
                } else {
                    // Global voucher — applies to full total
                    $discountAmount = min((float) $voucher['discount_amount'], $totalAmount);
                    $totalAmount = max(0, $totalAmount - $discountAmount);
                }

                // Increment used count (only if voucher was actually applied)
                if ($voucherId) {
                    $db->prepare('UPDATE vouchers SET used_count = used_count + 1 WHERE id = ?')
                        ->execute(array($voucherId));
                }
            }
        }

        $stmt = $db->prepare(
            'INSERT INTO orders (user_id, cart_id, order_code, total_amount, status, payment_status, note, voucher_id, discount_amount, metadata)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute(array($userId, $cartId, $orderCode, $totalAmount, 'pending', 'unpaid', $noteValue, $voucherId, $discountAmount, $metadataValue));
        $orderId = (int) $db->lastInsertId();

        $insertItem = $db->prepare(
            'INSERT INTO order_items
             (order_id, product_id, product_name_snapshot, product_slug_snapshot,
              price_snapshot, quantity, duration_label_snapshot,
              delivery_method_snapshot, activation_time_snapshot, support_note_snapshot)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $reduceStock = $db->prepare(
            'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?'
        );

        foreach ($items as $item) {
            $insertItem->execute(array(
                $orderId, $item['product_id'], $item['name'], $item['slug'],
                $item['price'], $item['quantity'], $item['duration_label'],
                $item['delivery_method'], $item['activation_time'], $item['support_note'],
            ));
            $reduceStock->execute(array($item['quantity'], $item['product_id']));
        }

        $db->prepare('UPDATE carts SET status = ? WHERE id = ?')->execute(array('converted', $cartId));

        $db->commit();

        jsonResponse(array(
            'message' => 'Order placed successfully',
            'order'   => array(
                'id'           => $orderId,
                'order_code'   => $orderCode,
                'total_amount' => $totalAmount,
            ),
        ), 201);

    } catch (Exception $e) {
        $db->rollBack();
        jsonError('Server error', 500);
    }
}

// ── GET /api/orders/:id — Order detail ──────
if ($method === 'GET' && $routeId) {
    $stmt = $db->prepare(
        'SELECT id, order_code, total_amount, status, payment_status,
                payment_method, note, created_at
         FROM orders WHERE id = ? AND user_id = ?'
    );
    $stmt->execute(array($routeId, $userId));
    $order = $stmt->fetch();

    if (!$order) jsonError('Order not found', 404);

    $stmt = $db->prepare(
        'SELECT product_name_snapshot AS name, product_slug_snapshot AS slug,
                price_snapshot AS price, quantity,
                duration_label_snapshot AS duration,
                delivery_method_snapshot AS delivery,
                activation_time_snapshot AS activation,
                support_note_snapshot AS support
         FROM order_items WHERE order_id = ?'
    );
    $stmt->execute(array($routeId));
    $items = $stmt->fetchAll();

    $order['total_amount'] = (float) $order['total_amount'];
    $order['items'] = array_map(function ($i) {
        $i['price'] = (float) $i['price'];
        $i['quantity'] = (int) $i['quantity'];
        return $i;
    }, $items);

    jsonResponse(array('order' => $order));
}

// ── GET /api/orders — Order history ─────────
if ($method === 'GET' && !$routeId) {
    $stmt = $db->prepare(
        'SELECT id, order_code, total_amount, status, payment_status, created_at
         FROM orders WHERE user_id = ? ORDER BY created_at DESC'
    );
    $stmt->execute(array($userId));
    $orders = $stmt->fetchAll();

    jsonResponse(array(
        'orders' => array_map(function ($o) {
            $o['total_amount'] = (float) $o['total_amount'];
            return $o;
        }, $orders),
    ));
}
// ── DELETE /api/orders/:id — Cancel unpaid order ──
if ($method === 'DELETE' && $routeId) {
    $stmt = $db->prepare(
        'SELECT id, payment_status, status, voucher_id
         FROM orders WHERE id = ? AND user_id = ?'
    );
    $stmt->execute(array($routeId, $userId));
    $order = $stmt->fetch();

    if (!$order) jsonError('Order not found', 404);
    if ($order['payment_status'] === 'paid') jsonError('Cannot cancel a paid order');
    if ($order['status'] === 'cancelled') jsonError('Order is already cancelled');

    try {
        $db->beginTransaction();

        // Restore stock
        $stmt = $db->prepare(
            'SELECT product_id, quantity FROM order_items WHERE order_id = ?'
        );
        $stmt->execute(array($routeId));
        $items = $stmt->fetchAll();

        $restoreStock = $db->prepare(
            'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?'
        );
        foreach ($items as $item) {
            $restoreStock->execute(array($item['quantity'], $item['product_id']));
        }

        // Reverse voucher usage
        if ($order['voucher_id']) {
            $db->prepare('UPDATE vouchers SET used_count = GREATEST(0, used_count - 1) WHERE id = ?')
                ->execute(array($order['voucher_id']));
        }

        // Mark order cancelled
        $db->prepare('UPDATE orders SET status = ?, payment_status = ? WHERE id = ?')
            ->execute(array('cancelled', 'cancelled', $routeId));

        $db->commit();
        jsonResponse(array('message' => 'Order cancelled successfully'));

    } catch (Exception $e) {
        $db->rollBack();
        jsonError('Failed to cancel order', 500);
    }
}

jsonError('Method not allowed', 405);
