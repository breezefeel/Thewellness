/* node planner-choice-close-e2e-test.js
 * 실제 선택·닫기 함수로 고른 뒤 카드를 닫는 흐름을 확인한다.
 * 서버에는 쓰지 않는다. */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); }
  else console.log('OK', msg);
}
function grab(name){
  var token = 'function ' + name + '(';
  var i = src.indexOf(token);
  if(i < 0){
    token = 'window.' + name + ' = function';
    i = src.indexOf(token);
    if(i < 0) throw new Error('missing ' + name);
  }
  var depth = 0, j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}

var rulesCtx = { module: { exports: {} }, exports: {} };
vm.createContext(rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-banned-words.js'), 'utf8'), rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-sync-rules.js'), 'utf8'), rulesCtx);
var R = rulesCtx.PlannerSyncRules;

var CARD = 'd0-c1797249622724';
function bag(){
  return {
    status: 'pending',
    requestedAt: '2026-12-29T00:00:00.000Z',
    items: [
      { id: 'thumb-copy', kind: 'text', label: '썸네일 문구', target: 'thumb-copy', allowCustom: true, candidates: [{ id: 't1', text: '임상에서 바로 쓰는 기준' }, { id: 't2', text: '다른 문구' }] },
      { id: 'observe', kind: 'text', label: '실전 관찰 문장', target: 'blog.observeSentence', allowCustom: true, candidates: [{ id: 'o1', text: '앉을 때 골반을 먼저 봅니다.' }] }
    ]
  };
}

var notices = 0;
var ctx = {
  console: console,
  PlannerSyncRules: R,
  Promise: Promise,
  window: {},
  Date: Date,
  JSON: JSON,
  state: {
    selectedId: CARD,
    published: {},
    generatedOnly: {},
    draftBrandOverrides: {},
    syncOutbox: [],
    syncFieldBase: {},
    syncFieldBaseFromServer: {},
    syncEntityRevisions: {},
    _directorChoiceSavingItem: '',
    _choicesNotifySent: {}
  },
  draft: { id: CARD, topic: '선택 카드', inspectDone: false, directorChoices: bag() },
  document: { querySelectorAll: function(){ return []; }, getElementById: function(){ return null; } },
  findDraftByIdAnywhere_: function(){ return ctx.draft; },
  getDraftContent_: function(){ return ctx.state.published[CARD] && ctx.state.published[CARD].content; },
  stampDraftActivity_: function(){},
  stampDraftBrandOverride_: function(id, patch){
    ctx.state.draftBrandOverrides[id] = Object.assign({}, ctx.state.draftBrandOverrides[id] || {}, patch);
  },
  saveFocusedReviewStatus_: function(){},
  paintSheetDirectorChoiceBadges_: function(){},
  paintSheetFooter_: function(){},
  paintSheetReviewBar_: function(){},
  mountSheetDirectorChoices_: function(){},
  mountSheetInspectPanel_: function(){},
  renderMain: function(){},
  setAppToast: function(msg){ ctx.toast = msg; },
  syncSheetChoiceCustomField_: function(){},
  resetSheetChoiceCustomDirty_: function(){},
  sheetChoiceCustomIsDirty_: function(){ return false; },
  clearSheetChoiceCustomDirty_: function(){},
  applySelectedThumbCopyToEditor_: function(){},
  settleSheetDirtyAfterDirectorChoices_: function(){},
  reviewSaveStillQueued_: function(){ return false; },
  plannerGasPushNow_: function(){ return Promise.resolve({ ok: true }); },
  notifyChoicesCompletedAfterSave_: function(){ notices++; },
  choicesNotifyPayload_: function(draft, choiceBag){ return { event: 'choices_completed', draftId: draft.id, round: choiceBag.completedAt }; },
  fetchDraftCardFromServer_: function(){ return null; },
  draftHasUnsavedLocalEdits_: function(){ return false; },
  draftCardHasPendingContentOutbox_: function(){ return false; },
  rebaseDraftContentFromServer_: function(){ return false; }
};
ctx.state.published[CARD] = { content: { blog: { problem: '서버 문제', observeSentence: '' }, images: { selectedThumbCopy: '', thumbMakerState: { v: 1, fields: { hero: '' } } } } };
ctx.state.generatedOnly[CARD] = ctx.state.published[CARD].content;
ctx.state.syncFieldBase['published:' + CARD] = JSON.parse(JSON.stringify(ctx.state.published[CARD]));
ctx.state.syncFieldBase['generated:' + CARD] = JSON.parse(JSON.stringify(ctx.state.generatedOnly[CARD]));
ctx.state.syncFieldBaseFromServer['published:' + CARD] = true;
ctx.state.syncFieldBaseFromServer['generated:' + CARD] = true;
ctx.persistDraftContent_ = function(id, content){
  ctx.state.published[id].content = content;
  ctx.state.generatedOnly[id] = content;
  ctx.state.syncOutbox = [
    { key: 'published:' + id, fieldPatch: { paths: ['content.images.selectedThumbCopy', 'content.blog.observeSentence', 'content.directorChoiceResults'] } },
    { key: 'generated:' + id, fieldPatch: { paths: ['images.selectedThumbCopy', 'blog.observeSentence', 'directorChoiceResults'] } }
  ];
  return true;
};

