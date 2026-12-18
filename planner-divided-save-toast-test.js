/* node planner-divided-save-toast-test.js
 * 나눠 저장 안내: 같은 남은 건수는 반복하지 않고, 끝나면 완료·실패 문구로 바뀐다.
 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); }
  else console.log('OK', msg);
}
var ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'planner-sync-rules.js'), 'utf8'), ctx);
var R = ctx.PlannerSyncRules;

var first = R.plannerDividedSaveNotice({ stillQueued: 5, batchSize: 2, lastCount: null });
assert(first.action === 'show' && first.message === '나눠 저장 중이에요. 남은 5건…' && first.lastCount === 5, '처음 남은 건수는 안내한다');

var same = R.plannerDividedSaveNotice({ stillQueued: 2, batchSize: 1, lastCount: 2 });
assert(same.action === 'keep' && same.lastCount === 2 && !same.message, '같은 남은 2건은 다시 안내하지 않는다');

var held = R.plannerDividedSaveNotice({ stillQueued: 2, batchSize: 2, lastCount: 2 });
assert(held.action === 'hold' && held.lastCount === 2, '이번 묶음이 남은 건을 모두 담으면 지난 숫자를 지우지 않는다');

var again = R.plannerDividedSaveNotice({ stillQueued: 2, batchSize: 1, lastCount: held.lastCount });
assert(again.action === 'keep' && again.lastCount === 2, '숫자를 유지하면 다음 라운드도 남은 2건을 반복하지 않는다');

var shrunk = R.plannerDividedSaveNotice({ stillQueued: 1, batchSize: 0, lastCount: 2 });
assert(shrunk.action === 'show' && shrunk.message === '나눠 저장 중이에요. 남은 1건…', '남은 건수가 줄면 다시 안내한다');

var done = R.plannerDividedSaveSettle({ active: true, sendable: 0, held: 0, lastCount: 2 });
assert(done.action === 'complete' && done.message === '저장했어요.' && done.lastCount == null, '남은 변경이 없으면 저장했어요');

var stalled = R.plannerDividedSaveSettle({
  active: true,
  sendable: 2,
  held: 0,
  lastCount: 2,
  failMessage: '전송이 멈췄어요 (2건).'
});
assert(stalled.action === 'fail' && stalled.message === '전송이 멈췄어요 (2건).' && stalled.lastCount === 2, '실패해도 진행 중 문구를 끝내고 숫자는 유지한다');

var idle = R.plannerDividedSaveSettle({ active: false, sendable: 0, held: 0, lastCount: 2 });
assert(idle.action === 'idle' && idle.lastCount == null, '안내를 띄우지 않았으면 완료 토스트를 만들지 않는다');

var planner = fs.readFileSync(path.join(__dirname, 'planner.js'), 'utf8');
assert(planner.indexOf('plannerDividedSaveNotice') >= 0, '저장 루프가 나눠 저장 규칙을 쓴다');
assert(planner.indexOf('settleDividedSaveStatus_({ finishing: true })') >= 0, '전송이 끝나면 상태 줄을 완료나 실패로 정리한다');
assert(planner.indexOf('pauseDividedSaveToast_()') >= 0 && /stillQueued <= mutations\.length/.test(planner), '남은 건을 이번 묶음이 담을 때는 숫자를 비우지 않고 안내만 잠시 거둔다');
var loopAt = planner.indexOf('var stillQueued = eligibleOutbox.length;');
var loop = planner.slice(loopAt, loopAt + 1800);
assert(loop.indexOf('clearDividedSaveToast_()') < 0, '라운드 안에서는 남은 건수 기억을 지우지 않는다');

if(fail){
  console.error(fail + ' assertion(s) failed');
  process.exit(1);
}
console.log('planner-divided-save-toast-test: ok');
