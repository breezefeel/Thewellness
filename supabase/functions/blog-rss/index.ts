// 네이버 블로그 RSS CORS 프록시. 허용된 블로그 ID만 서버에서 가져온다.
// 임의 URL은 받지 않는다. JWT 확인은 끈다(현황 탭은 팀 로그인 없이 RSS를 읽는다).
// 배포: supabase functions deploy blog-rss --project-ref zjjziazvnhbkyygrtoxs --no-verify-jwt
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import {
  isAllowedRssUrl,
  parseBlogRss,
  resolveRssTarget
} from '../_shared/blog-rss.js'

const FETCH_TIMEOUT_MS = 8000
const MAX_BYTES = 1_000_000
const MAX_REDIRECTS = 3
const CACHE_CONTROL = 'public, max-age=300'
const ALLOWED_ORIGIN = /^(https:\/\/breezefeel\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Max-Age': '3600',
    Vary: 'Origin'
  }
  if (ALLOWED_ORIGIN.test(origin)) headers['Access-Control-Allow-Origin'] = origin
  return headers
}

function json(req: Request, status: number, body: Record<string, unknown>, cache = false) {
  const headers: Record<string, string> = Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': cache ? CACHE_CONTROL : 'no-store'
  }, cors(req))
  return new Response(JSON.stringify(body), { status: status, headers: headers })
}

async function readLimited(res: Response) {
  const buf = new Uint8Array(await res.arrayBuffer())
  if (buf.byteLength > MAX_BYTES) throw new Error('too_large')
  return new TextDecoder('utf-8').decode(buf)
}

async function fetchAllowedRss(startUrl: string) {
  let current = startUrl
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedRssUrl(current)) throw new Error('redirect_blocked')
    const ctrl = new AbortController()
    const timer = setTimeout(function(){ ctrl.abort() }, FETCH_TIMEOUT_MS)
    let res: Response
    try {
      res = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        signal: ctrl.signal,
        headers: {
          Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.1',
          'User-Agent': 'Thewellness-blog-rss/1'
        }
      })
    } catch (err) {
      const name = err && typeof err === 'object' && 'name' in err ? String((err as { name?: string }).name) : ''
      if (name === 'AbortError') throw new Error('timeout')
      throw new Error('upstream')
    } finally {
      clearTimeout(timer)
    }
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('Location') || ''
      if (!location) throw new Error('upstream')
      current = new URL(location, current).href
      continue
    }
    if (!res.ok) throw new Error('upstream')
    const xml = await readLimited(res)
    return xml
  }
  throw new Error('redirect_blocked')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    const origin = req.headers.get('Origin')
    if (origin && !ALLOWED_ORIGIN.test(origin)) return new Response(null, { status: 403 })
    return new Response(null, { status: 204, headers: cors(req) })
  }
  if (req.method !== 'GET') return json(req, 405, { ok: false, error: 'method_not_allowed' })

  let target
  try {
    target = resolveRssTarget(new URL(req.url).searchParams)
  } catch (_e) {
    return json(req, 400, { ok: false, error: 'bad_request' })
  }
  if (!target.ok) return json(req, target.status, { ok: false, error: target.error })

  let xml = ''
  try {
    xml = await fetchAllowedRss(target.rssUrl)
  } catch (err) {
    const code = err instanceof Error ? err.message : 'upstream'
    if (code === 'timeout') return json(req, 504, { ok: false, error: 'timeout' })
    if (code === 'too_large') return json(req, 502, { ok: false, error: 'too_large' })
    if (code === 'redirect_blocked') return json(req, 502, { ok: false, error: 'redirect_blocked' })
    return json(req, 502, { ok: false, error: 'upstream' })
  }

  const posts = parseBlogRss(xml)
  if (!posts.length) return json(req, 502, { ok: false, error: 'empty_feed' })
  return json(req, 200, {
    ok: true,
    blogId: target.blogId,
    fetchedAt: new Date().toISOString(),
    posts: posts
  }, true)
})
