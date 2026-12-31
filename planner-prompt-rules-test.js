/* node planner-prompt-rules-test.js
 * 1/8~1/12에서 반복된 문제(120자 초과 문단, blog.cta URL, 교육 인스타 중간 다리 누락, IFC 철학 문구 누락)가
 * 다시 생기지 않도록 생성 프롬프트·검수 체크리스트·작성 가이드·규칙 문서에 반영됐는지 확인한다.
 */
var fs = require('fs');
var path = require('path');
var failed = 0;
function assert(cond, msg){
  if(cond) return;
  failed++;
  console.error('FAIL: ' + msg);
}
var plannerSrc = fs.readFileSync(path.join(__dirname, 'planner.js'), 'utf8');
var guideSrc = fs.readFileSync(path.join(__dirname, '콘텐츠_기준.md'), 'utf8');
var opsDoc = fs.readFileSync(path.join(__dirname, 'docs', '업무현황.md'), 'utf8');

function count(hay, needle){
  var n = 0, i = 0;
  while(true){
    i = hay.indexOf(needle, i);
    if(i < 0) return n;
    n++;
    i += needle.length;
  }
}

// 1) 문단 120자 제한
assert(count(plannerSrc, '공백 포함 120자') >= 8, '문단 120자 제한이 공통 규칙·블로그 구조 규칙·품질 규칙·생성 스키마·필드 지침에 들어간다 (found ' + count(plannerSrc, '공백 포함 120자') + ')');
assert(plannerSrc.indexOf('넘으면 자동 점검 「문단이 120자를 넘어요」') >= 0, '공통 규칙이 120자 초과 문단의 자동 점검을 알린다');
assert(plannerSrc.indexOf('문단(빈 줄로 나눈 블록)은 공백 포함 120자 이하로 씁니다') >= 0, '일반 블로그 구조 규칙에 120자 제한');
assert(plannerSrc.indexOf('빈 줄로 나눈 문단 하나는 공백 포함 120자를 넘기지 않습니다') >= 0, '전문가 블로그 구조 규칙과 일상 글 규칙에 120자 제한');
assert(plannerSrc.indexOf('빈 줄로 나눈 문단 하나는 공백 포함 120자를 넘기지 마세요') >= 0, '블로그 공통 완성도 규칙에 120자 제한');
assert(plannerSrc.indexOf('빈 줄로 나눈 문단은 각각 공백 포함 120자 이하') >= 0, '전문가 생성 JSON 스키마의 draft에 120자 제한');
assert(plannerSrc.indexOf('각 문단은 공백 포함 120자 이하') >= 0, '일반 생성 JSON 스키마의 problem·explanation에 120자 제한');

// 2) blog.cta URL 금지
assert(plannerSrc.indexOf('blog.cta에 URL을 넣지 않습니다') >= 0, '공통 규칙이 blog.cta URL을 금지한다');
assert(plannerSrc.indexOf('cta에 URL을 넣지 말 것') >= 0, '일반 생성 스키마 cta가 URL을 금지한다');
assert(plannerSrc.indexOf('cta에 URL·온라인 문진 금지(말미 링크는 앱이 붙임)') >= 0, '전문가 생성 스키마 cta가 URL을 금지한다');
assert(plannerSrc.indexOf('cta에 URL·저장·공유 금지(말미 링크는 앱이 붙임)') >= 0, 'blog.cta 필드 지침이 URL을 금지한다');
assert(plannerSrc.indexOf('블로그 본문과 cta에는 URL을 넣지 않습니다(말미 링크는 앱이 붙입니다)') >= 0, '작성 가이드가 blog.cta URL을 금지한다');

