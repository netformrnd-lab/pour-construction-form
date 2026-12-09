// 분해원가 '발주 차수' 시험 (가짜 숫자) — 2026-12-07 송희님 17 "1.가"
// 차수 3개(1차 확정 · 2차 확정 · 3차 예상) → 차수마다 완제품 원가 · 지금 대비 · 추천 판매가(판매가 3단계 가운데 30%) · 마진율
// (2026-12-07 정정: 마케팅비 여력·목표 이익률은 화면·엑셀에서 뺌 · poMargin 함수·저장된 tgt 는 그대로라 아래 시험도 그대로)
// 지금 카드 원가 줄·수량·환율은 안 바뀜 · 저장(poMerge) = 고친 칸만 · 다른 곳에서 먼저 바뀐 칸은 안 덮음 · 지우기 없음(숨김)
// 사용: node po_test.js [pourstore-cost.html]
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const file = process.argv[2] || path.join(__dirname, "..", "..", "pourstore-cost.html");
const src = fs.readFileSync(file, "utf8").match(/<script id="pcc-core">([\s\S]*?)<\/script>/)[1];
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const C = ctx.PCC;
let n = 0; const ok = (name, f) => { f(); n++; console.log("  ✓", name); };
const near = (a, b, e = 1e-6) => assert.ok(a != null && Math.abs(a - b) < e, `${a} ≠ ${b}`);
const J = (x) => JSON.stringify(x);

// 가짜 카드: 해외 OEM · 1,000개 · USD 1,380원
const R = (id, kind, price, o = {}) => C.syncRow({ id, kind, name: kind, inMfg: "별도", per: "개당", usage: 1, st: "", sel: "A", vendors: [{ vid: "A", alias: "", price, vat: "V-", cur: "", qd: "2026-12-01", ...o }] });
const card = () => ({ id: "t1", brand: "시험브랜드", item: "시험품목", spec: "1L", round: "1차", method: "imp", origin: "수입", qty: 1000, fx: { USD: 1380 },
  rows: [R("r1", "OEM 단가", 1.6, { cur: "USD" }), R("r2", "라벨", 35), R("r3", "단상자", 120), R("r4", "수입 물류", 200)], sale: { price: 12900, ch: "", fee: 0.108, logi: 3000 } });
const SALE = { price: 12900, fee: 0.108, logi: 3000, vat: "inc" };
const PO = [
  { id: "p1", name: "1차", st: "done", date: "2025-07-22", qty: 1000, price: 1.6, cur: "USD", fx: 1380, logi: 200, once: "", incSub: true },
  { id: "p2", name: "2차", st: "done", date: "2025-11-03", qty: 3000, price: 1.45, cur: "USD", fx: 1400, logi: 150, once: 600000, incSub: true },
  { id: "p3", name: "3차", st: "plan", date: "", qty: 5000, price: 1.3, cur: "USD", fx: "", logi: 120, once: 300000, incSub: false } ];

console.log("■ 지금 기준 (카드 원가 줄)");
ok("상품 2,208 + 부자재 155 + 물류·1회 200 = 2,563원", () => { const k = C.classSums(card()); near(k.p, 2208); near(k.s, 155); near(k.l, 200); near(k.unit, 2563); });

