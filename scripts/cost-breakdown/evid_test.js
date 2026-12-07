// 분해원가 '견적 근거' 시험 (가짜 데이터) — 2026-12-07 송희님 16 (바꿈: 파일을 올리지 않고 '근거 경로'만)
// 근거 경로 목록(| 구분) · 기준 폴더 + 상대경로 = 전체 경로 · #제조사 원본 · 하이웍스 · 예전 견적서 칸 파일 · 노션
// 📎 목록 순서 · 같은 근거 한 번 · 엑셀 글자(첫 파일 외 n개)·링크(file:/// · 기준 폴더가 웹 주소면 https) · 근거 없음
// 사용: node evid_test.js [pourstore-cost.html]
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const file = process.argv[2] || path.join(__dirname, "..", "..", "pourstore-cost.html");
const src = fs.readFileSync(file, "utf8").match(/<script id="pcc-core">([\s\S]*?)<\/script>/)[1];
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const C = ctx.PCC;
let n = 0; const ok = (name, f) => { f(); n++; console.log("  ✓", name); };
const A = (x) => Array.from(x || []);

const V = (vid, o = {}) => ({ vid, alias: "", price: 100, vat: "V-", cur: "", qd: "", ...o });
const R = (id, name, vendors, sel = "A") => C.syncRow({ id, kind: name, name, inMfg: "별도", per: "개당", usage: 1, st: "", sel, vendors });
const F = (name, key, o = {}) => ({ id: "f" + key, name, kind: "r2", key: "quote/" + key + ".pdf", size: 1000, ...o });
const ROOT = "D:\\시험 근거\\", MFG = "D:\\시험 제조사\\";
const RT = { pc: ROOT, mfg: MFG };
const BASE = "https://example.pages.dev/pourstore-cost.html";

console.log("■ 경로 목록");
ok("'|'·줄바꿈으로 나눔 · 앞뒤 빈칸·'./' 뺌 · 같은 것은 한 번 · 배열도 됨", () => {
  assert.deepEqual(A(C.pathList(" 001_제품\\견적.pdf | ./001_제품\\사진.png\n001_제품\\견적.pdf || ")), ["001_제품\\견적.pdf", "001_제품\\사진.png"]);
  assert.deepEqual(A(C.pathList(["a.pdf", " a.pdf", "b/"])), ["a.pdf", "b/"]); assert.deepEqual(A(C.pathList("")), []); assert.deepEqual(A(C.pathList(null)), []); });
ok("파일/폴더 구분: 아는 확장자 = 파일 · 끝 \\ 또는 확장자 없음 = 폴더", () => {
  assert.equal(C.pathIsDir("001\\견적.PDF"), false); assert.equal(C.pathIsDir("001\\원가표.xlsx"), false);
  assert.equal(C.pathIsDir("001_제품_1L"), true); assert.equal(C.pathIsDir("001\\견적.pdf\\"), true); assert.equal(C.pathIsDir("v1.2 견적"), true);
  assert.equal(C.pathName("001\\하위\\견적 A.pdf"), "견적 A.pdf"); assert.equal(C.pathName("001\\하위\\"), "하위"); });

console.log("■ 줄 하나의 근거");
ok("근거 경로(f)·#제조사 원본(o)·하이웍스(경로 문서 hw) → 근거 있음", () => {
  const e = C.evidOf(V("A"), [], "", { f: "001\\견적.pdf|001\\사진.png", o: "가짜공장\\원본.pdf", hw: "하이웍스 TEST-0009" });
  assert.equal(e.paths.length, 3); assert.deepEqual(A(e.paths.map((x) => x.k)), ["f", "f", "o"]); assert.equal(e.hw, "하이웍스 TEST-0009"); assert.equal(e.none, false); });
ok("예전 견적서 칸 파일(뺀 것 빼고) · 출처 글·근거 칸·경로 문서의 하이웍스 번호 = 같은 번호 한 번", () => {
  const e = C.evidOf(V("A", { qd: "2026-11-20 견적 · 하이웍스 TEST-0001" }), [F("견적 A.pdf", "aa"), F("옛 견적.pdf", "bb", { del: true }), { kind: "hw", name: "하이웍스 TEST-0002" }], "", { hw: "하이웍스 TEST-0001" });
  assert.equal(e.files.length, 1); assert.equal(e.hw, "하이웍스 TEST-0001 · 하이웍스 TEST-0002"); });
ok("노션 견적(nid·노션 주소)만 있어도 근거 있음 · 아무것도 없으면 '근거 없음'(none)", () => {
  assert.equal(C.evidOf(V("A", { nid: "n1" }), []).none, false);
  assert.equal(C.evidOf(V("A"), [], "https://www.notion.so/test").nurl, "https://www.notion.so/test");
  assert.equal(C.evidOf(V("A", { qd: "견적" }), [], "", { f: "", o: " " }).none, true); assert.equal(C.evidOf(null, null).none, true); });

