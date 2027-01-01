/* node planner-sync-rules-test.js */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var context = { module: { exports: {} }, exports: {} };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'planner-banned-words.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'planner-sync-rules.js'), 'utf8'), context);
var R = context.PlannerSyncRules;
var failed = 0;

assert(R.plannerShouldPersistView({ userEdited: false, beforeFp: 'a', afterFp: 'b' }) === false, 'opening or switching tabs does not persist');
assert(R.plannerShouldPersistView({ userEdited: true, beforeFp: 'a', afterFp: 'a' }) === false, 'same text after an edit does not persist');
assert(R.plannerShouldPersistView({ userEdited: true, beforeFp: 'a', afterFp: 'b' }) === true, 'a real edit persists');
assert(R.plannerSuggestKeywordLines('1. 목\n2. 어깨').length === 2, 'partial suggestions are kept');
assert(R.plannerSuggestKeywordLines('').length === 0, 'empty suggestion is empty');
assert(R.plannerSuggestKeywordLines('목 · 어깨 · 허리').length === 3, 'one-line suggestions split');
assert(R.plannerLayoutFileListed(['a.jpg']) === false, 'missing layout file is not downloaded');
assert(R.plannerLayoutFileListed(['_layout.json', 'a.jpg']) === true, 'listed layout file can be read');
assert(R.plannerExplicitPublishText({ generated: '긴 초안 본문입니다', finalText: '' }) === '', 'generated text is not a publish mark');
assert(R.plannerExplicitPublishText({ finalText: '사용자가 발행한 글' }) === '사용자가 발행한 글', 'explicit final text is a publish mark');
assert(R.plannerConnectionDropped('스크립트 엔드포인트 연결 닫힘') === true, 'closed endpoint is a connection drop');
assert(R.plannerConnectionDropped('저장했습니다') === false, 'a normal message is not a connection drop');

var plannerSrc = fs.readFileSync(path.join(__dirname, 'planner.js'), 'utf8');
var socialSrc = fs.readFileSync(path.join(__dirname, 'planner-social.js'), 'utf8');
assert(plannerSrc.indexOf('requestCloseSheet_') >= 0, 'card close asks before saving unsaved edits');
assert(plannerSrc.indexOf('if(beforeLen > afterLen) persistDraftContent_') < 0, 'opening a card does not persist image normalization');
assert(plannerSrc.indexOf('state._newItemKeepKeys = { topic: true }') >= 0, 'suggestions are not flushed away');
assert(socialSrc.indexOf('hasLayout ? readLayout') >= 0, 'missing layout file is not requested');
assert(socialSrc.indexOf("commitSheetTabPublish_(r.draft_id") < 0, 'a cloud post does not mark 발행완료 by itself');

function assert(cond, msg){
  if(cond) return;
  failed++;
  console.error('FAIL: ' + msg);
}

var op = { mutationId: 'm1', version: 2, key: 'setting:x', value: 'b', baseEntityRevision: 1 };
var keptStuck = R.plannerFilterAckedOutbox([op], { ack: { m1: 1 }, sentByKey: {} });
assert(keptStuck.length === 1, 'ack version 1 must keep a version 2 row');

var flushed = R.plannerFilterAckedOutbox([op], { ack: { m1: 2 }, sentByKey: {} });
assert(flushed.length === 0, 'ack against the sent version removes the row');

var idempotent = R.plannerFilterAckedOutbox([op], { ack: {}, sentByKey: {} });
assert(idempotent.length === 1, 'idempotent (not in ack map) keeps the row');

var rotated = R.plannerNextMutation(op, function(){ return 'm2'; });
assert(rotated.mutationId === 'm2' && rotated.version === 3, 'version bump mints a new mutation id');
var afterRotate = {
  mutationId: rotated.mutationId,
  version: rotated.version,
  key: op.key,
  value: 'b'
};
var afterOk = R.plannerFilterAckedOutbox([afterRotate], { ack: { m2: 3 }, sentByKey: {} });
assert(afterOk.length === 0, 'rotated row is removed when the new version is accepted');

var newer = { mutationId: 'm9', version: 4, key: 'setting:x' };
var duringEdit = R.plannerFilterAckedOutbox([newer], {
  ack: { m2: 3 },
  sentByKey: { 'setting:x': { version: 3 } }
});
assert(duringEdit.length === 1, 'a newer local version is kept when the ack is for an older send');

var card = { mutationId: 'c1', version: 1, key: 'draft:d1' };
var body = { mutationId: 'b1', version: 1, key: 'generated:d1' };
var coupled = R.plannerFilterAckedOutbox([card, body], { ack: { c1: 1 }, sentByKey: {} });
assert(coupled.length === 1 && coupled[0].key === 'generated:d1', 'an accepted card leaves even while its body is still queued');
var both = R.plannerFilterAckedOutbox([card, body], { ack: { c1: 1, b1: 1 }, sentByKey: {} });
assert(both.length === 0, 'card leaves once the body is accepted');

var postureSteps = [
  { id: 's1', title: '운동상식' },
  { id: 's2', title: '유연성·스트레칭' },
  { id: 's3', title: '자세·거북목·라운드 숄더' }
];
assert(R.plannerSameStepId('3', 's3'), 'numeric step id matches the canonical id');
assert(!R.plannerSameStepId('3', 's2'), 'a different step id does not match');
assert(R.plannerCountDraftsForStep(postureSteps, [
  { roadmapStepId: '3', series: '자세·거북목·라운드 숄더', topic: '거북목' },
  { roadmapStepId: 's1', topic: '운동' }
], 's3') === 1, 'posture drawer counts a draft stored as step 3');
assert(R.plannerCountDraftsForStep(postureSteps, [
  { series: '자세 거북목 라운드 숄더', topic: '라운드 숄더' }
], 's3') === 1, 'a missing step id still counts by the drawer name');
assert(R.plannerTopicDrawerKey('자세·거북목·라운드 숄더') === R.plannerTopicDrawerKey('자세 거북목 라운드 숄더'), 'posture drawer names match');

var many = [];
for(var i = 0; i < 13; i++) many.push({ key: 'draft:t' + i, mutationId: 'k' + i, version: 1 });
assert(R.plannerTrimOutbox(many).length === 13, 'trim keeps every outbox row, including the 13th');

assert(R.plannerIsProtectedDelete({ key: 'draft:d1', deleted: true, value: null }), 'draft delete is protected');
assert(R.plannerIsProtectedDelete({ key: 'deleted:d1', deleted: false, value: '2026-01-01' }), 'deleted: tombstone is protected');
assert(!R.plannerIsProtectedDelete({ key: 'setting:x', deleted: false, value: 'a' }), 'ordinary setting is not a protected delete');

var batch = R.plannerSelectSyncBatch([
  { key: 'draft:d1', value: 'card' },
  { key: 'generated:d1', value: 'body' },
  { key: 'pinned:d1', value: 'pin' }
], {
  maxItems: 8,
  maxBytes: 5000,
  bytesOf: function(op){ return op.key.indexOf('generated:') === 0 ? 100 : 10; }
});
assert(batch.length === 2 && batch[0].key === 'generated:d1' && batch[1].key === 'pinned:d1',
  'card waits while its body is still unsent');

var together = R.plannerSelectSyncBatch([
  { key: 'generated:d1', value: 'body' },
  { key: 'draft:d1', value: 'card' }
], { maxItems: 8, maxBytes: 5000, bytesOf: function(){ return 10; } });
assert(together.length === 2 && together[0].key === 'generated:d1' && together[1].key === 'draft:d1',
  'body and card can share a batch when the body is first');

var huge = R.plannerSelectSyncBatch([
  { key: 'blob:abc:99', value: 'xxxx' }
], { maxItems: 2, maxBytes: 20, bytesOf: function(){ return 80; } });
assert(huge.length === 1 && huge[0].key === 'blob:abc:99', 'one oversized blob is still sent');

var incremental = [
  { key: 'setting:a', change_seq: 4 },
  { key: 'ops:checked:b', change_seq: 7 }
];
var indexOnly = [{ key: 'draft:z', change_seq: 99 }];
assert(R.plannerIncrementalCursor(3, incremental) === 7, 'cursor is the incremental max');
assert(R.plannerIncrementalCursor(3, incremental) !== 99, 'index seq 99 does not move the cursor');
assert(R.plannerKeysetAdvance(incremental, 'change_seq') === 7, 'keyset continues after the last row');
assert(R.plannerKeysetAdvance(indexOnly, 'key') === 'draft:z', 'prefix keyset uses the last key');
assert(R.plannerIncrementalCursor(10, []) === 10, 'partial fetch keeps the cursor it started with');

assert(!R.plannerServerRevHigher(4, 4), 'equal entity rev is not server-newer');
assert(!R.plannerServerRevHigher(3, 4), 'older server rev is not server-newer');
assert(R.plannerServerRevHigher(5, 4), 'strictly higher server rev wins');

assert(R.plannerIsAuthFailure({ message: 'JWT expired' }), 'JWT expired is auth');
assert(R.plannerIsAuthFailure({ code: 'PGRST301' }), 'PGRST301 is auth');
assert(R.plannerIsAuthFailure({ code: 'PGRST303' }), 'PGRST303 is auth');
assert(R.plannerIsAuthFailure({ status: 401, message: 'permission' }), 'HTTP 401 is auth');
assert(R.plannerIsAuthFailure({ message: 'not authenticated' }), 'not authenticated is auth');
assert(!R.plannerIsAuthFailure({ message: 'timeout', status: 500 }), 'a timeout is not auth');

var conflicted = { mutationId: 'm1', version: 2, key: 'draft:d1', value: 'local edit' };
var keptConflict = R.plannerFilterAckedOutbox([conflicted], {
  ack: {},
  sentByKey: { 'draft:d1': { version: 2 } },
  holdKeys: R.plannerConflictHoldKeys([{ key: 'draft:d1', serverValue: 'server' }])
});
assert(keptConflict.length === 1 && keptConflict[0].value === 'local edit',
  'a conflict key stays queued until the user chooses');

var cardHeld = { mutationId: 'c1', version: 1, key: 'draft:d9' };
var bodyHeld = { mutationId: 'b9', version: 1, key: 'generated:d9', value: 'body' };
var heldPair = R.plannerFilterAckedOutbox([cardHeld, bodyHeld], {
  ack: { c1: 1, b9: 1 },
  sentByKey: { 'draft:d9': { version: 1 }, 'generated:d9': { version: 1 } },
  holdKeys: { 'generated:d9': true }
});
assert(heldPair.length === 1 && heldPair[0].key === 'generated:d9', 'an accepted card leaves while a conflicting body stays');

var acceptedOnly = R.plannerAcceptedSentByKey([
  { mutationId: 'm1', version: 2, key: 'draft:d1' },
  { mutationId: 'm2', version: 1, key: 'draft:d2' }
], [
  { mutationId: 'm2', version: 1, key: 'draft:d2' }
]);
assert(!acceptedOnly['draft:d1'] && acceptedOnly['draft:d2'].version === 1,
  'a conflicted send is not treated as delivered');

var topics = [
  { id: 'late', slot: 2, index: 0, activityMs: 5000 },
  { id: 'first', slot: 1, index: 1, activityMs: 1000 },
  { id: 'third', slot: 3, index: 2, activityMs: 9000 }
];
function topicIds(mode){
  return topics.slice().sort(function(a, b){
    return R.plannerCompareTopicOrder(a, b, mode);
  }).map(function(row){ return row.id; }).join(',');
}
assert(topicIds('user') === 'first,late,third', 'user order follows the slot, not activity');
assert(topicIds('activity') === 'third,late,first', 'activity sort stays available');
assert(R.plannerTopicSlot('2/5') === 2, 'slot reads the numerator');
assert(R.plannerTopicSlot('') == null, 'blank step is not a slot');
assert(R.plannerCompareTopicOrder(
  { slot: null, index: 1, activityMs: 9 },
  { slot: null, index: 0, activityMs: 1 },
  'user'
) > 0, 'without a slot, user order is the list index');

var quotaPlan = R.plannerQuotaTrimPlan({
  outbox: [
    { key: 'generated:d1', value: 'unsynced body' },
    { key: 'draft:d2', value: 'user order' }
  ],
  generatedIds: ['d1', 'd2', 'd3']
});
assert(quotaPlan.keepOutbox === true && quotaPlan.outbox.length === 2, 'quota trim keeps every outbox row');
assert(quotaPlan.trimGeneratedIds.join(',') === 'd3', 'only an unqueued generated copy can be trimmed');
assert(quotaPlan.trimImages === true && quotaPlan.clearCaches === true, 'quota frees images and caches');
assert(R.plannerDataUrlOverLimit('data:image/jpeg;base64,' + 'x'.repeat(200000), 180000), 'a large image is over the quota trim line');
assert(!R.plannerDataUrlOverLimit('hello', 180000), 'plain text is not an image trim');

var smallBlob = R.plannerBlobSyncAction({ hash: 'h', data: 'data:image/jpeg;base64,abc' });
assert(smallBlob.action === 'queue' && !smallBlob.notice, 'a small image is queued');
var bigImage = R.plannerBlobSyncAction({
  hash: 'h2',
  data: 'data:image/png;base64,' + new Array(2200002).join('a')
});
assert(bigImage.action === 'compress' && bigImage.notice.indexOf('2.2MB') >= 0, 'an oversized image is compressed, not skipped');
var bigVideo = R.plannerBlobSyncAction({
  hash: 'h3',
  data: 'data:video/mp4;base64,' + new Array(2200002).join('b')
});
assert(bigVideo.action === 'reject' && bigVideo.notice.indexOf('영상') >= 0, 'an oversized video gets a Korean notice');

var stuckConflict = [{
  mutationId: 'm1',
  version: 2,
  key: 'draft:d1',
  value: 'unsynced edit',
  baseEntityRevision: 4
}];
var serverRevs = { 'draft:d1': 9 };
var choseServer = R.plannerApplyConflictResolution(stuckConflict, [
  { key: 'draft:d1', useLocal: false, serverRevision: 9 }
]);
assert(choseServer.outbox.length === 0, 'choosing the server removes that conflict row');
assert(R.plannerTopicGapAsks(choseServer.outbox, serverRevs).length === 0,
  'a server choice is not asked again on the next sync');
var keptOther = R.plannerApplyConflictResolution([
  { key: 'draft:d1', value: 'conflict', baseEntityRevision: 4 },
  { key: 'draft:d2', value: 'other edit', baseEntityRevision: 3 }
], [{ key: 'draft:d1', useLocal: false, serverRevision: 9 }]);
assert(keptOther.outbox.length === 1 && keptOther.outbox[0].key === 'draft:d2' && keptOther.outbox[0].value === 'other edit',
  'resolving one key leaves a different unsynced edit queued');

var choseLocal = R.plannerApplyConflictResolution(stuckConflict, [
  { key: 'draft:d1', useLocal: true, serverRevision: 9 }
]);
assert(choseLocal.outbox.length === 1 && choseLocal.outbox[0].value === 'unsynced edit',
  'choosing this device keeps the unsynced edit');
assert(choseLocal.outbox[0].baseEntityRevision === 9 && choseLocal.outbox[0].conflictResolved === 'local',
  'a local choice rebases onto the server revision');
assert(R.plannerTopicGapAsks(choseLocal.outbox, serverRevs).length === 0,
  'a rebased local choice is not a conflict on resync');
var serverMoved = R.plannerHealStaleConflictRows(choseLocal.outbox, { 'draft:d1': 12 });
assert(serverMoved.outbox[0].value === 'unsynced edit' && serverMoved.outbox[0].baseEntityRevision === 12,
  'a later server revision rebases the kept edit again');
assert(R.plannerTopicGapAsks(serverMoved.outbox, { 'draft:d1': 12 }).length === 0,
  'resolve then resync does not ask for the same key');

var v400Stuck = [{ mutationId: 'm-old', version: 3, key: 'draft:d9', value: 'phone edit', baseEntityRevision: 2 }];
var healedStuck = R.plannerHealStaleConflictRows(v400Stuck, { 'draft:d9': 8 });
assert(healedStuck.healed.join(',') === 'draft:d9', 'a stale v400 conflict row is healed');
assert(healedStuck.outbox[0].value === 'phone edit' && healedStuck.outbox[0].baseEntityRevision === 8,
  'healing keeps the unsynced edit and rebases it');
assert(R.plannerTopicGapAsks(healedStuck.outbox, { 'draft:d9': 8 }).length === 0,
  'a healed v400 row is not asked on the next check');
var leftOpen = R.plannerHealStaleConflictRows(v400Stuck, { 'draft:d9': 8 }, ['draft:d9']);
assert(leftOpen.healed.length === 0 && leftOpen.outbox[0].baseEntityRevision === 2,
  'an open conflict choice is not rewritten before the user picks');
assert(R.plannerTopicGapAsks(leftOpen.outbox, { 'draft:d9': 8 }).length === 1,
  'an unanswered conflict is still something to choose');

var healedOnce = R.plannerHealStaleConflictRows(
  [{ mutationId: 'm-phone', version: 1, key: 'draft:d9', value: 'phone edit', baseEntityRevision: 2 }],
  { 'draft:d9': 8 }
);
var healedTwice = R.plannerHealStaleConflictRows(healedOnce.outbox, { 'draft:d9': 8 });
assert(healedTwice.healed.length === 0 && healedTwice.outbox[0].baseEntityRevision === 8, 'heal does not rebase twice when the base already matches');
assert(healedTwice.outbox[0].value === 'phone edit' && healedTwice.outbox[0].mutationId === 'm-phone', 'a second heal keeps the unsynced value and mutation id');
assert(R.plannerQueuedTopicStable(healedOnce.outbox[0], 8), 'a row already based on the server revision is not requeued');
assert(!R.plannerQueuedTopicStable(healedOnce.outbox[0], 9), 'a newer server revision is not treated as already based');
var stalePublished = R.plannerHealStaleConflictRows(
  [{ mutationId: 'm-pub', version: 1, key: 'published:d9', value: { content: { blog: { problem: '옛 본문' } } }, baseEntityRevision: 2 }],
  { 'published:d9': 8 }
);
assert(stalePublished.healed.length === 0 && stalePublished.outbox[0].baseEntityRevision === 2,
  'a stale published body is not rebased onto the newer server revision');
assert(R.plannerTopicGapAsks(stalePublished.outbox, { 'published:d9': 8 }).length === 1,
  'a stale published body still asks instead of uploading over the server');
var afterHealUpload = R.plannerTopicGapUploadKeys({
  uploadKeys: ['draft:d9'],
  outbox: healedOnce.outbox,
  serverRev: { 'draft:d9': 8 },
  acceptedKeys: []
});
assert(afterHealUpload.length === 0, 'a healed row is not uploaded again on the next list check');