console.log("■ 차수마다 완제품 원가 (V-)");
ok("1차(확정): 1.6 USD × 1,380 + 부자재 155 + 물류 200 = 2,563 → 지금과 같음(0)", () => { const r = C.poCalc(card(), PO[0]); near(r.buy, 2208); near(r.unit, 2563); near(r.diff, 0); assert.equal(r.fxSrc, "po"); });
ok("2차(확정): 1.45 × 1,400 + 155 + 150 + 600,000 ÷ 3,000(=200) = 2,535 → −28", () => { const r = C.poCalc(card(), PO[1]); near(r.buy, 2030); near(r.oncePer, 200); near(r.unit, 2535); near(r.diff, -28); });
ok("3차(예상): 환율 빈칸 = 카드 환율 1,380 · 부자재 빼기 → 1,794 + 120 + 60 = 1,974", () => { const r = C.poCalc(card(), PO[2]); assert.equal(r.fxSrc, "card"); near(r.fx, 1380); near(r.sub, 0); near(r.unit, 1974); });
ok("원화 매입(통화 빈칸) = 환율 1 · 환율 칸은 무시", () => { const r = C.poCalc(card(), { name: "4차", price: 2500, cur: "", fx: 999, qty: 100 }); near(r.unit, 2500 + 155); assert.equal(r.fxSrc, "krw"); });
ok("필요한 값이 비면 원가를 안 냄: 매입단가 · 외화 환율 · 1회 비용 있는데 수량", () => {
  assert.deepEqual(Array.from(C.poCalc(card(), { name: "x", price: "", qty: 10 }).need), ["price"]);
  assert.deepEqual(Array.from(C.poCalc({ ...card(), fx: {} }, { name: "x", price: 1, cur: "USD" }).need), ["fx"]);
  const r = C.poCalc(card(), { name: "x", price: 1, cur: "USD", once: 5000 }); assert.deepEqual(Array.from(r.need), ["qty"]); assert.equal(r.unit, null); });
ok("카드 생산 수량이 비었으면 부자재를 차수 수량으로 셈 · 그것도 없으면 '수량 필요'", () => {
  const c = { ...card(), qty: "" }; const r = C.poCalc(c, PO[1]); assert.equal(r.subFrom, "po-qty"); near(r.sub, 155); assert.equal(r.diff, null);
  assert.deepEqual(Array.from(C.poCalc(c, { name: "x", price: 1, cur: "USD" }).need), ["subqty"]); });

console.log("■ 마진 · 마케팅비 여력 (판매가 12,900 V+ · 수수료 10.8% · 배송비 3,000 · 목표 이익률 20%)");
const net = 12900 / 1.1, fee = 12900 * 0.108;
ok("2차: 마진액 = 12,900÷1.1 − 2,535 − 1,393.2 − 3,000 · 여력 = 마진액 − 12,900÷1.1 × 20%", () => {
  const m = C.poMargin(SALE, 2535, 20); near(m.net, net); near(m.amt, net - 2535 - fee - 3000); near(m.rate, (net - 2535 - fee - 3000) / net); near(m.room, net - 2535 - fee - 3000 - net * 0.2); near(m.roomRate, m.room / net); });
ok("3차: 원가가 낮아져 여력이 커짐 (3차 여력 − 2차 여력 = 2,535 − 1,974)", () => { near(C.poMargin(SALE, 1974, 20).room - C.poMargin(SALE, 2535, 20).room, 2535 - 1974); });
ok("목표 이익률 빈칸 = 여력 안 냄(마진은 냄) · 판매가 없음 = 마진 없음 · 원가 없음 = 없음", () => {
  const m = C.poMargin(SALE, 2535, ""); assert.equal(m.room, null); assert.ok(m.amt > 0);
  assert.equal(C.poMargin({ ...SALE, price: "" }, 2535, 20), null); assert.equal(C.poMargin(SALE, null, 20), null); });
ok("부가세 별도 채널(V-) = 판매가 그대로 · 카드 판매가 화면(marginCalc)과 같은 값", () => {
  const m = C.poMargin({ ...SALE, vat: "ex" }, 2535, 10), m0 = C.marginCalc({ price: 12900, fee: 0.108, logi: 3000, cost: 2535, vat: "ex" }); near(m.amt, m0.amt); near(m.net, 12900); near(m.room, m0.amt - 1290); });

