<?php
/**
 * Admin Dashboard Handler — aggregated stats for the dashboard
 * Variables from router: $method, $routeId
 * Admin auth already verified by router
 */
$db = getDB();

if ($method !== 'GET') {
    jsonError('Method not allowed', 405);
}

// Time period filter
$period = isset($_GET['period']) ? $_GET['period'] : '30';
$daysMap = array('7' => 7, '30' => 30, 'all' => null);
$days = array_key_exists($period, $daysMap) ? $daysMap[$period] : 30;

$dateFilter = '';
$dateFilterOrders = '';
$dateFilterUsers = '';
if ($days !== null) {
    $dateFilter = " AND created_at >= DATE_SUB(NOW(), INTERVAL $days DAY)";
    $dateFilterOrders = " AND o.created_at >= DATE_SUB(NOW(), INTERVAL $days DAY)";
    $dateFilterUsers = " AND u.created_at >= DATE_SUB(NOW(), INTERVAL $days DAY)";
}

// ── KPI 1: Total Revenue (paid orders) ────────────
$stmt = $db->query(
    "SELECT COALESCE(SUM(total_amount), 0) AS total
     FROM orders
     WHERE payment_status = 'paid'" . $dateFilter
);
$totalRevenue = (float) $stmt->fetchColumn();

// ── KPI 2: Pending Revenue (unpaid orders) ────────
$stmt = $db->query(
    "SELECT COALESCE(SUM(total_amount), 0) AS total
     FROM orders
     WHERE payment_status = 'unpaid' AND status != 'cancelled'" . $dateFilter
);
$pendingRevenue = (float) $stmt->fetchColumn();

// ── KPI 3: Total Orders count ─────────────────────
$stmt = $db->query(
    "SELECT COUNT(*) FROM orders WHERE 1=1" . $dateFilter
);
$totalOrders = (int) $stmt->fetchColumn();

// ── KPI 4: New Users count ────────────────────────
$stmt = $db->query(
    "SELECT COUNT(*) FROM users AS u WHERE role = 'user'" . $dateFilterUsers
);
$newUsers = (int) $stmt->fetchColumn();

// ── Previous period comparison (for trend arrows) ──
if ($days !== null) {
    $prevDateFilter = " AND created_at >= DATE_SUB(NOW(), INTERVAL " . ($days * 2) . " DAY) AND created_at < DATE_SUB(NOW(), INTERVAL $days DAY)";
    $prevDateFilterUsers = " AND u.created_at >= DATE_SUB(NOW(), INTERVAL " . ($days * 2) . " DAY) AND u.created_at < DATE_SUB(NOW(), INTERVAL $days DAY)";

    $stmt = $db->query(
        "SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE payment_status = 'paid'" . $prevDateFilter
    );
    $prevRevenue = (float) $stmt->fetchColumn();

    $stmt = $db->query(
        "SELECT COUNT(*) FROM orders WHERE 1=1" . $prevDateFilter
    );
    $prevOrders = (int) $stmt->fetchColumn();

    $stmt = $db->query(
        "SELECT COUNT(*) FROM users AS u WHERE role = 'user'" . $prevDateFilterUsers
    );
    $prevUsers = (int) $stmt->fetchColumn();

    $stmt = $db->query(
        "SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE payment_status = 'unpaid' AND status != 'cancelled'" . $prevDateFilter
    );
    $prevPending = (float) $stmt->fetchColumn();
} else {
    $prevRevenue = 0;
    $prevOrders = 0;
    $prevUsers = 0;
    $prevPending = 0;
}

// ── Order trend (daily counts for line chart) ──────
$trendDays = ($days !== null) ? $days : 90;
$stmt = $db->query(
    "SELECT DATE(created_at) AS day, COUNT(*) AS count, COALESCE(SUM(total_amount), 0) AS revenue
     FROM orders
     WHERE created_at >= DATE_SUB(NOW(), INTERVAL $trendDays DAY)
     GROUP BY DATE(created_at)
     ORDER BY day ASC"
);
$orderTrend = $stmt->fetchAll(PDO::FETCH_ASSOC);

// Fill missing days with zeros
$filledTrend = array();
$startDate = new DateTime("-{$trendDays} days");
$endDate = new DateTime();
$interval = new DateInterval('P1D');
$dateRange = new DatePeriod($startDate, $interval, $endDate);

$trendMap = array();
foreach ($orderTrend as $row) {
    $trendMap[$row['day']] = array(
        'count' => (int) $row['count'],
        'revenue' => (float) $row['revenue']
    );
}

