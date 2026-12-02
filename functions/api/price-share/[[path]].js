/**
 * Cloudflare Pages Function — 팀원용 판매가 공유 링크 (2026-12-02 송희님 5)
 *
 *   팀원은 가격·마진 대시보드에 로그인해서 쓰지 않음 → 마스터가 [팀원용 링크 만들기/새로 고침]을 누르면
 *   '판매가만' 담은 묶음(스냅샷)을 KV 에 올리고, 로그인 없이 긴 무작위 주소(price-share.html#t=…)로 봄
 *
 *   GET  /api/price-share/status    → { ready }                              (로그인 없이 · KV 연결 여부만)
 *   POST /api/price-share/publish   본문 = 스냅샷 JSON → { token, at, n }      (마스터 · Firebase 토큰)
 *                                   새로 만들 때마다 새 열쇠 → 옛 링크는 더 이상 안 열림(옛 묶음은 지우지 않고 그대로 · 2026-11-26 '지우지 않기')
 *   GET  /api/price-share/link      → { token, at, by, n } | { none:true }   (마스터·부마스터·팀원 · Firebase 토큰)
 *   POST /api/price-share/view      { t } → 스냅샷                           (로그인 없이 · 지금 링크의 열쇠만)
 *   ※ 이 서버에는 KV 값을 지우는 동작이 없어요
 *
 * 저장 (파일 보관과 같은 KV: 바인딩 QUOTE_KV · 네임스페이스 pourstore-pricing-files)
 *   share/price/current          { h: sha256(열쇠), t: 열쇠, at, by, n, s }
 *   share/price/snap/<sha256>    스냅샷 JSON (metadata { at, by, n, s })
 *
 * 원가·마진·제조사·공급처·매입처·메모·견적은 절대 안 들어감
 *   · 서버가 정해 둔 칸(SCHEMA)만 골라 다시 만들고, 그 밖의 칸이 하나라도 오면 거절(400 · 칸 이름 알려 줌)
 *   · 칸 이름에 원가·마진·제조·공급처·매입·메모·견적 등이 보이면 거절 (FORBID)
 * 보안
 *   · 쓰기 = 요청마다 Authorization: Bearer <Firebase ID 토큰> — 구글 공개키로 서명·프로젝트(FIREBASE_PROJECT_ID)·만료 확인 (cost-files 와 같은 방식)
 *   · 역할 = 그 사람 토큰으로 config/access 읽어 보안 규칙과 같은 식 (마스터 = 이메일 인증 + masterEmail/masterEmails · 팀원 = teamEmails)
 *   · 링크 열쇠 = 32바이트 무작위(256비트) · 주소의 # 뒤(서버 기록·다른 사이트로 안 넘어감) · KV 에는 열쇠의 SHA-256 으로 찾음
 */
const MAX_BYTES = 4 * 1024 * 1024;          // 스냅샷 4MB 까지 (제품 수천 개 × 채널 수십 개도 충분)
const CUR_KEY = 'share/price/current';
const SNAP = 'share/price/snap/';
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const ALLOWED_ORIGIN = /^https:\/\/([a-z0-9-]+\.)?pour-construction-form\.pages\.dev$/;
export const FORBID = /cost|원가|margin|마진|mfg|maker|제조|supplier|sup$|^sup|공급처|매입|vendor(?!base)|memo|메모|quote|견적|mgr|담당|ship|택배|fee|수수료|price0|pr0|secret|seckey/i;
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const VATS = ['ex', 'inc', 'zero', ''];

/* ── 응답 ── */
function cors(request) {
  const o = request.headers.get('Origin');
  return o && ALLOWED_ORIGIN.test(o)
    ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' }
    : { Vary: 'Origin' };
}
function json(request, data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...cors(request) } });
}
class HttpError extends Error { constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; } }

