/* node planner-card-footer-thumb-guard-test.js
 * 준비 중·검토 요청 하단, 검수 마침 표시, 완성 썸네일 보호 */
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
  var token = 'function ' + name + '(';
  var i = src.indexOf(token);
  if(i < 0) throw new Error('missing ' + name);
  if(i >= 6 && src.slice(i - 6, i) === 'async ') i -= 6;
  var depth = 0, j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}

assert(R.plannerFooterShowsChoiceComplete('choice') === true, '검토 요청은 선택 완료');
assert(R.plannerFooterShowsPrepWait('prep') === true, '준비 중은 검수 대기');
assert(R.plannerFooterShowsReview('review', false, 'review') === true, '최종 검토는 승인 버튼');
assert(R.plannerFooterShowsReview('rereview', false, 'review') === true, '재검수 필요는 승인 버튼');
assert(R.plannerFooterShowsReview('reviewed', false, 'reviewed') === false, '예약 진행 중은 고치지 않으면 버튼 없음');
assert(R.plannerFooterShowsReview('reviewed', true, 'reviewed') === true, '예약 진행 중을 고치면 다시 승인');
assert(R.plannerFooterShowsReview('scheduled', false, 'scheduled') === true, '예약 완료 재확인은 그대로');
assert(R.plannerListShowsReviewAction('review') && R.plannerListShowsReviewAction('rereview'), '목록 승인 버튼은 최종 검토·재검수 필요');
assert(!R.plannerListShowsReviewAction('prep') && !R.plannerListShowsReviewAction('choice'), '목록은 준비 중·검토 요청에 승인 버튼을 두지 않는다');

function footerFor(stateName, bag){
  var ctx = {
    PlannerSyncRules: R,
    state: { selectedId: 'd1', selectedCatId: 1, activeTab: 'images', published: {}, _sheetUserEdited: false, _sheetDomDirty: false },
    escapeHtml: function(s){ return String(s); },
    findDraftByIdAnywhere_: function(id){ return { id: id, directorChoices: bag || null }; },
    resolveDraftReviewState_: function(){ return stateName; },
    readStoredReviewStatus_: function(){ return ''; },
    readDirectorChoices_: function(d){ return d && d.directorChoices; },
    getPublishKeyForTab_: function(t){ return t; },
    isExplicitTabPublished_: function(){ return false; },
    isDailyShareCategory: function(){ return false; }
  };
  vm.createContext(ctx);
  ['sheetUsesReviewFooter_', 'sheetSaveButtonHTML_', 'sheetChoiceCompleteButtonHTML_', 'sheetPrepWaitHTML_', 'sheetReviewButtonHTML_', 'sheetFooterActionsHTML_', 'sheetActionsHTMLForTab_'].forEach(function(n){
    vm.runInContext(grab(n), ctx);
  });
  return ctx.sheetActionsHTMLForTab_('images');
}

var pendingBag = {
  status: 'pending',
  items: [{ id: 'thumb-photo', kind: 'photo', selectedId: '', candidates: [{ id: 'p1', url: 'https://example.com/a.jpg' }] }]
};
var choiceHtml = footerFor('choice', pendingBag);
assert(/선택 완료/.test(choiceHtml) && /disabled/.test(choiceHtml) && !/최종 검토 완료/.test(choiceHtml), '검토 요청 하단은 아직 고르지 않으면 선택 완료가 비활성');
pendingBag.items[0].selectedId = 'p1';
pendingBag.items[0].selectedUrl = 'https://example.com/a.jpg';
var choiceReady = footerFor('choice', pendingBag);
assert(/선택 완료/.test(choiceReady) && !/disabled/.test(choiceReady), '모두 고르면 선택 완료를 누를 수 있다');
var prepHtml = footerFor('prep');
assert(/준비 중 · 검수 대기/.test(prepHtml) && !/최종 검토 완료/.test(prepHtml) && !/선택 완료/.test(prepHtml), '준비 중 하단은 검수 대기만');
var reviewHtml = footerFor('review');
assert(/최종 검토 완료/.test(reviewHtml) && /mark-reviewed/.test(reviewHtml), '검수 마침 뒤 최종 검토에서만 승인 버튼');

