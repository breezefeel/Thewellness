/* node planner-sync-conflict-modal-test.js */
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

var context = { module: { exports: {} }, exports: {} };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-banned-words.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-sync-rules.js'), 'utf8'), context);
var R = context.PlannerSyncRules;

assert(R.plannerOpsManualHasTeamContent({ activeBranch: 'promo', checked: {}, notes: {} }) === false, '탭만 있는 운영 매뉴얼은 팀 기록이 아니다');
assert(R.plannerOpsManualHasTeamContent({
  activeBranch: 'promo',
  notes: { 'ch-blog': '{"lastPublishedAt":"2026-12-20"}' }
}) === true, '채널 메모가 있으면 팀 기록이다');
assert(R.plannerConflictAdoptServer({ localBlank: true, serverBlank: false }) === true, '로컬이 비고 서버에 내용이 있으면 서버를 받는다');
assert(R.plannerConflictAdoptServer({ localBlank: false, serverBlank: false }) === false, '양쪽 내용이 있으면 자동으로 서버를 고르지 않는다');
assert(R.plannerConflictAdoptServer({ equivalent: true }) === true, '같은 내용은 충돌이 아니다');
assert(R.plannerConflictAdoptServer({ uiOnly: true }) === true, '화면 상태만 다르면 서버를 받는다');

var snap = R.plannerOpsManualTeamSnapshot({
  activeBranch: 'promo',
  collapsed: { a: true },
  notes: { 'ch-blog': 'memo' }
});
assert(!Object.prototype.hasOwnProperty.call(snap, 'activeBranch'), '비교용 스냅샷에 탭 상태가 없다');
assert(!Object.prototype.hasOwnProperty.call(snap, 'collapsed'), '비교용 스냅샷에 접힘 상태가 없다');
assert(snap.notes['ch-blog'] === 'memo', '비교용 스냅샷은 메모를 남긴다');

var plannerSrc = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var indexSrc = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
var swSrc = fs.readFileSync(path.join(dir, 'planner-sw.js'), 'utf8');
var supaSrc = fs.readFileSync(path.join(dir, 'planner-sync-supabase.js'), 'utf8');

assert(plannerSrc.indexOf("out['ops:root'] = payload.opsManual") < 0, '운영 매뉴얼을 ops:root 한 덩어리로 모으지 않는다');
assert(plannerSrc.indexOf("key.indexOf('ops:collapsed:') === 0") >= 0, '접힘 상태는 기기 로컬이다');
assert(plannerSrc.indexOf("key === 'ops:meta'") >= 0, '탭 상태는 기기 로컬이다');
assert(plannerSrc.indexOf('syncEntitySchemaVersion: 3') >= 0, '기본 스키마는 나뉜 운영 매뉴얼이다');
assert(plannerSrc.indexOf("save({ skipDriveUpload: true, skipGasPush: true, skipMarkDirty: true })") >= 0, '탭·접힘 저장은 dirty를 만들지 않는다');
assert(plannerSrc.indexOf('shouldAdoptServerConflict_') >= 0, '빈 로컬은 서버를 받는 판정이 있다');
assert(plannerSrc.indexOf("if(key === 'ops:root')") >= 0, '예전 ops:root 서버 행을 읽는다');
assert(plannerSrc.indexOf('applyLegacyOpsRootToPayload_') >= 0, '예전 ops:root 는 팀 기록만 합친다');
assert(plannerSrc.indexOf('기본은 서버 기준입니다') >= 0, '충돌 안내가 서버 기본을 말한다');
assert(plannerSrc.indexOf('기본은 이 기기입니다') < 0, '충돌 안내가 이 기기 기본을 쓰지 않는다');
assert(plannerSrc.indexOf('value="remote"\' + remoteChecked') >= 0, '서버 라디오를 먼저 그린다');
assert(indexSrc.indexOf('기본은 서버 기준입니다') >= 0, '모달 설명이 서버 기본이다');
assert(indexSrc.indexOf('id="sync-conflict-keep-server"') >= 0, '서버 일괄 버튼이 있다');
assert(indexSrc.indexOf('서버 기준으로 맞추기') >= 0, '서버 일괄 버튼 문구');
assert(indexSrc.indexOf('이 기기 기준으로 맞추기') >= 0, '이 기기 일괄 선택은 남아 있다');
assert(plannerSrc.indexOf('applyAllConflictsKeepServer_') >= 0, '서버 일괄 적용 함수가 있다');
assert(plannerSrc.indexOf("picked && picked.value === 'local'") >= 0, '고르지 않으면 서버를 쓴다');
assert(indexSrc.indexOf('planner.js?v=510') >= 0, 'planner.js 캐시 버전');
assert(indexSrc.indexOf('planner-sync-rules.js?v=446') >= 0, '동기화 규칙 캐시 버전');
assert(indexSrc.indexOf('planner-sync-supabase.js?v=403') >= 0, 'supabase 캐시 버전');
assert(indexSrc.indexOf('planner-evidence.js?v=3') >= 0, '근거 스크립트 버전');
assert(swSrc.indexOf("planner-static-v479") >= 0, '서비스워커 캐시 버전');
assert(plannerSrc.indexOf("planner-sw.js?v=458") >= 0, '서비스워커 스크립트 버전');
assert(supaSrc.indexOf("action === 'plannerCaps'") >= 0, 'supabase가 스키마 caps를 돌려준다');
assert(supaSrc.indexOf('entitySchemaVersion: 3') >= 0, '서버 스키마는 3이다');

if(failed){
  console.error(failed + ' assertion(s) failed');
  process.exit(1);
}
console.log('sync conflict modal tests passed');
