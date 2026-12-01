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
  if(document.getElementById('ops-status-styles')) return;
  var style = document.createElement('style');
  style.id = 'ops-status-styles';
  style.textContent = [
    '.ops-manual-wrap,.ops-review-panel,.ops-kw-panel,.ops-kw-group,.ops-plan-strip-wrap{max-width:100%;min-width:0}',
    '.ops-plan-row,.ops-md-code,.ops-md-table-wrap,.ops-status-table-wrap,.ops-kw-panel div{max-width:100%}',
    '.ops-plan-row,.ops-md-table-wrap,.ops-status-table-wrap{overflow-x:auto}',
    '.ops-fold{border:1px solid rgba(15,23,42,.12);border-radius:12px;margin:0 0 10px;background:#fff;overflow:hidden;max-width:100%}',
    '.ops-fold>summary{cursor:pointer;padding:12px 14px;font-weight:800;list-style:none}',
    '.ops-fold>summary::-webkit-details-marker{display:none}',
    '.ops-fold-body{padding:0 12px 12px}',
    '.ops-md-table-wrap,.ops-status-table-wrap{overflow-x:auto;max-width:100%;-webkit-overflow-scrolling:touch}',
    '.ops-md-table,.ops-status-table{width:100%;border-collapse:collapse;font-size:13px}',
    '.ops-md-table th,.ops-md-table td,.ops-status-table th,.ops-status-table td{border-bottom:1px solid rgba(15,23,42,.08);padding:6px 8px;text-align:left;vertical-align:top;word-break:keep-all}',
    '.ops-md-code{display:block;max-width:100%;overflow-x:auto;background:#F8FAFC;border-radius:8px;padding:8px;font-size:12px;white-space:pre-wrap;word-break:break-word}',
    '.ops-md p,.ops-md li{font-size:13px;line-height:1.55;margin:6px 0}',
    '.ops-measure-cards{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.ops-measure-card{border:1px solid rgba(15,23,42,.1);border-radius:10px;padding:10px}',
    '.ops-status-badge{display:inline-block;color:#fff;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:700}',
    '.blog-menu-hint{font-size:12px;color:#4B5563;line-height:1.45;margin:4px 0;word-break:keep-all}',
    '.draft-card .blog-menu-hint{margin:2px 0 0 22px}',
    '.card-branch-pick{font:inherit;font-size:11px;font-weight:700;border-radius:999px;border:1px solid #E5E7EB;padding:2px 6px;background:#F3F4F6;max-width:72px}',
    '.ops-note-box textarea{width:100%;box-sizing:border-box;font:inherit;font-size:13px;line-height:1.5;min-height:88px}',
    '@media (max-width:720px){.ops-measure-cards{grid-template-columns:1fr}}'
  ].join('');
  document.head.appendChild(style);
}
function opsFoldHtml_(id, title, body){
  var open = opsStatusFoldOpen_(id) ? ' open' : '';
  return '<details class="ops-fold" data-ops-fold="' + escapeHtml(id) + '"' + open + '>' +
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
  return String(s || '').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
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
  if(!tab || tab === 'mikadoc') return true;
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

function renderOpsStatusExtrasHTML_(tab){
  ensureOpsStatusStyles_();
  bindOpsStatusFold_();
  var html = '';
  if(tab === 'mikadoc'){
    html += opsFoldHtml_('handover', '업무 현황(인수인계)', '<div id="ops-handover-body">불러오는 중…</div>');
  }
  html += opsFoldHtml_('measure-' + tab, '마케팅 측정', renderMeasureSectionHtml_(tab));
  html += renderFactSheetHtml_(tab);
  html += renderKeywordSectionHtml_(tab);
  if(tab === 'mikadoc') html += renderNotesSectionHtml_();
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
