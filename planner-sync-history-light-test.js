/* node planner-sync-history-light-test.js — 동기화 기록은 작은 기록만 남기고, Supabase에서는 전체 저장본을 대기 건으로 치지 않는다 */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(path.join(dir, 'planner.js'), 'utf8');
var fail = 0;
function assert(cond, msg){ if(!cond){ fail++; console.log('FAIL', msg); } else console.log('OK', msg); }
function grab(name){
  var i = src.indexOf('function ' + name + '(');
  if(i < 0) throw new Error('missing ' + name);
  if(src.slice(Math.max(0, i - 6), i) === 'async ') i -= 6;
  var depth = 0, j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}
function constLine(name){
  var m = src.match(new RegExp('const ' + name + " = '[^']*';"));
  if(!m) throw new Error('missing const ' + name);
  return m[0].replace('const ', 'var ');
}

function makeCtx(opts){
  opts = opts || {};
  var store = {};
  var idbCalls = [];
  var ctx = {
    console: { warn: function(){}, info: function(){}, log: function(){} },
    state: { syncRevision: 13276, _plannerSafeMode: !!opts.safe, syncOutbox: [], syncDirtyEntityKeys: {}, syncNeedsSnapshot: false },
    localStorage: {
      getItem: function(k){ return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem: function(k, v){ store[k] = String(v); }
    },
    plannerLastDiskPayloadStr_: 'x'.repeat(1234),
    getPlannerEmployeeId_: function(){ return 'emp'; },
    parseIsoMs_: function(s){ return Date.parse(s) || 0; },
    getPersistPayload: function(){ throw new Error('전체 데이터를 만들면 안 됨'); },
    openPlannerIdb_: function(){
      return Promise.resolve({
        transaction: function(){
          var tx = { objectStore: function(){ return {
            get: function(k){ idbCalls.push('get:' + k); var r = {}; setTimeout(function(){ r.result = undefined; r.onsuccess && r.onsuccess(); }, 0); return r; },
            put: function(v, k){ idbCalls.push('put:' + k); setTimeout(function(){ tx.oncomplete && tx.oncomplete(); }, 0); },
            delete: function(k){ idbCalls.push('delete:' + k); setTimeout(function(){ tx.oncomplete && tx.oncomplete(); }, 0); }
          }; } };
          return tx;
        }
      });
    },
    PLANNER_IDB_STORE: 'kv',
    PlannerSyncSupabase: opts.supabase ? { configured: function(){ return true; } } : undefined,
    setTimeout: setTimeout, Date: Date, JSON: JSON, Promise: Promise, Math: Math, String: String, Object: Object, Array: Array, parseInt: parseInt
  };
  vm.createContext(ctx);
  var code = [
    constLine('PLANNER_SYNC_HISTORY_KEY'),
    constLine('PLANNER_SYNC_HISTORY_META_KEY'),
    constLine('PLANNER_SYNC_HISTORY_LEGACY_DROPPED_KEY'),
    'var PLANNER_SYNC_HISTORY_MAX = 5; var _syncHistoryMetaCache_ = null;',
    grab('idbDeleteKv_'), grab('dropLegacySyncHistoryOnce_'), grab('syncHistoryEntryMeta_'),
    grab('readSyncHistoryList_'), grab('writeSyncHistoryList_'), grab('syncHistoryPayloadBytes_'),
    grab('pushSyncHistorySnapshot_'), grab('plannerSnapshotUnsupported_'), grab('hasPendingLocalSyncChanges_')
  ].join('\n');
  vm.runInContext(code, ctx);
  ctx._store = store; ctx._idbCalls = idbCalls;
  return ctx;
}

(async function(){
  // 1) 기록은 작은 값만, IndexedDB 예전 키를 읽지 않는다
  var c = makeCtx({});
  for(var i = 0; i < 7; i++){
    c.state.syncRevision = 13270 + i;
    await c.pushSyncHistorySnapshot_('서버 동기화');
  }
  var raw = c._store['ht_sync_history_meta_v2'] || '';
  var list = JSON.parse(raw).entries;
  assert(list.length === 5, '기록은 최대 5개');
  assert(raw.length < 3000, '기록 전체가 작다 (' + raw.length + '자)');
  assert(list.every(function(e){ return !('payloadStr' in e); }), '전체 데이터 사본(payloadStr)을 저장하지 않는다');
  assert(list[0].bytes === 1234 && list[0].syncRevision === 13276, '크기와 서버 번호를 남긴다');
  assert(c._idbCalls.length === 0, '기록 저장·읽기에 IndexedDB를 쓰지 않는다');
  var read = await c.readSyncHistoryList_();
  assert(read.length === 5 && read[0].id === list[0].id, '동기화 창은 작은 기록만 읽는다');

  // 2) 안전 모드: 읽지도 쓰지도 않는다
  var s = makeCtx({ safe: true });
  s._store['ht_sync_history_meta_v2'] = raw;
  assert((await s.readSyncHistoryList_()).length === 0, '안전 모드에서는 기록을 읽지 않는다');
  assert((await s.pushSyncHistorySnapshot_('x')) === null, '안전 모드에서는 기록을 남기지 않는다');

  // 3) 예전 키 정리: 읽지 않고 한 번만 지운다
  var d = makeCtx({});
  await d.dropLegacySyncHistoryOnce_();
  await d.dropLegacySyncHistoryOnce_();
  assert(d._idbCalls.join(',') === 'delete:ht_sync_history_v1', '예전 키는 읽지 않고 한 번만 지운다');

  // 4) Supabase: 전체 저장본 표시만 남은 경우 대기 건이 아니다
  var sb = makeCtx({ supabase: true });
  sb.state.syncNeedsSnapshot = true;
  assert(sb.hasPendingLocalSyncChanges_() === false, 'Supabase에서는 전체 저장본 표시만으로 대기 건이 아니다');
  sb.state.syncOutbox = [{ key: 'draft:x' }];
  assert(sb.hasPendingLocalSyncChanges_() === true, '진짜 대기 항목은 그대로 센다');
  var gas = makeCtx({});
  gas.state.syncNeedsSnapshot = true;
  assert(gas.hasPendingLocalSyncChanges_() === true, 'Supabase가 아니면 예전 동작 유지');

  // 5) 코드 경로 확인
  assert(/if\(!mutations\.length && plannerSnapshotUnsupported_\(\)\)\{\s*state\.syncNeedsSnapshot = false;/.test(src), '푸시: 보낼 항목이 없으면 전체 묶음을 만들지 않는다');
  assert(src.indexOf("pushSyncHistorySnapshot_('동기화 직전', { payload: payload })") < 0, '동기화 직전 백업이 전체 데이터를 기록에 넣지 않는다');
  assert(/n < 1 && state\.syncNeedsSnapshot && plannerSnapshotUnsupported_\(\)/.test(src), '남은 건수: Supabase 전체 저장본 표시는 0건');
  assert(/dropLegacySyncHistoryOnce_\(\)/.test(grab('readSyncHistoryList_')) === false, '읽기 함수는 예전 키를 건드리지 않는다');

  console.log(fail ? ('실패 ' + fail) : '모두 통과');
  process.exit(fail ? 1 : 0);
})().catch(function(e){ console.log('ERROR', e); process.exit(1); });
