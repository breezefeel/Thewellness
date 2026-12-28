/* node planner-thumb-state-test.js */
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
  'thumbStateSavedAtMs_',
  'thumbWorkspaceIsUsable_',
  'thumbCardStateIsUsable_',
  'pickThumbRestoreSource_',
  'thumbMakerEditsUnsaved_',
  'thumbCloseNeedsConfirm_',
  'settleThumbDirtyOnSheetSave_',
  'attachThumbMakerCardState_',
  'keepExplicitThumbSaveOnDiscard_'
];
var ctx = { console: console, Date: Date, JSON: JSON, Object: Object, Array: Array, String: String, parseInt: parseInt, isFinite: isFinite, Math: Math };
ctx.THUMB_CARD_STATE_MAX_CHARS = 8000;
vm.createContext(ctx);
vm.runInContext(names.map(grab).join('\n'), ctx);

var editor = {
  fields: {
    hero: '아침 첫걸음',
    tagline: '천천히',
    program: '리얼 무브먼트',
    body: '발바닥을 천천히',
    keywords: ['아침'],
    brandProgram: '리얼 무브먼트',
    accent: '첫걸음'
  },
  layoutOverride: 'sianA',
  programMode: 'topic',
  photoIndex: 1,
  sizeKey: '4x5',
  focusX: 0.62,
  focusY: 0.22,
  zoom: 1.24,
  typeScale: 1.16,
  heroOneLine: false,
  outFocus: true,
  enhance: true,
  fileName: '초안 참고 사진 2.jpg',
  bgDataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(4000)
};
var savedAt = Date.parse('2026-12-03T01:00:00.000Z');
var card = ctx.thumbMakerCardStateFromEditor_(editor, savedAt);
var cardJson = JSON.stringify(card);
assert(card.v === 1, 'card state version is 1');
assert(card.savedAt === '2026-12-03T01:00:00.000Z', 'card state keeps the save time');
assert(card.layoutOverride === 'sianA' && card.photoIndex === 1, 'layout and photo index are stored');
assert(card.focusX === 0.62 && card.focusY === 0.22 && card.zoom === 1.24 && card.typeScale === 1.16, 'focus, zoom, and type scale are stored');
assert(cardJson.indexOf('data:image') < 0 && cardJson.indexOf('bgDataUrl') < 0, 'card state JSON has no image payload');
assert(cardJson.length < ctx.THUMB_CARD_STATE_MAX_CHARS, 'card state stays under the sync JSON cap');
assert(ctx.thumbMakerEditFingerprint_(editor) === ctx.thumbMakerEditFingerprint_(card), 'saving the same edit does not look unsaved');
assert(ctx.thumbCardStateIsUsable_({ v: 1, fields: { hero: '선택 문구' } }, 1) === false, '선택 문구만 있는 상태는 편집 복원 기준으로 쓰지 않는다');
assert(ctx.thumbCardStateIsUsable_(card, 1) === true, '저장된 편집 상태는 복원할 수 있다');

var images = {
  thumbMakerSaved: {
    dataUrl: 'data:image/jpeg;base64,OLD',
    fileName: 'old.jpg',
    savedAt: '2026-11-01T00:00:00.000Z',
    fields: { hero: '옛', tagline: '', program: '', body: '' },
    sizeKey: '4x5',
    photoIndex: 0
  }
};
var beforeSaved = JSON.stringify(images.thumbMakerSaved);
ctx.attachThumbMakerCardState_(images, editor, savedAt);
assert(JSON.stringify(images.thumbMakerSaved) === beforeSaved, 'existing thumbMakerSaved is not rewritten');
assert(images.thumbMakerState && images.thumbMakerState.fields.hero === '아침 첫걸음', 'thumbMakerState is added beside the old JPEG');

var localNewer = { v: 2, savedAt: savedAt + 5000, programMode: 'topic', fields: { hero: '로컬' } };
var localOlder = { v: 2, savedAt: savedAt - 5000, programMode: 'topic', fields: { hero: '로컬' } };
assert(ctx.pickThumbRestoreSource_(localNewer, card, 1) === 'local', 'newer device workspace wins');
assert(ctx.pickThumbRestoreSource_(localOlder, card, 1) === 'card', 'older device workspace yields to the card');
assert(ctx.pickThumbRestoreSource_(null, card, 1) === 'card', 'missing workspace uses the card');
assert(ctx.pickThumbRestoreSource_(null, null, 1) === 'generated', 'no saved edit falls back to generated copy');

