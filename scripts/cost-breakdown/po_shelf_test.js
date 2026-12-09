// 분해원가 '발주 차수' 23) 시험 (가짜 숫자) — 2026-12-08 송희님
//  · 매입에 포함된 부자재 (차수 buyInc → 비면 카드 '포함된 것' → 비면 '확인 필요') · 말풍선 글 · 표시(포함/별도/?)
//  · 생산일자 + 유통기간(개월) − 1일 = 유통기한 (말일 맞춤) · 남은 개월(6개월 이하 주황 · 지나면 빨강)
//  · 원가 계산은 안 바뀜 · 엑셀 칸·원래 값·고친 칸 이력
// 사용: node po_shelf_test.js [pourstore-cost.html]
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const file = process.argv[2] || path.join(__dirname, "..", "..", "pourstore-cost.html");
const src = fs.readFileSync(file, "utf8").match(/<script id="pcc-core">([\s\S]*?)<\/script>/)[1];
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const C = ctx.PCC;
let n = 0; const ok = (name, f) => { f(); n++; console.log("  ✓", name); };
const A = (x) => Array.from(x);

// 가짜 카드: 롤러일체형 페인트 백색 500g (가짜 값) · 본품 줄 '포함된 것' = 단상자 · 설명서
const R = (id, kind, price, o = {}) => C.syncRow({ id, kind, name: o.name || kind, inMfg: o.inMfg || "별도", includes: o.includes || [], per: "개당", usage: 1, st: "", sel: "A", vendors: [{ vid: "A", alias: "", price, vat: "V-", cur: "", qd: "2026-12-01" }] });
const card = (inc) => ({ id: "t1", brand: "가짜브랜드", item: "롤러일체형 페인트", spec: "백색 500g", round: "1차", method: "imp", qty: 1000, fx: {}, shelfD: 24,
  rows: [R("r1", "OEM 단가", 2000, { includes: inc == null ? ["단상자", "설명서"] : inc }), R("r2", "라벨", 30)] });

console.log("■ 매입에 포함된 부자재 — 저장 글자 맞추기");
ok("고르기 순서대로 · 같은 뜻이면 같은 글자", () => {
  assert.equal(C.poIncVal(["롤러헤드", "스티커라벨 앞", "단상자"]), "스티커라벨 앞 · 단상자 · 롤러헤드");
  assert.equal(C.poIncVal("단상자, 스티커라벨(앞/뒤) · 롤러 헤드"), "스티커라벨 앞 · 스티커라벨 뒤 · 단상자 · 롤러헤드");
  assert.equal(C.poIncVal("설명서 · 기타: 롤러 커버"), "설명서 · 롤러 커버");
  assert.equal(C.poIncVal("미포함"), "미포함"); assert.equal(C.poIncVal("확인 필요"), "확인 필요"); assert.equal(C.poIncVal(""), "");
  assert.equal(C.poIncVal("단상자 · 미포함"), "단상자");   // 고른 것이 있으면 그것만
  assert.equal(C.poNorm({ buyInc: "설명서,단상자" }).buyInc, "단상자 · 설명서"); });
ok("말풍선 글 · 표시: 포함 / 별도 / ?", () => {
  const c = card();
  const a = C.poBuyInc(c, { buyInc: "스티커라벨 앞 · 스티커라벨 뒤 · 단상자 · 설명서 · 롤러헤드" });
  assert.equal(a.st, "inc"); assert.equal(a.src, "po"); assert.equal(C.poIncTip(a), "부자재 포함: 스티커라벨(앞/뒤) · 단상자 · 설명서 · 롤러헤드"); assert.equal(C.PO_INC_MK[a.st], "포함");
  const b = C.poBuyInc(c, { buyInc: "미포함" }); assert.equal(C.poIncTip(b), "부자재 미포함 (따로 산 부자재는 부자재 칸)"); assert.equal(C.PO_INC_MK[b.st], "별도");
  const d = C.poBuyInc(c, { buyInc: "확인 필요" }); assert.equal(C.poIncTip(d), "부자재 포함 여부 확인 필요"); assert.equal(C.PO_INC_MK[d.st], "?");
  assert.equal(C.poIncShow(["스티커라벨 뒤", "단상자"]), "스티커라벨(뒤) · 단상자"); });
