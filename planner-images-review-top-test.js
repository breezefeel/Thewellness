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
var names = ['resolveSyncDataUrl_', 'syncDataUrlForRequest_', 'syncDataUrlUnresolved_', 'imageTabReviewCheckDir_', 'imageTabReviewUploadedDir_', 'imageTabReviewReelUploaded_', 'imageTabReviewIsFullPath_', 'imageTabReviewParentFolder_', 'imageTabReviewReelFolder_', 'imageTabReviewZoomableUrl_', 'imageTabReviewTopModel_', 'imageTabReviewTimeLabel_', 'imageTabReviewTopInnerHTML_', 'imageTabReviewTopHTML_', 'thumbPhotoNamesMatch_', 'thumbSavedImageUrl_'];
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

// 3b) 블로그·인스타 카드도 올린 사진(dailyPhotos)을 카드 썸네일로 본다. thumbMakerSaved만 보지 않는다.
m = model({ images: { dailyPhotos: [{ dataUrl: JPG, fileName: 'feed.jpg', savedAt: '2026-12-21T01:00:00.000Z' }, {}] } }, 1, { list: [] });
h = html(m);
assert(m.ready && m.thumb.card && m.thumb.card.name === 'feed.jpg' && m.thumb.cardCount === 0, '블로그 카드의 올린 사진도 썸네일');
assert(h.indexOf('카드에 저장됨') > 0 && h.indexOf('<img class="img-review-thumb" src="' + JPG) > 0, '올린 사진은 카드 썸네일 미리보기');
assert(h.indexOf('카드에는 저장된 썸네일이 없어요') < 0 && h.indexOf('올린 사진이 이 카드의 썸네일이에요') < 0, '카드에 사진이 있으면 없다고 하지 않음');
m = model({ images: { thumbMakerSaved: { dataUrl: JPG, fileName: 'made.jpg' }, dailyPhotos: [{ dataUrl: 'data:image/jpeg;base64,BBBB', fileName: 'feed.jpg' }] } }, 1, { list: [] });
assert(m.thumb.card && m.thumb.card.name === 'made.jpg', '만든 썸네일이 있으면 그걸 먼저 본다');

// 3c) 클라우드에만 올린 사진(인스타·쓰레드에 올릴 사진)도 없다고 하지 않는다
var uploaded = [{ name: '1_photo.jpg', url: 'https://x.test/1_photo.jpg', type: 'IMAGE', cover: false, thumb: true }];
m = model({ images: {} }, 1, { list: uploaded });
h = html(m);
assert(m.ready && m.thumb.has && !m.thumb.card && m.thumb.cloud && m.thumb.cloud.url === 'https://x.test/1_photo.jpg', '올린 사진만 있어도 준비됨');
assert(h.indexOf('올린 사진이 이 카드의 썸네일이에요') > 0 && h.indexOf('src="https://x.test/1_photo.jpg"') > 0, '올린 사진을 썸네일로 보여 줌');
assert(h.indexOf('카드에는 저장된 썸네일이 없어요') < 0, '올린 사진을 없다고 하지 않음');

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

