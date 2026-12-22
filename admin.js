const FP = '34731ceabe1ba5e1', TERMS = ['m1', 'm3', 'm6', 'm12', 'd7', 'dx'], TABS = ['orders', 'payments', 'plans', 'subs', 'alerts', 'updates', 'settings'];
// ---------- الدخول ----------
let ses = null, mode = 'in', recov = null;
const keep = s => { ses = s && { at: s.access_token, rt: s.refresh_token, exp: Date.now() + (s.expires_in - 60) * 1000 }; store.set('gb_rt', ses?.rt ?? null) };
const auth = (p, body, jwt, method = 'POST') => call('/auth/v1/' + p, { method, body: JSON.stringify(body) }, jwt);
let refreshing = null;
async function jwt() { if (ses && Date.now() < ses.exp) return ses.at; const rt = ses?.rt || store.get('gb_rt'); if (!rt) throw Object.assign(new Error('signed_out'), { status: 401 }); refreshing ??= auth('token?grant_type=refresh_token', { refresh_token: rt }).then(keep).finally(() => refreshing = null); await refreshing; return ses.at }
const api = async (path, method = 'GET', body, prefer) => call(path, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: prefer ? { Prefer: prefer } : {} }, await jwt());
const rows = (t, q = '') => api(`/rest/v1/${t}?${q}`);
// يتأكد من أن الصف تغيّر فعلاً
async function patch(t, q, body) { const r = await api(`/rest/v1/${t}?${q}`, 'PATCH', body, 'return=representation'); if (!r?.length) throw new Error('no_row'); return r }
const redirect = () => encodeURIComponent(location.origin + location.pathname);
function authView() {
  const T = { in: [L('دخول الإدارة', 'Admin sign in'), L('هذه الصفحة لمدير GoldenBot فقط.', 'This page is for the GoldenBot manager only.'), L('دخول', 'Sign in')], up: [L('إنشاء كلمة المرور', 'Create your password'), L('لأول مرة فقط: استخدم إيميل المدير، واختر كلمة مرور من 10 أحرف على الأقل. ستصلك رسالة لتأكيد الإيميل.', 'First time only: use the manager email and choose a password of at least 10 characters. You will get an email to confirm.'), L('إنشاء', 'Create')], set: [L('كلمة مرور جديدة', 'New password'), L('اختر كلمة مرور من 10 أحرف على الأقل.', 'Choose a password of at least 10 characters.'), L('حفظ', 'Save')] }[mode];
  $('aT').textContent = T[0]; $('aP').textContent = T[1]; $('aOk').textContent = T[2]; $('aMailBox').hidden = $('aMore').hidden = mode === 'set'; $('aNew').textContent = mode === 'up' ? L('لدي كلمة مرور', 'I have a password') : L('أول دخول؟', 'First time?'); $('aPass').autocomplete = mode === 'in' ? 'current-password' : 'new-password'; $('aForgot').hidden = mode === 'up';
}
const aSay = (t, ok) => { $('aErr').className = ok ? 'ok' : 'late'; $('aErr').textContent = t };
$('aNew').onclick = () => { mode = mode === 'up' ? 'in' : 'up'; aSay(''); authView() };
$('aForgot').onclick = async () => { const m = $('aMail').value.trim(); if (!m) return aSay(L('اكتب الإيميل أولاً.', 'Enter your email first.')); try { await auth('recover?redirect_to=' + redirect(), { email: m }); aSay(L('إذا كان الإيميل مسجلاً فستصلك رسالة لتغيير كلمة المرور.', 'If this email is registered, you will get a message to change your password.'), 1) } catch { aSay(L('تعذّر الإرسال. حاول لاحقاً.', 'The message could not be sent. Try again later.')) } };
$('aForm').onsubmit = async e => {
  e.preventDefault(); const email = $('aMail').value.trim(), password = $('aPass').value; aSay(''); if (mode !== 'in' && password.length < 10) return aSay(L('كلمة المرور قصيرة.', 'The password is too short.')); $('aOk').disabled = true;
  try {
    if (mode === 'set') { await auth('user', { password }, recov.access_token, 'PUT'); keep(recov); await enter() }
    else if (mode === 'up') { const r = await auth('signup?redirect_to=' + redirect(), { email, password }); if (r.access_token) { keep(r); await enter() } else { mode = 'in'; authView(); aSay(L('افتح رسالة التأكيد في إيميلك، ثم سجّل الدخول هنا.', 'Open the confirmation email, then sign in here.'), 1) } }
    else { keep(await auth('token?grant_type=password', { email, password })); await enter() }
    $('aPass').value = '';
  } catch (x) { aSay(x.code === 'email_not_confirmed' ? L('أكّد إيميلك من الرسالة أولاً.', 'Confirm your email from the message first.') : x.message === 'not_admin' ? L('هذا الحساب ليس حساب المدير.', 'This is not the manager account.') : x.status === 429 ? L('محاولات كثيرة. انتظر قليلاً.', 'Too many attempts. Wait a little.') : x.status ? L('الإيميل أو كلمة المرور غير صحيحة.', 'The email or password is not right.') : L('تعذّر الاتصال. حاول مجدداً.', 'Could not connect. Try again.')) }
  $('aOk').disabled = false;
};
const signOut = () => { keep(null); ME = null; $('me').hidden = true; $('pwForm').reset(); $('pwForm').onchange(); $('app').hidden = $('out').hidden = true; $('auth').hidden = false; D.ready = false };
$('out').onclick = async () => { try { await call('/auth/v1/logout', { method: 'POST' }, await jwt()) } catch { } signOut() };
async function enter() { const s = await rows('settings', 'select=*'); if (!s.length) { keep(null); throw new Error('not_admin') } $('auth').hidden = true; $('app').hidden = $('out').hidden = false; await load(); tab(location.hash.slice(1)); tried(); loadMe() }
// ---------- حساب المدير ----------
let ME = null;
const inkTo = (e, t, ok) => { $(e).className = ok ? 'ok' : 'late'; $(e).textContent = t };
async function loadMe() { try { ME = await call('/auth/v1/user', {}, await jwt()); $('meErr').textContent = ''; $('meName').value = ME.user_metadata?.name || ''; drawMe() } catch { inkTo('meErr', L('تعذّر تحميل معلومات الحساب. حدّث الصفحة.', 'Your account details could not load. Refresh the page.')) } }
function drawMe() {
  if (!ME) return; const at = t => t ? new Intl.DateTimeFormat(L('ar-u-nu-latn-ca-gregory', 'en-GB'), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(t)) : '—', name = ME.user_metadata?.name;
  $('pwMail').value = ME.email; $('me').hidden = false; $('me').textContent = name || L('حسابي', 'My account');
  $('meInfo').innerHTML = [[L('الإيميل', 'Email'), ME.email], [L('الصلاحية', 'Role'), L('مدير', 'Manager')], [L('آخر دخول', 'Last sign-in'), at(ME.last_sign_in_at)], [L('تاريخ إنشاء الحساب', 'Account created'), at(ME.created_at)]].map(([a, b]) => `<div><dt>${a}</dt><dd><bdi>${esc(b)}</bdi></dd></div>`).join('');
}
onLang.push(() => { $('meErr').textContent = $('pwErr').textContent = ''; drawMe() });
$('me').onclick = () => { tab('settings'); $('meBox').scrollIntoView({ block: 'start' }) };
$('meForm').onsubmit = async e => { e.preventDefault(); const name = $('meName').value.trim(); try { ME = await auth('user', { data: { name } }, await jwt(), 'PUT'); drawMe(); inkTo('meErr', L('حُفظ الاسم.', 'Name saved.'), 1) } catch (x) { inkTo('meErr', oops(x)) } };
$('pwForm').onchange = () => { for (const i of ['pwOld', 'pwNew', 'pwRe']) $(i).type = $('pwShow').checked ? 'text' : 'password' };
$('pwForm').onsubmit = async e => {
  e.preventDefault(); const old = $('pwOld').value, next = $('pwNew').value, bad = (t, f) => { inkTo('pwErr', t); if (f) $(f).focus() }; inkTo('pwErr', ''); if (!ME || $('pwOk').disabled) return;
  if (!old) return bad(L('اكتب كلمة المرور الحالية.', 'Enter your current password.'), 'pwOld'); if (next.length < 10) return bad(L('كلمة المرور الجديدة قصيرة. اكتب 10 أحرف على الأقل.', 'The new password is too short. Use at least 10 characters.'), 'pwNew');
  if (next === old) return bad(L('كلمة المرور الجديدة مطابقة للحالية.', 'The new password is the same as the current one.'), 'pwNew'); if (next !== $('pwRe').value) return bad(L('كلمتا المرور الجديدتان غير متطابقتين.', 'The two new passwords do not match.'), 'pwRe');
  $('pwOk').disabled = true; let step = 'old';
  try {
    const s = await auth('token?grant_type=password', { email: ME.email, password: old }); keep(s); step = 'new'; // دخول جديد بكلمة المرور الحالية يثبت أن من يغيّرها هو صاحبها
    await auth('user', { password: next, current_password: old }, ses.at, 'PUT'); step = 'others'; $('pwForm').reset(); $('pwForm').onchange();
    await auth('logout?scope=others', {}, ses.at); inkTo('pwErr', L('تغيّرت كلمة المرور، وسُجّل الخروج من الأجهزة الأخرى.', 'Password changed. Other devices are signed out.'), 1);
  } catch (x) {
    if (step === 'others') inkTo('pwErr', L('تغيّرت كلمة المرور، لكن تعذّر تسجيل الخروج من الأجهزة الأخرى.', 'Password changed, but other devices could not be signed out.'), 1);
    else if (x.status === 429) bad(L('محاولات كثيرة. انتظر قليلاً.', 'Too many attempts. Wait a little.')); else if (!x.status || x.status >= 500) bad(L('تعذّر الاتصال. لم تتغير كلمة المرور.', 'Could not connect. The password has not changed.'));
    else if (step === 'old') bad(L('كلمة المرور الحالية غير صحيحة.', 'The current password is not right.'), 'pwOld'); else bad(x.code === 'same_password' ? L('استُخدمت هذه الكلمة من قبل. اختر غيرها.', 'That is already your password. Choose another.') : x.code === 'weak_password' ? L('كلمة المرور ضعيفة. أضف أرقاماً ورموزاً.', 'The password is weak. Add numbers and symbols.') : L('لم تُقبل كلمة المرور الجديدة. جرّب غيرها.', 'The new password was not accepted. Try another.'), 'pwNew');
  } $('pwOk').disabled = false;
};
// ---------- البيانات ----------
const D = { orders: [], subs: [], methods: [], gws: [], totals: [], bots: [], releases: [], plans: [], settings: {}, ready: false }, shown = new Set(), urls = new Map();
let key = store.get('gc5_admin') || '', editM = null;
const hex = s => [...sha256(bytes('check|' + s))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16); if (hex(key) !== FP) key = '';
async function load() {
  [D.orders, D.subs, D.methods, D.plans, [D.settings], D.gws, D.totals, D.bots, D.releases] = await Promise.all([rows('orders', 'select=*&order=created_at.desc&limit=1000'), rows('subscribers', 'select=*&order=end_on&limit=1000'), rows('payment_methods', 'select=*&order=sort,created_at'), rows('plans', 'select=*&order=months'), rows('settings', 'select=*'), api('/rest/v1/rpc/gateways', 'POST', {}), api('/rest/v1/rpc/bot_totals', 'POST', {}), rows('bot_status', 'select=*&limit=1000'), rows('releases', 'select=*')]);
  if (!D.ready) { $('open').checked = D.settings.sales_open; $('waNum').value = D.settings.whatsapp; drawPlans() } D.ready = true; draw();
}
const say = (t, undo) => { $('msg').textContent = t; $('msg').hidden = !t; if (undo) { const b = document.createElement('button'); b.textContent = L('تراجع', 'Undo'); b.style.marginInlineStart = '12px'; b.onclick = undo; $('msg').append(b) } if (t) $('msg').scrollIntoView({ block: 'nearest' }) };
const oops = x => { if (x.status === 401) { signOut(); aSay(L('انتهت الجلسة. سجّل الدخول من جديد.', 'Your session ended. Sign in again.')); return '' } return x.message === 'bad_order' ? L('تغيّرت حالة هذا الطلب. حدّث الصفحة.', 'This order has changed. Refresh the page.') : L('تعذّر الحفظ. تحقق من الاتصال وحاول مجدداً.', 'Could not save. Check your connection and try again.') };
setInterval(() => { if (D.ready && !document.hidden && !$('dlg').open) load().catch(oops) }, 60000);
// ---------- التواريخ ----------
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), now = () => iso(new Date());
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }, left = e => Math.round((day(e) - day(now())) / 864e5);
function endOf(start, term, n) { const d = day(start); if (term[0] === 'm') { const k = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + +term.slice(1)); d.setDate(Math.min(k, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())) } else d.setDate(d.getDate() + (term === 'dx' ? n : +term.slice(1))); return iso(d) }
const arDays = n => { const m = n % 100; return n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : `${n} ${m >= 3 && m <= 10 ? 'أيام' : m >= 11 ? 'يوماً' : 'يوم'}` }, enDays = n => n + (n === 1 ? ' day' : ' days');
const remain = n => n === 0 ? L('ينتهي اليوم', 'Ends today') : n > 0 ? L('باقي ' + arDays(n), enDays(n) + ' left') : L('انتهى منذ ' + (n === -2 ? 'يومين' : arDays(-n)), 'Ended ' + enDays(-n) + ' ago');
const termName = (t, n) => t === 'dx' ? L(arDays(n), enDays(n)) : planName(t);
const state = s => { const n = left(s.end_on); return n < 0 ? 'late' : n <= +$('warn').value ? 'soon' : 'ok' }, SN = () => ({ ok: L('فعّال', 'Active'), soon: L('ينتهي قريباً', 'Ending soon'), late: L('منتهٍ', 'Ended') });
const num = s => intlPhone(s.phone, s.country);
const when = t => new Intl.DateTimeFormat(L('ar-u-nu-latn-ca-gregory', 'en-GB'), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(t));
const payLink = o => new URL('pay.html#' + o.token, location.href).href;
// ---------- العرض ----------
const none = t => `<p class="none">${t}</p>`, pair = (a, b, c, d) => `<div class="row"><div><small>${a}</small><span class="n">${esc(b)}</span></div><div><small>${c}</small><span class="n">${esc(d)}</span></div></div>`;
const face = (o, right) => `<div class="row"><div><small>${L('المشترك', 'Subscriber')}</small><b>${esc(o.name)}</b></div>${right}</div>`;
function orderCard(o) {
  const paid = o.status === 'paid', done = o.status === 'approved', id = esc(o.id), msg = L(`مرحباً ${o.name}\nطلبك في GoldenBot رقم ${o.code}:\n${payLink(o)}`, `Hello ${o.name}\nYour GoldenBot order ${o.code}:\n${payLink(o)}`);
  return `<article class="card">${face(o, `<span class="tag ${o.status === 'rejected' ? 'late' : done ? 'ok' : 'soon'}">${{ new: L('لم يدفع بعد', 'Not paid yet'), rejected: L('إيصال مرفوض', 'Receipt rejected'), paid: o.pay_verified ? L('مدفوع', 'Paid') : L('بانتظار المراجعة', 'To review'), approved: L('مقبول', 'Accepted') }[o.status]}</span>`)}
<dl class="tiles"><div><dt>${L('الباقة', 'Plan')}</dt><dd>${esc(planName(o.plan))}</dd></div><div><dt>${L('السعر', 'Price')}</dt><dd class="n">${esc(usd(o.price_usd))}</dd></div><div><dt>${L('رقم الطلب', 'Order')}</dt><dd class="n">${esc(o.code)}</dd></div></dl>
${o.pay_verified ? `<p class="okpay"><b>✓ ${L('دفع مؤكد', 'Payment confirmed')}</b><br>${L('المرجع', 'Reference')} <span class="n">${esc(o.pay_ref)}</span></p>` : paid ? `<button type="button" data-do="receipt" data-id="${id}" aria-label="${L('عرض الإيصال', 'View receipt')}" style="padding:0;border:0;background:none">${receiptBox(o)}</button>` : ''}
<div class="more">${pair(L('الجوال', 'Mobile'), '+' + num(o), L('حساب MT5', 'MT5 account'), o.account)}<div><small>${L('الإيميل', 'Email')}</small><span class="n">${esc(o.email)}</span></div><div class="row"><div><small>${L('الدولة', 'Country')}</small>${esc(countryName(o.country))}</div><div><small>${paid || done ? L('وقت الدفع', 'Paid') : L('وقت الطلب', 'Ordered')}</small>${esc(when(paid || done ? o.paid_at : o.created_at))}</div></div>${o.method_name ? `<div><small>${L('وسيلة الدفع', 'Payment method')}</small>${esc(o.method_name)}</div>` : ''}${o.status === 'rejected' && o.note ? `<div><small>${L('سبب الرفض', 'Reason')}</small>${esc(o.note)}</div>` : ''}</div>
<div class="acts">${paid ? `<button class="p" data-do="approve" data-id="${id}">${L('قبول', 'Accept')}</button><button data-do="reject" data-id="${id}">${L('رفض', 'Reject')}</button>` : done && o.receipt_path ? `<button data-do="receipt" data-id="${id}">${L('الإيصال', 'Receipt')}</button>` : ''}<a class="b${paid || done ? '' : ' p'}" target="_blank" rel="noopener" href="${esc(wa(num(o), msg))}">${L('واتساب', 'WhatsApp')}</a><button data-do="link" data-id="${id}">${L('رابط الطلب', 'Order link')}</button>${paid || done ? '' : `<button class="x" data-do="delOrder" data-id="${id}">${L('حذف', 'Delete')}</button>`}</div></article>`;
}
const receiptBox = o => /\.pdf$/.test(o.receipt_path || '') ? `<span class="rc" style="display:grid;place-items:center">PDF</span>` : urls.has(o.receipt_path) ? `<img class="rc" alt="" src="${esc(urls.get(o.receipt_path))}">` : `<span class="rc" data-rc="${esc(o.receipt_path)}" style="display:grid;place-items:center">${L('جارٍ تحميل الإيصال…', 'Loading receipt…')}</span>`;
async function receipt(path) { if (!urls.has(path)) { const r = await fetch(`${SB}/storage/v1/object/authenticated/receipts/${path}`, { headers: { apikey: PUB, Authorization: 'Bearer ' + await jwt() } }); if (!r.ok) throw Object.assign(new Error('receipt'), { status: r.status }); urls.set(path, URL.createObjectURL(await r.blob())) } return urls.get(path) }
async function loadReceipts() { for (const e of document.querySelectorAll('[data-rc]')) { try { const u = await receipt(e.dataset.rc); if (e.isConnected) { const i = new Image(); i.className = 'rc'; i.alt = ''; i.src = u; e.replaceWith(i) } } catch { e.textContent = L('تعذّر تحميل الإيصال', 'Receipt could not load') } } }
const EYE = on => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>${on ? '<path d="M3 3l18 18"/>' : ''}</svg>`;
function subCard(s) {
  const n = left(s.end_on), k = state(s), on = shown.has(s.id), id = esc(s.id), tot = Math.max(1, Math.round((day(s.end_on) - day(s.start_on)) / 864e5));
  return `<article class="card">${face(s, '<span class="chip"></span>')}<div class="row"><span class="ser">${on ? esc(s.serial) : '•••••-•••••-•••••-•••••-•••••'}</span><button type="button" class="eye" data-do="eye" data-id="${id}" aria-pressed="${on}" aria-label="${on ? L('إخفاء السيريال', 'Hide serial') : L('إظهار السيريال', 'Show serial')}">${EYE(on)}</button></div>
