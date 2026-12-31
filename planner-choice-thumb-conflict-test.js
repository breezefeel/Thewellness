/* node planner-choice-thumb-conflict-test.js
 * 실전 관찰 문장 선택 뒤, 같은 썸네일의 data URL과 서버 마커를 충돌로 보지 않는지 확인한다.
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
var F = fieldCtx.PlannerFieldSync;

var CARD = 'd5-c1798529612921';
var DATA = 'data:image/jpeg;base64,' + 'A'.repeat(900);
var OTHER = 'data:image/jpeg;base64,' + 'Z'.repeat(900);
function hash(s){
  s = String(s || '');
  var h = 2166136261;
  for(var i = 0; i < s.length; i++){
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36) + ':' + s.length;
}
var MARK = '__OMITTED_BINARY__:' + hash(DATA);
var OTHER_MARK = '__OMITTED_BINARY__:' + hash(OTHER);

function body(dataUrl, sentence){
  return {
    blog: { problem: '문제', observeSentence: sentence || '', cta: '과정 안내' },
    images: { thumbMakerSaved: { dataUrl: dataUrl, fileName: 'done.jpg', sizeKey: '4x5' } }
  };
}

var ctx = {
  console: console,
  PlannerFieldSync: F,
  OMITTED_BINARY_MARK_: '__OMITTED_BINARY__:',
  state: {
    published: {},
    generatedOnly: {},
    syncOutbox: [],
    syncEntityRevisions: {},
    syncFieldBase: {},
    syncFieldBaseFromServer: {},
    syncDirtyEntityKeys: {}
  },
  JSON: JSON,
  Object: Object,
  Array: Array,
  String: String
};
vm.createContext(ctx);
vm.runInContext('var OMITTED_BINARY_MARK_ = "__OMITTED_BINARY__:"; var SYNC_COMPARE_IGNORED_KEYS_ = { updatedAt: 1, savedAt: 1 }; var CONFLICT_FIELD_LABELS_ = {}; var CONFLICT_CHANNEL_LABELS_ = {};', ctx);
[
  'syncStringHash_', 'normalizeSyncBinaryForCompare_', 'omitEmptyForSyncCompare_',
  'stripSyncVolatileForCompare_', 'syncValueFingerprint_', 'canonicalizeForFingerprint_',
  'unwrapSyncEntityValue_', 'syncEntitiesEquivalent_', 'conflictDiffFields_',
  'splitSyncBinaries_', 'splitFieldPatchBinaries_'
].forEach(function(name){ vm.runInContext(grab(name), ctx); });
vm.runInContext('function isEmptyDefaultSyncEntity_(){ return false; }', ctx);
vm.runInContext('function draftEntityFingerprint_(v){ return JSON.stringify(v); }', ctx);
vm.runInContext('function isPromptSyncKey_(){ return false; }', ctx);
vm.runInContext('function promptConflictAction_(){ return ""; }', ctx);
vm.runInContext('function canonicalizeStepIdForCompare_(id){ return id; }', ctx);

var localGen = body(DATA, '앉을 때 골반을 먼저 봅니다.');
var serverGen = body(MARK, '앉을 때 골반을 먼저 봅니다.');
assert(ctx.syncEntitiesEquivalent_('generated:' + CARD, localGen, serverGen) === true,
  '같은 썸네일의 data URL과 서버 마커는 생성 초안 충돌이 아니다');
assert(ctx.conflictDiffFields_(localGen, serverGen).length === 0,
  '같은 썸네일 표현 차이는 다른 칸으로 보이지 않는다');

var localPub = { catId: 5, topic: '카드', content: body(DATA, '앉을 때 골반을 먼저 봅니다.') };
var serverPub = { catId: 5, topic: '카드', content: body(MARK, '앉을 때 골반을 먼저 봅니다.') };
assert(ctx.syncEntitiesEquivalent_('published:' + CARD, localPub, serverPub) === true,
  '같은 썸네일의 data URL과 서버 마커는 발행 글 충돌이 아니다');

var changedThumb = body(OTHER, '앉을 때 골반을 먼저 봅니다.');
assert(ctx.syncEntitiesEquivalent_('generated:' + CARD, changedThumb, serverGen) === false,
  '다른 썸네일은 그대로 다른 내용이다');
assert(ctx.conflictDiffFields_(changedThumb, serverGen).indexOf('dataUrl') >= 0,
  '다른 썸네일은 충돌 칸에 dataUrl이 남는다');

var serverSentence = body(MARK, '서버가 고친 문장');
assert(ctx.syncEntitiesEquivalent_('generated:' + CARD, localGen, serverSentence) === false,
  '다른 관찰 문장은 같은 썸네일이어도 충돌이다');

var patch = F.planOutboxSend(serverGen, localGen, 'generated:' + CARD, []);
assert(patch.mode === 'unchanged', '문장까지 같으면 선택 뒤 다시 올릴 칸이 없다');

var chose = body(DATA, '앉을 때 골반을 먼저 봅니다.');
var before = body(MARK, '');
var choicePatch = F.planOutboxSend(before, chose, 'generated:' + CARD, []);
assert(choicePatch.mode === 'patch', '관찰 문장 선택은 칸 패치로 저장한다');
assert((choicePatch.fieldPatch.paths || []).every(function(p){ return String(p).indexOf('dataUrl') < 0; }),
  '선택 패치는 같은 썸네일 dataUrl을 다시 쓰지 않는다');
assert((choicePatch.fieldPatch.paths || []).indexOf('blog.observeSentence') >= 0,
  '선택 패치는 고른 관찰 문장을 담는다');

var split = ctx.splitFieldPatchBinaries_({
  _fieldPatch: true,
  paths: ['images.thumbMakerSaved.dataUrl'],
  set: { 'images.thumbMakerSaved.dataUrl': DATA },
  base: { 'images.thumbMakerSaved.dataUrl': DATA }
});
assert(split.fieldPatch.set['images.thumbMakerSaved.dataUrl'] === MARK, '칸 패치로 올릴 때도 같은 사진은 서버 마커로 맞춘다');
assert(split.fieldPatch.base['images.thumbMakerSaved.dataUrl'] === MARK, '칸 패치 기준도 서버 마커로 맞춘다');
assert(split.blobs.length >= 1 && split.blobs.every(function(b){ return b.hash === hash(DATA); }), '칸 패치 사진은 blob으로 남긴다');

var otherPatch = F.planOutboxSend(serverGen, changedThumb, 'generated:' + CARD, []);
assert(otherPatch.mode === 'patch' && (otherPatch.fieldPatch.paths || []).indexOf('images.thumbMakerSaved.dataUrl') >= 0,
  '다른 썸네일은 선택 저장과 별개로 패치에 남는다');

assert(grab('renderMain').indexOf('plannerDetailSheetOpen_') >= 0, '카드가 열려 있으면 목록 전체 다시 그리기를 미룬다');
assert(grab('closeSheetUiOnly_').indexOf('flushDeferredPlannerListRender_') >= 0, '카드를 닫으면 미뤄 둔 목록을 그린다');
assert(grab('suggestPlannerSwRefresh_').indexOf('plannerIdleOnHomeView_') >= 0, '서비스워커 새로고침은 목록에서 한가할 때만 한다');
assert(grab('flushDeferredPlannerSwReload_').indexOf('location.reload()') >= 0, '미뤄 둔 서비스워커 새로고침은 목록으로 돌아온 뒤 한다');
assert(grab('afterDirectorChoiceSaved_').indexOf('renderMain()') >= 0, '선택 저장 뒤 목록 갱신은 카드가 닫힌 뒤로 미뤄진다');

var pubBase = {
  catId: 5,
  topic: '카드',
  savedAt: '2026-12-30T00:00:00.000Z',
  content: body(MARK, '앉을 때 골반을 먼저 봅니다.')
};
var pubLocalSame = {
  catId: 5,
  topic: '카드',
  savedAt: '2026-12-30T00:01:00.000Z',
  content: body(DATA, '앉을 때 골반을 먼저 봅니다.')
};
assert(F.nonTabContentChanged(pubBase, pubLocalSame, 'published:' + CARD) === false,
  '발행 카드의 같은 썸네일·시각 차이는 새 충돌을 만들지 않는다');
assert(F.wrapperFieldsChanged(pubBase, pubLocalSame, 'published:' + CARD) === false,
  '발행 카드 wrapper 비교는 content와 savedAt을 그대로 무시한다');
assert(F.shouldKeepWholeConflict(pubBase, pubLocalSame, 'published:' + CARD) === false,
  '같은 발행 카드 내용은 전체 충돌로 올리지 않는다');
var pubPlan = F.planConflictAction({
  base: pubBase,
  local: pubLocalSame,
  server: pubBase,
  key: 'published:' + CARD,
  devicePaths: [],
  sheetPaths: [],
  clearedPaths: []
});
assert(pubPlan.action === 'accept-server', '같은 발행 카드는 충돌 창 없이 맞춘다');
var pubOther = JSON.parse(JSON.stringify(pubLocalSame));
pubOther.content.images.thumbMakerSaved.dataUrl = OTHER;
assert(F.nonTabContentChanged(pubBase, pubOther, 'published:' + CARD) === true,
  '발행 카드의 다른 썸네일은 계속 지킨다');
var pubTopic = JSON.parse(JSON.stringify(pubLocalSame));
pubTopic.topic = '다른 제목';
assert(F.wrapperFieldsChanged(pubBase, pubTopic, 'published:' + CARD) === true,
  '발행 카드 제목이 다르면 wrapper 충돌로 본다');

var indexSrc = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
var swSrc = fs.readFileSync(path.join(dir, 'planner-sw.js'), 'utf8');
assert(indexSrc.indexOf('planner.js?v=551') >= 0, 'planner.js 캐시 버전');
assert(indexSrc.indexOf('planner-field-sync.js?v=16') >= 0, '칸 저장 스크립트 버전');
assert(swSrc.indexOf("planner-static-v521") >= 0, '서비스워커 캐시 버전');
assert(src.indexOf("planner-sw.js?v=501") >= 0, '서비스워커 스크립트 버전');

console.log(fail ? ('FAILED ' + fail) : 'ALL PASS');
process.exit(fail ? 1 : 0);