// 3) 교육 인스타 중간 다리 (ig-bridge) 필수
assert(plannerSrc.indexOf('교육 인스타 캡션은 이 중간 다리가 필수입니다(없으면 자동 점검 ig-bridge에 걸립니다)') >= 0, '공통 규칙이 교육 인스타 중간 다리를 필수로 적는다');
assert(plannerSrc.indexOf('없으면 자동 점검 ig-bridge에 걸린다') >= 0, '전문가 인스타 프롬프트가 중간 다리 누락을 ig-bridge로 알린다');
assert(plannerSrc.indexOf("id: 'edu-ig-bridge'") >= 0, '검수 체크리스트에 중간 다리 항목이 있다');
assert(plannerSrc.indexOf('교육 인스타 캡션에 중간 다리 없이 과정 안내 CTA를 바로 붙이면 반려') >= 0, '반려 조건에 중간 다리 누락이 있다');

// 4) IFC 철학 문구
assert(plannerSrc.indexOf('IFC 블로그 마무리(cta)와 인스타 캡션(브리지 또는 마무리)에 이 방향이 한 번은 드러나야 합니다') >= 0, '공통 규칙이 IFC 방향성의 드러남을 요구한다');
assert(plannerSrc.indexOf('IFC 글은 「회원」이라는 말을 그대로 씁니다. 「환자」로 바꾸지 마세요.') >= 0, 'IFC 블로그 규칙이 남아 있다');
assert(count(plannerSrc, 'IFC는 교육을 마치면 끝이 아니라, 함께 성장하는 시작입니다') >= 4, 'IFC 방향성이 공통 규칙·블로그·인스타 프롬프트에 있다 (found ' + count(plannerSrc, 'IFC는 교육을 마치면 끝이 아니라, 함께 성장하는 시작입니다') + ')');
assert(plannerSrc.indexOf("id: 'edu-ifc-philosophy'") >= 0, '검수 체크리스트에 IFC 방향성 항목이 있다');
assert(plannerSrc.indexOf('IFC 글 마무리와 인스타 캡션에 IFC 방향성이 없으면 반려') >= 0, '반려 조건에 IFC 방향성 누락이 있다');

// 5) 자동 점검·문서
assert(plannerSrc.indexOf("id: 'blog-url'") >= 0, '검수 체크리스트에 블로그 URL 항목이 있다');
assert(plannerSrc.indexOf('블로그 문단이 공백 포함 120자를 넘거나 본문·cta에 URL이 있으면 반려') >= 0, '반려 조건에 120자·URL이 있다');
assert(guideSrc.indexOf('공백 포함 120자를 넘기지 않는다') >= 0, '콘텐츠 기준에 120자 제한이 있다');
assert(guideSrc.indexOf('블로그 본문과 cta에는 URL을 넣지 않는다') >= 0, '콘텐츠 기준에 blog.cta URL 금지가 있다');
assert(guideSrc.indexOf('교육 인스타 캡션에서 과정 안내 CTA를 붙이면 이 중간 다리는 생략하지 않는다') >= 0, '콘텐츠 기준에 중간 다리 필수가 있다');
assert(guideSrc.indexOf('IFC 글은 블로그 마무리(cta)와 인스타 캡션(브리지 또는 마무리)에 이 방향이 한 번은 드러나야 한다') >= 0, '콘텐츠 기준에 IFC 방향성 드러남이 있다');
assert(opsDoc.indexOf('블로그 문단(빈 줄로 나눈 블록) 하나는 공백 포함 120자를 넘기지 않습니다') >= 0, '업무현황 문서에 120자 제한이 있다');
assert(opsDoc.indexOf('120자 초과 문단·본문/cta URL') >= 0, '업무현황 문서의 자동 점검 목록에 120자·URL이 있다');
assert(opsDoc.indexOf('교육 인스타 캡션에서는 중간 다리를 생략하지 않습니다') >= 0, '업무현황 문서에 중간 다리 필수가 있다');
assert(opsDoc.indexOf('IFC 글은 블로그 마무리(`cta`)와 인스타 캡션에 이 방향이 한 번은 드러나야 합니다') >= 0, '업무현황 문서에 IFC 방향성 드러남이 있다');

console.log(failed ? ('FAILED ' + failed) : 'ALL PASS');
process.exit(failed ? 1 : 0);
