// 상품 마스터 엑셀 ③ '품목별 차수 원가' (2026-12-08 송희님 21 · 22 공급사·거래조건·품질 이슈) — 가짜 숫자
//  한 줄 = 품목 × 차수 · 숫자 = poLines(poCalc·classSums 그대로) · 차수 없으면 '지금 기준' 1줄 · 구매일·같이 산 품목·물류 서류 = logiOf·bundleMates (모르면 빈칸)
// 사용: node sheet3_test.js [pourstore-cost.html]
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const file = process.argv[2] || path.join(__dirname, "..", "..", "pourstore-cost.html");
const src = fs.readFileSync(file, "utf8").match(/<script id="pcc-core">([\s\S]*?)<\/script>/)[1];
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const C = ctx.PCC, J = (x) => JSON.parse(JSON.stringify(x)), eq = (a, b) => assert.deepStrictEqual(J(a), b);
const near = (a, b, e = 1e-6) => assert.ok(a != null && Math.abs(a - b) < e, `${a} ≠ ${b}`);
let n = 0; const ok = (name, f) => { f(); n++; console.log("  ✓", name); };
const V = (vid, price, o = {}) => ({ vid, alias: "", price, vat: "V-", cur: "", moq: "", lead: "", qd: "", vu: "", memo: "", ...o });
const R = (id, kind, name, vs, o = {}) => C.syncRow({ id, kind, name, inMfg: "별도", per: "개당", usage: 1, st: "", sel: "A", vendors: vs, ...o });
// 가짜 카드: 미끄럼방지 페인트 투명 300g · 1,000개 · 완제품 매입 1,800 + 라벨 40 + 단상자 120 + 수입 물류 200 = 2,160
const card = () => ({ id: "fk1", brand: "POUR스토어", item: "미끄럼방지 페인트 투명", spec: "300g", qty: 1000, rows: [
  R("r1", "OEM 단가", "OEM 단가", [V("A", 1800)], { includes: ["붓"] }), R("r2", "라벨", "라벨", [V("A", 40)]), R("r3", "단상자", "단상자", [V("A", 120)]),
  R("r4", "수입 물류", "수입 물류비 (묶음)", [V("A", 200, { bid: "b1", qd: "2025-07-20 견적" })]), R("r5", "용기", "캡", [V("A", 30)], { inMfg: "포함" })] });
const PO = [
  { id: "p3", name: "3차", st: "plan", qty: 5000, price: "", sup: "가짜공장B", terms: "FOB", qi: "" },
  { id: "p1", name: "1차", st: "done", date: "2025-07-22", qty: 1000, price: 1800, logi: 200, sup: "가짜공장A", terms: "EXW (가짜 표기 CIF)", qi: "점도 높음\n교환 30개", ev: "미끄럼/1차 운송 청구서.pdf | 미끄럼/1차 발주서.pdf" },
  { id: "p2", name: "2차", st: "done", date: "2025-11-03", qty: 3000, price: 1700, logi: 150, once: 600000, incSub: false, sup: "가짜공장A", terms: "DAP" },
  { id: "px", name: "4차", st: "plan", qty: 1, price: 1, hidden: "2026-12-01T00:00:00Z" } ];

console.log("■ 줄 = 품목 × 차수 (숨긴 차수 빼고 1차·2차… 순)");
ok("차수 없음 = '지금 기준' 1줄 · 숫자 = 3분류 합 그대로", () => { const c = card(), L = C.poLines(c, []), k = C.classSums(c);
  assert.equal(L.length, 1); assert.ok(L[0].base); near(L[0].buy, k.p); near(L[0].sub, k.s); near(L[0].logi, k.l); near(L[0].unit, C.cardCalc(c).unit); eq([L[0].sup, L[0].terms, L[0].qi], ["", "", ""]); });
ok("차수 3개 = 1차 → 2차 → 3차 · 숨긴 4차 빠짐", () => eq(C.poLines(card(), PO).map((l) => l.name), ["1차", "2차", "3차"]));
ok("숫자 = poCalc 그대로 (매입가 = buy · 물류비 = 개당 물류비 + 1회 ÷ 수량 · 완제품가 = unit)", () => { const c = card(), L = C.poLines(c, PO);
  [PO[1], PO[2]].forEach((p, i) => { const r = C.poCalc(c, p); near(L[i].buy, r.buy); near(L[i].logi, r.logi + r.oncePer); near(L[i].unit, r.unit); });
  near(L[1].logi, 150 + 200); });
ok("부자재 = 줄마다 이름·금액 · 합 = poCalc sub", () => { const c = card(), L = C.poLines(c, PO); eq(L[0].subs.map((y) => y.name), ["라벨", "단상자"]); near(L[0].subs.reduce((a, y) => a + y.amt, 0), C.poCalc(c, PO[1]).sub);
  assert.equal(C.subsTxt(L[0].subs), "라벨 40원, 단상자 120원"); });
