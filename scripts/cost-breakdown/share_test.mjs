// 팀원용 판매가 공유 링크 서버 함수 시험 (2026-12-02 송희님 5) — 가짜 로그인 키 · 가짜 KV · 가짜 config/access (실제 Cloudflare·Firebase 안 씀)
// 사용: node share_test.mjs
//  · 마스터만 만들기 · 팀원·부마스터는 지금 링크 받기 · 로그인 없이 보기 · 새로 만들면 옛 링크 무효 · 원가·마진·제조사 칸이 오면 거절 · 지우기 0번
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import assert from "node:assert"; import { fileURLToPath, pathToFileURL } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, "..", "..", "functions", "api", "price-share", "[[path]].js");
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pshare-")), "fn.mjs"); fs.copyFileSync(src, tmp);
const { onRequest, scanKeys, cleanSnap } = await import(pathToFileURL(tmp).href);

const PROJECT = "pourstoreproject", JWKS = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const gen = () => crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const K1 = await gen(), K9 = await gen();
const pub1 = { ...(await crypto.subtle.exportKey("jwk", K1.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
const b64u = (b) => Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
async function token(email, o = {}) {
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: "RS256", kid: "k1", typ: "JWT" }));
  const p = b64u(JSON.stringify({ iss: "https://securetoken.google.com/" + PROJECT, aud: PROJECT, sub: "u-" + email, email, email_verified: o.verified !== false, iat: now - 10, exp: now + 3600 }));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", (o.signWith || K1).privateKey, new TextEncoder().encode(h + "." + p));
  return h + "." + p + "." + b64u(new Uint8Array(sig));
}
const arr = (l) => ({ arrayValue: { values: l.map((s) => ({ stringValue: s })) } });
const ACCESS = { fields: { masterEmail: { stringValue: "owner@test.kr" }, masterEmails: arr(["m2@test.kr"]), subMasterEmails: arr(["sub@test.kr"]), mgmtEmails: arr(["mgmt@test.kr"]), teamEmails: arr(["team@test.kr"]), allowedEmails: arr(["reader@test.kr"]) } };
globalThis.fetch = async (url) => {
  url = String(url);
  if (url === JWKS) return new Response(JSON.stringify({ keys: [pub1] }), { status: 200 });
  if (url.endsWith("/documents/config/access")) return new Response(JSON.stringify(ACCESS), { status: 200 });
  throw new Error("예상 밖 fetch " + url);
};
class MemKV {
  constructor() { this.m = new Map(); this.puts = 0; this.deletes = 0; this.failPut = false; }
  async get(k, o = {}) { const v = this.m.get(k); if (v == null) return null; const t = typeof o === "string" ? o : o.type; return t === "json" ? JSON.parse(v.s) : v.s; }
  async put(k, s, o = {}) { if (this.failPut) throw new Error("KV put() limit exceeded for the day."); this.puts++; this.m.set(k, { s: String(s), md: o.metadata || null }); }
  async delete() { this.deletes++; throw new Error("지우기 없어야 함"); }
}
const KV = new MemKV();
async function call(p, { method = "GET", tok, body, bind = true } = {}) {
  const req = new Request("https://x.pour-construction-form.pages.dev/api/price-share/" + p, { method, body: body == null ? undefined : typeof body === "string" ? body : JSON.stringify(body), headers: { ...(tok ? { Authorization: "Bearer " + tok } : {}), "Content-Type": "application/json" } });
  const res = await onRequest({ request: req, env: bind ? { QUOTE_KV: KV, FIREBASE_PROJECT_ID: PROJECT } : {}, params: { path: p.split("/") } });
  let j = null; try { j = await res.json(); } catch (e) {}
  return { status: res.status, j };
}
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log("  ✓", name); };
const SNAP = () => ({ v: 1, at: "x", title: "POUR 판매가 단가표", brands: ["POUR스토어", "GROHOME"],
  channels: [{ uid: "__vbase__", code: "", name: "업체단가", vat: "ex", brands: ["POUR스토어"], kind: "vbase" }, { uid: "c13", code: "P1", name: "정가(자사몰)", vat: "inc", brands: ["POUR스토어", "GROHOME"], kind: "ch" },
    { uid: "c4", code: "P2", name: "대리점·오프라인몰", vat: "ex", brands: ["POUR스토어"], kind: "ch" }, { uid: "pcb-navi", code: "P4", name: "나비엠알오", vat: "ex", brands: ["POUR스토어"], kind: "ch" }],
  products: [{ b: ["POUR스토어"], l1: "방수", l2: "옥상방수", name: "가짜 방수제", spec: "18L", pc: "PS-001", set: false, pr: { __vbase__: 10000, c13: 20000, c4: 10400 } },
    { b: ["GROHOME"], l1: "홈데코", l2: "벽지", name: "가짜 벽지", spec: "1롤", pc: "", set: false, pr: { c13: 9900, zz: 1 } }] });

console.log("■ 연결 · 권한");
const M = await token("owner@test.kr"), M2 = await token("m2@test.kr"), SUB = await token("sub@test.kr"), TEAM = await token("team@test.kr", { verified: false }), RD = await token("reader@test.kr"), MU = await token("owner@test.kr", { verified: false });
await ok("KV 연결 전 = status ready false · 만들기는 503", async () => { assert.equal((await call("status", { bind: false })).j.ready, false); assert.equal((await call("publish", { method: "POST", tok: M, body: SNAP(), bind: false })).status, 503); });
await ok("아직 링크 없음 = { none: true }", async () => { const r = await call("link", { tok: M }); assert.equal(r.status, 200); assert.equal(r.j.none, true); });
await ok("만들기: 부마스터·팀원·열람·이메일 미인증 마스터·로그인 없음 = 막힘", async () => {
  for (const t of [SUB, TEAM, RD, MU]) assert.equal((await call("publish", { method: "POST", tok: t, body: SNAP() })).status, 403);
  assert.equal((await call("publish", { method: "POST", body: SNAP() })).status, 401); assert.equal(KV.puts, 0); });