ok("차수 값이 비면 카드 '포함된 것' · 그것도 비면 '확인 필요' · '지금 기준' 줄 = 카드 값", () => {
  const e = C.poBuyInc(card(), { buyInc: "" }); assert.equal(e.st, "inc"); assert.equal(e.src, "card"); assert.deepEqual(A(e.items), ["단상자", "설명서"]);
  const f = C.poBuyInc(card([]), { buyInc: "" }); assert.equal(f.st, "chk"); assert.equal(f.src, "");
  const g = C.poBuyInc(card(), null); assert.equal(g.src, "card"); assert.equal(C.poIncTip(g), "부자재 포함: 단상자 · 설명서"); });
ok("원가 계산은 그대로 (매입에 포함된 부자재는 보여 주기만)", () => {
  const p = { name: "1차", st: "done", qty: 1000, price: 2000, logi: 100, incSub: true };
  assert.equal(C.poCalc(card(), p).unit, C.poCalc(card(), { ...p, buyInc: "미포함", mfg: "2025-08-08", shelfM: 12 }).unit); });

console.log("■ 유통기한 = 생산일자 + 유통기간(개월) − 1일");
ok("2025-08-08 + 24개월 = 2027-08-07", () => assert.equal(C.expDate("2025-08-08", 24), "2027-08-07"));
ok("말일 맞춤: 2025-08-31 + 6 → 2026-02-28 − 1 = 2026-02-27 · 2023-11-30 + 3 → 2024-02-29 − 1 = 2024-02-28", () => {
  assert.equal(C.expDate("2025-08-31", 6), "2026-02-27"); assert.equal(C.expDate("2023-11-30", 3), "2024-02-28"); assert.equal(C.expDate("2025-01-01", 12), "2025-12-31"); });
ok("빈 값·틀린 값 = 빈칸 (개월은 1 이상 정수)", () => { assert.equal(C.expDate("", 24), ""); assert.equal(C.expDate("2025-08-08", ""), ""); assert.equal(C.expDate("2025-08-08", 1.5), ""); assert.equal(C.expDate("2025-08-08", 0), ""); });
ok("차수 유통기간이 비면 카드 값(상품 마스터 → 분해원가 카드) · 있으면 차수 값", () => {
  const a = C.poShelf(card(), { mfg: "2025-08-08" }); assert.equal(a.exp, "2027-08-07"); assert.equal(a.src, "card"); assert.equal(a.m, 24);
  const b = C.poShelf(card(), { mfg: "2025-08-08" }, 36); assert.equal(b.exp, "2028-08-07");   // 상품 마스터 값 36
  const c = C.poShelf(card(), { mfg: "2026-03-15", shelfM: 12 }); assert.equal(c.exp, "2027-03-14"); assert.equal(c.src, "po"); });
ok("빠진 값 = '생산일자 입력 필요' / '유통기간 확인 필요'", () => {
  assert.equal(C.poShelf(card(), { mfg: "" }).t, "생산일자 입력 필요");
  assert.equal(C.poShelf({ ...card(), shelfD: "" }, { mfg: "2025-08-08" }).t, "유통기간 확인 필요");
  assert.equal(C.poShelf({ ...card(), shelfD: "" }, { mfg: "2025-08-08" }, null).need, "m"); });
ok("남은 때 (25 · 2026-12-09 확정): 지남 빨강 '기한 지남' · 6개월 이하 빨강 '임박' · 12개월 이하 주황 '주의' · 그 밖 표시 없음", () => {
  const T = "2026-12-08";
  const a = C.expLeft("2027-08-07", T); assert.equal(a.t, "7개월 남음"); assert.equal(a.c, "warn"); assert.equal(a.lb, "주의");
  const a2 = C.expLeft("2027-12-08", T); assert.equal(a2.t, "12개월 남음"); assert.equal(a2.c, "warn");
  const a3 = C.expLeft("2027-12-07", T); assert.equal(a3.t, "11개월 남음"); assert.equal(a3.lb, "주의");
  const a4 = C.expLeft("2028-01-08", T); assert.equal(a4.t, "13개월 남음"); assert.equal(a4.c, ""); assert.equal(a4.lb, "");
  const b = C.expLeft("2027-06-08", T); assert.equal(b.t, "6개월 남음"); assert.equal(b.c, "bad"); assert.equal(b.lb, "임박");
  const b2 = C.expLeft("2027-06-07", T); assert.equal(b2.t, "5개월 남음"); assert.equal(b2.c, "bad");
  const d = C.expLeft("2026-12-20", T); assert.equal(d.t, "12일 남음"); assert.equal(d.c, "bad"); assert.equal(d.lb, "임박");
  assert.equal(C.expLeft("2026-12-08", T).t, "오늘까지");
  const e = C.expLeft("2026-12-07", T); assert.equal(e.t, "기한 지남"); assert.equal(e.c, "bad"); assert.equal(e.lb, "기한 지남"); assert.equal(C.expLeft("", T), null); });
