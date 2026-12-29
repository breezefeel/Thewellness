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
assert(R.plannerContentHasSafetyPhrase({ threads: { text: '하다가 불편하면 바로 멈춰.' } }), 'threads.text is inspected');
assert(R.plannerContentHasSafetyPhrase({ sourceNote: '메모\n[아파트너 복사 본문]\n하다가 불편하면 바로 멈추세요.\n' }), 'apartner copy block in the note is inspected');
assert(!R.plannerContentHasSafetyPhrase({ sourceNote: '메모에 하다가 불편하면 바로 멈추세요. 라고만 적음' }), 'other note text is not inspected');
assert(R.plannerApartnerNoteBlob('앞\n[아파트너 복사 본문]\n본문입니다\n\n[다른 칸]\n하다가 불편하면 바로 멈추세요').indexOf('멈추세요') < 0, 'apartner blob stops at the next note heading');

assert(R.plannerDraftCardYmd({ dateOverride: '2026-12-28', scheduledDate: '2026-12-01', date: '2026-11-01' }) === '2026-12-28', 'card date uses dateOverride only');
assert(R.plannerDraftCardYmd({ scheduledDate: '2026-12-01', date: '2026-11-01' }) === '', 'created or scheduled fallback dates are not used');

var cards = [
  { id: 'a', ymd: '2026-12-17', content: { insta: { caption: '하다가 불편하면 바로 멈추세요.' } } },
  { id: 'b', ymd: '2026-12-20', content: { threads: { text: '멈춰' } } },
  { id: 'c', ymd: '2026-12-30', content: { news: { naver: { body: '살펴봅니다' } } } },
  { id: 'far', ymd: '2026-12-16', content: { insta: { caption: '하다가 불편하면 바로 멈추세요.' } } }
];
var win = R.plannerSafetyPhraseWindowCount(cards, { id: 'c', ymd: '2026-12-30' });
assert(win.otherCount === 2, 'the densest 14-day window counts other cards');
assert(win.allowKeep === false, 'two other cards in a 14-day window fill the quota');
assert(win.windowStart && win.windowEnd, 'the counted window has start and end dates');
assert(win.windowStart >= '2026-12-17' && win.windowEnd <= '2027-01-12', 'windows that contain 12/30 stay inside 12/17-1/12');

var winOver = R.plannerSafetyPhraseWindowCount(cards, { id: 'c', ymd: '2026-12-30', content: { insta: { caption: '하다가 불편하면 바로 멈추세요.' } } });
assert(winOver.count === 3, 'current card is included in the densest window count');
assert(winOver.overLimit === true && winOver.currentHasPhrase === true, 'three cards with the phrase on this card exceed the limit');

var noPhrase = R.plannerSafetyPhraseWindowCount(cards, { id: 'c', ymd: '2026-12-30', content: { insta: { caption: '캡션' } } });
assert(noPhrase.overLimit === false, 'a card without the phrase is not over the warning limit');

var split = R.plannerSafetyPhraseWindowCount([
  { id: 'left', ymd: '2026-12-17', content: { insta: { caption: '하다가 불편하면 바로 멈추세요.' } } },
  { id: 'right', ymd: '2027-01-12', content: { insta: { caption: '하다가 불편하면 바로 멈추세요.' } } }
], { id: 'mid', ymd: '2026-12-30' });
assert(split.otherCount === 1, 'cards 14 days apart from each other are not both inside one 14-day window with 12/30');

