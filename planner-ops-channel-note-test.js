/* node planner-ops-channel-note-test.js
 * 게시 기록 칩이 쓰는 노트 이름(ch-<채널 id>)을 setOpsSingleNote_가 받아 주는지 확인한다. 서버에는 쓰지 않는다. */
var fs = require('fs'), vm = require('vm'), path = require('path');
var src = fs.readFileSync(path.join(__dirname, 'planner.js'), 'utf8');
var i = src.indexOf('function setOpsSingleNote_('), depth = 0, started = false, end = -1;
for(var j = i; j < src.length; j++){ var c = src[j]; if(c === '{'){ depth++; started = true; } else if(c === '}'){ depth--; if(started && depth === 0){ end = j + 1; break; } } }
var queued = [];
var ctx = { console: console, queued: queued, om: { notes: {}, notesAt: {} } };
ctx.getOpsManualState_ = function(){ return ctx.om; };
ctx.enqueueOneSyncKey_ = function(k, v){ queued.push(k); };
vm.createContext(ctx); vm.runInContext(src.slice(i, end), ctx);
var seed = fs.readFileSync(path.join(__dirname, 'ops-marketing-seed.js'), 'utf8');
var ids = []; var re = /\{ id: '([a-z0-9_]+)'[^}]*manualPost: true/g, m;
while((m = re.exec(seed))) ids.push(m[1]);
var failed = 0;
if(ids.length < 8){ failed++; console.error('FAIL: manual channel ids not found', ids); }
ids.forEach(function(id){
  ctx.setOpsSingleNote_('ch-' + id, '{"marks":[]}');
  if(queued.indexOf('ops:note:ch-' + id) < 0){ failed++; console.error('FAIL: ch-' + id + ' was not saved'); }
});
if(failed){ console.error(failed + ' failed'); process.exit(1); }
console.log('planner-ops-channel-note-test: ok (' + ids.length + ' channels)');
