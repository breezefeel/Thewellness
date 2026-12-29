/* node planner-choice-sync-real-test.js
 * 실제 applySupabaseEntityRows_ · enqueueSyncOutboxChanges_ 로 선택 저장을 확인한다.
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

var CARD = 'd0-c1797249622724';
var body = {
  blog: { problem: '서버 문제', selfCare: '서버 셀프', explanation: '서버 설명', observeSentence: '' },
  insta: { caption: '서버 인스타' },
  images: { selectedThumbCopy: '이전 문구', thumbMakerState: { v: 1, fields: { hero: '이전 문구' } } }
};
var published = { catId: 0, topic: '선택 카드', content: JSON.parse(JSON.stringify(body)) };

var ctx = {
  console: console,
  PlannerSyncRules: rulesCtx.PlannerSyncRules,
  PlannerFieldSync: fieldCtx.PlannerFieldSync,
  CATEGORIES: [{ drafts: [] }, { drafts: [] }, { drafts: [] }, { drafts: [] }, { drafts: [] }, { drafts: [] }, { drafts: [] }, { drafts: [] }],
  state: {
    published: {},
    generatedOnly: {},
    draftBrandOverrides: {},
    deletedDraftIds: {},
    pinnedDraftIds: {},
    syncOutbox: [],
    syncEntityRevisions: {},
    syncEntityUpdatedAt: {},
    syncEntityTombstones: {},
    syncFieldBase: {},
    syncFieldBaseFromServer: {},
    syncDirtyEntityKeys: {},
    _choicePatchOnly: '',
    _choicePatchPaths: null
  },
  localStorage: { getItem: function(){ return null; }, setItem: function(){} },
  Date: Date,
  JSON: JSON,
  Math: Math,
  parseInt: parseInt,
  Object: Object,
  Array: Array,
  String: String
};
ctx.state.published[CARD] = JSON.parse(JSON.stringify(published));
ctx.state.generatedOnly[CARD] = JSON.parse(JSON.stringify(body));
ctx.state.syncEntityRevisions['published:' + CARD] = 21;
ctx.state.syncEntityRevisions['generated:' + CARD] = 23;
ctx.cloneSyncValue_ = function(v){ return v == null ? v : JSON.parse(JSON.stringify(v)); };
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
ctx.dropBulkOutboxUnlessChosen_ = function(){};
ctx.shouldKeepLocalGeneralPrograms_ = function(){ return false; };
ctx.isGeneralProgramSyncKey_ = function(){ return false; };
ctx.isDeviceLocalSyncEntityKey_ = function(){ return false; };
ctx.isFixedGeneralProgramKey_ = function(){ return false; };
ctx.syncServerValueBlank_ = function(){ return false; };
ctx.syncEntitiesEquivalent_ = function(key, a, b){
  try { return JSON.stringify(a) === JSON.stringify(b); } catch(e){ return a === b; }
};
ctx.syncKeptTextSize_ = function(){ return 10; };
ctx.mergeIncomingDraftEntity_ = function(local, server){ return server; };
ctx.stripThreadsPendingFields_ = function(){};
ctx.applyPersistPayload = function(payload){
  ctx.state.published = payload.published;
  ctx.state.generatedOnly = payload.generatedOnly;
};
ctx.rehydrateSyncBlobs_ = function(){ return false; };
ctx.alignSyncFieldBaseBinaries_ = function(){ return false; };
ctx.save = function(){ return true; };
ctx.renderTabs = function(){};
ctx.renderMain = function(){};
ctx.markGeneralUploadDone_ = function(){};
ctx.rebuildDirtyStateFromOutbox_ = function(){};
ctx.openPlannerOutboxConflict_ = function(){ return false; };
ctx.dropSkippableOutboxConflicts_ = function(){ return 0; };
ctx.isEmptyDefaultSyncEntity_ = function(){ return false; };
ctx.publishedWouldBlankServer_ = function(){ return false; };
ctx.reviewHoldSkipsSyncKey_ = function(){ return false; };
ctx.resolveAliasedSyncEntityKey_ = function(entities, key){ return key; };
ctx.makePlannerMutationId_ = function(){ return 'm-' + Math.random().toString(16).slice(2); };
ctx.bumpOutboxOpVersion_ = function(op){ op.version = (parseInt(op.version, 10) || 1) + 1; return op; };
ctx.assignOverridePatchKeys_ = function(op){ return op; };
ctx.rememberOutboxDevicePaths_ = function(){};
ctx.isPromptSyncKey_ = function(){ return false; };
ctx.contentOutboxUneditedAgainstBase_ = function(){ return false; };
ctx.shouldAdoptServerConflict_ = function(){ return false; };
ctx.promptConflictAction_ = function(){ return ''; };
ctx.conflictKeyIsSnoozed_ = function(){ return false; };
ctx.collectSyncEntities_ = function(payload){
  var out = {};
  Object.keys((payload && payload.published) || {}).forEach(function(id){ out['published:' + id] = payload.published[id]; });
  Object.keys((payload && payload.generatedOnly) || {}).forEach(function(id){ out['generated:' + id] = payload.generatedOnly[id]; });
  return out;
};

vm.createContext(ctx);
[
  'rememberSyncFieldBase_', 'syncFieldBaseFromServer_', 'setSyncEntity_',
  'shapeSyncedContentValue_', 'enqueueSyncOutboxChanges_', 'applySupabaseEntityRows_',
  'directorChoiceTargetPaths_', 'choiceContentWriteQueued_'
].forEach(function(name){ vm.runInContext(grab(name), ctx); });

assert(ctx.syncFieldBaseFromServer_('published:' + CARD) === false, '새로고침 전에는 서버 기준이 없다');
ctx.applySupabaseEntityRows_([
  { key: 'published:' + CARD, revision: 21, deleted: false, value: JSON.parse(JSON.stringify(published)) },
  { key: 'generated:' + CARD, revision: 23, deleted: false, value: JSON.parse(JSON.stringify(body)) }
]);
assert(ctx.syncFieldBaseFromServer_('published:' + CARD) === false, '보통 동기화의 같은 본문은 서버 기준을 새로 쓰지 않는다');
ctx.state._refreshDraftCardId = CARD;
ctx.applySupabaseEntityRows_([
  { key: 'published:' + CARD, revision: 21, deleted: false, value: JSON.parse(JSON.stringify(published)) },
  { key: 'generated:' + CARD, revision: 23, deleted: false, value: JSON.parse(JSON.stringify(body)) }
]);
ctx.state._refreshDraftCardId = '';
assert(ctx.syncFieldBaseFromServer_('published:' + CARD) === true, '카드 새로고침은 내용이 같아도 서버 기준을 남긴다');
assert(ctx.syncFieldBaseFromServer_('generated:' + CARD) === true, 'generated 내용이 같아도 서버 기준을 남긴다');

var item = { id: 'thumb-copy', kind: 'text', target: 'thumb-copy', selectedText: '고른 썸네일 문구' };
ctx.state._choicePatchOnly = CARD;
ctx.state._choicePatchPaths = ctx.directorChoiceTargetPaths_(item);
ctx.state.published[CARD].content.images.selectedThumbCopy = '고른 썸네일 문구';
ctx.state.published[CARD].content.images.thumbMakerState.fields.hero = '고른 썸네일 문구';
ctx.state.published[CARD].content.directorChoiceResults = { 'thumb-copy': { value: '고른 썸네일 문구' } };
ctx.state.generatedOnly[CARD] = ctx.state.published[CARD].content;
ctx.enqueueSyncOutboxChanges_(['published:' + CARD, 'generated:' + CARD], ctx.getPersistPayload());
var pubOp = (ctx.state.syncOutbox || []).filter(function(op){ return op && op.key === 'published:' + CARD; })[0];
assert(!!pubOp, '선택 내용이 대기열에 올라간다');
assert(pubOp && pubOp.fieldPatch && pubOp.fieldPatch.paths && pubOp.fieldPatch.paths.length, '선택 저장은 칸 패치다');
assert(pubOp.fieldPatch.paths.every(function(p){
  p = String(p);
  return p.indexOf('blog.problem') < 0 && p.indexOf('blog.selfCare') < 0 && p.indexOf('insta.caption') < 0;
}), '선택 패치에 다른 본문 칸이 없다');
assert(pubOp.fieldPatch.paths.some(function(p){ return String(p).indexOf('selectedThumbCopy') >= 0 || String(p).indexOf('thumbMakerState') >= 0 || String(p).indexOf('directorChoiceResults') >= 0; }),
  '선택 패치는 고른 칸을 담는다');
assert(ctx.choiceContentWriteQueued_(CARD) === true, '고른 칸이 저장 대기열에 남는다');

ctx.state.syncFieldBaseFromServer = {};
ctx.state.syncFieldBase = {};
ctx.state.syncOutbox = [];
ctx.state._choicePatchOnly = CARD;
ctx.enqueueSyncOutboxChanges_(['published:' + CARD], ctx.getPersistPayload());
assert(!(ctx.state.syncOutbox || []).some(function(op){ return op && op.key === 'published:' + CARD; }),
  '서버 기준이 없으면 선택 내용 전체 저장을 건너뛴다');

ctx.state.syncOutbox = [{ key: 'draft:' + CARD, value: { editorFormatChecked: true } }, { key: 'override:' + CARD, value: { editorFormatChecked: true } }];
vm.runInContext(grab('draftCardSyncKeys_'), ctx);
vm.runInContext(grab('draftCardHasPendingContentOutbox_'), ctx);
vm.runInContext(grab('draftCardHasPendingOutbox_'), ctx);
assert(ctx.draftCardHasPendingOutbox_(CARD) === true, '서식 확인 대기열은 카드 대기열로 잡힌다');
assert(ctx.draftCardHasPendingContentOutbox_(CARD) === false, '서식 확인 대기열은 본문 새로고침을 막지 않는다');
ctx.state.syncOutbox = [{ key: 'published:' + CARD, value: published }];
assert(ctx.draftCardHasPendingContentOutbox_(CARD) === true, 'published 대기열은 본문 새로고침을 막는다');

vm.runInContext(grab('draftCardContentRevision_'), ctx);
vm.runInContext(grab('serverDraftContentRevision_'), ctx);
vm.runInContext(grab('draftCardServerContentNewer_'), ctx);
ctx.state.syncEntityRevisions['published:' + CARD] = 21;
ctx.state.syncEntityRevisions['generated:' + CARD] = 23;
assert(ctx.draftCardServerContentNewer_(CARD, [
  { key: 'published:' + CARD, revision: 21 },
  { key: 'generated:' + CARD, revision: 23 }
]) === false, 'published 21·generated 23이 그대로면 새 리비전이 아니다');
assert(ctx.draftCardServerContentNewer_(CARD, [
  { key: 'published:' + CARD, revision: 22 },
  { key: 'generated:' + CARD, revision: 23 }
]) === true, 'published만 올라가도 새 리비전으로 본다');

ctx._syncBlobByHash_ = {};
ctx.OMITTED_BINARY_MARK_ = '__OMITTED_BINARY__:';
ctx.syncStringHash_ = function(s){ return s === 'data:image/jpeg;base64,OLD' ? 'oldhash' : (s === 'data:image/jpeg;base64,NEW' ? 'newhash' : 'other'); };
vm.runInContext('var _syncBlobByHash_ = {}; var OMITTED_BINARY_MARK_ = "__OMITTED_BINARY__:";', ctx);
vm.runInContext(grab('omittedMarkerMatchesData_'), ctx);
vm.runInContext(grab('restoreMatchingOmittedBinary_'), ctx);
var restoredOld = ctx.restoreMatchingOmittedBinary_(
  { images: { thumbMakerSaved: { dataUrl: '__OMITTED_BINARY__:newhash' } } },
  { images: { thumbMakerSaved: { dataUrl: 'data:image/jpeg;base64,OLD' } } }
);
assert(restoredOld.images.thumbMakerSaved.dataUrl === '__OMITTED_BINARY__:newhash', '서버 썸네일이 바뀌면 이전 로컬 사진을 되돌리지 않는다');
ctx._syncBlobByHash_.newhash = 'data:image/jpeg;base64,NEW';
var restoredNew = ctx.restoreMatchingOmittedBinary_(
  { images: { thumbMakerSaved: { dataUrl: '__OMITTED_BINARY__:newhash' } } },
  { images: { thumbMakerSaved: { dataUrl: 'data:image/jpeg;base64,OLD' } } }
);
assert(restoredNew.images.thumbMakerSaved.dataUrl === 'data:image/jpeg;base64,NEW', '받아 둔 서버 사진이 있으면 그 사진을 쓴다');

assert(src.indexOf('draftCardHasPendingContentOutbox_') >= 0, '검수 새로고침은 본문 대기열만 본다');
assert(src.indexOf('draftCardServerContentNewer_') >= 0, 'published와 generated 리비전을 따로 비교한다');
assert(grab('restoreMatchingOmittedBinary_').indexOf('omittedMarkerMatchesData_') >= 0, '썸네일 복원은 해시가 같을 때만 한다');
assert(grab('blobKeysNeedingFetch_').indexOf('localCardHasMatchingBlob_') >= 0, '이미 맞는 사진은 다시 받지 않는다');
assert(grab('applyDirectorChoiceItemOnce_').indexOf('choiceContentWriteQueued_') >= 0, '선택 칸이 저장되지 않으면 반영 표시를 남기지 않는다');

console.log(fail ? ('FAILED ' + fail) : 'ALL PASS');
process.exit(fail ? 1 : 0);
