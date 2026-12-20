/* node planner-channelplan-guard-test.js
 * 서버에 있는 카드를 이 기기가 본문 없이 가지고 있을 때 setChannelPlan_이 빈 카드를 만들지 않는지 확인한다.
 * planner.js에서 해당 함수만 잘라 가짜 state로 돌린다. 서버에는 쓰지 않는다.
 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var src = fs.readFileSync(path.join(__dirname, 'planner.js'), 'utf8');
function grab(name){
  var i = src.indexOf('function ' + name + '(');
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0, started = false;
  for(var j = i; j < src.length; j++){
    var c = src[j];
    if(c === '{'){ depth++; started = true; }
    else if(c === '}'){ depth--; if(started && depth === 0) return src.slice(i, j + 1); }
  }
  throw new Error('unterminated ' + name);
}
var code = [
  'publishedLocalLacksServerContent_',
  'publishedHasPendingContentWrite_',
  'rebasePublishedContentFromServer_',
  'withPublishedMetaOnlyWrite_',
  'setChannelPlan_',
  'publishedWouldBlankServer_'
].map(grab).join('\n');
var ctx = {
  console: console,
  CATEGORIES: [],
  paintReviewSurfaces_: function(){},
  getCatIdFromDraftId_: function(){ return 1; },
  saves: 0,
  cloneSyncValue_: function(v){ return JSON.parse(JSON.stringify(v)); },
  syncFieldBaseFromServer_: function(){ return false; }
};
ctx.save = function(){ ctx.saves++; };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'planner-field-sync.js'), 'utf8'), ctx);
vm.runInContext('var PlannerFieldSync = this.PlannerFieldSync;', ctx);
vm.runInContext(code, ctx);
var failed = 0;
function assert(c, m){ if(!c){ failed++; console.error('FAIL: ' + m); } }
function run(expr){ return vm.runInContext(expr, ctx); }

// 1) 서버에 카드가 있는데(revision 24) 이 기기에는 기록이 없다 → 만들지 않고 false
run("var state = { published: {}, syncEntityRevisions: { 'published:d1-a': 24 } };");
assert(run("setChannelPlan_('d1-a', 1, 'threads', '2026-12-04T10:30:00Z', 'pid')") === false, 'no local card + server card → false');
assert(run("state.published['d1-a']") === undefined, 'blank card must not be created');
assert(ctx.saves === 0, 'must not save');
// 2) 이 기기에 본문이 있는 카드 → 예약 정보만 합쳐서 저장하고 본문은 그대로
run("state.published['d1-a'] = { content: { threads: { body: '본문' } }, topic: 't' };");
assert(run("setChannelPlan_('d1-a', 1, 'threads', '2026-12-04T10:30:00Z', 'pid')") === true, 'local card with content → true');
assert(run("state.published['d1-a'].content.threads.body") === '본문', 'content kept');
assert(run("state.published['d1-a'].channelPlan.threads.postId") === 'pid', 'channelPlan merged');
// 3) 서버에 없는 새 카드(revision 없음) → 예전처럼 만든다
run("state.published = {}; state.syncEntityRevisions = {};");
assert(run("setChannelPlan_('d1-new', 1, 'threads', '2026-12-04T10:30:00Z', 'p2')") === true, 'brand-new card still works');
// 4) 본문 없는 로컬 카드 + 서버 카드 → 건드리지 않는다
run("state.published = { 'd1-b': { catId: 1 } }; state.syncEntityRevisions = { 'published:d1-b': 3 };");
assert(run("setChannelPlan_('d1-b', 1, 'threads', '2026-12-04T10:30:00Z', 'p3')") === false, 'local stub + server card → false');
assert(run("state.published['d1-b'].channelPlan") === undefined, 'stub untouched');
// 5) 올리기 대기열 가드
assert(run("publishedWouldBlankServer_('published:d1-b', { catId: 1, channelPlan: {} })") === true, 'outbox guard blocks stub');
assert(run("publishedWouldBlankServer_('published:d1-b', { content: { threads: { body: 'x' } } })") === false, 'outbox guard allows content');
if(failed){ console.error(failed + ' failed'); process.exit(1); }
console.log('planner-channelplan-guard-test: ok');
