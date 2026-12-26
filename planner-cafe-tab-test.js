/* node planner-cafe-tab-test.js
 * 카페 탭 자동 점검, content.cafe·branding.courseInfo 동기화, 비전문가 탭은 그대로.
 */
var fs = require('fs');
var vm = require('vm');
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

var bannedCtx = {};
vm.createContext(bannedCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-banned-words.js'), 'utf8'), bannedCtx);
var cafeCtx = { PlannerBannedWords: bannedCtx.PlannerBannedWords, console: console };
vm.createContext(cafeCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-cafe.js'), 'utf8'), cafeCtx);
var Cafe = cafeCtx.PlannerCafe;
var info = Cafe.defaultCourseInfo(3);

var plain1214 = {
  target: 'muljakme',
  title: '[CMT] 문진',
  body18: [
    '물리치료사를 위한 이번 주 주제는 문진입니다.',
    '2026년 12월 14일 임시 안내입니다.',
    '일요일에 과정을 준비합니다.',
    '오전 9시부터 오후 6시입니다.',
    '리얼무브먼트 약수점에서 만납니다.',
    '정원은 8명입니다.',
    '교육비는 150만 원입니다.',
    '신청은 아래 링크에서 확인해 주세요.',
    'https://breezefeel.github.io/academy/#cmt',
    '문진으로 상태를 살펴 봅니다.',
    '시진으로 정렬을 봅니다.',
    '움직임으로 기능을 봅니다.',
    '촉진은 부분에서 확인합니다.',
    '현장에서 함께 연습합니다.',
    '다음 주에 다시 안내합니다.',
    '궁금한 점은 댓글로 남겨 주세요.'
  ].join('\n'),
  body19: '다음 주도 같은 흐름으로 이어 갑니다.',
  media: []
};
var plainWarn = Cafe.validateCafe(plain1214, info, 3);
var plainCodes = plainWarn.map(function(row){ return row.code; });
assert(plainWarn.length > 0, '12/14 평문은 경고가 난다');
['link', 'symbol', 'plain', 'poster', 'photos', 'date'].forEach(function(code){
  assert(plainCodes.indexOf(code) >= 0, '12/14 평문에 ' + code + ' 경고');
});

var benchmark = {
  target: 'muljakme',
  title: '[CMT] 문진으로 보는 정렬 2027년 3월',
  body18: [
    '[이미지 1]',
    '',
    '**1. 이번 주 주제**',
    '**문진으로 보는 정렬**',
    '',
    '[구분선]',
    '',
    '**2. 본론**',
    '- **보는 순서** 문진, 시진, 움직임',
    '- **손의 위치** 촉진은 부분에서',
    '- **현장 적용** 한 사람씩 확인',
    '',
    '[이미지 2]',
    '',
    '[구분선]',
    '',
    '**3. 과정 연결**',
    '- **문진** 이야기를 먼저 듣습니다',
    '- **시진** 선 정렬을 봅니다',
    '- **움직임** 동작을 확인합니다',
    '- **촉진** 필요한 부위만 확인합니다',
    '',
    '[이미지 3]',
    '[이미지 4]',
    '[영상 1]',
    '',
    '[구분선]',
    '',
    '**4. 과정 안내**',
    '[인용구 시작]',
    '개강: 2027-03-07(일)',
    '일정: 일요일 6회(3/7·3/21·4/4·4/18·5/9·5/23)',
    '시간: 오전 9시~오후 6시',
    '날짜: 2027-03-07',
    '대상: 물리치료사',
    '정원: 8명',
    '교육비: 150만 원',
    '신청 문의: 카페 댓글',
    '[인용구 끝]'
  ].join('\n'),
  body19: '**다음 주 예고**\n- 현장에서 이어서 봅니다',
  media: [
    { order: 1, kind: 'poster', path: 'CMT_카페용_noEB.png', caption: '포스터' },
    { order: 2, kind: 'photo', path: 'photo1.jpg', caption: '현장 1' },
    { order: 3, kind: 'photo', path: 'photo2.jpg', caption: '현장 2' },
    { order: 4, kind: 'photo', path: 'photo3.jpg', caption: '현장 3' },
    { order: 5, kind: 'reel', path: 'reel.mp4', caption: '릴스' }
  ]
};
var benchWarn = Cafe.validateCafe(benchmark, info, 3);
assert(benchWarn.length === 0, '12/7 기준 글 형식은 경고 0건: ' + benchWarn.map(function(row){ return row.code + ':' + row.message; }).join(' | '));

var edu = JSON.parse(JSON.stringify(plain1214));
edu.target = 'eduCafe';
edu.body18 += '\n통증을 호소하면 범위를 줄입니다.';
assert(Cafe.validateCafe(edu, info, 4).length === 0, '교육 카페에는 물작메 링크·기호·통증 경고를 씌우지 않는다');

var pain = JSON.parse(JSON.stringify(benchmark));
pain.body19 = '통증을 호소하면 멈춥니다.';
assert(Cafe.validateCafe(pain, info, 3).some(function(row){ return row.code === 'banned'; }), '물작메 통증은 금지어');
var courseName = JSON.parse(JSON.stringify(benchmark));
courseName.body18 += '\n과정명은 CMT 임상 도수치료 과정입니다.';
assert(Cafe.validateCafe(courseName, info, 3).length === 0, '과정명 도수치료는 치료 금지어로 보지 않는다');

var early = JSON.parse(JSON.stringify(benchmark));
early.body18 = early.body18.replace('150만 원', '990,000원 얼리버드');
var earlyCodes = Cafe.validateCafe(early, info, 3).map(function(row){ return row.code; });
assert(earlyCodes.indexOf('earlyBird') >= 0 && earlyCodes.indexOf('price') >= 0, '얼리버드 금액은 경고');

assert(Cafe.emptyCafe(3).ownerOk.done === false, '빈 카페의 박준규 OK 는 꺼져 있다');
assert(Cafe.body18Scaffold().indexOf('[구분선]') >= 0 && Cafe.body18Scaffold().indexOf('문진으로') < 0, '18번 틀은 빈 순서만 넣는다');
assert(Cafe.defaultCourseInfo(4).price === '' && Cafe.defaultCourseInfo(4).cohort === '', 'IFC 날짜·정가는 빈칸');
assert(Cafe.defaultCourseInfo(3).price === '150만 원' && Cafe.defaultCourseInfo(5).eduCafe === 'cafe.naver.com/koreaposture', 'CMT·Re:Al 초기값');
var quote = Cafe.courseQuote(info);
assert(quote.indexOf('150만 원') >= 0 && quote.indexOf('2027-03-07') >= 0 && quote.indexOf('http') < 0, '인용구는 정가·개강만 넣고 링크는 넣지 않는다');

var syncCtx = {};
vm.createContext(syncCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-field-sync.js'), 'utf8'), syncCtx);
var S = syncCtx.PlannerFieldSync;
var key = 'published:d3-cafe';
var server = { content: { blog: { title: '블로그' }, cafe: { title: '서버 제목', body18: '**서버**', target: 'muljakme', ownerOk: { done: false, at: '', note: '' } } } };
var local = { content: { blog: { title: '블로그' }, cafe: { title: '기기 제목', body18: '**서버**', target: 'muljakme', ownerOk: { done: false, at: '', note: '' } } } };
var kept = S.overlayDeviceEdits(server, local, key, ['cafe.title'], []);
assert(kept.content.cafe.title === '기기 제목', '수정한 cafe.title 은 이 기기 값');
assert(kept.content.cafe.body18 === '**서버**', '수정하지 않은 cafe.body18 은 서버 값');
assert(kept.content.blog.title === '블로그', '카페 수정이 블로그를 덮지 않는다');
assert(S.diffTabPaths(server, local, key).indexOf('cafe.title') >= 0, 'cafe.title 은 칸 경로');
assert(S.pathsForTab('cafe').indexOf('cafe.body18') >= 0 && S.pathsForTab('cafe').indexOf('cafe.ownerOk') >= 0, 'TAB_PATHS.cafe');
var snap = S.historySnapshot({ blog: { title: 'b' }, cafe: { title: 'c', ownerOk: { done: false } } });
assert(snap.cafe && snap.cafe.title === 'c', '이전 버전 스냅샷에 cafe 가 남는다');

var branding = { yearPlan: { periods: [] }, courseInfo: { '3': info, '4': Cafe.defaultCourseInfo(4), '5': Cafe.defaultCourseInfo(5) } };
var entities = {};
Object.keys(branding).forEach(function(field){
  if(field === 'yearPlan' || field === 'dailySharePlan' || field === 'subGoalPlans' || field === 'categoryGoals' || field === 'seriesGoals') return;
  entities['branding:field:' + field] = branding[field];
});
assert(entities['branding:field:courseInfo']['3'].price === '150만 원', 'courseInfo 는 branding:field:courseInfo 로 올라간다');
assert(!entities['branding:field:yearPlan'], 'yearPlan 은 필드 동기화에서 빠진다');
var remote = { branding: {} };
Object.keys(entities).forEach(function(entityKey){
  var parts = entityKey.split(':');
  if(parts[0] === 'branding' && parts[1] === 'field') remote.branding[parts.slice(2).join(':')] = JSON.parse(JSON.stringify(entities[entityKey]));
});
assert(remote.branding.courseInfo['5'].time === '10:00~17:00', '다른 기기에서 courseInfo 가 그대로 복원된다');
assert(remote.branding.courseInfo['4'].capacity === '', 'IFC 빈 정원은 동기화 뒤에도 빈칸');

var planner = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
assert(planner.indexOf("out['branding:field:' + field] = branding[field]") >= 0, '브랜딩 필드는 통째로 동기화한다');
assert(grab(planner, 'getDraftContent_').indexOf('PlannerCafe.cafeUsable(pub.cafe)') >= 0, '카페만 있는 카드도 본문으로 본다');
assert(grab(planner, 'restoreCardRevision_').indexOf("'cafe'") >= 0, '이전 버전 복원에 cafe 가 있다');
assert(grab(planner, 'normalizeSheetTabForCategory_').indexOf("tab === 'cafe'") >= 0, '해시 탭에 cafe 를 허용한다');
assert(grab(planner, 'sheetActionsHTMLForTab_').indexOf("if(tab === 'cafe') return sheetSaveButtonHTML_();") >= 0, '카페 탭 하단은 저장만');
assert(grab(planner, 'applySheetCafeEdits_').indexOf('reviewStatus') < 0, '카페 저장은 reviewStatus 를 건드리지 않는다');
var reviewBefore = { reviewStatus: 'reviewed' };
var cafeOnly = Cafe.normalizeCafe(benchmark, 3);
assert(reviewBefore.reviewStatus === 'reviewed' && !cafeOnly.reviewStatus, '카페 데이터는 카드 검수 상태를 바꾸지 않는다');
assert(cafeOnly.ownerOk.done === false, '기준 글을 넣어도 박준규 OK 는 자동으로 켜지지 않는다');

var tabCtx = {
  console: console,
  state: { selectedCatId: 1, activeTab: 'images' },
  isThreadCategory: function(id){ return id === 6; },
  isHeiljagyaeCategory: function(id){ return id === 7; },
  isBlogInstaCategory: function(id){ return id !== 6 && id !== 7 && id !== 8; },
  isExpertCourseCategory: function(id){ return id === 3 || id === 4 || id === 5; }
};
vm.createContext(tabCtx);
vm.runInContext(['normalizeSheetTabForCategory_', 'buildSheetTabsHTML'].map(function(name){ return grab(planner, name); }).join('\n'), tabCtx);
assert(tabCtx.normalizeSheetTabForCategory_('cafe', 1) === '', '도수 카드 해시는 cafe 를 열지 않는다');
assert(tabCtx.normalizeSheetTabForCategory_('cafe', 0) === '', '비전문가 해시는 cafe 를 버린다');
assert(tabCtx.normalizeSheetTabForCategory_('cafe', 3) === 'cafe', 'CMT 해시 #open/…/cafe');
assert(tabCtx.normalizeSheetTabForCategory_('news', 1) === 'news', '기존 소식 탭은 유지');
var generalTabs = tabCtx.buildSheetTabsHTML('news');
assert(generalTabs.indexOf('>카페<') < 0 && generalTabs.indexOf('>소식<') >= 0, '비전문가 카드에 카페 탭이 없다');
tabCtx.state.selectedCatId = 3;
var expertTabs = tabCtx.buildSheetTabsHTML('cafe');
assert(expertTabs.indexOf('>카페<') >= 0 && /sheet-tab active[^>]*>카페</.test(expertTabs), '전문가 카드에 카페 탭이 있고 선택된다');
tabCtx.state.selectedCatId = 6;
assert(tabCtx.buildSheetTabsHTML('images').indexOf('>카페<') < 0, '일상 공유 카드에 카페 탭이 없다');

var rows = Cafe.postRows(3, [
  { id: 'tue', topic: '화 CMT', dateOverride: '2026-12-15' },
  { id: 'mon', topic: '월 카드', dateOverride: '2026-12-14' }
], function(){ return null; }, '2026-12-17');
assert(rows.length === 1 && rows[0].id === 'tue', '이번 주 화요일 CMT 카드만 카페 목록에 오른다');
assert(Cafe.isWeekCafeDay(5, '2026-12-17') === true && Cafe.isWeekCafeDay(5, '2026-12-15') === false, 'Re:Al 카페 요일은 목요일');

var cardHtml = Cafe.courseCardHTML(3, info, []);
assert(cardHtml.indexOf('혜택·이벤트 마감일') >= 0 && cardHtml.indexOf('data-course-key="benefitDeadline"') >= 0, '과정 정보 카드에 혜택·이벤트 마감일 칸이 있다');
assert(cardHtml.indexOf('placeholder="12월 31일(목)"') >= 0, '마감일 칸은 예시만 보여주고 비워 둘 수 있다');
assert(Cafe.defaultCourseInfo(3).benefitDeadline === '' && Cafe.defaultCourseInfo(4).benefitDeadline === '' && Cafe.defaultCourseInfo(5).benefitDeadline === '', '마감일 초기값은 빈칸');

function withBody(extra){
  var row = JSON.parse(JSON.stringify(benchmark));
  row.body18 += '\n' + extra;
  return row;
}
function codesOf(row, course){
  return Cafe.validateCafe(row, course || info, 3, { today: '2026-12-26' }).map(function(item){ return item.code; });
}
var benefitLine = '[2027 연말 사전 신청 혜택] 12월 31일(목)까지 신청해 주세요.';
assert(codesOf(withBody(benefitLine)).indexOf('date') < 0, '연말 혜택 마감 12월 31일은 과정 일정 불일치가 아니다');
assert(codesOf(withBody(benefitLine)).indexOf('yearEndBenefit') < 0, '12월 30일 전에는 연말 혜택 문구를 경고하지 않는다');
var janBenefit = withBody(benefitLine);
janBenefit.postDate = '2027-01-07';
assert(Cafe.validateCafe(janBenefit, info, 3, { today: '2026-12-26' }).some(function(row){ return row.code === 'yearEndBenefit'; }), '1월 카드의 연말 혜택 문구는 경고한다');
assert(Cafe.validateCafe(withBody(benefitLine), info, 3, { today: '2026-12-31' }).some(function(row){ return row.code === 'yearEndBenefit'; }), '마감 다음날부터 연말 혜택 문구를 경고한다');
var eduJan = JSON.parse(JSON.stringify(janBenefit));
eduJan.target = 'eduCafe';
assert(Cafe.validateCafe(eduJan, info, 4, { today: '2026-12-26' }).some(function(row){ return row.code === 'yearEndBenefit'; }), '교육 카페 1월 카드도 연말 혜택 문구를 경고한다');
assert(Cafe.courseCardHTML(3, info, []).indexOf('1월 카드부터 [2027 연말 사전 신청 혜택]') >= 0, '과정 카드 규칙에 연말 혜택 정리');
var deadlineInfo = JSON.parse(JSON.stringify(info));
deadlineInfo.benefitDeadline = '12월 31일(목)';
assert(codesOf(withBody(benefitLine), deadlineInfo).indexOf('date') < 0 && codesOf(withBody(benefitLine), deadlineInfo).indexOf('benefitDate') < 0, '마감일 칸과 같은 12월 31일은 경고하지 않는다');
deadlineInfo.benefitDeadline = '1월 5일';
assert(codesOf(withBody(benefitLine), deadlineInfo).indexOf('benefitDate') >= 0, '마감일 칸과 다른 혜택 날짜는 경고한다');
assert(codesOf(withBody(benefitLine), deadlineInfo).indexOf('date') < 0, '혜택 마감일이 과정 일정 경고로 섞이지 않는다');
var prewait = '2차 사전 대기는 9월, 2월에 우선 안내합니다. 9월 1차, 2월 2차.';
assert(codesOf(withBody(prewait)).indexOf('date') < 0 && codesOf(withBody(prewait), deadlineInfo).indexOf('benefitDate') < 0, '사전 대기 월 9월·2월과 차수는 날짜 오탐이 아니다');
var wrongDay = withBody('일정은 3월 8일입니다.\n' + benefitLine);
var wrongCodes = codesOf(wrongDay);
assert(wrongCodes.indexOf('date') >= 0, '과정 수업 날짜가 틀리면 여전히 경고한다');
assert(wrongCodes.indexOf('benefitDate') < 0, '빈 마감일 칸은 혜택 문장의 날짜를 경고하지 않는다');
var sameLine = withBody('개강은 3월 8일입니다. 연말 혜택은 12월 31일(목)까지입니다.');
var sameCodes = codesOf(sameLine, JSON.parse(JSON.stringify(info)));
assert(sameCodes.indexOf('date') >= 0, '같은 줄의 수업 날짜가 틀리면 혜택 문장과 나눠 잡는다');

if(fail){
  console.error(fail + ' assertion(s) failed');
  process.exit(1);
}
console.log('planner-cafe-tab-test: ok');
