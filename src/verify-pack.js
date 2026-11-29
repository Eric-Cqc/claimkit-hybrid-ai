import JSZip from 'jszip';
import { sha256Hex } from './core.js';

/**
 * Independently verify an exported ClaimKit evidence ZIP against its embedded manifest.json.
 * Recomputes SHA-256 over the exact raw bytes of every archived file and flags any alteration,
 * missing evidence file, or unexpected injected file under evidence/.
 */
export async function verifyEvidenceZip(input) {
  const zip = await JSZip.loadAsync(input);
  const manifestEntry = zip.file('manifest.json');
  if (!manifestEntry) {
    return {
      valid: false,
      error: 'Missing manifest.json inside archive.',
      totalChecked: 0,
      verifiedCount: 0,
      mismatches: [],
      missingFiles: ['manifest.json'],
      unexpectedFiles: [],
    };
  }

  let manifest;
  try {
    manifest = JSON.parse(await manifestEntry.async('string'));
  } catch (err) {
    return {
      valid: false,
      error: `Invalid manifest.json: ${err.message}`,
      totalChecked: 0,
      verifiedCount: 0,
      mismatches: [],
      missingFiles: [],
      unexpectedFiles: [],
    };
  }

  const inc = manifest.incident || manifest;
  const items = Array.isArray(inc.items) ? inc.items : [];
  const declaredPaths = new Set();
  const mismatches = [];
  const missingFiles = [];
  let verifiedCount = 0;

  for (const item of items) {
    if (!item.archivePath) continue;
    declaredPaths.add(item.archivePath);
    const entry = zip.file(item.archivePath);
    if (!entry) {
      missingFiles.push(item.archivePath);
      continue;
    }
    if (item.fileIncluded && item.sha256) {
      const raw = await entry.async('uint8array');
      const actualHash = await sha256Hex(new Blob([raw]));
      if (actualHash !== item.sha256 || (Number.isFinite(item.blobSize) && raw.byteLength !== item.blobSize)) {
        mismatches.push({
          archivePath: item.archivePath,
          expectedSha256: item.sha256,
          actualSha256: actualHash,
          expectedSize: item.blobSize,
          actualSize: raw.byteLength,
        });
      } else {
        verifiedCount += 1;
      }
    } else {
      verifiedCount += 1;
    }
  }

  const unexpectedFiles = [];
  zip.forEach((relPath, fileObj) => {
    if (fileObj.dir) return;
    if (relPath === 'manifest.json' || relPath === 'README.txt') return;
    if (!declaredPaths.has(relPath)) unexpectedFiles.push(relPath);
  });

  const valid = mismatches.length === 0 && missingFiles.length === 0 && unexpectedFiles.length === 0;
  return {
    valid,
    caseId: inc.id || manifest.incidentId || 'unknown',
    title: inc.title || '',
    exportedAt: manifest.exportedAt || '',
    totalChecked: items.length,
    verifiedCount,
    mismatches,
    missingFiles,
    unexpectedFiles,
  };
}

/**
 * Compute exact byte-level Hybrid AI privacy boundary preview for the currently selected item.
 */
export function buildPrivacyBoundaryPreview(incident, selectedId) {
  const items = Array.isArray(incident?.items) ? incident.items : [];
  const selected = items.find((i) => i.id === selectedId) || items[0] || null;
  const encoder = new TextEncoder();

  const totalBinaryBytes = items.reduce((sum, item) => sum + (item.blob?.size || item.size || 0), 0);
  const notesBytes = encoder.encode(incident?.notes || '').byteLength;
  const staysOnDeviceBytes = totalBinaryBytes + notesBytes;

  const cloudPayload = selected
    ? {
        fileName: selected.name || '(empty filename)',
        userDescription: selected.description || '',
      }
    : null;
  const cloudPayloadJson = cloudPayload ? JSON.stringify(cloudPayload) : '{}';
  const cloudPayloadBytes = cloudPayload ? encoder.encode(cloudPayloadJson).byteLength : 0;

  return {
    selectedName: selected?.name || null,
    staysOnDeviceBytes,
    totalBinaryBytes,
    notesBytes,
    cloudPayload,
    cloudPayloadBytes,
    blockedFields: ['original_photo_bytes', 'exif_metadata', 'incident_notes', 'other_evidence_items'],
  };
}
