// 분해원가 '견적 근거' 시험 (가짜 데이터) — 2026-12-07 송희님 16
// 📎 근거(보관 파일·링크·노션·하이웍스) · 근거 없음 · 첫 파일 외 n개 · 근거 보기 주소 · PC 폴더 경로 · 엑셀 file:/// 링크
// 사용: node evid_test.js [pourstore-cost.html]
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const file = process.argv[2] || path.join(__dirname, "..", "..", "pourstore-cost.html");
const src = fs.readFileSync(file, "utf8").match(/<script id="pcc-core">([\s\S]*?)<\/script>/)[1];
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const C = ctx.PCC;
let n = 0; const ok = (name, f) => { f(); n++; console.log("  ✓", name); };

const V = (vid, o = {}) => ({ vid, alias: "", price: 100, vat: "V-", cur: "", qd: "", ...o });
const R = (id, name, vendors, sel = "A") => C.syncRow({ id, kind: name, name, inMfg: "별도", per: "개당", usage: 1, st: "", sel, vendors });
const F = (name, key, o = {}) => ({ id: "f" + key, name, kind: "r2", key: "quote/" + key + ".pdf", size: 1000, ...o });

console.log("■ 줄 하나의 근거");
ok("보관 파일 2개(1개는 뺀 것) → 파일 1개 · 근거 있음", () => {
  const e = C.evidOf(V("A"), [F("견적 A.pdf", "aa"), F("옛 견적.pdf", "bb", { del: true })]);
  assert.equal(e.files.length, 1); assert.equal(e.files[0].name, "견적 A.pdf"); assert.equal(e.none, false); });
ok("출처 글의 하이웍스 문서 번호 + 근거 칸 하이웍스 항목 → 둘 다 · 같은 번호는 한 번", () => {
  const e = C.evidOf(V("A", { qd: "2026-11-20 견적 · 하이웍스 TEST-0001" }), [{ kind: "hw", name: "하이웍스 TEST-0002" }, { kind: "hw", name: "하이웍스 TEST-0001" }]);
  assert.equal(e.hw, "하이웍스 TEST-0001 · 하이웍스 TEST-0002"); assert.equal(e.files.length, 0); assert.equal(e.none, false); });
ok("노션 견적(nid 또는 노션 주소)만 있어도 근거 있음", () => {
  assert.equal(C.evidOf(V("A", { nid: "n1" }), []).none, false);
  const e = C.evidOf(V("A"), [], "https://www.notion.so/test"); assert.equal(e.nurl, "https://www.notion.so/test"); assert.equal(e.none, false); });
ok("아무것도 없으면 '근거 없음'(none)", () => { assert.equal(C.evidOf(V("A", { qd: "견적" }), []).none, true); assert.equal(C.evidOf(null, null).none, true); });

console.log("■ 카드 근거 모음");
const card = { rows: [R("r1", "OEM 단가", [V("A"), V("B")]), R("r2", "용기", [V("A")], "A"), R("r3", "라벨", [V("A")])] };
const nm = { vfiles: { r1: { A: [F("공장 견적.pdf", "same")], B: [F("B사 견적.pdf", "bsa")] }, r2: { A: [F("공장 견적(사본).pdf", "same"), F("용기 견적.png", "png")] } } };
ok("적용 업체 근거만 · 같은 파일(같은 key)은 한 번 · 근거 없는 줄도 rows 에 남음", () => {
  const e = C.cardEvid(card, nm);
  assert.equal(e.rows.length, 3); assert.equal(e.files.length, 2);
  assert.deepEqual(Array.from(e.files, (f) => f.key), ["quote/same.pdf", "quote/png.pdf"]);
  assert.ok(!e.files.some((f) => f.name === "B사 견적.pdf"), "적용 아닌 업체 파일은 안 들어감");
  assert.equal(e.rows[2].none, true); assert.equal(e.none, false); });
