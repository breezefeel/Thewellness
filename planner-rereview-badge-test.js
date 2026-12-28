/* node planner-rereview-badge-test.js — 재확인이 필요한 예약 카드는 달력·목록·칩에 재검토 필요 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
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

// 1) 공통 헬퍼: 재확인 케이스와 본문 수정 케이스를 같이 재검토 필요로 본다
assert(typeof R.plannerNeedsRereview === 'function', 'plannerNeedsRereview 헬퍼가 있다');
assert(R.plannerNeedsRereview({ scheduled: true, reviewStatus: 'scheduled' }) === true, '12/4처럼 예약 완료 저장값이면 재확인 필요');
assert(R.plannerNeedsRereview({ scheduled: true, reviewStatus: '' }) === true, '저장값이 비어 있고 예약만 있으면 재확인 필요');
assert(R.plannerNeedsRereview({ scheduled: true, reviewStatus: 'review' }) === true, '12/6처럼 예약 뒤 본문이 바뀌면 재확인 필요');
assert(R.plannerNeedsRereview({ scheduled: true, reviewStatus: 'reviewed' }) === false, '검토 완료로 재확인한 예약 카드는 그대로');
assert(R.plannerNeedsRereview({ scheduled: false, reviewStatus: 'scheduled' }) === false, '예약 시각이 없으면 재검토 필요로 바꾸지 않는다');
assert(R.plannerNeedsRereview({ scheduled: true, reviewStatus: 'reviewed', published: true }) === false, '발행된 글은 재검토 필요가 아니다');

assert(R.plannerResolveReviewState({ reviewStatus: 'scheduled', scheduled: true }) === 'rereview', '12/4 재확인 카드의 표시 상태는 재검토 필요');
assert(R.plannerResolveReviewState({ reviewStatus: '', scheduled: true }) === 'rereview', '저장값 없는 예약 카드도 재검토 필요');
assert(R.plannerResolveReviewState({ reviewStatus: 'review', scheduled: true }) === 'rereview', '12/6 본문 수정 카드도 재검토 필요');
assert(R.plannerResolveReviewState({ reviewStatus: 'reviewed', scheduled: true }) === 'scheduled', '재확인이 끝난 예약 카드는 예약 완료');
assert(R.plannerResolveReviewState({ reviewStatus: 'scheduled' }) === 'scheduled', '예약 시각 없이 저장값만 예약 완료면 예약 완료 그대로');
assert(R.plannerReviewStateLabel(R.plannerResolveReviewState({ reviewStatus: 'scheduled', scheduled: true })) === '재검수 필요', '재확인 카드 배지 문구는 재검수 필요');
assert(R.plannerStripReviewState({ planned: true, scheduled: true, reviewStatus: 'scheduled' }) === 'rereview', '2주 띠 배지도 재확인 카드를 재검토 필요로 본다');
assert(R.plannerStripReviewState({ planned: true, scheduled: true, reviewStatus: 'reviewed' }) === 'scheduled', '재확인이 끝난 카드의 띠는 예약 완료');

// 2) 버튼 문구: 재확인과 본문 수정을 구분한다
assert(R.plannerReviewActionLabel('rereview', false, 'scheduled') === '최종 검토 완료 (재확인)', '12/4 재확인 카드 버튼');
assert(R.plannerReviewActionLabel('rereview', false, '') === '최종 검토 완료 (재확인)', '저장값 없는 예약 카드 버튼도 재확인');
assert(R.plannerReviewActionLabel('scheduled', false, 'scheduled') === '최종 검토 완료 (재확인)', '예전 표시 상태가 예약 완료여도 같은 문구');
assert(R.plannerReviewActionLabel('rereview', false, 'review') === '최종 검토 완료', '본문이 바뀐 카드는 최종 검토 완료');
assert(R.plannerReviewActionLabel('rereview', true, 'scheduled') === '최종 검토 완료', '고치는 중이면 재확인 문구를 쓰지 않는다');
assert(R.plannerReviewActionLabel('reviewed', false, 'reviewed') === '최종 검토 완료', '예약 진행 중 카드 기본 문구');

// 3) 화면이 같은 헬퍼를 쓴다
assert(/plannerNeedsRereview\(card\)/.test(fs.readFileSync(path.join(dir, 'planner-sync-rules.js'), 'utf8')), '표시 상태는 plannerNeedsRereview를 따른다');
assert(/plannerReviewActionLabel/.test(grab('renderDraftReviewActionHTML_')) && /plannerReviewActionLabel/.test(grab('sheetReviewButtonHTML_')), '자세히·하단 버튼이 같은 문구 규칙을 쓴다');
assert(/plannerStripReviewState/.test(grab('collectOpsPlanByDay_')), '달력·목록 배지는 plannerStripReviewState를 쓴다');
assert(/plannerResolveReviewState/.test(grab('resolveDraftReviewState_')), '카드 칩은 plannerResolveReviewState를 쓴다');
assert(!/확인이 필요한 글입니다|본문을 다시 확인했다면|예약한 뒤 본문이 바뀌었습니다/.test(grab('paintSheetReviewBar_')), '카드 상세 상단 안내 줄을 두지 않는다');
assert(/plannerReviewActionLabel/.test(grab('sheetReviewButtonHTML_')), '하단 버튼이 재확인과 검수 완료를 나눈다');
assert(/다시 확인해 주세요/.test(grab('renderOpsReviewQueueHTML_')), '현황 목록 묶음이 재확인 카드도 담는다');
assert(/최종 검토 완료\(재확인\)를 아직 누르지 않은 글/.test(grab('renderOpsPlanStripHTML_')), '2주 띠 안내가 재확인 카드를 포함한다');
assert(!/한 번에|끝내기|페이스리프트|펴는|완치|진료|더웰니스|경락/.test(grab('paintSheetReviewBar_') + grab('renderOpsReviewQueueHTML_') + grab('renderOpsPlanStripHTML_') + grab('sheetReviewButtonHTML_')), '새 문구에 금지어 없음');

process.exit(fail ? 1 : 0);
