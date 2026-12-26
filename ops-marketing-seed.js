/**
 * 지점 「마케팅 현황」 — 판단 기준 · 추가 채널 제안 (단일 소스)
 * 네이버 수치는 tools/marketing_report.py가 만든 JSON을 불러오고, 구글·당근은 화면에서 입력합니다.
 */
var OPS_MARKETING_SEED = {
  version: 'mkt-2026-12-26',
  /** 운동센터 포지션과 맞지 않는 의료 의도 검색어 (노출되면 끄기 제안) */
  medicalPattern: '병원|의원|한의원|정형외과|신경외과|의학과|클리닉|전문의|명의|시술|수술|주사|치료|추나|디스크탈출',
  thresholds: {
    lowRank: 10,        // 평균 노출 순위가 이보다 크면 「아래쪽 노출」
    lowCtr: 0.5,        // % · 노출 1,000 이상인데 이보다 낮으면 문구·키워드 점검
    minImpForCtr: 1000,
    zeroImpShare: 0.5,  // 노출 0 그룹 비율
    bizmoneyDays: 7,    // 비즈머니가 일예산 × 이 일수보다 적으면 충전
    expSearchOffSince: '2026-10-21', // 네이버 확장 검색을 끈 날
    expSearchMinImp7: 500,           // 끈 뒤 7일이 지났는데 주간 노출이 이보다 적으면 켜기를 제안
  },
  googleStatus: [
    { id: 'canceled', label: '계정 취소됨 (재활성화 필요)' },
    { id: 'none', label: '캠페인 없음' },
    { id: 'paused', label: '캠페인 일시중지' },
    { id: 'review', label: '광고 검토 중' },
    { id: 'running', label: '운영 중' }
  ],
  karrotStatus: [
    { id: 'unknown', label: '확인 필요' },
    { id: 'none', label: '미진행' },
    { id: 'profile', label: '비즈프로필만 운영' },
    { id: 'running', label: '광고 운영 중' }
  ],
  /**
   * 콘텐츠 채널 목표 (주당 게시 수). 근거 우선순위: 계정 확인(보고서 channels · tools/channel_check.js) → 블로그 RSS → 플래너 발행 기록.
   * keys = 발행 기록 키, cats = 이 계정에 올라가는 프로그램(카테고리 id). 인스타 계정 매핑은 planner.js INSTAGRAM_* 와 같다.
   * branch: true 는 지점마다 따로 올리는 소식 → 최근 게시일을 지점별로 적는다.
   * 2026-12-08 원장 결정: 블로그·인스타 대표·쓰레드 주 7, 소식 지점별 주 2
   */
  contentChannels: [
    { id: 'blog', label: '네이버 블로그', perWeek: 7, keys: ['blog'], use: '블로그' },
    // 실제 운영: @dr.park_dc.pt가 모든 프로그램 글을 올리고, 프로그램 계정은 공동작업(콜라보)으로 함께 걸린다
    // source: 'planner' — 콘텐츠 표의 인스타·쓰레드는 발행완료로 센다. 현황 신호등은 노트·RSS·예약도 함께 본다.
    { id: 'ig_park', label: '인스타 @dr.park_dc.pt', perWeek: 7, keys: ['insta'], cats: [0, 1, 2, 3, 4, 5], use: '인스타', source: 'planner' },
    { id: 'ig_movement', label: '인스타 @re.al_movement_official', perWeek: 3, keys: ['insta'], cats: [1, 5], use: '인스타 (리얼무브먼트·Re:Al 콜라보)', source: 'planner' },
    { id: 'ig_cmt', label: '인스타 @cmt_academy', perWeek: 1, keys: ['insta'], cats: [3], use: '인스타 (CMT 콜라보)', source: 'planner' },
    { id: 'ig_face', label: '인스타 @dr.face_ifc', perWeek: 2, keys: ['insta'], cats: [2, 4], use: '인스타 (IFC·리얼페이스 콜라보)', source: 'planner' },
    { id: 'threads', label: '쓰레드 @dr.park_dc.pt', perWeek: 7, keys: ['threads', 'thread'], use: '쓰레드', source: 'planner' },
    { id: 'place', label: '네이버 플레이스 소식', perWeek: 2, keys: ['newsNaver'], branch: true, use: '소식 (네이버)' },
    { id: 'karrot', label: '당근 소식', perWeek: 2, keys: ['newsKarrot'], branch: true, use: '소식 (당근)' },
    { id: 'kakao', label: '카카오 채널 소식', perWeek: 2, keys: ['newsKakao'], branch: true, use: '소식 (카카오)' }
  ],
  /**
   * 홍보 현황 탭 — 브랜딩(키 mikadoc) · 약수점 · 인천점
   * 브랜딩 = 블로그·인스타·쓰레드·지점 소식. 사실표·메인 키워드는 이 탭에만 둔다.
   * 약수점·인천점 = 네이버·구글 키워드 광고 리포트만 (channels 비움)
   * channels: 위 contentChannels id → 이 탭에서 볼 프로그램(cats)·목표(perWeek)·표시 이름 덧붙임(note)만 바꾼다.
   *   branches: 지점 소식 채널을 지점마다 한 줄씩 보여 준다.
   * blog.rss: true 는 블로그 전체(RSS), 아니면 플래너 발행 기록에서 해당 프로그램 글만 센다.
   */
  promoScopes: {
    mikadoc: { label: '브랜딩', desc: '블로그 · 인스타 4개 계정 · 쓰레드 · 지점 소식(플레이스·당근·카카오). 사실표와 메인 키워드는 여기만 봅니다.', ads: false, cats: [0, 1, 2, 3, 4, 5],
      channels: {
        blog: { rss: true, perWeek: 7, note: '전체' },
        ig_park: { perWeek: 7, note: '전 프로그램' },
        ig_movement: { perWeek: 3, cats: [1, 5], note: '리얼무브먼트·Re:Al' },
        ig_cmt: { perWeek: 1, note: 'CMT' },
        ig_face: { perWeek: 2, note: 'IFC·리얼페이스' },
        threads: { perWeek: 7 },
        place: { branches: ['yaksu', 'jakjeon'], perWeek: 2 },
        karrot: { branches: ['yaksu', 'jakjeon'], perWeek: 2 },
        kakao: { branches: ['yaksu', 'jakjeon'], perWeek: 2 }
      } },
    yaksu: { label: '약수점', desc: '리얼무브먼트 약수점 · 네이버·구글 키워드 광고 리포트', ads: true, cats: [1], channels: {} },
    jakjeon: { label: '인천점', desc: '리얼무브먼트·리얼페이스 인천점 · 네이버·구글 키워드 광고 리포트', ads: true, cats: [1, 2], face: true, channels: {} }
  },
  /**
   * 채널 현황 신호등. enabled:false 는 준비 중. href 가 비어 있으면 주소를 만들지 않는다.
   * checkMethod: auto 자동 조회(블로그 RSS) · audit 주간 점검(인스타·쓰레드·플레이스·당근·카카오·물작메·교육 카페·유튜브·링크 허브) · manual 로그인 확인(아파트너·광고).
   * 물작메 카페 id 10913751 은 2026-12-01 안내. 유튜브는 지정된 핸들만 적는다.
   */
  channelBoard: {
    groups: [
      { id: 'sns', title: '콘텐츠·SNS' },
      { id: 'news', title: '지점 소식' },
      { id: 'community', title: '커뮤니티·카페' },
      { id: 'ads', title: '광고' },
      { id: 'global', title: '해외·외국인 대상 확장 후보' },
      { id: 'edu', title: '전문가 교육 홍보' }
    ],
    channels: [
      { id: 'blog', group: 'sns', label: '네이버 블로그', href: 'https://blog.naver.com/allenjoy', enabled: true, established: true, botPost: false, manualPost: false, checklist: 'sns', owner: '발행이', statId: 'blog', perWeek: 7, keys: ['blog'], cats: [0, 1, 2, 3, 4, 5], checkMethod: 'auto' },
      { id: 'ig_park', group: 'sns', label: '인스타 @dr.park_dc.pt', href: 'https://www.instagram.com/dr.park_dc.pt/', enabled: true, established: true, botPost: true, manualPost: false, checklist: 'sns', owner: '발행이', statId: 'ig_park', perWeek: 7, keys: ['insta'], cats: [0, 1, 2, 3, 4, 5], checkMethod: 'audit' },
      { id: 'ig_movement', group: 'sns', label: '인스타 @re.al_movement_official', href: 'https://www.instagram.com/re.al_movement_official/', enabled: true, established: true, botPost: true, manualPost: false, checklist: 'sns', owner: '발행이', statId: 'ig_movement', perWeek: 3, keys: ['insta'], cats: [1, 5], checkMethod: 'audit' },
      { id: 'ig_cmt', group: 'sns', label: '인스타 @cmt_academy', href: 'https://www.instagram.com/cmt_academy/', enabled: true, established: true, botPost: true, manualPost: false, checklist: 'sns', owner: '발행이', statId: 'ig_cmt', perWeek: 1, keys: ['insta'], cats: [3], checkMethod: 'audit' },
      { id: 'ig_face', group: 'sns', label: '인스타 @dr.face_ifc', href: 'https://www.instagram.com/dr.face_ifc/', enabled: true, established: true, botPost: true, manualPost: false, checklist: 'sns', owner: '발행이', statId: 'ig_face', perWeek: 2, keys: ['insta'], cats: [2, 4], checkMethod: 'audit' },
      { id: 'threads', group: 'sns', label: '쓰레드 @dr.park_dc.pt', href: 'https://www.threads.com/@dr.park_dc.pt', enabled: true, established: true, botPost: true, manualPost: false, checklist: 'sns', owner: '발행이', statId: 'threads', perWeek: 7, keys: ['threads', 'thread'], cats: [0, 1, 2, 3, 4, 5], checkMethod: 'audit' },
      { id: 'link_hub', group: 'sns', label: '프로필 링크 허브', href: 'https://breezefeel.github.io/drpark/', enabled: true, established: true, botPost: false, manualPost: false, checklist: 'sns', owner: '발행이', perWeek: 0, keys: [], checkMethod: 'audit', note: '인스타·블로그·쓰레드 프로필 링크가 과정·지점·예약으로 이어지는지 확인' },
      { id: 'youtube', group: 'sns', label: '유튜브 @dr.face_body_mind', href: 'https://www.youtube.com/@dr.face_body_mind', enabled: true, established: false, botPost: false, manualPost: true, checklist: 'youtube', owner: '발행이', perWeek: 0, keys: [], cardCats: [1, 3, 4, 5], checkMethod: 'audit', note: '소개에 CMT·IFC·Re:Al이 있음. 전문가 과정 소개 영상·재생목록을 이 항목에서 점검.' },
      { id: 'place_yaksu', group: 'news', label: '네이버 플레이스 · 약수점', enabled: true, established: true, botPost: false, manualPost: true, checklist: 'news', owner: '발행이', statId: 'place', branch: 'yaksu', perWeek: 2, keys: ['newsNaver'], cardCats: [1], checkMethod: 'audit' },
      { id: 'place_jakjeon', group: 'news', label: '네이버 플레이스 · 인천점', enabled: true, established: true, botPost: false, manualPost: true, checklist: 'news', owner: '발행이', statId: 'place', branch: 'jakjeon', perWeek: 2, keys: ['newsNaver'], cardCats: [1], checkMethod: 'audit' },
      { id: 'karrot_yaksu', group: 'news', label: '당근 · 약수점', enabled: true, established: true, botPost: false, manualPost: true, checklist: 'news', owner: '발행이', statId: 'karrot', branch: 'yaksu', perWeek: 2, keys: ['newsKarrot'], cardCats: [1], checkMethod: 'audit' },
      { id: 'karrot_jakjeon', group: 'news', label: '당근 · 인천점', enabled: true, established: true, botPost: false, manualPost: true, checklist: 'news', owner: '발행이', statId: 'karrot', branch: 'jakjeon', perWeek: 2, keys: ['newsKarrot'], cardCats: [1], checkMethod: 'audit' },
      { id: 'kakao_yaksu', group: 'news', label: '카카오 채널 · 약수점', enabled: true, established: true, botPost: false, manualPost: true, checklist: 'news', owner: '발행이', statId: 'kakao', branch: 'yaksu', perWeek: 2, keys: ['newsKakao'], cardCats: [1], checkMethod: 'audit' },
      { id: 'kakao_jakjeon', group: 'news', label: '카카오 채널 · 인천점', enabled: true, established: true, botPost: false, manualPost: true, checklist: 'news', owner: '발행이', statId: 'kakao', branch: 'jakjeon', perWeek: 2, keys: ['newsKakao'], cardCats: [1], checkMethod: 'audit' },
      { id: 'aptner', group: 'community', label: '아파트너', href: 'https://www.aptner.com/', enabled: true, established: false, botPost: false, manualPost: true, checklist: 'community', owner: '준규', perWeek: 1, keys: ['community'], cardCats: [1], checkMethod: 'manual', note: '매주 수요일 · 직접 게시' },
      { id: 'cafe_muljak', group: 'community', label: '물작메 카페', href: 'https://cafe.naver.com/ca-fe/cafes/10913751', enabled: true, established: false, botPost: false, manualPost: true, checklist: 'community', owner: '준규', perWeek: 2, keys: [], cardCats: [3, 5], checkMethod: 'audit', note: '매주 화 CMT · 목 Re:Al · 직접 게시. 2027-01부터 모집 공지는 매주 반복하지 않고 격주(2주 1회) 또는 정보 글 1주 ↔ 모집 공지 1주 교차.' },
      { id: 'cafe_ifc', group: 'community', label: '교육 카페 IFC', href: 'https://cafe.naver.com/ifc', enabled: true, established: false, botPost: false, manualPost: true, checklist: 'community', owner: '준규', perWeek: 1, keys: [], cardCats: [4], checkMethod: 'audit', note: '자사 채널. 2027-01부터 평소 글은 실전·연구 인사이트, 하단은 프로필 링크 한 줄. 상세 모집·일정은 개강 4~6주 전 집중 과정만(3월 IFC).' },
      { id: 'cafe_cmt', group: 'community', label: '교육 카페 CMT', href: 'https://cafe.naver.com/ksnim', enabled: true, established: false, botPost: false, manualPost: true, checklist: 'community', owner: '준규', perWeek: 1, keys: [], cardCats: [3], checkMethod: 'audit', note: '자사 채널. 2027-01부터 평소 글은 실전·연구 인사이트, 하단은 프로필 링크 한 줄. 상세 모집·일정은 개강 4~6주 전 집중 과정만(2월 CMT).' },
      { id: 'cafe_real', group: 'community', label: '교육 카페 Re:Al', href: 'https://cafe.naver.com/koreaposture', enabled: true, established: false, botPost: false, manualPost: true, checklist: 'community', owner: '준규', perWeek: 1, keys: [], cardCats: [5], checkMethod: 'audit', note: '자사 채널. 2027-01부터 평소 글은 실전·연구 인사이트, 하단은 프로필 링크 한 줄. 상세 모집·일정은 개강 4~6주 전 집중 과정만(1월 Re:Al).' },
      { id: 'ads_naver', group: 'ads', label: '네이버 검색광고', kind: 'ads', enabled: true, established: true, botPost: false, manualPost: false, checklist: 'ads', owner: '서치', perWeek: 0, checkMethod: 'manual' },
      { id: 'ads_google', group: 'ads', label: '구글 검색광고', kind: 'ads', enabled: true, established: true, botPost: false, manualPost: false, checklist: 'ads', owner: '서치', perWeek: 0, checkMethod: 'manual' },
      { id: 'x', group: 'global', label: 'X', enabled: false, established: false, botPost: false, manualPost: false, checklist: 'sns', owner: 'Ori', perWeek: 0 },
      { id: 'gbp', group: 'global', label: '구글 비즈니스 프로필·구글 지도 리뷰', enabled: false, established: false, botPost: false, manualPost: false, checklist: 'news', owner: 'Ori', perWeek: 0 },
      { id: 'en_blog', group: 'global', label: '영문 블로그', enabled: false, established: false, botPost: false, manualPost: false, checklist: 'sns', owner: 'Ori', perWeek: 0 },
      { id: 'en_ig', group: 'global', label: '인스타 영문', enabled: false, established: false, botPost: false, manualPost: false, checklist: 'sns', owner: 'Ori', perWeek: 0 },
      { id: 'edu_goodjob', group: 'edu', label: '굿잡피티 교육정보 공고등록', href: 'https://www.goodjobpt.com/edu', enabled: true, established: true, botPost: false, manualPost: true, checklist: 'edu', owner: '준규', perWeek: 0, keys: [], cardCats: [3], checkMethod: 'manual', lastPublishedAt: '2026-12-02', memo: '2026-12-02 Re:Al 1/24 공고(1854번) 게시. 현재 공개 여부는 로그인 확인 필요. 2026-12-26 확정(2027-01부터): 과정당 1회 등록. 필요 시 개강 2주 전 1회 리마인드. 이용규칙 1공고 1게시(중복 금지)·반복 게시 시 삭제 가능. 기존 공고 상태를 확인한 뒤 원장님 OK를 거쳐 게시.', note: '대상 물리치료사. 2026-12-02 Re:Al 1/24 공고(1854번) 게시. 현재 공개 여부는 로그인 확인 필요. 2026-12-26 확정(2027-01부터): 과정당 1회 등록. 필요 시 개강 2주 전 1회 리마인드. 이용규칙 1공고 1게시(중복 금지)·반복 게시 시 삭제 가능. 기존 공고 상태를 확인한 뒤 원장님 OK를 거쳐 게시.' },
      { id: 'edu_hoho', group: 'edu', label: '호호요가 워크샵·특강 정보', href: 'https://www.hohoyoga.com/lecture', enabled: true, established: true, botPost: false, manualPost: true, checklist: 'edu', owner: '준규', perWeek: 0, keys: [], cardCats: [1, 5], checkMethod: 'manual', lastPublishedAt: '2026-12-02', memo: '2026-12-02 Re:Al 1/24 특강 글 게시(https://www.hohoyoga.com/lecture/40730427). 2026-12-26 확정(2027-01부터): 매주 모집 공지 반복 대신 격주(2주 1회) 또는 정보 글 1주 ↔ 모집 공지 1주 교차. 2MB 첨부 한도·반복 게시 규정 확인 후 원장님 OK를 거쳐 게시.', note: '대상 운동·요가 강사. 2026-12-02 Re:Al 1/24 특강 글 게시(https://www.hohoyoga.com/lecture/40730427). 2026-12-26 확정(2027-01부터): 매주 모집 공지 반복 대신 격주(2주 1회) 또는 정보 글 1주 ↔ 모집 공지 1주 교차. 2MB 첨부 한도·반복 게시 규정 확인 후 원장님 OK를 거쳐 게시.' },
      { id: 'edu_pilali', group: 'edu', label: '필라리 외부 워크샵', href: 'https://www.pilali.com/workshop', enabled: true, established: false, botPost: false, manualPost: true, checklist: 'edu', owner: '준규', perWeek: 0, keys: [], cardCats: [1, 5], checkMethod: 'manual', note: '대상 필라테스 강사. 2026-12-26 확정(2027-01부터): 과정당 1회 등록. 필요 시 개강 2주 전 1회 리마인드. 강사·원장 인증 뒤 게시. 원장님 OK 후 게시.' },
      { id: 'edu_undongin', group: 'edu', label: '운동인 워크숍 정보', href: 'https://undongin.com/', enabled: true, established: false, botPost: false, manualPost: true, checklist: 'edu', owner: '준규', perWeek: 0, keys: [], cardCats: [1, 3, 5], checkMethod: 'manual', note: '대상 운동 강사·트레이너. 2026-12-26 확정(2027-01부터): 과정당 1회 등록. 필요 시 개강 2주 전 1회 리마인드. 원장님 OK 후 게시.' },
      { id: 'edu_pincha', group: 'edu', label: 'pincha 워크샵·TTC', href: 'https://pincha.app/workshops', enabled: true, established: false, botPost: false, manualPost: true, checklist: 'edu', owner: '준규', perWeek: 0, keys: [], cardCats: [1, 5], checkMethod: 'manual', note: '대상 요가 강사. 2026-12-26 확정(2027-01부터): 과정당 1회 등록. 필요 시 개강 2주 전 1회 리마인드. 원장님 OK 후 게시.' },
      { id: 'edu_sunbaakim', group: 'edu', label: '필요행', href: 'https://cafe.naver.com/sunbaakim', enabled: true, established: false, botPost: false, manualPost: true, checklist: 'edu', owner: '준규', perWeek: 0, keys: [], cardCats: [1, 5], checkMethod: 'manual', memo: '가입 완료. 정회원 등업(가입인사 1 + 댓글 1) 진행 예정. 「자격증 정보」 게시판 활성도가 낮아 대체 운동 강사 채널 병행 조사 중.', note: '네이버 카페. 대상 운동·필라테스 종사자. 실명 확인. 2026-12-02 가입 완료. 정회원 등업(가입인사 1 + 댓글 1) 진행 예정. 「자격증 정보」 게시판 활성도가 낮아(최근 글 11/23, 조회수 0~23) 대체 운동 강사 채널 병행 조사 중.' },
      { id: 'edu_beauty', group: 'edu', label: '최고피부관리사 모임', href: 'https://cafe.daum.net/beautynbeauty', enabled: true, established: false, botPost: false, manualPost: true, checklist: 'edu', owner: '준규', perWeek: 0, keys: [], cardCats: [4], checkMethod: 'manual', note: '다음 카페. 대상 에스테티션(IFC 얼굴과정). 등업방법 필독 공지 있음. 교육 게시판 이름은 미확인. 가입 후 공지 확인 필요.' }
    ]
  },
  /** 인천점 리얼페이스 키워드 후보 — 화면 목록. 검색 의도가 어긋나는 말은 빼 둠 */
  faceKeywordCandidates: [
    { kw: '인천안면비대칭', vol: 65, note: '지역' },
    { kw: '부평안면비대칭', vol: 15, note: '지역' },
    { kw: '인디바', vol: 570, note: '장비명' },
    { kw: '얼굴비대칭', vol: null },
    { kw: '안면비대칭', vol: null },
    { kw: '리얼페이스', vol: null }
  ],
  /**
   * 메인 키워드 추천 후보. selected 는 시드 기본값이고, 화면에서 고른 결과는 기기 동기화 키 하나에만 남긴다.
   * 월 검색수는 PC+모바일. 조회일 2026-12-01.
   */
  mainKeywords: {
    yaksu: [
      { kw: '약수역PT', vol: 380, checkedAt: '2026-12-01', status: '후보', selected: false },
      { kw: '약수역피티', vol: 310, checkedAt: '2026-12-01', status: '후보', selected: false },
      { kw: '약수PT', vol: 80, checkedAt: '2026-12-01', status: '후보', selected: false },
      { kw: '신설동PT', vol: 340, checkedAt: '2026-12-01', status: '후보', selected: false },
      { kw: '왕십리PT', vol: 360, checkedAt: '2026-12-01', status: '후보', selected: false }
    ],
    jakjeon: [
      { kw: '부평PT', vol: 970, checkedAt: '2026-12-01', status: '후보', selected: false },
      { kw: '부평피티', vol: 240, checkedAt: '2026-12-01', status: '후보', selected: false },
      { kw: '작전동PT', vol: 140, checkedAt: '2026-12-01', status: '후보', selected: false },
      { kw: '계양구PT', vol: 140, checkedAt: '2026-12-01', status: '후보', selected: false },
      { kw: '효성동PT', vol: 140, checkedAt: '2026-12-01', status: '후보', selected: false },
      { kw: '작전역PT', vol: 20, checkedAt: '2026-12-01', status: '후보', selected: false }
    ],
    face: [
      { kw: '얼굴비대칭', vol: 2190, checkedAt: '2026-12-01', status: '후보', selected: false },
      { kw: '안면비대칭', vol: 2280, checkedAt: '2026-12-01', status: '후보', selected: false },
      { kw: '작은얼굴', vol: 370, checkedAt: '2026-12-01', status: '후보', selected: false },
      { kw: '패시브스트레칭', vol: 1400, checkedAt: '2026-12-01', status: '후보', selected: false }
    ]
  },
  /** 지점 사실표. warn 은 플레이스 공개 표기와 원장 결정이 다른 행 */
  factSheet: {
    yaksu: [
      { label: '상호', value: '리얼무브먼트 약수점', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '주소', value: '서울 중구 동호로7길 32 4층', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '가까운 역', value: '약수역 5·6·7번 출구 도보 3분', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '전화', value: '0507-1359-4596 (안심번호)', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '주차', value: '건물 지상 주차장 전용 2칸, 무료', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '영업시간', value: '월~금 09:00–21:00 · 토 09:00–16:00 · 일·공휴일 휴무', source: '원장 결정(2026-12-01)', checkedAt: '2026-12-01', warn: true, note: '플레이스 표기 토 18:00 — 수정 대상' },
      { label: '프로그램', value: '50분(레슨 40 + 두타 이완 10) · 컨디셔닝 70분(레슨 40 + 두타 이완 10 + 컨디셔닝 20) · 대표 원장 시그니처', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '강사 표기', value: '국내 물리치료사 면허와 미국 카이로프랙틱 학위(D.C.)를 갖춘 원장이 설계, 건강 관련 학위 강사가 1:1 진행', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '대표 키워드', value: '약수PT · 체형관리 · 자세운동 · 패시브스트레칭 · 약수역운동', source: '네이버 플레이스', checkedAt: '2026-12-01' }
    ],
    jakjeon: [
      { label: '상호', value: '리얼무브먼트 인천점', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '주소', value: '인천 계양구 봉오대로651번길 9 (힐스테이트자이 계양 1층 커뮤니티 도서관 옆)', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '가까운 역', value: '작전역 7번 출구 도보 2분', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '전화', value: '0507-1312-4596 (안심번호)', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '주차', value: '단지 주차장, 차량번호를 미리 알려 주면 이용, 무료', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '영업시간', value: '월·화·목·금 09:00–21:00 · 수 09:00–18:00 · 토 09:00–16:00 · 일·공휴일 휴무', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '80분 구성', value: '1:1 레슨 55분 + 따뜻한 온열돔 25분', source: '원장 결정(2026-12-01)', checkedAt: '2026-12-01', warn: true, note: '플레이스 현재 표기 따뜻한 휴식 25분 — 수정 대상' },
      { label: '50분 구성', value: '1:1 레슨 25분 + 따뜻한 온열돔 25분', source: '원장 결정(2026-12-01)', checkedAt: '2026-12-01', warn: true, note: '플레이스 현재 표기 따뜻한 휴식 25분 — 수정 대상' },
      { label: '원장 표기', value: '국내 물리치료사 면허와 미국 카이로프랙틱 학위(D.C.)를 함께 갖춘 원장이 설계하고 1:1로 직접 진행', source: '네이버 플레이스', checkedAt: '2026-12-01' },
      { label: '대표 키워드', value: '작전역PT · 부평PT · 패시브스트레칭 · 자세운동 · 계양PT', source: '네이버 플레이스', checkedAt: '2026-12-01' }
    ]
  },
  /**
   * 블로그 메뉴 이름. 화면 안내는 여기서만 읽는다. 네이버 메뉴 자체는 바꾸지 않는다.
   * 2026-12-01 메뉴 구조(07 개정안) 승인. 실제 메뉴를 바꾸기 전까지 pendingNote 를 보여 준다.
   */
  blogCategoryMap: {
    pendingNote: '(메뉴 변경 승인 전: 현재 메뉴 사용)',
    practice: ['얼굴/턱', '척추', '어깨 및 팔다리', '자세/생활습관', '성향재능/심리', '소도구 추천', '질의 응답'],
    expert: ['CMT 도수치료', 'Re:Al 움직임', 'IFC 얼굴과정', 'NHT 웰니스', '특강/협회 활동'],
    intro: 'Intro:소개',
    science: '[S]cience › 환자 평가법',
    byCat: {
      0: '[P]ractice › 해당 부위',
      2: '[P]ractice › 얼굴/턱',
      3: '전문가 교육 › CMT 도수치료',
      4: '전문가 교육 › IFC 얼굴과정',
      5: '전문가 교육 › Re:Al 움직임'
    },
    movement: {
      spine: '[P]ractice › 척추',
      limb: '[P]ractice › 어깨 및 팔다리',
      posture: '[P]ractice › 자세/생활습관'
    }
  },
  /** 브랜딩 탭에서 같이 해볼 것 (채널 검토 보고서 아래) */
  mikadocExtras: [
    { title: '프로필 링크 허브 점검', cost: '무료', fit: '필수',
      why: '인스타·블로그·쓰레드 프로필 링크가 미카닥 프로필(전문가 과정·지점·예약)로 바로 이어지는지 확인합니다.' },
    { title: '전문가 과정 모집 전 후기·사례 글', cost: '무료', fit: '높음',
      why: '모집 시작 2~3주 전부터 수강 후기·현장 사진·연구모임 소식을 블로그와 @cmt_academy·@dr.face_ifc에 올려 신청 직전 신뢰를 쌓습니다.' },
    { title: '시연 릴스 → 유튜브 쇼츠 재활용', cost: '무료', fit: '중간',
      why: '이미 만든 시연 영상을 그대로 쇼츠에 올리면 검색 노출 채널이 하나 늘어납니다.' },
    { title: '치료사 커뮤니티·협회 채널 공지', cost: '무료', fit: '중간',
      why: '물리치료·도수 치료사 모임, 학회 공지에 과정 일정을 올려 전문가 대상 유입을 늘립니다.' },
    { title: '네이버 블로그 증상·동작 글', cost: '무료 (시간)', fit: '높음',
      why: '검색광고에서 비싼 증상 검색어(거북목, 휜다리 운동 등)는 블로그 글로 무료 노출을 노립니다. 리얼무브먼트 글 끝에는 그 글 지점(약수 또는 인천)의 예약 링크 하나가, 리얼페이스 글 끝에는 인천 예약 링크가 붙습니다.' },
    { title: '카카오톡 채널 재방문 메시지', cost: '건당 소액', fit: '중간',
      why: '기존·휴면 회원에게 재방문 안내를 보냅니다. 신규 광고보다 비용 대비 예약 전환이 높은 경우가 많습니다.' },
    { title: '인스타그램 지역 타깃 광고', cost: '하루 5,000원부터', fit: '중간',
      why: '이미 만드는 시연 릴스를 지점 반경 3km에 노출합니다. 검색광고가 「찾는 사람」이라면 이쪽은 「아직 안 찾은 사람」을 만납니다.' },
    { title: '주변 직장·아파트 제휴', cost: '인쇄비 정도', fit: '중간',
      why: '사무직 많은 직장, 단지 커뮤니티에 1:1 상담 체험을 안내합니다. 인천점은 힐스테이트자이 계양 커뮤니티 안이라 입주민 대상 안내가 가장 빠릅니다.' }
  ],
  /** 프로그램 균형 점검: 이 기간 동안 어느 채널에도 안 나간 프로그램을 알린다 */
  programGapDays: 14,
  programCats: [
    { id: 0, label: '도수치료' }, { id: 1, label: '리얼 무브먼트' }, { id: 2, label: '리얼 페이스' },
    { id: 3, label: 'CMT' }, { id: 4, label: 'IFC' }, { id: 5, label: 'Re:Al' }
  ],
  /** 약수점·인천점 탭: 키워드 광고와 같이 볼 것 (콘텐츠·SNS 제안은 브랜딩 탭) */
  extraChannels: [
    { title: '유입 경로 기록 · 전환 추적', cost: '무료', fit: '필수',
      why: '지금은 어느 광고로 상담이 왔는지 알 수 없습니다. 상담 때 「어디서 보고 오셨어요?」를 묻고, 아래 문의 수 칸에 채널별로 적습니다. 홈페이지(아임웹)에 네이버 전환추적·구글 태그를 붙이면 광고비 대비 문의를 계산할 수 있습니다.' },
    { title: '네이버 플레이스 광고', cost: '클릭당 과금 · 소액 가능', fit: '높음',
      why: '「{{areaSt}} PT」「{{area}} 자세운동」처럼 지역 검색에서 지도·플레이스 영역 위에 노출됩니다. 파워링크보다 동네 손님 의도가 강하고, 클릭당 비용이 낮은 편입니다. 플레이스 소개·영업시간을 사실표와 맞춘 뒤에 켜세요.' },
    { title: '광고 랜딩 = 플레이스·홈페이지 정리', cost: '무료', fit: '높음',
      why: '광고를 눌러 들어온 손님은 홈페이지(/85·/120)와 플레이스를 같이 봅니다. 가격·소개·리뷰가 약하면 광고비를 써도 예약이 안 됩니다. 사실표의 주소·영업시간·프로그램과 공개 페이지가 같은지 먼저 보세요.' }
  ]
};
