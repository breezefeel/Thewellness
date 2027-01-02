/* node planner-writing-rules-ui-test.js
 * 카드 상세의 작성 규칙은 기본 화면에서 접고, 문구는 저장소·가이드에 남긴다.
 */
var fs = require('fs');
var path = require('path');
var dir = __dirname;
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); }
  else console.log('OK', msg);
}
function grab(src, name){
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

var planner = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var social = fs.readFileSync(path.join(dir, 'planner-social.js'), 'utf8');
var cafe = fs.readFileSync(path.join(dir, 'planner-cafe.js'), 'utf8');
var guide = fs.readFileSync(path.join(dir, '콘텐츠_기준.md'), 'utf8');
var sheet = grab(planner, 'renderSheetContent');
var rulesFn = grab(planner, 'sheetWritingRulesHTML_');
var inspect = grab(planner, 'sheetInspectPanelHTML_');

assert(rulesFn.indexOf('<details class="sheet-writing-rules') >= 0 && rulesFn.indexOf('<summary>작성 규칙</summary>') >= 0, '작성 규칙은 접힌 details');
assert(rulesFn.indexOf(' open') < 0, '작성 규칙은 기본으로 닫혀 있다');
assert(sheet.indexOf("sheetWritingRulesHTML_('threads')") >= 0 && sheet.indexOf("sheetEditField_('댓글', 'sheet-threads-comment'") >= 0, '쓰레드 댓글 라벨은 짧고 규칙은 접힌다');
assert(sheet.indexOf("help: '단일 글이면 비워 두세요.") < 0 && sheet.indexOf("help: '타래는 첫 훅 한 줄.") < 0, '쓰레드 칸 아래 규칙 문단을 그리지 않는다');
assert(sheet.indexOf("sheetEditField_('캡션', 'sheet-insta-caption'") >= 0 && sheet.indexOf("help: '띄어쓰기로 구분") < 0, '인스타 캡션·해시태그 규칙을 칸 아래서 뺀다');
assert(sheet.indexOf("sheetWritingRulesHTML_('insta')") >= 0 && sheet.indexOf("sheetBlogHelpHtml_(") >= 0 && sheet.indexOf("sheetWritingRulesHTML_('news'") >= 0 && sheet.indexOf("sheetWritingRulesHTML_('images')") >= 0, '채널 탭마다 작성 규칙을 둔다');
assert(sheet.indexOf('bodyHTML = tabsHTML + renderThumbMakerCard_(content) + socialSlot') >= 0, '이미지 탭은 썸네일 만들기를 앞에 둔다');
assert(planner.indexOf('단일 글이면 비워 두세요. 타래는 빈 줄로 나뉜 단락이 댓글 하나(2~4개, 각 500자 이내, 주어를 살려 단독으로 읽히게). [댓글] 라벨은 넣지 마세요. 외부 링크는 댓글 utm_content=reply_link. 빈 줄이 있으면 그 경계를 유지하고, 빈 줄이 없을 때만 마침표로 나눕니다.') >= 0, '쓰레드 댓글 규칙 원문을 남긴다');
assert(planner.indexOf('타래는 첫 훅 한 줄. 단일 글은 200자 안팎의 질문·공감형이고 댓글 칸을 비웁니다. 일반인 글은 자가 점검 질문으로 끝내세요. 외부 링크는 본문 utm_content=main_link.') >= 0, '쓰레드 본문 규칙 원문을 남긴다');
assert(planner.indexOf('띄어쓰기로 구분 · 넣은 #은 그대로 둬요 · 6~8개') >= 0, '인스타 해시태그 규칙을 남긴다');
assert(planner.indexOf('카드 칸 작성 규칙') >= 0 && planner.indexOf('작성 가이드 · 운영 규칙') >= 0, '현황 작성 가이드에도 카드 칸 규칙을 둔다');
assert(inspect.indexOf('<details class="sheet-inspect-panel"') >= 0 && inspect.indexOf(' open') < 0, '검수이 체크리스트는 접힌 채로 둔다');
assert(rulesFn.indexOf('원장 관점 한 문장') < 0, '작성 규칙 렌더는 저장된 문구를 그대로 접어 보여 준다');
assert(planner.indexOf('새 글의 첫 문단에 원장 관점 한 문장을 넣습니다') >= 0, '블로그·인스타·쓰레드 작성 규칙에 원장 관점');
assert(planner.indexOf("id: 'director-view'") >= 0 && planner.indexOf('첫 문단에 원장 관점 한 문장이 있는가') >= 0, '검수 체크리스트에 원장 관점 항목');
assert(planner.indexOf('없어도 검수 마침을 막지 않습니다') >= 0, '원장 관점 항목은 검수 마침을 막지 않는다');
assert(planner.indexOf('관점은 원장이 확인한 문장만 씁니다') >= 0 && planner.indexOf('지어낸 일화나 사례로 관점을 만들지 않습니다') >= 0, '관점은 확인된 문장만 쓰고 지어낸 일화와 구분한다');
assert(guide.indexOf('원장 관점 한 문장') >= 0 && guide.indexOf('이미 예약된 카드 본문은 이 규칙 때문에 자동으로 고치지 않는다') >= 0, '콘텐츠 기준에 원장 관점과 예약 카드 보호');
assert(social.indexOf('댓글 박스의 빈 줄마다 본문 아래 이어지는 댓글로 하나씩 올립니다.') < 0, '쓰레드 소셜 칸의 항상 보이는 안내를 뺀다');
assert(planner.indexOf('댓글 박스의 빈 줄마다 본문 아래 이어지는 댓글로 하나씩 올립니다.') >= 0, '소셜 댓글 안내 원문은 작성 규칙에 남긴다');
assert(cafe.indexOf('서식 표시: **굵게**') >= 0 && cafe.indexOf('박준규 최종 OK 는 준규 님이 그 글을 보고 직접 표시합니다.') >= 0, '카페 규칙 원문은 카페 모듈에 남긴다');
assert(guide.indexOf('utm_content=reply_link') >= 0 && guide.indexOf('타래 댓글은 2~4개') >= 0 && guide.indexOf('카드 상세 채널 탭의 작성 규칙') >= 0, '콘텐츠_기준이 접힌 카드 규칙과 UTM·타래 기준을 담는다');
assert(planner.indexOf("'threads.comment': { block: 'threads'") >= 0 && planner.indexOf('utm_content=reply_link') >= 0, '칸 재생성 지시문은 그대로다');

if(fail){
  console.error(fail + ' assertion(s) failed');
  process.exit(1);
}
console.log('planner-writing-rules-ui-test: ok');
