<?php
/**
 * Products Handler — list active products, get single product
 * Variables from router: $method, $routeId
 */
$db = getDB();

function normalizeCategory($cat) {
    $map = array(
        'streaming'     => 'streaming',
        'productivity'  => 'creative',
        'creative'      => 'creative',
        'learning'      => 'learning',
        'cloud storage' => 'cloud',
        'cloud'         => 'cloud',
    );
    $key = strtolower($cat);
    return isset($map[$key]) ? $map[$key] : $key;
}

function formatProduct($p) {
    return array(
        'id'               => (int) $p['id'],
        'name'             => $p['name'],
        'slug'             => $p['slug'],
        'category'         => normalizeCategory($p['category']),
        'categoryRaw'      => $p['category'],
        'subtitle'         => isset($p['delivery_method']) ? $p['delivery_method'] : '',
        'price'            => (float) $p['price'],
        'stock'            => (int) $p['stock_quantity'],
        'image'            => $p['image_url'],
        'description'      => $p['description'],
        'shortDescription' => $p['short_description'],
        'delivery'         => $p['delivery_method'],
        'activation'       => $p['activation_time'],
        'duration'         => $p['duration_label'],
        'support'          => $p['support_note'],
    );
}

if ($method !== 'GET') jsonError('Method not allowed', 405);

if ($routeId) {
    $stmt = $db->prepare(
        'SELECT id, name, slug, category, short_description, description,
                price, stock_quantity, image_url, duration_label,
                delivery_method, activation_time, support_note, is_active
         FROM products WHERE id = ?'
    );
    $stmt->execute(array($routeId));
    $p = $stmt->fetch();

    if (!$p) jsonError('Product not found', 404);
    $product = formatProduct($p);
    $product['is_active'] = (bool) $p['is_active'];
    jsonResponse(array('product' => $product));
} else {
    $rows = $db->query(
        'SELECT id, name, slug, category, short_description, description,
                price, stock_quantity, image_url, duration_label,
                delivery_method, activation_time, support_note, is_active
         FROM products WHERE is_active = 1 ORDER BY id ASC'
    )->fetchAll();

    jsonResponse(array('products' => array_map('formatProduct', $rows)));
}
