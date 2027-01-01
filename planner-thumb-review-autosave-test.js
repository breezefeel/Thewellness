/* node planner-thumb-review-autosave-test.js
 * 검토 완료·직접 올리기는 썸네일이 초안과 다를 때만 초안에 저장한 뒤 진행한다.
 * 같으면 다시 쓰지 않고, 저장이 실패하면 검토 완료로 바꾸지 않는다. */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var fail = 0;
function assert(cond, msg){
  if(!cond){
    fail++;
    console.log('FAIL', msg);
  } else {
    console.log('OK', msg);
  }
}
function grab(name){
  var token = 'function ' + name + '(';
  var i = src.indexOf(token);
  if(i < 0) throw new Error('missing ' + name);
  if(i >= 6 && src.slice(i - 6, i) === 'async ') i -= 6;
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
  'thumbStripBinaryText_',
  'thumbMakerFieldsSnapshot_',
  'thumbEditCore_',
  'thumbMakerEditFingerprint_',
  'thumbMakerCardStateFromEditor_',
  'thumbCardStateIsUsable_',
  'thumbMakerEditsUnsaved_',
  'thumbMakerPreviewComposed_',
  'thumbDraftNeedsSaveBeforeAction_',
  'thumbFinishedEditUnsaved_',
  'saveOpenThumbToDraftIfNeeded_',
  'onSheetMarkReviewed_',
  'onSheetDirectPublish_'
];
var ctx = {
  console: console,
  Date: Date,
  JSON: JSON,
  Object: Object,
  Array: Array,
  String: String,
  Promise: Promise,
  parseInt: parseInt,
  isFinite: isFinite,
  Math: Math,
  clearTimeout: clearTimeout,
  setTimeout: setTimeout
};
ctx.THUMB_CARD_STATE_MAX_CHARS = 8000;
vm.createContext(ctx);
vm.runInContext(names.map(grab).join('\n'), ctx);

function editorBase(){
  return {
    draftId: 'd1',
    catId: 1,
    programMode: 'topic',
    fields: {
      hero: '아침 첫걸음',
      tagline: '천천히',
      program: '리얼 무브먼트',
      body: '발바닥을 천천히',
      keywords: ['아침'],
      brandProgram: '리얼 무브먼트',
      accent: '첫걸음'
    },
    layoutOverride: 'auto',
    photoIndex: 0,
    sizeKey: '4x5',
    focusX: 0.5,
    focusY: 0.45,
    zoom: 1,
    typeScale: 1,
    heroOneLine: false,
    outFocus: false,
    enhance: false,
    fileName: '참고.jpg',
    bgDataUrl: 'data:image/jpeg;base64,abc',
    _thumbGeneratedFp: ''
  };
}

var savedAt = Date.parse('2026-12-08T01:00:00.000Z');
var matched = editorBase();
matched._thumbGeneratedFp = ctx.thumbMakerEditFingerprint_(matched);
var matchedCard = ctx.thumbMakerCardStateFromEditor_(matched, savedAt);
assert(ctx.thumbDraftNeedsSaveBeforeAction_(matched, matchedCard, matched._thumbGeneratedFp, 1, true) === false, '같은 편집값은 초안 썸네일을 다시 쓰지 않는다');

var moved = editorBase();
moved.focusY = 0.85;
moved._thumbUserEdited = true;
moved._thumbGeneratedFp = ctx.thumbMakerEditFingerprint_(editorBase());
assert(ctx.thumbDraftNeedsSaveBeforeAction_(moved, matchedCard, moved._thumbGeneratedFp, 1, true) === false, '완성 JPEG가 있으면 위치를 바꿔도 검토 완료가 다시 쓰지 않는다');
assert(ctx.thumbFinishedEditUnsaved_(moved, matchedCard, moved._thumbGeneratedFp, 1, true) === true, '완성 JPEG를 고친 뒤에는 저장되지 않은 편집으로 알린다');
var drifted = editorBase();
drifted.fields.hero = '기본 문구';
drifted._thumbUserEdited = false;
drifted._thumbGeneratedFp = ctx.thumbMakerEditFingerprint_(editorBase());
assert(ctx.thumbDraftNeedsSaveBeforeAction_(drifted, null, drifted._thumbGeneratedFp, 1, true) === false, '완성 JPEG가 있고 편집기를 고치지 않았으면 다시 쓰지 않는다');