ok("카드 전체에 근거가 하나도 없으면 none · 줄 없는 카드도 none", () => {
  assert.equal(C.cardEvid(card, {}).none, true); assert.equal(C.cardEvid({ rows: [] }, nm).none, true); });
ok("엑셀 글자: 첫 파일 + '외 n개'", () => {
  assert.equal(C.evidTxt([{ name: "a.pdf" }, { name: "b.png" }, { name: "c.pdf" }]), "a.pdf 외 2개"); assert.equal(C.evidTxt([{ name: "a.pdf" }]), "a.pdf"); assert.equal(C.evidTxt([]), ""); });

console.log("■ 링크");
const BASE = "https://example.pages.dev/pourstore-cost.html";
ok("근거 보기 주소 = 분해원가 화면 #ev=1&c=&r=&v=&f= (파일 key 는 주소용으로 바꿈)", () => {
  const u = C.evidUrl(BASE, { c: "bm1", r: "r1", v: "A", f: "quote/ab.pdf" });
  assert.equal(u, BASE + "#ev=1&c=bm1&r=r1&v=A&f=quote%2Fab.pdf"); });
ok("첫 근거 링크: 보관 파일 = 근거 보기 주소 · 링크 파일 = 그 주소 · 파일 없고 노션 = 노션 주소 · 없으면 빈 글자", () => {
  assert.ok(C.evidLink(BASE, C.evidOf(V("A"), [F("x.pdf", "xx")]), { c: "c1", r: "r1", v: "A" }).includes("#ev=1&c=c1&r=r1&v=A&f=quote%2Fxx.pdf"));
  assert.equal(C.evidLink(BASE, C.evidOf(V("A"), [{ name: "드라이브", kind: "link", url: "https://drive.example/x" }])), "https://drive.example/x");
  assert.equal(C.evidLink(BASE, C.evidOf(V("A"), [], "https://www.notion.so/q")), "https://www.notion.so/q");
  assert.equal(C.evidLink(BASE, C.evidOf(V("A"), [])), ""); });

console.log("■ PC 폴더");
ok("뿌리 경로: 저장값 없으면 기본값(송희님 PC 폴더)", () => {
  assert.equal(C.pcRootOf(null), C.PC_ROOT_DEF); assert.equal(C.pcRootOf({ pcRoot: "  " }), C.PC_ROOT_DEF); assert.equal(C.pcRootOf({ pcRoot: "D:\\시험" }), "D:\\시험");
  assert.ok(C.PC_ROOT_DEF.endsWith("0. 원가 대조 검토_1207_v2\\")); });
ok("폴더 이름만 = 뿌리 + 이름(끝 \\ 정리) · 드라이브·\\\\서버부터 = 그대로 · 비면 빈 글자", () => {
  assert.equal(C.pcPath("D:\\시험\\", "001_제품_1L"), "D:\\시험\\001_제품_1L");
  assert.equal(C.pcPath("D:\\시험", "\\001_제품_1L"), "D:\\시험\\001_제품_1L");
  assert.equal(C.pcPath("D:\\시험", "E:\\다른 곳"), "E:\\다른 곳");
  assert.equal(C.pcPath("D:\\시험", "\\\\NAS\\공유"), "\\\\NAS\\공유");
  assert.equal(C.pcPath("D:\\시험", ""), ""); });
ok("엑셀 file:/// 링크: # · % · 빈칸 · ? 만 바꾸고 한글은 그대로 · 끝에 /", () => {
  assert.equal(C.fileUri("D:\\시험\\원가 근거#1\\001_제품 1L"), "file:///D:/시험/원가%20근거%231/001_제품%201L/");
  assert.equal(C.fileUri("C:\\a\\100%\\b?"), "file:///C:/a/100%25/b%3F/");
  assert.equal(C.fileUri("\\\\NAS\\공유"), "file://NAS/공유/");
  assert.equal(C.fileUri(""), ""); });

console.log(`✓ ${n}가지 모두 통과`);
