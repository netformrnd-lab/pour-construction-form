// 분해원가 일정 28) OEM·충진 순서 시험 (가짜 숫자) — 2026-12-11 송희님 "부자재를 충진/임가공 제조사에 전달해야 최종 완제품 생산" · '1가'
//  · 생산처(충진·임가공) 줄 = 기본 구분 내용물·충전 / OEM 단가 / 공임 첫 줄 · 용인공장 자체 충진 · 없음(나란히 = 예전 식)
//  · 부자재 생산처 도착 = 입고 예정일(라벨·단상자 = 인쇄 단계 끝) + 생산처까지 이동(기본 2영업일)
//  · 충진 시작 = 보낸 부자재 중 가장 늦은 도착 다음 영업일 · 충진 끝 = 도착일 + 생산처 리드타임(부자재 도착 후) → 로스 + 입고 → 납기
// 사용: node fill_test.js [pourstore-cost.html]
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const file = process.argv[2] || path.join(__dirname, "..", "..", "pourstore-cost.html");
const src = fs.readFileSync(file, "utf8").match(/<script id="pcc-core">([\s\S]*?)<\/script>/)[1];
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const C = ctx.PCC;
let n = 0; const ok = (name, f) => { f(); n++; console.log("  ✓", name); };
const TODAY = "2026-12-11";   // 금요일 · 발주일 비움 = 오늘
const V = (vid, price, o = {}) => ({ vid, alias: "", price, vat: "V-", cur: "", moq: "", lead: "", ship: "", qd: "견적", vu: "", memo: "", ...o });
const R = (id, kind, name, lead, o = {}) => C.syncRow({ id, kind, name, inMfg: "별도", per: "개당", usage: 1, st: "", sel: "A", vendors: [V("A", 100, { lead: String(lead ?? "") , ...o })] });
// 송희님 캡처와 같은 모양 (리드타임 그대로 · 이름·숫자는 가짜) — 다시 발주하는 품목이라 서류·인증·디자인 단계는 안 씀 → 라벨·단상자 인쇄가 오늘 시작
const steps2in1 = () => C.schedSteps({ rows: [R("l1", "라벨", "라벨", 5), R("b1", "단상자", "단상자", 15)] }, null).map((s) => (["gs", "docs", "cert", "no", "design"].includes(s.id) ? { ...s, use: false } : s));
const card2in1 = (sc = {}) => ({ qty: 1000, sched: { po: "", steps: steps2in1(), ...sc }, rows: [
  R("f1", "내용물·충전", "중도코트재 500g 충진(가짜)", 21),
  R("c1", "용기", "용기 세트(가짜)", 15),
  R("c2", "구성품", "마스킹테이프(가짜)", 15),
  R("l1", "라벨", "라벨(가짜)", 5),
  R("b1", "단상자", "단상자(가짜)", 15),
  R("o1", "아웃박스", "아웃박스(가짜)", 7),
  R("x1", "1회 비용", "금형(가짜)", 90) ] });
const M = (x) => Object.fromEntries(x.mats.map((m) => [m.id, m]));
const cal = C.bdCal();

console.log("■ ① 2in1 모양 (발주일 = 오늘 12/11 · 이동 2영업일)");
const x = C.schedule(card2in1(), null, TODAY), m = M(x);
ok("생산처 = 첫 내용물·충전 줄 (기본값 · 저장 안 함) · 1회 비용 줄은 계산 밖", () => {
  assert.equal(x.fill.mode, "row"); assert.equal(x.fill.id, "f1"); assert.equal(x.fill.auto, true); assert.equal(x.fill.move, 2); assert.equal(m.x1, undefined); assert.equal(m.f1, undefined); });
ok("입고 예정일: 용기·마스킹 12/11 + 15영업일 = 1/5 (12/25·1/1 뺌) · 아웃박스 + 7 = 12/22 · 라벨 인쇄 5영업일 끝 12/17 · 단상자 인쇄 15영업일 끝 1/4", () => {
  assert.equal(m.c1.rdy, "2027-01-05"); assert.equal(m.c2.rdy, "2027-01-05"); assert.equal(m.o1.rdy, "2026-12-22"); assert.equal(m.l1.rdy, "2026-12-17"); assert.equal(m.b1.rdy, "2027-01-04"); });
ok("생산처 도착 = + 2영업일: 용기·마스킹 1/7 · 아웃박스 12/24 · 라벨 12/21 · 단상자 1/6", () => {
  assert.equal(m.c1.at, "2027-01-07"); assert.equal(m.c2.at, "2027-01-07"); assert.equal(m.o1.at, "2026-12-24"); assert.equal(m.l1.at, "2026-12-21"); assert.equal(m.b1.at, "2027-01-06");
  ["c1", "c2", "l1", "b1", "o1"].forEach((k) => assert.equal(m[k].send, true, k)); });
