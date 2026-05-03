<?php
/**
 * Vouchers Handler — validate voucher code
 * Returns which products the voucher applies to
 * Variables from router: $method, $routeAction
 */
$db = getDB();

// ── POST /api/vouchers/validate ──────────────
if ($method === 'POST' && $routeAction === 'validate') {
    requireAuth();

    $body = getBody();
    $code = isset($body['code']) ? strtoupper(trim($body['code'])) : '';

    if (!$code) jsonError('Voucher code is required');

    $stmt = $db->prepare(
        'SELECT id, code, discount_amount, max_uses, used_count, is_active
         FROM vouchers WHERE code = ?'
    );
    $stmt->execute(array($code));
    $voucher = $stmt->fetch();

    if (!$voucher) jsonError('Invalid voucher code', 404);
    if (!$voucher['is_active']) jsonError('This voucher is no longer active');
    if ($voucher['used_count'] >= $voucher['max_uses']) jsonError('This voucher has reached its usage limit');

    // Get linked products (empty = applies to all)
    $vpStmt = $db->prepare('SELECT product_id FROM voucher_products WHERE voucher_id = ?');
    $vpStmt->execute(array($voucher['id']));
    $linkedProducts = $vpStmt->fetchAll(PDO::FETCH_COLUMN);

    // Convert to int array
    $productIds = array_map('intval', $linkedProducts);

    jsonResponse(array(
        'valid'           => true,
        'code'            => $voucher['code'],
        'discount_amount' => (float) $voucher['discount_amount'],
        'product_ids'     => $productIds, // empty array = applies to all
    ));
}

jsonError('Method not allowed', 405);
