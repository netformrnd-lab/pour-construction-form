// 2A) 상품명·규격이 바뀌어도 기록이 안 끊기는지 — 가격·마진 대시보드의 '고유번호 · 이전 이름' 블록을 그대로 떼어 와서 가짜 제품으로 시험 (2026-12-10)
// 사용: node scripts/cost-breakdown/rename_test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const html = fs.readFileSync(path.join(__dirname, "../../pourstore-pricing-dashboard.html"), "utf8");
const a = html.indexOf("/* ══ 2A) 제품 고유번호"), b = html.indexOf("let PDEL={};");
if (a < 0 || b < a) throw new Error("2A 블록을 못 찾음");
const BLOCK = html.slice(a, b);
let n = 0; const T = []; const ok = (name, fn) => T.push([name, fn]);

function world() {
  const writes = [];
  const fakeDb = { collection: (c) => ({ doc: (d) => ({ set: async (o, opt) => { writes.push({ c, d, o, opt }); }, get: async () => ({ exists: false }) }) }) };
  const ctx = { console: { log() {}, warn() {} }, P: [], PNAME_GEN: 0, TEAM_MODE: false, curUser: { email: "tester@x" }, db: fakeDb, writes,
    firebase: { firestore: { FieldValue: { arrayUnion: (...x) => ({ __union: x }) } } }, PSTATUS: {}, PEOL: {}, LPLAN: {}, PRPLAN: {}, PN: { map: {}, loaded: false },
    pKey: (p) => `${p.cat}|${p.name}|${p.spec}`, pcodeOf: (p) => p.code || "", JSON, Object, Set, Map, Array, String, Date, Promise };
  ctx.prodIndexReset = () => { ctx.PNAME_GEN++; };
  ctx.pnKey = (p) => (ctx.pcodeOf(p) || "").trim() || ctx.pKey(p);
  vm.createContext(ctx);
  vm.runInContext(BLOCK + "\n;globalThis.__api={pidOf,pidKey,pkIdx,pgetK,pget,pByKey,keyNow,prevKeysOf,prevNameIdx,pmvSet,pmvView,pmvSaveWhole,pmvPut,setPrev:(m)=>{PPREV=m;PPREV_GEN++;},PMV};", ctx);
  return ctx;
}

console.log("2A) 이름·규격이 바뀌어도 안 끊기게 — 가짜 제품");
// 가짜 제품: 기본 제품 A(서버 원래 이름 '옥상A 1L' → 지금 '옥상A 새이름 1.2L') · 등록 제품 B(이전 이름 기록 '보수B 1kg') · C(지금 A 의 옛 이름을 씀) · D1·D2(같은 이전 이름 '공통옛 1kg')
const KA = "방수|옥상A|1L", KA2 = "방수|옥상A 새이름|1.2L", KB = "보수|보수B|1kg", KB2 = "보수|보수B 플러스|1.2kg", KX = "보수|공통옛|1kg";
function setup(withC) {
  const w = world(), A = { cat: "방수", name: "옥상A 새이름", spec: "1.2L", origName: "옥상A", origSpec: "1L" }, B = { cat: "보수", name: "보수B 플러스", spec: "1.2kg", docId: "b1" };
  const D1 = { cat: "보수", name: "하나", spec: "1kg", docId: "d1" }, D2 = { cat: "보수", name: "둘", spec: "1kg", docId: "d2" }, C = { cat: "방수", name: "옥상A", spec: "1L", docId: "c1" };
  w.P = [A, B, D1, D2, ...(withC ? [C] : [])];
  const api = w.__api;
  api.setPrev({ ["o:" + KA]: [{ k: KA, at: "2026-12-01T00:00:00.000Z" }], "a:b1": [{ k: KB, at: "2026-12-02T00:00:00.000Z" }],
    "a:d1": [{ k: KX, at: "2026-10-01T00:00:00.000Z" }], "a:d2": [{ k: KX, at: "2026-10-15T00:00:00.000Z" }] });
  return { w, api, A, B, C, D1, D2 };
}
ok("고유번호: 기본 제품 = 서버 원래 이름 · 등록 제품 = 문서 id (이름을 바꿔도 그대로)", () => {
  const { api, A, B } = setup(); assert.equal(api.pidOf(A), "o:" + KA); assert.equal(api.pidOf(B), "a:b1"); });
ok("이전 이름 칸 값 → 지금 제품 (판매 상태 '단종'이 이름을 바꿔도 그대로)", () => {
  const { api, A, B } = setup(); const m = { [KA]: "단종", [KB]: "출시준비" };
  assert.equal(api.pget(m, A), "단종"); assert.equal(api.pget(m, B), "출시준비"); });
ok("고유번호 칸이 먼저 → 지금 이름 칸 → 이전 이름 칸", () => {
  const { api, B } = setup(); assert.equal(api.pget({ "#a:b1": "출시", [KB2]: "단종", [KB]: "출시준비" }, B), "출시");
  assert.equal(api.pget({ [KB2]: "단종", [KB]: "출시준비" }, B), "단종"); });
