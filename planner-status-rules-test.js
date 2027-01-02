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
assert(yaksu.kind === 'both' && yaksu.lines.join('\n').indexOf(urls.yaksu) >= 0 && yaksu.lines.join('\n').indexOf(urls.incheon) >= 0, '약수 라벨이어도 약수·인천 링크를 함께');
var incheon = R.pickBlogBookingFooter(1, '인천', urls);
assert(incheon.kind === 'both' && incheon.lines.join('\n').indexOf(urls.incheon) >= 0 && incheon.lines.join('\n').indexOf(urls.yaksu) >= 0, '인천 라벨이어도 두 지점 링크');
var missing = R.pickBlogBookingFooter(1, '', urls);
assert(missing.kind === 'both' && missing.lines.indexOf(urls.yaksu) >= 0 && missing.lines.indexOf(urls.incheon) >= 0 && !missing.hint, '라벨이 없어도 두 지점 링크');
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
assert(JSON.stringify(R.opsUiSyncKeys('channel-open')) === '[]', '채널 펼치기는 동기화 키 없음');

var fresh = R.channelLight({ enabled: true, established: true, checkedAt: '2026-12-01', checkAgeDays: 2, perWeek: 2, n7: 2, scheduled: 0 });
assert(fresh.color === 'green', '점검이 최근이고 목표를 채우면 초록');
var missed = R.channelLight({ enabled: true, established: true, checkedAt: '2026-12-01', checkAgeDays: 3, perWeek: 2, n7: 0, scheduled: 1 });
assert(missed.color === 'yellow' && missed.reasonId === 'schedule', '목표 미달에 예약이 있으면 노랑');
var dead = R.channelLight({ enabled: true, established: true, perWeek: 2, n7: 0, scheduled: 0 });
assert(dead.color === 'red' && dead.reasonId === 'no-check', '점검 기록이 없으면 빨강');
var stale = R.channelLight({ enabled: true, established: true, checkedAt: '2026-11-01', checkAgeDays: 30, perWeek: 1, n7: 1, scheduled: 0 });
assert(stale.color === 'red' && stale.reasonId === 'check-stale', '점검 21일을 넘으면 빨강');
var blank = R.channelLight({ enabled: true, established: false });
assert(blank.color === 'unset', '기록 없는 신규 채널은 미설정');
var prep = R.channelLight({ enabled: false, established: false });
assert(prep.color === 'prep', '끈 채널은 준비 중');
var marked = R.channelLight({ enabled: true, established: false, manualDoneDays: 0 });
assert(marked.color === 'green' && marked.reason === '발행 완료' && marked.reasonId === 'manual-done', '직접 발행 완료는 초록');
var markedOld = R.channelLight({ enabled: true, established: false, manualDoneDays: 20 });
assert(markedOld.reasonId !== 'manual-done', '오래된 발행 기록은 초록으로 고정하지 않음');
var posted = R.channelLight({ enabled: true, established: true, perWeek: 7, n7: 6, lastPostDays: 0, scheduled: 0 });
assert(posted.color === 'yellow' && posted.reasonId === 'target', '점검 기록이 없어도 최근 게시가 있으면 게시 수로 판단');
var postedFull = R.channelLight({ enabled: true, established: true, perWeek: 2, n7: 2, lastPostDays: 1, scheduled: 0 });
assert(postedFull.color === 'green' && postedFull.reasonId === 'ok', '목표를 채운 최근 게시는 점검 없이도 초록');
var manualBlank = R.channelLight({ enabled: true, established: false, checkMethod: 'manual' });
assert(manualBlank.color === 'idle' && manualBlank.reason === '미확인' && manualBlank.reasonId === 'unverified', '수동 채널의 빈 기록은 미확인');
var manualLive = R.channelLight({ enabled: true, established: true, checkMethod: 'manual', perWeek: 1, n7: 0, scheduled: 0 });
assert(manualLive.color === 'idle' && manualLive.reasonId !== 'no-check', '확인할 수 없는 수동 채널은 점검 없음 빨강이 아님');
var manualAds = R.channelLight({ enabled: true, established: true, kind: 'ads', checkMethod: 'manual', hasAnyRecord: false });
assert(manualAds.color === 'idle' && manualAds.reason === '미확인', '보고서 없는 수동 광고는 미확인');
var nowMs = new Date(2026, 11, 11, 15, 0, 0, 0).getTime();
var fromNote = R.resolveChannelPublish({ now: nowMs, lastPublishedAt: '2026-12-11', recent7dCount: '4', memo: '최신 12/01' });
assert(fromNote.n7 === 4 && new Date(fromNote.lastMs).getDate() === 11, 'lastPublishedAt과 recent7dCount가 메모보다 우선');
var fromMemo = R.resolveChannelPublish({ now: nowMs, memo: '블로그 최신 12/11' });
assert(fromMemo.lastMs && new Date(fromMemo.lastMs).getMonth() === 11 && new Date(fromMemo.lastMs).getDate() === 11 && fromMemo.n7 >= 1, '메모의 최신 12/11');
var isoMemo = R.resolveChannelPublish({ now: nowMs, memo: '확인 2026-12-10, 그 전 12월 1일' });
assert(isoMemo.lastMs && new Date(isoMemo.lastMs).getDate() === 10, '메모의 가장 늦은 날짜');
var merged = R.resolveChannelPublish({
  now: nowMs,
  statLast: new Date(2026, 11, 9, 12).getTime(),
  statN7: 2,
  posts: [{ at: '2026-12-11', key: 'd1:blog' }, { at: '2026-12-08', key: 'd2:blog' }]
});
assert(merged.n7 >= 2 && new Date(merged.lastMs).getDate() === 11, 'RSS 집계와 플래너 게시 중 늦은 날·유효 건수');
var futureIgnored = R.resolveChannelPublish({ now: nowMs, posts: [{ ms: new Date(2026, 11, 20, 12).getTime(), key: 'future' }] });
assert(futureIgnored.lastMs == null && futureIgnored.n7 === 0, '오늘 이후 예약은 게시 건수에 넣지 않음');
var dec15 = new Date(2026, 11, 15, 12, 0, 0, 0).getTime();
var best = R.mergePublishSources({
  now: dec15,
  lastPublishedAt: '2026-12-13',
  recent7dCount: 7,
  manualPosts: [new Date(2026, 10, 7, 12).getTime()],
  reservePosts: [new Date(2026, 11, 20, 12).getTime(), new Date(2026, 11, 10, 12).getTime()],
  autoPosts: [new Date(2026, 11, 8, 12).getTime()]
});
assert(best.dateSource === 'note' && new Date(best.lastMs).getDate() === 13, '점검 기록이 발행완료보다 늦으면 최근 게시일은 점검 기록');
assert(best.n7 === 7 && best.countSource === 'note', '7일 건수는 점검 기록 건수를 쓴다');
assert(best.n30 >= 7 && best.count30Source === 'note', '30일도 점검 건수를 포함한다');
var reserveWins = R.mergePublishSources({
  now: nowMs,
  reservePosts: [new Date(2026, 11, 11, 9).getTime()],
  manualPosts: [new Date(2026, 10, 7, 12).getTime()]
});
assert(reserveWins.dateSource === 'reserve' && reserveWins.n7 === 1 && new Date(reserveWins.lastMs).getDate() === 11, '지난 예약은 게시로 센다');
assert(reserveWins.n7 === 1 && reserveWins.dateSource !== 'manual', '옛 발행완료가 더 이르면 예약이 최근 게시');
assert(R.yaksuOpenChecklistStale('ops-y-6', '') === true, '갱신 없는 약수 오픈 항목');
assert(R.yaksuOpenChecklistStale('ops-y-6', '2026-11-02T10:00:00.000Z') === true, '11/2 체크는 이후 갱신이 아님');
assert(R.yaksuOpenChecklistStale('ops-y-6', '2026-11-03T00:00:00.000Z') === false, '11/3 이후 체크는 유지');
assert(R.yaksuOpenChecklistStale('ops-y-23', '') === false && R.yaksuOpenChecklistStale('ops-y-25', '2026-10-01') === false, '광고 운영 항목은 숨기지 않음');
assert(R.yaksuOpenChecklistStale('ops-y-10', '') === false && R.yaksuOpenChecklistStale('ops-j-6', '') === false, '운영·인천 항목은 유지');
var task = R.channelTask({ id: 'blog', label: '네이버 블로그', owner: '발행이', light: dead }, '2026-12-01');
assert(task.id === 'blog:no-check' && task.priority === 'today' && task.owner === '발행이' && task.dueDate === '2026-12-01', '할 일 id가 안정적');
var cared = R.noteLightChange({ lightLog: [{ at: 'a', color: 'red' }] }, 'red', 'b');
assert(cared.lightLog.length === 1, '같은 색은 다시 쌓지 않음');
var changed = R.noteLightChange(cared, 'green', 'c');
assert(changed.lightLog.length === 2 && changed.lightLog[1].color === 'green', '색이 바뀌면 날짜를 남김');

