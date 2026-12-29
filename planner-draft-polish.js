/* 생성 직후 확정적으로 고치는 규칙. 저장된 카드는 열 때 건드리지 않고, 생성·재생성 경로에서만 호출한다. */
var PlannerDraftPolish = (function(){
  var RED_FLAG = '이럴 땐 병원에 가 보세요';
  var SAFETY = '하다가 불편하면 바로 멈추세요';
  var THREAD_STOP = '멈춰';
  var BRANCH_BOTH = '약수역 3분 · 작전역 2분 · 1:1 예약제';
  var BRANCH_YAKSU = '약수역 3분 · 1:1 예약제';
  var BRANCH_INCHEON = '작전역 2분 · 1:1 예약제';
  var APARTNER_END = '힐자계 힐링센터 · 커뮤니티 도서관 옆 · 1:1 예약제';
  var APARTNER_WEEKLY_RE = /매주\s*(한\s*번|한번)?\s*(나눠|나누어|인사)|매주\s*한\s*번\s*나눠드려요/;
  var CTA_DM = 'DM으로 지금 상태를 알려 주세요.';
  var CTA_INTAKE = '프로필 링크에서 온라인 문진으로 확인해 보세요.';
  var CTA_TALKTALK = '톡톡으로 문의해 주세요.';
  var CTA_KAKAO = '카카오 채널로 문의해 주세요.';
  var CTA_CHAT = '채팅으로 문의해 주세요.';
  var CTA_COURSE = '과정 신청은 글 끝의 신청 링크에서 이어집니다.';
  var CTA_COURSE_NEWS = '과정 신청으로 이어가 주세요.';
  var CTA_BOOK_BOTH = '네이버 예약에서 약수점·인천점 시간을 잡아 보세요.';
  var CTA_BOOK_INCHEON = '네이버 예약에서 인천점 시간을 잡아 보세요.';
  var PLACEHOLDER_BITS = [
    '카테고리·참고 자료 기반 흐름',
    '입력에 적힌 순서',
    '빠진 칸은 만들지 않음',
    '시제·의도를 유지',
    '문제·장면 제기',
    '핵심 전개',
    '원리·마무리'
  ];
  var BANNED_TAGS = { '도수치료': 1, '계양도수': 1, '약수역도수': 1, '자세교정': 1 };

  function catIdOf(opts){ return parseInt(opts && opts.catId, 10); }
  function isExpert(id){ return id === 3 || id === 4 || id === 5; }
  function isGeneral(id){ return id === 0 || id === 1 || id === 2; }
  function isMovementFace(id){ return id === 1 || id === 2; }
  /** 온라인 문진은 리얼무브먼트 셀프케어에만. 도수·날씨·그 밖에는 넣지 않는다. */
  function usesMovementSafety(id){ return id === 1; }
  /** 안전 문구는 일반인 대상 도수·리얼무브먼트·리얼페이스에서만 한도 안에 허용한다. */
  function usesGeneralSafety(id){ return id === 0 || id === 1 || id === 2; }

  function branchLine(catId){
    return catId === 2 ? BRANCH_INCHEON : BRANCH_BOTH;
  }
  function blogCtaLine(catId){
    if(isExpert(catId)) return CTA_COURSE;
    if(catId === 2) return CTA_BOOK_INCHEON;
    if(catId === 0) return '';
    if(catId === 1) return CTA_BOOK_BOTH;
    return '';
  }
  function newsCtaLine(catId, channel){
    if(channel === 'apartner') return '';
    if(isExpert(catId)) return CTA_COURSE_NEWS;
    if(catId === 0) return '';
    if(channel === 'karrot') return CTA_CHAT;
    if(channel === 'kakao') return CTA_KAKAO;
    if(catId === 1 || catId === 2) return CTA_TALKTALK;
    return '';
  }
  function stripApartnerWeeklyGreeting(text){
    return dropMatchingSentences(text, APARTNER_WEEKLY_RE);
  }
  function stripBranchLinesForApartner(text){
    return String(text || '').replace(/\r\n/g, '\n').split('\n').filter(function(line){
      var t = String(line || '').trim();
      if(!t) return true;
      if(t === BRANCH_BOTH || t === BRANCH_YAKSU || t === BRANCH_INCHEON) return false;
      if(/약수역/.test(t) && /작전역/.test(t) && /예약제/.test(t)) return false;
      return true;
    }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function enforceApartnerEndLine(text){
    var t = stripBranchLinesForApartner(text);
    t = t.replace(/힐자계\s*힐링센터\s*[·.•]\s*커뮤니티\s*도서관\s*옆\s*[·.•]\s*1\s*:\s*1\s*예약제/g, APARTNER_END);
    var lines = t.split('\n');
    var kept = [];
    lines.forEach(function(line){
      if(String(line || '').trim() === APARTNER_END) return;
      kept.push(line);
    });
    t = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return (t ? t + '\n\n' : '') + APARTNER_END;
  }
  /** 따라 하는 동작이 있는 셀프케어인지. 관찰만 하는 글은 안전 문구를 넣지 않는다. */
  function newsHasFollowAlongAction(text){
    var t = String(text == null ? '' : text);
    return /(스트레칭|자극|기능운동|늘려|늘리|돌려|돌리|당기|당겨|따라\s*해|이완해|풀어\s*보|운동해|폼롤러|마사지|숨을.{0,16}내쉬|초\s*동안|회\s*반복|동작을)/.test(t);
  }
  function newsLooksObserveOnly(text){
    var t = String(text == null ? '' : text);
    if(!/(살펴보|관찰|거울|있는\s*그대로|서서\s*.{0,12}자세|자세를\s*살펴)/.test(t)) return false;
    return !newsHasFollowAlongAction(t);
  }
  function newsNeedsSafety(catId, text){
    if(!usesGeneralSafety(catId)) return false;
    if(newsLooksObserveOnly(text)) return false;
    return newsHasFollowAlongAction(text);
  }
  function textHasSafetyPhrase(text){
    var t = String(text == null ? '' : text);
    if(/하다가\s*불편하면\s*바로\s*멈추세요/.test(t)) return true;
    if(/하다가\s*불편하면\s*바로\s*멈춰/.test(t)) return true;
    return t.replace(/\r\n/g, '\n').split('\n').some(function(line){
      return /^멈춰\.?$/.test(String(line || '').trim());
    });
  }
  function stripSafetyLines(text){
    var t = dropMatchingSentences(text, /하다가\s*불편하면\s*바로\s*멈추세요|하다가\s*불편하면\s*바로\s*멈춰/);
    return String(t || '').replace(/\r\n/g, '\n').split('\n').filter(function(line){
      return !/^멈춰\.?$/.test(String(line || '').trim());
    }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  /** 기본은 넣지 않는다. 따라 하는 동작이 분명하고 2주 한도 안일 때만, 이미 있는 문구를 남긴다. */
  function mayKeepSafetyPhrase(opts, catId, text){
    if(!newsNeedsSafety(catId, text)) return false;
    if(opts && opts.allowSafetyPhrase === false) return false;
    return true;
  }
  function applySafetyPhrasePolicy(text, opts, catId, extraText){
    var blob = String(text || '') + '\n' + String(extraText || '') + '\n' + String((opts && opts.cardBlob) || '');
    if(mayKeepSafetyPhrase(opts, catId, blob) && textHasSafetyPhrase(text)) return text;
    if(textHasSafetyPhrase(text)) return stripSafetyLines(text);
    return text;
  }
  /** 소식 본문이 문장만 이어져 있으면 문장마다 문단을 나눈다. 지점 줄·안전 문구는 그대로 둔다. */
  function ensureNewsParagraphs(text){
    var src = String(text == null ? '' : text).replace(/\r\n/g, '\n').trim();
    if(!src) return src;
    if(/\n\s*\n/.test(src)) return src.replace(/\n{3,}/g, '\n\n');
    var lines = src.split('\n').map(function(line){ return line.trim(); }).filter(Boolean);
    if(lines.length >= 3) return lines.join('\n\n');
    var sentences = src.split(/(?<=[.。!?])\s+/).map(function(s){ return s.trim(); }).filter(Boolean);
    if(sentences.length >= 3) return sentences.join('\n\n');
    return src;
  }
  var NUMBERED_ITEM_RE = /^\s*(?:\d+[.)]|[①②③④⑤⑥⑦⑧⑨⑩])\s+\S/;
  /** 「1.」 뒤에서 줄이 갈라진 번호 항목을 한 줄로 되돌린다. */
  function repairNumberedItemLines(text){
    return String(text == null ? '' : text).replace(/\r\n/g, '\n')
      .replace(/^(\s*(?:\d+[.)]|[①②③④⑤⑥⑦⑧⑨⑩]))\n+(?=\S)/gm, '$1 ');
  }
  /** 번호 목록·단계 항목 앞에 빈 줄을 넣는다. 이미 빈 줄이 있으면 그대로 둔다. */
  function ensureNumberedItemBlankLines(text){
    var lines = String(text == null ? '' : text).replace(/\r\n/g, '\n').split('\n');
    var out = [];
    lines.forEach(function(line){
      if(NUMBERED_ITEM_RE.test(line)){
        var j = out.length - 1;
        while(j >= 0 && String(out[j]).trim() === '') j--;
        if(j >= 0 && String(out[out.length - 1]).trim() !== '') out.push('');
      }
      out.push(line);
    });
    return out.join('\n').replace(/\n{3,}/g, '\n\n');
  }

  function fixBrandSpacing(text){
    return String(text == null ? '' : text)
      .replace(/리\s*[:：]\s*얼\s*무브먼트/g, '리얼무브먼트')
      .replace(/리\s*[:：]\s*얼\s*페이스/g, '리얼페이스')
      .replace(/리얼\s+무브먼트/g, '리얼무브먼트')
      .replace(/리얼\s+페이스/g, '리얼페이스');
  }
  function fixManualSpelling(text){
    return String(text == null ? '' : text).replace(/메뉴얼/g, '매뉴얼');
  }
  function stripPointEmoji(text){
    return String(text == null ? '' : text).replace(/👉/g, '');
  }
  function fixMats(text){
    return String(text == null ? '' : text)
      .replace(/yoga\s*mat/gi, 'treatment bed')
      .replace(/매트(?!리스)/g, '침대');
  }
  function stripBareGyojung(text){
    return String(text == null ? '' : text).split('\n').map(function(line){
      if(/교정/.test(line) && !/(과정|학회)/.test(line)) return line.replace(/교정/g, '');
      return line;
    }).join('\n');
  }
  function replaceBannedTokens(text){
    return String(text == null ? '' : text)
      .replace(/한 번에/g, '나누어')
      .replace(/끝내기/g, '마무리')
      .replace(/페이스리프트/g, '얼굴 관리')
      .replace(/펴는/g, '이완하는')
      .replace(/완치/g, '변화')
      .replace(/더웰니스/g, '')
      .replace(/경락/g, '인디바');
  }
  function stripDosuClinicPhrases(text){
    return String(text == null ? '' : text)
      .replace(/도수치료에서는/g, '')
      .replace(/치료\s*방향/g, '');
  }
  function normStep(s){
    return String(s || '').replace(/\s+/g, '').replace(/^[0-9①②③④\.\)\s]+/, '').replace(/[.。]+$/g, '');
  }
  function stripFlowDirectives(text, steps){
    var stepNorms = (steps || []).map(normStep).filter(function(s){ return s && s.length > 6; });
    var paras = String(text == null ? '' : text).replace(/\r\n/g, '\n').split(/\n{2,}/);
    var kept = paras.map(function(para){
      var bits = para.split(/(?<=[.。!?])\s+|\n/);
      var next = bits.filter(function(bit){
        var raw = String(bit || '').trim();
        if(!raw) return false;
        var n = normStep(raw);
        var echoed = stepNorms.some(function(st){
          return n === st || (n.length > 8 && (st.indexOf(n) >= 0 || n.indexOf(st) >= 0));
        });
        if(echoed) return false;
        if(raw.length < 90 && /(짚는다|정리한다|밝힌다|제시한다)\s*[.。]?\s*$/.test(raw) && !/습니다|세요|해요/.test(raw)) return false;
        return true;
      });
      return next.join('\n').trim();
    }).filter(Boolean);
    return kept.join('\n\n');
  }
  function ensureBulletBlankLines(text){
    var lines = String(text == null ? '' : text).replace(/\r\n/g, '\n').split('\n');
    var out = [];
    lines.forEach(function(line){
      if(/^\s*•/.test(line)){
        var j = out.length - 1;
        while(j >= 0 && String(out[j]).trim() === '') j--;
        if(j >= 0 && /^\s*•/.test(out[j]) && String(out[out.length - 1]).trim() !== '') out.push('');
      }
      out.push(line);
    });
    return out.join('\n');
  }
  /**
   * 인스타 캡션 전용. 글머리(•) 한 줄과 그 바로 아래 이유 줄을 한 묶음으로 보고, 묶음과 묶음 사이에 빈 줄을 넣는다.
   * - 글머리와 이유 줄 사이는 건드리지 않는다(붙어 있으면 붙은 채로, 빈 줄이 있으면 그대로).
   * - 글머리 앞이 빈 줄이면 이미 나뉜 것이므로 그대로 둔다. 목록 앞 안내 문장도 그대로 둔다.
   * - 같은 글을 다시 넣어도 결과가 같다(멱등). 저장된 글은 바꾸지 않고, 보여 주거나 내보낼 때만 쓴다.
   */
  var INSTA_BULLET_RE = /^\s*[•●▪◦]\s*\S/;
  function ensureInstaBulletGroups(text){
    var src = String(text == null ? '' : text).replace(/\r\n/g, '\n');
    if(!INSTA_BULLET_RE.test(src) && !/\n\s*[•●▪◦]\s*\S/.test(src)) return src;
    var out = [];
    var inBundle = false;
    src.split('\n').forEach(function(line){
      var blank = String(line).trim() === '';
      var bullet = !blank && INSTA_BULLET_RE.test(line);
      if(blank){
        inBundle = false;
      } else if(bullet){
        if(inBundle && out.length && String(out[out.length - 1]).trim() !== '') out.push('');
        inBundle = true;
      }
      out.push(line);
    });
    return out.join('\n');
  }
  function polishExerciseBlocks(text){
    var src = String(text == null ? '' : text).replace(/\r\n/g, '\n');
    if(src.indexOf('【') < 0) return src;
    var parts = src.split(/(?=【[^】\n]{1,48}】)/);
    var head = [];
    var blocks = [];
    parts.forEach(function(part){
      if(part.indexOf('【') !== 0){ head.push(part); return; }
      var lines = part.split('\n').map(function(l){ return l.trim(); }).filter(Boolean);
      if(!lines.length) return;
      var title = lines[0];
      var rest = lines.slice(1);
      var timeIdx = -1;
      for(var i = 0; i < rest.length; i++){
        if(/^⏱/.test(rest[i]) || (rest[i].indexOf('⏱') >= 0 && rest[i].length < 48)){ timeIdx = i; break; }
      }
      if(timeIdx < 0){
        blocks.push(title + (rest.length ? '\n' + rest.join('\n') : ''));
        return;
      }
      var desc = rest.slice(0, timeIdx).join('\n').trim();
      var time = rest[timeIdx];
      var tip = rest.slice(timeIdx + 1).join('\n').trim();
      var block = title;
      if(desc) block += '\n' + desc + '\n';
      block += '\n' + time;
      if(tip) block += '\n' + tip;
      blocks.push(block);
    });
    if(!blocks.length) return src;
    var lead = head.join('').trim();
    return (lead ? lead + '\n\n' : '') + blocks.join('\n\n');
  }
  function applyCommonText(text, opts){
    var t = stripPointEmoji(text);
    t = fixManualSpelling(t);
    t = fixBrandSpacing(t);
    t = fixMats(t);
    t = stripBareGyojung(t);
    t = replaceBannedTokens(t);
    if(catIdOf(opts) === 0) t = stripDosuClinicPhrases(t);
    t = stripFlowDirectives(t, opts && opts.flowSteps);
    t = ensureBulletBlankLines(t);
    return t;
  }
  function dropLines(text, re){
    return String(text || '').replace(/\r\n/g, '\n').split('\n').filter(function(line){
      return !re.test(line);
    }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  /** 한 줄에 메모 문장과 고정 CTA가 같이 있으면, 고정 문장만 빼고 메모 문장은 남긴다. 빈 줄은 유지한다. */
  function dropMatchingSentences(text, re){
    var srcLines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    var out = [];
    srcLines.forEach(function(line){
      if(!String(line).trim() || !re.test(line)){ out.push(line); return; }
      var parts = line.split(/(?<=[.。!?])\s+/).filter(function(part){
        return part.trim() && !re.test(part);
      });
      var kept = parts.join(' ').trim();
      if(kept) out.push(kept);
    });
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function lineHasRedFlag(line){
    return /진료|적신호|병원에 가 보|병원 진료|병원부터|병원이 먼저/.test(String(line || ''));
  }
  function rewriteRedFlag(text, mode){
    var lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    var out = [];
    var saw = false;
    lines.forEach(function(line){
      if(!lineHasRedFlag(line)){ out.push(line); return; }
      saw = true;
      if(mode === 'keep') out.push(RED_FLAG);
    });
    if(mode === 'keep'){
      var folded = [];
      var placed = false;
      out.forEach(function(line){
        if(line.trim() === RED_FLAG){
          if(placed) return;
          placed = true;
        }
        folded.push(line);
      });
      if(saw && !placed) folded.push(RED_FLAG);
      return folded.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function ensureEndingLine(text, line){
    var t = String(text || '').trim();
    if(!line) return t;
    if(t.indexOf(line) >= 0) return t;
    return (t ? t + '\n\n' : '') + line;
  }
  function stripUrls(text){
    return String(text || '').replace(/https?:\/\/\S+/gi, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function stripCtaLines(text){
    return dropMatchingSentences(text, /온라인\s*문진|프로필\s*링크|DM으로 지금|톡톡으로 문의|채팅으로 문의|과정 신청은 글 끝|과정 신청으로 이어/);
  }
  function ensureOneLine(text, line){
    var t = stripCtaLines(text);
    if(!line) return t;
    if(t.indexOf(line) >= 0){
      var parts = t.split('\n').filter(function(row, idx, arr){
        if(row.trim() !== line) return true;
        return arr.findIndex(function(x){ return x.trim() === line; }) === idx;
      });
      return parts.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    return (t ? t + '\n\n' : '') + line;
  }
  function hasYaksuWalk_(line){ return /약수역/.test(line) && /3\s*분/.test(line); }
  function hasIncheonWalk_(line){ return /작전역/.test(line) && /2\s*분/.test(line); }
  function hasReserveMark_(line){ return /예약제|1\s*:\s*1/.test(line); }
  /** 한 줄의 지점 정보를 한 번만 남긴다. 이미 맞는 두 지점 줄을 다시 펼치면 「약수역 3분 · 약수역 3분」이 된다. */
  function normalizeBranchLine_(line, catId){
    var yaksu = hasYaksuWalk_(line);
    var incheon = hasIncheonWalk_(line);
    if(!yaksu && !incheon) return line;
    if(catId === 2) return BRANCH_INCHEON;
    if(yaksu && incheon) return BRANCH_BOTH;
    if(yaksu && hasReserveMark_(line)) return BRANCH_YAKSU;
    if(incheon && hasReserveMark_(line)) return BRANCH_INCHEON;
    return line;
  }
  function enforceBranchLine(text, catId){
    var exact = branchLine(catId);
    var t = String(text || '').replace(/\r\n/g, '\n');
    t = t.replace(/약수역(?:에서)?\s*3분[\s\S]{0,40}?작전역(?:에서)?\s*2분[^\n]*/g, catId === 2 ? BRANCH_INCHEON : BRANCH_BOTH);
    var seen = {};
    var lines = t.split('\n').map(function(line){
      return normalizeBranchLine_(line, catId);
    }).filter(function(line){
      if(catId === 2 && /약수역/.test(line)) return false;
      var key = line.trim();
      if(key !== BRANCH_BOTH && key !== BRANCH_YAKSU && key !== BRANCH_INCHEON) return true;
      if(seen[key]) return false;
      seen[key] = true;
      return true;
    });
    t = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    var keptSingle = catId !== 2 && (t.indexOf(BRANCH_YAKSU) >= 0 || (t.indexOf(BRANCH_INCHEON) >= 0 && t.indexOf(BRANCH_BOTH) < 0));
    if(t.indexOf(exact) < 0 && !keptSingle) t = (t ? t + '\n\n' : '') + exact;
    return t.replace(/\n{3,}/g, '\n\n').trim();
  }
  function cleanTag(tag, catId){
    var t = fixBrandSpacing(fixManualSpelling(String(tag || ''))).replace(/^#+/, '').replace(/\s+/g, '').trim();
    if(!t) return '';
    if(BANNED_TAGS[t]) return '';
    if(/도수치료|계양도수|약수역도수|자세교정/.test(t)) return '';
    if(/교정/.test(t) && !/(과정|학회)/.test(t)) return '';
    if(catId === 2 && /약수/.test(t)) return '';
    return t;
  }
  function cleanTags(list, catId){
    var out = [];
    var seen = {};
    (list || []).forEach(function(tag){
      var t = cleanTag(tag, catId);
      if(!t || seen[t]) return;
      seen[t] = true;
      out.push(t);
    });
    return out;
  }
  function stockHookFrom(hook, source){
    var h = String(hook || '').trim();
    if(!/테크닉 문제가 아닐/.test(h)) return h;
    var next = String(source || '').split('\n').map(function(s){ return s.trim(); }).filter(Boolean)[0] || '';
    next = next.replace(/[🤲🙌✨]/g, '').trim();
    if(!next) return h;
    if(next.length > 48) next = next.slice(0, 48);
    if(next.indexOf('🤲') < 0) next += ' 🤲';
    return next;
  }
  function insertBeforeBranch(text, line){
    var t = String(text || '').trim();
    if(!line || t.indexOf(line) >= 0) return t;
    var bothAt = t.indexOf(BRANCH_BOTH);
    var yaksuAt = t.indexOf(BRANCH_YAKSU);
    var inchAt = t.indexOf(BRANCH_INCHEON);
    var at = bothAt >= 0 ? bothAt : (yaksuAt >= 0 ? yaksuAt : inchAt);
    if(at >= 0) return (t.slice(0, at).trim() + '\n\n' + line + '\n\n' + t.slice(at).trim()).replace(/\n{3,}/g, '\n\n');
    return t + '\n\n' + line;
  }

  function polishBlog(blog, opts){
    var id = catIdOf(opts);
    ['title', 'problem', 'selfCare', 'explanation', 'hook', 'draft', 'cta', 'outlineText', 'references'].forEach(function(k){
      if(typeof blog[k] === 'string') blog[k] = applyCommonText(blog[k], opts);
    });
    if(Array.isArray(blog.outline)){
      blog.outline = blog.outline.map(function(line){ return applyCommonText(line, opts); }).filter(Boolean);
    }
    if(isMovementFace(id) && typeof blog.selfCare === 'string'){
      blog.selfCare = polishExerciseBlocks(blog.selfCare);
    }
    ['problem', 'selfCare', 'explanation', 'hook', 'draft', 'cta'].forEach(function(k){
      if(typeof blog[k] === 'string') blog[k] = ensureNumberedItemBlankLines(repairNumberedItemLines(blog[k]));
    });
    if(isGeneral(id)){
      if(typeof blog.selfCare === 'string') blog.selfCare = ensureEndingLine(rewriteRedFlag(blog.selfCare, 'keep'), RED_FLAG);
      ['problem', 'explanation', 'hook', 'draft', 'cta'].forEach(function(k){
        if(typeof blog[k] === 'string') blog[k] = rewriteRedFlag(blog[k], 'drop');
      });
    } else {
      ['problem', 'selfCare', 'explanation', 'hook', 'draft', 'cta'].forEach(function(k){
        if(typeof blog[k] === 'string' && /진료/.test(blog[k])) blog[k] = rewriteRedFlag(blog[k], 'keep');
      });
    }
    var ctaLine = blogCtaLine(id);
    if(id === 0 && typeof blog.cta === 'string'){
      blog.cta = dropMatchingSentences(stripUrls(blog.cta), /네이버 예약|온라인\s*문진|프로필\s*링크|리얼무브먼트 평가/);
    } else if(ctaLine && typeof blog.cta === 'string' && String(blog.cta).trim()){
      blog.cta = dropMatchingSentences(stripUrls(blog.cta), /네이버 예약|온라인\s*문진|프로필\s*링크/);
      blog.cta = ensureOneLine(blog.cta, ctaLine);
    }
    if(opts.forceTitle && opts.draftTopic) blog.title = fixBrandSpacing(String(opts.draftTopic).trim());
    if(Array.isArray(blog.hashtags)) blog.hashtags = cleanTags(blog.hashtags, id);
    var blogBlob = ['title', 'problem', 'selfCare', 'explanation', 'hook', 'draft', 'cta'].map(function(k){
      return typeof blog[k] === 'string' ? blog[k] : '';
    }).join('\n');
    ['problem', 'selfCare', 'explanation', 'hook', 'draft', 'cta'].forEach(function(k){
      if(typeof blog[k] === 'string') blog[k] = applySafetyPhrasePolicy(blog[k], opts, id, blogBlob);
    });
    return blog;
  }
  function polishInsta(ig, opts){
    var id = catIdOf(opts);
    if(typeof ig.hook === 'string'){
      ig.hook = applyCommonText(ig.hook, opts);
      ig.hook = rewriteRedFlag(ig.hook, 'drop');
      if(isExpert(id)) ig.hook = stockHookFrom(ig.hook, opts.hookSource || opts.draftTopic || '');
    }
    if(typeof ig.caption === 'string'){
      ig.caption = applyCommonText(ig.caption, opts);
      ig.caption = rewriteRedFlag(ig.caption, 'drop');
      ig.caption = stripUrls(ig.caption);
      ig.caption = stripCtaLines(ig.caption);
      if(isGeneral(id)) ig.caption = enforceBranchLine(ig.caption, id);
      ig.caption = applySafetyPhrasePolicy(ig.caption, opts, id, ig.caption);
      if(usesMovementSafety(id)){
        ig.caption = insertBeforeBranch(ig.caption, CTA_INTAKE);
      }
      ig.caption = ensureInstaBulletGroups(ig.caption);
    }
    if(typeof ig.reelCaption === 'string'){
      ig.reelCaption = rewriteRedFlag(applyCommonText(ig.reelCaption, opts), 'drop');
      ig.reelCaption = applySafetyPhrasePolicy(ig.reelCaption, opts, id, (ig.caption || '') + '\n' + (ig.reelCaption || ''));
    }
    if(Array.isArray(ig.hashtags)) ig.hashtags = cleanTags(ig.hashtags, id);
    return ig;
  }
  function polishThreads(th, opts){
    var id = catIdOf(opts);
    if(typeof th.body === 'string') th.body = rewriteRedFlag(stripUrls(applyCommonText(th.body, opts)), 'drop');
    if(typeof th.comment === 'string') th.comment = rewriteRedFlag(stripUrls(applyCommonText(th.comment, opts)), 'drop');
    var threadBlob = (th.body || '') + '\n' + (th.comment || '') + '\n' + (th.text || '');
    if(typeof th.text === 'string') th.text = applySafetyPhrasePolicy(th.text, opts, id, threadBlob);
    if(typeof th.body === 'string') th.body = applySafetyPhrasePolicy(th.body, opts, id, threadBlob);
    if(typeof th.comment === 'string') th.comment = applySafetyPhrasePolicy(th.comment, opts, id, threadBlob);
    return th;
  }
  function polishNews(news, opts){
    var id = catIdOf(opts);
    ['naver', 'kakao', 'karrot', 'apartner'].forEach(function(ch){
      var item = news[ch];
      if(!item || typeof item !== 'object') return;
      ['title', 'body', 'cta'].forEach(function(k){
        if(typeof item[k] === 'string') item[k] = applyCommonText(item[k], opts);
      });
      item.title = stripUrls(rewriteRedFlag(item.title || '', 'drop'));
      item.body = stripUrls(rewriteRedFlag(item.body || '', 'drop'));
      item.body = stripCtaLines(item.body);
      item.body = ensureNewsParagraphs(item.body);
      if(ch === 'apartner'){
        item.title = stripApartnerWeeklyGreeting(item.title);
        item.body = stripApartnerWeeklyGreeting(item.body);
        item.cta = stripUrls(stripApartnerWeeklyGreeting(item.cta || ''));
        if(id === 1) item.body = enforceApartnerEndLine(item.body);
        else item.body = stripBranchLinesForApartner(item.body);
      } else if(isGeneral(id)) {
        item.body = enforceBranchLine(item.body, id);
      }
      var newsBlob = (item.title || '') + '\n' + (item.body || '');
      item.body = applySafetyPhrasePolicy(item.body, opts, id, newsBlob);
      if(ch === 'apartner' && id === 1) item.body = enforceApartnerEndLine(item.body);
      if(ch === 'apartner'){
        if(id === 1) item.body = enforceApartnerEndLine(item.body);
        item.cta = stripUrls(item.cta || '');
      } else if(id === 0) item.cta = stripCtaLines(stripUrls(item.cta || ''));
      else {
        var newsLine = newsCtaLine(id, ch);
        if(newsLine) item.cta = newsLine;
      }
    });
    return news;
  }
  function polishCommunity(block, opts){
    ['title', 'problem', 'selfCare', 'explanation'].forEach(function(k){
      if(typeof block[k] === 'string') block[k] = applyCommonText(block[k], opts);
    });
    return block;
  }
  function contentFollowBlob(content){
    if(!content || typeof content !== 'object') return '';
    var parts = [];
    function push(v){ if(typeof v === 'string' && v) parts.push(v); }
    var blog = content.blog;
    if(blog && typeof blog === 'object'){
      ['title', 'problem', 'selfCare', 'explanation', 'hook', 'draft', 'cta'].forEach(function(k){ push(blog[k]); });
    }
    var ig = content.insta;
    if(ig && typeof ig === 'object'){
      push(ig.hook); push(ig.caption); push(ig.reelCaption);
    }
    var th = content.threads;
    if(th && typeof th === 'object'){
      push(th.body); push(th.comment); push(th.text);
    }
    var news = content.news;
    if(news && typeof news === 'object'){
      ['naver', 'kakao', 'karrot', 'apartner'].forEach(function(ch){
        var item = news[ch];
        if(!item || typeof item !== 'object') return;
        push(item.title); push(item.body);
      });
    }
    return parts.join('\n');
  }
  function polishSafetyPhraseText(text, opts){
    opts = opts || {};
    return applySafetyPhrasePolicy(text, opts, catIdOf(opts), text);
  }
  function polishContent(content, opts){
    opts = opts || {};
    if(!content || typeof content !== 'object') return content;
    if(!opts.cardBlob) opts.cardBlob = contentFollowBlob(content);
    else opts.cardBlob = String(opts.cardBlob) + '\n' + contentFollowBlob(content);
    if(content.blog) polishBlog(content.blog, opts);
    if(content.insta) polishInsta(content.insta, opts);
    if(content.threads) polishThreads(content.threads, opts);
    if(content.news) polishNews(content.news, opts);
    if(content.community) polishCommunity(content.community, opts);
    return content;
  }
  function isPlaceholderFlow(flow){
    if(!flow) return true;
    var bits = [flow.angle].concat(flow.steps || []);
    var blob = bits.join('\n');
    var hits = PLACEHOLDER_BITS.filter(function(bit){ return blob.indexOf(bit) >= 0; });
    var title = String(flow.title || '').trim();
    if(/^글 흐름\s*\d+$/.test(title)) return true;
    var steps = flow.steps || [];
    if(steps.length && steps.every(function(step){
      var s = String(step || '').trim();
      return PLACEHOLDER_BITS.indexOf(s) >= 0 || /^이어서\s*\d+단계$/.test(s);
    })) return true;
    if(String(flow.angle || '').trim() === '카테고리·참고 자료 기반 흐름'){
      var stepHits = (flow.steps || []).filter(function(step){
        return PLACEHOLDER_BITS.indexOf(String(step || '').trim()) >= 0;
      });
      if(!flow.steps || !flow.steps.length || stepHits.length) return true;
    }
    return hits.length >= 2;
  }
  function resolveDraftTitle(input){
    input = input || {};
    var card = String(input.cardTitle || '').trim();
    var keyword = String(input.keywordLine || '').trim();
    var typed = (!card && keyword && keyword.indexOf('\n') < 0 && keyword.length <= 80) ? keyword : '';
    var confirmed = card || typed;
    var flowTitle = String(input.flowTitle || '').trim();
    var choice = input.choice === 'flow' ? 'flow' : (input.choice === 'card' ? 'card' : (confirmed ? 'card' : 'flow'));
    if(choice === 'card' && confirmed) return { topic: confirmed, locked: true, source: 'card' };
    if(flowTitle) return { topic: flowTitle, locked: true, source: 'flow' };
    return { topic: confirmed, locked: !!confirmed, source: confirmed ? 'card' : '' };
  }

  return {
    RED_FLAG: RED_FLAG,
    SAFETY: SAFETY,
    BRANCH_BOTH: BRANCH_BOTH,
    BRANCH_YAKSU: BRANCH_YAKSU,
    BRANCH_INCHEON: BRANCH_INCHEON,
    APARTNER_END: APARTNER_END,
    CTA_DM: CTA_DM,
    CTA_INTAKE: CTA_INTAKE,
    CTA_TALKTALK: CTA_TALKTALK,
    CTA_KAKAO: CTA_KAKAO,
    CTA_CHAT: CTA_CHAT,
    polishContent: polishContent,
    polishSafetyPhraseText: polishSafetyPhraseText,
    isPlaceholderFlow: isPlaceholderFlow,
    resolveDraftTitle: resolveDraftTitle,
    ensureBulletBlankLines: ensureBulletBlankLines,
    ensureInstaBulletGroups: ensureInstaBulletGroups,
    ensureNewsParagraphs: ensureNewsParagraphs,
    ensureNumberedItemBlankLines: ensureNumberedItemBlankLines,
    repairNumberedItemLines: repairNumberedItemLines,
    newsHasFollowAlongAction: newsHasFollowAlongAction,
    newsLooksObserveOnly: newsLooksObserveOnly,
    newsNeedsSafety: newsNeedsSafety,
    textHasSafetyPhrase: textHasSafetyPhrase,
    mayKeepSafetyPhrase: mayKeepSafetyPhrase,
    newsCtaLine: newsCtaLine,
    fixBrandSpacing: fixBrandSpacing,
    applyCommonText: applyCommonText
  };
})();
if(typeof module !== 'undefined' && module.exports){
  module.exports = PlannerDraftPolish;
}
