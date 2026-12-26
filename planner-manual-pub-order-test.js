/* node planner-manual-pub-order-test.js
 * 게시 기록 칩을 켜도 채널 목록 순서가 바뀌지 않는지 확인한다. 서버에는 쓰지 않는다. */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var failed = 0;
function assert(c, m){ if(!c){ failed++; console.error('FAIL: ' + m); } }

var seedCtx = {};
vm.createContext(seedCtx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'ops-marketing-seed.js'), 'utf8'), seedCtx);

var cares = {};
var src = fs.readFileSync(path.join(__dirname, 'planner-status-ui.js'), 'utf8');
function grab(name){
  var i = src.indexOf('function ' + name + '(');
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0, started = false;
  for(var j = i; j < src.length; j++){
    var c = src[j];
    if(c === '{'){ depth++; started = true; }
    else if(c === '}'){ depth--; if(started && depth === 0) return src.slice(i, j + 1); }
  }
  throw new Error('unterminated ' + name);
}
var names = [
  'manualChannelsForCard_',
  'markForDraft_',
  'manualPublishRowInnerHTML_',
  'manualPublishChannelOrder_',
  'renderManualPublishBarHTML_',
  'renderManualPublishSheetHTML_'
];
var ctx = {
  cares: cares,
  getOpsMarketingSeed_: function(){ return seedCtx.OPS_MARKETING_SEED; },
  readChannelCare_: function(id){ return cares[id] || {}; },
  escapeHtml: function(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'); },
  formatManualMark_: function(){ return '12/5 21:07'; }
};
vm.createContext(ctx);
names.forEach(function(n){ vm.runInContext(grab(n), ctx); });

var draft = { id: 'd1-c1796000231099', topic: '발바닥 소식' };
var before = ctx.manualPublishChannelOrder_(1, draft).slice();
assert(before.length === 13, 'cat 1 with no branch shows 13 channels, got ' + before.length);
assert(before.indexOf('place_yaksu') >= 0 && before.indexOf('aptner') >= 0 && before.indexOf('edu_hoho') >= 0, 'includes target and community channels');
assert(before.indexOf('edu_pilali') >= 0 && before.indexOf('edu_undongin') >= 0 && before.indexOf('edu_pincha') >= 0, 'includes 2027 education promo channels');
assert(before.indexOf('place_yaksu') < before.indexOf('aptner'), 'seed order: place before aptner');
assert(before.indexOf('aptner') < before.indexOf('edu_hoho'), 'seed order: aptner before hoho');
assert(before.indexOf('edu_hoho') < before.indexOf('edu_pilali') && before.indexOf('edu_pilali') < before.indexOf('edu_pincha'), 'seed order: hoho then pilali then pincha');

var htmlBefore = ctx.renderManualPublishBarHTML_(draft, 1);
var idsBefore = [];
htmlBefore.replace(/data-channel-id="([^"]+)"/g, function(_, id){ idsBefore.push(id); return _; });
assert(idsBefore.join(',') === before.join(','), 'html order matches seed order before marks');
assert(/class="ops-ch-reason"><\/span>/.test(htmlBefore) || /class="ops-ch-reason">\s*<\/span>/.test(htmlBefore), 'empty date slot is reserved when unmarked');

['place_yaksu','karrot_yaksu','kakao_yaksu','place_jakjeon','karrot_jakjeon','kakao_jakjeon'].forEach(function(id){
  cares[id] = { marks: [{ draftId: draft.id, at: '2026-12-05T12:07:43.328Z', topic: draft.topic }] };
});
var after = ctx.manualPublishChannelOrder_(1, draft);
assert(after.join(',') === before.join(','), 'order stays the same after 6 marks');
var htmlAfter = ctx.renderManualPublishBarHTML_(draft, 1);
var idsAfter = [];
htmlAfter.replace(/data-channel-id="([^"]+)"/g, function(_, id){ idsAfter.push(id); return _; });
assert(idsAfter.join(',') === before.join(','), 'html order stays the same after marks');
assert(htmlAfter.indexOf('되돌리기') >= 0 && htmlAfter.indexOf('완료 12/5 21:07') >= 0, 'marked rows show undo + date');
var aptnerBtn = htmlAfter.split('data-channel-id="aptner"')[1].slice(0, 400);
assert(aptnerBtn.indexOf('발행 완료') >= 0 && aptnerBtn.indexOf('되돌리기') < 0, 'unmarked aptner still shows 발행 완료');
var sheet = ctx.renderManualPublishSheetHTML_(draft, 1, { open: true });
assert(sheet.indexOf('게시 기록 (6/13)') >= 0, 'summary counts 6/13');

if(failed){ console.error(failed + ' failed'); process.exit(1); }
console.log('planner-manual-pub-order-test: ok');
