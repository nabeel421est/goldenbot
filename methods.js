// أنواع وسائل الدفع: عملات رقمية، دفع إلكتروني، تحويل بنكي
const B58 = '[1-9A-HJ-NP-Za-km-z]', EVM = /^0x[0-9a-fA-F]{40}$/;
const NETS = {
  btc: ['Bitcoin', new RegExp(`^(bc1[02-9ac-hj-np-z]{11,71}|[13]${B58}{25,34})$`)], trc20: ['TRON (TRC20)', new RegExp(`^T${B58}{33}$`)],
  erc20: ['Ethereum (ERC20)', EVM], bep20: ['BNB Smart Chain (BEP20)', EVM], base: ['Base', EVM], arb: ['Arbitrum One', EVM],
  sol: ['Solana', new RegExp(`^${B58}{32,44}$`)], xrp: ['XRP Ledger', new RegExp(`^(r${B58}{24,34}|X${B58}{46})$`)],
  hcore: ['Hyperliquid (HyperCore)', EVM], hevm: ['HyperEVM', EVM], zec: ['Zcash', new RegExp(`^(t[13]${B58}{33}|zs1[a-z0-9]{75}|u1[a-z0-9]{50,400})$`)]
};
// أكبر 10 عملات حسب القيمة السوقية في CoinMarketCap بتاريخ 17/12/2026
const COINS = {
  BTC: ['Bitcoin', ['btc']], USDT: ['Tether', ['trc20', 'bep20', 'erc20', 'sol']], ETH: ['Ethereum', ['erc20', 'base', 'arb']], USDC: ['USD Coin', ['sol', 'base', 'bep20', 'erc20', 'arb']], BNB: ['BNB', ['bep20']],
  XRP: ['XRP', ['xrp']], SOL: ['Solana', ['sol']], TRX: ['TRON', ['trc20']], HYPE: ['Hyperliquid', ['hcore', 'hevm']], ZEC: ['Zcash', ['zec']]
};
// عناوين عقود العملات نفسها: أي مبلغ يُرسل إليها يضيع، فلا تُقبل كعنوان استلام
const CONTRACTS = ['TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', '0xdAC17F958D2ee523a2206206994597C13D831ec7', '0x55d398326f99059fF775485246999027B3197955', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', '0xaf88d065e77c8cC2239327C5EDb3A432268e5831'].map(x => x.toLowerCase());
const PROVIDERS = { tap: 'Tap Payments', paypal: 'PayPal', stripe: 'Stripe', myfatoorah: 'MyFatoorah', paytabs: 'PayTabs' };
const KINDS = { crypto: ['عملات رقمية', 'Cryptocurrency'], online: ['الدفع الإلكتروني', 'Online payment'], bank: ['تحويل بنكي', 'Bank transfer'] };
const coinName = c => COINS[c] && COINS[c][0] !== c ? `${COINS[c][0]} (${c})` : c, netName = n => NETS[n]?.[0] || n;
const provName = d => PROVIDERS[d.provider] || d.name || d.provider;
const methodName = m => L(m.name_ar, m.name_en || m.name_ar);
const httpsUrl = u => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname.includes('.') && !x.username ? x.href : '' } catch { return '' } };
// رابط الدفع المناسب للباقة، مع إضافة المبلغ تلقائياً إلى روابط PayPal.Me
function payUrl(d, plan, price) {
  const own = httpsUrl(d.links?.[plan] || ''); if (own) return own; const u = httpsUrl(d.url);
  return price && /^https:\/\/(www\.)?(paypal\.me|paypal\.com\/paypalme)\/[\w.-]+\/?$/i.test(u) ? u.replace(/\/$/, '') + '/' + Number(price) + 'USD' : u;
}
// الصفوف المعروضة: [العنوان، القيمة، قابل للنسخ]
function methodRows(m) {
  const d = m.data || {};
  if (m.kind === 'crypto') return [[L('العملة', 'Coin'), coinName(d.coin)], [L('الشبكة', 'Network'), netName(d.net)], [L('عنوان المحفظة', 'Wallet address'), d.address, 1], ...(d.tag ? [['Destination Tag', d.tag, 1]] : [])];
  if (m.kind === 'bank') return [...(d.bank ? [[L('البنك', 'Bank'), d.bank]] : []), [L('اسم الحساب', 'Account name'), d.holder, 1], [L('رقم الحساب', 'Account number'), d.account, 1]];
  return [];
}
const rowsHtml = (m, copy) => `<dl class="mrows">${methodRows(m).map(([k, v, c]) => `<div><dt>${esc(k)}</dt><dd><bdi>${esc(v)}</bdi>${c && copy ? `<button type="button" data-cp="${esc(v)}">${L('نسخ', 'Copy')}</button>` : ''}</dd></div>`).join('')}</dl>`;
// الربط المباشر: أسعار التحويل ثابتة لأن هذه العملات مربوطة بالدولار، وهي نفسها في الخادم
const FX = { USD: [1, 2], BHD: [.376, 3], SAR: [3.75, 2], AED: [3.6725, 2] };
const fx = (usdAmount, c) => (Number(usdAmount) * FX[c][0]).toFixed(FX[c][1]) + ' ' + c;
const payFn = (b, jwt) => call('/functions/v1/pay', { method: 'POST', body: JSON.stringify(b) }, jwt);
