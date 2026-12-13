// Google 로그인(전체 화면). /pw/ 경로는 공용 아이디·비밀번호 쪽(functions/pw/_middleware.js)이 맡습니다.
// 값은 모두 Cloudflare Pages 프로젝트의 암호화된 환경 변수에만 둡니다(코드·저장소에는 쓰지 않음).
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET : Google Cloud OAuth 클라이언트(웹 애플리케이션)
//   ALLOWED_DOMAIN : 허용 도메인 하나(예: 회사 도메인). 이 도메인 계정은 모두 허용
//   ALLOWED_EMAILS : 따로 허용할 주소(쉼표로 구분). 비워 둘 수 있음
//   SESSION_SECRET : 로그인 유지용 서명 키(32자 이상 임의 문자열)
// 하나라도 비어 있으면 아무도 들어오지 못합니다(503).
const enc = new TextEncoder();
const SESSION_HOURS = 12;
const COOKIE = '__Host-sk_session';
const STATE = '__Host-sk_state';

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
function page(status, title, body, extraHeaders = {}) {
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title}</title></head>` +
    `<body style="font-family:system-ui,sans-serif;background:#F7F8FA;color:#1F2A44;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0">` +
    `<main style="background:#fff;border:1px solid #D9DCE3;border-radius:14px;padding:28px 32px;max-width:420px;line-height:1.6;font-size:15px"><h1 style="font-size:18px;margin:0 0 10px">${title}</h1>${body}</main></body></html>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders } });
}
function allowed(env, claims) {
  const email = String(claims.email || '').toLowerCase();
  if (!email || claims.email_verified !== true) return false;
  const list = String(env.ALLOWED_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (list.includes(email)) return true;
  const domain = String(env.ALLOWED_DOMAIN || '').trim().toLowerCase();
  return !!domain && email.endsWith('@' + domain) && String(claims.hd || '').toLowerCase() === domain;
}
async function readSession(env, request) {
  const v = cookies(request)[COOKIE];
  if (!v) return null;
  const i = v.lastIndexOf('.');
  if (i < 0) return null;
  const data = v.slice(0, i), sig = v.slice(i + 1);
  if (!sameStr(sig, await hmac(env.SESSION_SECRET, data))) return null;
  try {
    const s = JSON.parse(new TextDecoder().decode(b64urlDecode(data)));
    if (typeof s.exp !== 'number' || s.exp < Date.now() / 1000) return null;
    return s;
  } catch (e) { return null; }
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  if (url.pathname === '/pw' || url.pathname.startsWith('/pw/')) return next();

  const need = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'SESSION_SECRET'];
  if (need.some(k => !env[k]) || String(env.SESSION_SECRET).length < 32 || !(env.ALLOWED_DOMAIN || env.ALLOWED_EMAILS)) {
    return new Response('Not configured', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  const redirectUri = `${url.origin}/auth/callback`;

  if (url.pathname === '/auth/logout') {
    return page(200, '로그아웃했습니다', '<p><a href="/" style="color:#1F2A44">다시 로그인</a></p>', { 'Set-Cookie': setCookie(COOKIE, '', 0) });
  }

  if (url.pathname === '/auth/login') {
    const state = b64url(crypto.getRandomValues(new Uint8Array(24)));
    const q = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: 'code',
      scope: 'openid email', state, prompt: 'select_account',
    });
    return new Response(null, { status: 302, headers: {
      Location: 'https://accounts.google.com/o/oauth2/v2/auth?' + q.toString(),
      'Set-Cookie': setCookie(STATE, state, 600), 'Cache-Control': 'no-store',
    } });
  }

  if (url.pathname === '/auth/callback') {
    const state = url.searchParams.get('state') || '';
    const code = url.searchParams.get('code') || '';
    const saved = cookies(request)[STATE] || '';
    const clearState = setCookie(STATE, '', 0);
    const retry = '<p><a href="/auth/login" style="color:#1F2A44">다시 로그인</a></p>';
    if (!code || !saved || !sameStr(state, saved)) return page(400, '로그인을 다시 시작해 주세요', retry, { 'Set-Cookie': clearState });
    const tr = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: 'authorization_code' }),
    });
    if (!tr.ok) return page(502, '로그인을 마치지 못했습니다', retry, { 'Set-Cookie': clearState });
    let claims;
    try {
      // 토큰을 Google 토큰 주소에서 직접(HTTPS) 받았으므로 서명 대신 발급자·대상·만료를 확인합니다.
      const tok = await tr.json();
      claims = JSON.parse(new TextDecoder().decode(b64urlDecode(String(tok.id_token).split('.')[1])));
    } catch (e) { return page(502, '로그인을 마치지 못했습니다', retry, { 'Set-Cookie': clearState }); }
    const now = Date.now() / 1000;
    const issOk = claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
    if (!issOk || claims.aud !== env.GOOGLE_CLIENT_ID || !(claims.exp > now)) {
      return page(401, '로그인을 마치지 못했습니다', retry, { 'Set-Cookie': clearState });
    }
    if (!allowed(env, claims)) {
      return page(403, '볼 수 있는 계정이 아닙니다', '<p>회사 Google 계정으로 다시 로그인해 주세요.</p><p><a href="/auth/login" style="color:#1F2A44">다른 계정으로 로그인</a></p>', { 'Set-Cookie': clearState });
    }
    const data = b64url(enc.encode(JSON.stringify({ exp: Math.floor(now) + SESSION_HOURS * 3600 })));
    const value = `${data}.${await hmac(env.SESSION_SECRET, data)}`;
    const h = new Headers({ Location: '/', 'Cache-Control': 'no-store' });
    h.append('Set-Cookie', setCookie(COOKIE, value, SESSION_HOURS * 3600));
    h.append('Set-Cookie', clearState);
    return new Response(null, { status: 302, headers: h });
  }

  if (!(await readSession(env, request))) {
    return new Response(null, { status: 302, headers: { Location: '/auth/login', 'Cache-Control': 'no-store' } });
  }
  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'no-store');
  return out;
}
