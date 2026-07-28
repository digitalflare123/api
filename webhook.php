<?php
/**
 * WhatsApp Cloud API v25.0 Webhook Receiver & Verification Handler
 */

// Disable error display polluting output during verification
ini_set('display_errors', 0);
error_reporting(E_ALL);

$verifyToken = 'whatsapp_nexus_secret_verify_token_2026';

// 1. Meta Webhook GET Verification Request
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') {
    
    // Parse query parameters from $_GET or directly from QUERY_STRING (to handle dot to underscore conversions in PHP)
    $queryString = $_SERVER['QUERY_STRING'] ?? '';
    parse_str($queryString, $queryParams);

    $mode = $_GET['hub_mode'] ?? $_GET['hub.mode'] ?? $queryParams['hub_mode'] ?? $queryParams['hub.mode'] ?? '';
    $token = $_GET['hub_verify_token'] ?? $_GET['hub.verify_token'] ?? $queryParams['hub_verify_token'] ?? $queryParams['hub.verify_token'] ?? '';
    $challenge = $_GET['hub_challenge'] ?? $_GET['hub.challenge'] ?? $queryParams['hub_challenge'] ?? $queryParams['hub.challenge'] ?? '';

    if ($mode === 'subscribe' && $token === $verifyToken) {
        // Must return plain text with HTTP 200 and the challenge code
        header('Content-Type: text/plain; charset=utf-8');
        http_response_code(200);
        echo $challenge;
        exit;
    } else {
        header('Content-Type: text/plain; charset=utf-8');
        http_response_code(403);
        echo "Verification token mismatch";
        exit;
    }
}

// 2. Meta Webhook POST Event Receiver (Incoming Messages & Status Updates)
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    // Immediately respond HTTP 200 OK to Meta
    header('Content-Type: text/plain; charset=utf-8');
    http_response_code(200);
    echo "EVENT_RECEIVED";

    $rawInput = file_get_contents('php://input');
    if ($rawInput) {
        $dataDir = __DIR__ . '/data';
        if (!file_exists($dataDir)) {
            @mkdir($dataDir, 0777, true);
        }
        
        $logFile = $dataDir . '/webhook_events.log';
        $logEntry = date('[Y-m-d H:i:s] ') . $rawInput . PHP_EOL;
        @file_put_contents($logFile, $logEntry, FILE_APPEND);
    }
    exit;
}

header('Content-Type: text/plain; charset=utf-8');
echo "WhatsApp Nexus Webhook Endpoint Active";
?>
