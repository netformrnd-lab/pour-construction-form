// 분해원가 '원가' 탭 납기 27) 시험 (가짜 숫자) — 2026-12-10 송희님 "원가분해에 납기일 표시가 없어"
//  · 카드 납기 = 일정 탭과 같은 schedule() 값 → 남음 / 지남(빨강) / 값 없음('납기 입력 전')
//  · 차수 입고(납기) = 입고일(실제) → 없으면 발주일 + 적용 업체 리드타임 + 해상·통관(영업일 · 공휴일 뺌) = 예상 → 발주일도 없으면 없음
//  · 적용 업체 리드타임 말풍선 글 · 입고일(실제) 칸 = 저장·이력(고치기 전 값) · 원가 계산은 안 바뀜
// 사용: node due_test.js [pourstore-cost.html]
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const file = process.argv[2] || path.join(__dirname, "..", "..", "pourstore-cost.html");
const src = fs.readFileSync(file, "utf8").match(/<script id="pcc-core">([\s\S]*?)<\/script>/)[1];
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const C = ctx.PCC;
let n = 0; const ok = (name, f) => { f(); n++; console.log("  ✓", name); };
const TODAY = "2026-12-10";
const V = (vid, price, o = {}) => ({ vid, alias: "", price, vat: "V-", cur: "", moq: "", lead: "", ship: "", qd: "견적", vu: "", memo: "", ...o });
const R = (id, kind, name, o = {}, vs) => C.syncRow({ id, kind, name, inMfg: "별도", per: "개당", usage: 1, st: "", sel: "A", vendors: vs || [V("A", 100)], ...o });

console.log("■ 카드 납기 (일정 탭과 같은 값)");
const cardOk = { qty: 1000, rows: [R("r1", "기타", "완제품 매입(가짜)", {}, [V("A", 2000, { lead: "20", ship: "5" })]), R("r2", "용기", "가짜 용기", {}, [V("A", 100, { lead: "10" })])] };
const sxOk = C.schedule(cardOk, null, TODAY);
ok("남음 = schedule() 발주상차 가능일 그대로 · 영업일 남음 · 병목", () => {
  const d = C.dueOf(sxOk, cardOk, TODAY);
  assert.equal(d.st, "ok"); assert.equal(d.ready, sxOk.ready); assert.equal(d.left, sxOk.left); assert.ok(d.left > 0);
  assert.equal(d.bottle.t, "mat"); assert.equal(d.bottle.name, "완제품 매입(가짜)"); });
ok("지남 = 오늘보다 앞 날짜 → past · 지난 영업일 수(음수)", () => {
  const cal = C.bdCal(), sx = { ready: "2026-12-01", today: TODAY, left: 0, cal, mats: [{ lead: 5 }], prods: [], steps: [], bottleneck: { t: "none" }, est: false };
  const d = C.dueOf(sx, { rows: [] }, TODAY);
  assert.equal(d.st, "past"); assert.equal(d.left, -7); });   // 12/1(화) → 12/10(목) = 7영업일
ok("값 없음 = 리드타임 숫자·발주일·시작한 단계가 하나도 없으면 '납기 입력 전' (기본값 날짜는 ready 로만)", () => {
  const c = { qty: 1000, rows: [R("r1", "기타", "완제품 매입(가짜)")] }, sx = C.schedule(c, null, TODAY), d = C.dueOf(sx, c, TODAY);
  assert.equal(d.st, "none"); assert.equal(d.ready, sx.ready);
  assert.equal(C.dueOf(null, c, TODAY).st, "none"); assert.equal(C.dueOf(null, c, TODAY).ready, ""); });
ok("발주일만 있어도 계산됨 (값 있음)", () => {
  const c = { qty: 1000, sched: { po: "2026-12-11" }, rows: [R("r1", "기타", "완제품 매입(가짜)")] }; assert.equal(C.dueOf(C.schedule(c, null, TODAY), c, TODAY).st, "ok"); });
ok("시작한 단계만 있어도 계산됨", () => {
  const steps = C.schedSteps({ rows: [] }, null).map((s) => (s.id === "gs" ? { ...s, started: true, start: "2026-12-01" } : s)), c = { qty: 1000, sched: { steps }, rows: [] };
  assert.equal(C.dueOf(C.schedule(c, null, TODAY), c, TODAY).st, "ok"); });

console.log("■ 차수 입고(납기)");
ok("입고일(실제)이 있으면 그 날 (real)", () => {
  const a = C.poArrive(cardOk, { name: "1차", date: "2025-07-22", inDate: "2025-09-01" }); assert.equal(a.st, "real"); assert.equal(a.date, "2025-09-01"); });
