// 분해원가 25) 원가·차수 한 화면 · 위험재고 모아보기 · CS 채팅형 시험 (가짜 숫자) — 2026-12-09 송희님
//  · 로트 ↔ 차수 (생산일자 → 유통기한) · 기준 채널(정가 → 판매가 있는 첫 채널) · 가격정책표 칸 마진(택배비 포함 · 수수료 안 뺌)
//  · 최근 3개월 판매(오늘이 든 달 빼고) · 소진 예상 · CS 한 줄 요약 · 원가 계산은 안 바뀜
// 사용: node merge_test.js [pourstore-cost.html]
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const file = process.argv[2] || path.join(__dirname, "..", "..", "pourstore-cost.html");
const src = fs.readFileSync(file, "utf8").match(/<script id="pcc-core">([\s\S]*?)<\/script>/)[1];
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const C = ctx.PCC;
let n = 0; const ok = (name, f) => { f(); n++; console.log("  ✓", name); };

// 가짜 카드: 미끄럼방지 투명 300g (가짜 값) · 유통기간 24개월
const R = (id, kind, price) => C.syncRow({ id, kind, name: kind, inMfg: "별도", includes: [], per: "개당", usage: 1, st: "", sel: "A", vendors: [{ vid: "A", alias: "", price, vat: "V-", cur: "", qd: "2026-12-01" }] });
const card = { id: "fk2", item: "미끄럼방지 투명", spec: "300g", method: "imp", qty: 1000, fx: { USD: 1400 }, shelfD: 24, rows: [R("r1", "완제품 매입", 3000), R("r2", "라벨", 100)] };
const list = [{ id: "p1", name: "1차", st: "done", mfg: "2025-03-10", qty: 1000, price: 2, cur: "USD", logi: 200 }, { id: "p2", name: "2차", st: "done", mfg: "2025-09-01", qty: 2000, price: 1.9, cur: "USD", logi: 150 },
  { id: "p3", name: "3차", st: "plan", mfg: "", qty: 3000, price: 1.8, cur: "USD" }, { id: "p4", name: "숨김", st: "done", mfg: "2024-01-01", hidden: "2026-01-01" }];

console.log("■ 로트 ↔ 발주 차수");
ok("생산일자가 같은 차수", () => { const m = C.poMatchLot(card, list, { mfg: "2025-09-01", exp: "" }); assert.equal(m.p.id, "p2"); assert.equal(m.by, "mfg"); });
ok("생산일자가 없으면 유통기한이 같은 차수 (2025-03-10 + 24개월 − 1일 = 2027-03-09)", () => { const m = C.poMatchLot(card, list, { mfg: "", exp: "2027-03-09" }); assert.equal(m.p.id, "p1"); assert.equal(m.by, "exp"); });
ok("못 맞추면 null (확인 필요) · 숨긴 차수는 안 맞춤", () => { assert.equal(C.poMatchLot(card, list, { mfg: "2026-01-01" }), null); assert.equal(C.poMatchLot(card, list, { mfg: "2024-01-01" }), null); assert.equal(C.poMatchLot(card, [], { mfg: "2025-09-01" }), null); });

console.log("■ 기준 채널 · 마진 (가격정책표 칸과 같은 식)");
const chans = [{ uid: "u0", name: "업체단가", vat: "ex" }, { uid: "u1", name: "정가(자사몰)", code: "P1", vat: "inc", retail: true }, { uid: "u2", name: "대리점", code: "P2", vat: "ex" }];
ok("정가(retail)에 판매가가 있으면 정가", () => { const b = C.baseChan(chans, { u1: 12900, u2: 8000 }); assert.equal(b.ch.uid, "u1"); assert.equal(b.price, 12900); assert.equal(b.why, "retail"); });
ok("정가가 비면 판매가가 있는 첫 채널 (이름 보여 줌)", () => { const b = C.baseChan(chans, { u2: 8000, u0: 5000 }); assert.equal(b.ch.uid, "u0"); assert.equal(b.why, "first"); });
ok("판매가가 하나도 없으면 null (판매가 연결 필요)", () => { assert.equal(C.baseChan(chans, {}), null); assert.equal(C.baseChan(chans, null), null); });
ok("마진 = 부가세 뺀 판매가 − (원가 + 택배비) · 수수료 안 뺌", () => {
  const m = C.ptMargin(11000, 3000, 2600, "inc"); assert.equal(m.net, 10000); assert.equal(m.amt, 4400); assert.equal(Math.round(m.rate * 1000), 440);
  const m2 = C.ptMargin(8000, 3000, 0, "ex"); assert.equal(m2.amt, 5000);
  assert.equal(C.ptMargin(11000, null, 0, "inc"), null);
  assert.equal(C.ptMargin(11000, 3000, "", "inc").amt, C.vatMargin(11000, 3000, "inc").amt);   // 택배비 없음 = 가격정책표 vatMargin 그대로
  const neg = C.ptMargin(3300, 4000, 0, "inc"); assert.ok(neg.rate < 0); });
