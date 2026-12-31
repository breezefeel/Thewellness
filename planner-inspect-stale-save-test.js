/* node planner-inspect-stale-save-test.js
 * 검수 마침·선택 저장이 오래된 탭 본문으로 서버 글을 덮지 않는지 확인한다.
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
  if(i < 0) throw new Error('missing ' + name);
  if(i >= 6 && src.slice(i - 6, i) === 'async ') i -= 6;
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
var fieldCtx = {};
vm.createContext(fieldCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-field-sync.js'), 'utf8'), fieldCtx);
var F = fieldCtx.PlannerFieldSync;

var CARD = 'd0-c1797249622724';
var staleBody = {
  blog: { problem: '이전 문제', selfCare: '이전 셀프', explanation: '이전 설명' },
  insta: { caption: '이전 인스타' },
  threads: { body: '이전 쓰레드' },
  news: { naver: { body: '이전 소식' } },
  images: {
    selectedThumbCopy: '이전 문구',
    thumbMakerSaved: { fileName: 'thumb.jpg', mainText: '이전 문구', panelColor: '#3574D7', panelSolid: true, panelStyle: 'solid', fields: { hero: '이전 문구' } }
  }
};
var freshBody = {
  blog: { problem: '서버 최신 문제', selfCare: '서버 최신 셀프', explanation: '서버 최신 설명' },
  insta: { caption: '서버 최신 인스타' },
  threads: { body: '서버 최신 쓰레드' },
  news: { naver: { body: '서버 최신 소식' } },
  images: {
    selectedThumbCopy: '이전 문구',
    thumbMakerSaved: { fileName: 'thumb.jpg', mainText: '이전 문구', panelColor: '#3574D7', panelSolid: true, panelStyle: 'solid', fields: { hero: '이전 문구' } }
  }
};

assert(grab('commitDraftInspectDone_').indexOf('saveFocusedReviewStatus_') >= 0, '검수 마침은 상태 전용 저장을 탄다');
assert(grab('commitDraftInspectDone_').indexOf('saveFocusedDraftChange_') < 0, '검수 마침은 published·generated 를 같이 올리는 저장을 쓰지 않는다');
assert(grab('setDraftEditorFormatChecked_').indexOf('saveFocusedReviewStatus_') >= 0, '서식 확인도 상태 전용 저장을 탄다');
assert(grab('writeDirectorChoices_').indexOf('saveFocusedReviewStatus_') >= 0, '선택 칸 저장은 상태 전용 저장을 탄다');
assert(grab('writeDirectorChoices_').indexOf('saveFocusedDraftChange_') < 0, '선택 칸 저장은 본문 전체 저장을 쓰지 않는다');
assert(grab('saveFocusedReviewStatus_').indexOf("'published:'") < 0 && grab('saveFocusedReviewStatus_').indexOf("'generated:'") < 0,
  '상태 전용 저장은 published·generated 키를 넣지 않는다');
assert(grab('saveFocusedChoiceContent_').indexOf("'generated:'") >= 0 && grab('saveFocusedChoiceContent_').indexOf("'published:'") >= 0,
  '선택 반영은 본문 키만 올린다');
assert(grab('applyDirectorChoiceItemOnce_').indexOf('rebaseDraftContentFromServer_') >= 0, '선택은 서버 본문에 고른 칸만 얹는다');
assert(grab('inspectAfterServerRefresh_').indexOf('서버에 더 새로운 내용이 있어 먼저 불러왔습니다') >= 0, '내용이 바뀌면 검수 전에 알린다');

function clone(v){ return JSON.parse(JSON.stringify(v)); }
function fp(content){ return F.historySnapshot(content || {}).fp; }

function makeInspectCtx(opts){
  opts = opts || {};
  var ctx = {
    PlannerSyncRules: R,
    PlannerFieldSync: F,
    state: {
      selectedId: CARD,
      published: {},
      generatedOnly: {},
      draftBrandOverrides: {},
      syncEntityRevisions: {},
      syncFieldBase: {},
      syncFieldBaseFromServer: {},
      syncOutbox: [],
      _sheetBaselineDraftId: CARD,
      _sheetBaselineContent: clone(staleBody),
      _sheetUserEdited: !!opts.unsaved,
      _sheetDomDirty: !!opts.unsaved,
      _reviewLockSync: false
    },
    draft: { id: CARD, inspectDone: false, topic: '검수 카드' },
    savedStatus: [],
    savedFull: [],
    toast: '',
    findDraftByIdAnywhere_: function(){ return ctx.draft; },
    draftInspectDone_: function(d){ return d.inspectDone === true; },
    stampDraftActivity_: function(){},
    stampDraftBrandOverride_: function(id, patch){ ctx.ov = { id: id, patch: patch }; },
    saveFocusedReviewStatus_: function(id){ ctx.savedStatus.push(id); },
    saveFocusedDraftChange_: function(id){ ctx.savedFull.push(id); },
    mountSheetInspectPanel_: function(){},
    paintSheetReviewBar_: function(){},
    renderMain: function(){},
    renderSheetContent: function(content){ ctx.rendered = content; },
    captureSheetBaseline_: function(){},
    setAppToast: function(msg){ ctx.toast = msg; },
    getDraftContent_: function(){ return ctx.state.published[CARD] && ctx.state.published[CARD].content; },
    draftContentFp_: fp,
    sheetHasUnsavedChanges_: function(){ return !!opts.unsaved; },
    getPersistPayload: function(){
      return {
        published: ctx.state.published,
        generatedOnly: ctx.state.generatedOnly,
        extraDraftsByCat: { 0: [ctx.draft] },
        draftBrandOverrides: ctx.state.draftBrandOverrides
      };
    },
    setSyncEntity_: function(payload, key, wrapped){
      var id = String(key).split(':').slice(1).join(':');
      if(key.indexOf('published:') === 0) payload.published[id] = wrapped;
      else if(key.indexOf('generated:') === 0) payload.generatedOnly[id] = wrapped && wrapped.content ? wrapped.content : wrapped;
      else if(key.indexOf('draft:') === 0 && wrapped && wrapped.value) ctx.draft = wrapped.value;
    },
    rememberSyncFieldBase_: function(key, value){
      ctx.state.syncFieldBase[key] = value;
      ctx.state.syncFieldBaseFromServer[key] = true;
    },
    applyPersistPayload: function(payload){
      ctx.state.published = payload.published;
      ctx.state.generatedOnly = payload.generatedOnly;
    },
    cloneSyncValue_: clone,
    collectSyncEntities_: function(payload){
      var out = {};
      if(payload && payload.published && payload.published[CARD]) out['published:' + CARD] = payload.published[CARD];
      if(payload && payload.generatedOnly && payload.generatedOnly[CARD]) out['generated:' + CARD] = payload.generatedOnly[CARD];
      return out;
    },
    restoreOmittedBinaries_: function(remote, local){
      if(typeof remote === 'string' && remote.indexOf('__OMITTED_BINARY__:') === 0){
        if(typeof local === 'string' && local && local.indexOf('__OMITTED_BINARY__:') !== 0) return local;
        return remote;
      }
      if(Array.isArray(remote)){
        var locArr = Array.isArray(local) ? local : [];
        return remote.map(function(item, i){ return ctx.restoreOmittedBinaries_(item, locArr[i]); });
      }
      if(remote && typeof remote === 'object'){
        var locObj = (local && typeof local === 'object' && !Array.isArray(local)) ? local : {};
        var out = {};
        Object.keys(remote).forEach(function(k){ out[k] = ctx.restoreOmittedBinaries_(remote[k], locObj[k]); });
        return out;
      }
      return remote;
    },
    alignSyncFieldBaseBinaries_: function(){ return false; },
    OMITTED_BINARY_MARK_: '__OMITTED_BINARY__:',
    omittedMarkerMatchesData_: function(marker, dataUrl){
      return typeof marker === 'string' && marker.indexOf('__OMITTED_BINARY__:') === 0 && typeof dataUrl === 'string' && dataUrl.indexOf('data:') === 0;
    }
  };
  ctx.state.published[CARD] = { content: clone(opts.unsaved ? opts.localBody || staleBody : staleBody) };
  ctx.state.generatedOnly[CARD] = clone(staleBody);
  ctx.state.syncEntityRevisions['published:' + CARD] = 4;
  ctx.state.syncEntityRevisions['generated:' + CARD] = 4;
  ctx.fetchDraftCardFromServer_ = function(){
    return Promise.resolve({
      ok: true,
      rows: [
        { key: 'published:' + CARD, revision: 7, value: { content: clone(freshBody) } },
        { key: 'generated:' + CARD, revision: 7, value: clone(freshBody) },
        { key: 'draft:' + CARD, revision: 5, value: { catId: '0', value: { id: CARD, inspectDone: false, topic: '검수 카드' } } }
      ]
    });
  };
  vm.createContext(ctx);
  [
    'draftCardSyncKeys_', 'draftHasUnsavedLocalEdits_', 'shownDraftContentFingerprint_', 'serverContentFromDraftRows_',
    'draftCardContentRevision_', 'serverDraftContentRevision_', 'draftCardServerContentNewer_',
    'draftCardHasPendingOutbox_', 'draftCardHasPendingContentOutbox_',
    'snapshotDraftCardBinaries_', 'restoreMatchingOmittedBinary_', 'restoreDraftCardBinaries_',
    'rememberFetchedDraftFieldBases_', 'localCardHasMatchingBlob_', 'blobKeysNeedingFetch_',
    'omittedBinaryKeysFromRows_',
    'applyServerDraftCardRows_', 'paintRefreshedDraftCard_', 'commitDraftInspectDone_',
    'thumbPanelSampleCacheKey_', 'readThumbPanelSampleCache_', 'writeThumbPanelSampleCache_',
    'thumbSavedImageUrl_', 'sampleThumbPanelFromContent_', 'ensureThumbPanelSample_',
    'inspectThumbPrecheckForDraft_', 'inspectThumbPrecheckBlocks_',
    'inspectAfterServerRefresh_', 'setDraftInspectDone_'
  ].forEach(function(name){ vm.runInContext(grab(name), ctx); });
  ctx.setDraftInspectDone_ = ctx.setDraftInspectDone_ || vm.runInContext('setDraftInspectDone_', ctx);
  return ctx;
}

var staleInspect = makeInspectCtx();
Promise.resolve(staleInspect.setDraftInspectDone_(CARD, true, { preventDefault: function(){}, stopPropagation: function(){} })).then(function(){
  assert(staleInspect.draft.inspectDone !== true, '오래된 탭의 검수 마침은 바로 검수 완료로 표시하지 않는다');
  assert(staleInspect.savedStatus.length === 0 && staleInspect.savedFull.length === 0, '내용이 바뀐 검수 마침은 저장하지 않는다');
  assert(staleInspect.state.published[CARD].content.blog.problem === '서버 최신 문제', '검수 마침 전에 서버의 새 본문을 불러온다');
  assert(staleInspect.state.published[CARD].content.blog.selfCare === '서버 최신 셀프', '서버 최신 selfCare가 남는다');
  assert(staleInspect.state.published[CARD].content.blog.explanation === '서버 최신 설명', '서버 최신 explanation이 남는다');
  assert(staleInspect.state.generatedOnly[CARD].blog.problem === '서버 최신 문제', 'generated 본문도 서버 최신으로 맞춘다');
  assert(staleInspect.toast.indexOf('서버에 더 새로운 내용이 있어 먼저 불러왔습니다') >= 0, '바뀐 내용은 짧은 안내로 알린다');

  staleInspect.state._sheetBaselineContent = clone(freshBody);
  return Promise.resolve(staleInspect.setDraftInspectDone_(CARD, true, { preventDefault: function(){}, stopPropagation: function(){} }));
}).then(function(){
  assert(staleInspect.draft.inspectDone === true, '새 내용을 확인한 뒤 다시 누르면 검수 마침이 된다');
  assert(staleInspect.savedStatus.join(',') === CARD && staleInspect.savedFull.length === 0, '확인 뒤 검수 마침은 상태만 저장한다');
  assert(staleInspect.state.published[CARD].content.blog.problem === '서버 최신 문제', '검수 마침 뒤에도 published 본문은 서버 최신이다');
  assert(staleInspect.state.generatedOnly[CARD].blog.explanation === '서버 최신 설명', '검수 마침 뒤에도 generated 본문은 서버 최신이다');

  var unsavedBody = clone(staleBody);
  unsavedBody.blog.problem = '이 탭에서 고친 문제';
  var unsavedInspect = makeInspectCtx({ unsaved: true, localBody: unsavedBody });
  unsavedInspect.state.published[CARD].content = clone(unsavedBody);
  unsavedInspect.state._sheetBaselineContent = clone(staleBody);
  return Promise.resolve(unsavedInspect.setDraftInspectDone_(CARD, true, { preventDefault: function(){}, stopPropagation: function(){} })).then(function(){
    assert(unsavedInspect.draft.inspectDone !== true, '저장하지 않은 수정이 있고 서버 내용이 바뀌면 검수 마침을 보류한다');
    assert(unsavedInspect.state.published[CARD].content.blog.problem === '이 탭에서 고친 문제', '이 탭의 저장하지 않은 수정은 그대로 둔다');
    assert(unsavedInspect.savedFull.length === 0, '저장하지 않은 수정이 있어도 본문 전체 저장을 하지 않는다');
    assert(unsavedInspect.toast.indexOf('저장하지 않은 수정은 그대로') >= 0, '저장하지 않은 수정을 지켰다고 알린다');
  });
}).then(function(){
  var choiceCtx = {
    PlannerSyncRules: R,
    state: {
      selectedId: CARD,
      published: {},
      generatedOnly: {},
      syncFieldBase: {},
      syncFieldBaseFromServer: {},
      syncOutbox: []
    },
    draft: { id: CARD },
    savedChoice: null,
    cloneSyncValue_: clone,
    getDraftContent_: function(){ return choiceCtx.state.published[CARD] && choiceCtx.state.published[CARD].content; },
    persistDraftContent_: function(id, content){ choiceCtx.savedChoice = clone(content); choiceCtx.state.published[id] = { content: content }; choiceCtx.state.generatedOnly[id] = content; },
    draftHasUnsavedLocalEdits_: function(){ return false; },
    rebaseDraftContentFromServer_: function(){
      choiceCtx.state.published[CARD] = { content: clone(freshBody) };
      choiceCtx.state.generatedOnly[CARD] = clone(freshBody);
      return true;
    }
  };
  choiceCtx.state.published[CARD] = { content: clone(staleBody) };
  choiceCtx.state.generatedOnly[CARD] = clone(staleBody);
  vm.createContext(choiceCtx);
  ['directorChoiceApplyKey_', 'loadedDraftContent_', 'applyDirectorChoiceItemOnce_'].forEach(function(name){
    vm.runInContext(grab(name), choiceCtx);
  });
  var item = { id: 'thumb-copy', kind: 'text', target: 'thumb-copy', selectedText: '고른 썸네일 문구' };
  assert(choiceCtx.applyDirectorChoiceItemOnce_(choiceCtx.draft, item) === true, '오래된 탭에서도 선택을 반영한다');
  assert(choiceCtx.savedChoice.blog.problem === '서버 최신 문제', '선택 반영은 서버의 새 본문을 유지한다');
  assert(choiceCtx.savedChoice.blog.selfCare === '서버 최신 셀프' && choiceCtx.savedChoice.blog.explanation === '서버 최신 설명',
    '선택 반영이 서버의 다른 본문 칸을 되돌리지 않는다');
  assert(choiceCtx.savedChoice.images.selectedThumbCopy === '고른 썸네일 문구', '고른 칸만 서버 본문에 반영한다');
  assert(choiceCtx.savedChoice.insta.caption === '서버 최신 인스타', '선택 반영이 인스타 본문을 옛 글로 덮지 않는다');
  assert(item.appliedKey, '한 번 반영한 선택은 appliedKey를 남긴다');

  var unsavedChoice = {
    PlannerSyncRules: R,
    state: { selectedId: CARD, published: {}, generatedOnly: {} },
    draft: { id: CARD },
    savedChoice: null,
    getDraftContent_: function(){ return unsavedChoice.state.published[CARD] && unsavedChoice.state.published[CARD].content; },
    persistDraftContent_: function(id, content){ unsavedChoice.savedChoice = clone(content); },
    draftHasUnsavedLocalEdits_: function(){ return true; },
    rebaseDraftContentFromServer_: function(){
      unsavedChoice.rebased = true;
      unsavedChoice.state.published[CARD] = { content: clone(freshBody) };
      return true;
    }
  };
  var localUnsaved = clone(staleBody);
  localUnsaved.blog.problem = '선택 전에 고친 문제';
  unsavedChoice.state.published[CARD] = { content: localUnsaved };
  unsavedChoice.state.generatedOnly[CARD] = localUnsaved;
  vm.createContext(unsavedChoice);
  ['directorChoiceApplyKey_', 'loadedDraftContent_', 'applyDirectorChoiceItemOnce_'].forEach(function(name){
    vm.runInContext(grab(name), unsavedChoice);
  });
  unsavedChoice.applyDirectorChoiceItemOnce_(unsavedChoice.draft, { id: 'observe', kind: 'text', target: 'blog.observeSentence', selectedText: '앉을 때 골반을 먼저 봅니다.' });
  assert(unsavedChoice.rebased !== true, '저장하지 않은 수정이 있으면 선택 반영이 서버 본문으로 덮지 않는다');
  assert(unsavedChoice.savedChoice.blog.problem === '선택 전에 고친 문제', '선택 반영 뒤에도 이 탭의 저장하지 않은 수정이 남는다');
  assert(unsavedChoice.savedChoice.blog.observeSentence === '앉을 때 골반을 먼저 봅니다.', '저장하지 않은 수정이 있어도 고른 칸은 반영한다');

  var healed = R.plannerHealStaleConflictRows(
    [{ mutationId: 'm-stale', version: 1, key: 'published:' + CARD, value: { content: staleBody }, baseEntityRevision: 4 }],
    { ['published:' + CARD]: 7 }
  );
  assert(healed.healed.length === 0 && healed.outbox[0].baseEntityRevision === 4, '오래된 published 저장은 서버 리비전에 다시 얹히지 않는다');

  var sameRev = makeInspectCtx();
  sameRev.state.syncEntityRevisions['published:' + CARD] = 7;
  sameRev.state.syncEntityRevisions['generated:' + CARD] = 7;
  sameRev.state._sheetBaselineContent = {
    blog: { problem: '서버 최신 문제', selfCare: '서버 최신 셀프', explanation: '서버 최신 설명', title: '' },
    insta: { caption: '서버 최신 인스타' },
    threads: { body: '서버 최신 쓰레드' },
    news: { naver: { body: '서버 최신 소식' } },
    images: clone(staleBody.images)
  };
  sameRev.state.published[CARD] = { content: clone(sameRev.state._sheetBaselineContent) };
  sameRev.fetchDraftCardFromServer_ = function(){
    return Promise.resolve({
      ok: true,
      rows: [
        { key: 'published:' + CARD, revision: 7, value: { content: { blog: { problem: '서버 최신 문제', selfCare: '서버 최신 셀프', explanation: '서버 최신 설명' }, insta: { caption: '서버 최신 인스타' }, threads: { body: '서버 최신 쓰레드' }, news: { naver: { body: '서버 최신 소식' } }, images: clone(staleBody.images) } } },
        { key: 'generated:' + CARD, revision: 7, value: { blog: { problem: '서버 최신 문제', selfCare: '서버 최신 셀프', explanation: '서버 최신 설명' }, images: clone(staleBody.images) } }
      ]
    });
  };
  return Promise.resolve(sameRev.setDraftInspectDone_(CARD, true, { preventDefault: function(){}, stopPropagation: function(){} })).then(function(){
    assert(sameRev.draft.inspectDone === true, '리비전이 같으면 정규화 차이가 있어도 검수 마침이 된다');
    assert(sameRev.savedStatus.join(',') === CARD, '리비전이 같은 검수 마침은 상태만 저장한다');
  }).then(function(){
    var thumb = 'data:image/jpeg;base64,THUMBKEEP';
    var omitted = makeInspectCtx();
    omitted.state.published[CARD] = { content: { blog: clone(staleBody.blog), images: { thumbMakerSaved: { dataUrl: thumb, fileName: 'done.jpg', mainText: '메인', panelColor: '#3574D7', panelSolid: true, panelStyle: 'solid', fields: { hero: '메인' } } } } };
    omitted.state.generatedOnly[CARD] = clone(omitted.state.published[CARD].content);
    omitted.state._sheetBaselineContent = clone(omitted.state.published[CARD].content);
    omitted.fetchDraftCardFromServer_ = function(){
      return Promise.resolve({
        ok: true,
        rows: [
          { key: 'published:' + CARD, revision: 8, value: { content: { blog: clone(freshBody.blog), images: { thumbMakerSaved: { dataUrl: '__OMITTED_BINARY__:abc123', fileName: 'done.jpg', mainText: '메인', panelColor: '#3574D7', panelSolid: true, panelStyle: 'solid', fields: { hero: '메인' } } } } } },
          { key: 'generated:' + CARD, revision: 8, value: { blog: clone(freshBody.blog), images: { thumbMakerSaved: { dataUrl: '__OMITTED_BINARY__:abc123', fileName: 'done.jpg', mainText: '메인', panelColor: '#3574D7', panelSolid: true, panelStyle: 'solid', fields: { hero: '메인' } } } } }
        ]
      });
    };
    return Promise.resolve(omitted.setDraftInspectDone_(CARD, true, { preventDefault: function(){}, stopPropagation: function(){} })).then(function(){
      assert(omitted.state.published[CARD].content.images.thumbMakerSaved.dataUrl === thumb, '검수 마침 새로고침은 기존 썸네일을 마커로 바꾸지 않는다');
      assert(omitted.draft.inspectDone !== true, '썸네일 카드도 서버 리비전이 높으면 먼저 새 내용을 보여 준다');
      omitted.state.syncEntityRevisions['published:' + CARD] = 8;
      omitted.state.syncEntityRevisions['generated:' + CARD] = 8;
      omitted.state._sheetBaselineContent = clone(omitted.state.published[CARD].content);
      return Promise.resolve(omitted.setDraftInspectDone_(CARD, true, { preventDefault: function(){}, stopPropagation: function(){} }));
    }).then(function(){
      assert(omitted.draft.inspectDone === true, '새로고침 뒤 두 번째 검수 마침은 성공한다');
      assert(omitted.state.published[CARD].content.images.thumbMakerSaved.dataUrl === thumb, '두 번째 검수 뒤에도 썸네일 data URL이 남는다');
    });
  }).then(function(){
    var queued = makeInspectCtx();
    queued.state.syncOutbox = [{ key: 'published:' + CARD, value: { content: { blog: { problem: '아직 안 올린 수정' } } } }];
    queued.state.published[CARD] = { content: { blog: { problem: '아직 안 올린 수정', selfCare: '이전 셀프', explanation: '이전 설명' } } };
    return Promise.resolve(queued.setDraftInspectDone_(CARD, true, { preventDefault: function(){}, stopPropagation: function(){} })).then(function(){
      assert(queued.state.published[CARD].content.blog.problem === '아직 안 올린 수정', '대기열에 남은 로컬 저장은 검수 새로고침이 덮지 않는다');
      assert(queued.draft.inspectDone !== true, '서버 리비전이 높고 대기 저장이 있으면 검수 마침을 보류한다');
    });
  }).then(function(){
    var safe = makeInspectCtx();
    safe.state._plannerSafeMode = true;
    safe.fetchDraftCardFromServer_ = function(){ throw new Error('safe mode should not fetch'); };
    safe.setDraftInspectDone_(CARD, true, { preventDefault: function(){}, stopPropagation: function(){} });
    assert(safe.draft.inspectDone === true && safe.savedStatus.join(',') === CARD, '안전 모드는 서버 오류 없이 상태만 저장한다');

    var noSession = makeInspectCtx();
    noSession.fetchDraftCardFromServer_ = function(){ return Promise.resolve({ ok: true, skipped: true, rows: [] }); };
    return Promise.resolve(noSession.setDraftInspectDone_(CARD, true, { preventDefault: function(){}, stopPropagation: function(){} })).then(function(){
      assert(noSession.draft.inspectDone === true && noSession.savedStatus.join(',') === CARD, '로그인 없는 기기는 상태 저장으로 검수 마침을 마친다');
    });
  }).then(function(){
    var dbl = makeInspectCtx();
    var fetches = 0;
    var release;
    dbl.fetchDraftCardFromServer_ = function(){
      fetches++;
      return new Promise(function(resolve){ release = resolve; });
    };
    var first = dbl.setDraftInspectDone_(CARD, true, { preventDefault: function(){}, stopPropagation: function(){} });
    var second = dbl.setDraftInspectDone_(CARD, true, { preventDefault: function(){}, stopPropagation: function(){} });
    assert(fetches === 1 && second === undefined, '서버를 읽는 동안 두 번째 검수 마침은 무시한다');
    release({ ok: true, rows: [
      { key: 'published:' + CARD, revision: 7, value: { content: clone(freshBody) } },
      { key: 'generated:' + CARD, revision: 7, value: clone(freshBody) }
    ] });
    return Promise.resolve(first);
  }).then(function(){
    var base = { content: clone(staleBody) };
    var local = { content: clone(staleBody) };
    local.content.images = local.content.images || {};
    local.content.images.selectedThumbCopy = '고른 썸네일 문구';
    local.content.images.thumbMakerState = { v: 1, fields: { hero: '고른 썸네일 문구' } };
    var plan = F.planOutboxSend(base, local, 'published:' + CARD, []);
    assert(plan.mode === 'patch', '선택 저장은 카드 전체가 아니라 칸 패치로 보낸다');
    var paths = (plan.fieldPatch && plan.fieldPatch.paths) || [];
    assert(paths.length > 0 && paths.every(function(p){ return String(p).indexOf('blog.') !== 0 && p !== 'content.blog.problem'; }),
      '선택 패치에 오래된 블로그 본문 칸이 없다');
    assert(paths.some(function(p){ return String(p).indexOf('selectedThumbCopy') >= 0 || String(p).indexOf('thumbMakerState') >= 0; }),
      '선택 패치는 고른 칸만 담는다');

    var pullSrc = fs.readFileSync(path.join(dir, 'planner-sync-supabase.js'), 'utf8');
    assert(pullSrc.indexOf('localRev > 0 && serverRev > knownRev') >= 0, '리비전 재조회는 기록된 리비전이 있을 때만 한다');
    assert(pullSrc.indexOf('_syncSeenServerRev') >= 0, '이미 본 서버 리비전은 다시 받지 않는다');
    assert(src.indexOf('contentOutboxUneditedAgainstBase_') >= 0 && src.indexOf('dropUneditedStaleContentOutbox_') >= 0,
      '본문을 고치지 않은 published 대기열은 충돌 창 없이 서버 내용을 받는다');
    assert(grab('fetchDraftCardFromServer_').indexOf('inspectRefreshBlocked_') >= 0 && grab('inspectRefreshBlocked_').indexOf('plannerSafeModeBlocksSync_') >= 0,
      '안전 모드에서는 검수 새로고침이 서버를 읽지 않는다');
    var draftHeal = R.plannerHealStaleConflictRows(
      [{ mutationId: 'm-draft', version: 1, key: 'draft:d9', value: 'phone edit', baseEntityRevision: 2 }],
      { 'draft:d9': 8 }
    );
    assert(draftHeal.healed.join(',') === 'draft:d9', '카드 상태 행의 기존 리비전 맞춤은 그대로다');
    console.log(fail ? ('FAILED ' + fail) : 'ALL PASS');
    process.exit(fail ? 1 : 0);
  });
}).catch(function(err){
  console.error(err);
  process.exit(1);
});
