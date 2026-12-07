// 매입 방식 · 포함된 것 · 한 줄 요약 시험 (가짜 숫자) — 2026-12-07 송희님 18+
// "롤러페인트는 마스킹테이프·설명서·단상자를 쪼개서 단가 받았나, 합쳐진 거로 받아서 매입했나? 표시 필요 · 씰맥스프로는 각각"
// 확인: ① 매입 방식 = inMfg 그대로(별도 = 따로 매입 · 포함 = 본품 단가에 포함 · 빈칸 = 확인 필요) ② 원가 숫자 변화 0
//       ③ 한 줄 요약 = 본품 + 따로 산 것 + 물류·1회 = 완제품 원가(지금 3분류 합 그대로) ④ 포함된 것 = 본품 includes + '포함' 줄 이름
// 사용: node buyway_test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..", "..");
const blk = (f) => fs.readFileSync(path.join(root, f), "utf8").match(/<script id="pcc-core">([\s\S]*?)<\/script>/)[1];
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(blk("pourstore-cost.html"), ctx);
const C = ctx.PCC, near = (x, y) => Math.abs(x - y) < 1e-6;
let n = 0; const ok = (name, fn) => { fn(); n++; console.log("  ✓", name); };
const V = (vid, price, o = {}) => ({ vid, alias: "", price, vat: "V-", cur: "", moq: "", lead: "", qd: "견적", vu: "", memo: "", ...o });
const R = (id, kind, name, price, o = {}) => C.syncRow({ id, kind, name, inMfg: "별도", per: "개당", usage: 1, st: "", sel: "A", vendors: [V("A", price)], ...o });
// 가짜 '롤러페인트' — 본품(1.6 USD) 안에 라벨·롤러 커버 포함 · 단상자·마스킹테이프는 따로 · 설명서는 아직 모름
const roller = { qty: 1000, fx: { USD: 1380 }, rows: [
  R("r1", "OEM 단가", "롤러페인트 본품", 1.6, { vendors: [V("A", 1.6, { cur: "USD" })], includes: ["라벨", "롤러 커버"] }),
  R("r2", "라벨", "라벨", 35, { inMfg: "포함" }),
  R("r3", "단상자", "단상자", 120),
  R("r4", "구성품", "마스킹테이프", 60),
  R("r5", "구성품", "설명서", 15, { inMfg: "" }),
  R("r6", "수입 물류", "수입 물류비", 300000, { per: "1회" }),
] };
// 가짜 '씰맥스프로' — 다 따로
const seal = { qty: 500, rows: [R("s1", "내용물·충전", "씰맥스 본품", 2000), R("s2", "용기", "용기", 300), R("s3", "라벨", "라벨", 40), R("s4", "단상자", "단상자", 150)] };

console.log("■ 매입 방식");
ok("별도 = 따로 매입 · 포함 = 본품 단가에 포함 · 빈칸 = 확인 필요", () => {
  assert.equal(C.buyWay({ inMfg: "별도" }), "sep"); assert.equal(C.buyWay({ inMfg: "포함" }), "inc"); assert.equal(C.buyWay({ inMfg: "" }), "chk"); assert.equal(C.buyWay({}), "chk");
  assert.equal(C.BUY_LB.sep, "따로 매입"); assert.equal(C.BUY_LB.inc, "본품 단가에 포함"); assert.equal(C.BUY_LB.chk, "확인 필요"); });
ok("엑셀 글자도 읽음: '따로 매입' → 별도 · '본품 단가에 포함' → 포함 · 예전 '별도'·'포함' 그대로", () => {
  assert.equal(C.inMfgOf("따로 매입"), "별도"); assert.equal(C.inMfgOf("본품 단가에 포함"), "포함"); assert.equal(C.inMfgOf("별도"), "별도"); assert.equal(C.inMfgOf("포함"), "포함"); assert.equal(C.inMfgOf("확인 필요"), ""); assert.equal(C.inMfgOf(""), ""); assert.equal(C.inMfgOf("본품"), ""); });
ok("본품 줄 = OEM 단가·내용물·충전·완제품 매입 (부자재·물류는 아님)", () => {
  assert.ok(C.isMain({ kind: "OEM 단가", name: "ODM 단가" })); assert.ok(C.isMain({ kind: "내용물·충전" })); assert.ok(C.isMain({ kind: "기타", name: "완제품 매입" }));
  assert.ok(!C.isMain({ kind: "라벨" })); assert.ok(!C.isMain({ kind: "기타", name: "넷폼 별도 공급 부자재" })); assert.ok(!C.isMain({ kind: "향료" })); });
