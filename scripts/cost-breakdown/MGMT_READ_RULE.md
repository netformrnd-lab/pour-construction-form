# 경영 열람 — product-meta 6개 문서 '읽기만' (2026-12-10 송희님 1B)

## 왜
- 경영 열람 계정(config/access `mgmtEmails`)이 **상품 MASTER 전체용(대외비) 엑셀**을 받으면
  분류·3PL 코드·소재·유통기한·본부장 기준 새 칸(재고·품목코드·색상·옵션·3PL 물류코드)이 **빈칸**이었음
  (이 값들은 `product-meta` 에 있는데, 경영 열람은 그동안 `product-meta` 를 못 읽었음).
- 분해원가 화면 차수 마진 줄의 **택배비**(`prod-ship`)도 경영 열람에게는 0원으로 보였음 → 마스터와 같은 숫자로 보이게.

## 바뀌는 것 (이것만)
- 경영 열람이 아래 **6개 문서만 읽기**: `prod-cat`(분류) · `prod-3pl`(3PL 코드) · `prod-material`(소재) · `prod-shelf`(유통기한·로트) · `prod-mx`(본부장 기준 새 칸) · `prod-ship`(택배비)
- 그대로: **쓰기·지우기 없음** · 다른 product-meta 문서(가격·원가 등) 못 읽음 · 팀원·부마스터·열람 권한 그대로 · 원가 화면 권한(cost-cards·cost-names·cost-ref) 그대로

## 규칙 글 — 전 → 후
`match /product-meta/{doc} {` 안, `allow delete: if false;` 줄 바로 아래에 **2줄**(설명 1줄 + 규칙 1줄)이 더해짐.

전:
```
    match /product-meta/{doc} {
      allow read, create, update: if isAllowedReader();
      allow delete: if false;   // 2026-11-26 지우기 금지 (칸 값 고치기·비우기는 update)
      // 팀원: 원가 없는 문서만 (행사 구성 순서 · 판매 엑셀 상품 연결 기억 · 자체상품코드 · 바코드)
```

후:
```
    match /product-meta/{doc} {
      allow read, create, update: if isAllowedReader();
      allow delete: if false;   // 2026-11-26 지우기 금지 (칸 값 고치기·비우기는 update)
      // 경영 열람(config/access.mgmtEmails + 이메일 인증): 상품 MASTER 전체용 엑셀·분해원가 화면에 필요한 문서만 '읽기만' (2026-12-10 송희님 1B · 쓰기·지우기 없음)
      allow read: if isMgmt() && doc in ['prod-cat', 'prod-3pl', 'prod-material', 'prod-shelf', 'prod-mx', 'prod-ship'];
      // 팀원: 원가 없는 문서만 (행사 구성 순서 · 판매 엑셀 상품 연결 기억 · 자체상품코드 · 바코드)
```

## 붙여 넣는 곳 (자동 배포 없음)
Firebase 콘솔 → 프로젝트 **pourstoreproject** → Firestore Database → **규칙** 탭
→ `match /product-meta/{doc} {` 를 찾아, `allow delete: if false;` 줄 바로 아래에 이 한 줄을 넣고 **[게시]**:

```
      allow read: if isMgmt() && doc in ['prod-cat', 'prod-3pl', 'prod-material', 'prod-shelf', 'prod-mx', 'prod-ship'];
```

(또는 저장소의 `pourstore.rules` 전체를 붙여 넣어도 같음 — 이 브랜치의 규칙 파일은 main 과 이 2줄 + 머리말 2줄만 다름)

- 콘솔 규칙이 저장소 파일과 다르게 고쳐져 있으면 전체 붙여 넣기 대신 위 한 줄만 넣기.
- 붙여 넣기 전에는: 경영 열람 전체용 엑셀 = 그 칸들 빈칸 + 화면 알림 '못 읽어 빈칸'(예전과 같음) · 다른 것은 영향 없음.

## 시험 (에뮬레이터 · 가짜 계정)
- 경영 열람: 6개 문서 읽기 ✓ · 쓰기(set/update) 거절 ✓ · `prod-cost`·`vendor-prices` 등 다른 문서 읽기 거절 ✓ · 지우기 거절 ✓
- 팀원·부마스터·마스터 결과 = 규칙 바꾸기 전과 같음 ✓
- 경영 열람 전체용 엑셀: '못 읽어 빈칸' 알림 없음 · 분류·3PL·소재·유통기한·새 칸 채워짐 ✓
