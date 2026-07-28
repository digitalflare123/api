<?php
require_once __DIR__ . '/config.php';

header('Content-Type: application/json');

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$input = json_decode(file_get_contents('php://input'), true) ?? $_POST;

if ($action === 'send_test' || isset($input['to'])) {
    $to = preg_replace('/\D/', '', $input['to'] ?? '');
    $template = $input['template'] ?? 'jaspers_market_order_confirmation_v1';
    $language = $input['language'] ?? 'en_US';
    $params = $input['parameters'] ?? ['John Doe', '123456', 'Jul 28, 2026'];

    $components = [];
    if (!empty($params)) {
        $bodyParams = [];
        foreach ($params as $p) {
            $bodyParams[] = ['type' => 'text', 'text' => (string)$p];
        }
        $components[] = [
            'type' => 'body',
            'parameters' => $bodyParams
        ];
    }

    $payload = [
        'messaging_product' => 'whatsapp',
        'to' => $to,
        'type' => 'template',
        'template' => [
            'name' => $template,
            'language' => ['code' => $language],
            'components' => $components
        ]
    ];

    $result = send_whatsapp_meta_msg($payload);
    echo json_encode($result);
    exit;
}

if ($action === 'otp_send') {
    $phone = preg_replace('/\D/', '', $input['phone'] ?? '');
    $otp = $input['otp'] ?? (string)rand(100000, 999999);
    $template = $input['template'] ?? 'jaspers_market_order_confirmation_v1';

    $payload = [
        'messaging_product' => 'whatsapp',
        'to' => $phone,
        'type' => 'template',
        'template' => [
            'name' => $template,
            'language' => ['code' => 'en_US'],
            'components' => [
                [
                    'type' => 'body',
                    'parameters' => [
                        ['type' => 'text', 'text' => 'Website OTP'],
                        ['type' => 'text', 'text' => $otp],
                        ['type' => 'text', 'text' => date('M d, Y')]
                    ]
                ]
            ]
        ]
    ];

    $result = send_whatsapp_meta_msg($payload);
    $result['otp_generated'] = $otp;
    echo json_encode($result);
    exit;
}

echo json_encode(['status' => 'online', 'meta_version' => META_API_VERSION, 'default_phone_id' => DEFAULT_PHONE_NUMBER_ID]);
?>