console.log("■ 추천 판매가 (판매가 3단계 40%·30%·20% · 가운데 30% = 추천 · 2026-12-07 정정)");
ok("3단계 = 카드 '판매가' 화면과 같은 식(salePrice) · 단계마다 그 가격의 마진율 ≥ 목표", () => {
  const a = C.recPrices(2535, SALE); assert.equal(a.length, 3); assert.deepEqual(a.map((x) => x.m), [0.4, 0.3, 0.2]);
  a.forEach((x) => { assert.equal(x.price, C.salePrice({ cost: 2535, logi: 3000, margin: x.m, fee: 0.108 }).price); assert.ok(x.rate >= x.m - 1e-9, x.m + " " + x.rate); assert.equal(x.price % 100, 0); });
  assert.ok(a[0].price > a[1].price && a[1].price > a[2].price); assert.equal(C.REC_STEP, 1); assert.equal(C.recOf(2535, SALE).price, a[1].price); });
ok("부가세 별도 채널(V-) = 1.1 안 나눔 · (원가 + 배송비) ÷ (1 − 마진 − 수수료) → 100원 올림", () => {
  const a = C.recPrices(2535, { ...SALE, vat: "ex" }); a.forEach((x) => { assert.equal(x.price, Math.ceil((2535 + 3000) / (1 - x.m - 0.108) / 100) * 100); assert.ok(x.rate >= x.m - 1e-9); assert.equal(x.vat, "ex"); }); });
ok("판매가·채널이 없어도 계산(기본 = 부가세 포함 · 수수료 0 · 배송비 0) · 원가 없음/0 = 없음 · 너무 높은 수수료 = 그 단계 빈칸", () => {
  const a = C.recPrices(1000, null); assert.equal(a[1].price, C.salePrice({ cost: 1000, logi: 0, margin: 0.3, fee: 0 }).price);
  assert.equal(C.recPrices(null, SALE), null); assert.equal(C.recPrices(0, SALE), null); assert.equal(C.recOf("", SALE), null);
  const h = C.recPrices(1000, { fee: 0.7, vat: "inc" }); assert.equal(h[0].price, null); assert.equal(h[0].rate, null); });
ok("추천 판매가 계산은 카드 판매가·원가를 안 바꿈", () => { const c = card(), before = J(c); C.recPrices(C.classSums(c).unit, c.sale); PO.forEach((p) => C.recOf(C.poCalc(c, p).unit, SALE)); assert.equal(J(c), before); });

console.log("■ 지금 카드는 안 바뀜");
ok("poCalc·poMargin 뒤에도 카드 원가 줄·생산 수량·환율·판매가 그대로", () => { const c = card(), before = J(c); PO.forEach((p) => C.poMargin(SALE, C.poCalc(c, p).unit, 20)); assert.equal(J(c), before); });

console.log("■ 저장 (poMerge · 지우기 없음)");
const META = (o = {}) => { let k = 0; return { by: "a@test", at: "2026-12-07T10:00:00Z", why: "시험", newId: () => "n" + ++k, ...o }; };
const add3 = () => C.poMerge({ card: "t1" }, PO.map((p) => ({ set: Object.fromEntries(C.PO_F.filter((k) => k in p).map((k) => [k, { from: "", to: p[k] }])) })), { from: "", to: 20 }, META());
ok("새 차수 3개 + 목표 이익률 20% 저장 · 새 id · 누가·언제", () => { const r = add3(); assert.equal(r.doc.list.length, 3); assert.deepEqual(r.doc.list.map((p) => p.id), ["n1", "n2", "n3"]); assert.equal(r.doc.tgt, 20); assert.equal(r.doc.list[1].qty, 3000); assert.equal(r.doc.list[2].incSub, false); assert.equal(r.doc.list[0].by0, "a@test"); assert.ok(r.changed); });
ok("고친 칸만 바꾸고 전 값은 이력(hist)에", () => { const d = add3().doc, r = C.poMerge(d, [{ id: "n2", set: { price: { from: 1.45, to: 1.4 }, memo: { from: "", to: "단가 인하" } } }], null, META({ at: "2026-12-07T11:00:00Z" }));
  const p = r.doc.list.find((x) => x.id === "n2"); near(p.price, 1.4); assert.equal(p.memo, "단가 인하"); assert.equal(p.hist.length, 1); near(p.hist[0].from.price, 1.45); assert.equal(p.hist[0].from.memo, ""); assert.equal(r.doc.list.length, 3); });
