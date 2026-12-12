/* node planner-sync-blob-rehydrate-test.js
 * 용량 때문에 잘린 사진은 blob 행으로 다시 붙이고, 못 붙인 마커는 주소로 요청하지 않는다. */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = __dirname;
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); } else { console.log('OK', msg); }
}
function grab(src, name){
  var token = 'function ' + name + '(';
  var i = src.indexOf(token);
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0;
  var j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}

var plannerSrc = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var supaSrc = fs.readFileSync(path.join(dir, 'planner-sync-supabase.js'), 'utf8');
var indexSrc = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
var names = [
  'syncStringHash_',
  'rememberSyncBlobHash_',
  'walkOmittedBinaryMarkers_',
  'omittedMarkerMatchesData_',
  'alignSyncFieldBaseBinaries_',
  'rehydrateSyncBlobs_',
  'collectOmittedBinaryHashes_',
  'absorbSyncBlobRows_',
  'resolveSyncDataUrl_',
  'syncDataUrlForRequest_',
  'syncDataUrlUnresolved_',
  'thumbMakerSavedBoxHtml_'
];
var state = {
  generatedOnly: {},
  published: {},
  syncFieldBase: {},
  syncFieldBaseFromServer: {},
  syncDirty: false,
  syncDirtyEntityKeys: {},
  syncOutbox: [],
  syncEntityRevisions: {},
  _plannerSafeMode: false,
  selectedCatId: 1,
  showAdd: false
};
var saves = [];
var renders = 0;
var ctx = {
  console: console,
  state: state,
  Math: Math,
  Object: Object,
  Array: Array,
  String: String,
  parseInt: parseInt,
  OMITTED_BINARY_MARK_: '__OMITTED_BINARY__:',
  SYNC_BINARY_UNAVAILABLE_MSG_: '원본 사진을 불러오지 못했어요',
  _syncBlobByHash_: {},
  save: function(opts){ saves.push(opts || {}); },
  renderTabs: function(){ renders++; },
  renderMain: function(){ renders++; },
  escapeHtml: function(s){ return String(s); },
  isThumbPhotoOnlyMode_: function(){ return false; }
};
vm.createContext(ctx);
vm.runInContext(names.map(function(name){ return grab(plannerSrc, name); }).join('\n'), ctx);

var data = 'data:image/jpeg;base64,HELLO';
var other = 'data:image/jpeg;base64,WORLD';
var hash = ctx.syncStringHash_(data);
var otherHash = ctx.syncStringHash_(other);
var mark = '__OMITTED_BINARY__:' + hash;
assert(hash !== otherHash, '다른 사진은 다른 해시');

state.generatedOnly = {
  'd0-c1796000738790': { images: { thumbMakerSaved: { dataUrl: mark, fileName: 'saved.jpg' } } },
  other: { images: { dailyPhotos: [{ dataUrl: mark }, { dataUrl: '__OMITTED_BINARY__:' + otherHash }] } }
};
state.published = {
  'd0-c1796000738790': { content: { images: { thumbMakerSaved: { dataUrl: mark } } } }
};
state.syncFieldBase = {
  'generated:d0-c1796000738790': { images: { thumbMakerSaved: { dataUrl: mark, fileName: 'saved.jpg' } } }
};
var found = ctx.collectOmittedBinaryHashes_();
assert(found.indexOf(hash) >= 0 && found.indexOf(otherHash) >= 0, '남은 마커의 해시만 모음');
assert(found.filter(function(h){ return h === hash; }).length === 1, '같은 해시는 한 번만');
assert(found.indexOf('blob:' + hash) < 0, '모은 값은 blob: 키가 아님');

assert(ctx.rehydrateSyncBlobs_({}) === false, '빈 blob은 아무것도 바꾸지 않음');
var dirtyBefore = state.syncDirty;
var outboxBefore = state.syncOutbox.length;
var used = ctx.rehydrateSyncBlobs_((function(){ var bag = {}; bag[hash] = data; return bag; })());
assert(used === true, '마커를 data URL로 되돌림');
assert(state.generatedOnly['d0-c1796000738790'].images.thumbMakerSaved.dataUrl === data, '초안 저장 썸네일이 복원됨');
assert(state.published['d0-c1796000738790'].content.images.thumbMakerSaved.dataUrl === data, '발행 본문 썸네일도 복원됨');
assert(state.syncFieldBase['generated:d0-c1796000738790'].images.thumbMakerSaved.dataUrl === data, '동기화 기준도 같은 사진이라 다시 올리지 않음');
assert(state.generatedOnly.other.images.dailyPhotos[1].dataUrl === '__OMITTED_BINARY__:' + otherHash, '없는 blob 마커는 그대로');
assert(state.syncDirty === dirtyBefore && state.syncOutbox.length === outboxBefore, '복원만으로 대기열·dirty가 생기지 않음');
assert(ctx.collectOmittedBinaryHashes_().indexOf(hash) < 0, '복원된 해시는 다시 받지 않음');
assert(ctx.collectOmittedBinaryHashes_().indexOf(otherHash) >= 0, '못 받은 해시만 남음');

