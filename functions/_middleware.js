// 시놀 직원용 사이트 로그인. 주소 하나에서 두 가지 로그인을 고릅니다.
//   ① Google 로그인 (회사 도메인 계정 · 따로 허용한 주소)
//   ② 공용 아이디·비밀번호 (같은 화면의 입력 폼)
// 로그인하면 30일 유지되는 서명 쿠키를 발급하고, 접속할 때마다 30일로 다시 연장합니다(하루 한 번).
// 서명 키에 공용 비밀번호 해시를 섞으므로 공용 비밀번호를 바꾸면 기존 세션이 모두 끊깁니다(퇴사자 대응).
// 로그인 전에는 어떤 본문도 내보내지 않습니다.
// 값은 Cloudflare Pages 프로젝트의 암호화된 환경 변수에만 둡니다(코드·저장소에는 쓰지 않음).
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, ALLOWED_DOMAIN, ALLOWED_EMAILS(쉼표 구분, 선택),
//   SESSION_SECRET(32자 이상), DASHBOARD_USER, DASHBOARD_PASSWORD
// 필수 값이 비어 있으면 아무도 들어오지 못합니다(503).
const enc = new TextEncoder();
const SESSION_DAYS = 30;
const SESSION_SECS = SESSION_DAYS * 86400;
const REFRESH_AFTER = 86400; // 하루 지나면 만료를 다시 30일로
const HINT = '__Host-sk_hint'; // 다음 Google 로그인 때 계정 선택을 건너뛰기 위한 이메일(로그인 정보 아님)
const COOKIE = '__Host-sk_session';
const STATE = '__Host-sk_state';
async function signKey(env) {
  const pw = env.DASHBOARD_USER && env.DASHBOARD_PASSWORD ? `${env.DASHBOARD_USER}:${env.DASHBOARD_PASSWORD}` : '';
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(pw)));
  return `${env.SESSION_SECRET}:${b64url(d).slice(0, 22)}`;
}

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}
async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data))));
}
function sameStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function sameSecret(a, b) {
  const [x, y] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(String(a))), crypto.subtle.digest('SHA-256', enc.encode(String(b)))]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let d = 0;
  for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}
