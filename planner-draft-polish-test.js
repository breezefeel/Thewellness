/* node planner-draft-polish-test.js */
var P = require('./planner-draft-polish.js');
var failed = 0;
function assert(cond, msg){
  if(cond) return;
  failed++;
  console.error('FAIL: ' + msg);
}

var spaced = P.fixBrandSpacing('리얼 무브먼트와 리얼 페이스, 리:얼 무브먼트');
assert(spaced.indexOf('리얼 무브먼트') < 0 && spaced.indexOf('리얼무브먼트') >= 0, 'brand spacing collapses 리얼무브먼트');
assert(spaced.indexOf('리얼페이스') >= 0, 'brand spacing collapses 리얼페이스');

var common = P.applyCommonText('👉 메뉴얼을 리얼 페이스에서 한 번에 펴는 진료 전 매트', { catId: 1, flowSteps: [] });
assert(common.indexOf('👉') < 0, 'strips point emoji');
assert(common.indexOf('매뉴얼') >= 0 && common.indexOf('메뉴얼') < 0, 'spells 매뉴얼');
assert(common.indexOf('리얼페이스') >= 0, 'brand spacing in common text');
assert(common.indexOf('한 번에') < 0, 'replaces 한 번에');
assert(common.indexOf('침대') >= 0 && common.indexOf('매트') < 0, 'sessions use a bed');

var bullets = P.ensureBulletBlankLines('• 하나\n• 둘\n\n• 셋');
assert(bullets === '• 하나\n\n• 둘\n\n• 셋', 'blank line between bullets');

// 인스타 글머리 묶음(• 한 줄 + 이유 줄) 사이에는 빈 줄
var tightGroups = '질문으로 시작해요.\n\n• 하나\n이유 하나\n• 둘\n이유 둘\n• 셋\n이유 셋\n\n닫는 문장';
var spacedGroups = P.ensureInstaBulletGroups(tightGroups);
assert(spacedGroups === '질문으로 시작해요.\n\n• 하나\n이유 하나\n\n• 둘\n이유 둘\n\n• 셋\n이유 셋\n\n닫는 문장', 'blank line between bullet+reason bundles');
assert(P.ensureInstaBulletGroups(spacedGroups) === spacedGroups, 'bundle spacing is idempotent');
assert(P.ensureInstaBulletGroups('• 하나\n• 둘\n\n• 셋') === '• 하나\n\n• 둘\n\n• 셋', 'plain bullets also get blank lines');
assert(P.ensureInstaBulletGroups('이렇게 해 보세요.\n• 하나\n이유\n• 둘') === '이렇게 해 보세요.\n• 하나\n이유\n\n• 둘', 'lead-in line stays attached to the first bullet');
assert(P.ensureInstaBulletGroups('• 하나\n\n이유가 따로 있는 글\n\n• 둘') === '• 하나\n\n이유가 따로 있는 글\n\n• 둘', 'existing blank lines are never removed');
assert(P.ensureInstaBulletGroups('• 하나\r\n이유\r\n• 둘') === '• 하나\n이유\n\n• 둘', 'CRLF is handled');
assert(P.ensureInstaBulletGroups('글머리 없는 글\n둘째 줄') === '글머리 없는 글\n둘째 줄', 'text without bullets is unchanged');
assert(P.ensureInstaBulletGroups('') === '' && P.ensureInstaBulletGroups(null) === '', 'empty input is safe');

var igTight = {
  hook: '훅',
  caption: '의자에 앉아 보세요.\n\n• 서혜부 아래에 공을 댑니다.\n근막층이 풀려야 스트레칭이 닿습니다\n• 무릎을 바닥에 댑니다.\n숨을 내쉬면 긴장이 빠집니다\n• 한 시간마다 각도를 바꿉니다.\n같은 각도가 오래가면 굳습니다\n\n리얼무브먼트에서는 순서를 함께 잡습니다\n\n약수역 3분 · 작전역 2분 · 1:1 예약제',
  hashtags: ['리얼무브먼트']
};
P.polishContent({ insta: igTight }, { catId: 1 });
assert(/근막층이 풀려야 스트레칭이 닿습니다\n\n• 무릎/.test(igTight.caption), 'polishContent spaces insta bundles after generation');
assert(/숨을 내쉬면 긴장이 빠집니다\n\n• 한 시간마다/.test(igTight.caption), 'polishContent spaces every bundle');
assert(/• 서혜부 아래에 공을 댑니다\.\n근막층/.test(igTight.caption), 'bullet and its reason stay on adjacent lines');