var nineteen = [];
for(var n = 0; n < 19; n++){
  nineteen.push({ mutationId: 'm' + n, version: 1, key: 'draft:local' + n, value: 'unsynced ' + n, baseEntityRevision: 0 });
}
var stablePlan = R.plannerTopicGapUploadKeys({
  uploadKeys: nineteen.map(function(op){ return op.key; }).concat(['draft:brand-new']),
  outbox: nineteen,
  serverRev: {},
  acceptedKeys: {}
});
assert(stablePlan.length === 1 && stablePlan[0] === 'draft:brand-new', 'queued local topics are not uploaded again');
assert(nineteen.length === 19 && nineteen[0].value === 'unsynced 0' && nineteen[18].mutationId === 'm18', 'the 19 unsynced rows stay in the outbox');

var acceptedRow = [{ mutationId: 'm19', version: 1, key: 'draft:d19', value: 'local topic', baseEntityRevision: 0 }];
var afterAccept = R.plannerFilterAckedOutbox(acceptedRow, { ack: { m19: 1 }, sentByKey: {} });
assert(afterAccept.length === 0, 'an accepted row leaves the outbox');
var acceptedKeys = R.plannerAcceptedUploadKeys(acceptedRow, afterAccept, { m19: 1 });
assert(acceptedKeys.join(',') === 'draft:d19', 'an accepted key is remembered');
var reupload = R.plannerTopicGapUploadKeys({
  uploadKeys: ['draft:d19'],
  outbox: afterAccept,
  serverRev: {},
  acceptedKeys: acceptedKeys
});
assert(reupload.length === 0, 'an accepted key is not re-added as a local-only upload');
assert(R.plannerAcceptedUploadKeys(acceptedRow, acceptedRow, { m19: 1 }).length === 0, 'a key that is still queued is not marked accepted');
assert(R.plannerAcceptedUploadKeys([{ key: 'draft:d19', value: 'local topic' }], [], {}).length === 0, 'a row without an ack is not treated as accepted');

var boot1 = R.plannerBootCrashState(0, { limit: 3 });
var boot2 = R.plannerBootCrashState(boot1.count, { limit: 3 });
var boot3 = R.plannerBootCrashState(boot2.count, { limit: 3 });
assert(boot1.count === 1 && boot1.safeMode === false, 'the first boot is not safe mode');
assert(boot2.count === 2 && boot2.safeMode === false, 'the second boot is not safe mode');
assert(boot3.count === 3 && boot3.safeMode === true && boot3.clearAfterMs === 12000, 'a third quick boot starts safe mode');

assert(R.plannerNextBlobCompress(['h1', 'h2'], true) === null, 'compression waits while one image is running');
assert(R.plannerNextBlobCompress(['h1', 'h2'], false) === 'h1', 'compression takes the first image only');

var julyDraft = { id: 'd4-c1784719203187', topic: '목 설명', createdAt: '2026-07-24', activityAt: '2026-07-24' };
var julyDate = R.plannerDraftListDate(julyDraft);
assert(julyDate.label === '7.24.' && julyDate.edited === false, 'an untouched July draft still shows 7.24.');
var editedDraft = R.plannerNoteDraftActivity(julyDraft, '2026-10-26T09:00:00');
assert(editedDraft.topic === '목 설명' && editedDraft.activityAt === '2026-10-26T09:00:00', 'a content edit keeps the topic and stamps activity');
var octoberDate = R.plannerDraftListDate(editedDraft);
assert(octoberDate.label === '10.26.' && octoberDate.edited === true && octoberDate.ms > julyDate.ms, 'the list date moves to the edit day');
var thumbDraft = R.plannerNoteDraftActivity(julyDraft, '2026-10-26');
assert(R.plannerDraftListDate(thumbDraft).label === '10.26.', 'thumbnail creation uses the new activity day');
assert(R.plannerDraftActivityDay(julyDraft.activityAt) !== R.plannerDraftActivityDay(editedDraft.activityAt), 'a new activity day is a sync change');
assert(R.plannerDraftActivityDay('2026-10-26T01:00:00') === R.plannerDraftActivityDay('2026-10-26T20:00:00'), 'the same local day does not count as a new sync day');
var newerUpdated = R.plannerDraftListDate({ id: 'd4-c1', createdAt: '2026-07-24', activityAt: '2026-07-24', updatedAt: '2026-10-26' });
assert(newerUpdated.label === '10.26.' && newerUpdated.edited === true, 'a newer updatedAt is shown even when activityAt is still July');

assert(R.plannerPromptConflictAction({
  key: 'prompt:0:blog',
  localText: '같은 지침\n',
  remoteText: '같은 지침',
  userEdited: true
}) === 'align', 'the same prompt text is not a conflict');
assert(R.plannerPromptConflictAction({
  key: 'prompt:base',
  localText: '자동으로 바뀐 기본 지침',
  remoteText: '서버에 저장된 지침',
  userEdited: false
}) === 'adopt-server', 'an untouched prompt follows the server');
assert(R.plannerPromptConflictAction({
  key: 'prompt:1:insta',
  localText: '이 기기에서 고친 지침',
  remoteText: '다른 기기에서 고친 지침',
  userEdited: true
}) === 'ask', 'a prompt edited on both sides still asks');
assert(R.plannerPromptConflictAction({
  key: 'draft:d1',
  localText: '원고',
  remoteText: '다른 원고',
  userEdited: false
}) === 'keep', 'a draft is not treated as a prompt');
assert(R.plannerTopicDrawerKey('허리·골반·고관절') === R.plannerTopicDrawerKey('허리 / 골반 / 고관절'),
  'a drawer title matches when only the separator differs');
assert(R.plannerTopicDrawerKey('3단계 · 허리·골반·고관절') === '허리골반고관절',
  'a step prefix is ignored when matching a drawer');
assert(R.plannerImportNeedsMove({ imported: true, stepId: 'misc', miscId: 'misc', stepResolves: false }) === true,
  'an imported card still in misc is moved again');
assert(R.plannerImportNeedsMove({ imported: true, stepId: 's3', stepResolves: true }) === false,
  'an imported card already in a real drawer stays');
assert(R.plannerImportNeedsMove({ imported: true, stepId: 'gone', stepResolves: false }) === true,
  'an imported card whose drawer id is missing is moved again');
var left = R.plannerKeysLeftBehind(
  [{ key: 'draft:a' }, { key: 'prompt:base' }, { key: 'draft:b' }],
  [{ key: 'draft:a' }]
);
assert(left.join(',') === 'prompt:base,draft:b', 'the batch remainder is the keys that were not sent');
assert(R.plannerSameKeyList(['draft:b', 'prompt:base'], ['prompt:base', 'draft:b']),
  'the same leftover keys count as a stalled batch');
assert(R.plannerStripClinicTitlePrefix('[약수/인천] 유연한데 왜 자꾸 삐끗할까') === '유연한데 왜 자꾸 삐끗할까',
  'a stored clinic prefix is removed from the title');
assert(R.plannerStripClinicTitlePrefix('[약수/인천] [약수/인천] 모니터 앞에서 목이 뻣뻣할 때') === '모니터 앞에서 목이 뻣뻣할 때',
  'a repeated clinic prefix is removed');
assert(R.plannerStripClinicTitlePrefix('접두어 없는 제목') === '접두어 없는 제목',
  'a title without the prefix stays as written');

var journal = R.plannerRecordSyncJournal({ items: [] }, [
  { mutationId: 'm1', version: 2 },
  { mutationId: 'm1', version: 1 }
]);
assert(journal.items.length === 1 && journal.items[0].v === 2, 'a journal keeps the higher confirmed version');
var queued = [
  { mutationId: 'm1', version: 2, key: 'draft:a' },
  { mutationId: 'm2', version: 1, key: 'draft:b' },
  { mutationId: 'm1', version: 3, key: 'draft:a2' }
];
var leftQueue = R.plannerApplySyncJournal(queued, journal);
assert(leftQueue.length === 2 && leftQueue[0].mutationId === 'm2' && leftQueue[1].version === 3,
  'a journal drops only the confirmed version and keeps a newer one');
assert(R.plannerApplySyncJournal(queued, { items: [] }).length === 3, 'an empty journal leaves the queue');

var sameWorkDifferent = R.plannerMergeDuplicateGroup([
  { id: 'd6-c1782810860369', topic: '가져온 주제', placeholder: true, createdAt: '2026-10-29T01:00:00.000Z', workKey: 'blog#같은글', content: { blog: { problem: '본문' } } },
  { id: 'd6-c1782810860370', topic: '가져온 주제', placeholder: true, createdAt: '2026-10-29T02:00:00.000Z', workKey: 'blog#같은글', content: { blog: { problem: '다른 글', selfCare: '추가' } } }
]);
assert(!sameWorkDifferent.changed && sameWorkDifferent.retireIds.length === 0, 'the same work key with different text is not merged');
var emptyCards = R.plannerMergeDuplicateGroup([
  { id: 'e1', placeholder: true, content: {} },
  { id: 'e2', placeholder: true, content: { blog: { problem: '' } } }
]);
assert(!emptyCards.changed && emptyCards.retireIds.length === 0, 'empty cards are not merged');
var movedRefs = R.plannerRetargetDuplicateRefs({
  keepId: 'd6-keep',
  retireIds: ['d6-old'],
  assignments: [{ draftId: 'd6-old', stepId: 's3', order: 1 }]
});
assert(movedRefs.ok && movedRefs.assignments.length === 1 && movedRefs.assignments[0].draftId === 'd6-keep' && movedRefs.assignments[0].stepId === 's3', 'assignments move to the kept card');
var tabOnly = R.plannerRetargetDuplicateRefs({
  keepId: 'keep',
  retireIds: ['old'],
  published: {
    keep: { content: { blog: { problem: '같음' } }, updatedAt: '2026-10-29T01:00:00.000Z' },
    old: { content: { blog: { problem: '같음' } }, updatedAt: '2026-10-29T02:00:00.000Z', tabPublished: { blog: '2026-10-29T03:00:00.000Z' } }
  }
});
assert(!tabOnly.ok, 'a retiring card with its own tabPublished is not merged');
var brandMove = R.plannerRetargetDuplicateRefs({
  keepId: 'keep',
  retireIds: ['old'],
  brandOverrides: { old: { series: '시리즈', topic: '가져온 주제' } }
});
assert(brandMove.ok && brandMove.brandOverrides.keep.series === '시리즈' && !brandMove.brandOverrides.old, 'brand settings only on the retiring card move to the kept card');
var brandDiff = R.plannerRetargetDuplicateRefs({
  keepId: 'keep',
  retireIds: ['old'],
  brandOverrides: { keep: { series: '가' }, old: { series: '나' } }
});
assert(!brandDiff.ok, 'different brand settings are not merged');
var differentWork = R.plannerMergeDuplicateGroup([
  { id: 'a', placeholder: true, workKey: 'blog#하나', content: { blog: { problem: '하나' } } },
  { id: 'b', placeholder: true, workKey: 'blog#둘', content: { blog: { problem: '둘' } } }
]);
assert(!differentWork.changed && differentWork.retireIds.length === 0, 'different articles are not merged');
var untitledDifferent = R.plannerMergeDuplicateGroup([
  { id: 'c1', placeholder: true, workKey: '', content: { blog: { problem: '가' } } },
  { id: 'c2', placeholder: true, workKey: '', content: { blog: { problem: '나' } } }
]);
assert(!untitledDifferent.changed, 'different text without a shared title is not merged');
var identical = R.plannerMergeDuplicateGroup([
  { id: 'c3', placeholder: true, workKey: '', content: { blog: { problem: '같음' } } },
  { id: 'c4', placeholder: true, workKey: '', content: { blog: { problem: '같음' } } }
]);
assert(identical.changed && identical.content.blog.problem === '같음', 'identical copies merge and keep the text');

// 발행 기록 날짜 읽기: 옛 발행 모달이 남긴 「10. 31.」 같은 값도 버리지 않는다
var NOW = new Date(2026, 10, 2, 12).getTime();
var SAVED = new Date(2026, 9, 31, 9).getTime();
function ymd(ms){ return R.plannerDayKey(ms); }
assert(ymd(R.plannerParsePublishStamp('2026-10-31T01:00:00.000Z', NaN, NOW)) === '2026-10-31', 'ISO stamp is read');
assert(ymd(R.plannerParsePublishStamp('10. 31.', SAVED, NOW)) === '2026-10-31', 'legacy "10. 31." is read with the saved year');
assert(ymd(R.plannerParsePublishStamp('10월 31일', NaN, NOW)) === '2026-10-31', 'legacy "10월 31일" is read');
assert(ymd(R.plannerParsePublishStamp('10/30', NaN, NOW)) === '2026-10-30', '"10/30" is read');
assert(ymd(R.plannerParsePublishStamp('12. 25.', NaN, NOW)) === '2025-12-25', 'a month-day later than today falls back to last year');
assert(R.plannerParsePublishStamp(true, SAVED, NOW) === SAVED, 'a bare true falls back to the saved time');
assert(isNaN(R.plannerParsePublishStamp(true, NaN, NOW)), 'a bare true with no fallback stays unreadable');
assert(R.plannerParsePublishStamp('13. 40.', SAVED, NOW) === SAVED, 'an impossible month-day falls back');
assert(R.plannerParsePublishStamp(SAVED, NaN, NOW) === SAVED, 'a millisecond number is kept');

// 게시 기록 합치기: 주 기록은 그대로, 보조 기록은 없는 날짜만
var d30 = new Date(2026, 9, 30, 10).getTime();
var d31 = new Date(2026, 9, 31, 10).getTime();
var d31b = new Date(2026, 9, 31, 20).getTime();
var merged = R.plannerMergePostEvents([d30], [[d31, d31b], [d30]]);
assert(merged.events.length === 2, 'same day from a later source is counted once');
assert(merged.added[0] === 1 && merged.added[1] === 0, 'only the missing day is added');
assert(merged.events.indexOf(d31) >= 0, 'the newer planner record extends the last post date');
var twoSameDay = R.plannerMergePostEvents([d31, d31b], []);
assert(twoSameDay.events.length === 2, 'two posts on one day in the primary source are both kept');
var skipBad = R.plannerMergePostEvents([NaN, d30], [[undefined, d31]]);
assert(skipBad.events.length === 2, 'unreadable values are skipped');

// 직접 적은 「YYYY-MM-DD」는 어느 시간대 기기에서도 같은 달력 날짜로 읽혀야 한다 (미국 기기에서 하루 밀리면 안 됨)
var rulesFile = path.join(__dirname, 'planner-sync-rules.js');
['Asia/Seoul', 'America/New_York', 'America/Los_Angeles', 'UTC'].forEach(function(tz){
  var out = require('child_process').execFileSync(process.execPath, ['-e',
    "var fs=require('fs'),vm=require('vm');var c={};vm.createContext(c);" +
    "vm.runInContext(fs.readFileSync(" + JSON.stringify(rulesFile) + ",'utf8'),c);var R=c.PlannerSyncRules;" +
    "var ms=R.plannerParsePublishStamp('2026-10-31',NaN);var bad=R.plannerParsePublishStamp('2026-02-31',123);" +
    "console.log(R.plannerDayKey(ms)+'|'+bad);"
  ], { env: Object.assign({}, process.env, { TZ: tz }) }).toString().trim();
  assert(out === '2026-10-31|123', 'YYYY-MM-DD stays the same calendar day in ' + tz + ' (got ' + out + ')');
});

// 블로그 복사 본문: 메타 줄만 빼고 본문·제목 글자는 남긴다
var cleaned = R.plannerCleanBlogCopyText('[블로그]\n제목: 허리가 접히나요?\n\n첫 문단입니다.\n\n1) 스트레칭\n\n#허리 #고관절\n');
assert(cleaned === '허리가 접히나요?\n\n첫 문단입니다.\n\n1) 스트레칭', 'blog copy drops [블로그], 제목:, hashtag lines (got ' + JSON.stringify(cleaned) + ')');
assert(R.plannerCleanBlogCopyText('제목: A\n본문 #태그 포함 문장') === 'A\n본문 #태그 포함 문장', 'inline # inside a sentence is kept');
assert(R.plannerCleanBlogCopyText('A\n\n\n\nB') === 'A\n\nB', 'extra blank lines collapse');

// 시연·핵심 포인트: 번호와 빈 줄을 저장 그대로 보여 주고, 복사에서만 번호를 뺀다
var rawOutline = '1. 첫째 동작\n\n2. 둘째 동작\n3. 셋째\n\n4. 넷째';
assert(R.plannerOutlineDisplayText(rawOutline, ['x']) === rawOutline, 'saved outline text is shown exactly as typed');
assert(R.plannerOutlineDisplayText('', ['가', '나']) === '1. 가\n\n2. 나', 'old array-only cards still show numbered');
assert(R.plannerOutlineFromText(rawOutline).join('|') === '첫째 동작|둘째 동작|셋째|넷째', 'legacy array keeps stripped lines');
assert(R.plannerOutlineCopyText(rawOutline, []) === '첫째 동작\n\n둘째 동작\n\n셋째\n\n넷째', 'copy drops section numbers');

