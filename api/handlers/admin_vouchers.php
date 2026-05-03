<?php
/**
 * Admin Vouchers Handler — list, create, update, deactivate
 * Supports product-specific vouchers
 * Variables from router: $method, $routeId
 * Admin auth already verified by router
 */
$db = getDB();

// ── GET /api/admin/vouchers ─────────────────
if ($method === 'GET' && !$routeId) {
    $rows = $db->query(
        'SELECT id, code, discount_amount, max_uses, used_count, is_active, created_at
         FROM vouchers ORDER BY created_at DESC'
    )->fetchAll();

    // Load linked products for each voucher
    $vpStmt = $db->prepare(
        'SELECT vp.product_id, p.name AS product_name
         FROM voucher_products vp
         JOIN products p ON vp.product_id = p.id
         WHERE vp.voucher_id = ?'
    );

    foreach ($rows as &$v) {
        $v['discount_amount'] = (float) $v['discount_amount'];
        $v['max_uses']   = (int) $v['max_uses'];
        $v['used_count'] = (int) $v['used_count'];
        $v['is_active']  = (bool) $v['is_active'];

        $vpStmt->execute(array($v['id']));
        $v['products'] = $vpStmt->fetchAll();
    }
    unset($v);

    jsonResponse(array('vouchers' => $rows));
}

// ── POST /api/admin/vouchers — Create ───────
if ($method === 'POST' && !$routeId) {
    $body = getBody();
    $code     = isset($body['code']) ? strtoupper(trim($body['code'])) : '';
    $discount = isset($body['discount_amount']) ? (int) $body['discount_amount'] : 0;
    $maxUses  = isset($body['max_uses']) ? (int) $body['max_uses'] : 1;
    $productIds = isset($body['product_ids']) ? $body['product_ids'] : array();

    if (!$code) jsonError('Voucher code is required');
    if ($discount <= 0) jsonError('Discount amount must be positive');

    // Check uniqueness
    $stmt = $db->prepare('SELECT id FROM vouchers WHERE code = ?');
    $stmt->execute(array($code));
    if ($stmt->fetch()) jsonError('A voucher with this code already exists', 409);

    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            'INSERT INTO vouchers (code, discount_amount, max_uses, used_count, is_active) VALUES (?, ?, ?, 0, 1)'
        );
        $stmt->execute(array($code, $discount, $maxUses));
        $voucherId = (int) $db->lastInsertId();

        // Link to specific products (if any)
        if (!empty($productIds)) {
            $vpStmt = $db->prepare('INSERT INTO voucher_products (voucher_id, product_id) VALUES (?, ?)');
            foreach ($productIds as $pid) {
                $vpStmt->execute(array($voucherId, (int) $pid));
            }
        }

        $db->commit();
    } catch (Exception $e) {
        $db->rollBack();
        jsonError('Failed to create voucher: ' . $e->getMessage());
    }

    jsonResponse(array('message' => 'Voucher created', 'id' => $voucherId), 201);
}

// ── PUT /api/admin/vouchers/:id — Update ────
if ($method === 'PUT' && $routeId) {
    $body = getBody();
    $updates = array();
    $values  = array();

    if (isset($body['discount_amount'])) {
        $updates[] = 'discount_amount = ?';
        $values[]  = (int) $body['discount_amount'];
    }
    if (isset($body['max_uses'])) {
        $updates[] = 'max_uses = ?';
        $values[]  = (int) $body['max_uses'];
    }
    if (isset($body['is_active'])) {
        $updates[] = 'is_active = ?';
        $values[]  = $body['is_active'] ? 1 : 0;
    }

    $db->beginTransaction();
    try {
        if (!empty($updates)) {
            $values[] = $routeId;
            $db->prepare('UPDATE vouchers SET ' . implode(', ', $updates) . ' WHERE id = ?')
                ->execute($values);
        }

        // Update product associations if provided
        if (array_key_exists('product_ids', $body)) {
            $db->prepare('DELETE FROM voucher_products WHERE voucher_id = ?')
                ->execute(array($routeId));

            $productIds = $body['product_ids'];
            if (!empty($productIds)) {
                $vpStmt = $db->prepare('INSERT INTO voucher_products (voucher_id, product_id) VALUES (?, ?)');
                foreach ($productIds as $pid) {
                    $vpStmt->execute(array($routeId, (int) $pid));
                }
            }
        }

        $db->commit();
    } catch (Exception $e) {
        $db->rollBack();
        jsonError('Failed to update voucher: ' . $e->getMessage());
    }

    jsonResponse(array('message' => 'Voucher updated'));
}

// ── DELETE /api/admin/vouchers/:id — Deactivate
if ($method === 'DELETE' && $routeId) {
    $db->prepare('UPDATE vouchers SET is_active = 0 WHERE id = ?')->execute(array($routeId));
    jsonResponse(array('message' => 'Voucher deactivated'));
}

jsonError('Method not allowed', 405);
