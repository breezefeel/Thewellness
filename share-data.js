/* 공통 운영 데이터. 2026-12-11.
   share.html(지점 원장용 보기)과 플래너 현황 탭이 이 파일만 읽는다.
   전화, 가격, 불일치 경고, 광고 수치, 봇 이름은 넣지 않는다. */
var SHARE_PUBLIC = {
  updated: '2026-12-11',
  title: '리얼무브먼트 콘텐츠 운영',
  kicker: '약수점 · 인천점',
  lead: '카이로프랙틱 닥터 박준규가 리얼무브먼트 4개 지점(성수·역삼·약수·인천) 가운데 약수점과 인천점을 운영합니다. 이 페이지는 다른 지점 원장이 마케팅·콘텐츠를 어떻게 돌리는지 보는 용도입니다.',
  schedule: {
    from: '2026-12-14',
    cycleTitle: '2주 순환 편성',
    beforeNote: '2026-12-14 주부터 적용하고, 그 뒤 2주마다 반복합니다.',
    pairNote: '일반인 글 다음 날 같은 계열 전문가 글이 이어집니다. 도수 다음 날은 CMT, 리얼무브먼트 다음 날은 Re:Al, 리얼페이스 다음 날은 IFC입니다.',
    timeNote: '인스타·블로그·쓰레드에 같은 시각으로 올립니다. 월·수·금·토·일 19:30, 화 CMT·목 Re:Al 21:00.',
    dows: ['월', '화', '수', '목', '금', '토', '일'],
    times: ['19:30', '21:00', '19:30', '21:00', '19:30', '19:30', '19:30'],
    channelLegend: '기본 = 블로그·인스타·쓰레드',
    channelsByDow: [
      ['기본'],
      ['기본', '교육 카페', '물작메'],
      ['기본', '소식', '아파트너'],
      ['기본', '교육 카페', '물작메', '호호요가'],
      ['기본', '소식'],
      ['기본', '교육 카페'],
      ['기본', '소식']
    ],
    weeks: [
      {
        title: '1주차',
        days: [
          { catId: 0, name: '도수', detail: '근골격계 건강상식' },
          { catId: 3, name: 'CMT', detail: '' },
          { catId: 1, name: '리얼무브먼트', detail: '셀프케어' },
          { catId: 5, name: 'Re:Al', detail: '릴스' },
          { catId: 2, name: '리얼페이스', detail: '' },
          { catId: 4, name: 'IFC', detail: '릴스' },
          { catId: 1, name: '리얼무브먼트', detail: '회원 변화·일상' }
        ]
      },
      {
        title: '2주차',
        days: [
          { catId: 0, name: '도수', detail: '근골격계 건강상식' },
          { catId: 3, name: 'CMT', detail: '릴스' },
          { catId: 1, name: '리얼무브먼트', detail: '셀프케어' },
          { catId: 5, name: 'Re:Al', detail: '' },
          { catId: 2, name: '리얼페이스', detail: '릴스' },
          { catId: 4, name: 'IFC', detail: '' },
          { catId: 1, name: '리얼무브먼트', detail: '회원 변화·일상' }
        ]
      }
    ]
  },
  colors: {
    0: '#3B82F6',
    1: '#10B981',
    2: '#F97316',
    3: '#1E40AF',
    4: '#E11D48',
    5: '#0F766E'
  },
  colorSoft: {
    0: '#EFF6FF',
    1: '#ECFDF5',
    2: '#FFF7ED',
    3: '#E0E7FF',
    4: '#FFF1F2',
    5: '#CCFBF1'
  },
  instagram: '@dr.park_dc.pt가 메인으로 모든 글을 올립니다. Re:Al은 @re.al_movement_official, CMT는 @cmt_academy, IFC·리얼페이스는 @dr.face_ifc에 함께 게시합니다.',
  cafe: [
    { when: '화요일', text: '물작메 카페에 CMT 전문가 글을 올립니다.' },
    { when: '목요일', text: '물작메 카페에 Re:Al 전문가 글을 올립니다.' },
    { when: '수요일', text: '아파트너에는 리얼무브먼트 글을 올립니다.' }
  ],
  flow: ['채널 현황·트렌드 조사', '기획', '근거 정리', '글 작성', '썸네일·릴스', '디자인·품질 검수', '원장 최종 확인', '예약 게시'],
  courses: [
    { name: 'CMT', text: '2027-03-07 개강. 일요일 6회, 리얼무브먼트 약수점, 정원 8명.' },
    { name: 'Re:Al', text: '2027-01-24 원데이 · PAR 정규반 5월·11월 개강.' },
    { name: 'IFC', text: '매년 4월·10월 개강.' }
  ],
  channels: [
    { name: '네이버 블로그', goal: '주 7회', checkMethod: 'auto' },
    { name: '인스타 @dr.park_dc.pt', goal: '주 7회', note: '메인. 전 프로그램', checkMethod: 'audit' },
    { name: '인스타 @re.al_movement_official', goal: '주 3회', note: '리얼무브먼트·Re:Al 공동 게시', checkMethod: 'audit' },
    { name: '인스타 @cmt_academy', goal: '주 1회', note: 'CMT 공동 게시', checkMethod: 'audit' },
    { name: '인스타 @dr.face_ifc', goal: '주 2회', note: 'IFC·리얼페이스 공동 게시', checkMethod: 'audit' },
    { name: '쓰레드 @dr.park_dc.pt', goal: '주 7회', checkMethod: 'audit' },
    { name: '네이버 플레이스 소식', goal: '지점별 주 2회', checkMethod: 'audit' },
    { name: '당근 소식', goal: '지점별 주 2회', checkMethod: 'audit' },
    { name: '카카오 채널 소식', goal: '지점별 주 2회', checkMethod: 'audit' },
    { name: '아파트너', goal: '주 1회', note: '수요일, 리얼무브먼트', checkMethod: 'manual' },
    { name: '물작메 카페', goal: '주 2회', note: '화 CMT · 목 Re:Al', checkMethod: 'audit' },
    { name: '교육 카페 IFC', goal: '주 1회', checkMethod: 'audit' },
    { name: '교육 카페 CMT', goal: '주 1회', checkMethod: 'audit' },
    { name: '교육 카페 Re:Al', goal: '주 1회', checkMethod: 'audit' }
  ],
  news: {
    movement: '약수역 3분 · 작전역 2분 · 1:1 예약제',
    face: '작전역 2분 · 1:1 예약제',
    note: '리얼무브먼트와 일반 글의 소식 끝 줄은 두 지점을 함께 적습니다. 리얼페이스는 인천만 적습니다.'
  },
  branches: [
    {
      id: 'yaksu',
      label: '약수점',
      summary: '리얼무브먼트 약수점. 평일 운영은 09:00–21:00입니다.',
      news: 'movement',
      facts: [
        { label: '상호', value: '리얼무브먼트 약수점' },
        { label: '주소', value: '서울 중구 동호로7길 32 4층' },
        { label: '가까운 역', value: '약수역 5·6·7번 출구 도보 3분' },
        { label: '주차', value: '건물 지상 주차장 전용 2칸, 무료' },
        { label: '영업시간', value: '월~금 09:00–21:00 · 토 09:00–16:00 · 일·공휴일 휴무' },
        { label: '프로그램', value: '50분(레슨 40 + 두타 이완 10) · 컨디셔닝 70분(레슨 40 + 두타 이완 10 + 컨디셔닝 20) · 대표 원장 시그니처' },
        { label: '강사 표기', value: '국내 물리치료사 면허와 미국 카이로프랙틱 학위(D.C.)를 갖춘 원장이 설계, 건강 관련 학위 강사가 1:1 진행' },
        { label: '대표 키워드', value: '약수PT · 체형관리 · 자세운동 · 패시브스트레칭 · 약수역운동' }
      ],
      keywords: [
        { kw: '약수역PT', vol: 380 },
        { kw: '약수역피티', vol: 310 },
        { kw: '약수PT', vol: 80 },
        { kw: '신설동PT', vol: 340 },
        { kw: '왕십리PT', vol: 360 }
      ]
    },
    {
      id: 'jakjeon',
      label: '인천점',
      summary: '리얼무브먼트와 리얼페이스를 함께 운영합니다. 리얼페이스는 인천점에서만 합니다.',
      news: 'both',
      facts: [
        { label: '상호', value: '리얼무브먼트 인천점' },
        { label: '주소', value: '인천 계양구 봉오대로651번길 9 (힐스테이트자이 계양 1층 커뮤니티 도서관 옆)' },
        { label: '가까운 역', value: '작전역 7번 출구 도보 2분' },
        { label: '주차', value: '단지 주차장, 차량번호를 미리 알려 주면 이용, 무료' },
        { label: '영업시간', value: '월·화·목·금 09:00–21:00 · 수 09:00–18:00 · 토 09:00–16:00 · 일·공휴일 휴무' },
        { label: '80분 구성', value: '1:1 레슨 55분 + 따뜻한 온열돔 25분' },
        { label: '50분 구성', value: '1:1 레슨 25분 + 따뜻한 온열돔 25분' },
        { label: '원장 표기', value: '국내 물리치료사 면허와 미국 카이로프랙틱 학위(D.C.)를 함께 갖춘 원장이 설계하고 1:1로 직접 진행' },
        { label: '대표 키워드', value: '작전역PT · 부평PT · 패시브스트레칭 · 자세운동 · 계양PT' }
      ],
      keywords: [
        { kw: '부평PT', vol: 970 },
        { kw: '부평피티', vol: 240 },
        { kw: '작전동PT', vol: 140 },
        { kw: '계양구PT', vol: 140 },
        { kw: '효성동PT', vol: 140 },
        { kw: '작전역PT', vol: 20 }
      ],
      faceKeywords: [
        { kw: '얼굴비대칭', vol: 2190 },
        { kw: '안면비대칭', vol: 2280 },
        { kw: '작은얼굴', vol: 370 },
        { kw: '패시브스트레칭', vol: 1400 }
      ]
    }
  ]
};
