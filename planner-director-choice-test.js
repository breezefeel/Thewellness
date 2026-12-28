/* node planner-director-choice-test.js — 체크리스트 기본 닫힘 · 검토 요청 선택 · 최종 검토 호환 */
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
  var i = src.indexOf('function ' + name + '(');
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0, j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}

var inspectHtml = grab('sheetInspectPanelHTML_');
assert(inspectHtml.indexOf('sheet-inspect-panel') >= 0, '체크리스트 패널이 있다');
assert(inspectHtml.indexOf(" open") < 0 && inspectHtml.indexOf("' open'") < 0, '체크리스트는 기본으로 닫혀 있다');
assert(inspectHtml.indexOf('<details class="sheet-inspect-panel"') >= 0, '체크리스트는 눌러서 펼친다');

var pending = {
  status: 'pending',
  items: [
    { id: 'thumb-photo', kind: 'photo', label: '썸네일 사진', target: 'thumb', candidates: [{ id: 'p1', url: 'https://example.com/a.jpg', label: '후보 1', fileName: 'a.jpg' }] },
    { id: 'thumb-copy', kind: 'text', label: '썸네일 문구', target: 'thumb-copy', allowCustom: true, candidates: [{ id: 't1', text: '임상에서 바로 쓰는 기준' }] }
  ]
};
assert(R.plannerDirectorChoicesPending(pending) === true, '고를 항목이 있으면 검토 요청');
assert(R.plannerStripReviewState({ planned: true, drafted: true, directorChoices: pending }) === 'choice', '선택 대기 카드는 검토 요청');
assert(R.plannerStripReviewState({ planned: true, drafted: true, hasVisual: true, inspectDone: true }) === 'review', '기존 검수 요청 카드는 최종 검토 상태로 남는다');
assert(R.plannerReviewStateLabel('review') === '최종 검토', '기존 review 화면 이름은 최종 검토');
assert(R.plannerReviewStateLabel('reviewed') === '예약 진행 중', 'reviewed 화면 이름은 예약 진행 중');
assert(R.plannerNormalizeReviewStatus('reviewed') === 'reviewed', '예약 승인 저장 값은 reviewed 그대로');
assert(R.plannerFooterShowsReview('choice', false, '') === false, '검토 요청 카드에는 최종 검토 버튼을 두지 않는다');
assert(R.plannerFooterShowsChoiceComplete('choice') === true, '검토 요청 하단은 선택 완료를 보여 준다');

var picked = R.plannerNormalizeDirectorChoices(pending);
picked.items[0].selectedId = 'p1';
picked.items[0].selectedUrl = 'https://example.com/a.jpg';
picked.items[0].selectedFileName = 'a.jpg';
picked.items[1].selectedId = 't1';
picked.items[1].selectedText = '임상에서 바로 쓰는 기준';
assert(R.plannerDirectorChoicesAllSelected(picked) === true, '사진과 문장을 모두 고르면 확정할 수 있다');
picked.status = 'done';
assert(R.plannerDirectorChoicesPending(picked) === false, '확정한 선택은 검토 요청이 아니다');
assert(R.plannerStripReviewState({ planned: true, drafted: true, directorChoices: picked }) === 'prep', '선택이 끝나면 준비 중');

