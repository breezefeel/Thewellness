/* node planner-status-rules-test.js */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var context = { module: { exports: {} }, exports: {} };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'planner-status-rules.js'), 'utf8'), context);
var R = context.PlannerStatusRules;
var failed = 0;
function assert(cond, msg){
  if(cond) return;
  failed++;
  console.error('FAIL: ' + msg);
}

var urls = {
  yaksu: 'https://booking.naver.com/booking/13/bizes/1704376',
  incheon: 'https://booking.naver.com/booking/6/bizes/1668922/search'
};
var yaksu = R.pickBlogBookingFooter(1, '약수', urls);
assert(yaksu.kind === 'yaksu' && yaksu.lines.join('\n').indexOf(urls.yaksu) >= 0, '약수 라벨은 약수 링크');
assert(yaksu.lines.join('\n').indexOf(urls.incheon) < 0, '약수 라벨에 인천 링크 없음');
var incheon = R.pickBlogBookingFooter(1, '인천', urls);
assert(incheon.lines.join('\n').indexOf(urls.incheon) >= 0 && incheon.lines.join('\n').indexOf(urls.yaksu) < 0, '인천 라벨은 인천 링크만');
var missing = R.pickBlogBookingFooter(1, '', urls);
assert(!missing.lines.length && missing.hint === '지점 라벨을 고르세요', '라벨이 없으면 링크를 붙이지 않음');
var face = R.pickBlogBookingFooter(2, '약수', urls);
assert(face.lines.join('\n').indexOf(urls.incheon) >= 0 && face.lines.join('\n').indexOf(urls.yaksu) < 0, '리얼페이스는 인천 하나');
var manual = R.pickBlogBookingFooter(0, '약수', urls);
assert(manual.kind === 'none' && !manual.lines.length, '일반인 도수 글에는 예약 꼬리말을 붙이지 않음');
var manualKept = R.pickBlogBookingFooter(0, '약수', urls, { includeManual: true });
assert(manualKept.kind === 'both', '명시적으로 켠 경우에만 예전 두 링크');

var map = {
  pendingNote: '(메뉴 변경 승인 전: 현재 메뉴 사용)',
  byCat: { 0: '[P]ractice › 해당 부위', 2: '[P]ractice › 얼굴/턱', 3: '전문가 교육 › CMT 도수치료', 4: '전문가 교육 › IFC 얼굴과정', 5: '전문가 교육 › Re:Al 움직임' },
  movement: { spine: '[P]ractice › 척추', limb: '[P]ractice › 어깨 및 팔다리', posture: '[P]ractice › 자세/생활습관' }
};
assert(R.suggestBlogMenu(1, '허리가 뻣뻣할 때', '', map).menu.indexOf('척추') >= 0, '허리는 척추 메뉴');
assert(R.suggestBlogMenu(1, '무릎이 무거울 때', '', map).menu.indexOf('어깨 및 팔다리') >= 0, '무릎은 팔다리 메뉴');
assert(R.suggestBlogMenu(1, '목과 무릎', '', map).unsure === true, '부위가 겹치면 확인 필요');
assert(R.suggestBlogMenu(1, '아침 루틴', '', map).menu.indexOf('자세/생활습관') >= 0, '기본은 자세/생활습관');
assert(R.suggestBlogMenu(2, '얼굴', '', map).menu.indexOf('얼굴/턱') >= 0, '리얼페이스 메뉴');
assert(R.suggestBlogMenu(0, '건강', '', map).menu.indexOf('해당 부위') >= 0, '도수 메뉴');
assert(R.suggestBlogMenu(4, '', '', map).menu.indexOf('IFC 얼굴과정') >= 0, 'IFC 메뉴');
assert(R.suggestBlogMenu(1, '허리', '', map).note.indexOf('메뉴 변경 승인 전') >= 0, '메뉴 승인 전 안내');