var fresh = editorBase();
fresh._thumbGeneratedFp = ctx.thumbMakerEditFingerprint_(fresh);
assert(ctx.thumbDraftNeedsSaveBeforeAction_(fresh, null, fresh._thumbGeneratedFp, 1, false) === true, '초안에 썸네일이 없고 미리보기가 있으면 저장한다');
assert(ctx.thumbDraftNeedsSaveBeforeAction_(fresh, null, fresh._thumbGeneratedFp, 1, true) === false, '이미 저장된 JPEG가 있고 편집이 그대로면 다시 쓰지 않는다');
assert(ctx.thumbMakerPreviewComposed_({ draftId: 'd1', programMode: 'photo', fields: { hero: '', tagline: '', program: '', body: '' } }) === false, '사진 없는 일상 모드는 만든 썸네일이 아니다');
assert(ctx.thumbDraftNeedsSaveBeforeAction_({ draftId: 'd1', programMode: 'topic', fields: null }, null, '', 1, false) === false, '빈 편집기는 저장하지 않는다');

function boot(){
  var calls = [];
  var toasts = [];
  ctx.calls = calls;
  ctx.toasts = toasts;
  ctx.state = { selectedId: 'd1', selectedCatId: 1, activeTab: 'blog', showAdd: false };
  ctx.reviewActionPointerKey_ = 'd1|mark-reviewed';
  ctx.reviewActionEventIsDeliberate_ = function(){ return true; };
  ctx.persistOpenSheetEdits_ = function(){
    calls.push('text');
    return { ok: true, saved: false };
  };
  ctx.setAppToast = function(msg){ toasts.push(String(msg || '')); };
  ctx.setDraftReviewStatus_ = function(id, status){ calls.push('review:' + id + ':' + status); };
  ctx.onSheetPublishComplete = function(){ calls.push('publish'); };
  ctx.ensureThumbMakerState_ = function(){ return ctx.st; };
  ctx.currentThumbCardState_ = function(){ return ctx.card; };
  ctx.resolveThumbMakerContent_ = function(){ return ctx.content; };
  ctx.persistThumbMakerToDraft_ = function(copy, opts){
    calls.push('thumb:' + !!(opts && opts.allowOffscreen));
    if(ctx.failMode === 'false') return Promise.resolve(false);
    if(ctx.failMode === 'throw') return Promise.reject(new Error('디스크 오류'));
    ctx.card = ctx.thumbMakerCardStateFromEditor_(ctx.st, Date.now());
    ctx.content = { images: { thumbMakerSaved: { dataUrl: 'data:image/jpeg;base64,NEW' }, thumbMakerState: ctx.card } };
    return Promise.resolve(true);
  };
  ctx.failMode = '';
}

function ev(){
  return { preventDefault: function(){}, stopPropagation: function(){} };
}

