/* node planner-review-reserve-stale-test.js
 * 12/21 도수 카드에서 난 검수 배지·published 덮어쓰기 재현.
 * 서버에는 쓰지 않는다. */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); }
  else console.log('OK', msg);
}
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

var rulesCtx = { module: { exports: {} }, exports: {} };
vm.createContext(rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-banned-words.js'), 'utf8'), rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-sync-rules.js'), 'utf8'), rulesCtx);
var R = rulesCtx.PlannerSyncRules;
var fieldCtx = {};
vm.createContext(fieldCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-field-sync.js'), 'utf8'), fieldCtx);
var F = fieldCtx.PlannerFieldSync;

var CARD = 'd0-c1797210908649';
var draftReviewedAt = Date.parse('2026-12-20T13:10:29.000Z');
var overrideOldAt = Date.parse('2026-12-14T01:15:08.649Z');

// 1) 카드 행은 검수 완료, override 에는 옛 검수 요청이 남은 12/21 카드
assert(R.plannerPickStoredReviewStatus('reviewed', draftReviewedAt, 'review', overrideOldAt) === 'reviewed',
  '12/21처럼 카드 행이 검수 완료면 override의 옛 review에 가려지지 않는다');
assert(R.plannerResolveReviewState({
  reviewStatus: R.plannerPickStoredReviewStatus('reviewed', draftReviewedAt, 'review', overrideOldAt),
  scheduled: false
}) === 'reviewed', '검수 완료 직후 배지는 검수 완료');
assert(R.plannerResolveReviewState({
  reviewStatus: R.plannerPickStoredReviewStatus('reviewed', draftReviewedAt, 'review', overrideOldAt),
  scheduled: true
}) === 'scheduled', '검수 완료 뒤 직접 예약한 시간을 넣으면 예약 완료');
assert(R.plannerResolveReviewState({
  reviewStatus: R.plannerPickStoredReviewStatus('review', draftReviewedAt, 'review', overrideOldAt),
  scheduled: true
}) === 'rereview', '본문이 바뀌어 검토로 풀린 예약 카드는 재검수 필요');
assert(R.plannerClearReviewOnBodyEdit('reviewed',
  { blog: { problem: '최신 문제', selfCare: '최신 셀프' } },
  { blog: { problem: '최신 문제', selfCare: '최신 셀프' }, externalReserve: { blog: { at: '2026-12-21T10:30:00.000Z' } } }
) === '', '직접 예약한 시간만 바뀌면 본문 수정으로 보지 않는다');
assert(R.plannerClearReviewOnBodyEdit('reviewed',
  { blog: { problem: '최신 문제' } },
  { blog: { problem: '고친 문제' } }
) === 'review', '실제 본문이 바뀌면 재검수 대상으로 되돌린다');

// 2) 저장 경로: 검수 완료는 본문 키를 올리지 않고, 예약 기록은 본문 패치를 만들지 않는다
assert(grab('setDraftReviewStatus_').indexOf('saveFocusedReviewStatus_') >= 0, '검수 완료는 상태 전용 저장을 탄다');
assert(grab('setDraftReviewStatus_').indexOf('saveFocusedDraftChange_') < 0, '검수 완료는 published·generated 를 같이 올리는 저장을 쓰지 않는다');
assert(grab('setDraftReviewStatus_').indexOf('stampDraftActivity_') >= 0, '검수 완료는 카드 행 시각도 올린다');
assert(grab('setDraftReviewStatus_').indexOf('stampDraftBrandOverride_') >= 0, '검수 완료는 override 검토 상태도 같이 쓴다');
assert(grab('saveFocusedReviewStatus_').indexOf("'published:'") < 0 && grab('saveFocusedReviewStatus_').indexOf("'generated:'") < 0,
  '상태 전용 저장은 published·generated 키를 넣지 않는다');
assert(grab('saveFocusedReviewStatus_').indexOf("'draft:'") >= 0 && grab('saveFocusedReviewStatus_').indexOf("'override:'") >= 0,
  '상태 전용 저장은 draft 와 override 만 올린다');
assert(grab('setExternalReserveAt_').indexOf('rebasePublishedContentFromServer_') >= 0, '직접 예약 저장 전에 서버 본문을 맞춘다');
assert(grab('setExternalReserveAt_').indexOf('withPublishedMetaOnlyWrite_') >= 0, '직접 예약 저장은 본문 칸을 올리지 않는다');
assert(grab('setChannelPlan_').indexOf('withPublishedMetaOnlyWrite_') >= 0, '채널 예약 기록도 본문 칸을 올리지 않는다');
assert(grab('shapeSyncedContentValue_').indexOf('planPublishedMetaSend') >= 0, '메타만 저장할 때 본문 패치를 만들지 않는다');
assert(grab('readStoredReviewStatus_').indexOf("draft:' + draft.id") >= 0, '카드 행 시각은 서버에 저장된 draft 시각도 본다');

// 3) 이 기기 published 가 옛 본문이어도, 예약 기록 패치는 서버 최신 본문을 건드리지 않는다
var latest = {
  catId: 0,
  topic: '건강 기사 속 숫자 읽는 법',
  content: { blog: { problem: '21:15 최신 문제', selfCare: '21:15 최신 셀프' } }
};
var stalePublished = {
  catId: 0,
  topic: '건강 기사 속 숫자 읽는 법',
  content: { blog: { problem: '이전 문제', selfCare: '이전 셀프' } },
  externalReserve: {
    blog: { at: '2026-12-21T10:30:00.000Z' },
    insta: { at: '2026-12-21T10:30:00.000Z' },
    threads: { at: '2026-12-21T10:30:00.000Z' }
  }
};
var metaPlan = F.planPublishedMetaSend(latest, stalePublished, 'published:' + CARD);
assert(metaPlan.mode === 'patch', '옛 본문 캐시여도 예약 기록은 칸 패치로 보낸다');
assert(metaPlan.fieldPatch.paths.indexOf('externalReserve') >= 0, '패치에 직접 예약한 시간이 있다');
assert(metaPlan.fieldPatch.paths.every(function(p){ return String(p).indexOf('content') !== 0; }),
  '패치 경로에 본문이 없다');

// 4) 읽기 함수가 카드 행 검수 완료를 고르는지
var readCtx = {
  PlannerSyncRules: R,
  Date: Date,
  state: {
    draftBrandOverrides: {},
    syncEntityUpdatedAt: {}
  }
};
readCtx.state.draftBrandOverrides[CARD] = { reviewStatus: 'review', updatedAt: '2026-12-14T01:15:08.649Z', inspectDone: true };
readCtx.state.syncEntityUpdatedAt['draft:' + CARD] = '2026-12-20T13:10:29.000Z';
vm.createContext(readCtx);
vm.runInContext(grab('readStoredReviewStatus_'), readCtx);
assert(readCtx.readStoredReviewStatus_({
  id: CARD,
  reviewStatus: 'reviewed',
  activityAt: '2026-12-17T01:00:00.000Z',
  updatedAt: '2026-12-17T01:00:00.000Z'
}) === 'reviewed', 'draft 서버 시각이 더 최근이면 검수 완료를 유지한다');

var rebaseCtx = {
  state: {
    published: {},
    syncOutbox: [],
    syncFieldBase: {},
    syncFieldBaseFromServer: {}
  },
  cloneSyncValue_: function(v){ return JSON.parse(JSON.stringify(v)); },
  PlannerFieldSync: F
};
rebaseCtx.state.published[CARD] = {
  content: { blog: { problem: '이전 문제', selfCare: '이전 셀프' } },
  externalReserve: { blog: { at: '2026-12-21T10:30:00.000Z' } }
};
rebaseCtx.state.syncFieldBase['published:' + CARD] = {
  content: { blog: { problem: '21:15 최신 문제', selfCare: '21:15 최신 셀프' } }
};
rebaseCtx.state.syncFieldBaseFromServer['published:' + CARD] = true;
rebaseCtx.syncFieldBaseFromServer_ = function(key){
  return !!(rebaseCtx.state.syncFieldBaseFromServer[key] && rebaseCtx.state.syncFieldBase[key]);
};
vm.createContext(rebaseCtx);
vm.runInContext([
  grab('publishedHasPendingContentWrite_'),
  grab('rebasePublishedContentFromServer_')
].join('\n'), rebaseCtx);
assert(rebaseCtx.rebasePublishedContentFromServer_(CARD) === true, '서버 본문이 더 새면 이 기기 published 본문을 맞춘다');
assert(rebaseCtx.state.published[CARD].content.blog.problem === '21:15 최신 문제', '맞춘 뒤 본문은 서버 최신이다');
assert(rebaseCtx.state.published[CARD].externalReserve.blog.at === '2026-12-21T10:30:00.000Z', '본문을 맞춰도 직접 예약한 시간은 남긴다');

rebaseCtx.state.syncOutbox = [{
  key: 'published:' + CARD,
  fieldPatch: { paths: ['content.blog.problem'] }
}];
rebaseCtx.state.published[CARD].content.blog.problem = '아직 안 올린 수정';
assert(rebaseCtx.rebasePublishedContentFromServer_(CARD) === false, '올리지 않은 본문 수정이 있으면 서버 본문으로 덮지 않는다');
assert(rebaseCtx.state.published[CARD].content.blog.problem === '아직 안 올린 수정', '대기 중인 본문 수정은 그대로');

console.log(fail ? ('FAILED ' + fail) : 'ALL PASS');
process.exit(fail ? 1 : 0);
