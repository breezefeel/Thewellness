/* node planner-director-choice-badge-test.js — 헤더 선택 배지 · 서버 저장 뒤 색 변경 · 닫기로 선택 완료 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var css = fs.readFileSync(path.join(dir, 'planner.css'), 'utf8');
var index = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
var docs = fs.readFileSync(path.join(dir, 'docs/director-choices.md'), 'utf8');
var rulesCtx = { module: { exports: {} }, exports: {} };
vm.createContext(rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-banned-words.js'), 'utf8'), rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-sync-rules.js'), 'utf8'), rulesCtx);
var R = rulesCtx.PlannerSyncRules;
var fail = 0;
function assert(cond, msg){ if(!cond){ fail++; console.log('FAIL', msg); } else console.log('OK', msg); }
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

assert(index.indexOf('id="sheet-choice-badges"') >= 0, '카드 헤더에 선택 배지 칸이 있다');
assert(index.indexOf('id="sheet-choice-badges"') < index.indexOf('id="sheet-edit-info"'), '배지는 카드 정보 왼쪽에 있다');
assert(css.indexOf('.sheet-choice-badge.is-todo') >= 0 && css.indexOf('.sheet-choice-badge.is-saved') >= 0, '선택 전·후 배지 색이 다르다');
assert(css.indexOf('.sheet-choice-badge-check') >= 0, '저장된 배지에 체크 표시가 있다');
assert(css.indexOf('@media (max-width: 640px)') >= 0 && css.indexOf('.sheet-header.has-choice-badges .sheet-choice-badges { order: 1;') >= 0, '좁은 화면에서 배지가 있을 때만 제목 아래, 카드 정보·닫기와 같이 있다');
assert(css.indexOf('.sheet-header.has-choice-badges .sheet-title { flex: 1 1 100%;') >= 0 && !/(^|\n)\s*\.sheet-title \{[^}]*flex:\s*1 1 100%/.test(css), '배지 없는 카드 헤더는 두 줄로 바꾸지 않는다');
assert(css.indexOf('.sheet-choice-badge.is-saving') >= 0, '저장 중 배지 스타일이 있다');
assert(docs.indexOf('배지 색은 이 칸이 서버에 반영된 뒤에만') >= 0, '문서는 서버 반영 뒤에만 배지 색을 바꾼다고 적는다');
var pickSrc = src.slice(src.indexOf('window.pickSheetDirectorChoice_'), src.indexOf('window.previewSheetDirectorChoiceText_'));
var saveSrc = src.slice(src.indexOf('window.saveSheetDirectorChoiceText_'), src.indexOf('function applySheetDirectorChoiceCustomTextsLocal_'));
assert(pickSrc.indexOf('persistDirectorChoicesToServer_') >= 0, '고르면 서버 저장을 기다린다');
assert(saveSrc.indexOf('persistDirectorChoicesToServer_') >= 0, '직접 고친 문장도 서버 저장을 기다린다');
assert(grab('failDirectorChoiceSave_').indexOf('선택을 저장하지 못했습니다') >= 0, '저장 실패는 알리고 이전 상태로 되돌린다');
assert(grab('restoreDirectorChoiceContentFields_').indexOf('observeSentence') >= 0 && grab('restoreDirectorChoiceSave_').indexOf('loadedDraftContent_') >= 0, '저장 실패 되돌리기는 선택 칸만 이전 값으로 돌린다');
assert(src.indexOf('oninput="saveSheetDirectorChoiceText_') < 0, '직접 입력은 키마다 저장하지 않는다');
assert(grab('flushSheetDirectorChoiceCustomTexts_').indexOf('sheetChoiceCustomIsDirty_') >= 0, '직접 고치기 칸은 사용자가 입력한 경우에만 저장한다');
assert(src.slice(src.indexOf('window.toggleSheetDirectorChoiceBadge_'), src.indexOf('function sheetDirectorChoiceSummaryHTML_')).indexOf('flushSheetDirectorChoiceCustomTexts_') >= 0, '다른 배지나 접기를 누르면 입력한 문장을 먼저 저장한다');
assert(src.slice(src.indexOf('window.toggleSheetDirectorChoiceBadge_'), src.indexOf('function sheetDirectorChoiceSummaryHTML_')).indexOf('revealSheetChoicePanel_') >= 0, '배지를 눌러 열면 패널이 보이게 스크롤한다');
assert(grab('settleDirectorChoicesBeforeClose_').indexOf('confirmSheetDirectorChoices_') >= 0, '모두 고른 채 닫으면 선택 완료와 같다');
assert(grab('closeSheet').indexOf('sheetChoiceCloseNeedsWait_') >= 0 && grab('closeSheet').indexOf('state.selectedId !== closeDraftId') >= 0, '선택 없는 카드는 바로 닫고, 기다리는 사이 다른 카드는 닫지 않는다');
assert(grab('sheetDirectorChoicesHTML_').indexOf('선택 완료 · 준비 중으로') < 0, '선택 패널에 별도 완료 버튼을 두지 않는다');
assert(grab('sheetDirectorChoiceItemHTML_').indexOf('<h3>') < 0 && grab('sheetDirectorChoicesHTML_').indexOf('<h2>') >= 0, '패널 제목과 항목 제목이 같은 말로 두 번 나오지 않는다');
assert(grab('sheetChoiceHintHTML_').indexOf('모두 고르고 닫으면 팀 준비로 넘어갑니다') >= 0 && grab('sheetReviewButtonHTML_').indexOf('sheetChoiceHintHTML_') >= 0, '검토 요청 하단은 닫기 안내만 둔다');
var requestCloseSrc = src.slice(src.indexOf('window.requestCloseSheet_'), src.indexOf('function syncSheetLeaveThumbNote_'));
assert(requestCloseSrc.indexOf('settleSheetDirtyAfterDirectorChoices_') >= 0 && requestCloseSrc.indexOf('closeBag.items') >= 0, '선택 항목이 있는 카드에서만 닫기 전에 선택 변경을 정리한다');
assert(css.indexOf('.sheet-actions .sheet-choice-hint') >= 0 && css.indexOf('order: -1') >= 0, '좁은 화면에서는 하단 안내를 버튼 위 한 줄로 올린다');
assert(grab('resetSheetChoiceCustomDirty_').indexOf('_sheetChoiceCustomDirty = {}') >= 0 && grab('openDetail').indexOf('resetSheetChoiceCustomDirty_') >= 0 && grab('closeSheetUiOnly_').indexOf('resetSheetChoiceCustomDirty_') >= 0, '카드를 열고 닫을 때 직접 고치기 입력 표시를 비운다');
assert(grab('failDirectorChoiceSave_').indexOf('resetSheetChoiceCustomDirty_') >= 0, '저장 실패 때도 직접 고치기 입력 표시를 비운다');
assert(grab('sheetChoiceCustomDirtyKey_').indexOf('draftId') >= 0 && grab('sheetChoiceCloseNeedsWait_').indexOf('directorChoiceSaveBusy_') >= 0, '같은 항목 id라도 카드별로 구분하고, 저장 작업이 줄에 있으면 닫기를 기다린다');

var pending = {
  status: 'pending',
  items: [
    { id: 'thumb-photo', kind: 'photo', label: '썸네일 사진', target: 'thumb', candidates: [{ id: 'p1', url: 'https://example.com/a.jpg', label: '후보 1', fileName: 'a.jpg' }] },
    { id: 'body-photo', kind: 'photo', label: '본문 사진', target: 'body', candidates: [{ id: 'b1', url: 'https://example.com/b.jpg', label: '실습', fileName: 'b.jpg' }] },
    { id: 'thumb-copy', kind: 'text', label: '썸네일 문구', target: 'thumb-copy', allowCustom: true, candidates: [{ id: 't1', text: '임상에서 바로 쓰는 기준' }] },
    { id: 'observe', kind: 'text', label: '실전 관찰 문장', target: 'blog.observeSentence', allowCustom: true, candidates: [{ id: 'o1', text: '앉을 때 골반을 먼저 봅니다.' }] }
  ]
};

var labelCtx = { PlannerSyncRules: R };
vm.createContext(labelCtx);
vm.runInContext(grab('directorChoiceBadgeLabel_'), labelCtx);
assert(labelCtx.directorChoiceBadgeLabel_(pending.items[0]) === '썸네일', '썸네일 사진 배지는 썸네일');
assert(labelCtx.directorChoiceBadgeLabel_(pending.items[1]) === '사진', '본문 사진 배지는 사진');
assert(labelCtx.directorChoiceBadgeLabel_(pending.items[2]) === '문구', '썸네일 문구 배지는 문구');
assert(labelCtx.directorChoiceBadgeLabel_(pending.items[3]) === '문장', '관찰 문장 배지는 문장');

var badgeHost = { innerHTML: '', hidden: true };
var uiCtx = {
  PlannerSyncRules: R,
  state: { selectedId: 'd1', _sheetChoiceOpenItem: '', _directorChoiceConfirmedDraftId: '', _directorChoiceConfirmedBag: null },
  document: {
    getElementById: function(id){ return id === 'sheet-choice-badges' ? badgeHost : null; }
  },
  escapeHtml: function(s){ return String(s == null ? '' : s); },
  jsAttrString_: function(s){ return String(s == null ? '' : s); },
  findDraftByIdAnywhere_: function(){ return uiCtx.draft; },
  readDirectorChoices_: function(d){ return d && d.directorChoices; },
  selectedThumbPhoto_: function(){ return uiCtx.picked; },
  draft: { id: 'd1', directorChoices: pending },
  picked: null
};
vm.createContext(uiCtx);
[
  'directorChoiceBadgeLabel_', 'cloneDirectorChoicesBag_', 'directorChoiceItemSaved_', 'directorChoiceBadgeBag_',
  'rememberDirectorChoiceConfirmed_', 'sheetDirectorChoiceBadgesHTML_', 'paintSheetDirectorChoiceBadges_',
  'sheetDirectorChoiceItemHTML_', 'sheetDirectorChoiceSummaryHTML_', 'sheetDirectorChoicesHTML_'
].forEach(function(n){ vm.runInContext(grab(n), uiCtx); });

assert(uiCtx.sheetDirectorChoicesHTML_(uiCtx.draft) === '', '배지를 누르기 전에는 선택 패널을 그리지 않는다');
uiCtx.paintSheetDirectorChoiceBadges_();
assert(badgeHost.hidden === false && /is-todo/.test(badgeHost.innerHTML) && /썸네일/.test(badgeHost.innerHTML) && /사진/.test(badgeHost.innerHTML) && /문구/.test(badgeHost.innerHTML) && /문장/.test(badgeHost.innerHTML), '고를 항목이 있으면 활성 배지가 보인다');
assert(!/is-saved/.test(badgeHost.innerHTML), '아직 고르지 않으면 저장 배지가 아니다');

uiCtx.state._sheetChoiceOpenItem = 'thumb-photo';
var panel = uiCtx.sheetDirectorChoicesHTML_(uiCtx.draft);
assert(panel.indexOf('sheet-choice-panel') >= 0 && panel.indexOf('후보 1') >= 0 && panel.indexOf('본문 사진') < 0, '배지를 누르면 그 항목 후보만 연다');

uiCtx.rememberDirectorChoiceConfirmed_(uiCtx.draft, pending);
pending.items[0].selectedId = 'p1';
pending.items[0].selectedUrl = 'https://example.com/a.jpg';
uiCtx.paintSheetDirectorChoiceBadges_();
assert(/data-choice-badge="thumb-photo"[^>]*is-todo|is-todo[^>]*data-choice-badge="thumb-photo"/.test(badgeHost.innerHTML.replace(/\n/g, '')) || badgeHost.innerHTML.indexOf('sheet-choice-badge is-todo') >= 0, '서버 저장 전에는 배지 색을 바꾸지 않는다');
assert(badgeHost.innerHTML.indexOf('is-saved') < 0, '저장 확인 전에는 초록 배지가 없다');

var savedBag = R.plannerNormalizeDirectorChoices(pending);
uiCtx.rememberDirectorChoiceConfirmed_(uiCtx.draft, savedBag);
uiCtx.paintSheetDirectorChoiceBadges_();
assert(badgeHost.innerHTML.indexOf('is-saved') >= 0 && badgeHost.innerHTML.indexOf('✓') >= 0, '저장이 반영되면 해당 배지가 저장 색과 체크로 바뀐다');
assert((badgeHost.innerHTML.match(/is-todo/g) || []).length === 3, '아직 고르지 않은 배지는 활성 색으로 남는다');

var doneBag = R.plannerNormalizeDirectorChoices({
  status: 'done',
  items: pending.items.map(function(item){
    var copy = JSON.parse(JSON.stringify(item));
    if(copy.kind === 'photo'){ copy.selectedId = copy.candidates[0].id; copy.selectedUrl = copy.candidates[0].url; }
    else { copy.selectedId = copy.candidates[0].id; copy.selectedText = copy.candidates[0].text; }
    return copy;
  })
});
uiCtx.draft.directorChoices = doneBag;
uiCtx.rememberDirectorChoiceConfirmed_(uiCtx.draft, doneBag);
uiCtx.state._sheetChoiceOpenItem = '';
assert(uiCtx.sheetDirectorChoicesHTML_(uiCtx.draft) === '', '선택이 끝나도 배지를 누르기 전에는 요약을 펼치지 않는다');
uiCtx.paintSheetDirectorChoiceBadges_();
assert((badgeHost.innerHTML.match(/is-saved/g) || []).length === 4 && badgeHost.innerHTML.indexOf('is-todo') < 0, '선택이 끝난 뒤에도 배지는 저장 색으로 남는다');
uiCtx.state._sheetChoiceOpenItem = 'observe';
uiCtx.picked = { url: 'https://example.com/a.jpg', fileName: 'a.jpg' };
var summary = uiCtx.sheetDirectorChoicesHTML_(uiCtx.draft);
assert(summary.indexOf('원장님이 고른 것') >= 0 && summary.indexOf('앉을 때 골반을 먼저 봅니다.') >= 0 && summary.indexOf('복사') >= 0, '끝난 뒤 배지를 누르면 고른 값과 복사가 보인다');
assert(summary.indexOf('고른 사진을 썸네일 배경으로') >= 0, '썸네일 사진을 골랐으면 배경 버튼이 있다');

uiCtx.draft.directorChoices = null;
uiCtx.state._directorChoiceConfirmedBag = null;
uiCtx.state._directorChoiceConfirmedDraftId = '';
uiCtx.paintSheetDirectorChoiceBadges_();
assert(badgeHost.hidden === true && badgeHost.innerHTML === '', '고를 항목이 없으면 배지가 없다');

var pushCtx = {
  plannerSafeModeBlocksSync_: function(){ return !!pushCtx.safe; },
  reviewSaveStillQueued_: function(){ return !!pushCtx.queued; },
  safe: false,
  queued: false
};
vm.createContext(pushCtx);
vm.runInContext(grab('directorChoicePushSaved_'), pushCtx);
assert(pushCtx.directorChoicePushSaved_({ ok: true }, 'd1') === true, '서버 저장이 반영되면 성공');
assert(pushCtx.directorChoicePushSaved_({ ok: false }, 'd1') === false, '서버 저장 실패는 실패');
assert(pushCtx.directorChoicePushSaved_({ ok: false, skipped: true }, 'd1') === false, '모의 동기화가 건너뛰면 성공으로 보지 않는다');
assert(pushCtx.directorChoicePushSaved_({ ok: true, conflict: true }, 'd1') === false, '충돌이면 성공으로 보지 않는다');
pushCtx.queued = true;
assert(pushCtx.directorChoicePushSaved_({ ok: true }, 'd1') === false, '아직 대기열에 있으면 반영으로 보지 않는다');
pushCtx.queued = false;
pushCtx.safe = true;
assert(pushCtx.directorChoicePushSaved_({ ok: false, skipped: true, safeMode: true }, 'd1') === true, '동기화를 멈춘 확인 화면에서는 이 기기 저장을 반영으로 본다');
pushCtx.safe = false;

var restoreCtx = {};
vm.createContext(restoreCtx);
vm.runInContext(grab('restoreDirectorChoiceContentFields_'), restoreCtx);
var prevSnap = {
  blog: { draft: '처음 본문', observeSentence: '' },
  images: { selectedThumbCopy: '', thumbMakerState: { fields: { hero: '처음 문구' } } },
  directorChoiceResults: {}
};
var liveNow = {
  blog: { draft: '저장 중 고친 본문', observeSentence: '고른 문장' },
  images: { selectedThumbCopy: '고른 문구', thumbMakerState: { fields: { hero: '고른 문구' } } },
  directorChoiceResults: { observe: { value: '고른 문장' } }
};
var restored = restoreCtx.restoreDirectorChoiceContentFields_(prevSnap, liveNow, { kind: 'text', selectedText: '고른 문구' });
assert(restored.blog.draft === '저장 중 고친 본문', '저장 실패 되돌리기는 저장 중 고친 본문을 남긴다');
assert(!restored.blog.observeSentence && !restored.images.selectedThumbCopy, '저장 실패 되돌리기는 선택 칸만 이전으로 돌린다');
assert(restored.images.thumbMakerState.fields.hero === '처음 문구', '실패한 문구 선택이 편집기 문구를 바꿨으면 이전 문구로 돌린다');

var waitCtx = {
  PlannerSyncRules: R,
  state: { selectedId: 'd1', _directorChoiceSavingItem: '', _sheetChoiceCustomDirty: {} },
  findDraftByIdAnywhere_: function(){ return waitCtx.draft; },
  readDirectorChoices_: function(d){ return d && d.directorChoices; },
  draft: { id: 'd1', directorChoices: null }
};
vm.createContext(waitCtx);
vm.runInContext(grab('sheetChoiceCloseNeedsWait_'), waitCtx);
assert(waitCtx.sheetChoiceCloseNeedsWait_('d1') === false, '선택 항목이 없으면 닫기를 기다리지 않는다');
waitCtx.draft.directorChoices = { status: 'done', items: [{ id: 'observe', kind: 'text', selectedText: '문장' }] };
assert(waitCtx.sheetChoiceCloseNeedsWait_('d1') === false, '이미 끝난 선택은 닫기를 기다리지 않는다');
waitCtx.draft.directorChoices = { status: 'pending', items: [{ id: 'observe', kind: 'text', selectedText: '', candidates: [{ id: 'o1', text: '문장' }] }] };
assert(waitCtx.sheetChoiceCloseNeedsWait_('d1') === false, '일부만 고른 대기 카드는 저장 중이 아니면 바로 닫을 수 있다');
waitCtx.draft.directorChoices.items[0].selectedText = '문장';
assert(waitCtx.sheetChoiceCloseNeedsWait_('d1') === true, '모두 고른 대기 카드는 닫을 때 선택 완료를 기다린다');
waitCtx.draft.directorChoices.items[0].selectedText = '';
waitCtx.directorChoiceSaveBusy_ = function(){ return true; };
assert(waitCtx.sheetChoiceCloseNeedsWait_('d1') === true, '후보를 누른 뒤 저장 작업이 줄에 있으면 닫기를 기다린다');

var dirtyCtx = { state: { selectedId: 'd1', _sheetChoiceCustomDirty: {} } };
vm.createContext(dirtyCtx);
['sheetChoiceCustomDirtyKey_', 'markSheetChoiceCustomDirty_', 'clearSheetChoiceCustomDirty_', 'sheetChoiceCustomIsDirty_', 'resetSheetChoiceCustomDirty_'].forEach(function(n){
  vm.runInContext(grab(n), dirtyCtx);
});
dirtyCtx.markSheetChoiceCustomDirty_('observe', 'd1');
assert(dirtyCtx.sheetChoiceCustomIsDirty_('observe', 'd1') === true, '입력한 카드의 observe만 표시한다');
assert(dirtyCtx.sheetChoiceCustomIsDirty_('observe', 'd2') === false, '다른 카드의 같은 observe id는 더러워지지 않는다');
dirtyCtx.resetSheetChoiceCustomDirty_();
assert(dirtyCtx.sheetChoiceCustomIsDirty_('observe', 'd1') === false, '초기화하면 입력 표시가 비워진다');

var closeDraft = {
  id: 'd1',
  inspectDone: true,
  directorChoices: {
    status: 'pending',
    items: [{ id: 'observe', kind: 'text', label: '실전 관찰 문장', target: 'blog.observeSentence', selectedId: 'o1', selectedText: '앉을 때 골반을 먼저 봅니다.', candidates: [{ id: 'o1', text: '앉을 때 골반을 먼저 봅니다.' }] }]
  }
};
var closeCtx = {
  PlannerSyncRules: R,
  Promise: Promise,
  state: { selectedId: 'd1' },
  _directorChoiceSaveChain_: Promise.resolve(),
  findDraftByIdAnywhere_: function(){ return closeDraft; },
  readDirectorChoices_: function(d){ return d && d.directorChoices; },
  flushSheetDirectorChoiceCustomTexts_: function(){ closeCtx.flushed = true; return Promise.resolve(true); },
  confirmSheetDirectorChoices_: function(id){
    closeCtx.confirmed = id;
    closeDraft.directorChoices.status = 'done';
    closeDraft.directorChoices.completedAt = '2026-12-28T01:00:00.000Z';
    closeDraft.inspectDone = false;
    return true;
  },
  settleSheetDirtyAfterDirectorChoices_: function(){ closeCtx.settled = true; },
  flushed: false,
  confirmed: '',
  settled: false
};
vm.createContext(closeCtx);
vm.runInContext('var _directorChoiceSaveChain_ = Promise.resolve();', closeCtx);
vm.runInContext(grab('settleDirectorChoicesBeforeClose_'), closeCtx);
closeCtx.settleDirectorChoicesBeforeClose_('d1').then(function(ok){
  assert(ok === true && closeCtx.flushed && closeCtx.confirmed === 'd1' && closeCtx.settled, '모두 고른 채 닫으면 선택 완료와 같이 저장한다');
  assert(closeDraft.directorChoices.status === 'done' && closeDraft.inspectDone === false, '닫기 완료는 status done과 inspectDone false');

  closeDraft.directorChoices = {
    status: 'pending',
    items: [
      { id: 'observe', kind: 'text', selectedText: '앉을 때 골반을 먼저 봅니다.', candidates: [{ id: 'o1', text: '앉을 때 골반을 먼저 봅니다.' }] },
      { id: 'thumb-copy', kind: 'text', selectedText: '', candidates: [{ id: 't1', text: '문구' }] }
    ]
  };
  closeCtx.confirmed = '';
  return closeCtx.settleDirectorChoicesBeforeClose_('d1');
}).then(function(ok){
  assert(ok === false && closeCtx.confirmed === '' && closeDraft.directorChoices.status === 'pending', '일부만 고르고 닫으면 검토 요청에 남긴다');

  closeDraft.directorChoices.status = 'done';
  closeCtx.confirmed = '';
  return closeCtx.settleDirectorChoicesBeforeClose_('d1');
}).then(function(ok){
  assert(ok === false && closeCtx.confirmed === '', '이미 끝난 선택은 닫을 때 다시 완료하지 않는다');
  var confirmSrc = src.slice(src.indexOf('window.confirmSheetDirectorChoices_'), src.indexOf('function settleDirectorChoicesBeforeClose_'));
  assert(confirmSrc.indexOf("bag.status = 'done'") >= 0 && confirmSrc.indexOf('inspectDone = false') >= 0, '선택 완료는 기존처럼 done과 검수 대기로 돌린다');
  assert(grab('notifyChoicesCompletedAfterSave_').indexOf('_choicesNotifySent') >= 0, '완료 알림은 같은 회차에 한 번만 보낸다');
  assert(grab('applyDirectorChoiceItemOnce_').indexOf('appliedKey') >= 0, '고른 값은 한 번만 반영한다');
  assert(!/한 번에|끝내기|페이스리프트|펴는|완치|진료|더웰니스|경락/.test(grab('sheetDirectorChoicesHTML_') + grab('sheetDirectorChoiceBadgesHTML_')), '새 문구에 금지어 없음');
  process.exit(fail ? 1 : 0);
}).catch(function(err){
  console.log('FAIL', (err && err.message) || err);
  process.exit(1);
});
