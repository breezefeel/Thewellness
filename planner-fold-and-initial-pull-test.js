/* node planner-fold-and-initial-pull-test.js
 * 기본 화면에 남은 설명은 접힌 칸·작성 규칙으로 모으고,
 * 새 기기 첫 pull(rev 0)은 타임아웃을 늘려 진행률을 보이며 자동 재시도한다. */
var fs = require('fs');
var path = require('path');
var dir = __dirname;
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); }
  else console.log('OK', msg);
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
var planner = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var supa = fs.readFileSync(path.join(dir, 'planner-sync-supabase.js'), 'utf8');
var social = fs.readFileSync(path.join(dir, 'planner-social.js'), 'utf8');
var cafe = fs.readFileSync(path.join(dir, 'planner-cafe.js'), 'utf8');
var css = fs.readFileSync(path.join(dir, 'planner.css'), 'utf8');

// ── 1. 잔여 설명 접기
var foldFn = grab(planner, 'sheetFoldNoteHTML_');
assert(foldFn.indexOf('<details class="sheet-fold-note">') >= 0 && foldFn.indexOf(' open') < 0, '설명 접기는 기본 닫힌 details');
assert(css.indexOf('.sheet-fold-note') >= 0 && css.indexOf('.sheet-fold-note > summary') >= 0, '접힌 설명 스타일이 있다');

var rulesObj = planner.slice(planner.indexOf('var SHEET_WRITING_RULES_ = {'), planner.indexOf('function sheetWritingRulesHTML_'));
var maker = grab(planner, 'renderThumbMakerCard_');
assert(maker.indexOf("sheetFoldNoteHTML_('조작 방법'") >= 0, '썸네일 조작 힌트는 접힌다');
assert(maker.indexOf('<label>사진 초점</label>') >= 0 && maker.indexOf('사진 초점 (') < 0, '사진 초점 라벨 괄호 제거');
assert(maker.indexOf('후킹 타이틀</label>') >= 0 && maker.indexOf('강조 단어</label>') >= 0, '후킹 타이틀·강조 단어 라벨 괄호 제거');
assert(maker.indexOf('기본은 D입니다') < 0 && maker.indexOf('비율은 인스타 피드용') < 0, '레이아웃·4:5 안내를 기본 화면에서 뺀다');
assert(rulesObj.indexOf('레이아웃은 D 사진 오버레이입니다') >= 0 && rulesObj.indexOf('일상 공유 사진 비율은 인스타 피드용 4:5로 고정입니다.') >= 0, '레이아웃·4:5 안내는 작성 규칙에 남는다');
assert(rulesObj.indexOf('참고 이미지는 최대 3장입니다') >= 0 && rulesObj.indexOf('근거 이미지는 블로그 탭에서 근거를 선택한 뒤') >= 0, '참고 이미지·근거 연결 안내는 작성 규칙에 있다');
var refs = grab(planner, 'topicPhotoUserRefsHTML_');
assert(refs.indexOf('최대 3장') < 0, '참고 이미지 각주를 기본 화면에서 뺀다');
var controls = grab(planner, 'imageToolControlsHTML_');
assert(controls.indexOf('블로그 탭에서 근거를 선택한 뒤 이미지와 연결') < 0, '근거 연결 빈 안내를 기본 화면에서 뺀다');

var evidence = grab(planner, 'renderExpertEvidencePanelHTML_');
assert(evidence.indexOf("sheetFoldNoteHTML_('근거 찾기 안내'") >= 0 && evidence.indexOf('<p class="evidence-panel-help">') >= 0, '근거 패널 도움말은 접힌 안내에 남는다');
var reserve = grab(planner, 'externalReserveSheetBlock_');
assert(reserve.indexOf('<details class="sheet-fold-note"><summary>직접 예약 칸 설명</summary>') >= 0 && reserve.indexOf('클라우드가 대신 올리는 예약과는 달라요') >= 0, '직접 예약 블록 설명은 접힌다');
var cloud = grab(planner, 'socialScheduleBlockHTML_');
assert(cloud.indexOf('<details class="sheet-fold-note"><summary>클라우드 예약 설명</summary>') >= 0 && cloud.indexOf('예약을 지우려면') >= 0, '클라우드 예약 블록 설명은 접힌다');

var instaFold = grab(planner, 'instaExtraFoldHTML_');
assert(instaFold.indexOf('<summary>게시 정보 · 릴스</summary>') >= 0, '게시 정보 · 릴스 요약은 짧다');
assert(instaFold.indexOf('var open = savedOpen === true') >= 0 && instaFold.indexOf('hasValue') < 0, '값이 있어도 기본은 접힌다');

var facts = grab(planner, 'renderDailyDiaryFactsSheetHtml_');
assert(facts.indexOf('생각 한 줄 · 재생성') < 0 && facts.indexOf('오늘 일어난 일처럼 꾸며 내지 않습니다') < 0 && facts.indexOf('원장 재료 · 재생성') < 0, '일상 재료 마이크로카피를 기본 화면에서 뺀다');
assert(rulesObj.indexOf('생각 한 줄은 그 뜻을 유지하고 공감하게 풀어 씁니다') >= 0 && rulesObj.indexOf('원장 재료(누구와·무엇을·오늘 몸 느낌)') >= 0, '일상 재료 설명은 작성 규칙에 있다');

