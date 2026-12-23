/* 네이버 블로그 붙여넣기 출력.
 * 블로그 칸을 문단·소제목·단계 카드·병원 안내·인용·참고문헌으로 나누고
 * SmartEditor ONE용 HTML, 일반 텍스트, 미리보기를 같은 블록에서 만든다.
 * DOM 없이 동작한다. 제목과 말미 URL은 본문에 넣지 않는다.
 */
var PlannerBlogHtml = (function(){
  var GAP = '<p><br></p>';
  var HOSPITAL_TITLE = '이럴 땐 병원에 가 보세요';
  var HOSPITAL_RE = /이럴\s*땐\s*병원에\s*가\s*보세요/;
  var ACTION_RE = /^【[^】]+】/;
  var NUMBERED_ITEM_RE = /^\s*(?:\d+[.)]|[①②③④⑤⑥⑦⑧⑨⑩])\s+\S/;

  function escapeHtml(s){
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function inlinePlain(text){
    return String(text == null ? '' : text).replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*\*/g, '');
  }
  function inlineHtml(text){
    var s = String(text == null ? '' : text);
    var out = '';
    var re = /\*\*([^*]+)\*\*/g;
    var last = 0;
    var m;
    while((m = re.exec(s))){
      out += escapeHtml(s.slice(last, m.index));
      out += '<strong>' + escapeHtml(m[1]) + '</strong>';
      last = m.index + m[0].length;
    }
    out += escapeHtml(s.slice(last));
    return out.replace(/\n/g, '<br>');
  }
  function styledP(inner, size, color){
    size = size || 16;
    color = color || '#1F2937';
    return '<p style="font-size:' + size + 'px;line-height:1.8;color:' + color + ';word-break:keep-all;">' +
      '<span style="font-size:' + size + 'px;line-height:1.8;color:' + color + ';">' + inner + '</span></p>';
  }
  function subheadSize(level){
    return (level || 2) <= 2 ? 19 : 17;
  }
  function cleanFileName(v){
    var s = String(v == null ? '' : v).trim();
    if(!s || /^data:/i.test(s) || /^https?:/i.test(s) || s.length > 180) return '';
    s = s.split(/[/\\]/).pop();
    return s.trim();
  }

  function selfCareUsesActionCards(text){
    return ACTION_RE.test(String(text || '').replace(/\r\n/g, '\n'));
  }
  function normalizeBullets(text){
    return String(text || '').split('\n').map(function(line){
      var t = line.trim();
      if(!t) return '';
      if(/^-+\s+/.test(t)) return '• ' + t.replace(/^-+\s+/, '');
      return t;
    }).filter(Boolean).join('\n');
  }
  function hospitalFromChunk(chunk){
    var lines = String(chunk || '').trim().split('\n');
    var first = (lines[0] || '').trim();
    var body = lines.slice(1).join('\n').trim();
    if(!HOSPITAL_RE.test(first)){
      body = String(chunk || '').trim().replace(/^[\s\S]*?이럴\s*땐\s*병원에\s*가\s*보세요\.?\s*/, '').trim();
    }
    return { title: HOSPITAL_TITLE, body: body };
  }
  function splitHospital(chunk){
    var src = String(chunk || '');
    var m = src.match(HOSPITAL_RE);
    if(!m) return { head: src.trim(), hospital: null };
    if(m.index === 0) return { head: '', hospital: hospitalFromChunk(src) };
    return {
      head: src.slice(0, m.index).trim(),
      hospital: hospitalFromChunk(src.slice(m.index))
    };
  }
  function absorbStep(step, raw){
    String(raw || '').split('\n').forEach(function(line){
      var ln = line.trim();
      if(!ln) return;
      if(/^⏱/.test(ln)){
        step.time = step.time ? (step.time + '\n' + ln) : ln;
        return;
      }
      if(/하다가\s*불편하면/.test(ln) || /^✕\s/.test(ln)){
        step.caution = step.caution ? (step.caution + '\n' + ln) : ln;
        return;
      }
      step.body = step.body ? (step.body + '\n' + ln) : ln;
    });
    step.body = normalizeBullets(step.body);
  }
  /** 【…】로 시작하는 동작만 번호 카드. ⏱·주의는 직전 카드, 병원 안내는 번호 없는 박스. */
  function parseSelfCare(text){
    var t = String(text || '').replace(/\r\n/g, '\n').trim();
    var result = { steps: [], hospital: null, prelude: '' };
    if(!t || !selfCareUsesActionCards(t)){
      result.prelude = t;
      return result;
    }
    var chunks = t.split(/\n\s*\n/).map(function(s){ return s.trim(); }).filter(Boolean);
    var prelude = [];
    var current = null;
    function pushStep(raw){
      var m = String(raw || '').match(/^【([^】]+)】\s*([\s\S]*)$/);
      var step = { title: '【' + String(m && m[1] || '').trim() + '】', body: '', time: '', caution: '' };
      absorbStep(step, m && m[2] || '');
      result.steps.push(step);
      current = step;
    }
    chunks.forEach(function(chunk){
      var parts = splitHospital(chunk);
      if(parts.head){
        if(ACTION_RE.test(parts.head)) pushStep(parts.head);
        else if(result.hospital){
          result.hospital.body = [result.hospital.body, parts.head].filter(Boolean).join('\n');
        } else if(current) absorbStep(current, parts.head);
        else prelude.push(parts.head);
      }
      if(parts.hospital){
        if(!result.hospital) result.hospital = parts.hospital;
        else if(parts.hospital.body){
          result.hospital.body = [result.hospital.body, parts.hospital.body].filter(Boolean).join('\n');
        }
        current = null;
      }
    });
    result.prelude = prelude.join('\n\n');
    return result;
  }

  function parseNumberedItem(line){
    var t = String(line || '').trim();
    var m = t.match(/^((?:\d+[.)]|[①②③④⑤⑥⑦⑧⑨⑩])\s+)(.+)$/);
    var prefix = m ? m[1] : '';
    var rest = m ? m[2] : t;
    var split = rest.match(/^([^:：]{1,24})[:：]\s*(.*)$/);
    if(split){
      return { label: (prefix + split[1]).trim(), body: String(split[2] || '').trim() };
    }
    if(rest.length <= 24 && rest.indexOf('.') < 0 && rest.indexOf('다') < 0){
      return { label: (prefix + rest).trim(), body: '' };
    }
    var firstStop = rest.search(/[.。!?]/);
    if(firstStop > 0 && firstStop <= 28){
      return { label: (prefix + rest.slice(0, firstStop)).trim(), body: rest.slice(firstStop + 1).trim() };
    }
    return { label: (prefix + rest).trim(), body: '' };
  }
  function parseProse(text){
    var lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    var blocks = [];
    var para = [];
    function flushPara(){
      if(!para.length) return;
      var body = para.join('\n').trim();
      para = [];
      if(body) blocks.push({ type: 'paragraph', text: body });
    }
    var i = 0;
    while(i < lines.length){
      var line = lines[i];
      var t = line.trim();
      if(!t){ flushPara(); i++; continue; }
      if(/^\s*---\s*$/.test(line)){
        flushPara();
        blocks.push({ type: 'hr' });
        i++;
        continue;
      }
      var hm = /^(#{1,6})\s+(\S.*)$/.exec(t);
      if(hm){
        flushPara();
        blocks.push({ type: 'subhead', text: inlinePlain(hm[2]), level: hm[1].length });
        i++;
        continue;
      }
      if(/^\*\*[^*]+\*\*$/.test(t)){
        flushPara();
        blocks.push({ type: 'subhead', text: t.slice(2, -2).trim(), level: 3 });
        i++;
        continue;
      }
      if(/^\s*>\s?/.test(line)){
        flushPara();
        var quote = [];
        while(i < lines.length && /^\s*>\s?/.test(lines[i])){
          quote.push(lines[i].replace(/^\s*>\s?/, ''));
          i++;
        }
        var qt = quote.join('\n').trim();
        if(qt) blocks.push({ type: 'quote', text: qt });
        continue;
      }
      if(/^\s*-\s+\S/.test(line)){
        flushPara();
        var items = [];
        while(i < lines.length && /^\s*-\s+\S/.test(lines[i])){
          items.push(lines[i].replace(/^\s*-\s+/, '').trim());
          i++;
        }
        if(items.length) blocks.push({ type: 'list', items: items });
        continue;
      }
      if(NUMBERED_ITEM_RE.test(t)){
        flushPara();
        var numbered = parseNumberedItem(t);
        i++;
        while(i < lines.length){
          var next = String(lines[i] || '').trim();
          if(!next) break;
          if(NUMBERED_ITEM_RE.test(next) || /^\s*---\s*$/.test(lines[i]) || /^(#{1,6})\s+\S/.test(next) || /^\s*>\s?/.test(lines[i]) || /^\s*-\s+\S/.test(lines[i])) break;
          numbered.body = numbered.body ? (numbered.body + '\n' + next) : next;
          i++;
        }
        blocks.push({ type: 'numitem', text: numbered.label, body: numbered.body });
        continue;
      }
      para.push(t);
      i++;
    }
    flushPara();
    return blocks;
  }

  /** 참고문헌은 마침표로 나누지 않는다. 한 줄(또는 이어진 줄)이 문헌 1건. */
  function parseReferenceEntries(text){
    var raw = String(text || '').replace(/\r\n/g, '\n').trim();
    raw = raw.replace(/^(?:참고\s*문헌|참고문헌|근거)\s*\n+/, '');
    if(!raw) return [];
    var entries = [];
    raw.split(/\n\s*\n/).forEach(function(block){
      var lines = String(block).split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
      lines = lines.filter(function(s){ return s !== '참고 문헌' && s !== '참고문헌' && s !== '근거'; });
      if(!lines.length) return;
      var withYear = lines.filter(function(l){ return /(19|20)\d{2}/.test(l); });
      if(lines.length > 1 && withYear.length === lines.length){
        lines.forEach(function(l){ entries.push(l); });
      } else {
        entries.push(lines.join(' '));
      }
    });
    return entries;
  }

  function tagBlocks(blocks, field){
    (blocks || []).forEach(function(b){ if(b && !b.field) b.field = field; });
    return blocks;
  }
  function pushProse(blocks, text, field){
    if(!String(text || '').trim()) return;
    tagBlocks(parseProse(text), field).forEach(function(b){ blocks.push(b); });
  }
  function pushSelfCare(blocks, text, field){
    if(!String(text || '').trim()) return;
    if(!selfCareUsesActionCards(text)){
      pushProse(blocks, text, field);
      return;
    }
    var parsed = parseSelfCare(text);
    if(parsed.prelude) pushProse(blocks, parsed.prelude, field);
    (parsed.steps || []).forEach(function(step, idx){
      blocks.push({ type: 'step', field: field, index: idx + 1, step: step });
    });
    if(parsed.hospital) blocks.push({ type: 'hospital', field: field, hospital: parsed.hospital });
  }
  function pushReferences(blocks, text){
    var entries = parseReferenceEntries(text);
    if(!entries.length) return;
    blocks.push({ type: 'subhead', text: '참고 문헌', level: 3, field: 'references' });
    entries.forEach(function(entry){
      blocks.push({ type: 'reference', text: entry, field: 'references' });
    });
  }

  function stepPlain(block){
    var step = block.step || {};
    var lines = [(block.index || 1) + '. ' + inlinePlain(step.title || '')];
    if(step.body) lines.push(inlinePlain(step.body));
    if(step.time) lines.push(inlinePlain(step.time));
    if(step.caution) lines.push(inlinePlain(step.caution));
    return lines.join('\n');
  }
  function blockPlain(block){
    if(!block) return '';
    if(block.type === 'hr') return '';
    if(block.type === 'subhead') return inlinePlain(block.text);
    if(block.type === 'paragraph' || block.type === 'reference') return inlinePlain(block.text);
    if(block.type === 'quote') return inlinePlain(block.text);
    if(block.type === 'list') return (block.items || []).map(function(item){ return '• ' + inlinePlain(item); }).join('\n');
    if(block.type === 'numitem') return [inlinePlain(block.text), inlinePlain(block.body || '')].filter(Boolean).join('\n');
    if(block.type === 'step') return stepPlain(block);
    if(block.type === 'hospital'){
      var h = block.hospital || {};
      return [HOSPITAL_TITLE, inlinePlain(h.body || '')].filter(Boolean).join('\n');
    }
    return '';
  }
  function stepInner(block){
    var step = block.step || {};
    var bits = ['<strong>' + escapeHtml((block.index || 1) + '. ' + (step.title || '')) + '</strong>'];
    if(step.body) bits.push(inlineHtml(step.body));
    if(step.time) bits.push(inlineHtml(step.time));
    if(step.caution) bits.push(inlineHtml(step.caution));
    return bits.join('<br>');
  }
  function blockHtml(block){
    if(!block) return '';
    if(block.type === 'subhead'){
      var size = subheadSize(block.level);
      return styledP('<strong>' + escapeHtml(inlinePlain(block.text)) + '</strong>', size, '#111827');
    }
    if(block.type === 'paragraph' || block.type === 'reference') return styledP(inlineHtml(block.text), 16, '#1F2937');
    if(block.type === 'list'){
      var items = (block.items || []).map(function(item){ return '• ' + inlineHtml(item); }).join('<br>');
      return styledP(items, 16, '#1F2937');
    }
    if(block.type === 'numitem'){
      var numInner = '<strong>' + escapeHtml(inlinePlain(block.text || '')) + '</strong>';
      if(block.body) numInner += '<br>' + inlineHtml(block.body);
      return styledP(numInner, 16, '#1F2937');
    }
    if(block.type === 'quote'){
      return '<table data-blog-quote="1" style="border-collapse:collapse;width:100%;"><tbody><tr>' +
        '<td style="border-left:4px solid #9CA3AF;padding:8px 12px;background:#F9FAFB;">' +
        styledP(inlineHtml(block.text), 16, '#374151') +
        '</td></tr></tbody></table>';
    }
    if(block.type === 'hr'){
      return '<table data-blog-hr="1" style="border-collapse:collapse;width:100%;"><tbody><tr>' +
        '<td style="border-top:1px solid #E5E7EB;padding:0;font-size:0;line-height:0;">&nbsp;</td>' +
        '</tr></tbody></table>';
    }
    if(block.type === 'step'){
      return '<table data-blog-step="' + (block.index || 1) + '" style="border-collapse:collapse;width:100%;"><tbody><tr>' +
        '<td style="border-left:4px solid #4F46E5;padding:10px 12px;background:#F5F3FF;">' +
        styledP(stepInner(block), 16, '#1F2937') +
        '</td></tr></tbody></table>';
    }
    if(block.type === 'hospital'){
      var body = inlineHtml((block.hospital && block.hospital.body) || '');
      var inner = '<strong><span style="font-size:17px;line-height:1.8;color:#92400E;">' + escapeHtml(HOSPITAL_TITLE) + '</span></strong>' +
        (body ? '<br>' + body : '');
      return '<table data-blog-hospital="1" style="border-collapse:collapse;width:100%;"><tbody><tr>' +
        '<td style="border-left:4px solid #D97706;padding:10px 12px;background:#FFFBEB;">' +
        styledP(inner, 16, '#1F2937') +
        '</td></tr></tbody></table>';
    }
    return '';
  }
  function blocksToPlain(blocks){
    return (blocks || []).map(blockPlain).filter(function(s){ return String(s || '').trim(); }).join('\n\n').trim();
  }
  function blocksToHtml(blocks){
    var parts = [];
    (blocks || []).forEach(function(block, i){
      var html = blockHtml(block);
      if(!html) return;
      if(parts.length) parts.push(GAP);
      parts.push(html);
    });
    return parts.join('');
  }
  function packOf(blocks){
    var html = blocksToHtml(blocks);
    var plain = blocksToPlain(blocks);
    return { blocks: blocks, html: html, plain: plain, previewHtml: html };
  }

  function normalizeSectionOrder(saved, defaults){
    defaults = (defaults || []).slice();
    if(!Array.isArray(saved) || !saved.length) return defaults;
    var known = {};
    defaults.forEach(function(key){ known[key] = true; });
    var out = [];
    saved.forEach(function(key){
      key = String(key || '');
      if(!known[key] || out.indexOf(key) >= 0) return;
      out.push(key);
    });
    if(!out.length) return defaults;
    defaults.forEach(function(key){
      if(out.indexOf(key) < 0) out.push(key);
    });
    return out;
  }
  function sameSectionOrder(a, b){
    if(!a || !b || a.length !== b.length) return false;
    for(var i = 0; i < a.length; i++) if(a[i] !== b[i]) return false;
    return true;
  }
  // 기본 순서와 같으면 null. 저장된 카드에 순서를 새로 쓰지 않기 위함.
  function sectionOrderToStore(saved, defaults){
    var norm = normalizeSectionOrder(saved, defaults);
    if(sameSectionOrder(norm, defaults)) return null;
    return norm;
  }
  function pushBodyField(blocks, model, key){
    if(key === 'problem') pushProse(blocks, model.problem, 'problem');
    else if(key === 'selfCare') pushSelfCare(blocks, model.selfCare, 'selfCare');
    else if(key === 'explanation') pushProse(blocks, model.explanation, 'explanation');
    else if(key === 'hook') pushProse(blocks, model.hook, 'hook');
    else if(key === 'outline') pushProse(blocks, model.outline, 'outline');
    else if(key === 'draft') pushProse(blocks, model.draft, 'draft');
    else if(key === 'cta') pushProse(blocks, model.cta, 'cta');
  }
  function buildBlocks(model){
    model = model || {};
    var blocks = [];
    var defaults = model.structured
      ? ['problem', 'selfCare', 'explanation', 'cta']
      : ['hook', 'outline', 'selfCare', 'draft', 'explanation', 'cta'];
    normalizeSectionOrder(model.sectionOrder, defaults).forEach(function(key){
      pushBodyField(blocks, model, key);
    });
    pushReferences(blocks, model.references);
    return blocks;
  }

  function footerPlain(text){
    return String(text || '').replace(/\r\n/g, '\n').trim();
  }

  function lintPaste(input){
    input = input || {};
    var plain = String(input.plain || '').replace(/\r\n/g, '\n');
    var html = String(input.html || '');
    var title = String(input.title || '').replace(/\s+/g, ' ').trim();
    var selfCare = String(input.selfCare || '');
    var issues = [];
    function add(field, msg, excerpt){
      var row = { channel: 'blog', field: field || 'body', code: 'format', msg: msg };
      if(excerpt) row.excerpt = String(excerpt).replace(/\s+/g, ' ').trim().slice(0, 120);
      issues.push(row);
    }
    plain.split(/\n\s*\n/).forEach(function(chunk){
      var t = String(chunk || '').trim();
      if(!t || t === '참고 문헌') return;
      if(/^\d+\.\s+【/.test(t)){
        t.split('\n').slice(1).forEach(function(line){
          var s = line.trim();
          if(s.length > 120) add('selfCare', '문단이 120자를 넘어요', s);
        });
        return;
      }
      if(t.length > 120) add('body', '문단이 120자를 넘어요', t);
    });
    var contentLines = plain.split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
    if(contentLines.length >= 2 && plain.indexOf('\n\n') < 0) add('body', '문단 사이에 빈 줄이 없어요', contentLines[0]);
    var numberedIdx = [];
    plain.split('\n').forEach(function(line, idx){
      if(/^\s*(?:\d+[.)]|[①②③④⑤⑥⑦⑧⑨⑩])\s+\S/.test(line)) numberedIdx.push(idx);
    });
    if(numberedIdx.length >= 2){
      var plainLines = plain.split('\n');
      var missingGap = false;
      for(var ni = 1; ni < numberedIdx.length; ni++){
        var sawBlank = false;
        for(var nj = numberedIdx[ni - 1] + 1; nj < numberedIdx[ni]; nj++){
          if(!String(plainLines[nj] || '').trim()){ sawBlank = true; break; }
        }
        if(!sawBlank){ missingGap = true; break; }
      }
      if(missingGap) add('body', '번호 목록·단계 항목 사이에 빈 줄이 없어요', String(plainLines[numberedIdx[0]] || '').trim());
      var strongCount = (html.match(/<strong>/g) || []).length;
      if(html && strongCount < numberedIdx.length) add('body', '번호 항목 제목이 굵게 강조되지 않았어요');
    }
    var textParas = (html.match(/<p style="font-size:16px/g) || []).length;
    if(textParas >= 2 && html.indexOf(GAP) < 0) add('body', '문단 사이에 빈 줄이 없어요');
    var first = contentLines[0] || '';
    if(title && first.replace(/\s+/g, ' ') === title) add('title', '본문에 제목이 한 번 더 들어가요', first);
    var md = [];
    if(/\*\*/.test(plain) || /\*\*/.test(html.replace(/<[^>]+>/g, ''))) md.push('**');
    plain.split('\n').forEach(function(line){
      if(/^\s*#{1,6}\s+\S/.test(line)) md.push('##');
      if(/^\s*---\s*$/.test(line)) md.push('---');
      if(/^\s*>\s?/.test(line)) md.push('>');
      if(/^\s*-\s+\S/.test(line)) md.push('- ');
    });
    if(md.length) add('body', '마크다운 기호가 본문에 그대로 보여요', md[0]);
    var markers = (selfCare.match(/【[^】]+】/g) || []).length;
    var cards = (html.match(/data-blog-step="/g) || []).length;
    var plainNums = (plain.match(/(^|\n)\d+\.\s+【/g) || []).length;
    if(markers && (cards !== markers || (plainNums && plainNums !== markers))){
      add('selfCare', '단계 번호와 카드 수가 맞지 않아요(동작 ' + markers + ' · 카드 ' + (cards || plainNums) + ')', '');
    }
    if(/https?:\/\//i.test(plain)){
      var urlLine = '';
      plain.split('\n').some(function(line){
        if(/https?:\/\//i.test(line)){ urlLine = line; return true; }
        return false;
      });
      add('body', '본문 중간에 주소가 그대로 있어요', urlLine);
    }
    var entries = parseReferenceEntries(input.references || '');
    if(entries.length){
      var paras = plain.split(/\n\s*\n/).map(function(s){ return s.trim(); }).filter(Boolean);
      var split = entries.some(function(entry){
        return !paras.some(function(p){ return p.indexOf(entry) >= 0; });
      });
      if(split) add('references', '참고문헌이 마침표마다 쪼개졌어요', entries[0]);
    }
    if(plain.indexOf('프로필 링크에서 온라인 문진') >= 0 || html.indexOf('프로필 링크에서 온라인 문진') >= 0){
      add('cta', '「프로필 링크에서 온라인 문진」은 블로그에 쓰지 않아요', '프로필 링크에서 온라인 문진');
    }
    return issues;
  }

  function renderBlocks(blocks, extra){
    extra = extra || {};
    var pack = packOf(blocks);
    pack.footerPlain = footerPlain(extra.footerText);
    pack.title = String(extra.title || '').replace(/\s+/g, ' ').trim();
    pack.lint = lintPaste({
      plain: pack.plain,
      html: pack.html,
      title: pack.title,
      selfCare: extra.selfCare || '',
      references: extra.references || ''
    });
    return pack;
  }
  function renderBlog(model){
    model = model || {};
    var blocks = buildBlocks(model);
    return renderBlocks(blocks, {
      footerText: model.footerText,
      title: model.title,
      selfCare: model.selfCare,
      references: model.references
    });
  }
  function renderField(kind, text){
    var blocks = [];
    if(kind === 'selfCare') pushSelfCare(blocks, text, 'selfCare');
    else if(kind === 'references') pushReferences(blocks, text);
    else pushProse(blocks, text, kind || 'body');
    var pack = packOf(blocks);
    pack.footerPlain = '';
    pack.title = '';
    pack.lint = lintPaste({
      plain: pack.plain,
      html: pack.html,
      selfCare: kind === 'selfCare' ? text : '',
      references: kind === 'references' ? text : ''
    });
    return pack;
  }
  function representativeFileName(content){
    content = content || {};
    var blog = content.blog || {};
    var images = content.images || {};
    var saved = images.thumbMakerSaved || {};
    var cover = images.blogCover || {};
    var linked = Array.isArray(images.evidenceLinkedImages) ? images.evidenceLinkedImages : [];
    var first = linked[0] || {};
    var list = [
      blog.coverFileName, blog.coverFilename, blog.representativeImage, blog.heroFileName,
      images.representativeFileName, images.coverFileName,
      cover.fileName, cover.name,
      saved.fileName,
      content.insta && content.insta.coverFilename,
      first.fileName, first.name
    ];
    var i;
    for(i = 0; i < list.length; i++){
      var name = cleanFileName(list[i]);
      if(name) return name;
    }
    return '';
  }
  function coverNote(content){
    var name = representativeFileName(content);
    return name ? ('대표 이미지: ' + name + ' — 맨 위 배치') : '대표 이미지: 연결 없음 — 맨 위 배치';
  }

  return {
    escapeHtml: escapeHtml,
    selfCareUsesActionCards: selfCareUsesActionCards,
    parseSelfCare: parseSelfCare,
    parseProse: parseProse,
    parseNumberedItem: parseNumberedItem,
    parseReferenceEntries: parseReferenceEntries,
    renderBlog: renderBlog,
    normalizeSectionOrder: normalizeSectionOrder,
    sameSectionOrder: sameSectionOrder,
    sectionOrderToStore: sectionOrderToStore,
    renderField: renderField,
    lintPaste: lintPaste,
    representativeFileName: representativeFileName,
    coverNote: coverNote,
    GAP: GAP
  };
})();