// 회원 → 환자 (조사 보정)
var mp = R.plannerMemberToPatient;
assert(mp('회원이 아프다고 말해요') === '환자가 아프다고 말해요', 'member + 이 → 환자가');
assert(mp('회원은 숨을 참아요. 회원을 먼저 살펴요.') === '환자는 숨을 참아요. 환자를 먼저 살펴요.', 'member 은/을 → 는/를');
assert(mp('회원과 함께, 회원으로 온') === '환자와 함께, 환자로 온', 'member 과/으로 → 와/로');
assert(mp('회원이에요') === '환자예요', 'member 이에요 → 환자예요');
assert(mp('회원들이 많고 회원님께') === '환자들이 많고 환자분께', 'plural keeps 이, 님 → 분');
assert(mp('회원가입 정회원 회원권') === '회원가입 정회원 회원권', 'other nouns containing 회원 are untouched');
// 본문 URL 제거
assert(R.plannerStripBodyUrls('앞 문장\nhttps://a.com/x\n뒤 문장 https://b.com 끝') === '앞 문장\n뒤 문장 끝', 'urls are removed, url-only lines dropped');
// 네이버 태그
assert(R.plannerNaverTag('#Re:AlFace') === 'ReAlFace', 'tag special characters removed');
assert(R.plannerNaverTag('##약수역_운동!') === '약수역운동', 'tag keeps Korean, drops _ and !');
// 글자 수
assert(R.plannerBlogBodyLength(['가나다', '라마\nhttps://x.com']) === 7, 'length counts spaces/newlines but not urls (got ' + R.plannerBlogBodyLength(['가나다', '라마\nhttps://x.com']) + ')');
assert(R.plannerBlogLengthState(1500, false).state === 'short', 'under 1700 is short');
assert(R.plannerBlogLengthState(1900, false).state === 'ok', '1900 is ok');
assert(R.plannerBlogLengthState(5000, true).state === 'long' && R.plannerBlogLengthState(1900, true).state === 'ok', 'expert posts use the same 1,900 guide');
assert(R.plannerBlogLengthState(1000, false, true).state === 'ok', 'daily intro around 1,000 is ok');
assert(R.plannerBlogLengthState(540, false, true).state === 'short', 'daily intro around 540 is short');
assert(R.plannerLooksDailyIntroBlog('회원 변화·일상') === true, 'member-change daily topic is detected');
assert(R.plannerLooksDailyIntroBlog('앉아서 일하는 당신을 위한 3분 루틴') === false, 'self-care topic is not treated as daily intro');
assert(R.plannerLintAiVoiceHits('어떤 하루들이 있었을까요?\n\n그렇게 하루들이 이어졌습니다.').length >= 2, 'mechanical daily headings and closing are flagged');
assert(R.plannerLintAiVoiceHits('이번 주에는 어떤 장면이 있었을까요?').length >= 1, 'weekly scene question heading is flagged');
assert(R.plannerLintAiVoiceHits('연말의 하루는 어떻게 마무리될까요?').length >= 1, 'year-end closing question is flagged');
assert(R.plannerLintAiVoiceHits('손을 엉덩이 아래에 넣어 보세요. 뼈 끝이 닿나요?').length === 0, 'ordinary self-check question is not flagged');
assert(R.plannerLintAiVoiceHits('앉아 있을 때 좌골이 의자에 닿아 있어?').length === 0, 'threads self-check question is not flagged');
assert(R.plannerLintContent({ catId: 1, topic: '회원 변화·일상', blog: { problem: '짧은 도입입니다.', explanation: '짧은 본문입니다.', cta: '마무리입니다.' }, visible: { blog: ['problem', 'explanation', 'cta'] } }).some(function(i){ return i.code === 'warn' && /짧아요/.test(i.msg || ''); }), 'short daily blog gets a length warning');
assert(!R.plannerLintContent({ catId: 1, topic: '회원 변화·일상', blog: { problem: Array(40).join('계절이 바뀌면 몸이 먼저 반응합니다. '), explanation: Array(50).join('실전에서는 강도보다 리듬을 먼저 맞춥니다. '), cta: '한 해를 마무리하는 가장 편안한 방법은 서두르지 않는 일입니다.' }, visible: { blog: ['problem', 'explanation', 'cta'] } }).some(function(i){ return i.code === 'warn' && /짧아요/.test(i.msg || ''); }), 'daily blog over 900 characters is not given a short warning');
assert(R.plannerLintContent({ catId: 1, blog: { explanation: '이번 주에는 어떤 장면이 있었을까요?\n\n그렇게 하루들이 이어졌습니다.' }, visible: { blog: ['explanation'] } }).some(function(i){ return i.code === 'warn' && /상투적/.test(i.msg || ''); }), 'blog lint flags AI voice cliches');
assert(!R.plannerLintContent({ catId: 1, blog: { explanation: '추워질수록 강도보다 리듬이 먼저입니다.\n\n혼자 당길 때와 옆에서 맞춰 갈 때의 차이를 함께 봅니다.' }, visible: { blog: ['explanation'] } }).some(function(i){ return /상투적/.test(i.msg || ''); }), 'natural narrative headings are not flagged');
assert(R.plannerLintContent({ catId: 1, insta: { hook: '연말이 가까워지면', caption: '어떤 하루들이 있었을까요?\n\n그렇게 하루들이 이어졌습니다.', hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['caption'] } }).some(function(i){ return /상투적/.test(i.msg || ''); }), 'instagram lint flags AI voice cliches');
assert(R.plannerStrongClaimWords('대부분 항상 그래요').join('|') === '대부분|항상', 'strong claim words found');
assert(R.plannerLintStudyCiteMissingResult('WalkBack 연구는 요통이 있는 성인을 대상으로 걷기와 교육을 비교했습니다.'), 'study design without results is flagged');
assert(!R.plannerLintStudyCiteMissingResult('WalkBack 연구는 요통이 있는 성인을 대상으로 걷기와 교육을 비교했고, 재발까지 기간이 더 길었습니다.'), 'study citation with a conclusion is not flagged');
assert(!R.plannerLintStudyCiteMissingResult('의자에 앉아 손을 엉덩이 아래에 넣어 보세요.'), 'ordinary copy is not treated as a study citation');
assert(R.plannerLintContent({ catId: 0, blog: { explanation: '한 논문은 성인 요통 환자를 대상으로 걷기와 교육을 비교했습니다.' }, visible: { blog: ['explanation'] } }).some(function(i){ return i.code === 'info' && /핵심 결과/.test(i.msg || ''); }), 'lint asks for study results when only design is written');
assert(!R.plannerLintContent({ catId: 0, blog: { explanation: '한 논문은 성인 요통 환자를 대상으로 걷기와 교육을 비교했고, 걷기 그룹의 재발이 줄었습니다.' }, visible: { blog: ['explanation'] } }).some(function(i){ return /핵심 결과/.test(i.msg || ''); }), 'lint stays quiet when the study conclusion is present');

var buriedCaption = [
  'WalkBack 연구는 요통에서 회복한 성인 701명을 대상으로 걷기와 교육을 비교군과 나눠 살펴봤습니다.',
  '참가자는 6개월 동안 걷기 안내를 받았고 이후 재발 여부를 추적했습니다.',
  '걷기 그룹은 개별 걷기 계획과 교육 세션을 함께 받았습니다.',
  '비교군은 따로 걷기 안내를 받지 않았습니다.',
  '그 결과 재발까지 걸린 기간이 거의 2배 길었고 재발 위험도 낮았습니다.',
  '그래서 회복 뒤에도 걷기 습관을 이어 가는 편이 도움이 될 수 있습니다.',
  '허리가 다시 불편해지기 전에 걷는 시간을 먼저 살펴보세요.'
].join('\n');
var splitCaption = 'WalkBack 연구는 요통에서 회복한 성인을 걷기·교육 그룹과 비교 그룹으로 나눠 살펴봤습니다.\n\n[연구 결과]\n• 다시 불편해지기까지 걸린 기간이 거의 2배 길었습니다 (208일 vs 112일)\n• 재발 위험도 28% 낮았습니다';
var shortCite = 'WalkBack 연구는 요통이 있는 성인을 대상으로 걷기와 교육을 비교했고, 재발까지 기간이 더 길었습니다.';
assert(R.plannerLintStudyCiteBuriedResult(buriedCaption), 'long study paragraph that hides the conclusion is flagged');
assert(!R.plannerLintStudyCiteBuriedResult(splitCaption), 'study design and a separate result block are not flagged');
assert(!R.plannerLintStudyCiteBuriedResult(shortCite), 'short study citation with a conclusion is not flagged as buried');
assert(!R.plannerLintStudyCiteBuriedResult('의자에 앉아 손을 엉덩이 아래에 넣어 보세요.'), 'ordinary copy is not treated as a buried study result');
assert(R.plannerLintContent({ catId: 0, insta: { hook: '훅', caption: buriedCaption, hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['caption'] } }).some(function(i){ return i.code === 'info' && /연구 결과/.test(i.msg || ''); }), 'instagram lint asks to separate a buried study conclusion');
assert(!R.plannerLintContent({ catId: 0, insta: { hook: '훅', caption: splitCaption, hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['caption'] } }).some(function(i){ return /\[연구 결과\] 블록/.test(i.msg || ''); }), 'instagram lint stays quiet when the result block is separated');
assert(!R.plannerLintContent({ catId: 0, blog: { explanation: buriedCaption }, visible: { blog: ['explanation'] } }).some(function(i){ return /\[연구 결과\] 블록/.test(i.msg || ''); }), 'blog explanation is not asked to use the instagram result block');
assert(R.plannerLintStudyCiteHardStats('재발까지 중앙값 208일이었고 HR 0.72였습니다.'), 'hard stats abbreviations are detected');
assert(!R.plannerLintStudyCiteHardStats('재발까지 걸린 기간이 거의 2배 길었습니다 (208일 vs 112일).'), 'plain-language numbers are not treated as hard stats');
assert(R.plannerLintContent({ catId: 0, insta: { hook: '훅', caption: 'WalkBack 연구는 요통 성인을 대상으로 비교했고, 재발 중앙값은 208일, HR 0.72였습니다.', hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['caption'] } }).some(function(i){ return /통계 약어/.test(i.msg || ''); }), 'general instagram lint asks to rewrite hard stats');
assert(!R.plannerLintContent({ catId: 3, insta: { hook: '훅', caption: 'WalkBack 연구는 요통 성인을 대상으로 비교했고, 재발 중앙값은 208일, HR 0.72였습니다.', hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['caption'] } }).some(function(i){ return /통계 약어/.test(i.msg || ''); }), 'expert instagram may keep academic stats');
assert(R.plannerLintContent({ catId: 1, threads: { body: '걷기만 하면 허리가 다시 편해질까?', comment: buriedCaption + '\n\n둘째\n\n셋째\n\n넷째' }, visible: { threads: ['comment'] } }).some(function(i){ return /연구 결과/.test(i.msg || ''); }), 'threads lint asks to separate a buried study conclusion');

// 카드에서 직접 정한 날짜
var ovInfo = R.plannerDraftListDate({ id: 'd5-c1793629850222', createdAt: '2026-11-02T01:00:00.000Z', activityAt: '2026-11-02T05:00:00.000Z', dateOverride: '2026-11-07' });
assert(ovInfo.label === '11.7.', 'dateOverride wins over created/activity dates (got ' + ovInfo.label + ')');
assert(R.plannerDraftListDate({ createdAt: '2026-11-02T01:00:00.000Z', dateOverride: 'abc' }).label !== '-', 'bad override is ignored');

// 생성 뒤 자동 검사
var lint = R.plannerLintContent({
  catId: 5,
  blog: { title: '강사가 먼저', draft: '대부분 환자가 교정을 원해요 https://a.com', closing: '강사가 먼저 이완되어야 회원도 이완합니다. 시작은 항상 나로부터!' },
  insta: { hook: '스트레칭 시 회원이 버티는 건 테크닉 문제가 아닐 수 있습니다 🤲', caption: '손을 대는 순간 회원이 긴장한다면 😀', hashtags: ['a', 'b'] },
  threads: { body: '스트레칭 시 회원이 긴장하며 버티는 이유, 테크닉의 문제일까?', comment: '하나' }
});
var codes = lint.map(function(i){ return i.channel + ':' + i.code; }).join(',');
assert(/blog:strong/.test(codes), 'lint finds 대부분');
assert(/blog:forbidden/.test(codes), 'lint finds 교정 outside a course name');
assert(/blog:url/.test(codes), 'lint finds a url');
assert(/blog:honorific/.test(codes), 'lint finds 환자 in a 회원 category');
assert(/insta:emoji/.test(codes), 'lint finds the extra emoji in the caption');
assert(/insta:hashtag/.test(codes), 'lint finds too few hashtags');
assert(/threads:count/.test(codes), 'lint finds 1 comment instead of 2-4');
assert(!/blog:strong.*title/.test(JSON.stringify(lint.filter(function(i){ return i.field === 'closing'; }))), 'fixed slogan 시작은 항상 나로부터 is not flagged');
var clean = R.plannerLintContent({ catId: 5, insta: { hook: '스트레칭 시 회원이 긴장해요 🤲', caption: '본문입니다.', hashtags: ['1','2','3','4','5','6','7'] }, threads: { body: '한 줄?', comment: 'a\n\nb\n\nc\n\nd' } });
assert(clean.length === 0, 'clean content has no issues (got ' + JSON.stringify(clean) + ')');
assert(!R.plannerLintContent({ catId: 5, insta: { hook: '훅', caption: '본문', hashtags: ['1','2','3','4','5','6','7','8'] }, visible: { insta: ['hashtags'] } }).some(function(i){ return i.code === 'hashtag'; }), '8 hashtags is inside 6-8');
assert(R.plannerLintContent({ catId: 5, insta: { hook: '훅', caption: '본문', hashtags: ['1','2','3','4','5'] }, visible: { insta: ['hashtags'] } }).some(function(i){ return i.code === 'hashtag'; }), '5 hashtags is outside 6-8');
assert(R.plannerLintContent({ catId: 5, insta: { hook: '훅', caption: '본문', hashtags: ['1','2','3','4','5','6','7','8','9'] }, visible: { insta: ['hashtags'] } }).some(function(i){ return i.code === 'hashtag'; }), '9 hashtags is outside 6-8');
assert(R.plannerLintContent({ catId: 0, blog: { draft: '회원이 아파요' } }).some(function(i){ return i.code === 'honorific'; }), 'CMT/도수 flags 회원');
assert(R.plannerLintContent({ catId: 2, blog: { selfCare: '적신호면 병원 진료를 먼저 받으세요.' }, visible: { blog: ['selfCare'] } }).some(function(i){ return i.code === 'forbidden' && /진료/.test(i.msg || ''); }), '병원 진료 still flags 진료');
assert(!R.plannerLintContent({ catId: 2, blog: { selfCare: '괜찮아요', draft: '숨은 칸에 진료' }, visible: { blog: ['title', 'problem', 'selfCare', 'explanation', 'cta'] } }).some(function(i){ return /진료/.test(i.msg || ''); }), 'hidden draft is skipped');
assert((R.plannerLintContent({ catId: 2, blog: { selfCare: '혼자 진료하지 마세요' }, visible: { blog: ['selfCare'] } })[0] || {}).excerpt, 'lint includes excerpt for jump');
assert(R.plannerLintContent({ catId: 2, news: { naver: { body: '통증 치료 안내' } }, visible: { news: ['naver.body'] } }).some(function(i){ return i.code === 'warn' && /치료/.test(i.msg || ''); }), '리얼페이스 소식의 치료는 경고');
assert(R.plannerLintContent({ catId: 2, blog: { cta: '통증 치료 안내' }, visible: { blog: ['cta'] } }).some(function(i){ return i.code === 'warn' && /치료/.test(i.msg || ''); }), '리얼페이스 블로그의 치료도 경고');
// 최소 마크업: 표기 기호는 금지어 점검에서 빼고, HTML·plain 변환을 맞춘다.
assert(R.plannerStripBlogMarkup('**진료**는 피하세요') === '진료는 피하세요', 'strip bold markers');
assert(R.plannerStripBlogMarkup('> 인용문\n---\n본문') === '인용문\n\n본문', 'strip quote and hr markers');
assert(!R.plannerLintContent({ catId: 2, blog: { draft: '**괜찮아요**\n> 한 줄\n---\n본문' }, visible: { blog: ['draft'] } }).some(function(i){ return i.code === 'forbidden'; }), 'markup markers alone are not forbidden');
assert(R.plannerLintContent({ catId: 2, blog: { draft: '**진료**는 피하세요' }, visible: { blog: ['draft'] } }).some(function(i){ return i.code === 'forbidden' && /진료/.test(i.msg || ''); }), 'forbidden words still flag after stripping markup');