ok("다른 곳에서 먼저 바뀐 칸은 안 덮고 건너뜀(skip) · 같은 값이면 그대로", () => { const d = add3().doc; d.list[0].qty = 1200;
  const r = C.poMerge(d, [{ id: "n1", set: { qty: { from: 1000, to: 1500 }, logi: { from: 200, to: 210 } } }], null, META());
  const p = r.doc.list[0]; assert.equal(p.qty, 1200); near(p.logi, 210); assert.equal(r.skip.length, 1); assert.deepEqual(Array.from(r.skip[0].keys), ["qty"]);
  const r2 = C.poMerge(d, [{ id: "n1", set: { qty: { from: 1000, to: 1200 } } }], null, META()); assert.equal(r2.changed, false); });
ok("빼기 = 숨김(hidden) · 되살리기 = 빈칸 · 목록에서 안 없어짐", () => { const d = add3().doc, h = C.poMerge(d, [{ id: "n3", set: { hidden: { from: "", to: "2026-12-07T12:00:00Z" } } }], null, META()).doc;
  assert.equal(h.list.length, 3); assert.ok(h.list[2].hidden); const b = C.poMerge(h, [{ id: "n3", set: { hidden: { from: h.list[2].hidden, to: "" } } }], null, META()).doc; assert.equal(b.list[2].hidden, ""); assert.equal(b.list[2].hist.length, 2); });
ok("없는 차수 id = 건너뜀 · 목표 이익률도 3방향(먼저 바뀜 → 안 덮음)", () => { const d = add3().doc; d.tgt = 25;
  const r = C.poMerge(d, [{ id: "zz", set: { qty: { from: 1, to: 2 } } }], { from: 20, to: 15 }, META()); assert.equal(r.doc.tgt, 25); assert.equal(r.skip.length, 2); assert.equal(r.changed, false); });
ok("값 맞추기: '확정'·'예상' · 부자재 X · 원/KRW = 원화(환율 빈칸) · 날짜 2025.7.22", () => {
  const p = C.poNorm({ st: "확정", incSub: "X", cur: "KRW", fx: 1300, date: "2025.7.22", qty: "1,000" }); assert.equal(p.st, "done"); assert.equal(p.incSub, false); assert.equal(p.cur, ""); assert.equal(p.fx, ""); assert.equal(p.date, "2025-07-22"); assert.equal(p.qty, 1000);
  assert.equal(C.poNorm({}).incSub, true); assert.equal(C.poNorm({}).st, "plan"); assert.equal(C.poStOf("뭐지"), null); });
ok("근거: 근거 경로(| 구분) → 기준 폴더 + 상대경로 · 하이웍스 번호", () => { const it = Array.from(C.poEvid({ ev: "시험품목/2차 발주서.pdf | 시험품목/", qr: "2차 발주 하이웍스 2025-123" }, { pc: "D:\\근거\\", mfg: "D:\\제조사\\" }));
  assert.equal(it.length, 3); assert.equal(it[0].full, "D:\\근거\\시험품목\\2차 발주서.pdf"); assert.ok(it[1].dir); assert.equal(it[2].t, "hw"); });
ok("차수 정렬: 차수 번호 → 발주일", () => assert.deepEqual(C.poSort([{ name: "3차" }, { name: "1차" }, { name: "2차", date: "2025-02-01" }, { name: "2차", date: "2025-01-01" }]).map((p) => p.name + (p.date || "")), ["1차", "2차2025-01-01", "2차2025-02-01", "3차"]));