var dirty = {
  kind: 'realmovement-measure',
  week: '2026-12-01',
  generatedAt: '2026-12-01T00:00:00.000Z',
  phone: '010-0000-0000',
  name: '회원',
  summary: [{ channel: 'naver_place', branch: 'yaksu', inquiries: 0, bookings: null, trials: 1, signups: null, cost: 1000, costPerLead: 1000, status: 'check', memberNo: '1' }],
  channels: [{ id: 'blog', branch: 'all', status: 'good', posts: 2, target: 6, metrics: [{ label: '노출', value: 3, delta: -1, secret: 'x' }], profileCheck: false, next: [{ text: '문구를 다듬기', owner: '서치', needsApproval: true, phone: '1' }] }],
  geo: { asked: 20, mentioned: null, wrong: 1, photo: 'x' }
};
var ok = R.validateMeasure(dirty);
assert(ok.ok && ok.week === '2026-12-01', '측정 JSON 통과');
assert(ok.data.phone == null && ok.data.name == null && ok.data.summary[0].memberNo == null, '개인정보 키는 저장하지 않음');
assert(ok.data.channels[0].next[0].phone == null && ok.data.channels[0].metrics[0].secret == null, '알 수 없는 키는 버림');
assert(R.validateMeasure({ kind: 'other', week: '2026-12-01' }).ok === false, '다른 kind 는 거절');
assert(R.leadCostText(ok.data.summary[0]) === '—', '유입 0이면 건당 비용은 줄');
assert(R.leadCostText({ inquiries: null, costPerLead: null }) === '', '값이 없으면 빈칸');
assert(R.signupCostText({ signups: 0, cost: 10 }) === '—', '등록 0이면 줄');
assert(R.signupCostText({ signups: null, cost: null }) === '', '등록 비용 빈칸');
var weeks = ['2026-10-01', '2026-10-08', '2026-10-15', '2026-10-22', '2026-10-29', '2026-11-05', '2026-11-12', '2026-11-19', '2026-11-26'];
var shown = R.visibleWeeks(weeks, 8);
assert(shown.length === 8 && shown[0] === '2026-11-26' && weeks.length === 9, '최근 8주만 보이고 원본은 지우지 않음');
assert(JSON.stringify(R.opsUiSyncKeys('promo-tab')) === '[]', '서브탭 전환 동기화 키 없음');
assert(JSON.stringify(R.opsUiSyncKeys('fold')) === '[]', '접기 동기화 키 없음');

var plannerSrc = fs.readFileSync(path.join(__dirname, 'planner.js'), 'utf8');
var uiSrc = fs.readFileSync(path.join(__dirname, 'planner-status-ui.js'), 'utf8');
function fnBody(src, name){
  var start = src.indexOf('function ' + name + '(');
  if(start < 0) return '';
  var i = src.indexOf('{', start);
  var depth = 0;
  for(var n = i; n < src.length; n++){
    if(src.charAt(n) === '{') depth++;
    else if(src.charAt(n) === '}'){
      depth--;
      if(!depth) return src.slice(start, n + 1);
    }
  }
  return '';
}
var tabFn = fnBody(plannerSrc, 'setOpsPromoTab_');
assert(tabFn.indexOf('save(') < 0 && tabFn.indexOf('enqueueSyncOutboxChanges_') < 0 && tabFn.indexOf('enqueueOneSyncKey_') < 0, '서브탭 전환은 저장·대기열을 부르지 않음');
var rangeFn = fnBody(uiSrc, 'setOpsMeasureRange_');
assert(rangeFn.indexOf('save(') < 0 && rangeFn.indexOf('enqueue') < 0, '기간 토글은 저장하지 않음');
var foldFn = fnBody(uiSrc, 'bindOpsStatusFold_');
assert(foldFn.indexOf('save(') < 0 && foldFn.indexOf('enqueue') < 0, '섹션 접기는 저장하지 않음');
var noteFn = fnBody(plannerSrc, 'setOpsSingleNote_');
assert(noteFn.indexOf("enqueueOneSyncKey_('ops:note:' + noteId") >= 0, '메모는 그 키 하나만 올림');
assert(noteFn.indexOf('enqueueSyncOutboxChanges_') < 0, '메모 저장은 전체 대기열 비교를 하지 않음');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('planner-status-rules-test ok');
