<?php
/**
 * WAMP Apache PHP Configuration & Meta WhatsApp Cloud API v25.0 Bridge
 */
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-API-KEY');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS, DELETE');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(200);
    exit;
}

define('META_API_VERSION', 'v25.0');
define('DEFAULT_PHONE_NUMBER_ID', '1196628126872154');
define('DEFAULT_WABA_ID', '888994644286106');
define('DEFAULT_ACCESS_TOKEN', 'EAANSwNTsPVUBSKddDQKGNuA0lRPdhz3TMlN5kyPOrp3RbkvlH29EZAXCo4AYMUknreJWd2Atx0ZCcuUid5mo9mlFp1l1tKBz0nZCxGudO4plZC1RCutm9CTgahYL98xvrNvUEltTOcbZAGJkFrgwymKWUvE9CMijjASZBQEECLGmHshirPhybebRCOsIHVggeK3qgwpmlQWHvvSrOwZA7Yj23HnI1aD7sEZAcilgKGfK0qcbqKlnKnywbONk67EJKbutCGR4f8t2tR8ZBec5aqAVaiFA9');

/**
 * Execute Meta Cloud API Request via PHP cURL
 */
function send_whatsapp_meta_msg($payload, $phoneNumberId = DEFAULT_PHONE_NUMBER_ID, $accessToken = DEFAULT_ACCESS_TOKEN) {
    $url = "https://graph.facebook.com/" . META_API_VERSION . "/{$phoneNumberId}/messages";
    
    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        'Authorization: Bearer ' . $accessToken,
        'Content-Type: application/json'
    ]);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
    curl_setopt($ch, CURLOPT_TIMEOUT, 15);
    
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $error = curl_error($ch);
    curl_close($ch);
    
    if ($error) {
        return [
            'success' => false,
            'statusCode' => 500,
            'error' => $error
        ];
    }
    
    $responseData = json_decode($response, true);
    return [
        'success' => ($httpCode >= 200 && $httpCode < 300),
        'statusCode' => $httpCode,
        'data' => $responseData
    ];
}
?>
