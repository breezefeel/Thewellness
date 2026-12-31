/* node planner-prep-badge-test.js — 날짜 줄·카드 창은 썸네일·검수가 끝나기 전에 준비 중 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var css = fs.readFileSync(path.join(dir, 'planner.css'), 'utf8');
var index = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
var sw = fs.readFileSync(path.join(dir, 'planner-sw.js'), 'utf8');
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

var ready = { hasVisual: true, inspectDone: true, images: { thumbMakerSaved: { fileName: 'thumb.jpg' } } };

assert(R.plannerReviewStateLabel('prep') === '준비 중', '준비 중 문구');
assert(R.plannerHasReviewVisual({ images: { thumbMakerSaved: { dataUrl: 'data:image/jpeg,abc' } } }), '저장된 썸네일');
assert(R.plannerHasReviewVisual({ images: { thumbMakerSaved: { fileName: 'a.jpg' } } }), '썸네일 파일 이름');
assert(R.plannerHasReviewVisual({ images: { dailyPhotos: [{ fileName: 'day.jpg' }] } }), '하루 사진');
assert(R.plannerHasReviewVisual({ insta: { reelCoverFilename: 'cover.png' } }), '릴스 커버 파일명');
assert(R.plannerHasReviewVisual({ content: { insta: { coverFilename: 'thumb.png' } } }), '인스타 커버 파일명');
assert(!R.plannerHasReviewVisual({ content: { reelFile: 'reel.mp4' }, insta: { reelCaption: '캡션' } }), '릴스 파일·캡션만으로는 커버가 아님');
assert(!R.plannerHasReviewVisual({ images: {} }), '빈 이미지');
assert(R.plannerNormalizeInspectDone(true) && R.plannerNormalizeInspectDone('검수 완료') && R.plannerNormalizeInspectDone('done'), '검수 완료 값');
assert(!R.plannerNormalizeInspectDone(false) && !R.plannerNormalizeInspectDone('') && !R.plannerNormalizeInspectDone('검토'), '검수 완료가 아닌 값');
assert(R.plannerReviewReady(ready) === true, '썸네일과 검수 완료면 준비됨');
assert(R.plannerReviewReady({ hasVisual: true, inspectDone: '검수 완료' }) === true, '검수 완료 문구도 준비됨');
assert(R.plannerReviewReady({ hasVisual: true }) === false, '썸네일만으로는 준비 아님');
assert(R.plannerReviewReady({ inspectDone: true }) === false, '검수만으로는 준비 아님');
assert(R.plannerReviewReady({ images: { thumbMakerSaved: { fileName: 'a.jpg' } }, inspectDone: true }) === true, '카드 썸네일 필드와 검수 완료');

assert(R.plannerStripReviewState({ planned: true, drafted: true }) === 'prep', '작성 중이고 준비 전이면 준비 중');
assert(R.plannerStripReviewState({ planned: true, drafted: true, hasVisual: true }) === 'prep', '썸네일만 있으면 준비 중');
assert(R.plannerStripReviewState({ planned: true, drafted: true, inspectDone: true }) === 'prep', '검수만 끝나면 준비 중');
assert(R.plannerStripReviewState({ planned: true, drafted: true, hasVisual: true, inspectDone: true }) === 'review', '둘 다 끝나면 검토');
assert(R.plannerStripReviewState({ planned: true, reviewStatus: 'review', hasVisual: true, inspectDone: true }) === 'review', '저장된 검토도 준비가 끝나야 검토');
assert(R.plannerStripReviewState({ planned: true, reviewStatus: 'reviewed' }) === 'reviewed', '검토 완료는 썸네일 없어도 그대로');
assert(R.plannerStripReviewState({ planned: true, scheduled: true, reviewStatus: 'reviewed' }) === 'scheduled', '예약 완료는 그대로');
assert(R.plannerStripReviewState({ planned: true, scheduled: true, reviewStatus: 'review' }) === 'rereview', '재검토 필요는 그대로');
assert(R.plannerStripReviewState({ planned: true, scheduled: true, reviewStatus: 'scheduled' }) === 'rereview', '재확인 전 예약도 재검토 필요');
assert(R.plannerStripReviewState({ planned: true, published: true, hasVisual: true, inspectDone: true }) === '', '발행된 글은 배지 없음');
assert(R.plannerResolveReviewState({ drafted: true, hasVisual: false }) === 'review', '저장 상태 값은 검토로 남고 화면만 준비 중');

assert(R.plannerFooterShowsReview('prep', false, '') === false, '준비 중에는 최종 검토 완료 버튼을 두지 않는다');
assert(R.plannerFooterShowsPrepWait('prep') === true, '준비 중에는 검수 대기 상태를 보여 준다');
assert(R.plannerListShowsReviewAction('prep') === false, '준비 중 목록에도 최종 검토 완료 버튼을 두지 않는다');
assert(R.plannerReviewActionLabel('prep', false, '') === '최종 검토 완료', '준비 중 문구 규칙은 최종 검토 완료를 유지한다');
assert(R.plannerFooterShowsReview('reviewed', false) === false, '검토 완료 카드의 버튼 조건은 그대로');

assert(R.plannerMergeInspectDone(true, undefined, true, false, false) === true, '서버에 칸이 없으면 이 기기 검수 완료를 지우지 않음');
assert(R.plannerMergeInspectDone(undefined, undefined, false, false, true) === undefined, '둘 다 없으면 칸을 만들지 않음');
assert(R.plannerMergeInspectDone(false, true, true, true, true) === false, '더 최근인 해제를 따름');
var kept = R.plannerKeepDraftCardMeta({ id: 'd1', reviewStatus: 'reviewed', topic: '제목' }, { dateOverride: '2026-12-14', inspectDone: '검수 완료' });
assert(kept.reviewStatus === 'reviewed' && kept.inspectDone === true && kept.topic === '제목', '검수 완료를 넣어도 검토 상태와 제목은 그대로');
var omitted = R.plannerKeepDraftCardMeta({ reviewStatus: 'scheduled', inspectDone: true }, { dateOverride: '2026-12-15' });
assert(omitted.reviewStatus === 'scheduled' && omitted.inspectDone === true, '검수 칸이 빠진 병합은 기존 검수 완료를 지우지 않음');

var cardCtx = {
  PlannerSyncRules: R,
  readStoredReviewStatus_: function(d){ return R.plannerNormalizeReviewStatus(d.reviewStatus); },
  draftHasScheduleAt_: function(id){ return cardCtx._scheduled[id] === true; },
  scheduledBodyCosmeticOnly_: function(){ return false; },
  draftHasAnyPublish_: function(){ return false; },
  draftHasSavedBody_: function(d){ return !!d._body; },
  draftHasReviewVisual_: function(d){ return !!d._visual; },
  draftInspectDone_: function(d){ return !!d._inspect; },
  draftReviewReady_: function(d){ return R.plannerReviewReady({ hasVisual: !!d._visual, inspectDone: !!d._inspect }); },
  _scheduled: {}
};
vm.createContext(cardCtx);
vm.runInContext(grab('resolveDraftReviewState_'), cardCtx);
assert(cardCtx.resolveDraftReviewState_({ id: 'a', reviewStatus: 'review', _body: true }) === 'prep', '카드 창도 준비 전엔 준비 중');
assert(cardCtx.resolveDraftReviewState_({ id: 'b', reviewStatus: 'review', _body: true, _visual: true, _inspect: true }) === 'review', '카드 창은 준비가 끝나면 검토');
assert(cardCtx.resolveDraftReviewState_({ id: 'c', dateOverride: '2026-12-14' }) === 'prep', '날짜만 있는 카드 창도 준비 중');
assert(cardCtx.resolveDraftReviewState_({ id: 'd', dateOverride: '2026-12-14', _visual: true, _inspect: true }) === 'review', '날짜 카드도 준비가 끝나면 검토');
assert(cardCtx.resolveDraftReviewState_({ id: 'e', reviewStatus: 'reviewed', _body: true }) === 'reviewed', '카드 창의 검토 완료는 그대로');
cardCtx._scheduled.f = true;
assert(cardCtx.resolveDraftReviewState_({ id: 'f', reviewStatus: 'review', _body: true }) === 'rereview', '카드 창의 재검토 필요는 그대로');

var foot = {
  PlannerSyncRules: R,
  state: { selectedId: 'd1', selectedCatId: 1, activeTab: 'blog', published: {}, _sheetUserEdited: false, _sheetDomDirty: false },
  escapeHtml: function(s){ return String(s); },
  findDraftByIdAnywhere_: function(id){ return { id: id, reviewStatus: 'review' }; },
  resolveDraftReviewState_: function(){ return 'prep'; },
  readStoredReviewStatus_: function(){ return 'review'; },
  getPublishKeyForTab_: function(t){ return t; },
  isExplicitTabPublished_: function(){ return false; },
  isDailyShareCategory: function(){ return false; }
};
vm.createContext(foot);
['sheetUsesReviewFooter_', 'sheetSaveButtonHTML_', 'directorChoicesReadyForFooter_', 'sheetChoiceHintHTML_', 'sheetChoiceCompleteButtonHTML_', 'sheetPrepWaitHTML_', 'sheetReviewButtonHTML_', 'sheetFooterActionsHTML_'].forEach(function(n){
  vm.runInContext(grab(n), foot);
});
var footHtml = foot.sheetFooterActionsHTML_('');
assert(/준비 중 · 검수 대기/.test(footHtml) && !/data-review-action="mark-reviewed"/.test(footHtml) && !/>최종 검토 완료</.test(footHtml), '준비 중 카드 하단은 검수 대기만 보여 준다');
assert(!/검수 마침/.test(footHtml), '준비 중 하단은 검수이 검수 마침 버튼이 아님');

var savedId = '';
var inspectCtx = {
  state: { draftBrandOverrides: {}, _reviewLockSync: false },
  findDraftByIdAnywhere_: function(){ return inspectCtx.draft; },
  draftInspectDone_: function(d){ return d.inspectDone === true; },
  stampDraftActivity_: function(){},
  stampDraftBrandOverride_: function(id, patch){ inspectCtx.ov = { id: id, patch: patch }; },
  saveFocusedReviewStatus_: function(id){ savedId = id; },
  saveFocusedDraftChange_: function(id){ savedId = 'full:' + id; },
  paintSheetReviewBar_: function(){},
  renderMain: function(){},
  inspectThumbPrecheckBlocks_: function(){ return false; },
  setAppToast: function(msg){ inspectCtx.toast = msg; },
  draft: { id: 'd9', reviewStatus: 'reviewed', topic: '그대로', dateOverride: '2026-12-16' }
};
vm.createContext(inspectCtx);
vm.runInContext([
  grab('commitDraftInspectDone_'),
  grab('inspectAfterServerRefresh_'),
  grab('setDraftInspectDone_'),
  'this.setDraftInspectDone_ = setDraftInspectDone_;'
].join('\n'), inspectCtx);
inspectCtx.setDraftInspectDone_('d9', true, { preventDefault: function(){}, stopPropagation: function(){} });
assert(inspectCtx.draft.inspectDone === true, '검수 완료 버튼을 누르면 inspectDone');
assert(inspectCtx.draft.reviewStatus === 'reviewed' && inspectCtx.draft.topic === '그대로' && inspectCtx.draft.dateOverride === '2026-12-16', '검수 완료는 기존 카드 값을 바꾸지 않음');
assert(savedId === 'd9' && inspectCtx.ov.patch.inspectDone === true, '검수 완료는 상태 전용 저장으로 시트에 감');
assert(inspectCtx.toast === '검수를 마쳤습니다. 최종 검토로 넘겼습니다.', '검수 마침 안내');
inspectCtx.setDraftInspectDone_('d9', false, null);
assert(inspectCtx.draft.inspectDone === false && inspectCtx.draft.reviewStatus === 'reviewed', '해제도 검토 상태는 그대로');

var bar = {
  hidden: true,
  attrs: {},
  innerHTML: '',
  setAttribute: function(k, v){ this.attrs[k] = v; },
  removeAttribute: function(k){ delete this.attrs[k]; }
};
var barCtx = {
  PlannerSyncRules: R,
  state: { selectedId: 'd1' },
  document: {
    getElementById: function(id){
      if(id === 'sheet-review-bar') return bar;
      if(id === 'detail-overlay') return { classList: { contains: function(){ return true; } } };
      return null;
    }
  },
  findDraftByIdAnywhere_: function(){ return { id: 'd1', reviewStatus: 'review' }; },
  resolveDraftReviewState_: function(){ return 'prep'; },
  readStoredReviewStatus_: function(){ return 'review'; },
  blogPublishConfirmButtonHTML_: function(){ return ''; },
  inspectDoneButtonHTML_: function(){ return '<button type="button" data-inspect-action="mark">검수 완료</button>'; },
  paintSheetFooter_: function(){ barCtx.footer = true; },
  escapeHtml: function(s){ return String(s); }
};
vm.createContext(barCtx);
vm.runInContext(grab('paintSheetReviewBar_'), barCtx);
barCtx.paintSheetReviewBar_();
assert(bar.hidden === true && !bar.attrs['data-review-status'], '카드 창 상단에 준비 중 안내를 두지 않는다');
assert(bar.innerHTML.indexOf('준비 중') < 0 && bar.innerHTML.indexOf('data-inspect-action') < 0, '상단 배지와 검수 요청 버튼을 그리지 않는다');
assert(barCtx.footer === true, '카드 창을 다시 그릴 때 하단 검토 완료도 맞춘다');

var round = {
  PlannerSyncRules: R,
  CATEGORIES: [],
  state: { deletedDraftIds: {} },
  imageSigFromValue_: function(){ return ''; },
  applyResolvedUserAddedStepOrMisc_: function(){},
  purgeDeletedDraftsFromCatalog_: function(){},
  ensureSyncedContentDraftCards_: function(){}
};
for(var ci = 0; ci < 8; ci++) round.CATEGORIES.push({ drafts: [] });
vm.createContext(round);
vm.runInContext('function draftBlockedByDeletion_(id){ return !!(state.deletedDraftIds && state.deletedDraftIds[id]); }', round);
['isUserAddedDraftId_', 'userAddedDraftTimestamp_', 'normalizeDraftRowForSync_', 'collectExtraDrafts', 'mergeExtraDrafts'].forEach(function(n){
  vm.runInContext(grab(n), round);
});
round.CATEGORIES[1].drafts.push({ id: 'd1-c1783678521226', topic: '그대로', reviewStatus: 'reviewed', dateOverride: '2026-12-14', createdAt: '2026-07-10T10:15:21.226Z', roadmapStepId: 's1' });
round.CATEGORIES[5].drafts.push({ id: 'd5-c1794226751677', topic: '검수', reviewStatus: 'review', inspectDone: true, dateOverride: '2026-12-16', createdAt: '2026-11-09T03:00:00.000Z', roadmapStepId: 's1' });
var savedRows = JSON.parse(JSON.stringify(vm.runInContext('collectExtraDrafts()', round)));
assert(savedRows[1][0].reviewStatus === 'reviewed' && savedRows[1][0].inspectDone === undefined, '검수 칸이 없는 카드는 저장 때도 칸이 생기지 않음');
assert(savedRows[5][0].inspectDone === true && savedRows[5][0].reviewStatus === 'review', '검수 완료는 검토 상태와 함께 시트 행에 남음');
round.CATEGORIES.forEach(function(c){ c.drafts = []; });
round.__saved = savedRows;
vm.runInContext('mergeExtraDrafts(__saved)', round);
var back1 = round.CATEGORIES[1].drafts[0];
var back5 = round.CATEGORIES[5].drafts[0];
assert(back1 && back1.reviewStatus === 'reviewed' && back1.inspectDone !== true && back1.topic === '그대로', '다시 열어도 검수 없는 카드는 그대로');
assert(back5 && back5.inspectDone === true && back5.reviewStatus === 'review' && back5.topic === '검수', '다시 열어도 검수 완료와 검토 상태가 남음');

assert(/준비 중은 팀원이 글을 준비하는 글/.test(grab('renderOpsPlanStripHTML_')), '날짜 줄 아래에 준비 중 설명');
assert(/hasVisual: draftHasReviewVisual_\(draft\)/.test(grab('collectOpsPlanByDay_')) && /inspectDone: draftInspectDone_\(draft\)/.test(grab('collectOpsPlanByDay_')), '날짜 줄이 썸네일과 검수 완료를 본다');
assert(grab('setDraftInspectDone_').indexOf('reviewStatus') < 0 && grab('commitDraftInspectDone_').indexOf('saveFocusedReviewStatus_') >= 0 && grab('commitDraftInspectDone_').indexOf('saveFocusedDraftChange_') < 0, '검수 버튼은 검토 상태를 쓰지 않고 상태 전용 저장을 탄다');
assert(/data-inspect-action/.test(grab('inspectDoneButtonHTML_')), '검수 완료는 카드 창 버튼');
assert(/'inspectDone'/.test(grab('normalizeDraftRowForSync_')), '검수 완료는 카드 행 필드');
assert(css.indexOf('.ops-review-badge.is-prep') >= 0, '준비 중 배지는 회색');
assert(index.indexOf('planner.js?v=553') >= 0, 'planner.js 버전');
assert(index.indexOf('planner-blog-html.js?v=3') >= 0, '블로그 서식 스크립트 버전');
assert(index.indexOf('planner-sync-rules.js?v=468') >= 0, '상태 규칙 스크립트 버전');
assert(index.indexOf('planner.css?v=466') >= 0, '스타일 버전');
assert(sw.indexOf("var PLANNER_CACHE = 'planner-static-v523'") >= 0, '정적 캐시 버전');
assert(src.indexOf("planner-sw.js?v=503") >= 0, '서비스워커 스크립트 버전');
assert(grab('paintSheetReviewBar_').indexOf('inspectDoneButtonHTML_') < 0 && grab('paintSheetReviewBar_').indexOf('editorFormatCheckHTML_') < 0, '상단 바는 검수 요청 버튼과 서식 체크를 그리지 않는다');
assert(!/한 번에|끝내기|페이스리프트|펴는|완치|진료|더웰니스|경락/.test(grab('paintSheetReviewBar_') + grab('renderOpsPlanStripHTML_') + grab('inspectDoneButtonHTML_')), '새 문구에 금지어 없음');

process.exit(fail ? 1 : 0);