var kept = { naver: { title: '앉기', body: '숨을 6초 길게 내쉬면서 허리 근육 긴장을 이완해 보세요.\n\n하다가 불편하면 바로 멈추세요.', cta: '' } };
P.polishContent({ news: kept }, { catId: 0, allowSafetyPhrase: true });
assert(kept.naver.body.indexOf(P.SAFETY) >= 0, '도수 follow-along news can keep the phrase');
var face = { caption: '숨을 6초 길게 내쉬면서 턱 긴장을 이완해 보세요.\n\n하다가 불편하면 바로 멈추세요' };
P.polishContent({ insta: face }, { catId: 2, allowSafetyPhrase: true });
assert(face.caption.indexOf(P.SAFETY) >= 0, '리얼페이스 follow-along instagram can keep the phrase');
var reel = { caption: '캡션', reelCaption: '숨을 6초 길게 내쉬면서 이완해 보세요.\n하다가 불편하면 바로 멈추세요' };
P.polishContent({ insta: reel }, { catId: 1, allowSafetyPhrase: false });
assert(reel.reelCaption.indexOf(P.SAFETY) < 0, 'reel caption drops the phrase when the quota is full');
var regen = { caption: '하다가 불편하면 바로 멈추세요' };
P.polishContent({ insta: regen }, { catId: 1, allowSafetyPhrase: true, cardBlob: '숨을 6초 길게 내쉬면서 허리 근육 긴장을 이완해 보세요.' });
assert(regen.caption.indexOf(P.SAFETY) >= 0, 'field regen keeps the phrase when the rest of the card has a follow-along action');
var cross = { blog: { selfCare: '숨을 6초 길게 내쉬면서 허리 근육 긴장을 이완해 보세요.' }, insta: { caption: '하다가 불편하면 바로 멈추세요' } };
P.polishContent(cross, { catId: 1, allowSafetyPhrase: true });
assert(cross.insta.caption.indexOf(P.SAFETY) >= 0, 'instagram keeps the phrase when another channel on the same card has the follow-along action');
var reelOnly = P.polishSafetyPhraseText('병원 진료가 먼저입니다.\n하다가 불편하면 바로 멈추세요', { catId: 1, allowSafetyPhrase: false, cardBlob: '숨을 내쉬면서 이완해 보세요.' });
assert(reelOnly.indexOf('진료') >= 0 && reelOnly.indexOf(P.SAFETY) < 0, 'reel safety polish drops only the safety phrase');