<div class="row"><div><small>${L('الدولة', 'Country')}</small>${esc(countryName(s.country))}</div><div><small>${L('صالح حتى', 'Valid until')}</small><span class="n">${esc(fmt(s.end_on))}</span></div></div>
<div class="more">${pair(L('الجوال', 'Mobile'), '+' + num(s), L('حساب MT5', 'MT5 account'), s.account || L('أي حساب', 'Any'))}<dl class="tiles"><div><dt>${L('البداية', 'Start')}</dt><dd class="n">${esc(fmt(s.start_on))}</dd></div><div><dt>${L('المدة', 'Duration')}</dt><dd>${esc(termName(s.term, s.days))}</dd></div><div><dt>${L('الانتهاء', 'End')}</dt><dd class="n">${esc(fmt(s.end_on))}</dd></div></dl><div><div class="row"><span class="rem">${remain(n)}</span><span class="tag ${k}">${SN()[k]}</span></div><div class="bar"><i style="width:${n < 0 ? 0 : Math.min(100, Math.max(3, 100 * n / tot))}%"></i></div></div>${plBox(s)}${botBox(s)}</div>
<div class="acts"><button class="p" data-do="copy" data-id="${id}">${L('نسخ', 'Copy')}</button><button data-do="renew" data-id="${id}">${L('تجديد', 'Renew')}</button><button data-do="move" data-id="${id}">${L('نقل الحساب', 'Move account')}</button><button data-do="edit" data-id="${id}">${L('تعديل', 'Edit')}</button><button class="x" data-do="delSub" data-id="${id}">${L('حذف', 'Delete')}</button></div></article>`;
}
const serialText = s => L(`مرحباً ${s.name}\nرقم السيريال الخاص بك في GoldenBot:\n${s.serial}\nصالح حتى ${fmt(s.end_on)}.`, `Hello ${s.name}\nYour GoldenBot serial:\n${s.serial}\nValid until ${fmt(s.end_on)}.`);
const warnText = s => left(s.end_on) < 0 ? L(`مرحباً ${s.name}\nانتهى اشتراكك في GoldenBot بتاريخ ${fmt(s.end_on)}. للتجديد: ${new URL('index.html', location.href)}`, `Hello ${s.name}\nYour GoldenBot subscription ended on ${fmt(s.end_on)}. To renew: ${new URL('index.html', location.href)}`) : L(`مرحباً ${s.name}\nينتهي اشتراكك في GoldenBot بتاريخ ${fmt(s.end_on)}. للتجديد: ${new URL('index.html', location.href)}`, `Hello ${s.name}\nYour GoldenBot subscription ends on ${fmt(s.end_on)}. To renew: ${new URL('index.html', location.href)}`);
function drawPlans() { $('plList').innerHTML = D.plans.map(p => `<label class="zone" for="pl-${esc(p.id)}">${esc(planName(p.id))}<input id="pl-${esc(p.id)}" data-plan="${esc(p.id)}" type="number" inputmode="decimal" min="1" max="99999" step="0.01" dir="ltr" placeholder="$" value="${esc(p.price_usd ?? '')}"></label>`).join('') }
function draw() {
  if (!D.ready) return; const by = k => D.orders.filter(o => o.status === k), nw = D.orders.filter(o => o.status === 'new' || o.status === 'rejected'), st = D.subs.map(s => [s, state(s)]), cnt = k => st.filter(x => x[1] === k).length, soon = cnt('soon') + cnt('late');
  $('fP').textContent = by('paid').length; $('fN').textContent = nw.length; $('fA').textContent = cnt('ok') + cnt('soon'); $('fS').textContent = cnt('soon'); $('bN').textContent = nw.length || ''; $('bP').textContent = by('paid').length || ''; $('bA').textContent = soon || '';
  $('oList').innerHTML = nw.map(orderCard).join('') || none(L('لا توجد طلبات جديدة. ستظهر هنا عندما يسجّل الزوار في الموقع.', 'No new orders. They appear here when visitors sign up on the website.'));
  $('pList').innerHTML = by('paid').map(orderCard).join('') || none(L('لا توجد إيصالات للمراجعة.', 'No receipts to review.')); $('dList').innerHTML = by('approved').map(orderCard).join('') || none(L('لا توجد مدفوعات مقبولة بعد.', 'No accepted payments yet.')); loadReceipts();
  drawReleases();
  $('mList').innerHTML = D.methods.map(m => `<div class="meth"><div class="row sp"><h3>${logoBox(m.logo)}<span>${esc(methodName(m))}</span></h3>${((on, w) => `<span class="tag ${on ? w ? 'soon' : 'ok' : 'late'}">${on ? w ? L('لم تُفعّل بعد', 'Not live yet') : L('ظاهرة', 'Shown') : L('مخفية', 'Hidden')}</span>`)(m.active, isAuto(m) && gwText(gwOf(m.id))[1] !== 'ok')}</div>${methodBody(m)}<div class="acts"><button data-do="mEdit" data-id="${esc(m.id)}">${L('تعديل', 'Edit')}</button><button data-do="mHide" data-id="${esc(m.id)}">${m.active ? L('إخفاء', 'Hide') : L('إظهار', 'Show')}</button><button class="x" data-do="mDel" data-id="${esc(m.id)}">${L('حذف', 'Delete')}</button></div></div>`).join('') || none(L('لم تُضف أي وسيلة دفع. لا يستطيع الزوار الاشتراك قبل إضافة واحدة على الأقل.', 'No payment method yet. Visitors cannot subscribe until you add at least one.'));
  const q = $('q').value.trim().toLowerCase(), f = $('show').value; $('sList').innerHTML = st.filter(([s, k]) => (!f || f === k) && (!q || [s.name, s.phone, num(s), s.serial, s.account, s.email].some(x => String(x || '').toLowerCase().includes(q)))).map(x => subCard(x[0])).join('') || none(D.subs.length ? L('لا توجد نتائج مطابقة.', 'No matches.') : L('لا يوجد مشتركون بعد.', 'No subscribers yet.'));
  $('aList').innerHTML = st.filter(x => x[1] !== 'ok').sort((a, b) => (a[1] === 'late') - (b[1] === 'late') || (a[0].end_on < b[0].end_on ? -1 : 1)).map(([s, k]) => `<article class="card">${face(s, `<span class="tag ${k}">${SN()[k]}</span>`)}<span class="rem">${remain(left(s.end_on))}</span><div class="acts"><button class="p" data-do="renew" data-id="${esc(s.id)}">${L('تجديد', 'Renew')}</button><a class="b" target="_blank" rel="noopener" href="${esc(wa(num(s), warnText(s)))}">${L('تذكير بالواتساب', 'WhatsApp reminder')}</a></div></article>`).join('') || none(L('لا توجد اشتراكات تنتهي خلال هذه المدة.', 'No subscriptions end in this period.'));
  $('kState').textContent = key ? L('المفتاح محفوظ على هذا الجهاز.', 'The key is saved on this device.') : L('المفتاح غير موجود على هذا الجهاز. لا يمكن إصدار سيريال بدونه.', 'The key is not on this device. Serials cannot be issued without it.'); $('kState').className = key ? 'ok' : 'soon';
}
function tab(t) { if (!TABS.includes(t)) t = 'orders'; for (const x of TABS) $('t-' + x).hidden = x !== t; for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', b.dataset.tab === t); if (location.hash.slice(1) !== t) history.replaceState(null, '', '#' + t) }
document.querySelector('.tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { say(''); tab(b.dataset.tab) } }; addEventListener('hashchange', () => D.ready && tab(location.hash.slice(1)));
// ---------- السيريال ----------
function issue(end, account) { const used = new Set(D.subs.map(s => s.serial)); let s; do s = makeSerial(key, end, account, crypto.getRandomValues(new Uint32Array(1))[0] & 0xFFFFF); while (used.has(s)); return s }
const needKey = () => { if (key) return false; say(L('أضف مفتاح إصدار السيريال أولاً من هذه الصفحة.', 'Add the serial signing key on this page first.')); tab('settings'); return true };
const noPhone = p => digits(p).length < 6;
// ---------- النافذة ----------
let job = null;
function dialog(title, html, ok, run) { $('dT').textContent = title; $('dB').innerHTML = html; $('dErr').textContent = ''; $('dOk').hidden = !ok; $('dOk').textContent = ok || ''; $('dNo').textContent = ok ? L('إلغاء', 'Cancel') : L('إغلاق', 'Close'); job = run; if (!$('dlg').open) $('dlg').showModal() }
$('dNo').onclick = () => $('dlg').close();
$('dForm').onsubmit = async e => { e.preventDefault(); if (!job || $('dOk').disabled) return; $('dOk').disabled = true; $('dErr').textContent = ''; try { const r = await job(); if (r) $('dErr').textContent = r; else { if (r !== false) $('dlg').close(); await load() } } catch (x) { const t = oops(x); if (t) $('dErr').textContent = t; else $('dlg').close() } $('dOk').disabled = false };
const field = (i, t, v, x = '') => `<label for="${i}">${t}<input id="${i}" value="${esc(v)}" ${x}></label>`, terms = sel => TERMS.filter(t => t !== 'dx').map(t => `<option value="${t}"${t === sel ? ' selected' : ''}>${esc(planName(t))}</option>`).join('');
function serialDone(s) { dialog(L('السيريال جاهز', 'The serial is ready'), `<span class="ser" style="font-size:20px">${esc(s.serial)}</span><p>${esc(s.name)} · ${L('حتى', 'until')} <span class="n">${esc(fmt(s.end_on))}</span></p><div class="row"><button type="button" class="p" id="dCp">${L('نسخ السيريال', 'Copy serial')}</button><a class="b" target="_blank" rel="noopener" href="${esc(wa(num(s), serialText(s)))}">${L('إرسال بالواتساب', 'Send on WhatsApp')}</a></div>`, '', null); $('dCp').onclick = e => copyText(s.serial, e.target) }
const ACT = {
  report: s => openReport(s), bot: s => openBot(s), relToggle: async r => { try { await patch('releases', 'id=eq.' + r.id, { active: !r.active }); await load(); say(r.active ? L('أُوقف هذا الإصدار، ولن يُعرض على المشتركين.', 'This version is paused and no longer offered.') : L('أصبح الإصدار متاحاً من جديد.', 'This version is offered again.')) } catch (x) { say(oops(x)) } },
  gTry: async (_, b) => { b.disabled = true; $('mErr').textContent = ''; try { location.href = (await payFn({ action: 'try', method: editM }, await jwt())).url } catch (x) { b.disabled = false; gErr(x) } },
  reload: () => load().then(() => say(L('تم التحديث.', 'Updated.')), x => say(oops(x))),
  eye: s => { shown.has(s.id) ? shown.delete(s.id) : shown.add(s.id); draw() }, copy: (s, b) => copyText(s.serial, b), link: (o, b) => copyText(payLink(o), b),
  receipt: async o => { try { const u = await receipt(o.receipt_path), pdf = /\.pdf$/.test(o.receipt_path); dialog(L('إيصال الطلب ', 'Receipt for order ') + o.code, pdf ? `<iframe src="${esc(u)}" style="width:100%;height:60vh;border:0;background:#fff" title="PDF"></iframe>` : `<img src="${esc(u)}" alt="">`, '', null) } catch (x) { say(x.status === 401 ? oops(x) : L('تعذّر تحميل الإيصال.', 'The receipt could not load.')) } },
  approve: o => {
    if (needKey()) return; const old = D.subs.find(s => s.account === o.account && left(s.end_on) >= 0), start = old ? old.end_on : now();
    dialog(L('قبول الدفع', 'Accept payment'), `<p>${esc(o.name)} · ${esc(planName(o.plan))} · <span class="n">${esc(usd(o.price_usd))}</span></p>${old ? `<p class="note">${L('لهذا الحساب اشتراك فعّال، لذلك ستُضاف المدة بعد انتهائه.', 'This account has an active subscription, so the new period starts when it ends.')}</p>` : ''}${field('dS', L('تاريخ البداية', 'Start date'), start, 'type="date"')}<p id="dE"></p><p>${o.pay_verified ? L(`أكد ${esc(o.method_name)} وصول الدفعة. سيظهر السيريال للمشترك في صفحة طلبه.`, `${esc(o.method_name)} confirmed this payment. The serial will appear on the customer’s order page.`) : L('هل وصل المبلغ إلى حسابك؟ سيظهر السيريال للمشترك في صفحة طلبه.', 'Has the money reached your account? The serial will appear on the customer’s order page.')}</p>`, o.pay_verified ? L('أصدر السيريال', 'Issue the serial') : L('وصل المبلغ، أصدر السيريال', 'Money received, issue the serial'), async () => {
      const s = $('dS').value; if (!s) return L('اختر التاريخ.', 'Choose a date.'); const end = endOf(s, o.plan), serial = issue(end, o.account); await api('/rest/v1/rpc/approve_order', 'POST', { p_order: o.id, p_serial: serial, p_start: s, p_end: end }); serialDone({ ...o, serial, end_on: end }); return false });
    const u = () => $('dE').textContent = $('dS').value ? L('ينتهي في ', 'Ends on ') + fmt(endOf($('dS').value, o.plan)) : ''; $('dS').oninput = u; u()
  },
  reject: o => dialog(L('رفض الإيصال', 'Reject receipt'), `<p>${L('سيرى المشترك السبب في صفحة طلبه، ويستطيع رفع إيصال جديد.', 'The customer sees the reason on the order page and can upload a new receipt.')}</p>${field('dN', L('السبب', 'Reason'), '', 'maxlength="300"')}`, L('رفض الإيصال', 'Reject receipt'), async () => { await patch('orders', `id=eq.${o.id}&status=eq.paid`, { status: 'rejected', note: $('dN').value.trim() }); say(L('تم رفض الإيصال.', 'Receipt rejected.')) }),
  delOrder: o => dialog(L('حذف الطلب ', 'Delete order ') + o.code, `<p>${L(`سيُحذف طلب ${esc(o.name)} نهائياً، ويتوقف رابط صفحته.`, `The order from ${esc(o.name)} will be permanently deleted and its page link will stop working.`)}</p>`, L('حذف الطلب', 'Delete order'), async () => { await api(`/rest/v1/orders?id=eq.${o.id}`, 'DELETE'); say(L('حُذف الطلب.', 'Order deleted.')) }),
  renew: s => {
    if (needKey()) return; const base = left(s.end_on) >= 0 ? s.end_on : now();
    dialog(L('تجديد اشتراك ', 'Renew ') + s.name, `<label for="dM">${L('مدة التجديد', 'Duration')}<select id="dM">${terms('m1')}</select></label>${field('dA', L('رقم حساب MT5', 'MT5 account number'), s.account, 'inputmode="numeric" dir="ltr" maxlength="15"')}<p id="dE"></p>`, L('تجديد وإصدار سيريال', 'Renew and issue serial'), async () => {
      const t = $('dM').value, end = endOf(base, t), account = digits($('dA').value), n = { start_on: base, end_on: end, term: t, days: 0, account, serial: issue(end, account), history: [...(s.history || []), { start: s.start_on, end: s.end_on, serial: s.serial }].slice(-60) }; await patch('subscribers', 'id=eq.' + s.id, n); serialDone({ ...s, ...n }); return false });
    const u = () => $('dE').textContent = L(`من ${fmt(base)} إلى ${fmt(endOf(base, $('dM').value))}`, `From ${fmt(base)} to ${fmt(endOf(base, $('dM').value))}`); $('dM').onchange = u; u()
  },
  // نقل الاشتراك إلى حساب MT5 آخر بنفس تاريخ الانتهاء: سيريال جديد للحساب الجديد، والقديم يتوقف عند أول اتصال
  move: s => {
    if (needKey()) return;
    if (left(s.end_on) < 0) return say(L('انتهى هذا الاشتراك. استخدم التجديد.', 'This subscription has ended. Use Renew.'));
    dialog(L('نقل اشتراك ', 'Move subscription of ') + s.name, `<p>${L(`الاشتراك يبقى كما هو حتى ${fmt(s.end_on)}، ويُصدر سيريال جديد للحساب الجديد.`, `The subscription stays until ${fmt(s.end_on)}; a new serial is issued for the new account.`)}</p>${field('dA', L('رقم حساب MT5 الجديد', 'New MT5 account number'), '', 'inputmode="numeric" dir="ltr" maxlength="20" autocomplete="off"')}<p class="note">${L(`السيريال الحالي ${s.account ? 'على الحساب ' + esc(s.account) + ' ' : ''}يتوقف عن فتح صفقات خلال دقائق من اتصال البوت بالموقع. الصفقات المفتوحة هناك لا تُغلق.`, `The current serial${s.account ? ' on account ' + esc(s.account) : ''} stops opening trades within minutes of the bot reaching the website. Open trades there are not closed.`)}</p>`, L('نقل وإصدار سيريال', 'Move and issue serial'), async () => {
      const account = digits($('dA').value);
      if (!/^\d{3,20}$/.test(account)) return L('اكتب رقم حساب MT5 صحيحاً (أرقام فقط).', 'Enter a valid MT5 account number (digits only).');
      if (account === s.account) return L('هذا هو الحساب الحالي نفسه.', 'That is the current account.');
      if (D.subs.some(x => x.id !== s.id && x.account === account && left(x.end_on) >= 0)) return L('لهذا الحساب اشتراك فعّال آخر.', 'This account already has another active subscription.');
      const serial = issue(s.end_on, account);
      try { await api('/rest/v1/rpc/move_account', 'POST', { p_sub: s.id, p_account: account, p_serial: serial }) }
      catch (x) { return x.message === 'same_account' ? L('هذا هو الحساب الحالي نفسه.', 'That is the current account.') : oops(x) }
      serialDone({ ...s, account, serial }); await load(); return false });
  },
  edit: s => { dialog(L('تعديل بيانات ', 'Edit ') + s.name, `${field('dNm', L('الاسم', 'Name'), s.name, 'maxlength="80"')}<label for="dC">${L('الدولة', 'Country')}<select id="dC"></select></label>${field('dPh', L('رقم الجوال', 'Mobile number'), s.phone, 'dir="ltr" maxlength="20"')}${field('dEm', L('الإيميل', 'Email'), s.email, 'type="email" dir="ltr" maxlength="120"')}<p class="mute">${L('لتغيير المدة استخدم التجديد، ولنقل الاشتراك إلى حساب MT5 آخر استخدم «نقل الحساب».', 'To change the duration use Renew; to move the subscription to another MT5 account use Move account.')}</p>`, L('حفظ', 'Save'), async () => { const name = $('dNm').value.trim(), phone = $('dPh').value.trim(); if (!name || noPhone(phone)) return L('أدخل اسماً ورقم جوال صحيحاً.', 'Enter a name and a valid mobile number.'); await patch('subscribers', 'id=eq.' + s.id, { name, phone, country: $('dC').value, email: $('dEm').value.trim() }); say(L('تم حفظ التعديل.', 'Changes saved.')) }); fillCountries($('dC')); $('dC').value = s.country },
  delSub: s => dialog(L('حذف ', 'Delete ') + s.name, `<p>${left(s.end_on) >= 0 ? L(`الحذف يزيل السجل فقط. السيريال يبقى يعمل حتى ${fmt(s.end_on)}.`, `This removes the record only. The serial keeps working until ${fmt(s.end_on)}.`) : L('سيُحذف سجل المشترك من القائمة.', 'The subscriber will be removed from the list.')}</p>`, L('حذف المشترك', 'Delete subscriber'), async () => { const linked = D.orders.filter(o => o.subscriber_id === s.id).map(o => o.id); await api(`/rest/v1/subscribers?id=eq.${s.id}`, 'DELETE'); say(L(`حُذف ${s.name}.`, `${s.name} deleted.`), async () => { try { await api('/rest/v1/subscribers', 'POST', s); for (const i of linked) await patch('orders', 'id=eq.' + i, { subscriber_id: s.id }); await load(); say(L('تمت استعادة المشترك.', 'Subscriber restored.')) } catch (x) { say(oops(x)) } }) }),
  mEdit: m => { editM = m.id; mFill(m); logo = m.logo || ''; $('mErr').textContent = ''; mTitle(); $('mForm').scrollIntoView({ block: 'nearest' }); $('mForm').querySelector(`[data-k=${kind}] input,[data-k=${kind}] select`).focus({ preventScroll: true }) },
  mHide: async m => { try { await patch('payment_methods', 'id=eq.' + m.id, { active: !m.active }); await load() } catch (x) { say(oops(x)) } },
  mDel: m => dialog(L('حذف وسيلة الدفع', 'Delete payment method'), `<p>${esc(L(m.name_ar, m.name_en || m.name_ar))}</p>`, L('حذف', 'Delete'), async () => { await api('/rest/v1/payment_methods?id=eq.' + m.id, 'DELETE'); if (editM === m.id) mReset() })
};
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; const id = b.dataset.id, x = id && [...D.orders, ...D.subs, ...D.methods, ...D.releases].find(y => y.id === id); if (!id || x) ACT[b.dataset.do](x || b, b) });
// ---------- النماذج ----------
let logo = '';
// تُصغَّر الصورة داخل المتصفح وتُعاد كتابتها قبل الحفظ، فلا يُحفظ الملف الأصلي
async function shrink(f) {
  const u = URL.createObjectURL(f);
  try {
    const i = new Image(); i.src = u; await i.decode(); const w = i.naturalWidth || 300, h = i.naturalHeight || 150;
    for (let m = 1; m > .2; m *= .7) {
      const k = Math.min(336 * m / w, 168 * m / h, f.type === 'image/svg+xml' ? 99 : 1), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height);
      const d = c.toDataURL('image/webp', .92); if (isLogo(d) && d.length <= 150000) return d;
    }
    throw new Error('logo');
  } finally { URL.revokeObjectURL(u) }
}
$('lgPick').onclick = () => $('lgFile').click(); $('lgDel').onclick = () => { logo = ''; mTitle(); $('lgPick').focus() };
$('lgFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; $('mErr').textContent = ''; $('mOk').disabled = true;
  try { if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type) || f.size > 10485760) throw new Error('logo'); logo = await shrink(f); mTitle() }
  catch { $('mErr').textContent = L('تعذّر قراءة الشعار. ارفع صورة PNG أو JPG أو WebP أو SVG أصغر من 10 ميغابايت.', 'The logo could not be read. Upload a PNG, JPG, WebP or SVG image under 10 MB.') }
  $('mOk').disabled = false;
};
let kind = 'crypto';
const PLAN_IDS = ['m1', 'm3', 'm6', 'm12'], opts = (e, list) => { const v = e.value; e.innerHTML = list.map(([k, t]) => `<option value="${esc(k)}">${esc(t)}</option>`).join(''); if (list.some(x => x[0] === v)) e.value = v };
const gwOf = id => D.gws.find(g => g.method === id), isAuto = m => m?.kind === 'online' && m.data?.auto === true;
const gwText = g => !g ? [L('لم يكتمل الربط بعد. لا تظهر للعملاء.', 'Not connected yet. Customers do not see it.'), 'late'] : !g.connected ? [L('المفاتيح لا تعمل. لا تظهر للعملاء.', 'The keys do not work. Customers do not see it.'), 'late'] : g.mode === 'live' ? [L('متصل بالوضع الحقيقي، ويظهر للعملاء.', 'Connected in live mode. Customers see it.'), 'ok'] : [L('متصل بالوضع التجريبي. لا يظهر للعملاء.', 'Connected in test mode. Customers do not see it.'), 'soon'];
const methodBody = m => isAuto(m) ? `<p class="kd">${L('ربط مباشر', 'Direct connection')}</p><p class="${gwText(gwOf(m.id))[1]}" style="margin:8px 0 14px">${gwText(gwOf(m.id))[0]}</p>` : m.kind === 'online' ? `<p class="kd">${esc(L(...KINDS.online))}</p><dl class="mrows"><div><dt>${L('رابط الدفع', 'Payment link')}</dt><dd><bdi>${esc(m.data.url)}</bdi></dd></div>${PLAN_IDS.filter(p => m.data.links?.[p]).map(p => `<div><dt>${esc(planName(p))}</dt><dd><bdi>${esc(m.data.links[p])}</bdi></dd></div>`).join('')}</dl>` : KINDS[m.kind] ? `<p class="kd">${esc(L(...KINDS[m.kind]))}</p>${rowsHtml(m)}` : `<pre>${esc(L(m.details_ar, m.details_en || m.details_ar))}</pre>`;
const mNets = () => { opts($('cNet'), COINS[$('cCoin').value][1].map(n => [n, netName(n)])); $('cTagBox').hidden = $('cCoin').value !== 'XRP' };
const mTitle = () => {
  for (const e of document.querySelectorAll('[data-k]')) e.hidden = e.dataset.k !== kind; for (const b of $('kinds').children) b.setAttribute('aria-pressed', b.dataset.kind === kind);
  $('mT').textContent = editM ? L('تعديل وسيلة الدفع', 'Edit payment method') : { crypto: L('إضافة عملة رقمية', 'Add a cryptocurrency'), online: L('إضافة وسيلة دفع إلكتروني', 'Add an online payment method'), bank: L('إضافة تحويل بنكي', 'Add a bank transfer') }[kind];
  $('mOk').textContent = editM ? L('حفظ التعديل', 'Save changes') : L('إضافة', 'Add'); $('mNo').hidden = !editM; $('lgBox').innerHTML = logoBox(logo); $('lgPick').textContent = logo ? L('تغيير الشعار', 'Change logo') : L('رفع الشعار', 'Upload logo'); $('lgDel').hidden = !logo;
  opts($('cCoin'), Object.keys(COINS).map(c => [c, coinName(c)])); mNets(); opts($('oProv'), [...Object.entries(PROVIDERS), ['other', L('خدمة أخرى', 'Another service')]]); $('oNameBox').hidden = $('oProv').value !== 'other'; gDraw();
  if (!$('oLinks').children.length) $('oLinks').innerHTML = PLAN_IDS.map(p => `<label for="oL-${p}"><span></span><input id="oL-${p}" dir="ltr" type="url" maxlength="800" placeholder="https://" autocomplete="off"></label>`).join('');
  for (const p of PLAN_IDS) $('oL-' + p).previousElementSibling.textContent = planName(p);
};
function mFill(m) {
  const d = m.data || {}, set = (i, v) => $(i).value = v ?? ''; kind = m.kind || 'text'; mTitle();
  for (const i of ['gClient', 'gSecret', 'mAr', 'mEn', 'mdAr', 'mdEn', 'cAddr', 'cTag', 'oName', 'oUrl', 'bHold', 'bAcc', 'bBank', ...PLAN_IDS.map(p => 'oL-' + p)]) set(i, ''); $('oMore').open = false; set('gMode', 'test'); set('gCur', 'USD');
  if (kind === 'text') { set('mAr', m.name_ar); set('mEn', m.name_en); set('mdAr', m.details_ar); set('mdEn', m.details_en) }
  if (kind === 'crypto' && d.coin) { set('cCoin', d.coin); mNets(); set('cNet', d.net); set('cAddr', d.address); set('cTag', d.tag) }
  if (kind === 'online' && d.url) { set('oProv', PROVIDERS[d.provider] ? d.provider : 'other'); set('oName', d.name); set('oUrl', d.url); for (const p of PLAN_IDS) set('oL-' + p, d.links?.[p]); $('oMore').open = !!d.links && Object.keys(d.links).length > 0; $('oNameBox').hidden = $('oProv').value !== 'other'; $('howL').checked = true; gDraw() }
  if (kind === 'online' && d.auto) { const g = gwOf(m.id); set('oProv', d.provider); $('howA').checked = true; gDraw(); set('gMode', g?.mode || 'test'); set('gCur', g?.currency || d.currency || 'USD'); set('gClient', g?.client); gDraw() }
  if (kind === 'bank') { set('bHold', d.holder); set('bAcc', d.account); set('bBank', d.bank) }
}
const mReset = () => { editM = null; logo = ''; $('mErr').textContent = ''; mFill({ kind: kind === 'text' ? 'crypto' : kind }); mTitle() }; $('mNo').onclick = mReset;
$('kinds').onclick = e => { const b = e.target.closest('[data-kind]'); if (!b) return; kind = b.dataset.kind; $('mErr').textContent = ''; mTitle() };
$('cCoin').onchange = mNets; $('oProv').onchange = () => { $('gClient').value = $('gSecret').value = ''; mTitle() }; $('oHow').onchange = $('gMode').onchange = $('gCur').onchange = () => mTitle();
// ---------- الربط المباشر مع PayPal وTap ----------
const canAuto = () => ['paypal', 'tap'].includes($('oProv').value), autoOn = () => kind === 'online' && canAuto() && $('howA').checked;
const ext = (u, t) => `<a target="_blank" rel="noopener noreferrer" href="${u}">${t}</a>`;
const GUIDE = { paypal: () => [
  [L('جهّز حساب PayPal Business', 'Get a PayPal Business account'), L(`حساب الأعمال مطلوب لاستلام المدفوعات الحقيقية. ${ext('https://www.paypal.com/business', 'افتح حساباً أو رقِّ حسابك')}.`, `You need a business account to receive real payments. ${ext('https://www.paypal.com/business', 'Open one or upgrade yours')}.`)],
  [L('افتح لوحة المطورين', 'Open the developer dashboard'), L(`ادخل ${ext('https://developer.paypal.com/dashboard/', 'لوحة مطوري PayPal')} بحسابك نفسه، وافتح <code>Apps &amp; Credentials</code>، ثم اختر <code>Sandbox</code> للتجربة.`, `Sign in to the ${ext('https://developer.paypal.com/dashboard/', 'PayPal developer dashboard')} with the same account, open <code>Apps &amp; Credentials</code> and choose <code>Sandbox</code> to test first.`)],
  [L('أنشئ تطبيقاً وانسخ المفتاحين', 'Create an app and copy its two keys'), L('اضغط <code>Create App</code> وسمّه <code>GoldenBot</code>، ثم انسخ <code>Client ID</code> و<code>Secret</code>. لا ترسل Secret إلى أي شخص أو محادثة.', 'Press <code>Create App</code>, name it <code>GoldenBot</code>, then copy the <code>Client ID</code> and <code>Secret</code>. Never send the secret to anyone or paste it in a chat.')],
  L('الصق المفتاحين هنا ثم احفظ', 'Paste the keys here, then save'),
  [L('جرّب دفعة', 'Try a payment'), L('في لوحة المطورين افتح <code>Testing Tools</code> ثم <code>Sandbox Accounts</code>. من الحساب الشخصي (Personal) اختر <code>View/Edit Account</code> وانسخ الإيميل وكلمة المرور، وادفع بهما. لا يُسحب أي مال حقيقي.', 'In the developer dashboard open <code>Testing Tools</code>, then <code>Sandbox Accounts</code>. On the Personal account choose <code>View/Edit Account</code>, copy its email and password, and pay with them. No real money moves.')],
  [L('انتقل إلى الدفع الحقيقي', 'Switch to real payments'), L('في لوحة المطورين اختر <code>Live</code> وأنشئ تطبيقاً وانسخ مفتاحيه. ثم غيّر الوضع في الخطوة 4 إلى «حقيقي»، والصق المفتاحين الجديدين واحفظ. بعد نجاح الربط تظهر الوسيلة للعملاء فوراً.', 'In the developer dashboard choose <code>Live</code>, create an app and copy its keys. Change the mode in step 4 to “Live”, paste the new keys and save. Once connected, customers see this method at once.')]
], tap: () => [
  [L('جهّز حساب Tap للأعمال', 'Get a Tap merchant account'), L(`سجّل في ${ext('https://www.tap.company/', 'موقع Tap')} وأكمل بيانات النشاط والحساب البنكي. الدفع الحقيقي يعمل بعد موافقة Tap على حسابك.`, `Sign up on the ${ext('https://www.tap.company/', 'Tap website')} and complete your business and bank details. Real payments work after Tap approves your account.`)],
  [L('افتح صفحة المفاتيح', 'Open the keys page'), L(`في لوحة تحكم Tap افتح <code>goSell</code> ثم <code>API Credentials</code> ثم <code>Generate Key</code>. ${ext('https://developers.tap.company/reference/api-endpoint', 'الشرح من Tap')}.`, `In your Tap dashboard open <code>goSell</code>, then <code>API Credentials</code>, then <code>Generate Key</code>. ${ext('https://developers.tap.company/reference/api-endpoint', 'Tap’s own guide')}.`)],
  [L('انسخ المفتاح السري للتجربة', 'Copy the test secret key'), L('انسخ المفتاح الذي يبدأ بـ <code>sk_test_</code>. لا ترسله إلى أي شخص أو محادثة. المفتاح الذي يبدأ بـ <code>pk_</code> غير مطلوب.', 'Copy the key that starts with <code>sk_test_</code>. Never send it to anyone or paste it in a chat. You do not need the key that starts with <code>pk_</code>.')],
  L('الصق المفتاح هنا ثم احفظ', 'Paste the key here, then save'),
  [L('جرّب دفعة', 'Try a payment'), L('ادفع ببطاقة Tap التجريبية: الرقم <code>5123 4500 0000 0008</code>، الانتهاء <code>01/39</code>، الرمز <code>100</code>. لا يُسحب أي مال حقيقي.', 'Pay with Tap’s test card: number <code>5123 4500 0000 0008</code>, expiry <code>01/39</code>, CVV <code>100</code>. No real money moves.')],
  [L('انتقل إلى الدفع الحقيقي', 'Switch to real payments'), L('بعد تفعيل حسابك انسخ المفتاح الذي يبدأ بـ <code>sk_live_</code>. ثم غيّر الوضع في الخطوة 4 إلى «حقيقي»، والصق المفتاح الجديد واحفظ. بعد نجاح الربط تظهر الوسيلة للعملاء فوراً.', 'Once your account is active, copy the key that starts with <code>sk_live_</code>. Change the mode in step 4 to “Live”, paste the new key and save. Once connected, customers see this method at once.')]
] };
function gDraw() {
  const p = $('oProv').value, auto = canAuto() && $('howA').checked, g = editM && gwOf(editM), mine = g && g.provider === p ? g : null; $('oHow').hidden = !canAuto(); $('oAuto').hidden = !auto; $('oLinkBox').hidden = auto;
  $('mHint').hidden = kind === 'online' && auto; if (!auto) return; if (kind === 'online') $('mOk').textContent = L('حفظ واختبار الربط', 'Save and test connection');
  opts($('gMode'), [['test', L('تجريبي', 'Test')], ['live', L('حقيقي', 'Live')]]); opts($('gCur'), [['USD', L('دولار أمريكي (USD)', 'US dollar (USD)')], ['BHD', L('دينار بحريني (BHD)', 'Bahraini dinar (BHD)')], ['SAR', L('ريال سعودي (SAR)', 'Saudi riyal (SAR)')], ['AED', L('درهم إماراتي (AED)', 'UAE dirham (AED)')]]);
  $('gCurBox').hidden = p !== 'tap'; $('gClientBox').hidden = p !== 'paypal'; $('gSecretT').textContent = p === 'tap' ? 'Secret Key' : 'Secret'; const c = $('gCur').value, live = $('gMode').value === 'live';
  $('gSecret').placeholder = mine && mine.mode === $('gMode').value ? L('محفوظ، ينتهي بـ ', 'Saved, ends with ') + mine.hint : p === 'tap' ? (live ? 'sk_live_…' : 'sk_test_…') : '';
  $('gFx').hidden = p !== 'tap'; $('gFx').textContent = [c === 'USD' ? '' : L(`1 دولار = ${fx(1, c)}. `, `1 US dollar = ${fx(1, c)}. `), L('بطاقات BENEFIT البحرينية تعمل بالدينار البحريني فقط.', 'Bahraini BENEFIT cards work in Bahraini dinar only.')].join('');
  const st = GUIDE[p](), on = !!mine?.connected, isLive = on && mine.mode === 'live', ok = [on, on, on, on, !!mine?.tested, isLive], n = i => `<span class="sn${ok[i] ? ' done' : ''}">${ok[i] ? '✓' : i + 1}</span>`, li = i => `<li>${n(i)}<div><b>${st[i][0]}</b><p>${st[i][1]}</p>${i === 4 ? `<div class="row">${on && mine.mode === 'test' ? `<button type="button" data-do="gTry">${L('ابدأ دفعة تجريبية بقيمة ', 'Start a test payment of ')}${fx(1, mine.currency)}</button>` : mine?.tested ? `<span class="ok">${L('نجحت الدفعة التجريبية.', 'The test payment worked.')}</span>` : `<span class="mute">${L('يظهر زر التجربة بعد نجاح الربط في الوضع التجريبي.', 'The test button appears once test mode is connected.')}</span>`}</div>` : ''}</div></li>`;
  $('gA').innerHTML = [0, 1, 2].map(li).join(''); $('gB').innerHTML = [4, 5].map(li).join(''); $('gN4').className = 'sn' + (on ? ' done' : ''); $('gN4').textContent = on ? '✓' : '4'; $('gT4').textContent = st[3]; const t = mine ? gwText(mine) : ['', '']; $('gState').textContent = t[0]; $('gState').className = 'w gst ' + t[1];
}
const GERR = { bad_client: ['Client ID غير صحيح. انسخه كاملاً.', 'The Client ID is not valid. Copy all of it.', 'gClient'], bad_secret: ['المفتاح السري غير صحيح. انسخه كاملاً.', 'The secret key is not valid. Copy all of it.', 'gSecret'], need_secret: ['الصق المفتاح السري لهذا الوضع.', 'Paste the secret key for this mode.', 'gSecret'],
  mode_mismatch: ['المفتاح لا يناسب الوضع المختار: sk_test_ للتجريبي وsk_live_ للحقيقي.', 'The key does not match the mode: sk_test_ is for test and sk_live_ is for live.', 'gMode'], bad_key: ['رفضت خدمة الدفع المفتاح. تأكد أنه كامل وأنه يناسب الوضع المختار (تجريبي أو حقيقي).', 'The payment service refused the key. Check that it is complete and matches the mode (test or live).', 'gSecret'],
  gateway: ['قُبل الاتصال لكن خدمة الدفع رفضت العملية.', 'Connected, but the payment service refused the request.', 'gMode'], unreachable: ['تعذّر الوصول إلى خدمة الدفع. حاول بعد قليل.', 'The payment service could not be reached. Try again soon.', 'gMode'], test_only: ['التجربة متاحة في الوضع التجريبي فقط.', 'Test payments work in test mode only.', 'gMode'] };
const gErr = x => { const e = GERR[x.message]; if (!e) { $('mErr').textContent = oops(x); return } $('mErr').textContent = L(e[0], e[1]) + (x.detail ? ` (${x.detail})` : ''); $(e[2]).focus() };
async function gSave() {
  const p = $('oProv').value, client = $('gClient').value.trim(), secret = $('gSecret').value.trim(), mode = $('gMode').value, currency = p === 'tap' ? $('gCur').value : 'USD', mine = editM && gwOf(editM), same = mine && mine.provider === p && mine.mode === mode && (p === 'tap' || mine.client === client);
  if (p === 'paypal' && !/^[\w-]{20,200}$/.test(client)) return gErr({ message: 'bad_client' }); if (!secret && !same) return gErr({ message: 'need_secret' }); if (secret && p === 'tap' && /^sk_(test|live)_/.test(secret) && secret.split('_')[1] !== mode) return gErr({ message: 'mode_mismatch' });
  if (secret && !(p === 'tap' ? /^sk_(test|live)_\w{10,200}$/ : /^[\w-]{20,200}$/).test(secret)) return gErr({ message: 'bad_secret' });
  const b = { name_ar: PROVIDERS[p], name_en: PROVIDERS[p], details_ar: PROVIDERS[p], details_en: '', kind: 'online', data: { provider: p, auto: true, currency }, logo }; $('mOk').disabled = true; $('gState').className = 'w gst'; $('gState').textContent = L('جارٍ الحفظ واختبار الربط…', 'Saving and testing the connection…'); let bad = null;
  try {
    if (editM) await patch('payment_methods', 'id=eq.' + editM, b); else editM = (await api('/rest/v1/payment_methods', 'POST', { ...b, sort: D.methods.length }, 'return=representation'))[0].id;
    await api('/rest/v1/rpc/set_gateway', 'POST', { p_method: editM, p_mode: mode, p_currency: currency, p_client: client, p_secret: secret }); $('gSecret').value = ''; await payFn({ action: 'check', method: editM }, await jwt());
  } catch (x) { bad = x }
  try { await load() } catch { /* يظهر الخطأ الأصلي */ } mTitle(); $('mOk').disabled = false; if (bad) return gErr(bad);
  say(mode === 'live' ? L('نجح الربط الحقيقي. تظهر الوسيلة للعملاء الآن.', 'Live connection works. Customers see this method now.') : L('نجح الربط التجريبي. انتقل إلى الخطوة 5 وجرّب دفعة.', 'Test connection works. Go to step 5 and try a payment.')); $('gB').scrollIntoView({ block: 'center' });
}
// العودة من صفحة الدفع التجريبي
let tryId = new URLSearchParams(location.search).get('try'); if (tryId) history.replaceState(null, '', location.pathname + '#payments');
async function tried() {
  if (!tryId) return; const id = tryId; tryId = null; tab('payments'); say(L('جارٍ التحقق من الدفعة التجريبية…', 'Checking the test payment…'));
  try {
    const r = await payFn({ action: 'tried', payment: id }, await jwt()); await load(); const m = D.methods.find(x => x.id === r.method); if (m) ACT.mEdit(m);
    say(r.status === 'paid' ? L('نجحت الدفعة التجريبية، والربط يعمل. بقيت الخطوة 6: الانتقال إلى الدفع الحقيقي.', 'The test payment worked and the connection is ready. Step 6 is left: switch to real payments.') : r.status === 'unpaid' ? L('لم تكتمل الدفعة التجريبية. يمكنك المحاولة من جديد من الخطوة 5.', 'The test payment was not completed. You can try again from step 5.') : r.status === 'pending' ? L('الدفعة التجريبية قيد المعالجة لدى خدمة الدفع.', 'The test payment is still being processed by the payment service.') : L('رُفضت الدفعة التجريبية. تأكد من بيانات التجربة وحاول من جديد.', 'The test payment was declined. Check the test details and try again.'))
  } catch (x) { say(oops(x)) }
}
// يتحقق من الحقول ويعيد السجل الجاهز للحفظ، أو [رسالة الخطأ، الحقل]
function mRead() {
  const v = i => $(i).value.trim(), both = (ar, en = ar, t = ar) => ({ name_ar: ar.slice(0, 80), name_en: en.slice(0, 80), details_ar: t.slice(0, 1000), details_en: '' });
  if (kind === 'crypto') {
    const coin = v('cCoin'), net = v('cNet'), address = $('cAddr').value.replace(/\s+/g, ''), tag = coin === 'XRP' ? digits(v('cTag')) : '';
    if (!address) return [L('اكتب عنوان محفظتك.', 'Enter your wallet address.'), 'cAddr'];
    if (CONTRACTS.includes(address.toLowerCase())) return [L('هذا عنوان عقد العملة وليس عنوان محفظتك، وأي مبلغ يُرسل إليه يضيع. انسخ عنوان الاستلام من محفظتك.', 'This is the coin\'s contract address, not your wallet. Money sent to it is lost. Copy the receiving address from your wallet.'), 'cAddr'];
    if (!NETS[net][1].test(address)) return [L(`هذا العنوان لا يناسب شبكة ${netName(net)}. انسخه كاملاً من محفظتك وتأكد من الشبكة.`, `This address does not fit the ${netName(net)} network. Copy all of it from your wallet and check the network.`), 'cAddr'];
    return { ...both(`${coin} · ${netName(net)}`, undefined, `${coin} · ${netName(net)}\n${address}`), kind, data: { coin, net, address, ...(tag ? { tag } : {}) } };
  }
  if (kind === 'online') {
    const provider = v('oProv'), name = provider === 'other' ? v('oName') : '', url = httpsUrl(v('oUrl')), links = {};
    if (provider === 'other' && !name) return [L('اكتب اسم خدمة الدفع.', 'Enter the name of the payment service.'), 'oName'];
    if (!url) return [L('اكتب رابط دفع صحيحاً يبدأ بـ https://', 'Enter a valid payment link that starts with https://'), 'oUrl'];
    for (const p of PLAN_IDS) if (v('oL-' + p)) { links[p] = httpsUrl(v('oL-' + p)); if (!links[p]) return [L('رابط باقة غير صحيح: ', 'Plan link is not valid: ') + planName(p), 'oL-' + p] }
    const data = { provider, url, ...(name ? { name } : {}), ...(Object.keys(links).length ? { links } : {}) }, t = provName(data); return { ...both(t, t, `${t}\n${url}`), kind, data };
  }
  if (kind === 'bank') {
    const holder = v('bHold'), account = v('bAcc').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632), bank = v('bBank');
    if (holder.length < 2) return [L('اكتب اسم الحساب.', 'Enter the account name.'), 'bHold'];
    if (!/^[0-9A-Za-z][0-9A-Za-z \-]{3,}$/.test(account)) return [L('رقم الحساب غير صحيح. استخدم الأرقام والحروف الإنجليزية فقط.', 'The account number is not valid. Use digits and English letters only.'), 'bAcc'];
    const b = bank ? ' · ' + bank : ''; return { ...both('تحويل بنكي' + b, 'Bank transfer' + b, `${holder}\n${account}`), kind, data: { holder, account, ...(bank ? { bank } : {}) } };
  }
  if (!v('mAr') || !v('mdAr')) return [L('اكتب الاسم وبيانات التحويل بالعربية.', 'Enter the Arabic name and transfer details.'), v('mAr') ? 'mdAr' : 'mAr'];
  return { name_ar: v('mAr'), name_en: v('mEn'), details_ar: v('mdAr'), details_en: v('mdEn'), kind: 'text', data: {} };
}
$('uForm').noValidate = true; $('uForm').onsubmit = publishRelease; $('dlg').addEventListener('close', () => $('dlg').classList.remove('wide'));
$('mForm').noValidate = true;
$('mForm').onsubmit = async e => {
  e.preventDefault(); $('mErr').textContent = ''; if (autoOn()) return gSave(); const b = mRead(); if (Array.isArray(b)) { $('mErr').textContent = b[0]; return $(b[1]).focus() } b.logo = logo; $('mOk').disabled = true;
  try { editM ? await patch('payment_methods', 'id=eq.' + editM, b) : await api('/rest/v1/payment_methods', 'POST', { ...b, sort: D.methods.length }); mReset(); await load(); say(L('تم حفظ وسيلة الدفع.', 'Payment method saved.')) } catch (x) { $('mErr').textContent = oops(x) } $('mOk').disabled = false
};
$('plForm').onsubmit = async e => { e.preventDefault(); const list = [...document.querySelectorAll('input[data-plan]')].map(i => [i.dataset.plan, i.value === '' ? null : +i.value]); if (list.some(x => x[1] !== null && !(x[1] > 0))) return say(L('السعر يجب أن يكون أكبر من صفر.', 'A price must be more than zero.')); $('plOk').disabled = true; try { for (const [id, v] of list) await patch('plans', 'id=eq.' + id, { price_usd: v }); await load(); say(L('تم حفظ الأسعار، وتظهر الآن في الموقع.', 'Prices saved. They now show on the website.')) } catch (x) { say(oops(x)) } $('plOk').disabled = false };
$('sForm').onsubmit = async e => { e.preventDefault(); try { await patch('settings', 'id=eq.true', { sales_open: $('open').checked, whatsapp: digits($('waNum').value).replace(/^00/, '').slice(0, 15) }); await load(); say(L('تم حفظ الإعدادات.', 'Settings saved.')) } catch (x) { say(oops(x)) } };
$('kForm').onsubmit = e => { e.preventDefault(); const k = $('adminKey').value.trim(); $('kErr').textContent = ''; if (hex(k) !== FP) return $('kErr').textContent = L('المفتاح غير صحيح. انسخه كاملاً من الملف.', 'The key is not right. Copy all of it from the file.'); key = k; store.set('gc5_admin', k); $('adminKey').value = ''; draw() };
$('add').onsubmit = async e => {
  e.preventDefault(); if (needKey()) return; const v = i => $(i).value.trim(), term = v('term'), days = +v('days') || 1, account = digits(v('account')); $('addErr').textContent = ''; if (!v('name') || noPhone(v('phone')) || !v('start')) return $('addErr').textContent = L('أدخل الاسم ورقم جوال صحيحاً والتاريخ.', 'Enter a name, a valid mobile number and a date.');
  const end = endOf(v('start'), term, days), s = { name: v('name'), country: v('country'), phone: '+' + intlPhone(v('phone'), v('country')), email: v('email'), account, start_on: v('start'), end_on: end, term, days: term === 'dx' ? days : 0, serial: issue(end, account) }; e.submitter && (e.submitter.disabled = true);
  try { await api('/rest/v1/subscribers', 'POST', s); for (const i of ['name', 'phone', 'email', 'account']) $(i).value = ''; serialDone(s); await load() } catch (x) { $('addErr').textContent = oops(x) } e.submitter && (e.submitter.disabled = false)
};
$('term').onchange = () => $('daysBox').hidden = $('term').value !== 'dx'; $('q').oninput = $('show').onchange = draw; $('warn').onchange = () => { store.set('gc5_warn', $('warn').value); draw() };
onLang.push(() => {
  authView(); mTitle(); fillCountries($('country')); const t = $('term').value || 'm1', w = $('warn').value || store.get('gc5_warn') || '7', f = $('show').value;
  $('term').innerHTML = TERMS.map(x => `<option value="${x}">${esc(planName(x))}</option>`).join(''); $('term').value = t; $('warn').innerHTML = [3, 7, 14, 30].map(n => `<option value="${n}">${L(arDays(n), enDays(n))}</option>`).join(''); $('warn').value = ['3', '7', '14', '30'].includes(w) ? w : '7';
  $('show').innerHTML = `<option value="">${L('كل الحالات', 'All')}</option>` + Object.entries(SN()).map(x => `<option value="${x[0]}">${x[1]}</option>`).join(''); $('show').value = f; $('today').textContent = new Intl.DateTimeFormat(L('ar-u-nu-latn-ca-gregory', 'en-GB'), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); if (D.ready) drawPlans(); draw()
});
$('start').value = now(); applyLang();
(async () => {
  const h = new URLSearchParams(location.hash.slice(1)), at = h.get('access_token');
  if (at) { const s = { access_token: at, refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in') || 3600 }; history.replaceState(null, '', location.pathname); if (h.get('type') === 'recovery') { recov = s; mode = 'set'; return authView() } keep(s) }
  if (ses || store.get('gb_rt')) try { await enter() } catch (x) { if (x.status === 401 || x.status === 400 || x.message === 'not_admin') keep(null); if (x.message === 'not_admin') aSay(L('هذا الحساب ليس حساب المدير.', 'This is not the manager account.')) }
})();
