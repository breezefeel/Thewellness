# 검토 요청 · 원장 선택 항목

팀원 봇은 카드 행에 `directorChoices`를 넣습니다. 화면 이름 `검토 요청`은 저장하지 않습니다. 고를 항목이 남아 있으면 플래너가 그 카드를 `검토 요청`으로 보여 줍니다.

카드에 고를 항목이 있으면 상세 화면 헤더의 **카드 정보** 왼쪽에 짧은 배지가 보입니다. 이름은 항목에 맞춰 **썸네일**, **사진**, **문구**, **문장**처럼 붙입니다. 고를 항목이 없으면 배지도 없습니다. 아직 고르지 않은 배지는 주황으로, 서버에 저장된 배지는 초록과 체크로 바뀝니다. 저장이 실패하면 배지 색을 바꾸지 않고 알립니다. 직접 고친 문장은 사용자가 입력한 경우에만 칸을 벗어나거나 다른 배지·접기·닫기를 할 때 저장하고, 글자마다 서버에 쓰지 않습니다. 저장 중인 배지는 저장 중으로 보입니다.

배지를 누르면 그 항목의 후보만 탭 위에 열립니다. 선택이 끝난 뒤에도 배지는 초록으로 남고, 누르면 **원장님이 고른 것**에서 사진 미리보기와 문장을 복사할 수 있습니다. 팀원은 이 값을 보고 썸네일 편집기와 본문 사진에 반영합니다. 고른 원본 사진은 완성 썸네일을 바로 바꾸지 않습니다. 「고른 사진을 썸네일 배경으로」는 원장님이 썸네일 사진을 실제로 골랐을 때만 보입니다. 선택 패널과 요약은 배지를 누르기 전에는 본문 위에 펼치지 않습니다.

검토 요청 카드의 하단에는 **모두 고르고 닫으면 팀 준비로 넘어갑니다**만 보여 줍니다. 모든 항목을 고른 뒤 **닫기**를 누르거나 다른 닫기 경로로 카드를 닫으면 선택 완료와 같은 처리를 합니다. 저장하고, `choices_completed` 알림은 같은 회차에 한 번만 보낸 뒤 카드를 닫습니다. 닫기 전까지는 고른 값을 바꿀 수 있습니다. 일부만 고르고 닫으면 고른 값은 저장되고 카드는 **검토 요청**에 남습니다. 선택과 상관없는 편집 내용은 닫기 확인을 그대로 탑니다. 준비 중 카드에는 최종 검토 완료 버튼을 두지 않습니다. 검수가 아직이면 **준비 중 · 검수 대기**, 검수는 끝났는데 완성 썸네일·릴스 커버가 없으면 **준비 중 · 썸네일 없음**을 보여 줍니다. 검수이가 **검수 마침**을 누르고 검토용 그림이 있어야 최종 검토 완료가 보입니다. 카페 글·소식처럼 글만 있는 카드도 이 그림 기준을 그대로 씁니다. 검수 마침 뒤에는 **검수 마침됨**이 보이고, 해제는 따로 확인합니다.

기존 예약 승인 신호는 그대로입니다. 원장님이 최종 검토를 마치면 `reviewStatus`는 `reviewed`입니다. 발행이 봇은 계속 `reviewed`를 예약 승인으로 읽으면 됩니다.

## 운영 DB 위치

`planner_entities`의 draft 행 `value`는 아래 형태입니다.

```json
{
  "catId": "3",
  "value": {
    "id": "d3-c1795000000001",
    "topic": "CMT 개강 안내",
    "inspectDone": false,
    "directorChoices": {
      "status": "done",
      "items": []
    }
  }
}
```

선택의 기준 저장 위치는 **`value.value.directorChoices`** 입니다. `value.directorChoices`나 행 맨 바깥에 두면 플래너가 카드 필드로 읽지 않습니다. 「원장님이 고른 것」 요약은 이 칸을 보여 줍니다. 고른 값은 고르거나 선택 완료할 때 카드 내용에 한 번만 반영합니다. 반영할 때는 서버의 최신 본문을 기준으로 고른 칸만 바꿉니다. 이 탭에 저장하지 않은 수정이 있으면 그 수정은 그대로 둡니다. 배지 색은 이 칸이 서버에 반영된 뒤에만 바꿉니다. 그 뒤 문구를 고쳐도 카드를 다시 열거나 저장한다고 처음 고른 값으로 되돌리거나 문장을 다시 붙이지 않습니다. 카드 내용이 아직 없으면 빈 초안을 만들지 않고, 내용이 생긴 뒤 한 번 반영합니다. 새 검토 요청을 다시 받아 완료하면 그 회차만 한 번 반영합니다.