ok("차수 원가 = poCalc 그대로 (25는 보여 주기만)", () => { const r = C.poCalc(card, list[1]); assert.ok(r.unit > 0); assert.equal(C.poCalc(card, list[1]).unit, r.unit); });

console.log("■ 최근 3개월 판매 · 소진 예상");
ok("12/9 = 9·10·11월 (오늘이 든 달 뺌) · 월평균", () => { const s = C.salesMonths([{ date: "2026-09-03", qty: 30 }, { date: "2026-10-15", qty: 60 }, { date: "2026-11-30", qty: 90 }, { date: "2026-12-01", qty: 999 }, { date: "2026-08-31", qty: 999 }], "2026-12-09");
  assert.deepEqual(Array.from(s.months.map((m) => m.lb)), ["9월", "10월", "11월"]); assert.deepEqual(Array.from(s.months.map((m) => m.qty)), [30, 60, 90]); assert.equal(s.avg, 60); assert.equal(s.has, true); });
ok("해 넘김: 1/15 → 10·11·12월", () => { const s = C.salesMonths([], "2027-01-15"); assert.deepEqual(Array.from(s.months.map((m) => m.ym)), ["2026-10", "2026-11", "2026-12"]); assert.equal(s.avg, 0); });
ok("판매 데이터 없음(null) = has false · 평균 없음 ('판매 데이터 대기')", () => { const s = C.salesMonths(null, "2026-12-09"); assert.equal(s.has, false); assert.equal(s.avg, null); });
ok("소진 예상 = 재고 ÷ 월평균 · 남은 기간보다 길면 '기한 안에 못 팖'", () => {
  const a = C.sellOut(600, 60, 304); assert.equal(a.t, "10개월"); assert.equal(a.late, false);
  const b = C.sellOut(600, 60, 150); assert.equal(b.late, true);
  const c = C.sellOut(600, 0, 150); assert.equal(c.t, "안 팔림"); assert.equal(c.late, true);
  assert.equal(C.sellOut(600, null, 150), null); });

console.log("■ 제조사 CS 한 줄 (채팅형)");
ok("요약 칸이 있으면 그 글", () => assert.equal(C.csSum({ summary: "2차 · 뚜껑 불량 30개", text: "긴 글…" }), "2차 · 뚜껑 불량 30개"));
ok("'[발주 N차]' 글 = 'N차 · 1,000개 · USD 1.95' · 구분 표시 '발주' (저장 값 그대로)", () => {
  const x = { kind: "기타", text: "[발주 2차] 주문번호 GA-0001 · 결제일 2025-09-01 · 수량 1000개 · 단가 USD 1.95 · 배송비 USD 120" };
  assert.equal(C.csSum(x), "1,000개 · USD 1.95"); assert.equal(C.csKindOf(x), "발주"); assert.equal(x.kind, "기타");   // 6가: 알리바바 'N차'는 요약에 안 씀
  assert.equal(C.csSum({ text: "[발주 3차] 2,000 ea 1,850원" }), "2,000개 · 1,850원"); assert.equal(C.csSum({ text: "[발주 1차]" }), "발주");
  assert.equal(C.csSum({ text: "[발주 15차] 견본 다시 보냄" }), "견본 다시 보냄"); });
ok("그 밖 = 앞 30자 · 구분 그대로", () => { const t = "용기 뚜껑이 잘 안 닫힌다는 고객 문의가 세 건 들어와서 확인 요청드립니다";
  assert.equal(C.csSum({ text: t }), t.slice(0, 30) + "…"); assert.equal(C.csSum({ text: "짧은 글" }), "짧은 글"); assert.equal(C.csKindOf({ kind: "불량", text: "x" }), "불량"); assert.equal(C.csKindOf({ text: "x" }), "기타"); });

console.log("■ CS ↔ 발주 차수 (보여 주기만)");
ok("남길 때 고른 차수(po) → 그 차수 · 없으면 날짜로 카드 차수 (6가 · '[발주 N차]' 이름으로 짝짓지 않음)", () => {
  const p1 = { id: "p1", name: "1차", date: "2025-03-02" }, p2 = { id: "p2", name: "2차", date: "2025-07-22" }, p3 = { id: "p3", name: "3 차", date: "2025-10-01" };
  const pz = { id: "pz", name: "4차", date: "2025-09-01", hidden: true }, pn = { id: "pn", name: "새", date: "2025-09-15", isNew: true }, L = [p3, p1, pz, p2, pn];
  assert.equal(C.csOfPo({ po: "p2", text: "x" }, p2, L), true); assert.equal(C.csOfPo({ po: "p2", text: "[발주 3차]" }, p3, L), false);
  // 알리바바 '15차' · 날짜 2025-09-20 → 발주일이 그날이거나 그 전인 가장 가까운 차수 = 2차 (숨긴 4차·새 차수 칸은 안 셈)
  const a = { date: "2025-09-20", text: "[발주 15차] 1,000개" };
  assert.equal(C.csPoOf(a, L).name, "2차"); assert.equal(C.csOfPo(a, p2, L), true); assert.equal(C.csOfPo(a, p3, L), false);
  // 같은 날 = 그 차수 · 말풍선 날짜가 비면 글 안 날짜(결제일)
  assert.equal(C.csPoOf({ date: "2025-10-01", text: "[발주 4차] x" }, L).name, "3 차");
  assert.equal(C.csPoOf({ text: "[발주 4차] 결제일 2025.7.30 · 수량 500개" }, L).name, "2차");
  // 못 찾으면 없음 = 꼬리표 없음 (첫 차수보다 이른 날 · 날짜 없음 · 차수 목록 없음)
  assert.equal(C.csPoOf({ date: "2025-01-05", text: "[발주 1차] x" }, L), null); assert.equal(C.csPoOf({ text: "[발주 2차] 날짜 없음" }, L), null);
  assert.equal(C.csPoOf({ date: "2025-09-20", text: "[발주 2차] x" }, []), null);
  // '[발주 …]'로 시작하지 않는 CS = 차수 꼬리표 없음 (예전과 같음) · 저장 값은 안 바뀜
  assert.equal(C.csPoOf({ date: "2025-09-20", text: "3차 이야기" }, L), null);
  assert.equal(a.po, undefined); assert.equal(a.text, "[발주 15차] 1,000개"); assert.equal(C.csPoName({ text: " [발주 12 차] x" }), "12차"); });

