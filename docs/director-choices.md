# 검토 요청 · 원장 선택 항목

팀원 봇은 카드 행에 `directorChoices`를 넣습니다. 화면 이름 `검토 요청`은 저장하지 않습니다. 고를 항목이 남아 있으면 플래너가 그 카드를 `검토 요청`으로 보여 줍니다.

기존 예약 승인 신호는 그대로입니다. 원장님이 최종 검토를 마치면 `reviewStatus`는 `reviewed`입니다. 발행이 봇은 계속 `reviewed`를 예약 승인으로 읽으면 됩니다. 실제 예약이 끝나면 지금처럼 채널 예약 시각을 넣고, 필요하면 `reviewStatus`를 `scheduled`로 바꿉니다.

## 운영 DB 위치

`planner_entities`의 draft 행 `value`는 아래 형태입니다.

```json
{
  "catId": "3",
  "value": {
    "id": "d3-c1795000000001",
    "topic": "CMT 개강 안내",
    "inspectDone": true,
    "reviewStatus": "review",
    "directorChoices": {
      "status": "pending",
      "items": []
    }
  }
}
```

`directorChoices`는 **`value.value.directorChoices`** 에 넣습니다. `value.directorChoices`나 행 맨 바깥에 두면 플래너가 카드 필드로 읽지 않습니다. `inspectDone` · `reviewStatus`도 같은 자리, 즉 `value.value.inspectDone` · `value.value.reviewStatus`입니다.

override 행 `override:<카드ID>`의 `value`는 감싸지 않은 객체입니다. 여기에 `reviewStatus`가 있으면 플래너는 카드 행 `value.value.reviewStatus`와 함께 읽고, 더 최근에 쓴 쪽을 따릅니다. `directorChoices`도 카드 행에 없으면 `override:<카드ID>`의 `value.directorChoices`를 읽습니다. 봇은 카드 행 `value.value.directorChoices`에 쓰는 것을 기본으로 합니다.

글·사진 본문은 draft 행이 아니라 `generated:<카드ID>` 또는 `published:<카드ID>`의 `value`에 있습니다. 보통 `value.content.images` · `value.content.blog`이거나, 감싸지 않은 경우 `value.images` · `value.blog`입니다.

## 상태 값

| 화면 | 저장 값 | 누가 바꾸나 |
| --- | --- | --- |
| 준비 중 | `reviewStatus` 없음 또는 `review`, 그리고 검수·썸네일이 아직이거나 선택이 끝남 | 팀원 |
| 검토 요청 | `directorChoices.status`가 `pending` | 팀원이 후보를 넣음. 원장이 고름 |
| 최종 검토 | `inspectDone: true`이고 썸네일·릴스 커버가 있음. 예전 `검수 요청` 카드도 여기로 보임 | 검수이 |
| 예약 진행 중 | `reviewStatus: "reviewed"` | 원장만 |
| 예약 완료 | 채널 예약 시각이 있거나 `reviewStatus: "scheduled"` | 발행이 |

봇은 `reviewed`를 쓰지 않습니다.

## 선택 값이 들어가는 실제 칸

| 고르는 것 | 봇이 적어도 되는 target | 실제로 반영되는 칸 |
| --- | --- | --- |
| 썸네일 사진 | `thumb` 또는 예전 이름 `images.selectedThumb` | `images.thumbMakerSaved.dataUrl`, `images.thumbMakerSaved.fileName`, `images.thumbMakerState.fileName` |
| 본문 사진 | `body` 또는 예전 이름 `images.selectedBody` | `images.gptVisuals`에서 `role`이 `thumbnail`이 아닌 첫 칸의 `dataUrl` · `url`. 없던 칸은 지우지 않고 본문 컷을 하나 더합니다 |
| 썸네일 문구 | `images.thumbMakerSaved.fields.hero` 또는 `insta.hook` | 그 칸만 바꿉니다 |
| 실전 관찰 문장 | `blog.observeSentence` | `blog.observeSentence`에 저장합니다. `blog.explanation` · `blog.draft` 본문은 덮어쓰지 않습니다 |

`images.selectedThumb` · `images.selectedBody`만 적으면 예전 플래너는 그 문자열만 남기고 썸네일·본문 사진을 바꾸지 않았습니다. 지금은 위 실제 칸으로 옮깁니다.