ok("옛 이름을 새 제품 C 가 씀: 떠난 A 가 고유번호 칸으로 옮겨 갔으면 그 옛 칸 값은 C 에 안 붙음 · A 는 그대로", () => {
  const { api, A, C } = setup(true); const m = { [KA]: "단종", ["#o:" + KA]: "단종" };
  assert.equal(api.pget(m, C), undefined); assert.equal(api.pget(m, A), "단종"); });
ok("같은 이전 이름을 가진 두 제품(D1·D2): 시각 없는 값(상태 칸)은 어느 쪽에도 안 붙음", () => {
  const { api, D1, D2 } = setup(); const m = { [KX]: "단종" }; assert.equal(api.pget(m, D1), undefined); assert.equal(api.pget(m, D2), undefined); });
ok("기록 시각으로 그때 그 이름이던 제품 (D1 이 10/01 에 · D2 가 10/15 에 떠남)", () => {
  const { api, D1, D2 } = setup();
  assert.equal(api.pByKey(KX, null, "2026-09-20T01:00:00Z"), D1); assert.equal(api.pByKey(KX, null, "2026-10-05"), D2);
  assert.equal(api.pByKey(KX, null, "2026-11-01"), null); assert.equal(api.pByKey(KX), null); });
ok("옛 이름 판매·CS: 이름을 바꾸기 전 날짜 = A · 그 뒤(새 제품 C 가 그 이름) = C", () => {
  const { api, A, C } = setup(true); assert.equal(api.keyNow(KA, null, "2026-11-20"), KA2); assert.equal(api.keyNow(KA, null, "2026-12-05"), "방수|옥상A|1L");
  assert.equal(api.pByKey(KA, null, "2026-12-05"), C); assert.equal(api.pByKey(KA, null, "2026-11-20"), A); });
ok("pid 가 적힌 기록 = 이름과 상관없이 그 제품", () => {
  const { api, B } = setup(true); assert.equal(api.pByKey("아무 이름", "a:b1"), B); assert.equal(api.keyNow(KA, "a:b1"), KB2); });
ok("이전 이름 목록: 지금 다른 제품 이름이거나 두 제품에 겹치면 '쓸 수 있는 이전 이름'에서 뺌", () => {
  const { api, A, B, D1 } = setup(true); assert.deepEqual(api.prevKeysOf(A), []); assert.deepEqual(api.prevKeysOf(A, true), [KA]);
  assert.deepEqual(api.prevKeysOf(B), [KB]); assert.deepEqual(api.prevKeysOf(D1), []); });
ok("이름 글자 찾기(판매 엑셀·CRM·3PL): 이전 이름은 한 제품에만 있을 때만 · 공통 옛 이름은 안 붙음", () => {
  const { api } = setup(); const norm = (x) => String(x).replace(/\s+/g, "").toLowerCase(), idx = api.prevNameIdx(norm);
  assert.equal(idx[norm("보수B")], KB2); assert.equal(idx[norm("보수B1kg")], KB2); assert.equal(idx[norm("공통옛")], undefined); assert.equal(idx[norm("옥상A")], KA2); });
ok("통째 저장(상태·단종): 바뀐 제품만 고유번호 칸 + 지금 이름 칸 · 옛 이름 칸은 그대로", async () => {
  const { w, api, B } = setup(); api.pmvSet("status", { [KB]: "출시준비", "기타|딴제품|-": "단종" }); const v = api.pmvView("status");
  assert.equal(v[KB2], "출시준비"); v[KB2] = "출시"; await api.pmvSaveWhole("status", v);
  const o = w.writes.pop().o.map; assert.equal(o["#a:b1"], "출시"); assert.equal(o[KB2], "출시"); assert.equal(o[KB], "출시준비"); assert.equal(o["기타|딴제품|-"], "단종"); });
ok("상태를 기본으로 되돌림: 이름 칸은 비우고 고유번호 칸 = 비었음 표시 → 옛 이름 값으로 안 돌아감", async () => {
  const { w, api } = setup(); api.pmvSet("status", { [KB]: "출시준비" }); const v = api.pmvView("status"); delete v[KB2]; await api.pmvSaveWhole("status", v);
  const o = w.writes.pop().o.map; assert.equal(o["#a:b1"], null); assert.equal(o[KB], "출시준비"); api.pmvSet("status", o); assert.equal(api.pmvView("status")[KB2], undefined); });
ok("못 불러온 저장소는 통째 저장을 막음(덮어쓰기 방지)", async () => {
  const { api } = setup(); await assert.rejects(() => api.pmvSaveWhole("eol", {})); });
ok("한 제품 저장(출시 검토·프로모션·메모) = {이름 칸, 고유번호 칸}", () => {
  const { api, B } = setup(); api.pmvSet("launch", {}); const o = api.pmvPut("launch", KB2, { memo: "x" }, B); assert.deepEqual(Object.keys(o).sort(), ["#a:b1", KB2].sort()); });
(async () => { for (const [name, fn] of T) { await fn(); n++; console.log("  ✓ " + name); } console.log(`2A) 시험 ${n}개 통과`); })().catch((e) => { console.error("✗", e); process.exit(1); });