function lintCodes(input){
  return R.plannerLintContent(input);
}
function hasCode(list, code, re){
  return list.some(function(i){ return i.code === code && (!re || re.test(i.msg || '')); });
}
var painTreat = '통증은 남고 치료는 빼요';
assert(!hasCode(lintCodes({ catId: 0, blog: { draft: painTreat }, visible: { blog: ['draft'] } }), 'warn', /치료/) && !hasCode(lintCodes({ catId: 0, blog: { draft: painTreat }, visible: { blog: ['draft'] } }), 'info', /통증/), '도수치료 does not warn 통증 or 치료');
assert(!hasCode(lintCodes({ catId: 3, blog: { draft: painTreat }, visible: { blog: ['draft'] } }), 'warn', /치료/) && !hasCode(lintCodes({ catId: 3, blog: { draft: painTreat }, visible: { blog: ['draft'] } }), 'info', /통증/), 'CMT does not warn 통증 or 치료');
assert(hasCode(lintCodes({ catId: 1, blog: { draft: painTreat }, visible: { blog: ['draft'] } }), 'info', /통증/) && hasCode(lintCodes({ catId: 1, blog: { draft: painTreat }, visible: { blog: ['draft'] } }), 'warn', /치료/), '리얼무브먼트: 통증 info, 치료 warn');
assert(hasCode(lintCodes({ catId: 5, blog: { draft: painTreat }, visible: { blog: ['draft'] } }), 'info', /통증/) && hasCode(lintCodes({ catId: 5, blog: { draft: painTreat }, visible: { blog: ['draft'] } }), 'warn', /치료/), 'Re:Al: 통증 info, 치료 warn');
assert(hasCode(lintCodes({ catId: 2, blog: { draft: painTreat }, visible: { blog: ['draft'] } }), 'info', /통증/) && hasCode(lintCodes({ catId: 4, blog: { draft: painTreat }, visible: { blog: ['draft'] } }), 'warn', /치료/), '리얼페이스·IFC follow the other-program rule');
assert(!hasCode(lintCodes({ blog: { draft: painTreat }, visible: { blog: ['draft'] } }), 'info', /통증/) && !hasCode(lintCodes({ blog: { draft: painTreat }, visible: { blog: ['draft'] } }), 'warn', /치료/), 'missing program does not warn');
assert(!hasCode(lintCodes({ program: 'CMT', blog: { draft: '치료 이야기' }, visible: { blog: ['draft'] } }), 'warn', /치료/), 'program name CMT skips 치료');
assert(hasCode(lintCodes({ programCatId: 0, catId: 2, blog: { draft: '치료' }, visible: { blog: ['draft'] } }), 'warn', /치료/) === false, 'programCatId wins over catId');
// 물리치료사·도수치료사 같은 직업·면허 명칭 안의 「치료」는 오탐하지 않고, 실제 치료 표현은 계속 잡는다.
assert(hasCode(lintCodes({ catId: 1, blog: { draft: '물리치료사·트레이너를 위한 글입니다' }, visible: { blog: ['draft'] } }), 'warn', /치료/) === false, '물리치료사 job title is not a 치료 warning');
assert(hasCode(lintCodes({ catId: 4, insta: { caption: '물리치료사·도수치료사 동료에게' }, visible: { insta: ['caption'] } }), 'warn', /치료/) === false, '도수치료사 job title is not a 치료 warning');
assert(hasCode(lintCodes({ catId: 5, threads: { body: '물리치료사·운동 강사 선생님들' }, visible: { threads: ['body'] } }), 'warn', /치료/) === false, 'threads job title is not a 치료 warning');
assert(hasCode(lintCodes({ catId: 1, blog: { problem: '국제 스포츠 물리치료 저널에 실린 연구입니다' }, visible: { blog: ['problem'] } }), 'warn', /치료/) === false, 'physical therapy journal name is not a 치료 warning');
assert(hasCode(lintCodes({ catId: 1, blog: { draft: '물리치료사가 치료 효능을 보장합니다' }, visible: { blog: ['draft'] } }), 'warn', /치료/), 'a real treatment claim still warns even next to a job title');
assert(hasCode(lintCodes({ catId: 4, insta: { caption: '이 치료가 좋아요' }, visible: { insta: ['caption'] } }), 'warn', /치료/), 'plain 치료 still warns');
assert(!lintCodes({ catId: 1, blog: { draft: '통증이 있어요' }, visible: { blog: ['draft'] } }).some(function(i){ return i.code === 'forbidden' && /통증/.test(i.msg || ''); }), '통증 is never a forbidden word');
var longOk = new Array(1801).join('가');
assert(hasCode(lintCodes({ catId: 5, blog: { draft: '짧은 글', references: '김 (2020). 제목. 저널.' }, visible: { blog: ['draft', 'references'] } }), 'warn', /짧아요/), 'blog under 900 is a length warning');
assert(!hasCode(lintCodes({ catId: 5, blog: { draft: '짧은 글', references: '김 (2020). 제목. 저널.' }, visible: { blog: ['draft', 'references'] } }), 'length'), 'short blog is not a hard length warning');
var midLen = new Array(1201).join('가');
assert(hasCode(lintCodes({ catId: 5, blog: { draft: midLen, references: '김 (2020). 제목. 저널.' }, visible: { blog: ['draft', 'references'] } }), 'info', /참고/), 'between 900 and 1700 stays a length note');
assert(!hasCode(lintCodes({ catId: 5, blog: { draft: longOk, references: '김 (2020). 제목. 저널.' }, visible: { blog: ['draft', 'references'] } }), 'info', /참고/), '1800 chars does not add a length note');
assert(hasCode(lintCodes({ catId: 5, blog: { draft: longOk, references: '' }, visible: { blog: ['draft', 'references'] } }), 'references'), 'empty references is 0편');
assert(!hasCode(lintCodes({ catId: 5, blog: { draft: longOk, references: '김 (2020). 제목. 저널.' }, visible: { blog: ['draft', 'references'] } }), 'references'), 'one reference is enough');
assert(!hasCode(lintCodes({ catId: 1, blog: { problem: longOk, selfCare: '동작', cta: '예약하세요', references: '김 (2020). 제목. 저널.' }, visible: { blog: ['problem', 'selfCare', 'cta', 'references'] } }), 'safety'), 'general blog does not require the safety sentence');
assert(!hasCode(lintCodes({ catId: 0, blog: { problem: longOk, cta: '건강 정보로 마무리합니다.', references: '김 (2020). 제목. 저널.' }, visible: { blog: ['problem', 'cta', 'references'] } }), 'cta'), '도수 blog does not require 온라인 문진');
assert(!hasCode(lintCodes({ catId: 0, blog: { problem: longOk, cta: '', references: '김 (2020). 제목. 저널.' }, visible: { blog: ['problem', 'cta', 'references'] } }), 'cta') && !hasCode(lintCodes({ catId: 0, blog: { problem: longOk, cta: '', references: '김 (2020). 제목. 저널.' }, visible: { blog: ['problem', 'cta', 'references'] } }), 'safety'), 'empty 도수 CTA is not a warning');
assert(!hasCode(lintCodes({ catId: 1, blog: { problem: longOk, cta: '예약하세요', references: '김 (2020). 제목. 저널.' }, visible: { blog: ['problem', 'cta', 'references'] } }), 'cta'), 'general blog does not require 온라인 문진');
assert(!hasCode(lintCodes({ catId: 3, blog: { draft: longOk, cta: '과정 신청', references: '김 (2020). 제목. 저널.' }, visible: { blog: ['draft', 'cta', 'references'] } }), 'cta'), 'expert blog does not need 온라인 문진');
assert(!hasCode(lintCodes({ catId: 1, threads: { body: '한 줄?', comment: 'a\n\nb\n\nc\n\nd' }, visible: { threads: ['body', 'comment'] } }), 'safety'), 'general threads does not require a safety line');
assert(!hasCode(lintCodes({ catId: 1, threads: { body: '그러다 …멈춰.', comment: 'a\n\nb\n\nc\n\nd' }, visible: { threads: ['body', 'comment'] } }), 'safety'), 'threads 멈춰 passes');
assert(!hasCode(lintCodes({ catId: 1, threads: { body: '하다가 불편하면 바로 멈춰', comment: 'a\n\nb\n\nc\n\nd' }, visible: { threads: ['body', 'comment'] } }), 'safety'), 'threads informal phrase without a period passes');
assert(!hasCode(lintCodes({ catId: 1, threads: { body: '하다가 불편하면 바로 멈춰.', comment: 'a\n\nb\n\nc\n\nd' }, visible: { threads: ['body', 'comment'] } }), 'safety'), 'threads informal phrase with a period passes');
assert(hasCode(lintCodes({ catId: 1, threads: { body: '하다가 불편하면 바로 멈추세요', comment: 'a\n\nb\n\nc\n\nd' }, visible: { threads: ['body', 'comment'] } }), 'safety'), 'threads polite sentence without a period is not allowed');
assert(hasCode(lintCodes({ catId: 1, threads: { body: '하다가 불편하면 바로 멈추세요.', comment: 'a\n\nb\n\nc\n\nd' }, visible: { threads: ['body', 'comment'] } }), 'safety'), 'threads polite sentence with a period is not allowed');
assert(!hasCode(lintCodes({ catId: 1, insta: { caption: '본문입니다' }, visible: { insta: ['caption'] } }), 'safety'), 'general insta caption does not require the safety sentence');
assert(!hasCode(lintCodes({ catId: 0, insta: { caption: '건강 정보입니다' }, visible: { insta: ['caption'] } }), 'safety'), '도수 instagram does not require the safety sentence');
assert(!hasCode(lintCodes({ catId: 1, insta: { caption: '하다가 불편하면 바로 멈추세요.' }, visible: { insta: ['caption'] } }), 'safety'), 'insta safety sentence with a period passes');
assert(!hasCode(lintCodes({ catId: 1, insta: { caption: '하다가 불편하면 바로 멈추세요' }, visible: { insta: ['caption'] } }), 'safety'), 'insta safety sentence without a period passes');
assert(!hasCode(lintCodes({ catId: 1, news: { naver: { body: '안내' } }, visible: { news: ['naver.body'] } }), 'safety'), 'general news does not require the safety sentence');
assert(!hasCode(lintCodes({ catId: 0, news: { naver: { body: '건강 정보' } }, visible: { news: ['naver.body'] } }), 'safety'), '도수 news does not require the safety sentence');
assert(hasCode(lintCodes({ catId: 1, news: { naver: { body: '하다가 불편하면 바로 멈추세요.' } }, visible: { news: ['naver.body'] } }), 'safety'), 'news safety without a follow-along action is flagged');
assert(hasCode(lintCodes({ catId: 1, news: { kakao: { body: '하다가 불편하면 바로 멈추세요' } }, visible: { news: ['kakao.body'] } }), 'safety'), 'kakao safety without a follow-along action is flagged');
var followBody = '같은 의자에 앉아 좌골이 가운데 오는지 확인해 보세요.\n\n숨을 6초 길게 내쉬면서 허리 근육 긴장을 이완해 보세요.\n\n앉은 자세의 출발점을 아래에서 다시 맞추려는 확인입니다.\n\n하다가 불편하면 바로 멈추세요.';
assert(!hasCode(lintCodes({ catId: 1, news: { naver: { body: followBody, cta: '톡톡으로 문의해 주세요.' } }, visible: { news: ['naver.body', 'naver.cta'] } }), 'safety'), 'follow-along news safety sentence passes');
var followNoSafety = followBody.replace('\n\n하다가 불편하면 바로 멈추세요.', '');
assert(!hasCode(lintCodes({ catId: 1, news: { naver: { body: followNoSafety, cta: '톡톡으로 문의해 주세요.' } }, visible: { news: ['naver.body', 'naver.cta'] } }), 'safety'), 'follow-along news without the safety sentence is not flagged');
assert(hasCode(lintCodes({ catId: 1, safetyWindow: { count: 3, limit: 2, overLimit: true, currentHasPhrase: true, windowStart: '2026-12-17', windowEnd: '2026-12-30' } }), 'safety-quota'), 'over-limit safety window is flagged when this card has the phrase');
assert(!hasCode(lintCodes({ catId: 1, safetyWindow: { count: 3, limit: 2, overLimit: true, currentHasPhrase: false } }), 'safety-quota'), 'a card without the phrase is not given the quota warning');
assert(!hasCode(lintCodes({ catId: 1, safetyWindow: { count: 2, limit: 2, overLimit: false, currentHasPhrase: true } }), 'safety-quota'), 'two cards in the window stay within the limit');
var observeBody = '편한 자세로 서서 발 위치, 무릎 방향, 어깨 높이, 머리 기울기를 차례로 살펴봅니다.\n\n어디가 한쪽으로 쏠리는지 보는 이유는 지금 몸이 어디에 기대 서 있는지를 먼저 알기 위해서입니다.\n\n지금 있는 그대로를 관찰하는 것이 셀프케어의 첫걸음입니다.\n\n하다가 불편하면 바로 멈추세요.';
assert(hasCode(lintCodes({ catId: 1, news: { karrot: { body: observeBody, cta: '프로필 링크에서 온라인 문진으로 확인해 보세요.' } }, visible: { news: ['karrot.body', 'karrot.cta'] } }), 'safety'), 'observe-only news with the safety line is flagged');
assert(hasCode(lintCodes({ catId: 1, news: { karrot: { body: observeBody, cta: '프로필 링크에서 온라인 문진으로 확인해 보세요.' } }, visible: { news: ['karrot.body', 'karrot.cta'] } }), 'news-cta'), 'news profile-link CTA is flagged');
var aptObserve = observeBody.replace('하다가 불편하면 바로 멈추세요.', '힐자계 힐링센터 · 커뮤니티 도서관 옆 · 1:1 예약제');
assert(!hasCode(lintCodes({ catId: 1, news: { apartner: { title: '서 있을 때', body: aptObserve, cta: '' } }, visible: { news: ['apartner.title', 'apartner.body', 'apartner.cta'] } }), 'news-apartner'), 'apartner observe post with the heiljagyae last line passes');
assert(hasCode(lintCodes({ catId: 1, news: { apartner: { title: '서 있을 때', body: aptObserve + '\n매주 한 번 나눠드려요.', cta: '' } }, visible: { news: ['apartner.body'] } }), 'news-apartner'), 'apartner weekly greeting is flagged');
assert(hasCode(lintCodes({ catId: 1, news: { apartner: { title: '서 있을 때', body: observeBody, cta: '' } }, visible: { news: ['apartner.body'] } }), 'news-apartner'), 'apartner missing heiljagyae last line is flagged');
assert(hasCode(lintCodes({ catId: 1, news: { apartner: { title: '서 있을 때', body: aptObserve + '\nhttps://example.com', cta: '' } }, visible: { news: ['apartner.body'] } }), 'news-cta'), 'apartner URL is flagged');
assert(hasCode(lintCodes({ catId: 1, news: { apartner: { title: '서 있을 때', body: aptObserve.replace('힐자계 힐링센터 · 커뮤니티 도서관 옆 · 1:1 예약제', '하다가 불편하면 바로 멈추세요.\n힐자계 힐링센터 · 커뮤니티 도서관 옆 · 1:1 예약제'), cta: '' } }, visible: { news: ['apartner.body'] } }), 'safety'), 'apartner observe-only safety line is flagged');
assert(hasCode(lintCodes({ catId: 1, news: { naver: { title: '서 있을 때', body: '편한 자세로 서서 발 위치, 무릎 방향, 어깨 높이를 살펴봅니다. 지금 있는 그대로를 관찰합니다. 하다가 불편하면 바로 멈추세요.' } }, visible: { news: ['naver.body'] } }), 'news-thin'), 'thin observe news is flagged');
assert(hasCode(lintCodes({ catId: 1, blog: { selfCare: '1. 자극: 풀어 봅니다.\n설명이 이어집니다.\n2. 스트레칭: 늘립니다.' }, visible: { blog: ['selfCare'] } }), 'blog-space'), 'numbered blog items without blank lines are flagged');
assert(!hasCode(lintCodes({ catId: 5, insta: { hook: '훅 🤲', caption: '본문', hashtags: ['1','2','3','4','5','6','7','8','9'] }, threads: { body: '한 줄', comment: 'a\n\nb\n\nc\n\nd' } }), 'safety'), 'expert threads does not need 멈춰');
assert(hasCode(lintCodes({ catId: 5, blog: { draft: longOk, references: '김 (2020). 제목. 저널.' }, thumb: { present: false }, visible: { blog: ['draft', 'references'] } }), 'thumb'), 'missing thumb is reported');
assert(hasCode(lintCodes({ catId: 5, blog: { draft: longOk, references: '김 (2020). 제목. 저널.' }, thumb: { present: true, sizeKey: '9x16' }, visible: { blog: ['draft', 'references'] } }), 'thumb-ratio'), 'non 4:5 thumb is reported');
assert(!hasCode(lintCodes({ catId: 5, blog: { draft: longOk, references: '김 (2020). 제목. 저널.' }, thumb: { present: true, width: 1080, height: 1350 }, visible: { blog: ['draft', 'references'] } }), 'thumb-ratio') && !hasCode(lintCodes({ catId: 5, blog: { draft: longOk, references: '김 (2020). 제목. 저널.' }, thumb: { present: true, sizeKey: '4x5' }, visible: { blog: ['draft', 'references'] } }), 'thumb'), '4:5 thumb passes');
assert(hasCode(lintCodes({ reviewStatus: 'scheduled', hasScheduleAt: false }), 'schedule'), '예약 완료 without a datetime is reported');
assert(!hasCode(lintCodes({ reviewStatus: 'scheduled', hasScheduleAt: true }), 'schedule'), '예약 완료 with a datetime is quiet');
assert(!hasCode(lintCodes({ reviewStatus: 'reviewed', hasScheduleAt: false }), 'schedule'), '검토 완료 without a datetime is not this rule');
assert(plannerSrc.indexOf("norm !== 'reviewed' && norm !== 'scheduled'") >= 0, '예약 완료 can still be stored by the existing status path');
var barSrc = plannerSrc.slice(plannerSrc.indexOf('function paintSheetReviewBar_()'), plannerSrc.indexOf('window.paintSheetReviewBar_'));
assert(barSrc.indexOf('mark-scheduled') < 0 && barSrc.indexOf('>예약 완료<') < 0 && barSrc.indexOf('예약하기') < 0, 'sheet status bar has no 예약 완료 or 예약하기 button');
assert(barSrc.indexOf('>검수 완료<') < 0 && barSrc.indexOf('아래 검수 완료를 누르면') < 0 && barSrc.indexOf('editorFormatCheckHTML_') < 0 && barSrc.indexOf('inspectDoneButtonHTML_') < 0 && barSrc.indexOf('paintSheetFooter_()') >= 0, 'status bar drops the notice and still refreshes the footer');
var queueSrc = plannerSrc.slice(plannerSrc.indexOf('function renderOpsReviewQueueHTML_'), plannerSrc.indexOf('function collectOpsPlanByDay_'));
assert(queueSrc.indexOf('>예약 완료<') < 0 && queueSrc.indexOf('예약 진행 중') >= 0, '예약 대기 목록 keeps the label and drops the button');
var daySrc = plannerSrc.slice(plannerSrc.indexOf('function openOpsPlanDay_'), plannerSrc.indexOf('function openOpsSchedulePicker_'));
assert(daySrc.indexOf('>예약 완료<') < 0 && daySrc.indexOf('최종 검토 완료') >= 0 && daySrc.indexOf('listMarkReviewedButtonHTML_') >= 0, 'date picker keeps 최종 검토 완료 and drops 예약 완료');
var moreSrc = plannerSrc.slice(plannerSrc.indexOf('function renderDraftReviewActionHTML_'), plannerSrc.indexOf('function renderDraftReviewControlsHTML_'));
assert(moreSrc.indexOf('예약 완료') < 0 && moreSrc.indexOf('최종 검토 완료') >= 0, 'card 자세히 keeps only 최종 검토 완료');
assert(plannerSrc.indexOf('작성 규칙') >= 0 && plannerSrc.indexOf('sheet-blog-help') >= 0 && plannerSrc.indexOf('sheetWritingRulesHTML_') >= 0, 'blog guidance is folded');
assert(plannerSrc.indexOf('점검 ') >= 0 && plannerSrc.indexOf('badge-lint') >= 0, 'card list can show the lint badge');
var handover = fs.readFileSync(path.join(__dirname, 'docs/업무현황.md'), 'utf8');
assert(handover.indexOf('교육이(관련 자료·근거 조사)') >= 0 && handover.indexOf('검수이(검토)') >= 0, 'handover uses the confirmed flow');
assert(handover.indexOf('예약 완료') < 0, 'handover no longer says 예약 완료');
assert(handover.indexOf('#ops-fold-facts-mikadoc') >= 0, 'branch table is a fact-sheet link');
assert(handover.indexOf('| 약수점 | 인천점 |') < 0, 'duplicate branch table is gone');
assert(plannerSrc.indexOf("base: '#3574D7'") >= 0 && plannerSrc.indexOf("base: '#129F74'") >= 0 && plannerSrc.indexOf("base: '#34D399'") >= 0, 'thumbnail chart keeps the program colors');
assert(plannerSrc.indexOf("tint: '#3574D7'") >= 0 && plannerSrc.indexOf("glow: '#C81F47'") >= 0 && plannerSrc.indexOf("tint2: '#0F6D67'") >= 0, 'thumbnail gradient uses the program colors');
assert(plannerSrc.indexOf("amber: '#b06d1a'") >= 0, 'thumbnail accent is the chart amber');
assert(plannerSrc.indexOf('W * 28 / 1080') >= 0, 'brand line is at least 28px on a 1080 canvas');
var htmlMark = R.plannerBlogMarkupToHtml('**굵게**\n\n> 인용\n\n---\n\n끝');
assert(/<strong>굵게<\/strong>/.test(htmlMark) && /<blockquote>인용<\/blockquote>/.test(htmlMark) && /<hr>/.test(htmlMark), 'markup becomes strong/blockquote/hr');