본문 일부에 넣는 문장에 `blog.explanation`을 쓰면, 이제는 기존 원리 설명 뒤에 문장을 덧붙이고 같은 문장을 `blog.observeSentence`에도 남깁니다. 새 작업은 `blog.observeSentence`를 쓰세요.

통째로 바꿔도 되는 칸은 `insta.hook`, `blog.title`, 썸네일 헤드라인입니다. `blog.explanation`, `blog.draft`, `insta.caption`처럼 본문 칸은 덮어쓰지 않고 덧붙입니다. 모르는 target은 본문을 건드리지 않고 `directorChoiceNotes.<항목ID>`에만 남깁니다. 선택 결과 전체는 `directorChoiceResults`에도 남습니다.

## 검토 요청 JSON

카드 행에 쓸 때는 이 객체를 `value.value` 안에 넣습니다.

```json
{
  "id": "d3-c1795000000001",
  "topic": "CMT 개강 안내",
  "directorChoices": {
    "status": "pending",
    "requestedAt": "2026-12-28T00:00:00.000Z",
    "items": [
      {
        "id": "thumb-photo",
        "kind": "photo",
        "label": "썸네일 사진",
        "target": "thumb",
        "candidates": [
          { "id": "p1", "label": "후보 1", "url": "https://example.com/cmt-1.jpg", "fileName": "cmt-1.jpg" },
          { "id": "p2", "label": "후보 2", "url": "https://example.com/cmt-2.jpg", "fileName": "cmt-2.jpg" }
        ]
      },
      {
        "id": "body-photo",
        "kind": "photo",
        "label": "본문 사진",
        "target": "body",
        "candidates": [
          { "id": "b1", "label": "실습 장면", "url": "https://example.com/cmt-body.jpg", "fileName": "cmt-body.jpg" }
        ]
      },
      {
        "id": "thumb-copy",
        "kind": "text",
        "label": "썸네일 문구",
        "target": "images.thumbMakerSaved.fields.hero",
        "allowCustom": true,
        "candidates": [
          { "id": "t1", "text": "임상에서 바로 쓰는 도수 기준" },
          { "id": "t2", "text": "CMT에서 먼저 맞추는 손의 위치" }
        ]
      },
      {
        "id": "observe",
        "kind": "text",
        "label": "실전 관찰 문장",
        "target": "blog.observeSentence",
        "allowCustom": true,
        "candidates": [
          { "id": "o1", "text": "앉을 때 골반이 앞으로 빠지는지 먼저 봅니다." }
        ]
      }
    ]
  }
}
```

`kind`는 `photo` 또는 `text`입니다. 사진 후보는 `url`, 문장 후보는 `text`가 필요합니다.

원장이 고르면 같은 칸에 `selectedId`, 사진은 `selectedUrl`, 문장은 `selectedText`가 생깁니다. 모두 확정하면 `status`가 `done`이 되고 `inspectDone`은 `false`로 돌아가 검수이 검토를 다시 받습니다.

선택이 끝난 예:

```json
{
  "directorChoices": {
    "status": "done",
    "requestedAt": "2026-12-28T00:00:00.000Z",
    "completedAt": "2026-12-28T01:00:00.000Z",
    "items": [
      {
        "id": "thumb-photo",
        "kind": "photo",
        "label": "썸네일 사진",
        "target": "thumb",
        "selectedId": "p1",
        "selectedUrl": "https://example.com/cmt-1.jpg",
        "selectedFileName": "cmt-1.jpg",
        "candidates": [
          { "id": "p1", "label": "후보 1", "url": "https://example.com/cmt-1.jpg", "fileName": "cmt-1.jpg" }
        ]
      },
      {
        "id": "observe",
        "kind": "text",
        "label": "실전 관찰 문장",
        "target": "blog.observeSentence",
        "selectedId": "o1",
        "selectedText": "앉을 때 골반이 앞으로 빠지는지 먼저 봅니다.",
        "candidates": [
          { "id": "o1", "text": "앉을 때 골반이 앞으로 빠지는지 먼저 봅니다." }
        ]
      }
    ]
  },
  "inspectDone": false
}
```
