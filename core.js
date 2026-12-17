// إعدادات الاتصال: المفتاح التالي عام بطبيعته، والحماية تتم بقواعد قاعدة البيانات
const SB = 'https://jivytljpikjgynucqvss.supabase.co', PUB = 'sb_publishable_IPPt6HfEbjjZf5dkpzhs0g_U9JTYpdi';
const $ = i => document.getElementById(i);
const store = { get(k) { try { return localStorage.getItem(k) } catch { return null } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { } } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const digits = s => String(s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/\D/g, '');
let lang = store.get('gb_lang') || ((navigator.language || 'ar').startsWith('ar') ? 'ar' : 'en');
const L = (ar, en) => lang === 'ar' ? ar : en;
const onLang = [];
function applyLang() {
  document.documentElement.lang = lang; document.documentElement.dir = L('rtl', 'ltr');
  for (const e of document.querySelectorAll('[data-en]')) { e.dataset.ar ??= e.textContent; e.textContent = L(e.dataset.ar, e.dataset.en) }
  for (const e of document.querySelectorAll('[data-en-alt]')) { e.dataset.arAlt ??= e.alt; e.alt = L(e.dataset.arAlt, e.dataset.enAlt) }
  for (const e of document.querySelectorAll('[data-en-ph]')) { e.dataset.arPh ??= e.placeholder; e.placeholder = L(e.dataset.arPh, e.dataset.enPh) }
  document.title = L(document.documentElement.dataset.titleAr, document.documentElement.dataset.titleEn);
  if ($('lang')) { $('lang').textContent = L('English', 'العربية'); $('lang').lang = L('en', 'ar') }
  onLang.forEach(f => f());
}
async function call(path, opt = {}, jwt) {
  const r = await fetch(SB + path, { ...opt, headers: { apikey: PUB, ...(jwt ? { Authorization: 'Bearer ' + jwt } : {}), ...(opt.body && !(opt.body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}), ...opt.headers } });
  const t = await r.text(); let d = null; try { d = t ? JSON.parse(t) : null } catch { }
  if (!r.ok) { const e = new Error(d?.message || d?.msg || d?.error_description || d?.error || 'http_' + r.status); e.status = r.status; e.code = d?.error_code || d?.code; e.detail = d?.detail || ''; throw e }
  return d;
}
const rpc = (fn, args = {}) => call('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(args) });
const PLANS = { m1: ['شهر', '1 month'], m3: ['3 أشهر', '3 months'], m6: ['6 أشهر', '6 months'], m12: ['سنة', '1 year'], d7: ['أسبوع تجريبي', '1-week trial'], dx: ['عدد أيام محدد', 'Custom days'] };
const planName = p => PLANS[p] ? L(...PLANS[p]) : p;
const usd = v => '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: Number(v) % 1 ? 2 : 0, maximumFractionDigits: 2 });
const fmt = s => String(s).slice(0, 10).split('-').reverse().join('/');
const COUNTRIES = [['البحرين', 'Bahrain', 973], ['السعودية', 'Saudi Arabia', 966], ['الإمارات', 'United Arab Emirates', 971], ['الكويت', 'Kuwait', 965], ['قطر', 'Qatar', 974], ['عُمان', 'Oman', 968], ['اليمن', 'Yemen', 967], ['العراق', 'Iraq', 964], ['الأردن', 'Jordan', 962], ['فلسطين', 'Palestine', 970], ['لبنان', 'Lebanon', 961], ['سوريا', 'Syria', 963], ['مصر', 'Egypt', 20], ['السودان', 'Sudan', 249], ['ليبيا', 'Libya', 218], ['تونس', 'Tunisia', 216], ['الجزائر', 'Algeria', 213], ['المغرب', 'Morocco', 212], ['موريتانيا', 'Mauritania', 222], ['الصومال', 'Somalia', 252], ['جيبوتي', 'Djibouti', 253], ['جزر القمر', 'Comoros', 269], ['تركيا', 'Türkiye', 90], ['الهند', 'India', 91], ['باكستان', 'Pakistan', 92], ['ماليزيا', 'Malaysia', 60], ['إندونيسيا', 'Indonesia', 62], ['بريطانيا', 'United Kingdom', 44], ['ألمانيا', 'Germany', 49], ['فرنسا', 'France', 33], ['أمريكا', 'United States', 1], ['دولة أخرى', 'Other country', 0]];
const countryName = c => { const x = COUNTRIES.find(y => y[0] === c); return x ? L(x[0], x[1]) : c };
// القيمة المحفوظة عربية دائماً، والاسم المعروض حسب اللغة
const fillCountries = e => { const v = e.value; e.innerHTML = COUNTRIES.map(c => `<option value="${esc(c[0])}">${esc(L(c[0], c[1]))}${c[2] ? ' (+' + c[2] + ')' : ''}</option>`).join(''); if (v) e.value = v };
function intlPhone(phone, country) {
  const raw = String(phone).trim(), c = String(COUNTRIES.find(x => x[0] === country)?.[2] || ''); let p = digits(raw);
  if (/^(\+|00)/.test(raw)) return p.replace(/^00/, ''); p = p.replace(/^0+/, '');
  return c && !(p.startsWith(c) && p.length > c.length + 6) ? c + p : p;
}
// شعار وسيلة الدفع: صورة مصغّرة محفوظة كنص، أو أيقونة بطاقة عامة إن لم يوجد
const isLogo = s => /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s || '');
const logoBox = s => isLogo(s) ? `<span class="mlogo"><img alt="" src="${s}"></span>` : `<span class="mlogo none" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19M6 15h4" stroke-linecap="round"/></svg></span>`;
const wa = (num, t) => 'https://wa.me/' + num + (t ? '?text=' + encodeURIComponent(t) : '');
async function copyText(t, b) { const o = b.textContent; try { await navigator.clipboard.writeText(t); b.textContent = L('تم النسخ', 'Copied') } catch { b.textContent = L('انسخه يدوياً', 'Copy it by hand') } setTimeout(() => b.textContent = o, 1500) }
if ($('lang')) $('lang').onclick = () => { lang = L('en', 'ar'); store.set('gb_lang', lang); applyLang() };
