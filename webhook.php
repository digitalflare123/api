<?php
require_once __DIR__ . '/config.php';

header('Content-Type: application/json');

$verifyToken = 'whatsapp_nexus_secret_verify_token_2026';

// 1. Webhook Verification (GET Request from Meta)
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') {
    $mode = $_GET['hub_mode'] ?? $_GET['hub.mode'] ?? '';
    $token = $_GET['hub_verify_token'] ?? $_GET['hub.verify_token'] ?? '';
    $challenge = $_GET['hub_challenge'] ?? $_GET['hub.challenge'] ?? '';

    if ($mode === 'subscribe' && $token === $verifyToken) {
        http_response_code(200);
        echo $challenge;
        exit;
    } else {
        http_response_code(403);
        echo json_encode(['error' => 'Verification token mismatch']);
        exit;
    }
}

// 2. Incoming Webhook Event Receiver (POST Request from Meta)
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    http_response_code(200);
    echo "EVENT_RECEIVED";

    $rawInput = file_get_contents('php://input');
    $data = json_decode($rawInput, true);

    if ($data && isset($data['entry'])) {
        $logFile = __DIR__ . '/data/webhook_events.log';
        $logEntry = date('[Y-m-d H:i:s] ') . $rawInput . PHP_EOL;
        file_put_contents($logFile, $logEntry, FILE_APPEND);
    }
    exit;
}
?>
