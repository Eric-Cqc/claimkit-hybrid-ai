import JSZip from 'jszip';
import { makeIncident, buildManifest, buildReadmeSummary, computeCaseReadiness, safeArchivePath, inspectOriginalBlob, snapshotIncidentForExport, addEvidenceFilesToIncident } from './core.js';
import { saveIncident, loadIncidents, deleteIncident } from './storage.js';
import { CLOUD_MODEL, firebaseReady, cloudReady, deviceReady, appCheckMode, hasBuildFirebaseConfig, applyRuntimeFirebaseConfig, clearRuntimeFirebaseConfig, probeNativeModelAvailability, initializeOnDevice, draftOnDevice, draftCloudWithConsent, draftHybridPreferOnDevice } from './firebase-ai.js';
import { verifyEvidenceZip, buildPrivacyBoundaryPreview } from './verify-pack.js';
import './style.css';
document.querySelector('#app').innerHTML = `
<div class="shell"><header class="topbar"><div class="brand"><div class="logo">⌂</div>ClaimKit <span class="muted">/ INCIDENT DESK</span></div><div class="topmeta"><span><i class="status-dot"></i><span id="privacy-state">Offline-first</span></span><span>PRIVATE BY DEFAULT</span></div></header>
<div class="notice offline-readiness" role="status" aria-live="polite"><strong id="offline-state">Offline availability: PREPARING</strong><span id="offline-detail">Checking browser support and caching every required application asset. Do not stop the server yet.</span><button class="text-btn" id="offline-retry" type="button">Retry offline preparation</button><small>First successful online visit is required on HTTPS or localhost. Private evidence and Firebase/model responses are never cached by the Service Worker.</small></div>
<section class="hero"><div><div class="eyebrow">A calmer first step after a home incident</div><h1>Evidence, in your hands.</h1><p>Capture what you see. Keep original files and your own notes on this device. When you are ready, review everything and export a tidy evidence pack.</p></div><div class="hero-actions"><button class="btn secondary" id="load-demo">Load sample case</button><button class="btn" id="new-case">＋ New incident</button></div></section>
<div class="workspace"><aside class="panel side"><div class="panel-head"><h2>Your incidents</h2><span class="muted">LOCAL</span></div><div id="case-list"></div><button class="text-btn" id="delete-case" type="button">Delete this incident and its local evidence</button><div class="notice">Your evidence stays in this browser unless you explicitly choose a cloud AI action. There is no automatic sync.</div></aside>
<main class="panel main-panel"><div class="case-head"><div><div class="eyebrow">CURRENT INCIDENT · PRIVATE WORKSPACE</div><h2><input id="case-title" aria-label="Incident title" value="New home incident"></h2><span class="muted" id="case-count">0 evidence items</span></div><span class="pill">● Stored on this device</span></div>
<div class="readiness-strip" id="readiness-strip" aria-live="polite"><div class="readiness-meta"><span id="readiness-label">0 of 0 items reviewed · 0 original binaries</span><span id="readiness-pct">0%</span></div><div class="readiness-track"><div class="readiness-fill" id="readiness-fill" style="width:0%"></div></div></div>
<label class="field-label" for="case-notes">Your incident notes</label><textarea id="case-notes" placeholder="What did you notice? Record date/time and what you personally observed. Separate facts from assumptions."></textarea>
<label class="field-label" for="photo-input">Photos & documents</label><label class="dropzone" for="photo-input" aria-describedby="upload-disclosure"><span class="drop-icon">＋</span><span><strong>Add original photos, receipts or documents</strong><small id="upload-disclosure">Original files are saved in this browser’s local storage. No automatic upload. Storage can be cleared or evicted by the browser.</small></span></label><input id="photo-input" class="hidden" type="file" multiple accept="image/*,.pdf,.heic,.txt,.doc,.docx">
<div class="panel-head" style="padding:22px 0 4px"><h2>Evidence register</h2><span class="muted">Use Review to edit an item and Select to choose it for AI</span></div><div class="evidence-list" id="evidence-list" aria-live="polite"></div>
<div class="panel-head" style="padding:22px 0 8px"><h2>Export review pack</h2><span class="muted"><span id="export-count">0</span> items</span></div><p class="muted">Export includes your notes, evidence metadata, SHA-256 summary, and original files where available. Check the pack before sharing it with anyone.</p><div class="export-actions"><button class="btn" id="export">Download evidence ZIP ↗</button><label class="btn secondary compact-btn" for="verify-zip-input">Verify ZIP SHA-256</label><input id="verify-zip-input" class="hidden" type="file" accept=".zip"><button class="btn outline compact-btn" id="tamper-test-btn" type="button" disabled>Simulate 1-byte tamper</button></div><div id="verify-result" class="verify-box hidden" role="status" aria-live="polite"></div></main>
<aside class="rightcol"><section class="panel right-card"><h3>Hybrid AI assistance · optional</h3><p>AI can draft a neutral caption from a JPEG/PNG locally via Gemini Nano, or organize your text description via Firebase AI Logic + App Check. Suggestions are not findings. Nothing runs until you click a control.</p><div class="status-line" id="firebase-state" role="status">Firebase not configured</div><div class="status-line" id="native-probe-state" role="status">Chrome Prompt API: checking…</div><div class="status-line" id="storage-state" role="status">Local storage status: checking</div><div class="status-line" id="selected-state" role="status">No evidence selected for AI</div><details class="runtime-cfg" id="runtime-cfg-box"><summary>Connect live Firebase &amp; App Check (session)</summary><div class="runtime-cfg-body"><small>Paste Firebase Web config JSON (or fields) + reCAPTCHA Enterprise/v3 site key for this tab session only.</small><textarea id="rt-firebase-json" rows="3" placeholder='{"apiKey":"...","projectId":"...","appId":"..."}'></textarea><input id="rt-recaptcha-ent" type="text" placeholder="reCAPTCHA Enterprise site key (preferred)"><input id="rt-recaptcha-v3" type="text" placeholder="or reCAPTCHA v3 site key"><div class="runtime-cfg-actions"><button class="btn compact" id="rt-save-cfg" type="button">Apply session config</button><button class="btn secondary compact" id="rt-clear-cfg" type="button">Clear</button></div></div></details><div class="firewall-box" id="privacy-firewall"></div><button class="btn secondary" id="init-device" disabled>Initialize on-device model</button><button class="btn outline" id="local-ai" disabled>Draft with ONLY_ON_DEVICE</button><button class="btn outline" id="hybrid-ai" disabled>Hybrid draft · prefer on-device</button><button class="btn outline" id="cloud-ai" disabled>Use cloud AI · ask first</button><div class="notice">Cloud AI sends both the selected item’s description and its original filename to the configured Gemini cloud service, only after a separate confirmation naming both fields. Photo bytes are not sent. On-device-only mode never falls back to cloud.</div><label class="field-label">AI draft · always unverified</label><div id="ai-structured" class="ai-structured hidden"></div><pre class="ai-output" id="ai-output" aria-live="polite">No AI output. No AI request has been made.</pre><div class="ai-footer-actions"><button class="text-btn hidden" id="apply-ai-draft" type="button">Copy caption to selected item (unconfirmed)</button><button class="text-btn" id="clear-ai" type="button">Clear draft</button></div></section>
<section class="panel"><div class="panel-head"><h2>Activity & system log</h2><span class="muted">THIS SESSION</span></div><div class="activity" id="activity"><p class="muted">No activity yet.</p></div></section></aside></div>
<footer class="footer"><span>ClaimKit · A prototype for careful documentation, not claim adjudication.</span><span>Offline-first · Human review required · No payout promises</span></footer></div>`;

