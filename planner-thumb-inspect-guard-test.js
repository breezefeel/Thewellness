/* node planner-thumb-inspect-guard-test.js — 썸네일 메인 문구·패널 색·검수 마침 자동 점검 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var css = fs.readFileSync(path.join(dir, 'planner.css'), 'utf8');
var index = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
var guide = fs.readFileSync(path.join(dir, '콘텐츠_기준.md'), 'utf8');
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); }
  else console.log('OK', msg);
}
function grab(name){
  var token = 'function ' + name + '(';
  var i = src.indexOf(token);
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0, j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}

var rulesCtx = { module: { exports: {} }, exports: {} };
vm.createContext(rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-banned-words.js'), 'utf8'), rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-sync-rules.js'), 'utf8'), rulesCtx);
var R = rulesCtx.PlannerSyncRules;

assert(R.plannerThumbProgramColor({ catId: 0 }) === '#3574D7', '도수 프로그램 색');
assert(R.plannerThumbProgramColor({ catId: 1 }) === '#129F74', '리얼무브먼트 프로그램 색');
assert(R.plannerThumbProgramColor({ catId: 2 }) === '#E1671F', '리얼페이스 프로그램 색');
assert(R.plannerThumbProgramColor({ catId: 3 }) === '#1D3E99', 'CMT 프로그램 색');
assert(R.plannerThumbProgramColor({ catId: 4 }) === '#C81F47', 'IFC 프로그램 색');
assert(R.plannerThumbProgramColor({ catId: 5 }) === '#0F6D67', 'Re:Al 프로그램 색');
assert(R.plannerThumbProgramColor({ catId: 7, programCatId: 1 }) === '#129F74', '카드 programCatId가 패널 색을 정한다');

assert(R.plannerThumbHolidayGreetingExempt({ catId: 6, topic: '새해 기념일 인사' }) === true, '미카닥 기념일 인사만 예외');
assert(R.plannerThumbHolidayGreetingExempt({ catId: 1, topic: '회원 변화·일상' }) === false, '리얼무브먼트 일상은 예외가 아니다');
assert(R.plannerThumbHolidayGreetingExempt({ catId: 6, topic: '오늘 찍힌 사진' }) === false, '일반 일상 공유도 메인 문구가 필요하다');

var missing = R.plannerInspectThumbPrecheck({ draft: { catId: 1, topic: '회원 변화' }, content: { images: {} }, catId: 1 });
assert(missing.ok === false && missing.reasons.some(function(r){ return r.code === 'thumb-missing'; }), '썸네일이 없으면 검수 전 점검이 막는다');

var noMain = R.plannerInspectThumbPrecheck({
  draft: { catId: 1, topic: '회원 변화·일상' },
  catId: 1,
  content: { images: { thumbMakerSaved: { fileName: 'daily.jpg', fields: { hero: '' } } } }
});
assert(noMain.ok === false && noMain.reasons.some(function(r){ return r.code === 'thumb-main'; }), '메인 문구가 없으면 막는다');

var navy = R.plannerInspectThumbPrecheck({
  draft: { catId: 0, topic: '도수 글' },
  catId: 0,
  content: { images: { thumbMakerSaved: { fileName: 'thumb.jpg', mainText: '목이 뻐근할 때', panelColor: '#1D3E99', panelSolid: true, panelStyle: 'solid' } } }
});
assert(navy.ok === false && navy.reasons.some(function(r){ return r.code === 'thumb-color'; }), '프로그램 색이 아니면 막는다');

var unknownColor = R.plannerInspectThumbPrecheck({
  draft: { catId: 1, topic: '리얼 글' },
  catId: 1,
  content: { images: { thumbMakerSaved: { fileName: 'thumb.jpg', mainText: '아침 첫걸음' } } }
});
assert(unknownColor.ok === false && unknownColor.reasons.some(function(r){ return r.code === 'thumb-color'; }), '단색 패널을 확인할 수 없으면 막는다');

function bandPixels_(hex, gradientTo){
  var w = 40, h = 50;
  var pixels = new Uint8ClampedArray(w * h * 4);
  function rgb(hx){
    return [parseInt(hx.slice(1, 3), 16), parseInt(hx.slice(3, 5), 16), parseInt(hx.slice(5, 7), 16)];
  }
  var top = rgb('#88aa99');
  var a = rgb(hex);
  var b = gradientTo ? rgb(gradientTo) : a;
  for(var y = 0; y < h; y++){
    for(var x = 0; x < w; x++){
      var i = (y * w + x) * 4;
      var c = top;
      if(y >= Math.floor(h * 0.72)){
        if(gradientTo){
          var t = (y - Math.floor(h * 0.72)) / Math.max(1, h - Math.floor(h * 0.72));
          c = [
            Math.round(a[0] + (b[0] - a[0]) * t),
            Math.round(a[1] + (b[1] - a[1]) * t),
            Math.round(a[2] + (b[2] - a[2]) * t)
          ];
        } else c = a;
      }
      pixels[i] = c[0]; pixels[i + 1] = c[1]; pixels[i + 2] = c[2]; pixels[i + 3] = 255;
    }
  }
  return { pixels: pixels, w: w, h: h };
}
var realSolid = bandPixels_('#0F6D67');
var realGrad = bandPixels_('#1a4a46', '#113130');
var ifcGrad = bandPixels_('#6b2748', '#3a1830');
assert(R.plannerThumbAnalyzePanelBand(realSolid.pixels, realSolid.w, realSolid.h, '#0F6D67').solid === true, 'Re:Al 단색 패널은 통과 후보');
assert(R.plannerThumbAnalyzePanelBand(realGrad.pixels, realGrad.w, realGrad.h, '#0F6D67').solid !== true, 'Re:Al 어두운 그라데이션 #113130 은 단색 패널이 아니다');
assert(R.plannerThumbSameFamilyDark({ r: 17, g: 49, b: 48 }, '#0F6D67') === true, '#113130 은 Re:Al 같은 계열의 어두운 색');
assert(R.plannerThumbAnalyzePanelBand(ifcGrad.pixels, ifcGrad.w, ifcGrad.h, '#C81F47').solid !== true, 'IFC 어두운 자주 그라데이션은 단색 패널이 아니다');

var gradMeta = R.plannerInspectThumbPrecheck({
  draft: { catId: 5, topic: 'Re:Al 글' },
  catId: 5,
  content: { images: { thumbMakerSaved: { fileName: 'real.jpg', mainText: '움직임', panelColor: '#0F6D67', panelStyle: 'gradient', panelSolid: false } } }
});
assert(gradMeta.ok === false && gradMeta.reasons.some(function(r){ return r.code === 'thumb-color'; }), '그라데이션 메타데이터는 막는다');

var sampledGrad = R.plannerInspectThumbPrecheck({
  draft: { catId: 5, topic: 'Re:Al 글' },
  catId: 5,
  content: { images: { thumbMakerSaved: { fileName: 'real.jpg', mainText: '움직임', panelColor: '#0F6D67', panelSolid: true } } },
  panelSample: R.plannerThumbAnalyzePanelBand(realGrad.pixels, realGrad.w, realGrad.h, '#0F6D67')
});
assert(sampledGrad.ok === false && sampledGrad.reasons.some(function(r){ return r.code === 'thumb-color'; }), '저장된 그림이 어두운 그라데이션이면 메타데이터가 있어도 막는다');

var inferredNavy = R.plannerInspectThumbPrecheck({
  draft: { catId: 1, topic: '리얼 글' },
  catId: 1,
  content: { images: { thumbMakerSaved: { fileName: 'thumb.jpg', mainText: '아침 첫걸음' }, thumbMakerState: { catId: 3 } } }
});
assert(inferredNavy.ok === false && inferredNavy.reasons.some(function(r){ return r.code === 'thumb-color'; }), '저장된 카테고리로 패널 색을 알 수 있으면 검사한다');

var okCard = R.plannerInspectThumbPrecheck({
  draft: { catId: 1, topic: '리얼 글' },
  catId: 1,
  content: { images: { thumbMakerSaved: { fileName: 'thumb.jpg', mainText: '아침 첫걸음', panelColor: '#129F74', panelSolid: true, panelStyle: 'solid' } } }
});
assert(okCard.ok === true, '메인 문구와 프로그램 색 단색 패널이 맞으면 통과');

var holiday = R.plannerInspectThumbPrecheck({
  draft: { catId: 6, topic: '설날 기념일 인사' },
  catId: 6,
  content: { images: { thumbMakerSaved: { fileName: 'hello.jpg', fields: { hero: '' } } } }
});
assert(holiday.ok === true && holiday.exempt === true, '기념일 인사는 메인 문구 없이 통과');

assert(/검수 마침/.test(R.plannerInspectThumbPrecheckMessage(missing)), '막힘 이유는 한국어로 안내한다');
assert(R.plannerBodyEditedAfterInspect({ inspectDone: true, bodyEditedAfterInspectAt: '2026-12-31T05:20:00.000Z' }) === true, '검수 뒤 본문 수정 표시');
assert(R.plannerBodyEditedAfterInspect({ inspectDone: false, bodyEditedAfterInspectAt: '2026-12-31T05:20:00.000Z' }) === false, '검수 전에는 본문 수정 배지를 켜지 않는다');
assert(/\d+\/\d+/.test(R.plannerBodyEditedAfterInspectLabel('2026-12-31T05:20:00.000Z')), '본문 수정 시각을 짧게 보여 준다');

assert(src.indexOf('글자 썸네일 없음') < 0 && src.indexOf('글자 썸네일을 만들지 않습니다') < 0 && src.indexOf('글자 썸네일·후킹은 없습니다') < 0, '글자 썸네일 없음 안내를 거둔다');
assert(guide.indexOf('글자 썸네일을 올리지 않는다') < 0 && guide.indexOf('글자를 올리지 않는다') < 0, '콘텐츠 기준에서 글자 없는 썸네일 규칙을 거둔다');
assert(guide.indexOf('모든 카드의 썸네일에는 메인 문구가 있어야 한다') >= 0, '콘텐츠 기준에 메인 문구 규칙');
assert(guide.indexOf('기념일 인사') >= 0 && guide.indexOf('#3574D7') >= 0 && guide.indexOf('#129F74') >= 0, '콘텐츠 기준에 예외와 프로그램 색');
assert(src.indexOf('저장된 썸네일에 메인 문구가 있다') >= 0 && src.indexOf('프로그램 색 단색 패널이 있다') >= 0, '검수 체크리스트에 썸네일 규칙');
assert(src.indexOf('thumbPanelColorControlsHTML_') >= 0 && src.indexOf('프로그램 색') >= 0 && src.indexOf('색 바꾸기') >= 0, '썸네일 만들기에서 패널 색을 잠근다');
assert(src.indexOf('lockThumbPanelColorToProgram_') >= 0 && src.indexOf('panelColor:') >= 0, '저장할 때 패널 색 메타데이터를 남긴다');
assert(grab('setDraftInspectDone_').indexOf('inspectThumbPrecheckBlocks_') >= 0, '검수 마침은 자동 점검을 탄다');
assert(grab('onSheetMarkReviewed_').indexOf('inspectThumbPrecheckBlocks_') < 0, '원장 최종 검토 완료는 이 점검으로 막지 않는다');
assert(src.indexOf('검수 후 본문 수정됨') >= 0 && src.indexOf('badge-thumb-warn') >= 0, '카드와 체크리스트에 짧은 경고 배지');
assert(css.indexOf('.badge-thumb-warn') >= 0 && css.indexOf('.thumb-panel-swatch') >= 0, '경고 배지와 패널 색 스타일');
assert(index.indexOf('planner.js?v=552') >= 0 && index.indexOf('planner-sync-rules.js?v=467') >= 0 && index.indexOf('planner.css?v=465') >= 0, '캐시 버전을 올렸다');
assert(src.indexOf('function paintThumbBottomScrim_') >= 0 && grab('paintThumbBottomScrim_').indexOf('createLinearGradient') >= 0 && grab('paintThumbBottomScrim_').indexOf('ctx.fillStyle = panel') >= 0, '썸네일 메이커는 단색 패널을 기본으로 칠한다');
assert(grab('paintThumbBottomScrim_').indexOf('thumbScrimBlackStops_') < 0, '기본 패널은 검은 그라데이션만 깔지 않는다');

var inspectCtx = {
  PlannerSyncRules: R,
  state: {},
  draft: { id: 'd1', inspectDone: false, topic: '회원 변화', catId: 1 },
  toast: '',
  findDraftByIdAnywhere_: function(){ return inspectCtx.draft; },
  draftInspectDone_: function(d){ return d.inspectDone === true; },
  getDraftContent_: function(){ return { images: { thumbMakerSaved: { fileName: 'daily.jpg', fields: { hero: '' } } } }; },
  getCatIdFromDraftId_: function(){ return 1; },
  stampDraftActivity_: function(){},
  stampDraftBrandOverride_: function(){},
  saveFocusedReviewStatus_: function(){ inspectCtx.saved = true; },
  mountSheetInspectPanel_: function(){},
  paintSheetReviewBar_: function(){},
  renderMain: function(){},
  setAppToast: function(msg){ inspectCtx.toast = String(msg || ''); }
};
vm.createContext(inspectCtx);
vm.runInContext([
  grab('thumbPanelSampleCacheKey_'),
  grab('readThumbPanelSampleCache_'),
  grab('writeThumbPanelSampleCache_'),
  grab('thumbSavedImageUrl_'),
  grab('sampleThumbPanelFromContent_'),
  grab('ensureThumbPanelSample_'),
  grab('inspectThumbPrecheckForDraft_'),
  grab('inspectThumbPrecheckBlocks_'),
  grab('commitDraftInspectDone_'),
  grab('inspectAfterServerRefresh_'),
  grab('setDraftInspectDone_'),
  'this.setDraftInspectDone_ = setDraftInspectDone_;'
].join('\n'), inspectCtx);
inspectCtx.setDraftInspectDone_('d1', true, { preventDefault: function(){}, stopPropagation: function(){} }, { skipRefresh: true });
assert(inspectCtx.draft.inspectDone !== true && /메인 문구/.test(inspectCtx.toast), '메인 문구 없는 카드는 검수 마침이 막힌다');

inspectCtx.getDraftContent_ = function(){
  return { images: { thumbMakerSaved: { fileName: 'daily.jpg', mainText: '오늘의 장면', panelColor: '#129F74', panelSolid: true, panelStyle: 'solid', fields: { hero: '오늘의 장면' } } } };
};
inspectCtx.setDraftInspectDone_('d1', true, { preventDefault: function(){}, stopPropagation: function(){} }, { skipRefresh: true });
assert(inspectCtx.draft.inspectDone === true, '썸네일 점검을 통과하면 검수 마침이 된다');

if(fail){
  console.log(fail + ' failed');
  process.exit(1);
}
console.log('thumb inspect guard tests passed');