function cookies(request) {
  const out = {};
  for (const part of (request.headers.get('Cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}
function setCookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function safeNext(v) {
  v = String(v || '/');
  if (!v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\') || v.startsWith('/auth/')) return '/';
  return v;
}
const NAVY = '#1F2A44', GRAY = '#4A5366', LINE = '#D9DCE3', BG = '#F7F8FA';
function shell(status, inner, headers = {}) {
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>시놀 2027 직원 페이지 · 로그인</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:${BG};color:${NAVY};font-family:Pretendard,system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;font-size:16px;line-height:1.6}
main{background:#fff;border:1px solid ${LINE};border-radius:16px;padding:32px 30px;width:100%;max-width:420px;margin:24px}
h1{font-size:20px;margin:0 0 4px}p.sub{margin:0 0 22px;color:${GRAY};font-size:14px}
.btn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:52px;border-radius:10px;font-size:16px;font-weight:700;cursor:pointer;text-decoration:none;border:1px solid ${NAVY}}
.g{background:${NAVY};color:#fff}.p{background:#fff;color:${NAVY}}
.sep{display:flex;align-items:center;gap:10px;color:${GRAY};font-size:13px;margin:22px 0}.sep:before,.sep:after{content:"";flex:1;height:1px;background:${LINE}}
label{display:block;font-size:14px;font-weight:600;margin:0 0 6px}input{width:100%;min-height:48px;border:1px solid ${LINE};border-radius:10px;padding:0 14px;font-size:16px;margin:0 0 14px;color:${NAVY}}
input:focus{outline:2px solid ${NAVY};outline-offset:1px}.msg{border:2px solid ${NAVY};border-radius:10px;padding:10px 12px;font-size:14px;margin:0 0 18px}
.foot{margin:20px 0 0;color:${GRAY};font-size:13px}a{color:${NAVY}}
</style></head><body><main>${inner}</main></body></html>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', ...headers } });
}
function loginPage(status, next, msg, extra) {
  const n = esc(next);
  return shell(status, `<h1>시놀 2027 직원 페이지</h1><p class="sub">로그인 방법을 하나 고르세요.</p>
${msg ? `<div class="msg" role="alert">${esc(msg)}</div>` : ''}
<a class="btn g" href="/auth/google?next=${encodeURIComponent(next)}">Google 계정으로 로그인 (@sinor.co.kr)</a>
<div class="sep">또는</div>
<form method="post" action="/auth/password" autocomplete="on">
<input type="hidden" name="next" value="${n}">
<label for="u">공용 아이디</label><input id="u" name="username" autocomplete="username" required>
<label for="pw">공용 비밀번호</label><input id="pw" name="password" type="password" autocomplete="current-password" required>
<button class="btn p" type="submit">아이디·비밀번호로 로그인</button>
</form>
<p class="foot">한 번 로그인하면 이 기기에서는 30일 동안 다시 로그인하지 않아도 되고, 접속할 때마다 30일로 연장됩니다. 공용 기기에서는 다 본 뒤 메뉴의 로그아웃을 눌러 주세요.</p>`, extra);
}
function allowed(env, claims) {
  const email = String(claims.email || '').toLowerCase();
  if (!email || claims.email_verified !== true) return false;
  const list = String(env.ALLOWED_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (list.includes(email)) return true;
  const domain = String(env.ALLOWED_DOMAIN || '').trim().toLowerCase();
  return !!domain && email.endsWith('@' + domain) && String(claims.hd || '').toLowerCase() === domain;
}
async function sessionCookie(env) {
  const now = Math.floor(Date.now() / 1000);
  const data = b64url(enc.encode(JSON.stringify({ iat: now, exp: now + SESSION_SECS })));
  return setCookie(COOKIE, `${data}.${await hmac(await signKey(env), data)}`, SESSION_SECS);
}
async function issueSession(env, next, extraCookies = []) {
  const h = new Headers({ Location: safeNext(next), 'Cache-Control': 'no-store' });
  h.append('Set-Cookie', await sessionCookie(env));
  for (const c of extraCookies) h.append('Set-Cookie', c);
  return new Response(null, { status: 303, headers: h });
}
async function readSession(env, request) {
  const v = cookies(request)[COOKIE];
  if (!v) return null;
  const i = v.lastIndexOf('.');
  if (i < 0) return null;
  const data = v.slice(0, i), sig = v.slice(i + 1);
  if (!sameStr(sig, await hmac(await signKey(env), data))) return null;
  try {
    const s = JSON.parse(new TextDecoder().decode(b64urlDecode(data)));
    if (typeof s.exp !== 'number' || s.exp < Date.now() / 1000) return null;
    return s;
  } catch (e) { return null; }
}
async function readForm(request) {
  // 본문을 한 번만 읽어 직접 해석합니다(multipart 포함). request.formData()가 본문 형식에 따라
  // 예외를 내 400으로 막히는 일을 없애기 위한 것입니다.
  const ct = request.headers.get('Content-Type') || '';
  let raw = '';
  try { raw = await request.text(); } catch (e) { return null; }
  if (/^multipart\/form-data/i.test(ct)) {
    try {
      const src = new Response(raw, { headers: { 'Content-Type': ct } });
      const fd = await src.formData();
      const p = new URLSearchParams();
      for (const [k, v] of fd) if (typeof v === 'string') p.append(k, v);
      return p;
    } catch (e) { return null; }
  }
  try { return new URLSearchParams(raw); } catch (e) { return null; }
}
function crossSite(request, url) {
  // CSRF 방어: Sec-Fetch-Site(브라우저 표준 머리글)를 먼저 보고, 없으면 Origin을 봅니다.
  // Referrer-Policy: no-referrer인 이 사이트에서는 Chrome이 같은 사이트 폼 제출에도 Origin: null을
  // 보내므로, null은 같은 사이트 제출로 허용합니다.
  const site = (request.headers.get('Sec-Fetch-Site') || '').toLowerCase();
  if (site) return site !== 'same-origin' && site !== 'none';
  const origin = request.headers.get('Origin');
  return !!origin && origin !== 'null' && origin !== url.origin;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;
  const need = ['SESSION_SECRET'];
  if (need.some(k => !env[k]) || String(env.SESSION_SECRET).length < 32) {
    return new Response('Not configured', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  const googleOn = !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && (env.ALLOWED_DOMAIN || env.ALLOWED_EMAILS));
  const pwOn = !!(env.DASHBOARD_USER && env.DASHBOARD_PASSWORD);

  if (path === '/auth/logout') {
    return shell(200, '<h1>로그아웃했습니다</h1><p class="sub">다시 보려면 로그인하세요.</p><a class="btn g" href="/auth/login">로그인 화면으로</a>', { 'Set-Cookie': setCookie(COOKIE, '', 0) });
  }
  if (path === '/auth/login') {
    const nxt = safeNext(url.searchParams.get('next'));
    // 이미 로그인한 기기는 로그인 화면을 건너뛰고 원래 페이지로 보냅니다.
    if (await readSession(env, request)) return new Response(null, { status: 302, headers: { Location: nxt, 'Cache-Control': 'no-store' } });
    return loginPage(200, nxt, '');
  }
  if (path === '/auth/password') {
    if (request.method !== 'POST') return Response.redirect(`${url.origin}/auth/login`, 303);
    if (crossSite(request, url)) return loginPage(403, '/', '다른 사이트에서 보낸 로그인 요청입니다. 로그인 화면에서 다시 시도해 주세요.');
    const form = await readForm(request);
    if (!form) return loginPage(400, '/', '입력한 내용을 읽지 못했습니다. 로그인 화면에서 다시 시도해 주세요.');
    const nxt = safeNext(form.get('next'));
    if (!pwOn) return loginPage(503, nxt, '공용 아이디 로그인이 아직 설정되지 않았습니다.');
    const okU = await sameSecret(form.get('username') || '', env.DASHBOARD_USER);
    const okP = await sameSecret(form.get('password') || '', env.DASHBOARD_PASSWORD);
    if (!(okU && okP)) { await sleep(800); return loginPage(401, nxt, '아이디 또는 비밀번호가 맞지 않습니다.'); }
    return issueSession(env, nxt);
  }
  if (path === '/auth/google') {
    if (!googleOn) return loginPage(503, '/', 'Google 로그인이 아직 설정되지 않았습니다.');
    const nxt = safeNext(url.searchParams.get('next'));
    const state = b64url(crypto.getRandomValues(new Uint8Array(24)));
    const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: `${url.origin}/auth/callback`, response_type: 'code', scope: 'openid email', state });
    if (env.ALLOWED_DOMAIN) q.set('hd', String(env.ALLOWED_DOMAIN).trim());
    // 지난번에 쓴 계정이 있으면 계정 선택 화면 없이 그 계정으로 바로 진행합니다.
    const hint = cookies(request)[HINT];
    if (hint) { try { const e = new TextDecoder().decode(b64urlDecode(hint)); if (/^[^@\s]+@[^@\s]+$/.test(e)) q.set('login_hint', e); } catch (e) {} }
    return new Response(null, { status: 302, headers: { Location: 'https://accounts.google.com/o/oauth2/v2/auth?' + q.toString(), 'Set-Cookie': setCookie(STATE, `${state}.${b64url(enc.encode(nxt))}`, 600), 'Cache-Control': 'no-store' } });
  }
  if (path === '/auth/callback') {
    const clearState = setCookie(STATE, '', 0);
    if (!googleOn) return loginPage(503, '/', 'Google 로그인이 아직 설정되지 않았습니다.', { 'Set-Cookie': clearState });
    const state = url.searchParams.get('state') || '';
    const code = url.searchParams.get('code') || '';
    const saved = cookies(request)[STATE] || '';
    const dot = saved.indexOf('.');
    const savedState = dot > 0 ? saved.slice(0, dot) : '';
    let nxt = '/';
    try { nxt = safeNext(new TextDecoder().decode(b64urlDecode(saved.slice(dot + 1)))); } catch (e) {}
    if (!code || !savedState || !sameStr(state, savedState)) return loginPage(400, '/', '로그인을 다시 시작해 주세요.', { 'Set-Cookie': clearState });
    const tr = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: `${url.origin}/auth/callback`, grant_type: 'authorization_code' }),
    });
    if (!tr.ok) return loginPage(502, nxt, 'Google 로그인을 마치지 못했습니다. 다시 시도해 주세요.', { 'Set-Cookie': clearState });
    let claims;
    try {
      // Google 토큰 주소에서 HTTPS로 직접 받은 토큰이므로 발급자·대상·만료를 확인합니다.
      const tok = await tr.json();
      claims = JSON.parse(new TextDecoder().decode(b64urlDecode(String(tok.id_token).split('.')[1])));
    } catch (e) { return loginPage(502, nxt, 'Google 로그인을 마치지 못했습니다. 다시 시도해 주세요.', { 'Set-Cookie': clearState }); }
    const now = Date.now() / 1000;
    const issOk = claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
    if (!issOk || claims.aud !== env.GOOGLE_CLIENT_ID || !(claims.exp > now)) return loginPage(401, nxt, 'Google 로그인을 마치지 못했습니다. 다시 시도해 주세요.', { 'Set-Cookie': clearState });
    if (!allowed(env, claims)) return loginPage(403, nxt, '이 Google 계정은 볼 수 없습니다. 회사 계정이나 공용 아이디로 로그인해 주세요.', { 'Set-Cookie': clearState });
    return issueSession(env, nxt, [clearState, setCookie(HINT, b64url(enc.encode(String(claims.email).toLowerCase())), 400 * 86400)]);
  }
  if (path === '/pw' || path.startsWith('/pw/')) {
    return new Response(null, { status: 302, headers: { Location: '/', 'Cache-Control': 'no-store' } });
  }
  const sess = await readSession(env, request);
  if (!sess) {
    const target = path + (url.search || '');
    return new Response(null, { status: 302, headers: { Location: '/auth/login?next=' + encodeURIComponent(target), 'Cache-Control': 'no-store' } });
  }
  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'no-store');
  // 슬라이딩 연장: 마지막 발급 뒤 하루가 지났으면 만료를 다시 30일로 늘립니다.
  const now = Math.floor(Date.now() / 1000);
  if (typeof sess.iat !== 'number' || now - sess.iat > REFRESH_AFTER) out.headers.append('Set-Cookie', await sessionCookie(env));
  return out;
}