ok("색 기준은 설정으로 (cost-ref/schedule.exp) · 비면 6·12 · 주의가 임박보다 작으면 임박에 맞춤", () => {
  const T = "2026-12-08";
  assert.deepEqual({ ...C.expCut(null) }, { red: 6, warn: 12 }); assert.deepEqual({ ...C.expCut({ exp: { red: 3, warn: 9 } }) }, { red: 3, warn: 9 }); assert.deepEqual({ ...C.expCut({ red: 8, warn: 4 }) }, { red: 8, warn: 8 });
  assert.equal(C.expLeft("2027-06-08", T, { red: 3, warn: 9 }).lb, "주의"); assert.equal(C.expLeft("2027-10-08", T, { red: 3, warn: 9 }).lb, "");
  assert.equal(C.expLeft("2027-02-08", T, { exp: { red: 3, warn: 9 } }).lb, "임박"); });

console.log("■ 저장 · 엑셀");
ok("고치면 전 값이 그 차수 이력에 (다른 칸과 같은 방식) · 지우기 없음", () => {
  const cur = { list: [{ id: "p1", name: "1차", st: "done", hist: [] }] };
  const r = C.poMerge(cur, [{ id: "p1", set: { mfg: { from: "", to: "2025-08-08" }, buyInc: { from: "", to: "단상자,설명서" }, shelfM: { from: "", to: "24" } } }], null, { at: "2026-12-08T00:00:00Z", by: "t@x" });
  const p = r.doc.list[0]; assert.equal(p.mfg, "2025-08-08"); assert.equal(p.buyInc, "단상자 · 설명서"); assert.equal(p.shelfM, 24);
  assert.deepEqual(JSON.parse(JSON.stringify(p.hist[0].from)), { mfg: "", buyInc: "", shelfM: "" });
  const r2 = C.poMerge(r.doc, [{ id: "p1", set: { buyInc: { from: "단상자 · 설명서", to: "미포함" } } }], null, { at: "2026-12-08T01:00:00Z", by: "t@x" });
  assert.equal(r2.doc.list[0].buyInc, "미포함"); assert.equal(r2.doc.list[0].hist[1].from.buyInc, "단상자 · 설명서"); });
ok("엑셀 칸: 발주일 다음 생산일자 · 유통기간 · 유통기한(계산) · 매입에 포함된 부자재(흰 칸) · 원래 값 맨 끝", () => {
  const K = (k) => C.PO_XL.findIndex((d) => d[0] === k);
  assert.equal(K("mfg"), K("date") + 1); assert.equal(K("shelfM"), K("mfg") + 1); assert.equal(K("exp"), K("shelfM") + 1);
  assert.equal(C.PO_XL[K("mfg")][2], "po"); assert.equal(C.PO_XL[K("buyInc")][2], "po"); assert.equal(C.PO_XL[K("exp")][2], "calc");
  assert.deepEqual(A(C.PO_SNAP.slice(-3)), ["mfg", "shelfM", "buyInc"]); assert.equal(C.PO_SNAP_MIN, 15);
  const list = [{ id: "p1", name: "1차", st: "done", qty: 1000, price: 2000, mfg: "2025-08-08", buyInc: "단상자" }, { id: "p2", name: "2차", st: "done", qty: 1000, price: 2000 }];
  const rows = C.poXlRows([{ c: card(), doc: { list } }], {});
  assert.equal(rows[0][K("exp")].v, "2027-08-07"); assert.equal(rows[0][K("mfg")].v, "2025-08-08"); assert.equal(rows[0][K("buyInc")].v, "단상자");
  assert.equal(rows[1][K("exp")].v, "생산일자 입력 필요"); assert.equal(rows[2][K("exp")].v, "");   // 새 차수 자리
  const sn = JSON.parse(rows[0][K("snap")].v); assert.equal(sn[C.PO_SNAP.indexOf("mfg")], "2025-08-08"); assert.equal(sn[C.PO_SNAP.indexOf("buyInc")], "단상자");
  const rows2 = C.poXlRows([{ c: card(), doc: { list } }], { shelf: () => 36 }); assert.equal(rows2[0][K("exp")].v, "2028-08-07"); });

console.log(`\n발주 차수 23) 시험 ${n}개 통과`);