var dailyLocal = { v: 2, savedAt: savedAt + 9000, programMode: 'topic', fields: { hero: '본문' } };
var dailyCard = ctx.thumbMakerCardStateFromEditor_({
  fields: { hero: '', tagline: '', program: '', body: '' },
  programMode: 'photo',
  photoIndex: 2,
  focusX: 0.5,
  focusY: 0.68,
  zoom: 1.4,
  typeScale: 1,
  fileName: '일상 2.jpg'
}, savedAt);
assert(ctx.pickThumbRestoreSource_(dailyLocal, dailyCard, 6) === 'card', 'daily share ignores a non-photo workspace');
assert(dailyCard.programMode === 'photo' && dailyCard.sizeKey === '4x5' && dailyCard.outFocus === false, 'daily share state stays photo-only');
assert(ctx.thumbMakerEditsUnsaved_(dailyCard, dailyCard, 'generated', 6) === false, 'restored daily state is saved');

var dirty = JSON.parse(JSON.stringify(editor));
dirty.focusY = 0.85;
assert(ctx.thumbMakerEditsUnsaved_(dirty, card, ctx.thumbMakerEditFingerprint_(editor), 1) === true, 'moving the photo is unsaved');
assert(ctx.thumbMakerEditsUnsaved_(editor, null, ctx.thumbMakerEditFingerprint_(editor), 1) === false, 'an untouched editor is not unsaved');
dirty.fileName = 'data:image/jpeg;base64,ZZZZ';
var stripped = ctx.thumbMakerCardStateFromEditor_(dirty, savedAt);
assert(JSON.stringify(stripped).indexOf('data:image') < 0, 'a data URL pasted into a field is not stored');

var live = {
  blog: { draft: '고친 본문' },
  images: {
    thumbMakerSaved: { dataUrl: 'data:image/jpeg;base64,NEW', savedAt: '2026-12-03T01:00:00.000Z' },
    thumbMakerState: { v: 1, fields: { hero: '새' } },
    dailyPhotos: [{ photoIndex: 0, fileName: 'feed.jpg' }]
  }
};
var baseline = { blog: { draft: '옛 본문' }, images: { gptVisuals: [], mangoBrief: null } };
var kept = ctx.keepExplicitThumbSaveOnDiscard_(JSON.parse(JSON.stringify(baseline)), live);
assert(kept.blog.draft === '옛 본문', 'discard still restores the body');
assert(kept.images.thumbMakerSaved.dataUrl.indexOf('NEW') >= 0, 'discard keeps the thumbnail already saved to the card');
assert(kept.images.thumbMakerState.fields.hero === '새', 'discard keeps the saved edit state');
assert(kept.images.dailyPhotos[0].fileName === 'feed.jpg', 'discard keeps a saved daily photo');

assert(src.indexOf('>초안에 저장</button>') >= 0, 'image tab has 초안에 저장');
assert(src.indexOf('편집 중(저장 안 됨)') >= 0 && src.indexOf('카드에 저장됨') >= 0, 'status distinguishes unsaved edits from a card save');
assert(src.indexOf('카드에 저장된 썸네일은 바꾸지 않아요') >= 0, 'cloud button says it does not change the card thumbnail');
assert(src.indexOf('카드 썸네일은 바꾸지 않았어요') >= 0, 'cloud toast says the card thumbnail was not changed');
assert(src.indexOf('카드에도 저장') >= 0, 'download and copy say the card is saved too');
assert(src.indexOf("onclick=\"saveThumbMakerToDraft_(this)\"") >= 0, '초안에 저장 does not download a file');
var persistAt = src.indexOf('async function persistThumbMakerToDraft_');
var persistEnd = src.indexOf('window.saveThumbMakerToDraft_', persistAt);
var persistBody = src.slice(persistAt, persistEnd);
assert(persistBody.indexOf('attachThumbMakerCardState_') >= 0, 'draft save writes thumbMakerState');
assert(persistBody.indexOf('ensureDraftSyncKeysQueued_') >= 0, 'draft save still queues sync');
assert(persistBody.indexOf('warnThumbChangedAfterReserve_') >= 0, 'reserved cards still warn when the thumbnail changes');
assert(persistBody.indexOf('save({ skipDriveUpload: true, gasImmediate: false })') >= 0, 'draft save still calls save()');
var cloudAt = src.indexOf('window.uploadThumbMakerToCloud_');
var cloudEnd = src.indexOf('window.downloadThumbMakerPng_', cloudAt);
var cloudBody = src.slice(cloudAt, cloudEnd);
assert(cloudBody.indexOf('persistThumbMakerToDraft_') < 0, 'cloud save does not write the card thumbnail');
assert(src.indexOf("if(norm === 'reviewed' && thumbMakerEditsUnsavedForOpenDraft_(draftId))") >= 0, '검토 완료 warns and still continues only after confirm');
assert(src.indexOf('reviewActionEventIsDeliberate_') >= 0, '검토 완료 still requires a deliberate press');
assert(src.indexOf("confirmThumbUnsaved_('저장하지 않고 닫을까요?')") >= 0, 'closing warns when thumbnail edits are unsaved');
assert(src.indexOf('return thumbCloseNeedsConfirm_') >= 0, 'close and review use the thumbnail user-edit gate');
assert(src.indexOf('settleThumbDirtyOnSheetSave_(draftId)') >= 0, '저장 clears a spurious thumbnail warning');