// 카드 정보 날짜·제목: 새로고침(서버 행 → 목록 카드)에서 빠지지 않는다.
var metaTarget = R.plannerKeepDraftCardMeta({ id: 'd5-c1794226751677' }, { dateOverride: '2026-11-10', topicLocked: true });
assert(metaTarget.dateOverride === '2026-11-10', 'dateOverride survives the server row merge');
assert(metaTarget.topicLocked === true, 'topicLocked survives the server row merge');
assert(R.plannerKeepDraftCardMeta({ dateOverride: '2026-11-10' }, { dateOverride: 'x' }).dateOverride === undefined, 'bad dateOverride from the server is dropped');
assert(R.plannerAutoTitleMayRenameCard({ topic: '힘 적게 쓰는 패시브 스트레칭', topicLocked: true }, '하루 안에 패시브 스트레칭 순서를 다시 잡는 자리') === false, 'generated blog title does not rename a locked card');
assert(R.plannerAutoTitleMayRenameCard({ topic: '옛 제목' }, '새 블로그 제목') === true, 'unlocked card still follows the blog title');
assert(R.plannerAutoTitleMayRenameCard({ topic: '', topicLocked: true }, '새 제목') === true, 'empty locked title can be filled');

function extractFn(src, name){
  var start = src.indexOf('function ' + name + '(');
  if(start < 0) throw new Error('missing ' + name);
  var i = src.indexOf('{', start), depth = 0;
  for(; i < src.length; i++){
    var ch = src[i];
    if(ch === '{') depth++;
    else if(ch === '}'){ depth--; if(depth === 0) return src.slice(start, i + 1); }
  }
  throw new Error('unbalanced ' + name);
}
var rtCtx = {
  PlannerSyncRules: R,
  CATEGORIES: [],
  state: { deletedDraftIds: {} },
  imageSigFromValue_: function(){ return ''; },
  applyResolvedUserAddedStepOrMisc_: function(){},
  purgeDeletedDraftsFromCatalog_: function(){},
  ensureSyncedContentDraftCards_: function(){}
};
for(var ci = 0; ci < 8; ci++) rtCtx.CATEGORIES.push({ drafts: [] });
vm.createContext(rtCtx);
vm.runInContext('function draftBlockedByDeletion_(id){ var deleted = state.deletedDraftIds || {}; if(state.serverRestoredDraftIds && state.serverRestoredDraftIds[id]) return false; if(state.serverDeletedDraftIds && state.serverDeletedDraftIds[id]) return true; return !!deleted[id]; }', rtCtx);
['isUserAddedDraftId_', 'userAddedDraftTimestamp_', 'normalizeDraftRowForSync_', 'collectExtraDrafts', 'mergeExtraDrafts'].forEach(function(n){
  vm.runInContext(extractFn(plannerSrc, n), rtCtx);
});
rtCtx.CATEGORIES[1].drafts.push({ id: 'd1-c1783678521226', topic: '리얼무브먼트 날짜 테스트', topicLocked: true, createdAt: '2026-07-10T10:15:21.226Z', dateOverride: '2026-11-13', roadmapStepId: 's1' });
rtCtx.CATEGORIES[5].drafts.push({ id: 'd5-c1794226751677', topic: '힘 적게 쓰는 패시브 스트레칭', topicLocked: true, createdAt: '2026-11-09T03:00:00.000Z', dateOverride: '2026-11-10', reviewStatus: 'reviewed', roadmapStepId: 's1' });
rtCtx.CATEGORIES[7].drafts.push({ id: 'd7-c1794227530433', topic: '추워지면 왜 몸이 더 뻐근할까요?', createdAt: '2026-11-09T04:00:00.000Z', dateOverride: '2026-11-11', roadmapStepId: 's1' });
var saved = JSON.parse(JSON.stringify(vm.runInContext('collectExtraDrafts()', rtCtx)));
assert(saved[1][0].dateOverride === '2026-11-13' && saved[1][0].topicLocked === true, 'd1 saved row keeps dateOverride');
assert(saved[5][0].dateOverride === '2026-11-10' && saved[5][0].topicLocked === true, 'saved row keeps dateOverride and topicLocked');
assert(saved[5][0].reviewStatus === 'reviewed', 'saved row keeps reviewStatus');
rtCtx.CATEGORIES.forEach(function(c){ c.drafts = []; });
rtCtx.__saved = saved;
vm.runInContext('mergeExtraDrafts(__saved)', rtCtx);
var back1 = rtCtx.CATEGORIES[1].drafts[0];
var back5 = rtCtx.CATEGORIES[5].drafts[0];
var back7 = rtCtx.CATEGORIES[7].drafts[0];
assert(back1 && back1.dateOverride === '2026-11-13', 'reload keeps 11/13 on d1 (got ' + (back1 && back1.dateOverride) + ')');
assert(back5 && back5.dateOverride === '2026-11-10', 'reload keeps 11/10 on d5 (got ' + (back5 && back5.dateOverride) + ')');
assert(back5 && back5.reviewStatus === 'reviewed', 'reload keeps reviewStatus on d5 (got ' + (back5 && back5.reviewStatus) + ')');
assert(back5 && back5.topicLocked === true && back5.topic === '힘 적게 쓰는 패시브 스트레칭', 'reload keeps the locked card title');
assert(back7 && back7.dateOverride === '2026-11-11', 'reload keeps 11/11 on d7');
assert(back1 && R.plannerDraftListDate(back1).label === '11.13.', 'list date after reload is 11.13. on d1 (got ' + (back1 && R.plannerDraftListDate(back1).label) + ')');
assert(back5 && R.plannerDraftListDate(back5).label === '11.10.', 'list date after reload is 11.10. (got ' + (back5 && R.plannerDraftListDate(back5).label) + ')');
assert(back7 && !back7.topicLocked, 'cards never edited in 카드 정보 stay unlocked');
assert(/draft\.topicLocked = true;\n    if\(ymd\) draft\.dateOverride/.test(plannerSrc), 'card info editor locks the title it saves');
assert(/mergeIncomingDraftEntity_/.test(plannerSrc) && /plannerKeepDraftCardMeta\(row/.test(plannerSrc), 'incoming draft merge keeps card date meta');
assert(/isExplicitTabPublished_/.test(plannerSrc) && /getDraftPublishedChannelKeys_/.test(plannerSrc), 'publish badges use explicit tabPublished only');
assert(plannerSrc.indexOf('pub.tabPublished[key] = stamp || true') < 0, 'legacy publish migrate does not invent boolean true marks');
assert(/if\(pub\.tabPublished\[k\] === true\)/.test(plannerSrc), 'boolean true publish marks from bad migrate are cleared');
assert(/해시태그 6~8개/.test(plannerSrc) && !/해시태그 정확히 9개/.test(plannerSrc), 'hashtag prompts ask for 6 to 8');
assert(plannerSrc.indexOf('https://breezefeel.github.io/academy#cmt') < 0, 'CMT academy link is not auto inserted');
// 카드 제목 필드 입력은 저장 전까지 previewOnly. auto:true 는 재생성 경로만.
assert((plannerSrc.match(/syncDraftTopicFromTitle_\([^)]*auto: true \}\)/g) || []).length === 2, 'regen title auto paths pass auto: true');
assert(/previewOnly:\s*true/.test(plannerSrc) && /commitSheetTitleIfNeeded_/.test(plannerSrc), 'title edits stay preview until save');
assert(plannerSrc.indexOf("if(tab !== 'blog')") >= 0 && plannerSrc.indexOf('sheet-blog-title') >= 0, 'blog tab save does not commit the blog title onto the card');
assert((plannerSrc.match(/syncTopic: true/g) || []).length === 1, 'only the community title field still syncs into the card title');
assert(plannerSrc.indexOf('draftGenFlight_') >= 0, 'a second draft generation for the same card is ignored while the first is running');
assert(plannerSrc.indexOf('reviewActionEventIsDeliberate_') >= 0 && plannerSrc.indexOf('shieldReviewActions_') >= 0, 'opening a card cannot also press 검토 완료');
var footSrc = extractFn(plannerSrc, 'sheetFooterActionsHTML_');
var reviewBtnSrc = extractFn(plannerSrc, 'sheetReviewButtonHTML_');
assert(footSrc.indexOf('sheetReviewButtonHTML_()') >= 0 && reviewBtnSrc.indexOf('plannerFooterShowsReview') >= 0 && reviewBtnSrc.indexOf('최종 검토 완료') >= 0 && reviewBtnSrc.indexOf('mark-reviewed') >= 0, 'footer offers 최종 검토 완료 while the card needs review, is being edited, or is a booked card to reconfirm');
assert(footSrc.indexOf('>직접 올리기<') >= 0 && footSrc.indexOf('onSheetDirectPublish_') >= 0, 'direct publish keeps the copy-and-open action');
assert(footSrc.indexOf('sheetSaveButtonHTML_()') >= 0, 'text-tab footer keeps a save button');
assert(footSrc.indexOf('예약하기') < 0 && footSrc.indexOf('>닫기<') < 0 && footSrc.indexOf('지금 올리기') < 0 && footSrc.indexOf('직접 올림') < 0 && reviewBtnSrc.indexOf('예약 완료<') < 0, 'text-tab footer drops close, schedule, 예약 완료, and the old labels');
var useCtx = {};
vm.createContext(useCtx);
vm.runInContext(extractFn(plannerSrc, 'sheetUsesReviewFooter_'), useCtx);
['blog', 'insta', 'threads', 'news', 'thread', 'community'].forEach(function(tab){
  assert(useCtx.sheetUsesReviewFooter_(tab) === true, tab + ' uses the shared review footer');
});
assert(useCtx.sheetUsesReviewFooter_('images') === false, 'the image tab is not this text footer');
assert(plannerSrc.indexOf('sheetUsesReviewFooter_(tab)') >= 0 && plannerSrc.indexOf('PlannerSocial.actionsHTML(tab)') < 0, 'insta and threads footers no longer use the old social buttons');
assert(plannerSrc.indexOf('onSheetPublishComplete();') >= 0, 'direct publish still runs the channel publish flow');
var foldSrc = extractFn(plannerSrc, 'sheetIntentFoldHTML_');
assert(foldSrc.indexOf('글 의도·안내 보기') >= 0 && foldSrc.indexOf('<details') >= 0 && foldSrc.indexOf(' open') < 0, 'intent fold starts closed and keeps its html');
assert(!/한 번에|끝내기|페이스리프트|펴는|완치|진료|더웰니스|경락/.test(footSrc + foldSrc), 'new labels avoid banned words');
var emptyFn = extractFn(plannerSrc, 'renderSheetEmpty');
assert(emptyFn.indexOf('sheetIntentFoldHTML_') >= 0 && emptyFn.indexOf('sheet-gen-cta') > emptyFn.indexOf('sheetIntentFoldHTML_'), 'empty card folds guidance and keeps the generate button');
assert(plannerSrc.indexOf('if(addSourceHtml) addSourceHtml = sheetIntentFoldHTML_(addSourceHtml)') >= 0, 'card memos start folded');
assert(plannerSrc.indexOf("var PLANNER_BOOT_CRASH_KEY_ = 'ht_planner_boot_crash_v1'") >= 0, 'crash count key stays');
assert(/plannerBootCrashState\(prev, \{ limit: 3 \}/.test(plannerSrc), 'safe mode still starts at 3 boots');
var exportFn = extractFn(plannerSrc, 'plannerExportLocalBackup_');
var partsFn = extractFn(plannerSrc, 'plannerLocalBackupParts_');
assert(partsFn.indexOf('syncOutbox') >= 0 && partsFn.indexOf('getPersistPayload') >= 0, 'local backup includes the payload and the queue');
assert(exportFn.indexOf('new Blob') >= 0 && exportFn.indexOf('.length = 0') < 0 && exportFn.indexOf('splice') < 0, 'export makes a file and does not clear local data');
var cloneCtx = {};
vm.createContext(cloneCtx);
vm.runInContext(extractFn(plannerSrc, 'cloneSheetViewContent_'), cloneCtx);
var bigImage = 'data:image/jpeg;base64,' + new Array(900).join('a');
var srcObj = { blog: { title: '제목' }, images: { url: bigImage, note: '메모' } };
var viewCopy = cloneCtx.cloneSheetViewContent_(srcObj);
assert(viewCopy !== srcObj && viewCopy.blog !== srcObj.blog && viewCopy.blog.title === '제목', 'sheet view clones text');
assert(viewCopy.images !== srcObj.images && viewCopy.images.url === srcObj.images.url, 'sheet view shares the large image string');
viewCopy.blog.title = '다른';
assert(srcObj.blog.title === '제목', 'editing the view copy does not change the stored title');
var saveFn = extractFn(plannerSrc, 'persistOpenSheetEdits_');
assert(saveFn.indexOf('applySheetEditsForTab_') >= 0 && saveFn.indexOf('persistDraftContent_') >= 0 && saveFn.indexOf('applyDraftBrandFieldsFromSheet_') >= 0, 'both footer buttons save the open tab before acting');
assert(plannerSrc.indexOf('settleFlushedSyncQueue_') >= 0 && plannerSrc.indexOf('dismissFlushedSyncToast_') >= 0, 'a flushed sync queue clears the pending count message');

assert(R.plannerKeepDraftCardMeta({}, { dateOverride: null }).dateOverride === undefined, 'null dateOverride written by an old patch loads as no override');
assert(R.plannerNormalizeReviewStatus('검토 완료') === 'reviewed', 'korean reviewed label normalizes');
assert(R.plannerNormalizeReviewStatus('예약완료') === 'scheduled', 'korean scheduled label normalizes');
assert(R.plannerNormalizeReviewStatus('nope') === '', 'unknown review status is dropped');
assert(R.plannerPreferReviewStatus('reviewed', '') === 'reviewed', 'a saved review status beats an empty copy');
assert(R.plannerPreferReviewStatus('scheduled', 'reviewed') === 'scheduled', 'scheduled beats reviewed');
assert(R.plannerMergeReviewStatus('review', 'reviewed', true) === 'review', 'a newer reopen beats a stale 검토 완료');
assert(R.plannerMergeReviewStatus('reviewed', 'review', false) === 'review', 'an older 검토 완료 does not overwrite a newer reopen');
assert(R.plannerMergeReviewStatus('', 'reviewed', true) === 'reviewed', 'an empty local status still does not wipe 검토 완료');
assert(R.plannerMergeReviewStatus('scheduled', 'reviewed', true) === 'scheduled', 'a newer local 예약 완료 beats an older 검토 완료');
assert(R.plannerMergeReviewStatus('scheduled', 'reviewed', false) === 'reviewed', 'a newer 검토 완료 재확인 is not undone by an older 예약 완료');
assert(R.plannerMergeReviewStatus('reviewed', 'scheduled', true) === 'reviewed', 'a newer local 재확인 stays 검토 완료');
assert(R.plannerResolveReviewState({ drafted: true }) === 'review', 'a saved draft without the field is 검토');
assert(R.plannerResolveReviewState({ scheduled: true }) === 'rereview', 'an existing schedule without a 검토 완료 confirmation shows 재검토 필요');
assert(R.plannerResolveReviewState({ published: true, reviewStatus: 'reviewed' }) === 'published', 'published takes precedence');
assert(R.plannerResolveReviewState({ reviewStatus: 'reviewed', scheduled: true }) === 'scheduled', 'a reservation shows 예약 완료 even when 검토 완료 is stored');
assert(R.plannerResolveReviewState({ reviewStatus: 'reviewed', scheduled: false }) === 'reviewed', 'clearing the reservation returns to 검토 완료');
assert(R.plannerResolveReviewState({ reviewStatus: 'review', scheduled: true }) === 'rereview', 'a reserved card whose review was reopened shows 재검토 필요');
assert(R.plannerResolveReviewState({ reviewStatus: 'review', scheduled: false }) === 'review', 'reopened review without a reservation is 검토');
assert(R.plannerResolveReviewState({ published: true, scheduled: true, reviewStatus: 'reviewed' }) === 'published', 'published still wins over a reservation');
assert(R.plannerResolveReviewState({ reviewStatus: 'scheduled' }) === 'scheduled', 'explicit 예약 완료');
assert(R.plannerResolveReviewState({}) === '', 'an empty card has no review state');
assert(R.plannerReviewStateLabel('reviewed') === '예약 진행 중', 'reviewed label');
assert(R.plannerReviewNotifyPlan('', 'reviewed').notify === true, 'first transition to reviewed notifies');
assert(R.plannerReviewNotifyPlan('review', '검토 완료').notify === true, 'korean reviewed label still notifies once');
assert(R.plannerReviewNotifyPlan('reviewed', 'reviewed').notify === false, 'staying reviewed does not notify again');
assert(R.plannerReviewNotifyPlan('reviewed', 'scheduled').notify === false, 'moving on to scheduled does not notify');
assert(R.plannerReviewNotifyPlan('review', 'scheduled').notify === false, 'skipping straight to scheduled does not notify');
assert(R.plannerReviewNotifyPlan('reviewed', 'review').notify === false, 'reopening review does not notify');
var approved = { blog: { draft: '본문' }, insta: { caption: '캡션', carousel: ['img'] }, images: { thumb: 'a' } };
assert(R.plannerClearReviewOnBodyEdit('reviewed', approved, { blog: { draft: '본문' }, insta: { caption: '캡션', carousel: ['other'] }, images: { thumb: 'b' } }) === '', 'thumbnail and carousel do not clear 검토 완료');
assert(R.plannerClearReviewOnBodyEdit('reviewed', approved, { blog: { draft: '본문' }, insta: { caption: '고친 캡션' } }) === 'review', 'caption edit clears 검토 완료');
assert(R.plannerClearReviewOnBodyEdit('reviewed', { blog: { draft: '본문' }, sourceNote: '메모' }, { blog: { draft: '본문' }, sourceNote: '다른 메모' }) === '', 'a note outside the post body does not clear');
assert(R.plannerClearReviewOnBodyEdit('reviewed', { blog: { problem: '가' } }, { blog: { problem: '나' } }) === 'review', 'blog edit clears 검토 완료');
assert(R.plannerClearReviewOnBodyEdit('reviewed', { threads: { body: '가' } }, { threads: { body: '가', comment: '나' } }) === 'review', 'threads edit clears 검토 완료');
assert(R.plannerClearReviewOnBodyEdit('reviewed', { news: { naver: { body: '가' } } }, { news: { naver: { body: '나' } } }) === 'review', 'news edit clears 검토 완료');
assert(R.plannerClearReviewOnBodyEdit('review', approved, { insta: { caption: '고친 캡션' } }) === '', 'a card already in 검토 is left alone');
assert(R.plannerClearReviewOnBodyEdit('reviewed', null, { insta: { caption: '고친 캡션' } }) === '', 'unknown previous body does not clear');
assert(R.plannerStripReviewState({ planned: true }) === 'prep', 'a planned card that is not ready shows 준비 중');
assert(R.plannerStripReviewState({ planned: true, drafted: true }) === 'prep', 'a saved body without a thumbnail and 검수 shows 준비 중');
assert(R.plannerStripReviewState({ planned: true, reviewStatus: 'review' }) === 'prep', 'stored 검토 without thumbnail and 검수 shows 준비 중');
assert(R.plannerStripReviewState({ planned: true, drafted: true, hasVisual: true, inspectDone: true }) === 'review', 'thumbnail and 검수 완료 show 검토');
assert(R.plannerStripReviewState({ planned: true, scheduled: true, reviewStatus: 'reviewed' }) === 'scheduled', 'a reserved card stays 예약 완료 on the strip');
assert(R.plannerStripReviewState({ planned: true, published: true }) === '', 'a published card is not a review badge');
assert(R.plannerStripReviewState({ planned: true, done: true, reviewStatus: 'review' }) === '', 'a done card is excluded');
assert(R.plannerStripReviewState({ planned: true, deleted: true }) === '', 'a deleted card is excluded');
assert(R.plannerStripReviewState({}) === '', 'a card with no planned date and no status is not added');
assert(plannerSrc.indexOf('plannerClearReviewOnBodyEdit') >= 0, 'saving a body edit can reopen review');
assert(plannerSrc.indexOf('본문을 수정해서 최종 검토 완료를 해제했습니다.') >= 0, 'reopening review tells the user in one line');
assert(plannerSrc.indexOf('plannerStripReviewState') >= 0, 'the two-week strip can show an empty planned card');
var planFn = plannerSrc.slice(plannerSrc.indexOf('function collectOpsPlanByDay_'), plannerSrc.indexOf('function renderOpsPlanStripHTML_'));
assert(planFn.indexOf('plannerStripReviewState') >= 0 && planFn.indexOf('.reviewStatus =') < 0, 'the strip decides the badge without writing reviewStatus');
assert(/scheduled:\s*draftHasScheduleAt_\(draft\.id\)/.test(plannerSrc), 'a reservation time is what the screen treats as scheduled');
assert(plannerSrc.indexOf('REVIEW_WEBHOOK_URL') < 0 && plannerSrc.indexOf('REVIEW_WEBHOOK_KEY') < 0, 'planner page does not contain the webhook secret');
assert(plannerSrc.indexOf('notifyReviewCompletedAfterSave_') >= 0, 'reviewed transition asks the relay after save');
var supaSrc = fs.readFileSync(path.join(__dirname, 'planner-sync-supabase.js'), 'utf8');
assert(supaSrc.indexOf("functions.invoke('review-notify'") >= 0, 'relay is the review-notify function');
assert(supaSrc.indexOf('REVIEW_WEBHOOK_URL') < 0 && supaSrc.indexOf('REVIEW_WEBHOOK_KEY') < 0, 'supabase client does not contain the webhook secret');
var keptStatus = R.plannerKeepDraftCardMeta({ id: 'd1-c1' }, { dateOverride: '2026-11-22', reviewStatus: '검토 완료' });
assert(keptStatus.reviewStatus === 'reviewed' && keptStatus.dateOverride === '2026-11-22', 'reviewStatus survives the server row merge');
assert(R.plannerKeepDraftCardMeta({ reviewStatus: 'reviewed' }, { dateOverride: '2026-11-22' }).reviewStatus === 'reviewed', 'a merge that omits reviewStatus does not wipe it');
assert(R.plannerKeepDraftCardMeta({ reviewStatus: 'reviewed' }, { reviewStatus: 'nope' }).reviewStatus === undefined, 'a bad reviewStatus is dropped');
// 새로고침 뒤 본문만 저장해도 draft 행 패치에 dateOverride 삭제가 실리지 않는다.
var fsCtx = {};
vm.createContext(fsCtx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'planner-field-sync.js'), 'utf8') + ';this.F = PlannerFieldSync;', fsCtx);
var serverDraftRow = { catId: '5', value: saved[5][0] };
var reloadedRow = { catId: '5', value: JSON.parse(JSON.stringify(vm.runInContext('collectExtraDrafts()', rtCtx)))[5][0] };
reloadedRow.value.activityAt = '2026-11-09T13:00:00.000Z';
var draftPlan = fsCtx.F.planOutboxSend(serverDraftRow, reloadedRow, 'draft:d5-c1794226751677', null);
var draftPaths = (draftPlan.fieldPatch && draftPlan.fieldPatch.paths) || [];
assert(draftPaths.indexOf('value.dateOverride') < 0, 'body save after reload does not patch dateOverride away (paths ' + draftPaths.join(',') + ')');
assert(draftPaths.indexOf('value.reviewStatus') < 0, 'body save after reload does not patch reviewStatus away (paths ' + draftPaths.join(',') + ')');
var scheduledRow = JSON.parse(JSON.stringify(reloadedRow));
scheduledRow.value.reviewStatus = 'scheduled';
var statusPlan = fsCtx.F.planOutboxSend(serverDraftRow, scheduledRow, 'draft:d5-c1794226751677', null);
var statusPaths = (statusPlan.fieldPatch && statusPlan.fieldPatch.paths) || [];
assert(statusPaths.indexOf('value.reviewStatus') >= 0, 'changing reviewStatus is sent on the draft row (paths ' + statusPaths.join(',') + ')');