vm.createContext(ctx);
[
  'directorChoiceApplyKey_', 'loadedDraftContent_', 'directorChoiceChangedPaths_', 'directorChoiceTargetPaths_',
  'choiceContentWriteQueued_', 'applyDirectorChoiceItemOnce_', 'applyDirectorChoiceSelection_',
  'directorChoicesStamp_', 'readDirectorChoices_', 'cloneDirectorChoicesBag_', 'directorChoiceBadgeBag_', 'rememberDirectorChoiceConfirmed_',
  'writeDirectorChoices_', 'snapshotDirectorChoiceContent_', 'directorChoicePushSaved_', 'persistDirectorChoicesToServer_',
  'restoreDirectorChoiceContentFields_', 'restoreDirectorChoiceSave_', 'afterDirectorChoiceSaved_', 'failDirectorChoiceSave_',
  'refreshDraftCardForChoice_', 'applySheetDirectorChoiceCustomTextsLocal_', 'flushSheetDirectorChoiceCustomTexts_',
  'confirmSheetDirectorChoices_', 'settleDirectorChoicesBeforeClose_'
].forEach(function(name){ vm.runInContext(grab(name), ctx); });
vm.runInContext('var _directorChoiceSaveChain_ = Promise.resolve(); var _directorChoiceSavePending_ = 0;', ctx);
vm.runInContext(grab('enqueueDirectorChoiceSave_'), ctx);
vm.runInContext(grab('pickSheetDirectorChoice_'), ctx);
vm.runInContext(grab('saveSheetDirectorChoiceText_'), ctx);
ctx.pickSheetDirectorChoice_ = ctx.window.pickSheetDirectorChoice_;
ctx.saveSheetDirectorChoiceText_ = ctx.window.saveSheetDirectorChoiceText_;
ctx.confirmSheetDirectorChoices_ = ctx.window.confirmSheetDirectorChoices_;

Promise.resolve()
  .then(function(){ return ctx.pickSheetDirectorChoice_(CARD, 'thumb-copy', 't1'); })
  .then(function(ok){
    assert(ok === true, '후보를 고르면 선택이 저장된다');
    assert(ctx.state.published[CARD].content.images.selectedThumbCopy === '임상에서 바로 쓰는 기준', '고른 문구가 본문에 들어간다');
    return ctx.pickSheetDirectorChoice_(CARD, 'thumb-copy', 't1');
  })
  .then(function(ok){
    assert(ok === true, '같은 후보를 다시 골라도 실패로 보지 않는다');
    ctx.sheetChoiceCustomIsDirty_ = function(){ return true; };
    return ctx.saveSheetDirectorChoiceText_(CARD, 'observe', '직접 적은 관찰 문장', { force: true });
  })
  .then(function(ok){
    assert(ok === true, '직접 고친 문장도 저장된다');
    assert(ctx.state.published[CARD].content.blog.observeSentence === '직접 적은 관찰 문장', '직접 고친 관찰 문장이 본문에 들어간다');
    return ctx.settleDirectorChoicesBeforeClose_(CARD);
  })
  .then(function(ok){
    assert(ok === true, '모두 고른 뒤 닫으면 선택 완료가 된다');
    assert(ctx.draft.directorChoices.status === 'done', '닫은 뒤 선택 상태는 done이다');
    assert(notices === 1, '선택 완료 알림은 한 번만 보낸다');
    return ctx.settleDirectorChoicesBeforeClose_(CARD);
  })
  .then(function(ok){
    assert(ok === false, '이미 끝난 선택은 닫을 때 다시 완료하지 않는다');
    assert(notices === 1, '다시 닫아도 알림은 한 번이다');

    var before = JSON.parse(JSON.stringify(ctx.state.published[CARD].content));
    ctx.persistDraftContent_ = function(){ return false; };
    ctx.draft.directorChoices = bag();
    ctx.draft.directorChoices.items[0].selectedId = 't2';
    ctx.draft.directorChoices.items[0].selectedText = '다른 문구';
    var failed = ctx.applyDirectorChoiceItemOnce_(ctx.draft, ctx.draft.directorChoices.items[0]);
    assert(failed === false, '실제 저장 실패만 선택 반영을 실패로 본다');
    assert(ctx.state.published[CARD].content.images.selectedThumbCopy === before.images.selectedThumbCopy, '저장 실패 때 고른 칸을 이전 값으로 되돌린다');
    assert(!ctx.draft.directorChoices.items[0].appliedKey, '저장 실패 때 appliedKey를 남기지 않는다');
  })
  .then(function(){
    console.log(fail ? ('FAILED ' + fail) : 'ALL PASS');
    process.exit(fail ? 1 : 0);
  })
  .catch(function(err){
    console.error(err);
    process.exit(1);
  });