var igExpert = { hook: '훅', caption: '상황\n\n• 방법1\n동작\n• 방법2\n동작', hashtags: [] };
P.polishContent({ insta: igExpert }, { catId: 5 });
assert(igExpert.caption.indexOf('동작\n\n• 방법2') >= 0, 'expert insta captions are spaced too');

var blog = {
  title: '흐름 제목',
  selfCare: '👉 1) 목만 당긴다\n팔이 저리면 병원 진료가 먼저입니다.',
  problem: '리얼 무브먼트에서는 도수치료에서는 치료 방향을 봅니다.',
  explanation: '평가 포인트를 짚는다.\n\n좌골이 앞으로 빠집니다.',
  cta: '프로필 링크에서 온라인 문진으로 확인해 보세요.',
  hashtags: ['도수치료', '자세교정', '리얼무브먼트', '국제얼굴교정학회']
};
P.polishContent({ blog: blog }, {
  catId: 0,
  forceTitle: true,
  draftTopic: '확정한 주제 문장',
  flowSteps: ['평가 포인트를 짚는다']
});
assert(blog.title === '확정한 주제 문장', 'locked topic stays the blog title');
assert(blog.selfCare.indexOf('👉') < 0, 'blog self-care drops point emoji');
assert(blog.selfCare.indexOf(P.RED_FLAG) >= 0 && blog.selfCare.indexOf('진료') < 0, 'red flag replaces 진료');
assert(blog.problem.indexOf('도수치료에서는') < 0 && blog.problem.indexOf('치료 방향') < 0, '도수 clinic phrases are removed');
assert(blog.explanation.indexOf('짚는다') < 0, 'flow directive is not body text');
assert(blog.cta.indexOf('온라인 문진') < 0 && blog.cta.indexOf('약수점') < 0 && blog.cta.indexOf('예약') < 0, '도수 blog does not get a booking or intake CTA');

var noted = { cta: '대기 신청을 중심으로 과정을 안내합니다. 네이버 예약에서 시간을 잡으세요.', problem: '장면', selfCare: '동작', explanation: '이유' };
P.polishContent({ blog: noted }, { catId: 1 });
assert(noted.cta.indexOf('대기 신청') >= 0 && noted.cta.indexOf('약수점') >= 0, 'note sentence stays in blog CTA and the booking line is kept');
assert(blog.hashtags.indexOf('도수치료') < 0 && blog.hashtags.indexOf('자세교정') < 0, 'banned tags drop');
assert(blog.hashtags.indexOf('국제얼굴교정학회') >= 0, 'course name may keep 교정');

var face = {
  selfCare: '【턱 — 이완】\n턱을 천천히 내립니다.\n⏱ 6초 · 3회\n숨은 길게 내쉽니다.\n【목 — 돌리기】\n목을 한쪽으로 봅니다.\n⏱ 10초\n시원한 지점에서 멈춥니다.',
  cta: '프로필 링크에서 온라인 문진',
  problem: '괜찮습니다.',
  hashtags: ['약수역운동']
};
P.polishContent({ blog: face }, { catId: 2, draftTopic: '얼굴' });
assert(/\n\n⏱/.test(face.selfCare), 'blank line before the timer line');
assert(/⏱ 6초 · 3회\n숨은/.test(face.selfCare), 'tip stays on the line after the timer');
assert(/\n\n【목/.test(face.selfCare), 'blank line between exercise blocks');
assert(face.cta.indexOf('인천점') >= 0 && face.cta.indexOf('약수점') < 0, '리얼페이스 booking is 인천 only');
assert(face.selfCare.indexOf(P.RED_FLAG) >= 0, 'red flag stays in the blog');

