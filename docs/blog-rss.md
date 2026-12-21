# 블로그 RSS 프록시

현황 탭은 네이버 블로그 RSS(`https://rss.blog.naver.com/allenjoy.xml`)로 최근 게시일과 7일 발행 수를 읽습니다. 네이버 RSS는 브라우저 CORS를 허용하지 않으므로, 플래너는 Supabase Edge Function `blog-rss`만 호출합니다.

함수는 허용된 블로그 ID(`allenjoy`)의 RSS만 가져옵니다. `url` · `target` · `src` · `href` 쿼리와 목록에 없는 블로그 ID는 거절합니다. 응답은 파싱된 JSON이고, 성공 시 `Cache-Control: public, max-age=300` 입니다.

## 배포

이 저장소의 PR을 병합하기 전에는 프로덕션에 올리지 않습니다. 함수를 시험할 때만 아래를 실행합니다.

```bash
supabase functions deploy blog-rss --project-ref zjjziazvnhbkyygrtoxs --no-verify-jwt
```

대시보드에서 만들 때는 `supabase/functions/blog-rss/index.ts` 와 `supabase/functions/_shared/blog-rss.js` 를 함께 넣고, Verify JWT는 끕니다.

확인:

```bash
curl -i "https://zjjziazvnhbkyygrtoxs.supabase.co/functions/v1/blog-rss?blog=allenjoy" \
  -H "apikey: <PLANNER_SUPABASE_ANON_KEY>" \
  -H "Origin: https://breezefeel.github.io"
```

- HTTP 200, `Access-Control-Allow-Origin: https://breezefeel.github.io`, JSON `ok: true` 와 `posts`
- `?url=https://example.com` 은 400
- `?blog=other` 는 400
- 함수가 아직 없거나 업스트림이 실패하면 플래너는 기존 발행 기록으로 계산하고 다른 채널 현황은 그대로 둡니다.