var content = {
  insta: {},
  images: {
    thumbMakerSaved: { dataUrl: 'data:image/jpeg;base64,KEEP', fileName: 'done.jpg', fields: { hero: '기존 문구' } },
    thumbMakerState: { v: 1, fileName: 'source.jpg', fields: { hero: '기존 문구' } },
    gptVisuals: [{ role: 'problem', prompt: '표지 프롬프트' }]
  },
  blog: { explanation: '기존 원리 설명입니다.' }
};
R.plannerApplyDirectorChoiceToContent(content, picked.items[0]);
R.plannerApplyDirectorChoiceToContent(content, picked.items[1]);
assert(content.images.selectedThumb && content.images.selectedThumb.url === 'https://example.com/a.jpg' && content.images.selectedThumb.fileName === 'a.jpg', '고른 썸네일 원본은 selectedThumb에 남는다');
assert(content.images.thumbMakerSaved.dataUrl === 'data:image/jpeg;base64,KEEP' && content.images.thumbMakerSaved.fileName === 'done.jpg', '완성 썸네일은 고른 원본으로 덮어쓰지 않는다');
assert(content.images.thumbMakerState.fileName === 'source.jpg', '썸네일 편집 파일 이름은 그대로 둔다');
assert(R.plannerHasReviewVisual({ images: { selectedThumb: content.images.selectedThumb } }) === false, '고른 원본만으로는 검토용 썸네일이 아니다');
assert(content.images.thumbMakerState.fields.hero === '임상에서 바로 쓰는 기준' && content.images.selectedThumbCopy === '임상에서 바로 쓰는 기준', '썸네일 문구는 편집기가 읽는 fields.hero에 반영된다');
assert(content.images.thumbMakerSaved.fields.hero === '기존 문구' && content.images.thumbMakerSaved.dataUrl === 'data:image/jpeg;base64,KEEP', '썸네일 문구만으로 완성 이미지는 바꾸지 않는다');
var jpegOnly = { images: { thumbMakerSaved: { dataUrl: 'data:image/jpeg;base64,KEEP', fileName: 'outside.jpg', fields: { hero: '밖 문구' } } } };
R.plannerApplyDirectorChoiceToContent(jpegOnly, picked.items[1]);
assert(jpegOnly.images.selectedThumbCopy === '임상에서 바로 쓰는 기준' && !jpegOnly.images.thumbMakerState, '편집 상태가 없는 완성 썸네일 카드에는 가짜 thumbMakerState를 만들지 않는다');
assert(jpegOnly.images.thumbMakerSaved.fileName === 'outside.jpg' && jpegOnly.images.thumbMakerSaved.dataUrl === 'data:image/jpeg;base64,KEEP', '문구 선택은 밖에서 만든 완성 JPEG를 바꾸지 않는다');
assert(content.directorChoiceResults['thumb-photo'].value === 'https://example.com/a.jpg', '봇이 읽을 선택 결과가 남는다');
R.plannerApplyDirectorChoiceToContent(content, { id: 'body-photo', kind: 'photo', target: 'body', selectedUrl: 'https://example.com/body.jpg', selectedFileName: 'body.jpg' });
assert(content.images.selectedBody && content.images.selectedBody.url === 'https://example.com/body.jpg', '고른 본문 사진은 selectedBody에 남는다');
assert(content.images.gptVisuals.length === 1 && content.images.gptVisuals[0].prompt === '표지 프롬프트' && !content.images.gptVisuals[0].dataUrl, '본문 사진은 gptVisuals에 쓰지 않는다');
R.plannerApplyDirectorChoiceToContent(content, { id: 'loose-photo', kind: 'photo', selectedUrl: 'https://example.com/loose.jpg' });
assert(!content.images.selectedThumb || content.images.selectedThumb.url !== 'https://example.com/loose.jpg', 'target 없는 사진은 썸네일로 보지 않는다');
assert(content.directorChoiceResults['loose-photo'].value === 'https://example.com/loose.jpg', 'target 없는 사진은 선택 결과에만 남는다');
R.plannerApplyDirectorChoiceToContent(content, { id: 'observe', kind: 'text', label: '실전 관찰 문장', target: 'blog.observeSentence', selectedText: '앉을 때 골반을 먼저 봅니다.' });
assert(content.blog.observeSentence === '앉을 때 골반을 먼저 봅니다.' && content.blog.explanation === '기존 원리 설명입니다.', '관찰 문장은 별도 칸에 두고 본문을 덮어쓰지 않는다');
R.plannerApplyDirectorChoiceToContent(content, { id: 'observe-old', kind: 'text', target: 'blog.explanation', selectedText: '앉을 때 골반을 먼저 봅니다.' });
assert(content.blog.explanation.indexOf('기존 원리 설명입니다.') === 0 && content.blog.explanation.indexOf('앉을 때 골반을 먼저 봅니다.') > 0, '예전 explanation target은 본문 뒤에 덧붙인다');
assert(R.plannerPickStoredReviewStatus('', 0, 'reviewed', 10) === 'reviewed', 'override에만 있는 reviewed도 읽는다');
assert(R.plannerReviewStateLabel(R.plannerResolveReviewState({ reviewStatus: R.plannerPickStoredReviewStatus('', 0, 'reviewed', 10) })) === '예약 진행 중', 'override reviewed는 예약 진행 중으로 보인다');
var docs = fs.readFileSync(path.join(dir, 'docs/director-choices.md'), 'utf8');
assert(docs.indexOf('value.value.directorChoices') >= 0, '문서는 directorChoices 위치를 value.value로 적는다');
assert(docs.indexOf('blog.observeSentence') >= 0 && docs.indexOf('images.selectedThumb') >= 0 && docs.indexOf('images.selectedBody') >= 0, '문서는 선택 사진 칸을 적는다');
assert(docs.indexOf('images.thumbMakerState.fields.hero') >= 0 && docs.indexOf('원장님이 고른 것') >= 0, '문서는 편집기 문구 칸과 선택 요약을 적는다');
assert(docs.indexOf('카드 정보') >= 0 && docs.indexOf('배지') >= 0 && docs.indexOf('닫기') >= 0, '문서는 헤더 배지와 닫기로 선택 완료를 적는다');
assert(grab('normalizeImagesBlock').indexOf('selectedThumb') >= 0 && grab('normalizeBlogBlock').indexOf('observeSentence') >= 0, '정규화는 선택 사진과 관찰 문장을 남긴다');
assert(src.indexOf('id="sheet-choice-summary"') >= 0 && grab('sheetDirectorChoiceSummaryHTML_').indexOf('복사') >= 0, '선택이 끝나면 고른 값 요약이 보인다');
assert(grab('sheetDirectorChoiceSummaryHTML_').indexOf('selectedThumbPhoto_') >= 0 && grab('sheetDirectorChoiceSummaryHTML_').indexOf('고른 사진을 썸네일 배경으로') >= 0, '썸네일 배경 버튼은 고른 썸네일 사진이 있을 때만 그린다');
var indexHtml = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
assert(indexHtml.indexOf('id="sheet-choice-badges"') >= 0 && grab('sheetDirectorChoiceBadgesHTML_').indexOf('is-todo') >= 0 && grab('sheetDirectorChoiceBadgesHTML_').indexOf('is-saved') >= 0, '헤더에 선택 전·후 배지가 있다');
assert(grab('sheetDirectorChoicesHTML_').indexOf('_sheetChoiceOpenItem') >= 0 && grab('mountSheetDirectorChoices_').indexOf('paintSheetDirectorChoiceBadges_') >= 0, '선택 패널은 배지를 눌렀을 때만 연다');
assert(grab('closeSheet').indexOf('settleDirectorChoicesBeforeClose_') >= 0, '카드를 닫을 때 모두 고른 선택을 마친다');
var choiceCloseAt = src.indexOf('window.onSheetChoiceComplete_');
var choiceCloseFn = choiceCloseAt >= 0 ? src.slice(choiceCloseAt, src.indexOf('function choicesNotifyPayload_')) : '';
assert(grab('sheetChoiceCompleteButtonHTML_').indexOf('선택 완료') >= 0 && grab('sheetReviewButtonHTML_').indexOf('sheetChoiceCompleteButtonHTML_') >= 0 && choiceCloseFn.indexOf('confirmSheetDirectorChoices_') >= 0 && choiceCloseFn.indexOf('requestCloseSheet_') >= 0, '검토 요청 하단 선택 완료는 기존 저장 뒤 카드를 닫는다');
assert(grab('thumbSavedImageUrl_').indexOf('https') < 0, '완성 썸네일 주소는 https를 따로 허용하지 않는다');
assert(docs.indexOf('"target": "blog.explanation"') < 0, '문서 예시는 explanation을 덮어쓰는 target으로 쓰지 않는다');

