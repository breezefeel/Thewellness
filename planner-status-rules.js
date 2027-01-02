/* 현황 탭 · 블로그 꼬리말 · 메뉴 추천 — 화면과 테스트가 같이 쓰는 순수 함수 */
var PlannerStatusRules = (function(){
  var SUMMARY_KEYS = ['channel', 'branch', 'inquiries', 'bookings', 'trials', 'signups', 'cost', 'costPerLead', 'status'];
  var CHANNEL_KEYS = ['id', 'branch', 'status', 'posts', 'target', 'metrics', 'profileCheck', 'next'];
  var METRIC_KEYS = ['label', 'value', 'delta'];
  var NEXT_KEYS = ['text', 'owner', 'needsApproval'];
  var STATUSES = { good: 1, normal: 1, check: 1 };
  var BRANCHES = { yaksu: 1, jakjeon: 1, all: 1 };

  function numOrNull_(v){
    if(v == null || v === '') return null;
    if(typeof v === 'boolean') return null;
    if(typeof v === 'number' && isFinite(v)) return v;
    return null;
  }
  function strOrEmpty_(v){
    if(v == null) return '';
    if(typeof v !== 'string' && typeof v !== 'number') return '';
    return String(v);
  }
  function pickSummary_(row){
    var out = {
      channel: strOrEmpty_(row && row.channel),
      branch: BRANCHES[row && row.branch] ? row.branch : '',
      inquiries: numOrNull_(row && row.inquiries),
      bookings: numOrNull_(row && row.bookings),
      trials: numOrNull_(row && row.trials),
      signups: numOrNull_(row && row.signups),
      cost: numOrNull_(row && row.cost),
      costPerLead: numOrNull_(row && row.costPerLead),
      status: STATUSES[row && row.status] ? row.status : ''
    };
    return out;
  }
  function pickNext_(row){
    return {
      text: strOrEmpty_(row && row.text),
      owner: strOrEmpty_(row && row.owner),
      needsApproval: !!(row && row.needsApproval)
    };
  }
  function pickChannel_(row){
    var metrics = Array.isArray(row && row.metrics) ? row.metrics.map(function(m){
      return {
        label: strOrEmpty_(m && m.label),
        value: numOrNull_(m && m.value),
        delta: numOrNull_(m && m.delta)
      };
    }).slice(0, 8) : [];
    var next = Array.isArray(row && row.next) ? row.next.map(pickNext_).filter(function(n){ return n.text; }).slice(0, 3) : [];
    return {
      id: strOrEmpty_(row && row.id),
      branch: BRANCHES[row && row.branch] ? row.branch : '',
      status: STATUSES[row && row.status] ? row.status : '',
      posts: numOrNull_(row && row.posts),
      target: numOrNull_(row && row.target),
      metrics: metrics,
      profileCheck: !!(row && row.profileCheck),
      next: next
    };
  }
  /** kind가 맞을 때만 허용 키만 남긴다. 알 수 없는 키·개인정보 칸은 저장하지 않는다. */
  function validateMeasure(raw){
    if(!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: '형식이 아닙니다.' };
    if(raw.kind !== 'realmovement-measure') return { ok: false, error: '측정 파일만 불러올 수 있습니다.' };
    var week = strOrEmpty_(raw.week);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(week)) return { ok: false, error: '주 날짜를 확인해 주세요.' };
    var summary = Array.isArray(raw.summary) ? raw.summary.map(pickSummary_).filter(function(r){ return r.channel; }) : [];
    var channels = Array.isArray(raw.channels) ? raw.channels.map(pickChannel_).filter(function(r){ return r.id; }) : [];
    var geoRaw = raw.geo && typeof raw.geo === 'object' ? raw.geo : {};
    var data = {
      kind: 'realmovement-measure',
      week: week,
      generatedAt: strOrEmpty_(raw.generatedAt),
      summary: summary,
      channels: channels,
      geo: {
        asked: numOrNull_(geoRaw.asked),
        mentioned: numOrNull_(geoRaw.mentioned),
        wrong: numOrNull_(geoRaw.wrong)
      }
    };
    return { ok: true, week: week, data: data };
  }
  function visibleWeeks(weeks, limit){
    var list = (weeks || []).filter(function(w){ return /^\d{4}-\d{2}-\d{2}$/.test(String(w || '')); });
    list.sort();
    list.reverse();
    return list.slice(0, limit == null ? 8 : limit);
  }
  function sumNullable_(rows, key){
    var any = false;
    var sum = 0;
    (rows || []).forEach(function(row){
      if(!row || row[key] == null) return;
      any = true;
      sum += row[key];
    });
    return any ? sum : null;
  }
  function worstStatus_(rows){
    var rank = { good: 1, normal: 2, check: 3 };
    var worst = '';
    (rows || []).forEach(function(row){
      var s = row && row.status;
      if(rank[s] > (rank[worst] || 0)) worst = s;
    });
    return worst;
  }
  function aggregateSummary(rows){
    var out = {
      inquiries: sumNullable_(rows, 'inquiries'),
      bookings: sumNullable_(rows, 'bookings'),
      trials: sumNullable_(rows, 'trials'),
      signups: sumNullable_(rows, 'signups'),
      cost: sumNullable_(rows, 'cost'),
      status: worstStatus_(rows)
    };
    if(out.inquiries === 0) out.costPerLead = null;
    else if(out.cost != null && out.inquiries) out.costPerLead = Math.round(out.cost / out.inquiries);
    else out.costPerLead = null;
    return out;
  }
  function leadCostText(row){
    if(!row) return '';
    if(row.inquiries === 0) return '—';
    if(row.costPerLead == null) return '';
    return String(row.costPerLead);
  }
  function signupCostText(row){
    if(!row) return '';
    if(row.signups === 0) return '—';
    if(row.cost == null || row.signups == null) return '';
    return String(Math.round(row.cost / row.signups));
  }
  function blankNum_(v){
    return v == null ? '' : String(v);
  }
  function bothBookingLines_(yaksu, incheon){
    return ['👇리얼무브먼트 약수점', yaksu, '', '👇리얼무브먼트 인천점', incheon];
  }
  /**
   * 리얼무브먼트(1)는 약수·인천 링크를 함께. 리얼페이스(2)는 인천.
   * 도수(0)는 예약 꼬리말을 붙이지 않는다. includeManual 을 켠 경우에만 예전 두 링크.
   */
  function pickBlogBookingFooter(catId, branchLabel, urls, opts){
    urls = urls || {};
    opts = opts || {};
    var id = Number(catId);
    var yaksu = String(urls.yaksu || '');
    var incheon = String(urls.incheon || '');
    if(id === 2){
      return { kind: 'incheon', lines: ['👇리얼무브먼트 인천점', incheon].filter(Boolean), hint: '' };
    }
    if(id === 1){
      return { kind: 'both', lines: bothBookingLines_(yaksu, incheon), hint: '' };
    }
    if(id === 0 && opts.includeManual === true){
      return { kind: 'both', lines: bothBookingLines_(yaksu, incheon), hint: '' };
    }
    return { kind: 'none', lines: [], hint: '' };
  }
  function hasSpine_(text){
    var t = String(text || '');
    if(/허리|척추|거북목|일자목|뒷목|목덜미/.test(t)) return true;
    if(/(^|[^가-힣])목|목이|목과|목은|목을|목에|목의/.test(t)) return true;
    if(/등이|등과|등은|등을|등에|등쪽|등허리/.test(t)) return true;
    return false;
  }
  function hasLimb_(text){
    return /어깨|손목|팔꿈치|골반|무릎|발목|다리|팔/.test(String(text || ''));
  }
  function suggestBlogMenu(catId, title, topic, map){
    map = map || {};
    var note = map.pendingNote || '(메뉴 변경 승인 전: 현재 메뉴 사용)';
    var id = Number(catId);
    var byCat = map.byCat || {};
    var movement = map.movement || {};
    if(byCat[id] && id !== 1){
      return { menu: byCat[id], unsure: false, note: note };
    }
    if(id !== 1) return null;
    var text = String(title || '') + '\n' + String(topic || '');
    var spine = hasSpine_(text);
    var limb = hasLimb_(text);
    if(spine && limb) return { menu: movement.posture || '', unsure: true, note: note };
    if(spine) return { menu: movement.spine || '', unsure: false, note: note };
    if(limb) return { menu: movement.limb || '', unsure: false, note: note };
    return { menu: movement.posture || '', unsure: false, note: note };
  }
  function opsUiSyncKeys(action){
    if(action === 'promo-tab' || action === 'fold' || action === 'measure-range' || action === 'channel-open') return [];
    return null;
  }
  var LIGHT_LIMITS = { fresh: 7, warn: 14, stale: 21 };
  var CHECKLISTS = {
    sns: [
      { id: 'photo', label: '프로필 사진' },
      { id: 'bio', label: '소개' },
      { id: 'link', label: '링크' },
      { id: 'pin', label: '고정 글·하이라이트' },
      { id: 'post', label: '이번 주 게시' },
      { id: 'reply', label: '댓글·DM 응대' },
      { id: 'intake', label: '외부 링크·온라인 문진 유입 확인' },
      { id: 'reserveLive', label: '예약 게시가 실제로 올라갔는지 확인' }
    ],
    news: [
      { id: 'photo', label: '프로필 사진' },
      { id: 'bio', label: '소개' },
      { id: 'image', label: '소식 이미지' },
      { id: 'post', label: '이번 주 소식' },
      { id: 'review', label: '리뷰 확인' },
      { id: 'intake', label: '외부 링크·온라인 문진 유입 확인' },
      { id: 'reserveLive', label: '예약 게시가 실제로 올라갔는지 확인' }
    ],
    community: [
      { id: 'draft', label: '이번 주 문안' },
      { id: 'reply', label: '댓글 응대' },
      { id: 'pin', label: '고정 안내' },
      { id: 'intake', label: '외부 링크·온라인 문진 유입 확인' },
      { id: 'reserveLive', label: '예약 게시가 실제로 올라갔는지 확인' }
    ],
    ads: [
      { id: 'on', label: '캠페인 상태' },
      { id: 'asset', label: '소재' },
      { id: 'budget', label: '예산' }
    ],
    youtube: [
      { id: 'photo', label: '프로필 사진' },
      { id: 'bio', label: '소개' },
      { id: 'link', label: '링크' },
      { id: 'pin', label: '고정 글·하이라이트' },
      { id: 'post', label: '이번 주 게시' },
      { id: 'reply', label: '댓글·DM 응대' },
      { id: 'intake', label: '외부 링크·온라인 문진 유입 확인' },
      { id: 'reserveLive', label: '예약 게시가 실제로 올라갔는지 확인' },
      { id: 'edu-video', label: '전문가 과정 소개 영상' },
      { id: 'playlist', label: '재생목록' }
    ],
    edu: [
      { id: 'join', label: '가입·등업 상태' },
      { id: 'rules', label: '게시판 규정 재확인' },
      { id: 'post', label: '최근 올린 홍보글' },
      { id: 'inbound', label: '문의 유입 확인' }
    ]
  };
  var TASK_ACTION = {
    'no-check': '주간 점검을 완료로 남기기',
    'check-stale': '주간 점검을 다시 하기',
    'check-due': '점검 예정일을 확인하기',
    'no-post': '이번 주 글을 예약하거나 올리기',
    target: '이번 주 게시 수를 채우기',
    schedule: '예약된 글을 확인하기',
    profile: '프로필·소개를 맞추기',
    copy: '문안을 복사해 직접 올리기',
    account: '계정 상태를 확인하기',
    'report-old': '광고 보고서를 다시 받기',
    watch: '채널 상태를 확인하기',
    unset: '채널 기준을 처음 정하기',
    prep: '목표와 문구 정책을 정하기'
  };
  function ymdAdd_(ymd, days){
    var m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(!m) return '';
    var dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    dt.setDate(dt.getDate() + days);
    var p = function(n){ return String(n).padStart(2, '0'); };
    return dt.getFullYear() + '-' + p(dt.getMonth() + 1) + '-' + p(dt.getDate());
  }
  function ymdMs_(y, m, d){
    var dt = new Date(y, m - 1, d, 12, 0, 0, 0);
    if(dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return NaN;
    return dt.getTime();
  }
  function inferMdMs_(month, day, nowMs){
    if(month < 1 || month > 12 || day < 1 || day > 31) return NaN;
    var year = new Date(nowMs).getFullYear();
    var at = ymdMs_(year, month, day);
    if(isNaN(at)) return NaN;
    if(at > nowMs + 2 * 86400000) at = ymdMs_(year - 1, month, day);
    return at;
  }
  /** ISO 시각 또는 YYYY-MM-DD. 시간대 없는 날짜는 이 기기의 정오로 읽는다. */
  function parsePublishMs_(value, nowMs){
    if(value == null || value === '') return NaN;
    if(typeof value === 'number') return isFinite(value) ? value : NaN;
    var s = String(value).trim();
    if(!s || s === 'true' || s === 'false') return NaN;
    var ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/);
    if(ymd) return ymdMs_(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));
    var dotted = s.match(/^(\d{4})[./](\d{1,2})[./](\d{1,2})(?:$|[T\s])/);
    if(dotted) return ymdMs_(Number(dotted[1]), Number(dotted[2]), Number(dotted[3]));
    var t = Date.parse(s);
    return isNaN(t) ? NaN : t;
  }
  /** lastPublishedAt 이 없을 때 메모 안의 날짜. 예: 최신 12/11, 2026-12-11, 12월 11일 */
  function memoPublishMs_(memo, nowMs){
    var text = String(memo || '');
    var best = NaN;
    function take(ms){
      if(typeof ms !== 'number' || isNaN(ms)) return;
      if(ms > nowMs + 2 * 86400000) return;
      if(isNaN(best) || ms > best) best = ms;
    }
    var m;
    var reFull = /(\d{4})[-./](\d{1,2})[-./](\d{1,2})/g;
    while((m = reFull.exec(text))) take(ymdMs_(Number(m[1]), Number(m[2]), Number(m[3])));
    var reKo = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/g;
    while((m = reKo.exec(text))) take(inferMdMs_(Number(m[1]), Number(m[2]), nowMs));
    var reHint = /(?:최신|최근|게시|발행|업데이트|확인)\s*(\d{1,2})\s*[/.]\s*(\d{1,2})(?!\d)/g;
    while((m = reHint.exec(text))) take(inferMdMs_(Number(m[1]), Number(m[2]), nowMs));
    var reBare = /(?:^|[^\d./])(\d{1,2})\s*\/\s*(\d{1,2})(?!\d)/g;
    while((m = reBare.exec(text))) take(inferMdMs_(Number(m[1]), Number(m[2]), nowMs));
    return best;
  }
  function countOrNull_(v){
    if(v == null || v === '' || typeof v === 'boolean') return null;
    var n = typeof v === 'number' ? v : Number(String(v).trim());
    if(!isFinite(n) || n < 0) return null;
    return Math.round(n);
  }
  /**
   * 채널의 최근 게시일과 7일 건수.
   * 노트 lastPublishedAt(없으면 메모 날짜), recent7dCount, RSS·집계(stat), 플래너 게시/예약 시각 중 가장 늦은 날과 유효한 건수를 고른다.
   */
  function resolveChannelPublish(spec){
    spec = spec || {};
    var now = typeof spec.now === 'number' && isFinite(spec.now) ? spec.now : Date.now();
    var windowMs = 7 * 86400000;
    var posts = [];
    function add(ms, key){
      if(typeof ms !== 'number' || isNaN(ms)) return;
      if(ms > now + 86400000) return;
      posts.push({ ms: ms, key: key || String(ms) });
    }
    var direct = parsePublishMs_(spec.lastPublishedAt, now);
    if(!isNaN(direct)) add(direct, 'note');
    else add(memoPublishMs_(spec.memo, now), 'memo');
    var statMs = typeof spec.statLast === 'number' ? spec.statLast : parsePublishMs_(spec.statLast, now);
    add(statMs, 'stat');
    (spec.posts || []).forEach(function(p, i){
      if(p == null) return;
      if(typeof p === 'number') add(p, 'p' + i);
      else add(parsePublishMs_(p.ms != null ? p.ms : p.at, now), p.key || ('p' + i));
    });
    var seen = {};
    var last = NaN;
    var n7 = 0;
    posts.forEach(function(p){
      if(seen[p.key]) return;
      seen[p.key] = true;
      if(isNaN(last) || p.ms > last) last = p.ms;
      if(p.ms <= now + 86400000 && now - p.ms < windowMs) n7 += 1;
    });
    var explicit = countOrNull_(spec.recent7dCount);
    var statN7 = countOrNull_(spec.statN7);
    if(explicit != null) n7 = Math.max(n7, explicit);
    if(statN7 != null) n7 = Math.max(n7, statN7);
    if(!isNaN(last) && now - last < windowMs && n7 < 1) n7 = 1;
    return { lastMs: isNaN(last) ? null : last, n7: n7, hasPublish: !isNaN(last) || n7 > 0 };
  }
  var PUBLISH_SOURCE_RANK_ = { note: 4, auto: 3, reserve: 2, manual: 1 };
  function publishDayKey_(ms){
    var d = new Date(ms);
    if(isNaN(d.getTime())) return '';
    var p = function(n){ return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  /**
   * 최근 게시일·7일·30일. 출처별 건수의 최댓값과 가장 늦은 날을 고른다.
   * 오늘보다 늦은 시각은 예약으로만 보고 게시 건수에 넣지 않는다.
   * dateSource·countSource: auto 자동 · note 점검 기록 · reserve 예약 · manual 수동(발행완료·직접 입력)
   */
  function mergePublishSources(spec){
    spec = spec || {};
    var now = typeof spec.now === 'number' && isFinite(spec.now) ? spec.now : Date.now();
    var today = publishDayKey_(now);
    function listOf(name){
      var raw = spec[name];
      return Array.isArray(raw) ? raw : [];
    }
    function takeMs(value){
      if(typeof value === 'number') return isFinite(value) ? value : NaN;
      return parsePublishMs_(value, now);
    }
    function countPast(list, windowMs){
      var n = 0;
      var seen = {};
      list.forEach(function(value, i){
        var ms = takeMs(value && value.ms != null ? value.ms : (value && value.at != null ? value.at : value));
        if(typeof ms !== 'number' || isNaN(ms)) return;
        var day = publishDayKey_(ms);
        if(!day || (today && day > today)) return;
        if(windowMs && now - ms >= windowMs) return;
        var key = day + ':' + i;
        if(seen[key]) return;
        seen[key] = true;
        n += 1;
      });
      return n;
    }
    function latest(list){
      var best = NaN;
      list.forEach(function(value){
        var ms = takeMs(value && value.ms != null ? value.ms : (value && value.at != null ? value.at : value));
        if(typeof ms !== 'number' || isNaN(ms)) return;
        var day = publishDayKey_(ms);
        if(!day || (today && day > today)) return;
        if(isNaN(best) || ms > best) best = ms;
      });
      return best;
    }
    var noteDate = parsePublishMs_(spec.lastPublishedAt, now);
    var noteFromMemo = false;
    if(isNaN(noteDate)){
      noteDate = memoPublishMs_(spec.memo, now);
      noteFromMemo = !isNaN(noteDate);
    }
    if(!isNaN(noteDate)){
      var noteDay = publishDayKey_(noteDate);
      if(noteDay && today && noteDay > today) noteDate = NaN;
    }
    var buckets = {
      auto: listOf('autoPosts'),
      reserve: listOf('reservePosts'),
      manual: listOf('manualPosts')
    };
    var last = NaN;
    var dateSource = '';
    ['note', 'auto', 'reserve', 'manual'].forEach(function(source){
      var ms = source === 'note' ? noteDate : latest(buckets[source]);
      if(typeof ms !== 'number' || isNaN(ms)) return;
      var rank = PUBLISH_SOURCE_RANK_[source] || 0;
      var cur = PUBLISH_SOURCE_RANK_[dateSource] || 0;
      if(isNaN(last) || ms > last || (ms === last && rank > cur)){
        last = ms;
        dateSource = source;
      }
    });
    var window7 = 7 * 86400000;
    var window30 = 30 * 86400000;
    var counts7 = {
      auto: countPast(buckets.auto, window7),
      reserve: countPast(buckets.reserve, window7),
      manual: countPast(buckets.manual, window7),
      note: 0
    };
    var counts30 = {
      auto: countPast(buckets.auto, window30),
      reserve: countPast(buckets.reserve, window30),
      manual: countPast(buckets.manual, window30),
      note: 0
    };
    var explicit = countOrNull_(spec.recent7dCount);
    if(explicit != null) counts7.note = explicit;
    else if(!isNaN(noteDate) && now - noteDate < window7) counts7.note = 1;
    if(!isNaN(noteDate) && now - noteDate < window30){
      counts30.note = Math.max(counts7.note, 1);
    }
    var autoN7 = countOrNull_(spec.autoN7);
    if(autoN7 != null && autoN7 > counts7.auto) counts7.auto = autoN7;
    var n7 = 0;
    var n30 = 0;
    var countSource = '';
    var count30Source = '';
    ['note', 'auto', 'reserve', 'manual'].forEach(function(source){
      if(counts7[source] > n7){
        n7 = counts7[source];
        countSource = source;
      }
      if(counts30[source] > n30){
        n30 = counts30[source];
        count30Source = source;
      }
    });
    if(!isNaN(last) && now - last < window7 && n7 < 1){
      n7 = 1;
      if(!countSource) countSource = dateSource;
    }
    return {
      lastMs: isNaN(last) ? null : last,
      n7: n7,
      n30: n30,
      dateSource: dateSource,
      countSource: n7 ? countSource : '',
      count30Source: n30 ? count30Source : '',
      hasPublish: !isNaN(last) || n7 > 0,
      noteFromMemo: noteFromMemo && dateSource === 'note'
    };
  }
  /** 약수 오픈 초기 항목. 2026-11-03 이후 체크가 없으면 현황 운영 화면에서 뺀다. 광고 운영 항목은 대상이 아니다. */
  function yaksuOpenChecklistStale(itemId, checkedAt){
    var ids = { 'ops-y-7': 1, 'ops-y-6': 1, 'ops-y-21': 1, 'ops-y-24': 1, 'ops-y-17': 1, 'ops-y-20': 1, 'ops-y-22': 1 };
    if(!ids[String(itemId || '')]) return false;
    var stamp = String(checkedAt || '').slice(0, 10);
    if(/^\d{4}-\d{2}-\d{2}$/.test(stamp) && stamp >= '2026-11-03') return false;
    return true;
  }
  function hasPublishSignal_(input, limits){
    if((input.n7 || 0) > 0) return true;
    if((input.scheduled || 0) > 0) return true;
    if(input.lastPostDays != null && input.lastPostDays <= limits.stale) return true;
    if(input.manualDoneDays != null && input.manualDoneDays <= limits.warn) return true;
    return false;
  }
  function unverifiedLight_(){
    return { color: 'idle', reason: '미확인', reasonId: 'unverified', priority: '' };
  }
  function channelLight(input, limits){
    input = input || {};
    limits = limits || LIGHT_LIMITS;
    if(input.enabled === false){
      return { color: 'prep', reason: '준비 중', reasonId: 'prep', priority: 'next' };
    }
    if(input.manualDoneDays != null && input.manualDoneDays <= limits.warn && !input.accountProblem){
      return { color: 'green', reason: '발행 완료', reasonId: 'manual-done', priority: '' };
    }
    var hasRecord = !!(input.hasAnyRecord || input.checkedAt || input.n7 || input.lastPostDays != null || input.manualDoneDays != null);
    if(!input.established && !hasRecord){
      if(input.checkMethod === 'manual') return unverifiedLight_();
      return { color: 'unset', reason: '미설정', reasonId: 'unset', priority: 'next' };
    }
    if(input.kind === 'ads'){
      if(!input.hasAnyRecord){
        if(input.checkMethod === 'manual') return unverifiedLight_();
        return { color: 'unset', reason: '미설정', reasonId: 'unset', priority: 'next' };
      }
      if(input.accountProblem) return { color: 'red', reason: '계정 확인 필요', reasonId: 'account', priority: 'today' };
      var age = input.reportAge;
      if(age == null || age > limits.stale) return { color: 'red', reason: '보고서가 오래됨', reasonId: 'report-old', priority: 'today' };
      if(age > limits.fresh) return { color: 'yellow', reason: '보고서 갱신 필요', reasonId: 'report-old', priority: 'week' };
      return { color: 'green', reason: '운영 중', reasonId: 'ok', priority: '' };
    }
    var checkAge = input.checkedAt ? input.checkAgeDays : null;
    var target = input.perWeek >= 1 ? Math.round(input.perWeek) : 0;
    var n7 = input.n7 || 0;
    var scheduled = input.scheduled || 0;
    var postsOk = !target || n7 >= target || (n7 + scheduled) >= target;
    var noWork = !input.profileIssue && !input.copyWaiting && !input.accountProblem;
    if(input.accountProblem) return { color: 'red', reason: '계정 확인 필요', reasonId: 'account', priority: 'today' };
    if(checkAge == null && !hasPublishSignal_(input, limits)){
      if(input.checkMethod === 'manual') return unverifiedLight_();
      return { color: 'red', reason: '점검 기록 없음', reasonId: 'no-check', priority: 'today' };
    }
    if(checkAge > limits.stale) return { color: 'red', reason: '점검 ' + checkAge + '일 경과', reasonId: 'check-stale', priority: 'today' };
    if(target > 0 && n7 === 0 && scheduled === 0) return { color: 'red', reason: '이번 주 게시 0, 예약 없음', reasonId: 'no-post', priority: 'today' };
    if(input.profileIssue) return { color: 'yellow', reason: input.profileReason || '프로필 점검 필요', reasonId: 'profile', priority: 'week' };
    if(input.copyWaiting) return { color: 'yellow', reason: '직접 올릴 문안 대기', reasonId: 'copy', priority: 'week' };
    if(!postsOk && scheduled > 0) return { color: 'yellow', reason: '이번 주 목표 미달, 예약 있음', reasonId: 'schedule', priority: 'week' };
    if(!postsOk) return { color: 'yellow', reason: '이번 주 목표 미달', reasonId: 'target', priority: 'week' };
    if(checkAge > limits.warn) return { color: 'yellow', reason: '점검 ' + checkAge + '일 경과', reasonId: 'check-due', priority: 'week' };
    if(checkAge <= limits.warn && postsOk && noWork) return { color: 'green', reason: '이번 주 흐름이 맞음', reasonId: 'ok', priority: '' };
    return { color: 'yellow', reason: '확인이 필요함', reasonId: 'watch', priority: 'week' };
  }
  function channelTask(row, today){
    var light = row && row.light;
    if(!light || !light.priority) return null;
    var due = light.priority === 'today' ? today : (light.priority === 'week' ? ymdAdd_(today, 7) : ymdAdd_(today, 14));
    return {
      id: row.id + ':' + light.reasonId,
      channelId: row.id,
      label: row.label,
      priority: light.priority,
      action: TASK_ACTION[light.reasonId] || light.reason,
      owner: row.owner || '',
      dueDate: due,
      evidence: light.reason
    };
  }
  /** 월요일 시작 주. YYYY-MM-DD 는 이 기기의 날짜로, 시각 문자열은 로컬 달력으로 읽는다. */
  function weekKeyOf(value){
    var ms = NaN;
    if(typeof value === 'number') ms = value;
    else if(value instanceof Date) ms = value.getTime();
    else {
      var s = String(value || '');
      var ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if(ymd) ms = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0, 0).getTime();
      else ms = Date.parse(s);
    }
    if(typeof ms !== 'number' || !isFinite(ms)) return '';
    var d = new Date(ms);
    var monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7), 12, 0, 0, 0);
    var p = function(n){ return (n < 10 ? '0' : '') + n; };
    return monday.getFullYear() + '-' + p(monday.getMonth() + 1) + '-' + p(monday.getDate());
  }
  /**
   * 이번 주 수치와 직전 주 수치. current 가 비어 있으면 null.
   * previous 가 없으면 trend 는 none, label 은 직전 주 기록 없음.
   */
  function weekMetricTrend(current, previous){
    if(current == null || current === '') return null;
    var cur = typeof current === 'number' ? current : Number(String(current).trim());
    if(!isFinite(cur)) return null;
    var prev = null;
    if(previous != null && previous !== ''){
      prev = typeof previous === 'number' ? previous : Number(String(previous).trim());
      if(!isFinite(prev)) prev = null;
    }
    if(prev == null) return { current: cur, previous: null, delta: null, trend: 'none', label: '직전 주 기록 없음' };
    var delta = cur - prev;
    var trend = delta > 0 ? 'up' : (delta < 0 ? 'down' : 'flat');
    var label = delta > 0 ? '상승' : (delta < 0 ? '하락' : '유지');
    return { current: cur, previous: prev, delta: delta, trend: trend, label: label };
  }
  function formatWeekMetricTrend(name, cmp){
    if(!cmp) return '';
    if(cmp.previous == null) return name + ' ' + cmp.current + ' (직전 주 기록 없음)';
    var sign = cmp.delta > 0 ? '+' : '';
    return name + ' ' + cmp.current + ' (직전 주 ' + cmp.previous + ', ' + sign + cmp.delta + ', ' + cmp.label + ')';
  }
  function roundMetric_(n){
    if(typeof n !== 'number' || !isFinite(n)) return null;
    return Math.round(n * 10) / 10;
  }
  /**
   * 최근 7일 수치와 직전 4주 주평균.
   * priorValues 에 숫자 4개가 없으면 기준선 부족.
   */
  function weekMetricBaseline(current, priorValues){
    if(current == null || current === '') return null;
    var cur = typeof current === 'number' ? current : Number(String(current).trim());
    if(!isFinite(cur)) return null;
    var vals = [];
    (priorValues || []).forEach(function(v){
      if(v == null || v === '') return;
      var n = typeof v === 'number' ? v : Number(String(v).trim());
      if(isFinite(n)) vals.push(n);
    });
    if(vals.length < 4){
      return { current: cur, average: null, delta: null, trend: 'insufficient', label: '기준선 부족', weeks: vals.length };
    }
    var use = vals.slice(0, 4);
    var sum = 0;
    use.forEach(function(n){ sum += n; });
    var avg = roundMetric_(sum / 4);
    var delta = roundMetric_(cur - avg);
    var trend = delta > 0 ? 'up' : (delta < 0 ? 'down' : 'flat');
    var label = delta > 0 ? '상승' : (delta < 0 ? '하락' : '유지');
    return { current: cur, average: avg, delta: delta, trend: trend, label: label, weeks: 4 };
  }
  function formatWeekMetricBaseline(name, cmp){
    if(!cmp) return '';
    if(cmp.average == null) return name + ' ' + cmp.current + ' (기준선 부족)';
    var sign = cmp.delta > 0 ? '+' : '';
    return name + ' ' + cmp.current + ' (4주 평균 ' + cmp.average + ', ' + sign + cmp.delta + ', ' + cmp.label + ')';
  }
  /** 결과 확인일이 지났고 결과가 비어 있으면 true. 확인일 당일은 아직 지나지 않은 것으로 본다. */
  function decisionResultOverdue(decision, todayYmd){
    if(!decision || typeof decision !== 'object') return false;
    var due = String(decision.resultDue || '').slice(0, 10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(due)) return false;
    var today = String(todayYmd || '').slice(0, 10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(today)) return false;
    if(due >= today) return false;
    return !String(decision.result || '').replace(/^\s+|\s+$/g, '');
  }
  /** 마지막 프로필 점검이 없거나 limitDays(기본 30)일을 넘으면 true. */
  function profileCheckOverdue(checkedAt, nowMs, limitDays){
    var limit = limitDays == null ? 30 : limitDays;
    if(checkedAt == null || checkedAt === '') return true;
    return checkPastLimit(checkedAt, nowMs, limit);
  }
  /** 확인 시각이 limitDays(기본 7)일을 넘었으면 true. 날짜가 없으면 false. */
  function checkPastLimit(checkedAt, nowMs, limitDays){
    if(checkedAt == null || checkedAt === '') return false;
    var limit = limitDays == null ? 7 : limitDays;
    var ms;
    if(typeof checkedAt === 'number') ms = checkedAt;
    else {
      var s = String(checkedAt);
      var ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      ms = ymd ? new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0, 0).getTime() : Date.parse(s);
    }
    if(typeof ms !== 'number' || !isFinite(ms)) return false;
    var now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    return (now - ms) > limit * 86400000;
  }
  function noteLightChange(care, color, nowIso){
    care = care && typeof care === 'object' ? care : {};
    var log = Array.isArray(care.lightLog) ? care.lightLog.slice() : [];
    var last = log.length ? log[log.length - 1] : null;
    if(!last || last.color !== color) log.push({ at: nowIso, color: color });
    if(log.length > 12) log = log.slice(-12);
    care.lightLog = log;
    return care;
  }

  return {
    SUMMARY_KEYS: SUMMARY_KEYS,
    CHANNEL_KEYS: CHANNEL_KEYS,
    METRIC_KEYS: METRIC_KEYS,
    NEXT_KEYS: NEXT_KEYS,
    validateMeasure: validateMeasure,
    visibleWeeks: visibleWeeks,
    aggregateSummary: aggregateSummary,
    leadCostText: leadCostText,
    signupCostText: signupCostText,
    blankNum: blankNum_,
    pickBlogBookingFooter: pickBlogBookingFooter,
    suggestBlogMenu: suggestBlogMenu,
    opsUiSyncKeys: opsUiSyncKeys,
    LIGHT_LIMITS: LIGHT_LIMITS,
    CHECKLISTS: CHECKLISTS,
    channelLight: channelLight,
    channelTask: channelTask,
    noteLightChange: noteLightChange,
    ymdAdd: ymdAdd_,
    resolveChannelPublish: resolveChannelPublish,
    mergePublishSources: mergePublishSources,
    yaksuOpenChecklistStale: yaksuOpenChecklistStale,
    weekKeyOf: weekKeyOf,
    weekMetricTrend: weekMetricTrend,
    formatWeekMetricTrend: formatWeekMetricTrend,
    weekMetricBaseline: weekMetricBaseline,
    formatWeekMetricBaseline: formatWeekMetricBaseline,
    decisionResultOverdue: decisionResultOverdue,
    profileCheckOverdue: profileCheckOverdue,
    checkPastLimit: checkPastLimit
  };
})();
if(typeof module !== 'undefined' && module.exports){
  module.exports = PlannerStatusRules;
}
