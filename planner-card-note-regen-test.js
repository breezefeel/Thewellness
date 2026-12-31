/* node planner-card-note-regen-test.js */
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var failed = 0;
function assert(cond, msg){
  if(cond) return;
  failed++;
  console.error('FAIL: ' + msg);
}

var plannerSrc = fs.readFileSync(path.join(__dirname, 'planner.js'), 'utf8');
var guideSrc = fs.readFileSync(path.join(__dirname, '콘텐츠_기준.md'), 'utf8');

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

var ctx = { CONTENT_GUIDE_TEXT_: '가이드 본문' };
vm.createContext(ctx);
['buildCardNotePriorityBlock_', 'applyCardNotePriority_', 'cardNoteRewriteReminder_', 'extractCardNotePriority_', 'withContentGuide_'].forEach(function(name){
  vm.runInContext(extractFn(plannerSrc, name), ctx);
});

assert(ctx.buildCardNotePriorityBlock_({ sourceNote: '' }) === '', 'empty card note adds no priority block');
var block = ctx.buildCardNotePriorityBlock_({ sourceNote: '대기 신청 중심' });
assert(block.indexOf('[카드 메모 — 최우선 지시]') === 0, 'note block starts with the priority marker');
assert(block.indexOf('처음부터 다시') >= 0, 'note block asks for a rewrite, not an append');
assert(block.indexOf('덧붙이지 마세요') >= 0, 'note block forbids appending to the old draft');
assert(block.indexOf('블로그 마무리(cta)') >= 0 && block.indexOf('인스타 캡션') >= 0, 'note block names blog CTA and instagram caption');
assert(block.indexOf('쓰레드 본글') >= 0 && block.indexOf('쓰레드 댓글') >= 0, 'note block names threads body and comments');
assert(block.indexOf('대기 신청 중심') >= 0, 'note text is inside the block');
assert(block.indexOf('~이 아닙니다') >= 0 && block.indexOf('~없습니다') >= 0, 'note block carries the positive-definition rule');

var wrapped = ctx.withContentGuide_(ctx.applyCardNotePriority_('UNIQUE_CHANNEL_BODY', { sourceNote: '대기 신청 중심' }));
assert(wrapped.indexOf('[카드 메모 — 최우선 지시]') === 0, 'card note stays ahead of the content guide');
assert(wrapped.indexOf('[카드 메모 — 최우선 지시]') < wrapped.indexOf('[콘텐츠 기준'), 'content guide follows the card note');
assert(wrapped.indexOf('대기 신청 중심') < wrapped.indexOf('UNIQUE_CHANNEL_BODY'), 'note text stays before the channel instructions');
assert(ctx.applyCardNotePriority_('그대로', { sourceNote: '  ' }) === '그대로', 'blank note does not change the prompt');

assert(ctx.cardNoteRewriteReminder_({ sourceNote: '대기 신청 중심' }, 'blog').indexOf('마무리(cta)') >= 0, 'blog reminder includes the CTA');
assert(ctx.cardNoteRewriteReminder_({ sourceNote: '대기 신청 중심' }, 'insta').indexOf('캡션') >= 0, 'instagram reminder includes the caption');
assert(ctx.cardNoteRewriteReminder_({ sourceNote: '대기 신청 중심' }, 'threads').indexOf('댓글') >= 0, 'threads reminder includes comments');
assert(ctx.cardNoteRewriteReminder_({}, 'blog') === '', 'reminder is empty without a note');

function sliceFn(startMark, endMark){
  var start = plannerSrc.indexOf(startMark);
  var end = plannerSrc.indexOf(endMark, start + startMark.length);
  if(start < 0 || end < 0) throw new Error('slice ' + startMark);
  return plannerSrc.slice(start, end);
}
var blogJob = sliceFn('window.enqueueDraftGeneration = async function', 'window.genContent = async function');
assert(blogJob.indexOf('applyCardNotePriority_') >= 0 && blogJob.indexOf("cardNoteRewriteReminder_(draft, 'blog')") >= 0, 'full draft generation puts the card note on the blog prompt');
var instaFn = sliceFn('async function generateInstaFromBlog_', 'async function generateMangoBriefFromBlog_');
assert(instaFn.indexOf('applyCardNotePriority_') >= 0 && instaFn.indexOf("cardNoteRewriteReminder_(draft, 'insta')") >= 0, 'instagram generation applies the card note');
assert(instaFn.indexOf('캡션 전체를 메모 방향으로 처음부터 다시') >= 0, 'instagram prompt rewrites the caption instead of appending');
var threadsFn = sliceFn('async function generateThreadsFromInsta_', 'function enqueueThreadsFromInsta_');
assert(threadsFn.indexOf('applyCardNotePriority_') >= 0 && threadsFn.indexOf("cardNoteRewriteReminder_(draft, 'threads')") >= 0, 'threads generation applies the card note');
assert(threadsFn.indexOf('본글과 댓글') >= 0, 'threads prompt rewrites the body and the comments');
var fieldFn = sliceFn('window.regenSheetField_ = async function', 'window.polishSheetField_ = async function');
assert(fieldFn.indexOf('applyCardNotePriority_') >= 0, 'field regen applies the card note');
assert(fieldFn.indexOf('처음부터 다시 쓰세요') >= 0 && fieldFn.indexOf('예전 댓글을 유지하지 마세요') >= 0, 'field regen rewrites comments when a note exists');
assert(fieldFn.indexOf('최대한 살려 다듬는') >= 0, 'field regen without a note still refines the current text');
assert(plannerSrc.indexOf("promptN = applyCardNotePriority_") >= 0, 'news generation applies the card note');