ok("포함된 것 글자 목록: '라벨 · 단상자, 설명서' → 3개 · 같은 것 한 번 · 빈칸 없음", () => {
  assert.deepEqual([...C.incList("라벨 · 단상자, 설명서")], ["라벨", "단상자", "설명서"]); assert.deepEqual([...C.incList(["라벨", " 라벨 ", ""])], ["라벨"]); assert.deepEqual([...C.incList("")], []); });

console.log("■ 원가 숫자 변화 0");
ok("includes 를 넣어도 완제품 원가 같음 (계산은 inMfg 만 봄)", () => {
  const a = C.cardCalc(roller).unit, b = C.cardCalc({ ...roller, rows: roller.rows.map((r) => { const { includes, ...o } = r; return o; }) }).unit; assert.ok(near(a, b), a + " ≠ " + b); });
ok("롤러페인트 = 1.6×1,380 + 0(라벨 포함) + 120 + 60 + 15 + 300,000÷1,000 = 2,703", () => assert.ok(near(C.cardCalc(roller).unit, 1.6 * 1380 + 120 + 60 + 15 + 300), String(C.cardCalc(roller).unit)));

console.log("■ 한 줄 요약 (본품 + 따로 산 것 + 물류·1회)");
const b = C.buySplit(roller), k = C.classSums(roller);
ok("세 숫자 = 지금 3분류 그대로 · 합 = 완제품 원가", () => { assert.ok(near(b.main, k.p) && near(b.sep, k.s) && near(b.logi, k.l)); assert.ok(near(b.main + b.sep + b.logi, b.unit)); });
ok("본품 2,208 (라벨·롤러 커버 포함) — 따로 줄이 없는 롤러 커버도 나옴", () => { assert.ok(near(b.main, 2208)); assert.deepEqual([...b.inc], ["라벨", "롤러 커버"]); });
ok("따로 산 것 195 (단상자·마스킹테이프·설명서) · 확인 필요 = 설명서", () => { assert.ok(near(b.sep, 195)); assert.deepEqual([...b.sepNames], ["단상자", "마스킹테이프", "설명서"]); assert.deepEqual([...b.chk], ["설명서"]); });
ok("물류·1회 300", () => assert.ok(near(b.logi, 300)));
const s2 = C.buySplit(seal);
ok("씰맥스프로(다 따로) = 포함된 것 없음 · 따로 산 것 = 용기·라벨·단상자", () => { assert.deepEqual([...s2.inc], []); assert.deepEqual([...s2.sepNames], ["용기", "라벨", "단상자"]); assert.ok(near(s2.main + s2.sep + s2.logi, C.cardCalc(seal).unit)); });
ok("본품 줄에 '포함'으로 표시된 줄 이름도 포함된 것에 (본품 includes 와 겹치면 한 번)", () => {
  const c = { qty: 100, rows: [R("a", "OEM 단가", "본품", 1000, { includes: "단상자" }), R("b", "단상자", "단상자", 100, { inMfg: "포함" }), R("c", "라벨", "라벨", 30, { inMfg: "포함" })] };
  assert.deepEqual([...C.buySplit(c).inc], ["단상자", "라벨"]); });
ok("'넷폼 별도 공급 부자재'(구분 기타) = 띠에선 따로 산 것 · 3분류(물류·1회)·완제품 원가는 그대로", () => {
  const c = { qty: 1000, rows: [R("a", "OEM 단가", "ODM 단가", 3000), R("b", "기타", "넷폼 별도 공급 부자재", 300), R("c", "입고 이동", "입고 운송", 200000, { per: "1회" }), R("d", "기타", "잡비", 10)] };
  const k = C.classSums(c), s = C.buySplit(c), u = C.cardCalc(c).unit;
  assert.ok(near(k.l, 300 + 200 + 10), "3분류 물류·1회 그대로 " + k.l); assert.ok(near(u, 3510));
  assert.ok(near(s.main, 3000) && near(s.sep, 300) && near(s.logi, 210), `${s.main}/${s.sep}/${s.logi}`); assert.ok(near(s.main + s.sep + s.logi, u));
  assert.deepEqual([...s.sepNames], ["넷폼 별도 공급 부자재"]); assert.ok(C.sepLike({ kind: "기타", name: "넷폼 별도 공급 부자재" })); assert.ok(!C.sepLike({ kind: "기타", name: "잡비" })); assert.ok(!C.sepLike({ kind: "수입 물류", name: "부자재 운송" })); });
ok("빈 카드도 멈추지 않음", () => { const e = C.buySplit({ rows: [] }); assert.equal(e.unit, 0); assert.deepEqual([...e.inc], []); });
console.log(`\n${n}가지 통과`);
