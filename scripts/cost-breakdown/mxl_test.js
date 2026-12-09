// 26) 상품 MASTER 엑셀 2종 · 본부장 파일 맞추기 시험 (가짜 데이터) — 2026-12-09 송희님
//  · 블록(pcc-mxl)이 분해원가·대시보드 두 파일에 똑같이 들어 있는지
//  · 전체용 25칸 · 공유용 19칸 · 4행 칸 이름 그대로 · 3행 묶음 · 마지막 3칸 숨김 · KEY = 코드마다 한 줄
//  · 공유용 파일을 다시 열어 훑기: 원가 칸 이름 0 · 업체 이름 0 · 원가 숫자 0
//  · 빈칸 규칙('(분해원가)' 꼬리표·확인 필요·입력 전·해당 없음·0원) · 바코드(내부 물류용) = 3PL 물류코드만
//  · 본부장 파일 맞추기: KEY(여러 코드 모두)·3PL 코드로만 짝 · 이름으로는 안 짝 · 빈 칸 = 안 바꿈 · 규격 바뀌는데 색상 빔 = 경고
// 사용: node mxl_test.js [저장할 폴더]  (폴더를 주면 가짜 엑셀 2개를 거기 저장)
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "";
const blk = (f, id) => { const m = fs.readFileSync(path.join(ROOT, f), "utf8").match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`)); assert(m, `${f} 에 ${id} 블록 없음`); return m[1]; };
let n = 0; const ok = (name, f) => { f(); n++; console.log("  ✓", name); };

console.log("■ 두 화면 같은 블록");
ok("pcc-mxl 블록이 분해원가·대시보드에 똑같이 들어 있음", () => { assert.equal(blk("pourstore-cost.html", "pcc-mxl"), blk("pourstore-pricing-dashboard.html", "pcc-mxl")); });
const ctx = { console, TextEncoder }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(blk("pourstore-cost.html", "pcc-core"), ctx); vm.runInContext(blk("pourstore-cost.html", "pcc-mxl"), ctx);
const M = ctx.MXL, C = ctx.PCC;

// ── 가짜 데이터 (실제 업체·원가 아님) ──
const VEND = ["가짜공장갑", "가짜인쇄을", "가짜포워더병", "가짜본부장공급정", "가짜가격표제조무"];
const R = (id, kind, price, extra = {}) => C.syncRow({ id, kind, name: kind, inMfg: "별도", includes: [], per: "개당", usage: 1, st: "", sel: "A", vendors: [{ vid: "A", alias: "Z사", price, vat: "V-", cur: "", qd: "2026-12-01" }], ...extra });
const card = { id: "fkA", prodKey: "실링|씰맥스(가짜)|회색 0.5L", round: "1차", item: "씰맥스(가짜)", spec: "회색 0.5L", method: "oem", qty: 1000, shelfD: 24,
  rows: [R("r1", "OEM 단가", 3456.78), R("r2", "라벨", 123.45), R("r3", "수입 물류", 98.76)] };
const cardQ = { id: "fkB", prodKey: "바닥|미끄럼(가짜)|투명 300g", round: "1차", item: "미끄럼(가짜)", spec: "투명 300g", method: "oem", qty: "", rows: [R("r1", "OEM 단가", 777.77)] };
const idx = M.cardIdx([card, cardQ, { id: "del", prodKey: "실링|씰맥스(가짜)|회색 0.5L", round: "9차", deleted: true, rows: [] }]);
const nmA = { vsup: { r1: { A: VEND[0] }, r2: { A: VEND[1] }, r3: { A: VEND[2] } } };
const S1 = { mkey: "PS-001, PS-001B, PS-001C", p3: "BZLG03031", brand: ["POUR스토어"], name: "씰맥스(가짜)", l1: "POUR공법", l2: "실링", l3: "", mat: "수성", opt: "회색", spec: "0.5L",
  shelfD: "", cardShelfD: 24, lcode: "BZLG03031", stock: 120, card: idx["실링|씰맥스(가짜)|회색 0.5L"], pt: 5000, mfg: "", nm: nmA, sups: {}, hsup: VEND[3] };
const S2 = { mkey: "", p3: "03032", brand: ["POUR스토어"], name: "미끄럼(가짜)", l1: "POUR공법", l2: "바닥", l3: "논슬립", mat: "유성", opt: "", spec: "투명 300g",
  shelfD: 36, cardShelfD: 24, lcode: "", stock: "", card: idx["바닥|미끄럼(가짜)|투명 300g"], pt: 4321.99, mfg: VEND[4] + " (분해원가)", nm: {}, sups: {}, hsup: "확인 필요" };
const S3 = { mkey: "", p3: "", brand: ["GROHOME"], name: "세트(가짜)", l1: "POUR공법", l2: "시공 세트", l3: "", mat: "", opt: "입력 전", spec: "해당 없음",
  shelfD: "", cardShelfD: null, lcode: "", stock: 0, card: null, pt: 0, mfg: "", nm: {}, sups: {}, hsup: "" };
const SRCS = [S1, S2, S3];

console.log("■ 칸 · 묶음 · 칸 이름");
const H25 = ["재고·품목코드 (KEY)", "통합 예정코드", "코드 적용 시작일", "브랜드", "상품명 (원본/기준)", "대분류(안)", "중분류(안)", "소분류(안)", "색상·옵션", "규격·용량", "유통기한 기준\n(개월)", "인증·신고 번호",
  "상품원가\n(VAT 제외)", "부자재원가\n(VAT 제외)", "물류비\n(VAT 제외)", "총상품원가\n(VAT 제외)", "바코드(내부 물류용)", "재고관리 주체", "제조사", "공급처", "원산지/제조국", "현재 재고(개)", "상품 크기", "출고박스 크기", "중량"];
const SECRET_H = ["상품원가\n(VAT 제외)", "부자재원가\n(VAT 제외)", "물류비\n(VAT 제외)", "총상품원가\n(VAT 제외)", "제조사", "공급처"];
ok("전체용 25칸 · 공유용 19칸 (원가 4칸·제조사·공급처 칸이 아예 없음)", () => {
  assert.deepEqual(M.colsFor("full").map((c) => c[1]), H25);
  assert.deepEqual(M.colsFor("share").map((c) => c[1]), H25.filter((h) => !SECRET_H.includes(h)));
  assert.equal(M.colsFor("share").length, 19); assert.deepEqual(M.SECRET, ["cp", "cs", "cl", "tot", "mfg", "sup"]); });
ok("3행 묶음 (전체용 A~C 코드정보 … W~Y 나중에 채움 · 공유용은 원가정보 없음 · 제조정보 = 원산지·현재 재고)", () => {
  const g = (k) => { const o = []; M.colsFor(k).forEach((c) => { const l = o[o.length - 1]; if (l && l[0] === c[2]) l[1]++; else o.push([c[2], 1]); }); return o.map((x) => x.join(":")).join(" "); };
  assert.equal(g("full"), "코드정보:3 상품 기본정보:5 상품정보:4 원가정보:4 재고·물류정보:2 제조정보:4 나중에 채움 (숨김):3");
  assert.equal(g("share"), "코드정보:3 상품 기본정보:5 상품정보:4 재고·물류정보:2 제조정보:2 나중에 채움 (숨김):3");
  assert.deepEqual(M.colsFor("share").filter((c) => c[2] === "제조정보").map((c) => c[1]), ["원산지/제조국", "현재 재고(개)"]); });

// ── 아주 작은 xlsx 읽기 (압축 없는 zip · 이 블록이 만든 파일 전용) ──
function unzip(b) { const out = {}; let p = 0; const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  while (p + 30 <= b.length && dv.getUint32(p, true) === 0x04034b50) { const sz = dv.getUint32(p + 18, true), nl = dv.getUint16(p + 26, true), el = dv.getUint16(p + 28, true);
    const name = Buffer.from(b.subarray(p + 30, p + 30 + nl)).toString("utf8"), d0 = p + 30 + nl + el; out[name] = Buffer.from(b.subarray(d0, d0 + sz)).toString("utf8"); p = d0 + sz; }
  return out; }
const unx = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
function readSheet(bytes) { const z = unzip(bytes), x = z["xl/worksheets/sheet1.xml"], rows = {};
  for (const m of x.matchAll(/<c r="([A-Z]+)(\d+)" s="(\d+)"(?: t="inlineStr")?(?:\/>|>(?:<v>([^<]*)<\/v>|<is><t[^>]*>([\s\S]*?)<\/t><\/is>)<\/c>)/g)) {
    const [, col, r, st, v, t] = m; (rows[r] = rows[r] || {})[col] = { s: +st, v: v != null ? Number(v) : t != null ? unx(t) : "" }; }
  return { z, x, rows }; }
const colIdx = (L) => L.split("").reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const rowVals = (rw, n) => { const a = Array(n).fill(""); Object.entries(rw || {}).forEach(([c, o]) => { a[colIdx(c)] = o.v; }); return a; };

const DAY = "2026-12-09", SA = [{ brand: "POUR스토어", at: "2026-12-08T09:00:00.000Z" }];
const full = M.build(SRCS, { kind: "full", day: DAY, stockAt: SA }), share = M.build(SRCS, { kind: "share", day: DAY, stockAt: SA });
const F = readSheet(full.bytes), SH = readSheet(share.bytes);

console.log("■ 파일 모양");
ok("시트 이름 '상품 MASTER' · 1행 제목(전체용/공유용 · 받은 날짜 · 재고 기준일) · 4행 칸 이름 그대로 · 5행부터 값", () => {
  assert.match(F.z["xl/workbook.xml"], /<sheet name="상품 MASTER"/);
  assert.equal(F.rows[1].A.v, "상품 MASTER · 전체용(대외비) · 받은 날짜 2026-12-09 · 재고 기준일 2026-12-08 (POUR스토어)");
  assert.equal(SH.rows[1].A.v, "상품 MASTER · 공유용 · 받은 날짜 2026-12-09 · 재고 기준일 2026-12-08 (POUR스토어)");
  assert.deepEqual(rowVals(F.rows[4], 25), H25); assert.deepEqual(rowVals(SH.rows[4], 19), H25.filter((h) => !SECRET_H.includes(h)));
  assert.equal(full.name, "상품MASTER_전체용_대외비_20261209.xlsx"); assert.equal(share.name, "상품MASTER_공유용_20261209.xlsx"); });
ok("3행 묶음 칸 합침 · 틀 고정 4행 · 필터 · 마지막 3칸 숨김", () => {
  for (const m of ["A3:C3", "D3:H3", "I3:L3", "M3:P3", "Q3:R3", "S3:V3", "W3:Y3"]) assert(F.x.includes(`<mergeCell ref="${m}"/>`), m);
  for (const m of ["A3:C3", "D3:H3", "I3:L3", "M3:N3", "O3:P3", "Q3:S3"]) assert(SH.x.includes(`<mergeCell ref="${m}"/>`), "공유 " + m);
  assert(F.x.includes('ySplit="4"') && F.x.includes('<autoFilter ref="A4:Y'));
  const hid = (x) => [...x.matchAll(/<col min="(\d+)"[^>]*hidden="1"/g)].map((m) => +m[1]);
  assert.deepEqual(hid(F.x), [23, 24, 25]); assert.deepEqual(hid(SH.x), [17, 18, 19]); });

console.log("■ 값 (KEY · 빈칸 규칙 · 원가)");
const fullRows = Object.keys(F.rows).map(Number).filter((r) => r >= 5).sort((a, b) => a - b).map((r) => rowVals(F.rows[r], 25));
const H = (h) => H25.indexOf(h);
ok("KEY = 재고·품목코드(코드마다 한 줄 · 같은 제품 값 반복) → 비면 3PL 코드 · 둘 다 없으면 빈칸 한 줄", () => {
  assert.equal(fullRows.length, 5); assert.deepEqual(fullRows.map((r) => r[0]), ["PS-001", "PS-001B", "PS-001C", "03032", ""]);
  assert.deepEqual(fullRows[0].slice(1), fullRows[1].slice(1)); assert.deepEqual(fullRows[0].slice(1), fullRows[2].slice(1)); });
ok("통합 예정코드·코드 적용 시작일·인증·재고관리 주체·원산지 = 빈칸 (대시보드에 칸 없음)", () => {
  fullRows.forEach((r) => ["통합 예정코드", "코드 적용 시작일", "인증·신고 번호", "재고관리 주체", "원산지/제조국", "상품 크기", "출고박스 크기", "중량"].forEach((h) => assert.equal(r[H(h)], "", h))); });
ok("소분류 = 분류 소분류 → 비면 소재 · 유통기한 = 상품 마스터 표시 기간 → 비면 분해원가 카드", () => {
  assert.equal(fullRows[0][H("소분류(안)")], "수성"); assert.equal(fullRows[3][H("소분류(안)")], "논슬립");
  assert.equal(fullRows[0][H("유통기한 기준\n(개월)")], 24); assert.equal(fullRows[3][H("유통기한 기준\n(개월)")], 36); assert.equal(fullRows[4][H("유통기한 기준\n(개월)")], ""); });
ok("'(분해원가)' 꼬리표 뺌 · 확인 필요·입력 전·해당 없음 → 빈칸 · 재고 0도 숫자 그대로(빈 값만 빈칸)", () => {
  assert.equal(fullRows[3][H("제조사")], VEND[4]); assert.equal(fullRows[3][H("공급처")], ""); assert.equal(fullRows[4][H("색상·옵션")], ""); assert.equal(fullRows[4][H("규격·용량")], "");
  assert.equal(fullRows[0][H("현재 재고(개)")], 120); assert.equal(fullRows[3][H("현재 재고(개)")], ""); assert.equal(fullRows[4][H("현재 재고(개)")], 0);
  assert.equal(M.txt("확인 필요"), ""); assert.equal(M.txt("입력 전"), ""); assert.equal(M.txt("해당 없음"), ""); assert.equal(M.txt("가짜 (분해원가)"), "가짜"); });
ok("원가 = 카드 '지금 기준'(본품·부자재·물류·1회 · 소수 둘째 자리 숫자 · #,##0.00) · 수량 필요 카드 = 총상품원가만 가격정책표 · 0원 = 빈칸", () => {
  const r = fullRows[0], b = C.buySplit(card, C.cardCalc(card));
  assert.equal(r[H("상품원가\n(VAT 제외)")], Math.round(b.main * 100) / 100); assert.equal(r[H("부자재원가\n(VAT 제외)")], 123.45); assert.equal(r[H("물류비\n(VAT 제외)")], 98.76);
  assert.equal(r[H("총상품원가\n(VAT 제외)")], Math.round(b.unit * 100) / 100); assert.equal(Math.round(b.unit * 100) / 100, 3678.99);
  assert.deepEqual([3, 4].map((i) => [fullRows[i][H("상품원가\n(VAT 제외)")], fullRows[i][H("총상품원가\n(VAT 제외)")]]), [["", 4321.99], ["", ""]]);
  assert.equal(F.rows[5].P.s, 5); assert(F.z["xl/styles.xml"].includes('formatCode="#,##0.00"')); assert.equal(typeof F.rows[5].P.v, "number"); });
ok("제조사 = 실제 제조사(카드 OEM 단가 줄 적용 업체) · 공급처 = 공급처(본부장 기준)", () => {
  assert.equal(fullRows[0][H("제조사")], VEND[0]); assert.equal(fullRows[0][H("공급처")], VEND[3]); });
ok("바코드(내부 물류용) = 3PL 물류코드만 (비면 빈칸 · 3PL 코드로 'BZLG…'를 만들지 않음)", () => {
  assert.equal(fullRows[0][H("바코드(내부 물류용)")], "BZLG03031"); assert.equal(fullRows[3][H("바코드(내부 물류용)")], ""); assert(!F.x.includes("BZLG03032")); });

console.log("■ 공유용 다시 열어 훑기");
const allTxt = Object.values(SH.z).join("\n");
ok("원가 칸 이름 0 · 업체 이름 0 · 원가 숫자 0", () => {
  for (const h of ["상품원가", "부자재원가", "물류비", "총상품원가", "제조사", "공급처", "원가정보"]) assert(!allTxt.includes(h), "칸 이름 " + h);
  for (const v of VEND) assert(!allTxt.includes(v), "업체 " + v);
  for (const v of ["3456.78", "123.45", "98.76", "3678.99", "4321.99", "777.77", "5000"]) assert(!allTxt.includes(v), "숫자 " + v); });
ok("공유용 recOf 는 원가·제조사·공급처 자리를 아예 안 읽음 (읽으면 터지는 가짜로 확인)", () => {
  const trap = { ...S1 }; for (const k of ["card", "pt", "mfg", "nm", "sups", "hsup"]) Object.defineProperty(trap, k, { get() { throw new Error("공유용이 " + k + " 를 읽음"); } });
  const r = M.recOf(trap, "share"); assert.equal(Object.keys(r).filter((k) => M.SECRET.includes(k)).length, 0); M.build([trap], { kind: "share", day: DAY }); });

console.log("■ 현재 재고 · 카드 고르기");
ok("현재 재고 = 공용 재고 로트 중 3PL 코드가 같은 것 합 (03031 ↔ BZLG03031)", () => {
  const st = M.stockMap([{ code: "BZLG03031", qty: 70 }, { code: "03031", qty: 50 }, { code: "99999", qty: 9 }], { "실링|씰맥스(가짜)|회색 0.5L": "03031" }); assert.deepEqual(JSON.parse(JSON.stringify(st)), { "실링|씰맥스(가짜)|회색 0.5L": 120 }); });
ok("휴지통 카드는 안 고름", () => { assert.equal(idx["실링|씰맥스(가짜)|회색 0.5L"].id, "fkA"); });

console.log("■ 본부장 파일 맞추기 (planMatch)");
const prods = [
  { k: "실링|씰맥스(가짜)|회색 0.5L", cat: "실링", name: "씰맥스(가짜)", spec: "회색 0.5L", mkey: "PS-001, PS-001B", p3: "03031", shelf: 24, opt: "", hsup: "", lcode: "" },
  { k: "바닥|미끄럼(가짜)|투명 300g", cat: "바닥", name: "미끄럼(가짜)", spec: "투명 300g", mkey: "", p3: "BZLG03032", shelf: null, opt: "투명", hsup: "가짜옛공급", lcode: "" },
  { k: "바닥|미끄럼(가짜)|300g", cat: "바닥", name: "미끄럼(가짜)", spec: "300g", mkey: "PS-009", p3: "", shelf: null, opt: "", hsup: "", lcode: "" },
  { k: "실링|이름만같음(가짜)|1L", cat: "실링", name: "이름만같음(가짜)", spec: "1L", mkey: "", p3: "", shelf: null, opt: "", hsup: "", lcode: "" }];
const aoa = [["상품 MASTER · 본부장"], [], ["코드정보"], ["재고·품목코드 (KEY)", "상품명 (원본/기준)", "규격·용량", "유통기한 기준\n(개월)", "색상·옵션", "공급처", "바코드(내부 물류용)"],
  ["PS-001B", "씰맥스(가짜)", "0.5L", "24", "", "가짜본부장공급정", "BZLG03031"],   // 둘째 코드로도 짝 · 규격 바뀌는데 색상 빔 → 경고
  ["PS-001", "씰맥스(가짜)", "0.5L", "", "", "가짜다른공급", ""],                         // 같은 제품 다른 코드 줄 · 값 다름 → dup
  ["BZLG03032", "", "300g", "", "", "", ""],                                          // 3PL 코드로 짝 · 규격 300g → 이미 있는 제품과 겹침 = 못 바꿈
  ["03032", "", "", "", "", "", ""],                                                 // 같은 제품 · 파일 칸 비면 안 바꿈
  ["NOPE-1", "이름만같음(가짜)", "1L", "12", "", "", ""],                               // 이름이 같아도 KEY 가 없으면 짝 안 지음
  ["", "키 없는 줄", "", "", "", "", ""]];
const pf = M.parseFile(aoa), plan = M.planMatch(pf.rows, prods);
ok("4행 칸 이름 찾기 · 5행부터", () => { assert.equal(pf.err, ""); assert.equal(pf.rows.length, 6); assert.equal(pf.rows[0].row, 5); assert.equal(pf.rows[0].key, "PS-001B"); });
ok("KEY(여러 코드 모두)·3PL 코드로만 짝 · 이름으로는 안 짝", () => {
  assert.deepEqual(plan.list.map((x) => [x.fileKey, x.by, x.k]), [["PS-001B", "KEY", prods[0].k], ["BZLG03032", "3PL", prods[1].k]]);
  assert.deepEqual(plan.miss.map((m) => [m.row, m.why]), [[9, "맞는 제품 없음"], [10, "KEY 없음"]]); });
ok("빈 파일 칸 = 안 바꿈 · 바뀌는 칸만 전 → 후", () => {
  const a = plan.list[0]; assert.deepEqual(Object.keys(a.ch).sort(), ["hsup", "lcode", "spec"]); assert.deepEqual(a.ch.spec, { from: "회색 0.5L", to: "0.5L" }); assert.deepEqual(a.ch.hsup, { from: "", to: "가짜본부장공급정" });
  assert.deepEqual(plan.count, { name: 0, spec: 2, shelf: 0, opt: 0, hsup: 1, lcode: 1 }); });
ok("규격이 바뀌는데 색상·옵션이 비게 됨 = 주황 경고 · 같은 제품 다른 코드 줄 값이 다름 = 경고", () => {
  assert(plan.list[0].warn.includes("opt")); assert(plan.list[0].warn.includes("dup")); assert.equal(plan.list[0].also.length, 1);
  assert(!plan.list[1].warn.includes("opt")); });   // 색상 '투명'이 남음
ok("새 상품명·규격이 이미 있는 제품과 겹치면 못 바꿈", () => { assert.equal(plan.list[1].err, "같은 상품명·규격 제품이 이미 있어요"); });
ok("원가·제조사·실제 공급사·상품 바코드는 맞추기 칸에 없음", () => { assert.deepEqual(M.MATCH_F.map((f) => f[0]), ["name", "spec", "shelf", "opt", "hsup", "lcode"]); });

if (OUT) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, "가짜_" + full.name), full.bytes); fs.writeFileSync(path.join(OUT, "가짜_" + share.name), share.bytes); console.log(`  (가짜 엑셀 2개 저장: ${OUT})`); }
console.log(`\n상품 MASTER 26) 시험 ${n}개 통과`);