var serverDeleted = {
  'd1-c1779249870612': '2026-06-19T23:03:46.701Z',
  'd0-c1779374089796': '2026-10-06T07:25:36.874Z',
  'd0-c1779839972520': '2026-10-09T00:33:37.830Z',
  'd1-c1784202777750': '2026-08-13T10:49:54.234Z'
};
var cappedLocal = {};
assert(R.plannerMayRebuildOrphanCard({ id: 'd1-c1779249870612', serverDeletedIds: serverDeleted, localDeletedIds: cappedLocal }) === false, 'a server deletion blocks rebuild after the local list drops it');
assert(R.plannerMayRebuildOrphanCard({ id: 'd0-c1779374089796', serverDeletedIds: serverDeleted, localDeletedIds: cappedLocal }) === false, '10/06 deletion stays hidden');
assert(R.plannerMayRebuildOrphanCard({ id: 'd0-c1779839972520', serverDeletedIds: serverDeleted, localDeletedIds: cappedLocal }) === false, '10/09 deletion stays hidden');
assert(R.plannerMayRebuildOrphanCard({ id: 'd1-c1783678521226', serverDeletedIds: serverDeleted, localDeletedIds: cappedLocal }) === true, 'never-deleted orphan d1 still rebuilds');
assert(R.plannerMayRebuildOrphanCard({ id: 'd2-c1793153417688', serverDeletedIds: serverDeleted, localDeletedIds: cappedLocal }) === true, 'never-deleted orphan d2 still rebuilds');
assert(R.plannerMayRebuildOrphanCard({
  id: 'd1-c1784202777750',
  serverDeletedIds: serverDeleted,
  restoredIds: { 'd1-c1784202777750': true },
  localDeletedIds: { 'd1-c1784202777750': '2026-08-13T10:49:54.234Z' }
}) === true, 'a live card row is an explicit restore and is not hidden');
assert(R.plannerMayRebuildOrphanCard({ id: 'd9-c1', localDeletedIds: { 'd9-c1': '2026-01-01' }, serverDeletedIds: {} }) === false, 'a local deletion still blocks before the server index arrives');
var fromRows = R.plannerServerDeletedIdMap([
  { key: 'deleted:d1-c1779249870612', deleted: false, updated_at: '2026-10-20T03:37:00.252Z' },
  { key: 'deleted:d1-c1783678521226', deleted: true, updated_at: '2026-11-01T00:00:00.000Z' },
  { key: 'draft:d2-c1793153417688', deleted: true },
  { key: 'generated:d1-c1783678521226', deleted: false, value: { blog: { title: 'keep' } } }
]);
assert(fromRows['d1-c1779249870612'] === '2026-10-20T03:37:00.252Z' && !fromRows['d1-c1783678521226'] && !fromRows['d2-c1793153417688'], 'only live deleted: rows count, and a withdrawn tombstone does not');
var bag = { old: '2020-01-01T00:00:00.000Z', mid: '2024-06-01T00:00:00.000Z', neu: '2026-11-01T00:00:00.000Z' };
var capped = R.plannerCapDeletedIds(bag, { old: true }, 2);
assert(capped.old && capped.neu && !capped.mid && Object.keys(capped).length === 2, 'the cap keeps server-known deletions ahead of newer local ones');
var over = { a: '2026-01-01T00:00:00.000Z', b: '2026-01-02T00:00:00.000Z', c: '2026-01-03T00:00:00.000Z', localNew: '2026-11-01T00:00:00.000Z', localOld: '2020-01-01T00:00:00.000Z' };
var keptOver = R.plannerCapDeletedIds(over, { a: true, b: true, c: true }, 2);
assert(keptOver.a && keptOver.b && keptOver.c && !keptOver.localNew && Object.keys(keptOver).length === 3, 'server deletions are kept even when they sit past the cap');
assert(plannerSrc.indexOf('dkeys.slice(0, 400)') < 0, 'the 400-id deletion cap is gone');
assert(plannerSrc.indexOf('draftBlockedByDeletion_') >= 0, 'rebuild and show consult the server deletion set');
assert(plannerSrc.indexOf('noteServerDeletionIndex_') >= 0, 'the pull result is stored without a planner save');
assert(socialSrc.indexOf('예: 파일이름.mp4') >= 0, 'reel placeholder is an example filename');
assert(socialSrc.indexOf('1031_인스타_고관절릴스.mp4') < 0, 'the old reel filename is not a placeholder');
assert(supaSrc.indexOf("loadPrefixIndex('deleted:')") >= 0, 'every pull reads the full deleted: index');

assert(!hasCode(lintCodes({ catId: 1, threads: { body: '앉아 있을 때 좌골이 의자에 닿아 있어?', comment: '' }, visible: { threads: ['body', 'comment'] } }), 'count'), 'empty comments are a single post, not a count error');
assert(!hasCode(lintCodes({ catId: 5, threads: { body: '한 줄?', comment: 'a\n\nb\n\nc' }, visible: { threads: ['body', 'comment'] } }), 'count'), '3 thread comments are inside 2-4');
assert(hasCode(lintCodes({ catId: 5, threads: { body: '한 줄?', comment: 'a\n\nb\n\nc\n\nd\n\ne' }, visible: { threads: ['body', 'comment'] } }), 'count'), '5 thread comments are outside 2-4');
assert(hasCode(lintCodes({ catId: 5, threads: { body: '한 줄?', comment: new Array(502).join('가') + '\n\n둘째' }, visible: { threads: ['body', 'comment'] } }), 'comment-len'), 'a comment over 500 chars is flagged');
assert(!hasCode(lintCodes({ catId: 5, threads: { body: '한 줄?', comment: new Array(501).join('가') + '\n\n둘째' }, visible: { threads: ['body', 'comment'] } }), 'comment-len'), 'a 500-char comment is allowed');
assert(hasCode(lintCodes({ catId: 5, threads: { body: '한 줄? [댓글]', comment: 'a\n\nb' }, visible: { threads: ['body', 'comment'] } }), 'comment-label'), 'a [댓글] label in the body is flagged');
assert(!hasCode(lintCodes({ catId: 1, threads: { body: '걷기만 하면 허리가 다시 편해질까?', comment: '[연구 결과]\n다시 불편해지기까지 거의 2배 걸렸어.\n\n둘째' }, visible: { threads: ['comment'] } }), 'comment-label'), '[연구 결과] is not treated as a [댓글] label');
assert(R.plannerThreadsUrlHasUtm('https://example.com/x?utm_source=threads&utm_medium=social&utm_content=main_link', 'main_link'), 'main link UTM is recognized');
assert(!R.plannerThreadsUrlHasUtm('https://example.com/x?utm_source=threads&utm_medium=social&utm_content=reply_link', 'main_link'), 'reply UTM does not satisfy a main link');
assert(hasCode(lintCodes({ catId: 1, draftDate: '2026-12-26', threads: { body: '자세한 내용은 https://example.com/post', comment: '' }, visible: { threads: ['body', 'comment'] } }), 'utm'), 'a new threads body link without UTM is flagged');
assert(!hasCode(lintCodes({ catId: 1, draftDate: '2026-12-26', threads: { body: '자세한 내용은 https://example.com/post?utm_source=threads&utm_medium=social&utm_content=main_link', comment: '' }, visible: { threads: ['body', 'comment'] } }), 'utm'), 'a main-link UTM on the body passes');
assert(hasCode(lintCodes({ catId: 1, draftDate: '2026-12-27', threads: { body: '한 줄?', comment: '링크 https://example.com/r\n\n둘째' }, visible: { threads: ['body', 'comment'] } }), 'utm'), 'a new threads reply link without UTM is flagged');
assert(!hasCode(lintCodes({ catId: 1, draftDate: '2026-12-27', threads: { body: '한 줄?', comment: '링크 https://example.com/r?utm_source=threads&utm_medium=social&utm_content=reply_link\n\n둘째' }, visible: { threads: ['body', 'comment'] } }), 'utm'), 'a reply-link UTM on the comment passes');
assert(!hasCode(lintCodes({ catId: 1, draftDate: '2026-12-20', threads: { body: '예전 글 https://example.com/old', comment: '' }, visible: { threads: ['body', 'comment'] } }), 'utm'), 'posts before 12/26 are not asked for the new UTM');
assert(!hasCode(lintCodes({ catId: 1, threads: { body: '한 줄?', comment: 'a\n\nb\n\nc\n\nd' }, visible: { threads: ['body', 'comment'] } }), 'url'), 'threads without a URL stay quiet');
assert(plannerSrc.indexOf('댓글 2~4개') >= 0 && plannerSrc.indexOf('utm_content=reply_link') >= 0, 'generation prompts carry the split format and reply UTM');
assert(plannerSrc.indexOf('migrateThreadsFormatSplitPrompts_') >= 0, 'saved threads prompts pick up the split format');

// 질문형 소제목 반복·반복 어휘·인스타 홍보 브리지·쓰레드 링크 댓글
assert(R.plannerLintQuestionSubheads('가동 범위는 왜 사람마다 다를까요?\n\n첫 문단입니다.\n\n손이 닿는 범위는 어디까지일까요?\n\n둘째 문단입니다.').length === 2, 'two standalone question subheads are counted');
assert(R.plannerLintQuestionSubheads('추워질수록 강도보다 리듬이 먼저입니다\n\n혼자 당길 때와 옆에서 맞춰 갈 때의 차이').length === 0, 'narrative subheads are not counted as questions');
assert(R.plannerLintQuestionSubheads('손을 엉덩이 아래에 넣어 보세요. 뼈 끝이 닿나요?').length === 0, 'a self-check question is not a question subhead');
assert(hasCode(lintCodes({ catId: 1, blog: { draft: '가동 범위는 왜 사람마다 다를까요?\n\n첫 문단입니다.\n\n손이 닿는 범위는 어디까지일까요?\n\n둘째 문단입니다.' }, visible: { blog: ['draft'] } }), 'subhead-question'), 'two question subheads in a blog draft are flagged');
assert(!hasCode(lintCodes({ catId: 1, blog: { draft: '가동 범위는 왜 사람마다 다를까요?\n\n첫 문단입니다.' }, visible: { blog: ['draft'] } }), 'subhead-question'), 'one question subhead is not flagged');
assert(R.plannerLintRepeatWords('사례 하나. 사례 둘. 사례 셋. 사례 넷.').some(function(h){ return h.key === 'case' && h.count === 4; }), '사례 repeated 4 times is counted');
assert(!R.plannerLintRepeatWords('사례 하나. 사례 둘. 사례 셋.').length, '사례 repeated 3 times is not flagged');
assert(R.plannerLintRepeatWords('살펴보다 살펴보기 살펴보는 살펴보며 살펴보면').some(function(h){ return h.key === 'look' && h.count === 5; }), '살펴보다 repeated 5 times is counted');
assert(!R.plannerLintRepeatWords('살펴보다 살펴보기 살펴보는 살펴보며').length, '살펴보다 repeated 4 times is not flagged');
assert(R.plannerLintRepeatWords('흐름 흐름 흐름 흐름').some(function(h){ return h.key === 'flow'; }), '흐름 repeated 4 times is counted');
assert(!R.plannerLintRepeatWords('흐름 흐름 흐름').length, '흐름 repeated 3 times is not flagged');
assert(R.plannerLintRepeatWords('하는 편이 좋습니다. 가는 편이 낫습니다. 보는 편이 좋아요.').some(function(h){ return h.key === 'pyeon' && h.count === 3; }), '~편이 repeated 3 times is counted');
assert(!R.plannerLintRepeatWords('하는 편이 좋습니다. 가는 편이 낫습니다.').length, '~편이 repeated 2 times is not flagged');
assert(hasCode(lintCodes({ catId: 1, blog: { draft: '사례 하나. 사례 둘. 사례 셋. 사례 넷.' }, visible: { blog: ['draft'] } }), 'info', /사례/), 'repeated 사례 gives an info note, not a hard error');
assert(!hasCode(lintCodes({ catId: 1, blog: { draft: '사례 하나. 사례 둘. 사례 셋. 사례 넷.' }, visible: { blog: ['draft'] } }), 'warn', /사례/), 'repeated 사례 is not a warn');
var bridgeGap = '거창한 기술보다 이미 모아 둔 자료에서 반복되는 선별 시간을 줄여 본 작업 방식이에요.\n\n• 긴 원본 영상에서 AI가 릴스로 쓸 만한 구간을 먼저 추려 초안으로 묶기\n\n찍어 두고 못 올린 자료가 많다면, 고르는 단계부터 가볍게 줄여 보세요.\n\n과정 안내는 프로필 링크에서 확인해 보세요.';
var bridgeOk = '실전 기술뿐 아니라 이런 운영 고민까지 함께 나누는 게 IFC 연구 모임이에요. 교육을 마치면 끝이 아니라, 함께 성장하는 시작이거든요.\n\n과정 안내는 프로필 링크에서 확인해 보세요.';
assert(R.plannerLintInstaBridgeProblem(bridgeGap) !== '', 'a tip paragraph right before the course CTA is reported');
assert(R.plannerLintInstaBridgeProblem(bridgeOk) === '', 'a bridge paragraph before the course CTA passes');
assert(R.plannerLintInstaBridgeProblem('불릿만\n\n과정 안내 없음') === '', 'a caption without the course CTA is not checked');
assert(hasCode(lintCodes({ catId: 4, insta: { hook: '훅', caption: bridgeGap, hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['caption'] } }), 'ig-bridge'), 'IFC instagram caption without a bridge is flagged');
assert(!hasCode(lintCodes({ catId: 4, insta: { hook: '훅', caption: bridgeOk, hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['caption'] } }), 'ig-bridge'), 'IFC instagram caption with a bridge passes');
assert(!hasCode(lintCodes({ catId: 1, insta: { hook: '훅', caption: bridgeGap, hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['caption'] } }), 'ig-bridge'), 'non-education captions are not asked for the course bridge');