var insta = { hook: '스트레칭 시 회원이 버티는 건 테크닉 문제가 아닐 수 있습니다 🤲', caption: '• 들숨\n• 날숨\n프로필 링크에서 온라인 문진\n약수역에서 3분, 작전역에서 2분입니다.\n병원 진료가 먼저입니다.', hashtags: ['약수역운동'] };
P.polishContent({ insta: insta }, { catId: 4, hookSource: '강사가 먼저 숨을 고릅니다', draftTopic: '강사가 먼저 숨을 고릅니다' });
assert(insta.hook.indexOf('테크닉 문제가 아닐') < 0 && insta.hook.indexOf('강사가 먼저') >= 0, 'stock hook is replaced from the topic');
assert(insta.caption.indexOf(P.SAFETY) < 0 && insta.caption.indexOf('DM으로') < 0, 'education posts skip the public safety line and DM');

var pub = { hook: '목이 무거울 때', caption: '• 하나\n• 둘\n프로필 링크에서 온라인 문진으로 확인해 보세요.', hashtags: [] };
P.polishContent({ insta: pub }, { catId: 1 });
assert(pub.caption.indexOf(P.SAFETY) < 0, 'public instagram does not get the safety line by default');
var pubKeep = { hook: '목이 무거울 때', caption: '숨을 6초 길게 내쉬면서 허리 근육 긴장을 이완해 보세요.\n\n하다가 불편하면 바로 멈추세요', hashtags: [] };
P.polishContent({ insta: pubKeep }, { catId: 1 });
assert(pubKeep.caption.indexOf(P.SAFETY) >= 0, 'follow-along instagram keeps an existing safety line when the quota allows');
var pubOver = { hook: '목이 무거울 때', caption: '숨을 6초 길게 내쉬면서 허리 근육 긴장을 이완해 보세요.\n\n하다가 불편하면 바로 멈추세요', hashtags: [] };
P.polishContent({ insta: pubOver }, { catId: 1, allowSafetyPhrase: false });
assert(pubOver.caption.indexOf(P.SAFETY) < 0, 'instagram drops the safety line when the two-week quota is full');
assert(pub.caption.indexOf(P.CTA_INTAKE) >= 0 && pub.caption.indexOf('DM으로') < 0, 'general instagram CTA is the online intake line');
assert(pub.caption.indexOf(P.BRANCH_BOTH) >= 0, 'instagram branch line is exact');
assert(pub.caption.indexOf('약수역 3분 · 약수역 3분') < 0, 'instagram branch line is not doubled');
assert(pub.caption.indexOf('• 하나\n\n• 둘') >= 0, 'instagram bullets have a blank line');

var dosuIg = { hook: '건강 정보', caption: '목과 어깨를 같이 봐요.', hashtags: [] };
P.polishContent({ insta: dosuIg }, { catId: 0 });
assert(dosuIg.caption.indexOf(P.SAFETY) < 0 && dosuIg.caption.indexOf(P.CTA_INTAKE) < 0, '도수 instagram does not get the safety line or intake CTA');
var emptyCta = { problem: '장면', selfCare: '동작', explanation: '이유', cta: '' };
P.polishContent({ blog: emptyCta }, { catId: 1 });
assert(emptyCta.cta === '', 'an emptied blog CTA stays empty');

