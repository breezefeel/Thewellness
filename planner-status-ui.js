/* 현황 탭 접이식 섹션. 열기·탭 전환은 이 기기 localStorage 만 바꾼다. */
var OPS_STATUS_UI_KEY_ = 'ht_ops_status_ui_v1';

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
    '.ops-md-table-wrap,.ops-status-table-wrap{overflow-x:auto}',
    '.ops-fold{border:1px solid rgba(15,23,42,.12);border-radius:12px;margin:0 0 10px;background:#fff;overflow-x:auto;overflow-y:hidden;max-width:100%;min-width:0}',
    '.ops-fold>summary{cursor:pointer;position:relative;padding:12px 36px 12px 14px;font-weight:800;list-style:none}',
    '.ops-fold>summary::-webkit-details-marker,.ops-fold>summary::marker{content:"";display:none}',
    '.ops-fold>summary::after{content:"▾";position:absolute;right:14px;top:50%;transform:translateY(-50%);font-size:15px;line-height:1;color:#1E3A5F;font-weight:800}',
    '.ops-fold[open]>summary::after{content:"▴"}',
    '.ops-fold-body{padding:0 12px 12px;max-width:100%;min-width:0}',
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
    '.ops-ch-row>span{min-width:0;flex:1}',
    '.ops-ch-chip{font-size:11px;font-weight:700;border-radius:999px;padding:1px 7px;background:#F3F4F6;color:#374151}',
    '.ops-ch-method-auto{background:#D1FAE5;color:#065F46}',
    '.ops-ch-method-audit{background:#DBEAFE;color:#1E3A8A}',
    '.ops-ch-method-manual{background:#E5E7EB;color:#374151}',
    '.ops-ads-compact .ops-ch-row{cursor:default}',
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
    '.ops-share-tabs{display:flex;gap:6px;padding:4px;margin:0 0 14px;border-radius:14px;background:rgba(29,62,153,.08)}',
    '.ops-share-tabs button{flex:1;appearance:none;border:0;border-radius:11px;padding:11px 10px;font:inherit;font-size:14px;font-weight:800;cursor:pointer;color:#1D3E99;background:transparent}',
    '.ops-share-tabs button[aria-selected="true"]{background:#1D3E99;color:#fff}',
    '.ops-share-tabs button:focus-visible,.ops-share-filters button:focus-visible,.ops-share-link:focus-visible{outline:2px solid #b06d1a;outline-offset:2px}',
    '.ops-share-card{background:#fff;border:1px solid rgba(15,23,42,.12);border-radius:16px;padding:16px 16px 14px;margin:0 0 12px}',
    '.ops-share-card h2,.ops-share-h{margin:0 0 8px;font-size:18px;letter-spacing:-.02em;font-weight:800}',
    '.ops-share-h{margin:4px 0 8px}',
    '.ops-share-note{color:#4b5563;font-size:13px;line-height:1.5;margin:0 0 8px}',
    '.ops-share-flow{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0;padding:0;list-style:none}',
    '.ops-share-flow li{background:#f3f4f6;border-radius:999px;padding:6px 10px;font-size:13px;font-weight:700}',
    '.ops-share-flow li span{color:#b06d1a;margin-right:4px}',
    '.ops-share-course{display:flex;flex-wrap:wrap;gap:4px 16px;padding:8px 0;border-bottom:1px solid rgba(15,23,42,.12)}',
    '.ops-share-course:last-child{border-bottom:0}',
    '.ops-share-course strong{flex:0 0 auto;min-width:6.5em;color:#0F6D67}',
    '.ops-share-news{font-size:16px;font-weight:800;letter-spacing:-.02em;margin:0 0 6px}',
    '.ops-share-link{display:inline-block;margin-top:10px;background:#1D3E99;color:#fff;text-decoration:none;border-radius:999px;padding:8px 14px;font-size:13px;font-weight:800}',
    '.ops-share-filters{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}',
    '.ops-share-filters button{border:1px solid rgba(15,23,42,.12);background:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-size:13px;font-weight:800;color:#1D3E99;cursor:pointer}',
    '.ops-share-filters button[aria-pressed="true"]{background:#1D3E99;color:#fff;border-color:#1D3E99}',
    '.ops-share .ops-plan-strip-wrap{margin:0}',
    '.ops-share .ops-ch-row{border:1px solid rgba(15,23,42,.08);border-radius:12px;margin:0 0 8px;padding:10px 12px;background:#fff;width:100%}',
    '.ops-share .ops-ch-group{margin:0}',
    '.ops-share .ops-fold{border-radius:16px}',
    '@media (max-width:720px){.ops-share-course strong{min-width:0}}'
  ].join('');
  document.head.appendChild(style);
}
function opsFoldHtml_(id, title, body, opts){
  opts = opts || {};
  var fid = 'ops-fold-' + escapeHtml(id);
  if(opts.expanded){
    return '<section class="ops-fold ops-fold-static" id="' + fid + '" data-ops-fold="' + escapeHtml(id) + '">' +
      '<h3 class="ops-fold-title">' + title + '</h3><div class="ops-fold-body">' + body + '</div></section>';
  }
  var open = opsStatusFoldOpen_(id) ? ' open' : '';
  return '<details class="ops-fold" id="' + fid + '" data-ops-fold="' + escapeHtml(id) + '"' + open + '>' +
    '<summary>' + title + '</summary><div class="ops-fold-body">' + body + '</div></details>';
}
function opsStatusLoggedIn_(){
  try {
    return !!(typeof PlannerSyncSupabase !== 'undefined' && PlannerSyncSupabase.cachedEmail && PlannerSyncSupabase.cachedEmail());
  } catch(e){ return false; }
}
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
function handoverBucket_(title){
  var t = String(title || '');
  if(/교육 과정|개강/.test(t)) return 'edu';
  if(/광고|팔로업/.test(t)) return 'branch';
  if(/자주 쓰는 위치/.test(t)) return 'split';
  return 'common';
}
function stripFixedPost_(body){
  return String(body || '').replace(/^\s*[-*]\s+[^\n]*고정 게시[^\n]*물작메[^\n]*$/m, '').replace(/\n{3,}/g, '\n\n');
}
function splitFixedPost_(md){
  var raw = '';
  String(md || '').split('\n').forEach(function(row){
    if(/고정 게시/.test(row) && /물작메/.test(row)) raw = row;
  });
  var text = raw.replace(/^\s*[-*]\s+/, '').replace(/\*\*/g, '');
  var mul = '';
  var apt = '';
  var tail = '';
  text.split(/다\.\s*/).forEach(function(part){
    var s = String(part || '').replace(/^\s+|\s+$/g, '');
    if(!s) return;
    if(!/다$/.test(s)) s += '다.';
    else if(!/\.$/.test(s)) s += '.';
    if(/물작메/.test(s)) mul = s;
    else if(/아파트너/.test(s)) apt = s;
    else tail = tail ? (tail + ' ' + s) : s;
  });
  if(tail){
    if(mul) mul += ' ' + tail;
    if(apt) apt += ' ' + tail;
  }
  return { mul: mul, apt: apt };
}
function filterLocationLines_(body, bucket){
  return String(body || '').split('\n').filter(function(line){
    var edu = /교육 카페|cafe\.naver\.com\/(ifc|ksnim|koreaposture)/.test(line);
    if(bucket === 'edu') return edu;
    return !edu;
  }).join('\n');
}
function handoverSectionsFor_(md, bucket){
  var split = splitHandoverSections_(md);
  var out = [];
  if(bucket === 'common' && String(split.intro || '').trim()) out.push({ title: '문서 안내', body: split.intro });
  (split.sections || []).forEach(function(sec){
    var kind = handoverBucket_(sec.title);
    if(kind === 'split'){
      if(bucket === 'common') return;
      var loc = filterLocationLines_(sec.body, bucket);
      if(String(loc).trim()) out.push({ title: sec.title, body: loc });
      return;
    }
    if(kind !== bucket) return;
    var body = sec.body;
    if(bucket === 'common' && /주간 스케줄/.test(sec.title)) body = stripFixedPost_(body);
    if(!String(body || '').trim()) return;
    out.push({ title: sec.title, body: body });
  });
  var fixed = splitFixedPost_(md);
  if(bucket === 'edu' && fixed.mul) out.unshift({ title: '물작메 카페 요일·양식', body: fixed.mul });
  if(bucket === 'branch' && fixed.apt) out.unshift({ title: '지점 소식 고정 게시', body: fixed.apt });
  return out;
}
function renderHandoverScopeHTML_(md, bucket, expanded){
  var sections = handoverSectionsFor_(md, bucket);
  if(!sections.length) return '<p class="ops-share-note">이 탭에 해당하는 인수인계 항목이 없습니다.</p>';
  return sections.map(function(sec, idx){
    var body = renderSimpleMarkdown_(sec.body);
    var id = 'handover-' + bucket + '-' + idx;
    return opsFoldHtml_(id, escapeHtml(sec.title), body, expanded ? { expanded: true } : null);
  }).join('');
}
function renderHandoverHtml_(md){
  return renderHandoverScopeHTML_(md, 'common', false) +
    renderHandoverScopeHTML_(md, 'branch', false) +
    renderHandoverScopeHTML_(md, 'edu', false);
}
var OPS_HANDOVER_MD_ = '';
var OPS_HANDOVER_LOAD_ = null;
function paintOpsHandoverHosts_(text){
  OPS_HANDOVER_MD_ = text || '';
  if(typeof document === 'undefined' || !document.querySelectorAll) return;
  var hosts = document.querySelectorAll('.ops-handover-body');
  for(var i = 0; i < hosts.length; i++){
    var host = hosts[i];
    var scope = host.getAttribute('data-handover-scope') || 'common';
    var expanded = host.getAttribute('data-expanded') === '1';
    host.innerHTML = renderHandoverScopeHTML_(OPS_HANDOVER_MD_, scope, expanded);
    host.setAttribute('data-loaded', '1');
  }
}
function loadOpsHandoverDoc_(){
  if(typeof document === 'undefined' || !document.querySelectorAll) return;
  var hosts = document.querySelectorAll('.ops-handover-body');
  if(!hosts.length) return;
  if(OPS_HANDOVER_MD_){
    paintOpsHandoverHosts_(OPS_HANDOVER_MD_);
    return;
  }
  if(OPS_HANDOVER_LOAD_) return;
  OPS_HANDOVER_LOAD_ = fetch('docs/업무현황.md', { cache: 'no-store' }).then(function(res){
    if(!res.ok) throw new Error('load');
    return res.text();
  }).then(function(text){
    paintOpsHandoverHosts_(text);
  }).catch(function(){
    OPS_HANDOVER_LOAD_ = null;
    var boxes = document.querySelectorAll('.ops-handover-body');
    for(var i = 0; i < boxes.length; i++){
      if(!boxes[i].getAttribute('data-loaded')) boxes[i].textContent = '문서를 불러오지 못했습니다.';
    }
  });
}
function renderOpsHandoverHostHTML_(scope, expanded){
  var title = scope === 'edu' ? '교육 운영' : (scope === 'branch' ? '지점 운영' : '업무 현황(인수인계)');
  return '<section class="ops-share-card ops-handover-card"><h2>' + title + '</h2>' +
    '<div class="ops-handover-body" data-handover-scope="' + scope + '" data-expanded="' + (expanded ? '1' : '0') + '">불러오는 중…</div></section>';
}