// 2027-01-01 (1/5 CMT 릴스 d3-c1798529612920):
// 1) ig-bridge가 insta.caption만 보고 릴스 게시 본문 insta.reelCaption은 안 보던 누락
// 2) 「나누어 진행합니다」·「나누어 봅니다」 같은 절차 표현을 「나누」가 브리지로 오인하던 오탐
// 3) blog.observeSentence와 blog.hook 첫 문장의 조사·어미 불일치
var reelBridgeLine = 'CMT 과정에서는 이런 평가 기준을 실습 현장에서 직접 짚어 보고, 그 자리에서 피드백을 받으며 정리합니다.';
var reelGapLine = '촉진은 가만히 짚는 정적 촉진과, 움직임을 따라가며 살피는 움직임 촉진으로 나누어 진행합니다.';
var reelBridgeOk = '물리치료사를 위한 CMT 평가 정리입니다.\n\n' + reelGapLine + '\n\n' + reelBridgeLine + '\n\n과정 안내는 프로필 링크에서 확인해 보세요.\n\n#CMT #도수치료 #촉진 #Part평가 #정적촉진 #움직임촉진 #물리치료사 #임상평가';
var reelBridgeGap = '물리치료사를 위한 CMT 평가 정리입니다.\n\n' + reelGapLine + '\n\n과정 안내는 프로필 링크에서 확인해 보세요.\n\n#CMT #도수치료 #촉진 #Part평가 #정적촉진 #움직임촉진 #물리치료사 #임상평가';

// 1) 릴스 캡션(reelCaption)도 같은 ig-bridge 검사를 받고, 어느 필드에서 걸렸는지 분명히 남긴다.
var reelFlag = lintCodes({ catId: 3, insta: { hook: '훅', caption: reelBridgeOk, reelCaption: reelBridgeGap, hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['hook','caption','hashtags'], reel: ['caption'] } });
assert(reelFlag.some(function(i){ return i.code === 'ig-bridge' && i.field === 'reelCaption'; }), 'reelCaption without a bridge is flagged on the reelCaption field');
assert(!reelFlag.some(function(i){ return i.code === 'ig-bridge' && i.field === 'caption'; }), 'the caption that keeps its bridge is not flagged');
assert(reelFlag.some(function(i){ return i.code === 'ig-bridge' && i.field === 'reelCaption' && /reelCaption/.test(i.msg || '') && /중간 다리/.test(i.msg || ''); }), 'the reelCaption warning names the reelCaption field');
assert(reelFlag.some(function(i){ return i.code === 'ig-bridge' && i.field === 'reelCaption' && /나누어 진행합니다/.test(i.excerpt || ''); }), 'the reelCaption warning quotes the paragraph right before the CTA');
assert(!hasCode(lintCodes({ catId: 3, insta: { hook: '훅', caption: reelBridgeOk, reelCaption: reelBridgeOk, hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['hook','caption','hashtags'], reel: ['caption'] } }), 'ig-bridge'), 'a reelCaption with the bridge passes');
assert(hasCode(lintCodes({ catId: 3, insta: { hook: '훅', caption: reelBridgeOk, reelCaption: reelBridgeGap }, visible: { insta: ['caption'] } }), 'ig-bridge'), 'reelCaption is still checked when only the insta caption is listed as visible');
var bothGap = lintCodes({ catId: 4, insta: { hook: '훅', caption: reelBridgeGap, reelCaption: reelBridgeGap, hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['caption'] } }).filter(function(i){ return i.code === 'ig-bridge'; });
assert(bothGap.length === 2 && bothGap.some(function(i){ return i.field === 'caption' && /캡션\(caption\)/.test(i.msg || ''); }) && bothGap.some(function(i){ return i.field === 'reelCaption' && /릴스 캡션\(reelCaption\)/.test(i.msg || ''); }), 'caption and reelCaption each get their own field-named ig-bridge warning');
assert(!hasCode(lintCodes({ catId: 1, insta: { hook: '훅', caption: reelBridgeGap, reelCaption: reelBridgeGap, hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['caption'], reel: ['caption'] } }), 'ig-bridge'), 'non-education reelCaption is not asked for the course bridge');
assert(!hasCode(lintCodes({ catId: 3, insta: { hook: '훅', caption: reelBridgeOk, hashtags: ['1','2','3','4','5','6'] }, visible: { insta: ['caption'], reel: ['caption'] } }), 'ig-bridge'), 'a feed card without reelCaption is not checked for a reel bridge');

// 2) 「나누다」가 구분·분할의 뜻으로 쓰인 절차 문장은 브리지가 아니다.
assert(R.plannerLintInstaBridgeProblem(reelGapLine + '\n\n과정 안내는 프로필 링크에서 확인해 보세요.') !== '', '「~로 나누어 진행합니다」 is not a bridge');
assert(R.plannerLintInstaBridgeProblem('평가를 General과 Part로 나누어 봅니다.\n\n과정 안내는 프로필 링크에서 확인해 보세요.') !== '', '「나누어 봅니다」 is not a bridge');
assert(R.plannerLintInstaBridgeProblem('촉진 대상을 근막·근육·관절로 나눠 정리합니다.\n\n과정 안내는 프로필 링크에서 확인해 보세요.') !== '', '「~로 나눠 정리합니다」 is not a bridge');
assert(R.plannerLintInstaBridgeProblem('기준을 셋으로 나누어 설명합니다.\n\n과정 안내는 프로필 링크에서 확인해 보세요.') !== '', '「~으로 나누어 설명합니다」 is not a bridge');
// 실제 교육 브리지 문장(기존 정상 문장 + 12/31·1/1 수정안)은 그대로 통과한다.
assert(R.plannerLintInstaBridgeProblem(bridgeOk) === '', 'existing bridge example still passes');
assert(R.plannerLintInstaBridgeProblem(reelBridgeLine + '\n\n과정 안내는 프로필 링크에서 확인해 보세요.') === '', 'the 1/5 bridge sentence (실습 현장에서 … 피드백) passes');
assert(R.plannerLintInstaBridgeProblem('CMT 아카데미에서는 수업에서 다룬 평가와 적용 순서를 현장 실습에서 직접 짚어 보고, 함께 나누며 다듬어 갑니다.\n\n과정 안내는 프로필 링크에서 확인해 보세요.') === '', '「함께 나누며」 bridge passes');
assert(R.plannerLintInstaBridgeProblem('IFC는 교육을 마치면 끝이 아니라, 함께 성장하는 시작이라고 생각합니다. 수업에서 나눈 기준을 현장에서 함께 이어 가는 자리를 만들고 싶습니다.\n\n과정 안내는 프로필 링크에서 확인해 보세요.') === '', 'IFC 함께 성장 bridge passes');
assert(R.plannerLintInstaBridgeProblem('Re:Al은 물리치료사·트레이너·필라테스·요가 강사가 수업 현장에서 바로 쓸 수 있도록 평가와 스트레칭 순서를 함께 익히는 과정이에요.\n\n과정 안내는 프로필 링크에서 확인해 보세요.') === '', 'Re:Al 수업 현장 bridge passes');
assert(R.plannerLintInstaBridgeProblem('이런 이야기를 나누는 자리를 만들고 싶습니다.\n\n과정 안내는 프로필 링크에서 확인해 보세요.') === '', '「이야기를 나누는」 sharing use passes');
assert(R.plannerLintInstaBridgeProblem('현장 고민을 서로 나눠요.\n\n과정 안내는 프로필 링크에서 확인해 보세요.') === '', '「서로 나눠요」 sharing use passes');
assert(R.plannerLintInstaBridgeProblem('나누는 이야기가 많은 모임이에요.\n\n과정 안내는 프로필 링크에서 확인해 보세요.') === '', '「나누는 이야기」 sharing use passes');

// 3) blog.observeSentence ↔ blog.hook 첫 문장의 조사·어미 불일치.
var obsRang = '촉진 실습을 하다 보면, 움직임 평가에서 본 방향이랑 막상 손으로 짚었을 때 잡히는 부위가 다르다고 질문하는 선생님들이 꽤 있습니다.';
var hookGwa = '촉진 실습을 하다 보면, 움직임 평가에서 본 방향과 막상 손으로 짚었을 때 잡히는 부위가 다르다고 질문하는 선생님들이 꽤 있습니다.\n\nCMT 과정에서는 움직임 평가로 환자가 직접 움직이는 모습과 가동 범위를 본 뒤, 다음 단계로 부위를 손으로 확인하는 촉진(Part 평가)을 이어 갑니다.';
var obsHook = R.plannerLintObserveHookMismatch(obsRang, hookGwa);
assert(obsHook && obsHook.distance === 2 && /방향이랑/.test(obsHook.observe) && /방향과/.test(obsHook.hook), 'observeSentence 방향이랑 vs hook 방향과 is reported with both snippets');
assert(R.plannerLintObserveHookMismatch(obsRang, obsRang + '\n\n다음 문단입니다.') === '', 'matching observeSentence and hook first sentence are quiet');
assert(R.plannerLintObserveHookMismatch(obsRang, obsRang.replace(/\s+/g, ' ').replace(/\.$/, '')) === '', 'only whitespace or a trailing period is not a mismatch');
assert(R.plannerLintObserveHookMismatch(obsRang, 'CMT 과정에서는 움직임 평가로 환자가 직접 움직이는 모습과 가동 범위를 봅니다.') === '', 'a different hook first sentence is not treated as a copied-sentence mismatch');
assert(R.plannerLintObserveHookMismatch('', hookGwa) === '' && R.plannerLintObserveHookMismatch(obsRang, '') === '', 'no observeSentence or no hook is not checked');
assert(R.plannerLintObserveHookMismatch('무릎이 아픕니다.', '무릎이 아팠습니다.') === '', 'very short sentences are left alone');
assert(R.plannerLintObserveHookMismatch(obsRang.replace('방향이랑', '방향과'), hookGwa) === '', 'same sentence aligned on 방향과 is quiet');
var obsHookIssues = lintCodes({ catId: 3, blog: { hook: hookGwa, observeSentence: obsRang }, visible: { blog: ['hook'] } }).filter(function(i){ return i.code === 'observe-hook'; });
assert(obsHookIssues.length === 1 && obsHookIssues[0].field === 'observeSentence' && obsHookIssues[0].code === 'observe-hook', 'plannerLintContent reports the observeSentence-hook mismatch once as a warn-level check');
assert(obsHookIssues.length === 1 && /observeSentence/.test(obsHookIssues[0].msg || '') && /hook/.test(obsHookIssues[0].msg || '') && /방향이랑/.test(obsHookIssues[0].msg || '') && /방향과/.test(obsHookIssues[0].msg || ''), 'the mismatch message names both fields and both wordings');
assert(!hasCode(lintCodes({ catId: 3, blog: { hook: hookGwa, observeSentence: obsRang }, visible: { blog: ['draft'] } }), 'observe-hook'), 'the observeSentence-hook check is skipped while the hook field is not visible');
assert(!hasCode(lintCodes({ catId: 3, blog: { hook: obsRang, observeSentence: obsRang }, visible: { blog: ['hook'] } }), 'observe-hook'), 'aligned observeSentence and hook raise no mismatch');

// 카드 목록 배지 점검(lintVisibleFromContent_)도 릴스 캡션이 있으면 reel.caption을 본다.
var visibleCtx = {
  blogUsesStructuredGeneralFormat_: function(){ return false; }
};
vm.createContext(visibleCtx);
vm.runInContext(extractFn(plannerSrc, 'lintVisibleFromContent_'), visibleCtx);
var visibleReel = visibleCtx.lintVisibleFromContent_({ blog: { hook: '훅', draft: '본문' }, insta: { hook: '훅', caption: '캡션', reelCaption: reelBridgeGap } }, 3);
assert(visibleReel.reel.indexOf('caption') >= 0, 'the card badge lint includes reelCaption when it is filled');
var visibleFeed = visibleCtx.lintVisibleFromContent_({ blog: { hook: '훅', draft: '본문' }, insta: { hook: '훅', caption: '캡션', reelCaption: '  ' } }, 3);
assert(visibleFeed.reel.length === 0, 'an empty reelCaption keeps the reel field out of the badge lint');
assert(plannerSrc.indexOf("'insta.reelCaption': 'sheet-reel-caption'") >= 0, 'clicking the reelCaption warning jumps to the reel caption field');
assert(plannerSrc.indexOf("'blog.observeSentence': 'sheet-blog-hook'") >= 0, 'clicking the observeSentence warning jumps to the blog hook field');
assert(R.plannerLintThreadsLinkOnlyPart('과정 안내: https://example.com/x?utm_source=threads&utm_medium=social&utm_content=reply_link') !== '', 'a comment with only a link and a short label is reported');
assert(R.plannerLintThreadsLinkOnlyPart('IFC 과정 안내입니다. 궁금한 점은 링크에서 확인해 주세요. https://example.com/x') === '', 'a comment with a full sentence and a link passes');
assert(R.plannerLintThreadsLinkOnlyPart('링크 없음') === '', 'a comment without a link is not checked');
assert(hasCode(lintCodes({ catId: 5, draftDate: '2026-12-27', threads: { body: '한 줄?', comment: '과정 안내: https://example.com/x?utm_source=threads&utm_medium=social&utm_content=reply_link\n\n둘째' }, visible: { threads: ['body', 'comment'] } }), 'threads-link'), 'a link-only threads comment is flagged');
assert(!hasCode(lintCodes({ catId: 5, draftDate: '2026-12-27', threads: { body: '한 줄?', comment: 'IFC 과정 안내입니다. 궁금한 점은 링크에서 확인해 주세요. https://example.com/x?utm_source=threads&utm_medium=social&utm_content=reply_link\n\n둘째' }, visible: { threads: ['body', 'comment'] } }), 'threads-link'), 'a threads comment with an explanation passes');
assert(R.plannerThreadsUrlHasUtm('https://example.com/x?utm_source=threads&utm_medium=social&utm_content=reply_link#real', 'reply_link'), 'a reply_link UTM followed by a hash anchor is recognized');
assert(!hasCode(lintCodes({ catId: 1, draftDate: '2026-12-27', threads: { body: '한 줄?', comment: 'IFC 과정 안내입니다. 궁금한 점은 링크에서 확인해 주세요. https://example.com/r?utm_source=threads&utm_medium=social&utm_content=reply_link#real\n\n둘째' }, visible: { threads: ['body', 'comment'] } }), 'utm'), 'a reply_link UTM with a hash anchor does not raise a UTM warning');


// P1-8: ~편이 반복 오탐 — 단어 안에 붙은 편이(불편이·간편이·남편이·한편이)는 세지 않는다
['불편이 생깁니다. 불편이 이어집니다. 불편이 커집니다.',
 '간편이 좋습니다. 간편이 빠릅니다. 간편이 편합니다.',
 '남편이 먼저 갑니다. 남편이 웃습니다. 남편이 쉽니다.',
 '한편이 끝났습니다. 한편이 시작됩니다. 한편이 남았습니다.'].forEach(function(t){
  assert(!R.plannerLintRepeatWords(t).some(function(h){ return h.key === 'pyeon'; }), 'attached 편이 word is not counted as ~편이: ' + t.split(' ')[0]);
});
assert(R.plannerLintRepeatWords('하는 편이 좋습니다. 가는 편이 낫습니다. 보는 편이 좋아요.').some(function(h){ return h.key === 'pyeon' && h.count === 3; }), 'spaced ~편이 repeated 3 times is still counted');
assert(R.plannerLintRepeatWords('하는편이 좋습니다. 나을편이 낫습니다. 먹은편이 좋아요.').some(function(h){ return h.key === 'pyeon' && h.count === 3; }), 'verb-ending attached 편이 repeated 3 times is counted');
assert(R.plannerLintRepeatWords('하는 편이 좋습니다. 불편이 옵니다. 가는 편이 낫습니다. 남편이 쉽니다. 보는 편이 좋아요.').some(function(h){ return h.key === 'pyeon' && h.count === 3; }), 'mixed words: only real ~편이 patterns are counted');
assert(!hasCode(lintCodes({ catId: 1, blog: { draft: '불편이 생깁니다. 불편이 이어집니다. 불편이 커집니다.' }, visible: { blog: ['draft'] } }), 'info', /~편이/), 'blog lint does not report 불편이 as ~편이 repetition');

// P1-11: 소식 CTA 표준 문구 오탐 — 「톡톡으로」와 「문의해 주세요」 사이 짧은 수식어 허용
assert(R.plannerNewsCtaMatchesStandard('naver', '톡톡으로 문의해 주세요.'), 'plain naver CTA matches');
assert(R.plannerNewsCtaMatchesStandard('naver', '네이버 톡톡으로 편하게 문의해 주세요.'), 'naver CTA with 편하게 matches');
assert(R.plannerNewsCtaMatchesStandard('naver', '톡톡으로 가볍게 문의해 주세요'), 'naver CTA with a modifier and no period matches');
assert(R.plannerNewsCtaMatchesStandard('naver', '톡톡으로 언제든 편하게 문의해 주세요.'), 'naver CTA with two modifiers matches');
assert(!R.plannerNewsCtaMatchesStandard('naver', '톡톡으로 아주 길게 여러 말을 덧붙여서 문의해 주세요.'), 'overlong filler does not match');
assert(R.plannerNewsCtaMatchesStandard('kakao', '카카오 채널로 편하게 문의해 주세요.'), 'kakao CTA with a modifier matches');
assert(R.plannerNewsCtaMatchesStandard('karrot', '채팅으로 가볍게 문의해 주세요.'), 'karrot CTA with a modifier matches');
assert(!hasCode(lintCodes({ catId: 1, news: { naver: { body: followBody, cta: '네이버 톡톡으로 편하게 문의해 주세요.' } }, visible: { news: ['naver.body', 'naver.cta'] } }), 'news-cta'), 'naver CTA with 편하게 is not flagged');
assert(hasCode(lintCodes({ catId: 1, news: { naver: { body: followBody, cta: '톡톡으로 아주 길게 여러 말을 덧붙여서 문의해 주세요.' } }, visible: { news: ['naver.body', 'naver.cta'] } }), 'news-cta'), 'non-standard filler CTA is still flagged');
assert(hasCode(lintCodes({ catId: 1, news: { naver: { body: followBody, cta: '카카오 채널로 문의해 주세요.' } }, visible: { news: ['naver.body', 'naver.cta'] } }), 'news-cta'), 'wrong channel CTA is still flagged');