ok("입고일이 없으면 발주일 + 가장 늦은 적용 업체 리드타임 + 해상·통관 = 예상 (12/1 + 25영업일, 12/25 성탄절 뺌)", () => {
  const a = C.poArrive(cardOk, { name: "2차", date: "2026-12-01" });
  assert.equal(a.st, "est"); assert.equal(a.lead, 20); assert.equal(a.ship, 5); assert.equal(a.name, "완제품 매입(가짜)");
  assert.equal(a.date, "2027-01-07"); });   // 12/2~24 = 17영업일(12/25 성탄절 뺌) · 12/28~31 = 21 · 1/1 신정 뺌 · 1/4~7 = 25
ok("영업일 계산 확인: 12/1 + 15영업일 = 12/22 · 12/15 + 10영업일 = 12/30 (12/25 뺌)", () => {
  const c1 = { rows: [R("r1", "기타", "가짜", {}, [V("A", 1, { lead: "10", ship: "5" })])] }, c2 = { rows: [R("r1", "기타", "가짜", {}, [V("A", 1, { lead: "2주" })])] };
  assert.equal(C.poArrive(c1, { date: "2026-12-01" }).date, "2026-12-22"); assert.equal(C.poArrive(c2, { date: "2026-12-15" }).date, "2026-12-30"); });
ok("발주일도 없으면 없음 (—) · 발주일만 있고 리드타임 없으면 '리드타임 입력 전'", () => {
  assert.equal(C.poArrive(cardOk, { name: "3차" }).st, "none");
  assert.equal(C.poArrive({ rows: [R("r1", "기타", "가짜")] }, { date: "2026-12-01" }).st, "nolead"); });
ok("1회 비용·운임·관세 줄은 입고 계산 밖 · 적용 업체(sel)만 봄", () => {
  const c = { rows: [R("r1", "기타", "가짜", { sel: "B" }, [V("A", 1, { lead: "50" }), V("B", 1, { lead: "3" })]), R("r2", "1회 비용", "금형", { per: "1회" }, [V("A", 1, { lead: "90" })])] };
  const a = C.poArrive(c, { date: "2026-12-01" }); assert.equal(a.lead, 3); assert.equal(a.vid, "B"); assert.equal(a.date, "2026-12-04"); });

console.log("■ 리드타임 말풍선");
ok("숫자 · 해상·통관 · 비었음 · 못 읽음 · 1회 비용 줄 = 빈 글", () => {
  assert.equal(C.leadTip(R("r", "용기", "가짜", {}, [V("A", 1, { lead: "10" })])), "리드타임 10영업일");
  assert.equal(C.leadTip(R("r", "용기", "가짜", {}, [V("A", 1, { lead: "2주", ship: "5" })])), "리드타임 10영업일 + 해상·통관 5영업일");
  assert.equal(C.leadTip(R("r", "용기", "가짜")), "리드타임 입력 전");
  assert.ok(/확인 필요/.test(C.leadTip(R("r", "용기", "가짜", {}, [V("A", 1, { lead: "빠르게" })]))));
  assert.equal(C.leadTip(R("r", "1회 비용", "금형")), ""); });

console.log("■ 입고일(실제) 칸 = 저장 · 이력 · 원가 그대로");
ok("날짜 맞추기 (2025.9.1 → 2025-09-01) · 예전 차수 = 빈칸", () => {
  assert.equal(C.poVal("inDate", "2025.9.1"), "2025-09-01"); assert.equal(C.poNorm({ name: "1차" }).inDate, ""); assert.equal(C.PO_LB.inDate, "입고일(실제)"); });
ok("고치면 그 차수 이력에 고치기 전 값 (지우기 없음)", () => {
  const cur = { list: [{ id: "p1", name: "1차", st: "done", date: "2025-07-22", hist: [] }] };
  const r = C.poMerge(cur, [{ id: "p1", set: { inDate: { from: "", to: "2025-09-01" } } }], null, { at: "2026-12-10T00:00:00Z", by: "가짜@x", why: "시험" });
  assert.equal(r.doc.list[0].inDate, "2025-09-01"); assert.deepEqual(JSON.parse(JSON.stringify(r.doc.list[0].hist[0].from)), { inDate: "" });
  const r2 = C.poMerge(r.doc, [{ id: "p1", set: { inDate: { from: "2025-09-01", to: "2025-09-03" } } }], null, { at: "2026-12-10T01:00:00Z", by: "가짜@x" });
  assert.equal(r2.doc.list[0].hist.length, 2); assert.equal(r2.doc.list[0].hist[1].from.inDate, "2025-09-01"); });
ok("입고일은 차수 원가 계산에 안 씀", () => {
  const p = { name: "1차", st: "done", date: "2025-07-22", qty: 1000, price: 2500 };
  assert.equal(C.poCalc(cardOk, p).unit, C.poCalc(cardOk, { ...p, inDate: "2025-09-01" }).unit); });
console.log(`납기 27) 시험 ${n}개 통과`);
