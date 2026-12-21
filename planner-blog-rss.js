/* 네이버 블로그 RSS 허용 목록 · 파싱 · 프록시 응답. 화면과 테스트가 같이 쓴다. */
var PlannerBlogRss = (function(){
  var ALLOWED_BLOG_IDS = ['allenjoy'];
  var DEFAULT_BLOG_ID = 'allenjoy';
  var RSS_HOST = 'rss.blog.naver.com';
  var PROXY_PATH = '/functions/v1/blog-rss';
  var MAX_POSTS = 40;

  function trim_(value){
    return String(value == null ? '' : value).replace(/^\s+|\s+$/g, '');
  }

  function isAllowedBlogId(id){
    var blogId = trim_(id).toLowerCase();
    return ALLOWED_BLOG_IDS.indexOf(blogId) >= 0;
  }

  function rssUrlForBlogId(id){
    var blogId = trim_(id || DEFAULT_BLOG_ID).toLowerCase();
    if(!isAllowedBlogId(blogId)) return '';
    return 'https://' + RSS_HOST + '/' + blogId + '.xml';
  }

  function isAllowedRssUrl(url){
    var raw = trim_(url);
    if(!raw) return false;
    var parsed;
    try { parsed = new URL(raw); } catch(eUrl){ return false; }
    if(parsed.protocol !== 'https:') return false;
    if(parsed.hostname !== RSS_HOST) return false;
    if(parsed.username || parsed.password) return false;
    if(parsed.port && parsed.port !== '443') return false;
    if(parsed.search || parsed.hash) return false;
    var path = parsed.pathname || '';
    var m = path.match(/^\/([a-z0-9_-]+)\.xml$/i);
    return !!(m && isAllowedBlogId(m[1]));
  }

  function proxyUrl(baseUrl, blogId){
    var base = trim_(baseUrl).replace(/\/+$/, '');
    var id = trim_(blogId || DEFAULT_BLOG_ID).toLowerCase();
    if(!base || !isAllowedBlogId(id)) return '';
    return base + PROXY_PATH + '?blog=' + encodeURIComponent(id);
  }

  function decodeXmlText_(text){
    return String(text || '')
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&')
      .replace(/^\s+|\s+$/g, '');
  }

  function parseBlogRss(xml){
    var posts = [];
    var re = /<item\b[\s\S]*?<\/item>/gi;
    var src = String(xml || '');
    var m;
    while((m = re.exec(src)) && posts.length < MAX_POSTS){
      var block = m[0];
      var titleRaw = (block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
      var dateRaw = (block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '';
      var ms = Date.parse(decodeXmlText_(dateRaw) || dateRaw);
      if(isNaN(ms)) continue;
      posts.push({
        at: new Date(ms).toISOString(),
        title: decodeXmlText_(titleRaw)
      });
    }
    return posts;
  }

  function normalizePost_(row){
    if(!row || typeof row !== 'object') return null;
    var ms = Date.parse(row.at || row.pubDate || row.date || '');
    if(isNaN(ms)) return null;
    return {
      at: new Date(ms).toISOString(),
      title: trim_(row.title || '')
    };
  }

  function postsFromProxyPayload(payload){
    if(payload == null) return null;
    if(typeof payload === 'string'){
      var text = trim_(payload);
      if(!text) return null;
      if(text.charAt(0) === '{' || text.charAt(0) === '['){
        try { return postsFromProxyPayload(JSON.parse(text)); } catch(eJson){ /* XML 본문으로 본다 */ }
      }
      var parsedXml = parseBlogRss(text);
      return parsedXml.length ? parsedXml : null;
    }
    if(Array.isArray(payload)){
      var list = payload.map(normalizePost_).filter(Boolean).slice(0, MAX_POSTS);
      return list.length ? list : null;
    }
    if(typeof payload !== 'object') return null;
    if(payload.ok === false) return null;
    if(Array.isArray(payload.posts)){
      var posts = payload.posts.map(normalizePost_).filter(Boolean).slice(0, MAX_POSTS);
      return posts.length ? posts : null;
    }
    if(typeof payload.xml === 'string') return postsFromProxyPayload(payload.xml);
    return null;
  }

  function summarizePosts(posts, nowMs){
    var now = nowMs == null ? Date.now() : nowMs;
    var last = null;
    var n7 = 0;
    (posts || []).forEach(function(post){
      var ms = Date.parse(post && post.at);
      if(isNaN(ms)) return;
      if(last == null || ms > last) last = ms;
      if(ms <= now + 86400000 && now - ms < 7 * 86400000) n7 += 1;
    });
    return { last: last, n7: posts && posts.length ? n7 : null, count: (posts || []).length };
  }

  return {
    ALLOWED_BLOG_IDS: ALLOWED_BLOG_IDS.slice(),
    DEFAULT_BLOG_ID: DEFAULT_BLOG_ID,
    isAllowedBlogId: isAllowedBlogId,
    rssUrlForBlogId: rssUrlForBlogId,
    isAllowedRssUrl: isAllowedRssUrl,
    proxyUrl: proxyUrl,
    parseBlogRss: parseBlogRss,
    postsFromProxyPayload: postsFromProxyPayload,
    summarizePosts: summarizePosts
  };
})();

if(typeof module !== 'undefined' && module.exports) module.exports = PlannerBlogRss;
