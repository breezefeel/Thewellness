# 검토 요청 · 원장 선택 항목

팀원 봇은 카드 행(`planner_entities`의 `draft:<카드ID>`)에 `directorChoices`를 넣습니다. 화면 이름 `검토 요청`은 저장하지 않습니다. 고를 항목이 남아 있으면 플래너가 그 카드를 `검토 요청`으로 보여 줍니다.

기존 예약 승인 신호는 그대로입니다. 원장님이 최종 검토를 마치면 `reviewStatus`는 `reviewed`입니다. 발행이 봇은 계속 `reviewed`를 예약 승인으로 읽으면 됩니다. 실제 예약이 끝나면 지금처럼 채널 예약 시각을 넣고, 필요하면 `reviewStatus`를 `scheduled`로 바꿉니다.

## 상태 값

| 화면 | 저장 값 | 누가 바꾸나 |
| --- | --- | --- |
| 준비 중 | `reviewStatus` 없음 또는 `review`, 그리고 검수·썸네일이 아직이거나 선택이 끝남 | 팀원 |
| 검토 요청 | `directorChoices.status`가 `pending` | 팀원이 후보를 넣음. 원장이 고름 |
| 최종 검토 | `inspectDone: true`이고 썸네일·릴스 커버가 있음. 예전 `검수 요청` 카드도 여기로 보임 | 검수이 |
| 예약 진행 중 | `reviewStatus: "reviewed"` | 원장만 |
| 예약 완료 | 채널 예약 시각이 있거나 `reviewStatus: "scheduled"` | 발행이 |

봇은 `reviewed`를 쓰지 않습니다.

## 검토 요청 JSON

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
        "target": "images.selectedThumb",
        "candidates": [
          { "id": "p1", "label": "후보 1", "url": "https://example.com/cmt-1.jpg" },
          { "id": "p2", "label": "후보 2", "url": "https://example.com/cmt-2.jpg" }
        ]
      },
      {
        "id": "body-photo",
        "kind": "photo",
        "label": "본문 사진",
        "target": "images.selectedBody",
        "candidates": [
          { "id": "b1", "label": "실습 장면", "url": "https://example.com/cmt-body.jpg" }
        ]
      },
      {
        "id": "thumb-copy",
        "kind": "text",
        "label": "썸네일 문구",
        "target": "insta.hook",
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
        "target": "blog.explanation",
        "allowCustom": true,
        "candidates": [
          { "id": "o1", "text": "앉을 때 골반이 앞으로 빠지는지 먼저 봅니다." }
        ]
      }
    ]
  }
}
```

`kind`는 `photo` 또는 `text`입니다. 사진 후보는 `url`, 문장 후보는 `text`가 필요합니다. `target`은 `images` · `insta` · `blog` · `threads` · `thread` · `news` · `community`로 시작하는 경로만 카드 본문에 반영합니다. 경로가 없어도 선택 값은 `directorChoices`에 남습니다.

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
        "target": "images.selectedThumb",
        "selectedId": "p1",
        "selectedUrl": "https://example.com/cmt-1.jpg",
        "candidates": [
          { "id": "p1", "label": "후보 1", "url": "https://example.com/cmt-1.jpg" }
        ]
      }
    ]
  },
  "inspectDone": false
}
```
