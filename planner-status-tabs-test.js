/* node planner-status-tabs-test.js — 현황 3탭 · 지점 필터 · share-data.js */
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
function fnBody(src, name){
  var start = src.indexOf('function ' + name + '(');
  var i = src.indexOf('{', start);
  var depth = 0;
  for(var n = i; n < src.length; n++){
    if(src[n] === '{') depth++;
    else if(src[n] === '}'){
      depth--;
      if(!depth) return src.slice(start, n + 1);
    }
  }
  throw new Error('missing ' + name);
}
var planner = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var ui = fs.readFileSync(path.join(dir, 'planner-status-ui.js'), 'utf8');
var index = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
var shareHtml = fs.readFileSync(path.join(dir, 'share.html'), 'utf8');
var shareData = fs.readFileSync(path.join(dir, 'share-data.js'), 'utf8');

assert(index.indexOf('share-data.js') >= 0, 'index.html loads share-data.js');
assert(shareHtml.indexOf('공통 운영') >= 0 && shareHtml.indexOf('>약수점<') >= 0 && shareHtml.indexOf('>인천점<') >= 0, '공유 페이지 탭 유지');
assert(fnBody(planner, 'renderOpsPromoMainHTML_').indexOf('renderOpsPromoLayoutHTML_') >= 0, '현황 본문은 새 레이아웃');
assert(fnBody(planner, 'renderOpsMarketingPanelHTML_').indexOf('skipBoard') >= 0, '콘텐츠 표는 신호등 보드를 건너뛸 수 있음');
assert(fnBody(planner, 'countOpsPromoTodayTasks_').indexOf('ops-y-26') >= 0 && fnBody(planner, 'countOpsPromoTodayTasks_').indexOf('ops-j-26') >= 0, '오늘 할 일 수는 지점 리포트를 유지');

var layout = fnBody(ui, 'renderOpsPromoLayoutHTML_');
['공통', '지점', '교육', 'setOpsPromoTab_'].forEach(function(bit){
  assert(layout.indexOf(bit) >= 0, '레이아웃: ' + bit);
});
assert(fnBody(ui, 'renderOpsCommonTabHTML_').indexOf('renderShareCycleHTML_') >= 0, '공통 탭 편성표');
assert(fnBody(ui, 'renderOpsCommonTabHTML_').indexOf('renderOpsPlanStripHTML_') >= 0, '올라갈 글 띠 유지');
assert(fnBody(ui, 'renderOpsBranchTabHTML_').indexOf('setOpsBranchFilter_') >= 0, '지점 필터');
var ads = fnBody(ui, 'renderOpsBranchAdsHTML_');
assert(fnBody(ui, 'renderOpsBranchTabHTML_').indexOf('renderOpsBranchAdsHTML_') >= 0 && ads.indexOf('ops-y-26') >= 0 && ads.indexOf('ops-j-26') >= 0, '지점 광고 리포트');
assert(fnBody(ui, 'renderOpsBranchTabHTML_').indexOf("renderOpsStatusExtrasHTML_('branch'") >= 0, '사실표는 지점 탭');
assert(fnBody(ui, 'renderOpsEduTabHTML_').indexOf('renderShareCoursesHTML_') >= 0, '교육 일정');
assert(ui.indexOf("common: ['blog', 'ig_park', 'threads', 'link_hub']") >= 0, '대표 채널');
assert(ui.indexOf("'cafe_muljak'") >= 0 && ui.indexOf("'ig_cmt'") >= 0 && ui.indexOf("'ig_movement'") >= 0 && ui.indexOf("'ig_face'") >= 0, '교육 채널');
assert(ui.indexOf('target="_blank"') >= 0 && ui.indexOf('지점 원장용 공유 페이지') >= 0, '공유 페이지 새 창');
assert(fnBody(ui, 'renderOpsStatusExtrasHTML_').indexOf('renderFactSheetHtml_') >= 0, '사실표 함수');
assert(fnBody(ui, 'renderOpsStatusExtrasHTML_').indexOf('renderKeywordSectionHtml_') >= 0, '키워드 함수');

