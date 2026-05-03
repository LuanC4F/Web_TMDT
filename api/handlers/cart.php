<?php
/**
 * Cart Handler — get cart, add/update/remove items
 * Variables from router: $method, $routeAction, $routeId
 */
$db     = getDB();
$userId = requireAuth();

function getOrCreateCart($db, $userId) {
    $stmt = $db->prepare('SELECT id FROM carts WHERE user_id = ? AND status = ? LIMIT 1');
    $stmt->execute(array($userId, 'active'));
    $row = $stmt->fetch();
    if ($row) return (int) $row['id'];

    $stmt = $db->prepare('INSERT INTO carts (user_id, status) VALUES (?, ?)');
    $stmt->execute(array($userId, 'active'));
    return (int) $db->lastInsertId();
}

// ── GET /api/cart ────────────────────────────
if ($method === 'GET' && !$routeAction) {
    $cartId = getOrCreateCart($db, $userId);

    $stmt = $db->prepare(
        'SELECT ci.id, ci.product_id, ci.quantity, ci.price_snapshot,
                p.name, p.image_url, p.price AS current_price,
                p.duration_label, p.stock_quantity, p.is_active
         FROM cart_items ci
         JOIN products p ON ci.product_id = p.id
         WHERE ci.cart_id = ?
         ORDER BY ci.created_at ASC'
    );
    $stmt->execute(array($cartId));
    $items = $stmt->fetchAll();

    $mapped = array();
    foreach ($items as $i) {
        $mapped[] = array(
            'id'            => (int) $i['id'],
            'product_id'    => (int) $i['product_id'],
            'name'          => $i['name'],
            'image'         => $i['image_url'],
            'price'         => (float) $i['price_snapshot'],
            'current_price' => (float) $i['current_price'],
            'quantity'      => (int) $i['quantity'],
            'duration'      => $i['duration_label'],
            'in_stock'      => $i['stock_quantity'] > 0 && $i['is_active'],
        );
    }

    jsonResponse(array('cart_id' => $cartId, 'items' => $mapped));
}

// ── POST /api/cart/items ─────────────────────
if ($method === 'POST' && $routeAction === 'items') {
    $body      = getBody();
    $productId = (int) (isset($body['product_id']) ? $body['product_id'] : 0);
    $quantity  = (int) (isset($body['quantity']) ? $body['quantity'] : 1);

    if (!$productId) jsonError('product_id is required');

    $stmt = $db->prepare('SELECT id, price, stock_quantity, is_active FROM products WHERE id = ?');
    $stmt->execute(array($productId));
    $product = $stmt->fetch();

    if (!$product || !$product['is_active']) jsonError('Product not found or unavailable', 404);
    if ($product['stock_quantity'] < $quantity) jsonError('Insufficient stock');

    $cartId = getOrCreateCart($db, $userId);

    $stmt = $db->prepare('SELECT id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ?');
    $stmt->execute(array($cartId, $productId));
    $existing = $stmt->fetch();

    if ($existing) {
        $newQty = (int) $existing['quantity'] + $quantity;
        $stmt = $db->prepare('UPDATE cart_items SET quantity = ?, price_snapshot = ? WHERE id = ?');
        $stmt->execute(array($newQty, $product['price'], $existing['id']));
    } else {
        $stmt = $db->prepare(
            'INSERT INTO cart_items (cart_id, product_id, quantity, price_snapshot) VALUES (?, ?, ?, ?)'
        );
        $stmt->execute(array($cartId, $productId, $quantity, $product['price']));
    }

    jsonResponse(array('message' => 'Item added to cart'));
}

// ── PUT /api/cart/items/:id ──────────────────
if ($method === 'PUT' && $routeAction === 'items' && $routeId) {
    $body     = getBody();
    $quantity = (int) (isset($body['quantity']) ? $body['quantity'] : 0);

    if ($quantity < 1) jsonError('Quantity must be at least 1');

    $cartId = getOrCreateCart($db, $userId);

    $stmt = $db->prepare('SELECT ci.id, ci.product_id FROM cart_items ci WHERE ci.id = ? AND ci.cart_id = ?');
    $stmt->execute(array($routeId, $cartId));
    $item = $stmt->fetch();

    if (!$item) jsonError('Cart item not found', 404);

    $stmt = $db->prepare('SELECT stock_quantity FROM products WHERE id = ?');
    $stmt->execute(array($item['product_id']));
    $prod = $stmt->fetch();

    if ($prod['stock_quantity'] < $quantity) jsonError('Insufficient stock');

    $db->prepare('UPDATE cart_items SET quantity = ? WHERE id = ?')->execute(array($quantity, $routeId));
    jsonResponse(array('message' => 'Quantity updated'));
}

// ── DELETE /api/cart/items/:id ────────────────
if ($method === 'DELETE' && $routeAction === 'items' && $routeId) {
    $cartId = getOrCreateCart($db, $userId);

    $stmt = $db->prepare('DELETE FROM cart_items WHERE id = ? AND cart_id = ?');
    $stmt->execute(array($routeId, $cartId));

    if ($stmt->rowCount() === 0) jsonError('Cart item not found', 404);
    jsonResponse(array('message' => 'Item removed from cart'));
}

jsonError('Method not allowed', 405);