var kept = R.plannerKeepDraftCardMeta({ id: 'd1', topic: '제목' }, { directorChoices: pending });
assert(kept.directorChoices && kept.directorChoices.items.length === 2, '카드 메타에 선택 항목이 남는다');

assert(grab('normalizeDraftRowForSync_').indexOf('directorChoices') >= 0, '선택 항목은 카드 행 필드');
assert(src.indexOf('id="sheet-choice-panel"') >= 0, '카드 창에 선택 패널이 있다');
assert(grab('mountSheetDirectorChoices_').indexOf("insertAdjacentHTML('afterbegin'") >= 0, '배지를 누르면 선택 항목이 맨 위에 열린다');
assert(css.indexOf('.sheet-choice-photo') >= 0 && css.indexOf('.ops-review-badge.is-choice') >= 0, '사진 후보와 검토 요청 배지 스타일');
assert(grab('sheetDirectorChoiceItemHTML_').indexOf('직접 고치기') >= 0, '문장은 직접 고칠 수 있다');
assert(src.indexOf('window.confirmSheetDirectorChoices_') >= 0 && src.indexOf('draft.inspectDone = false') >= 0, '선택을 마치면 검수를 다시 받는다');
assert(grab('mountSheetDirectorChoices_').indexOf('rehydrateDirectorChoicesIntoContent_') < 0, '카드를 열 때 고른 값을 다시 덮어쓰지 않는다');
assert(src.indexOf('function restoreMissingChoiceFields_') < 0 && grab('persistDraftContent_').indexOf('plannerApplyDirectorChoiceToContent') < 0, '저장할 때 고른 값을 다시 넣지 않는다');
assert(grab('applyDirectorChoiceItemOnce_').indexOf('appliedKey') >= 0 && grab('applyDirectorChoiceItemOnce_').indexOf('{ images: {} }') < 0, '선택은 한 번만 반영하고 빈 초안을 만들지 않는다');
assert(grab('loadedDraftContent_').indexOf('getDraftContent_') >= 0, '내용이 없으면 반영을 건너뛴다');
assert(grab('choicesNotifyPayload_').indexOf("base.event = 'choices_completed'") >= 0, '선택 완료 알림 이벤트는 choices_completed');
assert(grab('notifyChoicesCompletedAfterSave_').indexOf("event: 'choices_completed'") >= 0 && grab('notifyChoicesCompletedAfterSave_').indexOf('review_completed') < 0, '선택 완료 알림은 review_completed로 보내지 않는다');
assert(grab('notifyChoicesCompletedAfterSave_').indexOf('_plannerSafeMode') >= 0, '안전 모드에서는 선택 알림을 보내지 않는다');
var notifySrc = fs.readFileSync(path.join(dir, 'supabase/functions/review-notify/index.ts'), 'utf8');
assert(notifySrc.indexOf("eventName !== 'choices_completed'") >= 0 && notifySrc.indexOf('choicesDone') >= 0, '알림 함수는 choices_completed를 받는다');
assert(notifySrc.indexOf("event: eventName") >= 0 && notifySrc.indexOf("event: 'review_completed'") < 0, '알림 함수는 받은 이벤트 이름을 그대로 전달한다');
assert(docs.indexOf('choices_completed') >= 0 && docs.indexOf('다시 배포') >= 0, '문서는 선택 완료 알림과 재배포를 적는다');
var keptApply = R.plannerNormalizeDirectorChoices({ status: 'done', items: [{ id: 'thumb-copy', kind: 'text', target: 'thumb-copy', selectedText: '처음 문구', appliedKey: 'thumb-copy|||처음 문구|' }] });
assert(keptApply.items[0].appliedKey.indexOf('처음 문구') >= 0, '한 번 반영한 표시는 카드 선택 칸에 남는다');

