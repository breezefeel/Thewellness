/* node planner-upload-schedule-test.js — 현황 탭 업로드 스케줄 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); }
  else console.log('OK', msg);
}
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
function grabVar(name){
  var token = 'var ' + name + ' = ';
  var i = src.indexOf(token);
  if(i < 0) throw new Error('missing ' + name);
  var j = src.indexOf('{', i);
  var depth = 0;
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1) + ';'; }
  }
  throw new Error('unclosed ' + name);
}
var ctx = {
  THUMB_PROGRAM_COLORS: {
    byCat: {
      0: { base: '#3574D7' },
      1: { base: '#129F74' },
      2: { base: '#E1671F' },
      3: { base: '#1D3E99' },
      4: { base: '#C81F47' },
      5: { base: '#0F6D67' }
    }
  },
  escapeHtml: function(s){
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
};
vm.createContext(ctx);
vm.runInContext([
  grabVar('UPLOAD_SCHEDULE_'),
  grab('uploadScheduleLocalDay_'),
  grab('uploadScheduleParseYmd_'),
  grab('uploadScheduleMonday_'),
  grab('uploadScheduleWeekState_'),
  grab('uploadScheduleProgramColor_'),
  grab('uploadScheduleRelL_'),
  grab('uploadScheduleInk_'),
  grab('renderUploadScheduleModalHTML_'),
  'this.week = uploadScheduleWeekState_; this.color = uploadScheduleProgramColor_; this.ink = uploadScheduleInk_; this.html = renderUploadScheduleModalHTML_; this.spec = UPLOAD_SCHEDULE_;'
].join('\n'), ctx);

function at(y, m, d, hh){ return new Date(y, m - 1, d, hh == null ? 12 : hh, 0, 0); }
function nth(html, token, n){
  var from = 0, i = -1;
  for(var k = 0; k < n; k++){
    i = html.indexOf(token, from);
    if(i < 0) return -1;
    from = i + token.length;
  }
  return i;
}

var start = ctx.week(at(2026, 12, 14));
assert(start.before === false && start.weekIndex === 0 && start.dayIndex === 0 && start.dowLabel === '월', '12/14 월요일은 1주차');
assert(ctx.week(at(2026, 12, 14, 0)).weekIndex === 0 && ctx.week(at(2026, 12, 14, 23)).weekIndex === 0, '같은 날은 시각이 달라도 같은 주');
var tue = ctx.week(at(2026, 12, 15));
assert(tue.weekIndex === 0 && tue.dayIndex === 1 && tue.dowLabel === '화', '12/15 화요일은 1주차');
var sun = ctx.week(at(2026, 12, 20));
assert(sun.weekIndex === 0 && sun.dayIndex === 6 && sun.dowLabel === '일', '12/20 일요일은 1주차 끝');
assert(ctx.week(at(2026, 12, 21)).weekIndex === 1 && ctx.week(at(2026, 12, 21)).dayIndex === 0, '12/21 월요일은 2주차');
assert(ctx.week(at(2026, 12, 27)).weekIndex === 1 && ctx.week(at(2026, 12, 27)).dowLabel === '일', '12/27 일요일은 2주차');
assert(ctx.week(at(2026, 12, 28)).weekIndex === 0 && ctx.week(at(2026, 12, 28)).dowLabel === '월', '12/28은 다시 1주차');
assert(ctx.week(at(2027, 1, 4)).weekIndex === 1, '3주 뒤 1/4는 2주차');
var early = ctx.week(at(2026, 12, 8));
assert(early.before === true && early.weekIndex === -1 && early.dowLabel === '화' && early.beforeNote === '12/14부터 적용', '12/8은 시작 전');
assert(ctx.week(at(2026, 12, 13)).before === true && ctx.week(at(2026, 12, 13)).dowLabel === '일', '12/13은 시작 전');

assert(ctx.color(0) === '#3574D7' && ctx.color(3) === '#1D3E99' && ctx.color(1) === '#129F74', '도수·CMT·리얼무브먼트 색');
assert(ctx.color(5) === '#0F6D67' && ctx.color(2) === '#E1671F' && ctx.color(4) === '#C81F47', 'Re:Al·리얼페이스·IFC 색');
assert(ctx.color(99) === '#64748b', '없는 프로그램은 예비 색');
assert(ctx.ink('#3574D7') === '#ffffff' && ctx.ink('#1D3E99') === '#ffffff' && ctx.ink('#0F6D67') === '#ffffff' && ctx.ink('#C81F47') === '#ffffff', '짙은 칸은 흰 글자');
assert(ctx.ink('#129F74') === '#1f2937' && ctx.ink('#E1671F') === '#1f2937', '밝은 칸은 어두운 글자');
assert(grab('uploadScheduleProgramColor_').indexOf('THUMB_PROGRAM_COLORS') >= 0, '색은 THUMB_PROGRAM_COLORS를 읽는다');
assert(src.indexOf("base: '#3574D7'") >= 0 && src.indexOf("base: '#129F74'") >= 0 && src.indexOf("base: '#E1671F'") >= 0, '플래너 색 상수가 그대로다');

var spec = ctx.spec;
assert(spec.cycleStart === '2026-12-14' && spec.weeks.length === 2 && spec.weeks[0].days.length === 7 && spec.weeks[1].days.length === 7, '2주 7일 상수');
assert(spec.weeks[0].days[3].name === 'Re:Al' && spec.weeks[0].days[3].reel === true && spec.weeks[0].days[5].name === 'IFC' && spec.weeks[0].days[5].reel === true, '1주차 목 Re:Al·토 IFC 릴스');
assert(!spec.weeks[0].days[1].reel && !spec.weeks[0].days[0].reel, '1주차 월·화는 릴스 아님');
assert(spec.weeks[1].days[1].name === 'CMT' && spec.weeks[1].days[1].reel === true && spec.weeks[1].days[4].name === '리얼페이스' && spec.weeks[1].days[4].reel === true, '2주차 화 CMT·금 리얼페이스 릴스');
assert(!spec.weeks[1].days[3].reel && !spec.weeks[1].days[5].reel, '2주차 목·토는 릴스 아님');
assert(spec.weeks[0].days[0].detail === '근골격계 건강상식' && spec.weeks[0].days[6].detail === '회원 변화·일상', '1주차 설명');
assert(spec.times.join(',') === '19:30,21:00,19:30,21:00,19:30,19:30,19:30', '요일별 게시 시각');
assert(spec.timeNote.indexOf('19:30') >= 0 && spec.timeNote.indexOf('21:00') >= 0, '시각 안내');

var html = ctx.html(at(2026, 12, 15));
var currentAt = html.indexOf('upload-sched-week is-current');
assert(currentAt >= 0 && currentAt < html.indexOf('1주차') && html.indexOf('1주차') < html.indexOf('2주차'), '1주차를 강조');
assert((html.match(/is-current/g) || []).length === 1, '강조는 한 주');
assert(html.indexOf('이번 주 · 오늘 화요일') >= 0 && html.indexOf('is-today') >= 0, '오늘 화요일');
assert(html.indexOf('12/14부터 적용') < 0, '시작 후에는 적용 전 안내가 없다');
function daySlice(html, dow, n){
  var at = nth(html, '>' + dow, n || 1);
  var start = html.lastIndexOf('upload-sched-day', at);
  var end = html.indexOf('upload-sched-day', at);
  return html.slice(start, end < 0 ? html.length : end);
}
var mon = daySlice(html, '월', 1);
assert(mon.indexOf('#3574D7') >= 0 && mon.indexOf('도수') >= 0 && mon.indexOf('근골격계 건강상식') >= 0 && mon.indexOf('릴스') < 0, '월요일 도수');
var tueCell = daySlice(html, '화', 1);
assert(tueCell.indexOf('#1D3E99') >= 0 && tueCell.indexOf('CMT') >= 0 && tueCell.indexOf('릴스') < 0 && tueCell.indexOf('오늘') >= 0, '1주차 화요일 CMT는 릴스 아님·오늘');
assert(html.indexOf('일반인 글 다음 날') >= 0, '계열 안내');
assert(html.indexOf('19:30') >= 0 && html.indexOf('21:00') >= 0, '스케줄 칸에 시각');
assert(html.indexOf('물작메 CMT') >= 0 && html.indexOf('아파트너 리얼무브먼트') >= 0 && html.indexOf('물작메 Re:Al') >= 0, '교육 공고·카페');
assert(html.indexOf('소식(네이버 플레이스)') >= 0 && html.indexOf('카드 날짜에 맞춰 게시.') >= 0, '소식');
assert(html.indexOf('closeUploadScheduleModal_()') >= 0 && html.indexOf('>닫기<') >= 0 && html.indexOf('aria-label="닫기"') >= 0, '닫기 버튼');

var earlyHtml = ctx.html(at(2026, 12, 8));
assert(earlyHtml.indexOf('오늘은 화요일 · 12/14부터 적용') >= 0, '시작 전 안내와 오늘 요일');
assert(earlyHtml.indexOf('is-current') < 0 && earlyHtml.indexOf('is-today') < 0, '시작 전에는 주를 강조하지 않음');

var thu = ctx.html(at(2026, 12, 24));
var thuCell = daySlice(thu, '목', 2);
assert(thuCell.indexOf('#0F6D67') >= 0 && thuCell.indexOf('Re:Al') >= 0 && thuCell.indexOf('릴스') < 0 && thuCell.indexOf('오늘') >= 0, '2주차 목요일 Re:Al은 릴스 아님·오늘');
assert(thu.indexOf('이번 주 · 오늘 목요일') > thu.indexOf('1주차'), '2주차 오늘 표시');
assert((thu.match(/is-current/g) || []).length === 1, '2주차만 강조');

var head = grab('renderOpsPlanStripHTML_');
var titleAt = head.indexOf('올라갈 글 · 2주');
var btnAt = head.indexOf('업로드 스케줄');
assert(titleAt >= 0 && btnAt > titleAt && btnAt < head.indexOf('ops-plan-row'), '제목 줄에 업로드 스케줄 버튼');
assert(head.indexOf('openUploadScheduleModal_()') >= 0 && head.indexOf('ops-plan-legend') < 0 && head.indexOf('ops-plan-week') >= 0, '버튼이 모달을 열고 채널 범례는 없으며 주 구분은 남는다');
var openFn = grab('openUploadScheduleModal_');
assert(openFn.indexOf('ev.target === overlay') >= 0 && openFn.indexOf('lockBodyScroll_') >= 0, '바깥 클릭으로 닫고 스크롤을 잠근다');
var esc = grab('closeTopmostPlannerOverlay_');
assert(esc.indexOf("'upload-schedule-overlay'") >= 0 && esc.indexOf('closeUploadScheduleModal_()') >= 0, 'ESC로 닫는다');

var sw = fs.readFileSync(path.join(dir, 'planner-sw.js'), 'utf8');
var index = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
var css = fs.readFileSync(path.join(dir, 'planner.css'), 'utf8');
assert(sw.indexOf("planner-static-v468") >= 0, '서비스워커 캐시 버전');
assert(index.indexOf('planner.js?v=492') >= 0, 'planner.js 쿼리 버전');
assert(src.indexOf("planner-sw.js?v=448") >= 0, '서비스워커 스크립트 쿼리');
assert(index.indexOf('planner.css?v=446') >= 0 && css.indexOf('.ops-upload-sched-btn') >= 0, '스타일 쿼리와 버튼 스타일');
assert(/\.ops-plan-label\s*\{[^}]*color:\s*var\(--ops-plan-color,\s*#1f2937\)/.test(css), '날짜 카드 프로그램 이름은 브랜드 색');
assert(/\.ops-plan-label\s*\{[^}]*white-space:\s*nowrap/.test(css), '리얼무브먼트 라벨은 줄바꿈하지 않음');
assert(/\.ops-plan-week\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/.test(css), '주 구분선은 한 줄을 가득 쓴다');
var sevenAt = css.indexOf('.ops-plan-row { grid-template-columns: repeat(7, minmax(0, 1fr));');
assert(sevenAt >= 0 && /\.ops-plan-week\s*\{\s*display:\s*none/.test(css.slice(sevenAt, sevenAt + 500)), '7열에서는 주 구분선을 숨긴다');
assert(index.indexOf('btn-schedule') < 0 && index.indexOf('schedule-modal-overlay') < 0 && src.indexOf('openPublishScheduleModal_') < 0, '헤더 예약 현황 버튼과 모달 없음');
assert(css.indexOf('#upload-schedule-overlay') >= 0 && css.indexOf('@media (max-width: 640px)') >= 0, '모바일 모달 스타일');

if(fail){
  console.error(fail + ' assertion(s) failed');
  process.exit(1);
}
console.log('planner-upload-schedule-test: ok');
