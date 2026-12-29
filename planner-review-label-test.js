/* node planner-review-label-test.js — 화면 이름만 바꾸고 저장 값·웹훅은 그대로 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var supa = fs.readFileSync(path.join(dir, 'planner-sync-supabase.js'), 'utf8');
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

assert(R.plannerReviewStateLabel('prep') === '준비 중', '준비 중');
assert(R.plannerReviewStateLabel('choice') === '검토 요청', '선택 배지는 검토 요청');
assert(R.plannerReviewStateLabel('review') === '최종 검토', '검토 배지는 최종 검토');
assert(R.plannerReviewStateLabel('rereview') === '재검수 필요', '재검토 필요 배지는 재검수 필요');
assert(R.plannerReviewStateLabel('reviewed') === '예약 진행 중', '검토 완료 배지는 예약 진행 중');
assert(R.plannerReviewStateLabel('scheduled') === '예약 완료', '예약 완료');
assert(R.plannerReviewActionLabel('review', false, 'review') === '최종 검토 완료', '준규 버튼은 최종 검토 완료');
assert(R.plannerReviewActionLabel('prep', false, '') === '최종 검토 완료', '준비 중 문구 규칙은 최종 검토 완료를 유지한다');
assert(R.plannerFooterShowsReview('prep', false, '') === false && R.plannerListShowsReviewAction('prep') === false, '준비 중에는 최종 검토 완료 버튼을 그리지 않는다');
assert(R.plannerReviewActionLabel('rereview', false, 'scheduled') === '최종 검토 완료 (재확인)', '재확인 버튼');
assert(R.plannerReviewActionLabel('rereview', false, 'review') === '최종 검토 완료', '본문이 바뀐 재검수는 최종 검토 완료');

assert(R.plannerNormalizeReviewStatus('review') === 'review', '저장 코드 review');
assert(R.plannerNormalizeReviewStatus('reviewed') === 'reviewed', '저장 코드 reviewed');
assert(R.plannerNormalizeReviewStatus('scheduled') === 'scheduled', '저장 코드 scheduled');
assert(R.plannerNormalizeReviewStatus('검토') === 'review', '옛 검토 문구도 review로 읽음');
assert(R.plannerNormalizeReviewStatus('검토 완료') === 'reviewed', '옛 검토 완료 문구도 reviewed로 읽음');
assert(R.plannerNormalizeReviewStatus('검토완료') === 'reviewed', '붙인 옛 검토완료도 reviewed');
assert(R.plannerNormalizeReviewStatus('예약 완료') === 'scheduled', '옛 예약 완료 문구도 scheduled');
assert(R.plannerNormalizeReviewStatus('예약완료') === 'scheduled', '붙인 예약완료도 scheduled');
assert(R.plannerNormalizeReviewStatus('검수 요청') === '', '옛 화면 이름은 시트 값으로 저장되지 않음');
assert(R.plannerNormalizeReviewStatus('최종 검토') === '', '최종 검토 문구는 reviewStatus로 쓰지 않음');
assert(R.plannerNormalizeReviewStatus('검토 요청') === '', '검토 요청 문구는 reviewStatus로 쓰지 않음');
assert(R.plannerNormalizeReviewStatus('예약 진행 중') === '', '예약 진행 중 문구는 reviewStatus로 쓰지 않음');
assert(R.plannerNormalizeReviewStatus('검수 완료') === '', '새 검수 완료 문구는 reviewStatus로 쓰지 않음');
assert(R.plannerNormalizeReviewStatus('재검수 필요') === '', '재검수 필요는 저장 상태가 아님');
assert(R.plannerReviewNotifyPlan('review', 'reviewed').notify === true, 'reviewed로 바뀔 때만 알림');
assert(R.plannerReviewNotifyPlan('review', '검토 완료').notify === true, '옛 검토 완료 문구도 같은 알림 조건');
assert(R.plannerReviewNotifyPlan('reviewed', 'reviewed').notify === false, '같은 reviewed는 다시 알리지 않음');
assert(R.plannerReviewNotifyPlan('review', 'scheduled').notify === false, '예약 완료만으로는 알리지 않음');
assert(R.plannerReviewNotifyPlan('', '검수 완료').notify === false, '화면 이름 검수 완료는 알림을 켜지 않음');

var payloadFn = grab('reviewNotifyPayload_');
assert(payloadFn.indexOf("event: 'review_completed'") >= 0, '웹훅 이벤트 이름은 review_completed');
assert(payloadFn.indexOf('검수 완료') < 0 && payloadFn.indexOf('검수 요청') < 0, '웹훅 payload에 화면 이름이 없음');
var setFn = grab('setDraftReviewStatus_');
assert(setFn.indexOf('draft.reviewStatus = norm') >= 0, '버튼은 정규화된 코드를 저장');
assert(setFn.indexOf("norm !== 'reviewed' && norm !== 'scheduled'") >= 0, '저장은 reviewed·scheduled만');
assert(setFn.indexOf('notifyReviewCompletedAfterSave_') >= 0, 'reviewed로 바뀌면 기존 알림 함수를 부름');
assert(supa.indexOf("functions.invoke('review-notify'") >= 0, '알림은 review-notify 함수 호출');
assert(supa.indexOf('검수 완료') < 0 && supa.indexOf('검수 요청') < 0, 'supabase 클라이언트에 새 화면 이름이 없음');

var inspectFn = grab('inspectDoneButtonHTML_');
assert(inspectFn.indexOf('검수 마침됨') >= 0 && inspectFn.indexOf('검수 마침') >= 0 && inspectFn.indexOf('검수 마침 해제') >= 0, '검수이 버튼은 검수 마침·검수 마침됨·해제를 나눈다');
assert(inspectFn.indexOf('최종 검토 완료') < 0, '검수이 버튼 이름에 최종 검토 완료가 없음');
assert(grab('commitDraftInspectDone_').indexOf('draft.inspectDone = next') >= 0, '검수이 버튼은 inspectDone만 토글');
assert(grab('setDraftInspectDone_').indexOf('reviewStatus') < 0 && grab('commitDraftInspectDone_').indexOf('reviewStatus') < 0, '검수이 버튼은 reviewStatus를 쓰지 않음');
assert(grab('commitDraftInspectDone_').indexOf('mountSheetInspectPanel_') >= 0, '검수 마침 뒤 체크리스트 버튼을 다시 그린다');
assert(grab('setDraftInspectDone_').indexOf('검수 마침을 해제할까요?') >= 0, '검수 마침 해제는 확인을 받는다');
assert(grab('commitDraftInspectDone_').indexOf('saveFocusedReviewStatus_') >= 0 && grab('commitDraftInspectDone_').indexOf('saveFocusedDraftChange_') < 0, '검수 마침은 본문 키를 올리지 않는다');

var strip = grab('renderOpsPlanStripHTML_');
assert(strip.indexOf('준비 중은 팀원이 글을 준비하는 글') >= 0, '준비 중 설명');
assert(strip.indexOf('검토 요청은 원장님이 사진·문구를 고를 글') >= 0, '검토 요청 설명');
assert(strip.indexOf('최종 검토는 검수까지 끝나 원장님 결정을 기다리는 글') >= 0, '최종 검토 설명');
assert(strip.indexOf('예약 진행 중은 최종 검토가 끝나 발행 예약을 기다리는 글') >= 0, '예약 진행 중 설명');
assert(strip.indexOf('예약 완료는 그 날 확인할 글입니다') >= 0, '예약 완료 설명');
assert(strip.indexOf('재검수 필요') >= 0, '재검수 필요 설명');
var queue = grab('renderOpsReviewQueueHTML_');
assert(queue.indexOf('재검수 필요 · 다시 확인해 주세요') >= 0, '목록 필터 재검수 필요');
assert(queue.indexOf("'최종 검토'") >= 0, '목록 필터 최종 검토');
assert(queue.indexOf('검토 요청 · 고를 항목이 있습니다') >= 0, '목록 필터 검토 요청');
assert(queue.indexOf("'예약 진행 중'") >= 0, '목록 필터 예약 진행 중');
assert(queue.indexOf("'reviewed'") >= 0 && queue.indexOf('mark-reviewed') >= 0, '목록 버튼은 저장 코드 reviewed를 넘김');
assert(queue.indexOf('listMarkReviewedButtonHTML_') >= 0 && queue.indexOf("nextStatus === 'reviewed'") >= 0 && queue.indexOf('setDraftReviewStatus_') < 0, '목록 줄 버튼은 확인 함수로 간다');
var listBtn = grab('listMarkReviewedButtonHTML_');
assert(listBtn.indexOf('data-action="mark-reviewed"') >= 0 && listBtn.indexOf('data-review-surface="list"') >= 0, '목록 검수 버튼은 data-action으로 구분한다');
assert(listBtn.indexOf('requestListMarkReviewed_') >= 0 && listBtn.indexOf('setDraftReviewStatus_') < 0, '목록 버튼은 확인 없이 상태를 바꾸지 않는다');
var cardAct = grab('renderDraftReviewActionHTML_');
assert(cardAct.indexOf('listMarkReviewedButtonHTML_') >= 0 && cardAct.indexOf('stopPropagation') >= 0, '카드 목록 버튼은 카드 열기와 클릭이 겹치지 않는다');
var sheetBtn = grab('sheetReviewButtonHTML_');
assert(sheetBtn.indexOf('data-review-surface="sheet"') >= 0 && sheetBtn.indexOf('data-action=') < 0 && sheetBtn.indexOf('onSheetMarkReviewed_') >= 0, '카드 창 버튼은 목록 버튼과 속성이 다르다');
var openAt = src.indexOf('window.onTopicCardClick_ = function');
var openClick = src.slice(openAt, src.indexOf('function clearTopicDropHighlights_'));
assert(openAt >= 0 && openClick.indexOf('openDetail(') >= 0 && openClick.indexOf('setDraftReviewStatus_') < 0 && openClick.indexOf('[data-action]') >= 0, '제목·본문을 눌러 열 때는 상태를 바꾸지 않는다');
var hashOpen = grab('onPlannerHashChange_');
assert(hashOpen.indexOf('open\\/([^/]+)\\/(\\d+)') >= 0 && hashOpen.indexOf('openDetail(') >= 0, 'open 해시로 카드를 여는 경로는 그대로다');
assert(R.plannerReviewConfirmMessage('12/21', '거울 앞에서 내 자세 살펴보기') === '12/21 「거울 앞에서 내 자세 살펴보기」 카드를 최종 검토 완료로 바꿀까요? 완료하면 바로 예약이 진행됩니다.', '확인 문구');
assert(R.plannerReviewConfirmDateLabel(new Date(2026, 11, 21, 12).getTime()) === '12/21', '확인 날짜는 월/일');
assert(R.plannerReviewConfirmMessage('', '') === '「제목 없는 글」 카드를 최종 검토 완료로 바꿀까요? 완료하면 바로 예약이 진행됩니다.', '날짜·제목이 없어도 확인 문구');
var confirmFn = grab('requestListMarkReviewed_');
assert(confirmFn.indexOf('openReviewConfirmDialog_') >= 0 && confirmFn.indexOf('confirmed: true') >= 0 && confirmFn.indexOf('취소') < 0, '목록 검수는 확인 뒤에만 저장한다');
var dialogFn = grab('openReviewConfirmDialog_');
assert(dialogFn.indexOf('취소') >= 0 && dialogFn.indexOf('최종 검토 완료로 바꾸기') >= 0 && dialogFn.indexOf('data-review-confirm="cancel"') >= 0, '확인창 버튼');

process.exit(fail ? 1 : 0);
