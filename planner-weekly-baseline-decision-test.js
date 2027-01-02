/* node planner-weekly-baseline-decision-test.js
 * 주간 점검 4주 평균 · 결정 기록 · 월간 프로필 점검. 기존 직전 주 비교는 유지한다.
 */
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
var ui = fs.readFileSync(path.join(dir, 'planner-status-ui.js'), 'utf8');
var notes = {};
var queued = [];
var store = {};
var ctx = {
  console: console,
  window: {},
  document: {
    getElementById: function(){ return null; },
    querySelector: function(){ return null; },
    querySelectorAll: function(){ return []; },
    addEventListener: function(){},
    createElement: function(){ return { style: {}, appendChild: function(){}, setAttribute: function(){} }; },
    head: { appendChild: function(){} },
    body: { appendChild: function(){} }
  },
  localStorage: {
    getItem: function(k){ return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function(k, v){ store[k] = String(v); }
  },
  escapeHtml: function(s){
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },
  setTimeout: function(fn){ if(typeof fn === 'function') fn(); },
  Date: Date,
  Intl: Intl,
  Math: Math,
  parseInt: parseInt,
  isNaN: isNaN,
  Promise: Promise,
  fetch: function(){ return Promise.resolve({ ok: false, text: function(){ return Promise.resolve(''); } }); },
  state: { published: {} },
  notes: notes,
  queued: queued
};
ctx.window = ctx;
ctx.getOpsManualState_ = function(){ return { notes: ctx.notes, keywordAds: {}, checkedAt: {} }; };
ctx.getOpsMarketingSeed_ = function(){ return ctx.OPS_MARKETING_SEED; };
ctx.setOpsSingleNote_ = function(id, note){
  if(note) ctx.notes[id] = note;
  else delete ctx.notes[id];
  ctx.queued.push('ops:note:' + id);
};
ctx.getOpsPromoTab_ = function(){ return 'common'; };
ctx.getOpsBranchFilter_ = function(){ return 'all'; };
ctx.setAppToast = function(msg){ ctx.toast = msg; };
vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync(path.join(dir, 'planner-status-rules.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(dir, 'planner-banned-words.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(dir, 'ops-marketing-seed.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(dir, 'share-data.js'), 'utf8') + '\n' +
  ui,
  ctx
);

var R = ctx.PlannerStatusRules;
var thisWeek = R.weekKeyOf(Date.now());
function weekAt_(weeksAgo){
  var week = R.ymdAdd(thisWeek, -7 * weeksAgo);
  return { week: week, at: week + 'T12:00:00.000Z' };
}
ctx.notes['ch-blog'] = JSON.stringify({
  lastPublishedAt: R.ymdAdd(thisWeek, 1),
  recent7dCount: 7,
  metrics: { search: 12, aiBrief: 2 },
  checkedAt: new Date().toISOString(),
  weekLog: [1, 2, 3, 4].map(function(n, i){
    var row = weekAt_(n);
    return { at: row.at, week: row.week, recent7dCount: 3 + i, metrics: { search: 8, aiBrief: 1 } };
  })
});
var baseline = ctx.opsWeekBaselineText_(['blog']).join('\n');
assert(baseline.indexOf('4주 평균') >= 0 && baseline.indexOf('7일 건수 7') >= 0, '4주 기록이 있으면 평균 대비를 보여 줌');
assert(baseline.indexOf('검색 노출 12') >= 0, '검색 노출도 같은 4주 기간으로 비교');
var prev = ctx.opsWeekDeltaText_(['blog']).join('\n');
assert(prev.indexOf('직전 주') >= 0, '직전 주 대비는 유지');

ctx.notes['ch-ig_park'] = JSON.stringify({
  recent7dCount: 4,
  checkedAt: new Date().toISOString(),
  weekLog: [weekAt_(1), weekAt_(2)].map(function(row){
    return { at: row.at, week: row.week, recent7dCount: 2, metrics: {} };
  })
});
var short = ctx.opsWeekBaselineText_(['ig_park']).join('\n');
assert(short.indexOf('기준선 부족') >= 0, '4주가 안 되면 기준선 부족');

var html = ctx.renderOpsWeeklyCheckHTML_();
assert(html.indexOf('data-weekly-decision="blog"') >= 0 && html.indexOf('유지') >= 0 && html.indexOf('수정') >= 0 && html.indexOf('시험') >= 0, '결정 칸');
assert(html.indexOf('첫 행동') >= 0 && html.indexOf('담당') >= 0 && html.indexOf('결과 확인일') >= 0, '첫 행동·담당·결과 확인일');
assert(html.indexOf('채널 지표 숫자') >= 0 && html.indexOf('<details class="ops-weekly-fold"') >= 0, '숫자 많은 지표는 접음');
assert(html.indexOf('월 1회 프로필 점검') >= 0 && html.indexOf('소개글') >= 0 && html.indexOf('고정 게시물') >= 0 && html.indexOf('링크 작동') >= 0 && html.indexOf('하이라이트') >= 0 && html.indexOf('새 기능 시험') >= 0, '월간 프로필 점검 항목');
assert(html.indexOf('비교 기간은 모든 채널이 같습니다') >= 0 && html.indexOf('직전 4주 주평균') >= 0, '비교 기간 안내');
assert(html.indexOf('data-weekly-baseline="blog"') >= 0, '폼에 4주 평균 대비');

var kept = ctx.applyOpsChannelAudit_('blog', {
  lastPublishedAt: R.ymdAdd(thisWeek, 1),
  recent7dCount: '7',
  memo: '유지',
  metrics: { search: 12, aiBrief: 2 },
  decision: { choice: 'modify', action: '훅만 바꿈', owner: '서치', resultDue: '2026-12-01', result: '' }
});
var blogNote = JSON.parse(ctx.notes['ch-blog']);
assert(kept.ok && blogNote.decision && blogNote.decision.choice === 'modify' && blogNote.decision.owner === '서치', '결정 기록을 ops:note 에 저장');
assert(ctx.queued.indexOf('ops:note:ch-blog') >= 0, '결정 기록도 기존 ops:note 키');
assert(blogNote.weekLog && blogNote.weekLog.length >= 4, '기존 주간 기록은 유지');

var warnHtml = ctx.renderOpsWeeklyCheckHTML_();
assert(warnHtml.indexOf('결과 미확인') >= 0, '결과 확인일이 지나고 결과가 비면 경고');
assert(ctx.opsChannelCheckWarnHTML_('blog').indexOf('결과 미확인') >= 0, '최근 점검일 옆 경고 HTML');

var summary = ctx.opsAuditSummaryText_('week');
assert(summary.indexOf('[직전 주 대비]') >= 0, '요약에 직전 주 대비 유지');
assert(summary.indexOf('[지난 4주 평균 대비]') >= 0 && summary.indexOf('최근 7일 vs 직전 4주 주평균') >= 0, '요약에 4주 평균 대비');
assert(summary.indexOf('[결정 기록 · 결과 미확인]') >= 0 && summary.indexOf('결과 비어 있음') >= 0, '요약 복사에 결과 미확인');

ctx.notes['ch-threads'] = JSON.stringify({
  checkedAt: new Date().toISOString(),
  profileMonthly: { bio: true, pin: true, link: true, highlight: false, feature: false, checkedAt: '2026-11-01T12:00:00.000Z' }
});
var profileHtml = ctx.renderOpsWeeklyCheckHTML_();
assert(profileHtml.indexOf('30일 경과') >= 0, '프로필 점검 30일 경과 표시');
var profileSummary = ctx.opsAuditSummaryText_('week');
assert(profileSummary.indexOf('[월 1회 프로필 점검]') >= 0 && profileSummary.indexOf('30일 경과') >= 0, '요약에 월간 프로필 점검');

var analyze = ctx.renderOpsWeekDeltaHTML_({ wide: true, channelIds: ['blog'] });
assert(analyze.indexOf('직전 주 대비') >= 0 && analyze.indexOf('지난 4주 평균 대비') >= 0, '분석하기 결과에 두 비교');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('planner-weekly-baseline-decision-test ok');