// P0-2: 새 브라우저 세션(rev 0) 빈 기본값 자동 push 가드
assert(R.plannerOpsEmptyDefault('ops:newBranchMeta:name', '') === true, 'empty newBranchMeta field is an empty default');
assert(R.plannerOpsEmptyDefault('ops:newBranchMeta:name', '약수점') === false, 'filled newBranchMeta field is real content');
assert(R.plannerOpsEmptyDefault('ops:keywordAds:ops-m-26', { manual: {}, report: null }) === true, 'marketing shell {manual:{},report:null} is an empty default');
assert(R.plannerOpsEmptyDefault('ops:keywordAds:ops-y-26', { keywords: ['약수역 도수'], manual: {}, report: null }) === false, 'keywordAds with keywords is real content');
assert(R.plannerOpsEmptyDefault('ops:keywordAds:ops-y-26', { manual: { naver: { status: 'on' } }, report: null }) === false, 'keywordAds with a manual entry is real content');
assert(R.plannerOpsEmptyDefault('ops:keywordAds:ops-m-26', { manual: {}, report: { generatedAt: '2026-12-31' } }) === false, 'keywordAds with a report is real content');
assert(R.plannerOpsEmptyDefault('ops:checked:ops-y-26', '') === false, 'other ops keys are not treated as ops defaults');
assert(R.plannerSyncAwaitingFirstPull({ pullDone: false, rev: 0 }) === true, 'rev 0 with no pull yet is awaiting the first pull');
assert(R.plannerSyncAwaitingFirstPull({ pullDone: true, rev: 0 }) === false, 'a completed pull releases the guard');
assert(R.plannerSyncAwaitingFirstPull({ pullDone: false, rev: 16920 }) === false, 'an existing local revision is not held');
var emptyCtx = { PlannerSyncRules: R, periodHasYearGoalText_: function(){ return false; } };
vm.createContext(emptyCtx);
vm.runInContext(extractFn(plannerSrc, 'plannerEmptyOpsDefaultValue_'), emptyCtx);
vm.runInContext(extractFn(plannerSrc, 'isEmptyDefaultSyncEntity_'), emptyCtx);
assert(emptyCtx.isEmptyDefaultSyncEntity_('ops:newBranchMeta:name', '') === true, 'planner isEmptyDefaultSyncEntity_ treats blank newBranchMeta as empty default');
assert(emptyCtx.isEmptyDefaultSyncEntity_('ops:keywordAds:ops-m-26', { report: null, manual: {} }) === true, 'planner isEmptyDefaultSyncEntity_ treats the keywordAds shell as empty default');
assert(emptyCtx.isEmptyDefaultSyncEntity_('ops:keywordAds:ops-m-26', { report: null, manual: { naver: { status: 'on' } } }) === false, 'planner isEmptyDefaultSyncEntity_ keeps a real keywordAds edit');
var omitCtx = { PlannerSyncRules: R };
vm.createContext(omitCtx);
vm.runInContext(extractFn(plannerSrc, 'plannerEmptyOpsDefaultValue_'), omitCtx);
vm.runInContext(extractFn(plannerSrc, 'omitEmptyOpsDefaultsForDiff_'), omitCtx);
var dirtyPayload = { opsManual: { activeBranch: 'promo', newBranchMeta: { name: '', area: '', note: '' }, keywordAds: { 'ops-m-26': { report: null, manual: {} }, 'ops-y-26': { keywords: ['약수'], manual: {}, report: null }, 'ops-j-26': { report: null, manual: {} } } } };
var cleanPayload = omitCtx.omitEmptyOpsDefaultsForDiff_(dirtyPayload);
assert(!cleanPayload.opsManual.newBranchMeta, 'empty newBranchMeta is dropped before diffing');
assert(!cleanPayload.opsManual.keywordAds['ops-m-26'] && !cleanPayload.opsManual.keywordAds['ops-j-26'], 'empty keywordAds shells are dropped before diffing');
assert(cleanPayload.opsManual.keywordAds['ops-y-26'] && cleanPayload.opsManual.keywordAds['ops-y-26'].keywords[0] === '약수', 'real keywordAds content stays for diffing');
assert(dirtyPayload.opsManual.newBranchMeta, 'the input payload is not mutated');
var opsCtx = { PlannerSyncRules: R, state: {}, OPS_BRANCH_DEFAULT: 'promo', OPS_BRANCH_IDS: ['promo', 'yaksu', 'jakjeon'] };
vm.createContext(opsCtx);
vm.runInContext(extractFn(plannerSrc, 'getOpsManualState_'), opsCtx);
vm.runInContext(extractFn(plannerSrc, 'getOpsMarketingState_'), opsCtx);
var roSt = opsCtx.getOpsMarketingState_('ops-m-26', { readOnly: true });
assert(roSt && roSt.report === null && roSt.manual && typeof roSt.manual === 'object', 'readOnly returns an empty marketing shell');
assert(!opsCtx.state.opsManual.keywordAds || !Object.keys(opsCtx.state.opsManual.keywordAds).length, 'readOnly does not create a keywordAds entry');
assert(!opsCtx.state.opsManual.newBranchMeta, 'getOpsManualState_ does not seed newBranchMeta');
var rwSt = opsCtx.getOpsMarketingState_('ops-m-26');
assert(rwSt && opsCtx.state.opsManual.keywordAds['ops-m-26'] === rwSt, 'write mode still creates the keywordAds entry for user edits');
assert(plannerSrc.indexOf('var awaitingFirstPull = plannerSyncAwaitingFirstPull_();') >= 0 && plannerSrc.indexOf('omitEmptyOpsDefaultsForDiff_') >= 0, 'save() holds render-made ops defaults before the first pull');
assert(plannerSrc.indexOf('plannerSyncAwaitingFirstPull_() && !hasSendableOutboxOps_()') >= 0, 'bootstrap failure does not push empty defaults before the first pull');
assert(plannerSrc.indexOf('if(!item.deleted && isEmptyDefaultSyncEntity_(key, item.value)) return;') >= 0, 'stale empty ops defaults are dropped from the queue');
assert(plannerSrc.indexOf('plannerSyncInitialPullDone_ = true') >= 0, 'a successful pull releases the rev 0 guard');

// P0-2 3차 재발: initialPullDone=false && rev>0 상태에서 부팅 시 legacy dirty 키 자동 push 0회
assert(R.plannerSyncLegacyDirtyPromotable({ pullDone: false, manual: false }) === false, 'no pull and no manual sync holds the legacy dirty key');
assert(R.plannerSyncLegacyDirtyPromotable({ pullDone: false, manual: true }) === false, 'manual sync before the pull succeeds still holds the legacy dirty key');
assert(R.plannerSyncLegacyDirtyPromotable({ pullDone: true, manual: false }) === false, 'boot after a pull does not auto-promote legacy dirty keys');
assert(R.plannerSyncLegacyDirtyPromotable({ pullDone: true, manual: true }) === true, 'manual sync after a successful pull may promote the legacy dirty key');
var legacyCtx = {
  PlannerSyncRules: R,
  state: { syncRevision: 17177, syncOutbox: [], syncDirtyEntityKeys: { 'ops:keywordAds:ops-m-26': true }, syncDirty: true, syncNeedsSnapshot: false },
  plannerSyncInitialPullDone_: false,
  plannerManualSyncActive_: false,
  enqueueCalls: [],
  normalizeSyncOutbox_: function(raw){ return raw.slice(); },
  healAliasedStepDeleteOps_: function(){},
  enqueueSyncOutboxChanges_: function(keys, payload){ legacyCtx.enqueueCalls.push(keys.slice()); },
  getPersistPayload: function(){ return {}; }
};
vm.createContext(legacyCtx);
['plannerSyncLegacyDirtyPromotable_', 'ensureOutboxFromLegacyDirty_'].forEach(function(n){ vm.runInContext(extractFn(plannerSrc, n), legacyCtx); });
legacyCtx.ensureOutboxFromLegacyDirty_({});
assert(legacyCtx.enqueueCalls.length === 0, 'a rev > 0 legacy dirty key is not re-queued into the outbox before the first pull');
assert(legacyCtx.state.syncOutbox.length === 0, 'the outbox stays empty for a rev > 0 legacy dirty key');
legacyCtx.plannerSyncInitialPullDone_ = true;
legacyCtx.ensureOutboxFromLegacyDirty_({});
assert(legacyCtx.enqueueCalls.length === 0, 'after a pull, boot still does not auto-promote a legacy dirty key without manual sync');
legacyCtx.plannerManualSyncActive_ = true;
legacyCtx.ensureOutboxFromLegacyDirty_({});
assert(legacyCtx.enqueueCalls.length === 1 && legacyCtx.enqueueCalls[0][0] === 'ops:keywordAds:ops-m-26', 'manual sync after a pull promotes the legacy dirty key');
var legacyOnlyCtx = {
  state: { syncOutbox: [], syncDirtyEntityKeys: { 'ops:keywordAds:ops-m-26': true }, syncNeedsSnapshot: false },
  hasSendableOutboxOps_: function(){ return false; },
  isDeviceLocalSyncEntityKey_: function(){ return false; },
  plannerSnapshotUnsupported_: function(){ return true; }
};
vm.createContext(legacyOnlyCtx);
vm.runInContext(extractFn(plannerSrc, 'plannerOnlyLegacyDirtyPending_'), legacyOnlyCtx);
assert(legacyOnlyCtx.plannerOnlyLegacyDirtyPending_() === true, 'dirty keys with an empty outbox are legacy-dirty-only');
legacyOnlyCtx.state.syncOutbox = [{ key: 'draft:d1', value: {} }];
assert(legacyOnlyCtx.plannerOnlyLegacyDirtyPending_() === false, 'a queued outbox op is not legacy-dirty-only');
var orphanCtx = {
  state: { syncOutbox: [{ key: 'draft:d2', value: {} }], syncDirtyEntityKeys: { 'draft:d2': true, 'ops:keywordAds:ops-m-26': true }, syncDirty: true, syncNeedsSnapshot: false },
  isDeviceLocalSyncEntityKey_: function(){ return false; }
};
vm.createContext(orphanCtx);
vm.runInContext(extractFn(plannerSrc, 'clearOrphanLegacyDirtyKeysAfterPull_'), orphanCtx);
assert(orphanCtx.clearOrphanLegacyDirtyKeysAfterPull_() === 1, 'one orphan legacy dirty key is cleared after a pull');
assert(orphanCtx.state.syncDirtyEntityKeys['draft:d2'] === true && !orphanCtx.state.syncDirtyEntityKeys['ops:keywordAds:ops-m-26'], 'queued outbox keys keep their dirty flag, orphans are cleared');
assert(orphanCtx.state.syncDirty === true, 'syncDirty stays when an outbox op remains');
assert(plannerSrc.indexOf('clearOrphanLegacyDirtyKeysAfterPull_();') >= 0, 'applySupabaseEntityRows_ clears orphan legacy dirty flags after a pull');
assert(plannerSrc.indexOf('if(!plannerSyncLegacyDirtyPromotable_()) return;') >= 0, 'ensureOutboxFromLegacyDirty_ holds legacy dirty until pull + manual sync');
assert(plannerSrc.indexOf('if(!plannerManualSyncActive_ && plannerOnlyLegacyDirtyPending_()) return { ok: true, skipped: true, legacyDirtyHeld: true };') >= 0, 'plannerGasPushNow_ refuses a boot auto push for legacy-dirty-only');
assert(plannerSrc.indexOf('else if(!plannerManualSyncActive_ && plannerOnlyLegacyDirtyPending_())') >= 0, 'bootstrap failure holds rev > 0 legacy dirty keys too');
assert(plannerSrc.indexOf('plannerManualSyncActive_ = true;') >= 0 && plannerSrc.indexOf('plannerManualSyncActive_ = false;') >= 0, 'manual sync marks and releases the manual flag');
assert(supaSrc.indexOf('plannerSyncBlockAutoPatch_') >= 0, 'planner-sync-supabase patch guards auto push before the first pull');

// P1-12: blog.cta URL 재유입 감지·정리(기존 데이터는 건드리지 않음)
assert(R.plannerCleanBlogCta('실전에서 이어집니다.').value === '실전에서 이어집니다.' && R.plannerCleanBlogCta('실전에서 이어집니다.').removed === false, 'a clean blog CTA is left untouched');
var ctaWithUrl = '실전에서 이어집니다.\nhttps://breezefeel.github.io/academy/#ifc';
var cleanedCta = R.plannerCleanBlogCta(ctaWithUrl);
assert(cleanedCta.removed === true && cleanedCta.value === '실전에서 이어집니다.', 'a blog CTA URL is stripped on save');
assert(cleanedCta.removedUrl === 'https://breezefeel.github.io/academy/#ifc', 'the removed URL is reported');
assert(R.plannerCleanBlogCta('').value === '' && R.plannerCleanBlogCta('').removed === false, 'an empty CTA stays empty');
assert(R.plannerCleanBlogCta('문의는 톡톡으로 해 주세요. http://a.co/x 끝').value === '문의는 톡톡으로 해 주세요. 끝', 'an inline URL is removed and the sentence stays');
assert(hasCode(lintCodes({ catId: 4, blog: { cta: ctaWithUrl }, visible: { blog: ['cta'] } }), 'url', /blog\.cta에 URL/), 'lint names blog.cta when a URL is present');
assert(!hasCode(lintCodes({ catId: 4, blog: { cta: '과정 신청은 글 끝의 신청 링크에서 이어집니다.' }, visible: { blog: ['cta'] } }), 'url'), 'a clean blog CTA has no URL issue');
var ctaDomEl = { value: ctaWithUrl };
var sheetDomMap = {
  'sheet-blog-title': { value: '제목' },
  'sheet-blog-problem': { value: '문제' },
  'sheet-blog-selfcare': { value: '케어' },
  'sheet-blog-explanation': { value: '원리' },
  'sheet-blog-cta': ctaDomEl,
  'sheet-blog-hashtags': { value: '' }
};
var blogCtx = {
  PlannerSyncRules: R,
  state: { selectedId: 'd4-c1789474339825', selectedCatId: 4 },
  document: { getElementById: function(id){ return Object.prototype.hasOwnProperty.call(sheetDomMap, id) ? sheetDomMap[id] : null; } },
  parseHashtagInput_: function(){ return []; },
  readBlogSectionOrderEdit_: function(){ return undefined; },
  rememberSectionBlob_: function(){ return ''; },
  distributeBlogSections_: function(){ return false; },
  syncThumbnailOverlayHook_: function(){},
  getCatIdFromDraftId_: function(){ return 4; }
};
vm.createContext(blogCtx);
['sheetFieldText_', 'readSheetBlogEdits_', 'applySheetBlogEdits_', 'takeBlogCtaUrlRemovedNotice_'].forEach(function(n){ vm.runInContext(extractFn(plannerSrc, n), blogCtx); });
var blogContent = { blog: { title: '제목', cta: '실전에서 이어집니다.' } };
blogCtx.applySheetBlogEdits_(blogContent);
assert(blogContent.blog.cta === '실전에서 이어집니다.', 'the sheet save strips a URL from blog.cta');
assert(ctaDomEl.value === '실전에서 이어집니다.', 'the sheet CTA field is cleaned too');
assert(blogCtx.takeBlogCtaUrlRemovedNotice_() === 'https://breezefeel.github.io/academy/#ifc', 'the removed URL notice is reported once');
assert(blogCtx.takeBlogCtaUrlRemovedNotice_() === '', 'the removed URL notice does not repeat');
var cleanDomEl = { value: '실전에서 이어집니다.' };
var cleanMap = Object.assign({}, sheetDomMap, { 'sheet-blog-cta': cleanDomEl });
var cleanCtx = Object.assign({}, blogCtx, { document: { getElementById: function(id){ return Object.prototype.hasOwnProperty.call(cleanMap, id) ? cleanMap[id] : null; } }, state: {} });
vm.createContext(cleanCtx);
['sheetFieldText_', 'readSheetBlogEdits_', 'applySheetBlogEdits_', 'takeBlogCtaUrlRemovedNotice_'].forEach(function(n){ vm.runInContext(extractFn(plannerSrc, n), cleanCtx); });
var cleanContent = { blog: { title: '제목', cta: '실전에서 이어집니다.' } };
cleanCtx.applySheetBlogEdits_(cleanContent);
assert(cleanContent.blog.cta === '실전에서 이어집니다.' && cleanDomEl.value === '실전에서 이어집니다.', 'a clean CTA is saved unchanged');
assert(!cleanCtx.state._blogCtaUrlRemoved, 'a clean CTA raises no URL notice');
var closedCtx = {
  PlannerSyncRules: R,
  state: {},
  document: { getElementById: function(){ return null; } },
  parseHashtagInput_: function(){ return []; },
  readBlogSectionOrderEdit_: function(){ return undefined; },
  rememberSectionBlob_: function(){ return ''; },
  distributeBlogSections_: function(){ return false; },
  syncThumbnailOverlayHook_: function(){},
  getCatIdFromDraftId_: function(){ return 4; }
};
vm.createContext(closedCtx);
['sheetFieldText_', 'readSheetBlogEdits_', 'applySheetBlogEdits_'].forEach(function(n){ vm.runInContext(extractFn(plannerSrc, n), closedCtx); });
var storedBlog = { blog: { title: '옛 카드', cta: ctaWithUrl } };
closedCtx.applySheetBlogEdits_(storedBlog);
assert(storedBlog.blog.cta === ctaWithUrl, 'existing stored blog.cta is untouched when the sheet is not open');
assert(plannerSrc.indexOf('PlannerSyncRules.plannerCleanBlogCta(content.blog.cta)') >= 0, 'applySheetBlogEdits_ calls the blog CTA URL guard');
assert(plannerSrc.indexOf('blog.cta에 있던 주소(URL)는') >= 0, 'the save toast tells the user the CTA URL was removed');

if(failed){
  console.error(failed + ' assertion(s) failed');
  process.exit(1);
}
console.log('planner-sync-rules-test: ok');