assert(cafe.indexOf('cafe-status-note">카드 검수') < 0, '카페 상태 배지 옆 상시 문구를 뺀다');
assert(rulesObj.indexOf('카드 검수·예약 상태는 바꾸지 않습니다. 게시 버튼은 없습니다.') >= 0, '카페 상태 문구는 작성 규칙에 남는다');
assert(cafe.indexOf('cafe-bench') >= 0, '기준 글 링크는 유지');

assert(social.indexOf('<details class="sheet-fold-note"') >= 0 && social.indexOf('MYBOX 「11. 발행 확인」') >= 0, 'MYBOX 폴더 안내는 접힌다');

// ── 2. P0-1 새 기기 첫 pull 타임아웃 완화
assert(planner.indexOf('const PLANNER_SYNC_INITIAL_PULL_TIMEOUT_MS = 180000;') >= 0, '첫 전체 pull 타임아웃을 180초로 둔다');
assert(planner.indexOf('const PLANNER_BOOTSTRAP_RETRY_DELAYS_MS = [4000, 12000, 30000];') >= 0, '재시도 백오프 간격');
assert(planner.indexOf("plannerGasJsonRequest_({ action: 'plannerSyncPull' }, plannerSyncPullTimeoutMs_(), { onProgress: opts.onProgress })") >= 0, '초기 확인 pull이 진행률·긴 타임아웃을 쓴다');
var timeoutFn = grab(planner, 'plannerSyncPullTimeoutMs_');
assert(timeoutFn.indexOf('PLANNER_SYNC_INITIAL_PULL_TIMEOUT_MS') >= 0 && timeoutFn.indexOf('PLANNER_SYNC_PULL_TIMEOUT_MS') >= 0, '첫 pull이면 긴 타임아웃, 아니면 기존 타임아웃');
var needFn = grab(planner, 'plannerInitialPullNeeded_');
assert(needFn.indexOf('ht_planner_supa_seq') >= 0 && needFn.indexOf('ht_planner_supa_full') >= 0, 'seq 0·전체 수신 전이면 첫 pull');
var bg = grab(planner, 'runPlannerBootstrapInBackground_');
assert(bg.indexOf('verifyPlannerServerReachable_({\n      onProgress: function(p){') >= 0, 'bootstrap pull에 진행률 콜백을 넘긴다');
assert(bg.indexOf('PLANNER_BOOTSTRAP_RETRY_DELAYS_MS') >= 0 && bg.indexOf('willRetry') >= 0, '시간 초과·지연이면 자동 재시도');
assert(bg.indexOf('초 후 자동으로 다시 받습니다') >= 0 && bg.indexOf('처음 받는 중이에요') >= 0, '첫 pull·재시도 상태 안내 문구');
assert(bg.indexOf('plannerBootstrapBgRunning_') >= 0 && bg.indexOf('plannerBootstrapBgRunning_ = false') >= 0, 'bootstrap 중복 실행 방지');
assert(supa.indexOf("if(action === 'plannerSyncPull') return pull(client, request);") >= 0, 'pull에 진행률 요청을 넘긴다');
assert(supa.indexOf('request.onProgress({ rows: progress.rows, requests: progress.requests })') >= 0 && supa.indexOf('progress.rows += chunk.length') >= 0, 'pull 페이지마다 진행률을 보고한다');
assert(supa.indexOf('activePullProgress_') >= 0, 'blob 복원 진행도 진행률에 더한다');
assert(planner.indexOf("처음 받는 중 ' + checkPull.rows + '개'") >= 0, '헤더에 받은 항목 수를 보여 준다');
assert(planner.indexOf('데이터가 커서 Supabase 내용을 아직 받는 중이에요') >= 0, '동기화 상태에 재시도 대기 안내');
assert(planner.indexOf('plannerBootstrapRetryCount_ = 0;\n  clearPlannerBootstrapRetry_();') >= 0, '수동 다시 시도는 재시도 횟수를 초기화한다');

// ── 3. P0-2 3차 재발: initialPullDone=false && rev>0 에서 legacy dirty 자동 push 차단
assert(planner.indexOf('let plannerManualSyncActive_ = false;') >= 0, 'manual sync flag exists');
assert(planner.indexOf('if(!plannerSyncLegacyDirtyPromotable_()) return;') >= 0, 'legacy dirty keys are not promoted to the outbox at boot');
assert(planner.indexOf("if(!plannerManualSyncActive_ && plannerOnlyLegacyDirtyPending_()) return { ok: true, skipped: true, legacyDirtyHeld: true };") >= 0, 'legacy-dirty-only boot push is skipped');
assert(planner.indexOf("else if(!plannerManualSyncActive_ && plannerOnlyLegacyDirtyPending_())") >= 0, 'bootstrap failure does not push rev>0 legacy dirty keys');
assert(planner.indexOf('&& hasPendingLocalSyncChanges_() && !plannerOnlyLegacyDirtyPending_();') >= 0, 'bootstrap success does not schedule a boot push for legacy-dirty-only');
assert(planner.indexOf('plannerSyncLegacyDirtyPromotable({ pullDone: plannerSyncInitialPullDone_, manual: plannerManualSyncActive_ })') >= 0, 'legacy dirty promotion needs a completed pull and manual sync');
assert(supa.indexOf('plannerSyncBlockAutoPatch_') >= 0, 'supabase patch blocks auto push before the first pull');
assert(planner.indexOf("if(plannerSyncInitialPullDone_ === true) return false;\n  return !hasSendableOutboxOps_();") >= 0, 'the supabase patch guard only lets queued user ops through before the first pull');

if(fail){
  console.error(fail + ' assertion(s) failed');
  process.exit(1);
}
console.log('planner-fold-and-initial-pull-test: ok');
