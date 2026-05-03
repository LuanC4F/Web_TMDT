<?php
/**
 * Admin Products Handler — list all, create, update, deactivate
 * Variables from router: $method, $routeId
 * Admin auth already verified by router
 */
$db = getDB();

// ── GET /api/admin/products ─────────────────
if ($method === 'GET' && !$routeId) {
    $rows = $db->query(
        'SELECT id, name, slug, category, short_description, price,
                stock_quantity, image_url, duration_label, delivery_method,
                activation_time, support_note, is_active, created_at, updated_at
         FROM products ORDER BY name ASC'
    )->fetchAll();

    jsonResponse(array(
        'products' => array_map(function ($p) {
            $p['id'] = (int) $p['id'];
            $p['price'] = (float) $p['price'];
            $p['stock_quantity'] = (int) $p['stock_quantity'];
            $p['is_active'] = (bool) $p['is_active'];
            return $p;
        }, $rows),
    ));
}

// ── POST /api/admin/products — Create ───────
if ($method === 'POST' && !$routeId) {
    $body = getBody();
    $name  = isset($body['name']) ? $body['name'] : '';
    $price = isset($body['price']) ? $body['price'] : 0;

    if (!$name || !$price) jsonError('Name and price are required');

    $slug = isset($body['slug']) ? $body['slug'] : preg_replace('/[^a-z0-9]+/', '-', strtolower($name));

    $stmt = $db->prepare(
        'INSERT INTO products
         (name, slug, category, short_description, description, price,
          stock_quantity, image_url, duration_label, delivery_method,
          activation_time, support_note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute(array(
        $name, $slug,
        isset($body['category']) ? $body['category'] : '',
        isset($body['short_description']) ? $body['short_description'] : '',
        isset($body['description']) ? $body['description'] : '',
        $price,
        (int) (isset($body['stock_quantity']) ? $body['stock_quantity'] : 0),
        isset($body['image_url']) ? $body['image_url'] : '',
        isset($body['duration_label']) ? $body['duration_label'] : '',
        isset($body['delivery_method']) ? $body['delivery_method'] : '',
        isset($body['activation_time']) ? $body['activation_time'] : '',
        isset($body['support_note']) ? $body['support_note'] : '',
    ));

    jsonResponse(array('message' => 'Product created', 'id' => (int) $db->lastInsertId()), 201);
}

// ── PUT /api/admin/products/:id — Update ────
if ($method === 'PUT' && $routeId) {
    $body = getBody();
    $fields = array(
        'name', 'slug', 'category', 'short_description', 'description',
        'price', 'stock_quantity', 'image_url', 'duration_label',
        'delivery_method', 'activation_time', 'support_note', 'is_active',
    );

    $updates = array();
    $values  = array();

    foreach ($fields as $f) {
        if (array_key_exists($f, $body)) {
            $updates[] = "$f = ?";
            $values[]  = $body[$f];
        }
    }

    if (empty($updates)) jsonError('No fields to update');

    $values[] = $routeId;
    $db->prepare('UPDATE products SET ' . implode(', ', $updates) . ' WHERE id = ?')
        ->execute($values);

    jsonResponse(array('message' => 'Product updated'));
}

// ── DELETE /api/admin/products/:id — Deactivate ─
if ($method === 'DELETE' && $routeId) {
    $db->prepare('UPDATE products SET is_active = 0 WHERE id = ?')->execute(array($routeId));
    jsonResponse(array('message' => 'Product deactivated'));
}

jsonError('Method not allowed', 405);