var store = {};
var tabCtx = {
  location: { hash: '', pathname: '/index.html', search: '' },
  localStorage: {
    getItem: function(k){ return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function(k, v){ store[k] = String(v); }
  },
  getOpsManualState_: function(){ return { promoTab: '' }; }
};
vm.createContext(tabCtx);
vm.runInContext(['normalizeOpsPromoTab_', 'opsPromoLegacyBranch_', 'opsPromoHashRaw_', 'readOpsPromoStored_', 'getOpsPromoTab_', 'getOpsBranchFilter_'].map(function(name){
  return fnBody(planner, name);
}).join('\n'), tabCtx);
assert(tabCtx.normalizeOpsPromoTab_('mikadoc') === 'common', 'mikadoc → 공통');
assert(tabCtx.normalizeOpsPromoTab_('branding') === 'common', 'branding → 공통');
assert(tabCtx.normalizeOpsPromoTab_('#yaksu') === 'branch', 'yaksu → 지점');
assert(tabCtx.normalizeOpsPromoTab_('jakjeon') === 'branch', 'jakjeon → 지점');
assert(tabCtx.normalizeOpsPromoTab_('promo=edu') === 'edu', 'promo=edu');
assert(tabCtx.normalizeOpsPromoTab_('education') === 'edu', 'education → 교육');
assert(tabCtx.normalizeOpsPromoTab_('open/abc/1') === '', '초안 해시는 탭이 아님');
assert(tabCtx.opsPromoLegacyBranch_('yaksu') === 'yaksu' && tabCtx.opsPromoLegacyBranch_('jakjeon') === 'jakjeon', '옛 지점 필터');
assert(tabCtx.opsPromoLegacyBranch_('mikadoc') === '', '브랜딩은 지점 필터가 아님');
assert(tabCtx.getOpsPromoTab_() === 'common' && tabCtx.getOpsBranchFilter_() === 'all', '기본은 공통·전체');
store.ht_ops_promo_tab = 'mikadoc';
assert(tabCtx.getOpsPromoTab_() === 'common', '저장된 mikadoc');
store.ht_ops_promo_tab = 'yaksu';
assert(tabCtx.getOpsPromoTab_() === 'branch' && tabCtx.getOpsBranchFilter_() === 'yaksu', '저장된 약수점');
store.ht_ops_promo_tab = 'jakjeon';
assert(tabCtx.getOpsPromoTab_() === 'branch' && tabCtx.getOpsBranchFilter_() === 'jakjeon', '저장된 인천점');
store.ht_ops_branch_filter = 'all';
assert(tabCtx.getOpsBranchFilter_() === 'all', '필터를 따로 저장하면 그게 우선');
tabCtx.location.hash = '#edu';
assert(tabCtx.getOpsPromoTab_() === 'edu', '해시 edu');
tabCtx.location.hash = '#yaksu';
assert(tabCtx.getOpsPromoTab_() === 'branch' && tabCtx.getOpsBranchFilter_() === 'yaksu', '해시 약수는 필터보다 앞');
tabCtx.location.hash = '#open/draft/1/blog';
assert(tabCtx.getOpsPromoTab_() === 'branch', '초안 해시는 저장 탭을 유지');
tabCtx.location.hash = '#promo=jakjeon';
assert(tabCtx.getOpsPromoTab_() === 'branch' && tabCtx.getOpsBranchFilter_() === 'jakjeon', 'promo=jakjeon');
tabCtx.location.hash = '';

var uiCtx = {
  console: console,
  window: {},
  document: {
    getElementById: function(){ return null; },
    addEventListener: function(){},
    createElement: function(){ return { style: {}, appendChild: function(){} }; },
    head: { appendChild: function(){} }
  },
  localStorage: {
    getItem: function(){ return null; },
    setItem: function(){}
  },
  escapeHtml: function(s){
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  },
  setTimeout: function(){},
  Date: Date,
  Intl: Intl,
  Math: Math,
  parseInt: parseInt,
  isNaN: isNaN
};
uiCtx.window = uiCtx;
vm.createContext(uiCtx);
vm.runInContext(shareData + '\n' + ui, uiCtx);
assert(uiCtx.shareCycleWeekIndex_('2026-12-14', '2026-12-11') === -1, '적용 전');
assert(uiCtx.shareCycleWeekIndex_('2026-12-14', '2026-12-14') === 0, '1주차 시작');
assert(uiCtx.shareCycleWeekIndex_('2026-12-14', '2026-12-20') === 0, '1주차 끝');
assert(uiCtx.shareCycleWeekIndex_('2026-12-14', '2026-12-21') === 1, '2주차');
assert(uiCtx.shareCycleWeekIndex_('2026-12-14', '2026-12-28') === 0, '다시 1주차');
assert(uiCtx.shareDowIndexFromYmd_('2026-12-11') === 4, '2026-12-11은 금요일');
assert(uiCtx.shareDowIndexFromYmd_('2026-12-14') === 0, '2026-12-14는 월요일');
var ymd = uiCtx.shareKstYmd_(new Date());
var dow = uiCtx.shareDowIndexFromYmd_(ymd);
var dowName = ['월', '화', '수', '목', '금', '토', '일'][dow];
function kstNoon(day){ return new Date(day + 'T12:00:00+09:00'); }
function todayMarks(html){ return (html.match(/ops-share-today/g) || []).length; }
function weekPiece(html, index){ return html.split('class="ops-share-week"').slice(1)[index] || ''; }
var pubWeeks = uiCtx.SHARE_PUBLIC.schedule.weeks;
assert(pubWeeks[0].days[3].name === 'Re:Al' && pubWeeks[0].days[3].detail === '릴스' && pubWeeks[0].days[5].name === 'IFC' && pubWeeks[0].days[5].detail === '릴스', '1주차 목·토 릴스');
assert(pubWeeks[0].days[1].name === 'CMT' && pubWeeks[0].days[1].detail !== '릴스', '1주차 화 CMT는 릴스 아님');
assert(pubWeeks[1].days[1].name === 'CMT' && pubWeeks[1].days[1].detail === '릴스' && pubWeeks[1].days[4].name === '리얼페이스' && pubWeeks[1].days[4].detail === '릴스', '2주차 화·금 릴스');
assert(pubWeeks[1].days[3].name === 'Re:Al' && pubWeeks[1].days[3].detail !== '릴스', '2주차 목 Re:Al은 릴스 아님');
var before = uiCtx.renderShareCycleHTML_(kstNoon('2026-12-11'));
assert(before.indexOf('오늘은 2026-12-11 금요일 · 2026-12-14(월)부터 1주차 적용') >= 0, '적용 전 안내');
assert(before.indexOf('is-today') < 0 && todayMarks(before) === 0, '적용 전에는 오늘 배지 없음');
var week1 = uiCtx.renderShareCycleHTML_(kstNoon('2026-12-17'));
assert(todayMarks(week1) === 1 && weekPiece(week1, 0).indexOf('ops-share-today') >= 0 && weekPiece(week1, 1).indexOf('ops-share-today') < 0, '1주차 목요일에만 오늘');
assert(weekPiece(week1, 0).indexOf('Re:Al') >= 0 && weekPiece(week1, 0).indexOf('ops-share-reel') >= 0, '1주차 Re:Al 릴스');
assert(weekPiece(week1, 0).indexOf('CMT') >= 0, '1주차 CMT');
var week2 = uiCtx.renderShareCycleHTML_(kstNoon('2026-12-22'));
assert(todayMarks(week2) === 1 && weekPiece(week2, 1).indexOf('ops-share-today') >= 0 && weekPiece(week2, 0).indexOf('ops-share-today') < 0, '2주차 화요일에만 오늘');
var cycle = uiCtx.renderShareCycleHTML_();
assert(cycle.indexOf('data-share-source="share-data.js"') >= 0, '편성표 출처');
assert(cycle.indexOf('1주차') >= 0 && cycle.indexOf('2주차') >= 0, '2주 카드');
assert(cycle.indexOf('19:30') >= 0 && cycle.indexOf('21:00') >= 0, '게시 시각');
assert(cycle.indexOf('#3A5080') >= 0 && cycle.indexOf('#8B1E3D') >= 0, '프로그램 색');
var liveWeek = uiCtx.shareCycleWeekIndex_('2026-12-14', ymd);
if(liveWeek < 0){
  assert(todayMarks(cycle) === 0 && cycle.indexOf('오늘은 ' + ymd + ' ' + dowName + '요일 · 2026-12-14(월)부터 1주차 적용') >= 0, '오늘이 적용 전이면 안내만');
} else {
  assert(todayMarks(cycle) === 1 && cycle.indexOf('오늘은 ' + ymd + ' ' + dowName + '요일') >= 0, '적용 후 오늘 배지는 한 곳');
}
var courses = uiCtx.renderShareCoursesHTML_();
['2027-03-07', '일요일 6회', '정원 8명', '2027-01-24', '원데이', '5월', '11월', '4월', '10월'].forEach(function(bit){
  assert(courses.indexOf(bit) >= 0, '교육 일정: ' + bit);
});
var rules = uiCtx.renderOpsOperatingLinesHTML_();
['게시 시각', '인스타 공동 게시', '@dr.park_dc.pt', '@cmt_academy', '소식 끝 줄', '약수역 3분 · 작전역 2분 · 1:1 예약제', '콘텐츠 제작 흐름', '채널 현황·트렌드 조사', '예약 게시', 'target="_blank"', 'share.html', '지점 원장용 공유 페이지'].forEach(function(bit){
  assert(rules.indexOf(bit) >= 0, '운영 규칙: ' + bit);
});
assert(rules.indexOf('0507') < 0 && rules.indexOf('1359-4596') < 0, '운영 규칙에 전화 없음');
var cafe = uiCtx.renderShareCafeNoteHTML_();
assert(cafe.indexOf('화요일') >= 0 && cafe.indexOf('목요일') >= 0 && cafe.indexOf('수요일') >= 0 && cafe.indexOf('CMT') >= 0 && cafe.indexOf('Re:Al') >= 0 && cafe.indexOf('아파트너') >= 0, '물작메는 화·목, 아파트너는 수');
assert(cafe.indexOf('수요일 아침') < 0 && cafe.indexOf('금요일 아침') < 0, '예전 물작메 요일은 없음');
var dowCh = uiCtx.SHARE_PUBLIC.schedule.channelsByDow;
assert(dowCh[1].join(',') === '기본,교육 카페,물작메', '화요일 배지');
assert(dowCh[2].join(',') === '기본,소식,아파트너', '수요일 배지');
assert(dowCh[3].join(',') === '기본,교육 카페,물작메,호호요가', '목요일 배지');
assert(dowCh[4].join(',') === '기본,소식', '금요일 배지');
assert(dowCh[5].join(',') === '기본,교육 카페', '토요일 배지');
assert(dowCh[0].join(',') === '기본' && dowCh[6].join(',') === '기본,소식', '월·일 배지');
assert(before.indexOf('기본 = 블로그·인스타·쓰레드') >= 0 && before.indexOf('ops-share-badge') >= 0, '편성표 범례와 배지');
assert((before.match(/호호요가/g) || []).length === 2, '호호요가는 두 주차 목요일');
assert(ui.indexOf('content:"▾"') >= 0 && ui.indexOf('content:"▴"') >= 0, '접힘 카드 삼각형');
assert(uiCtx.opsNewsChannelIds_('all').join(',') === 'place_yaksu,place_jakjeon,karrot_yaksu,karrot_jakjeon,kakao_yaksu,kakao_jakjeon,aptner', '전체 소식 채널');
assert(uiCtx.opsNewsChannelIds_('yaksu').indexOf('place_jakjeon') < 0 && uiCtx.opsNewsChannelIds_('yaksu').indexOf('aptner') >= 0 && uiCtx.opsNewsChannelIds_('yaksu').indexOf('place_yaksu') >= 0, '약수 필터');
assert(uiCtx.opsNewsChannelIds_('jakjeon').indexOf('karrot_yaksu') < 0 && uiCtx.opsNewsChannelIds_('jakjeon').indexOf('kakao_jakjeon') >= 0, '인천 필터');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('planner-status-tabs-test ok');
