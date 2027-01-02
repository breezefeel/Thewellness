/* node planner-viewpoint-weekly-test.js
 * 원장 관점 작성 규칙 · 4주 기준선 · 결정 기록 · 월 1회 프로필 점검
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

var planner = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var ui = fs.readFileSync(path.join(dir, 'planner-status-ui.js'), 'utf8');
var rules = fs.readFileSync(path.join(dir, 'planner-status-rules.js'), 'utf8');
var guide = fs.readFileSync(path.join(dir, '콘텐츠_기준.md'), 'utf8');
var opsDoc = fs.readFileSync(path.join(dir, 'docs/업무현황.md'), 'utf8');
var css = fs.readFileSync(path.join(dir, 'planner.css'), 'utf8');

assert(planner.indexOf("id: 'director-view'") >= 0 && planner.indexOf('첫 문단에 원장 관점 한 문장이 있는가') >= 0, '검수 체크리스트에 원장 관점 항목');
assert(planner.indexOf('확인용이며 검수 마침을 막지 않는다') >= 0, '관점 항목은 확인용');
assert(planner.indexOf('이미 예약된 카드 본문은 이 규칙 때문에 자동으로 고치지 않습니다') >= 0, '예약 카드 본문은 자동 수정하지 않음');
assert(guide.indexOf('원장 관점 한 문장') >= 0 && guide.indexOf('원장이 확인한 문장만 쓴다') >= 0, '콘텐츠 기준에 관점 규칙');
assert(opsDoc.indexOf('최근 7일 vs 직전 4주 주평균') >= 0 && opsDoc.indexOf('기준선 부족') >= 0, '업무현황 문서에 기준선 비교');
assert(opsDoc.indexOf('결정(유지/수정/시험)') >= 0 && opsDoc.indexOf('결과 확인일') >= 0, '업무현황 문서에 결정 기록');
assert(opsDoc.indexOf('월 1회 프로필 점검') >= 0 && opsDoc.indexOf('30일이 지나면') >= 0, '업무현황 문서에 프로필 점검');
assert(css.indexOf('.ops-weekly-metrics') >= 0 && css.indexOf('.ops-check-warn') >= 0, '수치 접기와 경고 스타일');
assert(ui.indexOf('<details class="ops-weekly-metrics"') >= 0 && ui.indexOf('<details class="ops-weekly-metrics" open') < 0, '채널 수치는 기본으로 접힌 details');
assert(ui.indexOf('refreshOpsWeeklyCheckHTML_') >= 0 && ui.indexOf('try { refreshOpsWeeklyCheckHTML_(); }') >= 0, '저장 뒤 주간 점검 화면을 다시 그려 경고를 바로 보여 줌');
assert(rules.indexOf('baselineMetricTrend') >= 0 && rules.indexOf('decisionResultOverdue') >= 0, '기준선·결과 지연 규칙');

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

var modal = ctx.renderOpsWorkStatusModalHTML_();
assert(modal.indexOf('id="ops-weekly-decision-blog"') >= 0 && modal.indexOf('>유지<') >= 0 && modal.indexOf('>수정<') >= 0 && modal.indexOf('>시험<') >= 0, '결정 칸');
assert(modal.indexOf('id="ops-weekly-decision-action-blog"') >= 0 && modal.indexOf('첫 행동') >= 0, '첫 행동 칸');
assert(modal.indexOf('id="ops-weekly-decision-owner-blog"') >= 0 && modal.indexOf('담당') >= 0, '담당 칸');
assert(modal.indexOf('id="ops-weekly-decision-due-blog"') >= 0 && modal.indexOf('결과 확인일') >= 0, '결과 확인일 칸');
assert(modal.indexOf('id="ops-weekly-decision-result-blog"') >= 0, '결과 칸');
assert(modal.indexOf('data-weekly-metrics="threads"') >= 0 && modal.indexOf('<details class="ops-weekly-metrics"') >= 0, '쓰레드 수치는 접힘');
assert(modal.indexOf('소개글') >= 0 && modal.indexOf('고정 게시물') >= 0 && modal.indexOf('링크 작동') >= 0 && modal.indexOf('하이라이트') >= 0, '프로필 점검 항목');
assert(modal.indexOf('쓰레드 AMA') >= 0 && modal.indexOf('인스타 리포스트') >= 0, '새 기능 시험 예시');
assert(modal.indexOf('최근 7일 vs 직전 4주 주평균') >= 0, '비교 기간 안내');

var shortBase = ctx.opsBaselineDeltaText_(['blog']).join('\n');
assert(shortBase.indexOf('기준선 부족') >= 0 || shortBase === '', '기록이 없으면 기준선 부족이거나 수치 없음');

ctx.notes['ch-blog'] = JSON.stringify({
  lastPublishedAt: '2026-12-08',
  recent7dCount: 3,
  checkedAt: '2026-12-08T03:00:00.000Z',
  weekLog: [
    { at: '2026-12-01T03:00:00.000Z', week: '2026-11-30', recent7dCount: 3, metrics: { search: 4 } },
    { at: '2026-12-08T03:00:00.000Z', week: '2026-12-07', recent7dCount: 4, metrics: { search: 5 } },
    { at: '2026-12-15T03:00:00.000Z', week: '2026-12-14', recent7dCount: 5, metrics: { search: 6 } },
    { at: '2026-12-22T03:00:00.000Z', week: '2026-12-21', recent7dCount: 6, metrics: { search: 7 } }
  ],
  metrics: { search: 8 },
  decision: { choice: 'test', firstAction: '훅만 바꾸기', owner: '서치', resultCheckOn: '2026-12-30', result: '' },
  profileCheck: { bio: true, pinned: true, links: true, highlights: false, newFeature: false, checkedAt: '2026-11-20T03:00:00.000Z' }
});
ctx.notes['ch-blog'] = JSON.stringify(Object.assign(JSON.parse(ctx.notes['ch-blog']), {
  recent7dCount: 8,
  checkedAt: new Date().toISOString()
}));

var base = ctx.opsFourWeekBaseline_(JSON.parse(ctx.notes['ch-blog']), 'n7', Date.now());
assert(base.ok && base.average === 4.5, '직전 4주 주평균 4.5 (got ' + JSON.stringify(base) + ')');
var baselineText = ctx.opsBaselineDeltaLines_('blog', 'care').join(' · ');
assert(baselineText.indexOf('직전 4주 평균 4.5') >= 0 && baselineText.indexOf('상승') >= 0, '기준선 대비 상승 표시');
var weekText = ctx.opsWeekDeltaLines_('blog', 'care').join(' · ');
assert(weekText.indexOf('직전 주') >= 0, '직전 주 대비는 유지');

assert(ctx.opsDecisionOverdue_(JSON.parse(ctx.notes['ch-blog'])) === true, '결과 확인일이 지나고 결과가 비면 지연');
var form = ctx.renderOpsWeeklyCheckHTML_();
assert(form.indexOf('data-result-overdue="blog"') >= 0 && form.indexOf('결과 확인 지연') >= 0, '최근 점검일 옆 경고');
assert(form.indexOf('프로필 점검 30일 지남') >= 0, '프로필 30일 경과 표시');

var kept = ctx.applyOpsChannelAudit_('blog', {
  lastPublishedAt: '2026-12-18',
  recent7dCount: '8',
  memo: '유지',
  decision: { choice: 'keep', firstAction: '현행 유지', owner: '소통이', resultCheckOn: '2027-01-09', result: '' },
  profileCheck: { bio: true, pinned: true, links: true, highlights: true, newFeature: false }
});
var blogNote = JSON.parse(ctx.notes['ch-blog']);
assert(kept.ok && blogNote.decision.choice === 'keep' && blogNote.decision.owner === '소통이', '결정 기록을 ops:note에 저장');
assert(blogNote.profileCheck && blogNote.profileCheck.highlights === true && blogNote.profileCheck.checkedAt, '프로필 체크는 남기고 마지막 점검일은 유지');
assert(ctx.queued.indexOf('ops:note:ch-blog') >= 0, '기존 ops:note 동기화 키');

var summary = ctx.opsAuditSummaryText_('week');
assert(summary.indexOf('[지난 4주 평균 대비]') >= 0 && summary.indexOf('최근 7일 vs 직전 4주 주평균') >= 0, '요약에 기준선 비교');
assert(summary.indexOf('[직전 주 대비]') >= 0, '요약에 직전 주 대비 유지');

ctx.notes['ch-ig_park'] = JSON.stringify({
  checkedAt: new Date().toISOString(),
  recent7dCount: 4,
  decision: { choice: 'revise', firstAction: '캡션 수정', owner: '발행이', resultCheckOn: '2026-12-20', result: '' }
});
var overdueSummary = ctx.opsAuditSummaryText_('week');
assert(overdueSummary.indexOf('[결과 확인 지연]') >= 0 && overdueSummary.indexOf('결과 비어 있음') >= 0, '요약 복사에 결과 확인 지연');

var line = ctx.channelActivityLine_({ input: { lastMs: Date.now() }, care: JSON.parse(ctx.notes['ch-ig_park']) });
assert(line.indexOf('최근 점검일') >= 0 && line.indexOf('결과 확인 지연') >= 0, '최근 점검일 옆에 경고');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('planner-viewpoint-weekly-test ok');
