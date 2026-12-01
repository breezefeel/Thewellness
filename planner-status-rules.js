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
  /**
   * 리얼무브먼트(1)는 라벨 하나. 리얼페이스(2)는 인천.
   * 도수(0)는 includeManual 이 true 일 때만 예전처럼 두 링크(별도 커밋에서 끈다).
   */
  function pickBlogBookingFooter(catId, branchLabel, urls, opts){
    urls = urls || {};
    opts = opts || {};
    var id = Number(catId);
    var yaksu = String(urls.yaksu || '');
    var incheon = String(urls.incheon || '');
    var label = String(branchLabel || '').trim();
    if(id === 2){
      return { kind: 'incheon', lines: ['👇리얼무브먼트 인천점', incheon].filter(Boolean), hint: '' };
    }
    if(id === 1){
      if(label === '약수') return { kind: 'yaksu', lines: ['👇리얼무브먼트 약수점', yaksu].filter(Boolean), hint: '' };
      if(label === '인천') return { kind: 'incheon', lines: ['👇리얼무브먼트 인천점', incheon].filter(Boolean), hint: '' };
      return { kind: 'need-label', lines: [], hint: '지점 라벨을 고르세요' };
    }
    if(id === 0 && opts.includeManual !== false){
      return {
        kind: 'both',
        lines: ['👇리얼무브먼트 약수점', yaksu, '', '👇리얼무브먼트 인천점', incheon],
        hint: ''
      };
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
    if(action === 'promo-tab' || action === 'fold' || action === 'measure-range') return [];
    return null;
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
    opsUiSyncKeys: opsUiSyncKeys
  };
})();
if(typeof module !== 'undefined' && module.exports){
  module.exports = PlannerStatusRules;
}
