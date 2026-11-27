// 읽기 전용 재현: 서버·localStorage 없이 저장 행 → 로드 왕복만 돌린다.
var fs = require('fs'), vm = require('vm');
var dir = process.argv[2] || __dirname;
var src = fs.readFileSync(dir + '/planner.js', 'utf8');
function grab(name){
  var i = src.indexOf('function ' + name + '(');
  if(i < 0) throw new Error('missing ' + name);
  var depth = 0, j = src.indexOf('{', i);
  for(var k = j; k < src.length; k++){
    if(src[k] === '{') depth++;
    else if(src[k] === '}'){ depth--; if(!depth) return src.slice(i, k + 1); }
  }
}
var ctx = { console: console, Date: Date, JSON: JSON, Object: Object, Array: Array, String: String, parseInt: parseInt };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(dir + '/planner-sync-rules.js', 'utf8').replace(/^var PlannerSyncRules/m, 'PlannerSyncRules'), ctx);
var stubs = 'var state = { deletedDraftIds: {} };' +
  'function imageSigFromValue_(){ return ""; }' +
  'function purgeDeletedDraftsFromCatalog_(){}' +
  'function ensureSyncedContentDraftCards_(){}' +
  'function applyResolvedUserAddedStepOrMisc_(){}' +
  'function draftBlockedByDeletion_(id){' +
  '  if(typeof PlannerSyncRules !== "undefined" && PlannerSyncRules.plannerMayRebuildOrphanCard){' +
  '    return !PlannerSyncRules.plannerMayRebuildOrphanCard({ id: id, restoredIds: state.serverRestoredDraftIds || {}, serverDeletedIds: state.serverDeletedDraftIds || {}, localDeletedIds: state.deletedDraftIds || {} });' +
  '  }' +
  '  return !!(state.deletedDraftIds && state.deletedDraftIds[id]);' +
  '}' +
  'var CATEGORIES = []; for(var i=0;i<8;i++) CATEGORIES.push({ id: i, drafts: [] });';
vm.runInContext(stubs + ['isUserAddedDraftId_', 'userAddedDraftTimestamp_', 'normalizeDraftRowForSync_', 'collectExtraDrafts', 'mergeExtraDrafts'].map(grab).join('\n'), ctx);
var cases = [
  { id: 'd1-c1783678521226', cat: 1, ymd: '2026-11-13' },
  { id: 'd5-c1794226751677', cat: 5, ymd: '2026-11-10' },
  { id: 'd7-c1794227530433', cat: 7, ymd: '2026-11-11' }
];
var fail = 0;
cases.forEach(function(c){
  ctx.CATEGORIES[c.cat].drafts = [{ id: c.id, topic: '테스트', roadmapStepId: 's1', createdAt: new Date(parseInt(c.id.split('-c')[1], 10)).toISOString(), dateOverride: c.ymd, reviewStatus: 'reviewed', activityAt: new Date().toISOString() }];
  var saved = JSON.parse(JSON.stringify(vm.runInContext('collectExtraDrafts()', ctx)));
  var savedRow = saved[c.cat][0];
  ctx.__in = saved;
  vm.runInContext('mergeExtraDrafts(__in)', ctx);
  var loaded = ctx.CATEGORIES[c.cat].drafts[0];
  var label = ctx.PlannerSyncRules.plannerDraftListDate(loaded).label;
  var ok = loaded.dateOverride === c.ymd && loaded.reviewStatus === 'reviewed' && savedRow.reviewStatus === 'reviewed';
  if(!ok) fail++;
  console.log(c.id, '| 저장 행 dateOverride =', savedRow.dateOverride, '| reviewStatus =', savedRow.reviewStatus, '| 로드 후 =', loaded.dateOverride, loaded.reviewStatus, '| 목록 날짜 =', label, ok ? 'OK' : 'FAIL');
});
ctx.state.serverDeletedDraftIds = {
  'd1-c1779249870612': '2026-06-19T23:03:46.701Z',
  'd0-c1779374089796': '2026-10-06T07:25:36.874Z',
  'd0-c1779839972520': '2026-10-09T00:33:37.830Z'
};
ctx.state.serverRestoredDraftIds = {};
ctx.CATEGORIES[0].drafts = [
  { id: 'd0-c1779374089796', topic: '삭제된 글', createdAt: '2026-10-06T00:00:00.000Z' },
  { id: 'd0-c1779839972520', topic: '삭제된 글', createdAt: '2026-10-09T00:00:00.000Z' },
  { id: 'd2-c1793153417688', topic: '고아', createdAt: '2026-10-29T00:00:00.000Z' }
];
ctx.CATEGORIES[1].drafts = [
  { id: 'd1-c1779249870612', topic: '삭제된 글', createdAt: '2026-06-19T00:00:00.000Z' },
  { id: 'd1-c1783678521226', topic: '고아', createdAt: '2026-07-10T00:00:00.000Z', _syncPlaceholder: true }
];
var mixed = JSON.parse(JSON.stringify(vm.runInContext('collectExtraDrafts()', ctx)));
var savedIds = []
  .concat(mixed[0] || [], mixed[1] || [])
  .map(function(d){ return d.id; });
var saveOk = savedIds.indexOf('d2-c1793153417688') >= 0
  && savedIds.indexOf('d0-c1779374089796') < 0
  && savedIds.indexOf('d0-c1779839972520') < 0
  && savedIds.indexOf('d1-c1779249870612') < 0
  && savedIds.indexOf('d1-c1783678521226') < 0;
if(!saveOk) fail++;
console.log('저장에서 빠짐', savedIds.join(','), saveOk ? 'OK' : 'FAIL');
ctx.CATEGORIES.forEach(function(cat){ cat.drafts = []; });
ctx.__in = {
  0: [
    { id: 'd0-c1779374089796', topic: '삭제된 글' },
    { id: 'd2-c1793153417688', topic: '고아' }
  ],
  1: [
    { id: 'd1-c1779249870612', topic: '삭제된 글' },
    { id: 'd1-c1783678521226', topic: '고아' }
  ]
};
vm.runInContext('mergeExtraDrafts(__in)', ctx);
var shown = ctx.CATEGORIES[0].drafts.map(function(d){ return d.id; })
  .concat(ctx.CATEGORIES[1].drafts.map(function(d){ return d.id; }));
var showOk = shown.indexOf('d2-c1793153417688') >= 0
  && shown.indexOf('d1-c1783678521226') >= 0
  && shown.indexOf('d0-c1779374089796') < 0
  && shown.indexOf('d1-c1779249870612') < 0;
if(!showOk) fail++;
console.log('화면 카드', shown.join(','), showOk ? 'OK' : 'FAIL');
process.exit(fail ? 1 : 0);