// 9) 썸네일 클릭은 라이트박스 버튼. 릴스 파일 이름만이면 확인 폴더, 전체 경로면 그 폴더.
var CHECK = 'N:\\개인\\00.사진+영상\\09. AI 릴스 작업\\0. 확인';
var UPLOADED = 'N:\\개인\\00.사진+영상\\09. AI 릴스 작업\\4. 업로드 완료';
m = model({ images: { thumbMakerSaved: { dataUrl: JPG, fileName: 'a.jpg' } }, reelFile: '리얼_릴스.mp4' }, 1, { list: [] });
h = html(m);
assert(h.indexOf('class="img-review-zoom"') > 0 && h.indexOf('<img class="img-review-thumb" src="' + JPG) > 0, '썸네일 미리보기는 크게 보기 버튼');
assert(h.indexOf('data-reel-folder="' + CHECK + '"') > 0, '파일 이름만 있으면 확인 폴더');
assert(m.reel.uploaded === false, '파일 이름만으로는 업로드 완료가 아님');
m = model({ reelFile: 'N:\\개인\\00.사진+영상\\09. AI 릴스 작업\\맞춤\\컷.mp4', images: {} }, 1, { list: [] });
h = html(m);
assert(h.indexOf('data-reel-folder="N:\\개인\\00.사진+영상\\09. AI 릴스 작업\\맞춤"') > 0, '전체 경로면 그 파일이 있는 폴더');
m = model({ reelFile: '릴스.mp4', reelStatus: '업로드 완료', images: {} }, 1, { list: [] });
h = html(m);
assert(m.reel.uploaded === true && h.indexOf('data-reel-folder="' + UPLOADED + '"') > 0, '업로드 완료면 그 폴더');
assert(h.indexOf(CHECK) < 0, '업로드 완료 경로는 확인 폴더가 아님');
m = model({ reelStatus: '업로드 완료', images: { thumbMakerSaved: { dataUrl: JPG } } }, 1, { list: [] });
h = html(m);
assert(h.indexOf('아직 없음') > 0 && h.indexOf('data-reel-folder="' + CHECK + '"') > 0, '아직 없음은 확인 폴더');
assert(h.indexOf(UPLOADED) < 0, '아직 없음은 업로드 완료 폴더를 쓰지 않음');
var coverList = [{ name: 'cover.jpg', url: 'https://x.test/cover.jpg', type: 'IMAGE', cover: true, thumb: false }];
m = model({ images: {}, reelFile: '' }, 1, { list: coverList });
h = html(m);
assert(m.reel.cover && m.reel.cover.url === 'https://x.test/cover.jpg', '릴스 커버 이미지 인식');
assert(h.indexOf('is-cover') > 0 && h.indexOf('릴스 커버 크게 보기') > 0, '릴스 커버도 크게 보기');
assert(ctx.thumbSavedImageUrl_({ images: { thumbMakerSaved: { dataUrl: JPG } } }) === JPG, '저장된 썸네일 주소');
assert(ctx.thumbSavedImageUrl_({ images: { thumbMakerSaved: { dataUrl: 'javascript:alert(1)' } } }) === '', '저장 썸네일의 비정상 주소는 버림');
assert(ctx.thumbPhotoNamesMatch_('1213_ReAl_다리받치기허리_배경.jpg', '1213_ReAl_다리받치기허리_배경.jpg') === true, '같은 배경 파일명');
assert(ctx.thumbPhotoNamesMatch_('a.jpg', 'b.jpg') === false, '다른 배경 파일명');
var sheetAt = src.indexOf('bodyHTML = tabsHTML + renderThumbMakerCard_(content) + socialSlot');
assert(sheetAt > 0, '썸네일 만들기가 이미지 탭 맨 앞');
var makerAt = src.indexOf('function renderThumbMakerCard_(');
var makerHead = src.slice(makerAt, src.indexOf('id="thumb-preview-canvas"', makerAt));
assert(makerHead.indexOf('주제 후킹') < 0 && makerHead.indexOf('미리보기에서 드래그로 초점') < 0, '카드 상세 썸네일 안내 문단을 뺐다');
assert(makerHead.indexOf("'썸네일 만들기'") >= 0, '썸네일 만들기 제목은 남긴다');
var hintIfAt = makerHead.indexOf('if(photoOnly || addForm)');
var hintPAt = makerHead.indexOf('<p');
var cardAt = makerHead.indexOf('thumb-maker-card');
assert(hintIfAt >= 0 && hintPAt > hintIfAt && makerHead.indexOf('키워드와 맞는') > hintIfAt, '추가 폼·일상 사진 안내만 남긴다');
assert(cardAt > hintPAt && makerHead.indexOf('</p>') < cardAt, '안내가 없을 때 미리보기 카드가 제목 바로 아래다');
var hintAt = src.indexOf('class="thumb-maker-click-hint"', makerAt);
assert(hintAt > makerAt && src.slice(hintAt, hintAt + 280).indexOf('글자</strong>를 누르면 입력칸으로 이동합니다') >= 0, '드래그·글자 편집 안내는 미리보기 아래에 남긴다');

console.log(fail ? ('FAILED ' + fail) : 'ALL PASS');
process.exit(fail ? 1 : 0);
