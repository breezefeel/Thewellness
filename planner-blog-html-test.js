/* node planner-blog-html-test.js
 * 네이버 붙여넣기 HTML·본문·미리보기가 같은 블록에서 나오고,
 * 12/6·12/7·12/9처럼 빈 줄 덩어리마다 번호가 붙지 않는지 확인한다.
 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); }
  else console.log('OK', msg);
}
var ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'planner-blog-html.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'planner-sync-rules.js'), 'utf8'), ctx);
var H = ctx.PlannerBlogHtml;
var R = ctx.PlannerSyncRules;

function chunks(text){
  return String(text || '').split(/\n\s*\n/).map(function(s){ return s.trim(); }).filter(Boolean);
}

var dec9 = [
  '【고개 돌리기】',
  '천천히 좌우로 돌리세요.',
  '하다가 불편하면 멈추세요',
  '',
  '⏱ 좌우 10초',
  '',
  '【어깨 내리기】',
  '귀를 멀리 두세요.',
  '',
  '⏱ 15초',
  '',
  '【날개뼈 모으기】',
  '등을 모아 주세요.',
  '',
  '⏱ 8회',
  '',
  '【턱 당기기】',
  '턱을 살짝 당기세요.',
  '',
  '이럴 땐 병원에 가 보세요',
  '팔이 저리면 병원에서 확인해 보세요.'
].join('\n');

var dec7 = [
  '【손목 돌리기】',
  '천천히 원을 그리세요.',
  '',
  '⏱ 10초',
  '',
  '【손가락 펴기】',
  '주먹을 쥐었다 펴세요.',
  '',
  '⏱ 8회',
  '',
  '이럴 땐 병원에 가 보세요',
  '힘이 빠지면 병원에서 확인해 보세요.'
].join('\n');

var dec6 = [
  '【목 늘리기】',
  '턱을 당긴 채 고개를 길게 하세요.',
  '',
  '⏱ 10초 × 2',
  '',
  '【어깨 돌리기】',
  '어깨를 뒤로 크게 돌리세요.',
  '하다가 불편하면 멈추세요',
  '',
  '이럴 땐 병원에 가 보세요',
  '어지러우면 병원에서 확인해 보세요.'
].join('\n');

assert(chunks(dec9).length === 8, '12/9 원문은 빈 줄 덩어리 8개');
assert(chunks(dec7).length === 5, '12/7 원문은 빈 줄 덩어리 5개');
assert(chunks(dec6).length === 4, '12/6 원문은 빈 줄 덩어리 4개');

var p9 = H.parseSelfCare(dec9);
var p7 = H.parseSelfCare(dec7);
var p6 = H.parseSelfCare(dec6);
assert(p9.steps.length === 4 && p9.hospital && p9.hospital.title === '이럴 땐 병원에 가 보세요', '12/9는 동작 4개와 병원 안내');
assert(p9.steps[0].time.indexOf('⏱ 좌우 10초') >= 0 && p9.steps[0].caution.indexOf('하다가 불편하면') >= 0, '12/9 시간과 주의는 첫 카드 안');
assert(p9.steps[1].time.indexOf('⏱ 15초') >= 0 && !p9.steps[1].caution, '12/9 둘째 카드는 시간만');
assert(p7.steps.length === 2 && p7.steps[0].time.indexOf('⏱ 10초') >= 0 && p7.hospital.body.indexOf('힘이 빠지면') >= 0, '12/7는 동작 2개, 병원 안내는 카드 밖');
assert(p6.steps.length === 2 && p6.steps[0].time.indexOf('⏱ 10초') >= 0 && p6.steps[1].caution.indexOf('하다가 불편하면') >= 0, '12/6 시간은 첫 카드, 주의는 둘째 카드');

function cardCount(html){ return (String(html || '').match(/data-blog-step="/g) || []).length; }
[dec9, dec7, dec6].forEach(function(src, i){
  var view = H.renderField('selfCare', src);
  var expect = [4, 2, 2][i];
  assert(cardCount(view.html) === expect && cardCount(view.previewHtml) === expect, '미리보기와 붙여넣기 카드 수가 같다 ' + expect);
  assert((view.html.match(/data-blog-hospital="1"/g) || []).length === 1, '병원 안내는 번호 없는 박스 하나');
  var hosp = view.html.slice(view.html.indexOf('data-blog-hospital'));
  assert(hosp.indexOf('#D97706') >= 0 && hosp.indexOf('border-left:4px solid #D97706') >= 0, '병원 안내는 호박색 왼쪽 선');
  assert(hosp.split('<td').length - 1 === 1, '병원 안내는 1칸 표');
  assert(!/\d+\.\s*이럴 땐 병원에/.test(view.plain), '병원 안내에는 단계 번호가 없다');
  var stepWarn = (view.lint || []).filter(function(row){ return row.msg.indexOf('카드 수') >= 0; });
  assert(stepWarn.length === 0, '동작 수와 카드 수가 맞으면 경고가 없다');
});
var first9 = H.renderField('selfCare', dec9).html.split('data-blog-step="2"')[0];
assert(first9.indexOf('⏱ 좌우 10초') >= 0 && first9.indexOf('하다가 불편하면') >= 0 && first9.indexOf('⏱ 15초') < 0, '12/9 첫 카드 안에만 첫 시간과 주의');

var loose = '【동작】\n설명입니다.\n\n⏱ 5초\n\n하다가 불편하면 멈추세요\n\n이럴 땐 병원에 가 보세요\n저리면 병원에서 확인해 보세요.';
assert(chunks(loose).length === 4, '주의가 따로 떨어진 덩어리는 4개');
var looseParsed = H.parseSelfCare(loose);
assert(looseParsed.steps.length === 1 && looseParsed.steps[0].time.indexOf('⏱ 5초') >= 0 && looseParsed.steps[0].caution.indexOf('하다가 불편하면') >= 0, '떨어진 시간과 주의도 직전 동작 카드');
assert(cardCount(H.renderField('selfCare', loose).html) === 1, '떨어진 주의 문구는 새 번호가 되지 않는다');

var refs = 'Smith J. (2020). Neck pain and exercise.\nJournal of Care, 12(3), 1-10.';
var entries = H.parseReferenceEntries(refs);
assert(entries.length === 1 && entries[0].indexOf('exercise.') >= 0 && entries[0].indexOf('Journal of Care') >= 0, '참고문헌은 마침표로 쪼개지지 않는다');
var refPack = H.renderField('references', refs);
var refParts = refPack.html.split(H.GAP);
assert(refParts.length === 2 && refParts[1].indexOf('exercise.') >= 0 && refParts[1].indexOf('Journal of Care') >= 0, '문헌 1건이 HTML 문단 1개');

var model = {
  structured: true,
  title: '고유한제목ABC',
  problem: '## 왜 그럴까요\n\n목이 **뻣뻣**할 때입니다.\n\n> 잠깐 멈추고 호흡을 고르세요.\n\n---\n\n- 어깨를 올리지 마세요\n- 턱을 당기세요',
  selfCare: dec6,
  explanation: '고개는 어깨와 함께 움직입니다.',
  cta: '예약은 글 끝에서 이어집니다.',
  references: 'Lee K. (2020). Neck. Journal, 1, 2-3.\n\nPark M. (2019). Shoulder. Rehab, 2, 4-5.',
  footerText: '👇리얼무브먼트 약수점\nhttps://booking.example/yaksu'
};
var pack = H.renderBlog(model);
assert(pack.plain.indexOf('고유한제목ABC') < 0 && pack.html.indexOf('고유한제목ABC') < 0, '본문 복사에서 제목 중복을 뺀다');
assert(pack.plain.indexOf('https://booking.example/yaksu') < 0 && pack.html.indexOf('booking.example') < 0, '본문 HTML에는 말미 URL이 없다');
assert(pack.footerPlain.indexOf('https://booking.example/yaksu') >= 0 && pack.footerPlain.indexOf('약수점') >= 0, '말미 링크는 평문 URL로 따로 둔다');
assert(pack.html.indexOf('font-size:16px') >= 0 && pack.html.indexOf('line-height:1.8') >= 0, '본문 글자 16px · 행간 1.8');
assert(pack.html.indexOf('<p><br></p>') >= 0, '문단 사이에 빈 문단을 넣는다');
assert(pack.html.indexOf('font-size:19px') >= 0 && pack.html.indexOf('<strong>왜 그럴까요</strong>') >= 0, '소제목은 굵게 19px');
assert(pack.html.indexOf('<strong>뻣뻣</strong>') >= 0, '본문 강조는 strong');
assert(pack.plain.indexOf('**') < 0 && pack.plain.indexOf('##') < 0 && !/^\s*---\s*$/m.test(pack.plain) && !/^\s*>\s/m.test(pack.plain) && !/^\s*-\s/m.test(pack.plain), '마크다운 기호를 본문에 남기지 않는다');
assert(pack.plain.indexOf('• 어깨를 올리지 마세요') >= 0, '글머리는 • 문단');
assert(pack.previewHtml === pack.html, '미리보기는 붙여넣기 HTML과 같다');
assert(cardCount(pack.html) === 2, '글 전체 복사도 12/6 카드 2개');
assert((pack.lint || []).filter(function(row){ return /제목|마크다운|주소|카드 수|쪼개/.test(row.msg); }).length === 0, '잘 만든 글에는 서식 경고가 없다');
var refParas = pack.plain.split(/\n\s*\n/).filter(function(p){ return p.indexOf('Lee K.') >= 0 || p.indexOf('Park M.') >= 0; });
assert(refParas.length === 2, '참고문헌 두 건은 문단 두 개');

var long = H.lintPaste({ plain: new Array(122).join('가'), html: '<p style="font-size:16px">x</p>', title: '', selfCare: '', references: '' });
assert(long.some(function(row){ return row.msg.indexOf('120자') >= 0; }), '120자 넘는 문단을 경고한다');
var tight = H.lintPaste({ plain: '첫 문장\n둘째 문장', html: '<p style="font-size:16px">a</p><p style="font-size:16px">b</p>', title: '첫 문장' });
assert(tight.some(function(row){ return row.msg.indexOf('빈 줄') >= 0; }), '빈 줄이 없으면 경고한다');
assert(tight.some(function(row){ return row.msg.indexOf('제목') >= 0; }), '본문 첫 줄이 제목이면 경고한다');
var marks = H.lintPaste({ plain: '**굵게**\n\n## 소제목\n\n---\n\n> 인용\n\n- 항목', html: '' });
assert(marks.some(function(row){ return row.msg.indexOf('마크다운') >= 0; }), '마크다운 기호 노출을 경고한다');
var mismatch = H.lintPaste({
  plain: '1. 【하나】\n\n2. 【둘】\n\n3. 【셋】',
  html: '<table data-blog-step="1"></table>',
  selfCare: '【하나】\n설명\n\n⏱ 1초\n\n【둘】\n설명'
});
assert(mismatch.some(function(row){ return row.msg.indexOf('카드 수') >= 0; }), '단계 번호와 카드 수가 다르면 경고한다');
var midUrl = H.lintPaste({ plain: '설명입니다.\n\nhttps://example.com/mid', html: '' });
assert(midUrl.some(function(row){ return row.msg.indexOf('주소') >= 0; }), '본문 중간 URL을 경고한다');
var splitRef = H.lintPaste({
  plain: 'Smith J.\n\n(2020). Neck pain and exercise.',
  html: '',
  references: 'Smith J. (2020). Neck pain and exercise. Journal of Care, 12(3), 1-10.'
});
assert(splitRef.some(function(row){ return row.msg.indexOf('참고문헌') >= 0; }), '마침표마다 쪼개진 참고문헌을 경고한다');
var banned = H.lintPaste({ plain: '프로필 링크에서 온라인 문진으로 확인해 보세요.', html: '' });
assert(banned.some(function(row){ return row.msg.indexOf('온라인 문진') >= 0; }), '프로필 링크 온라인 문진 문구를 경고한다');
var clumpedNums = [
  '1. 자극: 뭉친 자리를 스스로 부드럽게 풀어 봅니다.',
  '손으로 누르거나 폼롤러를 쓸 때는 아프지 않은 정도의 압으로 움직입니다.',
  '2. 스트레칭: 짧아진 쪽을 천천히 늘립니다.',
  '반동을 주지 않고 20-30초 정도 머뭅니다.',
  '3. 자세·생활습관: 앉고 서는 방식을 살핍니다.',
  '오래 앉아 있었다면 한 시간에 한 번쯤 일어납니다.',
  '4. 기능운동: 그 위에서 움직임 패턴을 익힙니다.'
].join('\n');
var numPack = H.renderField('explanation', clumpedNums);
assert(numPack.plain.indexOf('1. 자극') >= 0 && numPack.plain.indexOf('\n\n2. 스트레칭') >= 0, '번호 항목 사이에 빈 줄을 넣는다');
assert(numPack.html.indexOf('<strong>1. 자극</strong>') >= 0 && numPack.html.indexOf('<strong>2. 스트레칭</strong>') >= 0, '번호 항목 제목을 굵게 보여 준다');
assert((numPack.html.match(/<p><br><\/p>/g) || []).length >= 3, '번호 항목 사이에 빈 문단을 넣는다');
var rawClumpLint = H.lintPaste({ plain: clumpedNums, html: '<p>1. 자극</p>' });
assert(rawClumpLint.some(function(row){ return row.msg.indexOf('번호 목록') >= 0; }), '빈 줄 없는 번호 목록을 경고한다');
assert(rawClumpLint.some(function(row){ return row.msg.indexOf('굵게') >= 0; }), '항목 제목이 굵지 않으면 경고한다');

var cover = H.coverNote({ images: { thumbMakerSaved: { fileName: 'N:\\photo\\1209_neck_cover.jpg' } }, blog: {} });
assert(cover === '대표 이미지: 1209_neck_cover.jpg — 맨 위 배치', '대표 이미지 파일명과 맨 위 안내');
assert(H.coverNote({}) === '대표 이미지: 연결 없음 — 맨 위 배치', '연결된 파일이 없으면 맨 위 규칙만 안내');
assert(H.representativeFileName({ blog: { coverFileName: 'hero.png' }, images: { thumbMakerSaved: { fileName: 'thumb.jpg' } } }) === 'hero.png', '블로그에 연결된 파일명을 썸네일보다 먼저');

assert(R.plannerStripReviewState({ planned: true, drafted: true, hasVisual: true, inspectDone: true, editorFormatChecked: true }) === 'review', '서식 확인을 해도 검수 요청 상태는 그대로');
var kept = R.plannerKeepDraftCardMeta({ reviewStatus: 'scheduled', topic: '제목' }, { editorFormatChecked: true });
assert(kept.reviewStatus === 'scheduled' && kept.editorFormatChecked === true && kept.topic === '제목', '서식 확인은 예약 완료 상태를 바꾸지 않는다');
var omitted = R.plannerKeepDraftCardMeta({ reviewStatus: 'reviewed', editorFormatChecked: true }, { dateOverride: '2026-12-11' });
assert(omitted.reviewStatus === 'reviewed' && omitted.editorFormatChecked === true, '칸이 빠진 병합은 서식 확인을 지우지 않는다');

var plannerSrc = fs.readFileSync(path.join(__dirname, 'planner.js'), 'utf8');
function grab(name){
  var token = 'function ' + name + '(';
  var i = plannerSrc.indexOf(token);
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0;
  var j = plannerSrc.indexOf('{', i);
  for(var k = j; k < plannerSrc.length; k++){
    if(plannerSrc[k] === '{') depth++;
    else if(plannerSrc[k] === '}'){ depth--; if(!depth) return plannerSrc.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}
var stepCtx = { PlannerBlogHtml: H, console: console };
vm.createContext(stepCtx);
vm.runInContext(grab('parseSelfCareSteps_'), stepCtx);
assert(stepCtx.parseSelfCareSteps_(dec9).length === 4, 'parseSelfCareSteps_는 12/9를 4장으로만 센다');
assert(stepCtx.parseSelfCareSteps_(dec7).length === 2, 'parseSelfCareSteps_는 12/7을 2장으로만 센다');
assert(stepCtx.parseSelfCareSteps_(dec6).length === 2, 'parseSelfCareSteps_는 12/6을 2장으로만 센다');
assert(stepCtx.parseSelfCareSteps_('어깨를 내리세요\n\n턱을 당기세요').length === 2, '【】가 없는 예전 단계는 그대로 나눈다');

var normCtx = { PlannerSyncRules: R, imageSigFromValue_: function(){ return ''; } };
vm.createContext(normCtx);
vm.runInContext(grab('normalizeDraftRowForSync_'), normCtx);
var rowOn = normCtx.normalizeDraftRowForSync_({ id: 'd1', topic: '목', reviewStatus: 'reviewed', editorFormatChecked: true });
assert(rowOn.reviewStatus === 'reviewed' && rowOn.editorFormatChecked === true, '서식 확인은 카드 행에 남고 검수 완료는 그대로');
var rowOff = normCtx.normalizeDraftRowForSync_({ id: 'd2', topic: '목', reviewStatus: 'scheduled' });
assert(rowOff.editorFormatChecked === undefined && rowOff.reviewStatus === 'scheduled', '확인하지 않은 카드에는 칸이 생기지 않는다');

var savedId = '';
var editCtx = {
  state: { draftBrandOverrides: {}, _reviewLockSync: false },
  findDraftByIdAnywhere_: function(){ return editCtx.draft; },
  stampDraftActivity_: function(){},
  stampDraftBrandOverride_: function(id, patch){ editCtx.ov = { id: id, patch: patch }; },
  saveFocusedReviewStatus_: function(id){ savedId = id; },
  saveFocusedDraftChange_: function(id){ savedId = 'full:' + id; },
  paintSheetReviewBar_: function(){},
  renderMain: function(){},
  setAppToast: function(msg){ editCtx.toast = msg; },
  document: { querySelectorAll: function(){ return []; } },
  draft: { id: 'd9', reviewStatus: 'reviewed', topic: '그대로', dateOverride: '2026-12-09' }
};
vm.createContext(editCtx);
vm.runInContext(grab('setDraftEditorFormatChecked_') + '\nthis.setDraftEditorFormatChecked_ = setDraftEditorFormatChecked_;', editCtx);
editCtx.setDraftEditorFormatChecked_('d9', true, { preventDefault: function(){}, stopPropagation: function(){} });
assert(editCtx.draft.editorFormatChecked === true && editCtx.draft.reviewStatus === 'reviewed' && editCtx.draft.topic === '그대로', '체크는 검수 완료와 제목을 바꾸지 않는다');
assert(savedId === 'd9' && editCtx.ov.patch.editorFormatChecked === true && !editCtx.ov.patch.reviewStatus, '체크는 상태 저장만 하고 검수 상태는 안 보낸다');
assert(grab('setDraftEditorFormatChecked_').indexOf('reviewStatus') < 0, '서식 확인 함수는 검수 상태를 쓰지 않는다');
assert(grab('setDraftEditorFormatChecked_').indexOf('saveFocusedReviewStatus_') >= 0 && grab('setDraftEditorFormatChecked_').indexOf('saveFocusedDraftChange_') < 0, '서식 확인은 본문 키를 올리지 않는다');
var reviewHead = grab('sheetBlogReviewHead_');
var copyBar = grab('sheetFullCopyBar_');
var editField = grab('sheetEditField_');
var sheetRender = grab('renderSheetContent');
assert(reviewHead.indexOf('sheetFullCopyBar_') >= 0 && reviewHead.indexOf('sheetBlogCoverNoteHTML_') < 0 && reviewHead.indexOf('editorFormatCheckHTML_') < 0 && reviewHead.indexOf('sheetBlogLivePreviewHTML_') < 0 && reviewHead.indexOf('blog-quality-note') < 0 && reviewHead.indexOf('sheetBlogHelpHtml_') < 0, '블로그 상단은 전체 복사만 남긴다');
assert(copyBar.indexOf('>전체 복사<') >= 0 && copyBar.indexOf('전체 복사(HTML)') < 0 && copyBar.indexOf('말미 링크 복사') < 0, '복사는 전체 복사 버튼 하나');
assert(editField.indexOf('selfcare-steps') < 0 && editField.indexOf('blog-markup-preview') < 0, '칸 아래 따라하기·서식 미리보기를 그리지 않는다');
assert(editField.indexOf('data-selfcare-preview') >= 0 && editField.indexOf('data-blog-markup') >= 0, '칸 복사는 서식 속성을 유지한다');
assert(sheetRender.indexOf('reelCaptionSheetBlock_') < 0 && sheetRender.indexOf('content-lint-box') < 0 && sheetRender.indexOf('instaExtraFoldHTML_(ig)') >= 0, '인스타 탭에 릴스 캡션·게시 정보를 접이식으로 두고, 자동 점검 상자는 카드 창에 넣지 않는다');
assert(sheetRender.indexOf("externalReserveSheetBlock_('blog')") >= 0 && sheetRender.indexOf("externalReserveSheetBlock_('insta')") >= 0 && sheetRender.indexOf("externalReserveSheetBlock_('threads')") >= 0 && sheetRender.indexOf('externalReserveSheetBlock_(newsExternalReserveKey_') >= 0, '블로그·인스타·쓰레드·소식 본문에 직접 예약 기록 칸을 둔다');
assert(sheetRender.indexOf("staleChannelPlanNoteHTML_('blog')") >= 0 && sheetRender.indexOf("staleChannelPlanNoteHTML_('insta')") >= 0 && sheetRender.indexOf("staleChannelPlanNoteHTML_('threads')") >= 0, '예전 예약 기록 안내를 예약 칸 옆에 둔다');
assert(grab('setDraftEditorFormatChecked_').indexOf('editorFormatChecked') >= 0, '서식 확인 저장은 남긴다');
assert(grab('applySheetBlogEdits_').indexOf('sheet-reel-caption') >= 0 && grab('readSheetInstaEdits_').indexOf('reelCaption') >= 0, '숨긴 칸이 없어도 저장된 릴스 캡션은 그대로 읽는다');
assert(fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').indexOf('planner-blog-html.js?v=3') >= 0, 'index가 서식 모듈을 불러온다');
var swapped = H.renderBlog({
  structured: true,
  problem: '문제문장',
  selfCare: '케어문장',
  explanation: '원리문장',
  cta: '마무리문장',
  sectionOrder: ['cta', 'problem', 'explanation', 'selfCare']
});
assert(swapped.plain.indexOf('마무리문장') < swapped.plain.indexOf('문제문장'), '저장한 순서로 본문을 붙인다');
assert(swapped.plain.indexOf('문제문장') < swapped.plain.indexOf('원리문장') && swapped.plain.indexOf('원리문장') < swapped.plain.indexOf('케어문장'), '라벨과 내용이 한 칸으로 움직인다');
var untouched = H.renderBlog({
  structured: true,
  problem: '문제문장',
  selfCare: '케어문장',
  explanation: '원리문장',
  cta: '마무리문장'
});
assert(untouched.plain.indexOf('문제문장') < untouched.plain.indexOf('케어문장') && untouched.plain.indexOf('케어문장') < untouched.plain.indexOf('원리문장') && untouched.plain.indexOf('원리문장') < untouched.plain.indexOf('마무리문장'), '순서가 없으면 기본 순서');
assert(H.sectionOrderToStore(['problem', 'selfCare', 'explanation', 'cta'], ['problem', 'selfCare', 'explanation', 'cta']) === null, '기본 순서는 저장하지 않는다');
assert(JSON.stringify(H.sectionOrderToStore(['cta', 'problem'], ['problem', 'selfCare', 'explanation', 'cta'])) === JSON.stringify(['cta', 'problem', 'selfCare', 'explanation']), '빠진 칸은 뒤에 붙인다');
assert(JSON.stringify(H.normalizeSectionOrder(undefined, ['problem', 'selfCare'])) === JSON.stringify(['problem', 'selfCare']), '없는 순서는 기본값');
assert(editField.indexOf('data-blog-section') >= 0 && editField.indexOf('data-section-move="up"') >= 0 && editField.indexOf('▲') >= 0 && editField.indexOf('▼') >= 0, '문단 칸에 위아래 버튼');
assert(sheetRender.indexOf('renderBlogBodyFieldsHTML_') >= 0, '블로그 본문 칸을 순서대로 그린다');
assert(grab('applySheetBlogEdits_').indexOf('sectionOrder') >= 0 && grab('blogForSheet_').indexOf('sectionOrder') >= 0, '순서는 기존 블로그 저장에 남고 열 때도 유지한다');

console.log(fail ? ('FAILED ' + fail) : 'ALL PASS');
process.exit(fail ? 1 : 0);
