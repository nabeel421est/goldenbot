<?php
// يمرّر طلب البوت إلى خادم GoldenBot ويعيد الرد كما هو. لا يحفظ أي شيء هنا.
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); header('Content-Type: text/plain'); exit("error=bad_request\n"); }
$body = file_get_contents('php://input', false, null, 0, 60001);
if ($body === false || strlen($body) > 60000) { http_response_code(400); header('Content-Type: text/plain'); exit("error=bad_request\n"); }
if (($_GET['do'] ?? '') === 'poll') { // سؤال خفيف كل دقيقة: هل توجد تعديلات من الإدارة؟
    header('Content-Type: text/plain; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
    if (!preg_match('/^H\|([0-9A-Z]{25})\|([0-9]{1,20})\s*$/', $body, $m)) { http_response_code(400); exit("error=bad_request\n"); }
    $c = curl_init('https://jivytljpikjgynucqvss.supabase.co/rest/v1/rpc/bot_poll');
    curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode(['p_serial' => $m[1], 'p_account' => $m[2]]), CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'apikey: sb_publishable_IPPt6HfEbjjZf5dkpzhs0g_U9JTYpdi'], CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 2, CURLOPT_TIMEOUT => 4]);
    $d = json_decode((string) curl_exec($c), true); $ok = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE) === 200 && isset($d['rev'], $d['set']);
    $m = $d['message'] ?? ''; $known = in_array($m, ['unknown_serial', 'revoked'], true); // revoked: نُقل الاشتراك إلى حساب آخر
    if (!$ok) { http_response_code($known ? 400 : 502); exit($known ? "error={$m}\n" : "error=server\n"); }
    $ai = mb_substr(preg_replace('/[\x00-\x1F<>=|]/u', ' ', (string) ($d['ai'] ?? '')), 0, 200); // ملخص السوق، سطر واحد
    exit("ok=1\nrev={$d['rev']}\nset={$d['set']}\nai={$ai}\n");
}
$file = ($_GET['do'] ?? '') === 'file';
$c = curl_init('https://jivytljpikjgynucqvss.supabase.co/functions/v1/bot' . ($file ? '?do=file' : ''));
curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_HTTPHEADER => ['Content-Type: text/plain'], CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => $file ? 40 : 10]);
$out = curl_exec($c); $code = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
if ($out === false || $code === 0) { http_response_code(502); header('Content-Type: text/plain'); exit("error=server\n"); }
http_response_code($code); header('Content-Type: ' . ($file && $code === 200 ? 'application/octet-stream' : 'text/plain; charset=utf-8')); header('Content-Length: ' . strlen($out)); echo $out;