console.log("■ 엑셀 '발주 차수' 행 (분해원가 받기 · 상품 마스터 ⑨ 같은 칸)");
ok("카드마다 차수 1행씩 + '새 차수 자리' 1행 · 열쇠(카드 id · 차수 id) · 원래 값 = PO_SNAP 길이", () => {
  const rows = C.poXlRows([{ c: card(), doc: { list: PO, tgt: 20 } }], { sale: () => SALE }), K = (k) => C.PO_XL.findIndex((d) => d[0] === k);
  assert.equal(rows.length, 4); assert.equal(rows[0][K("cid")].v, "t1"); assert.equal(rows[1][K("pid")].v, "p2"); assert.equal(rows[3][K("pid")].v, "");
  const sn = JSON.parse(rows[1][K("snap")].v); assert.equal(sn.length, C.PO_SNAP.length); assert.equal(sn[C.PO_SNAP.indexOf("tgt")], 20); assert.equal(sn[C.PO_SNAP.indexOf("st")], "확정");
  rows.forEach((r) => assert.equal(r.length, C.PO_XL.length)); });
ok("계산 칸: 2차 완제품 원가 2,535 · 지금 기준 2,563 · 3차 부자재 '빼기' · 마케팅비 여력·목표 이익률 칸 없음(2026-12-07 정정)", () => {
  const rows = C.poXlRows([{ c: card(), doc: { list: PO, tgt: 20 } }], { sale: () => SALE }), K = (k) => C.PO_XL.findIndex((d) => d[0] === k);
  near(rows[1][K("unit")].v, 2535); near(rows[1][K("base")].v, 2563); near(rows[1][K("diff")].v, -28); assert.equal(rows[2][K("sub")].v, "빼기");
  ["tgt", "room", "amt", "sale", "rate"].forEach((k) => assert.equal(K(k), -1, k + " 칸이 남아 있음"));
  assert.ok(!C.PO_XL.some((d) => /여력|목표 이익률|마케팅/.test(d[1]))); });
ok("추천 판매가 칸 = 판매가 3단계 가운데(30%) · 카드 채널 수수료·배송비·부가세 · 옆에 마진율", () => {
  const rows = C.poXlRows([{ c: card(), doc: { list: PO, tgt: 20 } }], { sale: () => SALE }), K = (k) => C.PO_XL.findIndex((d) => d[0] === k);
  const want = C.salePrice({ cost: 2535, logi: 3000, margin: 0.3, fee: 0.108 }).price; assert.equal(rows[1][K("rec")].v, want);
  const mc = C.marginCalc({ price: want, fee: 0.108, logi: 3000, cost: 2535, vat: "inc" }); assert.equal(rows[1][K("recRate")].v, Math.round(mc.rate * 10000) / 100 + "%");
  assert.ok(mc.rate >= 0.3 - 1e-9 && mc.rate < 0.31); assert.equal(C.PO_XL[K("rec")][2], "calc"); assert.equal(C.PO_XL[K("recRate")][2], "calc"); });
ok("판매가 칸이 비어도 추천 판매가는 나옴(새 입력 칸 없음) · 원가가 없으면 빈칸", () => {
  const K = (k) => C.PO_XL.findIndex((d) => d[0] === k);
  const a = C.poXlRows([{ c: card(), doc: { list: PO } }], { sale: () => ({ ...SALE, price: "" }) }); assert.ok(a[1][K("rec")].v > 2535);
  const b = C.poXlRows([{ c: card(), doc: { list: [{ id: "x", name: "9차", price: "", qty: 10 }] } }], { sale: () => SALE }); assert.equal(b[0][K("rec")].v, ""); assert.equal(b[0][K("recRate")].v, ""); });
ok("엑셀 행은 카드를 안 바꿈 (원가 줄·수량·환율 그대로)", () => { const c = card(), before = J(c); C.poXlRows([{ c, doc: { list: PO, tgt: 20 } }], { sale: () => SALE }); assert.equal(J(c), before); });

