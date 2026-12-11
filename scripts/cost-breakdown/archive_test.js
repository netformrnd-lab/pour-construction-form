// 29) 내용 지문 시험 (가짜 값) — 2026-12-11 송희님 '가격정책표 전체 보관용 엑셀' · 분해원가 엑셀 · 상품 마스터 엑셀
//  · 같은 데이터 = 같은 지문(몇 번 받아도) · 값 하나만 바뀌어도 다른 지문 · 받은 때·받은 사람({nofp})·오늘 기준 열(fpSkipCols)은 안 셈
//  · SHA-256 앞 16자 = 노드 crypto 로 직접 계산한 값과 같음
// 사용: node archive_test.js [pourstore-cost.html]
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert"), nodeCrypto = require("crypto");
const file = process.argv[2] || path.join(__dirname, "..", "..", "pourstore-cost.html");
const src = fs.readFileSync(file, "utf8").match(/<script id="pcc-core">([\s\S]*?)<\/script>/)[1];
const ctx = { console, TextEncoder, crypto: nodeCrypto.webcrypto }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const C = ctx.PCC;
let n = 0; const ok = async (name, f) => { await f(); n++; console.log("  ✓", name); };

// 가짜 가격정책표 (제품 2개 · 채널 2개 · 기준 시트)
const book = (o) => { o = o || {};
  const H = (cs) => cs.map((v) => ({ v, s: 1 }));
  return [
    { name: "가격정책표", rows: [H(["브랜드", "제품명", "규격", "완제품 원가(V-)", "P1 정가(가짜)(V+) 판매가", "P1 정가(가짜)(V+) 마진액", "P1 정가(가짜)(V+) 마진율"]),
      ["POUR스토어", "가짜 방수제", "1L", { v: 4000, s: 2 }, { v: o.price ?? 11000, s: 2 }, { v: 6000, s: 2 }, { v: 0.6, s: 14 }],
      ["POUR스토어", "가짜 실링", "300g", { v: 1234.5, s: 2 }, { v: 5500, s: 2 }, { v: 3765.5, s: 2 }, { v: 0.753, s: 14 }]] },
    { name: "채널", rows: [H(["화면 코드", "화면 이름", "부가세 기준"]), ["P1", "정가(가짜)", "포함 (V+)"]] },
    { name: "기준", rows: [[{ v: "가격정책표 전체 — 대외비·보관용", s: 3 }], [], H(["구분", "내용"]),
      ["받은 때", { v: o.at || "2026-12-11 21:00", nofp: true }], ["받은 계정", { v: o.who || "master@fake.test", nofp: true }], ["제품 수", "2개"]] },
  ];
};
const sha16 = (t) => nodeCrypto.createHash("sha256").update(t, "utf8").digest("hex").slice(0, 16);

(async () => {
  await ok("같은 데이터를 두 번 = 같은 지문 (16자)", async () => {
    const a = await C.xlFp(book()), b = await C.xlFp(book());
    assert.strictEqual(a, b); assert.match(a, /^[0-9a-f]{16}$/);
  });
  await ok("판매가 하나(11,000 → 11,100)만 바뀌면 다른 지문", async () => {
    assert.notStrictEqual(await C.xlFp(book()), await C.xlFp(book({ price: 11100 })));
  });
  await ok("받은 때·받은 계정이 달라도 같은 지문 (nofp)", async () => {
    assert.strictEqual(await C.xlFp(book()), await C.xlFp(book({ at: "2027-01-01 09:00", who: "other@fake.test" })));
  });
  await ok("노드 crypto SHA-256 앞 16자와 같음", async () => {
    assert.strictEqual(await C.xlFp(book()), sha16(C.fpText(book())));
  });
  await ok("오늘 기준 열(fpSkipCols) 값이 달라도 같은 지문 · 다른 열은 셈", async () => {
    const s = (left, cost) => [{ name: "요약", fpSkipCols: C.fpSkipBy([{ v: "품목" }, { v: "원가" }, { v: "상차까지 영업일" }], ["상차까지 영업일"]), rows: [["품목", "원가", "상차까지 영업일"], ["가짜", cost, left]] }];
    assert.deepStrictEqual(C.fpSkipBy([{ v: "품목" }, "원가", { v: "상차까지 영업일" }], ["상차까지 영업일", "없는 열"]), [2]);
    assert.strictEqual(await C.xlFp(s(38, 100)), await C.xlFp(s(37, 100)));
    assert.notStrictEqual(await C.xlFp(s(38, 100)), await C.xlFp(s(38, 101)));
  });
  await ok("숫자 = 소수 6자리까지 · 칸 모양(s)·링크 주소(u)는 안 셈", async () => {
    const a = [{ name: "x", rows: [[{ v: 1.0000001, s: 2 }, { v: "근거", u: "file:///a" }]] }], b = [{ name: "x", rows: [[{ v: 1, s: 14 }, { v: "근거", u: "file:///b" }]] }];
    assert.strictEqual(await C.xlFp(a), await C.xlFp(b));
    assert.notStrictEqual(await C.xlFp([{ name: "x", rows: [[1.01]] }]), await C.xlFp([{ name: "x", rows: [[1]] }]));
  });
  await ok("빈칸·null·'' = 같음 · 시트 이름·순서가 바뀌면 다른 지문", async () => {
    assert.strictEqual(await C.xlFp([{ name: "x", rows: [[null, "", { v: "" }]] }]), await C.xlFp([{ name: "x", rows: [["", undefined, { v: null }]] }]));
    const bk = book(), sw = [bk[1], bk[0], bk[2]];
    assert.notStrictEqual(await C.xlFp(bk), await C.xlFp(sw));
  });
  await ok("글자 '1000'과 숫자 1000은 같은 글로 셈 · 0과 빈칸은 다름", async () => {
    assert.strictEqual(await C.xlFp([{ name: "x", rows: [["1000"]] }]), await C.xlFp([{ name: "x", rows: [[1000]] }]));
    assert.notStrictEqual(await C.xlFp([{ name: "x", rows: [[0]] }]), await C.xlFp([{ name: "x", rows: [[""]] }]));
  });
  await ok("암호 기능이 없는 곳 = 빈 글자 (지어내지 않음)", async () => {
    const c2 = { console, TextEncoder }; c2.globalThis = c2; vm.createContext(c2); vm.runInContext(src, c2);
    assert.strictEqual(await c2.PCC.xlFp(book()), "");
  });
  console.log(`내용 지문 29) 시험 ${n}개 통과`);
})().catch((e) => { console.error("✗", e); process.exit(1); });
