// 공용 아이디·비밀번호 경로(/pw/). 값은 Cloudflare Pages 프로젝트의 암호화된 환경 변수에만 둡니다.
//   DASHBOARD_USER, DASHBOARD_PASSWORD  (코드·저장소에는 쓰지 않음)
// 값이 비어 있으면 아무도 들어오지 못합니다(기본 비밀번호 없음).
const enc = new TextEncoder();

async function same(a, b) {
  const [x, y] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let d = 0;
  for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}

function deny(msg) {
  return new Response(msg, {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="sinor-kpi-2027", charset="UTF-8"', 'Cache-Control': 'no-store' },
  });
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const user = env.DASHBOARD_USER, pass = env.DASHBOARD_PASSWORD;
  if (!user || !pass) return new Response('Not configured', { status: 503 });
  const h = request.headers.get('Authorization') || '';
  if (!h.startsWith('Basic ')) return deny('Login required');
  let decoded = '';
  try { decoded = new TextDecoder().decode(Uint8Array.from(atob(h.slice(6)), c => c.charCodeAt(0))); } catch (e) { return deny('Login required'); }
  const i = decoded.indexOf(':');
  if (i < 0) return deny('Login required');
  const ok = (await same(decoded.slice(0, i), user)) & (await same(decoded.slice(i + 1), pass));
  if (!ok) return deny('Login required');
  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'no-store');
  return out;
}
