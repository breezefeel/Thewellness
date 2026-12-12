/* node planner-rereview-cosmetic-test.js
 * 예약 직후 시트 재입력(목차 번호, 캡션 빈 줄, 줄바꿈)은 본문 수정이 아니다.
 * 글자가 같을 때는 배지만 예약 완료로 보고, 카드 필드에는 쓰지 않는다. */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var rulesCtx = { module: { exports: {} }, exports: {} };
vm.createContext(rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-banned-words.js'), 'utf8'), rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-sync-rules.js'), 'utf8'), rulesCtx);
var R = rulesCtx.PlannerSyncRules;
var plannerSrc = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); }
  else console.log('OK', msg);
}
function grab(name){
  var i = plannerSrc.indexOf('function ' + name + '(');
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0, j = plannerSrc.indexOf('{', i);
  for(var k = j; k < plannerSrc.length; k++){
    if(plannerSrc[k] === '{') depth++;
    else if(plannerSrc[k] === '}'){ depth--; if(!depth) return plannerSrc.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}

var longA = '오후만 되면 허벅지 위쪽이 묵직해져서 걸을 때마다 걸리적거리는 느낌이 오래 갑니다.';
var longB = '서혜부 아래를 먼저 풀어 주어야 다음 스트레칭이 제대로 닿을 수 있습니다.';
assert(longA.length >= 36 && longB.length >= 36, '재현 문장은 한 줄 나눔 기준(36자) 이상');

// 12/10 IFC · 12/12 걷기: 목차 배열만 있던 카드를 예약 저장이 "1. 2." 글로 다시 넣음
var outlineBefore = { blog: { draft: longA, outline: ['골반을 세운다', '숨을 길게 내쉰다'] } };
var outlineAfter = { blog: { draft: longA, outline: ['골반을 세운다', '숨을 길게 내쉰다'], outlineText: '1. 골반을 세운다\n\n2. 숨을 길게 내쉰다' } };
assert(R.plannerPublishBodyRawChanged(outlineBefore, outlineAfter) === true, '예전 비교는 목차 번호 재입력을 변경으로 본다');
assert(R.plannerPublishBodyChanged(outlineBefore, outlineAfter) === false, '목차 번호만 다시 넣은 것은 본문 변경이 아니다');
assert(R.plannerClearReviewOnBodyEdit('reviewed', outlineBefore, outlineAfter, { scheduled: true }) === '', '예약 저장이 목차 번호만 다시 넣으면 검토를 풀지 않는다');
assert(R.plannerClearReviewOnBodyEdit('scheduled', outlineBefore, { blog: { draft: longA, outline: ['골반을 세운다', '다른 동작'] } }, { scheduled: true }) === 'review', '목차 문장이 바뀌면 검토를 푼다');

// 캡션 묶음 사이 빈 줄. 화면은 넣어 보여주고, 저장이 그 글을 다시 읽는다.
var caption = '오후만 되면 허벅지 위쪽이 묵직하신가요?\n\n• 서혜부 아래에 공을 두고 30초 체중을 얹습니다.\n근막이 먼저 말랑해져야 다음 동작이 닿습니다\n• 무릎을 대고 골반을 앞으로 보내며 숨을 내쉽니다.\n내쉬는 동안 허리 주변이 풀립니다';
var captionSpaced = caption.replace('닿습니다\n•', '닿습니다\n\n•');
assert(caption.indexOf('닿습니다\n•') >= 0 && captionSpaced.indexOf('닿습니다\n\n•') >= 0, '재현 캡션은 빈 줄이 없다가 묶음 사이에만 생긴다');
assert(R.plannerPublishBodyRawChanged({ insta: { hook: '훅', caption: caption } }, { insta: { hook: '훅', caption: captionSpaced } }) === true, '예전 비교는 캡션 빈 줄을 변경으로 본다');
assert(R.plannerPublishBodyChanged({ insta: { hook: '훅', caption: caption } }, { insta: { hook: '훅', caption: captionSpaced } }) === false, '캡션 묶음 빈 줄만 다시 넣은 것은 본문 변경이 아니다');
assert(R.plannerClearReviewOnBodyEdit('reviewed', { insta: { caption: caption } }, { insta: { caption: '다른 캡션입니다' } }, { scheduled: true }) === 'review', '캡션 문장이 바뀌면 검토를 푼다');

// 줄바꿈·앞뒤 공백·한 줄이 문장 빈 줄로만 바뀐 경우
assert(R.plannerPublishBodyRawChanged({ blog: { draft: longA + '\r\n' } }, { blog: { draft: longA } }) === true, '예전 비교는 줄바꿈 종류를 변경으로 본다');
assert(R.plannerPublishBodyChanged({ blog: { draft: '  ' + longA + '\r\n' } }, { blog: { draft: longA } }) === false, '앞뒤 공백과 캐리지 리턴은 본문 변경이 아니다');
assert(R.plannerPublishBodyChanged({ blog: { draft: longA + ' ' + longB } }, { blog: { draft: longA + '\n\n' + longB } }) === false, '한 줄을 같은 문장의 빈 줄로 나눈 것은 본문 변경이 아니다');
assert(R.plannerPublishBodyChanged({ blog: { draft: longA + ' ' + longB } }, { blog: { draft: longA + '\n\n' + '다른 설명을 길게 이어 적습니다.' } }) === true, '문장이 바뀌면 본문 변경이다');

// 동기화 뒤 키 순서, 공백만 있는 칸
var ordered = { insta: { hook: '훅', caption: '캡션', hashtags: ['리얼'] } };
var reordered = { insta: { hashtags: ['리얼'], caption: '캡션', hook: '훅' } };
assert(R.plannerPublishBodyChanged(ordered, reordered) === false, '필드 순서가 달라도 본문은 같다');
assert(R.plannerPublishBodyRawChanged({ blog: { draft: longA, hook: ' ' } }, { blog: { draft: longA } }) === true, '예전 비교는 공백만 있는 칸을 변경으로 본다');
assert(R.plannerPublishBodyChanged({ blog: { draft: longA, hook: ' ' } }, { blog: { draft: longA } }) === false, '공백만 있는 칸은 본문 변경이 아니다');
assert(R.plannerPublishBodyChanged({ threads: { body: '가' } }, { threads: { body: '가', text: '가' } }) === false, '본문과 같은 text 칸을 다시 넣는 것은 변경이 아니다');
assert(R.plannerPublishBodyChanged({ threads: { body: '가' } }, { threads: { body: '가', comment: '나' } }) === true, '댓글이 늘면 본문 변경이다');

// 이미 잘못 표시된 카드: 글자가 같으면 배지만 예약 완료. 저장값은 그대로.
assert(R.plannerResolveReviewState({ reviewStatus: 'review', scheduled: true, bodyUnchanged: true }) === 'scheduled', '본문이 같으면 저장값이 검토여도 예약 완료');
assert(R.plannerResolveReviewState({ reviewStatus: 'review', scheduled: true }) === 'rereview', '본문이 다르면 재검토 필요');
assert(R.plannerResolveReviewState({ reviewStatus: 'review', scheduled: true, bodyUnchanged: true, published: true }) === 'published', '발행된 글은 그대로 발행완료');
assert(R.plannerStripReviewState({ planned: true, scheduled: true, reviewStatus: 'review', bodyUnchanged: true }) === 'scheduled', '2주 띠도 본문이 같으면 예약 완료');
assert(R.plannerStripReviewState({ planned: true, scheduled: true, reviewStatus: 'review' }) === 'rereview', '2주 띠는 본문이 다르면 재검토 필요');
assert(R.plannerReviewStateLabel('scheduled') === '예약 완료', '돌아간 배지 문구는 예약 완료');

var heal = grab('scheduledBodyCosmeticOnly_');
var readRev = grab('readLatestCardRevision_');
assert(heal.indexOf('.reviewStatus =') < 0 && readRev.indexOf('.reviewStatus =') < 0, '고친 표시는 카드 검토 상태를 쓰지 않는다');
assert(heal.indexOf('localStorage.setItem') < 0 && heal.indexOf('save(') < 0, '고친 표시는 저장하거나 서버에 올리지 않는다');
assert(/bodyUnchanged/.test(grab('resolveDraftReviewState_')) && /bodyUnchanged/.test(grab('collectOpsPlanByDay_')), '카드와 2주 띠가 같은 본문 비교를 쓴다');
assert(!/예약이 끝났습니다/.test(grab('paintSheetReviewBar_')), '카드 상세 상단에 예약 안내를 두지 않는다');
assert(/plannerReviewActionLabel/.test(grab('sheetReviewButtonHTML_')), '하단 버튼이 본문 상태에 맞는 검수 문구를 쓴다');
assert(!/한 번에|끝내기|페이스리프트|펴는|완치|진료|더웰니스|경락/.test(heal + grab('paintSheetReviewBar_')), '새 문구에 금지어 없음');

if(fail){
  console.error(fail + ' failed');
  process.exit(1);
}
console.log('planner-rereview-cosmetic-test ok');
