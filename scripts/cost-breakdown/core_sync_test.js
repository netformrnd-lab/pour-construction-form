// 분해원가 계산 코어 같음 시험 + 개당 원가 3분류(상품·부자재·물류·1회) 시험 (가짜 숫자) — 2026-12-01 상품 마스터
// pourstore-cost.html 과 pourstore-pricing-dashboard.html 은 같은 <script id="pcc-core"> 블록을 씀 (대시보드 '상품 마스터'가 같은 식으로 개당 원가를 냄)
// 한쪽만 고치면 이 시험이 실패 → 두 파일의 블록을 똑같이 맞춰 주세요
// 사용: node core_sync_test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..", "..");
const blk = (f) => { const m = fs.readFileSync(path.join(root, f), "utf8").match(/<script id="pcc-core">([\s\S]*?)<\/script>/); if (!m) throw new Error(f + ": pcc-core 블록 없음"); return m[1].trim(); };
let n = 0; const ok = (name, fn) => { fn(); n++; console.log("  ✓", name); };
console.log("■ 두 화면의 계산 코어");
const a = blk("pourstore-cost.html"), b = blk("pourstore-pricing-dashboard.html");
ok(`분해원가 = 대시보드 (${a.length.toLocaleString()}자)`, () => assert.ok(a === b, "pcc-core 블록이 다릅니다 — 두 파일을 똑같이 맞춰 주세요"));
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(a, ctx);
const C = ctx.PCC, near = (x, y) => Math.abs(x - y) < 1e-6;
console.log("■ 개당 원가 3분류");
const V = (vid, price, o = {}) => ({ vid, alias: "", price, vat: "V-", cur: "", moq: "", lead: "", qd: "견적", vu: "", memo: "", ...o });
const R = (id, kind, name, price, o = {}) => C.syncRow({ id, kind, name, inMfg: "별도", per: "개당", usage: 1, st: "", sel: "A", vendors: [V("A", price)], ...o });
const card = { qty: 1000, fx: { USD: 1400 }, rows: [
  R("r1", "내용물·충전", "원료", 1200), R("r2", "OEM 단가", "충전 공임", 1.0, { vendors: [V("A", 1.0, { cur: "USD" })] }), R("r3", "향료", "향", 50),
  R("r4", "용기", "용기", 300), R("r5", "캡", "캡", 40), R("r6", "라벨", "라벨", 30), R("r7", "단상자", "상자", 120), R("r8", "아웃박스", "박스", 2500, { usage: 0.05 }),
  R("r9", "수입 물류", "해상 운임", 300000, { per: "1회" }), R("r10", "관세", "관세", 100000, { per: "1회" }), R("r11", "1회 비용", "금형", 200000, { per: "1회" }),
  R("r12", "기타", "완제품 매입", 0), R("r13", "기타", "잡비", 10) ] };
const x = C.cardCalc(card), k = C.classSums(card, x);
ok("분류: 내용물·OEM·향료·공임·간접비 = 상품 · 용기·캡·라벨·단상자·파우치·구성품·아웃박스 = 부자재 · 그 밖 = 물류·1회", () => {
  ["내용물·충전", "OEM 단가", "향료", "공임", "간접비"].forEach((kd) => assert.equal(C.clsOf({ kind: kd }), "p"));
  ["용기", "캡", "라벨", "단상자", "파우치", "구성품", "아웃박스"].forEach((kd) => assert.equal(C.clsOf({ kind: kd }), "s"));
  ["수입 물류", "관세", "입고 이동", "1회 비용", "기타"].forEach((kd) => assert.equal(C.clsOf({ kind: kd }), "l"));
  assert.equal(C.clsOf({ kind: "기타", name: "완제품 매입" }), "p"); });
ok("상품 + 부자재 + 물류·1회 = 완제품 원가 (부가세 별도 · 개당)", () => assert.ok(near(k.p + k.s + k.l, x.unit), `${k.p}+${k.s}+${k.l} ≠ ${x.unit}`));
ok("상품 = 1,200 + 1.0 USD×1,400 + 50 = 2,650", () => assert.ok(near(k.p, 2650), String(k.p)));
ok("부자재 = 300 + 40 + 30 + 120 + 2,500×0.05(20개 입) = 615", () => assert.ok(near(k.s, 615), String(k.s)));
ok("물류·1회 = (300,000 + 100,000 + 200,000)÷1,000 + 10 = 610", () => assert.ok(near(k.l, 610), String(k.l)));
ok("요약(summaryOf)에 kc = [상품, 부자재, 물류·1회] (원 단위 둘째 자리)", () => { assert.equal(typeof C.summaryOf, "function"); const s = C.summaryOf({ id: "t", brand: "가짜", item: "가짜", spec: "1L", ...card }); assert.deepEqual([...s.kc], [2650, 615, 610]); });
console.log("■ 생산 방식 국내 ODM (2026-12-01)");
ok("ODM = 저장값 odm · 이름 '국내 ODM' · 짧게 'ODM'", () => { const m = C.METHODS.find((x) => x[0] === "odm"); assert.ok(m); assert.equal(m[1], "국내 ODM"); assert.equal(m[2], "ODM"); assert.equal(C.methodName("odm"), "국내 ODM"); });
ok("ODM 기본 줄 = ODM 단가(구분 OEM 단가 = 상품원가) · 넷폼 별도 공급 부자재 · 입고 운송", () => { const t = C.templateRows("odm", "국내"); assert.deepEqual(t.map((r) => r.name), ["ODM 단가", "넷폼 별도 공급 부자재", "입고 운송"]); assert.equal(C.clsOf(t[0]), "p"); });
ok("기존 방식 그대로 (자체생산·국내 OEM·해외 OEM·수입·완제품 매입)", () => { assert.deepEqual(C.METHODS.map((x) => x[0]), ["self", "oem", "odm", "imp", "buy"]); assert.equal(C.templateRows("oem", "국내")[0].name, "OEM 단가"); });
console.log(`\n${n}가지 통과`);
