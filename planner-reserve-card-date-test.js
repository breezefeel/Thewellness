/* node planner-reserve-card-date-test.js
 * 직접 예약한 시간 칸, 카드 날짜보다 이전인 예약 기록은 예약 완료로 세지 않음. */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); } else console.log('OK', msg); }
function grab(name){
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
var rulesCtx = { module: { exports: {} }, exports: {} };
vm.createContext(rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-sync-rules.js'), 'utf8'), rulesCtx);
var R = rulesCtx.PlannerSyncRules;

var CARD = 'd3-c1796699333597';
var drafts = {};
drafts[CARD] = { id: CARD, dateOverride: '2026-12-15', reviewStatus: 'reviewed', topic: '12/15' };
function localIso(y, m, d, h){
  return new Date(y, m - 1, d, h == null ? 9 : h, 0, 0).toISOString();
}
var published = {};
published[CARD] = {
  channelPlan: { threads: { at: localIso(2026, 12, 8, 9), postId: 'old' } },
  externalReserve: {}
};
var ctx = {
  console: console,
  Date: Date,
  isNaN: isNaN,
  state: { selectedId: CARD, published: published },
  findDraftByIdAnywhere_: function(id){ return drafts[id] || null; },
  escapeHtml: function(s){
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
};
var names = [
  'opsPlanYmd_', 'opsPlanChipLabel_', 'jsAttrString_', 'isoToDatetimeLocalValue_',
  'getChannelPlan_', 'getExternalReserveAt_', 'blogPlanDatePassed_',
  'draftCardDateOverride_', 'reserveAtCountsForCard_',
  'draftHasChannelSchedule_', 'draftHasScheduleAt_',
  'getDraftPlanBadgeHTML_', 'externalReserveChannelLabel_', 'newsExternalReserveKey_',
  'externalReserveSheetBlock_', 'staleChannelPlanNoteHTML_'
];
vm.createContext(ctx);
vm.runInContext(names.map(grab).join('\n'), ctx);

var before = JSON.stringify(published);
assert(ctx.draftCardDateOverride_(CARD) === '2026-12-15', '카드 날짜는 적어 둔 12/15');
assert(ctx.draftHasScheduleAt_(CARD) === false, '12/8 쓰레드 기록은 12/15 카드의 예약 완료가 아님');
assert(R.plannerResolveReviewState({ reviewStatus: 'reviewed', scheduled: ctx.draftHasScheduleAt_(CARD) }) === 'reviewed', '검수 완료로 남고 예약 완료로 바뀌지 않음');
var staleBadge = ctx.getDraftPlanBadgeHTML_(CARD);
assert(staleBadge.indexOf('쓰레드 예전 예약') >= 0 && staleBadge.indexOf('badge-plan-stale') >= 0, '목록에는 예전 예약으로 보임');
assert(staleBadge.indexOf('쓰레드 예약 ') < 0, '예전 기록을 이번 예약처럼 보이지 않음');
assert(JSON.stringify(published) === before, '판단과 배지는 저장된 예약을 지우지 않음');

var note = ctx.staleChannelPlanNoteHTML_('threads');
assert(note.indexOf('예전 예약 기록') >= 0 && note.indexOf('지우지 않았어요') >= 0 && note.indexOf('12/8') >= 0, '쓰레드 탭에 예전 기록 안내');

published[CARD].channelPlan.insta = { at: localIso(2026, 12, 15, 9) };
assert(ctx.draftHasScheduleAt_(CARD) === true, '카드 날짜와 같은 날 예약은 예약 완료 근거');
assert(R.plannerResolveReviewState({ reviewStatus: 'reviewed', scheduled: ctx.draftHasScheduleAt_(CARD) }) === 'scheduled', '같은 날 예약이면 예약 완료');
var sameBadge = ctx.getDraftPlanBadgeHTML_(CARD);
assert(sameBadge.indexOf('인스타 예약') >= 0 && sameBadge.indexOf('쓰레드 예전 예약') >= 0, '같은 날 예약과 예전 기록을 나눠 보여 줌');

published[CARD].channelPlan = { threads: { at: localIso(2026, 12, 16, 11) } };
assert(ctx.draftHasScheduleAt_(CARD) === true, '카드 날짜보다 이후 예약은 그대로 예약');
assert(ctx.staleChannelPlanNoteHTML_('threads') === '', '이후 예약에는 예전 기록 안내가 없음');

published[CARD].channelPlan = { blog: { at: localIso(2026, 12, 1, 9) } };
delete drafts[CARD].dateOverride;
assert(ctx.draftHasScheduleAt_(CARD) === true, '날짜를 안 적은 카드는 예전처럼 예약 시각만 있으면 예약');
drafts[CARD].dateOverride = '2026-12-15';

published[CARD].channelPlan = { threads: { at: localIso(2026, 12, 8, 9) } };
published[CARD].tabPublished = { threads: true };
assert(ctx.getDraftPlanBadgeHTML_(CARD) === '', '이미 발행한 채널의 예전 기록은 배지로 다시 안 보여 줌');
delete published[CARD].tabPublished;

published[CARD].channelPlan = { threads: { at: localIso(2026, 12, 8, 9) } };
published[CARD].externalReserve = { blog: { at: localIso(2026, 12, 15, 18) } };
assert(ctx.draftHasScheduleAt_(CARD) === true, '직접 예약한 시간이 카드 날짜면 예전 채널 기록과 상관없이 예약');
published[CARD].externalReserve = { insta: { at: localIso(2026, 12, 7, 9) } };
assert(ctx.draftHasScheduleAt_(CARD) === false, '카드 날짜보다 이전인 직접 예약도 예약 완료로 세지 않음');
var early = ctx.externalReserveSheetBlock_('insta');
assert(early.indexOf('직접 예약한 시간') >= 0 && early.indexOf('datetime-local') >= 0, '직접 예약한 시간 칸');
assert(early.indexOf('클라우드가 대신 올리는 예약과는 달라요') >= 0, '클라우드 예약과 구분하는 안내');
assert(early.indexOf('PlannerSocial.schedule') < 0 && early.indexOf('mark-scheduled') < 0, '이 칸은 클라우드 예약 버튼이나 예약 완료 버튼이 아님');
assert(early.indexOf('카드 날짜보다 이전이라 예약 완료로 세지 않아요') >= 0, '이전 시간은 칸 안에서 알려 줌');
assert(JSON.stringify(published[CARD].externalReserve.insta.at) === JSON.stringify(localIso(2026, 12, 7, 9)), '안내를 그려도 적은 시간은 그대로');

published[CARD].externalReserve = {};
var blogBox = ctx.externalReserveSheetBlock_('blog');
assert(blogBox.indexOf('id="sheet-external-reserve-blog"') >= 0 && blogBox.indexOf('onExternalReserveInput_') >= 0, '블로그 칸은 직접 예약 입력');
assert(ctx.newsExternalReserveKey_('kakao') === 'newsKakao' && ctx.newsExternalReserveKey_('karrot') === 'newsKarrot' && ctx.newsExternalReserveKey_('naver') === 'newsNaver' && ctx.newsExternalReserveKey_('apartner') === 'newsApartner', '소식 채널별 기록 칸');

var sheet = grab('renderSheetContent');
assert(sheet.indexOf("externalReserveSheetBlock_('blog')") > 0, '블로그 탭에 연결');
assert(sheet.indexOf("externalReserveSheetBlock_('insta')") > sheet.indexOf("socialScheduleBlockHTML_('insta')"), '인스타는 클라우드 예약 아래');
assert(sheet.indexOf("externalReserveSheetBlock_('threads')") > sheet.indexOf("socialScheduleBlockHTML_('threads')"), '쓰레드는 클라우드 예약 아래');
assert(sheet.indexOf('externalReserveSheetBlock_(newsExternalReserveKey_') > 0, '소식 탭에 연결');
var footer = grab('sheetFooterActionsHTML_');
assert(footer.indexOf('mark-scheduled') < 0 && footer.indexOf('>예약 완료<') < 0, '하단 예약 완료 버튼은 그대로 없음');

console.log(fail ? ('FAILED ' + fail) : 'ALL PASS');
process.exit(fail ? 1 : 0);