state.syncFieldBase['generated:d0-c1796000738790'].images.thumbMakerSaved.dataUrl = mark;
state.generatedOnly['d0-c1796000738790'].images.thumbMakerSaved.dataUrl = other;
assert(ctx.alignSyncFieldBaseBinaries_() === false, '다른 사진은 마커를 덮어쓰지 않음');
assert(state.syncFieldBase['generated:d0-c1796000738790'].images.thumbMakerSaved.dataUrl === mark, '다른 사진이면 기준은 마커');
assert(state.generatedOnly['d0-c1796000738790'].images.thumbMakerSaved.dataUrl === other, '로컬의 다른 사진은 유지');
state.generatedOnly['d0-c1796000738790'].images.thumbMakerSaved.dataUrl = data;
assert(ctx.alignSyncFieldBaseBinaries_() === true, '해시가 같은 사진만 기준에 반영');
assert(state.syncFieldBase['generated:d0-c1796000738790'].images.thumbMakerSaved.dataUrl === data, '같은 해시면 기준이 data URL');

state.generatedOnly['d0-c1796000738790'].images.thumbMakerSaved.dataUrl = mark;
state.syncFieldBase['generated:d0-c1796000738790'].images.thumbMakerSaved.dataUrl = mark;
state.syncEntityRevisions = {};
state.syncDirty = false;
state.syncOutbox = [];
saves.length = 0;
renders = 0;
var absorbed = ctx.absorbSyncBlobRows_([
  { key: 'blob:' + hash, value: data, revision: 7, deleted: false },
  { key: 'blob:' + otherHash, value: other, revision: 8, deleted: true },
  { key: 'generated:nope', value: data, revision: 1, deleted: false }
]);
assert(absorbed === true, '받아 온 blob 행을 카드에 반영');
assert(state.syncEntityRevisions['blob:' + hash] === 7, 'blob revision을 기억해 재업로드를 막음');
assert(!Object.prototype.hasOwnProperty.call(state.syncEntityRevisions, 'blob:' + otherHash), '삭제된 blob revision은 막지 않음');
assert(state.generatedOnly['d0-c1796000738790'].images.thumbMakerSaved.dataUrl === data, 'absorb가 썸네일을 복원');
assert(saves.length === 1, '복원 결과를 한 번만 디스크에 씀');
assert(saves[0].skipMarkDirty === true && saves[0].skipGasPush === true && saves[0].skipEntityStamp === true && saves[0].skipDriveUpload === true, '복원 저장은 올리기·dirty를 켜지 않음');
assert(state.syncDirty === false && state.syncOutbox.length === 0, 'absorb 뒤에도 대기열이 비어 있음');
assert(renders === 2, '복원 후 화면을 다시 그림');
saves.length = 0;
ctx.absorbSyncBlobRows_([{ key: 'blob:' + hash, value: data, revision: 7, deleted: false }]);
assert(saves.length === 0, '같은 blob을 다시 받으면 저장하지 않음');

assert(ctx.resolveSyncDataUrl_(data) === data, 'data URL은 그대로');
assert(ctx.resolveSyncDataUrl_('https://cdn.example/a.jpg') === 'https://cdn.example/a.jpg', '절대 주소는 그대로');
assert(ctx.resolveSyncDataUrl_('__OMITTED_BINARY__:missing') === '', '없는 마커는 빈 주소');
assert(ctx.resolveSyncDataUrl_('thumb.jpg') === '', '상대 경로로 요청하지 않음');
assert(ctx.resolveSyncDataUrl_('javascript:alert(1)') === '', '스크립트 주소는 거절');
assert(ctx.syncDataUrlForRequest_('__OMITTED_BINARY__:missing') === '', '요청용 주소도 마커를 반환하지 않음');
assert(ctx.resolveSyncDataUrl_(mark) === data, '받아 둔 해시는 data URL로 해석');

