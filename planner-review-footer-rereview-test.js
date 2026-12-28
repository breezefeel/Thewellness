/* node planner-review-footer-rereview-test.js — 카드 하단 저장·검토 완료, 예약 뒤 수정한 카드의 재검토 필요 표시 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var css = fs.readFileSync(path.join(dir, 'planner.css'), 'utf8');
var rulesCtx = { module: { exports: {} }, exports: {} };
vm.createContext(rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-banned-words.js'), 'utf8'), rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-sync-rules.js'), 'utf8'), rulesCtx);
var R = rulesCtx.PlannerSyncRules;
var fail = 0;
function assert(cond, msg){ if(!cond){ fail++; console.log('FAIL', msg); } else console.log('OK', msg); }
function grab(name){
  var i = src.indexOf('function ' + name + '(');
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0, j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}

// 1) 상태 규칙
assert(R.plannerResolveReviewState({ reviewStatus: 'review', scheduled: true }) === 'rereview', '예약 뒤 검토가 풀리면 재검토 필요');
assert(R.plannerResolveReviewState({ reviewStatus: 'reviewed', scheduled: true }) === 'scheduled', '검토 완료 + 예약이면 예약 완료 그대로');
assert(R.plannerResolveReviewState({ reviewStatus: '', drafted: true, scheduled: true }) === 'rereview', '저장값이 비어 있어도 재확인이 필요하면 재검토 필요');
assert(R.plannerResolveReviewState({ reviewStatus: 'review', scheduled: true, published: true }) === 'published', '발행된 글은 발행완료가 우선');
assert(R.plannerResolveReviewState({ reviewStatus: 'review', scheduled: false }) === 'review', '예약이 없으면 그냥 검토');
assert(R.plannerReviewStateLabel('rereview') === '재검수 필요', '재검수 필요 문구');
assert(R.plannerStripReviewState({ planned: true, scheduled: true, reviewStatus: 'review' }) === 'rereview', '2주 띠에도 재검토 필요');
var before = { threads: { body: '가' } }, after = { threads: { body: '나' } };
assert(R.plannerClearReviewOnBodyEdit('reviewed', before, after) === 'review', '검토 완료 카드 본문 수정 → 검토');
assert(R.plannerClearReviewOnBodyEdit('scheduled', before, after) === 'review', '예약 완료 카드 본문 수정 → 검토');
assert(R.plannerClearReviewOnBodyEdit('', before, after, { scheduled: true }) === 'review', '예약이 잡힌 카드 본문 수정 → 검토');
assert(R.plannerClearReviewOnBodyEdit('', before, after) === '', '예약도 검토 완료도 아니면 그대로');
assert(R.plannerClearReviewOnBodyEdit('scheduled', before, { threads: { body: '가' } }) === '', '본문이 같으면 그대로');
assert(R.plannerMergeReviewStatus('review', 'scheduled', true) === 'review', '이 기기에서 연 재검토가 서버 예약 완료에 덮이지 않는다');
assert(R.plannerMergeReviewStatus('review', 'scheduled', false) === 'scheduled', '서버 쪽이 더 최근이면 서버 값');
assert(R.plannerFooterShowsReview('review', false) && R.plannerFooterShowsReview('rereview', false), '검토·재검토 필요면 검토 완료 버튼');
assert(R.plannerFooterShowsReview('reviewed', true) && R.plannerFooterShowsReview('scheduled', true), '검토 완료·예약 완료 카드를 고치는 중이면 검토 완료 버튼');
assert(!R.plannerFooterShowsReview('reviewed', false) && !R.plannerFooterShowsReview('published', true), '고치지 않은 검토 완료 카드나 발행된 글은 버튼 없음');
assert(R.plannerFooterShowsReview('scheduled', false, 'scheduled') && R.plannerFooterShowsReview('scheduled', false, ''), '예약 완료 카드는 고치지 않아도 검토 완료(재확인)');
assert(!R.plannerFooterShowsReview('scheduled', false, 'reviewed'), '이미 검토 완료로 재확인한 예약 카드는 버튼 없음');
assert(R.plannerFooterShowsReview('scheduled', true, 'reviewed'), '재확인한 뒤 다시 고치면 버튼');
assert(!R.plannerFooterShowsReview('published', false, 'scheduled'), '발행된 카드는 재확인 버튼 없음');
// 카드 행과 override 저장값이 갈릴 때(12/6: 행은 review, override는 옛 reviewed)
assert(R.plannerPickStoredReviewStatus('review', 200, 'reviewed', 100) === 'review', '행이 더 최근에 review로 풀렸으면 override의 옛 reviewed를 따르지 않는다');
assert(R.plannerPickStoredReviewStatus('reviewed', 100, 'review', 200) === 'review', 'override가 더 최근이면 override');
assert(R.plannerPickStoredReviewStatus('reviewed', 200, 'review', 100) === 'reviewed', '카드 행이 더 최근에 검수 완료면 override의 옛 review를 따르지 않는다');
assert(R.plannerPickStoredReviewStatus('reviewed', 200, 'review', 200) === 'reviewed', '같은 시각이면 카드 행의 검수 완료를 따른다');
assert(R.plannerPickStoredReviewStatus('review', 100, 'reviewed', 200) === 'reviewed', '검토 완료를 나중에 눌렀으면 reviewed');
assert(R.plannerPickStoredReviewStatus('review', 0, 'reviewed', 100) === 'reviewed', '시각을 모르면 기존처럼 더 진행된 값');
assert(R.plannerPickStoredReviewStatus('scheduled', 200, 'reviewed', 100) === 'scheduled', 'review가 없는 조합은 더 진행된 값');
assert(R.plannerResolveReviewState({ reviewStatus: R.plannerPickStoredReviewStatus('review', 200, 'reviewed', 100), scheduled: true }) === 'rereview', '12/6처럼 갈린 카드도 예약이 있으면 재검토 필요');

// 2) 하단 버튼 HTML
function footerCtx(stateName, dirty, tab){
  var ctx = {
    PlannerSyncRules: R,
    state: { selectedId: 'd1', selectedCatId: 1, activeTab: tab || 'news', published: {}, _sheetUserEdited: !!dirty, _sheetDomDirty: false },
    escapeHtml: function(s){ return String(s); },
    findDraftByIdAnywhere_: function(id){ return { id: id }; },
    resolveDraftReviewState_: function(){ return stateName; },
    getPublishKeyForTab_: function(t){ return t; },
    isExplicitTabPublished_: function(){ return false; },
    isDailyShareCategory: function(){ return false; }
  };
  vm.createContext(ctx);
  ['sheetUsesReviewFooter_', 'sheetSaveButtonHTML_', 'directorChoicesReadyForFooter_', 'sheetChoiceHintHTML_', 'sheetChoiceCompleteButtonHTML_', 'sheetPrepWaitHTML_', 'sheetReviewButtonHTML_', 'sheetFooterActionsHTML_', 'sheetActionsHTMLForTab_'].forEach(function(n){
    vm.runInContext(grab(n), ctx);
  });
  return ctx;
}
['blog', 'insta', 'threads', 'news', 'thread', 'community', 'images'].forEach(function(tab){
  var h = footerCtx('scheduled', true, tab).sheetActionsHTMLForTab_(tab);
  assert(/>저장</.test(h), tab + ': 저장 버튼이 항상 보인다');
  assert(/>최종 검토 완료</.test(h) && /data-review-action="mark-reviewed"/.test(h), tab + ': 예약 완료 카드를 고치면 최종 검토 완료가 보인다');
  assert(!/예약 완료<|mark-scheduled|예약하기</.test(h), tab + ': 하단에 예약 완료·예약하기 버튼은 없다');
});
var clean = footerCtx('scheduled', false, 'news').sheetActionsHTMLForTab_('news');
assert(/>저장</.test(clean) && />최종 검토 완료 \(재확인\)</.test(clean) && />직접 올리기</.test(clean) && !/mark-scheduled|예약 완료</.test(clean), '고치기 전 예약 완료 카드: 저장·최종 검토 완료(재확인)·직접 올리기, 예약 완료 버튼 없음');
var confirmedCtx = footerCtx('scheduled', false, 'news');
confirmedCtx.readStoredReviewStatus_ = function(){ return 'reviewed'; };
assert(!/>최종 검토 완료/.test(confirmedCtx.sheetActionsHTMLForTab_('news')), '이미 재확인한 예약 카드는 버튼이 다시 뜨지 않는다');
assert(/plannerReviewActionLabel/.test(grab('renderDraftReviewActionHTML_')), '카드 목록 자세히 버튼 문구도 같은 재확인 규칙을 쓴다');
assert(/plannerPickStoredReviewStatus/.test(grab('readStoredReviewStatus_')), '저장값을 고를 때 더 최근 값을 따른다');
var rereviewBody = footerCtx('rereview', false, 'insta');
rereviewBody.readStoredReviewStatus_ = function(){ return 'review'; };
assert(/>최종 검토 완료</.test(rereviewBody.sheetActionsHTMLForTab_('insta')) && !/재확인/.test(rereviewBody.sheetActionsHTMLForTab_('insta')), '본문이 바뀐 재검수 필요 카드는 고치지 않아도 최종 검토 완료');
var rereviewReconfirm = footerCtx('rereview', false, 'insta');
rereviewReconfirm.readStoredReviewStatus_ = function(){ return 'scheduled'; };
assert(/>최종 검토 완료 \(재확인\)</.test(rereviewReconfirm.sheetActionsHTMLForTab_('insta')), '재확인이 필요한 예약 카드는 최종 검토 완료(재확인)');

// 3) 연결
assert(/paintSheetFooter_\(\)/.test(grab('paintSheetReviewBar_')), '검토 상태를 다시 그릴 때 하단도 맞춘다');
assert(/paintSheetFooter_\(\)/.test(src.slice(src.indexOf('window.onSheetFieldInput_'), src.indexOf('window.onSheetFieldInput_') + 600)), '처음 고치는 순간 하단에 검토 완료가 생긴다');
assert(/scheduled: scheduledNow/.test(grab('reopenReviewIfBodyChanged_')), '예약 카드도 본문 수정 시 검토로 되돌린다');
assert(/sheetActionsHTMLForTab_\(tab\)/.test(src), '시트를 그릴 때 같은 하단 함수를 쓴다');
assert(/rows\('rereview'/.test(grab('renderOpsReviewQueueHTML_')), '현황 목록에 재검토 필요 묶음');
assert(/'rereview', 'choice', 'prep', 'review', 'reviewed', 'scheduled'/.test(grab('renderOpsPlanStripHTML_')), '날짜 칩 배지에 재검토 필요가 먼저이고 검토 요청이 준비 중보다 앞');
assert(/\.ops-review-badge\.is-rereview/.test(css), '재검토 필요 배지 색');
assert(!/한 번에|끝내기|페이스리프트|펴는|완치|진료|더웰니스|경락/.test(grab('sheetReviewButtonHTML_') + grab('paintSheetReviewBar_') + grab('renderOpsReviewQueueHTML_')), '새 문구에 금지어 없음');
process.exit(fail ? 1 : 0);
