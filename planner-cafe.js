/* 물작메·교육 카페 발행. 과정 정보는 branding.courseInfo, 글은 content.cafe.
 * 물작메 규칙(링크·기호·얼리버드·금지어·평문)은 교육 카페에 적용하지 않는다.
 * 박준규 OK 는 사람이 직접 표시할 때만 true. 여기서 자동으로 켜지 않는다.
 */
var PlannerCafe = (function(){
  var EXPERT = { '3': true, '4': true, '5': true };
  var BENCHMARK_URL = 'https://cafe.naver.com/psjpt/897423';
  var STEPS = [
    { key: 'research', owner: '서치', line: '서치 조사' },
    { key: 'plan', owner: '기획이', line: '기획이 제목·구성' },
    { key: 'facts', owner: '교육이', line: '교육이 과정 정보 확인' },
    { key: 'media', owner: '릴리', line: '릴리 포스터·사진·릴스' },
    { key: 'draft', owner: '발행이', line: '발행이 임시저장' },
    { key: 'editorReview', owner: '검수이', line: '검수이 실제 에디터 화면 검수' }
  ];
  var MEDIA_SLOTS = [
    { order: 1, kind: 'poster', caption: '카페용 포스터 (정가, noEB)' },
    { order: 2, kind: 'photo', caption: '현장 사진 1' },
    { order: 3, kind: 'photo', caption: '현장 사진 2' },
    { order: 4, kind: 'photo', caption: '현장 사진 3' },
    { order: 5, kind: 'reel', caption: '릴스 파일' }
  ];
  var COURSE_FIELDS = [
    ['name', '과정명'],
    ['cohort', '기수·개강'],
    ['sessions', '회차 날짜'],
    ['time', '시간'],
    ['place', '장소'],
    ['audience', '대상'],
    ['capacity', '정원'],
    ['price', '정가'],
    ['companionPrice', '신졸·동반가'],
    ['subsidy', '교육비 지원'],
    ['benefitDeadline', '혜택·이벤트 마감일', '12월 31일(목)'],
    ['applyNote', '신청 안내 (17번)'],
    ['eduCafe', '교육 카페'],
    ['academyUrl', '아카데미 링크'],
    ['posterPath', '카페용 포스터 경로']
  ];

  function esc(s){
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function jsAttr(s){
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, '\\\'');
  }
  function trim(s){ return String(s == null ? '' : s).replace(/^\s+|\s+$/g, ''); }
  function clone(v){
    try { return JSON.parse(JSON.stringify(v)); } catch(e){ return v; }
  }
  function isExpertCat(catId){
    return !!EXPERT[String(catId)];
  }
  function defaultCourseInfo(catId){
    var id = String(catId);
    if(id === '3'){
      return {
        name: 'CMT 임상 도수치료 과정',
        cohort: '2027-03-07(일) 개강',
        sessions: '일요일 6회(3/7·3/21·4/4·4/18·5/9·5/23)',
        time: '오전 9시~오후 6시',
        place: '리얼무브먼트 약수점',
        audience: '물리치료사',
        capacity: '8명',
        price: '150만 원',
        companionPrice: '120만 원',
        subsidy: '',
        benefitDeadline: '',
        applyNote: '신청은 17번 문의처로 남겨 주세요.',
        eduCafe: 'cafe.naver.com/ksnim',
        academyUrl: 'https://breezefeel.github.io/academy/#cmt',
        posterPath: '',
        updatedAt: '',
        updatedBy: ''
      };
    }
    if(id === '5'){
      return {
        name: 'Re:Al 원데이 패시브 스트레칭',
        cohort: '2027-01-24(일)',
        sessions: '2027-01-24(일)',
        time: '10:00~17:00',
        place: '리얼무브먼트 약수점',
        audience: '물리치료사',
        capacity: '4~6명',
        price: '300,000원',
        companionPrice: '',
        subsidy: '교육비 지원 최대 50,000원',
        benefitDeadline: '',
        applyNote: '신청은 17번 문의처로 남겨 주세요. PAR 정규반은 일정 확정 뒤 추가.',
        eduCafe: 'cafe.naver.com/koreaposture',
        academyUrl: 'https://breezefeel.github.io/academy/#real',
        posterPath: '',
        updatedAt: '',
        updatedBy: ''
      };
    }
    return {
      name: 'IFC 얼굴 전문가 과정',
      cohort: '',
      sessions: '',
      time: '',
      place: '',
      audience: '',
      capacity: '',
      price: '',
      companionPrice: '',
      subsidy: '',
      benefitDeadline: '',
      applyNote: '',
      eduCafe: 'cafe.naver.com/ifc',
      academyUrl: '',
      posterPath: '',
      updatedAt: '',
      updatedBy: ''
    };
  }
  function courseInfoFor(all, catId){
    var id = String(catId);
    var row = all && all[id];
    if(!row || typeof row !== 'object') return defaultCourseInfo(id);
    return row;
  }
  function emptyChecks(){
    var out = {};
    STEPS.forEach(function(step){
      out[step.key] = { done: false, by: '', at: '', note: '' };
    });
    return out;
  }
  function emptyMedia(){
    return MEDIA_SLOTS.map(function(slot){
      return { order: slot.order, kind: slot.kind, path: '', caption: slot.caption };
    });
  }
  function emptyCafe(catId){
    return {
      target: String(catId) === '4' ? 'eduCafe' : 'muljakme',
      postDate: '',
      title: '',
      outline: '',
      researchNote: '',
      body18: '',
      body19: '',
      media: emptyMedia(),
      checks: emptyChecks(),
      captures: [
        { kind: 'pc', path: '', note: '' },
        { kind: 'mobile', path: '', note: '' }
      ],
      ownerOk: { done: false, at: '', note: '' },
      postedUrl: '',
      postedAt: '',
      updatedAt: ''
    };
  }
  function normalizeCafe(raw, catId){
    var base = emptyCafe(catId);
    if(!raw || typeof raw !== 'object') return base;
    var out = clone(base);
    if(raw.target === 'muljakme' || raw.target === 'eduCafe') out.target = raw.target;
    ['postDate', 'title', 'outline', 'researchNote', 'body18', 'body19', 'postedUrl', 'postedAt', 'updatedAt'].forEach(function(k){
      if(raw[k] != null) out[k] = String(raw[k]);
    });
    if(Array.isArray(raw.media) && raw.media.length){
      out.media = raw.media.map(function(row, i){
        row = row || {};
        return {
          order: row.order != null ? row.order : (i + 1),
          kind: row.kind === 'poster' || row.kind === 'photo' || row.kind === 'reel' ? row.kind : 'photo',
          path: String(row.path || ''),
          caption: String(row.caption || '')
        };
      });
    }
    if(raw.checks && typeof raw.checks === 'object'){
      STEPS.forEach(function(step){
        var cur = raw.checks[step.key] || {};
        out.checks[step.key] = {
          done: !!cur.done,
          by: String(cur.by || ''),
          at: String(cur.at || ''),
          note: String(cur.note || '')
        };
      });
    }
    if(Array.isArray(raw.captures) && raw.captures.length) out.captures = raw.captures.map(function(row){
      row = row || {};
      return { kind: row.kind === 'mobile' ? 'mobile' : 'pc', path: String(row.path || ''), note: String(row.note || '') };
    });
    var ok = raw.ownerOk || {};
    out.ownerOk = { done: !!ok.done, at: String(ok.at || ''), note: String(ok.note || '') };
    return out;
  }
  function body18Scaffold(){
    return [
      '[이미지 1]',
      '',
      '**1. 이번 주 주제**',
      '',
      '[구분선]',
      '',
      '**2. 본론**',
      '- ',
      '- ',
      '- ',
      '',
      '[이미지 2]',
      '',
      '[구분선]',
      '',
      '**3. 과정 연결**',
      '- ',
      '- ',
      '- ',
      '- ',
      '',
      '[이미지 3]',
      '[이미지 4]',
      '[영상 1]',
      '',
      '[구분선]',
      '',
      '**4. 과정 안내**',
      '[인용구 시작]',
      '[인용구 끝]',
      ''
    ].join('\n');
  }
  function courseQuote(info){
    info = info || {};
    var price = trim(info.price);
    var lines = [
      ['개강', info.cohort],
      ['일정', info.sessions],
      ['시간', info.time],
      ['날짜', info.cohort],
      ['장소', info.place],
      ['대상', info.audience],
      ['정원', info.capacity],
      ['교육비', price],
      ['신졸·동반', info.companionPrice],
      ['교육비 지원', info.subsidy],
      ['신청 문의', info.applyNote]
    ];
    return lines.filter(function(pair){ return trim(pair[1]); }).map(function(pair){
      return pair[0] + ': ' + trim(pair[1]);
    }).join('\n');
  }
  function courseCompare(info){
    info = info || {};
    return [
      '04 일정: ' + trim(info.sessions || info.cohort),
      '05 시간: ' + trim(info.time),
      '06 장소: ' + trim(info.place),
      '12 교육비: ' + trim(info.price)
    ].join('\n');
  }
  function resolveTarget(cafe, catId){
    if(cafe && (cafe.target === 'muljakme' || cafe.target === 'eduCafe')) return cafe.target;
    return String(catId) === '4' ? 'eduCafe' : 'muljakme';
  }
  function pad2(n){ return (n < 10 ? '0' : '') + n; }
  function dateTokens(text){
    var ymd = {};
    var md = {};
    var s = String(text || '');
    var reY = /(20\d{2})\s*[-.\/년]\s*(\d{1,2})\s*[-.\/월]\s*(\d{1,2})/g;
    var m;
    while((m = reY.exec(s))){
      ymd[m[1] + '-' + pad2(parseInt(m[2], 10)) + '-' + pad2(parseInt(m[3], 10))] = true;
      md[parseInt(m[2], 10) + '/' + parseInt(m[3], 10)] = true;
    }
    // 「9월 1차」「2월 2차」의 차수는 날짜가 아니다. 「12월 31일」「3/7」만 날짜로 본다.
    var reM = /(?:^|[^\d])(\d{1,2})\s*[\/월]\s*(\d{1,2})(일)?/g;
    while((m = reM.exec(s))){
      var month = parseInt(m[1], 10);
      var day = parseInt(m[2], 10);
      if(month < 1 || month > 12 || day < 1 || day > 31) continue;
      if(!m[3] && s.charAt(reM.lastIndex) === '차') continue;
      md[month + '/' + day] = true;
    }
    return { ymd: ymd, md: md };
  }
  var BENEFIT_CONTEXT_RE = /연말|혜택|마감|사전\s*신청|까지|사전\s*대기|우선\s*안내/;
  function dateClauses(text){
    var clauses = [];
    String(text || '').split(/\r?\n/).forEach(function(line){
      var buf = '';
      for(var i = 0; i < line.length; i++){
        var ch = line.charAt(i);
        buf += ch;
        var boundary = ch === '。' || ch === '!' || ch === '?' || ch === '！' || ch === '？';
        if(ch === '.'){
          var prev = line.charAt(i - 1);
          var next = line.charAt(i + 1);
          var dotDate = /\d/.test(prev) && /\d/.test(next);
          boundary = !dotDate && (next === '' || /\s/.test(next));
        }
        if(boundary){
          if(trim(buf)) clauses.push(buf);
          buf = '';
        }
      }
      if(trim(buf)) clauses.push(buf);
    });
    return clauses;
  }
  function emptyDateBag(){
    return { ymd: {}, md: {} };
  }
  function copyDateBag(src, dest){
    Object.keys(src.ymd).forEach(function(k){ dest.ymd[k] = true; });
    Object.keys(src.md).forEach(function(k){ dest.md[k] = true; });
  }
  function mergeDateBags(a, b){
    var out = emptyDateBag();
    copyDateBag(a || emptyDateBag(), out);
    copyDateBag(b || emptyDateBag(), out);
    return out;
  }
  function scopeBodyDates(text){
    var course = emptyDateBag();
    var benefit = emptyDateBag();
    dateClauses(text).forEach(function(clause){
      var bag = BENEFIT_CONTEXT_RE.test(clause) ? benefit : course;
      copyDateBag(dateTokens(clause), bag);
    });
    return { course: course, benefit: benefit };
  }
  function datesDisagree(found, allowed){
    var bad = false;
    if(Object.keys(allowed.ymd).length){
      Object.keys(found.ymd || {}).forEach(function(token){
        if(!allowed.ymd[token]) bad = true;
      });
    }
    if(Object.keys(allowed.md).length){
      Object.keys(found.md || {}).forEach(function(token){
        if(!allowed.md[token]) bad = true;
      });
    }
    return bad;
  }
  function moneyValues(text){
    var found = {};
    var s = String(text || '');
    var man = /(\d+(?:\.\d+)?)\s*만\s*원/g;
    var m;
    while((m = man.exec(s))){
      found[String(Math.round(parseFloat(m[1]) * 10000))] = true;
    }
    var won = /(\d{1,3}(?:,\d{3})+|\d{4,})\s*원/g;
    while((m = won.exec(s))){
      found[String(parseInt(m[1].replace(/,/g, ''), 10))] = true;
    }
    return found;
  }
  function capacityToken(text){
    var m = String(text || '').match(/정원\s*[:：은는]?\s*(\d+\s*[~～\-]\s*\d+|\d+)\s*명/);
    if(!m) return '';
    return m[1].replace(/\s+/g, '').replace(/～/g, '~').replace(/-/g, '~');
  }
  function hasMarker(text){
    return /\*\*[^*\n]+\*\*|\[구분선\]|\[인용구\s*시작\]|\[인용구\s*끝\]|\[이미지\s*\d+\]|\[영상\s*\d+\]/.test(String(text || ''));
  }
  function posterCount(cafe){
    return (cafe && cafe.media || []).filter(function(row){
      return row && row.kind === 'poster' && trim(row.path);
    }).length;
  }
  function photoCount(cafe){
    return (cafe && cafe.media || []).filter(function(row){
      return row && row.kind === 'photo' && trim(row.path);
    }).length;
  }
  function scanBanned(text){
    var cleaned = String(text || '')
      .replace(/물리치료사/g, '')
      .replace(/임상 도수치료/g, '')
      .replace(/도수치료/g, '');
    var hits = [];
    if(typeof PlannerBannedWords !== 'undefined' && PlannerBannedWords.findHits){
      hits = PlannerBannedWords.findHits(cleaned, 'cafe');
    } else {
      ['치료', '통증'].forEach(function(word){
        if(cleaned.indexOf(word) >= 0) hits.push(word);
      });
    }
    return hits;
  }
  function cafeTodayYmd_(){
    var d = new Date();
    var p = function(n){ return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function yearEndBenefitCleared_(cafe, opts){
    opts = opts && typeof opts === 'object' ? opts : {};
    var postDate = String((opts.postDate || (cafe && cafe.postDate) || '')).slice(0, 10);
    var today = /^\d{4}-\d{2}-\d{2}$/.test(String(opts.today || '')) ? String(opts.today) : cafeTodayYmd_();
    if(/^\d{4}-\d{2}-\d{2}$/.test(postDate) && postDate >= '2027-01-01') return true;
    return today >= '2026-12-31';
  }
  function validateCafe(cafe, courseInfo, catId, opts){
    cafe = cafe || {};
    var warnings = [];
    var body18 = String(cafe.body18 || '');
    var body19 = String(cafe.body19 || '');
    var title = String(cafe.title || '');
    var blob = title + '\n' + body18 + '\n' + body19;
    if(yearEndBenefitCleared_(cafe, opts) && blob.indexOf('[2027 연말 사전 신청 혜택]') >= 0){
      warnings.push({ code: 'yearEndBenefit', message: '1월 카드부터 [2027 연말 사전 신청 혜택] 문구를 빼 주세요.' });
    }
    if(resolveTarget(cafe, catId) !== 'muljakme') return warnings;
    var urlRe = /https?:\/\/[^\s]+|www\.[^\s]+|\b[a-z0-9.-]+\.(?:com|kr|net|io|me)(?:\/[^\s]*)?/i;
    var phoneRe = /01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}/;
    if(urlRe.test(body18) || urlRe.test(body19) || urlRe.test(title) || phoneRe.test(body18) || phoneRe.test(body19)){
      warnings.push({ code: 'link', message: '물작메 17~19번에 링크·URL·전화번호가 있습니다.' });
    }
    var symbols = ['#', '★', '■', '✔'].filter(function(ch){ return blob.indexOf(ch) >= 0; });
    if(symbols.length){
      warnings.push({ code: 'symbol', message: '물작메에서 쓰지 않는 기호가 있습니다: ' + symbols.join(' ') });
    }
    if(/얼리버드|할인가|early\s*bird/i.test(blob)){
      warnings.push({ code: 'earlyBird', message: '얼리버드·할인가가 있습니다. 카페에는 정가만 둡니다.' });
    }
    var banned = scanBanned(blob);
    if(banned.length){
      warnings.push({ code: 'banned', message: '금지어가 있습니다: ' + banned.join(', ') });
    }
    if(!posterCount(cafe)){
      warnings.push({ code: 'poster', message: '카페용 포스터(noEB)가 없습니다.' });
    }
    var photos = photoCount(cafe);
    if(photos < 3){
      warnings.push({ code: 'photos', message: '현장 사진이 ' + photos + '장입니다. 3장이 필요합니다.' });
    }
    if(trim(body18) && !hasMarker(body18)){
      warnings.push({ code: 'plain', message: '18번이 서식 표시 없는 평문입니다. 굵게·구분선·인용구·미디어 자리가 필요합니다.' });
    }
    var info = courseInfo || {};
    var scheduleDates = dateTokens([info.cohort, info.sessions, info.time].join('\n'));
    var deadlineDates = dateTokens(info.benefitDeadline || '');
    var allowedCourse = mergeDateBags(scheduleDates, deadlineDates);
    var scoped = scopeBodyDates(body18);
    if(datesDisagree(scoped.course, allowedCourse)){
      warnings.push({ code: 'date', message: '18번의 날짜가 과정 정보와 다릅니다.' });
    }
    var deadlineParsed = Object.keys(deadlineDates.ymd).length || Object.keys(deadlineDates.md).length;
    if(trim(info.benefitDeadline) && deadlineParsed && datesDisagree(scoped.benefit, deadlineDates)){
      warnings.push({ code: 'benefitDate', message: '18번의 혜택·이벤트 마감일이 과정 정보와 다릅니다.' });
    }
    var allowedMoney = moneyValues([info.price, info.companionPrice, info.subsidy].join('\n'));
    var bodyMoney = moneyValues(body18);
    var priceBad = false;
    if(Object.keys(allowedMoney).length){
      Object.keys(bodyMoney).forEach(function(token){
        if(!allowedMoney[token]) priceBad = true;
      });
    }
    if(priceBad) warnings.push({ code: 'price', message: '18번의 금액이 과정 정보의 정가와 다릅니다.' });
    var courseCap = capacityToken(info.capacity) || String(info.capacity || '').replace(/\s+/g, '').replace(/명/g, '').replace(/～/g, '~').replace(/-/g, '~');
    var bodyCap = capacityToken(body18);
    if(courseCap && bodyCap && courseCap !== bodyCap){
      warnings.push({ code: 'capacity', message: '18번의 정원이 과정 정보와 다릅니다.' });
    }
    return warnings;
  }
  function cafeUsable(cafe){
    if(!cafe || typeof cafe !== 'object') return false;
    if(trim(cafe.title) || trim(cafe.body18) || trim(cafe.body19) || trim(cafe.outline) || trim(cafe.researchNote)) return true;
    if(trim(cafe.postedUrl) || (cafe.ownerOk && cafe.ownerOk.done)) return true;
    if((cafe.media || []).some(function(row){ return row && trim(row.path); })) return true;
    if((cafe.captures || []).some(function(row){ return row && (trim(row.path) || trim(row.note)); })) return true;
    if(cafe.checks){
      return STEPS.some(function(step){
        var row = cafe.checks[step.key];
        return row && (row.done || trim(row.note));
      });
    }
    return false;
  }
  function mediaReady(cafe){
    return posterCount(cafe) > 0 && photoCount(cafe) >= 3;
  }
  function captureReady(cafe){
    return (cafe.captures || []).some(function(row){ return row && (trim(row.path) || trim(row.note)); })
      || !!(cafe.checks && cafe.checks.draft && cafe.checks.draft.done);
  }
  function cafeStatus(cafe){
    cafe = cafe || {};
    if(trim(cafe.postedUrl)) return { id: 'posted', label: '게시 완료' };
    if(cafe.ownerOk && cafe.ownerOk.done) return { id: 'ownerOk', label: '준규 님 OK · 게시 전' };
    if(cafe.checks && cafe.checks.editorReview && cafe.checks.editorReview.done){
      return { id: 'waitOwner', label: '에디터 검수 완료 · 준규 님 OK 대기' };
    }
    if(captureReady(cafe)) return { id: 'draft', label: '임시등록' };
    if(trim(cafe.title) && trim(cafe.body18) && mediaReady(cafe)) return { id: 'ready', label: '문안·미디어 완료' };
    return { id: 'prep', label: '준비 중' };
  }
  function missingItems(cafe){
    cafe = cafe || {};
    var missing = [];
    if(!trim(cafe.title)) missing.push('제목');
    if(!trim(cafe.body18)) missing.push('18번');
    if(!posterCount(cafe)) missing.push('포스터');
    var photos = photoCount(cafe);
    if(photos < 3) missing.push('사진 ' + photos + '/3');
    if(resolveTarget(cafe) === 'muljakme' && trim(cafe.body18) && !hasMarker(cafe.body18)) missing.push('서식');
    if(!captureReady(cafe)) missing.push('임시등록 캡처');
    if(!(cafe.checks && cafe.checks.editorReview && cafe.checks.editorReview.done)) missing.push('에디터 검수');
    if(!(cafe.ownerOk && cafe.ownerOk.done)) missing.push('준규 님 OK');
    return missing;
  }
  function ymdUtc(dt){
    return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
  }
  function weekDays(todayYmd){
    var dt = new Date(String(todayYmd || '') + 'T12:00:00+09:00');
    if(isNaN(dt.getTime())) return [];
    var mondayOffset = (dt.getUTCDay() + 6) % 7;
    var start = dt.getTime() - mondayOffset * 86400000;
    var days = [];
    for(var i = 0; i < 7; i++) days.push(ymdUtc(new Date(start + i * 86400000)));
    return days;
  }
  function dowOf(ymd){
    var dt = new Date(String(ymd || '') + 'T12:00:00+09:00');
    if(isNaN(dt.getTime())) return -1;
    return dt.getUTCDay();
  }
  function isWeekCafeDay(catId, ymd){
    var dow = dowOf(ymd);
    if(String(catId) === '3') return dow === 2;
    if(String(catId) === '5') return dow === 4;
    return false;
  }
  function inWeek(ymd, days){
    return !!(ymd && days.indexOf(ymd) >= 0);
  }
  function postRows(catId, drafts, contentOf, todayYmd){
    var days = weekDays(todayYmd);
    var rows = [];
    (drafts || []).forEach(function(draft){
      if(!draft || !draft.id) return;
      var cafe = null;
      try { cafe = contentOf(draft.id); } catch(e){ cafe = null; }
      if(cafe && !cafeUsable(cafe)) cafe = null;
      var ymd = /^\d{4}-\d{2}-\d{2}$/.test(String(draft.dateOverride || '')) ? draft.dateOverride : (cafe && cafe.postDate) || '';
      var thisWeek = inWeek(ymd, days);
      var cafeDay = thisWeek && isWeekCafeDay(catId, ymd);
      var openWork = cafe && !trim(cafe.postedUrl);
      if(!cafeDay && !openWork && !(cafe && thisWeek)) return;
      var status = cafeStatus(cafe || {});
      var missing = missingItems(cafe || {});
      rows.push({
        id: draft.id,
        catId: catId,
        topic: draft.topic || '(제목 없음)',
        date: ymd,
        status: status,
        missing: missing,
        missingCount: missing.length
      });
    });
    rows.sort(function(a, b){
      if(a.date !== b.date) return a.date < b.date ? -1 : 1;
      return String(a.topic).localeCompare(String(b.topic));
    });
    return rows;
  }
  function warningsHTML(warnings){
    if(!warnings || !warnings.length){
      return '<p class="cafe-warn-ok">자동 점검 경고 없음</p>';
    }
    return '<ul class="cafe-warn-list">' + warnings.map(function(row){
      return '<li data-cafe-warn="' + esc(row.code) + '">' + esc(row.message) + '</li>';
    }).join('') + '</ul>';
  }
  function courseCardHTML(catId, info, posts){
    info = info || defaultCourseInfo(catId);
    var fields = COURSE_FIELDS.map(function(pair){
      var placeholder = pair[2] ? ' placeholder="' + esc(pair[2]) + '"' : '';
      return '<label class="course-cafe-field"><span>' + esc(pair[1]) + '</span>' +
        '<input type="text" data-course-key="' + esc(pair[0]) + '" value="' + esc(info[pair[0]] || '') + '"' + placeholder + ' onchange="saveCourseInfoField_(' + catId + ',\'' + pair[0] + '\',this.value)"></label>';
    }).join('');
    var list = (posts || []).map(function(row){
      var when = row.date ? esc(row.date) + ' · ' : '';
      return '<button type="button" class="course-cafe-post" onclick="openDetail(\'' + jsAttr(row.id) + '\',' + catId + ',\'cafe\')">' +
        '<strong>' + when + esc(row.topic) + '</strong>' +
        '<em>' + esc(row.status.label) + ' · 빠짐 ' + row.missingCount + '</em></button>';
    }).join('');
    if(!list) list = '<p class="course-cafe-empty">이번 주 표시할 카페 글이 없습니다. 화 CMT·목 Re:Al 날짜 카드나, 카페 탭에 적은 글이 여기 모입니다.</p>';
    var cafeHome = info.eduCafe ? ('https://' + String(info.eduCafe).replace(/^https?:\/\//, '')) : '';
    return '<details class="course-cafe-card" data-cat="' + esc(catId) + '">' +
      '<summary>과정 정보 · 카페 발행</summary>' +
      '<p class="course-cafe-note">과정 정보 수정은 준규 님과 Ori만 합니다. 정가는 이 플래너 안에서만 쓰고, 공유 페이지에는 나가지 않습니다. 얼리버드 가격은 저장하지 않습니다.</p>' +
      '<div class="course-cafe-grid">' + fields + '</div>' +
      '<div class="course-cafe-actions">' +
        '<button type="button" class="course-cafe-btn" onclick="copyCourseInfoQuote_(' + catId + ')">과정 안내 인용구 복사</button>' +
        '<button type="button" class="course-cafe-btn" onclick="copyCourseInfoCompare_(' + catId + ')">04~06·12 대조용 복사</button>' +
      '</div>' +
      '<pre class="course-cafe-quote" id="course-cafe-quote-' + esc(catId) + '">' + esc(courseQuote(info)) + '</pre>' +
      '<div class="course-cafe-posts"><div class="course-cafe-h">이번 주 카페 글</div>' + list + '</div>' +
      '<div class="course-cafe-rules">' +
        '<div class="course-cafe-h">기준 · 규칙</div>' +
        '<p><a href="' + BENCHMARK_URL + '" target="_blank" rel="noopener">12/7 기준 글 (psjpt/897423)</a>' +
        (cafeHome ? ' · <a href="' + esc(cafeHome) + '" target="_blank" rel="noopener">교육 카페</a>' : '') +
        ' · <a href="https://cafe.naver.com/psjpt" target="_blank" rel="noopener">물작메</a></p>' +
        '<ul>' +
          '<li>물작메는 1~17번을 이전 게시본과 같게 두고, 04 일정·05 시간·06 장소·12 교육비만 확정값에 맞춥니다.</li>' +
          '<li>물작메 17~19번에는 링크를 넣지 않습니다. # ★ ■ ✔, 글자 크기·색 변경도 쓰지 않습니다.</li>' +
          '<li>같은 강의는 1주 1개. 화 CMT, 목 Re:Al. 카페용 포스터는 정가만, QR·URL·전화번호 없이.</li>' +
          '<li>2027-01부터 물작메 모집 공지는 매주 반복하지 않습니다. 격주(2주 1회) 또는 정보 글 1주 ↔ 모집 공지 1주로 교차합니다.</li>' +
          '<li>교육 카페(ksnim·koreaposture·ifc)에는 물작메의 링크·기호 제한을 적용하지 않습니다. 평소 글은 실전·연구 인사이트, 하단은 프로필 링크 한 줄입니다.</li>' +
          '<li>상세 모집·일정 블록은 개강 4~6주 전 집중 과정 1개(1월 Re:Al → 2월 CMT → 3월 IFC)에만 넣습니다.</li>' +
          '<li>2026-12-30 연말 사전 신청 마감 뒤 1월 카드부터 [2027 연말 사전 신청 혜택] 문구를 뺍니다.</li>' +
          '<li>검수이는 카드 문안이 아니라 카페 에디터 임시등록 화면을 12/7 기준 글과 나란히 봅니다. 박준규 님 OK 전에는 게시하지 않습니다.</li>' +
        '</ul>' +
      '</div></details>';
  }
  function kindLabel(kind){
    if(kind === 'poster') return '포스터';
    if(kind === 'reel') return '릴스';
    return '사진';
  }
  function cafeTabHTML(model){
    model = model || {};
    var cafe = normalizeCafe(model.cafe, model.catId);
    var info = model.courseInfo || defaultCourseInfo(model.catId);
    var warnings = validateCafe(cafe, info, model.catId, { postDate: cafe.postDate });
    var status = cafeStatus(cafe);
    var factsAt = cafe.checks.facts && cafe.checks.facts.at;
    var stale = !!(cafe.checks.facts && cafe.checks.facts.done && info.updatedAt && factsAt && String(info.updatedAt) > String(factsAt));
    var target = cafe.target === 'eduCafe' ? 'eduCafe' : 'muljakme';
    var checks = STEPS.map(function(step){
      var row = cafe.checks[step.key] || {};
      return '<li class="cafe-check-row">' +
        '<label><input type="checkbox" data-cafe-check="' + step.key + '"' + (row.done ? ' checked' : '') + ' onchange="onCafeCheckToggle_(\'' + step.key + '\', this.checked)"> ' +
        esc(step.line) + '</label>' +
        '<span class="cafe-check-owner">' + esc(step.owner) + '</span>' +
        '<input type="text" data-cafe-check-by="' + step.key + '" value="' + esc(row.by || '') + '" placeholder="표시한 사람" oninput="markSheetUserEdited_()">' +
        '<input type="text" data-cafe-check-note="' + step.key + '" value="' + esc(row.note || '') + '" placeholder="메모" oninput="markSheetUserEdited_()">' +
        '<time>' + esc(row.at ? String(row.at).slice(0, 16).replace('T', ' ') : '') + '</time>' +
      '</li>';
    }).join('');
    var media = cafe.media.map(function(row, i){
      return '<div class="cafe-media-row">' +
        '<span>' + row.order + '</span>' +
        '<select data-cafe-media-kind="' + i + '" onchange="markSheetUserEdited_();refreshCafeTabWarnings_()">' +
          ['poster', 'photo', 'reel'].map(function(kind){
            return '<option value="' + kind + '"' + (row.kind === kind ? ' selected' : '') + '>' + kindLabel(kind) + '</option>';
          }).join('') +
        '</select>' +
        '<input type="text" data-cafe-media-path="' + i + '" value="' + esc(row.path || '') + '" placeholder="파일 경로 또는 이름" oninput="markSheetUserEdited_();refreshCafeTabWarnings_()">' +
        '<input type="text" data-cafe-media-caption="' + i + '" value="' + esc(row.caption || '') + '" placeholder="설명" oninput="markSheetUserEdited_()">' +
      '</div>';
    }).join('');
    var cap = {};
    (cafe.captures || []).forEach(function(row){ cap[row.kind] = row; });
    function capField(kind, label){
      var row = cap[kind] || { path: '', note: '' };
      return '<label class="cafe-cap"><span>' + label + '</span>' +
        '<input type="text" id="cafe-cap-' + kind + '-path" value="' + esc(row.path || '') + '" placeholder="화면 주소 또는 파일 경로" oninput="markSheetUserEdited_()">' +
        '<input type="text" id="cafe-cap-' + kind + '-note" value="' + esc(row.note || '') + '" placeholder="메모" oninput="markSheetUserEdited_()"></label>';
    }
    var summary = courseQuote(info) || '과정 정보가 아직 비어 있습니다.';
    return '<div class="cafe-sheet" data-cat="' + esc(model.catId) + '">' +
      '<div class="cafe-status-row"><span class="cafe-status" id="cafe-status-badge" data-cafe-status="' + esc(status.id) + '">' + esc(status.label) + '</span>' +
      '<span class="cafe-status-note">카드 검수·예약 상태는 바꾸지 않습니다. 게시 버튼은 없습니다.</span></div>' +
      (stale ? '<p class="cafe-stale">확정값 변경됨, 다시 대조</p>' : '') +
      '<div class="cafe-target-row">' +
        '<label>대상 <select id="cafe-target" onchange="markSheetUserEdited_();refreshCafeTabWarnings_()">' +
          '<option value="muljakme"' + (target === 'muljakme' ? ' selected' : '') + '>물작메</option>' +
          '<option value="eduCafe"' + (target === 'eduCafe' ? ' selected' : '') + '>교육 카페</option>' +
        '</select></label>' +
        '<label>게시 예정일 <input type="date" id="cafe-post-date" value="' + esc(cafe.postDate || '') + '" onchange="markSheetUserEdited_()"></label>' +
      '</div>' +
      '<div class="cafe-course-sum"><div class="course-cafe-h">과정 정보</div><pre>' + esc(summary) + '</pre>' +
        '<button type="button" class="course-cafe-btn" onclick="copyCourseInfoQuote_(' + model.catId + ')">과정 안내 인용구 복사</button></div>' +
      '<label class="cafe-field"><span>제목</span><textarea id="sheet-cafe-title" rows="2" oninput="markSheetUserEdited_();refreshCafeTabWarnings_()">' + esc(cafe.title) + '</textarea></label>' +
      '<label class="cafe-field"><span>구성안</span><textarea id="sheet-cafe-outline" rows="3" oninput="markSheetUserEdited_()">' + esc(cafe.outline) + '</textarea></label>' +
      '<label class="cafe-field"><span>조사 메모</span><textarea id="sheet-cafe-research" rows="3" oninput="markSheetUserEdited_()">' + esc(cafe.researchNote) + '</textarea></label>' +
      '<div class="cafe-field"><div class="cafe-field-hd"><span>18번 본문</span>' +
        '<button type="button" onclick="fillCafeBody18Scaffold_()">18번 틀 넣기</button></div>' +
        '<p class="cafe-help">서식 표시: **굵게**, [구분선], [인용구 시작], [인용구 끝], [이미지 1], [영상 1]. 12/7 기준 글과 같은 표시입니다. 틀 넣기는 빈 순서만 넣고 문장을 만들지 않습니다.</p>' +
        '<textarea id="sheet-cafe-body18" rows="14" oninput="markSheetUserEdited_();refreshCafeTabWarnings_()">' + esc(cafe.body18) + '</textarea></div>' +
      '<label class="cafe-field"><span>19번 본문</span><textarea id="sheet-cafe-body19" rows="6" oninput="markSheetUserEdited_();refreshCafeTabWarnings_()">' + esc(cafe.body19) + '</textarea></label>' +
      '<div class="cafe-media"><div class="cafe-field-hd"><span>미디어 목록</span>' +
        '<button type="button" onclick="importCafeReelFile_()">릴스 파일명 가져오기</button></div>' +
        media + '</div>' +
      '<ol class="cafe-check-list">' + checks +
        '<li class="cafe-check-row cafe-owner-row"><label><input type="checkbox" id="cafe-owner-ok"' + (cafe.ownerOk.done ? ' checked' : '') + ' onchange="onCafeOwnerOkToggle_(this.checked)"> 박준규 최종 OK</label>' +
        '<span class="cafe-check-owner">박준규</span>' +
        '<input type="text" id="cafe-owner-note" value="' + esc(cafe.ownerOk.note || '') + '" placeholder="준규 님이 직접 남기는 메모" oninput="markSheetUserEdited_()">' +
        '<time>' + esc(cafe.ownerOk.at ? String(cafe.ownerOk.at).slice(0, 16).replace('T', ' ') : '') + '</time></li></ol>' +
      '<p class="cafe-help">박준규 최종 OK 는 준규 님이 그 글을 보고 직접 표시합니다. 자동으로 체크되지 않습니다.</p>' +
      '<div class="cafe-caps"><div class="course-cafe-h">임시등록 캡처</div>' + capField('pc', 'PC 화면') + capField('mobile', '모바일 화면') + '</div>' +
      '<div class="cafe-publish-meta">' +
        '<label>게시 링크 <input type="text" id="cafe-posted-url" value="' + esc(cafe.postedUrl || '') + '" placeholder="게시한 뒤 발행이가 적습니다" oninput="markSheetUserEdited_();refreshCafeTabWarnings_()"></label>' +
        '<label>게시 시각 <input type="text" id="cafe-posted-at" value="' + esc(cafe.postedAt || '') + '" placeholder="2026-12-17 09:00" oninput="markSheetUserEdited_()"></label>' +
      '</div>' +
      '<div class="cafe-warn" id="cafe-warn-slot"><div class="course-cafe-h">자동 점검</div>' + warningsHTML(warnings) + '</div>' +
      '<p class="cafe-bench">기준 글 <a href="' + BENCHMARK_URL + '" target="_blank" rel="noopener">cafe.naver.com/psjpt/897423</a></p>' +
    '</div>';
  }
  function opsProgressHTML(rows){
    var body = (rows || []).map(function(row){
      return '<button type="button" class="ops-cafe-progress-item" onclick="openDetail(\'' + jsAttr(row.id) + '\',' + row.catId + ',\'cafe\')">' +
        esc((row.date || '날짜 없음') + ' · ' + row.topic) + ' · ' + esc(row.status.label) + ' · 빠짐 ' + row.missingCount +
      '</button>';
    }).join('');
    if(!body) body = '<span class="ops-cafe-progress-empty">이번 주 물작메 화·목 글과 교육 카페 글이 아직 없습니다.</span>';
    return '<p class="ops-cafe-progress" data-cafe-progress="1"><strong>카페 발행 진행</strong> ' + body + '</p>';
  }

  return {
    EXPERT_CATS: EXPERT,
    STEPS: STEPS,
    BENCHMARK_URL: BENCHMARK_URL,
    COURSE_FIELDS: COURSE_FIELDS,
    isExpertCat: isExpertCat,
    defaultCourseInfo: defaultCourseInfo,
    courseInfoFor: courseInfoFor,
    emptyCafe: emptyCafe,
    normalizeCafe: normalizeCafe,
    body18Scaffold: body18Scaffold,
    courseQuote: courseQuote,
    courseCompare: courseCompare,
    validateCafe: validateCafe,
    cafeUsable: cafeUsable,
    cafeStatus: cafeStatus,
    missingItems: missingItems,
    weekDays: weekDays,
    isWeekCafeDay: isWeekCafeDay,
    postRows: postRows,
    warningsHTML: warningsHTML,
    courseCardHTML: courseCardHTML,
    cafeTabHTML: cafeTabHTML,
    opsProgressHTML: opsProgressHTML,
    posterCount: posterCount,
    photoCount: photoCount
  };
})();
if(typeof module !== 'undefined' && module.exports){
  module.exports = PlannerCafe;
}
