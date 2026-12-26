/* node planner-channel-signal-test.js — 신호등 소스 · 게시일/점검일 · 확인 방식 · 죽은 화면 */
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
var planner = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var uiSrc = fs.readFileSync(path.join(dir, 'planner-status-ui.js'), 'utf8');
var shareHtml = fs.readFileSync(path.join(dir, 'share.html'), 'utf8');
assert(uiSrc.indexOf('function renderMeasureSectionHtml_') < 0, '주간 측정 입력 UI 제거');
assert(uiSrc.indexOf('function renderNotesSectionHtml_') < 0, '옛 메모 섹션 UI 제거');
assert(uiSrc.indexOf('function renderFactSheetHtml_') >= 0, '사실표는 유지');
assert(uiSrc.indexOf('function setOpsMeasureWeek_') < 0, '측정 저장은 현황 UI에 없음');
assert(planner.indexOf('function setOpsMeasureWeek_') >= 0, '측정 동기화 유틸은 유지');
assert(planner.indexOf('yaksuOpenChecklistStale') >= 0, '약수 오픈 체크리스트를 걸러냄');
assert(planner.indexOf('opsPastExternalReserveMs_') >= 0 && planner.indexOf('mergePublishSources') >= 0, '게시 표가 예약과 점검 기록을 합친다');
assert(planner.indexOf('data-metric="checked"') >= 0 && planner.indexOf('data-publish-source') >= 0, '최근 점검일과 출처 배지');
assert(uiSrc.indexOf('id="ops-weekly-check"') >= 0 && uiSrc.indexOf('data-weekly-save') >= 0 && uiSrc.indexOf('팀 로그인이 없습니다') >= 0, '주간 점검 폼과 로그인 안내');
assert(shareHtml.indexOf('checkMethod') < 0, 'share.html 은 확인 방식을 출력하지 않음');

