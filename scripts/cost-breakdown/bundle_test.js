// 분해원가 '함께 들어온 묶음' · 원가 근거 시험 (가짜 숫자) — 2026-12-07 송희님 15
// 한 번에 들여온 3품목(롤러페인트·미끄럼방지페인트·유리블러) 물류·통관 2,725 USD 를 수량대로 나눔 → 개당 0.9083 USD
// 사용: node bundle_test.js [pourstore-cost.html]
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const file = process.argv[2] || path.join(__dirname, "..", "..", "pourstore-cost.html");
const src = fs.readFileSync(file, "utf8").match(/<script id="pcc-core">([\s\S]*?)<\/script>/)[1];
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const C = ctx.PCC;
let n = 0; const ok = (name, f) => { f(); n++; console.log("  ✓", name); };
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const B = (o = {}) => ({ name: "SHIP-TEST-1", cur: "USD", tot: 2725, basis: "qty", items: [
  { id: "i1", k: "c1", lb: "롤러페인트", q: 1000, w: 1100, amt: 1500, pct: 50 },
  { id: "i2", k: "c2", lb: "미끄럼방지페인트", q: 1000, w: 4200, amt: 4000, pct: 30 },
  { id: "i3", k: "c3", lb: "유리블러", q: 1000, w: 300, amt: 500, pct: 20 }], ...o });

console.log("■ 나누기");
ok("수량 기준: 2,725 USD ÷ 3품목 × 1,000개 = 개당 0.90833 USD (모두 같음 · 합 = 총액)", () => {
  const s = C.bundleSplit(B()); assert.ok(s.ok); s.items.forEach((x) => { near(x.sh, 1 / 3); near(x.unit, 2725 / 3000); });
  near(s.items.reduce((a, x) => a + x.amt, 0), 2725); });
ok("수량이 다르면 몫도 다름 (2,000 · 500 · 500) — 개당은 같음", () => {
  const s = C.bundleSplit(B({ items: B().items.map((x, i) => ({ ...x, q: [2000, 500, 500][i] })) }));
  near(s.items[0].sh, 2 / 3); near(s.items[0].unit, 2725 / 3000); near(s.items[1].amt, 2725 / 6); });
ok("무게 기준: 1,100 · 4,200 · 300kg → 미끄럼방지 몫 75% = 2,043.75 USD ÷ 1,000 = 2.04375", () => {
  const s = C.bundleSplit(B({ basis: "w" })); near(s.items[1].sh, 0.75); near(s.items[1].unit, 2.04375); });
ok("금액 기준: 1,500 · 4,000 · 500 → 유리블러 몫 1/12", () => { const s = C.bundleSplit(B({ basis: "amt" })); near(s.items[2].sh, 1 / 12); });
ok("직접(몫 %) 기준: 합이 100%가 아니면 ok 아님(확인 필요)", () => {
  assert.ok(C.bundleSplit(B({ basis: "pct" })).ok);
  const s = C.bundleSplit(B({ basis: "pct", items: B().items.map((x, i) => ({ ...x, pct: [50, 30, 10][i] })) })); assert.equal(s.ok, false); assert.ok(s.pctOff); });
ok("뺀 품목(off)은 나누기에서 빠짐 · 수량 0 = 개당 없음", () => {
  const s = C.bundleSplit(B({ items: B().items.map((x, i) => (i === 2 ? { ...x, off: true } : x)) })); assert.equal(s.items.length, 2); near(s.items[0].unit, 2725 / 2000);
  const z = C.bundleSplit(B({ items: B().items.map((x, i) => (i === 0 ? { ...x, q: 0 } : x)) })); assert.equal(z.items[0].unit, null); assert.equal(z.ok, false); });

