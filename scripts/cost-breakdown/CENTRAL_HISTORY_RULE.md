# 공용 DB 재고 이력 규칙 (4A · 2026-12-09 송희님 "추천안대로해")

가격·마진 대시보드 › 재고·유통기한(위험재고 모아보기)은 3PL 재고 엑셀을 올리거나 POUR 재고를 붙여 넣기 **직전에**
지금 재고를 통째로 공용 DB(`commerce-division` 프로젝트)의 아래 자리에 보관합니다.

```
expiryLots/{브랜드}/history/{보관 시각_무작위}
  { lots, file, source, brand, updatedAt, updatedBy, keptAt, keptBy, why }
```

- 새 문서를 **만들기만** 합니다(같은 날 여러 번 올려도 따로따로 쌓임).
- 화면의 [🗂 이전 재고 보기]는 **읽기만** 합니다. 되돌리기·지우기 버튼은 없습니다.
- 보관이 막히면 화면이 먼저 물어봅니다: "보관 없이 새 재고로 바꿀까요?" → **취소(기본) = 그대로 둠**.

## 정한 것 (4A)

| 할 일 | 허용 |
|---|---|
| 이력 만들기 (create) | ✅ 재고를 올릴 수 있는 사람과 같게 |
| 이력 읽기 (read) | ✅ 재고를 볼 수 있는 사람과 같게 |
| 이력 고치기 (update) | ❌ 아무도 |
| 이력 지우기 (delete) | ❌ 아무도 |

## 규칙 파일이 이 저장소에 없어요

`commerce-division` 규칙은 이 저장소에 없어서 Claude 가 바꾸지 않았습니다.
Firebase 콘솔 › commerce-division › Firestore › 규칙에서 **지금 `expiryLots` 블록 안에** 아래를 붙여 넣으면 됩니다.

### 붙여 넣을 글 (기본)

`<지금 expiryLots 조건>` 자리에는 지금 규칙의 `match /expiryLots/{brand}` 안에 있는 조건을 그대로 옮겨 씁니다.

```
match /expiryLots/{brand} {
  // … 지금 있는 규칙 그대로 …

  match /history/{id} {
    allow create, read: if <지금 expiryLots 조건>;
    allow update, delete: if false;
  }
}
```

### 예 — 지금 규칙이 "로그인한 사람" 이면

```
match /expiryLots/{brand} {
  allow read, write: if request.auth != null;

  match /history/{id} {
    allow create, read: if request.auth != null;
    allow update, delete: if false;
  }
}
```

## ⚠️ 꼭 확인할 것 — 넓은 규칙이 있으면 지우기가 막히지 않아요

Firestore 규칙은 **하나라도 허용하면 허용**입니다. 아래처럼 모든 문서를 여는 넓은 규칙이 이미 있으면
위 `allow update, delete: if false;` 를 넣어도 지우기가 그대로 열려 있습니다.

```
match /{document=**} { allow read, write: if request.auth != null; }   // ← 이런 줄
match /expiryLots/{document=**} { allow read, write: if … }             // ← 이런 줄
```

이런 줄이 있으면 `history` 를 빼고 열도록 좁혀야 합니다(바꾸기 전에 Claude 와 같이 보기 · 다른 화면이 쓰는 자리라서).

## 확인 방법

1. 규칙 게시 뒤 대시보드에서 재고 엑셀을 한 번 올립니다.
2. [🗂 이전 재고 보기]에 방금 전 재고가 한 줄 생기면 만들기·읽기 OK.
3. 콘솔 › 데이터에서 history 문서를 지워 보려 하면 막혀야 합니다(규칙 놀이터 `delete` 시뮬레이션으로도 확인 가능).

시험(가짜 데이터 · 에뮬레이터)에서는 이 규칙으로 "만들기 · 읽기 OK / 지우기 막힘"을 확인했습니다.