override 행 `override:<카드ID>`의 `value`는 감싸지 않은 객체입니다. 여기에 `reviewStatus`가 있으면 카드 행과 함께 읽습니다. 카드 행에 `directorChoices`가 없으면 `override:<카드ID>`의 `value.directorChoices`도 읽습니다.

글·사진 본문은 `generated:<카드ID>` 또는 `published:<카드ID>`에 있습니다.

## 선택 값이 들어가는 칸

| 고르는 것 | target | 저장 칸 | 바꾸지 않는 칸 |
| --- | --- | --- | --- |
| 썸네일 사진 | `thumb` 또는 `images.selectedThumb` | `images.selectedThumb` (`url`, `fileName`) | `images.thumbMakerSaved`, `images.thumbMakerState.fileName` |
| 본문 사진 | `body` 또는 `images.selectedBody` | `images.selectedBody` (`url`, `fileName`) | `images.gptVisuals` |
| 썸네일 문구 | `thumb-copy` 또는 `images.thumbMakerState.fields.hero` | `images.selectedThumbCopy`와 썸네일 편집기가 읽는 `images.thumbMakerState.fields.hero` | 완성 JPEG `images.thumbMakerSaved.dataUrl` |
| 실전 관찰 문장 | `blog.observeSentence` | `blog.observeSentence` | `blog.explanation`, `blog.draft` |

사진 target이 없거나 모르는 값이면 썸네일로 보지 않고 `directorChoiceResults`에만 남깁니다.

`images.thumbMakerSaved.dataUrl`은 문구까지 합성된 완성 썸네일입니다. 고른 원본 사진을 여기에 넣지 않습니다. 고른 원본만으로는 검토용 썸네일이 있는 것으로 보지 않습니다. 썸네일 만들기에서는 고른 사진을 배경으로 불러올 수 있습니다.

완성 썸네일이 편집기 밖에서 만들어져 `images.thumbMakerSaved`만 있고 `images.thumbMakerState`가 없어도, 카드를 열거나 닫거나 다른 내용을 저장하거나 선택을 마치거나 최종 검토 완료를 눌러서는 그 JPEG를 바꾸지 않습니다. 썸네일 편집을 저장되지 않았다는 안내는 편집기에서 실제로 고친 뒤에만 나옵니다.

`images.gptVisuals`는 이미지 프롬프트 목록입니다. `prompt` 없는 항목은 화면에서 빠지고, 첫 칸 `problem`은 썸네일처럼 다뤄질 수 있어 본문 사진을 여기에 쓰지 않습니다.

본문 일부 문장에 `blog.explanation`을 쓰면 기존 글 뒤에 덧붙이고 `blog.observeSentence`에도 남깁니다. 새 작업은 `blog.observeSentence`를 쓰세요.

선택 결과 전체는 카드 내용의 `directorChoiceResults`에도 남습니다. 화면 요약은 draft 행의 `directorChoices`를 기준으로 보여 줍니다.

## 상태 값

| 화면 | 저장 값 | 누가 바꾸나 |
| --- | --- | --- |
| 준비 중 | `reviewStatus` 없음 또는 `review`, 그리고 검수·썸네일이 아직이거나 선택이 끝남 | 팀원 |
| 검토 요청 | `directorChoices.status`가 `pending` | 팀원이 후보를 넣음. 원장이 고름 |
| 최종 검토 | `inspectDone: true`이고 완성 썸네일·릴스 커버가 있음 | 검수이 |
| 예약 진행 중 | `reviewStatus: "reviewed"` | 원장만 |
| 예약 완료 | 채널 예약 시각이 있거나 `reviewStatus: "scheduled"` | 발행이 |

봇은 `reviewed`를 쓰지 않습니다.

## 선택 완료 알림

원장님이 「선택 완료」를 누르거나, 모든 항목을 고른 상태에서 카드를 닫으면, 저장이 서버에 반영된 뒤 기존 `review-notify` 함수로 한 번 알립니다. 이벤트 이름은 `choices_completed`이고, `review_completed`로 보내지 않습니다. 같은 완료 회차는 한 번만 보냅니다. 선택 완료는 예약 승인이 아닙니다.

```json
{
  "event": "choices_completed",
  "draftId": "d3-c1795000000001",
  "title": "카드 제목",
  "date": "2026-12-29",
  "channels": ["blog", "insta"],
  "at": "2026-12-28T01:00:00.000Z"
}
```

함수는 서버 draft 또는 override에 `directorChoices.status`가 `done`인 카드만 전달합니다. 이 이벤트를 받으려면 `supabase/functions/review-notify/index.ts`를 Supabase에 다시 배포해야 합니다. 이 저장소 작업에서는 배포하지 않습니다.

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
        "target": "thumb-copy",
        "allowCustom": true,
        "candidates": [
          { "id": "t1", "text": "임상에서 바로 쓰는 도수 기준" }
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

선택이 끝난 예:

```json
{
  "directorChoices": {
    "status": "done",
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
