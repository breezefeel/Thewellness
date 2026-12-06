/* node planner-images-review-top-test.js
 * 이미지 탭 맨 위「검토 전 확인」: 썸네일·릴스 유무 모델과 화면 조각을 점검한다. */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var fail = 0;
function assert(cond, msg){
  if(!cond){ fail++; console.log('FAIL', msg); } else { console.log('OK', msg); }
}
function grab(name){
  var token = 'function ' + name + '(';
  var i = src.indexOf(token);
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0;
  var j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}
var names = ['resolveSyncDataUrl_', 'syncDataUrlForRequest_', 'syncDataUrlUnresolved_', 'imageTabReviewTopModel_', 'imageTabReviewTimeLabel_', 'imageTabReviewTopInnerHTML_', 'imageTabReviewTopHTML_'];
var ctx = {
  console: console, Date: Date, isNaN: isNaN, Array: Array, String: String, Object: Object,
  state: { selectedId: 'd1' },
  OMITTED_BINARY_MARK_: '__OMITTED_BINARY__:',
  SYNC_BINARY_UNAVAILABLE_MSG_: '원본 사진을 불러오지 못했어요',
  _syncBlobByHash_: {},
  isDailyShareCategory: function(c){ return c === 6; },
  isBlogInstaCategory: function(c){ return c !== 6 && c !== 7 && c !== 8; },
  escapeHtml: function(s){ return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); },
  PlannerSocial: { openReelFolder: function(){}, mediaState: function(){ return ctx._cloud; } },
  _cloud: null
};
vm.createContext(ctx);
vm.runInContext(names.map(grab).join('\n'), ctx);
var model = ctx.imageTabReviewTopModel_, html = ctx.imageTabReviewTopInnerHTML_;
var JPG = 'data:image/jpeg;base64,AAAA';

// 1) 아무것도 없고 클라우드까지 확인된 블로그·인스타 카드 → 없음 / 작업 필요
var m = model({ images: {} }, 1, { list: [] });
assert(!m.ready && !m.pending && !m.thumb.has && !m.reel.has, '빈 카드는 준비 안 됨');
var h = html(m);
assert(h.indexOf('data-review-state="missing"') > 0 && h.indexOf('없음 · 작업 필요') > 0, '빈 카드는 「없음 · 작업 필요」 표시');
assert(h.indexOf('먼저 완성한 뒤에 검토를 요청') > 0, '빈 카드는 먼저 완성하라는 안내');

// 2) 클라우드를 아직 못 불러온 동안은 빨간 경고 대신 확인 중
m = model({ images: {} }, 1, null);
assert(m.pending && !m.ready, '클라우드 로딩 중이면 pending');
assert(html(m).indexOf('data-review-state="pending"') > 0 && html(m).indexOf('없음 · 작업 필요') < 0, '로딩 중에는 없음으로 단정하지 않음');

// 3) 카드에 저장된 썸네일 → 미리보기와 저장 시각, 클라우드 없음 안내
m = model({ images: { thumbMakerSaved: { dataUrl: JPG, fileName: 'a.jpg', savedAt: '2026-12-03T01:50:00.000Z' } } }, 1, { list: [] });
h = html(m);
assert(m.ready && m.thumb.has && !m.reel.has, '카드 저장 썸네일이면 준비됨');
assert(h.indexOf('<img class="img-review-thumb" src="' + JPG) > 0, '카드 썸네일 미리보기 이미지');
assert(h.indexOf('카드에 저장됨') > 0 && h.indexOf('클라우드에는 아직 없어요') > 0, '카드 저장 + 클라우드 없음 안내');
assert(h.indexOf('아직 없음') > 0 && h.indexOf('is-warn') > 0, '썸네일은 있고 릴스만 없으면 경고 수준');
assert(h.indexOf('없음 · 작업 필요') < 0, '썸네일이 있으면 빨간 작업 필요 없음');

