/* node share-page-test.js — 공유 페이지와 현황 탭 정리 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = __dirname;
var failed = 0;
function assert(cond, msg){
  if(cond) return;
  failed++;
  console.error('FAIL: ' + msg);
}
var shareHtml = fs.readFileSync(path.join(dir, 'share.html'), 'utf8');
var shareData = fs.readFileSync(path.join(dir, 'share-data.js'), 'utf8');
var shareText = shareHtml + '\n' + shareData;
var banned = ['발행이', '소통이', '서치', 'Ori', '릴리', '검수이', '교육이', '기획이', 'supabase', 'Supabase', 'Apps Script', 'script.google', 'breezefeel.github.io/apply', 'N:\\', '0507', '1359-4596', '1312-4596', '계정 정지', '체험단', '강사앱', '급여', '수정 대상', '플레이스 표기'];
banned.forEach(function(word){
  assert(shareText.indexOf(word) < 0, '공유 페이지에 있으면 안 되는 말: ' + word);
});
assert(shareHtml.indexOf('fetch(') < 0, '공유 페이지는 서버를 호출하지 않음');
assert(shareHtml.indexOf('checkMethod') < 0 && shareHtml.indexOf('ops-ch-method') < 0, '공유 페이지는 확인 방식·신호등을 그리지 않음');
assert(shareData.indexOf("checkMethod: 'auto'") >= 0 && shareData.indexOf("checkMethod: 'manual'") >= 0, '공유 데이터에 확인 방식');
assert(shareHtml.indexOf('Pretendard') >= 0, 'Pretendard');
['#3574D7', '#1D3E99', '#129F74', '#0F6D67', '#E1671F', '#C81F47', '#EFF6FF', '#E0E7FF', '#ECFDF5', '#CCFBF1', '#FFF7ED', '#FFF1F2', '#b06d1a'].forEach(function(color){
  assert(shareText.toLowerCase().indexOf(color.toLowerCase()) >= 0, '프로그램 색 ' + color);
});
assert(shareHtml.indexOf('--ink: #1f1f1f') >= 0, '본문 글자색은 그대로');
['2026-12-14', '19:30', '21:00', '@dr.park_dc.pt', '@re.al_movement_official', '@cmt_academy', '@dr.face_ifc', '2027-03-07', '2027-01-24', '약수역 3분 · 작전역 2분 · 1:1 예약제', '작전역 2분 · 1:1 예약제', '09:00–21:00', '주 7회', '채널 현황·트렌드 조사', '예약 게시', '정원 8명', '4월', '10월', '5월', '11월', '일요일 6회', '원데이'].forEach(function(bit){
  assert(shareText.indexOf(bit) >= 0, '공유 페이지에 필요한 말: ' + bit);
});

var shareCtx = {};
vm.createContext(shareCtx);
vm.runInContext(shareData, shareCtx);
var pub = shareCtx.SHARE_PUBLIC;
var seedCtx = {};
vm.createContext(seedCtx);
vm.runInContext(fs.readFileSync(path.join(dir, 'ops-marketing-seed.js'), 'utf8'), seedCtx);
var seed = seedCtx.OPS_MARKETING_SEED;
['blog', 'ig_park', 'threads'].forEach(function(id){
  var row = seed.contentChannels.filter(function(ch){ return ch.id === id; })[0];
  assert(row && row.perWeek === 7, id + ' 주 7회');
});
assert(!seed.channelBoard.channels.some(function(ch){ return ch.perWeek === 6.5; }), '채널 보드에 6.5가 없음');
var phones = [];
Object.keys(seed.factSheet).forEach(function(key){
  (seed.factSheet[key] || []).forEach(function(row){
    if(row.label === '전화'){
      phones.push(row.value);
      return;
    }
    assert(shareData.indexOf(row.value) >= 0, '사실표 값: ' + row.label);
    if(row.note) assert(shareData.indexOf(row.note) < 0, '불일치 메모는 공유하지 않음: ' + row.note);
  });
});
assert(phones.length === 2, '시드 전화는 두 지점');
phones.forEach(function(value){ assert(shareData.indexOf(value) < 0, '전화는 공유하지 않음'); });
['yaksu', 'jakjeon', 'face'].forEach(function(key){
  (seed.mainKeywords[key] || []).forEach(function(row){
    assert(shareData.indexOf(row.kw) >= 0, '키워드 ' + row.kw);
  });
});

var planner = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
function grabVar(src, name){
  var token = 'var ' + name + ' = ';
  var i = src.indexOf(token);
  var j = src.indexOf('{', i);
  var depth = 0;
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){
      depth--;
      if(!depth) return src.slice(i, k + 1) + ';';
    }
  }
  throw new Error('unclosed ' + name);
}
var planCtx = {};
vm.createContext(planCtx);
vm.runInContext(grabVar(planner, 'UPLOAD_SCHEDULE_'), planCtx);
var spec = planCtx.UPLOAD_SCHEDULE_;
assert(spec.times.join(',') === pub.schedule.times.join(','), '공유 시각이 업로드 스케줄과 같음');
spec.weeks.forEach(function(week, wi){
  week.days.forEach(function(day, di){
    var shown = pub.schedule.weeks[wi].days[di];
    assert(shown.name === day.name, week.title + ' ' + spec.dows[di] + ' 프로그램');
    assert((shown.detail === '릴스') === !!day.reel, week.title + ' ' + day.name + ' 릴스');
  });
});
assert(planner.indexOf('블랜딩') < 0, '오타 블랜딩은 없음');
assert(planner.indexOf('같이 해볼 것') < 0, '같이 해볼 것 화면은 없음');
var panelFn = fnBody(planner, 'renderOpsMarketingPanelHTML_');
assert(panelFn.indexOf('buildOpsChannelReviewHTML_') < 0, '채널 프로필 검토 화면은 호출하지 않음');
assert(panelFn.indexOf('광고와 같이 볼 것') < 0, '아이디어 목록은 광고 탭에도 없음');

var ui = fs.readFileSync(path.join(dir, 'planner-status-ui.js'), 'utf8');
function fnBody(src, name){
  var start = src.indexOf('function ' + name + '(');
  var i = src.indexOf('{', start);
  var depth = 0;
  for(var n = i; n < src.length; n++){
    if(src[n] === '{') depth++;
    else if(src[n] === '}'){
      depth--;
      if(!depth) return src.slice(start, n + 1);
    }
  }
  return '';
}
var extras = fnBody(ui, 'renderOpsStatusExtrasHTML_');
assert(extras.indexOf('renderMeasureSectionHtml_') < 0, '현황 탭에 마케팅 측정 없음');
assert(extras.indexOf('renderNotesSectionHtml_') < 0, '현황 탭에 메모 섹션 없음');
assert(extras.indexOf("tab === 'branch'") >= 0 && extras.indexOf("'mikadoc'") >= 0, '사실표는 지점 탭이고 전체는 기존 접기 id');
var lines = fnBody(ui, 'renderOpsOperatingLinesHTML_');
assert(ui.indexOf("renderOpsOperatingLinesHTML_('common')") >= 0 && ui.indexOf("renderOpsOperatingLinesHTML_('branch')") >= 0, '운영 규칙은 공통 모달과 지점 탭으로 나눔');
assert(lines.indexOf('인스타 공동 게시') >= 0 && lines.indexOf('sharePublic_') >= 0, '공동 게시는 공유 데이터');
assert(lines.indexOf('2027-03-07') < 0, '개강일은 공유 데이터에만');
assert(fnBody(ui, 'channelProfileIssue_').indexOf('2026-12-05') >= 0, '12/5 이전 프로필 검토는 할 일에서 뺌');

var index = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
assert(index.indexOf('links-modal-overlay') < 0 && index.indexOf('openLinksModal_') < 0, '링크 모음 모달 없음');
assert(index.indexOf('share-data.js') >= 0, '현황 페이지가 공유 데이터를 읽음');
assert(shareHtml.indexOf('공통 운영') >= 0 && shareHtml.indexOf('id="tab-yaksu"') >= 0 && shareHtml.indexOf('id="tab-jakjeon"') >= 0, '공유 페이지 3탭 유지');
assert(index.indexOf('ops-channel-review-seed.js') < 0, '옛 프로필 검토 시드는 페이지에서 로드하지 않음');
assert(fs.existsSync(path.join(dir, 'ops-channel-review-seed.js')), '프로필 검토 파일은 봇 참조용으로 남김');

var handover = fs.readFileSync(path.join(dir, 'docs/업무현황.md'), 'utf8');
assert(handover.indexOf('2026-12-11') >= 0, '인수인계 갱신일');
assert(handover.indexOf('| 화 | 21:00 | CMT | CMT 릴스 |') >= 0, '1주차 화요일은 릴스 아님');
assert(handover.indexOf('| 목 | 21:00 | Re:Al 릴스 | Re:Al |') >= 0, '1주차 목요일 Re:Al 릴스');
assert(handover.indexOf('| 금 | 19:30 | 리얼페이스 | 리얼페이스 릴스 |') >= 0, '2주차 금요일 리얼페이스 릴스');
assert(handover.indexOf('| 토 | 19:30 | IFC 릴스 | IFC |') >= 0, '1주차 토요일 IFC 릴스');
assert(handover.indexOf('19:30') >= 0 && handover.indexOf('21:00') >= 0, '인수인계 발행 시각');
assert(handover.indexOf('물작메 카페는 화요일 CMT, 목요일 Re:Al입니다. 아파트너 리얼무브먼트는 수요일입니다.') >= 0, '물작메 시각');
['계정 정지', '체험단', 'N:\\', 'breezefeel.github.io/apply', '11. 발행 확인', '(링크 자리)', '오픈피트니스', '강사앱 오류'].forEach(function(word){
  assert(handover.indexOf(word) < 0, '인수인계에서 뺌: ' + word);
});
assert(handover.indexOf('2027-03-07') >= 0, '교육 개강일');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('share-page-test ok');