var applyCtx = {
  state: { published: {}, generatedOnly: {} },
  PlannerSyncRules: R,
  findDraftByIdAnywhere_: function(){ return applyCtx.draft; },
  getDraftContent_: function(){ return applyCtx.content; },
  persistDraftContent_: function(id, content){ applyCtx.saved = content; applyCtx.stateSaved = true; },
  draft: { id: 'd1' },
  content: null,
  saved: null
};
vm.createContext(applyCtx);
['directorChoiceApplyKey_', 'loadedDraftContent_', 'applyDirectorChoiceItemOnce_'].forEach(function(name){
  vm.runInContext(grab(name), applyCtx);
});
var item = { id: 'thumb-copy', kind: 'text', target: 'thumb-copy', selectedText: '처음 문구' };
assert(applyCtx.applyDirectorChoiceItemOnce_(applyCtx.draft, item) === false && applyCtx.stateSaved !== true, '내용이 없으면 빈 초안을 만들지 않는다');
assert(!applyCtx.state.published.d1 && !applyCtx.state.generatedOnly.d1, '내용이 없을 때 published·generated를 비우지 않는다');
applyCtx.content = { images: { thumbMakerState: { v: 1, fields: { hero: '처음 문구' } } } };
assert(applyCtx.applyDirectorChoiceItemOnce_(applyCtx.draft, item) === true, '내용이 있으면 선택을 한 번 반영한다');
applyCtx.content.images.thumbMakerState.fields.hero = '나중에 고친 문구';
assert(applyCtx.applyDirectorChoiceItemOnce_(applyCtx.draft, item) === false, '같은 선택은 다시 반영하지 않는다');
assert(applyCtx.content.images.thumbMakerState.fields.hero === '나중에 고친 문구', '나중에 고친 썸네일 문구는 그대로 남는다');
item.selectedText = '새 회차 문구';
assert(applyCtx.applyDirectorChoiceItemOnce_(applyCtx.draft, item) === true && applyCtx.content.images.thumbMakerState.fields.hero === '새 회차 문구', '새 선택 회차는 한 번 반영한다');
assert(grab('setDraftReviewStatus_').indexOf("norm !== 'reviewed' && norm !== 'scheduled'") >= 0, '최종 승인은 기존 reviewed 저장을 유지한다');
assert(!/한 번에|끝내기|페이스리프트|펴는|완치|진료|더웰니스|경락/.test(grab('sheetDirectorChoicesHTML_') + grab('sheetInspectPanelHTML_')), '새 문구에 금지어 없음');

process.exit(fail ? 1 : 0);
