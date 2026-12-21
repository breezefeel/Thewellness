/* node planner-blog-rss-test.js — RSS 파싱 · 프록시 응답 · 허용 URL */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = __dirname;
var failed = 0;
function assert(cond, msg){
  if(cond) return;
  failed++;
  console.error('FAIL: ' + msg);
}

var Rss = require('./planner-blog-rss.js');
var sampleXml = [
  '<?xml version="1.0"?>',
  '<rss><channel>',
  '<item><title><![CDATA[목이 뻐근할 때]]></title><pubDate>Sun, 20 Dec 2026 19:30:00 +0900</pubDate></item>',
  '<item><title>어제 글</title><pubDate>Sat, 19 Dec 2026 19:30:00 +0900</pubDate></item>',
  '<item><title>날짜 없음</title></item>',
  '<item><title>지난달</title><pubDate>Mon, 30 Nov 2026 19:30:00 +0900</pubDate></item>',
  '</channel></rss>'
].join('');

var parsed = Rss.parseBlogRss(sampleXml);
assert(parsed.length === 3, '날짜 있는 item 만 파싱');
assert(parsed[0].title === '목이 뻐근할 때', 'CDATA 제목');
assert(parsed[0].at.indexOf('2026-12-20') === 0, '최신 글 ISO 날짜');
assert(Rss.parseBlogRss('').length === 0, '빈 XML 은 빈 목록');
assert(Rss.parseBlogRss('<rss></rss>').length === 0, 'item 없으면 빈 목록');

assert(Rss.isAllowedBlogId('allenjoy') === true, 'allenjoy 허용');
assert(Rss.isAllowedBlogId('AllenJoy') === true, '블로그 ID 대소문자 무시');
assert(Rss.isAllowedBlogId('other') === false, '다른 블로그 ID 거절');
assert(Rss.rssUrlForBlogId('allenjoy') === 'https://rss.blog.naver.com/allenjoy.xml', '허용 ID 는 고정 RSS 주소');
assert(Rss.rssUrlForBlogId('evil') === '', '허용되지 않은 ID 는 주소 없음');
assert(Rss.isAllowedRssUrl('https://rss.blog.naver.com/allenjoy.xml') === true, '허용 RSS URL');
assert(Rss.isAllowedRssUrl('http://rss.blog.naver.com/allenjoy.xml') === false, 'http 거절');
assert(Rss.isAllowedRssUrl('https://evil.example/allenjoy.xml') === false, '다른 호스트 거절');
assert(Rss.isAllowedRssUrl('https://rss.blog.naver.com/other.xml') === false, '다른 블로그 경로 거절');
assert(Rss.isAllowedRssUrl('https://rss.blog.naver.com/allenjoy.xml?url=https://example.com') === false, '쿼리가 붙은 RSS 거절');
assert(Rss.isAllowedRssUrl('https://127.0.0.1/allenjoy.xml') === false, '내부 주소 거절');
assert(Rss.proxyUrl('https://zjjziazvnhbkyygrtoxs.supabase.co/', 'allenjoy') === 'https://zjjziazvnhbkyygrtoxs.supabase.co/functions/v1/blog-rss?blog=allenjoy', '프록시 주소');
assert(Rss.proxyUrl('https://zjjziazvnhbkyygrtoxs.supabase.co', 'other') === '', '허용되지 않은 ID 는 프록시 주소 없음');

var fromJson = Rss.postsFromProxyPayload({
  ok: true,
  posts: [
    { at: '2026-12-20T10:30:00.000Z', title: '최신' },
    { at: 'not-a-date', title: '버림' }
  ]
});
assert(fromJson && fromJson.length === 1 && fromJson[0].title === '최신', 'JSON posts 정규화');
assert(Rss.postsFromProxyPayload({ ok: false, error: 'upstream' }) == null, '실패 JSON 은 null');
assert(Rss.postsFromProxyPayload(sampleXml).length === 3, 'XML 문자열도 처리');
assert(Rss.postsFromProxyPayload({ xml: sampleXml }).length === 3, 'xml 필드 처리');

var now = Date.parse('2026-12-21T04:00:00.000Z');
var summary = Rss.summarizePosts(parsed, now);
assert(summary.last === Date.parse(parsed[0].at), '최신 게시 시각');
assert(summary.n7 === 2, '최근 7일 건수');

var shared = fs.readFileSync(path.join(dir, 'supabase/functions/_shared/blog-rss.js'), 'utf8');
var edge = fs.readFileSync(path.join(dir, 'supabase/functions/blog-rss/index.ts'), 'utf8');
assert(shared.indexOf("ALLOWED_BLOG_IDS = ['allenjoy']") >= 0, '함수 허용 목록');
assert(shared.indexOf("params.has('url')") >= 0 && shared.indexOf("url_not_allowed") >= 0, '임의 URL 쿼리 거절');
assert(edge.indexOf('resolveRssTarget') >= 0 && edge.indexOf('isAllowedRssUrl') >= 0, '함수가 허용 URL 만 요청');
assert(edge.indexOf('rss.blog.naver.com/allenjoy.xml') < 0 || edge.indexOf('resolveRssTarget') >= 0, '함수는 허용 목록으로 주소를 만든다');
assert(edge.indexOf('FETCH_TIMEOUT_MS') >= 0 && edge.indexOf('AbortController') >= 0, '업스트림 타임아웃');
assert(edge.indexOf("CACHE_CONTROL = 'public, max-age=300'") >= 0, '짧은 캐시 헤더');
assert(edge.indexOf('Access-Control-Allow-Origin') >= 0, 'CORS 헤더');
assert(edge.indexOf("req.method !== 'GET'") >= 0, 'GET 만 허용');

