let info = null, failed = false, busy = false;
const price = id => info?.plans?.find(p => p.id === id)?.price ?? null;
function draw() {
  const c = $('country').value || 'البحرين'; fillCountries($('country')); $('country').value = c;
  const sel = $('plan').value, ids = info?.plans?.map(p => p.id) || ['m1', 'm3', 'm6', 'm12'];
  $('plan').innerHTML = `<option value="">${L('اختر الباقة', 'Choose a plan')}</option>` + ids.map(i => `<option value="${esc(i)}">${esc(planName(i))}</option>`).join(''); $('plan').value = ids.includes(sel) ? sel : '';
  $('plans').innerHTML = ids.map(i => {
    const p = price(i), m = { m1: 1, m3: 3, m6: 6, m12: 12 }[i];
    return `<button type="button" class="card" data-plan="${esc(i)}" aria-pressed="${$('plan').value === i}"><b>${esc(planName(i))}</b><span class="n">${p == null ? (info ? '—' : '…') : esc(usd(p))}</span><small>${p == null ? (info ? L('السعر غير معلن بعد', 'Price not set yet') : '') : m > 1 ? L(`أي ${usd(Math.round(p / m * 100) / 100)} في الشهر`, `${usd(Math.round(p / m * 100) / 100)} per month`) : L('لشهر واحد', 'for one month')}</small></button>`
  }).join('');
  const open = info?.sales_open && info.plans?.some(p => p.price != null);
  $('closed').hidden = !(failed || info && !open); $('closed').textContent = failed ? L('تعذّر تحميل الباقات. تحقق من الاتصال وأعد فتح الصفحة.', 'Plans could not load. Check your connection and reopen the page.') : L('الاشتراك غير متاح الآن. عد لاحقاً.', 'Subscriptions are not open right now. Please come back later.');
  if (info?.whatsapp) { $('wa').hidden = false; $('wa').href = wa(info.whatsapp) }
  choose();
}
function choose() {
  const i = $('plan').value, p = i ? price(i) : null;
  $('total').hidden = p == null; $('pay').hidden = p == null || !info?.sales_open;
  if (p != null) { $('tName').textContent = L('باقة ', 'Plan: ') + planName(i); $('tPrice').textContent = usd(p); $('pay').textContent = L('المتابعة إلى الدفع', 'Continue to payment') }
  for (const b of document.querySelectorAll('[data-plan]')) b.setAttribute('aria-pressed', b.dataset.plan === i);
}
$('plans').onclick = e => { const b = e.target.closest('[data-plan]'); if (!b) return; $('plan').value = b.dataset.plan; choose(); $('subscribe').scrollIntoView() };
$('plan').onchange = choose;
const ERR = { bad_name: ['اكتب اسمك الكامل.', 'Enter your full name.', 'name'], bad_phone: ['رقم الجوال غير صحيح.', 'The mobile number is not valid.', 'phone'], bad_email: ['الإيميل غير صحيح.', 'The email is not valid.', 'email'], bad_account: ['رقم حساب MT5 غير صحيح، وهو أرقام فقط.', 'The MT5 account number is not valid: digits only.', 'account'], risk_not_accepted: ['يجب الموافقة على تنبيه المخاطر.', 'You need to accept the risk notice.', 'risk'], sales_closed: ['الاشتراك غير متاح الآن.', 'Subscriptions are not open right now.'], bad_plan: ['هذه الباقة غير متاحة الآن.', 'This plan is not available right now.', 'plan'], too_many: ['وصلتنا طلبات كثيرة بهذه البيانات. حاول لاحقاً.', 'Too many requests with these details. Try again later.'] };
const show = k => { const e = ERR[k]; $('err').textContent = e ? L(e[0], e[1]) : L('تعذّر إرسال الطلب. تحقق من الاتصال وحاول مجدداً.', 'The request could not be sent. Check your connection and try again.'); if (e?.[2]) $(e[2]).focus() };
$('form').onsubmit = async e => {
  e.preventDefault(); if (busy) return; $('err').textContent = '';
  const v = i => $(i).value.trim(), phone = '+' + intlPhone(v('phone'), v('country')), account = digits(v('account'));
  if (v('name').length < 2) return show('bad_name'); if (!/^\+\d{7,15}$/.test(phone)) return show('bad_phone');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v('email'))) return show('bad_email'); if (!/^\d{4,15}$/.test(account)) return show('bad_account');
  if (!v('plan')) return show('bad_plan'); if (!$('risk').checked) return show('risk_not_accepted');
  busy = true; $('pay').disabled = true;
  try { const t = await rpc('create_order', { p_name: v('name'), p_country: v('country'), p_phone: phone, p_email: v('email'), p_account: account, p_plan: v('plan'), p_lang: lang, p_risk: true }); location.href = 'pay.html#' + t }
  catch (x) { show(x.message); busy = false; $('pay').disabled = false }
};
addEventListener('pageshow', () => { busy = false; $('pay').disabled = false });
// فيديو طريقة العمل بلغة الصفحة
const howVideo = () => { const v = $('howVid'), f = `media/how-${L('ar', 'en')}`; if (!v || $('howSrc').getAttribute('src') === f + '.mp4') return; v.pause(); v.poster = f + '.jpg'; $('howSrc').src = f + '.mp4'; v.load() };
onLang.push(draw, howVideo); applyLang();
rpc('site_info').then(d => { info = d; draw() }, () => { failed = true; draw() });
