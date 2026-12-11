/* node planner-override-merge-test.js
 * 검수 요청이 override 의 step·series 를 지우거나 동기화 충돌 창을 띄우지 않는지. */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = __dirname;
var failed = 0;
function assert(cond, msg){
  if(cond) return;
  failed++;
  console.error('FAIL: ' + msg);
}
function grab(src, name){
  var token = 'function ' + name + '(';
  var i = src.indexOf(token);
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0;
  var j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}

var rulesCtx = { module: { exports: {} }, exports: {} };
vm.createContext(rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-banned-words.js'), 'utf8'), rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-sync-rules.js'), 'utf8'), rulesCtx);
var R = rulesCtx.PlannerSyncRules;
var fieldCtx = {};
vm.createContext(fieldCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-field-sync.js'), 'utf8'), fieldCtx);

var serverStep = { step: '2/7', series: '허리 시리즈', reviewDone: false, reviewedAt: '2026-12-01T01:00:00.000Z', updatedAt: '2026-12-01T01:00:00.000Z' };
var prepared = R.plannerPrepareOverrideWrite({
  base: serverStep,
  local: {},
  patch: { inspectDone: true },
  updatedAt: '2026-12-11T03:00:00.000Z'
});
assert(prepared.changed === true, '빈 로컬에 검수 요청을 얹으면 저장이 바뀐다');
assert(prepared.value.step === '2/7' && prepared.value.series === '허리 시리즈', '알고 있는 서버 step·series 를 유지');
assert(prepared.value.inspectDone === true, 'inspectDone true 가 함께 들어간다');
assert(prepared.value.reviewDone === false && prepared.value.reviewedAt === '2026-12-01T01:00:00.000Z', 'reviewDone·reviewedAt 도 유지');

var sameAgain = R.plannerPrepareOverrideWrite({
  base: serverStep,
  local: prepared.value,
  patch: { inspectDone: true },
  updatedAt: '2026-12-11T04:00:00.000Z'
});
assert(sameAgain.changed === false, '이미 반영된 검수 요청은 updatedAt 만 올리지 않는다');

var reportedIds = [
  'd0-c1796698902687',
  'd3-c1796699333597',
  'd1-c1796699703548',
  'd5-c1796700372364',
  'd2-c1796702446841',
  'd4-c1796702857190',
  'd1-c1796703214813'
];
reportedIds.forEach(function(id){
  var merged = R.plannerMergeOverrideConflict({
    local: { inspectDone: true, updatedAt: '2026-12-11T03:00:00.000Z' },
    server: { step: '4/7', series: '시리즈-' + id, updatedAt: '2026-12-01T00:00:00.000Z' },
    patchKeys: ['inspectDone'],
    updatedAt: '2026-12-11T03:01:00.000Z'
  });
  assert(merged.ok === true, id + ' 검수 요청은 충돌이 아니다');
  assert(merged.value.step === '4/7' && merged.value.series === '시리즈-' + id, id + ' 서버 step·series 유지');
  assert(merged.value.inspectDone === true, id + ' inspectDone true');
});

var otherDevice = R.plannerMergeOverrideConflict({
  base: { step: '1/7', series: '옛시리즈', updatedAt: '2026-12-01T00:00:00.000Z' },
  local: { step: '1/7', series: '옛시리즈', inspectDone: true, updatedAt: '2026-12-11T03:00:00.000Z' },
  server: { step: '3/7', series: '새시리즈', updatedAt: '2026-12-11T02:00:00.000Z' },
  patchKeys: ['inspectDone'],
  updatedAt: '2026-12-11T03:02:00.000Z'
});
assert(otherDevice.ok === true, '다른 기기가 step·series 를 먼저 고쳐도 검수 요청은 합친다');
assert(otherDevice.value.step === '3/7' && otherDevice.value.series === '새시리즈', '올라간 서버 step·series 를 남긴다');
assert(otherDevice.value.inspectDone === true, '로컬 inspectDone 도 남긴다');

var reloadedStale = R.plannerMergeOverrideConflict({
  local: { step: '1/7', series: '옛시리즈', inspectDone: true, reviewDone: true, updatedAt: '2026-12-11T03:00:00.000Z' },
  server: { step: '5/7', series: '원격시리즈', updatedAt: '2026-12-11T02:30:00.000Z' },
  patchKeys: ['inspectDone'],
  updatedAt: '2026-12-11T03:03:00.000Z'
});
assert(reloadedStale.ok === true, '기준 스냅샷이 없어도 이번 패치가 아닌 칸은 서버를 따른다');
assert(reloadedStale.value.step === '5/7' && reloadedStale.value.series === '원격시리즈', '구 step·series 로 서버를 덮지 않는다');
assert(reloadedStale.value.inspectDone === true && reloadedStale.value.reviewDone === true, '검수 요청과 로컬에만 있는 칸은 남긴다');

var sameField = R.plannerMergeOverrideConflict({
  base: { series: '가', updatedAt: '2026-12-01T00:00:00.000Z' },
  local: { series: '나', inspectDone: true },
  server: { series: '다' },
  patchKeys: ['series', 'inspectDone'],
  updatedAt: '2026-12-11T03:04:00.000Z'
});
assert(sameField.ok === false && sameField.conflicts.indexOf('series') >= 0, '같은 칸 series 를 양쪽이 고치면 선택 창에 남긴다');

var reviewed = R.plannerPrepareOverrideWrite({
  base: serverStep,
  local: { step: '2/7', series: '허리 시리즈', inspectDone: true },
  patch: { reviewStatus: 'reviewed' },
  updatedAt: '2026-12-11T05:00:00.000Z'
});
assert(reviewed.value.reviewStatus === 'reviewed' && reviewed.value.inspectDone === true && reviewed.value.step === '2/7', '검수 완료도 기존 칸을 유지');
var scheduled = R.plannerPrepareOverrideWrite({
  base: reviewed.value,
  local: reviewed.value,
  patch: { reviewStatus: 'scheduled' },
  updatedAt: '2026-12-11T06:00:00.000Z'
});
assert(scheduled.value.reviewStatus === 'scheduled' && scheduled.value.series === '허리 시리즈' && scheduled.value.inspectDone === true, '예약 완료도 기존 칸을 유지');

var newerPartial = R.plannerMergeOverrideRecords(
  { inspectDone: true, updatedAt: '2026-12-11T09:00:00.000Z' },
  { step: '1/7', series: '남김', updatedAt: '2026-12-01T00:00:00.000Z' }
);
assert(newerPartial.inspectDone === true && newerPartial.step === '1/7' && newerPartial.series === '남김', '더 최근인 검수 요청이 서버 step·series 를 통째로 지우지 않는다');

var plannerSrc = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var openSrc = grab(plannerSrc, 'openPlannerOutboxConflict_');
assert(openSrc.indexOf('settleDisjointOverrideConflicts_') >= 0 && openSrc.indexOf('settleDisjointOverrideConflicts_') < openSrc.indexOf('plannerSyncConflictPending_'), '충돌 창보다 먼저 override 칸을 합친다');
assert(grab(plannerSrc, 'stampDraftBrandOverride_').indexOf('plannerPrepareOverrideWrite') >= 0, '검수 요청 저장은 기존 override 를 읽어 패치한다');
assert(grab(plannerSrc, 'setSyncEntity_').indexOf("rememberSyncFieldBase_('override:'") >= 0, '서버 override 를 받으면 기준값과 리비전 경로에 남긴다');
assert(grab(plannerSrc, 'normalizeSyncOutbox_').indexOf('overridePatchKeys') >= 0, '대기열은 이번 패치 칸을 잃지 않는다');
assert(grab(plannerSrc, 'ensureDraftSyncKeysQueued_').indexOf("'override:' + draftId") >= 0, '카드 저장은 override 키도 올린다');

var state = {
  draftBrandOverrides: {},
  syncFieldBase: {},
  syncFieldBaseFromServer: {},
  syncEntityRevisions: {},
  syncOutbox: [],
  syncDirtyEntityKeys: {},
  syncDirty: false,
  _overridePatchKeys: {},
  _sessionUserEdit: false
};
var ctx = {
  state: state,
  console: console,
  Object: Object,
  Array: Array,
  String: String,
  Date: Date,
  parseInt: parseInt,
  JSON: JSON,
  PlannerSyncRules: R,
  PlannerFieldSync: fieldCtx.PlannerFieldSync,
  cloneSyncValue_: function(v){ return JSON.parse(JSON.stringify(v)); },
  findOutboxOp_: function(key){
    var ops = state.syncOutbox || [];
    for(var i = 0; i < ops.length; i++) if(ops[i] && ops[i].key === key) return ops[i];
    return null;
  },
  bumpOutboxOpVersion_: function(op){
    op.version = (parseInt(op.version, 10) || 1) + 1;
    op.mutationId = 'retry-' + op.version;
    return op;
  },
  makePlannerMutationId_: function(){ return 'made'; },
  rebuildDirtyStateFromOutbox_: function(){},
  _conflictAutoKeepCount_: {}
};
vm.createContext(ctx);
vm.runInContext([
  'noteOverridePatchKeys_',
  'stampDraftBrandOverride_',
  'assignOverridePatchKeys_',
  'settleDisjointOverrideConflicts_',
  'mergeDraftBrandOverrides_'
].map(function(name){ return grab(plannerSrc, name); }).join('\n'), ctx);

var loadedId = 'd0-c1796698902687';
state.syncFieldBase['override:' + loadedId] = {
  step: '1/7', series: '로드된시리즈', reviewDone: true, reviewedAt: '2026-12-02T00:00:00.000Z', updatedAt: '2026-12-02T00:00:00.000Z'
};
state.syncEntityRevisions['override:' + loadedId] = 1;
ctx.stampDraftBrandOverride_(loadedId, { inspectDone: true });
var loaded = state.draftBrandOverrides[loadedId];
assert(loaded.step === '1/7' && loaded.series === '로드된시리즈' && loaded.inspectDone === true, '로드된 override 에 검수 요청을 얹는다');
assert(loaded.reviewDone === true && loaded.reviewedAt === '2026-12-02T00:00:00.000Z', '로드된 기타 칸도 남는다');
assert(state.syncEntityRevisions['override:' + loadedId] === 1, '검수 요청이 서버 리비전을 0으로 만들지 않는다');
assert(state._overridePatchKeys[loadedId].indexOf('inspectDone') >= 0, '이번 변경 칸은 inspectDone 이다');

ctx.stampDraftBrandOverride_(loadedId, { reviewStatus: 'reviewed' });
assert(state.draftBrandOverrides[loadedId].reviewStatus === 'reviewed' && state.draftBrandOverrides[loadedId].step === '1/7' && state.draftBrandOverrides[loadedId].inspectDone === true, '검수 완료 버튼도 기존 override 를 유지');
ctx.stampDraftBrandOverride_(loadedId, { reviewStatus: 'scheduled' });
assert(state.draftBrandOverrides[loadedId].reviewStatus === 'scheduled' && state.draftBrandOverrides[loadedId].series === '로드된시리즈', '예약 완료 버튼도 기존 override 를 유지');
ctx.stampDraftBrandOverride_(loadedId, { editorFormatChecked: true });
assert(state.draftBrandOverrides[loadedId].editorFormatChecked === true && state.draftBrandOverrides[loadedId].inspectDone === true, '서식 확인도 기존 override 를 유지');

var missedId = 'd1-c1796699703548';
var missedKey = 'override:' + missedId;
state.syncOutbox = [{
  key: missedKey,
  value: { inspectDone: true, updatedAt: '2026-12-11T03:00:00.000Z' },
  baseEntityRevision: 0,
  overridePatchKeys: ['inspectDone'],
  mutationId: 'm1',
  version: 1,
  deleted: false
}];
state.draftBrandOverrides[missedId] = { inspectDone: true, updatedAt: '2026-12-11T03:00:00.000Z' };
state._overridePatchKeys[missedId] = ['inspectDone'];
var left = ctx.settleDisjointOverrideConflicts_([{
  key: missedKey,
  serverValue: { step: '2/7', series: '서버시리즈', updatedAt: '2026-12-01T00:00:00.000Z' },
  serverEntityRevision: 1,
  serverDeleted: false
}]);
assert(left.length === 0, 'step·series 와 inspectDone 이 다르면 충돌 창을 열지 않는다');
var missedOp = state.syncOutbox[0];
assert(missedOp.value.step === '2/7' && missedOp.value.series === '서버시리즈' && missedOp.value.inspectDone === true, '재시도 값에 양쪽 칸이 있다');
assert(missedOp.baseEntityRevision === 1, '재시도는 서버 리비전 1을 잇는다');
assert(missedOp.fieldPatch && missedOp.fieldPatch.paths.join(',') === 'inspectDone', '재시도 패치는 inspectDone 칸만 보낸다');
assert(state.draftBrandOverrides[missedId].step === '2/7' && state.draftBrandOverrides[missedId].inspectDone === true, '로컬 override 맵도 합친 값이다');

var racedId = 'd2-c1796702446841';
var racedKey = 'override:' + racedId;
state.syncFieldBase[racedKey] = { step: '1/7', series: '옛시리즈', updatedAt: '2026-12-01T00:00:00.000Z' };
state.syncOutbox = [{
  key: racedKey,
  value: { step: '1/7', series: '옛시리즈', inspectDone: true, updatedAt: '2026-12-11T03:00:00.000Z' },
  baseEntityRevision: 1,
  overridePatchKeys: ['inspectDone'],
  mutationId: 'm2',
  version: 1,
  deleted: false
}];
var racedLeft = ctx.settleDisjointOverrideConflicts_([{
  key: racedKey,
  serverValue: { step: '6/7', series: '먼저수정', reviewDone: true, updatedAt: '2026-12-11T02:00:00.000Z' },
  serverEntityRevision: 2,
  serverDeleted: false
}]);
assert(racedLeft.length === 0, '리비전이 올라간 다른 기기 수정도 충돌 창 없이 합친다');
assert(state.syncOutbox[0].baseEntityRevision === 2, '재시도 기준 리비전은 2');
assert(state.syncOutbox[0].value.step === '6/7' && state.syncOutbox[0].value.series === '먼저수정', '서버가 고친 step·series 유지');
assert(state.syncOutbox[0].value.inspectDone === true && state.syncOutbox[0].value.reviewDone === true, 'inspectDone 과 서버 reviewDone 이 함께 남는다');

state.syncOutbox = [{
  key: 'override:d3-c1796699333597',
  value: { series: '이 기기', inspectDone: true },
  baseEntityRevision: 1,
  overridePatchKeys: ['series'],
  mutationId: 'm3',
  version: 1,
  deleted: false
}];
state.syncFieldBase['override:d3-c1796699333597'] = { series: '처음', updatedAt: '2026-12-01T00:00:00.000Z' };
var ask = ctx.settleDisjointOverrideConflicts_([{
  key: 'override:d3-c1796699333597',
  serverValue: { series: '서버' },
  serverEntityRevision: 4,
  serverDeleted: false
}]);
assert(ask.length === 1 && ask[0].key === 'override:d3-c1796699333597', '같은 series 칸 충돌은 선택 창에 남긴다');
assert(state.syncOutbox[0].value.series === '이 기기', '같은 칸 충돌은 자동으로 덮지 않는다');

var mapMerged = ctx.mergeDraftBrandOverrides_({
  'd4-c1796702857190': { inspectDone: true, updatedAt: '2026-12-11T08:00:00.000Z' }
}, {
  'd4-c1796702857190': { step: '7/7', series: '맵', updatedAt: '2026-12-01T00:00:00.000Z' }
}, false);
assert(mapMerged['d4-c1796702857190'].step === '7/7' && mapMerged['d4-c1796702857190'].series === '맵' && mapMerged['d4-c1796702857190'].inspectDone === true, 'override 맵 병합도 칸을 지우지 않는다');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('override merge ok');