// 4) 클라우드 썸네일·영상·릴스 파일
var list = [
  { name: '0_thumb_1.jpg', url: 'https://x.test/0_thumb_1.jpg', type: 'IMAGE', cover: false, thumb: true },
  { name: '1_reel.mp4', url: 'https://x.test/1_reel.mp4', type: 'VIDEO', cover: false, thumb: false }
];
m = model({ reelFile: '리얼_릴스.mp4\n\n', images: {} }, 2, { list: list });
h = html(m);
assert(m.ready && m.thumb.cloud && m.thumb.cloud.name === '0_thumb_1.jpg', '클라우드 썸네일 인식');
assert(m.reel.files.length === 1 && m.reel.videos.length === 1, '릴스 파일 이름과 영상 인식');
assert(h.indexOf('href="https://x.test/0_thumb_1.jpg"') > 0 && h.indexOf('href="https://x.test/1_reel.mp4"') > 0, '썸네일·영상 열기 링크');
assert(h.indexOf('폴더 열기') > 0 && h.indexOf('파일 · 리얼_릴스.mp4') > 0, '릴스 파일명과 폴더 열기');

// 5) 클라우드 확인 실패
m = model({ images: { thumbMakerSaved: { dataUrl: JPG } } }, 1, { failed: true });
assert(m.ready && m.thumb.cloudState === 'error' && html(m).indexOf('클라우드는 확인하지 못했어요') > 0, '클라우드 실패 표기');

// 6) 일상 공유(6): 릴스 행 없음, 사진 장수
m = model({ images: { dailyPhotos: [{ dataUrl: JPG }, { dataUrl: JPG }] } }, 6, null);
h = html(m);
assert(m.ready && !m.reel.applicable && h.indexOf('>릴스<') < 0 && h.indexOf('사진 2장') > 0, '일상 공유는 사진 장수만, 릴스 행 없음');
m = model({ images: {} }, 6, null);
assert(!m.ready && !m.pending && html(m).indexOf('없음 · 작업 필요') > 0, '일상 공유 사진 없음은 바로 작업 필요');

// 7) 안전: content 없음, data URL이 아닌 값, HTML 주입
m = model(null, 1, { list: [] });
assert(!m.ready, 'content 없음도 안전');
m = model({ images: { thumbMakerSaved: { dataUrl: 'javascript:alert(1)', fileName: '<b>x</b>.jpg' } }, reelFile: '<script>x</script>' }, 1, { list: [] });
h = html(m);
assert(m.thumb.card && m.thumb.card.src === '' && h.indexOf('javascript:') < 0 && h.indexOf('<script>') < 0, '비정상 값은 미리보기·HTML에 싣지 않음');
var MARK = '__OMITTED_BINARY__:abc123';
m = model({ images: { thumbMakerSaved: { dataUrl: MARK, fileName: 'a.jpg' } } }, 1, { list: [] });
h = html(m);
assert(m.thumb.card && m.thumb.card.src === '' && m.thumb.card.unresolved, '동기화 마커는 미리보기 주소가 아님');
assert(h.indexOf('원본 사진을 불러오지 못했어요') > 0, '못 불러온 원본은 안내 문구');
assert(h.indexOf('__OMITTED_BINARY__') < 0 && h.indexOf('<img') < 0, '마커를 이미지 주소로 요청하지 않음');
ctx._syncBlobByHash_.abc123 = JPG;
m = model({ images: { thumbMakerSaved: { dataUrl: MARK, fileName: 'a.jpg' } } }, 1, { list: [] });
h = html(m);
assert(m.thumb.card.src === JPG && h.indexOf('<img class="img-review-thumb" src="' + JPG) > 0, '받아 둔 blob은 미리보기로 돌아옴');
delete ctx._syncBlobByHash_.abc123;

// 8) 읽기 전용: 입력 content를 바꾸지 않는다
var c = { reelFile: 'a.mp4', images: { thumbMakerSaved: { dataUrl: JPG, fileName: 'a.jpg' } } };
var before = JSON.stringify(c);
model(c, 1, { list: list });
assert(JSON.stringify(c) === before, '모델 계산은 content를 바꾸지 않음');

console.log(fail ? ('FAILED ' + fail) : 'ALL PASS');
process.exit(fail ? 1 : 0);