var missingHtml = ctx.thumbMakerSavedBoxHtml_({ images: { thumbMakerSaved: { dataUrl: '__OMITTED_BINARY__:missing', fileName: 'a.jpg', savedAt: '2026-12-03T01:50:00.000Z' } } });
assert(missingHtml.indexOf('원본 사진을 불러오지 못했어요') >= 0, '미리보기는 실패 안내');
assert(missingHtml.indexOf('__OMITTED_BINARY__') < 0 && missingHtml.indexOf('<img') < 0, '미리보기는 마커를 src로 넣지 않음');
var okHtml = ctx.thumbMakerSavedBoxHtml_({ images: { thumbMakerSaved: { dataUrl: data, fileName: 'a.jpg' } } });
assert(okHtml.indexOf('src="' + data + '"') >= 0 && okHtml.indexOf('저장본 다시 받기') >= 0, '복원된 data URL은 미리보기·다운로드');

var downloadSrc = plannerSrc.slice(plannerSrc.indexOf('window.downloadSavedThumbMaker_'), plannerSrc.indexOf('window.copyThumbMakerPng_'));
assert(downloadSrc.indexOf('syncDataUrlForRequest_') >= 0 && downloadSrc.indexOf('syncDataUrlForRequest_') < downloadSrc.indexOf('fetch('), '다운로드는 해석된 주소만 fetch');
assert(downloadSrc.indexOf('원본 사진을 불러오지 못했어요') >= 0 || downloadSrc.indexOf('SYNC_BINARY_UNAVAILABLE_MSG_') >= 0, '다운로드 실패는 같은 안내');
assert(plannerSrc.indexOf('hasOwnProperty.call(state.syncEntityRevisions || {}, key)') >= 0, '이미 받은 blob은 대기열에 다시 넣지 않음');

var prefixes = supaSrc.match(/var prefixes = \[([^\]]+)\]/);
assert(prefixes && prefixes[1].indexOf('blob:') < 0, '전체·화면 읽기 접두에 blob: 이 없음');
assert(supaSrc.indexOf("like('key', 'blob:") < 0 && supaSrc.indexOf('like("key", "blob:') < 0, 'blob 전체를 like로 읽지 않음');
assert(supaSrc.indexOf('hydrateOmittedSyncBlobs_(client)') >= 0, '항목 적용 뒤에 빠진 blob만 읽음');
assert(supaSrc.indexOf('collectOmittedBinaryHashes_') >= 0 && supaSrc.indexOf('absorbSyncBlobRows_') >= 0, '참조된 해시만 모아 기존 복원으로 붙임');
assert(supaSrc.indexOf('plannerIsMemoryTightDevice_') >= 0 && supaSrc.indexOf('return 1') >= 0, '메모리가 빠듯하면 blob을 하나씩');
var finishAt = supaSrc.indexOf('function finishPull');
var finishBody = supaSrc.slice(finishAt, supaSrc.indexOf('function fieldPatchStorageKey'));
assert(finishBody.indexOf('hydrateOmittedSyncBlobs_(client)') > finishBody.indexOf('applySupabaseEntityRows_'), '복원은 항목 적용 다음');

var supaCtx = {
  console: console,
  setTimeout: function(){},
  localStorage: { getItem: function(){ return null; }, setItem: function(){} },
  window: {},
  document: { head: { appendChild: function(){} }, createElement: function(){ return {}; } },
  fetch: function(){ return Promise.reject(new Error('no network')); },
  PLANNER_SUPABASE_URL: '',
  PLANNER_SUPABASE_ANON_KEY: ''
};
vm.createContext(supaCtx);
vm.runInContext(supaSrc, supaCtx);
var chunks = supaCtx.PlannerSyncSupabase.blobKeyChunks(['a', 'b', 'c', 'a'], 2);
assert(JSON.stringify(chunks) === JSON.stringify([['blob:a', 'blob:b'], ['blob:c']]), 'blob 키를 묶고 중복을 뺌');
var one = supaCtx.PlannerSyncSupabase.blobKeyChunks(['h1', 'h2'], 1);
assert(one.length === 2 && one[0][0] === 'blob:h1' && one[1][0] === 'blob:h2', '한 번에 하나면 키도 하나');
var prefixed = supaCtx.PlannerSyncSupabase.blobKeyChunks(['blob:h1', 'h1'], 4);
assert(prefixed.length === 1 && prefixed[0].length === 1 && prefixed[0][0] === 'blob:h1', 'blob: 접두가 두 번 붙지 않음');

assert(indexSrc.indexOf('planner-sync-supabase.js?v=402') >= 0, 'supabase 스크립트 버전');
assert(indexSrc.indexOf('planner.js?v=492') >= 0, 'planner 스크립트 버전');
assert(supaSrc.indexOf('REVIEW_WEBHOOK_URL') < 0 && supaSrc.indexOf('REVIEW_WEBHOOK_KEY') < 0, '웹훅 비밀이 없음');

if(fail){
  console.error(fail + ' assertion(s) failed');
  process.exit(1);
}
console.log('planner-sync-blob-rehydrate-test: ok');