console.log("■ 📎 목록 (근거 하나하나)");
ok("순서 = 근거 파일 → 견적서 칸 → #제조사 원본 → 노션 → 하이웍스 · 전체 경로 = 기준 폴더 + 상대경로", () => {
  const e = C.evidOf(V("A", { nid: "n1" }), [F("칸 견적.pdf", "kk")], "https://www.notion.so/q", { f: "001_제품\\견적 1.pdf", o: "가짜공장\\원본.pdf", hw: "하이웍스 TEST-0003" });
  const it = C.evidItems(e, RT, BASE, { c: "bm1", r: "r1", v: "A" });
  assert.deepEqual(A(it.map((x) => x.t)), ["path", "file", "orig", "notion", "hw"]);
  assert.equal(it[0].full, "D:\\시험 근거\\001_제품\\견적 1.pdf"); assert.equal(it[0].name, "견적 1.pdf"); assert.equal(it[0].dir, false); assert.equal(it[0].web, false);
  assert.equal(it[0].href, "file:///D:/시험%20근거/001_제품/견적%201.pdf");
  assert.equal(it[2].full, "D:\\시험 제조사\\가짜공장\\원본.pdf");
  assert.equal(it[1].href, BASE + "#ev=1&c=bm1&r=r1&v=A&f=quote%2Fkk.pdf");
  assert.equal(it[3].href, "https://www.notion.so/q"); assert.equal(it[4].href, ""); });
ok("폴더 경로 = 끝에 / 붙은 file:/// · 기준 폴더 비면 송희님 PC 기본값", () => {
  const it = C.evidItems(C.evidOf(V("A"), [], "", { f: "001_제품_1L" }), {}, BASE);
  assert.equal(it[0].dir, true); assert.ok(it[0].full.startsWith(C.PC_ROOT_DEF)); assert.ok(it[0].href.endsWith("/001_제품_1L/")); });
ok("기준 폴더가 웹 주소(NAS)면 바로 여는 https 주소 · '#제조사'·빈칸 = 주소용 글자 · 이미 %xx 는 그대로", () => {
  const W = { pc: "https://nas.example/근거/0. 원가 대조/", mfg: "https://nas.example/#제조사" };
  const it = C.evidItems(C.evidOf(V("A"), [], "", { f: "001 제품\\견적#1.pdf|002\\a%20b.pdf", o: "공장\\원본.pdf" }), W, BASE);
  assert.equal(it[0].web, true); assert.equal(it[0].full, "https://nas.example/근거/0. 원가 대조/001 제품/견적#1.pdf");
  assert.equal(it[0].href, "https://nas.example/" + encodeURIComponent("근거") + "/" + encodeURIComponent("0. 원가 대조") + "/" + encodeURIComponent("001 제품") + "/" + encodeURIComponent("견적#1.pdf"));
  assert.ok(it[1].href.endsWith("/002/a%20b.pdf"));
  assert.equal(it[2].href, "https://nas.example/%23" + encodeURIComponent("제조사") + "/" + encodeURIComponent("공장") + "/" + encodeURIComponent("원본.pdf")); });

console.log("■ 카드 근거 모음");
const card = { id: "bm1", rows: [R("r1", "OEM 단가", [V("A"), V("B")]), R("r2", "용기", [V("A")], "A"), R("r3", "라벨", [V("A")])] };
const nm = { vfiles: { r1: { B: [F("B사 견적.pdf", "bsa")] }, r2: { A: [F("용기 견적.png", "png")] } } };
const ev = { folder: "001_가짜제품_1L", rows: { r1: { A: { f: ["001_가짜제품_1L\\공장 견적.pdf", "001_가짜제품_1L\\사진.png"] }, B: { f: ["001_가짜제품_1L\\B사.pdf"] } }, r2: { A: { f: ["001_가짜제품_1L\\공장 견적.pdf"] } } } };
ok("적용 업체 근거만 · 같은 파일은 한 번 · 근거 없는 줄도 rows 에 남음", () => {
  const e = C.cardEvid(card, nm, ev, RT, BASE);
  assert.equal(e.rows.length, 3); assert.equal(e.folder, "001_가짜제품_1L");
  assert.deepEqual(A(e.items.map((x) => x.name)), ["공장 견적.pdf", "사진.png", "용기 견적.png"]);
  assert.ok(!e.items.some((x) => x.name === "B사.pdf" || x.name === "B사 견적.pdf"), "적용 아닌 업체 근거는 안 들어감");
  assert.equal(e.items[0].comp, "OEM 단가"); assert.equal(e.rows[0].items.length, 2); assert.equal(e.rows[1].items.length, 2);
  assert.equal(e.rows[2].none, true); assert.equal(e.none, false); });
