/* node planner-ops-audit-tools-test.js — 현황 업무 모달 · 소통이 점검 도구 */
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
var ui = fs.readFileSync(path.join(dir, 'planner-status-ui.js'), 'utf8');
var notes = {};
var queued = [];
var store = {};
var ctx = {
  console: console,
  window: {},
  document: {
    getElementById: function(){ return null; },
    querySelectorAll: function(){ return []; },
    addEventListener: function(){},
    createElement: function(){ return { style: {}, appendChild: function(){}, setAttribute: function(){} }; },
    head: { appendChild: function(){} },
    body: { appendChild: function(){} }
  },
  localStorage: {
    getItem: function(k){ return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function(k, v){ store[k] = String(v); }
  },
  escapeHtml: function(s){
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },
  setTimeout: function(fn){ if(typeof fn === 'function') fn(); },
  Date: Date,
  Intl: Intl,
  Math: Math,
  parseInt: parseInt,
  isNaN: isNaN,
  Promise: Promise,
  fetch: function(){ return Promise.resolve({ ok: false, text: function(){ return Promise.resolve(''); } }); },
  state: { published: {} },
  notes: notes,
  queued: queued
};
ctx.window = ctx;
ctx.getOpsManualState_ = function(){ return { notes: ctx.notes, keywordAds: {}, checkedAt: {} }; };
ctx.getOpsMarketingSeed_ = function(){ return ctx.OPS_MARKETING_SEED; };
ctx.setOpsSingleNote_ = function(id, note){
  if(note) ctx.notes[id] = note;
  else delete ctx.notes[id];
  ctx.queued.push('ops:note:' + id);
};
ctx.getOpsPromoTab_ = function(){ return 'common'; };
ctx.getOpsBranchFilter_ = function(){ return 'all'; };
ctx.setAppToast = function(msg){ ctx.toast = msg; };
vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync(path.join(dir, 'planner-status-rules.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(dir, 'planner-banned-words.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(dir, 'ops-marketing-seed.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(dir, 'share-data.js'), 'utf8') + '\n' +
  ui,
  ctx
);

var commonPage = ctx.renderOpsPromoLayoutHTML_();
assert(commonPage.indexOf('>업무 현황<') >= 0, '공통 헤더 업무 현황');
assert(commonPage.indexOf('지점 셋팅') < 0, '공통에 지점 셋팅 없음');
assert(commonPage.indexOf('소식 끝 줄') < 0 && commonPage.indexOf('확장 후보') < 0 && commonPage.indexOf('게시 수 · 빠진 날') < 0, '공통 본문에서 참고 블록 제거');
assert(commonPage.indexOf('자동 지표 점검') >= 0 && commonPage.indexOf('점검 기록') >= 0 && commonPage.indexOf('주의 채널만 보기') >= 0 && commonPage.indexOf('점검 요약 복사') >= 0 && commonPage.indexOf('금지어 체크') >= 0, '소통이 도구 다섯');
assert(commonPage.indexOf('data-ops-tools="common"') >= 0, '공통 도구 범위');

ctx.getOpsPromoTab_ = function(){ return 'branch'; };
var branchPage = ctx.renderOpsPromoLayoutHTML_();
assert(branchPage.indexOf('>지점 셋팅<') >= 0 && branchPage.indexOf('>업무 현황<') < 0, '지점 헤더는 지점 셋팅');
assert(branchPage.indexOf('소식 끝 줄') >= 0 && branchPage.indexOf('약수역 3분 · 작전역 2분 · 1:1 예약제') >= 0, '소식 끝 줄');
assert(branchPage.indexOf('share.html') >= 0 && branchPage.indexOf('target="_blank"') >= 0 && branchPage.indexOf('지점 원장용 공유 페이지') >= 0, '공유 페이지');
assert(branchPage.indexOf('data-handover-scope="branch"') >= 0 && branchPage.indexOf('data-expanded="1"') >= 0, '지점 인수인계는 펼침');
assert(branchPage.indexOf('이번 주 발행 완료') >= 0 || branchPage.indexOf('data-ops-tools="branch"') >= 0, '지점 도구');
assert(branchPage.indexOf('aria-pressed="false"') >= 0 && branchPage.indexOf("setOpsBranchFilter_('yaksu')") >= 0 && branchPage.indexOf("setOpsBranchFilter_('jakjeon')") >= 0, '지점 필터');

ctx.getOpsPromoTab_ = function(){ return 'edu'; };
var eduPage = ctx.renderOpsPromoLayoutHTML_();
assert(eduPage.indexOf('지점 셋팅') < 0 && eduPage.indexOf('>업무 현황<') < 0, '교육 헤더에 지점 셋팅·업무 현황 없음');
assert(eduPage.indexOf('물작메') >= 0 && eduPage.indexOf('data-handover-scope="edu"') >= 0, '교육 운영');
assert(eduPage.indexOf('data-ops-tools="edu"') >= 0 && eduPage.indexOf('전문가 과정') >= 0, '교육 채널 도구');

var modal = ctx.renderOpsWorkStatusModalHTML_();
assert(modal.indexOf('게시 시각') >= 0 && modal.indexOf('인스타 공동 게시') >= 0 && modal.indexOf('콘텐츠 제작 흐름') >= 0, '모달 공통 운영');
assert(modal.indexOf('업무 현황(인수인계)') >= 0 && modal.indexOf('게시 수 · 빠진 날 · 분석') >= 0, '모달 인수인계·게시 수');
assert(modal.indexOf('id="ops-weekly-check"') >= 0 && modal.indexOf('data-weekly-check="1"') >= 0, '업무 현황에 주간 점검');
['blog', 'ig_park', 'threads', 'place_yaksu', 'place_jakjeon', 'karrot_yaksu', 'karrot_jakjeon', 'kakao_yaksu', 'kakao_jakjeon', 'aptner', 'ads_naver_yaksu', 'ads_google_yaksu', 'ads_naver_jakjeon', 'ads_google_jakjeon', 'cafe_muljak', 'cafe_ifc', 'cafe_cmt', 'cafe_real', 'ig_face', 'ig_movement', 'ig_cmt'].forEach(function(id){
  assert(modal.indexOf('data-weekly-channel="' + id + '"') >= 0, '점검 채널 ' + id);
  assert(modal.indexOf('id="ops-weekly-date-' + id + '"') >= 0 && modal.indexOf('id="ops-weekly-n7-' + id + '"') >= 0 && modal.indexOf('id="ops-weekly-status-' + id + '"') >= 0 && modal.indexOf('id="ops-weekly-memo-' + id + '"') >= 0 && modal.indexOf('id="ops-weekly-method-' + id + '"') >= 0 && modal.indexOf('id="ops-weekly-save-' + id + '"') >= 0, '점검 입력 ' + id);
});
assert(modal.indexOf('id="ops-weekly-copy"') >= 0 && modal.indexOf('data-weekly-login=') >= 0, '요약 복사와 로그인 안내');
assert(modal.indexOf('이번 주 미점검') >= 0, '이번 주 점검 상태');
assert(modal.indexOf('ops-fold-static') >= 0, '모달 섹션은 펼친 상태');
assert(modal.indexOf('소식 끝 줄') < 0 && modal.indexOf('share.html') < 0 && modal.indexOf('물작메 카페는 화요일') < 0, '모달에 지점·교육 전용 없음');
assert(modal.indexOf('data-handover-scope="common"') >= 0 && modal.indexOf('data-expanded="1"') >= 0, '공통 인수인계 펼침');

var md = fs.readFileSync(path.join(dir, 'docs/업무현황.md'), 'utf8');
var commonH = ctx.renderHandoverScopeHTML_(md, 'common', true);
var branchH = ctx.renderHandoverScopeHTML_(md, 'branch', true);
var eduH = ctx.renderHandoverScopeHTML_(md, 'edu', true);
assert(commonH.indexOf('역할표') >= 0 && commonH.indexOf('ops-fold-static') >= 0, '공통 인수인계');
assert(commonH.indexOf('물작메 카페는 화요일') < 0 && commonH.indexOf('아파트너 리얼무브먼트는 수요일') < 0, '고정 게시는 공통에서 뺌');
assert(commonH.indexOf('교육 과정 개강') < 0 && commonH.indexOf('광고 · 팔로업') < 0, '교육·광고 절은 공통 밖');
assert(branchH.indexOf('아파트너 리얼무브먼트는 수요일') >= 0 && branchH.indexOf('광고') >= 0, '지점 고정 게시·광고');
assert(branchH.indexOf('물작메 카페는 화요일') < 0 && branchH.indexOf('cafe.naver.com/ifc') < 0, '물작메·교육 카페는 지점 인수인계 밖');
assert(eduH.indexOf('물작메 카페는 화요일') >= 0 && eduH.indexOf('2027-03-07') >= 0 && eduH.indexOf('cafe.naver.com/ifc') >= 0, '교육 요일·개강·카페');
assert(eduH.indexOf('아파트너 리얼무브먼트는 수요일') < 0, '아파트너 고정 게시는 교육 밖');

var saved = ctx.applyOpsChannelAudit_('aptner', {
  lastPublishedAt: '2026-12-11',
  recent7dCount: '1',
  memo: '수요일 소식',
  runStatus: 'paused',
  collab: ''
});
assert(saved.ok === true && ctx.queued.indexOf('ops:note:ch-aptner') >= 0, '아파트너 점검이 ops:note:ch-aptner 로 저장');
var apt = JSON.parse(ctx.notes['ch-aptner']);
assert(apt.lastPublishedAt === '2026-12-11' && apt.recent7dCount === 1 && apt.runStatus === 'paused' && apt.memo === '수요일 소식' && String(apt.checkedAt).slice(0, 10) === ctx.opsTodayYmd_(), '가동 여부·점검일');
var collabSaved = ctx.applyOpsChannelAudit_('ig_cmt', {
  lastPublishedAt: '2026-12-10',
  recent7dCount: '0',
  memo: '초대 미수락',
  runStatus: '',
  collab: 'pending'
});
assert(collabSaved.ok && JSON.parse(ctx.notes['ch-ig_cmt']).collab === 'pending', '공동 게시 미수락');
ctx.applyOpsChannelAudit_('ig_face', { lastPublishedAt: '', recent7dCount: '', memo: '', runStatus: 'check', collab: 'check' });
ctx.applyOpsChannelAudit_('ig_movement', { lastPublishedAt: '2026-12-12', recent7dCount: '3', memo: '', runStatus: 'active', collab: 'accepted' });

var summary = ctx.opsAuditSummaryText_('edu');
assert(summary.indexOf('[주간 목표 미달]') >= 0 && summary.indexOf('[인스타 공동 게시 미수락 · 확인 필요]') >= 0, '요약 머리말');
assert(summary.indexOf('@cmt_academy') >= 0 && summary.indexOf('미수락') >= 0, '미수락 채널을 앞에 적음');
assert(summary.indexOf('@dr.face_ifc') >= 0 && summary.indexOf('확인 필요') >= 0, '확인 필요 채널');
assert(summary.indexOf('수락됨') < 0 || summary.indexOf('@re.al_movement_official') >= 0, '수락된 계정은 미수락 칸의 주인공이 아님');
var collabBlock = summary.split('[채널 상태]')[0];
assert(collabBlock.indexOf('@re.al_movement_official') < 0, '수락된 공동 게시는 주의 칸에 없음');
assert(summary.indexOf('가동 확인 필요') >= 0 || summary.indexOf('확인 필요') >= 0, '가동 상태');

var bad = ctx.opsBannedScan_('페이스리프트로 한 번에 교정하고 진료합니다', 'place');
var words = bad.map(function(hit){ return hit.word; });
['페이스리프트', '한 번에', '교정', '진료'].forEach(function(word){
  assert(words.indexOf(word) >= 0, '금지어 ' + word);
});
var school = ctx.opsBannedScan_('얼굴교정 학회 과정 안내', 'bio');
assert(!school.some(function(hit){ return hit.word === '교정'; }), '과정·학회 교정은 예외');
var promo = ctx.opsBannedScan_('도수치료로 편해집니다', 'news');
assert(promo.some(function(hit){ return hit.word === '도수치료' && hit.kind === 'caution'; }), '소식의 도수치료 홍보');
var health = ctx.opsBannedScan_('도수치료 원리를 설명합니다', 'manual');
assert(!health.some(function(hit){ return hit.word === '도수치료'; }), '도수 건강 글은 도수치료를 허용');
var preview = ctx.opsBannedPreviewHTML_('한 번에 끝내기', ctx.opsBannedScan_('한 번에 끝내기', 'bio'));
assert(preview.indexOf('ops-banned-mark') >= 0 && preview.indexOf('한 번에') >= 0, '검사 결과 표시');

var auditHtml = ctx.renderOpsAuditModalHTML_('branch');
assert(auditHtml.indexOf('data-audit-id="aptner"') >= 0 && auditHtml.indexOf('가동 여부') >= 0 && auditHtml.indexOf('일시중지') >= 0, '지점 점검 폼에 아파트너 가동');
assert(auditHtml.indexOf('data-audit-run') >= 0 && auditHtml.indexOf('최근 게시일') >= 0 && auditHtml.indexOf('최근 7일 발행 수') >= 0 && auditHtml.indexOf('점검 메모') >= 0, '점검 칸');

ctx.getOpsPromoTab_ = function(){ return 'common'; };
ctx.toggleOpsAttentionFilter_('common');
var filtered = ctx.renderOpsCommonTabHTML_();
assert(filtered.indexOf('aria-pressed="true"') >= 0, '주의 채널 필터가 켜짐');
ctx.toggleOpsAttentionFilter_('common');
assert(ctx.renderOpsCommonTabHTML_().indexOf('aria-pressed="false"') >= 0, '필터를 끄면 전체');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('planner-ops-audit-tools-test ok');
