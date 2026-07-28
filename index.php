<?php
// WAMP Apache entry point - serves the main Web UI Dashboard
$htmlFile = __DIR__ . '/public/index.html';
if (file_exists($htmlFile)) {
    // Read and fix static asset paths if served via PHP
    $content = file_get_contents($htmlFile);
    echo $content;
} else {
    echo "<h1>WhatsApp Bulk & OTP Gateway Software</h1><p>Public UI file not found.</p>";
}
?>
