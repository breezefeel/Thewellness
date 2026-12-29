/* node planner-choice-close-e2e-test.js
 * 실제 persistDraftContent_ · saveFocusedChoiceContent_ · enqueueSyncOutboxChanges_
 * · applySupabaseEntityRows_ · PlannerFieldSync 로 선택·닫기 흐름을 확인한다.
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
var fieldCtx = {};
vm.createContext(fieldCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-field-sync.js'), 'utf8'), fieldCtx);
var R = rulesCtx.PlannerSyncRules;
var F = fieldCtx.PlannerFieldSync;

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
function serverBody(){
  return {
    blog: { problem: '서버 문제', selfCare: '서버 셀프', explanation: '서버 설명', observeSentence: '' },
    insta: { caption: '서버 인스타' },
    images: { selectedThumbCopy: '', thumbMakerState: { v: 1, fields: { hero: '' } } }
  };
}
function serverPublished(){
  return { catId: 0, topic: '선택 카드', content: serverBody() };
}

var notices = 0;
function makeCtx(opts){
  opts = opts || {};
  var published = serverPublished();
  var body = JSON.parse(JSON.stringify(published.content));
  var ctx = {
    console: console,
    PlannerSyncRules: R,
    PlannerFieldSync: F,
    Promise: Promise,
    window: {},
    Date: Date,
    JSON: JSON,
    Math: Math,
    parseInt: parseInt,
    Object: Object,
    Array: Array,
    String: String,
    CATEGORIES: [{ drafts: [] }, { drafts: [] }, { drafts: [] }, { drafts: [] }, { drafts: [] }, { drafts: [] }, { drafts: [] }, { drafts: [] }],
    state: {
      selectedId: CARD,
      published: {},
      generatedOnly: {},
      draftBrandOverrides: {},
      deletedDraftIds: {},
      pinnedDraftIds: {},
      syncOutbox: [],
      syncFieldBase: {},
      syncFieldBaseFromServer: {},
      syncEntityRevisions: {},
      syncEntityUpdatedAt: {},
      syncEntityTombstones: {},
      syncDirtyEntityKeys: {},
      _directorChoiceSavingItem: '',
      _choicesNotifySent: {},
      _draftContentFp: {},
      _plannerSafeMode: !!opts.safeMode
    },
    draft: { id: CARD, topic: '선택 카드', inspectDone: false, directorChoices: bag() },
    document: { querySelectorAll: function(){ return []; }, getElementById: function(){ return null; } },
    localStorage: { getItem: function(){ return null; }, setItem: function(){} },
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
    renderTabs: function(){},
    setAppToast: function(msg){ ctx.toast = msg; },
    syncSheetChoiceCustomField_: function(){},
    resetSheetChoiceCustomDirty_: function(){},
    sheetChoiceCustomIsDirty_: function(){ return !!ctx._customDirty; },
    clearSheetChoiceCustomDirty_: function(){ ctx._customDirty = false; },
    applySelectedThumbCopyToEditor_: function(){},
    settleSheetDirtyAfterDirectorChoices_: function(){},
    reviewSaveStillQueued_: function(){ return false; },
    plannerGasPushNow_: function(){ return Promise.resolve({ ok: true }); },
    notifyChoicesCompletedAfterSave_: function(){ notices++; },
    choicesNotifyPayload_: function(draft, choiceBag){ return { event: 'choices_completed', draftId: draft.id, round: choiceBag.completedAt }; },
    draftHasUnsavedLocalEdits_: function(){ return false; },
    rebaseDraftContentFromServer_: function(){ return false; },
    plannerSafeModeBlocksSync_: function(){ return !!opts.safeMode; },
    flushSheetTitleBackgroundWork_: function(){},
    reopenReviewIfBodyChanged_: function(){ return false; },
    cardRevisionList_: function(){ return []; },
    alignDraftTopicToBlogTitle_: function(){},
    rememberPublishBodyBaseline_: function(){},
    paintDraftListDate_: function(){},
    refreshContentLint_: function(){},
    paintDraftLintBadge_: function(){},
    paintReviewSurfaces_: function(){},
    focusSyncOutboxOnDraft_: function(){},
    schedulePlannerGasPush_: function(){},
    cloneSyncValue_: function(v){ return v == null ? v : JSON.parse(JSON.stringify(v)); },
    dropBulkOutboxUnlessChosen_: function(){},
    shouldKeepLocalGeneralPrograms_: function(){ return false; },
    isGeneralProgramSyncKey_: function(){ return false; },
    isDeviceLocalSyncEntityKey_: function(){ return false; },
    isFixedGeneralProgramKey_: function(){ return false; },
    syncServerValueBlank_: function(){ return false; },
    syncEntitiesEquivalent_: function(key, a, b){
      try { return JSON.stringify(a) === JSON.stringify(b); } catch(e){ return a === b; }
    },
    syncKeptTextSize_: function(){ return 10; },
    mergeIncomingDraftEntity_: function(local, server){ return server; },
    stripThreadsPendingFields_: function(){},
    applyPersistPayload: function(payload){
      ctx.state.published = payload.published;
      ctx.state.generatedOnly = payload.generatedOnly;
    },
    rehydrateSyncBlobs_: function(){ return false; },
    alignSyncFieldBaseBinaries_: function(){ return false; },
    save: function(){ return true; },
    markGeneralUploadDone_: function(){},
    rebuildDirtyStateFromOutbox_: function(){},
    openPlannerOutboxConflict_: function(){ return false; },
    dropSkippableOutboxConflicts_: function(){ return 0; },
    isEmptyDefaultSyncEntity_: function(){ return false; },
    publishedWouldBlankServer_: function(){ return false; },
    reviewHoldSkipsSyncKey_: function(){ return false; },
    resolveAliasedSyncEntityKey_: function(entities, key){ return key; },
    makePlannerMutationId_: function(){ return 'm-' + Math.random().toString(16).slice(2); },
    bumpOutboxOpVersion_: function(op){ op.version = (parseInt(op.version, 10) || 1) + 1; return op; },
    assignOverridePatchKeys_: function(op){ return op; },
    rememberOutboxDevicePaths_: function(){},
    isPromptSyncKey_: function(){ return false; },
    contentOutboxUneditedAgainstBase_: function(){ return false; },
    shouldAdoptServerConflict_: function(){ return false; },
    promptConflictAction_: function(){ return ''; },
    conflictKeyIsSnoozed_: function(){ return false; }
  };
  ctx.state.published[CARD] = JSON.parse(JSON.stringify(published));
  ctx.state.generatedOnly[CARD] = body;
  ctx.state.syncEntityRevisions['published:' + CARD] = 21;
  ctx.state.syncEntityRevisions['generated:' + CARD] = 23;
  ctx.serverRows = [
    { key: 'published:' + CARD, revision: 21, deleted: false, value: JSON.parse(JSON.stringify(published)) },
    { key: 'generated:' + CARD, revision: 23, deleted: false, value: JSON.parse(JSON.stringify(body)) }
  ];
  ctx.getPersistPayload = function(){
    return {
      published: ctx.state.published,
      generatedOnly: ctx.state.generatedOnly,
      extraDraftsByCat: {},
      draftBrandOverrides: ctx.state.draftBrandOverrides,
      deletedDraftIds: ctx.state.deletedDraftIds,
      pinnedDraftIds: ctx.state.pinnedDraftIds,
      syncEntityUpdatedAt: ctx.state.syncEntityUpdatedAt
    };
  };
  ctx.collectSyncEntities_ = function(payload){
    var out = {};
    Object.keys((payload && payload.published) || {}).forEach(function(id){ out['published:' + id] = payload.published[id]; });
    Object.keys((payload && payload.generatedOnly) || {}).forEach(function(id){ out['generated:' + id] = payload.generatedOnly[id]; });
    return out;
  };
  ctx.fetchDraftCardFromServer_ = function(){
    if(opts.safeMode || opts.noSession) return null;
    return Promise.resolve({ ok: true, rows: ctx.serverRows });
  };
  if(!opts.safeMode && !opts.noBase){
    ctx.state.syncFieldBase['published:' + CARD] = JSON.parse(JSON.stringify(published));
    ctx.state.syncFieldBase['generated:' + CARD] = JSON.parse(JSON.stringify(body));
    ctx.state.syncFieldBaseFromServer['published:' + CARD] = true;
    ctx.state.syncFieldBaseFromServer['generated:' + CARD] = true;
  }
  vm.createContext(ctx);
  vm.runInContext('var plannerSyncBootstrapReady_ = true; var plannerSyncConflictPending_ = false; var plannerBootstrapChoicePending_ = false; var OMITTED_BINARY_MARK_ = "__OMITTED_BINARY__:"; var _syncBlobByHash_ = {};', ctx);
  [
    'rememberSyncFieldBase_', 'syncFieldBaseFromServer_', 'setSyncEntity_',
    'shapeSyncedContentValue_', 'enqueueSyncOutboxChanges_', 'applySupabaseEntityRows_',
    'draftCardSyncKeys_', 'draftCardHasPendingContentOutbox_', 'draftCardHasPendingOutbox_',
    'draftCardContentRevision_', 'serverDraftContentRevision_', 'draftCardServerContentNewer_',
    'snapshotDraftCardBinaries_', 'restoreMatchingOmittedBinary_', 'restoreDraftCardBinaries_',
    'rememberFetchedDraftFieldBases_', 'applyServerDraftCardRows_',
    'draftContentFp_', 'persistDraftContent_', 'saveFocusedChoiceContent_',
    'directorChoiceApplyKey_', 'loadedDraftContent_', 'applyDirectorChoiceItemOnce_', 'applyDirectorChoiceSelection_',
    'directorChoicesStamp_', 'readDirectorChoices_', 'cloneDirectorChoicesBag_', 'directorChoiceBadgeBag_', 'rememberDirectorChoiceConfirmed_',
    'writeDirectorChoices_', 'snapshotDirectorChoiceContent_', 'directorChoicePushSaved_', 'persistDirectorChoicesToServer_',
    'restoreDirectorChoiceContentFields_', 'restoreDirectorChoiceSave_', 'afterDirectorChoiceSaved_', 'failDirectorChoiceSave_',
    'refreshDraftCardForChoice_', 'applyPendingDirectorChoicesOnce_', 'applySheetDirectorChoiceCustomTextsLocal_', 'flushSheetDirectorChoiceCustomTexts_',
    'confirmSheetDirectorChoices_', 'settleDirectorChoicesBeforeClose_'
  ].forEach(function(name){ vm.runInContext(grab(name), ctx); });
  vm.runInContext('var _directorChoiceSaveChain_ = Promise.resolve(); var _directorChoiceSavePending_ = 0;', ctx);
  vm.runInContext(grab('enqueueDirectorChoiceSave_'), ctx);
  vm.runInContext(grab('pickSheetDirectorChoice_'), ctx);
  vm.runInContext(grab('saveSheetDirectorChoiceText_'), ctx);
  ctx.pickSheetDirectorChoice_ = ctx.window.pickSheetDirectorChoice_;
  ctx.saveSheetDirectorChoiceText_ = ctx.window.saveSheetDirectorChoiceText_;
  ctx.confirmSheetDirectorChoices_ = ctx.window.confirmSheetDirectorChoices_;
  return ctx;
}

function pubOp(ctx){
  return (ctx.state.syncOutbox || []).filter(function(op){ return op && op.key === 'published:' + CARD; })[0];
}
function pathsOf(op){
  return ((op && op.fieldPatch && op.fieldPatch.paths) || []).map(String);
}

assert(src.indexOf('persistDraftContent_ = function') < 0, 'e2e는 persistDraftContent_를 가짜로 바꾸지 않는다');
assert(grab('persistDraftContent_').indexOf('saveFocusedChoiceContent_') >= 0, '선택 반영은 실제 saveFocusedChoiceContent_를 탄다');
assert(grab('saveFocusedChoiceContent_').indexOf('enqueueSyncOutboxChanges_') >= 0, '선택 저장은 실제 대기열 함수를 탄다');
assert(grab('applyServerDraftCardRows_').indexOf('applySupabaseEntityRows_') >= 0, '선택 새로고침은 실제 applySupabaseEntityRows_를 탄다');

var main = makeCtx();
Promise.resolve()
  .then(function(){ return main.pickSheetDirectorChoice_(CARD, 'thumb-copy', 't1'); })
  .then(function(ok){
    assert(ok === true, '후보를 고르면 선택이 저장된다');
    assert(main.state.published[CARD].content.images.selectedThumbCopy === '임상에서 바로 쓰는 기준', '고른 문구가 본문에 들어간다');
    assert(!!pubOp(main), '첫 선택이 실제 대기열에 올라간다');
    return main.pickSheetDirectorChoice_(CARD, 'thumb-copy', 't1');
  })
  .then(function(ok){
    assert(ok === true, '같은 후보를 다시 골라도 실패로 보지 않는다');
    main._customDirty = true;
    return main.saveSheetDirectorChoiceText_(CARD, 'observe', '직접 적은 관찰 문장', { force: true });
  })
  .then(function(ok){
    assert(ok === true, '직접 고친 문장도 저장된다');
    assert(main.state.published[CARD].content.blog.observeSentence === '직접 적은 관찰 문장', '직접 고친 관찰 문장이 본문에 들어간다');
    var op = pubOp(main);
    assert(!!op, '두 선택을 올린 뒤에도 대기열이 남는다');
    assert(pathsOf(op).some(function(p){ return p.indexOf('selectedThumbCopy') >= 0 || p.indexOf('thumbMakerState') >= 0; }),
      '두 번째 선택 뒤에도 먼저 고른 칸이 대기열에 남는다');
    assert(pathsOf(op).some(function(p){ return p.indexOf('observeSentence') >= 0; }),
      '두 번째 선택 칸도 같은 대기열에 들어간다');
    assert(pathsOf(op).every(function(p){
      return p.indexOf('blog.problem') < 0 && p.indexOf('blog.selfCare') < 0 && p.indexOf('insta.caption') < 0;
    }), '선택 패치에 다른 본문 칸이 없다');
    main._customDirty = true;
    return main.saveSheetDirectorChoiceText_(CARD, 'observe', '', { force: true });
  })
  .then(function(ok){
    assert(ok === true, '직접 적은 문장을 비워도 저장이 실패하지 않는다');
    assert(String(main.draft.directorChoices.items.filter(function(row){ return row.id === 'observe'; })[0].selectedText || '') === '',
      '비운 직접 입력은 선택 칸에 남는다');
    main.draft.directorChoices.items.filter(function(row){ return row.id === 'observe'; })[0].selectedText = '직접 적은 관찰 문장';
    main.draft.directorChoices.items.filter(function(row){ return row.id === 'observe'; })[0].appliedKey = '';
    main.state.published[CARD].content.blog.observeSentence = '직접 적은 관찰 문장';
    return main.settleDirectorChoicesBeforeClose_(CARD);
  })
  .then(function(ok){
    assert(ok === true, '모두 고른 뒤 닫으면 선택 완료가 된다');
    assert(main.draft.directorChoices.status === 'done', '닫은 뒤 선택 상태는 done이다');
    assert(notices === 1, '선택 완료 알림은 한 번만 보낸다');
    return main.settleDirectorChoicesBeforeClose_(CARD);
  })
  .then(function(ok){
    assert(ok === false, '이미 끝난 선택은 닫을 때 다시 완료하지 않는다');
    assert(notices === 1, '다시 닫아도 알림은 한 번이다');

    var safe = makeCtx({ safeMode: true, noBase: true });
    return safe.pickSheetDirectorChoice_(CARD, 'thumb-copy', 't1').then(function(safeOk){
      assert(safeOk === true, '안전 모드에서도 선택은 저장된다');
      assert(safe.state.published[CARD].content.images.selectedThumbCopy === '임상에서 바로 쓰는 기준',
        '안전 모드에서도 고른 문구가 본문에 들어간다');
      assert(!!pubOp(safe), '서버 기준이 없어도 선택 내용이 대기열에 올라간다');
      var applied = safe.applyPendingDirectorChoicesOnce_(CARD);
      assert(applied === false, '이미 반영한 선택은 다시 불러와도 한 번만 반영한다');
    });
  })
  .then(function(){
    var noBase = makeCtx({ noSession: true, noBase: true });
    noBase.draft.directorChoices.items[0].selectedId = 't1';
    noBase.draft.directorChoices.items[0].selectedText = '임상에서 바로 쓰는 기준';
    var applied = noBase.applyPendingDirectorChoicesOnce_(CARD);
    assert(applied === true, '다시 연 카드도 서버 기준이 없으면 선택을 반영한다');
    assert(noBase.state.published[CARD].content.images.selectedThumbCopy === '임상에서 바로 쓰는 기준',
      '서버 기준이 없어도 고른 문구가 본문에 들어간다');
    assert(!!pubOp(noBase), '서버 기준이 없어도 반영한 선택이 대기열에 올라간다');
    console.log(fail ? ('FAILED ' + fail) : 'ALL PASS');
    process.exit(fail ? 1 : 0);
  })
  .catch(function(err){
    console.error(err);
    process.exit(1);
  });
