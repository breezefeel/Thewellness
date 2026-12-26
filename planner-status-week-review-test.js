/* node planner-status-week-review-test.js — 게시 포맷 태그 · 주간 원인/실험 · 하위 호환 */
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
var planner = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var notes = {};
var queued = [];
var store = {};
var ctx = {
  console: console,
  window: {},
  document: {
    getElementById: function(){ return null; },
    querySelector: function(){ return null; },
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
  state: {
    published: {
      d1: {
        tabPublished: { blog: '2026-12-20', insta: '2026-12-21', threads: '2026-12-21' },
        content: {
          blog: { draft: '예약은 https://booking.naver.com/example 에서 합니다.', cta: '' },
          insta: { format: 'carousel', carousel: [{ title: '1' }], caption: '캐러셀 본문', reelCaption: '' },
          threads: { body: '훅', comment: '첫 답\n\n둘째 답', text: '훅' }
        }
      }
    }
  },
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
ctx.getDraftContent_ = function(id){
  var pub = ctx.state.published[id];
  return pub && pub.content ? pub.content : null;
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

assert(ctx.opsInferPostFormat_('blog', null) === '블로그', '블로그 기본 포맷');
assert(ctx.opsInferPostFormat_('threads', { threads: { comment: '답' } }) === '타래', '댓글이 있으면 타래');
assert(ctx.opsInferPostFormat_('threads', { threads: { body: '한 줄', comment: '' } }) === '단일 글', '댓글이 없으면 단일 글');
assert(ctx.opsInferPostFormat_('ig_park', { insta: { format: 'carousel' } }) === '캐러셀', '캐러셀 포맷');
assert(ctx.opsInferPostFormat_('ig_park', { insta: { reelCaption: '훅' } }) === '릴스', '릴스 캡션이면 릴스');
assert(ctx.opsInferPostOrigin_('blog', { blog: '1', insta: '1' }) === '원본', '블로그는 원본');
assert(ctx.opsInferPostOrigin_('ig_park', { blog: '1', insta: '1' }) === '재가공', '블로그 다음 인스타는 재가공');

var emptyTags = ctx.opsResolvePostTags_('place_yaksu', {});
assert(emptyTags.format === '' && emptyTags.origin === '' && emptyTags.ctaUtm === false, '옛 소식 기록은 빈 태그로 동작');
var blogTags = ctx.opsResolvePostTags_('blog', {});
assert(blogTags.format === '블로그' && blogTags.origin === '원본' && blogTags.hasExternalLink === true, '저장된 포맷이 없어도 블로그 기본값');
var igTags = ctx.opsResolvePostTags_('ig_park', {});
assert(igTags.format === '캐러셀' && igTags.origin === '재가공', '인스타는 최근 카드에서 포맷·재가공을 읽음');
var savedTags = ctx.opsResolvePostTags_('ig_park', { postFormat: '릴스', postOrigin: '원본', hasExternalLink: true, ctaUtm: true });
assert(savedTags.format === '릴스' && savedTags.origin === '원본' && savedTags.ctaUtm === true, '저장한 태그가 추론보다 앞');

var cells = ctx.renderOpsPostTagCellsHTML_('blog');
assert(cells.html.indexOf('data-post-tag="format"') >= 0 && cells.html.indexOf('블로그') >= 0, '게시 표 포맷 선택');
assert(cells.html.indexOf('data-post-tag="origin"') >= 0 && cells.html.indexOf('원본/재가공') >= 0, '게시 표 원본/재가공 선택');
assert(cells.html.indexOf('CTA/UTM') >= 0 && cells.html.indexOf('data-post-cta="blog"') >= 0, '외부 링크가 있으면 CTA/UTM 체크');
var newsCells = ctx.renderOpsPostTagCellsHTML_('place_yaksu');
assert(newsCells.html.indexOf('CTA/UTM') < 0 && newsCells.html.indexOf('ops-post-cta-none') >= 0, '외부 링크가 없으면 CTA 체크 없음');

var filterHtml = ctx.renderOpsFormatFilterHTML_();
assert(filterHtml.indexOf('동일 포맷 비교') >= 0 && filterHtml.indexOf('릴스') >= 0 && filterHtml.indexOf('타래') >= 0, '분석 영역 포맷 필터');
var delta = ctx.renderOpsWeekDeltaHTML_({ wide: true, channelIds: ['blog', 'ig_park', 'threads'] });
assert(delta.indexOf('data-format-filter') >= 0 && delta.indexOf('동일 포맷 비교') >= 0, '직전 주 비교에 포맷 필터');

var emptyReview = ctx.opsNormalizeWeekReview_(null);
assert(emptyReview.causeHypothesis === '' && emptyReview.experiment.metric === '' && emptyReview.qualitativeSignals === '', '옛 주간 기록은 빈 기본값');
ctx.notes['ch-weekreview'] = JSON.stringify({ causeHypothesis: '훅이 설명으로 시작', qualitativeSignals: '주차, 준비물', experiment: { metric: '저장', hypothesis: '공감 훅', test: '릴스 2편', criteria: '저장 상승' } });
var loaded = ctx.readOpsWeekReview_();
assert(loaded.causeHypothesis.indexOf('훅이 설명') >= 0 && loaded.experiment.criteria === '저장 상승', '저장한 주간 실험을 읽음');
var reviewHtml = ctx.renderOpsWeekReviewHTML_();
assert(reviewHtml.indexOf('원인 가설') >= 0 && reviewHtml.indexOf('저장') >= 0 && reviewHtml.indexOf('주차, 준비물') >= 0, '주간 실험 폼에 저장값');

ctx.notes['ch-blog'] = JSON.stringify({ lastPublishedAt: '2026-12-18', recent7dCount: 6, postFormat: '블로그', postOrigin: '원본', hasExternalLink: true, ctaUtm: true });
var summary = ctx.opsAuditSummaryText_('week');
assert(summary.indexOf('[이번 주 상위/하위 1건 원인 가설]') >= 0 && summary.indexOf('훅이 설명으로 시작') >= 0, '요약 복사에 원인 가설');
assert(summary.indexOf('[다음 주 좁은 실험 1건]') >= 0 && summary.indexOf('변화 지표: 저장') >= 0 && summary.indexOf('판정 기준: 저장 상승') >= 0, '요약 복사에 실험');
assert(summary.indexOf('[이번 주 반복 질문·댓글·DM 키워드]') >= 0 && summary.indexOf('주차, 준비물') >= 0, '요약 복사에 정성 신호');
assert(summary.indexOf('CTA/UTM 적용') >= 0 && summary.indexOf('[게시 포맷 · 원본/재가공 · CTA/UTM]') >= 0, '요약 복사에 포맷·CTA');

var modal = ctx.renderOpsWorkStatusModalHTML_();
assert(modal.indexOf('id="ops-week-cause"') >= 0 && modal.indexOf('id="ops-week-signals"') >= 0, '업무 현황 모달에 주간 입력');
assert(planner.indexOf('>포맷</th>') >= 0 && planner.indexOf('원본/재가공') >= 0 && planner.indexOf('CTA/UTM') >= 0, '게시 표 머리글');
assert(planner.indexOf('renderOpsPostTagCellsHTML_') >= 0, '게시 표가 태그 칸을 그림');
var css = fs.readFileSync(path.join(dir, 'planner.css'), 'utf8');
assert(css.indexOf('.ops-post-table-wrap') >= 0 && css.indexOf('overflow-x: auto') >= 0, '게시 표는 가로로 밀어 볼 수 있음');
assert(css.indexOf('.ops-week-review input') >= 0 && css.indexOf('box-sizing: border-box') >= 0, '주간 입력칸은 카드 너비를 넘지 않음');
assert(ui.indexOf('overflow-x:auto;overflow-y:hidden') >= 0, '접힌 분석 칸이 표를 잘라 숨기지 않음');
assert(planner.indexOf('3초 이후 배경 설명은 컷아웃하고 핵심으로 바로 진입한다') >= 0, '릴스 검수에 컷아웃');
assert(ui.indexOf('ch-weekreview') >= 0 || ui.indexOf("OPS_WEEK_REVIEW_ID_ = 'weekreview'") >= 0, '주간 실험은 채널 노트 키로 저장');

var kept = ctx.applyOpsChannelAudit_('blog', { lastPublishedAt: '2026-12-19', recent7dCount: '7', memo: '유지' });
var blogNote = JSON.parse(ctx.notes['ch-blog']);
assert(kept.ok && blogNote.postFormat === '블로그' && blogNote.ctaUtm === true && blogNote.recent7dCount === 7, '주간 저장이 포맷·CTA를 지우지 않음');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('planner-status-week-review-test ok');
