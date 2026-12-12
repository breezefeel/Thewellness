/* node planner-open-detail-tab-test.js
 * 카드 정보를 열면 이미지 탭이 먼저 켜지고, 링크가 탭을 지정하면 그 탭을 유지한다. */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); }
  else console.log('OK', msg);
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
function el(){
  return {
    textContent: '',
    className: '',
    innerHTML: '',
    hidden: false,
    classList: {
      add: function(){},
      remove: function(){},
      contains: function(){ return false; }
    },
    parentNode: { insertBefore: function(){} }
  };
}

var drafts = {
  1: { id: 'd1', topic: '블로그 카드' },
  6: { id: 'd6', topic: '일상 카드' },
  7: { id: 'd7', topic: '게시판 카드' }
};
var ctx = {
  console: console,
  CATEGORIES: {
    1: { id: 1, drafts: [drafts[1]] },
    6: { id: 6, drafts: [drafts[6]] },
    7: { id: 7, drafts: [drafts[7]] }
  },
  state: { selectedId: null, selectedCatId: null, activeTab: 'blog', _sheetUserEdited: true, _sheetDomDirty: true },
  _detailCloseGen_: 0,
  hashTabs: [],
  document: {
    getElementById: function(){ return el(); },
    createElement: function(){ return el(); }
  },
  setTimeout: function(){},
  isThreadCategory: function(id){ return id === 6; },
  isHeiljagyaeCategory: function(id){ return id === 7; },
  isBlogInstaCategory: function(id){ return id !== 6 && id !== 7 && id !== 8; },
  isDailyShareCategory: function(id){ return id === 6; },
  stripClinicBlogTitlePrefix_: function(s){ return s; },
  getDraftContent_: function(){ return null; },
  captureSheetBaseline_: function(){},
  renderSheetEmpty: function(){},
  lockBodyScroll_: function(){},
  scrollSheetBodyToStart_: function(){},
  setOpenDetailHash_: function(id, cat, tab){ ctx.hashTabs.push(tab); },
  findDraftByIdAnywhere_: function(id){
    return drafts[1].id === id ? drafts[1] : (drafts[6].id === id ? drafts[6] : (drafts[7].id === id ? drafts[7] : null));
  },
  getCatIdFromDraftId_: function(id){
    if(id === 'd6') return 6;
    if(id === 'd7') return 7;
    return 1;
  }
};
vm.createContext(ctx);
vm.runInContext([
  'isThreadCategory', 'isHeiljagyaeCategory', 'isBlogInstaCategory',
  'normalizeSheetTabForCategory_', 'resolveOpenDetailTab_', 'buildSheetTabsHTML',
  'openDetail', 'openOpsReviewCard_'
].map(grab).join('\n'), ctx);

function tabIsActive(html, label){
  return new RegExp('class="sheet-tab active"[^>]*>' + label + '<').test(html);
}
function openAndTabs(draftId, catId, tab){
  ctx.hashTabs = [];
  ctx.openDetail(draftId, catId, tab);
  return ctx.buildSheetTabsHTML(ctx.state.activeTab);
}

var html = openAndTabs('d1', 1);
assert(ctx.state.activeTab === 'images', '블로그 카드 클릭은 이미지 탭');
assert(tabIsActive(html, '이미지') && !tabIsActive(html, '블로그'), '블로그 카드의 활성 탭 버튼은 이미지');
assert(ctx.hashTabs[0] === 'images', '탭 없는 열기는 해시도 이미지');
assert(ctx.state._sheetUserEdited === false && ctx.state._sheetDomDirty === false, '열 때 수정 표시는 그대로 지운다');

html = openAndTabs('d6', 6);
assert(ctx.state.activeTab === 'images', '일상 공유 카드도 이미지 탭');
assert(tabIsActive(html, '이미지') && !tabIsActive(html, '일상 공유'), '일상 공유 카드의 활성 탭은 이미지');