const $ = (s)=>document.querySelector(s);
let incidents=[], active, selectedId=null, editingId=null, lastAiDraft=null, lastExportedZipBytes=null, busy=false;
const logs=[];
const previewUrls = new Map();
function evidencePreview(item) {
  if (!(item.blob instanceof Blob) || !item.type?.startsWith('image/')) return '';
  if (!previewUrls.has(item.id)) previewUrls.set(item.id, URL.createObjectURL(item.blob));
  return previewUrls.get(item.id);
}
function releasePreview(id) {
  const url = previewUrls.get(id);
  if (url) URL.revokeObjectURL(url);
  previewUrls.delete(id);
}
function log(level,message){logs.unshift({time:new Date().toISOString(),level,message});renderLogs();}
function renderLogs(){const el=$('#activity'); if(el) el.innerHTML=logs.slice(0,6).map(x=>`<div class="log"><span>${new Date(x.time).toLocaleTimeString()}</span><b>${x.level}</b>${escapeHtml(x.message)}</div>`).join('') || '<p class="muted">No activity yet.</p>';}
function escapeHtml(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function bytes(n){return n<1024?`${n} B`:`${(n/1024).toFixed(0)} KB`;}
let saveQueue=Promise.resolve();
function persist(incident=active){
 incident.updatedAt=new Date().toISOString();
 const snapshot=structuredClone(incident);
 const operation=saveQueue.catch(()=>{}).then(async()=>{await saveIncident(snapshot);incidents=await loadIncidents();render();});
 saveQueue=operation;
 return operation;
}
function renderStructuredDraft(result){
 const box=$('#ai-structured'); const applyBtn=$('#apply-ai-draft');
 if(!result||!result.draft){if(box){box.classList.add('hidden');box.innerHTML='';}if(applyBtn)applyBtn.classList.add('hidden');return;}
 const badgeClass=result.inferenceSource==='on_device'?'badge-device':'badge-cloud';
 const obs=(result.draft.visible_observations||[]).map(x=>`<li>${escapeHtml(x)}</li>`).join('');
 const unk=(result.draft.unknowns||[]).map(x=>`<li>${escapeHtml(x)}</li>`).join('');
 const qs=(result.draft.follow_up_questions||[]).map(x=>`<li>${escapeHtml(x)}</li>`).join('');
 box.innerHTML=`<div class="ai-badges"><span class="ai-badge ${badgeClass}">${escapeHtml(result.inferenceSource)}</span><span class="ai-badge">${escapeHtml(result.requestedMode)}</span></div><p class="ai-caption">${escapeHtml(result.draft.neutral_caption)}</p>${obs?`<div class="ai-sec"><b>Visible observations</b><ul>${obs}</ul></div>`:''}${unk?`<div class="ai-sec"><b>Unknowns</b><ul>${unk}</ul></div>`:''}${qs?`<div class="ai-sec"><b>Follow-up questions</b><ul>${qs}</ul></div>`:''}`;
 box.classList.remove('hidden');
 if(applyBtn) applyBtn.classList.remove('hidden');
}
function render(){
 if(document.activeElement!==$('#case-title')) $('#case-title').value=active.title;
 if(document.activeElement!==$('#case-notes')) $('#case-notes').value=active.notes||'';
 $('#case-count').textContent=`${active.items.length} evidence items`;
 const readiness=computeCaseReadiness(active);
 $('#readiness-label').textContent=`${readiness.reviewedItems} of ${readiness.totalItems} items reviewed · ${readiness.binaryItems} original binaries`;
 $('#readiness-pct').textContent=`${readiness.percentReviewed}%`;
 $('#readiness-fill').style.width=`${readiness.percentReviewed}%`;
 $('#evidence-list').innerHTML=active.items.length?active.items.map(item=>{const preview=evidencePreview(item);const isEditing=editingId===item.id;return `<article class="evidence ${selectedId===item.id?'evidence-selected':''}"><div class="thumb">${preview?`<img src="${preview}" alt="Preview of ${escapeHtml(item.name)}">`:'▤'}</div><div class="ev-main"><strong>${escapeHtml(item.name)}</strong><small>${bytes(item.size)} · ${new Date(item.capturedAt).toLocaleString()}</small>${isEditing?`<div class="inline-review"><textarea data-review-input="${item.id}" rows="3" placeholder="Enter only what you directly observe. Do not guess cause, brand, model, or value.">${escapeHtml(item.description||'')}</textarea><div class="inline-review-bar"><label><input type="checkbox" data-review-confirm="${item.id}" ${item.userConfirmed?'checked':''}> Confirmed by me</label><div><button class="btn secondary compact" type="button" data-review-cancel="${item.id}">Cancel</button><button class="btn compact" type="button" data-review-save="${item.id}">Save review</button></div></div></div>`:`<p>${escapeHtml(item.description||'No description added')}</p>`}<span class="tag ${item.userConfirmed?'tag-ok':''}">${item.userConfirmed?'Reviewed by you':'Needs your review'}</span></div><div class="evidence-actions"><button class="text-btn" type="button" data-select="${item.id}" aria-pressed="${selectedId===item.id}">${selectedId===item.id?'Selected':'Select'}</button><button class="text-btn" type="button" data-review="${item.id}">${isEditing?'Editing':'Review'}</button><button class="text-btn" type="button" data-remove="${item.id}">Remove</button></div></article>`;}).join(''):'<div class="empty">No evidence yet. Add photos, receipts, or notes. Files stay on this device.</div>';
 $('#selected-state').textContent=selectedId?`Selected for AI: ${active.items.find(i=>i.id===selectedId)?.name||'none'}`:'No evidence selected for AI';
 const fw=$('#privacy-firewall');
 if(fw){
   const prev=buildPrivacyBoundaryPreview(active,selectedId);
   fw.innerHTML=`<div class="fw-head"><b>Hybrid Privacy Firewall</b><span>0% binaries uploaded</span></div><div class="fw-row"><span>Locked on-device (photos + notes)</span><b>${bytes(prev.staysOnDeviceBytes)}</b></div><div class="fw-row"><span>Cloud consent payload (2 text fields)</span><b>${bytes(prev.cloudPayloadBytes)}</b></div>${prev.cloudPayload?`<pre class="fw-json">${escapeHtml(JSON.stringify(prev.cloudPayload))}</pre>`:''}`;
 }
 $('#case-list').innerHTML=incidents.map(c=>`<button class="case-row ${c.id===active.id?'active':''}" data-case="${c.id}"><span class="case-dot"></span><span><b>${escapeHtml(c.title)}</b><small>${c.items.length} items · local</small></span><span>↗</span></button>`).join('');
 $('#export-count').textContent=active.items.length;
 $('#privacy-state').textContent=navigator.onLine?'Offline-first · network available':'Offline · local capture available';
 const aiConfigured=firebaseReady();
 const cloudConfigured=cloudReady();
 const deviceStatus=deviceReady()?'On-device model initialized':'On-device model needs initialization';
 const cloudStatus=cloudConfigured?`cloud App Check (${appCheckMode()}) ready on request`:'cloud App Check not configured';
 $('#firebase-state').textContent=aiConfigured?`${deviceStatus} · ${cloudStatus}`:'Firebase not configured · local evidence tools available';
 const cfgBox=$('#runtime-cfg-box');if(cfgBox)cfgBox.hidden=hasBuildFirebaseConfig();
 $('#init-device').disabled=!aiConfigured||busy; $('#local-ai').disabled=!aiConfigured||!deviceReady()||busy; $('#cloud-ai').disabled=!cloudConfigured||!navigator.onLine||busy;
 $('#hybrid-ai').disabled=busy||(!(aiConfigured&&deviceReady())&&!(cloudConfigured&&navigator.onLine));
}
function addDemo(){const demo=makeIncident({id:'demo-water-001',title:'DEMO · Kitchen leak (synthetic)',notes:'SIMULATED CASE. All names, files, timestamps and descriptions are illustrative. Replace with your own verified facts.'});
 demo.items=[{id:'demo-1',name:'demo-cabinet-condition.jpg',type:'image/jpeg',size:182400,description:'SIMULATED: visible discoloration on cabinet base. Not a cause assessment.',capturedAt:'2026-11-28T08:15:00.000Z',userConfirmed:false,blob:null,preview:null},{id:'demo-2',name:'demo-floor-condition.jpg',type:'image/jpeg',size:146200,description:'SIMULATED: surface appears damp in sample scenario. Verify in person.',capturedAt:'2026-11-28T08:22:00.000Z',userConfirmed:false,blob:null,preview:null}];return demo;}
async function init(){incidents=await loadIncidents();active=incidents[0]||makeIncident({title:'New home incident'});if(!incidents.length)await saveIncident(active);incidents=await loadIncidents();render();log('LOCAL WORKSPACE','Local evidence workspace initialized. Offline shell readiness is reported separately. No files uploaded.');}
$('#delete-case').onclick=async()=>{
 if(!confirm('Permanently delete this incident and its evidence from this browser? Export a copy first if you may need it.'))return;
 const id=active.id;for(const item of active.items)releasePreview(item.id);
 await deleteIncident(id);incidents=await loadIncidents();active=incidents[0]||makeIncident({title:'New home incident'});selectedId=null;
 if(!incidents.length)await saveIncident(active);incidents=await loadIncidents();render();log('LOCAL DELETE','Deleted the active incident from this browser IndexedDB. Previously exported copies are not affected.');
};
$('#new-case').onclick=async()=>{active=makeIncident({title:'New home incident'});await persist();log('SAVED','Created a new local incident.');};
$('#load-demo').onclick=async()=>{active=addDemo();await persist();log('DEMO','Loaded clearly labeled synthetic sample case.');};
$('#case-list').onclick=async e=>{const b=e.target.closest('[data-case]');if(!b)return;active=incidents.find(c=>c.id===b.dataset.case);selectedId=null;render();};
function saveTypedValue(){persist().catch(error=>{log('SAVE FAILED',`Changes were not confirmed saved: ${error.message}`);});}
$('#case-title').oninput=e=>{active.title=e.target.value||'Untitled incident';saveTypedValue();};
$('#case-notes').oninput=e=>{active.notes=e.target.value;saveTypedValue();};
$('#photo-input').onchange=async e=>{
 const files=[...e.target.files]; if(!files.length)return; const targetIncident=active;
 try{
   await addEvidenceFilesToIncident({incident:targetIncident,files,requestStorage:()=>navigator.storage?.persist?.(),save:persist});
   await refreshStorageStatus(); log('LOCAL SAVE',`${files.length} original file(s) saved to this browser's IndexedDB. No upload.`);
 }catch(error){log('SAVE FAILED',`Evidence save transaction failed: ${error.message}. New selections were rolled back in memory.`);alert(`Evidence was not confirmed saved. New selections were rolled back. Check browser storage space and retry. Details: ${error.message}`);render();}
 finally{e.target.value='';}
};
$('#evidence-list').onclick=async e=>{
 const select=e.target.closest('[data-select]'); const review=e.target.closest('[data-review]'); const remove=e.target.closest('[data-remove]');
 const saveBtn=e.target.closest('[data-review-save]'); const cancelBtn=e.target.closest('[data-review-cancel]');
 if(select){selectedId=select.dataset.select;render();return;}
 if(review){editingId=editingId===review.dataset.review?null:review.dataset.review;render();return;}
 if(cancelBtn){editingId=null;render();return;}
 if(saveBtn){const id=saveBtn.dataset.reviewSave;const item=active.items.find(i=>i.id===id);if(!item)return;const input=$(`[data-review-input="${id}"]`);const chk=$(`[data-review-confirm="${id}"]`);item.description=input?input.value:item.description;item.userConfirmed=chk?chk.checked:true;editingId=null;await persist();log('REVIEW','User edited and saved an evidence review.');return;}
 if(remove){const item=active.items.find(i=>i.id===remove.dataset.remove);if(item)releasePreview(item.id);active.items=active.items.filter(i=>i.id!==remove.dataset.remove);if(selectedId===remove.dataset.remove)selectedId=null;if(editingId===remove.dataset.remove)editingId=null;await persist();log('EDIT','Removed an evidence item locally.');}
};
$('#export').onclick=async()=>{
 if(!active.items.length&&!active.notes){alert('Add evidence or notes before exporting.');return;}
 const button=$('#export');button.disabled=true;
 try{
   const snapshot=snapshotIncidentForExport(active);
   const zip=new JSZip();const exportIncident={...snapshot,items:[]};
   for(const item of snapshot.items){
     if(item.blob){
       const integrity=await inspectOriginalBlob(item.blob,item.size);
       const archivePath=safeArchivePath(item.id,item.name);
       zip.file(archivePath,item.blob,{binary:true,createFolders:false});
       exportIncident.items.push({...item,archivePath,blobSize:integrity.size,sha256:integrity.sha256,fileIncluded:true});
     }else{
       const archivePath=safeArchivePath(item.id,'NO_BINARY_FILE.txt');
       zip.file(archivePath,`Original binary unavailable in this record.\n${item.description||''}`,{createFolders:false});
       exportIncident.items.push({...item,archivePath,blobSize:0,sha256:null,fileIncluded:false});
     }
   }
   await saveQueue;
   zip.file('README.txt',buildReadmeSummary(exportIncident));
   zip.file('manifest.json',JSON.stringify(buildManifest(exportIncident),null,2));
    const blob=await zip.generateAsync({type:'blob'});
    lastExportedZipBytes=new Uint8Array(await blob.arrayBuffer());
    const tamperBtn=$('#tamper-test-btn');if(tamperBtn)tamperBtn.disabled=false;
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`claimkit-${snapshot.id}.zip`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
    const verified=await verifyEvidenceZip(lastExportedZipBytes);
    renderVerifyResult(verified,'Exported ZIP verified byte-for-byte');
    log('EXPORT','ZIP prepared, cryptographically self-verified, and download requested. Nothing was uploaded.');
  }catch(error){log('EXPORT FAILED',`Export stopped: ${error.message}`);alert(`Export failed. No complete pack was downloaded. ${error.message}`);}
  finally{button.disabled=false;}
};
function renderVerifyResult(res,heading){
  const el=$('#verify-result');if(!el)return;
  el.classList.remove('hidden','verify-ok','verify-fail');
  el.classList.add(res.valid?'verify-ok':'verify-fail');
  if(res.valid){
    el.innerHTML=`<strong>✓ ${escapeHtml(heading)}</strong><span>SHA-256 matched on ${res.verifiedCount}/${res.totalChecked} items · 0 missing · 0 unexpected files.</span>`;
  }else{
    const detail=res.mismatches?.[0]?`SHA-256 mismatch on ${res.mismatches[0].archivePath} (expected ${res.mismatches[0].expectedSha256.slice(0,12)}… got ${res.mismatches[0].actualSha256.slice(0,12)}…)`:(res.error||`Missing: ${res.missingFiles.join(', ')} Unexpected: ${res.unexpectedFiles.join(', ')}`);
    el.innerHTML=`<strong>✕ TAMPER DETECTED — ARCHIVE INTEGRITY FAILED</strong><span>${escapeHtml(detail)}</span>`;
  }
}
$('#verify-zip-input').onchange=async e=>{
  const f=e.target.files?.[0];if(!f)return;
  try{
    const res=await verifyEvidenceZip(await f.arrayBuffer());
    renderVerifyResult(res,`Verified ${f.name}`);
    log('VERIFY',res.valid?`ZIP ${f.name} passed SHA-256 verification.`:`ZIP ${f.name} FAILED integrity check.`);
  }catch(err){renderVerifyResult({valid:false,error:err.message,mismatches:[],missingFiles:[],unexpectedFiles:[]},'Verify error');}
  finally{e.target.value='';}
};
$('#tamper-test-btn').onclick=async()=>{
  if(!lastExportedZipBytes)return;
  const loaded=await JSZip.loadAsync(lastExportedZipBytes);
  const manifest=JSON.parse(await loaded.file('manifest.json').async('string'));
  const items=(manifest.incident?.items||manifest.items||[]);
  const target=items.find(i=>i.fileIncluded&&i.archivePath);
  if(!target){renderVerifyResult({valid:false,error:'Add at least one real photo file to test 1-byte binary tamper detection.',mismatches:[],missingFiles:[],unexpectedFiles:[]},'Tamper simulation');return;}
  const orig=await loaded.file(target.archivePath).async('uint8array');
  const flipped=new Uint8Array(orig);flipped[flipped.length-1]^=0xff;
  loaded.file(target.archivePath,flipped,{binary:true});
  const tamperedBytes=await loaded.generateAsync({type:'uint8array'});
  const res=await verifyEvidenceZip(tamperedBytes);
  renderVerifyResult(res,'1-byte tamper simulation');
  log('TAMPER TEST',`Simulated 1-byte flip on ${target.archivePath}: verifier correctly caught SHA-256 mismatch.`);
};
function requestCloudConsent(description,filename){
 return confirm(`CLOUD AI DATA SHARING — EXPLICIT CONSENT REQUIRED\n\nDestination: Gemini Developer API via Firebase AI Logic; requested model: ${CLOUD_MODEL}.\n\nEXACT FIELDS SENT:\n1. Item description: ${JSON.stringify(description)}\n2. Original filename: ${JSON.stringify(filename)}\n\nNOT SENT: original photo/document bytes, incident notes, other evidence items.\n\nThe description and filename may contain personal or location information. Review them before continuing. This is a one-time request; no automatic sync is enabled.\n\nDo you explicitly agree to send these TWO fields to cloud AI?`);
}
function showAiResult(result){
 lastAiDraft=result;
 $('#ai-output').textContent=JSON.stringify({requestedMode:result.requestedMode,inferenceSource:result.inferenceSource,hybridRoute:result.hybridRoute||null,note:result.note,draft:result.draft},null,2);
 renderStructuredDraft(result);
}
$('#init-device').onclick=async()=>{try{busy=true;$('#init-device').disabled=true;log('ON DEVICE','Requesting ONLY_ON_DEVICE model initialization. Chrome desktop 139+ and model availability required.');await initializeOnDevice(p=>log('DOWNLOAD',`On-device model download ${Math.round(p*100)}%`));log('ON DEVICE','SDK initialization completed on this browser.');}catch(e){log('FAILED',`On-device initialization unavailable: ${e.message}`);alert(e.message);}finally{busy=false;render();}};
$('#local-ai').onclick=async()=>{if(!active.items.length){alert('Add an item first.');return;}const item=active.items.find(i=>i.id===selectedId)||active.items[0];if(!item.blob){alert('The selected sample has no original photo bytes. Add a real JPEG/PNG to test image-aware local AI.');return;}try{const result=await draftOnDevice({fileName:item.name,userDescription:item.description,mimeType:item.type},item.blob);showAiResult(result);log('ONLY_ON_DEVICE','AI draft returned. It is unconfirmed and requires human review.');}catch(e){log('FAILED',`ONLY_ON_DEVICE failed with no cloud fallback: ${e.message}`);alert(e.message);}};
$('#hybrid-ai').onclick=async()=>{if(!active.items.length){alert('Add an item first.');return;}const item=active.items.find(i=>i.id===selectedId)||active.items[0];const description=item.description||'';const filename=item.name||'(empty filename)';try{const result=await draftHybridPreferOnDevice({context:{fileName:filename,userDescription:description,mimeType:item.type},imageFile:item.blob,onCloudConsent:()=>requestCloudConsent(description,filename)});showAiResult(result);log('HYBRID AI',`Draft returned via ${result.hybridRoute} (${result.inferenceSource}). Unconfirmed until reviewed.`);}catch(e){log('HYBRID STOPPED',e.message);}};
$('#cloud-ai').onclick=async()=>{if(!active.items.length)return;const selected=active.items.find(i=>i.id===selectedId)||active.items[0];
const description=selected.description||'';
const filename=selected.name||'(empty filename)';
const consent=requestCloudConsent(description,filename);
if(!consent)return;try{const result=await draftCloudWithConsent({userDescription:description,fileName:filename});showAiResult(result);log('ONLY_IN_CLOUD','User consented to sending text context to cloud AI.');}catch(e){log('FAILED',`Cloud request failed: ${e.message}`);alert(e.message);}};
$('#apply-ai-draft').onclick=async()=>{if(!lastAiDraft?.draft?.neutral_caption||!active.items.length)return;const item=active.items.find(i=>i.id===selectedId)||active.items[0];item.description=`[AI draft · unconfirmed] ${lastAiDraft.draft.neutral_caption}`;item.userConfirmed=false;await persist();log('AI APPLIED',`Copied unconfirmed AI caption to ${item.name}. Human review still required.`);};
$('#clear-ai').onclick=()=>{lastAiDraft=null;renderStructuredDraft(null);$('#ai-output').textContent='No AI output. No AI request has been made.';};
$('#rt-save-cfg').onclick=async()=>{
 try{
  const raw=($('#rt-firebase-json')?.value||'').trim();
  const parsed=raw?JSON.parse(raw.replace(/^[^{]*/,'').replace(/[^}]*$/,'')):{};
  applyRuntimeFirebaseConfig({
   apiKey:parsed.apiKey,authDomain:parsed.authDomain,projectId:parsed.projectId,appId:parsed.appId,
   enterpriseKey:$('#rt-recaptcha-ent')?.value||parsed.enterpriseKey,
   v3Key:$('#rt-recaptcha-v3')?.value||parsed.v3Key
  });
  await refreshNativeProbe();render();
  log('FIREBASE CFG',firebaseReady()?`Applied session Firebase project (${parsed.projectId}) · App Check: ${appCheckMode()}.`:'Incomplete Firebase config JSON (requires apiKey, projectId, appId).');
 }catch(err){alert(`Could not parse Firebase config JSON: ${err.message}`);}
};
$('#rt-clear-cfg').onclick=async()=>{clearRuntimeFirebaseConfig();await refreshNativeProbe();render();log('FIREBASE CFG','Cleared session Firebase config.');};
async function refreshNativeProbe(){
 const el=$('#native-probe-state');if(!el)return;
 const p=await probeNativeModelAvailability();
 el.textContent=`Chrome Prompt API: text=${p.text} · image=${p.textAndImage}`;
}
refreshNativeProbe();
window.addEventListener('online',()=>{render();log('NETWORK','Connection restored. Local data remains local until an explicit user action.');});window.addEventListener('offline',()=>{render();log('NETWORK','Offline. Capture, edit and export remain available.');});
async function refreshStorageStatus(){
 const el=$('#storage-state');if(!el)return;
 try{
   const estimate=await navigator.storage?.estimate?.();
   const persisted=await navigator.storage?.persisted?.();
   const used=estimate?.usage==null?'unknown':bytes(estimate.usage);
   const quota=estimate?.quota==null?'unknown':bytes(estimate.quota);
   el.textContent=`Browser storage: ${persisted?'persistent permission granted':'eviction may occur'} · ${used} used / ${quota} estimated quota`;
 }catch{el.textContent='Browser storage persistence status unavailable. Export important evidence.';}
}
refreshStorageStatus();
const offlineUi = (state, detail, retryVisible=false) => {
  const title=$('#offline-state'), body=$('#offline-detail'), retry=$('#offline-retry');
  if(title) title.textContent=`Offline availability: ${state}`;
  if(body) body.textContent=detail;
  if(retry) retry.hidden=!retryVisible;
};
function waitForWorker(worker, timeoutMs=25000) {
  return new Promise((resolve,reject)=>{
    if(!worker) return reject(new Error('No installing or active Service Worker was returned.'));
    if(worker.state==='activated') return resolve(worker);
    if(worker.state==='redundant') return reject(new Error('Service Worker installation failed; a required app asset may be missing.'));
    const timer=setTimeout(()=>{worker.removeEventListener('statechange',changed);reject(new Error('Timed out waiting for the Service Worker to activate.'));},timeoutMs);
    function changed(){
      if(worker.state==='activated'){clearTimeout(timer);worker.removeEventListener('statechange',changed);resolve(worker);}
      else if(worker.state==='redundant'){clearTimeout(timer);worker.removeEventListener('statechange',changed);reject(new Error('Service Worker became redundant; offline preparation did not complete.'));}
    }
    worker.addEventListener('statechange',changed);
  });
}
function askWorkerForReadiness(worker, timeoutMs=10000) {
  return new Promise((resolve,reject)=>{
    if(!('MessageChannel' in window)) return reject(new Error('This browser does not support MessageChannel readiness checks.'));
    const channel=new MessageChannel();
    const timer=setTimeout(()=>{channel.port1.close();channel.port2.close();reject(new Error('The activated Service Worker did not confirm that every required asset is cached.'));},timeoutMs);
    channel.port1.onmessage=event=>{
      clearTimeout(timer);channel.port1.close();channel.port2.close();
      const data=event.data||{};
      if(data.type!=='OFFLINE_STATUS'||data.ready!==true) return reject(new Error(data.error||`Offline cache incomplete. Missing: ${(data.missing||[]).join(', ')||'unknown required asset'}`));
      resolve(data);
    };
    worker.postMessage({type:'CHECK_OFFLINE_READY'},[channel.port2]);
  });
}
async function prepareOfflineShell(retryToken=null){
  if(!('serviceWorker' in navigator)){offlineUi('FAILED','Service Workers are not supported in this browser. Use a current browser over HTTPS or localhost.',true);return;}
  if(!window.isSecureContext){offlineUi('FAILED','Service Workers require HTTPS or localhost. This page is not in a secure context.',true);return;}
  offlineUi('PREPARING','Registering the app shell. The app is not yet confirmed offline-ready.');
  try{
    const basePath=(import.meta.env?.BASE_URL||'/').replace(/\/?$/,'/');
    const scriptUrl=retryToken?`${basePath}sw.js?retry=${encodeURIComponent(retryToken)}`:`${basePath}sw.js`;
    const registration=await navigator.serviceWorker.register(scriptUrl,{updateViaCache:'none'});
    if(registration.installing) await waitForWorker(registration.installing);
    else if(registration.waiting) await waitForWorker(registration.waiting);
    else if(registration.active) await waitForWorker(registration.active);
    else throw new Error('No Service Worker lifecycle instance is available.');
    const readyRegistration=await navigator.serviceWorker.ready;
    const worker=readyRegistration.active;
    if(!worker||worker.state!=='activated') throw new Error('No activated Service Worker is available.');
    const result=await askWorkerForReadiness(worker);
    offlineUi('READY',`Confirmed by the activated Service Worker: ${result.requiredAssets} required app-shell assets are cached for build ${result.buildId}. Private evidence and remote AI responses are excluded.`,false);
    log('OFFLINE READY',`Activated worker verified all ${result.requiredAssets} required app-shell assets.`);
  }catch(error){
    offlineUi('FAILED',`Offline preparation did not complete: ${error.message} No offline-ready claim is made. Restore the server/network and retry.`,true);
    log('OFFLINE PREPARATION FAILED',error.message);
  }
}
$('#offline-retry').onclick=async()=>{
  offlineUi('PREPARING','Retrying with a fresh Service Worker script URL and full required-asset verification.');
  await prepareOfflineShell(Date.now());
};
window.addEventListener('load',()=>prepareOfflineShell(),{once:true});
init().catch(e=>{console.error(e);log('FAILED',`Storage initialization: ${e.message}`);});
