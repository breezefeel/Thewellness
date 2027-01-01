/* 플래너 항목 동기화. GAS 동기화 쓰기는 호출하지 않습니다. */
var PlannerSyncSupabase = (function(){
  var SEQ_KEY = 'ht_planner_supa_seq';
  var FULL_KEY = 'ht_planner_supa_full';
  var FULL_GEN = '2';
  var clientPromise = null;
  var cachedEmail = '';
  var activeAbort = null;
  var CAPS = {
    protocolVersion: 2,
    entitySchemaVersion: 3,
    patch: true,
    entityRevision: true,
    tombstones: true,
    partialAck: true
  };

  function configured(){
    return !!(typeof PLANNER_SUPABASE_URL === 'string' && PLANNER_SUPABASE_URL &&
      typeof PLANNER_SUPABASE_ANON_KEY === 'string' && PLANNER_SUPABASE_ANON_KEY);
  }

  function loadLibrary(){
    if(window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise(function(resolve, reject){
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      s.onload = function(){ resolve(); };
      s.onerror = function(){ reject(new Error('Supabase 라이브러리를 불러오지 못했습니다.')); };
      document.head.appendChild(s);
    });
  }

  function abortActive(){
    if(!activeAbort) return;
    try { activeAbort.abort(); } catch(e){}
    activeAbort = null;
  }
  function fetchTarget_(url){
    if(typeof url === 'string') return url;
    if(url && typeof url.url === 'string') return url.url;
    return '';
  }
  // 동기화 취소는 플래너 항목 읽기·쓰기에만 건다.
  // 인스타·쓰레드 게시, 사진 업로드, 로그인은 끊지 않는다.
  function useSyncAbort_(url){
    var target = fetchTarget_(url);
    return target.indexOf('/rest/v1/planner_entities') >= 0
      || target.indexOf('/rest/v1/rpc/planner_apply_batch') >= 0
      || target.indexOf('/rest/v1/rpc/planner_import_batch') >= 0;
  }
  function syncFetch(url, opts){
    opts = Object.assign({}, opts || {});
    if(activeAbort && useSyncAbort_(url)){
      if(!opts.signal) opts.signal = activeAbort.signal;
      else if(typeof AbortSignal !== 'undefined' && typeof AbortSignal.any === 'function'){
        opts.signal = AbortSignal.any([opts.signal, activeAbort.signal]);
      }
    }
    return fetch(url, opts);
  }
  function getClient(){
    if(!configured()) return Promise.reject(new Error('planner-sync-config.js에 Supabase 주소와 공개 키를 넣어 주세요.'));
    if(!clientPromise){
      clientPromise = loadLibrary().then(function(){
        return window.supabase.createClient(PLANNER_SUPABASE_URL, PLANNER_SUPABASE_ANON_KEY, {
          auth: { persistSession: true, autoRefreshToken: true },
          global: { fetch: syncFetch }
        });
      });
    }
    return clientPromise;
  }

  function readSeq(){
    try { return parseInt(localStorage.getItem(SEQ_KEY) || '0', 10) || 0; } catch(e){ return 0; }
  }
  function writeSeq(n){
    n = parseInt(n, 10) || 0;
    if(n < readSeq()) return;
    try { localStorage.setItem(SEQ_KEY, String(n)); } catch(e){}
  }

  function sessionClient(){
    return getClient().then(function(client){
      return client.auth.getSession().then(function(res){
        var session = res && res.data && res.data.session;
        cachedEmail = session && session.user && session.user.email ? session.user.email : '';
        if(!session){
          var err = new Error('팀 로그인이 필요합니다. 동기화 창에서 로그인해 주세요.');
          err.authRequired = true;
          throw err;
        }
        return client;
      });
    });
  }

  function shapeError(err){
    var auth = (typeof PlannerSyncRules !== 'undefined' && PlannerSyncRules.plannerIsAuthFailure)
      ? PlannerSyncRules.plannerIsAuthFailure(err)
      : !!(err && err.authRequired);
    var aborted = !!(err && (err.name === 'AbortError' || /aborted|abort/i.test(String(err.message || ''))));
    return {
      result: 'error',
      message: aborted
        ? '서버 응답이 조금 오래 걸려요. 자동으로 다시 시도합니다.'
        : ((err && err.message) || 'Supabase 동기화에 실패했습니다.'),
      retry: aborted,
      authRequired: auth
    };
  }

  function raiseIfSupabaseError(error, fallback){
    if(!error) return;
    var err = new Error(error.message || fallback || 'Supabase 동기화에 실패했습니다.');
    err.code = error.code || '';
    if(error.status) err.status = error.status;
    if(typeof PlannerSyncRules !== 'undefined' && PlannerSyncRules.plannerIsAuthFailure && PlannerSyncRules.plannerIsAuthFailure(err)){
      err.authRequired = true;
    }
    throw err;
  }

  function syncBlobBatchSize_(){
    try {
      if(typeof plannerIsMemoryTightDevice_ === 'function' && plannerIsMemoryTightDevice_()) return 1;
    } catch(eTight){}
    return 4;
  }
  // 참조된 blob:<hash>만 묶어서 읽는다. blob: 접두 전체를 읽지 않는다.
  function blobKeyChunks(hashes, batchSize){
    var seen = {};
    var keys = [];
    (hashes || []).forEach(function(hash){
      hash = String(hash || '');
      if(!hash || seen[hash]) return;
      if(hash.indexOf('blob:') === 0) hash = hash.slice('blob:'.length);
      if(!hash || seen[hash]) return;
      seen[hash] = true;
      keys.push('blob:' + hash);
    });
    var size = Math.max(1, parseInt(batchSize, 10) || 4);
    var chunks = [];
    for(var i = 0; i < keys.length; i += size) chunks.push(keys.slice(i, i + size));
    return chunks;
  }
  var omittedBlobMiss_ = {};
  var activePullProgress_ = null;
  function loadBlobRowsByKey_(client, hashes){
    var chunks = blobKeyChunks(hashes, syncBlobBatchSize_());
    var loaded = [];
    var i = 0;
    function nextChunk(){
      if(i >= chunks.length) return Promise.resolve(loaded);
      var batch = chunks[i++];
      return client.from('planner_entities')
        .select('key,value,revision,deleted,updated_at,change_seq')
        .in('key', batch)
        .then(function(res){
          raiseIfSupabaseError(res.error, '사진을 읽지 못했습니다.');
          var rows = res.data || [];
          var got = {};
          rows.forEach(function(row){
            if(!row || row.deleted || typeof row.value !== 'string' || row.value.indexOf('data:') !== 0) return;
            var key = String(row.key || '');
            if(key.indexOf('blob:') === 0) got[key.slice('blob:'.length)] = true;
          });
          batch.forEach(function(key){
            var hash = String(key).slice('blob:'.length);
            if(hash && !got[hash]) omittedBlobMiss_[hash] = true;
          });
          loaded = loaded.concat(rows);
          if(activePullProgress_){ try { activePullProgress_(rows.length); } catch(eEach){} }
          return nextChunk();
        });
    }
    return nextChunk().then(function(){ return loaded; }, function(err){
      if(err && typeof err === 'object') err.loadedBlobRows = loaded;
      throw err;
    });
  }
  function hydrateOmittedSyncBlobs_(client){
    if(typeof state !== 'undefined' && state && state._plannerSafeMode) return Promise.resolve(false);
    if(typeof collectOmittedBinaryHashes_ !== 'function' || typeof absorbSyncBlobRows_ !== 'function'){
      return Promise.resolve(false);
    }
    var hashes = [];
    try { hashes = collectOmittedBinaryHashes_() || []; } catch(eCol){ hashes = []; }
    hashes = hashes.filter(function(hash){ return hash && !omittedBlobMiss_[hash]; });
    if(!hashes.length) return Promise.resolve(false);
    return loadBlobRowsByKey_(client, hashes).then(function(blobRows){
      try { absorbSyncBlobRows_(blobRows || []); } catch(eAbs){}
      return true;
    }, function(err){
      var partial = err && err.loadedBlobRows;
      if(partial && partial.length){
        try { absorbSyncBlobRows_(partial); } catch(eAbs){}
      }
      throw err;
    });
  }

  function pull(client, request){
    // 진행률: 첫 pull(rev 0)이 오래 걸릴 때 상태 안내에 쓴다.
    var progress = { rows: 0, requests: 0 };
    var progressAt = 0;
    function noteProgress(){
      if(!request || typeof request.onProgress !== 'function') return;
      var now = Date.now();
      if(now - progressAt < 250) return;
      progressAt = now;
      try { request.onProgress({ rows: progress.rows, requests: progress.requests }); } catch(eProg){}
    }
    var prevBlobProgress_ = activePullProgress_;
    activePullProgress_ = function(count){
      progress.requests++;
      progress.rows += parseInt(count, 10) || 0;
      noteProgress();
    };
    var replay = false;
    try { replay = localStorage.getItem(FULL_KEY) !== FULL_GEN; } catch(eFull){ replay = true; }
    if(replay){
      try { localStorage.setItem(SEQ_KEY, '0'); } catch(eReset){}
    }
    var since = readSeq();
    var rows = [];
    var incrementalRows = [];
    var freezeCursor = false;
    var page = 200;
    var deletionDrops = 0;
    function next(){
      var cursor = since;
      function step(){
        return client.from('planner_entities')
          .select('key,value,revision,deleted,updated_at,change_seq')
          .gt('change_seq', cursor)
          .order('change_seq', { ascending: true })
          .limit(page)
          .then(function(res){
            raiseIfSupabaseError(res.error, '항목을 읽지 못했습니다.');
            var chunk = res.data || [];
            rows = rows.concat(chunk);
            incrementalRows = incrementalRows.concat(chunk);
            progress.requests++;
            progress.rows += chunk.length;
            noteProgress();
            if(chunk.length < page) return rows;
            var lastSeq = parseInt(chunk[chunk.length - 1] && chunk[chunk.length - 1].change_seq, 10) || 0;
            if(lastSeq <= cursor) return rows;
            cursor = lastSeq;
            return step();
          });
      }
      return step();
    }
    function loadPrefixIndex(prefix){
      var index = [];
      var cursorKey = '';
      function nextIndex(){
        var q = client.from('planner_entities')
          .select('key,revision,deleted,updated_at,change_seq')
          .like('key', prefix + '%');
        if(cursorKey) q = q.gt('key', cursorKey);
        return q.order('key', { ascending: true }).limit(page)
          .then(function(res){
            raiseIfSupabaseError(res.error, '주제와 초안 목록을 읽지 못했습니다.');
            var chunk = res.data || [];
            index = index.concat(chunk);
            progress.requests++;
            progress.rows += chunk.length;
            noteProgress();
            if(chunk.length < page) return index;
            var lastKey = chunk[chunk.length - 1] && chunk[chunk.length - 1].key;
            if(!lastKey || lastKey === cursorKey) return index;
            cursorKey = lastKey;
            return nextIndex();
          });
      }
      return nextIndex();
    }
    function loadPrefixRows(prefix){
      var loaded = [];
      var cursorKey = '';
      function nextRows(){
        var q = client.from('planner_entities')
          .select('key,value,revision,deleted,updated_at,change_seq')
          .like('key', prefix + '%');
        if(cursorKey) q = q.gt('key', cursorKey);
        return q.order('key', { ascending: true }).limit(page)
          .then(function(res){
            raiseIfSupabaseError(res.error, '서버 항목을 읽지 못했습니다.');
            var chunk = res.data || [];
            loaded = loaded.concat(chunk);
            progress.requests++;
            progress.rows += chunk.length;
            noteProgress();
            if(chunk.length < page) return loaded;
            var lastKey = chunk[chunk.length - 1] && chunk[chunk.length - 1].key;
            if(!lastKey || lastKey === cursorKey) return loaded;
            cursorKey = lastKey;
            return nextRows();
          });
      }
      return nextRows();
    }
    function loadSurfaceRows(){
      // blob: 는 넣지 않는다. 카드에 남은 마커가 가리키는 행만 따로 읽는다.
      var prefixes = ['draft:', 'generated:', 'published:', 'plan:', 'prompt:', 'branding:', 'milestone:', 'pinned:', 'override:', 'deleted:', 'ops:'];
      var acc = [];
      var pi = 0;
      function nextPrefix(){
        if(pi >= prefixes.length){
          return client.from('planner_entities')
            .select('key,value,revision,deleted,updated_at,change_seq')
            .eq('key', 'setting:surfaceDigest')
            .then(function(res){
              raiseIfSupabaseError(res.error, '비교 기록을 읽지 못했습니다.');
              var digest = res.data || [];
              progress.requests++;
              progress.rows += digest.length;
              noteProgress();
              return acc.concat(digest);
            });
        }
        var prefix = prefixes[pi++];
        return loadPrefixRows(prefix).then(function(chunk){
          acc = acc.concat(chunk || []);
          return nextPrefix();
        });
      }
      return nextPrefix();
    }
    function loadDraftIndex(){
      return loadPrefixIndex('draft:').then(function(drafts){
        return loadPrefixIndex('generated:').then(function(generated){
          return loadPrefixIndex('published:').then(function(published){
            return loadPrefixIndex('plan:subgoal:').then(function(plans){
              return client.from('planner_entities')
                .select('key,value,revision,deleted,updated_at,change_seq')
                .eq('key', 'setting:surfaceDigest')
                .then(function(res){
                  raiseIfSupabaseError(res && res.error, '비교 기록을 읽지 못했습니다.');
                  var digestRows = (res && res.data) || [];
                  progress.requests++;
                  progress.rows += digestRows.length;
                  noteProgress();
                  return drafts.concat(generated).concat(published).concat(plans).concat(digestRows);
                });
            });
          });
        });
      });
    }
    function loadDraftRows(keys){
      var extra = [];
      var i = 0;
      function nextKeys(){
        if(i >= keys.length) return Promise.resolve(extra);
        var batch = keys.slice(i, i + 8);
        i += 8;
        return client.from('planner_entities')
          .select('key,value,revision,deleted,updated_at,change_seq')
          .in('key', batch)
          .then(function(res){
            raiseIfSupabaseError(res.error, '빠진 주제를 읽지 못했습니다.');
            var rows = res.data || [];
            extra = extra.concat(rows);
            progress.requests++;
            progress.rows += rows.length;
            noteProgress();
            return nextKeys();
          });
      }
      return nextKeys();
    }
    function finishPull(index){
      var emptyTable = since === 0 && !rows.length && !(index && index.length);
      var applied = { conflicts: [] };
      if(typeof applySupabaseEntityRows_ === 'function'){
        applied = applySupabaseEntityRows_(rows) || applied;
      }
      if(typeof state !== 'undefined' && state._topicGapForceServer && typeof dropSurfaceKeysAbsentOnServer_ === 'function'){
        try { dropSurfaceKeysAbsentOnServer_(index); } catch(eDrop){}
      }
      var topicGap = false;
      if(typeof finishTopicListCheck_ === 'function'){
        topicGap = !!finishTopicListCheck_(index);
      }
      var maxSeq = since;
      if(!freezeCursor){
        if(typeof PlannerSyncRules !== 'undefined' && PlannerSyncRules.plannerIncrementalCursor){
          maxSeq = PlannerSyncRules.plannerIncrementalCursor(since, incrementalRows);
        } else {
          incrementalRows.forEach(function(row){
            var seq = parseInt(row && row.change_seq, 10) || 0;
            if(seq > maxSeq) maxSeq = seq;
          });
        }
      }
      writeSeq(maxSeq);
      if(replay && applied && applied.appliedGeneration === 2){
        try { localStorage.setItem(FULL_KEY, FULL_GEN); } catch(eMark){}
      }
      if(deletionDrops && !(applied && applied.changed)){
        try {
          if(typeof renderTabs === 'function') renderTabs();
          if(typeof renderMain === 'function') renderMain();
        } catch(eDropRender){}
      }
      var pulled = {
        result: 'success',
        supabaseApplied: true,
        emptyTable: emptyTable,
        topicGap: topicGap,
        serverRevision: maxSeq,
        savedAt: new Date().toISOString(),
        payload: null,
        conflicts: applied.conflicts || [],
        syncCapabilities: CAPS
      };
      return hydrateOmittedSyncBlobs_(client).then(function(){ activePullProgress_ = prevBlobProgress_; return pulled; }, function(){ activePullProgress_ = prevBlobProgress_; return pulled; });
    }
    if(typeof state !== 'undefined' && state._topicGapForceKeys && state._topicGapReceiveKeys && state._topicGapReceiveKeys.length && !state._topicGapForceServer && !state._topicGapAdoptServer){
      var want = state._topicGapReceiveKeys.slice();
      freezeCursor = true;
      return loadDraftRows(want).then(function(extra){
        rows = extra || [];
        return finishPull(rows);
      });
    }
    if(typeof state !== 'undefined' && (state._topicGapForceServer || state._topicGapAdoptServer)){
      freezeCursor = true;
      return loadSurfaceRows().then(function(surfaceRows){
        var seen = {};
        rows = [];
        (surfaceRows || []).forEach(function(row){
          if(!row || !row.key || seen[row.key]) return;
          seen[row.key] = true;
          rows.push(row);
        });
        if(typeof noteServerDeletionIndex_ === 'function'){
          try { deletionDrops = noteServerDeletionIndex_(rows, rows) || 0; } catch(eDel){ deletionDrops = 0; }
        }
        return finishPull(rows);
      });
    }
    return next().then(function(){
      return Promise.all([loadDraftIndex(), loadPrefixIndex('deleted:')]);
    }).then(function(pair){
      var index = pair[0] || [];
      var deletedRows = pair[1] || [];
      if(typeof noteServerDeletionIndex_ === 'function'){
        try { deletionDrops = noteServerDeletionIndex_(deletedRows, index) || 0; } catch(eDel){ deletionDrops = 0; }
      }
      var have = {};
      rows.forEach(function(row){ if(row && row.key) have[row.key] = true; });
      var need = [];
      (index || []).forEach(function(row){
        if(!row || !row.key || have[row.key]) return;
        var key = String(row.key);
        var localHas = (typeof localHasSyncedContentKey_ === 'function') ? localHasSyncedContentKey_(key) : false;
        if(row.deleted){
          if(localHas) need.push(key);
          return;
        }
        var localRev = 0;
        var seenRev = 0;
        try {
          localRev = (typeof state !== 'undefined' && state && state.syncEntityRevisions)
            ? (parseInt(state.syncEntityRevisions[key], 10) || 0) : 0;
        } catch(eRev){ localRev = 0; }
        try {
          seenRev = (typeof state !== 'undefined' && state && state._syncSeenServerRev)
            ? (parseInt(state._syncSeenServerRev[key], 10) || 0) : 0;
        } catch(eSeen){ seenRev = 0; }
        var knownRev = Math.max(localRev, seenRev);
        var serverRev = parseInt(row.revision, 10) || 0;
        var cardKey = key.indexOf('generated:') === 0 || key.indexOf('published:') === 0 || key.indexOf('draft:') === 0 || key.indexOf('override:') === 0;
        // 팀원이 revision만 올리고 change_seq가 그대로면 증분 읽기가 본문을 건너뛴다.
        // 기록된 리비전이 있을 때만, 이미 본 서버 리비전보다 높으면 다시 읽는다.
        if(!localHas || (cardKey && localRev > 0 && serverRev > knownRev)){
          need.push(key);
        }
      });
      return loadDraftRows(need).then(function(extra){
        rows = rows.concat(extra || []);
        try {
          if(typeof state !== 'undefined' && state){
            if(!state._syncSeenServerRev) state._syncSeenServerRev = {};
            (extra || []).forEach(function(row){
              if(!row || !row.key) return;
              var rev = parseInt(row.revision, 10) || 0;
              if(rev) state._syncSeenServerRev[String(row.key)] = rev;
            });
          }
        } catch(eMark){}
        return index;
      });
    }).then(function(index){
      return finishPull(index);
    });
  }

  function fieldPatchStorageKey(url){
    var base = url != null ? url : ((typeof PLANNER_SUPABASE_URL === 'string') ? PLANNER_SUPABASE_URL : '');
    return 'ht_planner_field_patch_v1:' + String(base || '');
  }
  function fieldPatchSendDecision(spec){
    spec = spec || {};
    if(spec.sessionConfirmed === true) return 'patch';
    return 'full';
  }
  function readFieldPatchDisplay_(){
    try { return localStorage.getItem(fieldPatchStorageKey()) === '1'; } catch(eFlag){ return false; }
  }
  function writeFieldPatchDisplay_(on){
    try { localStorage.setItem(fieldPatchStorageKey(), on ? '1' : '0'); } catch(eFlag){}
  }
  function sessionFieldPatchConfirmed_(){
    return typeof state !== 'undefined' && state._fieldPatchProbed === true && state.syncServerFieldPatch === true;
  }
  var fieldPatchProbePromise = null;
  function probeFieldPatch_(client){
    if(typeof state !== 'undefined' && state._fieldPatchProbed) return Promise.resolve(sessionFieldPatchConfirmed_());
    if(fieldPatchProbePromise) return fieldPatchProbePromise;
    fieldPatchProbePromise = client.rpc('planner_apply_batch', { p_rows: [] }).then(function(res){
      var data = (res && res.data) || {};
      var on = !(res && res.error) && !!data.fieldPatch;
      if(typeof state !== 'undefined'){
        state._fieldPatchProbed = true;
        state.syncServerFieldPatch = on;
      }
      writeFieldPatchDisplay_(on);
      try { console.info('[칸 저장] 서버 칸 패치', on ? '지원' : '미지원'); } catch(eProbe){}
      return on;
    }, function(){
      if(typeof state !== 'undefined'){
        state._fieldPatchProbed = true;
        state.syncServerFieldPatch = false;
      }
      return false;
    });
    return fieldPatchProbePromise;
  }

  function patch(client, mutations){
    // 최초 서버 pull 전 부팅 자동 push(legacy dirty 되살림)를 네트워크 직전에서 한 번 더 막는다.
    if(typeof plannerSyncBlockAutoPatch_ === 'function' && plannerSyncBlockAutoPatch_()){
      return Promise.resolve({
        result: 'error',
        retry: false,
        blockedBeforePull: true,
        message: '서버 내용을 먼저 받아야 올릴 수 있어요.'
      });
    }
    if(!(typeof state !== 'undefined' && state._fieldPatchProbed)) probeFieldPatch_(client);
    var sendPatch = fieldPatchSendDecision({ sessionConfirmed: sessionFieldPatchConfirmed_() }) === 'patch';
    (mutations || []).forEach(function(mut){
      if(!mut || !mut.key || typeof state === 'undefined') return;
      var editedBag = state._sheetEditedPaths && state._sheetEditedPaths[mut.key];
      var clearedBag = state._clearedPaths && state._clearedPaths[mut.key];
      mut.sentEditedPaths = editedBag ? editedBag.slice() : [];
      mut.sentClearedPaths = clearedBag ? clearedBag.slice() : [];
    });
    var body = (mutations || []).map(function(mut){
      var asPatch = !!(sendPatch && mut && mut.fieldPatch && !mut.deleted);
      return {
        key: mut.key,
        value: mut.deleted ? null : (asPatch ? mut.fieldPatch : mut.value),
        deleted: !!mut.deleted,
        baseEntityRevision: parseInt(mut.baseEntityRevision, 10) || 0,
        mutationId: mut.mutationId || '',
        _asPatch: asPatch
      };
    });
    var sentById = {};
    (mutations || []).forEach(function(mut, i){
      if(mut && mut.mutationId) sentById[mut.mutationId] = { mut: mut, asPatch: !!(body[i] && body[i]._asPatch) };
    });
    body.forEach(function(row){ delete row._asPatch; });
    body.forEach(function(row){
      try {
        if(row.value && row.value._fieldPatch){
          console.info('[칸 저장]', row.key, (row.value.paths || []).join(','));
        } else {
          var names = (typeof PlannerFieldSync !== 'undefined' && PlannerFieldSync.sendKeyList)
            ? PlannerFieldSync.sendKeyList(row.value)
            : '';
          console.info('[칸 저장]', row.key, '카드 전체', names);
        }
      } catch(eSendLog){}
    });
    return client.rpc('planner_apply_batch', { p_rows: body }).then(function(res){
      raiseIfSupabaseError(res.error, '항목을 저장하지 못했습니다.');
      var data = res.data || {};
      if(data.result === 'error'){
        var failed = { result: 'error', message: data.message || '저장 실패', retry: false };
        if(typeof PlannerSyncRules !== 'undefined' && PlannerSyncRules.plannerIsAuthFailure && PlannerSyncRules.plannerIsAuthFailure(failed)){
          failed.authRequired = true;
        }
        return failed;
      }
      var accepted = (data.accepted || []).map(function(item){
        var id = item.mutationId || '';
        var sent = sentById[id] && sentById[id].mut;
        return {
          mutationId: id,
          key: item.key || (sent && sent.key) || '',
          entityRevision: parseInt(item.revision, 10) || 0,
          version: sent ? (parseInt(sent.version, 10) || 1) : 1,
          status: item.status || 'ok',
          value: item.value,
          appliedPaths: item.appliedPaths || [],
          remainingPaths: item.remainingPaths || [],
          sentEditedPaths: sent && Array.isArray(sent.sentEditedPaths) ? sent.sentEditedPaths.slice() : null,
          sentClearedPaths: sent && Array.isArray(sent.sentClearedPaths) ? sent.sentClearedPaths.slice() : null
        };
      });
      var conflicts = (data.conflicts || []).map(function(item){
        var id = item.mutationId || '';
        var sent = sentById[id] && sentById[id].mut;
        return {
          key: item.key,
          mutationId: id,
          version: sent ? (parseInt(sent.version, 10) || 1) : 1,
          serverValue: item.value,
          serverDeleted: !!item.deleted,
          serverEntityRevision: parseInt(item.revision, 10) || 0,
          serverUpdatedAt: item.updatedAt || '',
          appliedPaths: item.appliedPaths || [],
          remainingPaths: item.remainingPaths || []
        };
      });
      if(typeof state !== 'undefined'){
        state._fieldPatchProbed = true;
        state.syncServerFieldPatch = !!data.fieldPatch;
      }
      writeFieldPatchDisplay_(!!data.fieldPatch);
      if(typeof noteSupabaseAcceptedRevisions_ === 'function'){
        noteSupabaseAcceptedRevisions_(accepted.filter(function(item){ return item.status !== 'idempotent'; }));
      }
      accepted.forEach(function(item){
        if(typeof clearSheetPathsAfterAccept_ === 'function') clearSheetPathsAfterAccept_(item);
      });
      if(typeof rememberSyncFieldBase_ === 'function'){
        accepted.forEach(function(item){
          var pack = sentById[item.mutationId];
          var sent = pack && pack.mut;
          if(!sent || sent.deleted) return;
          if(item.status === 'partial'){
            if(item.value && typeof item.value === 'object') rememberSyncFieldBase_(item.key, item.value);
            return;
          }
          if(data.fieldPatch && pack.asPatch && sent.fieldPatch) rememberSyncFieldBase_(item.key, null, sent.fieldPatch);
          else if(sent.value) rememberSyncFieldBase_(item.key, sent.value);
        });
      }
      var result = conflicts.length ? (accepted.length ? 'partial' : 'conflict') : 'success';
      return {
        result: result,
        supabaseApplied: true,
        serverRevision: parseInt(data.changeSeq, 10) || 0,
        savedAt: new Date().toISOString(),
        payload: null,
        accepted: accepted,
        conflicts: conflicts,
        syncCapabilities: CAPS
      };
    });
  }

  function importRows(rows){
    return sessionClient().then(function(client){
      var chunks = [];
      var i;
      for(i = 0; i < rows.length; i += 20) chunks.push(rows.slice(i, i + 20));
      var seq = 0;
      var chain = Promise.resolve();
      var started = false;
      chunks.forEach(function(chunk){
        chain = chain.then(function(){
          var cont = started;
          started = true;
          return client.rpc('planner_import_batch', { p_rows: chunk, p_continue: cont }).then(function(res){
            raiseIfSupabaseError(res.error, '넣기 실패');
            var data = res.data || {};
            if(data.result === 'error') throw new Error(data.message || '넣기 실패');
            seq = parseInt(data.changeSeq, 10) || seq;
          });
        });
      });
      return chain.then(function(){
        writeSeq(seq);
        return { ok: true, changeSeq: seq };
      });
    });
  }

  function notifyReviewCompleted(body){
    return sessionClient().then(function(client){
      return client.functions.invoke('review-notify', { body: body || {} });
    }).then(function(res){
      if(res && res.error){
        throw new Error('발행 알림 함수가 응답하지 않았습니다.');
      }
      var data = res && res.data;
      if(typeof data === 'string'){
        try { data = JSON.parse(data); } catch(eParse){ data = null; }
      }
      if(!data || data.ok === false){
        throw new Error('발행 알림을 보내지 못했습니다.');
      }
      return data;
    });
  }

  function signIn(email, password){
    return getClient().then(function(client){
      return client.auth.signInWithPassword({ email: email, password: password }).then(function(res){
        if(res.error) throw new Error(res.error.message || '로그인 실패');
        cachedEmail = email;
        return { ok: true, email: email };
      });
    });
  }

  function loadKeys(keys){
    keys = (keys || []).filter(function(key){ return !!key; });
    if(!keys.length) return Promise.resolve([]);
    return sessionClient().then(function(client){
      var extra = [];
      var i = 0;
      function nextKeys(){
        if(i >= keys.length) return extra;
        var batch = keys.slice(i, i + 8);
        i += 8;
        return client.from('planner_entities')
          .select('key,value,revision,deleted,updated_at,change_seq')
          .in('key', batch)
          .then(function(res){
            raiseIfSupabaseError(res.error, '카드 항목을 읽지 못했습니다.');
            extra = extra.concat(res.data || []);
            return nextKeys();
          });
      }
      return nextKeys();
    });
  }

  function handle(request){
    if(!configured()){
      return Promise.resolve({
        result: 'error',
        retry: false,
        message: 'planner-sync-config.js에 Supabase 주소와 공개 키를 넣어 주세요.'
      });
    }
    var action = request && request.action;
    if(action === 'plannerCaps'){
      return Promise.resolve({ result: 'success', syncCapabilities: CAPS });
    }
    abortActive();
    activeAbort = typeof AbortController !== 'undefined' ? new AbortController() : null;
    return sessionClient().then(function(client){
      if(action === 'plannerSyncPull') return pull(client, request);
      if(action === 'plannerSyncPatch') return patch(client, (request && request.mutations) || []);
      return Promise.resolve({
        result: 'error',
        retry: false,
        message: '전체 파일 저장은 쓰지 않습니다. 바뀐 항목만 올립니다.'
      });
    }).catch(function(err){
      return shapeError(err);
    });
  }

  setTimeout(function(){
    if(!configured()) return;
    getClient().then(function(client){
      return client.auth.getSession().then(function(res){
        var session = res && res.data && res.data.session;
        cachedEmail = session && session.user && session.user.email ? session.user.email : '';
        if(session) probeFieldPatch_(client);
        try { if(typeof updateSyncStatusUI_ === 'function') updateSyncStatusUI_(); } catch(e){}
      });
    }).catch(function(){});
  }, 0);

  return {
    configured: configured,
    fieldPatchStorageKey: fieldPatchStorageKey,
    fieldPatchSendDecision: fieldPatchSendDecision,
    fieldPatchDisplay: readFieldPatchDisplay_,
    /** 팀 로그인된 Supabase 클라이언트 (인스타·쓰레드 미디어 업로드·게시 요청용) */
    client: sessionClient,
    cachedEmail: function(){ return cachedEmail; },
    handle: handle,
    loadKeys: loadKeys,
    abort: abortActive,
    signIn: signIn,
    importRows: importRows,
    blobKeyChunks: blobKeyChunks,
    // 웹훅 주소·비밀키는 이 파일에 없다. 로그인한 세션으로 review-notify 함수만 호출한다.
    notifyReviewCompleted: notifyReviewCompleted
  };
})();