var plannerSrc = fs.readFileSync(path.join(__dirname, 'planner.js'), 'utf8');
var guideSrc = fs.readFileSync(path.join(__dirname, '콘텐츠_기준.md'), 'utf8');
assert(plannerSrc.indexOf('연속 14일') >= 0, 'generation rules use a consecutive 14-day window');
assert(plannerSrc.indexOf('withSafetyPhraseQuotaForCurrentCall_') < 0, 'Claude calls do not all receive the quota block');
assert(plannerSrc.indexOf('getSafetyPhraseQuotaPrompt_') >= 0, 'body generation still appends the quota block');
assert(plannerSrc.indexOf("noteSnap") >= 0 && plannerSrc.indexOf('safetyDraftId: draftId') >= 0, 'instagram and threads generation keep noteSnap and pass the card id separately');
assert(plannerSrc.indexOf("articleFlow: null") >= 0, 'instagram polish still uses the original stub draft');
assert(guideSrc.indexOf('DM 한 줄') >= 0 && guideSrc.indexOf('끝 행동은 DM 하나.') >= 0, 'instagram caption guide keeps the original DM lines');
assert(guideSrc.indexOf('브랜드가 실제로 하는 코칭, DM 한 줄, 지점 줄') >= 0, 'instagram caption block list no longer requires the safety phrase');
assert(plannerSrc.indexOf('브랜드가 실제로 하는 코칭 / DM 한 줄 / 지점 줄') >= 0, 'instagram generation caption requirements keep the DM line');
assert(plannerSrc.indexOf('「온라인 문진」은 넣지 않습니다. 블로그 적신호가 필요할 때만') >= 0, 'categories 0 and 2 keep the online-intake ban and conditional red flag');
assert(plannerSrc.indexOf('셀프 케어가 아닌 글에는 안전 문구를 넣지 마세요. 도수·날씨 글에는 온라인 문진을 넣지 마세요.') >= 0, 'blog structure separates safety phrase and intake bans');
assert(plannerSrc.indexOf('win.currentHasPhrase') >= 0, 'inspect presence uses the window flag that includes the apartner note');
assert(plannerSrc.indexOf('polishReelCaptionSafety_') >= 0 && plannerSrc.indexOf('polishGeneratedContent_(reelShell') < 0, 'reel caption generation only applies safety-phrase polishing');
assert(guideSrc.indexOf('연속 14일') >= 0, 'content guide records the 14-day window');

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
    { drafts: [] },
    { drafts: [
      { id: 'old1', dateOverride: '2026-12-17' },
      { id: 'old2', dateOverride: '2026-12-20' },
      { id: 'now', dateOverride: '2026-12-30' }
    ] }
  ],
  state: { published: {} },
  PlannerSyncRules: R,
  getDraftContent_: function(id){
    if(id === 'old1' || id === 'old2') return { insta: { caption: '하다가 불편하면 바로 멈추세요.' } };
    return { insta: { caption: '캡션' } };
  },
  opsPlanYmd_: function(){ return ''; }
};
vm.createContext(ctx);
['safetyPhraseReserveYmd_', 'safetyPhraseCardYmd_', 'safetyPhraseContentForCard_', 'safetyPhraseCardBlob_', 'listSafetyPhraseCardRows_', 'safetyPhraseWindowForDraft_', 'getSafetyPhraseQuotaPrompt_', 'withSafetyPhraseQuotaPrompt_'].forEach(function(name){
  vm.runInContext(extractFn(plannerSrc, name), ctx);
});
var prompt = ctx.getSafetyPhraseQuotaPrompt_({ id: 'now', dateOverride: '2026-12-30' }, 1);
assert(prompt.indexOf('다른 카드에 이 문구가 가장 많은 구간은 2건') >= 0, 'quota prompt reports the densest other-card count');
assert(prompt.indexOf('넣지 마세요') >= 0, 'quota prompt forbids the phrase when the limit is full');
assert(ctx.getSafetyPhraseQuotaPrompt_({ id: 'now', dateOverride: '2026-12-30' }, 0).indexOf('[안전 문구 빈도') >= 0, '도수 posts get the quota block');
assert(ctx.getSafetyPhraseQuotaPrompt_({ id: 'now', dateOverride: '2026-12-30' }, 2).indexOf('[안전 문구 빈도') >= 0, '리얼페이스 posts get the quota block');
assert(ctx.getSafetyPhraseQuotaPrompt_({ id: 'now', dateOverride: '2026-12-30' }, 3) === '', 'education posts do not get the quota block');
assert(ctx.withSafetyPhraseQuotaPrompt_('저장된 맞춤 프롬프트', { id: 'now', dateOverride: '2026-12-30' }, 1).indexOf('[안전 문구 빈도') >= 0, 'custom prompt text still receives the quota block');

var zeroCtx = {
  CATEGORIES: [{ drafts: [] }, { drafts: [{ id: 'now', dateOverride: '2026-12-30' }] }],
  state: { published: {} },
  PlannerSyncRules: R,
  getDraftContent_: function(){ return { insta: { caption: '캡션' } }; },
  opsPlanYmd_: function(){ return ''; }
};
vm.createContext(zeroCtx);
['safetyPhraseReserveYmd_', 'safetyPhraseCardYmd_', 'safetyPhraseContentForCard_', 'safetyPhraseCardBlob_', 'listSafetyPhraseCardRows_', 'safetyPhraseWindowForDraft_', 'getSafetyPhraseQuotaPrompt_'].forEach(function(name){
  vm.runInContext(extractFn(plannerSrc, name), zeroCtx);
});
var zeroPrompt = zeroCtx.getSafetyPhraseQuotaPrompt_({ id: 'now', dateOverride: '2026-12-30' }, 1);
assert(zeroPrompt.indexOf('0건이고 따라 하는 동작이 분명하면') >= 0, 'zero nearby cards asks to include the phrase when follow-along is clear');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('planner-safety-phrase-quota-test ok');
