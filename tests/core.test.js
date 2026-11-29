import test from 'node:test';
import assert from 'node:assert/strict';
import { makeIncident, makeEvidence, safeAiPrompt, validateAiDraft, buildManifest, safeArchiveFilename, safeArchivePath, inspectOriginalBlob, snapshotIncidentForExport, addEvidenceFilesToIncident } from '../src/core.js';

test('incident defaults to local-only state and retains user fields',()=>{const x=makeIncident({title:'Leak'});assert.equal(x.title,'Leak');assert.equal(x.status,'local-only');assert.deepEqual(x.items,[]);});
test('evidence metadata is unconfirmed until reviewed',()=>{const x=makeEvidence({name:'a.jpg',type:'image/jpeg',size:10});assert.equal(x.userConfirmed,false);assert.equal(x.size,10);});
test('AI prompt forbids unsupported determinations',()=>{const p=safeAiPrompt({note:'wet floor'});for(const word of ['Never infer brand','cause','value','payout'])assert.ok(p.includes(word));});
test('AI draft is constrained and always review-required',()=>{const x=validateAiDraft({neutral_caption:'Visible stain',unknowns:['cause'],extra:'ignore'});assert.equal(x.reviewRequired,true);assert.equal(x.extra,undefined);assert.deepEqual(x.unknowns,['cause']);});
test('manifest excludes binary blobs and carries non-claim disclaimer',()=>{const x=makeIncident({title:'Case'});x.items=[{id:'1',name:'photo.jpg',blob:new Blob(['x']),userConfirmed:false}];const m=buildManifest(x);assert.equal(m.incident.items[0].fileIncluded,true);assert.equal('blob' in m.incident.items[0],false);assert.match(m.disclaimer,/not an insurance claim/);});


test('dangerous filenames cannot create ZIP traversal or nested paths', () => {
  assert.equal(safeArchiveFilename('../../../../etc/passwd'), 'passwd');
  assert.equal(safeArchiveFilename('..\\..\\private\\photo.jpg'), 'photo.jpg');
  assert.equal(safeArchiveFilename('\u0000bad:name?.jpg'), 'bad_name_.jpg');
  assert.equal(safeArchivePath('../case/1', '../../photo.jpg'), 'evidence/1-photo.jpg');
  assert.ok(!safeArchivePath('id', '../../../outside.txt').includes('../'));
});
test('original Blob bytes survive structured clone and match recorded size and SHA-256', async () => {
  const original = new Blob([new Uint8Array([0, 1, 2, 127, 128, 255]), 'claimkit-test'], { type: 'application/octet-stream' });
  const persistedLikeIndexedDb = structuredClone({ blob: original });
  const restored = persistedLikeIndexedDb.blob;
  assert.equal(restored.size, original.size);
  assert.deepEqual(new Uint8Array(await restored.arrayBuffer()), new Uint8Array(await original.arrayBuffer()));
  const integrity = await inspectOriginalBlob(restored, original.size);
  assert.equal(integrity.size, original.size);
  assert.match(integrity.sha256, /^[a-f0-9]{64}$/);
  await assert.rejects(() => inspectOriginalBlob(restored, original.size + 1), /size mismatch/);
});
test('missing original binary is not silently treated as a real file', async () => {
  await assert.rejects(() => inspectOriginalBlob(null, 0), /binary is missing/);
});
test('export snapshot retains the original case and evidence after edits', async () => {
  const incident = makeIncident({id:'case-a', title:'Original', notes:'initial'});
  incident.items = [{id:'ev-a', name:'sample.txt', blob:new Blob(['original']), description:'first'}];
  const snapshot = snapshotIncidentForExport(incident);
  incident.id = 'case-b'; incident.title = 'Changed'; incident.notes = 'later';
  incident.items[0].description = 'changed'; incident.items.push({id:'ev-b'});
  assert.equal(snapshot.id, 'case-a');
  assert.equal(snapshot.title, 'Original');
  assert.equal(snapshot.notes, 'initial');
  assert.equal(snapshot.items.length, 1);
  assert.equal(snapshot.items[0].description, 'first');
  assert.equal(await snapshot.items[0].blob.text(), 'original');
});
test('delayed storage permission cannot route selected evidence to a newly active case', async () => {
  const a = makeIncident({id:'case-a'}), b = makeIncident({id:'case-b'});
  let active=a, release;
  const permission = new Promise(resolve => { release=resolve; });
  const file = new File(['synthetic'], 'sample.txt', {type:'text/plain'});
  let saved;
  const operation=addEvidenceFilesToIncident({incident:active, files:[file], requestStorage:()=>permission,
    save:async incident=>{saved=structuredClone(incident);},createPreview:()=>null,revokePreview:()=>{}});
  active=b; release(); await operation;
  assert.equal(saved.id,'case-a');
  assert.equal(a.items[0].name,'sample.txt');
  assert.equal(b.items.length,0);
  assert.equal(await a.items[0].blob.text(),'synthetic');
});
test('failed evidence save removes only the attempted files from the chosen case', async () => {
  const incident=makeIncident({id:'case-a'});
  incident.items=[{id:'existing',name:'old.txt'}];
  const file=new File(['new'],'new.txt',{type:'text/plain'});
  await assert.rejects(()=>addEvidenceFilesToIncident({incident,files:[file],requestStorage:async()=>{},
    save:async()=>{throw new Error('quota');},createPreview:()=>null,revokePreview:()=>{}}),/quota/);
  assert.deepEqual(incident.items.map(x=>x.id),['existing']);
});
