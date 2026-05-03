<?php
// Quick diagnostic — DELETE after use!
error_reporting(E_ALL);
ini_set('display_errors', 1);
header('Content-Type: text/plain');

echo "PHP Version: " . PHP_VERSION . "\n";
echo "PDO available: " . (extension_loaded('pdo') ? 'YES' : 'NO') . "\n";
echo "PDO MySQL: " . (extension_loaded('pdo_mysql') ? 'YES' : 'NO') . "\n";
echo "Session: " . (extension_loaded('session') ? 'YES' : 'NO') . "\n\n";

// Test DB
try {
    require_once __DIR__ . '/config.php';
    echo "Config loaded OK\n";
    $db = getDB();
    echo "DB connected OK\n";
    $count = $db->query('SELECT COUNT(*) FROM products')->fetchColumn();
    echo "Products count: $count\n";

    // Check chat tables
    try {
        $c = $db->query('SELECT COUNT(*) FROM conversations')->fetchColumn();
        echo "Conversations table: OK (rows: $c)\n";
    } catch (Exception $e2) {
        echo "Conversations table: MISSING — run migration_chat.sql!\n";
    }
    try {
        $m = $db->query('SELECT COUNT(*) FROM messages')->fetchColumn();
        echo "Messages table: OK (rows: $m)\n";
    } catch (Exception $e3) {
        echo "Messages table: MISSING — run migration_chat.sql!\n";
    }
} catch (Exception $e) {
    echo "ERROR: " . $e->getMessage() . "\n";
    echo "File: " . $e->getFile() . "\n";
    echo "Line: " . $e->getLine() . "\n";
}