var uiSrc = fs.readFileSync(path.join(dir, 'planner-status-ui.js'), 'utf8');
assert(uiSrc.indexOf("fetch('https://rss.blog.naver.com/allenjoy.xml'") < 0, '브라우저는 네이버 RSS 를 직접 부르지 않음');
assert(uiSrc.indexOf('/functions/v1/blog-rss') >= 0, '현황 UI 는 blog-rss 프록시 호출');
assert(uiSrc.indexOf('PLANNER_SUPABASE_URL') >= 0, '기존 Supabase 프로젝트 URL 사용');
assert(uiSrc.indexOf('블로그 RSS를 받지 못해 플래너 발행 기록으로 계산') >= 0, '실패 시 폴백 안내');

function loadUi(fetchImpl){
  var ctx = {
    console: console,
    window: {},
    document: {
      getElementById: function(){ return null; },
      addEventListener: function(){},
      createElement: function(){ return { style: {}, appendChild: function(){} }; },
      head: { appendChild: function(){} }
    },
    localStorage: { getItem: function(){ return null; }, setItem: function(){} },
    escapeHtml: function(s){ return String(s == null ? '' : s); },
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    Date: Date,
    Promise: Promise,
    fetch: fetchImpl,
    PLANNER_SUPABASE_URL: 'https://zjjziazvnhbkyygrtoxs.supabase.co',
    PLANNER_SUPABASE_ANON_KEY: 'sb_publishable_test',
    PlannerBlogRss: Rss,
    state: { published: {} }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(uiSrc, ctx);
  return ctx;
}

function jsonResponse(body, ok){
  return {
    ok: ok !== false,
    headers: { get: function(name){ return String(name).toLowerCase() === 'content-type' ? 'application/json' : ''; } },
    json: function(){ return Promise.resolve(body); },
    text: function(){ return Promise.resolve(JSON.stringify(body)); }
  };
}

var seen = [];
var okCtx = loadUi(function(url, opts){
  seen.push({ url: url, headers: opts && opts.headers });
  return Promise.resolve(jsonResponse({
    ok: true,
    posts: [
      { at: '2026-12-20T10:30:00.000Z', title: '최신' },
      { at: '2026-12-18T10:30:00.000Z', title: '그제' }
    ]
  }));
});

import('./supabase/functions/_shared/blog-rss.js').then(function(Shared){
  var allowed = Shared.resolveRssTarget(new URLSearchParams('blog=allenjoy'));
  assert(allowed.ok && allowed.rssUrl === 'https://rss.blog.naver.com/allenjoy.xml', '함수는 allenjoy RSS 만 고름');
  var blockedUrl = Shared.resolveRssTarget(new URLSearchParams('url=https://example.com'));
  assert(blockedUrl.ok === false && blockedUrl.error === 'url_not_allowed', '임의 url 쿼리 거절');
  var blockedBlog = Shared.resolveRssTarget(new URLSearchParams('blog=other'));
  assert(blockedBlog.ok === false && blockedBlog.error === 'blog_not_allowed', '목록 밖 블로그 거절');
  var def = Shared.resolveRssTarget(new URLSearchParams(''));
  assert(def.ok && def.blogId === 'allenjoy', 'blog 가 없으면 allenjoy');
  assert(Shared.parseBlogRss(sampleXml).length === 3, '함수 쪽 RSS 파싱');
  return okCtx.fetchBlogRssPosts_();
}).then(function(posts){
  assert(seen.length === 1, '프록시 한 번 호출');
  assert(String(seen[0].url).indexOf('https://zjjziazvnhbkyygrtoxs.supabase.co/functions/v1/blog-rss?blog=allenjoy') === 0, '설정된 프로젝트 URL 로 프록시 호출');
  assert(seen[0].headers && seen[0].headers.apikey === 'sb_publishable_test', '공개 키 apikey 헤더');
  assert(posts && posts.length === 2 && posts[0].title === '최신', '프록시 JSON 을 게시 목록으로 읽음');

  var failCtx = loadUi(function(){
    return Promise.resolve(jsonResponse({ ok: false, error: 'upstream' }, false));
  });
  return failCtx.fetchBlogRssPosts_().then(function(miss){
    assert(miss == null, '프록시 실패는 null 폴백');
    var throwCtx = loadUi(function(){ return Promise.reject(new Error('network')); });
    return throwCtx.fetchBlogRssPosts_().then(function(net){
      assert(net == null, '네트워크 오류도 null 폴백');
      var noUrl = loadUi(function(){ throw new Error('should not fetch'); });
      noUrl.PLANNER_SUPABASE_URL = '';
      vm.runInContext('PLANNER_SUPABASE_URL = "";', noUrl);
      return noUrl.fetchBlogRssPosts_().then(function(empty){
        assert(empty == null, '프로젝트 URL 이 없으면 요청하지 않음');
        if(failed){
          console.error(failed + ' failed');
          process.exit(1);
        }
        console.log('planner-blog-rss-test ok');
      });
    });
  });
}).catch(function(err){
  console.error(err);
  process.exit(1);
});