console.log("■ 입고검사 (25+ · 가짜)");
const qdoc = { items: {
  a: { id: "a", po: "p3", date: "2025-10-28", inQty: 1000, openQty: 50, badQty: 3, verdict: "조건부", at0: "1" },
  b: { id: "b", po: "p3", date: "2025-11-05", inQty: 1000, openQty: 30, badQty: 0, verdict: "합격", at0: "2" },
  c: { id: "c", po: "p1", date: "2025-04-01", inQty: 200, badQty: 12, verdict: "불합격", at0: "3" },
  h: { id: "h", po: "p3", date: "2025-12-01", badQty: 99, verdict: "불합격", hidden: "2026-12-09", at0: "4" } } };
ok("차수마다 · 날짜 순 · 숨긴 검사는 빼고(숨긴 것만 따로)", () => {
  assert.deepEqual(C.qcList(qdoc, "p3").map((q) => q.id), ["a", "b"]); assert.deepEqual(C.qcList(qdoc, "p3", true).map((q) => q.id), ["h"]); assert.equal(C.qcList(qdoc).length, 3); assert.equal(C.qcList(null, "p3").length, 0); });
ok("한 줄 = '입고검사 2회 · 최근 합격 · 불량 3/80개' · 점 = 조건부 주황", () => {
  const s = C.qcSum(C.qcList(qdoc, "p3")); assert.equal(s.t, "입고검사 2회 · 최근 합격 · 불량 3/80개"); assert.equal(s.last, "합격"); assert.equal(s.lastCls, "ok"); assert.equal(s.dot, "warn"); });
ok("불합격 하나라도 = 빨강 점 · 열어 본 수량이 비면 입고 수량", () => { const s = C.qcSum(C.qcList(qdoc, "p1")); assert.equal(s.dot, "bad"); assert.equal(s.t, "입고검사 1회 · 최근 불합격 · 불량 12/200개"); });
ok("검사 없음 · 판정 색 이름", () => { assert.equal(C.qcSum([]).t, "입고검사 없음"); assert.equal(C.qcSum([]).dot, ""); assert.equal(C.qcCls("불합격"), "bad"); assert.equal(C.qcCls("조건부"), "warn"); assert.equal(C.qcCls(""), ""); });
ok("링크 칸 = 주소(새 탭)·경로(복사) 여러 개 ('|'·줄바꿈)", () => {
  const L = C.qcLinks("https://nas.example/qc/1.mp4 | QC\\3차\\사진\n  http://x.y/z "); assert.equal(L.length, 3); assert.equal(L[0].web, true); assert.equal(L[1].web, false); assert.equal(L[1].t, "QC\\3차\\사진"); assert.equal(L[2].web, true); assert.equal(C.qcLinks("").length, 0); });

console.log("■ 유통기한 색 기준 (설정 · 기본 6 · 12개월)");
ok("지남 빨강 · ≤6 임박 빨강 · ≤12 주의 주황 · 그 밖 표시 없음 · 기준 바꾸면 따라감", () => {
  const t = "2026-12-09"; assert.equal(C.expLeft("2026-11-30", t).lb, "기한 지남"); assert.equal(C.expLeft("2027-05-08", t).c, "bad"); assert.equal(C.expLeft("2027-05-08", t).lb, "임박");
  assert.equal(C.expLeft("2027-10-08", t).c, "warn"); assert.equal(C.expLeft("2028-12-05", t).c, ""); assert.equal(C.expLeft("2027-10-08", t, { exp: { red: 3, warn: 6 } }).c, "");
  assert.deepEqual(C.expCut({ exp: { red: 8, warn: 4 } }), { red: 8, warn: 8 }); assert.deepEqual(C.expCut(null), { red: 6, warn: 12 }); });

console.log(`\n원가·차수 한 화면 25) 시험 ${n}개 통과`);
