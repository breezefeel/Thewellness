/* node planner-social-schedule-btn-test.js — 인스타·쓰레드 탭의 서버 예약 버튼 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var fail = 0;
function assert(cond, msg){ if(!cond){ fail++; console.log('FAIL', msg); } else console.log('OK', msg); }
function grab(name){
  var i = src.indexOf('function ' + name + '(');
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0, j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}
function run(ctx){
  ctx.escapeHtml = function(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;'); };
  vm.createContext(ctx);
  vm.runInContext(grab('socialScheduleBlockHTML_') + '\nthis.f = socialScheduleBlockHTML_;', ctx);
  return ctx.f;
}
var base = { state: { selectedId: 'd1', selectedCatId: 'c1', published: {} }, isBlogInstaCategory: function(){ return true; },
  PlannerSocial: { schedule: function(){} }, getChannelPlan_: function(){ return null; }, opsPlanChipLabel_: function(){ return '12/4 19:30'; } };
function mk(over){ var c = {}; Object.keys(base).forEach(function(k){ c[k] = base[k]; }); Object.keys(over || {}).forEach(function(k){ c[k] = over[k]; }); return c; }

var h = run(mk())('threads');
assert(/data-social-schedule/.test(h) && /PlannerSocial\.schedule\('threads'\)/.test(h), 'threads: 예약 버튼이 있다');
assert(/>예약하기</.test(h), 'threads: 예약이 없으면 「예약하기」');
assert(!/지금 올리기|예약 완료|mark-scheduled/.test(h), '지금 올리기·예약 완료 버튼은 없다');
assert(/PlannerSocial\.schedule\('instagram'\)/.test(run(mk())('insta')), 'insta: 인스타 예약 버튼');
assert(/12\/4 19:30 수정/.test(run(mk({ getChannelPlan_: function(){ return { at: '2026-12-04T10:30:00Z' }; } }))('threads')), '예약이 있으면 날짜 수정');
assert(/>예약하기</.test(run(mk({ getChannelPlan_: function(){ return { at: '2026-12-04T10:30:00Z' }; }, state: { selectedId: 'd1', selectedCatId: 'c1', published: { d1: { tabPublished: { threads: true } } } } }))('threads')), '이미 발행했으면 「예약하기」');
assert(run(mk({ isBlogInstaCategory: function(){ return false; } }))('threads') === '', '블로그·인스타 카테고리가 아니면 없다');
assert(run(mk({ PlannerSocial: undefined }))('threads') === '', 'PlannerSocial이 없으면 없다');
assert(/socialScheduleBlockHTML_\('threads'\)/.test(src) && /socialScheduleBlockHTML_\('insta'\)/.test(src), '두 탭 본문에 넣었다');
assert(!/PlannerSocial\.actionsHTML/.test(src), '하단은 검토 완료·직접 올리기만(actionsHTML 되살리지 않음)');
process.exit(fail ? 1 : 0);
