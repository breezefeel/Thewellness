/* node planner-insta-caption-spacing-test.js
 * 이미 저장된 인스타 캡션(글머리 묶음 사이에 빈 줄이 없는 글)이 복사·예약(getInstaFullPasteText_)과
 * 캡션 칸 표시에서 묶음 사이 빈 줄로 보정되는지 확인한다. 저장된 값은 바꾸지 않는다. */
var fs = require('fs');
var vm = require('vm');
var src = fs.readFileSync(__dirname + '/planner.js', 'utf8');
function grab(name){
  var i = src.indexOf('function ' + name + '(');
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0, j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}
var ctx = {
  PlannerDraftPolish: require('./planner-draft-polish.js'),
  PlannerFieldSync: undefined,
  formatCarouselKeyPointsForCaption_: function(){ return ''; },
  stripProseParagraphIndents_: function(t){ return t; },
  splitProseSentences_: function(t){ return [t]; },
  withInstagramCollabMention_: function(t){ return t; },
  getActiveInstagramCatId_: function(){ return 1; }
};
vm.createContext(ctx);
['spaceInstaBulletGroups_', 'ensureProseParagraphBreaks_', 'getInstaCaptionBodyMerged_', 'getInstaFullPasteText_'].forEach(function(n){
  vm.runInContext(grab(n), ctx);
});

var failed = 0;
function assert(c, m){ if(!c){ failed++; console.error('FAIL: ' + m); } }

var stored = '오후만 되면 허벅지 위쪽이 묵직한 느낌 있으신가요?\n\n' +
  '• 서혜부 아래에 테니스공을 대고 30초 체중을 살짝 얹어 둡니다.\n근막층이 먼저 말랑해져야 이후 스트레칭이 닿을 수 있기 때문입니다\n' +
  '• 무릎을 바닥에 대고 골반을 앞으로 보내면서 숨을 6초 길게 내쉽니다.\n숨을 내쉬는 동안 허리 주변 긴장이 빠집니다\n' +
  '• 한 시간마다 고관절 각도를 바꿉니다.\n같은 각도로 오래 있으면 굳기 때문입니다\n\n' +
  '하다가 불편하면 바로 멈추세요.\n\n약수역 3분 · 작전역 2분 · 1:1 예약제';
var ig = { hook: '훅 한 줄', caption: stored, hashtags: ['리얼무브먼트', '약수역운동'], carousel: [] };
var copy = JSON.stringify(ig);

var out = ctx.getInstaFullPasteText_(ig, 1);
assert(out.indexOf('얹어 둡니다.\n근막층이 먼저') >= 0, 'bullet and reason line stay together');
assert(out.indexOf('때문입니다\n\n• 무릎을') >= 0, 'blank line before the 2nd bundle');
assert(out.indexOf('빠집니다\n\n• 한 시간마다') >= 0, 'blank line before the 3rd bundle');
assert(out.indexOf('\n\n\n') < 0, 'no triple newlines');
assert(out.indexOf('#리얼무브먼트 #약수역운동') > 0, 'hashtags still appended');
assert(JSON.stringify(ig) === copy, 'stored content object is not modified');
assert(ctx.getInstaCaptionBodyMerged_(ig).indexOf('때문입니다\n\n• 무릎을') >= 0, 'caption field shows spaced bundles');
assert(ctx.getInstaFullPasteText_({ hook: '', caption: ctx.getInstaFullPasteText_(ig, 1), hashtags: [] }, 1).split('\n\n').length >= 5, 'second pass keeps structure');
var again = ctx.getInstaFullPasteText_({ hook: '훅 한 줄', caption: ctx.getInstaCaptionBodyMerged_(ig), hashtags: ['리얼무브먼트', '약수역운동'] }, 1);
assert(again === out, 'already spaced captions give the same text (idempotent)');

// 생성 지침 네 곳이 같은 글머리 묶음 규칙을 쓰고, 본보기도 규칙대로 묶음 사이가 비어 있다
assert((src.match(/INSTA_BULLET_GROUP_RULE/g) || []).length === 4, 'rule is defined once and used in the three generation prompts and the channel format');
var few = src.slice(src.indexOf('const CHANNEL_INSTA_FEWSHOT = `') + 33);
few = few.slice(0, few.indexOf('`;'));
assert(require('./planner-draft-polish.js').ensureInstaBulletGroups(few) === few, 'few-shot example already follows the bundle rule');
assert(/•[^\n]+\n[^•\n][^\n]*\n\n•/.test(few), 'few-shot example shows bullet + reason bundles');

if(failed){ console.error(failed + ' failed'); process.exit(1); }
console.log('planner-insta-caption-spacing-test ok');
