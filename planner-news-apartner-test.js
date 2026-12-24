/* node planner-news-apartner-test.js
 * 소식 탭에 아파트너 채널을 두고, 카드 메모의 [아파트너 복사 본문]을 불러온다. */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var css = fs.readFileSync(path.join(dir, 'planner.css'), 'utf8');
var failed = 0;
function assert(cond, msg){
  if(cond) return;
  failed++;
  console.error('FAIL: ' + msg);
}
function grab(name){
  var token = 'function ' + name + '(';
  var i = src.indexOf(token);
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0;
  var j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}
function grabVar(name){
  var token = 'var ' + name + ' = ';
  var i = src.indexOf(token);
  if(i < 0) throw new Error('missing ' + name);
  var j = src.indexOf(';', i);
  return src.slice(i, j + 1);
}

assert(src.indexOf("{ id: 'apartner', label: '아파트너' }") >= 0, '소식 채널 정의에 아파트너가 있다');
assert(src.indexOf("NEWS_CHANNEL_DEFS_") >= 0 && src.indexOf("label: '당근'") < src.indexOf("label: '아파트너'"), '아파트너는 당근 다음이다');
assert(css.indexOf('.sheet-news-channels') >= 0 && css.indexOf('flex-wrap: wrap') >= 0, '소식 채널 칩은 줄바꿈된다');
assert(/@media \(max-width: 420px\)[\s\S]*\.sheet-news-chip/.test(css), '좁은 화면에서 소식 칩 간격을 줄인다');

var ctx = {
  state: { newsChannel: 'apartner', selectedId: 'card-1' },
  findDraftByIdAnywhere_: function(){
    return {
      id: 'card-1',
      sourceNote: '참고 메모\n\n[아파트너 복사 본문]\n서 있을 때 내 자세, 한번 살펴본 적 있나요\n\n편한 자세로 선 뒤 발 위치를 살펴봅니다.\n\n힐자계 힐링센터 · 커뮤니티 도서관 옆 · 1:1 예약제\n'
    };
  }
};
vm.createContext(ctx);
vm.runInContext([
  grabVar('NEWS_CHANNEL_DEFS_'),
  grabVar('NEWS_APARTNER_NOTE_MARK_'),
  grabVar('NEWS_APARTNER_END_LINE_'),
  grab('newsChannelIds_'),
  grab('normalizeNewsChannel_'),
  grab('getNewsChannel_'),
  grab('ensureNewsBlock_'),
  grab('newsChannelHasContent_'),
  grab('parseApartnerCopyFromSourceNote_'),
  grab('currentNewsDraft_'),
  grab('hydrateNewsApartnerFromNote_'),
  grab('getNewsChannelItem_'),
  grab('newsHasAnyContent_'),
  grab('formatNewsChannelText_'),
  grab('newsPublishKeyForChannel_')
].join('\n'), ctx);

assert(ctx.NEWS_CHANNEL_DEFS_.map(function(d){ return d.id; }).join(',') === 'naver,kakao,karrot,apartner', '채널 순서는 네이버·카카오·당근·아파트너');
assert(ctx.normalizeNewsChannel_('apartner') === 'apartner', 'apartner 키를 유지한다');
assert(ctx.newsPublishKeyForChannel_('apartner') === 'newsApartner', '발행 키는 newsApartner');

var parsed = ctx.parseApartnerCopyFromSourceNote_(ctx.findDraftByIdAnywhere_().sourceNote);
assert(parsed && parsed.title.indexOf('서 있을 때') >= 0, '메모에서 아파트너 제목을 읽는다');
assert(parsed.body.indexOf('발 위치') >= 0, '메모에서 아파트너 본문을 읽는다');
assert(parsed.body.indexOf('힐자계 힐링센터 · 커뮤니티 도서관 옆 · 1:1 예약제') >= 0, '메모 본문의 마지막 줄을 유지한다');

var labeled = ctx.parseApartnerCopyFromSourceNote_('[아파트너 복사 본문]\n제목: 앉기\n본문:\n좌골을 확인합니다.\nCTA:\n문의해 주세요.');
assert(labeled && labeled.title === '앉기' && labeled.body.indexOf('좌골') >= 0 && labeled.cta.indexOf('문의') >= 0, '제목·본문·CTA 라벨도 읽는다');

var content = { news: { naver: { title: '네이버 제목', body: '네이버 본문', cta: '' } } };
ctx.hydrateNewsApartnerFromNote_(content, ctx.findDraftByIdAnywhere_());
assert(content.news.apartner && content.news.apartner.title.indexOf('서 있을 때') >= 0, '빈 news.apartner는 메모 본문으로 채운다');
assert(content.news.naver.title === '네이버 제목', '기존 소식 채널은 그대로 둔다');

var kept = { news: { apartner: { title: '이미 있음', body: '저장된 아파트너 본문', cta: '' } } };
ctx.hydrateNewsApartnerFromNote_(kept, ctx.findDraftByIdAnywhere_());
assert(kept.news.apartner.title === '이미 있음', '이미 있는 news.apartner는 메모로 덮지 않는다');

var emptyNews = { news: { naver: { title: '', body: '', cta: '' } } };
assert(ctx.newsHasAnyContent_(emptyNews) === true, '소식 칸이 비어도 메모의 아파트너 본문이 있으면 소식이 있는 것으로 본다');

var copy = ctx.formatNewsChannelText_(content.news.apartner, 'apartner');
assert(copy.indexOf('[아파트너]') >= 0 && copy.indexOf('서 있을 때') >= 0, '전체 복사 문구에 아파트너 제목이 들어간다');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('ALL PASS');
