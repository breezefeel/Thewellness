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
assert(fnBody(ui, 'renderOpsCommonTabHTML_').indexOf('renderShareCycleHTML_') < 0, '공통 탭에서 14줄 편성표 제거');
assert(ui.indexOf('function renderShareCycleHTML_') < 0, '현황 탭은 편성표 카드를 그리지 않음');
assert(fnBody(ui, 'renderOpsCommonTabHTML_').indexOf('renderOpsPlanStripHTML_') >= 0, '올라갈 글 띠 유지');
assert(fnBody(ui, 'renderOpsCommonTabHTML_').indexOf('renderOpsInspectGuideHTML_') >= 0, '공통 탭에 검수이 역할 안내');
assert(fnBody(ui, 'renderOpsCommonTabHTML_').indexOf('renderOpsWritingGuideHTML_') >= 0, '공통 탭에 작성 가이드');
assert(planner.indexOf('검수이 역할 &amp; 검수 체크리스트') >= 0 && planner.indexOf('sheet-inspect-panel') >= 0, '카드 창에 검수 체크리스트');
assert(planner.indexOf('작성 가이드 · 운영 규칙') >= 0 && planner.indexOf('블로그 분량 확보') >= 0 && planner.indexOf('자연스러운 사람 말투') >= 0, '작성 가이드에 분량·말투 항목');
assert(planner.indexOf('팀원별 실무 가이드 · 2026-12-26') >= 0 && planner.indexOf('3초 이후 배경 설명 컷아웃') >= 0 && planner.indexOf('검색 질문에 대한 명확한 답변 구조') >= 0, '작성 가이드에 12/26 팀원 기준');
assert(planner.indexOf('계약·프로필·일정·AV·자료') >= 0 && planner.indexOf('대면 실습·즉각 피드백') >= 0, '작성 가이드에 교육·기획 기준');
assert(planner.indexOf('일상·소개 글 포함 블로그는 500자 내외로 짧게 끝내지 않고') >= 0, '검수 체크리스트에 블로그 분량');
assert(planner.indexOf('「그렇게 하루들이 이어졌습니다」') >= 0 && planner.indexOf('기계적인 질문형 소제목 반복이 없다') >= 0, '검수 체크리스트에 사람 말투');
assert(planner.indexOf("label: '일상·소개'") >= 0 && planner.indexOf('DAILY_INTRO_BLOG_RULE') >= 0, '일상·소개 생성 틀');
assert(planner.indexOf('1월 카드부터 [2027 연말 사전 신청 혜택] 문구가 없다') >= 0 && planner.indexOf('인스타 @dr.park_dc.pt는 2주에 한 번만') >= 0, '검수 체크리스트에 2027-01 교육 홍보 기준');
assert(planner.indexOf('잘되고 있음을 보여 주는 글이면 실제로 있었던 일이고') >= 0 && planner.indexOf('고객이 할 수 있는 행동이 없으면 반려') >= 0, '검수 체크리스트에 잘되고 있음을 보여 주는 글');
assert(planner.indexOf('잘되고 있음을 보여 주는 글') >= 0 && planner.indexOf('다음 주 화요일 오후는 자리가 있어요') >= 0, '작성 가이드에 잘되고 있음을 보여 주는 글');
assert(fnBody(ui, 'renderOpsEduTabHTML_').indexOf('2027-01부터') >= 0 && fnBody(ui, 'renderOpsEduTabHTML_').indexOf('매주 1회') >= 0 && fnBody(ui, 'renderOpsEduTabHTML_').indexOf('2주에 한 번만') >= 0, '교육 탭에 1월 홍보 빈도');
assert(planner.indexOf('최종 결정은 원장님만 합니다') >= 0, '최종 결정은 원장만');
assert(fnBody(ui, 'renderOpsCommonTabHTML_').indexOf('renderOpsStatusExtrasHTML_') < 0, '공통 본문에서 운영 참고를 뺌');
assert(fnBody(ui, 'renderOpsCommonTabHTML_').indexOf('renderOpsChannelToolsHTML_') >= 0, '공통 채널 도구');
assert(fnBody(ui, 'renderOpsCommonTabHTML_').indexOf('channels-more') < 0 && fnBody(ui, 'renderOpsCommonTabHTML_').indexOf('소식 끝 줄') < 0, '확장 후보와 소식 끝 줄은 공통 본문 밖');
var layoutFn = fnBody(ui, 'renderOpsPromoLayoutHTML_');
assert(layoutFn.indexOf('업무 현황') >= 0 && layoutFn.indexOf('openOpsWorkStatusModal_') >= 0, '공통 헤더는 업무 현황');
assert(layoutFn.indexOf("tab === 'branch'") >= 0 && layoutFn.indexOf('지점 셋팅') >= 0, '지점 셋팅은 지점 탭');
assert(fnBody(ui, 'renderOpsBranchTabHTML_').indexOf("renderOpsOperatingLinesHTML_('branch')") >= 0, '소식 끝 줄은 지점 탭');
assert(fnBody(ui, 'renderOpsEduTabHTML_').indexOf("renderOpsHandoverHostHTML_('edu'") >= 0, '교육 운영은 교육 탭');
assert(fnBody(ui, 'renderOpsWorkStatusModalHTML_').indexOf("renderOpsOperatingLinesHTML_('common')") >= 0 && fnBody(ui, 'renderOpsWorkStatusModalHTML_').indexOf('expanded: true') >= 0, '업무 현황 모달은 펼친 공통 항목');
assert(planner.indexOf("plannerOverlayIsOpen_('ops-work-overlay')") >= 0 && planner.indexOf("plannerOverlayIsOpen_('ops-audit-overlay')") >= 0 && planner.indexOf("plannerOverlayIsOpen_('ops-banned-overlay')") >= 0, '모달은 ESC 스택에 등록');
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
var pubWeeks = uiCtx.SHARE_PUBLIC.schedule.weeks;
assert(pubWeeks[0].days[3].name === 'Re:Al' && pubWeeks[0].days[3].detail === '릴스' && pubWeeks[0].days[5].name === 'IFC' && pubWeeks[0].days[5].detail === '릴스', '1주차 목·토 릴스');
assert(pubWeeks[0].days[1].name === 'CMT' && pubWeeks[0].days[1].detail !== '릴스', '1주차 화 CMT는 릴스 아님');
assert(pubWeeks[1].days[1].name === 'CMT' && pubWeeks[1].days[1].detail === '릴스' && pubWeeks[1].days[4].name === '리얼페이스' && pubWeeks[1].days[4].detail === '릴스', '2주차 화·금 릴스');
assert(pubWeeks[1].days[3].name === 'Re:Al' && pubWeeks[1].days[3].detail !== '릴스', '2주차 목 Re:Al은 릴스 아님');
['opsPlanTintCss_', 'opsPlanCardFill_', 'opsPlanDateLabel_', 'opsPlanShareSlot_', 'opsPlanChannelNames_', 'opsPlanDayCardHTML_', 'opsPlanDayBriefHTML_', 'opsPlanYmd_', 'renderOpsPlanStripHTML_'].forEach(function(name){
  vm.runInContext(fnBody(planner, name), uiCtx);
});
uiCtx.collectOpsPlanByDay_ = function(){
  return {
    '2026-12-17': [
      { kind: 'plan', key: 'blog', draftId: 'd1' },
      { kind: 'review', reviewState: 'prep', draftId: 'd1', key: 'blog' }
    ],
    '2026-12-18': [
      { kind: 'review', reviewState: 'scheduled', draftId: 's1', key: 'blog' },
      { kind: 'review', reviewState: 'scheduled', draftId: 's2', key: 'insta' }
    ],
    '2026-12-19': [
      { kind: 'review', reviewState: 'review', draftId: 'r1' },
      { kind: 'review', reviewState: 'review', draftId: 'r2' },
      { kind: 'review', reviewState: 'review', draftId: 'r3' }
    ]
  };
};
uiCtx.getPublishChannelBadgeLabel_ = function(key){ return key === 'blog' ? '블로그' : key; };
uiCtx.opsReviewBadgeHTML_ = function(name){
  var labels = { prep: '준비 중', choice: '검토 요청', review: '최종 검토', reviewed: '예약 진행 중', scheduled: '예약 완료', rereview: '재검수 필요' };
  if(!labels[name]) return '';
  return '<span class="ops-review-badge is-' + name + '">' + labels[name] + '</span>';
};
uiCtx.renderOpsReviewQueueHTML_ = function(){ return ''; };
var thuSlot = uiCtx.opsPlanShareSlot_('2026-12-17');
assert(thuSlot && thuSlot.name === 'Re:Al' && thuSlot.reel && thuSlot.time === '21:00' && thuSlot.color === '#0F6D67' && thuSlot.soft === '#CCFBF1' && thuSlot.weekTitle === '1주차', '1주차 목 Re:Al 슬롯');
var tueSlot = uiCtx.opsPlanShareSlot_('2026-12-22');
assert(tueSlot.name === 'CMT' && tueSlot.reel && tueSlot.time === '21:00' && tueSlot.color === '#1D3E99' && tueSlot.soft === '#E0E7FF' && tueSlot.weekTitle === '2주차', '2주차 화 CMT 릴스');
var friSlot = uiCtx.opsPlanShareSlot_('2026-12-25');
assert(friSlot.name === '리얼페이스' && friSlot.reel && friSlot.time === '19:30' && friSlot.color === '#E1671F' && friSlot.soft === '#FFF7ED', '2주차 금 리얼페이스 릴스');
var realThu = uiCtx.opsPlanShareSlot_('2026-12-24');
assert(realThu.name === 'Re:Al' && !realThu.reel && realThu.color === '#0F6D67' && realThu.soft === '#CCFBF1', '2주차 목 Re:Al은 릴스 아님');
var monSlot = uiCtx.opsPlanShareSlot_('2026-12-14');
assert(monSlot.name === '도수' && monSlot.color === '#3574D7' && monSlot.soft === '#EFF6FF' && monSlot.time === '19:30' && !monSlot.reel, '월요일 도수');
assert(uiCtx.opsPlanShareSlot_('2026-12-16').color === '#129F74' && uiCtx.opsPlanShareSlot_('2026-12-16').soft === '#ECFDF5' && uiCtx.opsPlanShareSlot_('2026-12-19').color === '#C81F47' && uiCtx.opsPlanShareSlot_('2026-12-19').soft === '#FFF1F2', '리얼무브먼트·IFC 색');
var earlySlot = uiCtx.opsPlanShareSlot_('2026-12-11');
assert(earlySlot.before && !earlySlot.name && earlySlot.dow === '금', '적용 전 금요일');
var thuCard = uiCtx.opsPlanDayCardHTML_({ ymd: '2026-12-17', isToday: true, dots: '<i class="card-ch-dot ch-dot-blog"></i><i class="card-ch-dot ch-dot-insta"></i><i class="card-ch-dot ch-dot-threads"></i>', badges: '<span class="ops-review-badge is-prep">준비 중</span>' });
assert(thuCard.indexOf('is-today') >= 0 && thuCard.indexOf('ops-plan-today') < 0 && thuCard.indexOf('>오늘<') < 0 && /aria-label="[^"]*오늘/.test(thuCard), '오늘 테두리만 남고 배지는 없다');
assert(thuCard.indexOf('#0F6D67') >= 0 && thuCard.indexOf('#CCFBF1') >= 0 && thuCard.indexOf('ops-plan-label') >= 0 && thuCard.indexOf('>Re:Al<') >= 0, 'Re:Al 파스텔과 한 줄 라벨');
assert(thuCard.indexOf('Re:Al') >= 0 && thuCard.indexOf('ops-plan-reel') >= 0 && thuCard.indexOf('21:00') < 0 && thuCard.indexOf('목') >= 0 && thuCard.indexOf('12/17') >= 0, '카드에 프로그램·릴스·날짜, 시각 없음');
assert(thuCard.indexOf('ch-dot-blog') < 0 && thuCard.indexOf('ch-dot-insta') < 0 && thuCard.indexOf('ch-dot-threads') < 0 && thuCard.indexOf('ops-plan-dots') < 0 && thuCard.indexOf('준비 중') >= 0, '채널 점 없이 상태 배지만');
assert(thuCard.indexOf('ops-plan-num') < thuCard.indexOf('ops-plan-badges') && thuCard.indexOf('ops-plan-badges') < thuCard.indexOf('ops-plan-name'), '상태 배지는 날짜와 같은 줄');
assert(thuCard.indexOf('물작메') < 0 && thuCard.indexOf('호호요가') < 0 && thuCard.indexOf('교육 카페') < 0 && thuCard.indexOf('아파트너') < 0 && thuCard.indexOf('>기본<') < 0 && thuCard.indexOf('ops-share-badge') < 0, '카드 표면에 채널 배지 없음');
var plainCard = uiCtx.opsPlanDayCardHTML_({ ymd: '2026-12-24', isToday: false });
assert(plainCard.indexOf('ops-plan-today') < 0 && plainCard.indexOf('is-today') < 0 && plainCard.indexOf('릴스') < 0 && plainCard.indexOf('Re:Al') >= 0 && plainCard.indexOf('21:00') < 0, '오늘이 아니면 배지·릴스·시각 없음');
var beforeCard = uiCtx.opsPlanDayCardHTML_({ ymd: '2026-12-11', isToday: true });
assert(beforeCard.indexOf('적용 전') >= 0 && beforeCard.indexOf('ops-plan-today') < 0 && beforeCard.indexOf('is-today') >= 0 && beforeCard.indexOf('19:30') < 0, '적용 전 카드는 프로그램 시각을 꾸미지 않음');
var thuBrief = uiCtx.opsPlanDayBriefHTML_('2026-12-17');
assert(thuBrief.indexOf('data-share-source="share-data.js"') >= 0 && thuBrief.indexOf('1주차') >= 0 && thuBrief.indexOf('Re:Al') >= 0 && thuBrief.indexOf('>릴스<') >= 0 && thuBrief.indexOf('21:00') >= 0, '상세에 편성');
assert(thuBrief.indexOf('>블로그<') >= 0 && thuBrief.indexOf('>인스타<') >= 0 && thuBrief.indexOf('>쓰레드<') >= 0 && thuBrief.indexOf('>교육 카페<') >= 0 && thuBrief.indexOf('>물작메<') >= 0 && thuBrief.indexOf('>호호요가<') >= 0, '목요일 채널 목록');
assert(thuBrief.indexOf('>기본<') < 0, '기본은 블로그·인스타·쓰레드로 펼침');
var tueBrief = uiCtx.opsPlanDayBriefHTML_('2026-12-22');
assert(tueBrief.indexOf('CMT') >= 0 && tueBrief.indexOf('>릴스<') >= 0 && tueBrief.indexOf('>물작메<') >= 0 && tueBrief.indexOf('>교육 카페<') >= 0 && tueBrief.indexOf('호호요가') < 0, '2주차 화요일 채널');
var friBrief = uiCtx.opsPlanDayBriefHTML_('2026-12-25');
assert(friBrief.indexOf('리얼페이스') >= 0 && friBrief.indexOf('>릴스<') >= 0 && friBrief.indexOf('>소식<') >= 0 && friBrief.indexOf('물작메') < 0, '2주차 금요일 채널');
var realBrief = uiCtx.opsPlanDayBriefHTML_('2026-12-24');
assert(realBrief.indexOf('릴스 아님') >= 0 && realBrief.indexOf('>릴스<') < 0 && realBrief.indexOf('>호호요가<') >= 0, '2주차 목요일은 릴스가 아니고 호호요가가 있다');
var wedBrief = uiCtx.opsPlanDayBriefHTML_('2026-12-16');
assert(wedBrief.indexOf('>소식<') >= 0 && wedBrief.indexOf('>아파트너<') >= 0 && wedBrief.indexOf('물작메') < 0, '수요일 소식·아파트너');
var earlyBrief = uiCtx.opsPlanDayBriefHTML_('2026-12-11');
assert(earlyBrief.indexOf('2026-12-14부터 2주 순환을 적용합니다.') >= 0 && earlyBrief.indexOf('올릴 채널') < 0, '적용 전 상세');
var strip = uiCtx.renderOpsPlanStripHTML_(new Date(2026, 11, 17, 12, 0, 0));
assert((strip.match(/is-today/g) || []).length === 1 && strip.indexOf('ops-plan-today') < 0 && strip.indexOf('data-plan-ymd="2026-12-17"') >= 0, '14일 중 오늘 카드는 하나이고 오늘 배지는 없다');
assert(strip.indexOf('올라갈 글 · 2주') >= 0 && strip.indexOf('업로드 스케줄') >= 0 && strip.indexOf('openUploadScheduleModal_()') >= 0, '업로드 스케줄 버튼 유지');
assert(strip.indexOf('ops-plan-legend') < 0 && strip.indexOf('ch-dot-blog') < 0 && strip.indexOf('색이 찬 점') < 0 && strip.indexOf('테두리만 있는 점') < 0, '채널 점·범례·점 안내 없음');
assert(strip.indexOf('준비 중은 팀원이 글을 준비하는 글') >= 0 && strip.indexOf('날짜를 누르면 그 글이 열립니다') >= 0, '상태 안내는 남는다');
assert(strip.indexOf('ops-share-week') < 0 && strip.indexOf('2주 순환 편성') < 0 && strip.indexOf('1주차') < 0, '띠에는 14줄 편성표가 없다');
assert(strip.indexOf('물작메') < 0 && strip.indexOf('호호요가') < 0 && strip.indexOf('교육 카페') < 0 && strip.indexOf('>기본<') < 0, '띠 카드에 채널 배지 없음');
assert(strip.indexOf('#0F6D67') >= 0 && strip.indexOf('#3574D7') >= 0 && strip.indexOf('#129F74') >= 0 && strip.indexOf('#E1671F') >= 0 && strip.indexOf('#1D3E99') >= 0 && strip.indexOf('#C81F47') >= 0, '2주 카드가 프로그램 색을 쓴다');
assert(strip.indexOf('#CCFBF1') >= 0 && strip.indexOf('#EFF6FF') >= 0 && strip.indexOf('#ECFDF5') >= 0 && strip.indexOf('#FFF7ED') >= 0 && strip.indexOf('#E0E7FF') >= 0 && strip.indexOf('#FFF1F2') >= 0, '2주 카드가 파스텔 배경을 쓴다');
function relL(hex){
  var h = String(hex || '').replace('#', '');
  function ch(i){
    var c = parseInt(h.substr(i, 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  return 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4);
}
function contrast(a, b){
  var L1 = relL(a), L2 = relL(b);
  return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
}
[['도수', '#3574D7', '#EFF6FF'], ['CMT', '#1D3E99', '#E0E7FF'], ['리얼무브먼트', '#129F74', '#ECFDF5'], ['Re:Al', '#0F6D67', '#CCFBF1'], ['리얼페이스', '#E1671F', '#FFF7ED'], ['IFC', '#C81F47', '#FFF1F2']].forEach(function(row){
  var ratio = contrast(row[1], row[2]);
  assert(ratio >= 3, row[0] + ' 이름색이 파스텔 위에서 읽힌다 (' + ratio.toFixed(2) + ':1)');
});
var planCss = fs.readFileSync(path.join(dir, 'planner.css'), 'utf8');
assert(/\.ops-plan-label\s*\{[^}]*color:\s*var\(--ops-plan-color/.test(planCss), '프로그램 이름만 브랜드 색');
assert(!/\.ops-plan-day\.is-today\s*\{[^}]*background:\s*color-mix/.test(planCss), '오늘 카드도 같은 파스텔 위를 유지한다');
assert(strip.indexOf('준비 중') >= 0 && strip.indexOf('21:00') < 0 && strip.indexOf('19:30') < 0, '상태 배지는 있고 카드 시각은 없다');
assert(/ops-review-badge is-scheduled">예약 완료<\/span><span class="ops-plan-extra">외 1<\/span>/.test(strip), '2건은 예약 완료 아래 외 1');
assert(/ops-review-badge is-review">최종 검토<\/span><span class="ops-plan-extra">외 2<\/span>/.test(strip), '3건은 최종 검토 아래 외 2');
assert(strip.indexOf('예약 완료 2') < 0 && strip.indexOf('최종 검토 3') < 0 && strip.indexOf('준비 중 2') < 0, '배지 문구에 건수를 붙이지 않음');
assert(strip.indexOf('>12/21 주<') >= 0 && strip.indexOf('>12/28 주<') >= 0 && strip.indexOf('>12/14 주<') < 0, '목요일 시작 2주에는 다음 월요일 구분');
assert((strip.match(/ops-plan-reel/g) || []).length === 4, '14일 중 릴스 요일 넷');
var mondayStrip = uiCtx.renderOpsPlanStripHTML_(new Date(2026, 11, 14, 12, 0, 0));
assert(mondayStrip.indexOf('>12/14 주<') < 0 && mondayStrip.indexOf('>12/21 주<') >= 0, '첫 카드가 월요일이면 구분선을 넣지 않음');
var earlyStrip = uiCtx.renderOpsPlanStripHTML_(new Date(2026, 11, 11, 12, 0, 0));
assert((earlyStrip.match(/적용 전/g) || []).length === 3, '12/11부터 사흘은 적용 전');
assert(earlyStrip.indexOf('>12/14 주<') >= 0 && earlyStrip.indexOf('>12/21 주<') >= 0, '금요일 시작이면 두 월요일 앞에 구분');
assert(fnBody(planner, 'openOpsPlanDay_').indexOf('opsPlanDayBriefHTML_') >= 0 && fnBody(planner, 'openOpsPlanDay_').indexOf('planYmd') >= 0, '날짜를 누르면 편성 상세를 연다');
assert(fnBody(planner, 'openDetail').indexOf('paintOpsPlanDayBanner_') >= 0, '글 상세가 편성 배너 자리를 정리한다');
assert(fnBody(planner, 'paintOpsPlanDayBanner_').indexOf('opsPlanDayBriefHTML_') < 0 && /hidden\s*=\s*true/.test(fnBody(planner, 'paintOpsPlanDayBanner_')), '카드 상세에는 편성 요약 상자를 그리지 않는다');
assert(shareHtml.indexOf('scheduleHtml') >= 0 && shareHtml.indexOf('channelsByDow') >= 0 && shareHtml.indexOf('share-data.js') >= 0, '공유 페이지 편성표는 유지');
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
assert(uiCtx.SHARE_PUBLIC.schedule.channelLegend === '기본 = 블로그·인스타·쓰레드', '범례는 공유 데이터에 남음');
assert(shareHtml.indexOf('channelLegend') >= 0, '공유 페이지가 범례를 그린다');
assert((uiCtx.opsPlanDayBriefHTML_('2026-12-17') + uiCtx.opsPlanDayBriefHTML_('2026-12-24')).match(/호호요가/g).length === 2, '호호요가는 두 목요일 상세');
assert(ui.indexOf('content:"▾"') >= 0 && ui.indexOf('content:"▴"') >= 0, '접힘 카드 삼각형');
assert(uiCtx.opsNewsChannelIds_('all').join(',') === 'place_yaksu,place_jakjeon,karrot_yaksu,karrot_jakjeon,kakao_yaksu,kakao_jakjeon,aptner', '전체 소식 채널');
assert(uiCtx.opsNewsChannelIds_('yaksu').indexOf('place_jakjeon') < 0 && uiCtx.opsNewsChannelIds_('yaksu').indexOf('aptner') >= 0 && uiCtx.opsNewsChannelIds_('yaksu').indexOf('place_yaksu') >= 0, '약수 필터');
assert(uiCtx.opsNewsChannelIds_('jakjeon').indexOf('karrot_yaksu') < 0 && uiCtx.opsNewsChannelIds_('jakjeon').indexOf('kakao_jakjeon') >= 0, '인천 필터');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('planner-status-tabs-test ok');
