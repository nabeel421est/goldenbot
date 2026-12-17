<?php
// يمرّر طلب البوت إلى خادم GoldenBot ويعيد الرد كما هو. لا يحفظ أي شيء هنا.
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); header('Content-Type: text/plain'); exit("error=bad_request\n"); }
$body = file_get_contents('php://input', false, null, 0, 60001);
if ($body === false || strlen($body) > 60000) { http_response_code(400); header('Content-Type: text/plain'); exit("error=bad_request\n"); }
$file = ($_GET['do'] ?? '') === 'file';
$c = curl_init('https://jivytljpikjgynucqvss.supabase.co/functions/v1/bot' . ($file ? '?do=file' : ''));
curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_HTTPHEADER => ['Content-Type: text/plain'], CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => $file ? 40 : 10]);
$out = curl_exec($c); $code = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
if ($out === false || $code === 0) { http_response_code(502); header('Content-Type: text/plain'); exit("error=server\n"); }
http_response_code($code); header('Content-Type: ' . ($file && $code === 200 ? 'application/octet-stream' : 'text/plain; charset=utf-8')); header('Content-Length: ' . strlen($out)); echo $out;