function ymdOffset_(days){
  var d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  var p = function(n){ return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function mdOffset_(days){
  var d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return (d.getMonth() + 1) + '/' + d.getDate();
}
var todayYmd = ymdOffset_(0);
var todayMd = mdOffset_(0);
var yesterdayYmd = ymdOffset_(-1);
var twoDaysAgoYmd = ymdOffset_(-2);
var threeDaysAgoYmd = ymdOffset_(-3);
var notes = {
  'ch-blog': JSON.stringify({ lastPublishedAt: todayYmd, recent7dCount: 5, checkedAt: twoDaysAgoYmd + 'T12:00:00.000Z', memo: '최신 ' + mdOffset_(-10) }),
  'ch-ig_park': JSON.stringify({ memo: '인스타 최신 ' + todayMd }),
  'ch-threads': JSON.stringify({ lastPublishedAt: todayYmd, recent7dCount: 7, checkedAt: todayYmd + 'T01:00:00.000Z' }),
  'ch-aptner': JSON.stringify({ lastPublishedAt: todayYmd, recent7dCount: 1 })
};
var keywordAds = {
  'ops-m-26': { report: { blog: { posts: [
    { at: threeDaysAgoYmd, title: '옛 글' },
    { at: todayYmd, title: '오늘 글' }
  ] } } }
};
var published = {
  d1: {
    catId: 0,
    tabPublished: { insta: yesterdayYmd },
    externalReserve: { insta: { at: ymdOffset_(3) + 'T03:00:00.000Z' } },
    channelPlan: { threads: { at: todayYmd } }
  },
  d2: { catId: 0, externalReserve: { insta: { at: ymdOffset_(2) + 'T03:00:00.000Z' } } }
};
var ctx = {
  console: console,
  window: {},
  document: {
    getElementById: function(){ return null; },
    addEventListener: function(){},
    createElement: function(){ return { style: {}, appendChild: function(){} }; },
    head: { appendChild: function(){} }
  },
  localStorage: { getItem: function(){ return null; }, setItem: function(){} },
  escapeHtml: function(s){
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },
  setTimeout: function(){},
  Date: Date,
  Intl: Intl,
  Math: Math,
  parseInt: parseInt,
  isNaN: isNaN,
  state: { published: published },
  notes: notes,
  keywordAds: keywordAds
};
ctx.window = ctx;
ctx.getOpsManualState_ = function(){ return { notes: ctx.notes, keywordAds: ctx.keywordAds, checkedAt: {} }; };
ctx.getOpsMarketingSeed_ = function(){ return ctx.OPS_MARKETING_SEED; };
vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync(path.join(dir, 'planner-status-rules.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(dir, 'ops-marketing-seed.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(dir, 'share-data.js'), 'utf8') + '\n' +
  uiSrc,
  ctx
);
assert(typeof ctx.renderMeasureSectionHtml_ === 'undefined', '측정 함수가 실행 환경에 없음');
assert(typeof ctx.renderNotesSectionHtml_ === 'undefined', '메모 섹션 함수가 실행 환경에 없음');
assert(typeof ctx.renderFactSheetHtml_ === 'function', '사실표 함수는 있음');

function rowHtml(ids){
  return ctx.renderOpsChannelBoardHTML_('ops-m-26', { contentRows: [] }, { ids: ids, bare: true, hideTasks: true });
}
var blog = rowHtml(['blog']);
assert(blog.indexOf('ops-ch-method-auto') >= 0 && blog.indexOf('>자동<') >= 0, '블로그 자동 배지');
assert(blog.indexOf('최근 게시일 ' + todayMd) >= 0, '블로그 최근 게시일');
assert(blog.indexOf('최근 점검일 ' + mdOffset_(-2)) >= 0, '블로그 최근 점검일');
assert(blog.indexOf('이번 주 5/7') >= 0, '노트 7일 건수');
assert(blog.indexOf('점검 기록 없음') < 0 && blog.indexOf('미설정') < 0, '게시가 있는 블로그는 빨강 미점검·미설정이 아님');

ctx.notes['ch-blog'] = JSON.stringify({});
var rssOnly = rowHtml(['blog']);
assert(rssOnly.indexOf('최근 게시일 ' + todayMd) >= 0, 'RSS 최신 게시일');
assert(rssOnly.indexOf('최근 점검일 미확인') >= 0, '점검 기록이 없으면 미확인');
assert(rssOnly.indexOf('이번 주 2/7') >= 0 || rssOnly.indexOf('이번 주 1/7') >= 0, 'RSS 7일 건수');
ctx.notes['ch-blog'] = notes['ch-blog'];

var insta = rowHtml(['ig_park']);
assert(insta.indexOf('ops-ch-method-audit') >= 0 && insta.indexOf('>점검<') >= 0, '인스타 점검 배지');
assert(insta.indexOf('최근 게시일 ' + todayMd) >= 0, '메모 날짜가 최근 게시일');
assert(insta.indexOf('최근 점검일 미확인') >= 0, '인스타 점검일 없음');
assert(insta.indexOf('점검 기록 없음') < 0, '메모 게시가 있으면 점검 없음으로 빨갛지 않음');

var threads = rowHtml(['threads']);
assert(threads.indexOf('최근 게시일 ' + todayMd) >= 0 && threads.indexOf('최근 점검일 ' + todayMd) >= 0, '쓰레드 게시일과 점검일');
assert(threads.indexOf('이번 주 7/7') >= 0, '쓰레드 7일 건수');
assert(threads.indexOf('#047857') >= 0, '목표를 채우면 초록');

var aptner = rowHtml(['aptner']);
assert(aptner.indexOf('ops-ch-method-manual') >= 0 && aptner.indexOf('>수동<') >= 0, '아파트너 수동 배지');
assert(aptner.indexOf('최근 게시일 ' + todayMd) >= 0, '수동 채널도 확인된 게시일은 표시');
assert(aptner.indexOf('>미설정<') < 0, '게시가 있는 수동 채널은 미설정이 아님');

ctx.notes['ch-aptner'] = JSON.stringify({});
var aptnerEmpty = rowHtml(['aptner']);
assert(aptnerEmpty.indexOf('>미확인<') >= 0 && aptnerEmpty.indexOf('>미설정<') < 0, '빈 수동 채널은 미확인');
assert(aptnerEmpty.indexOf('최근 게시일 -') >= 0 && aptnerEmpty.indexOf('최근 점검일 미확인') >= 0, '둘 다 없으면 게시일은 -, 점검일은 미확인');
assert(aptnerEmpty.indexOf('점검 기록 없음') < 0, '수동 미확인은 오류 문구가 아님');

var place = rowHtml(['place_jakjeon']);
assert(place.indexOf('ops-ch-method-audit') >= 0, '인천 플레이스 점검 배지');
var input = ctx.buildChannelInput_({ id: 'ig_park', keys: ['insta'], cats: [0, 1, 2, 3, 4, 5], perWeek: 7, established: true, checkMethod: 'audit' }, {}, null);
assert(input.n7 >= 1 && input.scheduled >= 1, '지난 발행완료와 앞으로의 예약을 함께 센다');

var ads = ctx.renderOpsBranchAdsHTML_('all');
assert((ads.match(/data-ads-compact=/g) || []).length === 4, '보고서가 없으면 지점별 네이버·구글 네 줄');
assert((ads.match(/ops-ch-method-manual/g) || []).length === 4, '광고 네 곳 수동 배지');
assert(ads.indexOf('약수점') >= 0 && ads.indexOf('인천점') >= 0, '지점 이름');
assert(ads.indexOf('가동 여부 미확인') >= 0, '빈 광고는 가동 미확인');
assert(ads.indexOf('네이버 노출 키워드') < 0 && ads.indexOf('직접 입력') < 0, '빈 광고 상세 표는 없음');
ctx.renderOpsMarketingPanelHTML_ = function(id){ return '<div class="full-report">' + id + '</div>'; };
ctx.keywordAds['ops-y-26'] = { report: { generatedAt: todayYmd + 'T00:00:00.000Z', naver: { campaign: { on: true, name: '약수' }, stats7: { imp: 3, clk: 1, cost: 100 } } } };
var mixed = ctx.renderOpsBranchAdsHTML_('all');
assert(mixed.indexOf('full-report') >= 0 && mixed.indexOf('ops-y-26') >= 0, '수치가 있으면 상세를 유지');
assert(mixed.indexOf('data-ads-item="ops-j-26"') >= 0, '수치 없는 인천은 요약만');

['common', 'branch', 'edu'].forEach(function(tab){
  var html = '';
  ctx.getOpsPromoTab_ = function(){ return tab; };
  ctx.getOpsBranchFilter_ = function(){ return 'all'; };
  try { html = ctx.renderOpsPromoLayoutHTML_(); }
  catch(e){ html = 'THROW ' + e.message; }
  assert(html.indexOf('THROW') !== 0, tab + ' 탭 렌더: ' + html.slice(0, 180));
  assert(html.indexOf('data-ops-tab="' + tab + '"') >= 0, tab + ' 탭 표시');
});
var common = ctx.renderOpsCommonTabHTML_();
assert(common.indexOf('프로필 링크 허브') >= 0 && common.indexOf('>자동<') >= 0 && common.indexOf('>점검<') >= 0, '공통 탭 배지');
var edu = ctx.renderOpsEduTabHTML_();
assert(edu.indexOf('물작메') >= 0 && edu.indexOf('ops-ch-method-audit') >= 0, '교육 탭 점검 배지');
assert(common.indexOf('0507') < 0 && edu.indexOf('0507') < 0, '현황 탭에 전화 없음');
var eduMore = ctx.renderOpsChannelBoardHTML_('ops-m-26', { contentRows: [] }, { ids: ['edu_goodjob', 'edu_hoho', 'edu_sunbaakim'], bare: true, hideTasks: true });
assert(eduMore.indexOf('최근 게시일 12/2') >= 0, '시드 게시일이 교육 홍보 줄에 보임');
var sunbaakimRow = ctx.renderOpsChannelBoardHTML_('ops-m-26', { contentRows: [] }, { ids: ['edu_sunbaakim'], bare: true, hideTasks: true });
assert(sunbaakimRow.indexOf('최근 게시일 -') >= 0 && sunbaakimRow.indexOf('최근 게시일 12/2') < 0 && sunbaakimRow.indexOf('최근 게시일 11/23') < 0, '필요행 가입일은 최근 게시일이 아님');
assert(ctx.readChannelCare_('edu_goodjob').lastPublishedAt === '2026-12-02' && /1공고 1게시/.test(ctx.readChannelCare_('edu_goodjob').memo) && /과정당 1건/.test(ctx.readChannelCare_('edu_goodjob').memo), '저장 기록이 없으면 굿잡피티 시드');
assert(ctx.readChannelCare_('edu_hoho').memo.indexOf('40730427') >= 0 && /매주 1회/.test(ctx.readChannelCare_('edu_hoho').memo) && ctx.readChannelCare_('edu_sunbaakim').memo.indexOf('가입 완료') >= 0, '저장 기록이 없으면 호호요가·필요행 시드 메모');
assert(!ctx.readChannelCare_('edu_sunbaakim').lastPublishedAt, '필요행은 시드 게시일이 없음');
var prevGet = ctx.localStorage.getItem;
ctx.localStorage.getItem = function(k){
  if(k === 'ht_ops_status_ui_v1') return JSON.stringify({ openChannels: { edu_goodjob: true, edu_hoho: true, edu_sunbaakim: true } });
  return prevGet(k);
};
var eduOpen = ctx.renderOpsChannelBoardHTML_('ops-m-26', { contentRows: [] }, { ids: ['edu_goodjob', 'edu_hoho', 'edu_sunbaakim'], bare: true, hideTasks: true });
assert(eduOpen.indexOf('1854') >= 0 && eduOpen.indexOf('40730427') >= 0 && eduOpen.indexOf('가입 완료') >= 0, '시드 운영 메모가 교육 홍보 상세에 보임');
ctx.notes['ch-edu_goodjob'] = JSON.stringify({ lastPublishedAt: todayYmd, memo: '기기에서 적은 메모' });
var kept = ctx.readChannelCare_('edu_goodjob');
assert(kept.lastPublishedAt === todayYmd && kept.memo === '기기에서 적은 메모', '저장한 게시일·메모는 시드보다 우선');
var keptHtml = ctx.renderOpsChannelBoardHTML_('ops-m-26', { contentRows: [] }, { ids: ['edu_goodjob'], bare: true, hideTasks: true });
assert(keptHtml.indexOf('최근 게시일 ' + todayMd) >= 0 && keptHtml.indexOf('기기에서 적은 메모') >= 0 && keptHtml.indexOf('1공고 1게시') >= 0, '저장 게시일·메모는 보이고 시드 운영 기준은 남음');
delete ctx.notes['ch-edu_goodjob'];
ctx.notes['ch-edu_sunbaakim'] = JSON.stringify({ memo: '등업 신청함' });
assert(ctx.readChannelCare_('edu_sunbaakim').memo === '등업 신청함' && ctx.readChannelCare_('edu_sunbaakim').lastPublishedAt == null, '필요행 저장 메모는 유지하고 게시일은 비움');
delete ctx.notes['ch-edu_sunbaakim'];
ctx.localStorage.getItem = prevGet;

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('planner-channel-signal-test ok');