var seedContext = {};
vm.createContext(seedContext);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'ops-marketing-seed.js'), 'utf8'), seedContext);
var board = seedContext.OPS_MARKETING_SEED.channelBoard;
function methodOf(id){
  var row = board.channels.filter(function(ch){ return ch.id === id; })[0];
  return row && row.checkMethod;
}
assert(methodOf('blog') === 'auto', '블로그는 자동');
['ig_park', 'ig_movement', 'ig_cmt', 'ig_face', 'threads', 'link_hub', 'youtube', 'place_yaksu', 'place_jakjeon', 'karrot_yaksu', 'karrot_jakjeon', 'kakao_yaksu', 'kakao_jakjeon', 'cafe_muljak', 'cafe_ifc', 'cafe_cmt', 'cafe_real'].forEach(function(id){
  assert(methodOf(id) === 'audit', id + ' 는 점검');
});
['aptner', 'ads_naver', 'ads_google', 'edu_goodjob', 'edu_hoho', 'edu_pilali', 'edu_undongin', 'edu_pincha', 'edu_sunbaakim', 'edu_beauty'].forEach(function(id){
  assert(methodOf(id) === 'manual', id + ' 는 수동');
});
var edu = board.channels.filter(function(ch){ return ch.group === 'edu'; });
assert(board.groups.some(function(g){ return g.id === 'edu' && g.title === '전문가 교육 홍보'; }), '전문가 교육 홍보 그룹');
assert(edu.length === 7, '물작메를 커뮤니티로 합친 뒤 교육 홍보는 일곱 곳');
assert(!edu.some(function(ch){ return ch.id === 'edu_spodream'; }), '스포드림은 없음');
assert(!board.channels.some(function(ch){ return ch.id === 'edu_muljak'; }), '물작메 교육 줄은 커뮤니티와 합침');
assert(edu.filter(function(ch){ return ch.id === 'edu_goodjob' || ch.id === 'edu_hoho' || ch.id === 'edu_pilali' || ch.id === 'edu_undongin' || ch.id === 'edu_pincha' || ch.id === 'edu_sunbaakim' || ch.id === 'edu_beauty'; }).length === 7, '남긴 일곱 채널');
var muljak = board.channels.filter(function(ch){ return ch.id === 'cafe_muljak'; });
assert(muljak.length === 1 && muljak[0].group === 'community' && /10913751/.test(muljak[0].href), '물작메 카페는 커뮤니티에 하나');
assert(/매주 화 CMT · 목 Re:Al · 직접 게시/.test(muljak[0].note) && /매주 1회/.test(muljak[0].note) && !/격주/.test(muljak[0].note), '물작메 노트');
assert(muljak[0].cardCats.join(',') === '3,5', '물작메는 CMT·Re:Al');
assert(board.channels.filter(function(ch){ return /10913751/.test(ch.href || ''); }).length === 1, '같은 카페 주소는 한 줄');
assert(!board.channels.some(function(ch){ return /linkedin|링크드인/.test(ch.id + ch.label); }), '링크드인 항목은 어느 그룹에도 없음');
assert(board.channels.some(function(ch){ return ch.id === 'x' && ch.group === 'global'; }), 'X는 해외 그룹에 남음');
assert(board.channels.some(function(ch){ return ch.id === 'gbp' && ch.group === 'global'; }), '구글 비즈니스 프로필은 해외 그룹에 남음');
assert(board.channels.some(function(ch){ return ch.id === 'en_blog' && ch.group === 'global'; }), '영문 블로그는 해외 그룹에 남음');
assert(board.channels.some(function(ch){ return ch.id === 'en_ig' && ch.group === 'global'; }), '인스타 영문은 해외 그룹에 남음');
assert(board.channels.filter(function(ch){ return ch.label === '유튜브 @dr.face_body_mind'; }).length === 1, '유튜브는 한 줄');
var yt = board.channels.filter(function(ch){ return ch.id === 'youtube'; })[0];
var ytItems = R.CHECKLISTS[yt.checklist].map(function(item){ return item.label; });
assert(ytItems.indexOf('전문가 과정 소개 영상') >= 0 && ytItems.indexOf('재생목록') >= 0, '유튜브 점검에 과정 영상·재생목록');
assert(ytItems.indexOf('외부 링크·온라인 문진 유입 확인') >= 0, '유튜브 점검에 외부 링크·온라인 문진');
['sns', 'news', 'community'].forEach(function(list){
  var labels = R.CHECKLISTS[list].map(function(item){ return item.label; });
  assert(labels.indexOf('외부 링크·온라인 문진 유입 확인') >= 0, list + ' 체크리스트에 유입 확인');
  assert(labels.indexOf('예약 게시가 실제로 올라갔는지 확인') >= 0, list + ' 체크리스트에 예약 게시 확인');
});
var up = R.weekMetricTrend(5, 3);
var flat = R.weekMetricTrend(10, 10);
var down = R.weekMetricTrend(2, 4);
var none = R.weekMetricTrend(4, null);
assert(up.delta === 2 && up.label === '상승' && R.formatWeekMetricTrend('7일 건수', up) === '7일 건수 5 (직전 주 3, +2, 상승)', '상승 증감');
assert(flat.delta === 0 && flat.label === '유지', '유지');
assert(down.delta === -2 && down.label === '하락' && R.formatWeekMetricTrend('AI 브리핑 노출', down).indexOf('-2, 하락') >= 0, '하락 증감');
assert(none.label === '직전 주 기록 없음' && R.weekMetricTrend('', 3) == null, '빈 수치와 직전 주 없음');
var baseUp = R.weekMetricBaseline(7, [3, 4, 5, 4]);
assert(baseUp.average === 4 && baseUp.delta === 3 && baseUp.label === '상승' && R.formatWeekMetricBaseline('7일 건수', baseUp) === '7일 건수 7 (4주 평균 4, +3, 상승)', '4주 평균 대비 상승');
var baseShort = R.weekMetricBaseline(7, [3, 4, 5]);
assert(baseShort.label === '기준선 부족' && R.formatWeekMetricBaseline('검색 노출', baseShort) === '검색 노출 7 (기준선 부족)', '4주가 안 되면 기준선 부족');
assert(R.decisionResultOverdue({ resultDue: '2026-12-10', result: '' }, '2026-12-19') === true, '결과 확인일이 지나고 결과가 비면 경고');
assert(R.decisionResultOverdue({ resultDue: '2026-12-19', result: '' }, '2026-12-19') === false, '확인일 당일은 아직 지나지 않음');
assert(R.decisionResultOverdue({ resultDue: '2026-12-10', result: '저장 유지' }, '2026-12-19') === false, '결과가 있으면 경고 없음');
assert(R.profileCheckOverdue('', Date.now(), 30) === true, '프로필 점검일이 없으면 표시');
assert(R.profileCheckOverdue('2026-11-01T12:00:00', new Date(2026, 11, 19, 12).getTime(), 30) === true, '프로필 점검 30일 경과');
assert(R.profileCheckOverdue(new Date(2026, 11, 1, 12).toISOString(), new Date(2026, 11, 19, 12).getTime(), 30) === false, '30일 안 프로필 점검은 표시하지 않음');
var nowMs = new Date(2026, 11, 19, 12).getTime();
assert(R.checkPastLimit('2026-12-11T12:00:00', nowMs, 7) === true, '8일은 7일을 넘음');
assert(R.checkPastLimit(new Date(2026, 11, 12, 12).toISOString(), nowMs, 7) === false, '딱 7일은 넘지 않음');
assert(R.checkPastLimit('', nowMs, 7) === false, '점검일이 없으면 경과로 보지 않음');
assert(R.weekKeyOf('2026-12-19') === R.weekKeyOf('2026-12-14') && R.weekKeyOf('2026-12-13') !== R.weekKeyOf('2026-12-14'), '주는 월요일부터');
edu.forEach(function(ch){
  var started = ch.id === 'edu_goodjob' || ch.id === 'edu_hoho';
  assert(ch.botPost === false && ch.established === started, ch.id + (started ? ' 는 직접 게시·설정됨' : ' 는 직접 게시·미설정 시작'));
  assert(ch.enabled === true && ch.manualPost === true && ch.href, ch.id + ' 링크와 직접 게시');
  assert(R.channelLight({ enabled: true, established: false }).color === 'unset', ch.id + ' 신호는 미설정');
  var labels = R.CHECKLISTS[ch.checklist].map(function(item){ return item.label; }).join(' ');
  assert(labels.indexOf('가입·등업 상태') >= 0 && labels.indexOf('문의 유입 확인') >= 0, ch.id + ' 점검 항목');
  assert(labels.indexOf('쪽지') < 0, ch.id + ' 에 쪽지 항목 없음');
});
var goodjob = edu.filter(function(ch){ return ch.id === 'edu_goodjob'; })[0];
var hoho = edu.filter(function(ch){ return ch.id === 'edu_hoho'; })[0];
var pilali = edu.filter(function(ch){ return ch.id === 'edu_pilali'; })[0];
var undongin = edu.filter(function(ch){ return ch.id === 'edu_undongin'; })[0];
var pincha = edu.filter(function(ch){ return ch.id === 'edu_pincha'; })[0];
var sunbaakim = edu.filter(function(ch){ return ch.id === 'edu_sunbaakim'; })[0];
assert(goodjob.lastPublishedAt === '2026-12-02' && /1854/.test(goodjob.note) && /1공고 1게시/.test(goodjob.note) && /원장님 OK/.test(goodjob.note) && /과정당 1건/.test(goodjob.note) && /중복 게시 금지/.test(goodjob.note), '굿잡피티 게시 이력과 운영 기준');
assert(hoho.lastPublishedAt === '2026-12-02' && /lecture\/40730427/.test(hoho.note) && /매주 1회/.test(hoho.note) && /2MB/.test(hoho.note) && !/격주/.test(hoho.note), '호호요가 게시 이력과 운영 기준');
assert(pilali.established === false && /pilali\.com\/workshop/.test(pilali.href) && /매주 1회/.test(pilali.note), '필라리 매주 1회');
assert(undongin.established === false && /undongin\.com/.test(undongin.href) && /매주 1회/.test(undongin.note), '운동인 매주 1회');
assert(pincha.established === false && /pincha\.app\/workshops/.test(pincha.href) && /매주 1회/.test(pincha.note), 'pincha 매주 1회');
var igPark = board.channels.filter(function(ch){ return ch.id === 'ig_park'; })[0];
assert(igPark && /2주에 한 번/.test(igPark.note) && /프로필 링크 한 줄/.test(igPark.note), '대표 인스타 2주 집중 홍보');
assert(sunbaakim.established === false && !sunbaakim.lastPublishedAt && /2026-12-02 가입/.test(sunbaakim.note) && /등업/.test(sunbaakim.note) && /대체 운동 강사/.test(sunbaakim.note), '필요행은 등업 전 메모');
assert(!/\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}/.test(sunbaakim.memo || ''), '필요행 시드 메모는 가입일을 게시일로 읽히게 두지 않음');
assert(goodjob.memo.indexOf('1854') >= 0 && hoho.memo.indexOf('40730427') >= 0 && sunbaakim.memo.indexOf('가입 완료') >= 0, '교육 채널 시드 메모');
var eduText = edu.map(function(ch){ return (ch.note || '') + (ch.memo || '') + ch.label; }).join('\n');
assert(!/교정|한 번에|끝내기|페이스리프트|펴는|완치|진료|더웰니스|경락/.test(eduText), '교육 채널 문구에 금지어 없음');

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
