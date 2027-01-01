/* 동기화 대기열 규칙. DOM 없이 동작하고, planner.js가 이 결과를 그대로 쓴다. */
var PlannerSyncRules = (function(){
  function plannerIsAuthFailure(err){
    if(!err) return false;
    if(err.authRequired) return true;
    var code = String(err.code || err.error_code || '');
    var status = parseInt(err.status, 10) || 0;
    var msg = String(err.message || err.msg || '');
    if(status === 401) return true;
    if(code === 'PGRST301' || code === 'PGRST303') return true;
    return /jwt|not authenticated|invalid claim|refresh token|session expired/i.test(msg);
  }

  function plannerNextMutation(op, makeId){
    var version = (parseInt(op && op.version, 10) || 1) + 1;
    var mutationId = (typeof makeId === 'function')
      ? makeId()
      : ('m:' + version + ':' + Math.random().toString(36).slice(2, 10));
    return { mutationId: mutationId, version: version };
  }

  function plannerDraftBodyId(key){
    var m = String(key || '').match(/^(draft|generated|published):(.+)$/);
    if(!m) return null;
    return { kind: m[1], id: m[2] };
  }

  function plannerNormalizeSyncJournal(raw){
    var byId = {};
    var list = raw && raw.items;
    if(!Array.isArray(list)) return { items: [] };
    list.forEach(function(row){
      if(!row || !row.id) return;
      var id = String(row.id);
      var v = parseInt(row.v, 10) || 1;
      if(byId[id] == null || v >= byId[id]) byId[id] = v;
    });
    var items = Object.keys(byId).map(function(id){ return { id: id, v: byId[id] }; });
    if(items.length > 300) items = items.slice(items.length - 300);
    return { items: items };
  }

  function plannerRecordSyncJournal(journal, confirmed){
    var next = plannerNormalizeSyncJournal(journal);
    (confirmed || []).forEach(function(row){
      if(!row || !row.mutationId) return;
      var id = String(row.mutationId);
      var v = parseInt(row.version, 10) || 1;
      var found = false;
      next.items.forEach(function(item){
        if(item.id !== id) return;
        found = true;
        if(v >= item.v) item.v = v;
      });
      if(!found) next.items.push({ id: id, v: v });
    });
    if(next.items.length > 300) next.items = next.items.slice(next.items.length - 300);
    return next;
  }

  function plannerApplySyncJournal(ops, journal){
    var map = {};
    plannerNormalizeSyncJournal(journal).items.forEach(function(item){
      map[item.id] = item.v;
    });
    return (ops || []).filter(function(op){
      if(!op || !op.mutationId) return true;
      var acked = map[String(op.mutationId)];
      if(acked == null) return true;
      return (parseInt(op.version, 10) || 1) > acked;
    });
  }

  function plannerFilterAckedOutbox(ops, ctx){
    ctx = ctx || {};
    var ack = ctx.ack || {};
    var sentByKey = ctx.sentByKey || {};
    var holdKeys = ctx.holdKeys || {};
    var isDeviceLocal = ctx.isDeviceLocal || function(){ return false; };
    function wouldDrop(op){
      if(!op || !op.key) return true;
      // 충돌 키는 사용자가 어느 쪽을 남길지 고르기 전까지 대기열에서 빼지 않는다.
      if(holdKeys[String(op.key)]) return false;
      if(isDeviceLocal(op.key)) return true;
      if(!op.mutationId) return true;
      var opV = parseInt(op.version, 10) || 1;
      if(Object.prototype.hasOwnProperty.call(ack, op.mutationId) && ack[op.mutationId] != null){
        return opV <= (parseInt(ack[op.mutationId], 10) || 1);
      }
      var sent = sentByKey[String(op.key)];
      if(sent) return (parseInt(sent.version, 10) || 1) >= opV;
    return false;
  }
  return (ops || []).filter(function(op){
    return !wouldDrop(op);
  });
}

  function plannerIsProtectedDelete(op){
    if(!op || !op.key) return false;
    var key = String(op.key);
    if(!(op.deleted || key.indexOf('deleted:') === 0)) return false;
    return key.indexOf('draft:') === 0 ||
      key.indexOf('generated:') === 0 ||
      key.indexOf('published:') === 0 ||
      key.indexOf('deleted:') === 0;
  }

  // 서버 deleted: 행. 행 자체가 deleted 이면 삭제 기록이 철회된 것(복원)이라 넣지 않는다.
  function plannerServerDeletedIdMap(rows){
    var map = {};
    (rows || []).forEach(function(row){
      if(!row || row.deleted) return;
      var key = String(row.key || '');
      if(key.indexOf('deleted:') !== 0) return;
      var id = key.slice('deleted:'.length);
      if(!id) return;
      var stamp = row.value;
      if(stamp && typeof stamp === 'object') stamp = stamp.value || stamp.deletedAt || stamp.updated_at || '';
      if(stamp == null || stamp === '') stamp = row.updated_at || true;
      map[id] = stamp;
    });
    return map;
  }

  // 본문만 있고 카드 행이 없을 때 화면 카드를 다시 만들지 판단한다.
  // 서버 삭제 기록이 있으면 로컬 목록(상한으로 잘린 목록 포함)보다 우선한다.
  // 카드 행이 다시 있거나 사용자가 복원한 id 는 explicitRestore / restoredIds 로 통과한다.
  function plannerMayRebuildOrphanCard(spec){
    spec = spec || {};
    var id = String(spec.id || '');
    if(!id) return false;
    if(spec.explicitRestore) return true;
    var restored = spec.restoredIds || null;
    if(restored && Object.prototype.hasOwnProperty.call(restored, id) && restored[id]) return true;
    var server = spec.serverDeletedIds || null;
    if(server && Object.prototype.hasOwnProperty.call(server, id) && server[id]) return false;
    var local = spec.localDeletedIds || null;
    if(local && Object.prototype.hasOwnProperty.call(local, id) && local[id]) return false;
    return true;
  }

  // 한도 복구 때 삭제 목록을 자를 때, 서버가 알고 있는 삭제는 상한 밖이어도 남긴다.
  function plannerCapDeletedIds(deletedIds, keepIds, cap){
    deletedIds = deletedIds && typeof deletedIds === 'object' ? deletedIds : {};
    keepIds = keepIds && typeof keepIds === 'object' ? keepIds : {};
    var limit = parseInt(cap, 10);
    if(!limit || limit < 1) limit = 8000;
    var keys = Object.keys(deletedIds);
    var copy = {};
    if(keys.length <= limit){
      keys.forEach(function(id){ copy[id] = deletedIds[id]; });
      return copy;
    }
    Object.keys(keepIds).forEach(function(id){
      if(Object.prototype.hasOwnProperty.call(deletedIds, id)) copy[id] = deletedIds[id];
    });
    var rest = keys.filter(function(id){ return !Object.prototype.hasOwnProperty.call(copy, id); });
    rest.sort(function(a, b){
      return String(deletedIds[b] || '').localeCompare(String(deletedIds[a] || ''));
    });
    var room = limit - Object.keys(copy).length;
    if(room < 0) room = 0;
    rest.slice(0, room).forEach(function(id){ copy[id] = deletedIds[id]; });
    return copy;
  }

  function plannerSelectSyncBatch(ops, opts){
    opts = opts || {};
    var maxItems = opts.maxItems || 12;
    var maxBytes = opts.maxBytes || 40000;
    var bytesOf = opts.bytesOf || function(){ return 1; };
    function draftIdOf(op){
      var parsed = plannerDraftBodyId(op && op.key);
      return parsed ? parsed.id : '';
    }
    function isBody(op){
      var key = String(op && op.key || '');
      return key.indexOf('generated:') === 0 || key.indexOf('published:') === 0;
    }
    function isCard(op){
      return String(op && op.key || '').indexOf('draft:') === 0;
    }
    var bodyLeft = {};
    (ops || []).forEach(function(op){
      if(!isBody(op)) return;
      var id = draftIdOf(op);
      if(!id) return;
      bodyLeft[id] = (bodyLeft[id] || 0) + 1;
    });
    var out = [];
    var bytes = 2;
    for(var i = 0; i < (ops || []).length; i++){
      var op = ops[i];
      if(!op || !op.key) continue;
      var id = draftIdOf(op);
      if(isCard(op) && id && bodyLeft[id] > 0) continue;
      var n = bytesOf(op) || 0;
      if(!out.length && n > maxBytes){
        out.push(op);
        if(isBody(op) && id && bodyLeft[id]) bodyLeft[id] -= 1;
        break;
      }
      if(out.length && (out.length >= maxItems || bytes + n > maxBytes)) break;
      out.push(op);
      bytes += n + 1;
      if(isBody(op) && id && bodyLeft[id]) bodyLeft[id] -= 1;
    }
    return out;
  }

  function plannerIncrementalCursor(since, rows){
    var maxSeq = parseInt(since, 10) || 0;
    (rows || []).forEach(function(row){
      var seq = parseInt(row && row.change_seq, 10) || 0;
      if(seq > maxSeq) maxSeq = seq;
    });
    return maxSeq;
  }

  function plannerKeysetAdvance(rows, field){
    if(!rows || !rows.length) return null;
    var last = rows[rows.length - 1];
    if(!last || !Object.prototype.hasOwnProperty.call(last, field)) return null;
    return last[field];
  }

  function plannerServerRevHigher(serverRev, knownLocalRev){
    return (parseInt(serverRev, 10) || 0) > (parseInt(knownLocalRev, 10) || 0);
  }

  function plannerTrimOutbox(ops){
    return (ops || []).slice();
  }

  // 약 2.2MB(문자 수). 이보다 긴 data URL은 동기화 묶음에서 조용히 빠지던 한도.
  var PLANNER_SYNC_BLOB_MAX_CHARS = 2200000;
  // 한도 복구 때, 대기열에 없는 사본만 지울 큰 사진·영상 기준.
  var PLANNER_QUOTA_IMAGE_CHARS = 180000;

  function plannerConflictHoldKeys(conflicts){
    var hold = {};
    (conflicts || []).forEach(function(conflict){
      var key = conflict && conflict.key;
      if(key) hold[String(key)] = true;
    });
    return hold;
  }

  function plannerCopyOutboxOp(op){
    var copy = {};
    Object.keys(op || {}).forEach(function(name){ copy[name] = op[name]; });
    return copy;
  }

  function plannerOutboxBase(op){
    if(!op) return 0;
    if(op.baseEntityRevision != null && op.baseEntityRevision !== '') return parseInt(op.baseEntityRevision, 10) || 0;
    return parseInt(op.base, 10) || 0;
  }

  // 사용자가 고른 뒤의 대기열. 서버를 고르면 그 키를 빼고, 이 기기를 고르면 서버 리비전에 다시 얹고 값을 남긴다.
  function plannerApplyConflictResolution(outbox, choices){
    var byKey = {};
    (choices || []).forEach(function(choice){
      if(!choice || !choice.key) return;
      byKey[String(choice.key)] = choice;
    });
    var next = [];
    var resolvedKeys = [];
    (outbox || []).forEach(function(op){
      if(!op || !op.key) return;
      var key = String(op.key);
      var choice = byKey[key];
      if(!choice){
        next.push(plannerCopyOutboxOp(op));
        return;
      }
      if(resolvedKeys.indexOf(key) < 0) resolvedKeys.push(key);
      if(!choice.useLocal) return;
      var copy = plannerCopyOutboxOp(op);
      var serverRev = parseInt(choice.serverRevision, 10) || 0;
      copy.baseEntityRevision = Math.max(plannerOutboxBase(op), serverRev);
      copy.conflictResolved = 'local';
      next.push(copy);
    });
    Object.keys(byKey).forEach(function(key){
      if(resolvedKeys.indexOf(key) < 0) resolvedKeys.push(key);
    });
    return { outbox: next, resolvedKeys: resolvedKeys };
  }

  // 이미 고른 키, 또는 서버 리비전 위에 다시 얹은 키는 다음 동기화에서 다시 묻지 않는다.
  function plannerTopicGapAsks(outbox, serverRevByKey, excludeKeys){
    var skip = {};
    (excludeKeys || []).forEach(function(key){ if(key) skip[String(key)] = true; });
    var asks = [];
    (outbox || []).forEach(function(op){
      if(!op || !op.key || String(op.key) === 'setting:surfaceDigest') return;
      var key = String(op.key);
      if(skip[key]) return;
      if(op.conflictResolved === 'local' || op.conflictResolved === 'server') return;
      var rev = parseInt((serverRevByKey || {})[key], 10) || 0;
      var base = plannerOutboxBase(op);
      if(rev > base && asks.indexOf(key) < 0) asks.push(key);
    });
    return asks;
  }

  // v400이 옛 base로 붙잡아 둔 줄. 값은 지우지 않고 서버 리비전에 다시 얹어 배지가 다시 뜨지 않게 한다.
  // generated·published 본문은 서버 리비전만 맞춰 다시 올리면 다른 기기의 새 글을 덮으므로 여기서 고치지 않는다.
  function plannerHealStaleConflictRows(outbox, serverRevByKey, excludeKeys){
    var skip = {};
    (excludeKeys || []).forEach(function(key){ if(key) skip[String(key)] = true; });
    var healed = [];
    var next = [];
    (outbox || []).forEach(function(op){
      if(!op || !op.key) return;
      var key = String(op.key);
      if(skip[key]){
        next.push(plannerCopyOutboxOp(op));
        return;
      }
      if(op.conflictResolved === 'server') return;
      if(key.indexOf('generated:') === 0 || key.indexOf('published:') === 0){
        next.push(plannerCopyOutboxOp(op));
        return;
      }
      var rev = parseInt((serverRevByKey || {})[key], 10) || 0;
      var base = plannerOutboxBase(op);
      if(!(rev > base)){
        next.push(plannerCopyOutboxOp(op));
        return;
      }
      var copy = plannerCopyOutboxOp(op);
      copy.baseEntityRevision = rev;
      copy.conflictResolved = 'local';
      next.push(copy);
      if(healed.indexOf(key) < 0) healed.push(key);
    });
    return { outbox: next, healed: healed };
  }

  // 서버 리비전 위에 이미 얹힌 줄은 다시 올리지 않는다. id를 바꾸면 수락이 대기열과 어긋나 빠지지 않는다.
  function plannerQueuedTopicStable(existingOp, serverRev){
    if(!existingOp || !existingOp.key || !existingOp.mutationId) return false;
    var rev = parseInt(serverRev, 10) || 0;
    return plannerOutboxBase(existingOp) >= rev;
  }

  // 이미 대기열에 있거나 서버가 받은 키는 업로드 목록에서 뺀다. 대기열 값은 지우지 않는다.
  function plannerTopicGapUploadKeys(spec){
    spec = spec || {};
    var accepted = {};
    var acceptedList = spec.acceptedKeys || [];
    if(Array.isArray(acceptedList)){
      acceptedList.forEach(function(key){ if(key) accepted[String(key)] = true; });
    } else if(acceptedList && typeof acceptedList === 'object'){
      Object.keys(acceptedList).forEach(function(key){
        if(acceptedList[key]) accepted[String(key)] = true;
      });
    }
    var stable = {};
    var serverRev = spec.serverRev || {};
    (spec.outbox || []).forEach(function(op){
      if(!op || !op.key) return;
      if(plannerQueuedTopicStable(op, serverRev[op.key])) stable[String(op.key)] = true;
    });
    var upload = [];
    var seen = {};
    (spec.uploadKeys || []).forEach(function(key){
      key = String(key || '');
      if(!key || seen[key] || accepted[key] || stable[key]) return;
      seen[key] = true;
      upload.push(key);
    });
    return upload;
  }

  // 서버가 그 mutation을 받은 뒤에만 기억한다. 아직 대기열에 있거나 수락 기록이 없으면 올리지 않은 것으로 둔다.
  function plannerAcceptedUploadKeys(beforeOps, afterOps, ack){
    var still = {};
    (afterOps || []).forEach(function(op){
      if(op && op.key) still[String(op.key)] = true;
    });
    var accepted = [];
    var seen = {};
    (beforeOps || []).forEach(function(op){
      if(!op || !op.key || !op.mutationId) return;
      var key = String(op.key);
      if(still[key] || seen[key]) return;
      if(!ack || !Object.prototype.hasOwnProperty.call(ack, op.mutationId)) return;
      seen[key] = true;
      accepted.push(key);
    });
    return accepted;
  }

  // 짧은 시간에 부팅이 이어지면 무거운 이미지와 딥링크를 건너뛴다.
  function plannerBootCrashState(prevCount, opts){
    opts = opts || {};
    var limit = parseInt(opts.limit, 10) || 3;
    if(limit < 2) limit = 2;
    var n = (parseInt(prevCount, 10) || 0) + 1;
    if(n < 1) n = 1;
    if(n > 99) n = 99;
    return { count: n, safeMode: n >= limit, clearAfterMs: 12000 };
  }

  function plannerParseDateMs(value){
    if(value == null || value === '') return NaN;
    if(typeof value === 'number') return isNaN(value) ? NaN : value;
    var s = String(value).trim();
    var day = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(day) return new Date(parseInt(day[1], 10), parseInt(day[2], 10) - 1, parseInt(day[3], 10)).getTime();
    var t = Date.parse(s);
    return isNaN(t) ? NaN : t;
  }

  // 발행 기록 값을 시각(ms)으로 읽는다. ISO·밀리초·「2026-10-31」, 그리고 옛 발행 모달이 남긴 「10. 31.」·「10월 31일」·「10/31」.
  // 연도가 없으면 fallbackMs(저장 시각)의 해를 쓰고, 그래도 미래(2일 넘게)면 작년으로 본다. 못 읽으면 fallbackMs, 그것도 없으면 NaN.
  function plannerParsePublishStamp(value, fallbackMs, nowMs){
    var fallback = (typeof fallbackMs === 'number' && isFinite(fallbackMs) && fallbackMs > 0) ? fallbackMs : NaN;
    if(typeof value === 'number') return (isFinite(value) && value > 100000000000) ? value : fallback;
    if(typeof value !== 'string') return fallback;
    var s = value.trim();
    if(!s) return fallback;
    // 「2026-10-31」은 시간대 없는 달력 날짜다. 이 기기의 로컬 날짜로 읽는다(Date.parse 는 UTC 자정으로 읽어 미국에서 하루 밀린다).
    var ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(ymd){
      var yy = parseInt(ymd[1], 10);
      var mm = parseInt(ymd[2], 10);
      var dd = parseInt(ymd[3], 10);
      var local = new Date(yy, mm - 1, dd);
      if(local.getFullYear() !== yy || local.getMonth() !== mm - 1 || local.getDate() !== dd) return fallback;
      return local.getTime();
    }
    var md = s.match(/^(\d{1,2})\s*[.\/월]\s*(\d{1,2})\s*[.일]?$/);
    if(md){
      var month = parseInt(md[1], 10);
      var day = parseInt(md[2], 10);
      if(month < 1 || month > 12 || day < 1 || day > 31) return fallback;
      var now = (typeof nowMs === 'number' && isFinite(nowMs)) ? nowMs : Date.now();
      var year = new Date(isNaN(fallback) ? now : fallback).getFullYear();
      var at = new Date(year, month - 1, day).getTime();
      if(at > now + 2 * 86400000) at = new Date(year - 1, month - 1, day).getTime();
      return at;
    }
    var t = plannerParseDateMs(s);
    return isNaN(t) ? fallback : t;
  }

  // 로컬 날짜 키 「2026-10-31」. 같은 날짜인지 비교할 때만 쓴다.
  function plannerDayKey(ms){
    if(typeof ms !== 'number' || !isFinite(ms)) return '';
    var d = new Date(ms);
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  // 게시 기록을 합친다. primary 는 그대로 두고(같은 날 두 번 올린 글도 둘 다 센다),
  // secondaries 는 앞선 기록에 없는 날짜만 더한다. 같은 글이 두 출처에 있어도 한 번만 세려는 것이다.
  // 돌려주는 added[i] 는 i번째 보조 기록에서 실제로 더해진 건수.
  function plannerMergePostEvents(primary, secondaries){
    var events = [];
    var days = {};
    (primary || []).forEach(function(ms){
      if(typeof ms !== 'number' || !isFinite(ms)) return;
      events.push(ms);
      days[plannerDayKey(ms)] = true;
    });
    var added = [];
    (secondaries || []).forEach(function(list){
      var n = 0;
      (list || []).slice().sort(function(a, b){ return a - b; }).forEach(function(ms){
        if(typeof ms !== 'number' || !isFinite(ms)) return;
        var key = plannerDayKey(ms);
        if(days[key]) return;
        days[key] = true;
        events.push(ms);
        n++;
      });
      added.push(n);
    });
    return { events: events, added: added };
  }

  function plannerMonthDayLabel(ms){
    if(!ms) return '-';
    var d = new Date(ms);
    if(isNaN(d.getTime())) return '-';
    return (d.getMonth() + 1) + '.' + d.getDate() + '.';
  }

  function plannerDraftCreatedMs(draft){
    draft = draft || {};
    var created = plannerParseDateMs(draft.createdAt);
    if(!isNaN(created)) return created;
    var m = String(draft.id || '').match(/-c(\d+)$/);
    if(m){
      var n = parseInt(m[1], 10);
      if(!isNaN(n) && n > 1000000000000) return n;
    }
    var updated = plannerParseDateMs(draft.updatedAt);
    if(!isNaN(updated)) return updated;
    return 0;
  }

  // 목록에 보이는 날짜. 생성일보다 늦은 수정·활동이 있으면 그 날짜.
  function plannerDraftListDate(draft){
    draft = draft || {};
    // 사용자가 카드에서 직접 정한 날짜(YYYY-MM-DD)가 있으면 그 날짜를 보여 준다.
    var ov = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(draft.dateOverride || ''));
    if(ov){
      var oms = new Date(parseInt(ov[1], 10), parseInt(ov[2], 10) - 1, parseInt(ov[3], 10), 12).getTime();
      if(!isNaN(oms)) return { label: plannerMonthDayLabel(oms), edited: false, ms: oms };
    }
    var created = plannerDraftCreatedMs(draft);
    var touch = 0;
    var activity = plannerParseDateMs(draft.activityAt);
    var updated = plannerParseDateMs(draft.updatedAt);
    if(!isNaN(activity)) touch = activity;
    if(!isNaN(updated) && updated > touch) touch = updated;
    var ms = touch > created ? touch : created;
    var label = plannerMonthDayLabel(ms);
    var createdLabel = plannerMonthDayLabel(created);
    var edited = !!(touch && created && touch > created && label !== '-' && label !== createdLabel);
    return { label: label, edited: edited, ms: ms || 0 };
  }

  // 카드 검토 상태. 저장 값은 review | reviewed | scheduled. 옛 화면 문구도 같은 코드로 읽는다.
  // 화면 이름은 준비 중 · 검토 요청 · 최종 검토 · 재검수 필요 · 예약 진행 중 · 예약 완료. 이 함수는 그 이름을 저장하지 않는다.
  function plannerNormalizeReviewStatus(value){
    var s = String(value == null ? '' : value).trim();
    if(!s) return '';
    var map = {
      review: 'review',
      reviewed: 'reviewed',
      scheduled: 'scheduled',
      '검토': 'review',
      '검토 완료': 'reviewed',
      '검토완료': 'reviewed',
      '예약 완료': 'scheduled',
      '예약완료': 'scheduled'
    };
    return map[s] || '';
  }
  // 둘 중 더 진행된 상태를 남긴다. 한쪽에만 있으면 그 값을 지켜 새로고침 때 비지 않게 한다.
  function plannerPreferReviewStatus(a, b){
    var rank = { '': 0, review: 1, reviewed: 2, scheduled: 3 };
    a = plannerNormalizeReviewStatus(a);
    b = plannerNormalizeReviewStatus(b);
    return (rank[a] || 0) >= (rank[b] || 0) ? a : b;
  }
  // 검토 완료를 검토로 되돌린 값은 더 최근 행을 따른다. 빈 값은 저장된 상태를 지우지 않는다.
  function plannerMergeReviewStatus(localStatus, serverStatus, preferLocal){
    localStatus = plannerNormalizeReviewStatus(localStatus);
    serverStatus = plannerNormalizeReviewStatus(serverStatus);
    if(localStatus && serverStatus && localStatus !== serverStatus){
      var reopened = (localStatus === 'review' && (serverStatus === 'reviewed' || serverStatus === 'scheduled')) ||
        ((localStatus === 'reviewed' || localStatus === 'scheduled') && serverStatus === 'review');
      // 예약 완료로 저장된 카드를 검토 완료로 다시 확인한 값(재확인)도 더 최근 행을 따른다.
      var reconfirmed = (localStatus === 'reviewed' && serverStatus === 'scheduled') || (localStatus === 'scheduled' && serverStatus === 'reviewed');
      if(reopened || reconfirmed) return preferLocal ? localStatus : serverStatus;
    }
    return plannerPreferReviewStatus(localStatus, serverStatus);
  }
  // 예약은 있는데 준규 님이 검토 완료(재확인)를 아직 누르지 않은 카드.
  // 본문 수정으로 검토가 풀린 경우(저장값 review), 예약 완료로만 저장된 경우,
  // 저장값이 비어 있는 경우를 포함한다. 저장값이 검토 완료이면 재확인이 필요 없다.
  function plannerNeedsRereview(card){
    card = card || {};
    if(card.published) return false;
    if(!card.scheduled) return false;
    return plannerNormalizeReviewStatus(card.reviewStatus) !== 'reviewed';
  }
  // published가 있으면 발행이 우선.
  // 재확인이 필요한 예약 카드는 예약 완료보다 재검토 필요를 먼저 보여 준다.
  // 예약 시각·예약 표시가 있고 검토 완료로 재확인한 카드는 예약 완료가 우선한다.
  // 예약을 지우면 저장된 검토 상태로 돌아간다.
  // bodyUnchanged: 저장값은 검토로 풀려 있어도, 예약 때 본문과 실제로 같으면 배지만 예약 완료.
  // 카드 필드나 서버에는 쓰지 않는다.
  function plannerResolveReviewState(card){
    card = card || {};
    if(card.published) return 'published';
    var field = plannerNormalizeReviewStatus(card.reviewStatus);
    if(plannerNeedsRereview(card)){
      if(card.bodyUnchanged && field === 'review') return 'scheduled';
      return 'rereview';
    }
    if(card.scheduled || field === 'scheduled') return 'scheduled';
    if(field === 'reviewed') return 'reviewed';
    if(card.drafted || field === 'review') return 'review';
    return '';
  }
  function plannerReviewStateLabel(state){
    if(state === 'prep') return '준비 중';
    if(state === 'choice') return '검토 요청';
    if(state === 'review') return '최종 검토';
    if(state === 'rereview') return '재검수 필요';
    if(state === 'reviewed') return '예약 진행 중';
    if(state === 'scheduled') return '예약 완료';
    if(state === 'published') return '발행완료';
    return '';
  }
  function plannerReviewStateVisible(state){
    return state === 'prep' || state === 'choice' || state === 'review' || state === 'rereview' || state === 'reviewed' || state === 'scheduled';
  }
  function plannerDirectorChoiceKind_(raw){
    var s = String(raw == null ? '' : raw).trim().toLowerCase();
    if(s === 'photo' || s === 'image' || s === 'thumb' || s === 'thumbnail' || s === '사진') return 'photo';
    return 'text';
  }
  function plannerNormalizeDirectorChoiceCandidate(raw, kind){
    if(raw == null) return null;
    if(typeof raw === 'string'){
      var only = String(raw).trim();
      if(!only) return null;
      if(kind === 'photo') return { id: only, url: only, label: '' };
      return { id: only, text: only, label: '' };
    }
    if(typeof raw !== 'object') return null;
    var id = String(raw.id || raw.key || '').trim();
    var label = String(raw.label || raw.title || '').trim();
    if(kind === 'photo'){
      var url = String(raw.url || raw.src || raw.dataUrl || raw.imageUrl || '').trim();
      if(!url && !id) return null;
      if(!id) id = url;
      if(!url) return null;
      return { id: id, url: url, label: label, fileName: String(raw.fileName || '').trim() };
    }
    var text = String(raw.text || raw.value || raw.body || label || '').trim();
    if(!text) return null;
    if(!id) id = text;
    return { id: id, text: text, label: label };
  }
  function plannerNormalizeDirectorChoiceItem(raw){
    if(!raw || typeof raw !== 'object') return null;
    var id = String(raw.id || raw.key || '').trim();
    if(!id) return null;
    var kind = plannerDirectorChoiceKind_(raw.kind || raw.type);
    var candidates = Array.isArray(raw.candidates) ? raw.candidates.map(function(c){
      return plannerNormalizeDirectorChoiceCandidate(c, kind);
    }).filter(Boolean).slice(0, 12) : [];
    return {
      id: id,
      kind: kind,
      label: String(raw.label || raw.title || id).trim() || id,
      target: String(raw.target || raw.path || '').trim(),
      candidates: candidates,
      allowCustom: kind === 'text' ? raw.allowCustom !== false : false,
      selectedId: String(raw.selectedId || '').trim(),
      selectedUrl: String(raw.selectedUrl || raw.selectedSrc || '').trim(),
      selectedText: String(raw.selectedText || raw.selectedValue || '').trim(),
      selectedFileName: String(raw.selectedFileName || raw.fileName || '').trim(),
      appliedKey: String(raw.appliedKey || '').trim()
    };
  }
  function plannerDirectorChoiceItemDone(item){
    item = item || {};
    if(item.kind === 'photo') return !!(String(item.selectedId || '').trim() || String(item.selectedUrl || '').trim());
    return !!String(item.selectedText || '').trim();
  }
  function plannerNormalizeDirectorChoices(raw){
    if(!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var items = Array.isArray(raw.items) ? raw.items.map(plannerNormalizeDirectorChoiceItem).filter(Boolean) : [];
    if(!items.length) return null;
    var status = String(raw.status || '').trim();
    if(status !== 'done' && status !== 'pending'){
      status = items.every(plannerDirectorChoiceItemDone) ? 'done' : 'pending';
    }
    return {
      status: status,
      requestedAt: String(raw.requestedAt || '').trim(),
      completedAt: String(raw.completedAt || '').trim(),
      notifiedAt: String(raw.notifiedAt || '').trim(),
      items: items
    };
  }
  function plannerDirectorChoicesPending(raw){
    var bag = plannerNormalizeDirectorChoices(raw);
    if(!bag) return false;
    if(bag.status === 'done') return false;
    return true;
  }
  function plannerDirectorChoicesAllSelected(raw){
    var bag = plannerNormalizeDirectorChoices(raw);
    if(!bag) return false;
    return bag.items.every(plannerDirectorChoiceItemDone);
  }
  var DIRECTOR_CHOICE_ROOTS_ = { images: 1, insta: 1, blog: 1, threads: 1, thread: 1, news: 1, community: 1 };
  var DIRECTOR_CHOICE_REPLACE_ = {
    'insta.hook': 1,
    'blog.title': 1,
    'blog.observeSentence': 1,
    'images.thumbMakerState.fields.hero': 1,
    'thumb-copy': 1
  };
  var DIRECTOR_CHOICE_APPEND_ = {
    'blog.explanation': 1,
    'blog.draft': 1,
    'blog.problem': 1,
    'blog.selfCare': 1,
    'blog.hook': 1,
    'insta.caption': 1,
    'threads.body': 1,
    'threads.comment': 1,
    'threads.text': 1
  };
  function plannerChoicePhotoSlot_(item){
    var target = String(item && item.target || '').trim().toLowerCase();
    if(!target) return '';
    if(target === 'thumb' || target === 'thumbnail' || target === 'images.selectedthumb' || target === 'selectedthumb') return 'thumb';
    if(target === 'body' || target === 'images.selectedbody' || target === 'selectedbody') return 'body';
    return '';
  }
  function plannerChoicePhotoRecord_(item, url){
    return {
      url: url,
      fileName: String(item && (item.selectedFileName || item.fileName) || '').trim(),
      selectedId: String(item && item.selectedId || '').trim()
    };
  }
  function plannerEnsureObject_(parent, key){
    if(!parent[key] || typeof parent[key] !== 'object' || Array.isArray(parent[key])) parent[key] = {};
    return parent[key];
  }
  function plannerApplyThumbCopyChoice_(content, value){
    var images = plannerEnsureObject_(content, 'images');
    images.selectedThumbCopy = value;
    // 완성 JPEG만 있고 편집 상태가 없는 카드에는 가짜 thumbMakerState를 만들지 않는다.
    // 빈 상태를 만들면 카드를 열 때 기본 문구로 복원되고, 검토 완료가 완성본을 덮어쓸 수 있다.
    var state = images.thumbMakerState;
    if(!state || typeof state !== 'object' || Array.isArray(state)) return;
    if(state.v == null) state.v = 1;
    var fields = plannerEnsureObject_(state, 'fields');
    fields.hero = value;
  }
  function plannerAppendChoiceText_(prev, text){
    var cur = String(prev || '');
    var add = String(text || '').trim();
    if(!add) return cur;
    if(cur.indexOf(add) >= 0) return cur;
    if(!cur.trim()) return add;
    return cur.replace(/\s+$/, '') + '\n\n' + add;
  }
  function plannerWriteChoicePath_(content, target, value, mode){
    var parts = String(target || '').split('.').filter(Boolean);
    if(parts.length < 2 || !DIRECTOR_CHOICE_ROOTS_[parts[0]]) return false;
    var cur = content;
    for(var i = 0; i < parts.length - 1; i++){
      cur = plannerEnsureObject_(cur, parts[i]);
    }
    var leaf = parts[parts.length - 1];
    if(mode === 'append') cur[leaf] = plannerAppendChoiceText_(cur[leaf], value);
    else cur[leaf] = value;
    return true;
  }
  function plannerApplyDirectorChoiceToContent(content, item){
    if(!content || typeof content !== 'object' || !item) return content;
    var target = String(item.target || '').trim();
    var value = item.kind === 'photo' ? String(item.selectedUrl || '').trim() : String(item.selectedText || '').trim();
    if(!value) return content;
    if(item.kind === 'photo'){
      var slot = plannerChoicePhotoSlot_(item);
      var images = plannerEnsureObject_(content, 'images');
      if(slot === 'thumb') images.selectedThumb = plannerChoicePhotoRecord_(item, value);
      else if(slot === 'body') images.selectedBody = plannerChoicePhotoRecord_(item, value);
    } else if(target === 'blog.observeSentence' || (!target && /observe|관찰/.test(String(item.id || '') + String(item.label || '')))){
      plannerWriteChoicePath_(content, 'blog.observeSentence', value, 'replace');
    } else if(target === 'thumb-copy' || target === 'images.thumbMakerState.fields.hero' || target === 'images.thumbMakerSaved.fields.hero'){
      plannerApplyThumbCopyChoice_(content, value);
    } else if(DIRECTOR_CHOICE_APPEND_[target] || (target.indexOf('news.') === 0 && /\.body$/.test(target))){
      plannerWriteChoicePath_(content, target, value, 'append');
      if(target === 'blog.explanation' || target === 'blog.draft'){
        plannerWriteChoicePath_(content, 'blog.observeSentence', value, 'replace');
      }
    } else if(DIRECTOR_CHOICE_REPLACE_[target]){
      plannerWriteChoicePath_(content, target, value, 'replace');
    } else if(target){
      if(!content.directorChoiceNotes || typeof content.directorChoiceNotes !== 'object') content.directorChoiceNotes = {};
      content.directorChoiceNotes[item.id] = value;
    }
    if(!content.directorChoiceResults || typeof content.directorChoiceResults !== 'object') content.directorChoiceResults = {};
    content.directorChoiceResults[item.id] = {
      kind: item.kind,
      target: target,
      selectedId: item.selectedId || '',
      value: value
    };
    return content;
  }
  // 검수이 검수 완료. true·검수 완료·done 만 완료. 없는 값은 완료가 아니다.
  function plannerNormalizeInspectDone(value){
    if(value === true || value === 1) return true;
    if(value === false || value === 0 || value == null || value === '') return false;
    var s = String(value).replace(/\s+/g, '').toLowerCase();
    if(s === 'true' || s === 'done' || s === 'yes' || s === '검수완료' || s === '완료') return true;
    return false;
  }
  // 더 최근 쪽에 칸이 있으면 그 값. 최근 쪽에 칸이 없으면 다른 쪽을 지워 없애지 않는다.
  // 둘 다 없으면 undefined. 카드에 칸을 새로 만들지 않는다.
  function plannerMergeInspectDone(localValue, serverValue, localHas, serverHas, preferLocal){
    if(preferLocal && localHas) return plannerNormalizeInspectDone(localValue);
    if(!preferLocal && serverHas) return plannerNormalizeInspectDone(serverValue);
    if(localHas) return plannerNormalizeInspectDone(localValue);
    if(serverHas) return plannerNormalizeInspectDone(serverValue);
    return undefined;
  }
  // 카드에 썸네일 또는 릴스 커버가 있는지. 릴스 파일 이름만으로는 커버가 아니다.
  function plannerHasReviewVisual(card){
    card = card || {};
    if(card.hasVisual === true) return true;
    var images = card.images;
    if((!images || typeof images !== 'object') && card.content && card.content.images) images = card.content.images;
    images = images || {};
    var saved = images.thumbMakerSaved;
    if(saved && typeof saved === 'object' && (saved.dataUrl || saved.fileName)) return true;
    var daily = images.dailyPhotos;
    if(Array.isArray(daily) && daily.some(function(p){ return !!(p && (p.dataUrl || p.fileName)); })) return true;
    var ig = card.insta;
    if((!ig || typeof ig !== 'object') && card.content && card.content.insta) ig = card.content.insta;
    ig = ig || {};
    if(String(ig.reelCoverFilename || '').trim()) return true;
    if(String(ig.coverFilename || '').trim()) return true;
    return false;
  }
  // 준규 검토 준비: 썸네일·릴스 커버가 있고 검수 완료가 켜져 있다.
  function plannerReviewReady(card){
    return !!(plannerHasReviewVisual(card) && plannerNormalizeInspectDone(card && card.inspectDone));
  }

  var PLANNER_THUMB_PROGRAM_COLORS = {
    0: '#3574D7',
    1: '#129F74',
    2: '#E1671F',
    3: '#1D3E99',
    4: '#C81F47',
    5: '#0F6D67',
    6: '#3D8B6A',
    7: '#34D399'
  };
  function plannerThumbNormHex(hex){
    var s = String(hex || '').trim();
    if(/^#[0-9a-fA-F]{3}$/.test(s)){
      s = '#' + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2) + s.charAt(3) + s.charAt(3);
    }
    if(/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
    return '';
  }
  var PLANNER_THUMB_PANEL_TOLERANCE = 22;
  function plannerThumbHexToRgb(hex){
    var h = plannerThumbNormHex(hex);
    if(!h) return null;
    return {
      r: parseInt(h.slice(1, 3), 16),
      g: parseInt(h.slice(3, 5), 16),
      b: parseInt(h.slice(5, 7), 16)
    };
  }
  function plannerThumbRgbDist(a, b){
    if(!a || !b) return 999;
    var dr = a.r - b.r, dg = a.g - b.g, db = a.b - b.b;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }
  function plannerThumbColorsClose(a, b, tolerance){
    var ra = typeof a === 'string' ? plannerThumbHexToRgb(a) : a;
    var rb = typeof b === 'string' ? plannerThumbHexToRgb(b) : b;
    var tol = tolerance == null ? PLANNER_THUMB_PANEL_TOLERANCE : Number(tolerance);
    return plannerThumbRgbDist(ra, rb) <= tol;
  }
  function plannerThumbRgbHue(rgb){
    if(!rgb) return 0;
    var r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var d = max - min;
    if(d < 0.0001) return 0;
    var h = 0;
    if(max === r) h = ((g - b) / d) % 6;
    else if(max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if(h < 0) h += 360;
    return h;
  }
  function plannerThumbSameFamilyDark(sampleRgb, wantHex){
    var want = plannerThumbHexToRgb(wantHex);
    if(!sampleRgb || !want) return false;
    var hueDelta = Math.abs(plannerThumbRgbHue(sampleRgb) - plannerThumbRgbHue(want));
    if(hueDelta > 180) hueDelta = 360 - hueDelta;
    var sampleL = (sampleRgb.r + sampleRgb.g + sampleRgb.b) / 3;
    var wantL = (want.r + want.g + want.b) / 3;
    return hueDelta <= 28 && sampleL + 18 < wantL;
  }
  function plannerThumbAnalyzePanelBand(pixels, width, height, wantHex){
    width = Number(width) || 0;
    height = Number(height) || 0;
    if(!pixels || width < 8 || height < 8) return { known: false };
    var want = plannerThumbHexToRgb(wantHex);
    var y0 = Math.floor(height * 0.72);
    var solidRows = 0;
    var gradRows = 0;
    var darkFamilyRows = 0;
    var sampleCount = 0;
    var closeCount = 0;
    var sumR = 0, sumG = 0, sumB = 0;
    for(var y = y0; y < height; y += Math.max(1, Math.floor(height / 90))){
      var rowClose = 0;
      var rowN = 0;
      var rowR = 0, rowG = 0, rowB = 0;
      var minL = 999, maxL = 0;
      for(var x = Math.floor(width * 0.08); x < Math.floor(width * 0.92); x += Math.max(1, Math.floor(width / 36))){
        var i = (y * width + x) * 4;
        var rgb = { r: pixels[i], g: pixels[i + 1], b: pixels[i + 2] };
        var lum = (rgb.r + rgb.g + rgb.b) / 3;
        if(lum < minL) minL = lum;
        if(lum > maxL) maxL = lum;
        rowR += rgb.r; rowG += rgb.g; rowB += rgb.b; rowN++;
        sampleCount++;
        sumR += rgb.r; sumG += rgb.g; sumB += rgb.b;
        if(want && plannerThumbColorsClose(rgb, want)){
          rowClose++;
          closeCount++;
        }
      }
      if(!rowN) continue;
      var rowRgb = { r: rowR / rowN, g: rowG / rowN, b: rowB / rowN };
      var uniform = (maxL - minL) <= 28;
      if(uniform && want && plannerThumbColorsClose(rowRgb, want)) solidRows++;
      else if((maxL - minL) > 28) gradRows++;
      if(want && plannerThumbSameFamilyDark(rowRgb, wantHex)) darkFamilyRows++;
    }
    var avg = sampleCount ? { r: sumR / sampleCount, g: sumG / sampleCount, b: sumB / sampleCount } : null;
    var closeRatio = sampleCount ? closeCount / sampleCount : 0;
    var solid = solidRows >= 4 && closeRatio >= 0.42;
    var gradientOnly = !solid && (gradRows >= 3 || darkFamilyRows >= 3 || (avg && want && plannerThumbSameFamilyDark(avg, wantHex)));
    return {
      known: true,
      solid: solid,
      gradientOnly: gradientOnly,
      closeRatio: closeRatio,
      color: avg ? ('#' + [avg.r, avg.g, avg.b].map(function(n){
        var h = Math.max(0, Math.min(255, Math.round(n))).toString(16);
        return h.length < 2 ? '0' + h : h;
      }).join('')).toUpperCase() : ''
    };
  }
  function plannerThumbProgramCat(card){
    card = card || {};
    var program = parseInt(card.programCatId, 10);
    if(program >= 0 && program <= 5) return program;
    var cat = parseInt(card.catId, 10);
    if(!isNaN(cat) && Object.prototype.hasOwnProperty.call(PLANNER_THUMB_PROGRAM_COLORS, cat)) return cat;
    return null;
  }
  function plannerThumbProgramColor(card){
    var cat = plannerThumbProgramCat(card);
    return cat == null ? '' : PLANNER_THUMB_PROGRAM_COLORS[cat];
  }
  function plannerThumbHolidayGreetingExempt(card){
    card = card || {};
    var cat = parseInt(card.catId, 10);
    var program = parseInt(card.programCatId, 10);
    var personal = cat === 6 || program === 6 || /미카닥/.test(String(card.program || card.programName || ''));
    if(!personal) return false;
    var blob = [card.topic, card.angle, card.sourceNote, card.writingBrief, card.rationale, card.cardTitle].join(' ');
    return /기념일\s*인사/.test(blob);
  }
  function plannerThumbImagesOf(content){
    if(content && content.images && typeof content.images === 'object') return content.images;
    if(content && content.content && content.content.images) return content.content.images;
    return {};
  }
  function plannerThumbSavedRecord(content){
    var images = plannerThumbImagesOf(content);
    var saved = images.thumbMakerSaved;
    if(saved && typeof saved === 'object' && (saved.dataUrl || saved.fileName)) return saved;
    var daily = images.dailyPhotos;
    if(Array.isArray(daily)){
      for(var i = 0; i < daily.length; i++){
        if(daily[i] && (daily[i].dataUrl || daily[i].fileName)) return daily[i];
      }
    }
    return null;
  }
  function plannerThumbHasReelCover(content){
    var ig = (content && content.insta) || (content && content.content && content.content.insta) || {};
    return !!(String(ig.reelCoverFilename || '').trim() || String(ig.coverFilename || '').trim());
  }
  function plannerThumbMainText(content){
    var images = plannerThumbImagesOf(content);
    var saved = images.thumbMakerSaved;
    if(saved && String(saved.mainText || '').trim()) return String(saved.mainText).trim();
    if(saved && saved.fields && String(saved.fields.hero || '').trim()) return String(saved.fields.hero).trim();
    var st = images.thumbMakerState;
    if(st && String(st.mainText || '').trim()) return String(st.mainText).trim();
    if(st && st.fields && String(st.fields.hero || '').trim()) return String(st.fields.hero).trim();
    if(String(images.selectedThumbCopy || '').trim()) return String(images.selectedThumbCopy).trim();
    return '';
  }
  function plannerThumbPanelColorInfo(content){
    var images = plannerThumbImagesOf(content);
    var saved = images.thumbMakerSaved || {};
    var st = images.thumbMakerState || {};
    var color = plannerThumbNormHex(saved.panelColor || st.panelColor);
    var override = saved.panelColorOverride === true || st.panelColorOverride === true;
    var style = String(saved.panelStyle || st.panelStyle || '').trim();
    var solid = saved.panelSolid === true || st.panelSolid === true || style === 'solid';
    var gradient = saved.panelSolid === false || st.panelSolid === false || style === 'gradient';
    if(color || solid || gradient){
      return { known: true, color: color, override: override, solid: solid, gradient: gradient, style: style };
    }
    var catHint = saved.programCatId != null ? saved.programCatId : (st.programCatId != null ? st.programCatId : (st.catId != null ? st.catId : saved.catId));
    if(catHint != null && catHint !== ''){
      var inferred = plannerThumbProgramColor({ catId: catHint, programCatId: catHint });
      if(inferred) return { known: true, color: plannerThumbNormHex(inferred), override: false, inferred: true, solid: false, gradient: false };
    }
    return { known: false, color: '', override: false, solid: false, gradient: false };
  }
  function plannerInspectThumbPrecheck(input){
    input = input || {};
    var draft = input.draft || input;
    var content = input.content || draft.content || {};
    var card = {
      catId: input.catId != null ? input.catId : draft.catId,
      programCatId: draft.programCatId,
      program: draft.program || draft.programName || '',
      topic: draft.topic || draft.cardTitle || '',
      angle: draft.angle || '',
      sourceNote: draft.sourceNote || '',
      writingBrief: draft.writingBrief || '',
      rationale: draft.rationale || '',
      cardTitle: draft.cardTitle || ''
    };
    var reasons = [];
    var exempt = plannerThumbHolidayGreetingExempt(card);
    var saved = plannerThumbSavedRecord(content);
    var hasCover = plannerThumbHasReelCover(content);
    if(!saved && !hasCover){
      reasons.push({
        code: 'thumb-missing',
        short: '썸네일 없음',
        msg: '저장된 썸네일이 없습니다. 썸네일 만들기에서 저장한 뒤 검수 마침을 눌러 주세요.'
      });
    }
    if(saved && !exempt){
      if(!plannerThumbMainText(content)){
        reasons.push({
          code: 'thumb-main',
          short: '메인 문구 없음',
          msg: '썸네일에 메인 문구가 없습니다. 일상·회원 변화 글도 메인 문구가 필요합니다.'
        });
      }
    }
    return { ok: reasons.length === 0, reasons: reasons, exempt: exempt };
  }
  function plannerInspectThumbPrecheckMessage(result){
    result = result || {};
    var reasons = Array.isArray(result.reasons) ? result.reasons : [];
    if(!reasons.length) return '';
    return reasons.map(function(row){ return row.msg; }).join(' ');
  }
  function plannerBodyEditedAfterInspect(draft){
    if(!draft || !plannerNormalizeInspectDone(draft.inspectDone)) return false;
    return !!String(draft.bodyEditedAfterInspectAt || '').trim();
  }
  function plannerBodyEditedAfterInspectLabel(iso){
    var ms = Date.parse(iso || '');
    if(isNaN(ms)) return '';
    var d = new Date(ms);
    var hh = d.getHours();
    var mm = d.getMinutes();
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }
  // 검토 완료로 처음 바뀐 한 번만 발행 알림을 보낸다. 예약 완료·같은 상태 재클릭은 보내지 않는다.
  function plannerReviewNotifyPlan(prevStatus, nextStatus){
    var prev = plannerNormalizeReviewStatus(prevStatus);
    var next = plannerNormalizeReviewStatus(nextStatus);
    return { notify: next === 'reviewed' && prev !== 'reviewed' };
  }

  var PUBLISH_BODY_FIELDS = {
    blog: ['title', 'problem', 'selfCare', 'explanation', 'hook', 'draft', 'cta', 'outlineText', 'outline', 'closing', 'references', 'hashtags'],
    insta: ['hook', 'caption', 'hashtags'],
    threads: ['body', 'comment', 'text'],
    thread: ['topicTitle', 'summary'],
    community: ['title', 'problem', 'selfCare', 'explanation', 'empathy', 'empathyLead']
  };
  function plannerPublishBodyPick(obj, keys){
    var out = {};
    if(!obj || typeof obj !== 'object') return out;
    keys.forEach(function(k){
      if(!Object.prototype.hasOwnProperty.call(obj, k)) return;
      var v = obj[k];
      if(v == null || v === '') return;
      out[k] = v;
    });
    return out;
  }
  // 캡션·블로그·스레드·소식 같은 게시 본문만. 메모·예약·썸네일·이미지 칸은 넣지 않는다.
  function plannerPublishBodySnapshot(content){
    content = content || {};
    var newsIn = (content.news && typeof content.news === 'object') ? content.news : {};
    var news = {};
    ['naver', 'kakao', 'karrot'].forEach(function(ch){
      news[ch] = plannerPublishBodyPick(newsIn[ch], ['title', 'body', 'cta']);
    });
    return {
      blog: plannerPublishBodyPick(content.blog, PUBLISH_BODY_FIELDS.blog),
      insta: plannerPublishBodyPick(content.insta, PUBLISH_BODY_FIELDS.insta),
      threads: plannerPublishBodyPick(content.threads, PUBLISH_BODY_FIELDS.threads),
      thread: plannerPublishBodyPick(content.thread, PUBLISH_BODY_FIELDS.thread),
      community: plannerPublishBodyPick(content.community, PUBLISH_BODY_FIELDS.community),
      news: news
    };
  }
  function plannerPublishBodyRawChanged(before, after){
    if(!before) return false;
    try {
      return JSON.stringify(plannerPublishBodySnapshot(before)) !== JSON.stringify(plannerPublishBodySnapshot(after));
    } catch(eRaw){
      return false;
    }
  }
  function plannerNormPublishNewlines(text){
    return String(text == null ? '' : text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }
  function plannerStripPublishIndents(text){
    var t = plannerNormPublishNewlines(text);
    if(!t.trim()) return '';
    return t.split(/\n\s*\n/).map(function(para){
      var lines = String(para || '').split('\n');
      var first = lines[0] || '';
      var trimmed = first.replace(/^[ \t\u00A0\u3000]+/, '');
      if(!trimmed) return para;
      if(/^👉/.test(trimmed)){
        lines[0] = trimmed;
        return lines.join('\n');
      }
      if(/^(?:[-•*]|\d+[.)])\s/.test(trimmed)) return para;
      if(/^#/.test(trimmed)) return para;
      lines[0] = trimmed;
      return lines.join('\n');
    }).join('\n\n');
  }
  function plannerSplitPublishSentences(text){
    var t = String(text || '').trim();
    if(!t) return [];
    var parts = [];
    var buf = '';
    for(var i = 0; i < t.length; i++){
      var ch = t.charAt(i);
      buf += ch;
      var end = /[.!?。？！]/.test(ch);
      var next = t.charAt(i + 1);
      if(end && (!next || /\s/.test(next))){
        var s = buf.trim();
        if(s) parts.push(s);
        buf = '';
        while(i + 1 < t.length && /\s/.test(t.charAt(i + 1))) i++;
      }
    }
    var rest = buf.trim();
    if(rest) parts.push(rest);
    return parts.length ? parts : [t];
  }
  // 시트에 보여줄 때와 같은 줄바꿈. 한 줄로 이어진 글만 문장 사이에 빈 줄을 넣고, 이미 나뉜 글은 빈 줄 수만 맞춘다.
  function plannerPublishProse(text){
    var t = plannerNormPublishNewlines(text);
    if(!t) return '';
    if(t.indexOf('\n') >= 0) return plannerStripPublishIndents(t.replace(/\n{3,}/g, '\n\n')).replace(/^[ \t\n]+|[ \t\n]+$/g, '');
    if(/\n[ \t]*\n/.test(t)) return plannerStripPublishIndents(t.replace(/\n{3,}/g, '\n\n')).replace(/^[ \t\n]+|[ \t\n]+$/g, '');
    if(/(^|\n)\s*👉/.test(t)) return plannerStripPublishIndents(t.replace(/\n{3,}/g, '\n\n')).replace(/^[ \t\n]+|[ \t\n]+$/g, '');
    if(/(^|\n)\s*(?:[-•*]|\d+[.)])\s/.test(t)) return plannerStripPublishIndents(t).replace(/^[ \t\n]+|[ \t\n]+$/g, '');
    var sentences = plannerSplitPublishSentences(t.replace(/\n+/g, ' '));
    if(sentences.length < 2) return plannerStripPublishIndents(sentences[0] || t).replace(/^[ \t\n]+|[ \t\n]+$/g, '');
    var groups = [];
    var i = 0;
    while(i < sentences.length){
      var cur = sentences[i];
      var next = sentences[i + 1];
      if(next && String(cur).length < 36){
        groups.push(cur + ' ' + next);
        i += 2;
      } else {
        groups.push(cur);
        i += 1;
      }
    }
    return plannerStripPublishIndents(groups.join('\n\n')).replace(/^[ \t\n]+|[ \t\n]+$/g, '');
  }
  // 인스타 캡션을 화면에 다시 넣을 때 글머리 묶음 사이에 빈 줄이 생긴다. 비교할 때만 같은 모양으로 맞춘다.
  function plannerSpaceCaptionBullets(text){
    var src = plannerNormPublishNewlines(text);
    var bulletRe = /^\s*[•●▪◦]\s*\S/;
    if(!bulletRe.test(src) && !/\n\s*[•●▪◦]\s*\S/.test(src)) return src;
    var out = [];
    var inBundle = false;
    src.split('\n').forEach(function(line){
      var blank = String(line).trim() === '';
      var bullet = !blank && bulletRe.test(line);
      if(blank) inBundle = false;
      else if(bullet){
        if(inBundle && out.length && String(out[out.length - 1]).trim() !== '') out.push('');
        inBundle = true;
      }
      out.push(line);
    });
    return out.join('\n');
  }
  function plannerPublishPlain(text){
    return plannerNormPublishNewlines(text).replace(/^[ \t\n]+|[ \t\n]+$/g, '');
  }
  function plannerPublishLines(text){
    return plannerPublishPlain(text).split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
  }
  var PUBLISH_PROSE_FIELDS = {
    blog: { problem: 1, explanation: 1, hook: 1, draft: 1, cta: 1, closing: 1 },
    insta: { caption: 1 },
    threads: { body: 1, comment: 1, text: 1 },
    thread: { summary: 1 },
    community: { problem: 1, explanation: 1, empathy: 1, empathyLead: 1 },
    news: { body: 1, cta: 1 }
  };
  function plannerCanonicalPublishText(channel, key, value){
    if(typeof value !== 'string') return value;
    if(channel === 'insta' && key === 'caption') return plannerPublishProse(plannerSpaceCaptionBullets(plannerPublishPlain(value)));
    if(PUBLISH_PROSE_FIELDS[channel] && PUBLISH_PROSE_FIELDS[channel][key]) return plannerPublishProse(value);
    return plannerPublishPlain(value);
  }
  function plannerCanonicalStringList(list){
    if(!Array.isArray(list)) return [];
    return list.map(function(item){ return plannerPublishPlain(item); }).filter(Boolean);
  }
  function plannerCanonicalOutlineLines(blog){
    if(!blog) return [];
    if(typeof blog.outlineText === 'string' && plannerPublishPlain(blog.outlineText)){
      return plannerOutlineFromText(plannerNormPublishNewlines(blog.outlineText));
    }
    if(Array.isArray(blog.outline)){
      return blog.outline.map(function(item){
        return String(item == null ? '' : item).replace(/^\s*\d+\s*[.)]\s*/, '').trim();
      }).filter(Boolean);
    }
    return [];
  }
  function plannerCanonicalChannel(channel, obj, keys){
    var picked = plannerPublishBodyPick(obj, keys);
    var out = {};
    keys.forEach(function(key){
      if(!Object.prototype.hasOwnProperty.call(picked, key)) return;
      if(channel === 'blog' && (key === 'outline' || key === 'outlineText')) return;
      var value = picked[key];
      if(typeof value === 'string'){
        value = plannerCanonicalPublishText(channel, key, value);
        if(!value) return;
        out[key] = value;
        return;
      }
      if(Array.isArray(value)){
        var items = plannerCanonicalStringList(value);
        if(!items.length) return;
        out[key] = items;
        return;
      }
      if(value && typeof value === 'object'){
        var nested = plannerCanonicalChannel(channel, value, Object.keys(value));
        if(Object.keys(nested).length) out[key] = nested;
      }
    });
    if(channel === 'blog'){
      var lines = plannerCanonicalOutlineLines(picked);
      if(lines.length) out.outline = lines;
    }
    if(channel === 'threads' && out.text && out.body && plannerPublishLines(out.text).join('\n') === plannerPublishLines(out.body).join('\n')){
      delete out.text;
    }
    if(channel === 'threads' && out.text && !out.body){
      out.body = out.text;
      delete out.text;
    }
    return out;
  }
  function plannerCanonicalPublishBody(content){
    content = content || {};
    var newsIn = (content.news && typeof content.news === 'object') ? content.news : {};
    var news = {};
    ['naver', 'kakao', 'karrot'].forEach(function(ch){
      news[ch] = plannerCanonicalChannel('news', newsIn[ch], ['title', 'body', 'cta']);
    });
    return {
      blog: plannerCanonicalChannel('blog', content.blog, PUBLISH_BODY_FIELDS.blog),
      insta: plannerCanonicalChannel('insta', content.insta, PUBLISH_BODY_FIELDS.insta),
      threads: plannerCanonicalChannel('threads', content.threads, PUBLISH_BODY_FIELDS.threads),
      thread: plannerCanonicalChannel('thread', content.thread, PUBLISH_BODY_FIELDS.thread),
      community: plannerCanonicalChannel('community', content.community, PUBLISH_BODY_FIELDS.community),
      news: news
    };
  }
  function plannerCanonicalPublishJson(content){
    return JSON.stringify(plannerCanonicalPublishBody(content));
  }
  // 글자가 실제로 바뀐 경우만 true. 줄바꿈·앞뒤 공백·필드 순서·캡션 묶음 빈 줄·목차 번호 재입력은 같은 본문이다.
  function plannerPublishBodyChanged(before, after){
    if(!before) return false;
    try {
      return plannerCanonicalPublishJson(before) !== plannerCanonicalPublishJson(after);
    } catch(eBody){
      return false;
    }
  }
  // 검토 완료·예약 완료인 카드(또는 예약이 잡힌 카드)의 게시 본문이 바뀌면 검토로 되돌린다.
  // 이전 본문을 모르거나 같으면 빈 문자열. 예약 기록은 건드리지 않는다.
  function plannerClearReviewOnBodyEdit(prevStatus, beforeContent, afterContent, opts){
    var prev = plannerNormalizeReviewStatus(prevStatus);
    var scheduled = !!(opts && opts.scheduled);
    if(prev === 'review') return '';
    if(prev !== 'reviewed' && prev !== 'scheduled' && !scheduled) return '';
    if(!plannerPublishBodyChanged(beforeContent, afterContent)) return '';
    return 'review';
  }
  // 카드 상세 하단에 검토 완료 버튼을 둘지. 최종 검토·재검수 필요이거나, 검토 완료·예약 완료 카드를 고치는 중이면 보인다.
  // 준비 중·검토 요청에는 두지 않는다. 준비 중은 검수 마침 뒤에만 최종 검토가 된다.
  // 발행된 카드는 두지 않는다. 예약 완료 버튼은 어디에도 두지 않는다(발행이가 정한다).
  // 예약 완료 카드는 고치지 않아도 준규 님이 검토 완료를 다시 눌러 재확인할 수 있다(저장값이 이미 검토 완료면 제외).
  // 재확인이 필요한 예약 카드는 plannerResolveReviewState가 rereview를 돌려 주므로 첫 줄에서 버튼이 보인다.
  // 예약 진행 중(reviewed)은 고치지 않았으면 버튼이 없고, 고치는 중에만 다시 최종 검토 완료를 받는다.
  function plannerFooterShowsReview(stateName, dirty, storedStatus){
    if(stateName === 'choice' || stateName === 'prep') return false;
    if(stateName === 'review' || stateName === 'rereview') return true;
    if(dirty && (stateName === 'reviewed' || stateName === 'scheduled')) return true;
    if(stateName === 'scheduled' && plannerNormalizeReviewStatus(storedStatus) !== 'reviewed') return true;
    return false;
  }
  function plannerFooterShowsChoiceComplete(stateName){
    return stateName === 'choice';
  }
  function plannerFooterShowsPrepWait(stateName){
    return stateName === 'prep';
  }
  function plannerListShowsReviewAction(stateName){
    return stateName === 'review' || stateName === 'rereview';
  }
  // 하단·자세히 버튼 문구. 예약 뒤 본문이 바뀐 카드(저장값 review)는 '검수 완료'.
  // 예약만 되고 재확인 전인 카드는 '검수 완료 (재확인)'. 저장값은 바꾸지 않는다.
  function plannerReviewActionLabel(stateName, dirty, storedStatus){
    var stored = plannerNormalizeReviewStatus(storedStatus);
    if(!dirty && (stateName === 'scheduled' || stateName === 'rereview') && stored !== 'reviewed' && stored !== 'review'){
      return '최종 검토 완료 (재확인)';
    }
    return '최종 검토 완료';
  }
  // 목록에서 검수 완료를 누를 때 확인창. 날짜는 12/21처럼 월/일. 제목이 없으면 자리만 남긴다.
  function plannerReviewConfirmDateLabel(ms){
    var n = Number(ms);
    if(!n) return '';
    var d = new Date(n);
    if(isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function plannerReviewConfirmMessage(dateLabel, title){
    var when = String(dateLabel || '').trim();
    var name = String(title || '').replace(/\s+/g, ' ').trim() || '제목 없는 글';
    var head = (when ? when + ' ' : '') + '「' + name + '」';
    return head + ' 카드를 최종 검토 완료로 바꿀까요? 완료하면 바로 예약이 진행됩니다.';
  }
  // 저장값 검토 상태를 고른다. 카드 행과 override가 '검토 ↔ 검토 완료·예약 완료'로 갈리면 더 최근에 쓴 쪽을 따른다.
  // (카드 행만 review로 풀렸는데 override가 옛 reviewed로 남아 재검토 필요가 안 보이던 경우)
  // 카드 행이 검토 완료·예약 완료인데 override에 옛 review가 남아 있으면, override 시각이 더 최신으로
  // 보여도 카드 행이 같거나 더 최근이면 카드 행을 따른다. 검수 완료가 override 시각을 못 올린 경우를 막는다.
  // 그 밖에는 더 진행된 값을 남긴다.
  function plannerPickStoredReviewStatus(draftStatus, draftMs, overrideStatus, overrideMs){
    var d = plannerNormalizeReviewStatus(draftStatus);
    var o = plannerNormalizeReviewStatus(overrideStatus);
    if(d && o && d !== o && (d === 'review' || o === 'review')){
      var dm = Number(draftMs) || 0, om = Number(overrideMs) || 0;
      if(d !== 'review' && o === 'review' && dm && (!om || dm >= om)) return d;
      if(dm && om && dm !== om) return dm > om ? d : o;
    }
    return plannerPreferReviewStatus(d, o);
  }
  // 2주 띠 표시용. 저장값은 바꾸지 않는다.
  // 준규 검토(검토)인데 썸네일·릴스 커버와 검수 완료가 없으면 준비 중.
  // 검토 완료·예약 완료·재검토 필요는 이 기준으로 바꾸지 않는다.
  function plannerStripReviewState(card){
    card = card || {};
    if(card.deleted || card.done) return '';
    var state = plannerResolveReviewState(card);
    if(state === 'published') return '';
    if(state === 'review' && !plannerReviewReady(card)) state = 'prep';
    if((state === 'review' || state === 'prep' || state === '') && plannerDirectorChoicesPending(card.directorChoices)) return 'choice';
    if(plannerReviewStateVisible(state)) return state;
    if(card.planned && !card.scheduled && !card.published){
      if(plannerDirectorChoicesPending(card.directorChoices)) return 'choice';
      return plannerReviewReady(card) ? 'review' : 'prep';
    }
    return '';
  }

  // 서버·이 기기에서 받은 카드 행을 목록 카드에 옮길 때, 사용자가 카드 정보에서 정한 값을 빠뜨리지 않는다.
  function plannerKeepDraftCardMeta(target, incoming){
    if(!target || !incoming) return target;
    if(/^\d{4}-\d{2}-\d{2}$/.test(String(incoming.dateOverride || ''))) target.dateOverride = String(incoming.dateOverride);
    else delete target.dateOverride;
    if(incoming.topicLocked) target.topicLocked = true;
    else delete target.topicLocked;
    if(Object.prototype.hasOwnProperty.call(incoming, 'reviewStatus')){
      var status = plannerNormalizeReviewStatus(incoming.reviewStatus);
      if(status) target.reviewStatus = status;
      else delete target.reviewStatus;
    }
    if(Object.prototype.hasOwnProperty.call(incoming, 'inspectDone')){
      target.inspectDone = plannerNormalizeInspectDone(incoming.inspectDone);
    }
    if(Object.prototype.hasOwnProperty.call(incoming, 'inspectDoneAt')){
      if(incoming.inspectDoneAt) target.inspectDoneAt = String(incoming.inspectDoneAt);
      else delete target.inspectDoneAt;
    }
    if(Object.prototype.hasOwnProperty.call(incoming, 'bodyEditedAfterInspectAt')){
      if(incoming.bodyEditedAfterInspectAt) target.bodyEditedAfterInspectAt = String(incoming.bodyEditedAfterInspectAt);
      else delete target.bodyEditedAfterInspectAt;
    }
    // 에디터 서식 확인은 검수 상태(review/reviewed/scheduled)와 따로 둔다.
    if(Object.prototype.hasOwnProperty.call(incoming, 'editorFormatChecked')){
      target.editorFormatChecked = incoming.editorFormatChecked === true;
    }
    if(Object.prototype.hasOwnProperty.call(incoming, 'directorChoices')){
      var choices = plannerNormalizeDirectorChoices(incoming.directorChoices);
      if(choices) target.directorChoices = choices;
      else delete target.directorChoices;
    }
    return target;
  }

  // 블로그·커뮤니티 제목이 자동으로 바뀔 때(생성·다듬기·저장) 카드 제목도 따라 바꿀지.
  // 카드 정보에서 직접 정한 제목은 자동으로 바꾸지 않는다.
  function plannerAutoTitleMayRenameCard(draft, nextTitle){
    var next = String(nextTitle || '').trim();
    if(!draft || !next) return false;
    if(draft.topicLocked && String(draft.topic || '').trim()) return false;
    return true;
  }

  function plannerNoteDraftActivity(draft, iso){
    var next = {};
    Object.keys(draft || {}).forEach(function(key){ next[key] = draft[key]; });
    next.activityAt = iso;
    next.updatedAt = iso;
    return next;
  }

  function plannerDraftActivityDay(iso){
    var ms = plannerParseDateMs(iso);
    if(isNaN(ms)) return '';
    var d = new Date(ms);
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  // 이미 한 장을 줄이는 중이면 null. 아니면 대기열의 첫 장만.
  function plannerNextBlobCompress(queue, active){
    if(active) return null;
    var list = queue || [];
    for(var i = 0; i < list.length; i++){
      if(list[i]) return list[i];
    }
    return null;
  }

  // 서버가 수락한 키만 「보낸 것」으로 친다. 충돌로 돌아온 키는 사용자가 고르기 전까지 대기열에 남긴다.
  function plannerAcceptedSentByKey(sentMutations, accepted){
    var ack = {};
    (accepted || []).forEach(function(item){
      if(item && item.mutationId) ack[String(item.mutationId)] = true;
    });
    var sentByKey = {};
    (sentMutations || []).forEach(function(item){
      if(!item || !item.key || !item.mutationId || !ack[String(item.mutationId)]) return;
      var key = String(item.key);
      var version = parseInt(item.version, 10) || 1;
      var prev = sentByKey[key];
      if(!prev || version >= prev.version) sentByKey[key] = { version: version };
    });
    return sentByKey;
  }

  function plannerTopicSlot(step){
    if(step == null) return null;
    var text = String(step).trim();
    if(!text) return null;
    var slashed = text.match(/^(\d+)\s*\/\s*(\d+)/);
    if(slashed){
      var n = parseInt(slashed[1], 10);
      return n >= 1 ? n : null;
    }
    if(!/^\d+$/.test(text)) return null;
    var plain = parseInt(text, 10);
    return plain >= 1 ? plain : null;
  }

  // mode 'activity'일 때만 최근 활동이 먼저. 기본은 사용자가 둔 슬롯, 그다음 목록 순서.
  function plannerCompareTopicOrder(a, b, mode){
    a = a || {};
    b = b || {};
    if(mode === 'activity'){
      var ta = parseInt(a.activityMs, 10) || 0;
      var tb = parseInt(b.activityMs, 10) || 0;
      if(ta !== tb) return tb - ta;
    }
    var sa = a.slot == null ? 1000000000 : a.slot;
    var sb = b.slot == null ? 1000000000 : b.slot;
    if(sa !== sb) return sa - sb;
    var ia = parseInt(a.index, 10);
    var ib = parseInt(b.index, 10);
    if(isNaN(ia)) ia = 0;
    if(isNaN(ib)) ib = 0;
    return ia - ib;
  }

  function plannerQuotaTrimPlan(input){
    input = input || {};
    var queued = {};
    var kept = [];
    (input.outbox || []).forEach(function(op){
      if(!op || !op.key) return;
      queued[String(op.key)] = true;
      kept.push(op);
    });
    var trimGeneratedIds = [];
    (input.generatedIds || []).forEach(function(id){
      id = String(id || '');
      if(!id) return;
      if(queued['generated:' + id] || queued['published:' + id] || queued['draft:' + id]) return;
      trimGeneratedIds.push(id);
    });
    return {
      keepOutbox: true,
      outbox: kept,
      trimGeneratedIds: trimGeneratedIds,
      trimImages: true,
      clearCaches: true
    };
  }

  function plannerDataUrlOverLimit(url, maxChars){
    url = String(url || '');
    if(url.indexOf('data:image') !== 0 && url.indexOf('data:video') !== 0) return false;
    return url.length > (parseInt(maxChars, 10) || PLANNER_QUOTA_IMAGE_CHARS);
  }

  function plannerNormalizePromptText(value){
    if(value == null) return '';
    if(typeof value !== 'string'){
      try { value = JSON.stringify(value); } catch(eJson){ value = String(value); }
    }
    return String(value).replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
  }
  function plannerDuplicateTextSize_(content){
    try { return JSON.stringify(content || '').length; } catch(eSize){ return 0; }
  }
  function plannerCanonicalDuplicateContent_(value){
    if(value == null) return null;
    if(typeof value === 'string') return value.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/^[ \t\u00A0\n]+|[ \t\u00A0\n]+$/g, '');
    if(Array.isArray(value)) return value.map(plannerCanonicalDuplicateContent_);
    if(typeof value === 'object'){
      var out = {};
      Object.keys(value).sort().forEach(function(k){
        out[k] = plannerCanonicalDuplicateContent_(value[k]);
      });
      return out;
    }
    return value;
  }
  function plannerContentIsEmpty_(content){
    if(content == null) return true;
    var blank = true;
    function walk(v){
      if(!blank || v == null || v === false) return;
      if(typeof v === 'string'){
        if(v.trim()) blank = false;
        return;
      }
      if(Array.isArray(v)){
        v.forEach(walk);
        return;
      }
      if(typeof v === 'object'){
        Object.keys(v).forEach(function(k){ walk(v[k]); });
        return;
      }
      blank = false;
    }
    walk(content);
    return blank;
  }
  function plannerFoldDuplicateContent_(dst, src){
    if(!src || typeof src !== 'object' || !dst || typeof dst !== 'object' || Array.isArray(dst)) return dst;
    Object.keys(src).forEach(function(k){
      var sv = src[k];
      var dv = dst[k];
      if(sv && typeof sv === 'object' && !Array.isArray(sv)){
        if(dv == null || dv === '') dst[k] = {};
        if(!dst[k] || typeof dst[k] !== 'object' || Array.isArray(dst[k])) return;
        plannerFoldDuplicateContent_(dst[k], sv);
        return;
      }
      if(Array.isArray(sv)){
        if(!Array.isArray(dv) || !dv.length) dst[k] = sv.slice();
        return;
      }
      var ds = dv == null ? '' : String(dv);
      if(ds.trim()) return;
      if(sv == null || String(sv).trim() === '') return;
      dst[k] = sv;
    });
    return dst;
  }
  function plannerDuplicateCardsMatch_(keep, other){
    if(plannerContentIsEmpty_(keep && keep.content) || plannerContentIsEmpty_(other && other.content)) return false;
    try {
      return JSON.stringify(plannerCanonicalDuplicateContent_(keep.content)) === JSON.stringify(plannerCanonicalDuplicateContent_(other.content));
    } catch(eSame){ return false; }
  }
  function plannerMergeDuplicateGroup(cards){
    cards = (cards || []).filter(function(card){ return card && card.id; });
    if(cards.length < 2){
      return { changed: false, keepId: cards[0] ? cards[0].id : '', retireIds: [], content: cards[0] ? cards[0].content : null };
    }
    function score(card){
      return (plannerDuplicateTextSize_(card.content) > 2 ? 8 : 0) + (card.placeholder ? 0 : 4) + (card.onServer ? 2 : 0);
    }
    var sorted = cards.slice().sort(function(a, b){
      var diff = score(b) - score(a);
      if(diff) return diff;
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
    var keep = sorted[0];
    var content = {};
    try { content = JSON.parse(JSON.stringify(keep.content || {})); } catch(eCopy){ content = {}; }
    if(!content || typeof content !== 'object' || Array.isArray(content)) content = {};
    var retireIds = [];
    sorted.slice(1).forEach(function(other){
      if(!plannerDuplicateCardsMatch_(keep, other)) return;
      plannerFoldDuplicateContent_(content, other.content);
      retireIds.push(other.id);
    });
    return { changed: retireIds.length > 0, keepId: keep.id, retireIds: retireIds, content: content };
  }
  function plannerRetargetDuplicateRefs(spec){
    spec = spec || {};
    var keepId = String(spec.keepId || '');
    var retireIds = {};
    (spec.retireIds || []).forEach(function(id){
      id = String(id || '');
      if(id && id !== keepId) retireIds[id] = true;
    });
    if(!keepId || !Object.keys(retireIds).length) return { ok: false, keepId: keepId, retireIds: [] };
    function moveId(id){
      id = String(id || '');
      return retireIds[id] ? keepId : id;
    }
    var blocked = false;
    function retargetAssignments(list){
      var out = [];
      var seen = {};
      (list || []).forEach(function(row){
        if(!row || !row.draftId){ blocked = true; return; }
        var nextId = moveId(row.draftId);
        var prev = seen[nextId];
        if(prev && String(prev.stepId) !== String(row.stepId)){ blocked = true; return; }
        if(prev) return;
        var next = { draftId: nextId, stepId: row.stepId, order: row.order };
        seen[nextId] = next;
        out.push(next);
      });
      return out;
    }
    var assignments = spec.assignments ? retargetAssignments(spec.assignments) : null;
    var plans = (spec.plans || []).map(function(plan){
      return { key: plan && plan.key, assignments: retargetAssignments(plan && plan.assignments) };
    });
    var reservations = [];
    var seenRes = {};
    (spec.reservations || []).forEach(function(row){
      if(!row || typeof row !== 'object' || !row.draftId || !row.channel){ blocked = true; return; }
      var nextId = moveId(row.draftId);
      if(retireIds[row.draftId] && spec.keepHasPublished === false){ blocked = true; return; }
      var sig = nextId + '|' + String(row.channel);
      var prev = seenRes[sig];
      if(prev && (String(prev.at || '') !== String(row.at || '') || String(prev.postId || '') !== String(row.postId || ''))){
        blocked = true;
        return;
      }
      if(prev) return;
      var next = { draftId: nextId, channel: row.channel, at: row.at || '', postId: row.postId || '' };
      seenRes[sig] = next;
      reservations.push(next);
    });
    var links = [];
    (spec.links || []).forEach(function(row){
      if(!row || typeof row !== 'object' || !Object.prototype.hasOwnProperty.call(row, 'draftId')){ blocked = true; return; }
      var next = {};
      Object.keys(row).forEach(function(k){ next[k] = row[k]; });
      next.draftId = moveId(row.draftId);
      links.push(next);
    });
    var publishedMetaSkip_ = { content: 1, updatedAt: 1, savedAt: 1, modifiedAt: 1, editedAt: 1, lastEditedAt: 1, lastSavedAt: 1, localSavedAt: 1, syncedAt: 1 };
    function sortedClone_(value){
      if(value == null || typeof value !== 'object') return value;
      if(Array.isArray(value)) return value.map(sortedClone_);
      var out = {};
      Object.keys(value).sort().forEach(function(k){ out[k] = sortedClone_(value[k]); });
      return out;
    }
    function sameSorted_(a, b){
      try { return JSON.stringify(sortedClone_(a)) === JSON.stringify(sortedClone_(b)); }
      catch(eSort){ return false; }
    }
    function publishedMeta_(row){
      var out = {};
      if(!row || typeof row !== 'object') return out;
      Object.keys(row).forEach(function(k){
        if(publishedMetaSkip_[k]) return;
        out[k] = row[k];
      });
      return out;
    }
    function movePublished(map){
      var out = {};
      Object.keys(map || {}).forEach(function(id){
        if(!retireIds[id]) out[id] = map[id];
      });
      Object.keys(retireIds).forEach(function(id){
        if(!map || !Object.prototype.hasOwnProperty.call(map, id)) return;
        if(!Object.prototype.hasOwnProperty.call(out, keepId)){ blocked = true; return; }
        if(!sameSorted_(publishedMeta_(out[keepId]), publishedMeta_(map[id]))) blocked = true;
      });
      return out;
    }
    function moveBrand(map){
      var out = {};
      Object.keys(map || {}).forEach(function(id){
        if(!retireIds[id]) out[id] = map[id];
      });
      Object.keys(retireIds).forEach(function(id){
        if(!map || !Object.prototype.hasOwnProperty.call(map, id)) return;
        if(!Object.prototype.hasOwnProperty.call(out, keepId)){
          out[keepId] = map[id];
          return;
        }
        if(!sameSorted_(out[keepId], map[id])) blocked = true;
      });
      return out;
    }
    function movePinned(map){
      map = map || {};
      var out = {};
      Object.keys(map).forEach(function(id){
        if(id !== keepId && !retireIds[id]) out[id] = map[id];
      });
      var marked = Object.prototype.hasOwnProperty.call(map, keepId);
      var mark = marked ? map[keepId] : undefined;
      Object.keys(retireIds).forEach(function(id){
        if(!Object.prototype.hasOwnProperty.call(map, id)) return;
        if(!marked){
          marked = true;
          mark = map[id];
        }
      });
      if(marked) out[keepId] = mark;
      return out;
    }
    function moveMap(map, allowCreate){
      var out = {};
      Object.keys(map || {}).forEach(function(id){
        if(!retireIds[id]) out[id] = map[id];
      });
      Object.keys(retireIds).forEach(function(id){
        if(!map || !Object.prototype.hasOwnProperty.call(map, id)) return;
        if(Object.prototype.hasOwnProperty.call(out, keepId)) return;
        if(!allowCreate){ blocked = true; return; }
        out[keepId] = map[id];
      });
      return out;
    }
    var published = movePublished(spec.published);
    var generated = moveMap(spec.generated, true);
    var brandOverrides = moveBrand(spec.brandOverrides);
    var pinned = movePinned(spec.pinned);
    if(blocked) return { ok: false, keepId: keepId, retireIds: Object.keys(retireIds) };
    return {
      ok: true,
      keepId: keepId,
      retireIds: Object.keys(retireIds),
      assignments: assignments,
      plans: plans,
      reservations: reservations,
      links: links,
      published: published,
      generated: generated,
      brandOverrides: brandOverrides,
      pinned: pinned
    };
  }

  // 프롬프트 충돌. align=같은 내용, adopt-server=사용자가 안 고친 값, ask=양쪽 수정.
  function plannerPromptConflictAction(spec){
    spec = spec || {};
    var key = String(spec.key || '');
    if(key !== 'prompt:base' && !/^prompt:\d+:[^:]+$/.test(key)) return 'keep';
    var localText = plannerNormalizePromptText(spec.localText);
    var remoteText = plannerNormalizePromptText(spec.remoteText);
    if(localText === remoteText) return 'align';
    if(!spec.userEdited) return 'adopt-server';
    return 'ask';
  }

  function plannerSameStepId(a, b){
    a = String(a == null ? '' : a).trim();
    b = String(b == null ? '' : b).trim();
    if(!a || !b) return false;
    if(a === b) return true;
    var na = a.match(/^s?(\d+)$/i);
    var nb = b.match(/^s?(\d+)$/i);
    return !!(na && nb && na[1] === nb[1]);
  }
  function plannerCountDraftsForStep(steps, drafts, stepId){
    var title = '';
    (steps || []).forEach(function(step){
      if(step && plannerSameStepId(step.id, stepId)) title = String(step.title || '');
    });
    var want = plannerTopicDrawerKey(title);
    var n = 0;
    (drafts || []).forEach(function(d){
      if(!d) return;
      var sid = String(d.roadmapStepId || '').trim();
      if(sid && plannerSameStepId(sid, stepId)){
        n++;
        return;
      }
      if(!sid && want && plannerTopicDrawerKey(d.series || d.topic || '') === want) n++;
    });
    return n;
  }
  function plannerTopicDrawerKey(title){
    return String(title || '')
      .replace(/^\d+\s*단계\s*[·ㆍ・․.\-–—]\s*/, '')
      .replace(/[·ㆍ・․.\s\-–—_/,，]+/g, '')
      .replace(/["""''「」]/g, '')
      .toLowerCase();
  }

  // 가져오기 카드가 아직 기타이거나, 서랍에 없는 단계 id면 다시 옮긴다.
  function plannerImportNeedsMove(spec){
    spec = spec || {};
    if(!spec.imported) return false;
    if(spec.userPlaced) return false;
    var sid = String(spec.stepId || '').trim();
    var misc = String(spec.miscId || 'misc');
    if(!sid || sid === misc) return true;
    if(spec.stepResolves === false) return true;
    return false;
  }

  function plannerKeysLeftBehind(allOps, batchOps){
    var inBatch = {};
    (batchOps || []).forEach(function(op){
      if(op && op.key) inBatch[String(op.key)] = true;
    });
    var left = [];
    (allOps || []).forEach(function(op){
      if(!op || !op.key || inBatch[String(op.key)]) return;
      left.push(String(op.key));
    });
    return left;
  }

  function plannerSameKeyList(a, b){
    a = a || [];
    b = b || [];
    if(!a.length || a.length !== b.length) return false;
    var seen = {};
    a.forEach(function(key){ seen[String(key)] = true; });
    for(var i = 0; i < b.length; i++){
      if(!seen[String(b[i])]) return false;
    }
    return true;
  }

  function plannerStripClinicTitlePrefix(title){
    var t = String(title || '').replace(/\s+/g, ' ').trim();
    if(!t) return '';
    var prev = '';
    while(t && t !== prev){
      prev = t;
      t = t.replace(/^\[약수\/인천\]\s*/, '').trim();
    }
    return t;
  }

  function plannerBlobSyncAction(blob){
    var data = String(blob && blob.data || '');
    if(!blob || !blob.hash || !data) return { action: 'skip', notice: '' };
    if(data.length <= PLANNER_SYNC_BLOB_MAX_CHARS) return { action: 'queue', notice: '' };
    if(data.indexOf('data:image') === 0){
      return {
        action: 'compress',
        notice: '사진이 약 2.2MB를 넘어요. 크기를 줄여 동기화 대기열에 넣습니다.'
      };
    }
    return {
      action: 'reject',
      notice: data.indexOf('data:video') === 0
        ? '영상이 약 2.2MB를 넘어 동기화에 올리지 못했어요. 더 짧은 영상으로 다시 올려 주세요.'
        : '파일이 약 2.2MB를 넘어 동기화에 올리지 못했어요.'
    };
  }

  /**
   * 초안 최소 마크업을 일반 텍스트로 푼다.
   * **굵게** → 굵게 / 줄 앞 "> " → 내용만 / 한 줄 "---" → 빈 줄
   */
  function plannerStripBlogMarkup(text){
    var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    var out = [];
    for(var i = 0; i < lines.length; i++){
      var line = lines[i];
      if(/^\s*---\s*$/.test(line)){
        if(out.length && out[out.length - 1] !== '') out.push('');
        continue;
      }
      var m = /^(\s*)>\s?(.*)$/.exec(line);
      if(m) line = m[1] + m[2];
      line = line.replace(/\*\*([^*]+)\*\*/g, '$1');
      out.push(line);
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  /**
   * 초안 최소 마크업 → HTML.
   * **굵게** → <strong> / 줄 앞 "> " → <blockquote> / 한 줄 "---" → <hr>
   * escapeHtmlFn 이 있으면 본문을 이스케이프한다(없으면 호출측에서 이미 안전한 글만 넘긴다).
   */
  function plannerBlogMarkupToHtml(text, escapeHtmlFn){
    var esc = typeof escapeHtmlFn === 'function'
      ? escapeHtmlFn
      : function(s){
        return String(s == null ? '' : s)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      };
    var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    var html = [];
    var para = [];
    var quote = [];
    function flushPara(){
      if(!para.length) return;
      var body = para.join('\n').replace(/^\n+|\n+$/g, '');
      para = [];
      if(!body.trim()) return;
      html.push('<p>' + inlineMarkup_(body).replace(/\n/g, '<br/>') + '</p>');
    }
    function flushQuote(){
      if(!quote.length) return;
      var body = quote.join('\n').replace(/^\n+|\n+$/g, '');
      quote = [];
      if(!body.trim()) return;
      html.push('<blockquote>' + inlineMarkup_(body).replace(/\n/g, '<br/>') + '</blockquote>');
    }
    function inlineMarkup_(chunk){
      var parts = [];
      var s = String(chunk || '');
      var re = /\*\*([^*]+)\*\*/g;
      var last = 0;
      var m;
      while((m = re.exec(s))){
        if(m.index > last) parts.push(esc(s.slice(last, m.index)));
        parts.push('<strong>' + esc(m[1]) + '</strong>');
        last = m.index + m[0].length;
      }
      if(last < s.length) parts.push(esc(s.slice(last)));
      return parts.join('');
    }
    for(var i = 0; i < lines.length; i++){
      var line = lines[i];
      if(/^\s*---\s*$/.test(line)){
        flushQuote();
        flushPara();
        html.push('<hr>');
        continue;
      }
      var qm = /^(\s*)>\s?(.*)$/.exec(line);
      if(qm){
        flushPara();
        quote.push(qm[2]);
        continue;
      }
      flushQuote();
      if(!String(line).trim()){
        flushPara();
        continue;
      }
      para.push(line);
    }
    flushQuote();
    flushPara();
    return html.join('');
  }

  /** 미리보기용: 블록 HTML을 작은 미리보기 마크업으로 감싼다. */
  function plannerBlogMarkupPreviewHtml(text, escapeHtmlFn){
    var inner = plannerBlogMarkupToHtml(text, escapeHtmlFn);
    if(!inner) return '';
    return '<div class="blog-markup-preview-body">' + inner + '</div>';
  }

  /** 블로그 복사 본문에서 메타 줄([블로그], 제목:, ##해시태그 줄)을 뺀다. 제목 글자는 첫 줄에 남긴다. */
  function plannerCleanBlogCopyText(text){
    var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    var out = [];
    var titleDone = false;
    for(var i = 0; i < lines.length; i++){
      var line = lines[i];
      var t = line.trim();
      if(/^\[\s*블로그\s*\]$/.test(t)) continue;
      if(/^(?:#+\s*[^\s#]+\s*)+$/.test(t) && /^\s*#/.test(t) && !/^#{1,6}\s+\S+\s+\S/.test(t)) continue;
      if(!titleDone && t){
        titleDone = true;
        line = line.replace(/^\s*제목\s*[:：]\s*/, '');
      }
      out.push(line);
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  /** 「시연·핵심 포인트」 칸 글자 → 배열(번호·빈 줄을 뺀 예전 모양, 다른 곳 호환용) */
  function plannerOutlineFromText(text){
    return String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n')
      .map(function(s){ return s.replace(/^\s*\d+\s*[.)]\s*/, '').trim(); })
      .filter(Boolean);
  }

  /** 칸에 보이는 글자: 사용자가 저장한 원문이 있으면 그대로, 없으면 예전 배열을 1. 2. 로 이어 붙인다 */
  function plannerOutlineDisplayText(outlineText, outlineArr){
    if(typeof outlineText === 'string' && outlineText.trim()) return outlineText.replace(/\r\n?/g, '\n');
    var arr = Array.isArray(outlineArr) ? outlineArr : [];
    return arr.map(function(o, i){ return (i + 1) + '. ' + o; }).join('\n\n');
  }

  /** 네이버 붙여넣기용: 번호를 빼고 문단만 남긴다 */
  function plannerOutlineCopyText(outlineText, outlineArr){
    var lines = (typeof outlineText === 'string' && outlineText.trim())
      ? plannerOutlineFromText(outlineText)
      : (Array.isArray(outlineArr) ? outlineArr.map(function(o){ return String(o || '').trim(); }).filter(Boolean) : []);
    return lines.join('\n\n');
  }

  /** 필드 재생성 JSON value → 칸에 넣을 값. 비어 있으면 null(기존 글 유지). */
  function plannerNormalizeSheetFieldRegenValue(meta, rawVal){
    if(!meta) return null;
    if(meta.array){
      var arr = Array.isArray(rawVal) ? rawVal : String(rawVal == null ? '' : rawVal).split(/[\s,#]+/);
      arr = arr.map(function(t){ return String(t).replace(/^#/, '').trim(); }).filter(Boolean);
      return arr.length ? arr : null;
    }
    if(meta.arrayLines){
      var arr2 = Array.isArray(rawVal) ? rawVal : String(rawVal == null ? '' : rawVal).split('\n');
      arr2 = arr2.map(function(s){ return String(s).replace(/^\d+[.)]\s*/, '').trim(); }).filter(Boolean);
      return arr2.length ? arr2 : null;
    }
    var text = String(rawVal == null ? '' : rawVal).trim();
    return text ? text : null;
  }

  /** 파싱된 AI 객체에서 쓸 값을 고른다. value 없음·빈 배열·빈 문자열이면 ok:false. */
  function plannerAcceptSheetFieldRegenResult(meta, parsedObj){
    if(!parsedObj || typeof parsedObj !== 'object'){
      return { ok: false, reason: 'parse', value: null };
    }
    if(!Object.prototype.hasOwnProperty.call(parsedObj, 'value')){
      return { ok: false, reason: 'missing', value: null };
    }
    var next = plannerNormalizeSheetFieldRegenValue(meta, parsedObj.value);
    if(next == null) return { ok: false, reason: 'empty', value: null };
    return { ok: true, reason: '', value: next };
  }

  /** 「회원」→「환자」. 조사도 같이 맞춘다(회원이→환자가, 회원은→환자는, 회원과→환자와, 회원이에요→환자예요). */
  function plannerMemberToPatient(text){
    var src = String(text == null ? '' : text);
    var map = { '이에요': '예요', '이라': '라', '이다': '다', '이었': '였', '이': '가', '으로': '로', '은': '는', '을': '를', '과': '와' };
    var out = src.replace(/(^|[^가-힣])회원(들)?(이에요|이라|이다|이었|이|으로|은|을|과|의|에게|께서|께|도|만|에서|에)/g, function(m, pre, pl, p){
      if(pl) return pre + '환자들' + (p === '으로' ? '로' : p);
      return pre + '환자' + (map[p] != null ? map[p] : p);
    });
    out = out.replace(/(^|[^가-힣])회원님/g, '$1환자분');
    out = out.replace(/(^|[^가-힣])회원(들)?(?![가-힣])/g, function(m, pre, pl){ return pre + '환자' + (pl || ''); });
    return out;
  }

  /** 본문 속 http(s) 주소를 지운다(끝 링크는 앱이 고정으로 붙인다). 주소만 있던 줄은 줄째 지운다. */
  function plannerStripBodyUrls(text){
    var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    var out = [];
    lines.forEach(function(line){
      if(!/https?:\/\//i.test(line)){ out.push(line); return; }
      var cleaned = line.replace(/\s*https?:\/\/[^\s)）]+/gi, '').replace(/[ \t]+$/g, '');
      if(cleaned.trim()) out.push(cleaned);
    });
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  /**
   * blog.cta 에는 URL을 넣지 않는다(링크는 말미 링크 칸이 앱에 붙인다).
   * 저장·편집 경로에서 URL이 들어오면 걷어 내고, 걷어 냈는지·무슨 주소였는지 함께 돌려준다.
   * URL이 없는 기존 값은 글자 하나도 바꾸지 않는다.
   */
  function plannerCleanBlogCta(text){
    var raw = String(text == null ? '' : text);
    if(!/https?:\/\//i.test(raw)) return { value: raw, removed: false, removedUrl: '' };
    var m = raw.match(/https?:\/\/[^\s)）]+/i);
    return { value: plannerStripBodyUrls(raw), removed: true, removedUrl: m ? m[0] : '' };
  }

  /** 네이버 태그: 글자·숫자만 남긴다(Re:AlFace → ReAlFace). 앞의 # 는 하나만. */
  function plannerNaverTag(tag){
    var t = String(tag == null ? '' : tag).replace(/^[#\s]+/, '').replace(/[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ]/g, '');
    return t;
  }

  // 카드 자동 점검 규칙. 오탐을 줄이려고 범위·문구·프로그램 구분을 여기 한곳에 둔다.
  var PLANNER_LINT = {
    BLOG_MIN: 1700,
    BLOG_MAX: 2100,
    BLOG_DAILY_MIN: 900,
    BLOG_DAILY_MAX: 1600,
    BLOG_HARD_SHORT: 900,
    SAFETY: '하다가 불편하면 바로 멈추세요.',
    SAFETY_THREADS: '하다가 불편하면 바로 멈춰.',
    SAFETY_CARD_LIMIT: 2,
    SAFETY_WINDOW_DAYS: 14,
    CTA: '온라인 문진',
    THUMB_RATIO: 4 / 5,
    CHIRO: [0, 3],
    MOVEMENT: [1, 5],
    GENERAL: [0, 1, 2],
    KNOWN: [0, 1, 2, 3, 4, 5, 6, 7, 8]
  };
  var PLANNER_LINT_PROGRAM_NAMES = {
    '도수': 0,
    '도수치료': 0,
    'cmt': 3,
    'cmt전문가교육': 3,
    '리얼무브먼트': 1,
    '무브먼트': 1,
    're:al': 5,
    're:al움직임과정': 5,
    '리얼페이스': 2,
    'ifc': 4,
    'ifc얼굴교육': 4,
    '일상공유': 6,
    '생활건강': 7,
    '지점브랜딩': 8
  };
  function plannerLintKnownCat(value){
    if(value == null || value === '') return null;
    var s = String(value).trim();
    if(!/^\d+$/.test(s)) return null;
    var n = parseInt(s, 10);
    if(PLANNER_LINT.KNOWN.indexOf(n) < 0) return null;
    return n;
  }
  function plannerLintProgramNameCat(name){
    var key = String(name || '').trim().toLowerCase().replace(/[\s·ㆍ._-]/g, '');
    if(!key) return null;
    if(Object.prototype.hasOwnProperty.call(PLANNER_LINT_PROGRAM_NAMES, key)) return PLANNER_LINT_PROGRAM_NAMES[key];
    return null;
  }
  // programCatId → 프로그램 이름 → catId. 아무것도 없으면 null(통증·치료 경고 없음).
  function plannerLintProgramCat(input){
    input = input || {};
    var fromProgram = plannerLintKnownCat(input.programCatId);
    if(fromProgram != null) return fromProgram;
    var fromName = plannerLintProgramNameCat(input.program || input.programName);
    if(fromName != null) return fromName;
    return plannerLintKnownCat(input.catId);
  }
  function plannerLintWordPolicy(cat){
    if(cat == null) return null;
    if(PLANNER_LINT.CHIRO.indexOf(cat) >= 0) return { pain: 'off', treat: 'off' };
    if(PLANNER_LINT.MOVEMENT.indexOf(cat) >= 0) return { pain: 'info', treat: 'warn' };
    if(PLANNER_LINT.KNOWN.indexOf(cat) >= 0) return { pain: 'info', treat: 'warn' };
    return null;
  }
  function plannerLintReferenceCount(text){
    var n = 0;
    String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n').forEach(function(line){
      var s = String(line || '').trim();
      if(!s || s === '참고 문헌' || s === '참고문헌' || s === '근거') return;
      n += 1;
    });
    return n;
  }
  function plannerLintPhraseStem(phrase){
    return String(phrase || '').replace(/[.。\s]+$/g, '');
  }
  // 마침표 유무는 같은 문장으로 본다.
  function plannerLintHasPhrase(text, phrase){
    var stem = plannerLintPhraseStem(phrase);
    if(!stem) return false;
    return String(text || '').indexOf(stem) >= 0;
  }
  function plannerLintThumbIssue(thumb){
    if(!thumb || typeof thumb !== 'object') return null;
    var present = !!(thumb.present || thumb.dataUrl || thumb.fileName || thumb.sizeKey || (Number(thumb.width) > 0 && Number(thumb.height) > 0));
    if(!present) return { code: 'thumb', msg: '썸네일이 없어요' };
    var key = String(thumb.sizeKey || '').replace(/\s/g, '').toLowerCase();
    if(key === '4x5' || key === '4:5') return null;
    var w = Number(thumb.width);
    var h = Number(thumb.height);
    if(w > 0 && h > 0){
      if(Math.abs((w / h) - PLANNER_LINT.THUMB_RATIO) <= 0.02) return null;
      return { code: 'thumb-ratio', msg: '썸네일 비율이 4:5가 아니에요' };
    }
    if(!key) return null;
    return { code: 'thumb-ratio', msg: '썸네일 비율이 4:5가 아니에요' };
  }

  /** 블로그 본문 글자 수(공백 포함). 제목·해시태그·끝 링크는 세지 않는다. */
  function plannerBlogBodyLength(parts){
    var arr = Array.isArray(parts) ? parts : [parts];
    var joined = arr.map(function(x){ return plannerStripBodyUrls(String(x == null ? '' : x)); }).filter(Boolean).join('\n\n');
    return joined.replace(/\r\n?/g, '\n').length;
  }

  /** 주제·각도에 회원 변화·일상·소개가 보이면 일상 글로 본다. 「일상에서 목이」처럼 셀프케어 장면은 제외. */
  function plannerLooksDailyIntroBlog(text){
    var t = String(text == null ? '' : text);
    if(!t.trim()) return false;
    if(/(회원\s*변화|센터\s*소개|소개\s*글|소개\s*[·・]\s*일상|일상\s*[·・]\s*소개|일상\s*글)/.test(t)) return true;
    if(/(^|[\s\[\(])일상([\s·・\]\)]|$)/.test(t) && !/(셀프\s*케어|스트레칭|뻐근|자세)/.test(t)) return true;
    return false;
  }

  /** 일반 대상 글은 1,900자 안팎. 일상·소개 글은 900자 이상. 전문가 글은 1,900자 안내. */
  function plannerBlogLengthState(len, expert, daily){
    var dailyOn = !!daily && !expert;
    var base = dailyOn
      ? { min: PLANNER_LINT.BLOG_DAILY_MIN, max: PLANNER_LINT.BLOG_DAILY_MAX, expert: false, daily: true }
      : { min: PLANNER_LINT.BLOG_MIN, max: PLANNER_LINT.BLOG_MAX, expert: !!expert, daily: false };
    if(!len) return Object.assign({ state: 'empty' }, base);
    if(len < base.min) return Object.assign({ state: 'short' }, base);
    if(len > base.max) return Object.assign({ state: 'long' }, base);
    return Object.assign({ state: 'ok' }, base);
  }

  var PLANNER_AI_VOICE_PHRASES = [
    '그렇게 하루들이 이어졌습니다',
    '그렇게 하루들이 이어졌어요',
    '어떤 하루들이 있었을까요',
    '어떤 장면이 있었을까요',
    '이번 주에는 어떤 장면이 있었을까요',
    '연말의 하루는 어떻게 마무리될까요'
  ];

  /** 기계적 질문형 소제목·상투 감성 문장만 잡는다. 자가 점검 질문(뼈 끝이 닿나요?)은 통과. */
  function plannerLintAiVoiceHits(text){
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    if(!src.trim()) return [];
    var hits = [];
    function pushHit(hit){
      var s = String(hit || '').trim();
      if(!s || hits.indexOf(s) >= 0) return;
      hits.push(s);
    }
    PLANNER_AI_VOICE_PHRASES.forEach(function(phrase){
      if(src.indexOf(phrase) >= 0) pushHit(phrase);
    });
    var continuedHits = src.match(/으로 이어졌습니다/g) || [];
    if(continuedHits.length >= 2) pushHit('~으로 이어졌습니다');
    src.split('\n').forEach(function(line){
      var t = String(line || '').trim();
      if(t.length < 8 || t.length > 40) return;
      if(!/(있었을까요|했을까요|될까요|할까요)\s*[?？]?$/.test(t)) return;
      if(!/(하루|장면|이번\s*주|연말|마무리)/.test(t)) return;
      pushHit(t);
    });
    return hits;
  }

  /** 근거를 단정하는 말(대부분·반드시·항상 …)을 찾아 돌려준다 */
  function plannerStrongClaimWords(text){
    var words = ['대부분', '반드시', '항상', '무조건', '모든 사람', '누구나', '절대', '100%', '확실히', '틀림없이', '예외 없이', '언제나'];
    var src = String(text == null ? '' : text);
    return words.filter(function(w){ return src.indexOf(w) >= 0; });
  }

  function plannerStudyCiteLooksLikeCitation(text){
    var t = String(text == null ? '' : text);
    return /(논문|RCT|메타분석|무작위\s*대조|대조군|비교군)/.test(t)
      || (/(연구|WalkBack)/i.test(t) && /(대상|비교군|대조군|설계|참가|모집|지표|무작위|배정)/.test(t));
  }

  function plannerStudyCiteHasResult(text){
    var t = String(text == null ? '' : text);
    return /\d/.test(t) || /(핵심\s*결과|연구\s*결과|결론|나타났|줄었|늘었|감소|증가|길었|짧았|높았|낮았|개선|차이가|유의하)/.test(t);
  }

  /** 논문·연구를 설계만 적고 핵심 결과가 빠졌는지. 숫자가 있거나 결과·결론 표현이 있으면 통과. */
  function plannerLintStudyCiteMissingResult(text){
    var t = String(text == null ? '' : text);
    if(!t.trim()) return false;
    if(!plannerStudyCiteLooksLikeCitation(t)) return false;
    return !plannerStudyCiteHasResult(t);
  }

  /**
   * 인스타·쓰레드에서 연구 설계와 핵심 결과가 한 긴 문단에 붙어 결론이 묻히는지.
   * 짧은 인용(4줄 이하·180자 미만)과, 빈 줄로 나눈 [연구 결과] 블록은 통과.
   */
  function plannerLintStudyCiteBuriedResult(text){
    var t = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    if(!t.trim()) return false;
    if(!plannerStudyCiteLooksLikeCitation(t) || !plannerStudyCiteHasResult(t)) return false;
    var paras = t.split(/\n\s*\n/).map(function(p){ return p.trim(); }).filter(Boolean);
    return paras.some(function(p){
      if(!plannerStudyCiteLooksLikeCitation(p) || !plannerStudyCiteHasResult(p)) return false;
      var lines = p.split('\n').filter(function(line){ return line.trim(); });
      var compact = p.replace(/\s+/g, ' ').trim();
      var headed = /^\[?\s*연구\s*결과\s*\]?/.test(p);
      if(headed && lines.length <= 4 && compact.length < 180) return false;
      return lines.length >= 5 || compact.length >= 180;
    });
  }

  /** 일반인 인스타·쓰레드에 통계 약어가 그대로 남았는지. 중앙값·HR 0.72처럼 눈에 띄는 표기만 본다. */
  function plannerLintStudyCiteHardStats(text){
    var t = String(text == null ? '' : text);
    if(!t.trim()) return false;
    return /(중앙값|중위수|\bHR\s*[=:]?\s*\d*\.\d+|hazard\s*ratio|위험비|\bOR\s*[=:]\s*\d+(?:\.\d+)?|odds\s*ratio|95%\s*CI|\bp\s*[=<]\s*0?\.\d+)/i.test(t);
  }

  var PLANNER_NEWS_CTA = {
    naver: '톡톡으로 문의해 주세요.',
    kakao: '카카오 채널로 문의해 주세요.',
    karrot: '채팅으로 문의해 주세요.'
  };
  /**
   * 소식 CTA가 그 채널의 표준 안내 문구인지.
   * 「네이버 톡톡으로 편하게 문의해 주세요.」처럼 「톡톡으로」와 「문의해 주세요」 사이에
   * 짧은 수식어(편하게·가볍게·언제든 등)가 들어가도 표준 문구로 본다.
   */
  function plannerNewsCtaMatchesStandard(channel, text){
    var src = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if(!src) return false;
    var expect = PLANNER_NEWS_CTA[channel] || PLANNER_NEWS_CTA.naver;
    if(src.indexOf(plannerLintPhraseStem(expect)) >= 0) return true;
    var head = channel === 'kakao' ? '카카오 ?채널로' : (channel === 'karrot' ? '채팅으로' : '톡톡으로');
    var re = new RegExp(head + '(?:[ ,]+[가-힣A-Za-z0-9]{1,10}){0,3}\\s*문의해 ?주세요');
    return re.test(src);
  }
  function plannerNewsHasFollowAlongAction(text){
    var t = String(text == null ? '' : text);
    return /(스트레칭|자극|기능운동|늘려|늘리|돌려|돌리|당기|당겨|따라\s*해|이완해|풀어\s*보|운동해|폼롤러|마사지|숨을.{0,16}내쉬|초\s*동안|회\s*반복|동작을)/.test(t);
  }
  function plannerNewsLooksObserveOnly(text){
    var t = String(text == null ? '' : text);
    if(!/(살펴보|관찰|거울|있는\s*그대로|서서\s*.{0,12}자세|자세를\s*살펴)/.test(t)) return false;
    return !plannerNewsHasFollowAlongAction(t);
  }
  function plannerNewsNeedsSafety(catId, text){
    var id = parseInt(catId, 10);
    if(id !== 0 && id !== 1 && id !== 2) return false;
    if(plannerNewsLooksObserveOnly(text)) return false;
    return plannerNewsHasFollowAlongAction(text);
  }
  /** 「하다가 불편하면 바로 멈추세요」와 쓰레드 「멈춰」 변형을 같은 문구로 본다. */
  function plannerTextHasSafetyPhrase(text){
    var t = String(text == null ? '' : text);
    if(/하다가\s*불편하면\s*바로\s*멈추세요/.test(t)) return true;
    if(/하다가\s*불편하면\s*바로\s*멈춰/.test(t)) return true;
    return t.replace(/\r\n?/g, '\n').split('\n').some(function(line){
      return /^멈춰\.?$/.test(String(line || '').trim());
    });
  }
  function plannerPushSafetyText_(parts, value){
    if(typeof value === 'string' && value) parts.push(value);
  }
  function plannerContentSafetyBlob(content){
    if(!content || typeof content !== 'object') return '';
    var parts = [];
    var blog = content.blog;
    if(blog && typeof blog === 'object'){
      ['title', 'problem', 'selfCare', 'explanation', 'hook', 'draft', 'cta', 'outlineText', 'references'].forEach(function(k){
        plannerPushSafetyText_(parts, blog[k]);
      });
      if(Array.isArray(blog.outline)) plannerPushSafetyText_(parts, blog.outline.join('\n'));
    }
    var ig = content.insta;
    if(ig && typeof ig === 'object'){
      plannerPushSafetyText_(parts, ig.hook);
      plannerPushSafetyText_(parts, ig.caption);
      plannerPushSafetyText_(parts, ig.reelCaption);
    }
    var th = content.threads;
    if(th && typeof th === 'object'){
      plannerPushSafetyText_(parts, th.body);
      plannerPushSafetyText_(parts, th.comment);
      plannerPushSafetyText_(parts, th.text);
    }
    var news = content.news;
    if(news && typeof news === 'object'){
      ['naver', 'kakao', 'karrot', 'apartner'].forEach(function(ch){
        var item = news[ch];
        if(!item || typeof item !== 'object') return;
        plannerPushSafetyText_(parts, item.title);
        plannerPushSafetyText_(parts, item.body);
        plannerPushSafetyText_(parts, item.cta);
      });
    }
    var community = content.community;
    if(community && typeof community === 'object'){
      ['title', 'problem', 'selfCare', 'explanation'].forEach(function(k){
        plannerPushSafetyText_(parts, community[k]);
      });
    }
    plannerPushSafetyText_(parts, plannerApartnerNoteBlob(content.sourceNote));
    return parts.join('\n');
  }
  /** 카드 메모에서 「[아파트너 복사 본문]」 구간만 꺼낸다. 다른 메모는 보지 않는다. */
  function plannerApartnerNoteBlob(note){
    var src = String(note == null ? '' : note).replace(/\r\n?/g, '\n');
    var mark = '[아파트너 복사 본문]';
    var idx = src.indexOf(mark);
    if(idx < 0){
      var loose = src.search(/아파트너\s*복사\s*본문/);
      if(loose < 0) return '';
      idx = loose;
    }
    var rest = src.slice(idx).replace(/^\s*\[?\s*아파트너\s*복사\s*본문\s*\]?\s*/, '');
    var nextHead = rest.search(/\n\s*\[[^\]\n]{1,40}\]/);
    if(nextHead >= 0) rest = rest.slice(0, nextHead);
    return rest.replace(/^\s+|\s+$/g, '');
  }
  function plannerContentHasSafetyPhrase(content){
    return plannerTextHasSafetyPhrase(plannerContentSafetyBlob(content));
  }
  /** 카드 날짜는 dateOverride만 본다. 생성일·수정일은 쓰지 않는다. 예약 날짜는 호출 쪽이 ymd로 넘긴다. */
  function plannerDraftCardYmd(draft){
    if(!draft) return '';
    var raw = draft.ymd || draft.dateOverride || '';
    var m = String(raw || '').trim().match(/(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : '';
  }
  function plannerYmdDiffDays(fromYmd, toYmd){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(fromYmd || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(toYmd || ''))) return null;
    var a = Date.UTC(+fromYmd.slice(0, 4), +fromYmd.slice(5, 7) - 1, +fromYmd.slice(8, 10));
    var b = Date.UTC(+toYmd.slice(0, 4), +toYmd.slice(5, 7) - 1, +toYmd.slice(8, 10));
    return Math.round((b - a) / 86400000);
  }
  function plannerAddDaysYmd(ymd, days){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(ymd || ''))) return '';
    var dt = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10) + days));
    var p = function(n){ return String(n).padStart(2, '0'); };
    return dt.getUTCFullYear() + '-' + p(dt.getUTCMonth() + 1) + '-' + p(dt.getUTCDate());
  }
  /** 카드 날짜를 포함하는 연속 14일 구간인지. start부터 start+13일까지. */
  function plannerSafetyWindowContains(cardYmd, otherYmd){
    var diff = plannerYmdDiffDays(cardYmd, otherYmd);
    return diff != null && Math.abs(diff) <= (PLANNER_LINT.SAFETY_WINDOW_DAYS - 1);
  }
  function plannerSafetyRowHasPhrase_(row){
    if(!row) return false;
    if(row.hasSafety != null) return !!row.hasSafety;
    var content = row.content && typeof row.content === 'object' ? row.content : {};
    if(row.sourceNote && !content.sourceNote){
      content = Object.assign({}, content, { sourceNote: row.sourceNote });
    } else if(row.draft && row.draft.sourceNote && !content.sourceNote){
      content = Object.assign({}, content, { sourceNote: row.draft.sourceNote });
    }
    return plannerContentHasSafetyPhrase(content);
  }
  /**
   * 카드 날짜를 포함하는 모든 연속 14일 구간을 보고, 문구가 들어간 카드가 가장 많은 구간의 건수를 쓴다.
   * 한 카드의 여러 채널에 있어도 1건. 현재 카드는 otherCount에서 뺀다.
   */
  function plannerSafetyPhraseWindowCount(cards, current){
    current = current || {};
    var currentId = String(current.id || (current.draft && current.draft.id) || '');
    var cardYmd = current.ymd || plannerDraftCardYmd(current.draft || current);
    var empty = {
      ymd: cardYmd,
      count: 0,
      otherCount: 0,
      limit: PLANNER_LINT.SAFETY_CARD_LIMIT,
      windowDays: PLANNER_LINT.SAFETY_WINDOW_DAYS,
      windowStart: '',
      windowEnd: '',
      overLimit: false,
      allowKeep: true,
      cardIds: [],
      currentHasPhrase: false
    };
    if(!cardYmd) return empty;
    var hits = [];
    var seen = {};
    (cards || []).forEach(function(row){
      if(!row) return;
      var id = String(row.id || (row.draft && row.draft.id) || '');
      var ymd = row.ymd || plannerDraftCardYmd(row.draft || row);
      if(!ymd || !plannerSafetyRowHasPhrase_(row)) return;
      var key = id || ('anon-' + hits.length);
      if(seen[key]) return;
      seen[key] = true;
      hits.push({ id: key, ymd: ymd, current: !!(currentId && id === currentId) });
    });
    var currentContent = current.content;
    if(currentContent || current.sourceNote){
      var curBlob = currentContent && typeof currentContent === 'object' ? Object.assign({}, currentContent) : {};
      if(current.sourceNote && !curBlob.sourceNote) curBlob.sourceNote = current.sourceNote;
      if(plannerContentHasSafetyPhrase(curBlob)){
        var curKey = currentId || 'current';
        if(!seen[curKey]){
          seen[curKey] = true;
          hits.push({ id: curKey, ymd: cardYmd, current: true });
        } else {
          hits.forEach(function(hit){ if(hit.id === curKey) hit.current = true; });
        }
      }
    }
    var currentHasPhrase = hits.some(function(hit){ return hit.current; });
    var bestCount = 0;
    var bestOther = 0;
    var bestStart = plannerAddDaysYmd(cardYmd, 1 - PLANNER_LINT.SAFETY_WINDOW_DAYS);
    var bestIds = [];
    var offset;
    for(offset = 1 - PLANNER_LINT.SAFETY_WINDOW_DAYS; offset <= 0; offset++){
      var start = plannerAddDaysYmd(cardYmd, offset);
      var end = plannerAddDaysYmd(start, PLANNER_LINT.SAFETY_WINDOW_DAYS - 1);
      var ids = [];
      var others = 0;
      hits.forEach(function(hit){
        if(hit.ymd < start || hit.ymd > end) return;
        ids.push(hit.id);
        if(!hit.current) others += 1;
      });
      if(ids.length > bestCount || (ids.length === bestCount && others > bestOther)){
        bestCount = ids.length;
        bestOther = others;
        bestStart = start;
        bestIds = ids;
      }
      if(others > bestOther && ids.length >= bestCount){
        bestOther = others;
      }
    }
    // 다른 카드 한도는 현재 카드를 포함한 최대 구간과 별도로, 다른 카드만의 최대 건수를 쓴다.
    var maxOther = 0;
    for(offset = 1 - PLANNER_LINT.SAFETY_WINDOW_DAYS; offset <= 0; offset++){
      var startOther = plannerAddDaysYmd(cardYmd, offset);
      var endOther = plannerAddDaysYmd(startOther, PLANNER_LINT.SAFETY_WINDOW_DAYS - 1);
      var otherN = 0;
      hits.forEach(function(hit){
        if(hit.current) return;
        if(hit.ymd < startOther || hit.ymd > endOther) return;
        otherN += 1;
      });
      if(otherN > maxOther) maxOther = otherN;
    }
    return {
      ymd: cardYmd,
      count: bestCount,
      otherCount: maxOther,
      limit: PLANNER_LINT.SAFETY_CARD_LIMIT,
      windowDays: PLANNER_LINT.SAFETY_WINDOW_DAYS,
      windowStart: bestStart,
      windowEnd: plannerAddDaysYmd(bestStart, PLANNER_LINT.SAFETY_WINDOW_DAYS - 1),
      overLimit: currentHasPhrase && bestCount > PLANNER_LINT.SAFETY_CARD_LIMIT,
      allowKeep: maxOther < PLANNER_LINT.SAFETY_CARD_LIMIT,
      cardIds: bestIds,
      currentHasPhrase: currentHasPhrase
    };
  }
  function plannerNewsBodyCore(text){
    return String(text == null ? '' : text).replace(/\r\n?/g, '\n')
      .replace(/약수역 3분 · 작전역 2분 · 1:1 예약제/g, '')
      .replace(/약수역 3분 · 1:1 예약제/g, '')
      .replace(/작전역 2분 · 1:1 예약제/g, '')
      .replace(/힐자계 힐링센터 · 커뮤니티 도서관 옆 · 1:1 예약제/g, '')
      .replace(/하다가 불편하면 바로 멈추세요\.?/g, '')
      .replace(/프로필 링크에서 온라인 문진으로 확인해 보세요\.?/g, '')
      .replace(/톡톡으로 문의해 주세요\.?/g, '')
      .replace(/카카오 채널로 문의해 주세요\.?/g, '')
      .replace(/채팅으로 문의해 주세요\.?/g, '')
      .replace(/과정 신청으로 이어가 주세요\.?/g, '')
      .trim();
  }
  function plannerNewsLooksSelfCare(text){
    var t = String(text == null ? '' : text);
    return /(셀프\s*케어|살펴보|관찰|스트레칭|자세|자극|기능운동|동작)/.test(t);
  }
  function plannerNewsSentenceCount(text){
    return String(text == null ? '' : text).split(/[.。!?]+/).map(function(s){ return s.trim(); }).filter(Boolean).length;
  }
  function plannerNewsMinSentences(channel){
    if(channel === 'kakao') return 3;
    if(channel === 'karrot') return 3;
    if(channel === 'apartner') return 3;
    return 4;
  }
  var PLANNER_APARTNER_END = '힐자계 힐링센터 · 커뮤니티 도서관 옆 · 1:1 예약제';
  function plannerNewsHasWeeklyGreeting(text){
    return /매주\s*(한\s*번|한번)?\s*(나눠|나누어|인사)|매주\s*한\s*번\s*나눠드려요/.test(String(text || ''));
  }
  function plannerLintNewsItem(channel, item, catId, fieldVisible, add){
    if(!item || typeof item !== 'object') return;
    var title = String(item.title || '');
    var body = String(item.body || '');
    var cta = String(item.cta || '');
    var blob = title + '\n' + body + '\n' + cta;
    if(!blob.trim()) return;
    if(fieldVisible('news', channel + '.body') || fieldVisible('news', channel + '.cta') || fieldVisible('news', channel + '.title')){
      if(/프로필\s*링크/.test(blob) || /온라인\s*문진/.test(blob)){
        add('news', channel + '.cta', 'news-cta', '소식 채널에는 프로필 링크·온라인 문진 문구를 쓰지 않아요. 네이버는 톡톡, 카카오는 채널, 당근은 채팅으로 안내해요', blob.slice(0, 80));
      }
      if(/https?:\/\//i.test(blob)){
        add('news', channel + '.body', 'news-cta', '소식 본문에는 URL을 넣지 않아요', blob.slice(0, 80));
      }
    }
    if(channel === 'apartner'){
      if((fieldVisible('news', 'apartner.body') || fieldVisible('news', 'apartner.title') || fieldVisible('news', 'apartner.cta')) && plannerNewsHasWeeklyGreeting(blob)){
        add('news', 'apartner.body', 'news-apartner', '아파트너에는 「매주 한 번 나눠드려요」 같은 주기성 인사 문구를 넣지 않아요', blob.slice(0, 80));
      }
      if(fieldVisible('news', 'apartner.body') && body.trim() && parseInt(catId, 10) === 1){
        var lastLine = '';
        body.replace(/\r\n?/g, '\n').split('\n').forEach(function(line){
          if(String(line || '').trim()) lastLine = String(line).trim();
        });
        if(lastLine !== PLANNER_APARTNER_END){
          add('news', 'apartner.body', 'news-apartner', '아파트너 본문 마지막 줄은 「' + PLANNER_APARTNER_END + '」여야 해요', lastLine.slice(0, 80));
        }
      }
    }
    if(fieldVisible('news', channel + '.body') && body.trim()){
      var core = plannerNewsBodyCore(body);
      var chars = core.replace(/\s+/g, '').length;
      var sentences = plannerNewsSentenceCount(core);
      var minSent = plannerNewsMinSentences(channel);
      if(plannerNewsLooksSelfCare(blob) && chars > 0 && (chars < 90 || sentences < minSent)){
        add('news', channel + '.body', 'news-thin', '소식 본문이 짧아요. 확인할 항목과 살펴보는 이유를 문단으로 나눠 적어 주세요', core.slice(0, 80));
      }
      if(plannerNewsLooksSelfCare(blob)){
        var hasItems = /(발|무릎|어깨|머리|골반|허리|목|고개|항목|위치|방향|높이|기울)/.test(core) || /\d+[.)]/.test(core);
        var hasWhy = /(왜|이유|목적|때문|살펴보|확인하|첫걸음|그래서)/.test(core);
        if(!hasItems) add('news', channel + '.body', 'news-thin', '독자가 무엇을 확인해야 하는지 구체 항목이 없어요', core.slice(0, 80));
        if(!hasWhy) add('news', channel + '.body', 'news-thin', '왜 살펴보는지 목적이 드러나지 않아요', core.slice(0, 80));
      }
      var coreLines = core.split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
      if(coreLines.length >= 3 && core.indexOf('\n\n') < 0){
        add('news', channel + '.body', 'news-space', '소식 문단 사이에 빈 줄이 없어요', coreLines[0]);
      }
      var observe = plannerNewsLooksObserveOnly(title + '\n' + body);
      var hasSafety = plannerLintHasPhrase(body, PLANNER_LINT.SAFETY);
      if(observe && hasSafety){
        add('news', channel + '.body', 'safety', '관찰만 하는 글에는 「하다가 불편하면 바로 멈추세요」를 넣지 않아요', findNewsExcerpt_(body, '멈추세요'));
      } else if(hasSafety && (parseInt(catId, 10) === 0 || parseInt(catId, 10) === 1 || parseInt(catId, 10) === 2) && !plannerNewsHasFollowAlongAction(title + '\n' + body) && !observe){
        add('news', channel + '.body', 'safety', '따라 하는 동작이 없는 소식에는 「하다가 불편하면 바로 멈추세요」를 넣지 않아요');
      }
    }
    if(channel !== 'apartner' && fieldVisible('news', channel + '.cta') && cta.trim() && (parseInt(catId, 10) === 1 || parseInt(catId, 10) === 2)){
      var expect = PLANNER_NEWS_CTA[channel] || PLANNER_NEWS_CTA.naver;
      if(!plannerNewsCtaMatchesStandard(channel, cta) && !/과정 신청/.test(cta)){
        add('news', channel + '.cta', 'news-cta', '이 채널 CTA는 「' + expect + '」처럼 URL 없이 안내해요', cta.slice(0, 80));
      }
    }
  }
  function findNewsExcerpt_(text, needle){
    var src = String(text == null ? '' : text);
    var idx = src.indexOf(needle);
    if(idx < 0) return src.slice(0, 80);
    return src.slice(Math.max(0, idx - 20), idx + 40).trim();
  }
  var PLANNER_NUMBERED_ITEM_RE = /^\s*(?:\d+[.)]|[①②③④⑤⑥⑦⑧⑨⑩])\s+\S/;
  function plannerLintNumberedItems(text){
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    var lines = src.split('\n');
    var numbered = [];
    var i;
    for(i = 0; i < lines.length; i++){
      if(PLANNER_NUMBERED_ITEM_RE.test(lines[i])) numbered.push(i);
    }
    if(numbered.length < 2) return { missingBlank: false, clumped: false, excerpt: '' };
    var missingBlank = false;
    for(i = 1; i < numbered.length; i++){
      var gap = false;
      var j;
      for(j = numbered[i - 1] + 1; j < numbered[i]; j++){
        if(!String(lines[j] || '').trim()){ gap = true; break; }
      }
      if(!gap){ missingBlank = true; break; }
    }
    var clumped = numbered.length >= 2 && src.indexOf('\n\n') < 0;
    return { missingBlank: missingBlank, clumped: clumped || missingBlank, excerpt: String(lines[numbered[0]] || '').trim().slice(0, 80) };
  }
  function plannerLintLongMobileParas(text){
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    return src.split(/\n\s*\n/).some(function(chunk){
      var t = String(chunk || '').replace(/\s+/g, ' ').trim();
      if(t.length < 160) return false;
      var numbered = (t.match(/(?:^|\s)(?:\d+[.)]|[①②③④])/g) || []).length;
      return numbered >= 2 || t.length >= 220;
    });
  }

  var PLANNER_THREADS_UTM_START = '2026-12-26';
  var PLANNER_THREADS_COMMENT_MAX = 500;
  var PLANNER_THREADS_SINGLE_MAX = 280;

  var PLANNER_QUESTION_SUBHEAD_RE = /(?:을까요|ㄹ까요|일까요|까요)\s*[?？]\s*$/;
  /** 블로그 본문에서 한 줄짜리 질문형 소제목(「~까요?」)을 찾는다. 자가 점검 질문(~나요?)은 보지 않는다. */
  function plannerLintQuestionSubheads(text){
    var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    var hits = [];
    var seen = {};
    for(var i = 0; i < lines.length; i++){
      var raw = String(lines[i] || '').trim();
      if(!raw) continue;
      if(/^(?:[-•*]|\d+[.)]|[①②③④⑤⑥⑦⑧⑨⑩])\s+/.test(raw)) continue;
      var t = raw.replace(/^#{1,6}\s+/, '').replace(/^\*\*([^*]+)\*\*$/, '$1').trim();
      if(t.length < 4 || t.length > 44) continue;
      if(!PLANNER_QUESTION_SUBHEAD_RE.test(t)) continue;
      var prev = i > 0 ? String(lines[i - 1] || '').trim() : '';
      var next = i < lines.length - 1 ? String(lines[i + 1] || '').trim() : '';
      if(prev && next) continue; // 문단 안의 질문 문장은 소제목으로 보지 않는다
      if(seen[t]) continue;
      seen[t] = true;
      hits.push(t);
    }
    return hits;
  }

  var PLANNER_REPEAT_WORD_RULES = [
    { key: 'case', label: '사례', needle: '사례', re: /사례/g, min: 4 },
    { key: 'look', label: '살펴보다', needle: '살펴보', re: /살펴보(?:다|기|는|며|면)/g, min: 5 },
    { key: 'flow', label: '흐름', needle: '흐름', re: /흐름/g, min: 4 },
    // 「불편이·간편이·남편이·한편이」처럼 단어 안에 붙은 「편이」는 세지 않는다.
    // 띄어 쓴 「편이」와 「하는편이·나을편이」 같은 활용형만 「~편이」 말투로 본다.
    { key: 'pyeon', label: '~편이', needle: '편이', re: /(?:^|[\s([{"'“‘])편이(?=[\s.,!?。…)\]」』”’]|$|에요|입니다|예요)|[가-힣](?:는|은|을)편이(?=[\s.,!?。…)\]」』”’]|$|에요|입니다|예요)/g, min: 3 }
  ];
  /** 같은 글 안에서 「사례·살펴보다·흐름·~편이」가 지나치게 반복되는지 센다. */
  function plannerLintRepeatWords(text){
    var t = String(text == null ? '' : text);
    if(!t.trim()) return [];
    var hits = [];
    PLANNER_REPEAT_WORD_RULES.forEach(function(rule){
      var m = t.match(rule.re);
      if(m && m.length >= rule.min){
        hits.push({ key: rule.key, label: rule.label, needle: rule.needle, count: m.length, min: rule.min });
      }
    });
    return hits;
  }

  var PLANNER_IG_COURSE_CTA_RE = /(?:과정|모집|상세|신청|수업)\s*안내[^\n]{0,20}프로필\s*링크|프로필\s*링크(?:에서|의)\s*(?:확인|안내|신청)/;
  // 중간 다리 낱말: 모임·계정·수업·현장처럼 이 채널에서 이 이야기를 하는 이유를 드러내는 표현.
  var PLANNER_IG_BRIDGE_CUE_RE = /(모임|학회|함께\s*(?:성장|배우|이어|공부|고민|만들|해\s*온)|성장|커뮤니티|이\s*(?:계정|채널)|우리\s*(?:모임|계정|학회)|수업(?:에서|을|의)|강의(?:에서|를|의)|현장(?:에서|의)|배움|배우|배웁)/;
  // 「나누다」는 무언가를 나눠 주는 뜻(함께 나누는 자리)과 구분·분할의 뜻(둘로 나누어 진행합니다)에
  // 모두 쓰인다. 낱말만으로 「나누」를 잡으면 「~로 나누어 진행합니다」 같은 절차 문장이 브리지로 오인되므로,
  // 나눔·공유의 뜻이 분명할 때(함께·서로·같이 + 나누, 또는 나눌 거리(이야기·고민·경험…) + 나누)만 cue로 본다.
  var PLANNER_IG_BRIDGE_SHARE_RE = /(?:함께|서로|같이)\s*나(?:누|눠|눴|눕|눈|눌|눔)|(?:이야기|얘기|고민|경험|질문|생각|정보|노하우|사례|지식|의견|마음|기준|방법|팁|요령|비결|내용|조언)(?:를|을|도|가|이|는|과|와|랑|나)?\s*나(?:누|눠|눴|눕|눈|눌|눔)|나(?:누|눠|눴|눕|눈|눌|눔)(?:는|고|며)?\s*(?:이야기|얘기|자리|시간|모임|기회)/;
  function plannerLintInstaBridgeCue(prev){
    var p = String(prev == null ? '' : prev);
    return PLANNER_IG_BRIDGE_CUE_RE.test(p) || PLANNER_IG_BRIDGE_SHARE_RE.test(p);
  }
  /** 교육 인스타 캡션에서 과정 안내 CTA 바로 앞 문단에 중간 다리(왜 이 모임·계정에서 나누는지)가 있는지. 없으면 그 문단을 돌려준다. */
  function plannerLintInstaBridgeProblem(text){
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n').trim();
    if(!src) return '';
    var paras = src.split(/\n\s*\n/).map(function(p){ return p.trim(); }).filter(Boolean);
    var idx = -1;
    for(var i = 0; i < paras.length; i++){
      if(PLANNER_IG_COURSE_CTA_RE.test(paras[i])){ idx = i; break; }
    }
    if(idx < 0) return '';
    if(idx === 0) return '(바로 앞 문단 없음)';
    var prev = paras[idx - 1];
    if(plannerLintInstaBridgeCue(prev)) return '';
    return prev;
  }

  /** 비교용 문장 다듬기: 표기 기호·따옴표·끝 문장부호·줄바꿈을 걷어 낸다. */
  function plannerLintCompareText_(text){
    return plannerStripBlogMarkup(String(text == null ? '' : text))
      .replace(/\r\n?/g, '\n')
      .replace(/[“”‘’"'`]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[\s.?!。？！…]+$/g, '');
  }
  /** hook 같은 글에서 첫 문장을 꺼낸다(빈 줄로 나눈 첫 블록의 첫 문장). */
  function plannerLintFirstSentence(text){
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n').trim();
    if(!src) return '';
    var block = src.split(/\n\s*\n/)[0].replace(/\s+/g, ' ').trim();
    var m = /^[\s\S]*?[.!?。？！](?=\s|$)/.exec(block);
    return (m ? m[0] : block).trim();
  }
  /** 글자 차이 수(Levenshtein). max를 넘으면 -1. */
  function plannerLintEditDistance_(a, b, max){
    a = String(a || ''); b = String(b || '');
    if(a === b) return 0;
    if(Math.abs(a.length - b.length) > max) return -1;
    var prev = [], cur = [], i, j;
    for(j = 0; j <= b.length; j++) prev[j] = j;
    for(i = 1; i <= a.length; i++){
      cur[0] = i;
      var rowMin = i;
      for(j = 1; j <= b.length; j++){
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        var v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        cur[j] = v;
        if(v < rowMin) rowMin = v;
      }
      if(rowMin > max) return -1;
      var tmp = prev; prev = cur; cur = tmp;
    }
    return prev[b.length] <= max ? prev[b.length] : -1;
  }
  /** 두 문장이 갈라진 자리 주변을 잘라 보여 준다. */
  function plannerLintDiffSnippet_(a, b, which){
    var i = 0, j = 0;
    var minLen = Math.min(a.length, b.length);
    while(i < minLen && a.charAt(i) === b.charAt(i)) i++;
    while(j < a.length - i && j < b.length - i && a.charAt(a.length - 1 - j) === b.charAt(b.length - 1 - j)) j++;
    var src = which === 'b' ? b : a;
    var start = Math.max(0, i - 4);
    var end = Math.min(src.length, src.length - j + 4);
    return src.slice(start, end).trim() || src.slice(0, 14);
  }
  /**
   * blog.observeSentence와 blog.hook 첫 문장이 같은 문장을 옮겨 쓴 수준으로 거의 같은데
   * 조사·어미가 어긋난 경우를 찾는다(예: observeSentence 「방향이랑」 ↔ hook 「방향과」).
   * 문장이 아예 다르면 불일치가 아니다. 다르면 양쪽에서 갈라진 부분을 돌려준다.
   */
  function plannerLintObserveHookMismatch(observeSentence, hook){
    var obsRaw = String(observeSentence == null ? '' : observeSentence).trim();
    var hookRaw = String(hook == null ? '' : hook).trim();
    if(!obsRaw || !hookRaw) return '';
    var obs = plannerLintCompareText_(obsRaw);
    var hookFirst = plannerLintFirstSentence(hookRaw);
    var hk = plannerLintCompareText_(hookFirst);
    if(!obs || !hk || obs === hk) return '';
    var longer = Math.max(obs.length, hk.length);
    if(longer < 12) return '';
    // 조사 하나·어미 하나가 바뀐 정도만 「같은 문장의 불일치」로 본다.
    var maxDist = Math.min(6, Math.max(2, Math.floor(longer * 0.12)));
    var dist = plannerLintEditDistance_(obs, hk, maxDist);
    if(dist <= 0) return '';
    return {
      distance: dist,
      observe: plannerLintDiffSnippet_(obs, hk, 'a'),
      hook: plannerLintDiffSnippet_(obs, hk, 'b'),
      observeSentence: obsRaw,
      hookFirst: hookFirst
    };
  }

  /** 댓글 한 덩어리에 링크만 있고 설명이 너무 짧으면 그 덩어리를 돌려준다. */
  function plannerLintThreadsLinkOnlyPart(part){
    var src = String(part == null ? '' : part);
    if(!plannerThreadsExtractUrls(src).length) return '';
    var desc = src.replace(/https?:\/\/[^\s)）]+/gi, '').replace(/[\s:：·•\-–—,.!?~()[\]{}"'“”‘’\/]+/g, '');
    if(desc.length >= 12) return '';
    return src.replace(/\s+/g, ' ').trim();
  }

  function plannerThreadsCommentParts(text){
    return String(text == null ? '' : text).split(/\n\s*\n/).map(function(x){ return x.trim(); }).filter(Boolean);
  }
  function plannerThreadsExtractUrls(text){
    return String(text == null ? '' : text).match(/https?:\/\/[^\s)）]+/gi) || [];
  }
  function plannerThreadsUrlHasUtm(url, contentKey){
    var u = String(url || '');
    return /(?:^|[?&])utm_source=threads(?:#|&|$)/i.test(u)
      && /(?:^|[?&])utm_medium=social(?:#|&|$)/i.test(u)
      && new RegExp('(?:^|[?&])utm_content=' + contentKey + '(?:#|&|$)', 'i').test(u);
  }
  function plannerThreadsUtmRequired(draftDate){
    var d = String(draftDate || '').trim();
    if(/^\d{4}-\d{2}-\d{2}$/.test(d) && d < PLANNER_THREADS_UTM_START) return false;
    return true;
  }
  function plannerThreadsHasCommentLabel(text){
    return /\[댓글(?:\s*\d+)?\]/.test(String(text == null ? '' : text));
  }

  /**
   * 생성 뒤 자동 검사. 고칠 곳 목록을 돌려준다(빈 배열 = 문제 없음).
   * input.visible 이 있으면 그 채널·칸만 본다(숨은 draft·예전 칸·말미 고정문 오탐 방지).
   * 금지어 목록은 planner-banned-words.js (PlannerBannedWords) 한곳.
   */
  function plannerLintContent(input){
    input = input || {};
    var catId = parseInt(input.catId, 10);
    var issues = [];
    var visible = input.visible || null;
    var BW = (typeof PlannerBannedWords !== 'undefined') ? PlannerBannedWords : null;
    function fieldVisible(channel, field){
      if(!visible) return true;
      var list = visible[channel];
      if(!list) return false;
      return list.indexOf(field) >= 0;
    }
    function add(channel, field, code, msg, excerpt){
      var row = { channel: channel, field: field, code: code, msg: msg };
      if(excerpt) row.excerpt = String(excerpt).replace(/\s+/g, ' ').trim().slice(0, 120);
      issues.push(row);
    }
    var FORBID = BW && BW.FORBID ? BW.FORBID : [];
    var CAUTION = BW && BW.cautionList ? BW.cautionList()
      : (BW && BW.CAUTION ? BW.CAUTION : []);
    var programCat = plannerLintProgramCat(input);
    var wordPolicy = plannerLintWordPolicy(programCat);
    function eachLine(text, fn){
      String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n').forEach(fn);
    }
    function findExcerpt_(text, needle){
      var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
      var idx = src.indexOf(needle);
      if(idx < 0) return '';
      var lineStart = src.lastIndexOf('\n', idx);
      var lineEnd = src.indexOf('\n', idx);
      if(lineStart < 0) lineStart = 0; else lineStart += 1;
      if(lineEnd < 0) lineEnd = src.length;
      return src.slice(lineStart, lineEnd).trim();
    }
    /**
     * 교육 인스타(CMT·IFC·Re:Al)의 중간 다리(ig-bridge) 점검. 캡션(insta.caption)과 릴스 게시 본문(insta.reelCaption)을
     * 따로 보고, 어느 칸에서 걸렸는지 필드 이름(caption / reelCaption)을 붙여 알린다.
     */
    function checkInstaBridge(field, text, stripped){
      if(!(catId === 3 || catId === 4 || catId === 5)) return;
      var src = stripped != null ? String(stripped) : plannerStripBlogMarkup(String(text == null ? '' : text));
      if(!src.trim()) return;
      var bridgePrev = plannerLintInstaBridgeProblem(src);
      if(!bridgePrev) return;
      var label = field === 'reelCaption' ? '릴스 캡션(reelCaption)' : '인스타 캡션(caption)';
      add('insta', field, 'ig-bridge', label + ': 「과정 안내는 프로필 링크」 CTA 앞에 왜 이 모임·계정에서 이 이야기를 나누는지 중간 다리 1줄을 넣어 보세요', bridgePrev);
    }
    function checkText(channel, field, text, o){
      o = o || {};
      if(!fieldVisible(channel, field)) return;
      // 금지어·어투 점검은 표기 기호(**, > , ---)를 뺀 본문 기준
      var t = plannerStripBlogMarkup(String(text == null ? '' : text));
      if(!t.trim()) return;
      eachLine(t, function(line){
        var bare = BW && BW.isBareGyojung ? BW.isBareGyojung(line) : (/교정/.test(line) && !/(과정|학회)/.test(line));
        if(bare) add(channel, field, 'forbidden', '「교정」은 과정명·학회명에서만 써요', line);
      });
      // 「진료」 포함 금지어는 예외 없이 모두 잡는다(병원 진료도 포함).
      FORBID.forEach(function(w){
        if(t.indexOf(w) >= 0) add(channel, field, 'forbidden', '금지어 「' + w + '」', findExcerpt_(t, w));
      });
      // 통증·치료는 금지어가 아니다. 프로그램이 있을 때만, 도수·CMT는 경고하지 않는다.
      // 직업·면허 명칭(물리치료사·도수치료사 등) 안의 「치료」는 오탐이므로 빼고 본다.
      if(wordPolicy && wordPolicy.treat === 'warn'){
        var hasTreatClaim = (BW && BW.hasTreatmentClaim) ? BW.hasTreatmentClaim(t) : (t.indexOf('치료') >= 0);
        if(hasTreatClaim) add(channel, field, 'warn', '「치료」는 도수·CMT 글에서만 써요', findExcerpt_(t, '치료'));
      }
      if(wordPolicy && wordPolicy.pain === 'info' && t.indexOf('통증') >= 0){
        add(channel, field, 'info', '「통증」은 이 프로그램에서 조심해서 쓰세요', findExcerpt_(t, '통증'));
      }
      CAUTION.forEach(function(entry){
        var word = entry && entry.word;
        if(!word || word === '치료' || t.indexOf(word) < 0) return;
        var okCh = BW && BW.channelAllowsCaution
          ? BW.channelAllowsCaution(channel, entry)
          : ((entry.channels || []).indexOf(channel) >= 0);
        if(!okCh) return;
        add(channel, field, 'caution', '주의 「' + word + '」(광고·소식에서는 피하세요)', findExcerpt_(t, word));
      });
      eachLine(t, function(line){
        if(/대부분|반드시/.test(line) || (/항상/.test(line) && !/시작은 항상 나로부터/.test(line))){
          add(channel, field, 'strong', '근거를 단정하는 말(대부분·반드시·항상)', line);
        }
      });
      if(!o.allowUrl && /https?:\/\//i.test(t)) add(channel, field, 'url', (channel === 'blog' && field === 'cta') ? 'blog.cta에 URL이 있어요 — CTA에는 주소를 넣지 않아요(링크는 말미 링크가 붙입니다)' : '본문에 URL이 있어요(링크는 말미 링크 칸에만)', findExcerpt_(t, 'http'));
      if(!o.allowEmoji){
        var em = t.match(/\p{Extended_Pictographic}/gu);
        if(em && em.length) add(channel, field, 'emoji', '이모지가 있어요(인스타 훅 끝 1개만 허용)', t.slice(0, 80));
      }
      if(catId === 0 || catId === 3){
        if(/회원/.test(t)) add(channel, field, 'honorific', '이 카테고리는 「환자」를 써요(「회원」이 남아 있어요)', findExcerpt_(t, '회원'));
      } else if(catId === 1 || catId === 2 || catId === 4 || catId === 5){
        if(/환자/.test(t)) add(channel, field, 'honorific', '이 카테고리는 「회원」을 써요(「환자」가 남아 있어요)', findExcerpt_(t, '환자'));
      }
      if(plannerLintStudyCiteMissingResult(t)){
        add(channel, field, 'info', '논문·연구를 인용했다면 핵심 결과(주요 수치·결론)도 함께 적어 주세요', t.slice(0, 80));
      }
      if(channel === 'blog' || channel === 'insta' || channel === 'threads'){
        plannerLintAiVoiceHits(t).forEach(function(hit){
          add(channel, field, 'warn', 'AI 특유의 상투적 감성 어투나 기계적인 질문형 소제목이 있어요', hit);
        });
      }
      if(channel === 'blog' || channel === 'insta' || channel === 'threads' || channel === 'reel'){
        plannerLintRepeatWords(t).forEach(function(hit){
          add(channel, field, 'info', '「' + hit.label + '」가 ' + hit.count + '번 나와요. 같은 말은 줄이고 다른 표현으로 다듬어 주세요', findExcerpt_(t, hit.needle) || hit.label);
        });
      }
      if(channel === 'insta' && field === 'caption' && (catId === 3 || catId === 4 || catId === 5)){
        checkInstaBridge('caption', text, t);
      }
      var snsPlain = (channel === 'insta' && field === 'caption')
        || (channel === 'threads' && (field === 'comment' || field === 'body'))
        || (channel === 'reel' && field === 'caption');
      if(snsPlain && plannerLintStudyCiteBuriedResult(t)){
        add(channel, field, 'info', '연구 설계와 핵심 결과를 한 긴 문단에 붙이지 말고, 빈 줄로 나눈 [연구 결과] 블록에 적어 주세요', t.slice(0, 80));
      }
      var generalAudience = !(catId === 3 || catId === 4 || catId === 5);
      if(snsPlain && generalAudience && plannerLintStudyCiteHardStats(t)){
        add(channel, field, 'info', '일반인 글에서는 중앙값·HR 같은 통계 약어를 쉬운 말과 핵심 수치로 풀어 주세요', t.slice(0, 80));
      }
    }
    var b = input.blog;
    if(b){
      ['title', 'problem', 'selfCare', 'explanation', 'hook', 'draft', 'cta', 'closing', 'references'].forEach(function(k){
        if(typeof b[k] === 'string') checkText('blog', k, b[k]);
      });
      if(typeof b.outlineText === 'string') checkText('blog', 'outline', b.outlineText);
      else if(Array.isArray(b.outline)) checkText('blog', 'outline', b.outline.join('\n'));
      ['problem', 'selfCare', 'explanation', 'hook', 'draft', 'cta'].forEach(function(k){
        if(!fieldVisible('blog', k) || typeof b[k] !== 'string' || !String(b[k]).trim()) return;
        var numbered = plannerLintNumberedItems(b[k]);
        if(numbered.missingBlank) add('blog', k, 'blog-space', '번호 목록·단계 항목 사이에 빈 줄이 없어요', numbered.excerpt);
        if(plannerLintLongMobileParas(b[k])) add('blog', k, 'blog-space', '긴 문단이 한 덩어리로 뭉쳐 모바일에서 읽기 어려워요', String(b[k]).replace(/\s+/g, ' ').trim().slice(0, 80));
      });
      var subSrc = [];
      ['problem', 'selfCare', 'explanation', 'hook', 'draft'].forEach(function(k){
        if(fieldVisible('blog', k) && typeof b[k] === 'string') subSrc.push(b[k]);
      });
      if(fieldVisible('blog', 'outline')){
        if(typeof b.outlineText === 'string' && b.outlineText) subSrc.push(b.outlineText);
        else if(Array.isArray(b.outline)) subSrc.push(b.outline.join('\n'));
      }
      var qSubs = plannerLintQuestionSubheads(subSrc.join('\n\n'));
      if(qSubs.length >= 2){
        var qField = ['explanation', 'draft', 'problem', 'selfCare', 'hook', 'outline'].filter(function(k){ return fieldVisible('blog', k); })[0] || 'draft';
        add('blog', qField, 'subhead-question', '질문형 소제목이 ' + qSubs.length + '개 있어요. 서술형 소제목으로 바꿔 보세요', qSubs[0]);
      }
      // observeSentence와 hook 첫 문장이 같은 문장인데 조사·어미가 어긋난 경우(1/5 「방향이랑」 ↔ 「방향과」).
      if(fieldVisible('blog', 'hook')){
        var obsMismatch = plannerLintObserveHookMismatch(b.observeSentence, b.hook);
        if(obsMismatch){
          add('blog', 'observeSentence', 'observe-hook', 'blog.observeSentence와 blog.hook 첫 문장이 거의 같은데 조사·어미가 달라요(「' + obsMismatch.observe + '」 ↔ 「' + obsMismatch.hook + '」). 같은 문장이 되게 한쪽을 맞춰 주세요', obsMismatch.observeSentence);
        }
      }
    }
    var ig = input.insta;
    if(ig){
      var hook = String(ig.hook || '').trim();
      var hookEm = hook.match(/\p{Extended_Pictographic}/gu) || [];
      if(fieldVisible('insta', 'hook')){
        if(hookEm.length > 1) add('insta', 'hook', 'emoji', '훅의 이모지는 끝에 1개만 넣어요', hook);
        else if(hookEm.length === 1 && !/\p{Extended_Pictographic}️?\s*$/u.test(hook)) add('insta', 'hook', 'emoji', '훅의 이모지는 맨 끝에 와야 해요', hook);
      }
      checkText('insta', 'hook', hook.replace(/\p{Extended_Pictographic}️?\s*$/u, ''), {});
      checkText('insta', 'caption', ig.caption, {});
      if(typeof ig.reelCaption === 'string') checkText('reel', 'caption', ig.reelCaption, {});
      // 릴스 게시 본문(insta.reelCaption)도 같은 중간 다리 규칙을 본다. 비어 있지 않은 릴스 캡션만.
      if(typeof ig.reelCaption === 'string' && ig.reelCaption.trim()
        && (fieldVisible('reel', 'caption') || fieldVisible('insta', 'caption'))){
        checkInstaBridge('reelCaption', ig.reelCaption);
      }
      if(fieldVisible('insta', 'hashtags')){
        var tags = Array.isArray(ig.hashtags) ? ig.hashtags.filter(Boolean) : [];
        var inline = (String(ig.caption || '').match(/#[^\s#]+/g) || []);
        var tagCount = Math.max(tags.length, inline.length);
        if(!tagCount) add('insta', 'hashtags', 'hashtag', '해시태그(#)가 없어요');
        else if(tagCount < 6 || tagCount > 8) add('insta', 'hashtags', 'hashtag', '해시태그는 6~8개예요(지금 ' + tagCount + '개)');
      }
    }
    var th = input.threads;
    if(th){
      checkText('threads', 'body', th.body, { allowUrl: true });
      checkText('threads', 'comment', th.comment, { allowUrl: true });
      var commentParts = plannerThreadsCommentParts(th.comment);
      var n = commentParts.length;
      var singlePost = fieldVisible('threads', 'comment') && !String(th.comment || '').trim() && String(th.body || '').trim();
      if(fieldVisible('threads', 'comment') && String(th.comment || '').trim() && (n < 2 || n > 4)){
        add('threads', 'comment', 'count', '타래 댓글은 2~4개여야 하는데 ' + n + '개예요. 단일 글이면 댓글 칸을 비워 주세요');
      }
      commentParts.forEach(function(part, idx){
        if(part.length > PLANNER_THREADS_COMMENT_MAX){
          add('threads', 'comment', 'comment-len', '댓글 ' + (idx + 1) + '이 500자를 넘어요(지금 ' + part.length + '자)', part.slice(0, 80));
        }
        if(fieldVisible('threads', 'comment')){
          var linkOnly = plannerLintThreadsLinkOnlyPart(part);
          if(linkOnly){
            add('threads', 'comment', 'threads-link', '링크만 있는 댓글 ' + (idx + 1) + '에는 어떤 내용인지 한 문장 설명을 붙여 주세요', linkOnly);
          }
        }
      });
      if(fieldVisible('threads', 'body') && plannerThreadsHasCommentLabel(th.body)){
        add('threads', 'body', 'comment-label', '본문에 [댓글] 라벨을 넣지 마세요', findExcerpt_(th.body, '[댓글'));
      }
      if(fieldVisible('threads', 'comment') && plannerThreadsHasCommentLabel(th.comment)){
        add('threads', 'comment', 'comment-label', '댓글에 [댓글] 라벨을 넣지 마세요', findExcerpt_(th.comment, '[댓글'));
      }
      if(singlePost && String(th.body).trim().length > PLANNER_THREADS_SINGLE_MAX){
        add('threads', 'body', 'info', '단일 글 본문은 200자 안팎이에요(지금 ' + String(th.body).trim().length + '자)', String(th.body).trim().slice(0, 80));
      }
      if(!singlePost && fieldVisible('threads', 'body') && String(th.body || '').trim() && String(th.body).trim().split('\n').filter(function(x){ return x.trim(); }).length > 1){
        add('threads', 'body', 'body-lines', '본문은 한 줄이어야 해요', String(th.body).trim().slice(0, 80));
      }
      if(plannerThreadsUtmRequired(input.draftDate)){
        plannerThreadsExtractUrls(th.body).forEach(function(url){
          if(!plannerThreadsUrlHasUtm(url, 'main_link')){
            add('threads', 'body', 'utm', '본문 외부 링크에는 utm_source=threads&utm_medium=social&utm_content=main_link 를 붙여 주세요', url.slice(0, 80));
          }
        });
        plannerThreadsExtractUrls(th.comment).forEach(function(url){
          if(!plannerThreadsUrlHasUtm(url, 'reply_link')){
            add('threads', 'comment', 'utm', '댓글 외부 링크에는 utm_source=threads&utm_medium=social&utm_content=reply_link 를 붙여 주세요', url.slice(0, 80));
          }
        });
      }
    }
    var news = input.news;
    if(news && typeof news === 'object'){
      ['naver', 'kakao', 'karrot', 'apartner'].forEach(function(ch){
        var item = news[ch];
        if(!item || typeof item !== 'object') return;
        ['title', 'body', 'cta'].forEach(function(k){
          if(typeof item[k] === 'string') checkText('news', ch + '.' + k, item[k]);
        });
        plannerLintNewsItem(ch, item, catId, fieldVisible, add);
      });
    }
    if(typeof input.ads === 'string') checkText('ads', 'copy', input.ads);
    else if(input.ads && typeof input.ads === 'object'){
      Object.keys(input.ads).forEach(function(k){
        if(typeof input.ads[k] === 'string') checkText('ads', k, input.ads[k]);
      });
    }
    var bodyLen = 0;
    if(b){
      var structured = !!(String(b.problem || '').trim() || String(b.selfCare || '').trim() || String(b.explanation || '').trim());
      var outlineSrc = (typeof b.outlineText === 'string' && b.outlineText) ? b.outlineText : (Array.isArray(b.outline) ? b.outline.join('\n') : '');
      var bodyParts = structured
        ? [
          fieldVisible('blog', 'problem') ? b.problem : '',
          fieldVisible('blog', 'selfCare') ? b.selfCare : '',
          fieldVisible('blog', 'explanation') ? b.explanation : '',
          fieldVisible('blog', 'cta') ? b.cta : ''
        ]
        : [
          fieldVisible('blog', 'hook') ? b.hook : '',
          fieldVisible('blog', 'outline') ? outlineSrc : '',
          fieldVisible('blog', 'draft') ? b.draft : '',
          fieldVisible('blog', 'cta') ? b.cta : ''
        ];
      bodyLen = plannerBlogBodyLength(bodyParts);
      if(bodyLen > 0){
        var dailyIntro = !!(input.dailyIntro || plannerLooksDailyIntroBlog([input.topic, input.angle, b.title, bodyParts.join('\n')].join('\n')));
        var lenState = plannerBlogLengthState(bodyLen, false, dailyIntro);
        if(bodyLen < PLANNER_LINT.BLOG_HARD_SHORT){
          add('blog', structured ? 'explanation' : 'draft', 'warn', '블로그 본문이 짧아요. 일상·소개 글도 500자 근처에서 끝내지 말고 900자 이상으로 충분한 맥락을 담아 주세요(지금 ' + bodyLen.toLocaleString() + '자)');
        } else if(lenState.state === 'short' || lenState.state === 'long'){
          add('blog', structured ? 'explanation' : 'draft', 'info', '참고: 블로그 본문이 ' + lenState.min.toLocaleString() + '~' + lenState.max.toLocaleString() + '자 밖이에요(지금 ' + bodyLen.toLocaleString() + '자). 경고는 아니에요');
        }
        var refsInView = !visible || !visible.blog || visible.blog.indexOf('references') >= 0;
        if(refsInView && (typeof b.references === 'string' || (visible && visible.blog && visible.blog.indexOf('references') >= 0))){
          if(plannerLintReferenceCount(typeof b.references === 'string' ? b.references : '') === 0){
            add('blog', 'references', 'references', '근거가 0편이에요');
          }
        }
      }
    }
    if(programCat != null && PLANNER_LINT.GENERAL.indexOf(programCat) >= 0){
      if(th){
        var threadText = String(th.body || '') + '\n' + String(th.comment || '');
        var threadHas = (fieldVisible('threads', 'body') && String(th.body || '').trim()) || (fieldVisible('threads', 'comment') && String(th.comment || '').trim());
        // 스레드는 안전 문구를 강제하지 않는다. 존댓말 문장이 있으면 반말만 허용한다.
        if(threadHas && plannerLintHasPhrase(threadText, PLANNER_LINT.SAFETY)){
          add('threads', 'body', 'safety', '쓰레드 안전 문구는 「' + PLANNER_LINT.SAFETY_THREADS + '」로 써요');
        }
      }
    }
    var hasWritten = bodyLen > 0
      || (ig && (String(ig.caption || '').trim() || String(ig.hook || '').trim()))
      || (th && (String(th.body || '').trim() || String(th.comment || '').trim()));
    if(hasWritten && input.thumb && typeof input.thumb === 'object'){
      var thumbIssue = plannerLintThumbIssue(input.thumb);
      if(thumbIssue) add('image', 'thumb', thumbIssue.code, thumbIssue.msg);
    }
    if(input.reviewStatus != null && String(input.reviewStatus).trim()){
      if(plannerNormalizeReviewStatus(input.reviewStatus) === 'scheduled' && !input.hasScheduleAt){
        add('card', 'schedule', 'schedule', '예약 완료인데 예약 일시가 없어요');
      }
    }
    var safetyWindow = input.safetyWindow;
    if(safetyWindow && safetyWindow.overLimit && safetyWindow.currentHasPhrase){
      var span = (safetyWindow.windowStart && safetyWindow.windowEnd) ? (safetyWindow.windowStart + '~' + safetyWindow.windowEnd) : '14일';
      add('card', 'safety', 'safety-quota', span + ' 구간에 「하다가 불편하면 바로 멈추세요」가 들어간 카드가 ' + safetyWindow.count + '건이에요. 14일에 많아야 ' + (safetyWindow.limit || PLANNER_LINT.SAFETY_CARD_LIMIT) + '건입니다');
    }
    if((catId === 3 || catId === 4 || catId === 5) && plannerContentHasSafetyPhrase(input)){
      add('card', 'safety', 'safety', '강사·교육 글에는 「하다가 불편하면 바로 멈추세요」를 넣지 않아요');
    }
    return issues;
  }

  function plannerMapHasTeamContent_(map){
    if(!map || typeof map !== 'object') return false;
    return Object.keys(map).some(function(k){
      var v = map[k];
      if(v == null || v === '' || v === false) return false;
      if(typeof v === 'object'){
        try {
          var dumped = JSON.stringify(v);
          return dumped !== '{}' && dumped !== '[]' && dumped !== 'null';
        } catch(eDump){ return true; }
      }
      return true;
    });
  }
  // 운영 매뉴얼에서 탭·접힘 같은 화면 상태를 뺀 팀 기록만 본다.
  function plannerOpsManualHasTeamContent(ops){
    if(ops && typeof ops === 'object' && ops.value && typeof ops.value === 'object' && !ops.notes && !ops.checked){
      ops = ops.value;
    }
    if(!ops || typeof ops !== 'object') return false;
    return plannerMapHasTeamContent_(ops.notes) ||
      plannerMapHasTeamContent_(ops.checked) ||
      plannerMapHasTeamContent_(ops.review) ||
      plannerMapHasTeamContent_(ops.keywordAds) ||
      plannerMapHasTeamContent_(ops.measure);
  }
  function plannerOpsManualTeamSnapshot(ops){
    if(ops && typeof ops === 'object' && ops.value && typeof ops.value === 'object' && !ops.notes && !ops.checked){
      ops = ops.value;
    }
    ops = ops && typeof ops === 'object' ? ops : {};
    return {
      notes: ops.notes || {},
      notesAt: ops.notesAt || {},
      checked: ops.checked || {},
      checkedAt: ops.checkedAt || {},
      review: ops.review || {},
      keywordAds: ops.keywordAds || {},
      measure: ops.measure || {},
      newBranchMeta: ops.newBranchMeta || {}
    };
  }
  /**
   * 화면을 그리다가 자동으로 만들어진 운영(ops) 빈 기본값인가.
   * 새 브라우저 세션(로컬 rev 0)에서 이런 값이 바뀐 것으로 잡혀 서버로 올라가는 것을 막는다.
   */
  function plannerOpsEmptyDefault(key, val){
    key = String(key || '');
    var v = val;
    if(v && typeof v === 'object' && Object.prototype.hasOwnProperty.call(v, 'value') && v.value !== undefined){
      v = v.value;
    }
    if(key.indexOf('ops:newBranchMeta:') === 0){
      return !String(v == null ? '' : v).trim();
    }
    if(key.indexOf('ops:keywordAds:') === 0){
      if(v == null) return true;
      if(typeof v !== 'object' || Array.isArray(v)) return false;
      var ks = Object.keys(v);
      for(var i = 0; i < ks.length; i++){
        var k = ks[i];
        if(k === 'report'){
          if(v[k] == null) continue;
          if(typeof v[k] === 'object' && !Object.keys(v[k]).length) continue;
          return false;
        }
        if(k === 'manual'){
          if(v[k] == null) continue;
          if(typeof v[k] === 'object' && !Array.isArray(v[k]) && !Object.keys(v[k]).length) continue;
          return false;
        }
        if(k === 'reviewDone' || k === 'reviewDraft'){
          if(v[k] == null) continue;
          if(typeof v[k] === 'object' && !Object.keys(v[k]).length) continue;
          return false;
        }
        return false;
      }
      return true;
    }
    return false;
  }
  /**
   * 첫 서버 pull이 아직 끝나지 않았는가. 로컬 rev가 0이고 pull 성공 기록도 없을 때 true.
   * 이 상태에서는 화면이 만든 빈 기본값을 동기화 대기열에 넣거나 자동 push하지 않는다.
   */
  function plannerSyncAwaitingFirstPull(spec){
    spec = spec || {};
    if(spec.pullDone) return false;
    if((parseInt(spec.rev, 10) || 0) > 0) return false;
    return true;
  }
  /**
   * 이전 세션의 legacy dirty 키(syncDirtyEntityKeys)를 outbox로 되살려 올려도 되는가.
   * 부팅 중 자동 승격은 금지한다. 최초 서버 pull이 성공했고(pullDone) 사용자가 수동 동기화를
   * 눌렀을 때(manual)만 허용한다. 로컬 rev > 0 인 구버전 저장본의 잔재도 예외가 없다.
   */
  function plannerSyncLegacyDirtyPromotable(spec){
    spec = spec || {};
    return spec.pullDone === true && spec.manual === true;
  }
  // 로컬이 비었거나 화면 상태만 다르면 서버 최신본을 받는다. 양쪽이 실제로 고친 경우만 묻는다.
  function plannerConflictAdoptServer(spec){
    spec = spec || {};
    if(spec.equivalent) return true;
    if(spec.uiOnly) return true;
    if(spec.localBlank && !spec.serverBlank) return true;
    return false;
  }

  // 카드를 열거나 탭만 바꾼 경우에는 저장하지 않는다. 칸을 직접 고쳤고 내용이 달라질 때만 저장한다.
  function plannerShouldPersistView(opts){
    opts = opts || {};
    if(!opts.userEdited) return false;
    if(!opts.afterFp) return true;
    if(!opts.beforeFp) return true;
    return opts.beforeFp !== opts.afterFp;
  }

  function plannerSuggestKeywordLines(text){
    var raw = String(text || '').replace(/```[a-z]*\n?/gi, '').replace(/```/g, '').trim();
    if(!raw) return [];
    var lines = raw.split(/\r?\n/).map(function(line){
      return line.replace(/^\s*(?:[-*•·]|\d+\s*[.)])\s*/, '').replace(/^["“「]|["”」]$/g, '').trim();
    }).filter(function(line){
      return line && !/^(?:아래|다음|제안|아이디어|키워드)\b.*[:：]$/.test(line);
    });
    if(lines.length === 1 && /[·|/]/.test(lines[0])){
      var parts = lines[0].split(/\s*[·|/]\s*/).map(function(part){ return part.trim(); }).filter(Boolean);
      if(parts.length > 1) lines = parts;
    }
    return lines.slice(0, 5);
  }

  function plannerLayoutFileListed(names){
    var i;
    for(i = 0; i < (names || []).length; i++){
      if(String(names[i] || '') === '_layout.json') return true;
    }
    return false;
  }

  function plannerExplicitPublishText(item){
    if(!item || typeof item !== 'object') return '';
    return String(item.finalText || '').trim();
  }

  function plannerConnectionDropped(message){
    var msg = String(message || '');
    return /연결이 닫|연결 닫|Failed to fetch|NetworkError|Load failed|ERR_CONNECTION|ECONNRESET|network error|The network connection was lost/i.test(msg);
  }

  // override:<카드ID> 는 카드 전체 교체가 아니라 칸 병합이다.
  // updatedAt 만 다른 값은 충돌로 치지 않는다.
  function plannerOverrideVolatile_(key){
    return key === 'updatedAt' || key === 'savedAt' || key === 'modifiedAt' || key === 'editedAt' ||
      key === 'lastEditedAt' || key === 'lastSavedAt' || key === 'localSavedAt' || key === 'syncedAt';
  }
  function plannerOverridePlain(value){
    if(!value || typeof value !== 'object' || Array.isArray(value)) return null;
    if(Object.prototype.hasOwnProperty.call(value, 'value') && value.value && typeof value.value === 'object' && !Array.isArray(value.value)){
      var keys = Object.keys(value);
      var wrapped = keys.indexOf('catId') >= 0 || (
        keys.length <= 3 &&
        keys.indexOf('step') < 0 &&
        keys.indexOf('series') < 0 &&
        keys.indexOf('inspectDone') < 0 &&
        keys.indexOf('reviewStatus') < 0 &&
        keys.indexOf('topic') < 0
      );
      if(wrapped) return plannerOverridePlain(value.value);
    }
    return value;
  }
  function plannerCopyOverrideFields(src, into){
    if(!src || typeof src !== 'object') return into;
    Object.keys(src).forEach(function(k){
      if(plannerOverrideVolatile_(k)) return;
      into[k] = src[k];
    });
    return into;
  }
  function plannerOverrideSame_(a, b){
    if(a === b) return true;
    if(a == null || b == null || typeof a !== 'object' || typeof b !== 'object') return false;
    if(Array.isArray(a) || Array.isArray(b)){
      try { return JSON.stringify(a) === JSON.stringify(b); } catch(e){ return false; }
    }
    var keys = {};
    Object.keys(a).forEach(function(k){ if(!plannerOverrideVolatile_(k)) keys[k] = true; });
    Object.keys(b).forEach(function(k){ if(!plannerOverrideVolatile_(k)) keys[k] = true; });
    var names = Object.keys(keys);
    var i;
    for(i = 0; i < names.length; i++){
      var k = names[i];
      var ha = Object.prototype.hasOwnProperty.call(a, k);
      var hb = Object.prototype.hasOwnProperty.call(b, k);
      if(ha !== hb) return false;
      if(!plannerOverrideSame_(a[k], b[k])) return false;
    }
    return true;
  }
  // 서버에 마지막으로 본 override 위에, 이 기기가 가진 칸과 이번 패치를 얹는다.
  // 패치에 없는 step·series·reviewDone 은 지우지 않는다.
  function plannerPrepareOverrideWrite(spec){
    spec = spec || {};
    var base = plannerOverridePlain(spec.base);
    var local = plannerOverridePlain(spec.local) || {};
    var patch = spec.patch && typeof spec.patch === 'object' ? spec.patch : null;
    var out = {};
    if(base) plannerCopyOverrideFields(base, out);
    plannerCopyOverrideFields(local, out);
    if(patch){
      Object.keys(patch).forEach(function(k){
        if(!k || plannerOverrideVolatile_(k)) return;
        out[k] = patch[k];
      });
    }
    var before = {};
    plannerCopyOverrideFields(local, before);
    if(plannerOverrideSame_(before, out)) return { changed: false, value: local };
    out.updatedAt = spec.updatedAt || new Date().toISOString();
    return { changed: true, value: out };
  }
  function plannerOverrideChangedFromBase_(row, base, key){
    var has = !!(row && Object.prototype.hasOwnProperty.call(row, key));
    if(!base) return has;
    var baseHas = Object.prototype.hasOwnProperty.call(base, key);
    if(has !== baseHas) return true;
    if(!has) return false;
    return !plannerOverrideSame_(row[key], base[key]);
  }
  // 리비전이 어긋나도 step/series 와 inspectDone 처럼 다른 칸이면 둘 다 남긴다.
  // 같은 칸을 양쪽이 다르게 고쳤으면 ok:false 로 선택 창에 남긴다.
  function plannerMergeOverrideConflict(spec){
    spec = spec || {};
    if(spec.serverDeleted) return { ok: false, reason: 'deleted', conflicts: ['deleted'] };
    var base = plannerOverridePlain(spec.base);
    var local = plannerOverridePlain(spec.local) || {};
    var server = plannerOverridePlain(spec.server) || {};
    var patchSet = {};
    var hasPatch = false;
    (Array.isArray(spec.patchKeys) ? spec.patchKeys : []).forEach(function(k){
      if(!k || plannerOverrideVolatile_(k)) return;
      patchSet[k] = true;
      hasPatch = true;
    });
    function wantsLocal(k){
      if(hasPatch) return !!patchSet[k];
      return plannerOverrideChangedFromBase_(local, base, k);
    }
    var out = {};
    plannerCopyOverrideFields(server, out);
    var conflicts = [];
    var names = {};
    Object.keys(local).forEach(function(k){ if(!plannerOverrideVolatile_(k)) names[k] = true; });
    Object.keys(server).forEach(function(k){ if(!plannerOverrideVolatile_(k)) names[k] = true; });
    Object.keys(names).forEach(function(k){
      var inLocal = Object.prototype.hasOwnProperty.call(local, k);
      var inServer = Object.prototype.hasOwnProperty.call(server, k);
      if(!inLocal) return;
      if(!inServer){
        var serverRemoved = !!(base && Object.prototype.hasOwnProperty.call(base, k) &&
          plannerOverrideSame_(local[k], base[k]) && !wantsLocal(k));
        if(!serverRemoved) out[k] = local[k];
        return;
      }
      if(plannerOverrideSame_(local[k], server[k])) return;
      // 이번 저장이 건드리지 않은 칸은 서버 값을 유지한다. 다른 기기가 올린 step·series 가 여기 해당한다.
      if(hasPatch && !wantsLocal(k)) return;
      var localChanged = plannerOverrideChangedFromBase_(local, base, k);
      var serverChanged = plannerOverrideChangedFromBase_(server, base, k);
      if(base && !serverChanged && (wantsLocal(k) || localChanged)){
        out[k] = local[k];
        return;
      }
      if(base && !localChanged) return;
      conflicts.push(k);
    });
    if(conflicts.length) return { ok: false, conflicts: conflicts };
    out.updatedAt = spec.updatedAt || new Date().toISOString();
    return { ok: true, value: out, retry: true };
  }
  // 더 최근 시각의 칸이 겹치면 그 값을 쓰고, 한쪽에만 있는 칸은 남긴다.
  function plannerMergeOverrideRecords(local, remote, opts){
    opts = opts || {};
    var l = plannerOverridePlain(local);
    var r = plannerOverridePlain(remote);
    if(!l && !r) return null;
    function copyRow(row){
      var out = {};
      plannerCopyOverrideFields(row, out);
      if(row && row.updatedAt) out.updatedAt = row.updatedAt;
      return out;
    }
    if(!l) return copyRow(r);
    if(!r) return copyRow(l);
    function ms(row){
      var t = Date.parse(row && row.updatedAt || '');
      return isNaN(t) ? 0 : t;
    }
    var remotePrimary = ms(r) > ms(l) || (ms(r) === ms(l) && !!opts.preferRemote);
    var primary = remotePrimary ? r : l;
    var secondary = remotePrimary ? l : r;
    var out = {};
    plannerCopyOverrideFields(secondary, out);
    plannerCopyOverrideFields(primary, out);
    var stamp = primary.updatedAt || secondary.updatedAt || '';
    if(stamp) out.updatedAt = stamp;
    return out;
  }

  // 나눠 저장 안내. 같은 남은 건수는 다시 말하지 않고, 이번 묶음이 남은 건을 모두 담으면 지난 숫자를 지우지 않는다.
  function plannerDividedSaveNotice(spec){
    spec = spec || {};
    var still = parseInt(spec.stillQueued, 10) || 0;
    var batch = parseInt(spec.batchSize, 10) || 0;
    var last = spec.lastCount;
    var hasLast = typeof last === 'number' && !isNaN(last);
    if(batch > 0 && still <= batch){
      return { action: 'hold', message: '', lastCount: hasLast ? last : null };
    }
    var shrank = !hasLast || still < last;
    if(still > batch && shrank){
      return {
        action: 'show',
        message: '나눠 저장 중이에요. 남은 ' + still + '건…',
        lastCount: still
      };
    }
    return { action: 'keep', message: '', lastCount: hasLast ? last : null };
  }

  // 전송이 끝났을 때. 남은 변경이 없으면 완료 문구, 남았거나 실패면 진행 중 문구를 걷어 낸다.
  function plannerDividedSaveSettle(spec){
    spec = spec || {};
    var sendable = parseInt(spec.sendable, 10) || 0;
    var held = parseInt(spec.held, 10) || 0;
    var hasLast = typeof spec.lastCount === 'number' && !isNaN(spec.lastCount);
    if(!spec.active){
      return {
        action: 'idle',
        message: '',
        lastCount: sendable < 1 ? null : (hasLast ? spec.lastCount : null)
      };
    }
    if(sendable < 1 && held < 1){
      return { action: 'complete', message: '저장했어요.', lastCount: null };
    }
    var message = spec.failMessage || (held > 0 && sendable < 1
      ? ('선택 대기 ' + held + '건이 있어요.')
      : ('전송이 멈췄어요 (' + sendable + '건).'));
    return { action: 'fail', message: message, lastCount: hasLast ? spec.lastCount : null };
  }

  return {
    plannerIsAuthFailure: plannerIsAuthFailure,
    plannerShouldPersistView: plannerShouldPersistView,
    plannerOpsManualHasTeamContent: plannerOpsManualHasTeamContent,
    plannerOpsManualTeamSnapshot: plannerOpsManualTeamSnapshot,
    plannerOpsEmptyDefault: plannerOpsEmptyDefault,
    plannerSyncAwaitingFirstPull: plannerSyncAwaitingFirstPull,
    plannerSyncLegacyDirtyPromotable: plannerSyncLegacyDirtyPromotable,
    plannerConflictAdoptServer: plannerConflictAdoptServer,
    plannerSuggestKeywordLines: plannerSuggestKeywordLines,
    plannerLayoutFileListed: plannerLayoutFileListed,
    plannerExplicitPublishText: plannerExplicitPublishText,
    plannerConnectionDropped: plannerConnectionDropped,
    plannerOverridePlain: plannerOverridePlain,
    plannerPrepareOverrideWrite: plannerPrepareOverrideWrite,
    plannerMergeOverrideConflict: plannerMergeOverrideConflict,
    plannerMergeOverrideRecords: plannerMergeOverrideRecords,
    plannerNextMutation: plannerNextMutation,
    plannerFilterAckedOutbox: plannerFilterAckedOutbox,
    plannerNormalizeSyncJournal: plannerNormalizeSyncJournal,
    plannerRecordSyncJournal: plannerRecordSyncJournal,
    plannerApplySyncJournal: plannerApplySyncJournal,
    plannerIsProtectedDelete: plannerIsProtectedDelete,
    plannerServerDeletedIdMap: plannerServerDeletedIdMap,
    plannerMayRebuildOrphanCard: plannerMayRebuildOrphanCard,
    plannerCapDeletedIds: plannerCapDeletedIds,
    plannerSelectSyncBatch: plannerSelectSyncBatch,
    plannerIncrementalCursor: plannerIncrementalCursor,
    plannerKeysetAdvance: plannerKeysetAdvance,
    plannerServerRevHigher: plannerServerRevHigher,
    plannerTrimOutbox: plannerTrimOutbox,
    plannerConflictHoldKeys: plannerConflictHoldKeys,
    plannerApplyConflictResolution: plannerApplyConflictResolution,
    plannerTopicGapAsks: plannerTopicGapAsks,
    plannerHealStaleConflictRows: plannerHealStaleConflictRows,
    plannerQueuedTopicStable: plannerQueuedTopicStable,
    plannerTopicGapUploadKeys: plannerTopicGapUploadKeys,
    plannerAcceptedUploadKeys: plannerAcceptedUploadKeys,
    plannerBootCrashState: plannerBootCrashState,
    plannerNextBlobCompress: plannerNextBlobCompress,
    plannerDraftListDate: plannerDraftListDate,
    plannerParsePublishStamp: plannerParsePublishStamp,
    plannerDayKey: plannerDayKey,
    plannerMergePostEvents: plannerMergePostEvents,
    plannerNoteDraftActivity: plannerNoteDraftActivity,
    plannerKeepDraftCardMeta: plannerKeepDraftCardMeta,
    plannerNormalizeDirectorChoices: plannerNormalizeDirectorChoices,
    plannerDirectorChoicesPending: plannerDirectorChoicesPending,
    plannerDirectorChoicesAllSelected: plannerDirectorChoicesAllSelected,
    plannerDirectorChoiceItemDone: plannerDirectorChoiceItemDone,
    plannerApplyDirectorChoiceToContent: plannerApplyDirectorChoiceToContent,
    plannerChoicePhotoSlot: plannerChoicePhotoSlot_,
    plannerReviewStateVisible: plannerReviewStateVisible,
    plannerNormalizeReviewStatus: plannerNormalizeReviewStatus,
    plannerNormalizeInspectDone: plannerNormalizeInspectDone,
    plannerMergeInspectDone: plannerMergeInspectDone,
    plannerHasReviewVisual: plannerHasReviewVisual,
    plannerReviewReady: plannerReviewReady,
    PLANNER_THUMB_PROGRAM_COLORS: PLANNER_THUMB_PROGRAM_COLORS,
    plannerThumbNormHex: plannerThumbNormHex,
    plannerThumbColorsClose: plannerThumbColorsClose,
    plannerThumbSameFamilyDark: plannerThumbSameFamilyDark,
    plannerThumbAnalyzePanelBand: plannerThumbAnalyzePanelBand,
    PLANNER_THUMB_PANEL_TOLERANCE: PLANNER_THUMB_PANEL_TOLERANCE,
    plannerThumbProgramCat: plannerThumbProgramCat,
    plannerThumbProgramColor: plannerThumbProgramColor,
    plannerThumbHolidayGreetingExempt: plannerThumbHolidayGreetingExempt,
    plannerThumbSavedRecord: plannerThumbSavedRecord,
    plannerThumbMainText: plannerThumbMainText,
    plannerThumbPanelColorInfo: plannerThumbPanelColorInfo,
    plannerInspectThumbPrecheck: plannerInspectThumbPrecheck,
    plannerInspectThumbPrecheckMessage: plannerInspectThumbPrecheckMessage,
    plannerBodyEditedAfterInspect: plannerBodyEditedAfterInspect,
    plannerBodyEditedAfterInspectLabel: plannerBodyEditedAfterInspectLabel,
    plannerPreferReviewStatus: plannerPreferReviewStatus,
    plannerMergeReviewStatus: plannerMergeReviewStatus,
    plannerNeedsRereview: plannerNeedsRereview,
    plannerResolveReviewState: plannerResolveReviewState,
    plannerReviewStateLabel: plannerReviewStateLabel,
    plannerFooterShowsReview: plannerFooterShowsReview,
    plannerFooterShowsChoiceComplete: plannerFooterShowsChoiceComplete,
    plannerFooterShowsPrepWait: plannerFooterShowsPrepWait,
    plannerListShowsReviewAction: plannerListShowsReviewAction,
    plannerReviewActionLabel: plannerReviewActionLabel,
    plannerReviewConfirmDateLabel: plannerReviewConfirmDateLabel,
    plannerReviewConfirmMessage: plannerReviewConfirmMessage,
    plannerPickStoredReviewStatus: plannerPickStoredReviewStatus,
    plannerReviewNotifyPlan: plannerReviewNotifyPlan,
    plannerPublishBodySnapshot: plannerPublishBodySnapshot,
    plannerPublishBodyRawChanged: plannerPublishBodyRawChanged,
    plannerPublishBodyChanged: plannerPublishBodyChanged,
    plannerCanonicalPublishBody: plannerCanonicalPublishBody,
    plannerClearReviewOnBodyEdit: plannerClearReviewOnBodyEdit,
    plannerStripReviewState: plannerStripReviewState,
    plannerAutoTitleMayRenameCard: plannerAutoTitleMayRenameCard,
    plannerDraftActivityDay: plannerDraftActivityDay,
    plannerAcceptedSentByKey: plannerAcceptedSentByKey,
    plannerTopicSlot: plannerTopicSlot,
    plannerCompareTopicOrder: plannerCompareTopicOrder,
    plannerQuotaTrimPlan: plannerQuotaTrimPlan,
    plannerDataUrlOverLimit: plannerDataUrlOverLimit,
    plannerBlobSyncAction: plannerBlobSyncAction,
    plannerNormalizePromptText: plannerNormalizePromptText,
    plannerPromptConflictAction: plannerPromptConflictAction,
    plannerTopicDrawerKey: plannerTopicDrawerKey,
    plannerSameStepId: plannerSameStepId,
    plannerCountDraftsForStep: plannerCountDraftsForStep,
    plannerImportNeedsMove: plannerImportNeedsMove,
    plannerKeysLeftBehind: plannerKeysLeftBehind,
    plannerSameKeyList: plannerSameKeyList,
    plannerDividedSaveNotice: plannerDividedSaveNotice,
    plannerDividedSaveSettle: plannerDividedSaveSettle,
    plannerStripClinicTitlePrefix: plannerStripClinicTitlePrefix,
    plannerCleanBlogCopyText: plannerCleanBlogCopyText,
    plannerStripBlogMarkup: plannerStripBlogMarkup,
    plannerBlogMarkupToHtml: plannerBlogMarkupToHtml,
    plannerBlogMarkupPreviewHtml: plannerBlogMarkupPreviewHtml,
    plannerMemberToPatient: plannerMemberToPatient,
    plannerStripBodyUrls: plannerStripBodyUrls,
    plannerCleanBlogCta: plannerCleanBlogCta,
    plannerNaverTag: plannerNaverTag,
    plannerBlogBodyLength: plannerBlogBodyLength,
    plannerBlogLengthState: plannerBlogLengthState,
    plannerLooksDailyIntroBlog: plannerLooksDailyIntroBlog,
    plannerLintAiVoiceHits: plannerLintAiVoiceHits,
    plannerLintQuestionSubheads: plannerLintQuestionSubheads,
    plannerLintRepeatWords: plannerLintRepeatWords,
    plannerLintInstaBridgeProblem: plannerLintInstaBridgeProblem,
    plannerLintObserveHookMismatch: plannerLintObserveHookMismatch,
    plannerLintThreadsLinkOnlyPart: plannerLintThreadsLinkOnlyPart,
    plannerStrongClaimWords: plannerStrongClaimWords,
    plannerLintStudyCiteMissingResult: plannerLintStudyCiteMissingResult,
    plannerLintStudyCiteBuriedResult: plannerLintStudyCiteBuriedResult,
    plannerLintStudyCiteHardStats: plannerLintStudyCiteHardStats,
    plannerNewsHasFollowAlongAction: plannerNewsHasFollowAlongAction,
    plannerNewsLooksObserveOnly: plannerNewsLooksObserveOnly,
    plannerNewsNeedsSafety: plannerNewsNeedsSafety,
    plannerNewsCtaMatchesStandard: plannerNewsCtaMatchesStandard,
    plannerTextHasSafetyPhrase: plannerTextHasSafetyPhrase,
    plannerContentSafetyBlob: plannerContentSafetyBlob,
    plannerContentHasSafetyPhrase: plannerContentHasSafetyPhrase,
    plannerApartnerNoteBlob: plannerApartnerNoteBlob,
    plannerDraftCardYmd: plannerDraftCardYmd,
    plannerSafetyWindowContains: plannerSafetyWindowContains,
    plannerSafetyPhraseWindowCount: plannerSafetyPhraseWindowCount,
    PLANNER_SAFETY_CARD_LIMIT: PLANNER_LINT.SAFETY_CARD_LIMIT,
    PLANNER_SAFETY_WINDOW_DAYS: PLANNER_LINT.SAFETY_WINDOW_DAYS,
    plannerLintNumberedItems: plannerLintNumberedItems,
    plannerThreadsCommentParts: plannerThreadsCommentParts,
    plannerThreadsUrlHasUtm: plannerThreadsUrlHasUtm,
    plannerThreadsUtmRequired: plannerThreadsUtmRequired,
    plannerLintContent: plannerLintContent,
    plannerOutlineFromText: plannerOutlineFromText,
    plannerOutlineDisplayText: plannerOutlineDisplayText,
    plannerOutlineCopyText: plannerOutlineCopyText,
    plannerNormalizeSheetFieldRegenValue: plannerNormalizeSheetFieldRegenValue,
    plannerAcceptSheetFieldRegenResult: plannerAcceptSheetFieldRegenResult,
    plannerMergeDuplicateGroup: plannerMergeDuplicateGroup,
    plannerRetargetDuplicateRefs: plannerRetargetDuplicateRefs,
    PLANNER_SYNC_BLOB_MAX_CHARS: PLANNER_SYNC_BLOB_MAX_CHARS,
    PLANNER_QUOTA_IMAGE_CHARS: PLANNER_QUOTA_IMAGE_CHARS
  };
})();