/* ── Firebase 로그인 확인 (functions/api/cost-files 와 같은 방식) ── */
function b64urlBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function b64urlJson(s) { return JSON.parse(new TextDecoder().decode(b64urlBytes(s))); }
let jwksCache = { at: 0, keys: [] };
async function jwks() {
  if (Date.now() - jwksCache.at < 3600e3 && jwksCache.keys.length) return jwksCache.keys;
  const r = await fetch(JWKS_URL);
  if (!r.ok) throw new HttpError(503, '로그인 확인 키를 받지 못했어요 (' + r.status + ')');
  const j = await r.json();
  jwksCache = { at: Date.now(), keys: j.keys || [] };
  return jwksCache.keys;
}
async function verifyIdToken(token, projectId) {
  const parts = (token || '').split('.');
  if (parts.length !== 3) throw new HttpError(401, '로그인 정보가 없어요');
  const [h, p, s] = parts;
  let head, pay;
  try { head = b64urlJson(h); pay = b64urlJson(p); } catch (e) { throw new HttpError(401, '로그인 정보 형식이 달라요'); }
  if (head.alg !== 'RS256') throw new HttpError(401, '로그인 정보 형식이 달라요');
  let jwk = (await jwks()).find(k => k.kid === head.kid);
  if (!jwk) { jwksCache.at = 0; jwk = (await jwks()).find(k => k.kid === head.kid); }
  if (!jwk) throw new HttpError(401, '로그인 확인 키가 맞지 않아요');
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlBytes(s), new TextEncoder().encode(h + '.' + p));
  if (!ok) throw new HttpError(401, '로그인 정보가 올바르지 않아요');
  const now = Math.floor(Date.now() / 1000);
  if (pay.aud !== projectId || pay.iss !== 'https://securetoken.google.com/' + projectId) throw new HttpError(401, '다른 앱의 로그인이에요');
  if (!pay.exp || pay.exp < now - 60) throw new HttpError(401, '로그인이 만료됐어요 · 새로고침 후 다시 해 주세요');
  if (pay.iat && pay.iat > now + 300) throw new HttpError(401, '로그인 정보 시간이 맞지 않아요');
  if (!pay.sub) throw new HttpError(401, '로그인 정보가 올바르지 않아요');
  return { uid: pay.sub, email: String(pay.email || '').toLowerCase(), verified: pay.email_verified === true };
}
function fsVal(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fsVal);
  if ('booleanValue' in v) return v.booleanValue;
  return null;
}
async function rolesOf(projectId, token, user) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/config/access`, { headers: { Authorization: 'Bearer ' + token } });
  if (r.status === 404) return new Set();
  if (!r.ok) throw new HttpError(503, '계정 권한을 확인하지 못했어요 (' + r.status + ')');
  const f = (await r.json()).fields || {};
  const lc = a => (Array.isArray(a) ? a : []).map(x => String(x || '').toLowerCase());
  const e = user.email, out = new Set();
  if (!e) return out;
  if (lc(fsVal(f.teamEmails)).includes(e)) out.add('team');               // 보안 규칙 isTeam() 과 같이 (이메일 인증 조건 없음)
  if (!user.verified) return out;                                          // 마스터·부마스터는 이메일 인증 필요
  if (e === String(fsVal(f.masterEmail) || '').toLowerCase() || lc(fsVal(f.masterEmails)).includes(e)) out.add('master');
  if (lc(fsVal(f.subMasterEmails)).includes(e)) out.add('sub');
  return out;
}
async function authed(request, env) {
  const m = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i);
  if (!m) throw new HttpError(401, '로그인 정보가 없어요');
  const projectId = env.FIREBASE_PROJECT_ID || 'pourstoreproject';
  const user = await verifyIdToken(m[1].trim(), projectId);
  user.roles = await rolesOf(projectId, m[1].trim(), user);
  return user;
}
function need(user, list, what) { if (!list.some(r => user.roles.has(r))) throw new HttpError(403, what + ' 권한이 없어요'); }

/* ── 스냅샷 검사·다시 만들기 (정해 둔 칸만) ── */
const SCHEMA = {
  top: ['v', 'at', 'brands', 'channels', 'products', 'title'],
  channel: ['uid', 'code', 'name', 'vat', 'brands', 'kind'],
  product: ['b', 'l1', 'l2', 'name', 'spec', 'pc', 'set', 'pr'],
};
/* 칸 이름 검사 — 정해 둔 칸 밖이거나 금지 글자가 보이면 그 칸 이름을 모아 돌려줌 (화면·시험이 같은 함수를 씀) */
export function scanKeys(snap) {
  const bad = new Set();
  const chk = (o, allowed, at) => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) { bad.add(at + ': 모양이 달라요'); return; }
    Object.keys(o).forEach(k => { if (!allowed.includes(k) || FORBID.test(k)) bad.add(at + '.' + k); });
  };
  chk(snap, SCHEMA.top, '스냅샷');
  (Array.isArray(snap && snap.channels) ? snap.channels : []).forEach((c, i) => chk(c, SCHEMA.channel, `채널[${i}]`));
  (Array.isArray(snap && snap.products) ? snap.products : []).forEach((p, i) => {
    chk(p, SCHEMA.product, `제품[${i}]`);   // pr 안의 열쇠 = 채널 uid (cleanSnap 이 채널 목록에 있는 uid·숫자만 남김)
    if (p && p.pr != null && (typeof p.pr !== 'object' || Array.isArray(p.pr) || Object.values(p.pr).some(v => typeof v !== 'number'))) bad.add(`제품[${i}].pr: 숫자만`);
  });
  return [...bad];
}
const str = (v, n = 120) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n);
export function cleanSnap(snap) {
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) throw new HttpError(400, '스냅샷 모양이 달라요');
  const bad = scanKeys(snap);
  if (bad.length) throw new HttpError(400, '판매가만 담을 수 있어요 — 허용되지 않은 칸: ' + bad.slice(0, 8).join(', ') + (bad.length > 8 ? ` 외 ${bad.length - 8}개` : ''), { bad: bad.slice(0, 50) });
  if (!Array.isArray(snap.channels) || !Array.isArray(snap.products)) throw new HttpError(400, '채널·제품 목록이 없어요');
  if (snap.channels.length > 200 || snap.products.length > 20000) throw new HttpError(413, '채널·제품이 너무 많아요');
  const channels = snap.channels.map(c => ({ uid: str(c.uid, 60), code: str(c.code, 12), name: str(c.name, 60), vat: VATS.includes(c.vat) ? c.vat : '',
    brands: (Array.isArray(c.brands) ? c.brands : []).map(b => str(b, 30)).filter(Boolean).slice(0, 8), kind: c.kind === 'vbase' ? 'vbase' : 'ch' }));
  const uids = new Set(channels.map(c => c.uid));
  if (uids.size !== channels.length || channels.some(c => !c.uid)) throw new HttpError(400, '채널 uid 가 비었거나 겹쳐요');
  const products = snap.products.map(p => {
    const pr = {};
    Object.entries(p.pr && typeof p.pr === 'object' ? p.pr : {}).forEach(([k, v]) => { if (uids.has(k) && typeof v === 'number' && isFinite(v) && v >= 0 && v < 1e9) pr[k] = Math.round(v); });
    return { b: (Array.isArray(p.b) ? p.b : []).map(b => str(b, 30)).filter(Boolean).slice(0, 8), l1: str(p.l1, 60), l2: str(p.l2, 60), name: str(p.name, 160), spec: str(p.spec, 80), pc: str(p.pc, 40), set: p.set === true, pr };
  });
  return { v: 1, at: new Date().toISOString(), title: str(snap.title, 80), brands: (Array.isArray(snap.brands) ? snap.brands : []).map(b => str(b, 30)).filter(Boolean).slice(0, 8), channels, products };
}

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
function newToken() { const b = new Uint8Array(32); crypto.getRandomValues(b); let s = ''; b.forEach(x => { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function kvErr(e, what) {
  const m = String((e && e.message) || e);
  if (/limit|exceed|quota|429|too many/i.test(m)) return new HttpError(429, '오늘 파일 보관 쓰기 한도(하루 1,000번)를 넘었어요 · 한국 시간 오전 9시에 다시 돼요', { limit: 'day-writes' });
  console.error('[price-share] KV ' + what + ' 실패', e);
  return new HttpError(502, `보관(KV) ${what} 실패: ${m.slice(0, 120)}`);
}
async function readCur(kv) { try { const c = await kv.get(CUR_KEY, { type: 'json' }); return c && c.h ? c : null; } catch (e) { return null; } }

async function handle(context) {
  const { request, env, params } = context;
  const route = ([].concat(params.path || []).filter(Boolean)[0]) || '', method = request.method;
  const kv = env.QUOTE_KV && typeof env.QUOTE_KV.get === 'function' && typeof env.QUOTE_KV.put === 'function' ? env.QUOTE_KV : null;
  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(request) });
  if (route === 'status' && method === 'GET') return json(request, { ok: true, ready: !!kv });
  if (!kv) return json(request, { ok: false, ready: false, error: '공유 링크 보관 준비 중이에요 (Cloudflare KV 연결 전)' }, 503);

  if (route === 'view' && method === 'POST') {             // 로그인 없이 — 지금 링크 열쇠만
    let b = {}; try { b = await request.json(); } catch (e) { throw new HttpError(400, '요청 모양이 달라요'); }
    const t = String(b.t || '');
    if (!TOKEN_RE.test(t)) throw new HttpError(400, '링크 주소가 올바르지 않아요 — 받은 주소 전체를 다시 열어 주세요');
    const cur = await readCur(kv), h = await sha(t);
    if (!cur || cur.h !== h) throw new HttpError(410, '이 링크는 바뀌었어요 — 새 링크를 받아 주세요');
    const snap = await kv.get(SNAP + h, { type: 'text' });
    if (!snap) throw new HttpError(404, '단가표를 찾지 못했어요 — 마스터에게 링크를 새로 만들어 달라고 해 주세요');
    return new Response(snap, { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...cors(request) } });
  }

  const user = await authed(request, env);
  if (route === 'link' && method === 'GET') {
    need(user, ['master', 'sub', 'team'], '팀원용 링크 보기');
    const cur = await readCur(kv);
    if (!cur) return json(request, { ok: true, none: true });
    return json(request, { ok: true, token: cur.t, at: cur.at, by: user.roles.has('master') ? cur.by : '', n: cur.n });
  }
  if (route === 'publish' && method === 'POST') {
    need(user, ['master'], '팀원용 링크 만들기');
    const len = Number(request.headers.get('Content-Length') || 0);
    if (len > MAX_BYTES) throw new HttpError(413, '단가표가 너무 커요 (4MB까지)');
    const txt = await request.text();
    if (txt.length > MAX_BYTES) throw new HttpError(413, '단가표가 너무 커요 (4MB까지)');
    let raw; try { raw = JSON.parse(txt); } catch (e) { throw new HttpError(400, '단가표 모양(JSON)이 달라요'); }
    const snap = cleanSnap(raw), body = JSON.stringify(snap);
    const t = newToken(), h = await sha(t), at = snap.at, n = snap.products.length;
    try { await kv.put(SNAP + h, body, { metadata: { at, by: user.email.slice(0, 80), n, s: body.length } }); } catch (e) { throw kvErr(e, '단가표 쓰기'); }
    try { await kv.put(CUR_KEY, JSON.stringify({ h, t, at, by: user.email.slice(0, 80), n, s: body.length })); } catch (e) { throw kvErr(e, '링크 바꾸기'); }
    console.log(`[price-share] 새 링크 · 제품 ${n}개 · 채널 ${snap.channels.length}개 · ${body.length}B · ${user.email}`);
    return json(request, { ok: true, token: t, at, n, channels: snap.channels.length, size: body.length });
  }
  throw new HttpError(404, '없는 주소예요');
}

export async function onRequest(context) {
  try { return await handle(context); }
  catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (!(e instanceof HttpError) || status === 500) console.error('[price-share] 오류', e);
    return json(context.request, { ok: false, error: e.message || String(e), ...((e && e.extra) || {}) }, status);
  }
}