ok("B 업체로 적용을 바꾸면 B 근거 · 근거가 하나도 없으면 none · 줄 없는 카드도 none", () => {
  const c2 = { id: "bm1", rows: [R("r1", "OEM 단가", [V("A"), V("B")], "B")] };
  assert.deepEqual(A(C.cardEvid(c2, nm, ev, RT, BASE).items.map((x) => x.name)), ["B사.pdf", "B사 견적.pdf"]);
  assert.equal(C.cardEvid(card, {}, null, RT, BASE).none, true); assert.equal(C.cardEvid({ rows: [] }, nm, ev, RT, BASE).none, true); });
ok("엑셀 글자 = 첫 파일 + '외 n개' (파일 없으면 노션 → 하이웍스) · 링크 = 첫 근거 주소", () => {
  const e = C.cardEvid(card, nm, ev, RT, BASE);
  assert.equal(C.evidTxt(e.items), "공장 견적.pdf 외 2개"); assert.equal(C.evidLink(e.items), "file:///D:/시험%20근거/001_가짜제품_1L/공장%20견적.pdf");
  assert.equal(C.evidTxt([{ t: "notion", name: "노션 견적" }, { t: "hw", name: "하이웍스 X" }]), "노션 견적"); assert.equal(C.evidTxt([{ t: "hw", name: "하이웍스 X" }]), "하이웍스 X");
  assert.equal(C.evidTxt([]), ""); assert.equal(C.evidLink([{ t: "hw", href: "" }]), ""); });

console.log("■ 기준 폴더 · 경로");
ok("기준 폴더·#제조사 폴더: 저장값 없으면 기본값(송희님 PC)", () => {
  assert.equal(C.pcRootOf(null), C.PC_ROOT_DEF); assert.equal(C.pcRootOf({ pcRoot: "  " }), C.PC_ROOT_DEF); assert.equal(C.pcRootOf({ pcRoot: "D:\\시험" }), "D:\\시험");
  assert.ok(C.PC_ROOT_DEF.endsWith("0. 원가 대조 검토_1207_v2\\")); assert.ok(C.MFG_ROOT_DEF.endsWith("#제조사\\"));
  assert.deepEqual({ ...C.evRoots({ pcRoot: "X:\\a", mfgRoot: "" }) }, { pc: "X:\\a", mfg: C.MFG_ROOT_DEF }); });
ok("상대경로 = 기준 + 이름(끝 \\·/ 정리) · 드라이브·\\\\서버·https 부터 = 그대로 · 비면 빈 글자", () => {
  assert.equal(C.pcPath("D:\\시험\\", "001_제품_1L"), "D:\\시험\\001_제품_1L");
  assert.equal(C.pcPath("D:\\시험", "\\001/하위/a.pdf"), "D:\\시험\\001\\하위\\a.pdf");
  assert.equal(C.pcPath("D:\\시험", "E:\\다른 곳"), "E:\\다른 곳"); assert.equal(C.pcPath("D:\\시험", "\\\\NAS\\공유"), "\\\\NAS\\공유");
  assert.equal(C.pcPath("D:\\시험", "https://x.example/a.pdf"), "https://x.example/a.pdf");
  assert.equal(C.pcPath("https://nas.example/근거/", "001\\a.pdf"), "https://nas.example/근거/001/a.pdf"); assert.equal(C.pcPath("D:\\시험", ""), ""); });
ok("file:/// 링크: # · % · 빈칸 · ? 만 바꾸고 한글은 그대로 · 폴더 = 끝 / · 파일 = 끝 / 없음 · \\\\서버 = file://", () => {
  assert.equal(C.fileUri("D:\\시험\\원가 근거#1\\001_제품 1L"), "file:///D:/시험/원가%20근거%231/001_제품%201L/");
  assert.equal(C.fileUri("C:\\a\\100%\\b?.pdf", true), "file:///C:/a/100%25/b%3F.pdf");
  assert.equal(C.fileUri("\\\\NAS\\공유"), "file://NAS/공유/"); assert.equal(C.fileUri(""), "");
  assert.equal(C.pathHref("D:\\a\\b.pdf", false), "file:///D:/a/b.pdf"); assert.equal(C.pathHref("D:\\a\\b", true), "file:///D:/a/b/"); assert.equal(C.pathHref("", false), ""); });

console.log(`✓ ${n}가지 모두 통과`);