ok("충진 시작 = 가장 늦은 도착(1/7 용기 세트) 다음 영업일 1/8 · 병목 = 그 부자재", () => {
  assert.equal(x.chain.matLast.date, "2027-01-07"); assert.equal(x.chain.start, "2027-01-08"); assert.equal(x.chain.start, cal.next(x.chain.matLast.date));
  assert.equal(x.bottleneck.t, "send"); assert.equal(x.bottleneck.id, "c1"); assert.equal(x.bottleneck.date, "2027-01-07"); assert.equal(m.c1.bottle, true); assert.equal(m.c2.bottle, true); });
ok("충진 끝 = 1/7 + 21영업일 = 2/5 (부자재 도착 후 · 손계산 1/8~2/5 = 21영업일)", () => {
  assert.equal(x.fill.days, 21); assert.equal(x.fill.def, false); assert.equal(x.chain.end, "2027-02-05"); assert.equal(cal.diff("2027-01-07", "2027-02-05"), 21); });
ok("납기 = 2/5 + 로스 10 + 입고 3 = 2/26 (2/8·2/9 설날 뺌) · 지금 계산(나란히) = 2/24", () => {
  assert.equal(x.ready, "2027-02-26"); assert.equal(x.unknown.length, 0);
  const old = C.schedule(card2in1({ fill: "none" }), null, TODAY); assert.equal(old.ready, "2027-02-24"); assert.equal(old.chain, null); assert.equal(old.bottleneck.id, "f1"); });
ok("원가 탭 납기 줄(27) = 같은 값 · 병목 정보 그대로", () => {
  const d = C.dueOf(x, card2in1(), TODAY); assert.equal(d.st, "ok"); assert.equal(d.ready, x.ready); assert.equal(d.bottle.t, "send"); });

console.log("■ ② 생산처로 보냄 끔");
ok("용기·마스킹 끔 → 그 줄 무시 · 가장 늦은 도착 = 단상자 인쇄 1/6 → 충진 1/7~2/4 → 납기 2/25", () => {
  const y = C.schedule(card2in1({ send: { c1: false, c2: false } }), null, TODAY), k = M(y);
  assert.equal(k.c1.send, false); assert.equal(k.c1.at, undefined); assert.equal(y.bottleneck.id, "b1"); assert.equal(y.bottleneck.name, "단상자 인쇄"); assert.equal(y.bottleneck.date, "2027-01-06");
  assert.equal(y.chain.start, "2027-01-07"); assert.equal(y.chain.end, "2027-02-04"); assert.equal(y.ready, "2027-02-25"); assert.deepEqual([...y.chain.unsentLate], []); });
ok("끈 줄이 아무리 늦어도 납기는 그대로 · 납기보다 늦으면 표시만(unsentLate)", () => {
  const c = card2in1({ send: { o1: false } }); c.rows[5] = R("o1", "아웃박스", "아웃박스(가짜)", 80);
  const y = C.schedule(c, null, TODAY); assert.equal(y.ready, x.ready); assert.deepEqual([...y.chain.unsentLate], ["o1"]); });
ok("기본 보냄: 용기·캡·라벨·단상자·파우치·구성품·아웃박스·향료 켬 (+ 생산처 아닌 내용물·충전) · 기타·OEM 단가·공임 끔", () => {
  ["용기", "캡", "라벨", "단상자", "파우치", "구성품", "아웃박스", "향료", "내용물·충전"].forEach((k) => assert.equal(C.sendDef({ kind: k }), true, k));
  ["기타", "OEM 단가", "공임", ""].forEach((k) => assert.equal(C.sendDef({ kind: k }), false, k)); });

console.log("■ ③ 생산처 없는 완제품 매입 카드 = 지금과 같은 결과");
ok("충진·임가공 줄 없음 → 생산처 없음(나란히) · 완제품 매입 12/11 + 25 = 1/19 → 생산 15(기본) + 13 = 3/3 (삼일절 뺌)", () => {
  const c = { qty: 1000, rows: [R("r1", "기타", "완제품 매입(가짜)", 20, { ship: "5" }), R("r2", "용기", "용기(가짜)", 10)] }, y = C.schedule(c, null, TODAY);
  assert.equal(y.fill.mode, "none"); assert.equal(y.chain, null); assert.equal(y.bottleneck.t, "mat"); assert.equal(y.bottleneck.id, "r1"); assert.equal(y.prodStart, "2027-01-19");
  assert.equal(y.mfg, 15); assert.equal(y.mfgDef, true); assert.equal(y.ready, "2027-03-03"); assert.equal(y.mats.every((a) => a.send === undefined && a.at === undefined), true); });
