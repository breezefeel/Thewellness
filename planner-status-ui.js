/* 현황 탭 접이식 섹션. 열기·탭 전환은 이 기기 localStorage 만 바꾼다. */
var OPS_STATUS_UI_KEY_ = 'ht_ops_status_ui_v1';
var OPS_MEASURE_LABELS_ = {
  ig_park: '인스타 대표',
  ig_movement: '인스타 리얼무브먼트',
  ig_cmt: '인스타 CMT',
  ig_face: '인스타 리얼페이스',
  blog: '블로그',
  threads: '스레드',
  place: '플레이스',
  kakao: '카카오',
  karrot: '당근',
  naver_ads: '네이버 광고',
  google_ads: '구글 광고',
  aptner: '아파트너',
  geo: 'GEO',
  naver_place: '네이버 플레이스'
};
var opsNoteEditing_ = {};

function readOpsStatusUi_(){
  try {
    var raw = JSON.parse(localStorage.getItem(OPS_STATUS_UI_KEY_) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch(e){ return {}; }
}
function writeOpsStatusUi_(bag){
  try { localStorage.setItem(OPS_STATUS_UI_KEY_, JSON.stringify(bag || {})); } catch(e){}
}
function opsStatusFoldOpen_(id){
  var folds = readOpsStatusUi_().folds || {};
  return !!folds[id];
}
function bindOpsStatusFold_(){
  if(window.__opsFoldBound) return;
  window.__opsFoldBound = true;
  document.addEventListener('toggle', function(ev){
    var el = ev.target;
    if(!el || !el.getAttribute) return;
    var id = el.getAttribute('data-ops-fold');
    if(!id) return;
    var bag = readOpsStatusUi_();
    if(!bag.folds) bag.folds = {};
    bag.folds[id] = !!el.open;
    writeOpsStatusUi_(bag);
  }, true);
}
function ensureOpsStatusStyles_(){
  if(document.getElementById('ops-status-styles')){
    ensureOpsShareStyles_();
    return;
  }
  var style = document.createElement('style');
  style.id = 'ops-status-styles';
  style.textContent = [
    '.ops-manual-wrap,.ops-review-panel,.ops-kw-panel,.ops-kw-group,.ops-plan-strip-wrap{max-width:100%;min-width:0}',
    '.ops-plan-row,.ops-md-code,.ops-md-table-wrap,.ops-status-table-wrap,.ops-kw-panel div{max-width:100%}',
    '.ops-plan-row,.ops-md-table-wrap,.ops-status-table-wrap{overflow-x:auto}',
    '.ops-fold{border:1px solid rgba(15,23,42,.12);border-radius:12px;margin:0 0 10px;background:#fff;overflow:hidden;max-width:100%}',
    '.ops-fold>summary{cursor:pointer;position:relative;padding:12px 36px 12px 14px;font-weight:800;list-style:none}',
    '.ops-fold>summary::-webkit-details-marker,.ops-fold>summary::marker{content:"";display:none}',
    '.ops-fold>summary::after{content:"▾";position:absolute;right:14px;top:50%;transform:translateY(-50%);font-size:15px;line-height:1;color:#1E3A5F;font-weight:800}',
    '.ops-fold[open]>summary::after{content:"▴"}',
    '.ops-fold-body{padding:0 12px 12px}',
    '.ops-md-table-wrap,.ops-status-table-wrap{overflow-x:auto;max-width:100%;-webkit-overflow-scrolling:touch}',
    '.ops-md-table,.ops-status-table{width:100%;border-collapse:collapse;font-size:13px}',
    '.ops-md-table th,.ops-md-table td,.ops-status-table th,.ops-status-table td{border-bottom:1px solid rgba(15,23,42,.08);padding:6px 8px;text-align:left;vertical-align:top;word-break:keep-all}',
    '.ops-md-code{display:block;max-width:100%;overflow-x:auto;background:#F8FAFC;border-radius:8px;padding:8px;font-size:12px;white-space:pre-wrap;word-break:break-word}',
    '.ops-md p,.ops-md li{font-size:13px;line-height:1.55;margin:6px 0}',
    '.ops-md ul,.ops-md ol{margin:6px 0;padding-left:20px}',
    '.ops-measure-cards{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.ops-measure-card{border:1px solid rgba(15,23,42,.1);border-radius:10px;padding:10px}',
    '.ops-status-badge{display:inline-block;color:#fff;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:700}',
    '.blog-menu-hint{font-size:12px;color:#4B5563;line-height:1.45;margin:4px 0;word-break:keep-all}',
    '.draft-card .blog-menu-hint{margin:2px 0 0 22px}',
    '.card-branch-pick{font:inherit;font-size:11px;font-weight:700;border-radius:999px;border:1px solid #E5E7EB;padding:2px 6px;background:#F3F4F6;max-width:72px}',
    '.ops-note-box textarea{width:100%;box-sizing:border-box;font:inherit;font-size:13px;line-height:1.5;min-height:88px}',
    '.ops-ch-group{margin:0 0 12px}',
    '.ops-ch-head{display:flex;justify-content:space-between;gap:8px;align-items:center;margin:0 0 6px}',
    '.ops-ch-row{display:flex;gap:8px;align-items:flex-start;width:100%;text-align:left;background:#fff;border:0;border-bottom:1px solid rgba(15,23,42,.08);padding:8px 2px;font:inherit;cursor:pointer}',
    '.ops-ch-dot{width:10px;height:10px;border-radius:50%;margin-top:5px;flex:0 0 auto}',
    '.ops-ch-name{font-weight:700;font-size:13px}',
    '.ops-ch-reason{font-size:12px;color:#4B5563;line-height:1.4}',
    '.ops-ch-chip{font-size:11px;font-weight:700;border-radius:999px;padding:1px 7px;background:#F3F4F6;color:#374151}',
    '.ops-ch-detail{padding:8px 0 10px 18px;font-size:13px}',
    '.ops-task-group{margin:8px 0}',
    '.ops-manual-pub{margin:6px 0 8px;padding:8px;border:1px dashed rgba(15,23,42,.2);border-radius:10px}',
    '.ops-manual-pub-row{display:flex;flex-wrap:nowrap;gap:6px;align-items:center;margin:6px 0;min-height:32px}',
    '.ops-manual-pub-row .ops-ch-name{flex:1 1 auto;min-width:0}',
    '.ops-manual-pub-row .ops-kw-btn{flex:0 0 4.8em}',
    '.ops-manual-pub-row .ops-ch-reason{flex:0 0 7.2em;min-height:1.2em;white-space:nowrap}',
    '@media (max-width:720px){.ops-measure-cards{grid-template-columns:1fr}}'
  ].join('');
  document.head.appendChild(style);
  ensureOpsShareStyles_();
}
function ensureOpsShareStyles_(){
  if(typeof document === 'undefined' || document.getElementById('ops-share-styles')) return;
  var style = document.createElement('style');
  style.id = 'ops-share-styles';
  style.textContent = [
    '.ops-share{background:#F7F5F0;border-radius:18px;padding:14px 14px 18px;margin:0 0 8px}',
    '.ops-share-head{display:flex;justify-content:space-between;gap:12px;align-items:center;margin:0 0 12px}',
    '.ops-share-tabs{display:flex;gap:6px;padding:4px;margin:0 0 14px;border-radius:14px;background:rgba(30,58,95,.08)}',
    '.ops-share-tabs button{flex:1;appearance:none;border:0;border-radius:11px;padding:11px 10px;font:inherit;font-size:14px;font-weight:800;cursor:pointer;color:#1E3A5F;background:transparent}',
    '.ops-share-tabs button[aria-selected="true"]{background:#1E3A5F;color:#fff}',
    '.ops-share-tabs button:focus-visible,.ops-share-filters button:focus-visible,.ops-share-link:focus-visible{outline:2px solid #b06d1a;outline-offset:2px}',
    '.ops-share-card{background:#fff;border:1px solid rgba(15,23,42,.12);border-radius:16px;padding:16px 16px 14px;margin:0 0 12px}',
    '.ops-share-card h2,.ops-share-h{margin:0 0 8px;font-size:18px;letter-spacing:-.02em;font-weight:800}',
    '.ops-share-h{margin:4px 0 8px}',
    '.ops-share-note{color:#4b5563;font-size:13px;line-height:1.5;margin:0 0 8px}',
    '.ops-share-week{margin:0 0 12px}',
    '.ops-share-week-label{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;font-size:13px;font-weight:800;color:#1E3A5F}',
    '.ops-share-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}',
    '.ops-share-day{border-radius:10px;padding:7px 5px 7px 6px;min-height:104px;display:flex;flex-direction:row;align-items:flex-start;justify-content:space-between;gap:3px;position:relative}',
    '.ops-share-main{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 auto}',
    '.ops-share-badges{display:flex;flex-direction:column;align-items:flex-end;gap:2px;flex:0 0 auto;max-width:48%}',
    '.ops-share-badge{font-size:9px;font-weight:800;line-height:1.15;letter-spacing:-.04em;padding:1px 3px;border-radius:4px;background:rgba(255,255,255,.3);white-space:nowrap}',
    '.ops-share-day.is-light .ops-share-badge{background:rgba(15,23,42,.1)}',
    '.ops-share-day.is-today{box-shadow:0 0 0 3px #b06d1a}',
    '.ops-share-day .dow{font-size:11px;font-weight:800;display:flex;align-items:center;gap:4px}',
    '.ops-share-day .time{font-size:11px;font-weight:700}',
    '.ops-share-day .name{font-size:13px;font-weight:800;letter-spacing:-.02em;word-break:keep-all}',
    '.ops-share-day .detail{font-size:11px;font-weight:600;line-height:1.35}',
    '.ops-share-today{display:inline-block;padding:0 5px;border-radius:999px;background:#b06d1a;color:#fff;font-size:10px;font-weight:800}',
    '.ops-share-reel{display:inline-block;margin-top:auto;align-self:flex-start;padding:0 6px;border-radius:999px;background:rgba(255,255,255,.28);font-size:10px;font-weight:800}',
    '.ops-share-day.is-light .ops-share-reel{background:rgba(15,23,42,.1)}',
    '.ops-share-flow{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0;padding:0;list-style:none}',
    '.ops-share-flow li{background:#f3f4f6;border-radius:999px;padding:6px 10px;font-size:13px;font-weight:700}',
    '.ops-share-flow li span{color:#b06d1a;margin-right:4px}',
    '.ops-share-course{display:flex;flex-wrap:wrap;gap:4px 16px;padding:8px 0;border-bottom:1px solid rgba(15,23,42,.12)}',
    '.ops-share-course:last-child{border-bottom:0}',
    '.ops-share-course strong{flex:0 0 auto;min-width:6.5em;color:#8B1E3D}',
    '.ops-share-news{font-size:16px;font-weight:800;letter-spacing:-.02em;margin:0 0 6px}',
    '.ops-share-link{display:inline-block;margin-top:10px;background:#1E3A5F;color:#fff;text-decoration:none;border-radius:999px;padding:8px 14px;font-size:13px;font-weight:800}',
    '.ops-share-filters{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}',
    '.ops-share-filters button{border:1px solid rgba(15,23,42,.12);background:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-size:13px;font-weight:800;color:#1E3A5F;cursor:pointer}',
    '.ops-share-filters button[aria-pressed="true"]{background:#1E3A5F;color:#fff;border-color:#1E3A5F}',
    '.ops-share .ops-plan-strip-wrap{margin:0}',
    '.ops-share .ops-ch-row{border:1px solid rgba(15,23,42,.08);border-radius:12px;margin:0 0 8px;padding:10px 12px;background:#fff;width:100%}',
    '.ops-share .ops-ch-group{margin:0}',
    '.ops-share .ops-fold{border-radius:16px}',
    '@media (max-width:720px){.ops-share-days{grid-template-columns:1fr}.ops-share-day{min-height:0;align-items:center;padding:10px 12px}.ops-share-main{flex-direction:row;align-items:center;gap:8px}.ops-share-badges{flex-direction:row;flex-wrap:wrap;justify-content:flex-end;max-width:52%}.ops-share-day .dow{flex:0 0 auto}.ops-share-day .time{flex:0 0 48px}.ops-share-reel{margin-top:0}.ops-share-course strong{min-width:0}}'
  ].join('');
  document.head.appendChild(style);
}
function opsFoldHtml_(id, title, body){
  var open = opsStatusFoldOpen_(id) ? ' open' : '';
  return '<details class="ops-fold" id="ops-fold-' + escapeHtml(id) + '" data-ops-fold="' + escapeHtml(id) + '"' + open + '>' +
    '<summary>' + title + '</summary><div class="ops-fold-body">' + body + '</div></details>';
}
function opsStatusLoggedIn_(){
  try {
    return !!(typeof PlannerSyncSupabase !== 'undefined' && PlannerSyncSupabase.cachedEmail && PlannerSyncSupabase.cachedEmail());
  } catch(e){ return false; }
}
function opsMeasureRange_(){
  return readOpsStatusUi_().measureRange === '4' ? '4' : '1';
}
function setOpsMeasureRange_(range){
  var bag = readOpsStatusUi_();
  bag.measureRange = range === '4' ? '4' : '1';
  writeOpsStatusUi_(bag);
  try { renderMain(); } catch(e){}
}
window.setOpsMeasureRange_ = setOpsMeasureRange_;

function mdInline_(s){
  return String(s || '')
    .replace(/\[([^\]]+)\]\(((?:#[A-Za-z0-9_-]+|https?:\/\/[^)\s]+))\)/g, function(_, label, href){
      return '<a href="' + href + '">' + label + '</a>';
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}
function openOpsFoldFromLink_(ev){
  var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#ops-fold-"]') : null;
  if(!a) return;
  var id = String(a.getAttribute('href') || '').slice(1);
  var el = id ? document.getElementById(id) : null;
  if(!el && (id === 'ops-fold-facts-mikadoc' || id === 'ops-fold-keywords-mikadoc')){
    ev.preventDefault();
    try { localStorage.setItem('ht_ops_branch_filter', 'all'); } catch(eFilter){}
    try { localStorage.setItem('ht_ops_promo_tab', 'branch'); } catch(eTab){}
    if(typeof setOpsPromoTab_ === 'function') setOpsPromoTab_('branch');
    setTimeout(function(){
      var again = document.getElementById(id);
      if(!again) return;
      if(again.tagName === 'DETAILS') again.open = true;
      try { again.scrollIntoView({ block: 'start' }); } catch(eScroll){ again.scrollIntoView(); }
    }, 30);
    return;
  }
  if(!el) return;
  ev.preventDefault();
  if(el.tagName === 'DETAILS') el.open = true;
  try { el.scrollIntoView({ block: 'start' }); } catch(eScroll2){ el.scrollIntoView(); }
}
if(typeof document !== 'undefined' && !window.__opsFoldLinkBound){
  window.__opsFoldLinkBound = true;
  document.addEventListener('click', openOpsFoldFromLink_);
}
function mdTableHtml_(lines){
  var rows = [];
  lines.forEach(function(line){
    var cells = String(line).replace(/^\|/, '').replace(/\|$/, '').split('|').map(function(c){ return c.trim(); });
    if(cells.every(function(c){ return /^:?-{2,}:?$/.test(c); })) return;
    rows.push(cells);
  });
  if(!rows.length) return '';
  var head = rows[0];
  var body = rows.slice(1);
  var html = '<div class="ops-md-table-wrap"><table class="ops-md-table"><thead><tr>' +
    head.map(function(c){ return '<th>' + mdInline_(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
  body.forEach(function(cells){
    html += '<tr>' + cells.map(function(c){ return '<td>' + mdInline_(c) + '</td>'; }).join('') + '</tr>';
  });
  return html + '</tbody></table></div>';
}
function renderMdBlocks_(escaped){
  var lines = String(escaped || '').split('\n');
  var html = '';
  var para = [];
  var list = [];
  var listKind = '';
  function flushPara(){
    if(!para.length) return;
    html += '<p>' + mdInline_(para.join('<br>')) + '</p>';
    para = [];
  }
  function flushList(){
    if(!list.length) return;
    var tag = listKind === 'ol' ? 'ol' : 'ul';
    html += '<' + tag + '>' + list.map(function(item){ return '<li>' + mdInline_(item) + '</li>'; }).join('') + '</' + tag + '>';
    list = [];
    listKind = '';
  }
  var i = 0;
  while(i < lines.length){
    var line = lines[i];
    if(/^\s*\|/.test(line)){
      flushPara();
      flushList();
      var block = [];
      while(i < lines.length && /^\s*\|/.test(lines[i])){ block.push(lines[i]); i++; }
      html += mdTableHtml_(block);
      continue;
    }
    var hm = line.match(/^(#{1,4})\s+(.*)$/);
    if(hm){
      flushPara();
      flushList();
      var level = Math.min(4, hm[1].length + 1);
      html += '<h' + level + '>' + mdInline_(hm[2]) + '</h' + level + '>';
      i++;
      continue;
    }
    var ul = line.match(/^\s*[-*]\s+(.*)$/);
    var ol = line.match(/^\s*\d+\.\s+(.*)$/);
    if(ul || ol){
      flushPara();
      var kind = ol ? 'ol' : 'ul';
      if(listKind && listKind !== kind) flushList();
      listKind = kind;
      list.push((ul || ol)[1]);
      i++;
      continue;
    }
    if(!String(line).trim()){
      flushPara();
      flushList();
      i++;
      continue;
    }
    if(/^&gt;/.test(line)){
      flushPara();
      flushList();
      var quote = [];
      while(i < lines.length && /^&gt;/.test(lines[i])){
        quote.push(lines[i].replace(/^&gt;\s?/, ''));
        i++;
      }
      html += '<blockquote><p>' + mdInline_(quote.join('<br>')) + '</p></blockquote>';
      continue;
    }
    flushList();
    para.push(line);
    i++;
  }
  flushPara();
  flushList();
  return html;
}
function renderSimpleMarkdown_(src){
  var text = escapeHtml(String(src || '')).replace(/\r\n/g, '\n');
  var parts = text.split('```');
  var html = '<div class="ops-md">';
  for(var i = 0; i < parts.length; i++){
    if(i % 2 === 1){
      var code = parts[i].replace(/^[^\n]*\n/, '');
      html += '<pre class="ops-md-code"><code>' + code.replace(/\n$/, '') + '</code></pre>';
    } else html += renderMdBlocks_(parts[i]);
  }
  return html + '</div>';
}
function splitHandoverSections_(md){
  var text = String(md || '').replace(/\r\n/g, '\n');
  var chunks = text.split(/\n(?=## )/);
  var intro = '';
  var sections = [];
  chunks.forEach(function(chunk){
    if(chunk.indexOf('## ') === 0){
      var nl = chunk.indexOf('\n');
      sections.push({
        title: (nl < 0 ? chunk.slice(3) : chunk.slice(3, nl)).trim(),
        body: nl < 0 ? '' : chunk.slice(nl + 1)
      });
    } else intro += chunk;
  });
  return { intro: intro, sections: sections };
}
function renderHandoverHtml_(md){
  var split = splitHandoverSections_(md);
  var intro = split.intro ? renderSimpleMarkdown_(split.intro) : '';
  var cards = split.sections.map(function(sec, idx){
    return opsFoldHtml_('handover-' + idx, escapeHtml(sec.title), renderSimpleMarkdown_(sec.body));
  }).join('');
  return intro + cards;
}
function loadOpsHandoverDoc_(){
  var host = document.getElementById('ops-handover-body');
  if(!host || host.getAttribute('data-loaded')) return;
  host.setAttribute('data-loaded', '1');
  fetch('docs/업무현황.md', { cache: 'no-store' }).then(function(res){
    if(!res.ok) throw new Error('load');
    return res.text();
  }).then(function(text){
    var box = document.getElementById('ops-handover-body');
    if(!box) return;
    box.innerHTML = renderHandoverHtml_(text);
  }).catch(function(){
    var box = document.getElementById('ops-handover-body');
    if(box) box.textContent = '문서를 불러오지 못했습니다.';
  });
}

function opsBranchName_(branch){
  if(branch === 'yaksu') return '약수';
  if(branch === 'jakjeon') return '인천';
  if(branch === 'all') return '공통';
  return branch || '';
}
function opsMeasureVisible_(branch, tab){
  if(!tab || tab === 'mikadoc' || tab === 'common') return true;
  return branch === tab || branch === 'all';
}
function opsStatusBadge_(status){
  var map = { good: ['좋음', '#047857'], normal: ['보통', '#6B7280'], check: ['점검', '#C2410C'] };
  var row = map[status];
  if(!row) return '';
  return '<span class="ops-status-badge" style="background:' + row[1] + '">' + row[0] + '</span>';
}
function opsWonText_(n){
  if(n == null || n === '') return '';
  var num = Number(n);
  if(!isFinite(num)) return '';
  return Math.round(num).toLocaleString() + '원';
}
function opsCell_(text){
  return text == null || text === '' ? '' : escapeHtml(String(text));
}
function renderMeasureSummaryHtml_(tab){
  var Rules = PlannerStatusRules;
  var om = getOpsManualState_();
  var bag = om.measure || {};
  var weeks = Rules.visibleWeeks(Object.keys(bag), 8);
  var range = opsMeasureRange_();
  var use = range === '4' ? weeks.slice(0, 4) : weeks.slice(0, 1);
  var groups = {};
  var order = [];
  use.forEach(function(week){
    var data = bag[week];
    ((data && data.summary) || []).forEach(function(row){
      if(!opsMeasureVisible_(row.branch, tab)) return;
      var key = row.channel + '|' + row.branch;
      if(!groups[key]){ groups[key] = []; order.push(key); }
      groups[key].push(row);
    });
  });
  var head = '<div class="ops-status-table-wrap"><table class="ops-status-table"><thead><tr>' +
    '<th>채널</th><th>지점</th><th>유입(문의/예약/체험/등록)</th><th>비용</th><th>건당 비용</th><th>등록당 비용</th><th>상태</th>' +
    '</tr></thead><tbody>';
  var body = order.map(function(key){
    var rows = groups[key];
    var row = range === '4' ? Rules.aggregateSummary(rows) : rows[0];
    row.channel = rows[0].channel;
    row.branch = rows[0].branch;
    if(range !== '4') row.costPerLead = rows[0].costPerLead;
    var flow = [Rules.blankNum(row.inquiries), Rules.blankNum(row.bookings), Rules.blankNum(row.trials), Rules.blankNum(row.signups)].join(' / ');
    var lead = Rules.leadCostText(row);
    var signup = Rules.signupCostText(row);
    return '<tr><td>' + escapeHtml(OPS_MEASURE_LABELS_[row.channel] || row.channel) + '</td><td>' + escapeHtml(opsBranchName_(row.branch)) + '</td><td>' + escapeHtml(flow) + '</td><td>' + opsCell_(opsWonText_(row.cost)) + '</td><td>' + opsCell_(lead === '—' ? '—' : opsWonText_(lead)) + '</td><td>' + opsCell_(signup === '—' ? '—' : opsWonText_(signup)) + '</td><td>' + opsStatusBadge_(row.status) + '</td></tr>';
  }).join('');
  if(!body) body = '<tr><td colspan="7">아직 불러온 측정이 없습니다.</td></tr>';
  return head + body + '</tbody></table></div>';
}
function renderMeasureCardsHtml_(tab){
  var om = getOpsManualState_();
  var weeks = PlannerStatusRules.visibleWeeks(Object.keys(om.measure || {}), 8);
  var latest = weeks[0];
  var data = latest && om.measure[latest];
  if(!data) return '<p class="ops-kw-chip-hint">채널 카드는 측정 JSON을 넣은 뒤에 보입니다.</p>';
  var cards = (data.channels || []).filter(function(ch){ return opsMeasureVisible_(ch.branch, tab); }).map(function(ch){
    var metrics = (ch.metrics || []).slice(0, 2).map(function(m){
      var delta = m.delta == null ? '' : ((m.delta > 0 ? '+' : '') + m.delta);
      return '<div>' + escapeHtml(m.label || '') + ' ' + (m.value == null ? '' : escapeHtml(String(m.value))) + (delta ? ' <span>(' + escapeHtml(delta) + ')</span>' : '') + '</div>';
    }).join('');
    var next = (ch.next || []).map(function(n){
      return '<li>' + escapeHtml(n.text) + (n.owner ? ' · ' + escapeHtml(n.owner) : '') + (n.needsApproval ? ' <span class="ops-status-badge" style="background:#B45309">승인 필요</span>' : '') + '</li>';
    }).join('');
    var posts = (ch.posts == null ? '' : ch.posts) + ' / ' + (ch.target == null ? '' : ch.target);
    return '<article class="ops-measure-card"><div><strong>' + escapeHtml(OPS_MEASURE_LABELS_[ch.id] || ch.id) + '</strong> ' + opsStatusBadge_(ch.status) + '</div>' +
      '<div>지점 ' + escapeHtml(opsBranchName_(ch.branch)) + '</div>' +
      '<div>발행 ' + escapeHtml(posts) + '</div>' + metrics +
      '<div>' + (ch.profileCheck ? '프로필 점검 필요' : '프로필 점검 없음') + '</div>' +
      (next ? '<ol>' + next + '</ol>' : '') + '</article>';
  }).join('');
  var geo = data.geo || {};
  var geoLine = (geo.asked == null && geo.mentioned == null && geo.wrong == null) ? '' :
    '<p class="ops-kw-chip-hint">GEO 문항 ' + (geo.asked == null ? '' : geo.asked) + ' · 언급 ' + (geo.mentioned == null ? '' : geo.mentioned) + ' · 다름 ' + (geo.wrong == null ? '' : geo.wrong) + '</p>';
  return '<p class="ops-kw-chip-hint">채널 카드는 가장 최근 주(' + escapeHtml(latest) + ')입니다. 읽기만 합니다.</p>' +
    '<div class="ops-measure-cards">' + (cards || '<p>이 지점에 해당하는 채널이 없습니다.</p>') + '</div>' + geoLine;
}
function renderMeasureSectionHtml_(tab){
  var range = opsMeasureRange_();
  var toggle = '<div style="display:flex;gap:6px;margin:0 0 8px">' +
    '<button type="button" class="ops-kw-btn' + (range === '1' ? ' ops-kw-btn-primary' : '') + '" onclick="setOpsMeasureRange_(\'1\')">최근 1주</button>' +
    '<button type="button" class="ops-kw-btn' + (range === '4' ? ' ops-kw-btn-primary' : '') + '" onclick="setOpsMeasureRange_(\'4\')">4주 누적</button>' +
    '<button type="button" class="ops-kw-btn" onclick="openOpsMeasureImport_()">측정 불러오기</button></div>';
  return toggle + renderMeasureSummaryHtml_(tab) + renderMeasureCardsHtml_(tab);
}
function openOpsMeasureImport_(){
  var old = document.getElementById('ops-measure-import');
  if(old) old.remove();
  var box = document.createElement('div');
  box.id = 'ops-measure-import';
  box.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.45);display:flex;align-items:flex-end;justify-content:center;padding:12px';
  box.innerHTML = '<div style="background:#fff;border-radius:14px;padding:16px;width:min(560px,100%);max-height:86vh;overflow:auto">' +
    '<div style="font-weight:800;margin-bottom:8px">측정 불러오기</div>' +
    '<p class="ops-kw-chip-hint">realmovement-measure JSON 파일 또는 붙여넣기만 받습니다. 개인정보 칸은 저장하지 않습니다.</p>' +
    '<input type="file" accept="application/json,.json" onchange="readOpsMeasureFile_(this)">' +
    '<textarea id="ops-measure-text" rows="8" style="width:100%;box-sizing:border-box;margin-top:8px;font:inherit"></textarea>' +
    '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">' +
    '<button type="button" class="ops-kw-btn" onclick="document.getElementById(\'ops-measure-import\').remove()">닫기</button>' +
    '<button type="button" class="ops-kw-btn ops-kw-btn-primary" onclick="applyOpsMeasureImport_()">넣기</button></div></div>';
  document.body.appendChild(box);
}
window.openOpsMeasureImport_ = openOpsMeasureImport_;
window.readOpsMeasureFile_ = function(input){
  var file = input && input.files && input.files[0];
  if(!file) return;
  var reader = new FileReader();
  reader.onload = function(){
    var ta = document.getElementById('ops-measure-text');
    if(ta) ta.value = String(reader.result || '');
  };
  reader.readAsText(file);
};
window.applyOpsMeasureImport_ = function(){
  var ta = document.getElementById('ops-measure-text');
  var parsed;
  try { parsed = JSON.parse(ta ? ta.value : ''); }
  catch(e){
    if(typeof setAppToast === 'function') setAppToast('JSON을 읽지 못했습니다.', { duration: 2800, variant: 'err' });
    return;
  }
  var res = PlannerStatusRules.validateMeasure(parsed);
  if(!res.ok){
    if(typeof setAppToast === 'function') setAppToast(res.error || '측정 파일을 확인하세요.', { duration: 3200, variant: 'err' });
    return;
  }
  setOpsMeasureWeek_(res.week, res.data);
  var box = document.getElementById('ops-measure-import');
  if(box) box.remove();
  try { renderMain(); } catch(e){}
  if(typeof setAppToast === 'function') setAppToast(res.week + ' 측정을 넣었습니다.', { duration: 2400, variant: 'ok' });
};

function renderFactSheetHtml_(tab){
  var sheet = (getOpsMarketingSeed_().factSheet) || {};
  var keys = tab === 'yaksu' || tab === 'jakjeon' ? [tab] : ['yaksu', 'jakjeon'];
  var warn = 0;
  keys.forEach(function(key){ (sheet[key] || []).forEach(function(row){ if(row && row.warn) warn++; }); });
  var title = '사실표' + (warn ? ' · 불일치 ' + warn + '건' : '');
  var body = keys.map(function(key){
    var rows = sheet[key] || [];
    var table = '<div class="ops-status-table-wrap"><table class="ops-status-table"><thead><tr><th>항목</th><th>값</th><th>출처·확인일</th></tr></thead><tbody>' +
      rows.map(function(row){
        return '<tr><td>' + (row.warn ? '⚠ ' : '') + escapeHtml(row.label || '') + '</td><td>' + escapeHtml(row.value || '') + (row.note ? '<div style="font-size:12px;color:#9A3412">' + escapeHtml(row.note) + '</div>' : '') + '</td><td>' + escapeHtml((row.source || '') + (row.checkedAt ? ' · ' + row.checkedAt : '')) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return '<h3 style="font-size:14px;margin:8px 0">' + escapeHtml(opsBranchName_(key)) + '</h3>' + table;
  }).join('');
  return opsFoldHtml_('facts-' + tab, escapeHtml(title), body || '<p>사실표가 없습니다.</p>');
}
function readKwPicks_(branch){
  var om = getOpsManualState_();
  var set = {};
  String((om.notes && om.notes['kw-pick-' + branch]) || '').split('\n').forEach(function(line){
    var k = String(line || '').trim();
    if(k) set[k] = true;
  });
  return set;
}
function renderKeywordTable_(branch, rows){
  var picks = readKwPicks_(branch);
  var logged = opsStatusLoggedIn_();
  var head = '<div class="ops-status-table-wrap"><table class="ops-status-table"><thead><tr><th>키워드</th><th>월 검색수</th><th>확인일</th><th>상태</th></tr></thead><tbody>';
  var body = (rows || []).map(function(row){
    var on = !!picks[row.kw];
    var status = on ? '선택' : (row.status || '후보');
    var vol = row.vol == null ? '확인 필요' : Number(row.vol).toLocaleString();
    var box = logged
      ? '<label><input type="checkbox"' + (on ? ' checked' : '') + ' onchange="toggleOpsMainKeyword_(\'' + branch + '\',\'' + escapeHtml(row.kw) + '\', this.checked)"> ' + escapeHtml(status) + '</label>'
      : escapeHtml(status);
    return '<tr><td>' + escapeHtml(row.kw || '') + '</td><td>' + escapeHtml(vol) + '</td><td>' + escapeHtml(row.checkedAt || '') + '</td><td>' + box + '</td></tr>';
  }).join('');
  return head + (body || '<tr><td colspan="4">키워드가 없습니다.</td></tr>') + '</tbody></table></div>';
}
window.toggleOpsMainKeyword_ = function(branch, kw, on){
  if(!opsStatusLoggedIn_()) return;
  var set = readKwPicks_(branch);
  if(on) set[kw] = true;
  else delete set[kw];
  var lines = Object.keys(set);
  setOpsSingleNote_('kw-pick-' + branch, lines.join('\n'));
  try { renderMain(); } catch(e){}
};
function renderKeywordSectionHtml_(tab){
  var seed = getOpsMarketingSeed_().mainKeywords || {};
  var blocks = [];
  if(tab !== 'jakjeon') blocks.push('<h3 style="font-size:14px;margin:8px 0">약수</h3>' + renderKeywordTable_('yaksu', seed.yaksu));
  if(tab !== 'yaksu'){
    blocks.push('<h3 style="font-size:14px;margin:8px 0">인천</h3>' + renderKeywordTable_('jakjeon', seed.jakjeon));
    blocks.push('<h3 style="font-size:14px;margin:8px 0">리얼페이스</h3>' + renderKeywordTable_('face', seed.face));
  }
  var hint = opsStatusLoggedIn_() ? '' : '<p class="ops-kw-chip-hint">로그인한 뒤에 후보를 고를 수 있습니다.</p>';
  return opsFoldHtml_('keywords-' + tab, '메인 키워드', hint + blocks.join(''));
}

function opsMondayKey_(date){
  var dt = date ? new Date(date) : new Date();
  dt.setHours(12, 0, 0, 0);
  var day = dt.getDay();
  dt.setDate(dt.getDate() + (day === 0 ? -6 : 1 - day));
  var p = function(n){ return String(n).padStart(2, '0'); };
  return '' + dt.getFullYear() + p(dt.getMonth() + 1) + p(dt.getDate());
}
function opsPrettyKey_(key){
  var s = String(key || '');
  if(!/^\d{8}$/.test(s)) return s;
  return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8);
}
function renderOneNoteHtml_(noteId, title){
  var om = getOpsManualState_();
  var value = (om.notes && om.notes[noteId]) || '';
  var logged = opsStatusLoggedIn_();
  var editing = !!opsNoteEditing_[noteId];
  var body = '';
  if(!logged){
    body = '<p style="white-space:pre-wrap">' + (value ? escapeHtml(value) : '로그인한 뒤에 편집할 수 있습니다.') + '</p>';
  } else if(editing){
    body = '<div class="ops-note-box"><textarea id="ops-note-' + escapeHtml(noteId) + '">' + escapeHtml(value) + '</textarea>' +
      '<div style="display:flex;gap:6px;margin-top:6px">' +
      '<button type="button" class="ops-kw-btn ops-kw-btn-primary" onclick="saveOpsHandoverNote_(\'' + escapeHtml(noteId) + '\')">저장</button>' +
      '<button type="button" class="ops-kw-btn" onclick="cancelOpsHandoverNote_(\'' + escapeHtml(noteId) + '\')">취소</button></div></div>';
  } else {
    body = '<p style="white-space:pre-wrap">' + (value ? escapeHtml(value) : '아직 없습니다.') + '</p>' +
      '<button type="button" class="ops-kw-btn" onclick="editOpsHandoverNote_(\'' + escapeHtml(noteId) + '\')">편집</button>';
  }
  return '<div style="margin:0 0 12px"><strong>' + escapeHtml(title) + '</strong>' + body + '</div>';
}
window.editOpsHandoverNote_ = function(noteId){
  opsNoteEditing_[noteId] = true;
  try { renderMain(); } catch(e){}
};
window.cancelOpsHandoverNote_ = function(noteId){
  delete opsNoteEditing_[noteId];
  try { renderMain(); } catch(e){}
};
window.saveOpsHandoverNote_ = function(noteId){
  var el = document.getElementById('ops-note-' + noteId);
  setOpsSingleNote_(noteId, el ? el.value : '');
  delete opsNoteEditing_[noteId];
  try { renderMain(); } catch(e){}
};
window.addOpsWeeklyNote_ = function(){
  opsNoteEditing_['weekly-report-' + opsMondayKey_(new Date())] = true;
  try { renderMain(); } catch(e){}
};
function renderNotesSectionHtml_(){
  var om = getOpsManualState_();
  var weekly = Object.keys(om.notes || {}).filter(function(key){ return key.indexOf('weekly-report-') === 0; });
  var fresh = 'weekly-report-' + opsMondayKey_(new Date());
  if(opsNoteEditing_[fresh] && weekly.indexOf(fresh) < 0) weekly.push(fresh);
  weekly.sort().reverse();
  weekly = weekly.slice(0, 4);
  var weekHtml = weekly.map(function(key){
    return renderOneNoteHtml_(key, '주간 보고 ' + opsPrettyKey_(key.slice('weekly-report-'.length)));
  }).join('');
  var add = opsStatusLoggedIn_() ? '<button type="button" class="ops-kw-btn" onclick="addOpsWeeklyNote_()">새 주 추가</button>' : '';
  var body = renderOneNoteHtml_('handover-status', '진행 중 작업') + add + weekHtml;
  return opsFoldHtml_('notes', '메모', body);
}

function sharePublic_(){
  if(typeof SHARE_PUBLIC !== 'undefined' && SHARE_PUBLIC) return SHARE_PUBLIC;
  if(typeof window !== 'undefined' && window.SHARE_PUBLIC) return window.SHARE_PUBLIC;
  return null;
}
function shareKstYmd_(date){
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date || new Date());
  } catch(e){
    var dt = date || new Date();
    var utc = dt.getTime() + dt.getTimezoneOffset() * 60000;
    var kst = new Date(utc + 9 * 3600000);
    var p = function(n){ return String(n).padStart(2, '0'); };
    return kst.getFullYear() + '-' + p(kst.getMonth() + 1) + '-' + p(kst.getDate());
  }
}
function shareDowIndexFromYmd_(ymd){
  var dt = new Date(String(ymd || '') + 'T12:00:00+09:00');
  if(isNaN(dt.getTime())) return -1;
  return (dt.getUTCDay() + 6) % 7;
}
function shareCycleWeekIndex_(fromYmd, todayYmd){
  if(!fromYmd || !todayYmd || todayYmd < fromYmd) return -1;
  var a = Date.parse(fromYmd + 'T00:00:00+09:00');
  var b = Date.parse(todayYmd + 'T00:00:00+09:00');
  if(isNaN(a) || isNaN(b) || b < a) return -1;
  return Math.floor((b - a) / 86400000 / 7) % 2;
}
function shareInk_(hex){
  var h = String(hex || '').replace('#', '');
  if(h.length !== 6) return '#fff';
  function ch(i){
    var c = parseInt(h.substr(i, 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  var L = 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4);
  return (1.05 / (L + 0.05)) >= 4.5 ? '#ffffff' : '#1f2937';
}
function shareDowLabel_(ymd){
  var names = ['월', '화', '수', '목', '금', '토', '일'];
  var i = shareDowIndexFromYmd_(ymd);
  return names[i] || '';
}
function renderShareCycleHTML_(when){
  var data = sharePublic_();
  var s = data && data.schedule;
  if(!s) return '<section class="ops-share-card"><h2>2주 순환 편성</h2><p class="ops-share-note">share-data.js를 불러오지 못했습니다.</p></section>';
  var todayYmd = shareKstYmd_(when || new Date());
  var dow = shareDowIndexFromYmd_(todayYmd);
  var weekIdx = shareCycleWeekIndex_(s.from, todayYmd);
  var dowName = (s.dows || [])[dow] || '';
  var weeks = (s.weeks || []).map(function(week, wi){
    var days = (week.days || []).map(function(day, i){
      var color = (data.colors || {})[day.catId] || '#64748b';
      var colorInk = shareInk_(color);
      var light = colorInk !== '#ffffff' ? ' is-light' : '';
      var today = weekIdx >= 0 && weekIdx === wi && i === dow;
      var reel = day.detail === '릴스';
      var detail = !reel && day.detail ? '<div class="detail">' + escapeHtml(day.detail) + '</div>' : '';
      var badge = reel ? '<span class="ops-share-reel">릴스</span>' : '';
      var todayBadge = today ? '<span class="ops-share-today">오늘</span>' : '';
      var labels = day.channels || ((s.channelsByDow || [])[i] || []);
      var chBadges = labels.map(function(name){
        return '<span class="ops-share-badge">' + escapeHtml(name) + '</span>';
      }).join('');
      return '<div class="ops-share-day' + light + (today ? ' is-today' : '') + '" style="background:' + color + ';color:' + colorInk + '">' +
        '<div class="ops-share-main">' +
          '<div class="dow">' + escapeHtml((s.dows || [])[i] || '') + todayBadge + '</div>' +
          '<div class="time">' + escapeHtml((s.times || [])[i] || '') + '</div>' +
          '<div class="name">' + escapeHtml(day.name || '') + '</div>' +
          detail + badge +
        '</div>' +
        (chBadges ? '<div class="ops-share-badges">' + chBadges + '</div>' : '') +
        '</div>';
    }).join('');
    var mark = weekIdx === wi ? '<span>이번 주</span>' : '';
    return '<div class="ops-share-week"><div class="ops-share-week-label"><span>' + escapeHtml(week.title || '') + '</span>' + mark + '</div><div class="ops-share-days">' + days + '</div></div>';
  }).join('');
  var fromLabel = (s.from || '') + (shareDowLabel_(s.from) ? '(' + shareDowLabel_(s.from) + ')' : '');
  var todayLine = dowName ? ('오늘은 ' + todayYmd + ' ' + dowName + '요일') : ('오늘은 ' + todayYmd);
  if(weekIdx < 0) todayLine += ' · ' + fromLabel + '부터 1주차 적용';
  else todayLine += ' · ' + (weekIdx === 0 ? '1주차' : '2주차') + (s.beforeNote ? ' ' + s.beforeNote : '');
  var legend = s.channelLegend ? '<p class="ops-share-note">' + escapeHtml(s.channelLegend) + '</p>' : '';
  return '<section class="ops-share-card" data-share-source="share-data.js"><h2>' + escapeHtml(s.cycleTitle || '2주 순환 편성') + '</h2>' +
    '<p class="ops-share-note">' + escapeHtml(todayLine) + '</p>' + weeks + legend +
    '<p class="ops-share-note">' + escapeHtml(s.pairNote || '') + '</p></section>';
}
function renderShareCoursesHTML_(){
  var data = sharePublic_();
  var rows = ((data && data.courses) || []).map(function(row){
    return '<div class="ops-share-course"><strong>' + escapeHtml(row.name || '') + '</strong><span>' + escapeHtml(row.text || '') + '</span></div>';
  }).join('');
  if(!rows) return '<section class="ops-share-card"><h2>전문가 과정</h2><p class="ops-share-note">일정을 불러오지 못했습니다.</p></section>';
  return '<section class="ops-share-card" data-share-source="share-data.js"><h2>전문가 과정</h2><p class="ops-share-note">개강 일정은 공유 페이지와 같습니다.</p>' + rows + '</section>';
}
function renderShareCafeNoteHTML_(){
  var data = sharePublic_();
  return ((data && data.cafe) || []).map(function(row){
    return '<p class="ops-share-note"><strong>' + escapeHtml(row.when || '') + '</strong> ' + escapeHtml(row.text || '') + '</p>';
  }).join('');
}
function renderOpsOperatingLinesHTML_(){
  var data = sharePublic_();
  if(!data){
    return '<section class="ops-share-card"><h2>운영 규칙</h2><p class="ops-share-note">share-data.js를 불러오지 못했습니다.</p></section>';
  }
  var s = data.schedule || {};
  var news = data.news || {};
  var flow = (data.flow || []).map(function(step, i){
    return '<li><span>' + (i + 1) + '</span>' + escapeHtml(step) + '</li>';
  }).join('');
  var face = news.face ? (' 리얼페이스는 「' + escapeHtml(news.face) + '」만 씁니다.') : '';
  return '<section class="ops-share-card" data-share-source="share-data.js"><h2>게시 시각</h2><p>' + escapeHtml(s.timeNote || '') + '</p></section>' +
    '<section class="ops-share-card"><h2>인스타 공동 게시</h2><p>' + escapeHtml(data.instagram || '') + '</p></section>' +
    '<section class="ops-share-card"><h2>소식 끝 줄</h2><p class="ops-share-news">' + escapeHtml(news.movement || '') + '</p><p class="ops-share-note">' + escapeHtml(news.note || '') + face + '</p></section>' +
    '<section class="ops-share-card"><h2>콘텐츠 제작 흐름</h2><ol class="ops-share-flow">' + flow + '</ol>' +
    '<a class="ops-share-link" href="share.html" target="_blank" rel="noopener">지점 원장용 공유 페이지</a></section>';
}
function renderOpsStatusExtrasHTML_(tab, filter){
  ensureOpsStatusStyles_();
  bindOpsStatusFold_();
  if(tab === 'branch'){
    var key = filter === 'yaksu' || filter === 'jakjeon' ? filter : 'mikadoc';
    return renderFactSheetHtml_(key) + renderKeywordSectionHtml_(key);
  }
  if(tab === 'edu') return '';
  var html = renderOpsOperatingLinesHTML_() +
    opsFoldHtml_('handover', '업무 현황(인수인계)', '<div id="ops-handover-body">불러오는 중…</div>');
  setTimeout(loadOpsHandoverDoc_, 0);
  return html;
}
window.renderOpsStatusExtrasHTML_ = renderOpsStatusExtrasHTML_;

function renderDraftBranchPickerHTML_(draft, catId){
  if(Number(catId) !== 1 || !draft || !draft.id) return '';
  var cur = draft.branchLabel === '약수' || draft.branchLabel === '인천' ? draft.branchLabel : '';
  var id = String(draft.id).replace(/[^A-Za-z0-9_-]/g, '');
  return '<select class="card-branch-pick" aria-label="지점 라벨" onclick="event.stopPropagation()" onchange="event.stopPropagation();setDraftBranchLabel_(\'' + id + '\', this.value)">' +
    '<option value=""' + (cur ? '' : ' selected') + '>지점</option>' +
    '<option value="약수"' + (cur === '약수' ? ' selected' : '') + '>약수</option>' +
    '<option value="인천"' + (cur === '인천' ? ' selected' : '') + '>인천</option></select>';
}
window.renderDraftBranchPickerHTML_ = renderDraftBranchPickerHTML_;
window.setDraftBranchLabel_ = function(draftId, label){
  var draft = typeof findDraftByIdAnywhere_ === 'function' ? findDraftByIdAnywhere_(draftId) : null;
  if(!draft) return;
  if(label === '약수' || label === '인천') draft.branchLabel = label;
  else delete draft.branchLabel;
  try { saveFocusedDraftChange_(draftId); } catch(eSave){}
  try {
    if(state.selectedId === draftId && state.activeTab === 'blog'){
      var content = getDraftContent_(draftId);
      if(content && typeof renderSheetContent === 'function') renderSheetContent(content);
    }
  } catch(eSheet){}
  try { renderMain(); } catch(eMain){}
};
function blogMenuHintFrom_(catId, title, topic){
  var seed = typeof getOpsMarketingSeed_ === 'function' ? getOpsMarketingSeed_() : {};
  if(typeof PlannerStatusRules === 'undefined' || !PlannerStatusRules.suggestBlogMenu) return null;
  return PlannerStatusRules.suggestBlogMenu(catId, title, topic, seed.blogCategoryMap || {});
}
function renderBlogMenuHintHTML_(draft, catId){
  var content = draft && draft.id && typeof getDraftContent_ === 'function' ? getDraftContent_(draft.id) : null;
  var title = content && content.blog ? content.blog.title : '';
  var hint = blogMenuHintFrom_(catId, title || (draft && draft.topic), draft && draft.topic);
  if(!hint || !hint.menu) return '';
  var line = '블로그 메뉴: ' + hint.menu + (hint.unsure ? ' · 확인 필요' : '');
  return '<div class="blog-menu-hint">' + escapeHtml(line) + '</div>';
}
window.renderBlogMenuHintHTML_ = renderBlogMenuHintHTML_;
function blogMenuHintSheetHtml_(catId){
  var draft = (typeof state !== 'undefined' && state && state.selectedId && typeof findDraftByIdAnywhere_ === 'function') ? findDraftByIdAnywhere_(state.selectedId) : null;
  var content = state && state.selectedId && typeof getDraftContent_ === 'function' ? getDraftContent_(state.selectedId) : null;
  var title = content && content.blog ? content.blog.title : '';
  var hint = blogMenuHintFrom_(catId, title || (draft && draft.topic), draft && draft.topic);
  if(!hint || !hint.menu) return '';
  var line = '블로그 메뉴: ' + hint.menu + (hint.unsure ? ' · 확인 필요' : '');
  return '<p class="blog-menu-hint">' + escapeHtml(line) + '</p><p class="blog-menu-hint is-note">' + escapeHtml(hint.note || '') + '</p>';
}
window.blogMenuHintSheetHtml_ = blogMenuHintSheetHtml_;

var OPS_CH_OWNERS_ = ['준규', '소통이', '발행이', '서치', 'Ori'];
var OPS_CH_COLORS_ = { green: '#047857', yellow: '#CA8A04', red: '#DC2626', unset: '#9CA3AF', prep: '#64748B' };
var opsChannelChecks_ = {};
function opsTodayYmd_(){
  var dt = new Date();
  var p = function(n){ return String(n).padStart(2, '0'); };
  return dt.getFullYear() + '-' + p(dt.getMonth() + 1) + '-' + p(dt.getDate());
}
function opsDaysSince_(iso){
  var ms = Date.parse(iso);
  if(isNaN(ms)) return null;
  return Math.floor((Date.now() - ms) / 86400000);
}
function readChannelCare_(id){
  var om = typeof getOpsManualState_ === 'function' ? getOpsManualState_() : { notes: {} };
  var raw = om.notes && om.notes['ch-' + id];
  if(!raw) return {};
  try {
    var parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch(e){ return {}; }
}
function writeChannelCare_(id, care){
  if(typeof setOpsSingleNote_ !== 'function') return;
  setOpsSingleNote_('ch-' + id, JSON.stringify(care || {}));
}
function channelHref_(ch){
  if(ch && ch.href) return ch.href;
  if(ch && (ch.branch === 'yaksu' || ch.branch === 'jakjeon') && typeof opsBranchMeta_ === 'function'){
    var meta = opsBranchMeta_(ch.branch) || {};
    if(ch.statId === 'place') return meta.placeUrl || '';
    if(ch.statId === 'kakao') return meta.kakaoChannelUrl || '';
    if(ch.statId === 'karrot') return meta.karrotUrl || '';
  }
  return '';
}
function channelStat_(ch, rows){
  rows = rows || [];
  for(var i = 0; i < rows.length; i++){
    if(rows[i] && (rows[i].rowKey === ch.id || rows[i].id === ch.id)) return rows[i];
  }
  return null;
}
function channelUpcoming_(keys){
  if(!keys || !keys.length || typeof state === 'undefined' || !state.published) return 0;
  var now = Date.now();
  var end = now + 7 * 86400000;
  var n = 0;
  Object.keys(state.published).forEach(function(id){
    var plan = state.published[id] && state.published[id].channelPlan;
    if(!plan) return;
    keys.forEach(function(key){
      var at = plan[key] && Date.parse(plan[key].at);
      if(at && at >= now - 86400000 && at <= end) n += 1;
    });
  });
  return n;
}
function channelRecentCopies_(care){
  var now = Date.now();
  return (care && care.copies || []).filter(function(row){
    var ms = Date.parse(row && row.at);
    return !isNaN(ms) && now - ms < 7 * 86400000;
  });
}
function channelProfileIssue_(ch){
  if(!ch || !ch.statId || typeof getOpsChannelReviewSeed_ !== 'function') return false;
  var seed = getOpsChannelReviewSeed_();
  // 2026-12-05 이전 점검(현재 자료는 2026-10-21)은 할 일 기준으로 쓰지 않는다.
  if(String(seed.checkedAt || '') < '2026-12-05') return false;
  var done = typeof getOpsChannelReviewDone_ === 'function' ? getOpsChannelReviewDone_() : {};
  var items = seed.items || [];
  for(var i = 0; i < items.length; i++){
    var it = items[i];
    if(!it || done[it.id] || it.level === 'low' || it.channel !== ch.statId) continue;
    if(ch.branch && it.branch && it.branch !== 'all' && it.branch !== ch.branch) continue;
    return true;
  }
  return false;
}
function channelAdsInput_(ch){
  var which = ch.id === 'ads_google' ? 'google' : 'naver';
  var reps = [];
  ['ops-y-26', 'ops-j-26'].forEach(function(id){
    if(typeof getOpsMarketingState_ !== 'function') return;
    var rep = (getOpsMarketingState_(id) || {}).report;
    if(rep && rep[which]) reps.push(rep);
  });
  if(!reps.length) return { kind: 'ads', enabled: true, established: true, hasAnyRecord: false };
  var problem = false;
  var age = null;
  reps.forEach(function(rep){
    var days = rep.generatedAt ? opsDaysSince_(rep.generatedAt) : null;
    if(days != null && (age == null || days < age)) age = days;
    if(which === 'naver'){
      var camp = (rep.naver && rep.naver.campaign) || {};
      if(rep.budgetLock || !camp.on) problem = true;
    } else {
      var branch = rep.google && rep.google.branch;
      var status = branch && branch.campaign && branch.campaign.status;
      if(!branch || (status && status !== 'ENABLED')) problem = true;
    }
  });
  return { kind: 'ads', enabled: true, established: true, hasAnyRecord: true, accountProblem: problem, reportAge: age };
}
function channelReady_(ch){
  if(typeof opsMktReadyDraft_ !== 'function') return null;
  var cats = ch.cats && ch.cats.length ? ch.cats : [0, 1, 2, 3, 4, 5];
  var keys = ch.keys && ch.keys.length ? ch.keys : ['blog'];
  return opsMktReadyDraft_(cats, keys);
}
function newestManualMark_(care){
  var best = null;
  (care && care.marks || []).forEach(function(mark){
    if(!mark || !mark.at) return;
    if(!best || Date.parse(mark.at) > Date.parse(best.at)) best = mark;
  });
  return best;
}
function formatManualMark_(iso){
  var dt = new Date(iso);
  if(isNaN(dt.getTime())) return '';
  var p = function(n){ return String(n).padStart(2, '0'); };
  return (dt.getMonth() + 1) + '/' + dt.getDate() + ' ' + p(dt.getHours()) + ':' + p(dt.getMinutes());
}
function recentManualMarks_(care){
  return (care && care.marks || []).filter(function(mark){
    var days = mark && mark.at ? opsDaysSince_(mark.at) : null;
    return days != null && days < 7;
  });
}
function buildChannelInput_(ch, care, stat){
  var activated = !!(care && care.activated);
  var enabled = ch.enabled !== false || activated;
  if(ch.kind === 'ads') return channelAdsInput_(ch);
  var copies = channelRecentCopies_(care);
  var marks = recentManualMarks_(care);
  var newest = newestManualMark_(care);
  var n7 = (stat && stat.n7) || 0;
  n7 += copies.length + marks.length;
  var scheduled = channelUpcoming_(ch.keys || []);
  var checkedAt = care && care.checkedAt;
  var input = {
    enabled: enabled,
    established: !!ch.established,
    kind: ch.kind || '',
    checkedAt: checkedAt || '',
    checkAgeDays: checkedAt ? opsDaysSince_(checkedAt) : null,
    perWeek: ch.perWeek || 0,
    n7: n7,
    scheduled: scheduled,
    lastPostDays: stat && stat.days != null ? stat.days : null,
    manualDoneDays: newest ? opsDaysSince_(newest.at) : null,
    hasAnyRecord: !!(ch.established || checkedAt || (stat && stat.last) || copies.length || newest),
    profileIssue: channelProfileIssue_(ch),
    profileReason: '프로필 점검 필요',
    copyWaiting: false,
    accountProblem: false
  };
  var target = input.perWeek >= 1 ? Math.round(input.perWeek) : 0;
  if(ch.manualPost && checkedAt && target && n7 > 0 && n7 < target && !scheduled && channelReady_(ch)) input.copyWaiting = true;
  return input;
}
function channelDraftText_(ch){
  var ready = channelReady_(ch);
  if(!ready || !ready.draftId || typeof getDraftContent_ !== 'function') return { text: '', topic: '' };
  var content = getDraftContent_(ready.draftId);
  var blog = content && content.blog;
  var text = '';
  if(blog){
    text = [blog.title, blog.hook, blog.problem, blog.selfCare, blog.draft, blog.cta].filter(function(part){ return String(part || '').trim(); }).join('\n\n');
  }
  if(!text && content && content.community){
    var co = content.community;
    text = [co.title, co.problem, co.explanation, co.selfCare].filter(function(part){ return String(part || '').trim(); }).join('\n\n');
  }
  if(!text) text = ready.topic || '';
  return { text: text, topic: ready.topic || '' };
}
function paintChannelBoard_(){
  try { renderMain(); } catch(e){}
}
window.toggleOpsChannelOpen_ = function(id){
  var bag = readOpsStatusUi_();
  if(!bag.openChannels) bag.openChannels = {};
  bag.openChannels[id] = !bag.openChannels[id];
  writeOpsStatusUi_(bag);
  paintChannelBoard_();
};
window.activateOpsChannel_ = function(id, on){
  var care = readChannelCare_(id);
  care.activated = !!on;
  writeChannelCare_(id, care);
  paintChannelBoard_();
};
window.setOpsChannelOwner_ = function(id, owner){
  if(OPS_CH_OWNERS_.indexOf(owner) < 0) return;
  var care = readChannelCare_(id);
  care.owner = owner;
  writeChannelCare_(id, care);
  paintChannelBoard_();
};
window.setOpsChannelMemo_ = function(id){
  var el = document.getElementById('ops-ch-memo-' + id);
  var care = readChannelCare_(id);
  care.memo = el ? String(el.value || '').replace(/^\s+|\s+$/g, '') : '';
  writeChannelCare_(id, care);
  paintChannelBoard_();
};
window.toggleOpsChannelCheck_ = function(id, itemId, on){
  if(!opsChannelChecks_[id]) opsChannelChecks_[id] = {};
  opsChannelChecks_[id][itemId] = !!on;
};
window.completeOpsChannelCheck_ = function(id){
  var board = (getOpsMarketingSeed_().channelBoard || {});
  var ch = (board.channels || []).filter(function(row){ return row.id === id; })[0];
  if(!ch) return;
  var care = readChannelCare_(id);
  care.checks = opsChannelChecks_[id] || care.checks || {};
  care.checkedAt = new Date().toISOString();
  var stat = channelStat_(ch, window.__opsChannelRows_ || []);
  var light = PlannerStatusRules.channelLight(buildChannelInput_(ch, care, stat), PlannerStatusRules.LIGHT_LIMITS);
  PlannerStatusRules.noteLightChange(care, light.color, care.checkedAt);
  writeChannelCare_(id, care);
  paintChannelBoard_();
};
window.copyOpsChannelDraft_ = function(id){
  var board = getOpsMarketingSeed_().channelBoard || {};
  var ch = (board.channels || []).filter(function(row){ return row.id === id; })[0];
  if(!ch) return;
  var draft = channelDraftText_(ch);
  if(!draft.text){
    if(typeof setAppToast === 'function') setAppToast('복사할 초안이 없습니다.', { duration: 2600, variant: 'err' });
    return;
  }
  var done = function(){
    var care = readChannelCare_(id);
    if(!Array.isArray(care.copies)) care.copies = [];
    care.copies.push({ at: new Date().toISOString(), topic: draft.topic || '', confirmed: false });
    if(care.copies.length > 20) care.copies = care.copies.slice(-20);
    var stat = channelStat_(ch, window.__opsChannelRows_ || []);
    var light = PlannerStatusRules.channelLight(buildChannelInput_(ch, care, stat), PlannerStatusRules.LIGHT_LIMITS);
    PlannerStatusRules.noteLightChange(care, light.color, care.copies[care.copies.length - 1].at);
    writeChannelCare_(id, care);
    paintChannelBoard_();
    if(typeof setAppToast === 'function') setAppToast('문안을 복사했습니다. 게시됨(추정)으로 남겼습니다.', { duration: 2800, variant: 'ok' });
  };
  if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(draft.text).then(done).catch(done);
  else done();
};
window.undoOpsChannelCopy_ = function(id){
  var care = readChannelCare_(id);
  var copies = care.copies || [];
  for(var i = copies.length - 1; i >= 0; i--){
    if(!copies[i].confirmed){ copies.splice(i, 1); break; }
  }
  care.copies = copies;
  writeChannelCare_(id, care);
  paintChannelBoard_();
};
window.confirmOpsChannelCopy_ = function(id){
  var care = readChannelCare_(id);
  var copies = care.copies || [];
  for(var i = copies.length - 1; i >= 0; i--){
    if(!copies[i].confirmed){ copies[i].confirmed = true; break; }
  }
  care.copies = copies;
  writeChannelCare_(id, care);
  paintChannelBoard_();
};
window.setOpsChannelTask_ = function(id, taskId, stateName){
  var care = readChannelCare_(id);
  if(!care.tasks || typeof care.tasks !== 'object') care.tasks = {};
  if(stateName === 'done' || stateName === 'skip') care.tasks[taskId] = stateName;
  else delete care.tasks[taskId];
  writeChannelCare_(id, care);
  paintChannelBoard_();
};
function channelWeekCountHTML_(row){
  var per = row && row.ch && row.ch.perWeek;
  if(!(per >= 1)) return '';
  var n7 = row.input && row.input.n7 ? row.input.n7 : 0;
  return '<span class="ops-ch-chip">이번 주 ' + n7 + '/' + Math.round(per) + '</span>';
}
function renderOpsChannelBoardHTML_(itemId, report, opts){
  opts = opts && typeof opts === 'object' ? opts : {};
  var seed = getOpsMarketingSeed_();
  var board = seed.channelBoard;
  if(!board || typeof PlannerStatusRules === 'undefined' || !PlannerStatusRules.channelLight) return '';
  ensureOpsStatusStyles_();
  bindOpsStatusFold_();
  var rows = (report && report.contentRows) || [];
  window.__opsChannelRows_ = rows;
  var openMap = (readOpsStatusUi_().openChannels) || {};
  var limits = PlannerStatusRules.LIGHT_LIMITS;
  var today = opsTodayYmd_();
  var channels = board.channels || [];
  if(opts.ids && opts.ids.length){
    var allow = {};
    opts.ids.forEach(function(id){ allow[id] = true; });
    channels = channels.filter(function(ch){ return !!(ch && allow[ch.id]); });
  }
  if(opts.branch === 'yaksu' || opts.branch === 'jakjeon'){
    channels = channels.filter(function(ch){ return !ch.branch || ch.branch === opts.branch; });
  }
  var built = channels.map(function(ch){
    var care = readChannelCare_(ch.id);
    var stat = channelStat_(ch, rows);
    var input = buildChannelInput_(ch, care, stat);
    var light = PlannerStatusRules.channelLight(input, limits);
    var owner = care.owner || ch.owner || '';
    var task = PlannerStatusRules.channelTask({ id: ch.id, label: ch.label, owner: owner, light: light }, today);
    if(task && care.tasks && (care.tasks[task.id] === 'done' || care.tasks[task.id] === 'skip')) task = null;
    return { ch: ch, care: care, stat: stat, input: input, light: light, owner: owner, task: task };
  });
  if(!built.length) return '';
  function rowHTML_(row){
    var ch = row.ch;
    var color = OPS_CH_COLORS_[row.light.color] || '#9CA3AF';
    var mode = ch.botPost ? '봇 게시 가능' : (ch.manualPost ? '직접 게시' : '');
    var goal = ch.perWeek >= 1 ? '<span class="ops-ch-chip">주 ' + Math.round(ch.perWeek) + '회</span>' : '';
    return '<div><button type="button" class="ops-ch-row" onclick="toggleOpsChannelOpen_(\'' + ch.id + '\')">' +
      '<i class="ops-ch-dot" style="background:' + color + '"></i>' +
      '<span><span class="ops-ch-name">' + escapeHtml(ch.label) + '</span> ' +
      channelWeekCountHTML_(row) + ' ' + goal +
      (mode ? ' <span class="ops-ch-chip">' + mode + '</span>' : '') +
      (row.light.color === 'prep' ? ' <span class="ops-ch-chip">준비 중</span>' : '') +
      (row.light.color === 'unset' ? ' <span class="ops-ch-chip">미설정</span>' : '') +
      '<div class="ops-ch-reason">' + escapeHtml(row.light.reason) + escapeHtml(channelLastPublishText_(row)) + '</div></span></button>' +
      (openMap[ch.id] ? renderChannelDetail_(row) : '') + '</div>';
  }
  var tasks = opts.hideTasks ? '' : renderChannelTasks_(built, today);
  if(opts.bare) return '<div class="ops-ch-group ops-share-ch">' + built.map(rowHTML_).join('') + '</div>' + tasks;
  var html = '<div class="ops-review-group ops-kw-group"><div class="ops-review-group-title"><strong>' + escapeHtml(opts.title || '채널 현황') + '</strong> <span class="ops-review-group-hint">' + escapeHtml(opts.hint || '신호등과 이번 주 발행 수입니다. 줄을 누르면 자세히가 열립니다.') + '</span></div>';
  var groups = opts.title ? [{ id: '_one', title: opts.title }] : (board.groups || []);
  groups.forEach(function(group){
    var list = opts.title ? built : built.filter(function(row){ return row.ch.group === group.id; });
    if(!list.length) return;
    var counts = { green: 0, yellow: 0, red: 0, unset: 0, prep: 0 };
    list.forEach(function(row){ if(counts[row.light.color] != null) counts[row.light.color] += 1; });
    html += '<section class="ops-ch-group"><div class="ops-ch-head"><strong>' + escapeHtml(opts.title ? '' : group.title) + '</strong><span class="ops-ch-chip">초록 ' + counts.green + ' · 노랑 ' + counts.yellow + ' · 빨강 ' + counts.red + (counts.unset ? ' · 회색 ' + counts.unset : '') + '</span></div>';
    list.forEach(function(row){ html += rowHTML_(row); });
    html += '</section>';
  });
  html += '</div>' + tasks;
  return html;
}
function renderChannelDetail_(row){
  var ch = row.ch;
  var care = row.care;
  var list = (PlannerStatusRules.CHECKLISTS[ch.checklist] || []);
  var saved = care.checks || {};
  var draft = opsChannelChecks_[ch.id] || {};
  var checks = list.map(function(item){
    var on = draft[item.id] != null ? draft[item.id] : !!saved[item.id];
    return '<label style="display:block;margin:4px 0"><input type="checkbox"' + (on ? ' checked' : '') + ' onchange="toggleOpsChannelCheck_(\'' + ch.id + '\',\'' + item.id + '\', this.checked)"> ' + escapeHtml(item.label) + '</label>';
  }).join('');
  var href = channelHref_(ch);
  var link = href ? '<p><a href="' + escapeHtml(href) + '" target="_blank" rel="noopener">채널 열기</a></p>' : '<p class="ops-ch-reason">주소는 아직 없습니다.</p>';
  var next = care.checkedAt ? PlannerStatusRules.ymdAdd(String(care.checkedAt).slice(0, 10), 7) : '';
  var when = care.checkedAt ? ('최근 점검 ' + String(care.checkedAt).slice(5, 10).replace('-', '/') + (next ? ' · 다음 ' + next.slice(5).replace('-', '/') : '')) : '점검 기록 없음';
  var log = (care.lightLog || []).slice(-1)[0];
  var trend = log ? ('<p class="ops-ch-reason">색 변화 ' + String(log.at || '').slice(5, 10).replace('-', '/') + ' ' + escapeHtml(log.color || '') + '</p>') : '';
  var owner = '<label class="ops-ch-reason">담당 <select onchange="setOpsChannelOwner_(\'' + ch.id + '\', this.value)">' +
    OPS_CH_OWNERS_.map(function(name){ return '<option' + (name === row.owner ? ' selected' : '') + '>' + name + '</option>'; }).join('') +
    '</select></label>';
  var memo = '<div class="ops-note-box"><textarea id="ops-ch-memo-' + ch.id + '">' + escapeHtml(care.memo || '') + '</textarea>' +
    '<button type="button" class="ops-kw-btn" onclick="setOpsChannelMemo_(\'' + ch.id + '\')">메모 저장</button></div>';
  var copy = '';
  if(ch.manualPost){
    var last = (care.copies || []).slice(-1)[0];
    var chip = last ? (last.confirmed ? '<span class="ops-ch-chip">실제 게시 확인</span>' : '<span class="ops-ch-chip">게시됨(추정)</span>') : '';
    copy = '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">' +
      '<button type="button" class="ops-kw-btn" onclick="copyOpsChannelDraft_(\'' + ch.id + '\')">문안 복사</button>' +
      (last && !last.confirmed ? '<button type="button" class="ops-kw-btn" onclick="undoOpsChannelCopy_(\'' + ch.id + '\')">취소</button>' : '') +
      (last && !last.confirmed ? '<button type="button" class="ops-kw-btn" onclick="confirmOpsChannelCopy_(\'' + ch.id + '\')">실제 게시 확인</button>' : '') +
      chip + '</div>';
  }
  var prep = ch.enabled === false ? '<button type="button" class="ops-kw-btn" onclick="activateOpsChannel_(\'' + ch.id + '\',' + (care.activated ? 'false' : 'true') + ')">' + (care.activated ? '준비 중으로' : '활성화') + '</button>' : '';
  var note = ch.note ? '<p class="ops-ch-reason">' + escapeHtml(ch.note) + '</p>' : '';
  return '<div class="ops-ch-detail">' + note + '<p class="ops-ch-reason">' + escapeHtml(when) + '</p>' + trend + link + owner + checks +
    '<button type="button" class="ops-kw-btn ops-kw-btn-primary" onclick="completeOpsChannelCheck_(\'' + ch.id + '\')">점검 완료</button>' +
    copy + prep + memo + '</div>';
}
function renderChannelTasks_(built, today){
  var tasks = built.map(function(row){ return row.task; }).filter(Boolean);
  var groups = [
    { id: 'today', title: '오늘', color: '#DC2626' },
    { id: 'week', title: '이번 주', color: '#CA8A04' },
    { id: 'next', title: '다음', color: '#6B7280' }
  ];
  var yellow = built.filter(function(row){ return row.light.color === 'yellow'; }).length;
  var red = built.filter(function(row){ return row.light.color === 'red'; }).length;
  var head = (new Date().getDay() === 1 ? '월요일 9시 보고 · ' : '이번 주 신호 · ') + '노랑 ' + yellow + ' · 빨강 ' + red + ' · 12/5 이전 프로필 검토는 빼 둠';
  var html = '<div class="ops-review-group ops-kw-group"><div class="ops-review-group-title"><strong>할 일</strong> <span class="ops-review-group-hint">' + escapeHtml(head) + '</span></div>';
  groups.forEach(function(group){
    var list = tasks.filter(function(task){ return task.priority === group.id; });
    html += '<div class="ops-task-group"><strong style="color:' + group.color + '">' + group.title + '</strong>';
    if(!list.length) html += '<p class="ops-ch-reason">없습니다.</p>';
    list.forEach(function(task){
      html += '<div style="margin:8px 0;line-height:1.45"><span class="ops-ch-chip">' + escapeHtml(task.label) + '</span> ' +
        escapeHtml(task.action) + ' · ' + escapeHtml(task.owner) +
        '<div class="ops-ch-reason">근거 ' + escapeHtml(task.evidence) + (task.dueDate ? ' · ' + escapeHtml(task.dueDate) : '') + '</div>' +
        '<button type="button" class="ops-kw-btn" onclick="setOpsChannelTask_(\'' + task.channelId + '\',\'' + task.id + '\',\'done\')">완료</button> ' +
        '<button type="button" class="ops-kw-btn" onclick="setOpsChannelTask_(\'' + task.channelId + '\',\'' + task.id + '\',\'skip\')">건너뜀</button></div>';
    });
    html += '</div>';
  });
  return html + '</div>';
}
window.renderOpsChannelBoardHTML_ = renderOpsChannelBoardHTML_;
function channelLastPublishText_(row){
  var newest = newestManualMark_(row && row.care);
  if(newest) return ' · 마지막 발행 ' + formatManualMark_(newest.at);
  if(row && row.stat && row.stat.last){
    var dt = new Date(row.stat.last);
    if(!isNaN(dt.getTime())) return ' · 마지막 발행 ' + (dt.getMonth() + 1) + '/' + dt.getDate();
  }
  return '';
}
function manualChannelsForCard_(catId, draft){
  var board = (typeof getOpsMarketingSeed_ === 'function' && getOpsMarketingSeed_().channelBoard) || {};
  var label = draft && (draft.branchLabel === '약수' || draft.branchLabel === '인천') ? draft.branchLabel : '';
  return (board.channels || []).filter(function(ch){
    if(!ch || !ch.manualPost || ch.botPost || ch.enabled === false) return false;
    if(!ch.cardCats || ch.cardCats.indexOf(Number(catId)) < 0) return false;
    if(ch.branch === 'yaksu' && label === '인천') return false;
    if(ch.branch === 'jakjeon' && label === '약수') return false;
    return true;
  });
}
function markForDraft_(care, draftId){
  var found = null;
  (care && care.marks || []).forEach(function(mark){
    if(mark && mark.draftId === draftId) found = mark;
  });
  return found;
}
function manualPublishRowInnerHTML_(ch, draft){
  var id = String(draft.id).replace(/[^A-Za-z0-9_-]/g, '');
  var care = readChannelCare_(ch.id);
  var mark = markForDraft_(care, draft.id);
  var when = mark ? formatManualMark_(mark.at) : '';
  var button = mark
    ? '<button type="button" class="ops-kw-btn" onclick="event.stopPropagation();undoManualChannelPublished_(\'' + ch.id + '\',\'' + id + '\')">되돌리기</button>'
    : '<button type="button" class="ops-kw-btn" onclick="event.stopPropagation();markManualChannelPublished_(\'' + ch.id + '\',\'' + id + '\')">발행 완료</button>';
  return '<span class="ops-ch-name">' + escapeHtml(ch.label) + '</span> ' +
    button + ' <span class="ops-ch-reason">' + (when ? ('완료 ' + escapeHtml(when)) : '') + '</span>';
}
function manualPublishChannelOrder_(catId, draft){
  return manualChannelsForCard_(catId, draft).map(function(ch){ return ch.id; });
}
function renderManualPublishBarHTML_(draft, catId){
  if(!draft || !draft.id) return '';
  var channels = manualChannelsForCard_(catId, draft);
  if(!channels.length) return '';
  var rows = channels.map(function(ch){
    return '<div class="ops-manual-pub-row" data-channel-id="' + escapeHtml(ch.id) + '">' + manualPublishRowInnerHTML_(ch, draft) + '</div>';
  }).join('');
  return '<div class="ops-manual-pub" onclick="event.stopPropagation()"><div class="ops-ch-guide">직접 게시 기록입니다. 버튼을 눌러도 채널에는 올라가지 않습니다.</div>' + rows + '</div>';
}
window.renderManualPublishBarHTML_ = renderManualPublishBarHTML_;
window.manualPublishChannelOrder_ = manualPublishChannelOrder_;
window.manualPublishRowInnerHTML_ = manualPublishRowInnerHTML_;
function renderManualPublishSheetHTML_(draft, catId, opts){
  opts = opts || {};
  var inner = renderManualPublishBarHTML_(draft, catId);
  if(!inner) return '';
  var channels = manualChannelsForCard_(catId, draft);
  var done = 0;
  channels.forEach(function(ch){
    var care = readChannelCare_(ch.id);
    if(markForDraft_(care, draft.id)) done += 1;
  });
  return '<details class="ops-manual-pub-fold"' + (opts.open ? ' open' : '') + '>' +
    '<summary class="ops-manual-pub-summary">게시 기록 (' + done + '/' + channels.length + ')</summary>' +
    inner + '</details>';
}
window.renderManualPublishSheetHTML_ = renderManualPublishSheetHTML_;
function sheetManualPublishOpen_(){
  var host = document.getElementById('sheet-manual-publish');
  if(!host) return false;
  var fold = host.querySelector('details.ops-manual-pub-fold');
  return !!(fold && fold.open);
}
window.sheetManualPublishOpen_ = sheetManualPublishOpen_;
function manualPublishDoneCount_(draft, catId){
  var channels = manualChannelsForCard_(catId, draft);
  var done = 0;
  channels.forEach(function(ch){
    if(markForDraft_(readChannelCare_(ch.id), draft.id)) done += 1;
  });
  return { done: done, total: channels.length };
}
/** 칩 상태만 제자리에서 바꾸고, 목록 순서·스크롤은 유지한다. renderMain으로 전체를 다시 그리지 않는다. */
function updateManualPublishBarsInPlace_(channelId, draftId){
  var draft = typeof findDraftByIdAnywhere_ === 'function' ? findDraftByIdAnywhere_(draftId) : null;
  var ch = findManualChannel_(channelId);
  if(!draft || !ch){
    refreshManualPublishBars_();
    return;
  }
  var rows = document.querySelectorAll('.ops-manual-pub-row[data-channel-id="' + String(channelId).replace(/"/g, '') + '"]');
  for(var i = 0; i < rows.length; i++){
    rows[i].innerHTML = manualPublishRowInnerHTML_(ch, draft);
  }
  var catId = (typeof state !== 'undefined' ? state.selectedCatId : null);
  if(catId == null && typeof getCatIdFromDraftId_ === 'function') catId = getCatIdFromDraftId_(draftId);
  var count = manualPublishDoneCount_(draft, catId);
  var summaries = document.querySelectorAll('.ops-manual-pub-summary');
  for(var i = 0; i < summaries.length; i++){
    summaries[i].textContent = '게시 기록 (' + count.done + '/' + count.total + ')';
  }
}
function refreshManualPublishBars_(){
  var host = document.getElementById('sheet-manual-publish');
  if(!host || typeof state === 'undefined' || !state.selectedId) return;
  var draft = typeof findDraftByIdAnywhere_ === 'function' ? findDraftByIdAnywhere_(state.selectedId) : null;
  var open = sheetManualPublishOpen_();
  var scroller = host.querySelector('.ops-manual-pub');
  var scrollTop = scroller ? scroller.scrollTop : 0;
  var html = '';
  try { html = renderManualPublishSheetHTML_(draft, state.selectedCatId, { open: open }); } catch(eHtml){ html = ''; }
  host.innerHTML = html;
  host.hidden = !html;
  var next = host.querySelector('.ops-manual-pub');
  if(next) next.scrollTop = scrollTop;
}
function findManualChannel_(id){
  var board = (getOpsMarketingSeed_().channelBoard || {});
  var list = board.channels || [];
  for(var i = 0; i < list.length; i++) if(list[i].id === id) return list[i];
  return null;
}
window.markManualChannelPublished_ = function(channelId, draftId){
  var ch = findManualChannel_(channelId);
  var draft = typeof findDraftByIdAnywhere_ === 'function' ? findDraftByIdAnywhere_(draftId) : null;
  if(!ch || !draft) return;
  var care = readChannelCare_(channelId);
  if(!Array.isArray(care.marks)) care.marks = [];
  var now = new Date().toISOString();
  var next = { draftId: draft.id, at: now, topic: draft.topic || '' };
  var replaced = false;
  care.marks = care.marks.map(function(mark){
    if(mark && mark.draftId === draft.id){ replaced = true; return next; }
    return mark;
  });
  if(!replaced) care.marks.push(next);
  if(care.marks.length > 40) care.marks = care.marks.slice(-40);
  var light = PlannerStatusRules.channelLight(buildChannelInput_(ch, care, null), PlannerStatusRules.LIGHT_LIMITS);
  PlannerStatusRules.noteLightChange(care, light.color, now);
  writeChannelCare_(channelId, care);
  updateManualPublishBarsInPlace_(channelId, draft.id);
};
window.undoManualChannelPublished_ = function(channelId, draftId){
  if(typeof confirm === 'function' && !confirm('이 채널의 발행 완료 기록을 취소할까요?')) return;
  var care = readChannelCare_(channelId);
  care.marks = (care.marks || []).filter(function(mark){ return !mark || mark.draftId !== draftId; });
  writeChannelCare_(channelId, care);
  updateManualPublishBarsInPlace_(channelId, draftId);
};

var OPS_STATUS_CHANNELS_ = {
  common: ['blog', 'ig_park', 'threads'],
  news: ['place_yaksu', 'place_jakjeon', 'karrot_yaksu', 'karrot_jakjeon', 'kakao_yaksu', 'kakao_jakjeon', 'aptner'],
  edu: ['cafe_muljak', 'cafe_cmt', 'cafe_real', 'cafe_ifc', 'ig_cmt', 'ig_movement', 'ig_face'],
  eduMore: ['youtube', 'edu_goodjob', 'edu_hoho', 'edu_sunbaakim', 'edu_beauty'],
  ads: ['ads_naver', 'ads_google'],
  more: ['x', 'gbp', 'en_blog', 'en_ig']
};
function opsNewsChannelIds_(filter){
  return OPS_STATUS_CHANNELS_.news.filter(function(id){
    if(filter === 'yaksu') return id.indexOf('jakjeon') < 0;
    if(filter === 'jakjeon') return id.indexOf('yaksu') < 0;
    return true;
  });
}
function opsNewsContentIds_(filter){
  if(filter === 'yaksu') return ['place_yaksu', 'karrot_yaksu', 'kakao_yaksu'];
  if(filter === 'jakjeon') return ['place_jakjeon', 'karrot_jakjeon', 'kakao_jakjeon'];
  return ['place', 'karrot', 'kakao'];
}
function renderOpsFilteredBoard_(ids, opts){
  opts = opts || {};
  var report = { contentRows: [] };
  try {
    if(typeof buildOpsMarketingReport_ === 'function') report = buildOpsMarketingReport_('ops-m-26') || report;
  } catch(eReport){}
  if(typeof renderOpsChannelBoardHTML_ !== 'function') return '';
  return renderOpsChannelBoardHTML_('ops-m-26', report, {
    ids: ids,
    bare: opts.bare !== false,
    hideTasks: !!opts.hideTasks,
    branch: opts.branch || '',
    title: opts.title || '',
    hint: opts.hint || ''
  });
}
function renderOpsContentNumbersHTML_(channelIds, hideTips){
  if(typeof renderOpsMarketingPanelHTML_ !== 'function') return '';
  try {
    return renderOpsMarketingPanelHTML_('ops-m-26', { skipBoard: true, hideTips: !!hideTips, channelIds: channelIds || [] });
  } catch(ePanel){ return ''; }
}
function renderOpsCommonTabHTML_(){
  var board = renderOpsFilteredBoard_(OPS_STATUS_CHANNELS_.common, { bare: true });
  var more = renderOpsFilteredBoard_(OPS_STATUS_CHANNELS_.more, { bare: true });
  var numbers = renderOpsContentNumbersHTML_(OPS_STATUS_CHANNELS_.common, false);
  var plan = '';
  try { plan = '<section class="ops-share-card ops-share-plan">' + renderOpsPlanStripHTML_() + '</section>'; } catch(ePlan){ plan = ''; }
  return renderShareCycleHTML_() + plan +
    '<section class="ops-share-card"><h2>대표 채널</h2><p class="ops-share-note">네이버 블로그, 인스타 @dr.park_dc.pt, 쓰레드 @dr.park_dc.pt. 신호등과 이번 주 목표 대비 발행 수입니다. 줄을 누르면 점검과 자세히가 열립니다.</p>' + board + '</section>' +
    renderOpsStatusExtrasHTML_('common') +
    opsFoldHtml_('channel-numbers', '게시 수 · 빠진 날 · 분석', numbers || '<p class="ops-share-note">게시 수를 불러오지 못했습니다.</p>') +
    (more ? opsFoldHtml_('channels-more', '확장 후보', more) : '');
}
function renderOpsBranchAdsHTML_(filter){
  if(typeof renderOpsMarketingPanelHTML_ !== 'function') return '';
  var blocks = [];
  if(filter !== 'jakjeon'){
    blocks.push('<h2 class="ops-share-h">약수점 광고</h2><section class="ops-share-card">' + renderOpsMarketingPanelHTML_('ops-y-26') + '</section>');
  }
  if(filter !== 'yaksu'){
    blocks.push('<h2 class="ops-share-h">인천점 광고</h2><section class="ops-share-card">' + renderOpsMarketingPanelHTML_('ops-j-26') + '</section>');
  }
  return blocks.join('');
}
function renderOpsBranchTabHTML_(filter){
  var filters = [['all', '전체'], ['yaksu', '약수점'], ['jakjeon', '인천점']].map(function(pair){
    var on = filter === pair[0];
    return '<button type="button" aria-pressed="' + (on ? 'true' : 'false') + '" onclick="setOpsBranchFilter_(\'' + pair[0] + '\')">' + pair[1] + '</button>';
  }).join('');
  var board = renderOpsFilteredBoard_(opsNewsChannelIds_(filter), { bare: true });
  var numbers = renderOpsContentNumbersHTML_(opsNewsContentIds_(filter), true);
  var adLights = renderOpsFilteredBoard_(OPS_STATUS_CHANNELS_.ads, { bare: true });
  return '<div class="ops-share-filters" role="group" aria-label="지점 필터">' + filters + '</div>' +
    '<section class="ops-share-card"><h2>지점 소식</h2><p class="ops-share-note">네이버 플레이스, 당근, 카카오 채널, 아파트너. 최근 게시일과 주간 목표, 신호등입니다. 줄을 누르면 발행 완료 체크와 자세히가 열립니다.</p>' + board + '</section>' +
    opsFoldHtml_('news-numbers-' + filter, '소식 게시 수 · 빠진 날', numbers || '<p class="ops-share-note">소식 게시 수를 불러오지 못했습니다.</p>') +
    '<p class="ops-share-note">네이버·구글·당근 광고 현황과 수동 입력·리포트입니다.</p>' +
    renderOpsBranchAdsHTML_(filter) +
    (adLights ? opsFoldHtml_('ads-lights', '광고 채널 신호', adLights) : '') +
    renderOpsStatusExtrasHTML_('branch', filter);
}
function renderOpsEduTabHTML_(){
  var board = renderOpsFilteredBoard_(OPS_STATUS_CHANNELS_.edu, { bare: true });
  var more = renderOpsFilteredBoard_(OPS_STATUS_CHANNELS_.eduMore, { bare: true });
  return renderShareCoursesHTML_() +
    '<section class="ops-share-card"><h2>교육 채널</h2>' + renderShareCafeNoteHTML_() +
    '<p class="ops-share-note">물작메 카페, 교육 카페 CMT·Re:Al·IFC, 인스타 공동 게시 @cmt_academy · @re.al_movement_official · @dr.face_ifc. 신호등과 이번 주 발행 수입니다.</p>' +
    board + '</section>' +
    (more ? opsFoldHtml_('edu-more', '교육 홍보 · 유튜브', more) : '');
}
function renderOpsPromoLayoutHTML_(){
  ensureOpsStatusStyles_();
  bindOpsStatusFold_();
  var tab = typeof getOpsPromoTab_ === 'function' ? getOpsPromoTab_() : 'common';
  if(tab !== 'common' && tab !== 'branch' && tab !== 'edu') tab = 'common';
  var filter = typeof getOpsBranchFilter_ === 'function' ? getOpsBranchFilter_() : 'all';
  var tabs = [{ id: 'common', label: '공통' }, { id: 'branch', label: '지점' }, { id: 'edu', label: '교육' }];
  var tabHtml = '<div role="tablist" class="ops-share-tabs" aria-label="현황">' + tabs.map(function(x){
    var on = x.id === tab;
    return '<button type="button" role="tab" id="ops-tab-' + x.id + '" aria-selected="' + (on ? 'true' : 'false') + '" onclick="setOpsPromoTab_(\'' + x.id + '\')">' + x.label + '</button>';
  }).join('') + '</div>';
  var label = tabs.filter(function(x){ return x.id === tab; })[0].label;
  var body = tab === 'branch' ? renderOpsBranchTabHTML_(filter) : (tab === 'edu' ? renderOpsEduTabHTML_() : renderOpsCommonTabHTML_());
  var setup = '<button type="button" class="ops-setup-link" onclick="selectOpsBranchFromNav_(\'yaksu\')">지점 셋팅</button>';
  return '<div class="ops-manual-wrap ops-share" data-ops-tab="' + tab + '" data-ops-branch="' + escapeHtml(filter) + '">' + tabHtml +
    '<div class="ops-share-head"><div class="ops-manual-title">현황 · ' + escapeHtml(label) + '</div>' + setup + '</div>' +
    body + '</div>';
}
window.renderOpsPromoLayoutHTML_ = renderOpsPromoLayoutHTML_;
window.renderShareCycleHTML_ = renderShareCycleHTML_;
window.opsNewsChannelIds_ = opsNewsChannelIds_;
window.shareCycleWeekIndex_ = shareCycleWeekIndex_;
window.shareDowIndexFromYmd_ = shareDowIndexFromYmd_;