var drifted = JSON.parse(JSON.stringify(editor));
drifted.draftId = 'd1';
drifted.fileName = '자동 복원.jpg';
drifted._thumbUserEdited = false;
assert(ctx.thumbCloseNeedsConfirm_(drifted, card, ctx.thumbMakerEditFingerprint_(editor), 1) === false, '복원만 된 썸네일은 닫기 경고를 내지 않는다');
drifted._thumbUserEdited = true;
assert(ctx.thumbCloseNeedsConfirm_(drifted, card, ctx.thumbMakerEditFingerprint_(editor), 1) === true, '실제로 고친 썸네일은 저장 없이 닫으면 경고한다');
var untouched = JSON.parse(JSON.stringify(editor));
untouched.draftId = 'd1';
untouched._thumbUserEdited = false;
assert(ctx.thumbCloseNeedsConfirm_(untouched, null, ctx.thumbMakerEditFingerprint_(editor), 1) === false, '썸네일을 열기만 한 카드는 경고하지 않는다');

ctx.paintThumbMakerSaveStatus_ = function(){};
ctx.currentThumbCardState_ = function(){ return card; };
ctx.st = JSON.parse(JSON.stringify(editor));
ctx.st.draftId = 'd-news';
ctx.st.fileName = '자동 복원.jpg';
ctx.st._thumbUserEdited = false;
ctx.st._thumbGeneratedFp = ctx.thumbMakerEditFingerprint_(editor);
ctx.ensureThumbMakerState_ = function(){ return ctx.st; };
ctx.thumbSaves = 0;
ctx.saveOpenThumbToDraftIfNeeded_ = function(){
  ctx.thumbSaves++;
  return Promise.resolve({ ok: true, saved: true });
};
ctx.settleThumbDirtyOnSheetSave_('d-news');
assert(ctx.thumbSaves === 0 && ctx.st._thumbUserEdited === false, '저장은 고치지 않은 썸네일 경고만 지우고 다시 쓰지 않는다');
ctx.st._thumbUserEdited = true;
ctx.st.fileName = '자동 복원.jpg';
ctx.thumbHasFinishedSavedJpeg_ = function(){ return false; };
ctx.settleThumbDirtyOnSheetSave_('d-news');
assert(ctx.thumbSaves === 1, '완성 JPEG가 없으면 저장은 실제로 고친 썸네일을 카드에 남긴다');
ctx.thumbSaves = 0;
ctx.st._thumbUserEdited = true;
ctx.thumbHasFinishedSavedJpeg_ = function(){ return true; };
ctx.toasts = [];
ctx.setAppToast = function(msg){ ctx.toasts.push(String(msg || '')); };
ctx.settleThumbDirtyOnSheetSave_('d-news');
assert(ctx.thumbSaves === 0 && ctx.st._thumbUserEdited === true, '완성 JPEG가 있으면 일반 저장은 썸네일을 덮어쓰지 않는다');
assert(ctx.toasts.length === 1 && ctx.toasts[0].indexOf('초안에 저장') >= 0, '완성 JPEG를 고친 채 저장하면 초안에 저장을 안내한다');

if(fail){
  console.log(fail + ' failed');
  process.exit(1);
}
console.log('thumb state tests passed');
