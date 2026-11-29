export const DB_NAME = 'claimkit-local-v1';
export const STORE = 'incidents';
export function makeIncident(input = {}) {
  const now = new Date().toISOString();
  return { id: input.id || `case-${crypto.randomUUID()}`, title: input.title || 'Untitled incident', createdAt: input.createdAt || now,
    updatedAt: now, status: 'local-only', items: input.items || [], notes: input.notes || '' };
}
export function makeEvidence({ name, type, size, description = '', blob, capturedAt = new Date().toISOString() }) {
  return { id: `ev-${crypto.randomUUID()}`, name, type, size, description, capturedAt, userConfirmed: false, blob: blob || null };
}
// Freeze the incident identity, notes and evidence at the moment export starts.
// Hashing and ZIP creation are asynchronous; the user may switch or edit cases.
export function snapshotIncidentForExport(incident) {
  return structuredClone(incident);
}
// Capture the target incident before any asynchronous browser permission prompt.
export async function addEvidenceFilesToIncident({ incident, files, requestStorage, save, createPreview, revokePreview }) {
  const added = [];
  try { await requestStorage(); } catch { /* persistence permission is optional */ }
  try {
    for (const file of files) {
      const item = makeEvidence({name:file.name, type:file.type, size:file.size, blob:file});
      if (createPreview && file.type.startsWith('image/')) item.preview = createPreview(file);
      added.push(item);
      incident.items.push(item);
    }
    await save(incident);
  } catch (error) {
    for (const item of added) if (item.preview) revokePreview?.(item.preview);
    const ids = new Set(added.map(item => item.id));
    incident.items = incident.items.filter(item => !ids.has(item.id));
    throw error;
  }
}
export function safeAiPrompt(context) {
  return `You are an evidence-organizing assistant, not an adjuster. Use only explicitly visible or user-provided facts. Never infer brand, model, cause, value, repair cost, liability, coverage, or payout. Return JSON with keys: neutral_caption (one cautious sentence describing only visible condition), visible_observations (array), unknowns (array), follow_up_questions (array). If uncertain say "not determined". Context: ${JSON.stringify(context)}`;
}
export function validateAiDraft(draft) {
  if (!draft || typeof draft !== 'object') throw new Error('AI draft must be an object');
  const allowed = ['neutral_caption','visible_observations','unknowns','follow_up_questions'];
  const out = {};
  for (const key of allowed) out[key] = key === 'neutral_caption' ? String(draft[key] || '') : Array.isArray(draft[key]) ? draft[key].map(String) : [];
  out.reviewRequired = true;
  return out;
}
export function buildManifest(incident) {
  return { schemaVersion: '1.0', exportedAt: new Date().toISOString(), application: 'ClaimKit', dataClassification: 'USER-PROVIDED / SIMULATED SAMPLE WHEN MARKED', incident: {
    id: incident.id, title: incident.title, createdAt: incident.createdAt, notes: incident.notes,
    items: incident.items.map(({blob, preview, ...item}) => ({...item, fileIncluded: Boolean(blob)}))
  }, disclaimer: 'This is an evidence organization export, not an insurance claim, coverage opinion, valuation, cause determination, or guarantee of reimbursement.' };
}


// Archive paths are always flat, normalized filenames. User-supplied names never
// become directory paths inside the exported ZIP.
export function safeArchiveFilename(value, fallback = 'unnamed-file') {
  let name = String(value ?? '').normalize('NFKC');
  name = name.split(/[\\/]/).pop() || fallback;
  name = name.replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^\p{L}\p{N}._() -]/gu, '_')
    .replace(/^\.+|\.+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name || name === '.' || name === '..') name = fallback;
  return name.slice(0, 160);
}
export function safeArchivePath(id, filename) {
  const safeId = safeArchiveFilename(id, 'evidence').replace(/\s/g, '-');
  return `evidence/${safeId}-${safeArchiveFilename(filename)}`;
}
export async function sha256Hex(blob) {
  const bytes = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export async function inspectOriginalBlob(blob, expectedSize) {
  if (!(blob instanceof Blob)) throw new Error('Original evidence binary is missing or is not a Blob.');
  if (Number.isFinite(expectedSize) && blob.size !== expectedSize) {
    throw new Error(`Evidence size mismatch: expected ${expectedSize} bytes, found ${blob.size} bytes.`);
  }
  return { size: blob.size, sha256: await sha256Hex(blob) };
}

export function computeCaseReadiness(incident) {
  const items = Array.isArray(incident?.items) ? incident.items : [];
  const totalItems = items.length;
  const reviewedItems = items.filter(i => Boolean(i.userConfirmed)).length;
  const binaryItems = items.filter(i => i.blob instanceof Blob || i.fileIncluded === true).length;
  const missingBinaryItems = totalItems - binaryItems;
  const hasNotes = Boolean(String(incident?.notes || '').trim());
  const percentReviewed = totalItems ? Math.round((reviewedItems / totalItems) * 100) : 0;
  return {
    totalItems,
    reviewedItems,
    binaryItems,
    missingBinaryItems,
    hasNotes,
    percentReviewed,
    readyForReviewExport: totalItems > 0 || hasNotes
  };
}

export function buildReadmeSummary(exportIncident) {
  const readiness = computeCaseReadiness(exportIncident);
  const lines = [
    'ClaimKit evidence export',
    '========================',
    'This is an organization aid, not an insurance claim, coverage opinion, valuation, or guarantee.',
    'Review every item before sharing. Original file hashes are integrity checks, not proof of capture time, authorship, or authenticity.',
    '',
    `Incident ID: ${exportIncident.id}`,
    `Title: ${exportIncident.title}`,
    `Created: ${exportIncident.createdAt}`,
    `Items: ${readiness.totalItems} (${readiness.reviewedItems} reviewed by user, ${readiness.binaryItems} original binaries included)`,
    ''
  ];
  if (exportIncident.items?.length) {
    lines.push('Evidence Inventory:');
    for (const item of exportIncident.items) {
      const reviewTag = item.userConfirmed ? '[REVIEWED]' : '[UNCONFIRMED]';
      const hashText = item.sha256 ? `sha256:${item.sha256}` : 'no-original-binary';
      lines.push(`- ${reviewTag} ${item.name} -> ${item.archivePath} (${item.blobSize ?? 0} bytes, ${hashText})`);
      if (item.description) lines.push(`  Note: ${item.description}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