html = openAndTabs('d7', 7);
assert(ctx.state.activeTab === 'images', '아파트너 카드도 이미지 탭');
assert(tabIsActive(html, '이미지') && !tabIsActive(html, '게시판'), '게시판 카드의 활성 탭은 이미지');

ctx.openOpsReviewCard_('d1');
assert(ctx.state.activeTab === 'images' && ctx.state.selectedId === 'd1', '검수 목록에서 열면 이미지 탭');
ctx.openOpsReviewCard_('d6');
assert(ctx.state.activeTab === 'images' && ctx.state.selectedCatId === 6, '일상 공유 검수 목록도 이미지 탭');
ctx.openOpsReviewCard_('missing');
assert(ctx.state.selectedId === 'd6', '없는 카드는 열지 않는다');

['blog', 'insta', 'threads', 'news'].forEach(function(tab){
  openAndTabs('d1', 1, tab);
  assert(ctx.state.activeTab === tab, '지정한 ' + tab + ' 탭은 유지');
});
openAndTabs('d6', 6, 'thread');
assert(ctx.state.activeTab === 'thread', '일상 공유 링크의 일상 공유 탭은 유지');
openAndTabs('d7', 7, 'community');
assert(ctx.state.activeTab === 'community', '게시판 링크의 게시판 탭은 유지');

var deepTab = ctx.normalizeSheetTabForCategory_('insta', 1);
openAndTabs('d1', 1, deepTab);
assert(ctx.state.activeTab === 'insta', '딥링크 #open/…/insta 는 인스타');
var bare = ctx.normalizeSheetTabForCategory_('', 1) || undefined;
openAndTabs('d1', 1, bare);
assert(ctx.state.activeTab === 'images', '탭 없는 딥링크는 이미지');

['', null, undefined, 'nope', 'blog'].forEach(function(tab){
  var expect = tab === 'blog' ? 'blog' : 'images';
  if(tab === 'blog'){
    openAndTabs('d6', 6, tab);
    assert(ctx.state.activeTab === 'images', '일상 공유에 없는 블로그 탭 지정은 이미지');
  } else {
    openAndTabs('d1', 1, tab);
    assert(ctx.state.activeTab === expect, '빈 탭 지정(' + String(tab) + ')은 이미지');
  }
});

assert(ctx.resolveOpenDetailTab_('images', 1) === 'images', '이미지 지정은 이미지');
assert(ctx.resolveOpenDetailTab_('INSTA', 1) === 'insta', '탭 이름은 소문자로 맞춘다');

var day = grab('openOpsPlanDay_');
var goAt = day.indexOf('function go(');
var go = day.slice(goAt, day.indexOf('if(list.length === 1)'));
assert(go.indexOf('openDetail(it.draftId, it.catId, undefined, { planYmd: ymd })') >= 0, '날짜 카드는 탭을 지정하지 않고 편성일을 넘긴다');
assert(go.indexOf("'blog'") < 0 && go.indexOf("'insta'") < 0 && go.indexOf("'threads'") < 0, '날짜 카드가 채널 탭을 고르지 않음');
var review = grab('openOpsReviewCard_');
assert(review.indexOf('openDetail(draftId, catId)') >= 0 && review.indexOf('channels[0]') < 0, '검수 목록은 저장 채널 탭을 넘기지 않음');
assert(src.indexOf('state.activeTab = resolveOpenDetailTab_(tab, catId)') >= 0, '카드 열기가 탭 결정을 쓴다');
assert(src.indexOf("opts.openDetailTab || 'images'") >= 0, '탭을 지정하지 않은 생성 완료는 이미지');
assert(src.indexOf('openDetailTab: openTab') >= 0, '초안 생성이 끝낼 탭을 지정하는 경로는 유지');
assert(src.indexOf("activeTab: 'images'") >= 0, '시트 기본 탭 값은 이미지');

if(fail){
  console.error(fail + ' assertion(s) failed');
  process.exit(1);
}
console.log('planner-open-detail-tab-test: ok');
