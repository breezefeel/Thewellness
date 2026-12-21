/* 네이버 블로그 RSS 프록시가 쓰는 허용 목록 · 파싱. 브라우저 모듈과 같은 규칙. */
export const ALLOWED_BLOG_IDS = ['allenjoy']
export const DEFAULT_BLOG_ID = 'allenjoy'
export const RSS_HOST = 'rss.blog.naver.com'
export const MAX_POSTS = 40

export function isAllowedBlogId(id) {
  const blogId = String(id == null ? '' : id).trim().toLowerCase()
  return ALLOWED_BLOG_IDS.indexOf(blogId) >= 0
}

export function rssUrlForBlogId(id) {
  const blogId = String(id || DEFAULT_BLOG_ID).trim().toLowerCase()
  if (!isAllowedBlogId(blogId)) return ''
  return 'https://' + RSS_HOST + '/' + blogId + '.xml'
}

export function isAllowedRssUrl(url) {
  const raw = String(url == null ? '' : url).trim()
  if (!raw) return false
  let parsed
  try { parsed = new URL(raw) } catch (_e) { return false }
  if (parsed.protocol !== 'https:') return false
  if (parsed.hostname !== RSS_HOST) return false
  if (parsed.username || parsed.password) return false
  if (parsed.port && parsed.port !== '443') return false
  if (parsed.search || parsed.hash) return false
  const m = String(parsed.pathname || '').match(/^\/([a-z0-9_-]+)\.xml$/i)
  return !!(m && isAllowedBlogId(m[1]))
}

export function resolveRssTarget(searchParams) {
  const params = searchParams || new URLSearchParams()
  if (params.has('url') || params.has('target') || params.has('src') || params.has('href')) {
    return { ok: false, status: 400, error: 'url_not_allowed' }
  }
  const requested = String(params.get('blog') || DEFAULT_BLOG_ID).trim().toLowerCase()
  if (!isAllowedBlogId(requested)) {
    return { ok: false, status: 400, error: 'blog_not_allowed' }
  }
  const rssUrl = rssUrlForBlogId(requested)
  if (!rssUrl || !isAllowedRssUrl(rssUrl)) {
    return { ok: false, status: 400, error: 'blog_not_allowed' }
  }
  return { ok: true, blogId: requested, rssUrl: rssUrl }
}

function decodeXmlText(text) {
  return String(text || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim()
}

export function parseBlogRss(xml) {
  const posts = []
  const re = /<item\b[\s\S]*?<\/item>/gi
  const src = String(xml || '')
  let m
  while ((m = re.exec(src)) && posts.length < MAX_POSTS) {
    const block = m[0]
    const titleRaw = (block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || ''
    const dateRaw = (block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || ''
    const ms = Date.parse(decodeXmlText(dateRaw) || dateRaw)
    if (Number.isNaN(ms)) continue
    posts.push({
      at: new Date(ms).toISOString(),
      title: decodeXmlText(titleRaw)
    })
  }
  return posts
}