boot();
ctx.st = moved;
ctx.card = matchedCard;
ctx.content = { images: { thumbMakerSaved: { dataUrl: 'data:image/jpeg;base64,OLD' }, thumbMakerState: matchedCard } };
ctx.confirmThumbUnsaved_ = function(){ ctx.calls.push('warn'); return true; };
ctx.onSheetMarkReviewed_(ev()).then(function(){
  assert(ctx.calls.indexOf('text') === 0, '검토 완료는 열린 탭 글을 먼저 저장한다');
  assert(ctx.calls.indexOf('thumb:true') < 0, '완성 JPEG가 있으면 검토 완료가 썸네일을 다시 쓰지 않는다');
  assert(ctx.calls.indexOf('review:d1:reviewed') >= 0, '알린 뒤에도 검토 완료는 진행할 수 있다');

  boot();
  ctx.st = editorBase();
  ctx.st._thumbGeneratedFp = ctx.thumbMakerEditFingerprint_(ctx.st);
  ctx.card = ctx.thumbMakerCardStateFromEditor_(ctx.st, savedAt);
  ctx.content = { images: { thumbMakerSaved: { dataUrl: 'data:image/jpeg;base64,OLD' }, thumbMakerState: ctx.card } };
  ctx.state.activeTab = 'insta';
  return ctx.onSheetMarkReviewed_(ev());
}).then(function(){
  assert(ctx.calls.indexOf('text') === 0 && ctx.calls.indexOf('thumb:true') < 0, '그대로인 썸네일은 초안에 다시 쓰지 않는다');
  assert(ctx.calls.indexOf('review:d1:reviewed') >= 0, '그대로여도 검토 완료는 진행한다');

  boot();
  ctx.st = editorBase();
  ctx.st._thumbGeneratedFp = ctx.thumbMakerEditFingerprint_(ctx.st);
  ctx.card = null;
  ctx.content = { images: {} };
  ctx.state.activeTab = 'news';
  return ctx.onSheetMarkReviewed_(ev());
}).then(function(){
  assert(ctx.calls.indexOf('thumb:true') >= 0 && ctx.calls.indexOf('review:d1:reviewed') > ctx.calls.indexOf('thumb:true'), '저장된 썸네일이 없고 미리보기만 있으면 저장 후 검토한다');

  boot();
  ctx.st = moved;
  ctx.card = matchedCard;
  ctx.content = { images: { thumbMakerState: matchedCard } };
  ctx.failMode = 'false';
  return ctx.onSheetMarkReviewed_(ev());
}).then(function(){
  assert(ctx.calls.indexOf('thumb:true') >= 0 && ctx.calls.indexOf('review:d1:reviewed') < 0, '초안 저장이 거절되면 검토 완료로 바꾸지 않는다');
  assert(ctx.toasts.length === 1 && ctx.toasts[0].indexOf('저장하지 못해서 최종 검토 완료로 바꾸지 않았어요.') === 0, '저장 실패 알림은 최종 검토 완료 문구를 쓴다');

  boot();
  ctx.st = moved;
  ctx.card = matchedCard;
  ctx.content = { images: { thumbMakerState: matchedCard } };
  ctx.failMode = 'throw';
  return ctx.onSheetMarkReviewed_(ev());
}).then(function(){
  assert(ctx.calls.indexOf('review:d1:reviewed') < 0, '초안 저장이 예외면 검토 완료로 바꾸지 않는다');
  assert(ctx.toasts.length === 1 && ctx.toasts[0].indexOf('디스크 오류') >= 0, '예외 메시지를 알림에 붙인다');

  boot();
  ctx.st = moved;
  ctx.card = matchedCard;
  ctx.content = { images: { thumbMakerState: matchedCard } };
  ctx.persistOpenSheetEdits_ = function(){
    ctx.calls.push('text');
    return { ok: false, message: '초안이 없어요.' };
  };
  return ctx.onSheetMarkReviewed_(ev());
}).then(function(){
  assert(ctx.calls.indexOf('thumb:true') < 0 && ctx.calls.indexOf('review:d1:reviewed') < 0, '글 저장이 실패하면 썸네일 저장과 검토 완료를 하지 않는다');

  boot();
  ctx.st = moved;
  ctx.card = matchedCard;
  ctx.content = { images: { thumbMakerState: matchedCard } };
  ctx.reviewActionEventIsDeliberate_ = function(){ return false; };
  return ctx.onSheetMarkReviewed_(ev());
}).then(function(){
  assert(ctx.calls.indexOf('text') === 0 && ctx.calls.indexOf('thumb:true') < 0 && ctx.calls.indexOf('review:d1:reviewed') < 0, '실수로 눌린 검토 완료는 썸네일을 저장하지 않는다');

  boot();
  ctx.st = moved;
  ctx.card = matchedCard;
  ctx.content = { images: { thumbMakerState: matchedCard } };
  ctx.failMode = 'false';
  return ctx.onSheetDirectPublish_();
}).then(function(){
  assert(ctx.calls.indexOf('thumb:true') >= 0 && ctx.calls.indexOf('publish') < 0, '직접 올리기도 썸네일 저장이 실패하면 멈춘다');
  assert(ctx.toasts.length === 1 && ctx.toasts[0].indexOf('저장하지 못해서 멈췄어요.') === 0, '직접 올리기 실패 알림은 기존 문구를 쓴다');

  boot();
  ctx.st = editorBase();
  ctx.st._thumbGeneratedFp = ctx.thumbMakerEditFingerprint_(ctx.st);
  ctx.card = ctx.thumbMakerCardStateFromEditor_(ctx.st, savedAt);
  ctx.content = { images: { thumbMakerSaved: { dataUrl: 'data:image/jpeg;base64,OLD' }, thumbMakerState: ctx.card } };
  return ctx.onSheetDirectPublish_();
}).then(function(){
  assert(ctx.calls.indexOf('thumb:true') < 0 && ctx.calls.indexOf('publish') >= 0, '직접 올리기는 썸네일이 그대로면 저장 없이 진행한다');

  var reviewFn = grab('onSheetMarkReviewed_');
  var publishFn = grab('onSheetDirectPublish_');
  assert(reviewFn.indexOf('saveOpenThumbToDraftIfNeeded_') >= 0 && publishFn.indexOf('saveOpenThumbToDraftIfNeeded_') >= 0, '검토 완료와 직접 올리기가 같은 썸네일 저장을 쓴다');
  assert(reviewFn.indexOf('setDraftReviewStatus_') > reviewFn.indexOf('await saveOpenThumbToDraftIfNeeded_'), '검토 완료 표시는 썸네일 저장 뒤다');
  assert(src.indexOf('persistThumbMakerToDraft_(copy, { allowOffscreen: true })') >= 0, '다른 탭에서도 초안에 저장과 같은 기록 함수를 쓴다');
  var sw = fs.readFileSync(path.join(dir, 'planner-sw.js'), 'utf8');
  assert(sw.indexOf("var PLANNER_CACHE = 'planner-static-v526'") >= 0, '정적 캐시 키를 올렸다');

  if(fail){
    console.log(fail + ' failed');
    process.exit(1);
  }
  console.log('thumb review autosave tests passed');
}).catch(function(err){
  console.log('FAIL', err && err.stack || err);
  process.exit(1);
});