foreach ($dateRange as $date) {
    $d = $date->format('Y-m-d');
    $filledTrend[] = array(
        'day' => $d,
        'count' => isset($trendMap[$d]) ? $trendMap[$d]['count'] : 0,
        'revenue' => isset($trendMap[$d]) ? $trendMap[$d]['revenue'] : 0,
    );
}

// ── Best-selling products (bar chart) ──────────────
$bestSellingFilter = ($days !== null)
    ? "WHERE o.created_at >= DATE_SUB(NOW(), INTERVAL $days DAY)"
    : "WHERE 1=1";

$stmt = $db->query(
    "SELECT oi.product_name_snapshot AS name,
            SUM(oi.quantity) AS total_sold,
            SUM(oi.price_snapshot * oi.quantity) AS total_revenue
     FROM order_items oi
     JOIN orders o ON oi.order_id = o.id
     $bestSellingFilter
     GROUP BY oi.product_name_snapshot
     ORDER BY total_sold DESC
     LIMIT 6"
);
$bestSelling = array_map(function ($row) {
    $row['total_sold'] = (int) $row['total_sold'];
    $row['total_revenue'] = (float) $row['total_revenue'];
    return $row;
}, $stmt->fetchAll(PDO::FETCH_ASSOC));

// ── Order status breakdown ─────────────────────────
$stmt = $db->query(
    "SELECT status, COUNT(*) AS count
     FROM orders
     WHERE 1=1" . $dateFilter . "
     GROUP BY status
     ORDER BY count DESC"
);
$statusBreakdown = array_map(function ($row) {
    $row['count'] = (int) $row['count'];
    return $row;
}, $stmt->fetchAll(PDO::FETCH_ASSOC));
// ── Recent orders (last 5) ─────────────────────────
$stmt = $db->query(
    "SELECT o.id, o.order_code, o.total_amount, o.status, o.payment_status,
            o.created_at, u.email AS user_email,
            p.display_name AS user_name
     FROM orders o
     JOIN users u ON o.user_id = u.id
     LEFT JOIN profiles p ON u.id = p.user_id
     ORDER BY o.created_at DESC
     LIMIT 5"
);
$recentOrders = array_map(function ($row) {
    $row['total_amount'] = (float) $row['total_amount'];
    return $row;
}, $stmt->fetchAll(PDO::FETCH_ASSOC));

// ── Low-stock products (alert widget) ──────────────
$stmt = $db->query(
    "SELECT id, name, stock_quantity, image_url
     FROM products
     WHERE is_active = 1 AND stock_quantity <= 10
     ORDER BY stock_quantity ASC
     LIMIT 5"
);
$lowStock = array_map(function ($row) {
    $row['stock_quantity'] = (int) $row['stock_quantity'];
    return $row;
}, $stmt->fetchAll(PDO::FETCH_ASSOC));

// ── Average order value ────────────────────────────
$avgStmt = $db->query(
    "SELECT COALESCE(AVG(total_amount), 0) AS avg_value
     FROM orders
     WHERE payment_status = 'paid'" . $dateFilter
);
$avgOrderValue = (float) $avgStmt->fetchColumn();

// ── Payment breakdown ──────────────────────────────
$stmt = $db->query(
    "SELECT payment_status, COUNT(*) AS count
     FROM orders
     WHERE 1=1" . $dateFilter . "
     GROUP BY payment_status
     ORDER BY count DESC"
);
$paymentBreakdown = array_map(function ($row) {
    $row['count'] = (int) $row['count'];
    return $row;
}, $stmt->fetchAll(PDO::FETCH_ASSOC));

// ── Response ───────────────────────────────────────
jsonResponse(array(
    'period' => $period,
    'kpi' => array(
        'total_revenue' => $totalRevenue,
        'pending_revenue' => $pendingRevenue,
        'total_orders' => $totalOrders,
        'new_users' => $newUsers,
        'prev_revenue' => $prevRevenue,
        'prev_pending' => $prevPending,
        'prev_orders' => $prevOrders,
        'prev_users' => $prevUsers,
        'avg_order_value' => $avgOrderValue,
    ),
    'order_trend' => $filledTrend,
    'best_selling' => $bestSelling,
    'status_breakdown' => $statusBreakdown,
    'payment_breakdown' => $paymentBreakdown,
    'recent_orders' => $recentOrders,
    'low_stock' => $lowStock,
));