console.log("■ 공급사 칸 (2026-12-08 송희님 22 B — 차수마다 어느 업체에서 샀는지)");
ok("PO_XL 에서 '공급사' = '상태' 바로 다음 · 흰 칸(po) · 원래 값 맨 끝 sup", () => { const K = (k) => C.PO_XL.findIndex((d) => d[0] === k);
  assert.equal(K("sup"), K("st") + 1); assert.equal(C.PO_XL[K("sup")][1], "공급사"); assert.equal(C.PO_XL[K("sup")][2], "po"); assert.deepEqual(C.PO_SNAP.slice(15, 18), ["sup", "terms", "qi"]); assert.ok(C.PO_F.includes("sup")); });
ok("기본 = 빈칸 · 엑셀 행·원래 값에 공급사 그대로", () => { const K = (k) => C.PO_XL.findIndex((d) => d[0] === k);
  assert.equal(C.poNorm({}).sup, ""); const rows = C.poXlRows([{ c: card(), doc: { list: [{ ...PO[0], sup: "가짜공장A" }, PO[1]] } }], { sale: () => SALE });
  assert.equal(rows[0][K("sup")].v, "가짜공장A"); assert.equal(rows[1][K("sup")].v, ""); assert.equal(JSON.parse(rows[0][K("snap")].v)[C.PO_SNAP.indexOf("sup")], "가짜공장A"); });
ok("공급사 바꾸기 = 전 값 이력 · 먼저 바뀐 공급사는 안 덮음 · 원가 계산 그대로", () => { const d = add3().doc, before = C.poCalc(card(), d.list[0]).unit;
  const r = C.poMerge(d, [{ id: "n1", set: { sup: { from: "", to: "가짜공장A" } } }], null, META()); const p = r.doc.list[0]; assert.equal(p.sup, "가짜공장A"); assert.equal(p.hist[0].from.sup, "");
  near(C.poCalc(card(), p).unit, before);
  const r2 = C.poMerge(r.doc, [{ id: "n1", set: { sup: { from: "", to: "가짜공장B" } } }], null, META()); assert.equal(r2.doc.list[0].sup, "가짜공장A"); assert.equal(r2.skip.length, 1); });
ok("공급사만 넣은 차수도 빈 차수가 아님 · 칸 이름 '공급사'", () => { assert.equal(C.PO_LB.sup, "공급사"); const p = C.poNorm({ sup: "가짜공장A" }); assert.equal(p.sup, "가짜공장A"); });

ok("거래조건 = '공급사' 바로 다음 흰 칸 · 자유 글 그대로 · 기본 빈칸 · 원가 계산엔 안 씀 (2026-12-08 22 추가)", () => { const K = (k) => C.PO_XL.findIndex((d) => d[0] === k);
  assert.equal(K("terms"), K("sup") + 1); assert.equal(C.PO_XL[K("terms")][1], "거래조건"); assert.equal(C.PO_XL[K("terms")][2], "po"); assert.equal(C.PO_LB.terms, "거래조건");
  assert.equal(C.poNorm({}).terms, ""); assert.equal(C.poNorm({ terms: " EXW (가짜 표기 CIF) " }).terms, "EXW (가짜 표기 CIF)");
  const a = C.poCalc(card(), PO[1]).unit, b = C.poCalc(card(), { ...PO[1], terms: "DAP" }).unit; near(a, b);
  const rows = C.poXlRows([{ c: card(), doc: { list: [{ ...PO[0], sup: "가짜공장A", terms: "FOB" }] } }], { sale: () => SALE });
  assert.equal(rows[0][K("terms")].v, "FOB"); assert.equal(JSON.parse(rows[0][K("snap")].v)[C.PO_SNAP.indexOf("terms")], "FOB"); });
ok("거래조건 바꾸기 = 전 값 이력 · 먼저 바뀐 값은 안 덮음", () => { const d = add3().doc;
  const r = C.poMerge(d, [{ id: "n2", set: { terms: { from: "", to: "CIF" } } }], null, META()); const p = r.doc.list[1]; assert.equal(p.terms, "CIF"); assert.equal(p.hist[0].from.terms, "");
  const r2 = C.poMerge(r.doc, [{ id: "n2", set: { terms: { from: "", to: "EXW" } } }], null, META()); assert.equal(r2.doc.list[1].terms, "CIF"); assert.equal(r2.skip.length, 1); });

