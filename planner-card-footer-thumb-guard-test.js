/* node planner-card-footer-thumb-guard-test.js
 * 준비 중·검토 요청 하단, 검수 마침 표시, 완성 썸네일 보호 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var css = fs.readFileSync(path.join(dir, 'planner.css'), 'utf8');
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

assert(R.plannerFooterShowsChoiceComplete('choice') === true, '검토 요청은 선택 안내');
assert(R.plannerFooterShowsPrepWait('prep') === true, '준비 중은 검수 대기');
assert(R.plannerFooterShowsReview('review', false, 'review') === true, '최종 검토는 승인 버튼');
assert(R.plannerFooterShowsReview('rereview', false, 'review') === true, '재검수 필요는 승인 버튼');
assert(R.plannerFooterShowsReview('reviewed', false, 'reviewed') === false, '예약 진행 중은 고치지 않으면 버튼 없음');
assert(R.plannerFooterShowsReview('reviewed', true, 'reviewed') === true, '예약 진행 중을 고치면 다시 승인');
assert(R.plannerFooterShowsReview('scheduled', false, 'scheduled') === true, '예약 완료 재확인은 그대로');
assert(R.plannerListShowsReviewAction('review') && R.plannerListShowsReviewAction('rereview'), '목록 승인 버튼은 최종 검토·재검수 필요');
assert(!R.plannerListShowsReviewAction('prep') && !R.plannerListShowsReviewAction('choice'), '목록은 준비 중·검토 요청에 승인 버튼을 두지 않는다');

function footerFor(stateName, bag, extra){
  extra = extra || {};
  var ctx = {
    PlannerSyncRules: R,
    state: { selectedId: 'd1', selectedCatId: 1, activeTab: 'images', published: {}, _sheetUserEdited: false, _sheetDomDirty: false },
    escapeHtml: function(s){ return String(s); },
    findDraftByIdAnywhere_: function(id){ return { id: id, directorChoices: bag || null, inspectDone: !!extra.inspectDone }; },
    resolveDraftReviewState_: function(){ return stateName; },
    readStoredReviewStatus_: function(){ return ''; },
    readDirectorChoices_: function(d){ return d && d.directorChoices; },
    draftInspectDone_: function(d){ return !!(d && d.inspectDone); },
    draftHasReviewVisual_: function(){ return !!extra.visual; },
    getPublishKeyForTab_: function(t){ return t; },
    isExplicitTabPublished_: function(){ return false; },
    isDailyShareCategory: function(){ return false; }
  };
  vm.createContext(ctx);
  ['sheetUsesReviewFooter_', 'sheetSaveButtonHTML_', 'directorChoicesReadyForFooter_', 'sheetChoiceHintHTML_', 'sheetChoiceCompleteButtonHTML_', 'sheetPrepWaitHTML_', 'sheetReviewButtonHTML_', 'sheetFooterActionsHTML_', 'sheetActionsHTMLForTab_'].forEach(function(n){
    vm.runInContext(grab(n), ctx);
  });
  return ctx.sheetActionsHTMLForTab_('images');
}

var pendingBag = {
  status: 'pending',
  items: [{ id: 'thumb-photo', kind: 'photo', selectedId: '', candidates: [{ id: 'p1', url: 'https://example.com/a.jpg' }] }]
};
var choiceHtml = footerFor('choice', pendingBag);
assert(/모두 고르고 닫으면 팀 준비로 넘어갑니다/.test(choiceHtml) && !/선택 완료/.test(choiceHtml) && !/최종 검토 완료/.test(choiceHtml), '검토 요청 하단은 선택 완료 버튼 없이 닫기 안내만 둔다');
pendingBag.items[0].selectedId = 'p1';
pendingBag.items[0].selectedUrl = 'https://example.com/a.jpg';
var choiceReady = footerFor('choice', pendingBag);
assert(/모두 고르고 닫으면 팀 준비로 넘어갑니다/.test(choiceReady) && !/선택 완료/.test(choiceReady), '모두 골라도 하단은 닫기 안내만 둔다');
var prepHtml = footerFor('prep');
assert(/준비 중 · 검수 대기/.test(prepHtml) && !/최종 검토 완료/.test(prepHtml) && !/선택 완료/.test(prepHtml), '준비 중 하단은 검수 대기만');
var prepNoThumb = footerFor('prep', null, { inspectDone: true, visual: false });
assert(/준비 중 · 썸네일 없음/.test(prepNoThumb) && !/검수 대기/.test(prepNoThumb) && !/최종 검토 완료/.test(prepNoThumb), '검수만 끝나고 썸네일이 없으면 썸네일 없음을 보여 준다');
var reviewHtml = footerFor('review');
assert(/최종 검토 완료/.test(reviewHtml) && /mark-reviewed/.test(reviewHtml), '검수 마침 뒤 최종 검토에서만 승인 버튼');

var liveBag = {
  status: 'pending',
  items: [{ id: 'observe', kind: 'text', label: '실전 관찰 문장', target: 'blog.observeSentence', allowCustom: true, selectedText: '', candidates: [{ id: 'o1', text: '앉을 때 골반을 먼저 봅니다.' }] }]
};
var footEl = {
  html: '',
  attrs: {},
  querySelector: function(sel){
    if(sel === '.btn-pub, .btn-save-draft') return this.html.indexOf('btn-save-draft') >= 0 ? {} : null;
    if(sel === '.btn-save-draft:disabled, .btn-pub:disabled') return /btn-save-draft[^>]*disabled|btn-pub[^>]*disabled/.test(this.html) ? {} : null;
    if(sel === 'button:disabled') return /disabled/.test(this.html) ? {} : null;
    return null;
  },
  getAttribute: function(k){ return this.attrs[k] || ''; },
  setAttribute: function(k, v){ this.attrs[k] = v; }
};
var paintCtx = {
  PlannerSyncRules: R,
  state: { selectedId: 'd1', selectedCatId: 1, activeTab: 'blog', published: {}, _sheetUserEdited: false, _sheetDomDirty: false },
  document: {
    getElementById: function(id){
      if(id === 'sheet-actions') return footEl;
      if(id === 'detail-overlay') return { classList: { contains: function(){ return true; } } };
      return null;
    },
    querySelectorAll: function(){ return []; }
  },
  escapeHtml: function(s){ return String(s); },
  findDraftByIdAnywhere_: function(){ return { id: 'd1', directorChoices: liveBag }; },
  resolveDraftReviewState_: function(){ return 'choice'; },
  readStoredReviewStatus_: function(){ return ''; },
  readDirectorChoices_: function(){ return liveBag; },
  getPublishKeyForTab_: function(t){ return t; },
  isExplicitTabPublished_: function(){ return false; },
  isDailyShareCategory: function(){ return false; },
  setSheetActionsHtml_: function(html){ footEl.html = html; }
};
vm.createContext(paintCtx);
['sheetUsesReviewFooter_', 'sheetSaveButtonHTML_', 'directorChoicesReadyForFooter_', 'sheetChoiceHintHTML_', 'sheetChoiceCompleteButtonHTML_', 'sheetPrepWaitHTML_', 'sheetReviewButtonHTML_', 'sheetFooterActionsHTML_', 'sheetActionsHTMLForTab_', 'paintSheetFooter_'].forEach(function(n){
  vm.runInContext(grab(n), paintCtx);
});
footEl.html = paintCtx.sheetActionsHTMLForTab_('blog');
footEl.attrs['data-footer-html'] = footEl.html;
assert(/모두 고르고 닫으면 팀 준비로 넘어갑니다/.test(footEl.html) && !/선택 완료/.test(footEl.html), '처음에도 하단은 닫기 안내만 둔다');
liveBag.items[0].selectedText = '앉을 때 골반을 먼저 봅니다.';
paintCtx.paintSheetFooter_();
assert(/모두 고르고 닫으면 팀 준비로 넘어갑니다/.test(footEl.html) && !/선택 완료/.test(footEl.html), '문장을 골라도 하단은 닫기 안내만 둔다');

var closeAt = src.indexOf('window.onSheetChoiceComplete_');
var closeFn = closeAt >= 0 ? src.slice(closeAt, src.indexOf('function settleSheetDirtyAfterDirectorChoices_')) : '';
assert(closeFn.indexOf('settleSheetDirtyAfterDirectorChoices_') >= 0 && closeFn.indexOf('requestCloseSheet_') >= 0, '선택 완료 뒤 선택 저장분을 정리하고 닫기를 시도한다');
var confirmChoiceAt = src.indexOf('window.confirmSheetDirectorChoices_');
var confirmChoiceFn = confirmChoiceAt >= 0 ? src.slice(confirmChoiceAt, src.indexOf('window.onSheetChoiceComplete_')) : '';
assert(confirmChoiceFn.indexOf('applySheetDirectorChoiceCustomTextsLocal_') >= 0, '선택 완료는 직접 고친 문장을 먼저 읽는다');
assert(grab('sheetDirectorChoiceItemHTML_').indexOf('oninput="previewSheetDirectorChoiceText_(this)"') >= 0, '직접 고치기 입력 중에는 입력 표시만 켠다');
assert(grab('sheetDirectorChoiceItemHTML_').indexOf('onblur=') >= 0 && grab('sheetDirectorChoiceItemHTML_').indexOf('oninput="saveSheetDirectorChoiceText_') < 0, '직접 고치기는 입력마다 서버에 쓰지 않는다');
var saveChoiceSrc = src.slice(src.indexOf('window.saveSheetDirectorChoiceText_'), src.indexOf('function flushSheetDirectorChoiceCustomTexts_'));
assert(saveChoiceSrc.indexOf('next === String(item.selectedText') >= 0 && saveChoiceSrc.indexOf('return true;') >= 0, '같은 문장이면 저장과 다시 그리기를 건너뛴다');

var settleCtx = {
  state: {
    selectedId: 'd1',
    _sheetUserEdited: true,
    _sheetDomDirty: true,
    _sheetBaselineDraftId: 'd1',
    _sheetBaselineContent: { blog: { draft: '본문' } },
    _sheetPendingTitle: null
  },
  getDraftContent_: function(){ return settleCtx.live; },
  sheetWorkingContentClone_: function(){ return settleCtx.working; },
  draftContentFp_: function(c){ return JSON.stringify(c); },
  sheetPendingTitleChanged_: function(){ return !!settleCtx.state._sheetPendingTitle; },
  captureSheetBaseline_: function(){ settleCtx.captured = true; settleCtx.state._sheetUserEdited = false; settleCtx.state._sheetDomDirty = false; settleCtx.state._sheetPendingTitle = null; },
  live: { blog: { observeSentence: '고른 문장', draft: '본문' } },
  working: { blog: { observeSentence: '고른 문장', draft: '본문' } },
  captured: false
};
vm.createContext(settleCtx);
['sheetContentSansDirectorChoices_', 'sheetContentCompareKey_', 'sheetOnlyDirectorChoicesChangedSinceBaseline_', 'settleSheetDirtyAfterDirectorChoices_'].forEach(function(n){
  vm.runInContext(grab(n), settleCtx);
});
settleCtx.settleSheetDirtyAfterDirectorChoices_('d1');
assert(settleCtx.captured === true && settleCtx.state._sheetUserEdited === false, '선택만 반영된 카드는 닫을 때 미저장으로 보지 않는다');
settleCtx.captured = false;
settleCtx.state._sheetUserEdited = true;
settleCtx.live = { blog: { observeSentence: '고른 문장', draft: '고친 본문' } };
settleCtx.working = { blog: { observeSentence: '고른 문장', draft: '고친 본문' } };
settleCtx.settleSheetDirtyAfterDirectorChoices_('d1');
assert(settleCtx.captured === false && settleCtx.state._sheetUserEdited === true, '탭을 옮겨 본문이 이미 반영돼도 선택과 무관한 수정은 닫기 보호를 유지한다');
settleCtx.state._sheetPendingTitle = '고친 제목';
settleCtx.live = { blog: { observeSentence: '고른 문장', draft: '본문' } };
settleCtx.working = settleCtx.live;
settleCtx.settleSheetDirtyAfterDirectorChoices_('d1');
assert(settleCtx.captured === false && settleCtx.state._sheetPendingTitle === '고친 제목', '고친 제목은 선택 완료 뒤에도 지우지 않는다');

var listCtx = {
  PlannerSyncRules: R,
  resolveDraftReviewState_: function(){ return listCtx.stateName; },
  readStoredReviewStatus_: function(){ return ''; },
  listMarkReviewedButtonHTML_: function(id, label){ return '<button>' + label + '</button>'; },
  stateName: 'prep'
};
vm.createContext(listCtx);
vm.runInContext(grab('renderDraftReviewActionHTML_'), listCtx);
assert(listCtx.renderDraftReviewActionHTML_({ id: 'd1' }) === '', '준비 중 목록에는 최종 검토 완료가 없다');
listCtx.stateName = 'review';
assert(/최종 검토 완료/.test(listCtx.renderDraftReviewActionHTML_({ id: 'd1' })), '최종 검토 목록에는 승인 버튼이 있다');

var inspectCtx = {
  escapeHtml: function(s){ return String(s); },
  jsAttrString_: function(s){ return String(s); },
  draftInspectDone_: function(d){ return !!d.inspectDone; }
};
vm.createContext(inspectCtx);
vm.runInContext(grab('inspectDoneButtonHTML_'), inspectCtx);
var inspectOpen = inspectCtx.inspectDoneButtonHTML_({ id: 'd1', inspectDone: false });
var inspectDone = inspectCtx.inspectDoneButtonHTML_({ id: 'd1', inspectDone: true });
assert(/검수 마침</.test(inspectOpen) && !/검수 마침됨/.test(inspectOpen), '검수 전에는 검수 마침');
assert(/검수 마침됨/.test(inspectDone) && /검수 마침 해제/.test(inspectDone) && /data-inspect-action="clear"/.test(inspectDone), '검수 뒤에는 마침됨과 해제');

var summaryCtx = {
  escapeHtml: function(s){ return String(s); },
  jsAttrString_: function(s){ return String(s); },
  selectedThumbPhoto_: function(){ return summaryCtx.picked; },
  picked: null
};
vm.createContext(summaryCtx);
vm.runInContext(grab('sheetDirectorChoiceSummaryHTML_'), summaryCtx);
var bodyOnly = {
  status: 'done',
  items: [{ id: 'body-photo', kind: 'photo', label: '본문 사진', selectedUrl: 'https://example.com/body.jpg' }]
};
assert(summaryCtx.sheetDirectorChoiceSummaryHTML_({ id: 'd1' }, bodyOnly).indexOf('고른 사진을 썸네일 배경으로') < 0, '본문 사진만 골랐으면 썸네일 배경 버튼이 없다');
summaryCtx.picked = { url: 'https://example.com/a.jpg', fileName: 'a.jpg' };
var thumbPicked = {
  status: 'done',
  items: [{ id: 'thumb-photo', kind: 'photo', label: '썸네일 사진', selectedUrl: 'https://example.com/a.jpg' }]
};
assert(summaryCtx.sheetDirectorChoiceSummaryHTML_({ id: 'd1' }, thumbPicked).indexOf('고른 사진을 썸네일 배경으로') >= 0, '썸네일 사진을 골랐으면 배경 버튼이 있다');

assert(grab('persistThumbMakerToDraft_').indexOf('explicitSave') >= 0 && grab('persistThumbMakerToDraft_').indexOf('_thumbUserEdited') >= 0, '완성 JPEG는 편집기에서 고치거나 직접 저장할 때만 덮어쓴다');
assert(grab('thumbDraftNeedsSaveBeforeAction_').indexOf('if(hasSavedJpeg) return false;') >= 0, '완성 JPEG는 검토 완료가 자동으로 다시 쓰지 않는다');
assert(grab('thumbCloseNeedsConfirm_').indexOf('_thumbUserEdited') >= 0, '닫기 경고는 실제 편집 뒤에만');
assert(grab('applySelectedThumbCopyToEditor_').indexOf('markThumbUserEdited_') < 0, '선택 문구를 편집기에 넣는 것만으로는 썸네일 편집으로 보지 않는다');
assert(grab('markThumbUserEdited_').indexOf('_thumbRestoring') >= 0, '복원 중에는 썸네일 편집 표시를 켜지 않는다');
assert(grab('beginThumbWorkspaceRestore_').indexOf('_thumbRestoring = true') >= 0, '카드를 열 때 복원 중 표시를 켠다');
assert(grab('beginThumbWorkspaceRestore_').indexOf('clearRestoreFlag_') >= 0 && grab('beginThumbWorkspaceRestore_').indexOf('.catch(function(){') >= 0, '복원이 실패해도 복원 중 표시를 끈다');
assert(grab('thumbDraftNeedsSaveBeforeAction_').indexOf('if(hasSavedJpeg) return false;') >= 0, '완성 JPEG는 검토 완료·저장이 자동으로 다시 쓰지 않는다');
var wheelAt = src.indexOf('window.onThumbMakerWheel_');
var wheelFn = wheelAt >= 0 ? src.slice(wheelAt, src.indexOf('window.nudgeThumbZoom_') > wheelAt ? src.indexOf('window.nudgeThumbZoom_') : wheelAt + 400) : '';
assert(src.slice(wheelAt, wheelAt + 280).indexOf('thumbPreviewGestureLocked_') >= 0, '완성 썸네일이 있고 위치 조정이 꺼져 있으면 휠은 화면 스크롤로 둔다');
var pointerAt = src.indexOf('window.onThumbMakerPointerDown_');
assert(src.slice(pointerAt, pointerAt + 900).indexOf('scrollOnly: true') >= 0, '완성 썸네일이 있으면 미리보기 드래그는 사진을 옮기지 않는다');
assert(grab('syncThumbPreviewGestureMode_').indexOf("pan-y") >= 0, '완성 썸네일 미리보기는 세로 스크롤을 허용한다');
var pointerUpAt = src.indexOf('window.onThumbMakerPointerUp_');
var pointerUpFn = src.slice(pointerUpAt, src.indexOf('function updateThumbPhotoBadge_'));
assert(pointerUpFn.indexOf('pointercancel') >= 0 && pointerUpFn.indexOf('scrollOnly && (cancelled || moved)') >= 0, '스크롤만 하는 미리보기는 취소·이동 뒤 입력칸을 열지 않는다');
assert(src.indexOf('사진 위치 조정') >= 0 && src.indexOf('toggleThumbPhotoAdjust_') >= 0, '완성 썸네일 옆에 사진 위치 조정 버튼이 있다');
assert(grab('thumbPreviewGestureLocked_').indexOf('_thumbPhotoAdjust') >= 0, '위치 조정을 켜야 드래그와 휠이 사진을 움직인다');
var copyAt = src.indexOf('window.copyThumbMakerPng_');
var copyFn = src.slice(copyAt, src.indexOf('window.uploadThumbMakerToCloud_'));
var downAt = src.indexOf('window.downloadThumbMakerPng_');
var downFn = src.slice(downAt, src.indexOf('window.downloadAllDailyPhotos_'));
assert(copyFn.indexOf('thumbCopyDownloadPlan_') >= 0 && copyFn.indexOf('카드 썸네일은 바꾸지 않았어요') >= 0, '복사은 완성 썸네일을 함부로 다시 쓰지 않는다');
assert(copyFn.indexOf('thumbBlobToPng_') >= 0 && copyFn.indexOf("itemPayload['image/png']") >= 0, '완성 JPEG 복사는 클립보드에 넣기 전에 PNG로 바꾼다');
assert(downFn.indexOf('thumbBlobToPng_') < 0 && downFn.indexOf('finishedThumbSavedBlob_') >= 0, '저장하기는 완성 JPEG를 그대로 내려받는다');
assert(downFn.indexOf('thumbCopyDownloadPlan_') >= 0 && downFn.indexOf('초안에 저장') >= 0, '저장하기는 편집본을 카드에 바로 덮지 않고 초안에 저장을 안내한다');
assert(grab('thumbBlobToPng_').indexOf("toBlob") >= 0 && grab('thumbBlobToPng_').indexOf("'image/png'") >= 0 && grab('thumbBlobToPng_').indexOf('naturalWidth') >= 0, 'PNG 변환은 원본 크기로 캔버스에 그린다');
assert(src.slice(src.indexOf('window.downloadAllDailyPhotos_'), src.indexOf('function defaultTopicPhotoBranchForCat_')).indexOf('isThumbPhotoOnlyMode_') < 0, '일상 사진 일괄 저장은 그대로 둔다');
var pickChoiceAt = src.indexOf('window.pickSheetDirectorChoice_');
var saveChoiceAt = src.indexOf('window.saveSheetDirectorChoiceText_');
var pickChoiceFn = pickChoiceAt >= 0 ? src.slice(pickChoiceAt, saveChoiceAt) : '';
var saveChoiceFn = saveChoiceAt >= 0 ? src.slice(saveChoiceAt, src.indexOf('function flushSheetDirectorChoiceCustomTexts_')) : '';
assert(pickChoiceFn.indexOf('markThumbUserEdited_') < 0 && saveChoiceFn.indexOf('markThumbUserEdited_') < 0, '선택을 고르는 것만으로는 썸네일 편집 표시를 켜지 않는다');
assert(R.plannerHasReviewVisual({ cafe: { media: [{ path: 'poster.jpg' }] } }) === false, '카페 미디어만으로는 검토용 썸네일로 보지 않는다');
assert(R.plannerHasReviewVisual({ news: { naver: { body: '소식 본문' } } }) === false, '소식 글만으로는 검토용 썸네일이 아니다');
assert(R.plannerReviewReady({ inspectDone: true, news: { naver: { body: '소식 본문' } } }) === false, '검수만 끝난 글 카드는 최종 검토로 넘어가지 않는다');
assert(css.indexOf('.sheet-prep-wait') >= 0 && css.indexOf('.sheet-inspect-done-status') >= 0, '준비 중·검수 마침됨 스타일');
assert(css.indexOf('@media (max-width: 640px)') >= 0 && css.indexOf('.sheet-actions .sheet-prep-wait') >= 0, '좁은 화면에서도 하단 상태 칸을 둔다');
assert(!/한 번에|끝내기|페이스리프트|펴는|완치|진료|더웰니스|경락/.test(grab('sheetReviewButtonHTML_') + grab('inspectDoneButtonHTML_') + grab('sheetPrepWaitHTML_')), '새 문구에 금지어 없음');

var pngCtx = {
  Promise: Promise,
  Error: Error,
  URL: {
    createObjectURL: function(){ return 'blob:thumb-saved'; },
    revokeObjectURL: function(){ pngCtx.revoked = true; }
  },
  Image: function(){
    var img = this;
    Object.defineProperty(img, 'src', {
      set: function(){
        img.naturalWidth = 1080;
        img.naturalHeight = 1350;
        setTimeout(function(){ if(img.onload) img.onload(); }, 0);
      }
    });
  },
  document: {
    createElement: function(tag){
      if(tag !== 'canvas') throw new Error('canvas only');
      var canvas = { width: 0, height: 0 };
      canvas.getContext = function(){
        return {
          drawImage: function(img, x, y, w, h){
            pngCtx.drawn = { w: w, h: h, canvasW: canvas.width, canvasH: canvas.height };
          }
        };
      };
      canvas.toBlob = function(cb, mime){
        pngCtx.toBlobMime = mime;
        cb({ type: mime, size: 12 });
      };
      return canvas;
    }
  }
};
vm.createContext(pngCtx);
vm.runInContext(grab('thumbBlobToPng_'), pngCtx);
pngCtx.thumbBlobToPng_({ type: 'image/jpeg' }).then(function(png){
  assert(png && png.type === 'image/png', '완성 JPEG는 클립보드용 PNG blob으로 바뀐다');
  assert(pngCtx.toBlobMime === 'image/png', 'PNG 변환은 image/png로 toBlob 한다');
  assert(pngCtx.drawn && pngCtx.drawn.w === 1080 && pngCtx.drawn.h === 1350 && pngCtx.drawn.canvasW === 1080 && pngCtx.drawn.canvasH === 1350, 'PNG 변환은 저장된 원본 크기를 유지한다');
  process.exit(fail ? 1 : 0);
}).catch(function(err){
  console.log('FAIL', (err && err.message) || err);
  process.exit(1);
});
