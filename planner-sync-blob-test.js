/* node planner-sync-blob-test.js
 * 동기화 마커(__OMITTED_BINARY__)가 상대 주소로 요청되지 않고,
 * 같은 해시면 다시 업로드되지 않는지 확인한다. 서버에는 쓰지 않는다. */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var plannerSrc = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var supaSrc = fs.readFileSync(path.join(dir, 'planner-sync-supabase.js'), 'utf8');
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
    else if(src[k] === '}'){
      depth--;
      if(!depth) return src.slice(i, k + 1);
    }
  }
  throw new Error('unclosed ' + name);
}
var names = [
  'syncStringHash_',
  'syncDataUrlTokenCache_',
  'syncBinaryFingerprintToken_',
  'isOmittedSyncBinary_',
  'resolveSyncDataUrl_',
  'syncDataUrlForUse_',
  'syncDataUrlMissingHtml_',
  'collectOmittedBinaryHashes_',
  'planReferencedBlobFetch_',
  'noteSyncBlobRows_',
  'syncBlobAlreadyOnServer_',
  'rehydrateSyncBlobs_',
  'canonicalizeForFingerprint_',
  'syncValueFingerprint_',
  'thumbMakerSavedBoxHtml_'
];
var ctx = {
  console: console,
  Map: Map,
  Object: Object,
  Array: Array,
  String: String,
  Math: Math,
  JSON: JSON,
  parseInt: parseInt,
  isNaN: isNaN,
  OMITTED_BINARY_MARK_: '__OMITTED_BINARY__:',
  SYNC_DATA_URL_MISSING_: '원본 사진을 불러오지 못했어요',
  _syncDataUrlTokenCache_: null,
  state: { generatedOnly: {}, published: {}, syncEntityRevisions: {}, _syncResolvedBlobs: {} },
  CATEGORIES: [],
  escapeHtml: function(s){ return String(s); },
  isThumbPhotoOnlyMode_: function(){ return false; }
};
vm.createContext(ctx);
vm.runInContext(names.map(function(name){ return grab(plannerSrc, name); }).join('\n'), ctx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-field-sync.js'), 'utf8'), ctx);

var dataUrl = 'data:image/jpeg;base64,' + new Array(900).join('A');
var otherUrl = 'data:image/jpeg;base64,' + new Array(900).join('B');
var marker = ctx.syncBinaryFingerprintToken_(dataUrl);
var hash = marker.slice('__OMITTED_BINARY__:'.length);

assert(marker.indexOf('__OMITTED_BINARY__:') === 0 && hash, 'long data URL becomes an omitted marker');
assert(ctx.resolveSyncDataUrl_(dataUrl) === dataUrl, 'a real data URL is unchanged');
assert(ctx.resolveSyncDataUrl_('https://cdn.example/a.jpg') === 'https://cdn.example/a.jpg', 'an absolute URL is unchanged');
assert(ctx.resolveSyncDataUrl_(marker) === '', 'an unresolved marker is not a URL');
assert(ctx.syncDataUrlForUse_(marker).missing === true && ctx.syncDataUrlForUse_(marker).url === '', 'unresolved marker is not fetched');
assert(ctx.resolveSyncDataUrl_(marker).indexOf('__OMITTED_BINARY__') < 0, 'resolve never returns the marker string');

ctx.state._syncResolvedBlobs[hash] = dataUrl;
assert(ctx.resolveSyncDataUrl_(marker) === dataUrl, 'a cached blob resolves the marker');
ctx.state._syncResolvedBlobs = {};

assert(ctx.syncValueFingerprint_({ dataUrl: dataUrl }) === ctx.syncValueFingerprint_({ dataUrl: marker }), 'rehydrated bytes match the server marker');
assert(ctx.syncValueFingerprint_({ dataUrl: dataUrl }) !== ctx.syncValueFingerprint_({ dataUrl: otherUrl }), 'a different photo does not match');

var card = { images: { thumbMakerSaved: { dataUrl: marker, fileName: 'a.jpg' }, gptVisuals: [{ prompt: '같은 프롬프트' }] } };
var local = { images: { thumbMakerSaved: { dataUrl: dataUrl, fileName: 'a.jpg' }, gptVisuals: [{ prompt: '같은 프롬프트' }] } };
var samePlan = ctx.PlannerFieldSync.planOutboxSend(card, local, 'generated:d0-c1796000738790', []);
assert(samePlan.mode === 'unchanged', 'restoring the saved photo does not queue another upload');

local.images.thumbMakerSaved.fileName = 'b.jpg';
var namePlan = ctx.PlannerFieldSync.planOutboxSend(card, local, 'generated:d0-c1796000738790', []);
assert(namePlan.mode === 'patch', 'a real filename edit is still sent');
assert(namePlan.fieldPatch.paths.indexOf('images.thumbMakerSaved.dataUrl') < 0, 'the patch does not include the data URL path');
assert(JSON.stringify(namePlan.fieldPatch.set).indexOf('data:image') < 0, 'the patch body does not contain the photo');

var replaced = { images: { thumbMakerSaved: { dataUrl: otherUrl, fileName: 'a.jpg' }, gptVisuals: [{ prompt: '같은 프롬프트' }] } };
var photoPlan = ctx.PlannerFieldSync.planOutboxSend(card, replaced, 'generated:d0-c1796000738790', []);
assert(photoPlan.mode === 'patch' && photoPlan.fieldPatch.paths.indexOf('images.thumbMakerSaved.dataUrl') >= 0, 'a new photo is still uploaded');

ctx.state.generatedOnly = { 'd0-c1796000738790': { images: { thumbMakerSaved: { dataUrl: marker, fileName: 'a.jpg' } } } };
ctx.state.published = {};
ctx.CATEGORIES = [{ drafts: [{ id: 'd0-c1796000738790', topic: marker }] }];
var hashes = ctx.collectOmittedBinaryHashes_();
assert(hashes.length === 1 && hashes[0] === hash, 'only the referenced hash is collected');
var plan = ctx.planReferencedBlobFetch_(hashes, { tight: false });
assert(plan.eagerPrefix === false && plan.batchSize === 8 && plan.keys[0] === 'blob:' + hash, 'desktop fetch is the blob key, not a prefix scan');
var tight = ctx.planReferencedBlobFetch_(['h1', 'h2', 'h3', 'h4', 'h5'], { tight: true });
assert(tight.eagerPrefix === false && tight.batchSize === 2 && tight.batches.length === 3 && tight.batches[0][0] === 'blob:h1', 'iPhone batches referenced hashes by two');

var noted = ctx.noteSyncBlobRows_([{ key: 'blob:' + hash, value: dataUrl, revision: 4, deleted: false }]);
assert(noted.blobs[hash] === dataUrl && ctx.state.syncEntityRevisions['blob:' + hash] === 4, 'fetched blob row records its revision');
assert(ctx.rehydrateSyncBlobs_(noted.blobs) === true, 'rehydrate replaces the marker');
assert(ctx.state.generatedOnly['d0-c1796000738790'].images.thumbMakerSaved.dataUrl === dataUrl, 'card data URL is restored');
assert(ctx.state._syncResolvedBlobs[hash] === dataUrl, 'resolved bytes stay available for display');
assert(ctx.collectOmittedBinaryHashes_().indexOf(hash) < 0, 'restored card has no remaining marker');
assert(ctx.syncBlobAlreadyOnServer_(hash) === true, 'the restored hash is not uploaded again');
assert(ctx.CATEGORIES[0].drafts[0].topic === dataUrl, 'a marker on a draft is restored too');

var missingHtml = ctx.thumbMakerSavedBoxHtml_({ images: { thumbMakerSaved: { dataUrl: '__OMITTED_BINARY__:missing:10', fileName: 'a.jpg' } } });
assert(missingHtml.indexOf('원본 사진을 불러오지 못했어요') > 0, 'preview shows the Korean fallback');
assert(missingHtml.indexOf('__OMITTED_BINARY__') < 0 && missingHtml.indexOf('<img') < 0, 'preview does not request the marker');
var shownHtml = ctx.thumbMakerSavedBoxHtml_({ images: { thumbMakerSaved: { dataUrl: dataUrl, fileName: 'a.jpg' } } });
assert(shownHtml.indexOf('<img') > 0 && shownHtml.indexOf(dataUrl) > 0, 'a real data URL is still previewed');

assert(supaSrc.indexOf("like('key', 'blob:") < 0 && supaSrc.indexOf('hydrateReferencedBlobs_') > 0, 'sync loads referenced blob rows after apply');
assert(supaSrc.indexOf('skipMarkDirty: true') > 0 && supaSrc.indexOf('skipGasPush: true') > 0 && supaSrc.indexOf('skipEntityStamp: true') > 0, 'rehydrate save does not push or mark dirty');

console.log(fail ? ('FAILED ' + fail) : 'ALL PASS');
process.exit(fail ? 1 : 0);
