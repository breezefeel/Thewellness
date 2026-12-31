/* node planner-mango-thumb-template-test.js */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var fail = 0;
function assert(cond, msg){
  if(!cond){
    fail++;
    console.log('FAIL', msg);
  } else {
    console.log('OK', msg);
  }
}
function grab(name){
  var token = 'function ' + name + '(';
  var i = src.indexOf(token);
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0;
  var j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){
      depth--;
      if(!depth) return src.slice(i, k + 1);
    }
  }
  throw new Error('unclosed ' + name);
}
var names = [
  'replaceMangoCautionPhrase_',
  'applyMangoCautionPhraseToBrief_',
  'thumbBrandMinPx_',
  'thumbScrimBlackStops_',
  'thumbScrimBlackAlphaAt_',
  'thumbSrgbChannel_',
  'thumbRelativeLuminance_',
  'thumbContrastRatio_',
  'thumbHexRgb_',
  'thumbScrimContrastOnWhite_'
];
var ctx = { Math: Math, parseInt: parseInt, isFinite: isFinite, Number: Number, String: String };
vm.createContext(ctx);
var decl = src.slice(src.indexOf('var MANGO_CAUTION_OLD_LINE_'), src.indexOf('function replaceMangoCautionPhrase_'));
vm.runInContext(decl + '\n' + names.map(grab).join('\n'), ctx);

var oldLine = '무리해서 늘리지 말고 병원 진료를 먼저';
var nextLine = '무리해서 늘리지 말고 병원에서 먼저 확인';
var stored = '【6. 주의】\n헤드: 이땐 따라 하지 마세요\n• ' + oldLine + '\n비주얼: 주의 카드';
var shown = ctx.replaceMangoCautionPhrase_(stored + '\n\n' + stored);
assert(shown.indexOf(oldLine) < 0, 'reading the old caution line swaps it out');
assert((shown.match(new RegExp(nextLine, 'g')) || []).length === 2, 'intro and paste copies both show the new line');
var brief = { intro: '• ' + oldLine, mangoInputPaste: '• ' + oldLine, productName: '그대로' };
ctx.applyMangoCautionPhraseToBrief_(brief);
assert(brief.intro.indexOf(nextLine) >= 0 && brief.mangoInputPaste.indexOf(nextLine) >= 0, 'a regenerated brief replaces both fields');
assert(brief.productName === '그대로', 'phrase replace does not touch the title');
assert(src.indexOf("'" + oldLine + "'") >= 0, 'the old line remains only as the read-time search key');
assert(src.indexOf(nextLine) >= 0, 'new caution line is in the template');
var bulletAt = src.indexOf('var cautionBullets');
var bullet = src.slice(bulletAt, src.indexOf('];', bulletAt));
assert(bullet.indexOf(oldLine) < 0 && bullet.indexOf('MANGO_CAUTION_LINE_') >= 0, 'new briefs are built with the new caution line');
assert(src.indexOf('「진료」는 쓰지 마세요') >= 0, 'slide prompt tells regeneration not to write 진료');

assert(ctx.thumbBrandMinPx_(1080) === 28, 'brand line is at least 28px on a 1080 canvas');
assert(ctx.thumbBrandMinPx_(540) === 28, 'narrow preview does not drop the brand line under 28px');
assert(ctx.thumbBrandMinPx_(2160) >= 56, 'a 2160 canvas scales the brand floor with the width');

var textT = 0.11 / (1 - 0.62 + 0.11);
var black = ctx.thumbScrimBlackAlphaAt_(textT);
assert(black >= 0.8, 'subtitle sits on a dark scrim (alpha ' + black.toFixed(2) + ')');
var tints = ['#1e2a44', '#333333', '#332b23', '#0F172A', '#1A1A1A', '#1f3d32', '#065F46'];
tints.forEach(function(hex){
  var ratio = ctx.thumbScrimContrastOnWhite_(black, hex, 0.16);
  assert(ratio >= 4.5, hex + ' subtitle contrast ' + ratio.toFixed(2) + ' >= 4.5');
});
var oldRatio = ctx.thumbScrimContrastOnWhite_(0.21, '#333333', 0);
assert(oldRatio < 4.5, 'the previous light scrim was under 4.5 (got ' + oldRatio.toFixed(2) + ')');

var colorBlock = src.slice(src.indexOf('const THUMB_PROGRAM_COLORS'), src.indexOf('const THUMB_SCRIM_BY_CAT'));
var expect = {
  0: '#3574D7',
  1: '#129F74',
  2: '#E1671F',
  3: '#1D3E99',
  4: '#C81F47',
  5: '#0F6D67',
  6: '#3D8B6A',
  7: '#34D399'
};
Object.keys(expect).forEach(function(id){
  var re = new RegExp(id + ':\\s*\\{[^}]*base:\\s*\'' + expect[id] + '\'');
  assert(re.test(colorBlock), 'program ' + id + ' uses ' + expect[id]);
});
['0', '1', '2', '3', '4', '5'].forEach(function(id){
  var hex = expect[id];
  var same = new RegExp(id + ':\\s*\\{[^}]*tint:\\s*\'' + hex + '\'[^}]*tint2:\\s*\'' + hex + '\'[^}]*glow:\\s*\'' + hex + '\'');
  assert(same.test(colorBlock), 'program ' + id + ' thumbnail panel uses ' + hex);
});
assert(src.indexOf('function paintThumbBottomScrim_') >= 0, 'both layouts share the solid panel painter');
assert((src.match(/paintThumbBottomScrim_\(/g) || []).length >= 3, 'template and sian A both paint the shared panel');
var scrimFn = src.slice(src.indexOf('function paintThumbBottomScrim_'), src.indexOf('function thumbPanelTextColor_'));
assert(scrimFn.indexOf('ctx.fillStyle = panel') >= 0 && scrimFn.indexOf('thumbScrimBlackStops_') < 0, 'default thumbnail panel is a solid program color, not a dark gradient');

if(fail){
  console.log(fail + ' failed');
  process.exit(1);
}
console.log('mango phrase and thumb template tests passed');