ok("'지금 카드 부자재 포함' 아님(2차) = 부자재 빈칸 · 매입에 포함된 것에 부자재 이름", () => { const L = C.poLines(card(), PO); eq(L[1].subs, []); assert.equal(L[1].sub, null); assert.ok(L[1].inc.includes("라벨") && L[1].inc.includes("단상자")); });
ok("매입에 포함된 것 = 본품 '포함된 것' + '본품 단가에 포함' 줄", () => { const L = C.poLines(card(), PO); assert.ok(L[0].inc.includes("붓")); assert.ok(L[0].inc.includes("캡")); });
ok("공급사·거래조건·품질 이슈 = 차수 글 그대로 (22)", () => { const L = C.poLines(card(), PO); eq([L[0].sup, L[0].terms, L[0].qi], ["가짜공장A", "EXW (가짜 표기 CIF)", "점도 높음\n교환 30개"]); eq([L[2].sup, L[2].terms], ["가짜공장B", "FOB"]); });
ok("매입단가 모르는 차수 = 완제품가 없음 · '단가 미입력' (0원 아님)", () => { const L = C.poLines(card(), PO); assert.equal(L[2].unit, null); assert.equal(L[2].buy, null); assert.equal(C.poNeedS(L[2].need), "단가 미입력"); });
ok("카드 생산 수량이 비면 '지금 기준' = 수량 필요", () => { const c = { ...card(), qty: "" }, L = C.poLines(c, []); assert.equal(L[0].unit, null); assert.equal(C.poNeedS(L[0].need), "수량 필요"); });
ok("poLines 뒤에도 카드 그대로", () => { const c = card(), b = JSON.stringify(c); C.poLines(c, PO); assert.equal(JSON.stringify(c), b); });

ok("차수 부자재 금액(22-3) = '부자재 내역 (합 n원)' · 카드 부자재 줄은 안 끼움 · 0 = 없음", () => {
  const P2 = [{ ...PO[1], subAmt: 404, subTxt: "한글 스티커 97원 · 헤라 307원 (가짜)" }, { ...PO[2], subAmt: 0 }, { ...PO[1], id: "p9", name: "9차", subAmt: 50 }], c = card(), L = C.poLines(c, P2);
  eq(L[0].subs, []); near(L[0].sub, 404); assert.equal(C.poSubTxt(L[0]), "한글 스티커 97원 · 헤라 307원 (가짜) (합 404원)"); near(L[0].unit, 1800 + 404 + 200);
  assert.ok(!L[1].inc.includes("라벨")); near(L[1].sub, 0); assert.equal(C.poSubTxt(L[1]), "없음"); assert.equal(C.poSubTxt(L[2]), "50원");
  assert.equal(C.poSubTxt(C.poLines(c, PO)[0]), C.subsTxt(C.poLines(c, PO)[0].subs)); });

console.log("■ 구매일 · 같이 산 품목 · 물류 서류 (모르면 빈칸)");
const c2 = { id: "fk2", brand: "GROHOME", item: "그로홈 롤러 페인트", spec: "1L", rows: [R("r1", "수입 물류", "수입 물류비 (묶음)", [V("A", 200, { bid: "b1" })])] };
const c3 = { id: "fk3", brand: "GROHOME", item: "유리블러", spec: "100ml", rows: [R("r1", "수입 물류", "수입 물류비 (묶음)", [V("A", 100, { bid: "b1" })])] };
const B = { b1: { dt: "2025-07-22", items: [{ k: "fk1" }, { k: "fk2" }, { k: "fk3" }, { lb: "가짜 붓 세트" }, { k: "fk9", off: true }] }, b2: { dt: "2025-11-03", items: [{ k: "fk1" }, { k: "fk3" }], hidden: "" } };
ok("같이 산 품목 = 날짜가 같은 묶음의 다른 품목 (브랜드 앞말 빼기 · 직접 적은 이름 · 뺀 품목 빼기)", () => {
  assert.equal(C.matesTxt(card(), C.bundleMates("fk1", B, [card(), c2, c3], { dt: "2025-07-22" })), "롤러 페인트·유리블러·가짜 붓 세트 (3종)");
  assert.equal(C.matesTxt(card(), C.bundleMates("fk1", B, [card(), c2, c3], { dt: "2025-11-03" })), "유리블러 (1종)");
  assert.equal(C.matesTxt(card(), C.bundleMates("fk1", B, [card(), c2, c3], { dt: "2024-01-01" })), ""); });
ok("지금 기준 구매일 = 물류 줄 묶음 날짜 · 물류 서류 = 물류 줄 근거 중 청구서·BL", () => {
  const ev = { rows: [{ rid: "r4", items: [{ t: "path", name: "가짜 견적.pdf", href: "file:///a" }, { t: "path", name: "BL_FAKE0001.pdf", href: "file:///b" }] }] };
  const g = C.logiOf(card(), null, B, [card(), c2, c3], ev); eq({ date: g.date, withN: g.withN, docName: g.docName }, { date: "2025-07-22", withN: "롤러 페인트·유리블러·가짜 붓 세트 (3종)", docName: "BL_FAKE0001" }); });
ok("묶음을 못 읽으면 = 물류 줄 견적일 · 서류 없음", () => { const g = C.logiOf(card(), null, {}, [card()], null); eq({ date: g.date, docName: g.docName }, { date: "2025-07-20", docName: "" }); });
ok("차수 물류 서류 = 그 차수 근거 경로 중 청구서 (단어 속 bl 은 아님)", () => {
  const it = Array.from(C.poEvid({ ev: PO[1].ev }, { pc: "D:\\근거\\" })).filter((y) => !y.dir && C.LOGI_DOC_RE.test(String(y.name)));
  assert.equal(C.fileBase(it[0].name), "1차 운송 청구서"); assert.ok(!C.LOGI_DOC_RE.test("table 정리.xlsx")); });

console.log(`\n품목별 차수 원가 시험 ${n}개 통과`);
