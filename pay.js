let o = null, file = null, method = '', sending = false, err = '', url = '';
const token = location.hash.slice(1).toLowerCase(), valid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(token);
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const st = () => ({ new: ['إتمام الدفع', 'Complete your payment'], rejected: ['نحتاج إيصالاً جديداً', 'We need a new receipt'], paid: ['استلمنا إيصالك', 'We received your receipt'], approved: ['اشتراكك مفعّل', 'Your subscription is active'] }[o.status]);
function draw() {
  if (!o) { $('ttl').textContent = L('الدفع', 'Payment'); return }
  $('ttl').textContent = L(...st()); $('msg').textContent = ''; $('pg').hidden = false;
  $('dl').innerHTML = [[L('رقم الطلب', 'Order number'), o.code, 1], [L('الاسم', 'Name'), o.name], [L('حساب MT5', 'MT5 account'), o.account, 1], [L('الباقة', 'Plan'), planName(o.plan)]].map(x => `<div><dt>${esc(x[0])}</dt><dd${x[2] ? ' class="n"' : ''}>${esc(x[1])}</dd></div>`).join('') + `<div class="big"><dt>${L('المبلغ', 'Amount')}</dt><dd class="n">${esc(usd(o.price))}</dd></div>`;
  const help = o.whatsapp ? `<a class="b" target="_blank" rel="noopener" href="${esc(wa(o.whatsapp, L('طلب GoldenBot رقم ', 'GoldenBot order ') + o.code))}">${L('تواصل معنا على واتساب', 'Contact us on WhatsApp')}</a>` : '';
  if (o.status === 'approved') {
    $('main').innerHTML = `<h2>${L('رقم السيريال', 'Your serial')}</h2><span class="ser">${esc(o.serial)}</span><div class="row"><button class="p" id="cp">${L('نسخ السيريال', 'Copy serial')}</button><span>${L('صالح حتى', 'Valid until')} <span class="n">${esc(fmt(o.ends))}</span></span></div><section><h3>${L('طريقة التفعيل', 'How to activate')}</h3><ol><li>${L('ضع ملف البوت الذي استلمته في مجلد MQL5/Experts داخل MT5.', 'Put the bot file you received in the MQL5/Experts folder of MT5.')}</li><li>${L('اسحب البوت إلى شارت الذهب، وفعّل «السماح بالتداول الخوارزمي».', 'Drag the bot onto the gold chart and tick “Allow Algo Trading”.')}</li><li>${L('الصق السيريال في شاشة التفعيل واضغط «تفعيل».', 'Paste the serial in the activation screen and press the gold button.')}</li><li>${L('ابدأ بحساب تجريبي.', 'Start on a demo account.')}</li></ol></section>${help}`;
    $('cp').onclick = e => copyText(o.serial, e.target); return
  }
  if (o.status === 'paid') { $('main').innerHTML = `<p>${L('سنراجع الإيصال، ثم يظهر السيريال في هذه الصفحة.', 'We will review the receipt, then your serial will appear on this page.')}</p><div class="row" style="margin-top:18px"><button class="p" id="re">${L('تحديث الحالة', 'Refresh status')}</button>${help}</div>`; $('re').onclick = load; return }
  const ms = o.methods || [];
  if (!ms.length) { $('main').innerHTML = `<p>${L('لا توجد طريقة دفع متاحة الآن. تواصل معنا أو عد لاحقاً.', 'No payment method is available right now. Contact us or come back later.')}</p>${help}`; return }
  if (!ms.some(m => m.id === method)) method = ms.length === 1 ? ms[0].id : '';
  const nm = m => L(m.name_ar, m.name_en || m.name_ar), dt = m => L(m.details_ar, m.details_en || m.details_ar);
  $('main').innerHTML = `${o.status === 'rejected' ? `<p class="note">${L('لم نتمكن من قبول الإيصال السابق.', 'We could not accept the previous receipt.')} ${esc(o.note)}</p><br>` : ''}<section><h2>${L('اختر طريقة الدفع', 'Choose a payment method')}</h2><p class="mute">${L('حوّل المبلغ كاملاً، واكتب رقم الطلب في ملاحظة التحويل إن أمكن.', 'Send the full amount, and write the order number in the transfer note if you can.')}</p>${ms.map(m => `<label class="m"><input type="radio" name="m" value="${esc(m.id)}"${m.id === method ? ' checked' : ''}><div><b>${esc(nm(m))}</b><pre>${esc(dt(m))}</pre><button type="button" data-cp="${esc(m.id)}">${L('نسخ البيانات', 'Copy details')}</button></div></label>`).join('')}</section><section><h2>${L('ارفع إيصال الدفع', 'Upload your receipt')}</h2><label id="drop" for="file">${L('صورة أو PDF، بحد أقصى 6 ميغابايت', 'Image or PDF, up to 6 MB')}<input type="file" id="file" accept="image/jpeg,image/png,image/webp,application/pdf"></label><div id="pv"></div></section><p class="late" id="err" role="alert" style="margin-top:14px">${esc(err)}</p><button class="p" id="send" style="width:100%;margin-top:6px"${sending ? ' disabled' : ''}>${sending ? L('جارٍ الإرسال…', 'Sending…') : L('إرسال الإيصال', 'Send receipt')}</button>`;
  $('main').onchange = e => { if (e.target.name === 'm') method = e.target.value; if (e.target.id === 'file') pick(e.target.files[0]) };
  $('main').onclick = e => { const c = e.target.closest('[data-cp]'); if (c) { e.preventDefault(); copyText(dt(ms.find(m => m.id === c.dataset.cp)), c) } };
  $('send').onclick = send; preview();
}
function preview() { $('pv').textContent = ''; if (!file) return; if (file.type === 'application/pdf') $('pv').textContent = file.name; else { const i = new Image(); i.id = 'prev'; i.alt = L('معاينة الإيصال', 'Receipt preview'); i.src = url; $('pv').append(i) } }
const fail = (a, e) => { err = L(a, e); $('err').textContent = err };
function pick(f) { err = ''; $('err').textContent = ''; if (url) URL.revokeObjectURL(url); file = null; url = ''; if (f) { if (!TYPES[f.type]) fail('نوع الملف غير مقبول. ارفع صورة أو PDF.', 'This file type is not accepted. Upload an image or a PDF.'); else if (f.size > 6291456) fail('الملف أكبر من 6 ميغابايت.', 'The file is larger than 6 MB.'); else { file = f; url = URL.createObjectURL(f) } } preview() }
async function send() {
  if (sending) return; if (!method) return fail('اختر طريقة الدفع.', 'Choose a payment method.'); if (!file) return fail('ارفع إيصال الدفع.', 'Upload your receipt.');
  sending = true; err = ''; draw();
  try {
    const path = `${token}/${[...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join('')}.${TYPES[file.type]}`;
    await call('/storage/v1/object/receipts/' + path, { method: 'POST', body: file, headers: { 'Content-Type': file.type } });
    await rpc('submit_payment', { p_token: token, p_method: method, p_path: path }); sending = false; file = null; await load();
  } catch { sending = false; err = L('تعذّر إرسال الإيصال. تحقق من الاتصال وحاول مجدداً.', 'The receipt could not be sent. Check your connection and try again.'); draw() }
}
async function load() {
  if (!valid) { $('msg').textContent = L('رابط الطلب غير صحيح.', 'This order link is not valid.'); return }
  if (!o) $('msg').textContent = L('جارٍ تحميل الطلب…', 'Loading your order…');
  try { const d = await rpc('get_order', { p_token: token }); if (!d) { $('msg').textContent = L('لم نجد هذا الطلب.', 'We could not find this order.'); return } o = d; draw() }
  catch { $('msg').textContent = L('تعذّر تحميل الطلب. تحقق من الاتصال وأعد المحاولة.', 'Your order could not load. Check your connection and try again.') }
}
$('link').onclick = e => copyText(location.href, e.target); onLang.push(draw); applyLang(); load();