var threads = { body: '좌골이 닿아?', comment: '앞으로 빠진 거야.\n\n밑에서부터야.' };
P.polishContent({ threads: threads }, { catId: 1 });
assert(threads.comment.indexOf('멈춰') < 0 && threads.body.indexOf('멈춰') < 0, 'threads does not get 멈춰 by default');
var threadsKeep = { body: '숨을 내쉬면서 허리를 풀어 봐', comment: '앞으로 빠진 거야.\n\n하다가 불편하면 바로 멈춰.' };
P.polishContent({ threads: threadsKeep }, { catId: 1 });
assert(threadsKeep.comment.indexOf('멈춰') >= 0, 'follow-along threads keeps an existing 멈춰 line when the quota allows');
var threadsOver = { body: '숨을 내쉬면서 허리를 풀어 봐', comment: '앞으로 빠진 거야.\n\n하다가 불편하면 바로 멈춰.' };
P.polishContent({ threads: threadsOver }, { catId: 1, allowSafetyPhrase: false });
assert(threadsOver.comment.indexOf('멈춰') < 0, 'threads drops 멈춰 when the two-week quota is full');
P.polishContent({ threads: { body: '강사 긴장', comment: '방법 하나.' } }, { catId: 3 });
var edu = { body: '강사 긴장', comment: '방법 하나.' };
P.polishContent({ threads: edu }, { catId: 3 });
assert(edu.body.indexOf('멈춰') < 0 && edu.comment.indexOf('멈춰') < 0, 'education threads skip 멈춰');
var single = { body: '좌골이 닿아?', comment: '' };
P.polishContent({ threads: single }, { catId: 1 });
assert(single.comment === '' && single.body.indexOf('멈춰') < 0, 'a single threads post keeps comments empty and does not add 멈춰');
var singleKeep = { body: '숨을 내쉬면서 허리를 풀어 봐.\n\n멈춰.', comment: '' };
P.polishContent({ threads: singleKeep }, { catId: 1 });
assert(singleKeep.comment === '' && singleKeep.body.indexOf('멈춰') >= 0, 'a single threads post keeps an existing 멈춰 on the body when the quota allows');
var singleOver = { body: '숨을 내쉬면서 허리를 풀어 봐.\n\n멈춰.', comment: '' };
P.polishContent({ threads: singleOver }, { catId: 1, allowSafetyPhrase: false });
assert(singleOver.comment === '' && singleOver.body.indexOf('멈춰') < 0, 'a single threads post drops 멈춰 when the two-week quota is full');
var linked = { body: '자세한 내용은 https://example.com/p?utm_source=threads&utm_medium=social&utm_content=main_link', comment: '링크 https://example.com/r?utm_source=threads&utm_medium=social&utm_content=reply_link\n\n둘째' };
P.polishContent({ threads: linked }, { catId: 3 });
assert(linked.body.indexOf('utm_content=main_link') >= 0 && linked.comment.indexOf('utm_content=reply_link') >= 0, 'threads polish keeps UTM links');

