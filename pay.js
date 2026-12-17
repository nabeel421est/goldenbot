let o = null, file = null, method = '', sending = false, err = '', url = '', sent = null;
const isId = s => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s), back = new URLSearchParams(location.search).get('r') || '';
let token = location.hash.slice(1).toLowerCase(), tip = null, going = false, checked = false;
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const st = () => ({ new: ['إتمام الدفع', 'Complete your payment'], rejected: ['نحتاج إيصالاً جديداً', 'We need a new receipt'], paid: o.verified ? ['تم الدفع بنجاح', 'Payment successful'] : ['استلمنا إيصالك', 'We received your receipt'], approved: ['اشتراكك مفعّل', 'Your subscription is active'] }[o.status]);
function body(m) {
  const d = m.data || {}, p = usd(o.price);
  if (m.kind === 'crypto') return `<p>${d.coin === 'USDT' || d.coin === 'USDC' ? L(`أرسل ${Number(o.price)} ${d.coin}`, `Send ${Number(o.price)} ${d.coin}`) : L(`أرسل من ${d.coin} ما يعادل ${p} وقت التحويل`, `Send ${d.coin} worth ${p} at the time of the transfer`)}</p>${rowsHtml(m, 1)}<p class="warn">${L(`أرسل ${esc(d.coin)} على شبكة ${esc(netName(d.net))} فقط. الإرسال بعملة أو شبكة أخرى قد يضيّع المبلغ. رسوم الشبكة عليك.`, `Send only ${esc(d.coin)} on the ${esc(netName(d.net))} network. Another coin or network can lose the money. You pay the network fee.`)}${d.tag ? ' ' + L('اكتب Destination Tag أيضاً، فبدونه لا يصل المبلغ.', 'Add the Destination Tag too. Without it the money does not arrive.') : ''}</p>`;
  if (m.kind === 'online' && d.auto) return `<p>${L(`المبلغ ${p}${d.currency && d.currency !== 'USD' ? `، أي ${fx(o.price, d.currency)}` : ''}. تنتقل إلى صفحة ${esc(provName(d))} الآمنة ثم تعود إلى هنا، ويتأكد الدفع تلقائياً.`, `The amount is ${p}${d.currency && d.currency !== 'USD' ? `, which is ${fx(o.price, d.currency)}` : ''}. You go to the secure ${esc(provName(d))} page, then come back here. The payment is confirmed automatically.`)}</p><button type="button" class="p" data-pay="${esc(m.id)}" style="margin-top:14px"${going ? ' disabled' : ''}>${going === m.id ? L('جارٍ الانتقال…', 'Opening…') : L('ادفع الآن عبر ', 'Pay now with ') + esc(provName(d))}</button>`;
  if (m.kind === 'online') { const u = payUrl(d, o.plan, o.price); return u ? `<p>${L(`المبلغ المطلوب ${p}. يفتح الدفع في صفحة جديدة، ثم ارجع إلى هنا وأرفق صورة إيصال الدفع.`, `The amount is ${p}. Payment opens in a new page. Come back here afterwards and attach your receipt.`)}</p><a class="b p" target="_blank" rel="noopener noreferrer" data-go="${esc(m.id)}" href="${esc(u)}">${L('ادفع عبر ', 'Pay with ')}${esc(provName(d))}</a>` : '' }
  if (m.kind === 'bank') return rowsHtml(m, 1);
  const t = L(m.details_ar, m.details_en || m.details_ar); return `<pre>${esc(t)}</pre><button type="button" data-cp="${esc(t)}">${L('نسخ البيانات', 'Copy details')}</button>`;
}
function draw() {
  if (!o) { $('ttl').textContent = L('الدفع', 'Payment'); return }
  $('ttl').textContent = L(...st()); $('msg').textContent = ''; $('pg').hidden = false;
  $('dl').innerHTML = [[L('رقم الطلب', 'Order number'), o.code, 1], [L('الاسم', 'Name'), o.name], [L('حساب MT5', 'MT5 account'), o.account, 1], [L('الباقة', 'Plan'), planName(o.plan)]].map(x => `<div><dt>${esc(x[0])}</dt><dd${x[2] ? ' class="n"' : ''}>${esc(x[1])}</dd></div>`).join('') + `<div class="big"><dt>${L('المبلغ', 'Amount')}</dt><dd class="n">${esc(usd(o.price))}</dd></div>`;
  const help = o.whatsapp ? `<a class="b" target="_blank" rel="noopener" href="${esc(wa(o.whatsapp, L('طلب GoldenBot رقم ', 'GoldenBot order ') + o.code))}">${L('تواصل معنا على واتساب', 'Contact us on WhatsApp')}</a>` : '';
  if (o.status === 'approved') {
    $('main').innerHTML = `<h2>${L('رقم السيريال', 'Your serial')}</h2><span class="ser">${esc(o.serial)}</span><div class="row"><button class="p" id="cp">${L('نسخ السيريال', 'Copy serial')}</button><span>${L('صالح حتى', 'Valid until')} <span class="n">${esc(fmt(o.ends))}</span></span></div><section><h3>${L('طريقة التفعيل', 'How to activate')}</h3><ol><li>${L('ضع ملف البوت الذي استلمته في مجلد MQL5/Experts داخل MT5.', 'Put the bot file you received in the MQL5/Experts folder of MT5.')}</li><li>${L('اسحب البوت إلى شارت الذهب، وفعّل «السماح بالتداول الخوارزمي».', 'Drag the bot onto the gold chart and tick “Allow Algo Trading”.')}</li><li>${L('الصق السيريال في شاشة التفعيل واضغط «تفعيل».', 'Paste the serial in the activation screen and press the gold button.')}</li><li>${L('ابدأ بحساب تجريبي.', 'Start on a demo account.')}</li></ol></section>${help}`;
    $('cp').onclick = e => copyText(o.serial, e.target); return
  }
  if (o.status === 'paid') { $('main').innerHTML = `<p>${o.verified ? L('تأكد الدفع ووصل المبلغ. سنصدر السيريال ويظهر في هذه الصفحة. احتفظ برابطها.', 'Your payment is confirmed. We will issue your serial and it will appear on this page. Keep its link.') : L('سنراجع الإيصال، ثم يظهر السيريال في هذه الصفحة.', 'We will review the receipt, then your serial will appear on this page.')}</p>${sent ? `<h3 style="margin-top:18px">${L('الصورة التي أرفقتها', 'The receipt you attached')}</h3><div id="sv"></div>` : ''}<div class="row" style="margin-top:18px"><button class="p" id="re">${L('تحديث الحالة', 'Refresh status')}</button>${help}</div>`; $('re').onclick = load; if (sent) shot($('sv'), sent); return }
  const ms = o.methods || [];
  if (!ms.length) { $('main').innerHTML = `<p>${L('لا توجد طريقة دفع متاحة الآن. تواصل معنا أو عد لاحقاً.', 'No payment method is available right now. Contact us or come back later.')}</p>${help}`; return }
  if (!ms.some(m => m.id === method)) method = ms.length === 1 ? ms[0].id : '';
    const auto = ms.find(m => m.id === method)?.data?.auto === true, all = ms.every(m => m.data?.auto === true);
  $('main').innerHTML = `${tip ? `<p class="note" role="status">${esc(L(...tip))}</p><br>` : ''}${o.status === 'rejected' ? `<p class="note">${L('لم نتمكن من قبول الإيصال السابق.', 'We could not accept the previous receipt.')} ${esc(o.note)}</p><br>` : ''}<section><h2>${L('اختر طريقة الدفع', 'Choose a payment method')}</h2>${all ? '' : `<p class="mute">${L('عند التحويل أرسل المبلغ كاملاً، واكتب رقم الطلب في ملاحظة التحويل إن أمكن.', 'For a transfer, send the full amount and write the order number in the transfer note if you can.')}</p>`}${ms.map(m => `<label class="m"><input type="radio" name="m" value="${esc(m.id)}"${m.id === method ? ' checked' : ''}><div><span class="mh">${logoBox(m.logo)}<b>${esc(methodName(m))}</b></span>${body(m)}</div></label>`).join('')}</section><div id="rcpt"${auto || all ? ' hidden' : ''} style="margin-top:26px"><section><h2>${L('أرفق صورة التحويل', 'Attach your transfer receipt')} <span class="req">${L('إلزامي', 'Required')}</span></h2><p class="mute">${L('بعد التحويل، أرفق صورة واضحة يظهر فيها المبلغ والتاريخ.', 'After you pay, attach a clear image that shows the amount and the date.')}</p><input type="file" id="file" accept="image/jpeg,image/png,image/webp,application/pdf" aria-label="${L('صورة التحويل', 'Transfer receipt')}"><label id="drop" for="file"><span id="pv"></span><b id="pk"></b><small>${L('صورة أو PDF، بحد أقصى 6 ميغابايت', 'Image or PDF, up to 6 MB')}</small></label></section></div><p class="late" id="err" role="alert" style="margin-top:14px">${esc(err)}</p><button class="p" id="send"${auto || all ? ' hidden' : ''} style="width:100%;margin-top:6px"${sending ? ' disabled' : ''}>${sending ? L('جارٍ الإرسال…', 'Sending…') : L('إرسال صورة التحويل', 'Send receipt')}</button>`;
  $('main').onchange = e => { if (e.target.name === 'm') { method = e.target.value; $('rcpt').hidden = $('send').hidden = ms.find(m => m.id === method)?.data?.auto === true } if (e.target.id === 'file') pick(e.target.files[0]) };
  $('main').onclick = e => { const c = e.target.closest('[data-cp]'); if (c) { e.preventDefault(); copyText(c.dataset.cp, c) } const y = e.target.closest('[data-pay]'); if (y) { e.preventDefault(); pay(y.dataset.pay) } const g = e.target.closest('[data-go]'); if (g) { method = g.dataset.go; for (const i of document.getElementsByName('m')) i.checked = i.value === method; $('rcpt').hidden = $('send').hidden = false } };
  $('send').onclick = send; preview();
}
function shot(box, s) { if (s.pdf) box.textContent = s.name; else { const i = new Image(); i.id = 'prev'; i.alt = L('صورة التحويل', 'Transfer receipt'); i.src = s.url; box.append(i) } }
const cur = () => ({ url, name: file.name, pdf: file.type === 'application/pdf' });
function preview() { $('pv').textContent = ''; $('drop').classList.toggle('has', !!file); $('pk').textContent = file ? L('تغيير الصورة', 'Change image') : L('اختر صورة التحويل', 'Choose receipt image'); if (file) { $('drop').classList.remove('miss'); shot($('pv'), cur()) } }
const fail = (a, e) => { err = L(a, e); $('err').textContent = err };
function pick(f) { err = ''; $('err').textContent = ''; if (url) URL.revokeObjectURL(url); file = null; url = ''; if (f) { if (!TYPES[f.type]) fail('نوع الملف غير مقبول. ارفع صورة أو PDF.', 'This file type is not accepted. Upload an image or a PDF.'); else if (f.size > 6291456) fail('الملف أكبر من 6 ميغابايت.', 'The file is larger than 6 MB.'); else { file = f; url = URL.createObjectURL(f) } } preview() }
async function send() {
  if (sending) return; if (!method) return fail('اختر طريقة الدفع.', 'Choose a payment method.'); if (!file) { fail('أرفق صورة التحويل أولاً، فلا يمكن إرسال الدفع بدونها.', 'Attach your transfer receipt first. The payment cannot be sent without it.'); $('drop').classList.add('miss'); $('file').focus({ preventScroll: true }); return $('drop').scrollIntoView({ block: 'center' }) }
  sending = true; err = ''; draw();
  try {
    const path = `${token}/${[...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join('')}.${TYPES[file.type]}`;
    await call('/storage/v1/object/receipts/' + path, { method: 'POST', body: file, headers: { 'Content-Type': file.type } });
    await rpc('submit_payment', { p_token: token, p_method: method, p_path: path }); sending = false; sent = cur(); file = null; url = ''; await load();
  } catch { sending = false; err = L('تعذّر إرسال الإيصال. تحقق من الاتصال وحاول مجدداً.', 'The receipt could not be sent. Check your connection and try again.'); draw() }
}
// الدفع المباشر: الانتقال إلى صفحة الخدمة، ثم التحقق من الخادم عند العودة
async function pay(id) {
  if (going) return; going = id; method = id; err = ''; tip = null; draw();
  try { const u = httpsUrl((await payFn({ action: 'start', token, method: id })).url); if (!u) throw new Error('url'); location.href = u }
  catch (x) { going = false; err = x.message === 'bad_order' ? L('تغيّرت حالة هذا الطلب. حدّث الصفحة.', 'This order has changed. Refresh the page.') : x.message === 'too_many' ? L('محاولات كثيرة. انتظر ساعة ثم حاول من جديد.', 'Too many attempts. Wait an hour and try again.') : L('تعذّر فتح صفحة الدفع. حاول مجدداً أو اختر طريقة أخرى.', 'The payment page could not open. Try again or choose another method.'); draw() }
}
const TIPS = { unpaid: ['لم يكتمل الدفع، ولم يُسجَّل أي مبلغ. يمكنك المحاولة من جديد.', 'The payment was not completed and nothing was recorded. You can try again.'], declined: ['رُفضت العملية. جرّب بطاقة أخرى أو طريقة دفع أخرى.', 'The payment was declined. Try another card or another method.'], pending: ['الدفعة قيد المعالجة لدى خدمة الدفع. لا تدفع مرة أخرى، وحدّث هذه الصفحة بعد قليل.', 'Your payment is still being processed. Do not pay again. Refresh this page in a little while.'], unknown: ['لم نتمكن من التحقق من الدفع الآن. لا تدفع مرة أخرى، وحدّث هذه الصفحة بعد قليل.', 'We could not check the payment right now. Do not pay again. Refresh this page in a little while.'] };
async function confirmPay(id, quiet) { let r; try { r = await payFn({ action: 'confirm', payment: id }) } catch { r = { status: 'unknown' } } if (r.status !== 'paid' && !(quiet && ['unpaid', 'unknown'].includes(r.status))) tip = TIPS[r.status] || TIPS.declined; return r }
async function load() {
  if (!isId(token)) { $('msg').textContent = L('رابط الطلب غير صحيح.', 'This order link is not valid.'); return }
  if (!o) $('msg').textContent = L('جارٍ تحميل الطلب…', 'Loading your order…');
  try { const d = await rpc('get_order', { p_token: token }); if (!d) { $('msg').textContent = L('لم نجد هذا الطلب.', 'We could not find this order.'); return } o = d; if (o.open && !checked) { checked = true; if ((await confirmPay(o.open, true)).status === 'paid') return load() } draw() }
  catch { $('msg').textContent = L('تعذّر تحميل الطلب. تحقق من الاتصال وأعد المحاولة.', 'Your order could not load. Check your connection and try again.') }
}
$('link').onclick = e => copyText(location.href, e.target); onLang.push(draw); applyLang();
addEventListener('pageshow', e => { if (e.persisted && going) { going = false; checked = false; load() } });
(async () => {
  if (isId(back)) { $('msg').textContent = L('جارٍ التحقق من الدفع…', 'Checking your payment…'); const r = await confirmPay(back); checked = true; if (isId(r.token || '')) token = r.token; history.replaceState(null, '', location.pathname + (isId(token) ? '#' + token : '')) }
  if (!isId(token) && tip) return $('msg').textContent = L(...tip); load();
})();
