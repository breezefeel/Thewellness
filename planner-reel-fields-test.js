/* node planner-reel-fields-test.js
 * 인스타 편집 화면의 접이식 「게시 정보 · 릴스」 블록에서
 * insta.reelCaption / insta.reelCoverFilename을 보고 고치고 저장할 수 있는지 확인한다.
 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var failed = 0;
function assert(cond, msg){
  if(cond) return;
  failed++;
  console.error('FAIL: ' + msg);
}
var plannerSrc = fs.readFileSync(path.join(__dirname, 'planner.js'), 'utf8');
var cssSrc = fs.readFileSync(path.join(__dirname, 'planner.css'), 'utf8');

function grab(name){
  var token = 'function ' + name + '(';
  var i = plannerSrc.indexOf(token);
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0;
  var j = plannerSrc.indexOf('{', i);
  for(var k = j; k < plannerSrc.length; k++){
    if(plannerSrc[k] === '{') depth++;
    else if(plannerSrc[k] === '}'){ depth--; if(!depth) return plannerSrc.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}
function grabToggle(){
  var token = 'window.onInstaExtraFoldToggle_ = function(el){';
  var i = plannerSrc.indexOf(token);
  if(i < 0) throw new Error('missing onInstaExtraFoldToggle_');
  var depth = 0;
  var j = plannerSrc.indexOf('{', i);
  for(var k = j; k < plannerSrc.length; k++){
    if(plannerSrc[k] === '{') depth++;
    else if(plannerSrc[k] === '}'){ depth--; if(!depth) return plannerSrc.slice(i, k + 1); }
  }
  throw new Error('unclosed onInstaExtraFoldToggle_');
}

var sheetRender = grab('renderSheetContent');
var instaBranch = sheetRender.slice(sheetRender.indexOf("tab==='insta'"), sheetRender.indexOf("tab==='threads'"));
assert(instaBranch.indexOf('instaExtraFoldHTML_(ig)') >= 0, '인스타 탭이 접이식 게시 정보·릴스 블록을 그린다');
assert(instaBranch.indexOf('reelCaption') >= 0, '인스타 탭 빈 상태 판단이 릴스 캡션을 안다');
assert(sheetRender.indexOf('reelCaptionSheetBlock_') < 0 && sheetRender.indexOf('content-lint-box') < 0, '예전 릴스 캡션 블록과 자동 점검 상자는 카드 창에 다시 넣지 않는다');

var fieldsSrc = grab('instaExtraFieldsHTML_');
assert(fieldsSrc.indexOf("id=\"sheet-reel-caption\"") >= 0, '릴스 캡션 입력칸 id가 있다');
assert(fieldsSrc.indexOf("inp('sheet-reel-cover'") >= 0 || fieldsSrc.indexOf('id="sheet-reel-cover"') >= 0, '릴스 커버 파일명 입력칸 id가 있다');
assert(fieldsSrc.indexOf('ig.reelCaption') >= 0 && fieldsSrc.indexOf('ig.reelCoverFilename') >= 0, '두 입력칸이 저장된 값을 채운다');
assert(fieldsSrc.indexOf('generateReelCaptionFromBlog_') >= 0, '블로그로 릴스 캡션 만들기 버튼이 함께 있다');

var foldSrc = grab('instaExtraFoldHTML_');
assert(foldSrc.indexOf('instaExtraFieldsHTML_') >= 0 && foldSrc.indexOf('<details') >= 0, '접이식 details 안에 게시 정보·릴스 칸을 둔다');

var foldCtx = {
  state: { selectedId: 'd1' },
  escapeHtml: function(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); },
  window: {},
  console: console
};
vm.createContext(foldCtx);
vm.runInContext(fieldsSrc + '\n' + foldSrc + '\n' + grabToggle(), foldCtx);
var closed = foldCtx.instaExtraFoldHTML_({ hook: '후킹', caption: '본문' });
assert(closed.indexOf('sheet-reel-caption') >= 0 && closed.indexOf('sheet-reel-cover') >= 0, '일반 피드 카드에도 접힌 입력칸이 있다');
assert(closed.indexOf('<summary>게시 정보 · 릴스</summary>') >= 0, '요약은 짧게 「게시 정보 · 릴스」');
assert(closed.indexOf(' open') < 0, '값이 없는 일반 피드 카드는 접힌 채로 둔다');
var withReel = foldCtx.instaExtraFoldHTML_({ reelCaption: '릴스 캡션입니다', reelCoverFilename: '261107_커버_v4.jpg' });
assert(withReel.indexOf(' open') < 0, '릴스 값이 있어도 최종 검토 화면을 위해 기본은 접어 둔다');
assert(withReel.indexOf('릴스 캡션입니다') >= 0 && withReel.indexOf('261107_커버_v4.jpg') >= 0, '접힌 details 안에 저장된 릴스 캡션·커버 파일명이 그대로 있다');
foldCtx.state.selectedId = 'd2';
foldCtx.window.onInstaExtraFoldToggle_({ open: true });
assert(foldCtx.state._instaExtraFoldOpen.d2 === true, '펼침 상태는 카드별로 기억한다');
var reopened = foldCtx.instaExtraFoldHTML_({ hook: '후킹' });
assert(reopened.indexOf(' open') >= 0, '사용자가 펼친 카드는 다시 그려도 펼쳐진다');

// 입력칸 → 저장 → 내용 반영 왕복
var domValues = {
  'sheet-insta-hook': '후킹',
  'sheet-insta-caption': '본문',
  'sheet-insta-hashtags': '태그1 #태그2',
  'sheet-insta-posttime': '평일 19:30',
  'sheet-insta-format': 'carousel',
  'sheet-insta-order': '1 썸네일 → 2 근거',
  'sheet-insta-cover': '261107_thumb.png',
  'sheet-reel-caption': '수정한 릴스 캡션',
  'sheet-reel-cover': '261107_커버_v4.jpg'
};
var readCtx = {
  document: { getElementById: function(id){ return Object.prototype.hasOwnProperty.call(domValues, id) ? { value: domValues[id] } : null; } },
  console: console
};
vm.createContext(readCtx);
vm.runInContext(grab('sheetFieldText_') + '\n' + grab('parseHashtagInput_') + '\n' + grab('readSheetInstaEdits_') + '\n' + grab('applySheetInstaEdits_'), readCtx);
var edits = readCtx.readSheetInstaEdits_();
assert(edits.reelCaption === '수정한 릴스 캡션' && edits.reelCoverFilename === '261107_커버_v4.jpg', '입력칸의 릴스 캡션·커버 파일명을 읽는다');
assert(edits.postTime === '평일 19:30' && edits.format === 'carousel' && edits.coverFilename === '261107_thumb.png', '게시 정보 칸도 함께 읽는다');
var content = { insta: { hook: '옛 후킹', caption: '옛 본문', carousel: [], hashtags: [], reelCaption: '옛 릴스 캡션', reelCoverFilename: '261107_커버_v3.png' } };
readCtx.applySheetInstaEdits_(content);
assert(content.insta.reelCaption === '수정한 릴스 캡션' && content.insta.reelCoverFilename === '261107_커버_v4.jpg', '저장하면 기존 릴스 값이 고친 값으로 바뀐다');
assert(content.insta.hook === '후킹' && content.insta.caption === '본문', '기존 피드 필드 저장은 그대로');

// 일반 피드 카드처럼 릴스 입력칸이 DOM에 없으면 저장된 값은 건드리지 않는다.
delete domValues['sheet-reel-caption'];
delete domValues['sheet-reel-cover'];
var edits2 = readCtx.readSheetInstaEdits_();
var content2 = { insta: { hook: '옛 후킹', caption: '옛 본문', carousel: [], hashtags: [], reelCaption: '남아 있는 릴스 캡션', reelCoverFilename: '남아 있는 커버.png' } };
readCtx.applySheetInstaEdits_(content2);
assert(content2.insta.reelCaption === '남아 있는 릴스 캡션' && content2.insta.reelCoverFilename === '남아 있는 커버.png', '없는 칸은 기존 릴스 값을 지우지 않는다');

// 일반 피드 카드: 게시 정보·릴스 칸이 비어 있으면 새 빈 속성을 만들지 않는다.
domValues = {
  'sheet-insta-hook': '후킹',
  'sheet-insta-caption': '본문',
  'sheet-insta-hashtags': '태그1',
  'sheet-insta-format': 'single',
  'sheet-insta-posttime': '',
  'sheet-insta-order': '',
  'sheet-insta-cover': '',
  'sheet-reel-caption': '',
  'sheet-reel-cover': ''
};
var feed = { insta: { hook: '옛 후킹', caption: '옛 본문', carousel: [], hashtags: ['태그1'] } };
readCtx.applySheetInstaEdits_(feed);
assert(!Object.prototype.hasOwnProperty.call(feed.insta, 'reelCaption') && !Object.prototype.hasOwnProperty.call(feed.insta, 'reelCoverFilename') && !Object.prototype.hasOwnProperty.call(feed.insta, 'format'), '일반 피드 카드에는 빈 게시 정보·릴스 속성을 새로 넣지 않는다');
assert(feed.insta.hook === '후킹' && feed.insta.caption === '본문', '일반 피드 카드의 기존 저장은 그대로');

// 사용자가 릴스 캡션을 새로 입력하거나 기존 릴스 캡션을 지우면 반영된다.
domValues['sheet-reel-caption'] = '새 릴스 캡션';
var feed2 = { insta: { hook: '옛 후킹', caption: '옛 본문', carousel: [], hashtags: ['태그1'] } };
readCtx.applySheetInstaEdits_(feed2);
assert(feed2.insta.reelCaption === '새 릴스 캡션', '새 릴스 캡션 입력이 저장된다');
domValues['sheet-reel-caption'] = '';
readCtx.applySheetInstaEdits_(feed2);
assert(feed2.insta.reelCaption === '', '기존 릴스 캡션을 비우면 지워진다');

assert(cssSrc.indexOf('.insta-extra-fields label') >= 0, '게시 정보·릴스 칸 라벨 스타일이 있다');

console.log(failed ? ('FAILED ' + failed) : 'ALL PASS');
process.exit(failed ? 1 : 0);