ok("생산처 '없음'으로 고르면 OEM 카드도 예전 식 (공임 = 생산 기간)", () => {
  const c = { qty: 1000, sched: { fill: "none" }, rows: [R("r1", "용기", "용기(가짜)", 10), R("p1", "공임", "충진 공임(가짜)", 12)] }, y = C.schedule(c, null, TODAY);
  assert.equal(y.chain, null); assert.equal(y.mfg, 12); assert.equal(y.prods[0].id, "p1"); });

console.log("■ ④ 용인공장 자체 충진");
ok("자체 충진 → 내용물(중도코트재)도 용인공장으로 보냄: 12/11 + 21 = 1/13 + 2 = 1/15 · 충진 = 생산 기간 기본값 15 → 2/5 → 납기 2/26", () => {
  const y = C.schedule(card2in1({ fill: "self" }), null, TODAY), k = M(y);
  assert.equal(y.fill.mode, "self"); assert.equal(y.fill.name, "용인공장 자체 충진"); assert.equal(y.fill.def, true); assert.equal(y.fill.days, 15);
  assert.equal(k.f1.send, true); assert.equal(k.f1.at, "2027-01-15"); assert.equal(y.bottleneck.id, "f1");
  assert.equal(y.chain.start, "2027-01-18"); assert.equal(y.chain.end, "2027-02-05"); assert.equal(y.ready, "2027-02-26"); });
ok("자체 충진 기간 = ⚙ 일정 설정 '생산 기간 기본값' (10으로 바꾸면 5영업일 빨라짐)", () => {
  const a = C.schedule(card2in1({ fill: "self" }), null, TODAY), b = C.schedule(card2in1({ fill: "self" }), { mfg: 10 }, TODAY); assert.equal(cal.diff(a.ready, b.ready), -5); });

console.log("■ 그 밖");
ok("생산처까지 이동 3영업일 → 1영업일 늦어짐 · 비우면 2", () => {
  assert.equal(cal.diff(x.ready, C.schedule(card2in1({ move: 3 }), null, TODAY).ready), 1); assert.equal(C.moveOf({ sched: {} }), 2); assert.equal(C.moveOf({ sched: { move: "0" } }), 0); });
ok("생산처 고르기: 저장한 줄 id 먼저 · 그 줄이 없어지면 기본값(lost) · 다른 줄을 고르면 그 줄 기간", () => {
  assert.equal(C.fillPick(card2in1({ fill: "c1" })).id, "c1"); const l = C.fillPick(card2in1({ fill: "없는줄" })); assert.equal(l.id, "f1"); assert.equal(l.lost, true);
  const c = card2in1(); c.rows.unshift(R("p0", "OEM 단가", "OEM 단가(가짜)", 30)); assert.equal(C.fillPick(c).id, "p0"); });
ok("생산처 리드타임이 없으면 생산 기간 기본값(15)으로 + 확인 필요", () => {
  const c = card2in1(); c.rows[0] = R("f1", "내용물·충전", "중도코트재(가짜)", ""); const y = C.schedule(c, null, TODAY);
  assert.equal(y.fill.def, true); assert.equal(y.fill.days, 15); assert.ok(y.unknown.includes("중도코트재(가짜)")); });
ok("골든 샘플 확정이 부자재보다 늦으면 그 단계가 병목 (이동 안 더함 · 인쇄는 골든 샘플과 따로 두고)", () => {
  const c = card2in1(); c.sched.steps = c.sched.steps.map((s) => (s.id === "gs" ? { ...s, use: true, days: 30 } : s.pkg ? { ...s, after: [] } : s)); const y = C.schedule(c, null, TODAY), gs = y.steps.find((s) => s.id === "gs");
  assert.equal(y.bottleneck.t, "step"); assert.equal(y.bottleneck.id, "gs"); assert.equal(y.chain.start, cal.next(gs.e)); });
ok("차수 입고(납기) 예상도 같은 순서: 12/1 + 용기 15 = 12/22 + 이동 2 = 12/24 → 충진 21 = 1/26 (27 화면)", () => {
  const a = C.poArrive(card2in1(), { name: "2차", date: "2026-12-01" });
  assert.equal(a.st, "est"); assert.equal(a.chain, true); assert.equal(a.at, "2026-12-24"); assert.equal(a.mat.name, "용기 세트(가짜)"); assert.equal(a.fill.lead, 21); assert.equal(a.date, "2027-01-26");
  assert.equal(C.poArrive(card2in1({ fill: "none" }), { date: "2026-12-01" }).date, cal.add("2026-12-01", 21)); });   // 없음 = 27 식 그대로 (가장 늦은 리드타임)
console.log(`충진 순서 28) 시험 ${n}개 통과`);
