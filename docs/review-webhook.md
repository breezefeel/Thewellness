# 검토 완료를 발행 쪽에 알리기

카드 저장은 Supabase(`planner_entities`)로 올라갑니다. 검토 완료를 누르면, 그 저장이 서버에 반영된 뒤에만 `review-notify` 함수가 발행 봇 웹훅으로 POST 합니다.

웹훅 주소와 비밀키는 이 저장소와 GitHub Pages 화면에 넣지 않습니다. Supabase 함수의 환경 변수에만 둡니다.

## 환경 변수

| 이름 | 필수 | 의미 |
| --- | --- | --- |
| `REVIEW_WEBHOOK_URL` | 예 | 발행 봇이 받는 HTTPS 주소 |
| `REVIEW_WEBHOOK_KEY` | 예 | 보내는 쪽 비밀키 |
| `REVIEW_WEBHOOK_HEADER` | 아니오 | 헤더 이름. 비우면 `Authorization` |
| `REVIEW_WEBHOOK_PREFIX` | 아니오 | 키 앞에 붙는 글자. 비우면 `Bearer ` (끝에 공백). 키만 보내려면 `-` |

기본으로 나가는 헤더는 `Authorization: Bearer <REVIEW_WEBHOOK_KEY>` 입니다.

다른 헤더에 키만 넣으려면 예를 들어 `REVIEW_WEBHOOK_HEADER=X-Webhook-Key`, `REVIEW_WEBHOOK_PREFIX=-` 입니다. 이때 헤더는 `X-Webhook-Key: <키>` 입니다.

## 본문

```json
{
  "event": "review_completed",
  "draftId": "d1-c1795000000001",
  "title": "카드 제목",
  "date": "2026-11-22",
  "channels": ["blog", "insta"],
  "at": "2026-11-22T05:00:00.000Z"
}
```

`channels`는 `blog`, `insta`, `threads` 같은 칸 이름입니다. 함수는 서버에 `reviewStatus`가 `reviewed`로 저장된 카드만 전달합니다. 아직 저장 전이면 보내지 않습니다.

선택 완료는 같은 함수로 `event`만 `choices_completed`로 보냅니다. 본문 모양은 위와 같고, 서버에 `directorChoices.status`가 `done`인 카드만 전달합니다. `review_completed`와 섞지 않습니다. 이 이벤트를 쓰려면 함수를 다시 배포해야 합니다.

## 배포

함수 코드는 `supabase/functions/review-notify/index.ts` 입니다. 대시보드에서 함수를 만들 때는 그 파일 전체를 붙여 넣습니다. JWT 확인은 켜 둡니다.

CLI를 쓰면 프로젝트에서 한 번만 실행합니다.

```bash
supabase secrets set \
  REVIEW_WEBHOOK_URL="https://발행봇-주소" \
  REVIEW_WEBHOOK_KEY="비밀키"
supabase functions deploy review-notify --project-ref zjjziazvnhbkyygrtoxs
```

헤더를 바꾸려면 같은 방식으로 `REVIEW_WEBHOOK_HEADER`와 `REVIEW_WEBHOOK_PREFIX`도 넣습니다.

대시보드에서는 Project Settings → Edge Functions → Secrets 에 같은 이름을 넣고, Edge Functions에서 `review-notify`를 배포합니다. 함수 설정에서 Verify JWT는 켜 둔 채로 둡니다.

함수가 아직 없거나 주소·키가 없으면 카드의 검토 완료 표시는 그대로 저장되고, 화면에 「검토 완료는 저장됐습니다. 발행 알림은 보내지 못했어요.」만 잠깐 뜹니다. 같은 카드를 다시 검토 완료로 눌러도 알림은 한 번만 시도합니다. 예약 완료로 바꿀 때는 알림을 보내지 않습니다.
