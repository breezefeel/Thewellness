/* node planner-director-choice-test.js — 체크리스트 기본 닫힘 · 검토 요청 선택 · 최종 검토 호환 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var css = fs.readFileSync(path.join(dir, 'planner.css'), 'utf8');
var rulesCtx = { module: { exports: {} }, exports: {} };
vm.createContext(rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-banned-words.js'), 'utf8'), rulesCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'planner-sync-rules.js'), 'utf8'), rulesCtx);
var R = rulesCtx.PlannerSyncRules;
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

var inspectHtml = grab('sheetInspectPanelHTML_');
assert(inspectHtml.indexOf('sheet-inspect-panel') >= 0, '체크리스트 패널이 있다');
assert(inspectHtml.indexOf(" open") < 0 && inspectHtml.indexOf("' open'") < 0, '체크리스트는 기본으로 닫혀 있다');
assert(inspectHtml.indexOf('<details class="sheet-inspect-panel"') >= 0, '체크리스트는 눌러서 펼친다');

var pending = {
  status: 'pending',
  items: [
    { id: 'thumb-photo', kind: 'photo', label: '썸네일 사진', target: 'images.selectedThumb', candidates: [{ id: 'p1', url: 'https://example.com/a.jpg', label: '후보 1' }] },
    { id: 'thumb-copy', kind: 'text', label: '썸네일 문구', target: 'insta.hook', allowCustom: true, candidates: [{ id: 't1', text: '임상에서 바로 쓰는 기준' }] }
  ]
};
assert(R.plannerDirectorChoicesPending(pending) === true, '고를 항목이 있으면 검토 요청');
assert(R.plannerStripReviewState({ planned: true, drafted: true, directorChoices: pending }) === 'choice', '선택 대기 카드는 검토 요청');
assert(R.plannerStripReviewState({ planned: true, drafted: true, hasVisual: true, inspectDone: true }) === 'review', '기존 검수 요청 카드는 최종 검토 상태로 남는다');
assert(R.plannerReviewStateLabel('review') === '최종 검토', '기존 review 화면 이름은 최종 검토');
assert(R.plannerReviewStateLabel('reviewed') === '예약 진행 중', 'reviewed 화면 이름은 예약 진행 중');
assert(R.plannerNormalizeReviewStatus('reviewed') === 'reviewed', '예약 승인 저장 값은 reviewed 그대로');
assert(R.plannerFooterShowsReview('choice', false, '') === false, '검토 요청 카드에는 최종 검토 버튼을 두지 않는다');

var picked = R.plannerNormalizeDirectorChoices(pending);
picked.items[0].selectedId = 'p1';
picked.items[0].selectedUrl = 'https://example.com/a.jpg';
picked.items[1].selectedId = 't1';
picked.items[1].selectedText = '임상에서 바로 쓰는 기준';
assert(R.plannerDirectorChoicesAllSelected(picked) === true, '사진과 문장을 모두 고르면 확정할 수 있다');
picked.status = 'done';
assert(R.plannerDirectorChoicesPending(picked) === false, '확정한 선택은 검토 요청이 아니다');
assert(R.plannerStripReviewState({ planned: true, drafted: true, directorChoices: picked }) === 'prep', '선택이 끝나면 준비 중');

var content = { insta: {}, images: {} };
R.plannerApplyDirectorChoiceToContent(content, picked.items[0]);
R.plannerApplyDirectorChoiceToContent(content, picked.items[1]);
assert(content.images.selectedThumb === 'https://example.com/a.jpg', '고른 사진은 카드 내용에 반영된다');
assert(content.insta.hook === '임상에서 바로 쓰는 기준', '고른 문장은 카드 내용에 반영된다');
assert(content.directorChoiceResults['thumb-photo'].value === 'https://example.com/a.jpg', '봇이 읽을 선택 결과가 남는다');

var kept = R.plannerKeepDraftCardMeta({ id: 'd1', topic: '제목' }, { directorChoices: pending });
assert(kept.directorChoices && kept.directorChoices.items.length === 2, '카드 메타에 선택 항목이 남는다');

assert(grab('normalizeDraftRowForSync_').indexOf('directorChoices') >= 0, '선택 항목은 카드 행 필드');
assert(src.indexOf('id="sheet-choice-panel"') >= 0, '카드 창에 선택 패널이 있다');
assert(grab('mountSheetDirectorChoices_').indexOf("insertAdjacentHTML('afterbegin'") >= 0, '카드를 열면 선택 항목이 맨 위에 보인다');
assert(css.indexOf('.sheet-choice-photo') >= 0 && css.indexOf('.ops-review-badge.is-choice') >= 0, '사진 후보와 검토 요청 배지 스타일');
assert(grab('sheetDirectorChoiceItemHTML_').indexOf('직접 고치기') >= 0, '문장은 직접 고칠 수 있다');
assert(src.indexOf('window.confirmSheetDirectorChoices_') >= 0 && src.indexOf('draft.inspectDone = false') >= 0, '선택을 마치면 검수를 다시 받는다');
assert(grab('setDraftReviewStatus_').indexOf("norm !== 'reviewed' && norm !== 'scheduled'") >= 0, '최종 승인은 기존 reviewed 저장을 유지한다');
assert(!/한 번에|끝내기|페이스리프트|펴는|완치|진료|더웰니스|경락/.test(grab('sheetDirectorChoicesHTML_') + grab('sheetInspectPanelHTML_')), '새 문구에 금지어 없음');

process.exit(fail ? 1 : 0);