assert(plannerSrc.indexOf('「~이 아닙니다」「~가 아닙니다」「~없습니다」') >= 0, 'shared generation rules ban negative definitions');
assert(guideSrc.indexOf('「~이 아닙니다」「~가 아닙니다」「~없습니다」') >= 0, 'content guide bans negative definitions');
assert(plannerSrc.indexOf('해당 논문의 실제 핵심 결과') >= 0, 'shared generation rules require study results with citations');
assert(guideSrc.indexOf('해당 논문의 실제 핵심 결과') >= 0, 'content guide requires study results with citations');
assert(plannerSrc.indexOf('20. 논문·연구 인용') >= 0, 'content rules v2 include the citation-results rule');
assert(plannerSrc.indexOf('21. 잘되고 있음을 보여 주는 글') >= 0, 'content rules v2 include the popularity-post rule');
assert(guideSrc.indexOf('잘되고 있음을 보여 주는 글') >= 0 && guideSrc.indexOf('지어낸 인기·마감 이야기는 쓰지 않는다') >= 0, 'content guide records the popularity-post rule');
assert(guideSrc.indexOf('다음 주 화요일 오후는 자리가 있어요') >= 0, 'content guide asks customer posts to leave one action');
assert(guideSrc.slice(guideSrc.indexOf('잘되고 있음을 보여 주는 글:'), guideSrc.indexOf('도수: 지금은')).indexOf('자동으로 고치지 않는다') >= 0, 'popularity-post rule does not auto-edit saved cards');
assert(plannerSrc.indexOf('19. 말투:') >= 0 && plannerSrc.indexOf('어떤 하루들이 있었을까요?') >= 0, 'content rules v2 include the natural voice rule');
assert(plannerSrc.indexOf('[연구 결과]') >= 0 && plannerSrc.indexOf('통계 약어') >= 0, 'generation prompts separate study results and ask for plain language');
assert(plannerSrc.indexOf('타래 댓글은 2~4개') >= 0 && guideSrc.indexOf('타래 댓글은 2~4개') >= 0, 'threads comments are 2-4 and study results stay in a separate comment');
assert(guideSrc.indexOf('Attach text') >= 0 && guideSrc.indexOf('utm_content=main_link') >= 0, 'content guide holds attach-text and requires link-position UTM');
assert(plannerSrc.indexOf('23. IFC 방향성') >= 0 && plannerSrc.indexOf('함께 성장하는 시작') >= 0, 'IFC direction is in content rules');
assert(guideSrc.indexOf('IFC는 교육을 마치면 끝이 아니라, 함께 성장하는 시작입니다') >= 0, 'content guide records the IFC direction');
assert(plannerSrc.indexOf('중간 다리 1줄') >= 0 && guideSrc.indexOf('중간 다리 1줄') >= 0, 'instagram bridge rule is in prompts and guide');
assert(plannerSrc.indexOf('질문형 소제목을 여러 개 붙이지 않습니다') >= 0 && guideSrc.indexOf('질문형 소제목을 여러 개 붙이지 않는다') >= 0, 'question subheading repetition rule is shared');
assert(plannerSrc.indexOf('「사례」「살펴보다」「흐름」「~편이」') >= 0 && guideSrc.indexOf('「사례」「살펴보다」「흐름」「~편이」') >= 0, 'repeated word rule is shared');
assert(plannerSrc.indexOf('링크가 있는 댓글은 링크만 두지 말고') >= 0 && guideSrc.indexOf('링크가 있는 댓글은 링크만 두지 말고') >= 0, 'threads link comment rule is shared');
assert(guideSrc.indexOf('[연구 결과]') >= 0 && guideSrc.indexOf('중앙값') >= 0, 'content guide separates study results and asks for plain language');
assert(plannerSrc.indexOf('입력·메모·검증된 근거에 없는 수치나 결론은 만들지 않는다') >= 0, 'citation rules still forbid invented numbers');
assert(plannerSrc.indexOf('직군 제한 없음') < 0, 'audience lines no longer say there is no job limit');
assert(/function plannerShouldPersistView/.test(fs.readFileSync(path.join(__dirname, 'planner-sync-rules.js'), 'utf8')), 'open and tab switch still do not persist');
assert(plannerSrc.indexOf('plannerShouldPersistView') >= 0, 'planner still gates view-only saves');
assert(fieldFn.indexOf('applySheetEditsForTab_') < fieldFn.indexOf('applyCardNotePriority_'), 'field regen still reads the live sheet before building the prompt');

if(failed){
  console.error(failed + ' assertion(s) failed');
  process.exit(1);
}
console.log('planner-card-note-regen-test: ok');