ok("품질 이슈 = 거래조건 다음 흰 칸 · 여러 줄 그대로 · 기본 빈칸 · 원가 계산엔 안 씀 · 이력", () => { const K = (k) => C.PO_XL.findIndex((d) => d[0] === k);
  assert.equal(K("qi"), K("terms") + 1); assert.equal(C.PO_XL[K("qi")][1], "품질 이슈"); assert.equal(C.PO_XL[K("qi")][2], "po"); assert.equal(C.PO_LB.qi, "품질 이슈"); assert.equal(C.poNorm({}).qi, "");
  const t = "2차분 점도 높음\n교환 30개 (가짜)"; assert.equal(C.poNorm({ qi: t }).qi, t);
  near(C.poCalc(card(), { ...PO[1], qi: t }).unit, C.poCalc(card(), PO[1]).unit);
  const rows = C.poXlRows([{ c: card(), doc: { list: [{ ...PO[0], qi: t }] } }], { sale: () => SALE }); assert.equal(rows[0][K("qi")].v, t); assert.equal(JSON.parse(rows[0][K("snap")].v)[C.PO_SNAP.indexOf("qi")], t);
  const d = add3().doc, r = C.poMerge(d, [{ id: "n1", set: { qi: { from: "", to: t } } }], null, META()); assert.equal(r.doc.list[0].qi, t); assert.equal(r.doc.list[0].hist[0].from.qi, ""); });
ok("매입단가 모르는 차수(예: 2025 구매대행분)도 저장 · 완제품 원가 = '단가 미입력' (0원 아님)", () => { const K = (k) => C.PO_XL.findIndex((d) => d[0] === k);
  const p = { id: "x9", name: "2025 구매대행분", st: "done", qty: 500, price: "", sup: "가짜대행사", terms: "DAP" }, r = C.poCalc(card(), p);
  assert.equal(r.unit, null); assert.equal(r.buy, null); assert.deepEqual(Array.from(r.need), ["price"]); assert.equal(C.PO_NEED.price, "단가 미입력"); assert.equal(r.diff, null);
  const rows = C.poXlRows([{ c: card(), doc: { list: [p] } }], { sale: () => SALE }); assert.equal(rows[0][K("unit")].v, "단가 미입력"); assert.equal(rows[0][K("rec")].v, ""); assert.equal(rows[0][K("buy")].v, "");
  const m = C.poMerge({ card: "t1" }, [{ set: { name: { from: "", to: p.name }, st: { from: "", to: "done" }, qty: { from: "", to: 500 }, sup: { from: "", to: p.sup }, terms: { from: "", to: "DAP" } } }], null, META());
  assert.equal(m.doc.list.length, 1); assert.equal(m.doc.list[0].price ?? "", ""); assert.equal(m.doc.list[0].name, "2025 구매대행분"); });

console.log("■ 차수마다 부자재 금액·부자재 내역 (2026-12-08 송희님 22-3 — 차수마다 따로 산 부자재가 다름)");
const K9 = (k) => C.PO_XL.findIndex((d) => d[0] === k);
ok("칸 = '지금 카드 부자재 포함(O/X)' 바로 다음 '부자재 금액(원/개·V-)'(숫자) → '부자재 내역'(글) · 흰 칸 · 원래 값 맨 끝", () => {
  assert.equal(K9("subAmt"), K9("incSub") + 1); assert.equal(K9("subTxt"), K9("subAmt") + 1);
  assert.equal(C.PO_XL[K9("subAmt")][1], "부자재 금액(원/개·V-)"); assert.equal(C.PO_XL[K9("subTxt")][1], "부자재 내역");
  assert.equal(C.PO_XL[K9("subAmt")][2], "po"); assert.equal(C.PO_XL[K9("subTxt")][2], "po"); assert.ok(C.PO_NUM.includes("subAmt")); assert.ok(!C.PO_NUM.includes("subTxt"));
  assert.deepEqual(C.PO_SNAP.slice(18, 20), ["subAmt", "subTxt"]); assert.equal(C.PO_SNAP_MIN, 15); assert.equal(C.poNorm({}).subAmt, ""); assert.equal(C.poNorm({}).subTxt, ""); });
