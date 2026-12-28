/* node planner-safety-phrase-quota-test.js */
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var ctxRules = { module: { exports: {} }, exports: {} };
vm.createContext(ctxRules);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'planner-banned-words.js'), 'utf8'), ctxRules);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'planner-sync-rules.js'), 'utf8'), ctxRules);
var R = ctxRules.PlannerSyncRules;
var P = require('./planner-draft-polish.js');
var failed = 0;
function assert(cond, msg){
  if(cond) return;
  failed++;
  console.error('FAIL: ' + msg);
}

assert(R.plannerTextHasSafetyPhrase('하다가 불편하면 바로 멈추세요.'), 'polite safety sentence is detected');
assert(R.plannerTextHasSafetyPhrase('하다가 불편하면 바로 멈춰.'), 'threads 멈춰 variant is the same phrase');
assert(R.plannerTextHasSafetyPhrase('설명\n멈춰'), 'a lone threads 멈춰 line counts');
assert(!R.plannerTextHasSafetyPhrase('오늘은 여기까지'), 'ordinary copy is not the safety phrase');

var multi = {
  insta: { caption: '하다가 불편하면 바로 멈추세요.' },
  threads: { comment: '하다가 불편하면 바로 멈춰.' },
  news: { naver: { body: '하다가 불편하면 바로 멈추세요.' }, apartner: { body: '하다가 불편하면 바로 멈추세요.' } }
};
assert(R.plannerContentHasSafetyPhrase(multi), 'one card with the phrase on several channels still counts');

assert(R.plannerDraftCardYmd({ dateOverride: '2026-12-28' }) === '2026-12-28', 'card date prefers dateOverride');
assert(R.plannerSafetyWindowContains('2026-12-28', '2026-12-14'), '14 days before is inside the window');
assert(R.plannerSafetyWindowContains('2026-12-28', '2027-01-11'), '14 days after is inside the window');
assert(!R.plannerSafetyWindowContains('2026-12-28', '2026-12-13'), '15 days before is outside the window');
assert(!R.plannerSafetyWindowContains('2026-12-28', '2027-01-12'), '15 days after is outside the window');

var cards = [
  { id: 'a', ymd: '2026-12-20', content: { insta: { caption: '하다가 불편하면 바로 멈추세요.' } } },
  { id: 'b', ymd: '2026-12-22', content: { threads: { comment: '멈춰' } } },
  { id: 'c', ymd: '2026-12-28', content: { news: { naver: { body: '살펴봅니다' } } } },
  { id: 'd', ymd: '2026-12-10', content: { insta: { caption: '하다가 불편하면 바로 멈추세요.' } } },
  { id: 'e', ymd: '2026-12-21', content: { blog: { selfCare: '동작' }, insta: { caption: '캡션' } } }
];
var win = R.plannerSafetyPhraseWindowCount(cards, { id: 'c', ymd: '2026-12-28' });
assert(win.otherCount === 2, 'other cards in the ±14 day window are counted once each');
assert(win.count === 2, 'current card without the phrase is not added');
assert(win.allowKeep === false, 'two other cards fill the quota');
assert(win.overLimit === false, 'two cards are still within the limit');

var winOver = R.plannerSafetyPhraseWindowCount(cards.concat([
  { id: 'c', ymd: '2026-12-28', content: { insta: { caption: '하다가 불편하면 바로 멈추세요.' } } }
]), { id: 'c', ymd: '2026-12-28', content: { insta: { caption: '하다가 불편하면 바로 멈추세요.' } } });
assert(winOver.count === 3, 'current card is included in the review count');
assert(winOver.overLimit === true, 'three cards in the window exceed the limit');

var far = R.plannerSafetyPhraseWindowCount(cards, { id: 'd', ymd: '2026-12-10' });
assert(far.otherCount === 2, 'a card on 12-10 still sees 12-20 and 12-22');