console.log("■ 근거 글");
ok("묶음 근거: 총액 ÷ 품목별 수량(롤러 1,000 · …) → 이 품목 몫 33.33% = 개당 0.9083 USD", () => {
  const t = C.bundleTxt(B(), "c2"); assert.ok(t.includes("총액 2,725 USD ÷ 품목별 수량(롤러페인트 1,000 · 미끄럼방지페인트 1,000 · 유리블러 1,000)"), t); assert.ok(t.includes("33.33%") && t.includes("개당 0.9083 USD"), t); });
ok("묶음을 못 읽는 계정(부마스터) = 카드의 숫자(bq)만 — 이름·품목 없음", () => {
  const t = C.bundleTxt(null, "c2", { tot: 2725, cur: "USD", basis: "qty", sh: 1 / 3, q: 1000, n: 3 }); assert.ok(!/SHIP|롤러/.test(t)); assert.ok(t.includes("(3품목 · 수량 기준) ÷ 1,000개 = 개당 0.9083 USD"), t); });
const V = (vid, price, o = {}) => ({ vid, alias: "", price, vat: "V-", cur: "", moq: "", lead: "", qd: "견적", vu: "", memo: "", ...o });
const R = (id, kind, name, vendors) => C.syncRow({ id, kind, name, inMfg: "별도", per: "개당", usage: 1, st: "", sel: "A", vendors });
const card = { qty: 1000, fx: { USD: 1380 }, rows: [R("r1", "OEM 단가", "OEM 단가", [V("A", 1.6, { cur: "USD", alias: "H사" })]), R("r2", "라벨", "라벨", [V("A", 35, { alias: "I사" })]),
  R("r3", "수입 물류", "수입 물류비", [V("A", 2725 / 3000, { cur: "USD", alias: "J사", bid: "b1", bq: { tot: 2725, cur: "USD", basis: "qty", sh: 1 / 3, q: 1000, n: 3 } })])] };
ok("원가 근거(costBasis): 상품원가 줄 = '구성요소 · 업체 · 차수' · 물류 줄 = 묶음 글 + 환율 = 개당 1,253.5원", () => {
  const b = C.costBasis(card, { id: "c1", qrOk: true, bun: (id) => (id === "b1" ? B() : null), nm: (r, v) => ({ name: { r1: "가짜공장", r2: "가짜라벨", r3: "가짜포워더" }[r.id], qr: r.id === "r1" ? "3차 발주 2025-07-22" : "" }) });
  assert.deepEqual(b.pShort, ["OEM 단가 · 가짜공장 · 3차 발주 2025-07-22"]); assert.ok(b.p[0].endsWith("1.6 USD(×1,380원) × 1 = 개당 2,208원"), b.p[0]);
  assert.equal(b.s.length, 1); assert.ok(b.l[0].includes("묶음 'SHIP-TEST-1'") && b.l[0].endsWith("× 환율 1,380원 = 개당 1,253.5원"), b.l[0]);
  near(C.cardCalc(card).unit, 2208 + 35 + 1253.5, 1e-6); });
ok("부마스터(가칭) = 업체 가칭 · 차수 칸 없음 · 묶음 숫자만", () => {
  const b = C.costBasis(card, { id: "c1", qrOk: false, nm: (r, v) => ({ name: v.alias }) });
  assert.deepEqual(b.pShort, ["OEM 단가 · H사"]); assert.ok(!/가짜|SHIP/.test(JSON.stringify(b))); assert.ok(b.l[0].includes("(3품목 · 수량 기준)"), b.l[0]); });
ok("묶음과 단가가 달라지면(다른 곳에서 고침) '묶음과 단가가 달라요' 표시", () => {
  const c2 = { ...card, rows: card.rows.map((r) => (r.id === "r3" ? C.syncRow({ ...r, vendors: r.vendors.map((v) => ({ ...v, price: 0.95 })) }) : r)) };
  const b = C.costBasis(c2, { id: "c1", qrOk: true, bun: () => B(), nm: () => ({}) }); assert.ok(b.rows.find((x) => x.cls === "l").stale); assert.ok(b.l[0].includes("묶음과 단가가 달라요")); });
console.log(`✓ ${n}가지 모두 통과`);