ok("부자재 금액이 있으면 그 값(지금 카드 부자재 O/X 무시): 1.6 USD × 1,380 + 404 + 200 = 2,812", () => {
  const p = { ...PO[0], subAmt: 404, subTxt: "스티커 97원 · 헤라 307원 (가짜)" }, r = C.poCalc(card(), p);
  near(r.sub, 404); assert.equal(r.subFrom, "po"); near(r.unit, 2208 + 404 + 200); near(r.diff, 404 - 155);
  near(C.poCalc(card(), { ...p, incSub: false }).unit, 2812); });
ok("부자재 금액 0 = 그 차수 부자재 없음 (O 여도 0) · 빈칸 = 예전처럼 O/X", () => {
  near(C.poCalc(card(), { ...PO[0], subAmt: 0 }).sub, 0); assert.equal(C.poCalc(card(), { ...PO[0], subAmt: 0 }).subFrom, "po");
  near(C.poCalc(card(), { ...PO[0], subAmt: "" }).sub, 155); near(C.poCalc(card(), { ...PO[2], subAmt: "" }).sub, 0); });
ok("카드 생산 수량이 비어도 부자재 금액이 있으면 '수량 필요' 안 뜸", () => {
  const r = C.poCalc({ ...card(), qty: "" }, { name: "x", price: 1, cur: "USD", subAmt: 50 }); assert.deepEqual(Array.from(r.need), []); near(r.unit, 1380 + 50); });
ok("엑셀 행: 부자재(계산) = 부자재 금액 · O/X 'X' 여도 · 원래 값에 subAmt·subTxt", () => {
  const rows = C.poXlRows([{ c: card(), doc: { list: [{ ...PO[2], subAmt: 300, subTxt: "스크레이퍼 300원 (가짜)" }] } }], { sale: () => SALE });
  assert.equal(rows[0][K9("subAmt")].v, 300); assert.equal(rows[0][K9("subTxt")].v, "스크레이퍼 300원 (가짜)"); assert.equal(rows[0][K9("sub")].v, 300); assert.equal(rows[0][K9("incSub")].v, "X");
  const sn = JSON.parse(rows[0][K9("snap")].v); assert.equal(sn.length, C.PO_SNAP.length); assert.equal(sn[C.PO_SNAP.indexOf("subAmt")], 300);
  const r2 = C.poXlRows([{ c: card(), doc: { list: [PO[2]] } }], { sale: () => SALE }); assert.equal(r2[0][K9("sub")].v, "빼기"); });
ok("고치기 = 전 값 이력 · 먼저 바뀐 값은 안 덮음 · 카드 원가 줄은 그대로", () => { const c = card(), before = J(c), d = add3().doc;
  const r = C.poMerge(d, [{ id: "n1", set: { subAmt: { from: "", to: 404 }, subTxt: { from: "", to: "스티커·헤라 (가짜)" } } }], null, META()); const p = r.doc.list[0];
  assert.equal(p.subAmt, 404); assert.equal(p.subTxt, "스티커·헤라 (가짜)"); assert.equal(p.hist[0].from.subAmt, ""); assert.equal(p.hist[0].from.subTxt, "");
  const r2 = C.poMerge(r.doc, [{ id: "n1", set: { subAmt: { from: "", to: 9 } } }], null, META()); assert.equal(r2.doc.list[0].subAmt, 404); assert.equal(r2.skip.length, 1);
  C.poCalc(c, p); assert.equal(J(c), before); });

console.log(`\n발주 차수 시험 ${n}개 통과`);