await ok("서명 위조 토큰 = 401", async () => { const t = await token("owner@test.kr", { signWith: K9 }); assert.equal((await call("publish", { method: "POST", tok: t, body: SNAP() })).status, 401); });
console.log("■ 판매가만");
const bads = [["제품 cost", (s) => { s.products[0].cost = 3000; }], ["제품 margin", (s) => { s.products[0].margin = 0.3; }], ["제품 mfg", (s) => { s.products[0].mfg = "A사"; }],
  ["제품 sup", (s) => { s.products[0].sup = "공급처"; }], ["제품 memo", (s) => { s.products[0].memo = "메모"; }], ["제품 원가", (s) => { s.products[0]["원가"] = 1; }],
  ["채널 fee", (s) => { s.channels[1].fee = 10; }], ["맨 위 quote", (s) => { s.quote = {}; }], ["가격 칸에 글자", (s) => { s.products[0].pr.c4 = "3000(원가)"; }]];
for (const [lb, f] of bads) await ok(`거절: ${lb}`, async () => { const s = SNAP(); f(s); assert.ok(scanKeys(s).length > 0); const r = await call("publish", { method: "POST", tok: M, body: s }); assert.equal(r.status, 400, JSON.stringify(r.j)); });
await ok("거절한 뒤에도 KV 에 아무것도 안 씀", async () => assert.equal(KV.puts, 0));
await ok("cleanSnap = 정해 둔 칸만 · 채널에 없는 가격 칸(zz)은 버림", async () => { const c = cleanSnap(SNAP()); assert.deepEqual(Object.keys(c.products[1].pr), ["c13"]); assert.deepEqual(Object.keys(c.products[0]).sort(), ["b", "l1", "l2", "name", "pc", "pr", "set", "spec"]); });
console.log("■ 만들기 · 보기 · 새로 고침");
let t1;
await ok("마스터가 만들기 → 열쇠 43자 · 제품 2 · KV 쓰기 2번", async () => { const r = await call("publish", { method: "POST", tok: M, body: SNAP() }); assert.equal(r.status, 200, JSON.stringify(r.j)); t1 = r.j.token; assert.ok(/^[A-Za-z0-9_-]{43}$/.test(t1)); assert.equal(r.j.n, 2); assert.equal(KV.puts, 2); });
await ok("로그인 없이 보기 = 스냅샷 (원가·마진·제조사 칸 없음)", async () => { const r = await call("view", { method: "POST", body: { t: t1 } }); assert.equal(r.status, 200); assert.equal(r.j.products.length, 2); assert.deepEqual(scanKeys(r.j), []); assert.ok(!/cost|margin|mfg|원가|마진|제조/i.test(JSON.stringify(Object.keys(r.j)) + JSON.stringify(r.j.products.map((p) => Object.keys(p))))); });
await ok("팀원(이메일 미인증이어도)·부마스터·추가 마스터 = 지금 링크 받기 · 열람(허용목록만) = 막힘", async () => {
  for (const t of [TEAM, SUB, M2]) { const r = await call("link", { tok: t }); assert.equal(r.status, 200); assert.equal(r.j.token, t1); }
  assert.equal((await call("link", { tok: TEAM })).j.by, "", "팀원에겐 만든 사람 이메일 안 보임");
  assert.equal((await call("link", { tok: RD })).status, 403); });
await ok("틀린 열쇠 = 400 · 모양은 맞지만 다른 열쇠 = 410", async () => { assert.equal((await call("view", { method: "POST", body: { t: "abc" } })).status, 400); assert.equal((await call("view", { method: "POST", body: { t: "A".repeat(43) } })).status, 410); });
let t2;
await ok("새로 고침 → 새 열쇠 · 옛 링크 = 410 '바뀌었어요' · 새 링크 = 200", async () => { const r = await call("publish", { method: "POST", tok: M2, body: SNAP() }); t2 = r.j.token; assert.notEqual(t1, t2);
  const o = await call("view", { method: "POST", body: { t: t1 } }); assert.equal(o.status, 410); assert.ok(/바뀌었/.test(o.j.error)); assert.equal((await call("view", { method: "POST", body: { t: t2 } })).status, 200); });
await ok("옛 묶음은 지우지 않음 (KV 지우기 0번 · 묶음 2개 그대로)", async () => { assert.equal(KV.deletes, 0); assert.equal([...KV.m.keys()].filter((k) => k.startsWith("share/price/snap/")).length, 2); });
await ok("KV 하루 쓰기 한도 = 429 · 지금 링크는 그대로", async () => { KV.failPut = true; const r = await call("publish", { method: "POST", tok: M, body: SNAP() }); KV.failPut = false; assert.equal(r.status, 429); assert.equal((await call("view", { method: "POST", body: { t: t2 } })).status, 200); });
await ok("4MB 넘으면 413", async () => { const s = SNAP(); s.title = "x"; s.products = Array.from({ length: 20000 }, (_, i) => ({ b: ["POUR스토어"], l1: "가".repeat(60), l2: "나".repeat(60), name: "다".repeat(160) + i, spec: "", pc: "", set: false, pr: { c13: 1 } })); assert.equal((await call("publish", { method: "POST", tok: M, body: s })).status, 413); });
console.log(`\n✓ ${n}가지 모두 통과`);