var listCtx = {
  PlannerSyncRules: R,
  resolveDraftReviewState_: function(){ return listCtx.stateName; },
  readStoredReviewStatus_: function(){ return ''; },
  listMarkReviewedButtonHTML_: function(id, label){ return '<button>' + label + '</button>'; },
  stateName: 'prep'
};
vm.createContext(listCtx);
vm.runInContext(grab('renderDraftReviewActionHTML_'), listCtx);
assert(listCtx.renderDraftReviewActionHTML_({ id: 'd1' }) === '', '준비 중 목록에는 최종 검토 완료가 없다');
listCtx.stateName = 'review';
assert(/최종 검토 완료/.test(listCtx.renderDraftReviewActionHTML_({ id: 'd1' })), '최종 검토 목록에는 승인 버튼이 있다');

var inspectCtx = {
  escapeHtml: function(s){ return String(s); },
  jsAttrString_: function(s){ return String(s); },
  draftInspectDone_: function(d){ return !!d.inspectDone; }
};
vm.createContext(inspectCtx);
vm.runInContext(grab('inspectDoneButtonHTML_'), inspectCtx);
var inspectOpen = inspectCtx.inspectDoneButtonHTML_({ id: 'd1', inspectDone: false });
var inspectDone = inspectCtx.inspectDoneButtonHTML_({ id: 'd1', inspectDone: true });
assert(/검수 마침</.test(inspectOpen) && !/검수 마침됨/.test(inspectOpen), '검수 전에는 검수 마침');
assert(/검수 마침됨/.test(inspectDone) && /검수 마침 해제/.test(inspectDone) && /data-inspect-action="clear"/.test(inspectDone), '검수 뒤에는 마침됨과 해제');

var summaryCtx = {
  escapeHtml: function(s){ return String(s); },
  jsAttrString_: function(s){ return String(s); },
  selectedThumbPhoto_: function(){ return summaryCtx.picked; },
  picked: null
};
vm.createContext(summaryCtx);
vm.runInContext(grab('sheetDirectorChoiceSummaryHTML_'), summaryCtx);
var bodyOnly = {
  status: 'done',
  items: [{ id: 'body-photo', kind: 'photo', label: '본문 사진', selectedUrl: 'https://example.com/body.jpg' }]
};
assert(summaryCtx.sheetDirectorChoiceSummaryHTML_({ id: 'd1' }, bodyOnly).indexOf('고른 사진을 썸네일 배경으로') < 0, '본문 사진만 골랐으면 썸네일 배경 버튼이 없다');
summaryCtx.picked = { url: 'https://example.com/a.jpg', fileName: 'a.jpg' };
var thumbPicked = {
  status: 'done',
  items: [{ id: 'thumb-photo', kind: 'photo', label: '썸네일 사진', selectedUrl: 'https://example.com/a.jpg' }]
};
assert(summaryCtx.sheetDirectorChoiceSummaryHTML_({ id: 'd1' }, thumbPicked).indexOf('고른 사진을 썸네일 배경으로') >= 0, '썸네일 사진을 골랐으면 배경 버튼이 있다');

assert(grab('persistThumbMakerToDraft_').indexOf('explicitSave') >= 0 && grab('persistThumbMakerToDraft_').indexOf('_thumbUserEdited') >= 0, '완성 JPEG는 편집기에서 고치거나 직접 저장할 때만 덮어쓴다');
assert(grab('thumbDraftNeedsSaveBeforeAction_').indexOf('hasSavedJpeg && !st._thumbUserEdited') >= 0, '검토 완료 자동 저장은 실제 편집 뒤에만');
assert(grab('thumbCloseNeedsConfirm_').indexOf('_thumbUserEdited') >= 0, '닫기 경고는 실제 편집 뒤에만');
assert(grab('applySelectedThumbCopyToEditor_').indexOf('markThumbUserEdited_') < 0, '선택 문구를 편집기에 넣는 것만으로는 썸네일 편집으로 보지 않는다');
assert(css.indexOf('.sheet-prep-wait') >= 0 && css.indexOf('.sheet-inspect-done-status') >= 0, '준비 중·검수 마침됨 스타일');
assert(css.indexOf('@media (max-width: 640px)') >= 0 && css.indexOf('.sheet-actions .sheet-prep-wait') >= 0, '좁은 화면에서도 하단 상태 칸을 둔다');
assert(!/한 번에|끝내기|페이스리프트|펴는|완치|진료|더웰니스|경락/.test(grab('sheetReviewButtonHTML_') + grab('inspectDoneButtonHTML_') + grab('sheetPrepWaitHTML_')), '새 문구에 금지어 없음');

process.exit(fail ? 1 : 0);