function opsBranchName_(branch){
  if(branch === 'yaksu') return '약수';
  if(branch === 'jakjeon') return '인천';
  if(branch === 'all') return '공통';
  return branch || '';
}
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
function renderOpsOperatingLinesHTML_(part){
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
  var time = '<section class="ops-share-card" data-share-source="share-data.js"><h2>게시 시각</h2><p>' + escapeHtml(s.timeNote || '') + '</p></section>';
  var insta = '<section class="ops-share-card"><h2>인스타 공동 게시</h2><p>' + escapeHtml(data.instagram || '') + '</p></section>';
  var newsCard = '<section class="ops-share-card"><h2>소식 끝 줄</h2><p class="ops-share-news">' + escapeHtml(news.movement || '') + '</p><p class="ops-share-note">' + escapeHtml(news.note || '') + face + '</p></section>';
  var flowCard = '<section class="ops-share-card"><h2>콘텐츠 제작 흐름</h2><ol class="ops-share-flow">' + flow + '</ol></section>';
  var shareCard = '<section class="ops-share-card"><h2>지점 원장용 공유 페이지</h2><p class="ops-share-note">다른 지점 원장이 운영 방식을 보는 페이지입니다.</p>' +
    '<a class="ops-share-link" href="share.html" target="_blank" rel="noopener">지점 원장용 공유 페이지</a></section>';
  if(part === 'common') return time + insta + flowCard;
  if(part === 'branch') return newsCard + shareCard;
  return time + insta + newsCard + flowCard.replace('</section>', '<a class="ops-share-link" href="share.html" target="_blank" rel="noopener">지점 원장용 공유 페이지</a></section>') ;
}
function renderOpsStatusExtrasHTML_(tab, filter){
  ensureOpsStatusStyles_();
  bindOpsStatusFold_();
  if(tab === 'branch'){
    var key = filter === 'yaksu' || filter === 'jakjeon' ? filter : 'mikadoc';
    return renderFactSheetHtml_(key) + renderKeywordSectionHtml_(key);
  }
  return '';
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
  try {
    if(typeof saveFocusedReviewStatus_ === 'function') saveFocusedReviewStatus_(draftId);
    else saveFocusedDraftChange_(draftId);
  } catch(eSave){}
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
var OPS_CH_COLORS_ = { green: '#047857', yellow: '#CA8A04', red: '#DC2626', unset: '#9CA3AF', prep: '#64748B', idle: '#64748B' };
var opsChannelChecks_ = {};
function opsTodayYmd_(){
  var dt = new Date();
  var p = function(n){ return String(n).padStart(2, '0'); };
  return dt.getFullYear() + '-' + p(dt.getMonth() + 1) + '-' + p(dt.getDate());
}
var OPS_POST_FORMATS_ = ['릴스', '캐러셀', '단일 글', '타래', '블로그'];
var OPS_POST_ORIGINS_ = ['원본', '재가공'];
var OPS_WEEK_REVIEW_ID_ = 'weekreview';
function opsClipText_(value, max){
  var text = String(value == null ? '' : value).replace(/^\s+|\s+$/g, '');
  if(max && text.length > max) text = text.slice(0, max);
  return text;
}
function opsNormalizePostFormat_(value){
  var text = opsClipText_(value, 20);
  return OPS_POST_FORMATS_.indexOf(text) >= 0 ? text : '';
}
function opsNormalizePostOrigin_(value){
  var text = opsClipText_(value, 20);
  if(text === '원본' || text === 'original') return '원본';
  if(text === '재가공' || text === 'rework' || text === 'repurpose') return '재가공';
  return '';
}
function opsChannelBaseId_(rowKey){
  var id = String(rowKey || '');
  if(/_yaksu$/.test(id) || /_jakjeon$/.test(id)) return id.replace(/_(yaksu|jakjeon)$/, '');
  return id;
}
function opsChannelPublishKey_(channelId){
  var id = opsChannelBaseId_(channelId);
  if(id === 'blog') return 'blog';
  if(id.indexOf('ig_') === 0) return 'insta';
  if(id === 'threads') return 'threads';
  return '';
}
function opsLatestPublishedDraft_(channelId){
  var key = opsChannelPublishKey_(channelId);
  if(!key || typeof state === 'undefined' || !state || !state.published) return null;
  var best = null;
  Object.keys(state.published).forEach(function(draftId){
    var pub = state.published[draftId];
    if(!pub || !pub.tabPublished || !pub.tabPublished[key]) return;
    var stamp = pub.tabPublished[key];
    var ms = typeof stamp === 'number' ? stamp : Date.parse(stamp);
    if(isNaN(ms) && pub.savedAt) ms = Date.parse(pub.savedAt);
    if(isNaN(ms)) ms = 0;
    if(!best || ms >= best.ms) best = { draftId: draftId, pub: pub, ms: ms, key: key };
  });
  return best;
}
function opsDraftContentSafe_(draftId){
  if(!draftId) return null;
  try {
    if(typeof getDraftContent_ === 'function') return getDraftContent_(draftId);
  } catch(eContent){}
  try {
    var pub = state && state.published && state.published[draftId];
    return (pub && pub.content) || null;
  } catch(ePub){ return null; }
}
function opsTextHasExternalLink_(text){
  return /https?:\/\/[^\s)]+/i.test(String(text || ''));
}
function opsDraftHasExternalLink_(content, channelId){
  if(!content || typeof content !== 'object') return false;
  var id = opsChannelBaseId_(channelId);
  var bits = [];
  if(id === 'blog' && content.blog){
    bits.push(content.blog.cta, content.blog.draft, content.blog.body, content.blog.footer);
  } else if(id.indexOf('ig_') === 0 && content.insta){
    bits.push(content.insta.caption, content.insta.reelCaption, content.insta.hook);
  } else if(id === 'threads' && content.threads){
    bits.push(content.threads.body, content.threads.comment, content.threads.text);
  } else if(id === 'link_hub'){
    return true;
  }
  return bits.some(opsTextHasExternalLink_);
}
function opsInferPostFormat_(channelId, content){
  var id = opsChannelBaseId_(channelId);
  if(id === 'blog') return '블로그';
  if(id === 'threads'){
    var comment = content && content.threads ? String(content.threads.comment || '').replace(/^\s+|\s+$/g, '') : '';
    return comment ? '타래' : '단일 글';
  }
  if(id.indexOf('ig_') === 0){
    var ig = content && content.insta ? content.insta : {};
    if(ig.format === 'carousel' || (Array.isArray(ig.carousel) && ig.carousel.length)) return '캐러셀';
    if(String(ig.reelCaption || '').replace(/^\s+|\s+$/g, '') || String(ig.reelCoverFilename || '').replace(/^\s+|\s+$/g, '')) return '릴스';
    return '캐러셀';
  }
  return '';
}
function opsInferPostOrigin_(channelId, tabPublished){
  var key = opsChannelPublishKey_(channelId);
  if(!key || !tabPublished || typeof tabPublished !== 'object') return '';
  var publishedKeys = Object.keys(tabPublished).filter(function(k){ return !!tabPublished[k]; });
  if(!publishedKeys.length) return '';
  if(key === 'blog') return '원본';
  if(tabPublished.blog && key !== 'blog') return '재가공';
  return publishedKeys.length === 1 ? '원본' : '재가공';
}
function opsDefaultHasExternalLink_(channelId){
  var id = opsChannelBaseId_(channelId);
  return id === 'blog' || id === 'threads' || id === 'link_hub';
}
function opsResolvePostTags_(rowKey, care){
  care = care && typeof care === 'object' ? care : {};
  var latest = opsLatestPublishedDraft_(rowKey);
  var content = latest ? opsDraftContentSafe_(latest.draftId) : null;
  var format = opsNormalizePostFormat_(care.postFormat) || opsInferPostFormat_(rowKey, content);
  var origin = opsNormalizePostOrigin_(care.postOrigin) || (latest ? opsInferPostOrigin_(rowKey, latest.pub && latest.pub.tabPublished) : '');
  var inferredLink = latest ? opsDraftHasExternalLink_(content, rowKey) : opsDefaultHasExternalLink_(rowKey);
  var hasExternalLink = care.hasExternalLink === true || care.hasExternalLink === false ? !!care.hasExternalLink : inferredLink;
  return {
    format: format,
    origin: origin,
    hasExternalLink: hasExternalLink,
    ctaUtm: !!care.ctaUtm
  };
}
function opsEmptyWeekReview_(){
  return {
    causeHypothesis: '',
    qualitativeSignals: '',
    experiment: { metric: '', hypothesis: '', test: '', criteria: '' }
  };
}
function opsNormalizeWeekReview_(raw){
  var src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  var exp = src.experiment && typeof src.experiment === 'object' && !Array.isArray(src.experiment) ? src.experiment : {};
  return {
    causeHypothesis: opsClipText_(src.causeHypothesis, 200),
    qualitativeSignals: opsClipText_(src.qualitativeSignals, 200),
    experiment: {
      metric: opsClipText_(exp.metric, 80),
      hypothesis: opsClipText_(exp.hypothesis, 200),
      test: opsClipText_(exp.test, 200),
      criteria: opsClipText_(exp.criteria, 200)
    }
  };
}
function readOpsWeekReview_(){
  try {
    return opsNormalizeWeekReview_(readChannelCare_(OPS_WEEK_REVIEW_ID_));
  } catch(eRead){
    return opsEmptyWeekReview_();
  }
}
function opsWeekReviewSummaryLines_(review){
  review = opsNormalizeWeekReview_(review);
  var lines = [];
  lines.push('[이번 주 상위/하위 1건 원인 가설]');
  lines.push('- ' + (review.causeHypothesis || '없음'));
  lines.push('');
  lines.push('[다음 주 좁은 실험 1건]');
  lines.push('- 변화 지표: ' + (review.experiment.metric || '없음'));
  lines.push('- 가설: ' + (review.experiment.hypothesis || '없음'));
  lines.push('- 테스트 내용: ' + (review.experiment.test || '없음'));
  lines.push('- 판정 기준: ' + (review.experiment.criteria || '없음'));
  lines.push('');
  lines.push('[이번 주 반복 질문·댓글·DM 키워드]');
  lines.push('- ' + (review.qualitativeSignals || '없음'));
  return lines;
}
function opsPostFormatFilter_(){
  var bag = readOpsStatusUi_();
  return opsNormalizePostFormat_(bag.postFormatFilter);
}
function opsChannelMatchesFormat_(rowKey, format){
  format = opsNormalizePostFormat_(format);
  if(!format) return true;
  var tags = opsResolvePostTags_(rowKey, typeof readChannelCare_ === 'function' ? readChannelCare_(rowKey) : {});
  return tags.format === format;
}
function opsPostTagSelectHTML_(rowKey, field, current, options, emptyLabel){
  var opts = ['<option value="">' + escapeHtml(emptyLabel || '기록 안 함') + '</option>'].concat((options || []).map(function(label){
    return '<option value="' + escapeHtml(label) + '"' + (current === label ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
  })).join('');
  return '<select class="ops-post-tag-select" data-post-tag="' + escapeHtml(field) + '" data-post-channel="' + escapeHtml(rowKey) + '" aria-label="' + escapeHtml(field === 'origin' ? '원본/재가공' : '포맷') + '" onchange="saveOpsPostTag_(\'' + String(rowKey).replace(/'/g, '') + '\',\'' + field + '\', this.value)">' + opts + '</select>';
}
function renderOpsPostTagCellsHTML_(rowKey){
  var care = {};
  try { care = typeof readChannelCare_ === 'function' ? readChannelCare_(rowKey) : {}; } catch(eCare){ care = {}; }
  var tags = opsResolvePostTags_(rowKey, care);
  var formatCell = '<td class="ops-post-tag-cell" data-metric="format">' + opsPostTagSelectHTML_(rowKey, 'format', tags.format, OPS_POST_FORMATS_, '포맷') + '</td>';
  var originCell = '<td class="ops-post-tag-cell" data-metric="origin">' + opsPostTagSelectHTML_(rowKey, 'origin', tags.origin, OPS_POST_ORIGINS_, '원본/재가공') + '</td>';
  var ctaCell = '<td class="ops-post-tag-cell" data-metric="cta">';
  if(tags.hasExternalLink){
    ctaCell += '<label class="ops-post-cta"><input type="checkbox" data-post-cta="' + escapeHtml(rowKey) + '"' + (tags.ctaUtm ? ' checked' : '') + ' onchange="saveOpsPostTag_(\'' + String(rowKey).replace(/'/g, '') + '\',\'ctaUtm\', this.checked)"> CTA/UTM</label>';
  } else {
    ctaCell += '<span class="ops-post-cta-none">—</span>';
  }
  ctaCell += '</td>';
  return { html: formatCell + originCell + ctaCell, tags: tags };
}
function renderOpsFormatFilterHTML_(){
  var current = opsPostFormatFilter_();
  var buttons = [['', '전체 포맷']].concat(OPS_POST_FORMATS_.map(function(label){ return [label, label]; })).map(function(pair){
    var on = current === pair[0];
    return '<button type="button" class="ops-tool-btn' + (on ? ' is-on' : '') + '" data-format-filter-btn="' + escapeHtml(pair[0] || 'all') + '" aria-pressed="' + (on ? 'true' : 'false') + '" onclick="setOpsPostFormatFilter_(\'' + pair[0] + '\')">' + escapeHtml(pair[1]) + '</button>';
  }).join('');
  return '<div class="ops-format-filter" data-format-filter="' + escapeHtml(current || 'all') + '"><span>동일 포맷 비교</span>' + buttons + '</div>';
}
function applyOpsPostTableFilters_(){
  if(typeof document === 'undefined' || !document.querySelectorAll) return;
  var format = opsPostFormatFilter_();
  var wraps = document.querySelectorAll('.ops-post-table-wrap');
  for(var w = 0; w < wraps.length; w++){
    var wrap = wraps[w];
    wrap.setAttribute('data-format-filter', format || 'all');
    var alertOn = wrap.getAttribute('data-alert-filter') === '1';
    var rows = wrap.querySelectorAll('tr[data-content-channel]');
    for(var i = 0; i < rows.length; i++){
      var row = rows[i];
      var formatOk = !format || row.getAttribute('data-post-format') === format;
      var alertOk = !alertOn || !!row.getAttribute('data-post-alert');
      row.style.display = formatOk && alertOk ? '' : 'none';
    }
  }
}
function renderOpsWeekReviewHTML_(){
  var review = readOpsWeekReview_();
  return '<section class="ops-week-review" id="ops-week-review" data-week-review="1">' +
    '<h3>이번 주 원인 가설 · 다음 주 실험</h3>' +
    '<label>이번 주 상위/하위 1건 원인 가설 (1줄)<input type="text" id="ops-week-cause" data-week-review-field="cause" maxlength="200" value="' + escapeHtml(review.causeHypothesis) + '" placeholder="예: 릴스 훅이 상황 공감보다 설명으로 시작함"></label>' +
    '<fieldset class="ops-week-experiment"><legend>다음 주 좁은 실험 1건</legend>' +
      '<label>변화 지표<input type="text" id="ops-week-exp-metric" data-week-review-field="metric" maxlength="80" value="' + escapeHtml(review.experiment.metric) + '" placeholder="예: 릴스 저장·공유"></label>' +
      '<label>가설<input type="text" id="ops-week-exp-hypothesis" data-week-review-field="hypothesis" maxlength="200" value="' + escapeHtml(review.experiment.hypothesis) + '" placeholder="예: 상황 공감 훅이 도달을 올린다"></label>' +
      '<label>테스트 내용<input type="text" id="ops-week-exp-test" data-week-review-field="test" maxlength="200" value="' + escapeHtml(review.experiment.test) + '" placeholder="예: 같은 주제 릴스 2편 훅만 바꿈"></label>' +
      '<label>판정 기준<input type="text" id="ops-week-exp-criteria" data-week-review-field="criteria" maxlength="200" value="' + escapeHtml(review.experiment.criteria) + '" placeholder="예: 저장·공유가 직전 주보다 높으면 유지"></label>' +
    '</fieldset>' +
    '<label>이번 주 반복 질문·댓글·DM 키워드 (1~2개)<textarea id="ops-week-signals" data-week-review-field="signals" rows="2" maxlength="200" placeholder="예: 주차, 첫 방문 준비물">' + escapeHtml(review.qualitativeSignals) + '</textarea></label>' +
    '<button type="button" class="ops-tool-btn" id="ops-week-review-save" data-week-review-save="1" onclick="saveOpsWeekReview_()">원인·실험·정성 신호 저장</button>' +
    '</section>';
}
function opsDaysSince_(iso){
  var ms = typeof iso === 'number' ? iso : Date.parse(iso);
  if(typeof ms !== 'number' || isNaN(ms)) return null;
  return Math.floor((Date.now() - ms) / 86400000);
}
function channelSeedCare_(id){
  var board = (typeof getOpsMarketingSeed_ === 'function' && getOpsMarketingSeed_().channelBoard) || {};
  var list = board.channels || [];
  var care = {};
  for(var i = 0; i < list.length; i++){
    var ch = list[i];
    if(!ch || ch.id !== id) continue;
    if(ch.lastPublishedAt) care.lastPublishedAt = String(ch.lastPublishedAt);
    if(ch.memo) care.memo = String(ch.memo);
    break;
  }
  return care;
}
function mergeChannelCare_(id, saved){
  saved = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  var seed = channelSeedCare_(id);
  var out = {};
  Object.keys(seed).forEach(function(key){ out[key] = seed[key]; });
  Object.keys(saved).forEach(function(key){ out[key] = saved[key]; });
  return out;
}
function readChannelCare_(id){
  var om = typeof getOpsManualState_ === 'function' ? getOpsManualState_() : { notes: {} };
  var raw = om.notes && om.notes['ch-' + id];
  if(!raw) return mergeChannelCare_(id, {});
  try {
    var parsed = JSON.parse(raw);
    return mergeChannelCare_(id, parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {});
  } catch(e){ return mergeChannelCare_(id, {}); }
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
function channelDayKey_(ms){
  var d = new Date(ms);
  if(isNaN(d.getTime())) return '';
  var p = function(n){ return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function channelPostMs_(raw){
  if(raw == null || raw === true || raw === false) return NaN;
  if(typeof raw === 'number') return isFinite(raw) ? raw : NaN;
  var s = String(raw).trim();
  if(!s) return NaN;
  var ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(ymd) return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0, 0).getTime();
  var ms = Date.parse(s);
  if(!isNaN(ms)) return ms;
  if(typeof PlannerSyncRules !== 'undefined' && PlannerSyncRules.plannerParsePublishStamp) return PlannerSyncRules.plannerParsePublishStamp(s, NaN);
  return NaN;
}
/** 플래너 카드의 발행완료·예약(오늘 이전은 게시, 이후 7일은 예약)과 직접 표시. 지점 소식은 약수 작성창 기록만 붙인다. */
function collectChannelPostSignals_(ch, care){
  var posts = [];
  var scheduled = 0;
  var keys = (ch && ch.keys) || [];
  var published = (typeof state !== 'undefined' && state && state.published) ? state.published : null;
  var skipPlanner = !!(ch && ch.branch && ch.branch !== 'yaksu');
  if(published && keys.length && !skipPlanner){
    var now = Date.now();
    var horizon = now + 7 * 86400000;
    Object.keys(published).forEach(function(id){
      var pub = published[id];
      if(!pub) return;
      var catId = pub.catId != null ? Number(pub.catId) : null;
      if((catId == null || isNaN(catId)) && typeof getCatIdFromDraftId_ === 'function'){
        try { catId = Number(getCatIdFromDraftId_(id)); } catch(eCat){ catId = null; }
      }
      if(ch.cats && ch.cats.length && catId != null && !isNaN(catId) && ch.cats.indexOf(catId) < 0) return;
      keys.forEach(function(key){
        var raws = [];
        var tp = pub.tabPublished && pub.tabPublished[key];
        if(tp && tp !== true) raws.push(tp);
        var plan = pub.channelPlan && pub.channelPlan[key];
        if(plan && plan.at) raws.push(plan.at);
        var er = pub.externalReserve && pub.externalReserve[key];
        if(er && er.at) raws.push(er.at);
        var todayKey = channelDayKey_(now);
        var bestPast = NaN;
        var future = false;
        raws.forEach(function(raw){
          var ms = channelPostMs_(raw);
          var day = channelDayKey_(ms);
          if(!day) return;
          if(day <= todayKey){
            if(isNaN(bestPast) || ms > bestPast) bestPast = ms;
          } else if(ms <= horizon) future = true;
        });
        if(!isNaN(bestPast)) posts.push({ ms: bestPast, key: id + ':' + key });
        else if(future) scheduled += 1;
      });
    });
  }
  var seenDraft = {};
  posts.forEach(function(p){
    var id = String(p.key || '').split(':')[0];
    if(id) seenDraft[id] = true;
  });
  (care && care.marks || []).forEach(function(mark, i){
    if(!mark || !mark.at) return;
    if(mark.draftId && seenDraft[mark.draftId]) return;
    posts.push({ at: mark.at, key: 'mark:' + (mark.draftId || i) });
  });
  (care && care.copies || []).forEach(function(copy, i){
    if(copy && copy.at) posts.push({ at: copy.at, key: 'copy:' + i });
  });
  return { posts: posts, scheduled: scheduled };
}
function blogRssSignals_(){
  var posts = [];
  try {
    var om = typeof getOpsManualState_ === 'function' ? getOpsManualState_() : null;
    var report = om && om.keywordAds && om.keywordAds['ops-m-26'] && om.keywordAds['ops-m-26'].report;
    posts = (report && report.blog && report.blog.posts) || [];
  } catch(eRss){ posts = []; }
  var now = Date.now();
  var last = null;
  var n7 = 0;
  posts.forEach(function(p){
    var ms = channelPostMs_(p && p.at);
    if(isNaN(ms)) return;
    if(last == null || ms > last) last = ms;
    if(ms <= now + 86400000 && now - ms < 7 * 86400000) n7 += 1;
  });
  return { last: last, n7: posts.length ? n7 : null };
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
function readKeywordAdsReport_(itemId){
  try {
    var om = typeof getOpsManualState_ === 'function' ? getOpsManualState_() : null;
    var cur = om && om.keywordAds && om.keywordAds[itemId];
    return (cur && cur.report && typeof cur.report === 'object') ? cur.report : null;
  } catch(eRep){ return null; }
}
function channelAdsInput_(ch){
  var which = ch.id === 'ads_google' ? 'google' : 'naver';
  var reps = [];
  ['ops-y-26', 'ops-j-26'].forEach(function(id){
    var rep = readKeywordAdsReport_(id);
    if(rep && rep[which]) reps.push(rep);
  });
  var base = { kind: 'ads', enabled: true, established: true, hasAnyRecord: false, checkMethod: (ch && ch.checkMethod) || '' };
  if(!reps.length) return base;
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
  return { kind: 'ads', enabled: true, established: true, hasAnyRecord: true, accountProblem: problem, reportAge: age, checkMethod: base.checkMethod };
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
  var newest = newestManualMark_(care);
  var signals = collectChannelPostSignals_(ch, care);
  var statLast = stat && stat.last ? stat.last : null;
  var statN7 = stat && stat.n7 != null ? stat.n7 : null;
  if(ch.id === 'blog'){
    var rss = blogRssSignals_();
    if(rss.last && (statLast == null || rss.last > statLast)) statLast = rss.last;
    if(rss.n7 != null) statN7 = statN7 == null ? rss.n7 : Math.max(statN7, rss.n7);
  }
  var resolved = { lastMs: statLast, n7: statN7 || 0, hasPublish: statLast != null || (statN7 || 0) > 0 };
  if(typeof PlannerStatusRules !== 'undefined' && PlannerStatusRules.resolveChannelPublish){
    resolved = PlannerStatusRules.resolveChannelPublish({
      now: Date.now(),
      lastPublishedAt: care && care.lastPublishedAt,
      recent7dCount: care && care.recent7dCount,
      memo: (care && care.memo) || '',
      statLast: statLast,
      statN7: statN7,
      posts: signals.posts
    });
  }
  var scheduled = signals.scheduled;
  var checkedAt = care && care.checkedAt;
  var lastPostDays = resolved.lastMs != null ? Math.max(0, opsDaysSince_(resolved.lastMs)) : (stat && stat.days != null ? stat.days : null);
  var input = {
    enabled: enabled,
    established: !!ch.established,
    kind: ch.kind || '',
    checkMethod: ch.checkMethod || '',
    checkedAt: checkedAt || '',
    checkAgeDays: checkedAt ? opsDaysSince_(checkedAt) : null,
    perWeek: ch.perWeek || 0,
    n7: resolved.n7 || 0,
    scheduled: scheduled,
    lastMs: resolved.lastMs,
    lastPostDays: lastPostDays,
    manualDoneDays: newest ? opsDaysSince_(newest.at) : null,
    hasAnyRecord: !!(ch.established || checkedAt || resolved.hasPublish || (stat && stat.last) || copies.length || newest),
    profileIssue: channelProfileIssue_(ch),
    profileReason: '프로필 점검 필요',
    copyWaiting: false,
    accountProblem: false
  };
  var target = input.perWeek >= 1 ? Math.round(input.perWeek) : 0;
  if(ch.manualPost && checkedAt && target && input.n7 > 0 && input.n7 < target && !scheduled && channelReady_(ch)) input.copyWaiting = true;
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
  try { applyOpsPostTableFilters_(); } catch(eFilter){}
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
  opsArchivePriorWeek_(care, new Date().toISOString());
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
function channelMethodBadge_(ch){
  var method = ch && ch.checkMethod;
  if(method !== 'auto' && method !== 'audit' && method !== 'manual') return '';
  var label = method === 'auto' ? '자동' : (method === 'audit' ? '점검' : '수동');
  return '<span class="ops-ch-chip ops-ch-method ops-ch-method-' + method + '">' + label + '</span>';
}
function formatOpsMd_(value){
  if(value == null || value === '') return '';
  if(typeof value === 'number'){
    var d = new Date(value);
    if(isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  var s = String(value);
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if(m) return Number(m[2]) + '/' + Number(m[3]);
  var ms = Date.parse(s);
  if(isNaN(ms)) return '';
  var dt = new Date(ms);
  return (dt.getMonth() + 1) + '/' + dt.getDate();
}
function opsNormalizeDecision_(raw){
  raw = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  var choice = raw.choice === 'keep' || raw.choice === 'revise' || raw.choice === 'test' ? raw.choice : '';
  return {
    choice: choice,
    firstAction: String(raw.firstAction || '').replace(/^\s+|\s+$/g, ''),
    owner: String(raw.owner || '').replace(/^\s+|\s+$/g, ''),
    resultCheckOn: opsYmdInput_(raw.resultCheckOn),
    result: String(raw.result || '').replace(/^\s+|\s+$/g, '')
  };
}
function opsDecisionChoiceLabel_(choice){
  if(choice === 'keep') return '유지';
  if(choice === 'revise') return '수정';
  if(choice === 'test') return '시험';
  return '';
}
function opsDecisionOverdue_(care, today){
  var decision = opsNormalizeDecision_(care && care.decision);
  var day = today || (typeof opsTodayYmd_ === 'function' ? opsTodayYmd_() : '');
  if(typeof PlannerStatusRules !== 'undefined' && PlannerStatusRules.decisionResultOverdue){
    return PlannerStatusRules.decisionResultOverdue(decision.resultCheckOn, decision.result, day);
  }
  return !!(decision.resultCheckOn && day && decision.resultCheckOn < day && !decision.result);
}
function opsNormalizeProfileCheck_(raw){
  raw = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    bio: !!raw.bio,
    pinned: !!raw.pinned,
    links: !!raw.links,
    highlights: !!raw.highlights,
    newFeature: !!raw.newFeature,
    checkedAt: raw.checkedAt ? String(raw.checkedAt) : ''
  };
}
function opsProfileCheckOverdue_(care, nowMs){
  var profile = opsNormalizeProfileCheck_(care && care.profileCheck);
  if(!profile.checkedAt) return true;
  if(typeof PlannerStatusRules !== 'undefined' && PlannerStatusRules.checkPastLimit){
    return PlannerStatusRules.checkPastLimit(profile.checkedAt, nowMs || Date.now(), 30);
  }
  var ms = Date.parse(profile.checkedAt);
  if(!isFinite(ms)) return true;
  return ((nowMs || Date.now()) - ms) > 30 * 86400000;
}
function opsProfileWarnText_(care){
  var profile = opsNormalizeProfileCheck_(care && care.profileCheck);
  if(!profile.checkedAt) return '프로필 점검 미확인';
  if(opsProfileCheckOverdue_(care)) return '프로필 점검 30일 지남';
  return '';
}
function channelActivityLine_(row){
  var last = row && row.input && row.input.lastMs;
  var checked = row && row.care && row.care.checkedAt;
  var pub = last ? formatOpsMd_(last) : '-';
  var chk = checked ? formatOpsMd_(checked) : '미확인';
  var warn = opsDecisionOverdue_(row && row.care) ? ' · 결과 확인 지연' : '';
  return '최근 게시일 ' + pub + ' · 최근 점검일 ' + chk + warn;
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
  if(opts.attention) built = built.filter(opsChannelNeedsAttention_);
  if(!built.length){
    if(opts.attention) return '<p class="ops-share-note ops-attention-empty">주의 채널이 없습니다.</p>';
    return '';
  }
  function rowHTML_(row){
    var ch = row.ch;
    var color = OPS_CH_COLORS_[row.light.color] || '#9CA3AF';
    var mode = ch.botPost ? '봇 게시 가능' : (ch.manualPost ? '직접 게시' : '');
    var goal = ch.perWeek >= 1 ? '<span class="ops-ch-chip">주 ' + Math.round(ch.perWeek) + '회</span>' : '';
    var hot = opsChannelNeedsAttention_(row) ? ' ops-ch-hot' : '';
    var runLabel = opsRunStatusLabel_(row.care && row.care.runStatus);
    var runChip = runLabel ? ('<span class="ops-ch-chip">' + escapeHtml(runLabel) + '</span> ') : '';
    var collabChip = '';
    if(OPS_COLLAB_IDS_.indexOf(ch.id) >= 0 && row.care && (row.care.collab === 'pending' || row.care.collab === 'check')){
      collabChip = '<span class="ops-ch-chip">공동 ' + escapeHtml(opsCollabLabel_(row.care.collab)) + '</span> ';
    }
    return '<div class="ops-ch-item' + hot + '"><button type="button" class="ops-ch-row" data-channel="' + escapeHtml(ch.id) + '" data-check-method="' + escapeHtml(ch.checkMethod || '') + '" onclick="toggleOpsChannelOpen_(\'' + ch.id + '\')">' +
      '<i class="ops-ch-dot" style="background:' + color + '"></i>' +
      '<span><span class="ops-ch-name">' + escapeHtml(ch.label) + '</span> ' +
      channelMethodBadge_(ch) + ' ' +
      runChip + collabChip +
      channelWeekCountHTML_(row) + ' ' + goal +
      (mode ? ' <span class="ops-ch-chip">' + mode + '</span>' : '') +
      (row.light.color === 'prep' ? ' <span class="ops-ch-chip">준비 중</span>' : '') +
      (row.light.color === 'unset' ? ' <span class="ops-ch-chip">미설정</span>' : '') +
      (row.light.color === 'idle' ? ' <span class="ops-ch-chip">미확인</span>' : '') +
      '<div class="ops-ch-reason">' + escapeHtml(row.light.reason) + '</div>' +
      '<div class="ops-ch-reason">' + escapeHtml(channelActivityLine_(row)) + '</div></span></button>' +
      (openMap[ch.id] ? renderChannelDetail_(row) : '') + '</div>';
  }
  var tasks = opts.hideTasks ? '' : renderChannelTasks_(built, today);
  if(opts.bare) return '<div class="ops-ch-group ops-share-ch">' + built.map(rowHTML_).join('') + '</div>' + tasks;
  var html = '<div class="ops-review-group ops-kw-group"><div class="ops-review-group-title"><strong>' + escapeHtml(opts.title || '채널 현황') + '</strong> <span class="ops-review-group-hint">' + escapeHtml(opts.hint || '신호등과 이번 주 발행 수입니다. 줄을 누르면 자세히가 열립니다.') + '</span></div>';
  var groups = opts.title ? [{ id: '_one', title: opts.title }] : (board.groups || []);
  groups.forEach(function(group){
    var list = opts.title ? built : built.filter(function(row){ return row.ch.group === group.id; });
    if(!list.length) return;
    var counts = { green: 0, yellow: 0, red: 0, unset: 0, prep: 0, idle: 0 };
    list.forEach(function(row){ if(counts[row.light.color] != null) counts[row.light.color] += 1; });
    html += '<section class="ops-ch-group"><div class="ops-ch-head"><strong>' + escapeHtml(opts.title ? '' : group.title) + '</strong><span class="ops-ch-chip">초록 ' + counts.green + ' · 노랑 ' + counts.yellow + ' · 빨강 ' + counts.red + (counts.unset ? ' · 회색 ' + counts.unset : '') + (counts.idle ? ' · 미확인 ' + counts.idle : '') + '</span></div>';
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
  var published = '';
  if(ch.manualPost){
    var weekOn = opsStatusWeekPublished_(care);
    published = '<label class="ops-status-pub"><input type="checkbox"' + (weekOn ? ' checked' : '') + ' onchange="toggleOpsStatusPublished_(\'' + ch.id + '\', this.checked)"> 이번 주 발행 완료</label>' +
      '<p class="ops-ch-reason">이 채널에 이번 주 올렸다고 남깁니다. 글 카드의 발행 완료와 같이 저장됩니다.</p>';
  }
  var next = care.checkedAt ? PlannerStatusRules.ymdAdd(String(care.checkedAt).slice(0, 10), 7) : '';
  var when = channelActivityLine_(row) + (next ? (' · 다음 점검 ' + next.slice(5).replace('-', '/')) : '');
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
  return '<div class="ops-ch-detail">' + note + '<p class="ops-ch-reason">' + escapeHtml(when) + '</p>' + trend + published + link + owner + checks +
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
  return ' · ' + channelActivityLine_(row);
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
  common: ['blog', 'ig_park', 'threads', 'link_hub'],
  news: ['place_yaksu', 'place_jakjeon', 'karrot_yaksu', 'karrot_jakjeon', 'kakao_yaksu', 'kakao_jakjeon', 'aptner'],
  edu: ['cafe_muljak', 'cafe_cmt', 'cafe_real', 'cafe_ifc', 'ig_cmt', 'ig_movement', 'ig_face'],
  eduMore: ['youtube', 'edu_goodjob', 'edu_hoho', 'edu_pilali', 'edu_undongin', 'edu_pincha', 'edu_sunbaakim', 'edu_beauty'],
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
    hint: opts.hint || '',
    attention: !!opts.attention
  });
}
function renderOpsContentNumbersHTML_(channelIds, hideTips, opts){
  if(typeof renderOpsMarketingPanelHTML_ !== 'function') return '';
  opts = opts || {};
  try {
    return renderOpsMarketingPanelHTML_('ops-m-26', {
      skipBoard: true,
      hideTips: !!hideTips,
      channelIds: channelIds || [],
      wideAlert: !!opts.wideAlert
    });
  } catch(ePanel){ return ''; }
}
var OPS_COLLAB_IDS_ = ['ig_movement', 'ig_cmt', 'ig_face'];
var OPS_BANNED_CONTEXTS_ = [
  { id: 'bio', label: '소개·바이오' },
  { id: 'place', label: '네이버 플레이스 소개' },
  { id: 'news', label: '소식' },
  { id: 'ads', label: '광고' },
  { id: 'manual', label: '도수 건강 글' }
];
function opsScopeChannelIds_(scope){
  if(scope === 'branch'){
    var filter = typeof getOpsBranchFilter_ === 'function' ? getOpsBranchFilter_() : 'all';
    return opsNewsChannelIds_(filter).concat(OPS_STATUS_CHANNELS_.ads);
  }
  if(scope === 'edu') return OPS_STATUS_CHANNELS_.edu.concat(OPS_STATUS_CHANNELS_.eduMore);
  return OPS_STATUS_CHANNELS_.common.slice();
}
function opsAttentionOn_(scope){
  var bag = readOpsStatusUi_();
  return !!(bag.attention && bag.attention[scope]);
}
function opsRunStatusLabel_(status){
  if(status === 'active') return '가동';
  if(status === 'paused') return '일시중지';
  if(status === 'check') return '확인 필요';
  return '';
}
function opsCollabLabel_(status){
  if(status === 'accepted') return '수락됨';
  if(status === 'pending') return '미수락';
  if(status === 'check') return '확인 필요';
  return '수락 여부 미기록';
}
function opsLightLabel_(color){
  if(color === 'green') return '초록';
  if(color === 'yellow') return '노랑';
  if(color === 'red') return '빨강';
  if(color === 'idle') return '미확인';
  if(color === 'prep') return '준비 중';
  return '미설정';
}
function opsChannelNeedsAttention_(row){
  if(!row || !row.light) return false;
  var color = row.light.color;
  if(color === 'red' || color === 'yellow' || color === 'idle') return true;
  var run = row.care && row.care.runStatus;
  if(run === 'paused' || run === 'check') return true;
  var collab = row.care && row.care.collab;
  if(collab === 'pending' || collab === 'check') return true;
  if(/미수락|확인 필요/.test((row.care && row.care.memo) || '')) return true;
  var per = row.ch && row.ch.perWeek;
  var n7 = (row.input && row.input.n7) || 0;
  return !!(per >= 1 && n7 < Math.round(per));
}
function opsCollectChannelRows_(ids){
  var seed = typeof getOpsMarketingSeed_ === 'function' ? getOpsMarketingSeed_() : {};
  var board = (seed && seed.channelBoard) || {};
  var channels = board.channels || [];
  if(ids && ids.length){
    var allow = {};
    ids.forEach(function(id){ allow[id] = true; });
    channels = channels.filter(function(ch){ return !!(ch && allow[ch.id]); });
  }
  var statRows = (typeof window !== 'undefined' && window.__opsChannelRows_) || [];
  var limits = (typeof PlannerStatusRules !== 'undefined' && PlannerStatusRules.LIGHT_LIMITS) || {};
  return channels.map(function(ch){
    var care = readChannelCare_(ch.id);
    var stat = channelStat_(ch, statRows);
    var input = buildChannelInput_(ch, care, stat);
    var light = (typeof PlannerStatusRules !== 'undefined' && PlannerStatusRules.channelLight)
      ? PlannerStatusRules.channelLight(input, limits)
      : { color: 'unset', reason: '', reasonId: '' };
    return { ch: ch, care: care, stat: stat, input: input, light: light };
  });
}
function opsStatusWeekPublished_(care){
  var marks = (care && care.marks) || [];
  for(var i = marks.length - 1; i >= 0; i--){
    var mark = marks[i];
    if(!mark || mark.source !== 'status' || !mark.at) continue;
    var days = opsDaysSince_(mark.at);
    if(days != null && days < 7) return true;
  }
  return false;
}
function opsYmdInput_(value){
  var m = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? (m[1] + '-' + m[2] + '-' + m[3]) : '';
}
function applyOpsChannelAudit_(id, fields){
  fields = fields || {};
  var care = readChannelCare_(id);
  opsArchivePriorWeek_(care, new Date().toISOString());
  var day = opsYmdInput_(fields.lastPublishedAt);
  if(day) care.lastPublishedAt = day;
  else delete care.lastPublishedAt;
  if(fields.recent7dCount === '' || fields.recent7dCount == null) delete care.recent7dCount;
  else {
    var n = parseInt(fields.recent7dCount, 10);
    if(isNaN(n) || n < 0) return { ok: false, error: '최근 7일 발행 수는 0 이상의 숫자입니다.' };
    care.recent7dCount = n;
  }
  var memo = String(fields.memo == null ? '' : fields.memo).replace(/^\s+|\s+$/g, '');
  if(memo) care.memo = memo;
  else delete care.memo;
  if(fields.runStatus === 'active' || fields.runStatus === 'paused' || fields.runStatus === 'check') care.runStatus = fields.runStatus;
  else if(Object.prototype.hasOwnProperty.call(fields, 'runStatus')) delete care.runStatus;
  if(fields.collab === 'accepted' || fields.collab === 'pending' || fields.collab === 'check') care.collab = fields.collab;
  else if(Object.prototype.hasOwnProperty.call(fields, 'collab')) delete care.collab;
  if(fields.verifyMethod === 'auto' || fields.verifyMethod === 'audit' || fields.verifyMethod === 'manual') care.verifyMethod = fields.verifyMethod;
  else if(Object.prototype.hasOwnProperty.call(fields, 'verifyMethod')) delete care.verifyMethod;
  if(fields.metrics && typeof fields.metrics === 'object'){
    var nextMetrics = opsCopyMetrics_(fields.metrics);
    if(Object.keys(nextMetrics).length) care.metrics = nextMetrics;
    else delete care.metrics;
  }
  if(fields.checks && typeof fields.checks === 'object'){
    if(!care.checks || typeof care.checks !== 'object' || Array.isArray(care.checks)) care.checks = {};
    Object.keys(fields.checks).forEach(function(key){
      if(fields.checks[key]) care.checks[key] = true;
      else delete care.checks[key];
    });
  }
  if(fields.decision && typeof fields.decision === 'object'){
    var decision = opsNormalizeDecision_(fields.decision);
    if(decision.choice || decision.firstAction || decision.owner || decision.resultCheckOn || decision.result) care.decision = decision;
    else delete care.decision;
  }
  if(fields.profileCheck && typeof fields.profileCheck === 'object'){
    var prevProfile = opsNormalizeProfileCheck_(care.profileCheck);
    var nextProfile = opsNormalizeProfileCheck_(fields.profileCheck);
    nextProfile.checkedAt = fields.profileCheck.checkedAt ? String(fields.profileCheck.checkedAt) : prevProfile.checkedAt;
    care.profileCheck = nextProfile;
  }
  care.checkedAt = new Date().toISOString();
  var ch = typeof findManualChannel_ === 'function' ? findManualChannel_(id) : null;
  if(ch && typeof PlannerStatusRules !== 'undefined' && PlannerStatusRules.channelLight){
    PlannerStatusRules.noteLightChange(care, PlannerStatusRules.channelLight(buildChannelInput_(ch, care, null), PlannerStatusRules.LIGHT_LIMITS).color, care.checkedAt);
  }
  writeChannelCare_(id, care);
  return { ok: true, id: id, checkedAt: care.checkedAt };
}
function opsIsShortfall_(row){
  var reason = row && row.light && row.light.reasonId;
  if(reason === 'no-post' || reason === 'target' || reason === 'schedule') return true;
  var per = row && row.ch && row.ch.perWeek;
  var n7 = (row && row.input && row.input.n7) || 0;
  return !!(per >= 1 && n7 < Math.round(per));
}
function opsCollabFlagged_(row){
  if(!row || OPS_COLLAB_IDS_.indexOf(row.ch && row.ch.id) < 0) return false;
  var status = row.care && row.care.collab;
  if(status === 'pending' || status === 'check') return true;
  if(/미수락|확인 필요/.test((row.care && row.care.memo) || '')) return true;
  return status !== 'accepted';
}
function opsChannelSummaryLine_(row){
  var ch = row.ch || {};
  var per = ch.perWeek >= 1 ? Math.round(ch.perWeek) : 0;
  var n7 = (row.input && row.input.n7) || 0;
  var week = per ? ('이번 주 ' + n7 + '/' + per) : '주간 목표 없음';
  var run = opsRunStatusLabel_(row.care && row.care.runStatus);
  var method = ch.checkMethod === 'auto' ? '자동' : (ch.checkMethod === 'audit' ? '점검' : (ch.checkMethod === 'manual' ? '수동' : ''));
  var bits = [ch.label, opsLightLabel_(row.light && row.light.color), (row.light && row.light.reason) || '', week, channelActivityLine_(row)];
  if(run) bits.push('가동 ' + run);
  if(OPS_COLLAB_IDS_.indexOf(ch.id) >= 0) bits.push('공동 게시 ' + opsCollabLabel_(row.care && row.care.collab));
  if(method) bits.push(method);
  if(row.care && row.care.memo) bits.push('메모 ' + String(row.care.memo).replace(/\s+/g, ' '));
  return '- ' + bits.filter(function(bit){ return !!bit; }).join(' · ');
}
function opsUncheckedThisWeek_(row){
  var at = row && row.care && row.care.checkedAt;
  if(!at) return true;
  var days = opsDaysSince_(at);
  return days == null || days >= 7;
}
function opsAuditSummaryText_(scope){
  var names = { common: '공통', branch: '지점', edu: '교육', week: '주간 채널' };
  var rows = scope === 'week'
    ? opsWeeklyRows_()
    : opsCollectChannelRows_(opsScopeChannelIds_(scope || 'common'));
  var lines = ['현황 점검 요약 · ' + (names[scope] || '공통'), opsTodayYmd_(), '', '[주간 목표 미달]'];
  var short = rows.filter(opsIsShortfall_);
  if(!short.length) lines.push('- 없음');
  short.forEach(function(row){ lines.push(opsChannelSummaryLine_(row)); });
  lines.push('', '[인스타 공동 게시 미수락 · 확인 필요]');
  var collabRows = opsCollectChannelRows_(OPS_COLLAB_IDS_).filter(opsCollabFlagged_);
  if(!collabRows.length) lines.push('- 없음');
  collabRows.forEach(function(row){
    var memo = row.care && row.care.memo ? (' · 메모 ' + String(row.care.memo).replace(/\s+/g, ' ')) : '';
    lines.push('- ' + row.ch.label + ' · ' + opsCollabLabel_(row.care && row.care.collab) + memo);
  });
  lines.push('', '[이번 주 미점검]');
  var missed = rows.filter(opsUncheckedThisWeek_);
  if(!missed.length) lines.push('- 없음');
  missed.forEach(function(row){ lines.push('- ' + row.ch.label); });
  lines.push('', '[채널 상태]');
  rows.forEach(function(row){ lines.push(opsChannelSummaryLine_(row)); });
  lines.push('', '[직전 주 대비]');
  var deltaIds = scope === 'week'
    ? opsWeekDeltaChannelIds_({ wide: true })
    : opsScopeChannelIds_(scope || 'common');
  var formatFilter = opsPostFormatFilter_();
  if(formatFilter) deltaIds = deltaIds.filter(function(id){ return opsChannelMatchesFormat_(id, formatFilter); });
  var deltaLines = opsWeekDeltaText_(deltaIds);
  if(formatFilter) lines.push('- 포맷 필터: ' + formatFilter);
  if(!deltaLines.length) lines.push('- 없음');
  deltaLines.forEach(function(line){ lines.push(line); });
  lines.push('', '[지난 4주 평균 대비]');
  lines.push('- 비교 기간: 최근 7일 vs 직전 4주 주평균');
  var baselineLines = opsBaselineDeltaText_(deltaIds);
  if(!baselineLines.length) lines.push('- 없음');
  baselineLines.forEach(function(line){ lines.push(line); });
  lines.push('', '[결과 확인 지연]');
  var overdueRows = rows.filter(function(row){ return opsDecisionOverdue_(row && row.care); });
  if(!overdueRows.length) lines.push('- 없음');
  overdueRows.forEach(function(row){
    var decision = opsNormalizeDecision_(row.care && row.care.decision);
    var bits = [row.ch.label, '최근 점검일 ' + (row.care && row.care.checkedAt ? formatOpsMd_(row.care.checkedAt) : '미확인'), '결과 확인일 ' + (decision.resultCheckOn || '-'), '결과 비어 있음'];
    if(decision.choice) bits.push('결정 ' + opsDecisionChoiceLabel_(decision.choice));
    if(decision.firstAction) bits.push('첫 행동 ' + decision.firstAction);
    if(decision.owner) bits.push('담당 ' + decision.owner);
    lines.push('- ' + bits.join(' · '));
  });
  lines.push('', '[월 1회 프로필 점검]');
  var profileRows = rows.filter(function(row){ return !!opsProfileWarnText_(row && row.care); });
  if(!profileRows.length) lines.push('- 없음');
  profileRows.forEach(function(row){
    var profile = opsNormalizeProfileCheck_(row.care && row.care.profileCheck);
    lines.push('- ' + row.ch.label + ' · ' + opsProfileWarnText_(row.care) + (profile.checkedAt ? (' · 마지막 점검일 ' + formatOpsMd_(profile.checkedAt)) : ''));
  });
  lines.push('', '[게시 포맷 · 원본/재가공 · CTA/UTM]');
  var tagRows = rows.filter(function(row){
    var id = row && row.ch && row.ch.id;
    return id && (!formatFilter || opsChannelMatchesFormat_(id, formatFilter));
  });
  if(!tagRows.length) lines.push('- 없음');
  tagRows.forEach(function(row){
    var id = row.ch.id;
    var tags = opsResolvePostTags_(id, row.care || {});
    var bits = [row.ch.label];
    if(tags.format) bits.push(tags.format);
    if(tags.origin) bits.push(tags.origin);
    if(tags.hasExternalLink) bits.push(tags.ctaUtm ? 'CTA/UTM 적용' : 'CTA/UTM 미확인');
    lines.push('- ' + bits.join(' · '));
  });
  lines.push('');
  opsWeekReviewSummaryLines_(readOpsWeekReview_()).forEach(function(line){ lines.push(line); });
  lines.push('', '발행이·원장 공유용. 신호등, 주간 목표, 공동 게시 수락을 함께 봅니다.');
  return lines.join('\n');
}
function opsBannedScan_(text, context){
  var t = String(text || '');
  var hits = [];
  var seen = {};
  function push(word, kind, note){
    var key = kind + ':' + word;
    if(!word || seen[key]) return;
    seen[key] = true;
    hits.push({ word: word, kind: kind, note: note });
  }
  if(typeof PlannerBannedWords !== 'undefined' && PlannerBannedWords.findHits){
    PlannerBannedWords.findHits(t).forEach(function(word){
      push(word, 'forbidden', word === '교정' ? '과정·학회 이름이 아니면 쓰지 않습니다.' : '금지어');
    });
  }
  if(context !== 'manual' && t.indexOf('도수치료') >= 0){
    push('도수치료', 'caution', '도수 건강 글이 아닌 소개·소식·광고에는 도수치료를 홍보 문구로 쓰지 않습니다.');
  }
  var cautionChannel = '';
  if(context === 'ads') cautionChannel = 'ads';
  else if(context === 'news' || context === 'place' || context === 'bio') cautionChannel = 'news';
  if(cautionChannel && typeof PlannerBannedWords !== 'undefined' && PlannerBannedWords.cautionList){
    PlannerBannedWords.cautionList().forEach(function(row){
      if(!PlannerBannedWords.channelAllowsCaution(cautionChannel, row)) return;
      if(t.indexOf(row.word) < 0) return;
      if(row.word === '치료'){
        var treatText = t.split('도수치료').join('');
        if(typeof PlannerBannedWords !== 'undefined' && PlannerBannedWords.stripTreatmentJobTitles) treatText = PlannerBannedWords.stripTreatmentJobTitles(treatText);
        if(treatText.indexOf('치료') < 0) return;
      }
      push(row.word, 'caution', '소식·광고에서 주의하는 표현');
    });
  }
  return hits;
}
function opsBannedPreviewHTML_(text, hits){
  var html = escapeHtml(String(text || ''));
  var words = (hits || []).map(function(hit){ return hit.word; }).sort(function(a, b){ return b.length - a.length; });
  words.forEach(function(word){
    var kind = 'forbidden';
    (hits || []).forEach(function(hit){ if(hit.word === word) kind = hit.kind; });
    var safe = escapeHtml(word);
    html = html.split(safe).join('<mark class="ops-banned-mark' + (kind === 'caution' ? ' is-caution' : '') + '">' + safe + '</mark>');
  });
  return html;
}
function parseBlogRss_(xml){
  if(typeof PlannerBlogRss !== 'undefined' && PlannerBlogRss.parseBlogRss) return PlannerBlogRss.parseBlogRss(xml);
  var posts = [];
  var re = /<item\b[\s\S]*?<\/item>/gi;
  var src = String(xml || '');
  var m;
  while((m = re.exec(src)) && posts.length < 40){
    var block = m[0];
    var title = (block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i) || [])[1] || '';
    var date = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) || [])[1] || '';
    var ms = Date.parse(date);
    if(isNaN(ms)) continue;
    posts.push({ at: new Date(ms).toISOString(), title: title.replace(/<[^>]+>/g, '').replace(/^\s+|\s+$/g, '') });
  }
  return posts;
}
function blogRssProxyUrl_(){
  var base = (typeof PLANNER_SUPABASE_URL === 'string') ? PLANNER_SUPABASE_URL : '';
  if(typeof PlannerBlogRss !== 'undefined' && PlannerBlogRss.proxyUrl) return PlannerBlogRss.proxyUrl(base, 'allenjoy');
  base = String(base || '').replace(/\/+$/, '');
  return base ? (base + '/functions/v1/blog-rss?blog=allenjoy') : '';
}
function blogRssRequestHeaders_(){
  var headers = {};
  if(typeof PLANNER_SUPABASE_ANON_KEY === 'string' && PLANNER_SUPABASE_ANON_KEY){
    headers.apikey = PLANNER_SUPABASE_ANON_KEY;
  }
  return headers;
}
function postsFromBlogRssResponse_(payload){
  if(typeof PlannerBlogRss !== 'undefined' && PlannerBlogRss.postsFromProxyPayload){
    return PlannerBlogRss.postsFromProxyPayload(payload);
  }
  if(typeof payload === 'string') return parseBlogRss_(payload);
  if(payload && Array.isArray(payload.posts)) return payload.posts;
  return null;
}
function mergeBlogRssPosts_(posts){
  if(!posts || !posts.length || typeof getOpsMarketingState_ !== 'function') return false;
  // 첫 서버 pull 전(로컬 rev 0)이나 저장된 상태가 없을 때는 RSS만으로 keywordAds 껍데기를 만들지 않는다.
  if(typeof plannerSyncAwaitingFirstPull_ === 'function' && plannerSyncAwaitingFirstPull_()) return false;
  var om = typeof getOpsManualState_ === 'function' ? getOpsManualState_() : null;
  if(!om || !om.keywordAds || !om.keywordAds['ops-m-26']) return false;
  var st = getOpsMarketingState_('ops-m-26');
  if(!st.report || typeof st.report !== 'object') st.report = {};
  st.report.blog = { posts: posts.slice(0, 40) };
  if(!st.report.generatedAt) st.report.generatedAt = new Date().toISOString();
  try { if(typeof save === 'function') save({ skipDriveUpload: true, skipGasPush: true }); } catch(eSave){}
  return true;
}
function fetchBlogRssPosts_(){
  if(typeof fetch !== 'function') return Promise.resolve(null);
  var url = blogRssProxyUrl_();
  if(!url) return Promise.resolve(null);
  return new Promise(function(resolve){
    var done = false;
    var timer = setTimeout(function(){ if(!done){ done = true; resolve(null); } }, 8000);
    fetch(url, { cache: 'no-store', headers: blogRssRequestHeaders_() }).then(function(res){
      if(!res.ok) throw new Error('rss');
      var ct = '';
      try { ct = (res.headers && res.headers.get) ? String(res.headers.get('content-type') || '') : ''; } catch(eCt){ ct = ''; }
      if(ct.indexOf('json') >= 0 && typeof res.json === 'function') return res.json();
      if(typeof res.text === 'function') return res.text();
      throw new Error('rss');
    }).then(function(payload){
      if(done) return;
      done = true;
      clearTimeout(timer);
      var posts = postsFromBlogRssResponse_(payload);
      resolve(posts && posts.length ? posts : null);
    }).catch(function(){
      if(done) return;
      done = true;
      clearTimeout(timer);
      resolve(null);
    });
  });
}
var BLOG_RSS_STATUS_LOAD_ = '';
function loadBlogRssForStatus_(){
  if(typeof document === 'undefined') return Promise.resolve(null);
  if(BLOG_RSS_STATUS_LOAD_ === 'loading' || BLOG_RSS_STATUS_LOAD_ === 'done' || BLOG_RSS_STATUS_LOAD_ === 'failed') return Promise.resolve(null);
  BLOG_RSS_STATUS_LOAD_ = 'loading';
  return fetchBlogRssPosts_().then(function(posts){
    if(posts && posts.length){
      mergeBlogRssPosts_(posts);
      BLOG_RSS_STATUS_LOAD_ = 'done';
      try { paintChannelBoard_(); } catch(ePaint){}
      return posts;
    }
    BLOG_RSS_STATUS_LOAD_ = 'failed';
    return null;
  }).catch(function(){
    BLOG_RSS_STATUS_LOAD_ = 'failed';
    return null;
  });
}
function opsAutoSignalStats_(scope){
  var rows = [];
  try { rows = opsCollectChannelRows_(opsScopeChannelIds_(scope)); } catch(eRows){ rows = []; }
  var n7 = 0;
  var scheduled = 0;
  rows.forEach(function(row){
    n7 += (row.input && row.input.n7) || 0;
    scheduled += (row.input && row.input.scheduled) || 0;
  });
  return { channels: rows.length, n7: n7, scheduled: scheduled };
}
function copyOpsTextFallback_(text){
  if(typeof document === 'undefined' || !document.body) return false;
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', 'readonly');
  document.body.appendChild(ta);
  ta.select();
  var ok = false;
  try { ok = document.execCommand('copy'); } catch(eCopy){ ok = false; }
  ta.remove();
  return !!ok;
}
function closeOpsOverlay_(id){
  var overlay = typeof document !== 'undefined' ? document.getElementById(id) : null;
  if(!overlay) return false;
  overlay.remove();
  if(typeof unlockBodyScroll_ === 'function') unlockBodyScroll_();
  return true;
}
function openOpsOverlay_(id, html, onReady){
  closeOpsOverlay_(id);
  if(typeof document === 'undefined') return null;
  var overlay = document.createElement('div');
  overlay.id = id;
  overlay.className = 'modal-overlay open';
  overlay.setAttribute('role', 'presentation');
  overlay.innerHTML = html;
  overlay.addEventListener('click', function(ev){
    if(ev.target === overlay) closeOpsOverlay_(id);
  });
  document.body.appendChild(overlay);
  if(typeof lockBodyScroll_ === 'function') lockBodyScroll_();
  if(onReady) onReady(overlay);
  var btn = overlay.querySelector('[data-ops-modal-close]');
  if(btn && btn.focus){ try { btn.focus(); } catch(eFocus){} }
  return overlay;
}
function renderOpsChannelToolsHTML_(scope){
  var on = opsAttentionOn_(scope);
  var bag = readOpsStatusUi_();
  var stamp = bag.autoSignalAt
    ? ('최근 자동 점검 ' + formatOpsMd_(bag.autoSignalAt) + (bag.autoSignalNote ? (' · ' + bag.autoSignalNote) : ''))
    : '자동 지표를 아직 다시 계산하지 않았습니다.';
  return '<div class="ops-ch-tools" data-ops-tools="' + scope + '">' +
    '<button type="button" class="ops-tool-btn" data-ops-tool="refresh" onclick="refreshOpsAutoSignals_(\'' + scope + '\')">자동 지표 점검</button>' +
    '<button type="button" class="ops-tool-btn" data-ops-tool="audit" onclick="openOpsAuditForm_(\'' + scope + '\')">점검 기록</button>' +
    '<button type="button" class="ops-tool-btn' + (on ? ' is-on' : '') + '" data-ops-tool="attention" aria-pressed="' + (on ? 'true' : 'false') + '" onclick="toggleOpsAttentionFilter_(\'' + scope + '\')">주의 채널만 보기</button>' +
    '<button type="button" class="ops-tool-btn" data-ops-tool="copy" onclick="copyOpsAuditSummary_(\'' + scope + '\')">점검 요약 복사</button>' +
    '<button type="button" class="ops-tool-btn" data-ops-tool="banned" onclick="openOpsBannedWordCheck_(\'' + scope + '\')">금지어 체크</button>' +
    '<p class="ops-share-note ops-tool-status" data-ops-auto-status>' + escapeHtml(stamp) + '</p></div>';
}
function renderOpsScopeBoard_(ids, scope){
  try {
    return renderOpsFilteredBoard_(ids, { bare: true, attention: opsAttentionOn_(scope) });
  } catch(eBoard){ return ''; }
}
var OPS_WEEKLY_CHECKS_ = [
  { id: 'rep', title: '대표', channels: [
    { id: 'blog' },
    { id: 'ig_park' },
    { id: 'threads' }
  ]},
  { id: 'branch', title: '지점', channels: [
    { id: 'place_yaksu' },
    { id: 'place_jakjeon' },
    { id: 'karrot_yaksu' },
    { id: 'karrot_jakjeon' },
    { id: 'kakao_yaksu' },
    { id: 'kakao_jakjeon' },
    { id: 'aptner' },
    { id: 'ads_naver_yaksu', label: '네이버 검색광고 · 약수', href: 'https://manage.searchad.naver.com/', perWeek: 0, checkMethod: 'manual', kind: 'ads' },
    { id: 'ads_google_yaksu', label: '구글 검색광고 · 약수', href: 'https://ads.google.com/', perWeek: 0, checkMethod: 'manual', kind: 'ads' },
    { id: 'ads_naver_jakjeon', label: '네이버 검색광고 · 인천', href: 'https://manage.searchad.naver.com/', perWeek: 0, checkMethod: 'manual', kind: 'ads' },
    { id: 'ads_google_jakjeon', label: '구글 검색광고 · 인천', href: 'https://ads.google.com/', perWeek: 0, checkMethod: 'manual', kind: 'ads' }
  ]},
  { id: 'edu', title: '교육', channels: [
    { id: 'cafe_muljak' },
    { id: 'cafe_ifc' },
    { id: 'cafe_cmt' },
    { id: 'cafe_real' },
    { id: 'ig_face' },
    { id: 'ig_movement' },
    { id: 'ig_cmt' }
  ]}
];
var OPS_WEEKLY_GOALS_ = {
  blog: '검색과 AI 브리핑 노출',
  ig_park: '저장·공유와 도달',
  ig_movement: '저장·공유와 도달',
  ig_cmt: '저장·공유와 도달',
  ig_face: '저장·공유와 도달',
  threads: '댓글과 프로필 유입',
  link_hub: '외부 링크·온라인 문진 유입',
  youtube: '재생과 과정 소개',
  place_yaksu: '검색 노출과 예약',
  place_jakjeon: '검색 노출과 예약',
  karrot_yaksu: '동네 노출과 채팅',
  karrot_jakjeon: '동네 노출과 채팅',
  kakao_yaksu: '재방문과 문의',
  kakao_jakjeon: '재방문과 문의',
  aptner: '주간 소식 도달',
  cafe_muljak: '공지 노출과 댓글',
  cafe_ifc: '공지 노출과 댓글',
  cafe_cmt: '공지 노출과 댓글',
  cafe_real: '공지 노출과 댓글',
  ads_naver_yaksu: '클릭과 문의',
  ads_google_yaksu: '클릭과 문의',
  ads_naver_jakjeon: '클릭과 문의',
  ads_google_jakjeon: '클릭과 문의'
};
var OPS_WEEKLY_METRICS_ = {
  blog: [{ id: 'search', label: '검색 노출' }, { id: 'aiBrief', label: 'AI 브리핑 노출' }],
  ig_park: [{ id: 'saves', label: '저장·공유' }, { id: 'reach', label: '도달' }],
  ig_movement: [{ id: 'saves', label: '저장·공유' }, { id: 'reach', label: '도달' }],
  ig_cmt: [{ id: 'saves', label: '저장·공유' }, { id: 'reach', label: '도달' }],
  ig_face: [{ id: 'saves', label: '저장·공유' }, { id: 'reach', label: '도달' }],
  threads: [
    { id: 'comments', label: '댓글' },
    { id: 'profile', label: '프로필 유입' },
    { id: 'viewsMed', label: '조회 중앙값' },
    { id: 'viewsMax', label: '조회 최댓값' },
    { id: 'extReplies', label: '외부 답글(자답 제외)' },
    { id: 'reposts', label: '재게시' },
    { id: 'utmIn', label: 'UTM 유입' }
  ]
};
function opsWeeklyGoal_(id){
  return OPS_WEEKLY_GOALS_[id] || '이번 주 게시와 점검';
}
function opsWeeklyMetricDefs_(id){
  return [{ id: 'n7', label: '7일 건수' }].concat(OPS_WEEKLY_METRICS_[id] || []);
}
function opsParseCount_(v){
  if(v == null || v === '' || typeof v === 'boolean') return null;
  var n = typeof v === 'number' ? v : Number(String(v).trim());
  if(!isFinite(n) || n < 0) return null;
  return Math.round(n);
}
function opsCopyMetrics_(metrics){
  var out = {};
  if(!metrics || typeof metrics !== 'object') return out;
  Object.keys(metrics).forEach(function(key){
    var n = opsParseCount_(metrics[key]);
    if(n != null) out[key] = n;
  });
  return out;
}
/** 이번 주 저장 전에, 지난 주 수치만 weekLog 에 남긴다. 이번 주 값과 기존 필드는 건드리지 않는다. */
function opsArchivePriorWeek_(care, nowIso){
  if(!care || !care.checkedAt || typeof PlannerStatusRules === 'undefined' || !PlannerStatusRules.weekKeyOf) return care;
  var prevWeek = PlannerStatusRules.weekKeyOf(care.checkedAt);
  var nowWeek = PlannerStatusRules.weekKeyOf(nowIso || Date.now());
  if(!prevWeek || !nowWeek || prevWeek >= nowWeek) return care;
  var n7 = opsParseCount_(care.recent7dCount);
  var metrics = opsCopyMetrics_(care.metrics);
  if(n7 == null && !Object.keys(metrics).length) return care;
  var log = Array.isArray(care.weekLog) ? care.weekLog.slice() : [];
  var snap = { at: care.checkedAt, week: prevWeek, recent7dCount: n7, metrics: metrics };
  var dup = log.some(function(entry){ return entry && entry.at === snap.at && entry.week === snap.week; });
  if(!dup) log.push(snap);
  if(log.length > 16) log = log.slice(-16);
  care.weekLog = log;
  return care;
}
function opsWeekSnapshotsBefore_(care, now){
  if(typeof PlannerStatusRules === 'undefined' || !PlannerStatusRules.weekKeyOf) return [];
  var nowWeek = PlannerStatusRules.weekKeyOf(now || Date.now());
  var byWeek = {};
  function consider(entry){
    if(!entry) return;
    var week = entry.week || PlannerStatusRules.weekKeyOf(entry.at);
    if(!week || (nowWeek && week >= nowWeek)) return;
    var at = String(entry.at || '');
    var prev = byWeek[week];
    if(!prev || at > String(prev.at || '')){
      byWeek[week] = { at: entry.at || '', week: week, recent7dCount: entry.recent7dCount, metrics: opsCopyMetrics_(entry.metrics) };
    }
  }
  var log = care && Array.isArray(care.weekLog) ? care.weekLog : [];
  log.forEach(consider);
  if(care && care.checkedAt){
    consider({ at: care.checkedAt, week: PlannerStatusRules.weekKeyOf(care.checkedAt), recent7dCount: care.recent7dCount, metrics: care.metrics || {} });
  }
  return Object.keys(byWeek).sort().map(function(week){ return byWeek[week]; });
}
function opsFourWeekBaseline_(care, metricId, now){
  var snaps = opsWeekSnapshotsBefore_(care, now);
  var last4 = snaps.slice(-4);
  if(last4.length < 4) return { ok: false, weeks: last4.length, average: null };
  var values = [];
  for(var i = 0; i < last4.length; i++){
    var snap = last4[i];
    var n = metricId === 'n7' ? opsParseCount_(snap.recent7dCount) : opsParseCount_(snap.metrics && snap.metrics[metricId]);
    if(n == null) return { ok: false, weeks: last4.length, average: null };
    values.push(n);
  }
  var sum = 0;
  values.forEach(function(n){ sum += n; });
  return { ok: true, weeks: 4, average: sum / 4 };
}
function opsPriorWeekSnapshot_(care, now){
  if(typeof PlannerStatusRules === 'undefined' || !PlannerStatusRules.weekKeyOf) return null;
  var nowWeek = PlannerStatusRules.weekKeyOf(now || Date.now());
  var best = null;
  function consider(entry){
    if(!entry) return;
    var week = entry.week || PlannerStatusRules.weekKeyOf(entry.at);
    if(!week || (nowWeek && week >= nowWeek)) return;
    var at = String(entry.at || '');
    if(!best || at > String(best.at || '')){
      best = { at: entry.at || '', week: week, recent7dCount: entry.recent7dCount, metrics: opsCopyMetrics_(entry.metrics) };
    }
  }
  var log = care && Array.isArray(care.weekLog) ? care.weekLog : [];
  log.forEach(consider);
  if(care && care.checkedAt){
    consider({ at: care.checkedAt, week: PlannerStatusRules.weekKeyOf(care.checkedAt), recent7dCount: care.recent7dCount, metrics: care.metrics || {} });
  }
  return best;
}
function opsReadWeeklyCount_(id, key, source){
  var el = null;
  if(source !== 'care' && typeof document !== 'undefined' && document.getElementById){
    el = key === 'n7'
      ? document.getElementById('ops-weekly-n7-' + id)
      : document.getElementById('ops-weekly-metric-' + key + '-' + id);
  }
  if(el) return opsParseCount_(el.value);
  var care = readChannelCare_(id);
  if(key === 'n7') return opsParseCount_(care.recent7dCount);
  return opsParseCount_(care.metrics && care.metrics[key]);
}
function opsWeekDeltaLines_(id, source){
  if(typeof PlannerStatusRules === 'undefined' || !PlannerStatusRules.weekMetricTrend) return [];
  var care = readChannelCare_(id);
  var now = Date.now();
  var savedThisWeek = PlannerStatusRules.weekKeyOf(care.checkedAt) === PlannerStatusRules.weekKeyOf(now);
  var prior = opsPriorWeekSnapshot_(care, now);
  var lines = [];
  opsWeeklyMetricDefs_(id).forEach(function(metric){
    var current = opsReadWeeklyCount_(id, metric.id, source);
    if(current == null) return;
    var previous = null;
    if(prior) previous = metric.id === 'n7' ? opsParseCount_(prior.recent7dCount) : opsParseCount_(prior.metrics && prior.metrics[metric.id]);
    var changed = previous == null || current !== previous;
    if(!savedThisWeek && !changed) return;
    var cmp = PlannerStatusRules.weekMetricTrend(current, previous);
    var line = PlannerStatusRules.formatWeekMetricTrend(metric.label, cmp);
    if(line) lines.push(line);
  });
  return lines;
}
function opsBaselineDeltaLines_(id, source){
  if(typeof PlannerStatusRules === 'undefined' || !PlannerStatusRules.baselineMetricTrend) return [];
  var care = readChannelCare_(id);
  var now = Date.now();
  var lines = [];
  opsWeeklyMetricDefs_(id).forEach(function(metric){
    var current = opsReadWeeklyCount_(id, metric.id, source);
    if(current == null) return;
    var base = opsFourWeekBaseline_(care, metric.id, now);
    var cmp = PlannerStatusRules.baselineMetricTrend(current, base.ok ? base.average : null, base.ok ? 4 : base.weeks);
    var line = PlannerStatusRules.formatBaselineMetricTrend(metric.label, cmp);
    if(line) lines.push(line);
  });
  return lines;
}
function opsWeekDeltaChannelIds_(opts){
  opts = opts || {};
  var ids = [];
  var seen = {};
  function add(id){
    if(!id || seen[id]) return;
    seen[id] = true;
    ids.push(id);
  }
  if(opts.wide){
    OPS_WEEKLY_CHECKS_.forEach(function(group){
      (group.channels || []).forEach(function(def){ add(def.id); });
    });
  }
  (opts.channelIds || []).forEach(add);
  return ids;
}
function opsWeeklyLabel_(id){
  var label = '';
  OPS_WEEKLY_CHECKS_.forEach(function(group){
    (group.channels || []).forEach(function(def){
      if(def.id === id && def.label) label = def.label;
    });
  });
  var ch = opsWeeklyChannel_({ id: id, label: label });
  return (ch && ch.label) || label || id;
}
function opsWeekDeltaText_(ids){
  var lines = [];
  (ids || []).forEach(function(id){
    var parts = opsWeekDeltaLines_(id, 'auto');
    if(!parts.length) return;
    lines.push('- ' + opsWeeklyLabel_(id) + ' · ' + parts.join(' · '));
  });
  return lines;
}
function opsBaselineDeltaText_(ids){
  var lines = [];
  (ids || []).forEach(function(id){
    var parts = opsBaselineDeltaLines_(id, 'auto');
    if(!parts.length) return;
    lines.push('- ' + opsWeeklyLabel_(id) + ' · ' + parts.join(' · '));
  });
  return lines;
}
function renderOpsWeekDeltaHTML_(opts){
  var ids = opsWeekDeltaChannelIds_(opts);
  var formatFilter = opsPostFormatFilter_();
  var viewIds = formatFilter ? ids.filter(function(id){ return opsChannelMatchesFormat_(id, formatFilter); }) : ids;
  var lines = opsWeekDeltaText_(viewIds);
  var body = lines.length
    ? ('<ul class="ops-week-delta-list">' + lines.map(function(line){ return '<li>' + escapeHtml(line.replace(/^- /, '')) + '</li>'; }).join('') + '</ul>')
    : '<p class="ops-share-note">이번 주 수치를 넣으면 직전 주 기록과 비교해 증감과 상승·유지·하락을 여기에 적습니다.</p>';
  var baselineLines = opsBaselineDeltaText_(viewIds);
  var baselineBody = baselineLines.length
    ? ('<ul class="ops-week-delta-list">' + baselineLines.map(function(line){ return '<li>' + escapeHtml(line.replace(/^- /, '')) + '</li>'; }).join('') + '</ul>')
    : '<p class="ops-share-note">이번 주 수치를 넣으면 최근 7일과 직전 4주 주평균을 비교합니다. 4주 기록이 모자라면 기준선 부족으로 적습니다.</p>';
  return renderOpsFormatFilterHTML_() +
    '<div id="ops-analyze-delta" class="ops-week-delta" data-analyze-delta="1" data-wide="' + (opts && opts.wide ? '1' : '0') + '" data-channel-ids="' + escapeHtml(ids.join(',')) + '" data-format-filter="' + escapeHtml(formatFilter || 'all') + '">' +
    '<div class="ops-kw-preview-head">직전 주 대비 <span>주간 점검에 넣은 수치 · 분석하기와 같은 비교' + (formatFilter ? (' · ' + formatFilter + '만') : '') + '</span></div>' + body + '</div>' +
    '<div id="ops-analyze-baseline" class="ops-week-delta" data-analyze-baseline="1" data-wide="' + (opts && opts.wide ? '1' : '0') + '" data-channel-ids="' + escapeHtml(ids.join(',')) + '" data-format-filter="' + escapeHtml(formatFilter || 'all') + '">' +
    '<div class="ops-kw-preview-head">지난 4주 평균 대비 <span>최근 7일 vs 직전 4주 주평균 · 모든 채널 같은 기간' + (formatFilter ? (' · ' + formatFilter + '만') : '') + '</span></div>' + baselineBody + '</div>';
}
function paintOpsDeltaBlock_(selector, textFn, emptyText){
  if(typeof document === 'undefined' || !document.querySelectorAll) return;
  var blocks = document.querySelectorAll(selector);
  for(var i = 0; i < blocks.length; i++){
    var block = blocks[i];
    var ids = String(block.getAttribute('data-channel-ids') || '').split(',').filter(Boolean);
    var useIds = block.getAttribute('data-wide') === '1' ? opsWeekDeltaChannelIds_({ wide: true, channelIds: ids }) : ids;
    var formatFilter = opsPostFormatFilter_();
    if(formatFilter) useIds = useIds.filter(function(cid){ return opsChannelMatchesFormat_(cid, formatFilter); });
    var next = textFn(useIds);
    var list = block.querySelector('.ops-week-delta-list');
    var note = block.querySelector('.ops-share-note');
    if(!next.length){
      if(list) list.remove();
      if(!note){
        var p = document.createElement('p');
        p.className = 'ops-share-note';
        p.textContent = emptyText;
        block.appendChild(p);
      }
      continue;
    }
    if(note) note.remove();
    if(!list){
      list = document.createElement('ul');
      list.className = 'ops-week-delta-list';
      block.appendChild(list);
    }
    list.innerHTML = next.map(function(line){ return '<li>' + escapeHtml(line.replace(/^- /, '')) + '</li>'; }).join('');
  }
}
function paintOpsWeeklyDelta_(id){
  var lines = opsWeekDeltaLines_(id, 'auto');
  var el = typeof document !== 'undefined' ? document.getElementById('ops-weekly-delta-' + id) : null;
  if(el) el.textContent = lines.length ? lines.join(' · ') : '이번 주 수치를 넣으면 직전 주와 비교합니다.';
  var baseLines = opsBaselineDeltaLines_(id, 'auto');
  var baseEl = typeof document !== 'undefined' ? document.getElementById('ops-weekly-baseline-' + id) : null;
  if(baseEl) baseEl.textContent = baseLines.length ? baseLines.join(' · ') : '이번 주 수치를 넣으면 최근 7일과 직전 4주 주평균을 비교합니다.';
  if(typeof document === 'undefined' || !document.querySelectorAll) return lines;
  paintOpsDeltaBlock_('[data-analyze-delta]', opsWeekDeltaText_, '이번 주 수치를 넣으면 직전 주 기록과 비교해 증감과 상승·유지·하락을 여기에 적습니다.');
  paintOpsDeltaBlock_('[data-analyze-baseline]', opsBaselineDeltaText_, '이번 주 수치를 넣으면 최근 7일과 직전 4주 주평균을 비교합니다. 4주 기록이 모자라면 기준선 부족으로 적습니다.');
  return lines;
}
function opsChannelActive_(ch, care){
  if(care && care.runStatus === 'paused') return false;
  if(ch && ch.enabled === false && !(care && care.activated)) return false;
  return true;
}
function opsContentRowAlert_(row){
  var id = row && (row.rowKey || row.id) || '';
  var ch = opsBoardChannel_(id);
  var care = readChannelCare_(id);
  var active = opsChannelActive_(ch || { enabled: true }, care);
  var checked = (row && row.checkedAt) || care.checkedAt || '';
  var stale = !!(active && typeof PlannerStatusRules !== 'undefined' && PlannerStatusRules.checkPastLimit && PlannerStatusRules.checkPastLimit(checked, Date.now(), 7));
  return { reserve: !!(row && row.reserveOverdue), stale: stale };
}
function opsPostAlertItems_(rows, opts){
  opts = opts || {};
  var map = {};
  var order = [];
  function slot(id, label){
    if(!id) return null;
    if(!map[id]){
      map[id] = { id: id, label: label || id, reserve: false, stale: false };
      order.push(id);
    } else if(label && map[id].label === id) map[id].label = label;
    return map[id];
  }
  (rows || []).forEach(function(row){
    if(!row) return;
    var flags = opsContentRowAlert_(row);
    if(!flags.reserve && !flags.stale) return;
    var item = slot(row.rowKey || row.id, row.label);
    if(!item) return;
    if(flags.reserve) item.reserve = true;
    if(flags.stale) item.stale = true;
  });
  if(opts.wide){
    OPS_WEEKLY_CHECKS_.forEach(function(group){
      (group.channels || []).forEach(function(def){
        var ch = opsWeeklyChannel_(def);
        var care = readChannelCare_(ch.id);
        if(!opsChannelActive_(ch, care)) return;
        if(typeof PlannerStatusRules === 'undefined' || !PlannerStatusRules.checkPastLimit || !PlannerStatusRules.checkPastLimit(care.checkedAt, Date.now(), 7)) return;
        var item = slot(ch.id, ch.label);
        if(item) item.stale = true;
      });
    });
  }
  return order.map(function(id){ return map[id]; });
}
function renderOpsPostTableAlertHTML_(rows, opts){
  var items = opsPostAlertItems_(rows, opts);
  if(!items.length){
    return '<div class="ops-post-alert" data-ops-post-alert="clear"><p>예약일이 지난 예약 출처와, 최근 점검일이 7일을 넘은 활성 채널이 없습니다.</p></div>';
  }
  var lis = items.map(function(item){
    var bits = [];
    if(item.reserve) bits.push('출처 예약 · 예정일이 지남');
    if(item.stale) bits.push('최근 점검일이 7일을 넘음');
    return '<li data-post-alert-item="' + escapeHtml(item.id) + '"><strong>' + escapeHtml(item.label) + '</strong> · ' + escapeHtml(bits.join(' · ')) +
      ' <button type="button" class="ops-tool-btn" data-weekly-jump="' + escapeHtml(item.id) + '" onclick="focusOpsWeeklyChannel_(\'' + String(item.id).replace(/'/g, '') + '\')">채널별 빠른 기록</button></li>';
  }).join('');
  return '<div class="ops-post-alert" data-ops-post-alert="warn" role="status">' +
    '<h3>확인할 항목 ' + items.length + '</h3>' +
    '<p>출처 배지가 예약인데 예정일이 지난 게시와, 최근 점검일이 7일을 넘은 활성 채널입니다.</p>' +
    '<ul>' + lis + '</ul>' +
    '<button type="button" class="ops-tool-btn" id="ops-post-alert-filter" data-post-alert-filter="1" aria-pressed="false" onclick="toggleOpsPostAlertFilter_(this)">경고 항목만 보기</button>' +
    '</div>';
}
function opsBoardChannel_(id){
  var seed = typeof getOpsMarketingSeed_ === 'function' ? getOpsMarketingSeed_() : {};
  var channels = (seed.channelBoard && seed.channelBoard.channels) || [];
  for(var i = 0; i < channels.length; i++){
    if(channels[i] && channels[i].id === id) return channels[i];
  }
  return null;
}
function opsWeeklyChannel_(def){
  var board = opsBoardChannel_(def.id) || {};
  return {
    id: def.id,
    label: def.label || board.label || def.id,
    href: def.href || board.href || '',
    perWeek: def.perWeek != null ? def.perWeek : (board.perWeek || 0),
    keys: board.keys || [],
    cats: board.cats || board.cardCats || [],
    checkMethod: def.checkMethod || board.checkMethod || 'audit',
    kind: def.kind || board.kind || '',
    established: board.established !== false,
    enabled: board.enabled !== false,
    group: board.group || ''
  };
}
function opsWeeklyRows_(){
  var limits = (typeof PlannerStatusRules !== 'undefined' && PlannerStatusRules.LIGHT_LIMITS) || {};
  var rows = [];
  OPS_WEEKLY_CHECKS_.forEach(function(group){
    (group.channels || []).forEach(function(def){
      var ch = opsWeeklyChannel_(def);
      var care = readChannelCare_(ch.id);
      var input = buildChannelInput_(ch, care, null);
      var light = (typeof PlannerStatusRules !== 'undefined' && PlannerStatusRules.channelLight)
        ? PlannerStatusRules.channelLight(input, limits)
        : { color: 'unset', reason: '' };
      rows.push({ ch: ch, care: care, input: input, light: light, group: group.title });
    });
  });
  return rows;
}
function opsCheckedThisWeek_(care){
  var at = care && care.checkedAt;
  if(!at) return false;
  var days = opsDaysSince_(at);
  return days != null && days < 7;
}
function opsTeamLoginState_(){
  var ready = typeof PlannerSyncSupabase !== 'undefined' && PlannerSyncSupabase.configured && PlannerSyncSupabase.configured();
  var email = '';
  try { email = ready && PlannerSyncSupabase.cachedEmail ? (PlannerSyncSupabase.cachedEmail() || '') : ''; } catch(eMail){ email = ''; }
  return { ready: !!ready, email: email };
}
function opsWeeklyLoginHTML_(){
  var login = opsTeamLoginState_();
  if(login.email){
    return '<p id="ops-weekly-login" class="ops-share-note" data-weekly-login="ok">팀 로그인됨 · ' + escapeHtml(login.email) + '. 저장하면 서버 동기화 대기열에 넣습니다.</p>';
  }
  return '<p id="ops-weekly-login" class="ops-share-note" data-weekly-login="needed">팀 로그인이 없습니다. 저장하면 이 기기에만 남고 서버 점검 기록(ops:note)에는 올라가지 않습니다. 상단 동기화에서 팀 로그인한 뒤 다시 저장해 주세요.</p>';
}
function opsWeeklyField_(id, field){
  return 'ops-weekly-' + field + '-' + id;
}
function renderOpsWeeklyCheckHTML_(){
  var groups = OPS_WEEKLY_CHECKS_.map(function(group){
    var forms = (group.channels || []).map(function(def){
      var ch = opsWeeklyChannel_(def);
      var care = readChannelCare_(ch.id);
      var day = opsYmdInput_(care.lastPublishedAt);
      var count = care.recent7dCount == null || care.recent7dCount === '' ? '' : String(care.recent7dCount);
      var status = care.runStatus || '';
      var method = care.verifyMethod || '';
      var checked = opsCheckedThisWeek_(care);
      var statusOpts = [['', '기록 안 함'], ['active', '정상'], ['check', '확인 필요'], ['paused', '일시중지']].map(function(pair){
        return '<option value="' + pair[0] + '"' + (status === pair[0] ? ' selected' : '') + '>' + pair[1] + '</option>';
      }).join('');
      var methodOpts = [['', '기록 안 함'], ['auto', '자동'], ['audit', '점검'], ['manual', '수동']].map(function(pair){
        return '<option value="' + pair[0] + '"' + (method === pair[0] ? ' selected' : '') + '>' + pair[1] + '</option>';
      }).join('');
      var collab = '';
      if(OPS_COLLAB_IDS_.indexOf(ch.id) >= 0){
        collab = '<label>공동 게시<select id="' + opsWeeklyField_(ch.id, 'collab') + '" data-weekly-field="collab">' +
          [['', '기록 안 함'], ['accepted', '수락됨'], ['pending', '미수락'], ['check', '확인 필요']].map(function(pair){
            return '<option value="' + pair[0] + '"' + ((care.collab || '') === pair[0] ? ' selected' : '') + '>' + pair[1] + '</option>';
          }).join('') + '</select></label>';
      }
      var open = ch.href
        ? '<a id="' + opsWeeklyField_(ch.id, 'open') + '" data-weekly-open="' + escapeHtml(ch.id) + '" href="' + escapeHtml(ch.href) + '" target="_blank" rel="noopener noreferrer">채널 열기</a>'
        : '<span data-weekly-open="' + escapeHtml(ch.id) + '">열 주소 없음</span>';
      var goal = opsWeeklyGoal_(ch.id);
      var metricFields = (OPS_WEEKLY_METRICS_[ch.id] || []).map(function(metric){
        var savedMetric = care.metrics && care.metrics[metric.id];
        var metricValue = savedMetric == null || savedMetric === '' ? '' : String(savedMetric);
        return '<label>' + escapeHtml(metric.label) + '<input type="number" min="0" step="1" inputmode="numeric" id="' + opsWeeklyField_(ch.id, 'metric-' + metric.id) + '" data-weekly-field="metric" data-weekly-metric="' + escapeHtml(metric.id) + '" value="' + escapeHtml(metricValue) + '" oninput="paintOpsWeeklyDelta_(\'' + ch.id + '\')"></label>';
      }).join('');
      var metricFold = metricFields
        ? ('<details class="ops-weekly-metrics" data-weekly-metrics="' + escapeHtml(ch.id) + '"><summary>채널 수치</summary><div class="ops-weekly-metrics-grid">' + metricFields + '</div></details>')
        : '';
      var decision = opsNormalizeDecision_(care.decision);
      var decisionOpts = [['', '기록 안 함'], ['keep', '유지'], ['revise', '수정'], ['test', '시험']].map(function(pair){
        return '<option value="' + pair[0] + '"' + (decision.choice === pair[0] ? ' selected' : '') + '>' + pair[1] + '</option>';
      }).join('');
      var ownerOpts = [''].concat(OPS_CH_OWNERS_).map(function(name){
        var label = name || '기록 안 함';
        return '<option value="' + escapeHtml(name) + '"' + (decision.owner === name ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      }).join('');
      var overdue = opsDecisionOverdue_(care);
      var checkedLabel = care.checkedAt ? formatOpsMd_(care.checkedAt) : '미확인';
      var warnHtml = overdue
        ? ' <span class="ops-check-warn" data-result-overdue="' + escapeHtml(ch.id) + '">결과 확인 지연</span>'
        : '';
      var profile = opsNormalizeProfileCheck_(care.profileCheck);
      var profileWarn = opsProfileWarnText_(care);
      var profileDate = profile.checkedAt ? formatOpsMd_(profile.checkedAt) : '미확인';
      var featureHint = ch.id === 'threads' ? '예: 쓰레드 AMA' : ((String(ch.id).indexOf('ig_') === 0) ? '예: 인스타 리포스트' : '예: 쓰레드 AMA, 인스타 리포스트');
      var profileFold = '<details class="ops-weekly-profile" data-weekly-profile="' + escapeHtml(ch.id) + '">' +
        '<summary>월 1회 프로필 점검 · 마지막 점검일 ' + escapeHtml(profileDate) + (profileWarn ? (' · ' + escapeHtml(profileWarn)) : '') + '</summary>' +
        '<div class="ops-weekly-checkline">' +
        '<label><input type="checkbox" id="' + opsWeeklyField_(ch.id, 'profile-bio') + '" data-weekly-profile-item="bio"' + (profile.bio ? ' checked' : '') + '> 소개글</label>' +
        '<label><input type="checkbox" id="' + opsWeeklyField_(ch.id, 'profile-pinned') + '" data-weekly-profile-item="pinned"' + (profile.pinned ? ' checked' : '') + '> 고정 게시물</label>' +
        '<label><input type="checkbox" id="' + opsWeeklyField_(ch.id, 'profile-links') + '" data-weekly-profile-item="links"' + (profile.links ? ' checked' : '') + '> 링크 작동</label>' +
        '<label><input type="checkbox" id="' + opsWeeklyField_(ch.id, 'profile-highlights') + '" data-weekly-profile-item="highlights"' + (profile.highlights ? ' checked' : '') + '> 하이라이트</label>' +
        '<label><input type="checkbox" id="' + opsWeeklyField_(ch.id, 'profile-feature') + '" data-weekly-profile-item="newFeature"' + (profile.newFeature ? ' checked' : '') + '> 새 기능 시험 여부 (' + escapeHtml(featureHint) + ')</label>' +
        '</div>' +
        '<button type="button" class="ops-tool-btn" data-weekly-profile-save="' + escapeHtml(ch.id) + '" onclick="saveOpsProfileCheck_(\'' + ch.id + '\')">프로필 점검 저장</button>' +
        '</details>';
      var checkLines = '';
      if(ch.kind !== 'ads'){
        var checks = care.checks || {};
        checkLines = '<div class="ops-weekly-checkline">' +
          '<label><input type="checkbox" id="' + opsWeeklyField_(ch.id, 'intake') + '" data-weekly-field="intake"' + (checks.intake ? ' checked' : '') + '> 외부 링크·온라인 문진 유입 확인</label>' +
          '<label><input type="checkbox" id="' + opsWeeklyField_(ch.id, 'reserve') + '" data-weekly-field="reserve"' + (checks.reserveLive ? ' checked' : '') + '> 예약 게시가 실제로 올라갔는지 확인</label>';
        if(ch.id === 'threads'){
          checkLines +=
            '<label><input type="checkbox" id="' + opsWeeklyField_(ch.id, 'format') + '" data-weekly-field="format"' + (checks.threadsFormat ? ' checked' : '') + '> 포맷(단일/타래)·링크 위치(본문/댓글) 기록</label>' +
            '<label><input type="checkbox" id="' + opsWeeklyField_(ch.id, 'utm') + '" data-weekly-field="utm"' + (checks.threadsUtm ? ' checked' : '') + '> 신규 외부 링크 UTM 적용 확인</label>';
        }
        checkLines += '</div>';
        if(ch.id === 'threads'){
          checkLines += '<p class="ops-share-note">시험 2~4주: 글마다 포맷(단일/타래)과 링크 위치(본문/댓글)를 메모에 적고, 조회수 중앙값·최댓값, 순수 외부 답글(자답 제외)·재게시, UTM 적용 여부·유입 수를 위 칸에 넣습니다. 12/26부터 댓글 링크 2~3건과 본문 링크 2~3건을 비교합니다.</p>';
        }
      }
      var deltaText = opsWeekDeltaLines_(ch.id, 'care').join(' · ');
      var baselineText = opsBaselineDeltaLines_(ch.id, 'care').join(' · ');
      return '<form id="ops-weekly-form-' + escapeHtml(ch.id) + '" class="ops-weekly-form" data-weekly-channel="' + escapeHtml(ch.id) + '" onsubmit="return false;">' +
        '<p class="ops-weekly-goal" id="' + opsWeeklyField_(ch.id, 'goal') + '" data-weekly-goal="' + escapeHtml(ch.id) + '">1차 목표 · ' + escapeHtml(goal) + '</p>' +
        '<div class="ops-weekly-head"><strong>' + escapeHtml(ch.label) + '</strong> ' + open +
        ' <span id="ops-weekly-week-' + escapeHtml(ch.id) + '" data-weekly-checked="' + escapeHtml(ch.id) + '" data-checked="' + (checked ? 'true' : 'false') + '">' + (checked ? '이번 주 점검함' : '이번 주 미점검') + '</span>' +
        ' <span class="ops-weekly-checked-at" data-weekly-checked-at="' + escapeHtml(ch.id) + '">최근 점검일 ' + escapeHtml(checkedLabel) + '</span>' + warnHtml + '</div>' +
        '<div class="ops-weekly-grid">' +
        '<label>최근 게시일<input type="date" id="' + opsWeeklyField_(ch.id, 'date') + '" data-weekly-field="date" value="' + escapeHtml(day) + '"></label>' +
        '<label>7일 건수<input type="number" min="0" step="1" inputmode="numeric" id="' + opsWeeklyField_(ch.id, 'n7') + '" data-weekly-field="n7" value="' + escapeHtml(count) + '" oninput="paintOpsWeeklyDelta_(\'' + ch.id + '\')"></label>' +
        metricFold +
        '<label>상태<select id="' + opsWeeklyField_(ch.id, 'status') + '" data-weekly-field="status">' + statusOpts + '</select></label>' +
        '<label>확인 방식<select id="' + opsWeeklyField_(ch.id, 'method') + '" data-weekly-field="method">' + methodOpts + '</select></label>' +
        collab +
        checkLines +
        '<label>결정<select id="' + opsWeeklyField_(ch.id, 'decision') + '" data-weekly-field="decision">' + decisionOpts + '</select></label>' +
        '<label>담당<select id="' + opsWeeklyField_(ch.id, 'decision-owner') + '" data-weekly-field="decision-owner">' + ownerOpts + '</select></label>' +
        '<label class="ops-weekly-memo">첫 행동<input type="text" id="' + opsWeeklyField_(ch.id, 'decision-action') + '" data-weekly-field="decision-action" value="' + escapeHtml(decision.firstAction) + '" maxlength="120"></label>' +
        '<label>결과 확인일<input type="date" id="' + opsWeeklyField_(ch.id, 'decision-due') + '" data-weekly-field="decision-due" value="' + escapeHtml(decision.resultCheckOn) + '"></label>' +
        '<label class="ops-weekly-memo">결과<textarea id="' + opsWeeklyField_(ch.id, 'decision-result') + '" data-weekly-field="decision-result" rows="2">' + escapeHtml(decision.result) + '</textarea></label>' +
        '<label class="ops-weekly-memo">메모<textarea id="' + opsWeeklyField_(ch.id, 'memo') + '" data-weekly-field="memo" rows="2">' + escapeHtml(care.memo || '') + '</textarea></label>' +
        profileFold +
        '</div>' +
        '<p class="ops-weekly-delta" id="' + opsWeeklyField_(ch.id, 'delta') + '" data-weekly-delta="' + escapeHtml(ch.id) + '">' + (deltaText ? escapeHtml(deltaText) : '이번 주 수치를 넣으면 직전 주와 비교합니다.') + '</p>' +
        '<p class="ops-weekly-delta" id="' + opsWeeklyField_(ch.id, 'baseline') + '" data-weekly-baseline="' + escapeHtml(ch.id) + '">' + (baselineText ? escapeHtml(baselineText) : '이번 주 수치를 넣으면 최근 7일과 직전 4주 주평균을 비교합니다.') + '</p>' +
        '<button type="button" class="ops-tool-btn" id="ops-weekly-save-' + escapeHtml(ch.id) + '" data-weekly-save="' + escapeHtml(ch.id) + '" onclick="saveOpsWeeklyChannel_(\'' + ch.id + '\')">저장</button>' +
        '</form>';
    }).join('');
    return '<section class="ops-weekly-group" data-weekly-group="' + escapeHtml(group.id) + '"><h3>' + escapeHtml(group.title) + '</h3>' + forms + '</section>';
  }).join('');
  return '<div class="ops-weekly-check">' +
    '<h2 class="ops-share-h">주간 채널 점검</h2>' +
    opsWeeklyLoginHTML_() +
    '<p class="ops-share-note">채널마다 최근 게시일, 7일 건수, 상태, 메모, 확인 방식, 결정·첫 행동·담당·결과 확인일을 적고 저장하면 그 채널의 ops:note 기록에 남습니다. 저장하면 최근 점검일이 오늘이 되고 이번 주 점검으로 표시됩니다. 비교 기간은 최근 7일 vs 직전 4주 주평균으로 고정합니다. 결과 확인일이 지났는데 결과가 비어 있으면 최근 점검일 옆에 경고가 납니다. 프로필 점검은 30일이 지나면 표시합니다. 분석하기·자동 지표 점검·금지어 체크는 아래와 각 현황 탭에 그대로 있습니다.</p>' +
    '<button type="button" class="ops-tool-btn" id="ops-weekly-copy" data-weekly-action="copy-summary" onclick="copyOpsAuditSummary_(\'week\')">점검 요약 복사</button>' +
    groups +
    renderOpsWeekReviewHTML_() +
    '<p id="ops-weekly-save-status" class="ops-share-note" data-weekly-save-status=""></p>' +
    '</div>';
}
function renderOpsWorkStatusModalHTML_(){
  var numbers = '';
  var more = '';
  try { numbers = renderOpsContentNumbersHTML_(OPS_STATUS_CHANNELS_.common, false, { wideAlert: true }); } catch(eNum){ numbers = ''; }
  try { more = renderOpsFilteredBoard_(OPS_STATUS_CHANNELS_.more, { bare: true }); } catch(eMore){ more = ''; }
  return '<div class="modal-box upload-sched-box ops-work-box" role="dialog" aria-modal="true" aria-labelledby="ops-work-title" onclick="event.stopPropagation()">' +
    '<div class="modal-header"><div class="modal-title" id="ops-work-title">업무 현황</div>' +
    '<button type="button" class="prompt-modal-close" data-ops-modal-close onclick="closeOpsWorkStatusModal_()" aria-label="닫기">×</button></div>' +
    '<div class="ops-work-scroll ops-share">' +
    '<p class="ops-share-note">주간 채널 점검은 이 창에서 기록합니다. 지점 안내와 교육 운영 설명은 각 탭에 있습니다.</p>' +
    '<section id="ops-weekly-check" data-weekly-check="1">' + renderOpsWeeklyCheckHTML_() + '</section>' +
    renderOpsOperatingLinesHTML_('common') +
    renderOpsHandoverHostHTML_('common', true) +
    opsFoldHtml_('channel-numbers', '게시 수 · 빠진 날 · 분석', numbers || '<p class="ops-share-note">게시 수를 불러오지 못했습니다.</p>', { expanded: true }) +
    (more ? opsFoldHtml_('channels-more', '확장 후보', more, { expanded: true }) : '') +
    '</div></div>';
}
function renderOpsAuditModalHTML_(scope){
  var ids = opsScopeChannelIds_(scope);
  var rows = opsCollectChannelRows_(ids);
  var selected = '';
  var openMap = (readOpsStatusUi_().openChannels) || {};
  ids.forEach(function(id){ if(!selected && openMap[id]) selected = id; });
  var anyHot = rows.some(opsChannelNeedsAttention_);
  var body = rows.map(function(row){
    var care = row.care || {};
    var include = selected ? row.ch.id === selected : (anyHot ? opsChannelNeedsAttention_(row) : true);
    var day = opsYmdInput_(care.lastPublishedAt);
    var count = care.recent7dCount == null || care.recent7dCount === '' ? '' : String(care.recent7dCount);
    var runOpts = [['', '기록 안 함'], ['active', '가동'], ['paused', '일시중지'], ['check', '확인 필요']].map(function(pair){
      return '<option value="' + pair[0] + '"' + ((care.runStatus || '') === pair[0] ? ' selected' : '') + '>' + pair[1] + '</option>';
    }).join('');
    var collab = '';
    if(OPS_COLLAB_IDS_.indexOf(row.ch.id) >= 0){
      collab = '<label>공동 게시<select data-audit-collab>' +
        [['', '기록 안 함'], ['accepted', '수락됨'], ['pending', '미수락'], ['check', '확인 필요']].map(function(pair){
          return '<option value="' + pair[0] + '"' + ((care.collab || '') === pair[0] ? ' selected' : '') + '>' + pair[1] + '</option>';
        }).join('') + '</select></label>';
    }
    return '<fieldset class="ops-audit-row" data-audit-id="' + escapeHtml(row.ch.id) + '">' +
      '<legend><label><input type="checkbox" data-audit-include' + (include ? ' checked' : '') + '> ' + escapeHtml(row.ch.label) + '</label></legend>' +
      '<div class="ops-audit-grid">' +
      '<label>최근 게시일<input type="date" data-audit-date value="' + escapeHtml(day) + '"></label>' +
      '<label>최근 7일 발행 수<input type="number" min="0" step="1" inputmode="numeric" data-audit-n7 value="' + escapeHtml(count) + '"></label>' +
      '<label>가동 여부<select data-audit-run>' + runOpts + '</select></label>' +
      collab +
      '<label class="ops-audit-memo">점검 메모<textarea data-audit-memo rows="2">' + escapeHtml(care.memo || '') + '</textarea></label>' +
      '</div></fieldset>';
  }).join('');
  var title = scope === 'branch' ? '지점 점검 기록' : (scope === 'edu' ? '교육 점검 기록' : '공통 점검 기록');
  return '<div class="modal-box ops-audit-box" role="dialog" aria-modal="true" aria-labelledby="ops-audit-title" onclick="event.stopPropagation()">' +
    '<div class="modal-header"><div class="modal-title" id="ops-audit-title">' + title + '</div>' +
    '<button type="button" class="prompt-modal-close" data-ops-modal-close onclick="closeOpsAuditModal_()" aria-label="닫기">×</button></div>' +
    '<p class="ops-share-note">체크한 채널만 저장하고, 최근 점검일을 오늘로 남깁니다. 날짜나 7일 건수를 비우면 자동 집계를 씁니다. 가동 여부는 아파트너·광고처럼 로그인이 필요한 채널에 적습니다.</p>' +
    '<form id="ops-audit-form" class="ops-audit-form" onsubmit="return false;">' + (body || '<p class="ops-share-note">채널이 없습니다.</p>') + '</form>' +
    '<div class="ops-audit-actions"><button type="button" class="ops-tool-btn" onclick="closeOpsAuditModal_()">닫기</button>' +
    '<button type="button" class="ops-tool-btn is-on" onclick="saveOpsAuditForm_()">저장</button></div></div>';
}
function renderOpsBannedModalHTML_(scope){
  var picked = scope === 'branch' ? 'place' : (scope === 'edu' ? 'news' : 'bio');
  var options = OPS_BANNED_CONTEXTS_.map(function(row){
    return '<option value="' + row.id + '"' + (row.id === picked ? ' selected' : '') + '>' + escapeHtml(row.label) + '</option>';
  }).join('');
  return '<div class="modal-box ops-banned-box" role="dialog" aria-modal="true" aria-labelledby="ops-banned-title" onclick="event.stopPropagation()">' +
    '<div class="modal-header"><div class="modal-title" id="ops-banned-title">금지어 체크</div>' +
    '<button type="button" class="prompt-modal-close" data-ops-modal-close onclick="closeOpsBannedWordModal_()" aria-label="닫기">×</button></div>' +
    '<p class="ops-share-note">소개, 네이버 플레이스 소개, 소식 문안을 붙여 넣으면 금지어와 주의 표현을 표시합니다. 교정은 과정·학회 이름이면 빼 둡니다. 도수 건강 글이 아니면 도수치료 홍보 표현도 표시합니다.</p>' +
    '<label class="ops-audit-label">검사 위치<select id="ops-banned-context">' + options + '</select></label>' +
    '<textarea id="ops-banned-input" class="ops-banned-input" rows="6" placeholder="바이오, 플레이스 소개, 소식 문안"></textarea>' +
    '<div class="ops-audit-actions"><button type="button" class="ops-tool-btn is-on" onclick="runOpsBannedWordCheck_()">검사</button></div>' +
    '<div id="ops-banned-result" class="ops-banned-result" aria-live="polite"></div></div>';
}
function renderDirectorGuideHTML_(){
  var data = sharePublic_();
  var guide = data && data.directorGuide;
  if(!guide) return '';
  var items = (guide.items || []).map(function(row){
    return '<li><strong>' + escapeHtml(row.label || '') + '</strong> · ' + escapeHtml(row.text || '') + '</li>';
  }).join('');
  if(!items) return '';
  return '<section class="ops-share-card ops-director-guide" id="ops-director-guide" data-share-source="share-data.js">' +
    '<h2>' + escapeHtml(guide.title || '지점 원장님께 · 우리 운영 방식') + '</h2>' +
    '<p class="ops-share-note">' + escapeHtml(guide.lead || '') + '</p>' +
    '<ul class="ops-inspect-list">' + items + '</ul>' +
    '<a class="ops-share-link" href="share.html" target="_blank" rel="noopener">지점 원장용 공유 페이지</a></section>';
}
function renderOpsCommonTabHTML_(){
  var board = renderOpsScopeBoard_(OPS_STATUS_CHANNELS_.common, 'common');
  var plan = '';
  try { plan = '<section class="ops-share-card ops-share-plan">' + renderOpsPlanStripHTML_() + '</section>'; } catch(ePlan){ plan = ''; }
  try { setTimeout(loadBlogRssForStatus_, 0); } catch(eRssLoad){}
  var directorGuide = '';
  try { directorGuide = renderDirectorGuideHTML_(); } catch(eDirectorGuide){ directorGuide = ''; }
  var inspectGuide = '';
  try { inspectGuide = (typeof renderOpsInspectGuideHTML_ === 'function') ? renderOpsInspectGuideHTML_() : ''; } catch(eInspectGuide){ inspectGuide = ''; }
  var writingGuide = '';
  try { writingGuide = (typeof renderOpsWritingGuideHTML_ === 'function') ? renderOpsWritingGuideHTML_() : ''; } catch(eWritingGuide){ writingGuide = ''; }
  return plan + directorGuide + writingGuide + inspectGuide +
    '<section class="ops-share-card"><h2>대표 채널</h2><p class="ops-share-note">네이버 블로그, 인스타 @dr.park_dc.pt, 쓰레드 @dr.park_dc.pt, 프로필 링크 허브. 신호등은 최근 게시일과 최근 7일 발행 수입니다. 최근 점검일과 확인 방식은 따로 보입니다. 줄을 누르면 점검과 자세히가 열립니다.</p>' +
    renderOpsChannelToolsHTML_('common') +
    (board || '<p class="ops-share-note">채널을 불러오지 못했습니다.</p>') + '</section>';
}
function opsAdsReportEmpty_(itemId){
  var rep = readKeywordAdsReport_(itemId);
  if(!rep) return true;
  var nv = rep.naver;
  var hasNaver = !!(nv && (nv.campaign || (nv.stats7 && (nv.stats7.imp || nv.stats7.clk || nv.stats7.cost))));
  var hasGoogle = !!(rep.google && rep.google.branch);
  return !hasNaver && !hasGoogle;
}
function adsManualLight_(statusId){
  if(statusId === 'running') return { color: '#047857', text: '운영 중' };
  if(statusId === 'paused' || statusId === 'review') return { color: '#CA8A04', text: '일시중지 · 확인' };
  if(statusId === 'canceled') return { color: '#DC2626', text: '계정 확인 필요' };
  if(statusId === 'none') return { color: '#64748B', text: '캠페인 없음' };
  return { color: '#64748B', text: '가동 여부 미확인' };
}
function renderOpsAdsCompactHTML_(itemId, title){
  var om = typeof getOpsManualState_ === 'function' ? getOpsManualState_() : {};
  var manual = (om.keywordAds && om.keywordAds[itemId] && om.keywordAds[itemId].manual) || {};
  var google = adsManualLight_((manual.google || {}).status || '');
  var naver = adsManualLight_((manual.naver || {}).status || '');
  function line(name, light){
    return '<div class="ops-ch-row" data-ads-compact="' + escapeHtml(itemId) + '">' +
      '<i class="ops-ch-dot" style="background:' + light.color + '"></i>' +
      '<span><span class="ops-ch-name">' + escapeHtml(name) + '</span> <span class="ops-ch-chip ops-ch-method ops-ch-method-manual">수동</span>' +
      '<div class="ops-ch-reason">' + escapeHtml(light.text) + '</div></span></div>';
  }
  var button = typeof runOpsMarketingAnalyze_ === 'function'
    ? '<button type="button" class="ops-kw-btn" onclick="runOpsMarketingAnalyze_(\'' + itemId + '\')">수치 불러오기</button>'
    : '';
  return '<h2 class="ops-share-h">' + escapeHtml(title) + ' 광고</h2><section class="ops-share-card ops-ads-compact" data-ads-item="' + escapeHtml(itemId) + '">' +
    '<p class="ops-share-note">보고서를 아직 불러오지 않았습니다. 지점 가동만 표시합니다.</p>' +
    line('네이버 검색광고', naver) + line('구글 검색광고', google) + button + '</section>';
}
function renderOpsBranchAdsHTML_(filter){
  var blocks = [];
  function one(id, title){
    if(opsAdsReportEmpty_(id)) return renderOpsAdsCompactHTML_(id, title);
    if(typeof renderOpsMarketingPanelHTML_ !== 'function') return renderOpsAdsCompactHTML_(id, title);
    return '<h2 class="ops-share-h">' + escapeHtml(title) + ' 광고</h2><section class="ops-share-card">' + renderOpsMarketingPanelHTML_(id) + '</section>';
  }
  if(filter !== 'jakjeon') blocks.push(one('ops-y-26', '약수점'));
  if(filter !== 'yaksu') blocks.push(one('ops-j-26', '인천점'));
  return blocks.join('');
}
function renderOpsBranchTabHTML_(filter){
  var filters = [['all', '전체'], ['yaksu', '약수점'], ['jakjeon', '인천점']].map(function(pair){
    var on = filter === pair[0];
    return '<button type="button" aria-pressed="' + (on ? 'true' : 'false') + '" onclick="setOpsBranchFilter_(\'' + pair[0] + '\')">' + pair[1] + '</button>';
  }).join('');
  var board = renderOpsScopeBoard_(opsNewsChannelIds_(filter), 'branch');
  var numbers = '';
  try { numbers = renderOpsContentNumbersHTML_(opsNewsContentIds_(filter), true); } catch(eNum){ numbers = ''; }
  var adLights = '';
  try { adLights = renderOpsFilteredBoard_(OPS_STATUS_CHANNELS_.ads, { bare: true }); } catch(eAds){ adLights = ''; }
  setTimeout(loadOpsHandoverDoc_, 0);
  return '<div class="ops-share-filters" role="group" aria-label="지점 필터">' + filters + '</div>' +
    '<section class="ops-share-card"><h2>지점 소식</h2><p class="ops-share-note">네이버 플레이스, 당근, 카카오 채널, 아파트너. 최근 게시일과 주간 목표, 신호등입니다. 줄을 누르면 이번 주 발행 완료와 자세히가 열립니다.</p>' +
    renderOpsChannelToolsHTML_('branch') +
    (board || '<p class="ops-share-note">소식 채널을 불러오지 못했습니다.</p>') + '</section>' +
    renderOpsOperatingLinesHTML_('branch') +
    renderOpsHandoverHostHTML_('branch', true) +
    opsFoldHtml_('news-numbers-' + filter, '소식 게시 수 · 빠진 날', numbers || '<p class="ops-share-note">소식 게시 수를 불러오지 못했습니다.</p>') +
    '<p class="ops-share-note">지점별 네이버·구글 광고 가동과 신호입니다. 수치 보고서가 있는 지점은 상세를 함께 보여 줍니다.</p>' +
    renderOpsBranchAdsHTML_(filter) +
    (adLights ? opsFoldHtml_('ads-lights', '광고 채널 신호', adLights) : '') +
    renderOpsStatusExtrasHTML_('branch', filter);
}
function renderOpsCafeProgressHTML_(){
  if(typeof PlannerCafe === 'undefined' || !state) return '';
  var today = '';
  try { today = shareKstYmd_(new Date()); } catch(eDay){ today = ''; }
  var rows = [];
  [3, 5, 4].forEach(function(catId){
    var cat = (typeof CATEGORIES !== 'undefined') ? CATEGORIES[catId] : null;
    var drafts = cat && cat.drafts ? cat.drafts : [];
    var part = PlannerCafe.postRows(catId, drafts, function(draftId){
      var content = null;
      try { content = (typeof getDraftContent_ === 'function') ? getDraftContent_(draftId) : null; } catch(eContent){ content = null; }
      return content && content.cafe;
    }, today);
    rows = rows.concat(part);
  });
  return PlannerCafe.opsProgressHTML(rows);
}
function renderOpsEduTabHTML_(){
  var board = renderOpsScopeBoard_(OPS_STATUS_CHANNELS_.edu, 'edu');
  var more = '';
  try { more = renderOpsFilteredBoard_(OPS_STATUS_CHANNELS_.eduMore, { bare: true }); } catch(eMore){ more = ''; }
  setTimeout(loadOpsHandoverDoc_, 0);
  return renderShareCoursesHTML_() +
    renderOpsCafeProgressHTML_() +
    '<section class="ops-share-card"><h2>교육 채널</h2>' + renderShareCafeNoteHTML_() +
    '<p class="ops-share-note">물작메 카페, 교육 카페 CMT·Re:Al·IFC, 인스타 공동 게시 @cmt_academy · @re.al_movement_official · @dr.face_ifc. 신호등과 이번 주 발행 수입니다. 직접 게시 채널은 줄을 눌러 이번 주 발행 완료를 남깁니다.</p>' +
    '<p class="ops-share-note">2027-01부터 · 외부 교육 홍보는 각 채널 매주 1회. 굿잡피티처럼 중복 게시 금지 규정이 있는 곳은 과정당 1건. 인스타 @dr.park_dc.pt는 2주에 한 번만 집중 홍보(상세 모집·일정 블록), 나머지 한 번은 정보 위주·짧게 언급(프로필 링크 한 줄). 12/30 마감 뒤 1월 카드에서 [2027 연말 사전 신청 혜택]을 뺍니다. 정보·모임 글에서 「과정 안내는 프로필 링크」 CTA 앞에는 왜 이 모임·계정에서 이 이야기를 나누는지 중간 다리 1줄을 두고, IFC 글은 「교육을 마치면 끝이 아니라, 함께 성장하는 시작」의 방향을 맥락에 맞게 녹입니다.</p>' +
    renderOpsChannelToolsHTML_('edu') +
    (board || '<p class="ops-share-note">교육 채널을 불러오지 못했습니다.</p>') + '</section>' +
    renderOpsHandoverHostHTML_('edu', true) +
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
  var headBtn = '';
  if(tab === 'common') headBtn = '<button type="button" class="ops-setup-link" onclick="openOpsWorkStatusModal_()">업무 현황</button>';
  else if(tab === 'branch') headBtn = '<button type="button" class="ops-setup-link" onclick="selectOpsBranchFromNav_(\'yaksu\')">지점 셋팅</button>';
  return '<div class="ops-manual-wrap ops-share" data-ops-tab="' + tab + '" data-ops-branch="' + escapeHtml(filter) + '">' + tabHtml +
    '<div class="ops-share-head"><div class="ops-manual-title">현황 · ' + escapeHtml(label) + '</div>' + headBtn + '</div>' +
    body + '</div>';
}
window.refreshOpsAutoSignals_ = function(scope){
  scope = scope || 'common';
  if(typeof setAppToast === 'function') setAppToast('자동 지표를 다시 계산하는 중입니다.', { duration: 1600, variant: 'ok' });
  return fetchBlogRssPosts_().then(function(posts){
    var rssNote = (posts && posts.length) ? ('블로그 RSS ' + posts.length + '건') : '블로그 RSS를 받지 못해 플래너 발행 기록으로 계산';
    if(posts && posts.length) mergeBlogRssPosts_(posts);
    var stats = opsAutoSignalStats_(scope);
    var bag = readOpsStatusUi_();
    bag.autoSignalAt = new Date().toISOString();
    bag.autoSignalNote = rssNote + ' · 최근 7일 ' + stats.n7 + ' · 예약 ' + stats.scheduled;
    writeOpsStatusUi_(bag);
    paintChannelBoard_();
    if(typeof setAppToast === 'function'){
      setAppToast('자동 지표를 다시 계산했습니다. 채널 ' + stats.channels + ' · 최근 7일 발행 ' + stats.n7 + ' · 예약 ' + stats.scheduled + ' · ' + rssNote, { duration: 4600, variant: 'ok' });
    }
    return stats;
  });
};
window.toggleOpsAttentionFilter_ = function(scope){
  var bag = readOpsStatusUi_();
  if(!bag.attention || typeof bag.attention !== 'object') bag.attention = {};
  bag.attention[scope] = !bag.attention[scope];
  writeOpsStatusUi_(bag);
  paintChannelBoard_();
  if(typeof setAppToast === 'function') setAppToast(bag.attention[scope] ? '주의 채널만 봅니다.' : '전체 채널을 봅니다.', { duration: 2200, variant: 'ok' });
};
window.copyOpsAuditSummary_ = function(scope){
  var text = opsAuditSummaryText_(scope || 'common');
  function done(ok){
    if(typeof setAppToast === 'function') setAppToast(ok ? '점검 요약을 복사했습니다.' : '복사하지 못했습니다.', { duration: 2800, variant: ok ? 'ok' : 'err' });
  }
  if(typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(function(){ done(true); }).catch(function(){ done(copyOpsTextFallback_(text)); });
  } else done(copyOpsTextFallback_(text));
  return text;
};
window.openOpsWorkStatusModal_ = function(){
  openOpsOverlay_('ops-work-overlay', renderOpsWorkStatusModalHTML_(), function(){
    loadOpsHandoverDoc_();
    try { applyOpsPostTableFilters_(); } catch(eFilter){}
  });
};
window.closeOpsWorkStatusModal_ = function(){ return closeOpsOverlay_('ops-work-overlay'); };
window.openOpsAuditForm_ = function(scope){
  openOpsOverlay_('ops-audit-overlay', renderOpsAuditModalHTML_(scope || 'common'));
};
window.closeOpsAuditModal_ = function(){ return closeOpsOverlay_('ops-audit-overlay'); };
function refreshOpsWeeklyCheckHTML_(){
  var host = typeof document !== 'undefined' ? document.getElementById('ops-weekly-check') : null;
  if(!host) return false;
  var scroller = host.closest ? host.closest('.ops-work-scroll') : null;
  var top = scroller ? scroller.scrollTop : 0;
  host.innerHTML = renderOpsWeeklyCheckHTML_();
  if(scroller) scroller.scrollTop = top;
  return true;
}
window.saveOpsWeeklyChannel_ = function(id){
  id = String(id || '');
  function val(field){
    var el = document.getElementById('ops-weekly-' + field + '-' + id);
    return el ? el.value : '';
  }
  var fields = {
    lastPublishedAt: val('date'),
    recent7dCount: val('n7'),
    memo: val('memo'),
    runStatus: val('status'),
    verifyMethod: val('method')
  };
  if(document.getElementById('ops-weekly-collab-' + id)) fields.collab = val('collab');
  var metrics = {};
  var metricEls = document.querySelectorAll ? document.querySelectorAll('#ops-weekly-form-' + id + ' [data-weekly-metric]') : [];
  for(var mi = 0; mi < metricEls.length; mi++){
    var key = metricEls[mi].getAttribute('data-weekly-metric');
    if(key) metrics[key] = metricEls[mi].value;
  }
  if(metricEls.length) fields.metrics = metrics;
  var intakeEl = document.getElementById('ops-weekly-intake-' + id);
  var reserveEl = document.getElementById('ops-weekly-reserve-' + id);
  var formatEl = document.getElementById('ops-weekly-format-' + id);
  var utmEl = document.getElementById('ops-weekly-utm-' + id);
  if(intakeEl || reserveEl || formatEl || utmEl){
    fields.checks = {};
    if(intakeEl) fields.checks.intake = !!intakeEl.checked;
    if(reserveEl) fields.checks.reserveLive = !!reserveEl.checked;
    if(formatEl) fields.checks.threadsFormat = !!formatEl.checked;
    if(utmEl) fields.checks.threadsUtm = !!utmEl.checked;
  }
  fields.decision = {
    choice: val('decision'),
    owner: val('decision-owner'),
    firstAction: val('decision-action'),
    resultCheckOn: val('decision-due'),
    result: val('decision-result')
  };
  var profileBio = document.getElementById('ops-weekly-profile-bio-' + id);
  if(profileBio){
    fields.profileCheck = {
      bio: !!profileBio.checked,
      pinned: !!(document.getElementById('ops-weekly-profile-pinned-' + id) || {}).checked,
      links: !!(document.getElementById('ops-weekly-profile-links-' + id) || {}).checked,
      highlights: !!(document.getElementById('ops-weekly-profile-highlights-' + id) || {}).checked,
      newFeature: !!(document.getElementById('ops-weekly-profile-feature-' + id) || {}).checked
    };
  }
  var result = applyOpsChannelAudit_(id, fields);
  var status = document.getElementById('ops-weekly-save-status');
  var login = opsTeamLoginState_();
  var msg = '';
  if(!result || !result.ok){
    msg = (result && result.error) || '저장하지 못했습니다.';
    if(status){
      status.textContent = msg;
      status.setAttribute('data-weekly-save-status', 'error');
    }
    if(typeof setAppToast === 'function') setAppToast(msg, { duration: 3200, variant: 'err' });
    return result;
  }
  if(login.email){
    msg = '저장했습니다. ' + id + ' · 서버 동기화 대기열에 넣었습니다. (' + login.email + ')';
    if(status) status.setAttribute('data-weekly-save-status', 'queued');
  } else {
    msg = '이 기기에 저장했습니다. 팀 로그인이 없어 서버 점검 기록에는 올라가지 않습니다. 상단 동기화에서 팀 로그인한 뒤 다시 저장해 주세요.';
    if(status) status.setAttribute('data-weekly-save-status', 'local-only');
  }
  try { paintChannelBoard_(); } catch(ePaint){}
  try { paintOpsWeeklyDelta_(id); } catch(eDelta){}
  try { refreshOpsWeeklyCheckHTML_(); } catch(eRefresh){}
  status = document.getElementById('ops-weekly-save-status');
  if(status){
    status.textContent = msg;
    status.setAttribute('data-weekly-save-status', login.email ? 'queued' : 'local-only');
  }
  try {
    var form = document.getElementById('ops-weekly-form-' + id);
    if(form){
      form.classList.add('is-focus');
      form.scrollIntoView({ block: 'center' });
    }
  } catch(eFocus){}
  if(typeof setAppToast === 'function') setAppToast(msg, { duration: 4200, variant: login.email ? 'ok' : 'err' });
  return result;
};
window.saveOpsProfileCheck_ = function(id){
  id = String(id || '');
  var care = readChannelCare_(id);
  var bioEl = document.getElementById('ops-weekly-profile-bio-' + id);
  care.profileCheck = {
    bio: !!(bioEl && bioEl.checked),
    pinned: !!(document.getElementById('ops-weekly-profile-pinned-' + id) || {}).checked,
    links: !!(document.getElementById('ops-weekly-profile-links-' + id) || {}).checked,
    highlights: !!(document.getElementById('ops-weekly-profile-highlights-' + id) || {}).checked,
    newFeature: !!(document.getElementById('ops-weekly-profile-feature-' + id) || {}).checked,
    checkedAt: new Date().toISOString()
  };
  writeChannelCare_(id, care);
  try { paintChannelBoard_(); } catch(ePaint){}
  try { refreshOpsWeeklyCheckHTML_(); } catch(eRefresh){}
  try {
    var form = document.getElementById('ops-weekly-form-' + id);
    if(form){
      form.classList.add('is-focus');
      form.scrollIntoView({ block: 'center' });
    }
  } catch(eFocus){}
  var status = document.getElementById('ops-weekly-save-status');
  var login = opsTeamLoginState_();
  var msg = login.email
    ? ('프로필 점검을 저장했습니다. ' + id + ' · 마지막 점검일을 오늘로 남겼습니다.')
    : '이 기기에 프로필 점검을 저장했습니다. 팀 로그인이 없어 서버 점검 기록에는 올라가지 않습니다.';
  if(status) status.textContent = msg;
  if(typeof setAppToast === 'function') setAppToast(msg, { duration: 3600, variant: login.email ? 'ok' : 'err' });
  return { ok: true, id: id, profileCheck: care.profileCheck };
};
window.focusOpsWeeklyChannel_ = function(id){
  id = String(id || '');
  var form = document.getElementById('ops-weekly-form-' + id);
  if(!form && typeof openOpsWorkStatusModal_ === 'function'){
    openOpsWorkStatusModal_();
    form = document.getElementById('ops-weekly-form-' + id);
  }
  if(!form) return false;
  var boxes = document.querySelectorAll('.ops-weekly-form.is-focus');
  for(var i = 0; i < boxes.length; i++) boxes[i].classList.remove('is-focus');
  form.classList.add('is-focus');
  try { form.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch(eScroll){ try { form.scrollIntoView(true); } catch(eScroll2){} }
  var field = document.getElementById('ops-weekly-n7-' + id);
  if(field && field.focus){ try { field.focus(); } catch(eFocus){} }
  return true;
};
window.toggleOpsPostAlertFilter_ = function(btn){
  var alertBox = btn && btn.closest ? btn.closest('.ops-post-alert') : null;
  var block = alertBox && alertBox.parentNode;
  var tableWrap = block ? block.querySelector('.ops-post-table-wrap') : null;
  if(!tableWrap && typeof document !== 'undefined') tableWrap = document.querySelector('.ops-post-table-wrap');
  if(!tableWrap) return false;
  var on = tableWrap.getAttribute('data-alert-filter') !== '1';
  tableWrap.setAttribute('data-alert-filter', on ? '1' : '0');
  if(btn){
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.textContent = on ? '전체 게시 보기' : '경고 항목만 보기';
  }
  applyOpsPostTableFilters_();
  return on;
};
window.saveOpsPostTag_ = function(rowKey, field, value){
  rowKey = String(rowKey || '');
  if(!rowKey) return { ok: false };
  var care = readChannelCare_(rowKey);
  if(field === 'format'){
    var format = opsNormalizePostFormat_(value);
    if(format) care.postFormat = format;
    else delete care.postFormat;
  } else if(field === 'origin'){
    var origin = opsNormalizePostOrigin_(value);
    if(origin) care.postOrigin = origin;
    else delete care.postOrigin;
  } else if(field === 'ctaUtm'){
    care.ctaUtm = value === true || value === 'true' || value === '1';
    care.hasExternalLink = true;
  } else if(field === 'hasExternalLink'){
    care.hasExternalLink = value === true || value === 'true' || value === '1';
    if(!care.hasExternalLink) care.ctaUtm = false;
  } else {
    return { ok: false };
  }
  writeChannelCare_(rowKey, care);
  try {
    var row = document.querySelector('tr[data-content-channel="' + rowKey + '"]');
    if(row){
      var tags = opsResolvePostTags_(rowKey, care);
      if(tags.format) row.setAttribute('data-post-format', tags.format);
      else row.removeAttribute('data-post-format');
      if(tags.origin) row.setAttribute('data-post-origin', tags.origin);
      else row.removeAttribute('data-post-origin');
    }
  } catch(eRow){}
  applyOpsPostTableFilters_();
  return { ok: true, id: rowKey };
};
window.setOpsPostFormatFilter_ = function(format){
  var bag = readOpsStatusUi_();
  var next = opsNormalizePostFormat_(format);
  bag.postFormatFilter = next;
  writeOpsStatusUi_(bag);
  applyOpsPostTableFilters_();
  try {
    var blocks = document.querySelectorAll('[data-analyze-delta], [data-analyze-baseline]');
    for(var i = 0; i < blocks.length; i++){
      var ids = String(blocks[i].getAttribute('data-channel-ids') || '').split(',').filter(Boolean);
      if(ids.length) paintOpsWeeklyDelta_(ids[0]);
    }
  } catch(ePaint){}
  try {
    var buttons = document.querySelectorAll('[data-format-filter-btn]');
    for(var b = 0; b < buttons.length; b++){
      var btnFormat = buttons[b].getAttribute('data-format-filter-btn');
      var on = (next || 'all') === (btnFormat || 'all');
      buttons[b].setAttribute('aria-pressed', on ? 'true' : 'false');
      if(on) buttons[b].classList.add('is-on');
      else buttons[b].classList.remove('is-on');
    }
  } catch(eBtn){}
  return next;
};
window.saveOpsWeekReview_ = function(){
  function val(id){
    var el = typeof document !== 'undefined' ? document.getElementById(id) : null;
    return el ? el.value : '';
  }
  var review = opsNormalizeWeekReview_({
    causeHypothesis: val('ops-week-cause'),
    qualitativeSignals: val('ops-week-signals'),
    experiment: {
      metric: val('ops-week-exp-metric'),
      hypothesis: val('ops-week-exp-hypothesis'),
      test: val('ops-week-exp-test'),
      criteria: val('ops-week-exp-criteria')
    }
  });
  writeChannelCare_(OPS_WEEK_REVIEW_ID_, review);
  if(typeof setAppToast === 'function') setAppToast('원인 가설·실험·정성 신호를 저장했습니다.', { duration: 2800, variant: 'ok' });
  return { ok: true, review: review };
};
window.saveOpsAuditForm_ = function(){
  var root = document.getElementById('ops-audit-form');
  if(!root) return;
  var rows = root.querySelectorAll('[data-audit-id]');
  var n = 0;
  var err = '';
  for(var i = 0; i < rows.length; i++){
    var row = rows[i];
    var include = row.querySelector('[data-audit-include]');
    if(include && !include.checked) continue;
    function val(sel){
      var el = row.querySelector(sel);
      return el ? el.value : '';
    }
    var result = applyOpsChannelAudit_(row.getAttribute('data-audit-id'), {
      lastPublishedAt: val('[data-audit-date]'),
      recent7dCount: val('[data-audit-n7]'),
      memo: val('[data-audit-memo]'),
      runStatus: val('[data-audit-run]'),
      collab: val('[data-audit-collab]')
    });
    if(result && result.ok) n += 1;
    else if(result && result.error) err = result.error;
  }
  if(!n){
    if(typeof setAppToast === 'function') setAppToast(err || '저장할 채널을 체크해 주세요.', { duration: 2600, variant: 'err' });
    return;
  }
  closeOpsAuditModal_();
  paintChannelBoard_();
  if(typeof setAppToast === 'function') setAppToast('점검 기록을 저장했습니다. ' + n + '개 채널 · 최근 점검일을 오늘로 남겼습니다.', { duration: 3200, variant: 'ok' });
};
window.openOpsBannedWordCheck_ = function(scope){
  openOpsOverlay_('ops-banned-overlay', renderOpsBannedModalHTML_(scope || 'common'));
};
window.closeOpsBannedWordModal_ = function(){ return closeOpsOverlay_('ops-banned-overlay'); };
window.runOpsBannedWordCheck_ = function(){
  var input = document.getElementById('ops-banned-input');
  var ctxEl = document.getElementById('ops-banned-context');
  var out = document.getElementById('ops-banned-result');
  var text = input ? input.value : '';
  if(!String(text).replace(/^\s+|\s+$/g, '')){
    if(out) out.innerHTML = '<p class="ops-banned-bad">검사할 문안을 붙여 넣어 주세요.</p>';
    if(typeof setAppToast === 'function') setAppToast('검사할 문안을 붙여 넣어 주세요.', { duration: 2400, variant: 'err' });
    return [];
  }
  var hits = opsBannedScan_(text, ctxEl ? ctxEl.value : 'bio');
  var preview = '<div class="ops-banned-preview">' + opsBannedPreviewHTML_(text, hits) + '</div>';
  if(!hits.length){
    if(out) out.innerHTML = '<p class="ops-banned-ok">금지어·주의 표현이 없습니다.</p>' + preview;
    if(typeof setAppToast === 'function') setAppToast('금지어·주의 표현이 없습니다.', { duration: 2400, variant: 'ok' });
    return hits;
  }
  var list = hits.map(function(hit){
    return '<li><strong>' + escapeHtml(hit.word) + '</strong> · ' + (hit.kind === 'forbidden' ? '금지어' : '주의') + ' · ' + escapeHtml(hit.note) + '</li>';
  }).join('');
  if(out) out.innerHTML = '<p class="ops-banned-bad">' + hits.length + '곳을 찾았습니다.</p><ul class="ops-banned-list">' + list + '</ul>' + preview;
  if(typeof setAppToast === 'function') setAppToast(hits.length + '곳을 표시했습니다.', { duration: 2800, variant: 'err' });
  return hits;
};
window.toggleOpsStatusPublished_ = function(id, on){
  var ch = typeof findManualChannel_ === 'function' ? findManualChannel_(id) : null;
  var care = readChannelCare_(id);
  if(!Array.isArray(care.marks)) care.marks = [];
  if(on){
    care.marks.push({ at: new Date().toISOString(), topic: '현황에서 발행 완료', source: 'status', confirmed: true });
    if(care.marks.length > 40) care.marks = care.marks.slice(-40);
  } else {
    var removed = false;
    var next = [];
    for(var i = care.marks.length - 1; i >= 0; i--){
      var mark = care.marks[i];
      var days = mark && mark.at ? opsDaysSince_(mark.at) : null;
      if(!removed && mark && mark.source === 'status' && days != null && days < 7){ removed = true; continue; }
      next.unshift(mark);
    }
    care.marks = next;
  }
  if(ch && typeof PlannerStatusRules !== 'undefined' && PlannerStatusRules.channelLight){
    PlannerStatusRules.noteLightChange(care, PlannerStatusRules.channelLight(buildChannelInput_(ch, care, null), PlannerStatusRules.LIGHT_LIMITS).color, new Date().toISOString());
  }
  writeChannelCare_(id, care);
  paintChannelBoard_();
  if(typeof setAppToast === 'function') setAppToast(on ? '이번 주 발행 완료로 남겼습니다.' : '이번 주 발행 완료 기록을 지웠습니다.', { duration: 2400, variant: 'ok' });
};
window.renderOpsPromoLayoutHTML_ = renderOpsPromoLayoutHTML_;
window.opsNewsChannelIds_ = opsNewsChannelIds_;
window.shareCycleWeekIndex_ = shareCycleWeekIndex_;
window.shareDowIndexFromYmd_ = shareDowIndexFromYmd_;
window.opsAuditSummaryText_ = opsAuditSummaryText_;
window.opsBannedScan_ = opsBannedScan_;
window.handoverSectionsFor_ = handoverSectionsFor_;
window.applyOpsChannelAudit_ = applyOpsChannelAudit_;
window.opsBaselineDeltaText_ = opsBaselineDeltaText_;
window.opsDecisionOverdue_ = opsDecisionOverdue_;
window.opsProfileWarnText_ = opsProfileWarnText_;
window.opsNormalizeDecision_ = opsNormalizeDecision_;
window.opsNormalizeProfileCheck_ = opsNormalizeProfileCheck_;
window.renderOpsWorkStatusModalHTML_ = renderOpsWorkStatusModalHTML_;
window.opsResolvePostTags_ = opsResolvePostTags_;
window.opsNormalizeWeekReview_ = opsNormalizeWeekReview_;
window.readOpsWeekReview_ = readOpsWeekReview_;
window.renderOpsPostTagCellsHTML_ = renderOpsPostTagCellsHTML_;
window.renderOpsFormatFilterHTML_ = renderOpsFormatFilterHTML_;
window.applyOpsPostTableFilters_ = applyOpsPostTableFilters_;
window.opsInferPostFormat_ = opsInferPostFormat_;
window.opsInferPostOrigin_ = opsInferPostOrigin_;