var news = { naver: { title: '앉기', body: '약수역에서 3분, 작전역에서 2분입니다. https://example.com', cta: '프로필 링크에서 온라인 문진' }, kakao: { title: '', body: '', cta: '' }, karrot: { title: '', body: '병원 진료', cta: '예약 URL https://booking.naver.com/x' } };
P.polishContent({ news: news }, { catId: 1 });
assert(news.naver.body.indexOf(P.BRANCH_BOTH) >= 0 && news.naver.body.indexOf('약수역에서') < 0, 'news branch line is not a comma sentence');
assert(news.naver.body.indexOf('http') < 0 && news.naver.cta.indexOf('http') < 0, 'news has no URL');
assert(news.naver.cta === P.CTA_TALKTALK, 'general naver news CTA is talk talk');
assert(news.kakao.cta === P.CTA_KAKAO, 'general kakao news CTA is the kakao channel line');
assert(news.karrot.cta === P.CTA_CHAT, 'general karrot news CTA is the chat line');
assert(news.naver.cta.indexOf('프로필 링크') < 0 && news.karrot.cta.indexOf('온라인 문진') < 0, 'news CTA does not use the profile intake line');
var expertNews = { naver: { title: '강의', body: '원리', cta: '톡톡으로 문의해 주세요.' }, kakao: { title: '', body: '', cta: '' }, karrot: { title: '', body: '', cta: '채팅으로 문의해 주세요.' } };
P.polishContent({ news: expertNews }, { catId: 3 });
assert(expertNews.naver.cta === '과정 신청으로 이어가 주세요.' && expertNews.karrot.cta === '과정 신청으로 이어가 주세요.', 'expert news CTA stays the course line');
assert(news.naver.body.indexOf(P.SAFETY) < 0, 'news without a follow-along action does not get the safety line');
var followNews = { naver: { title: '앉기', body: '숨을 6초 길게 내쉬면서 허리 근육 긴장을 이완해 보세요.', cta: '' }, kakao: { title: '', body: '', cta: '' }, karrot: { title: '', body: '', cta: '' } };
P.polishContent({ news: followNews }, { catId: 1 });
assert(followNews.naver.body.indexOf(P.SAFETY) < 0, 'follow-along news does not get the safety line by default');
var followKeep = { naver: { title: '앉기', body: '숨을 6초 길게 내쉬면서 허리 근육 긴장을 이완해 보세요.\n\n하다가 불편하면 바로 멈추세요.', cta: '' }, kakao: { title: '', body: '', cta: '' }, karrot: { title: '', body: '', cta: '' } };
P.polishContent({ news: followKeep }, { catId: 1 });
assert(followKeep.naver.body.indexOf(P.SAFETY) >= 0, 'follow-along news keeps an existing safety line when the quota allows');
var followOver = { naver: { title: '앉기', body: '숨을 6초 길게 내쉬면서 허리 근육 긴장을 이완해 보세요.\n\n하다가 불편하면 바로 멈추세요.', cta: '' }, kakao: { title: '', body: '', cta: '' }, karrot: { title: '', body: '', cta: '' } };
P.polishContent({ news: followOver }, { catId: 1, allowSafetyPhrase: false });
assert(followOver.naver.body.indexOf(P.SAFETY) < 0, 'follow-along news drops the safety line when the two-week quota is full');
var observeNews = { naver: { title: '서 있을 때 내 자세', body: '편한 자세로 서서 발 위치, 무릎 방향, 어깨 높이, 머리 기울기를 차례로 살펴봅니다.\n하다가 불편하면 바로 멈추세요.\n프로필 링크에서 온라인 문진으로 확인해 보세요.', cta: '프로필 링크에서 온라인 문진으로 확인해 보세요.' }, kakao: { title: '', body: '', cta: '' }, karrot: { title: '', body: '', cta: '' } };
P.polishContent({ news: observeNews }, { catId: 1 });
assert(observeNews.naver.body.indexOf(P.SAFETY) < 0, 'observe-only news drops the safety line');
assert(observeNews.naver.body.indexOf('프로필 링크') < 0 && observeNews.naver.cta === P.CTA_TALKTALK, 'observe-only news uses the channel CTA');
assert(observeNews.naver.body.indexOf('\n\n') >= 0, 'news paragraphs are split');
var numberedBlog = { problem: '장면', selfCare: '1. 자극: 풀어 봅니다.\n설명이 이어집니다.\n2. 스트레칭: 늘립니다.\n호흡을 멈추지 않습니다.', explanation: '이유', cta: '' };
P.polishContent({ blog: numberedBlog }, { catId: 1 });
assert(numberedBlog.selfCare.indexOf('풀어 봅니다.\n\n2. 스트레칭') >= 0 || numberedBlog.selfCare.indexOf('설명이 이어집니다.\n\n2. 스트레칭') >= 0, 'numbered blog items get a blank line');
assert(news.naver.body.indexOf('약수역 3분 · 약수역 3분') < 0, 'news branch line is not doubled');
assert(news.karrot.body.indexOf('진료') < 0, 'news drops 진료');
var doubled = { naver: { title: '앉기', body: '살만 느껴지면 좌골이 앞으로 빠져요.\n\n약수역 3분 · 작전역 2분 · 1:1 예약제', cta: '' }, kakao: { title: '', body: '', cta: '' }, karrot: { title: '', body: '', cta: '' } };
P.polishContent({ news: doubled }, { catId: 1 });
assert(doubled.naver.body.indexOf(P.BRANCH_BOTH) >= 0 && doubled.naver.body.indexOf('약수역 3분 · 약수역 3분') < 0, 'an exact branch line stays once');
assert((doubled.naver.body.match(/약수역 3분/g) || []).length === 1, '약수역 3분 appears once');
var oneBranch = { naver: { title: '약수', body: '가까운 곳만 안내합니다.\n\n약수역 3분 · 1:1 예약제', cta: '' }, kakao: { title: '', body: '', cta: '' }, karrot: { title: '', body: '', cta: '' } };
P.polishContent({ news: oneBranch }, { catId: 1 });
assert(oneBranch.naver.body.indexOf(P.BRANCH_YAKSU) >= 0 && oneBranch.naver.body.indexOf('작전역 2분') < 0, 'a single-branch line is kept once');
assert((oneBranch.naver.body.match(/약수역 3분/g) || []).length === 1, 'custom yaksu line is not repeated');
var dosuNews = { naver: { title: '건강', body: '목은 어깨와 같이 움직여요.', cta: '프로필 링크에서 온라인 문진으로 확인해 보세요.' }, kakao: { title: '', body: '', cta: '' }, karrot: { title: '', body: '', cta: '' } };
P.polishContent({ news: dosuNews }, { catId: 0 });
assert(dosuNews.naver.body.indexOf(P.SAFETY) < 0 && dosuNews.naver.cta.indexOf('온라인 문진') < 0, '도수 news does not get the safety line or intake CTA');
var aptNews = { apartner: { title: '자세', body: '매주 한 번 나눠드려요. 편한 자세로 서서 발 위치와 어깨 높이를 살펴봅니다.\n\nhttps://example.com/x\n\n약수역 3분 · 작전역 2분 · 1:1 예약제', cta: 'https://aptner.com' } };
P.polishContent({ news: aptNews }, { catId: 1 });
assert(aptNews.apartner.body.indexOf('매주 한 번') < 0, 'apartner drops weekly greeting');
assert(aptNews.apartner.body.indexOf('http') < 0 && String(aptNews.apartner.cta).indexOf('http') < 0, 'apartner has no URL');
assert(aptNews.apartner.body.indexOf(P.SAFETY) < 0, 'apartner observe-only drops the safety line');
assert(aptNews.apartner.body.trim().split('\n').pop() === P.APARTNER_END, 'apartner body ends with the heiljagyae line');
assert(aptNews.apartner.body.indexOf('약수역 3분') < 0, 'apartner does not keep the yaksu branch line');
var aptFollow = { apartner: { title: '앉기', body: '숨을 6초 길게 내쉬면서 허리 근육 긴장을 이완해 보세요.', cta: '' } };
P.polishContent({ news: aptFollow }, { catId: 1 });
assert(aptFollow.apartner.body.indexOf(P.SAFETY) < 0, 'apartner follow-along does not get the safety line by default');
var aptKeep = { apartner: { title: '앉기', body: '숨을 6초 길게 내쉬면서 허리 근육 긴장을 이완해 보세요.\n\n하다가 불편하면 바로 멈추세요.', cta: '' } };
P.polishContent({ news: aptKeep }, { catId: 1 });
assert(aptKeep.apartner.body.indexOf(P.SAFETY) >= 0, 'apartner follow-along keeps an existing safety line when the quota allows');
assert(aptKeep.apartner.body.trim().split('\n').pop() === P.APARTNER_END, 'apartner follow-along still ends with the heiljagyae line');
assert(aptFollow.apartner.body.trim().split('\n').pop() === P.APARTNER_END, 'apartner follow-along still ends with the heiljagyae line');

assert(P.isPlaceholderFlow({ title: '제목', angle: '카테고리·참고 자료 기반 흐름', steps: ['입력에 적힌 순서', '빠진 칸은 만들지 않음'] }), 'placeholder flow is detected');
assert(!P.isPlaceholderFlow({ title: '턱이 당길 때', angle: '목과 같이 보기', steps: ['장면', '숨 고르기', '이유'] }), 'a real flow is kept');
var picked = P.resolveDraftTitle({ cardTitle: '확정한 주제', flowTitle: '흐름 제목', choice: 'card' });
assert(picked.topic === '확정한 주제' && picked.locked, 'card title wins when chosen');
var flowPick = P.resolveDraftTitle({ cardTitle: '확정한 주제', flowTitle: '흐름 제목', choice: 'flow' });
assert(flowPick.topic === '흐름 제목', 'flow title is used only when chosen');

if(failed){
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('planner-draft-polish-test ok');