var kept = { naver: { title: '앉기', body: '숨을 6초 길게 내쉬면서 허리 근육 긴장을 이완해 보세요.\n\n하다가 불편하면 바로 멈추세요.', cta: '' } };
P.polishContent({ news: kept }, { catId: 1, allowSafetyPhrase: true });
assert(kept.naver.body.indexOf(P.SAFETY) >= 0, 'quota-open follow-along news keeps the phrase');

var plannerSrc = fs.readFileSync(path.join(__dirname, 'planner.js'), 'utf8');
var guideSrc = fs.readFileSync(path.join(__dirname, '콘텐츠_기준.md'), 'utf8');
assert(plannerSrc.indexOf('기본으로 넣지 않습니다') >= 0, 'generation rules default to omitting the safety phrase');
assert(plannerSrc.indexOf('[안전 문구 빈도') >= 0, 'generation appends the two-week quota block');
assert(plannerSrc.indexOf('withSafetyPhraseQuotaForCurrentCall_') >= 0, 'every Claude call can receive the quota block');
assert(plannerSrc.indexOf('getCatPromptForGeneration_') >= 0 && plannerSrc.indexOf('getContentRulesV2Text_') >= 0, 'saved channel prompts still go through shared generation rules');
assert(plannerSrc.indexOf('저장된 프롬프트보다 우선') >= 0, 'quota block overrides a saved custom prompt');
assert(plannerSrc.indexOf('safety-quota') >= 0, 'inspect checklist includes the frequency rule');
assert(plannerSrc.indexOf('safetyPhraseInspectHTML_') >= 0, 'review panel shows the nearby two-week count');
assert(plannerSrc.indexOf('한도를 넘었습니다') >= 0, 'review panel warns when the quota is exceeded');
assert(guideSrc.indexOf('전후 2주') >= 0 && guideSrc.indexOf('2건 미만') >= 0, 'content guide records the two-week cap');
assert(guideSrc.indexOf('기본으로 넣지 않는다') >= 0, 'content guide defaults to omitting the phrase');

function extractFn(src, name){
  var start = src.indexOf('function ' + name + '(');
  if(start < 0) throw new Error('missing ' + name);
  var i = src.indexOf('{', start), depth = 0;
  for(; i < src.length; i++){
    var ch = src[i];
    if(ch === '{') depth++;
    else if(ch === '}'){ depth--; if(depth === 0) return src.slice(start, i + 1); }
  }
  throw new Error('unbalanced ' + name);
}

var ctx = {
  CATEGORIES: [
    { drafts: [
      { id: 'old1', dateOverride: '2026-12-20' },
      { id: 'old2', dateOverride: '2026-12-22' },
      { id: 'now', dateOverride: '2026-12-28' }
    ] }
  ],
  PlannerSyncRules: R,
  getDraftContent_: function(id){
    if(id === 'old1' || id === 'old2') return { insta: { caption: '하다가 불편하면 바로 멈추세요.' } };
    return { insta: { caption: '캡션' } };
  }
};
vm.createContext(ctx);
['listSafetyPhraseCardRows_', 'safetyPhraseWindowForDraft_', 'getSafetyPhraseQuotaPrompt_', 'withSafetyPhraseQuotaPrompt_'].forEach(function(name){
  vm.runInContext(extractFn(plannerSrc, name), ctx);
});
var prompt = ctx.getSafetyPhraseQuotaPrompt_({ id: 'now', dateOverride: '2026-12-28' }, 1);
assert(prompt.indexOf('다른 카드에 이 문구가 2건') >= 0, 'quota prompt reports the nearby count');
assert(prompt.indexOf('넣지 마세요') >= 0, 'quota prompt forbids the phrase when the limit is full');
assert(ctx.getSafetyPhraseQuotaPrompt_({ id: 'now', dateOverride: '2026-12-28' }, 3) === '', 'education posts do not get the movement quota block');
assert(ctx.withSafetyPhraseQuotaPrompt_('저장된 맞춤 프롬프트', { id: 'now', dateOverride: '2026-12-28' }, 1).indexOf('[안전 문구 빈도') >= 0, 'custom prompt text still receives the quota block');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('planner-safety-phrase-quota-test ok');
