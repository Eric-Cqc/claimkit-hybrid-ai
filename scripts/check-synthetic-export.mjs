// Synthetic Node round-trip: validates helpers and JSZip, not browser download.
import JSZip from 'jszip';
import {makeIncident, makeEvidence, inspectOriginalBlob, safeArchivePath, buildManifest, snapshotIncidentForExport} from '../src/core.js';
const bytes = Uint8Array.from([0, 1, 2, 3, 127, 128, 254, 255]);
const blob = new Blob([bytes], {type: 'application/octet-stream'});
const item = makeEvidence({name: 'synthetic.bin', type: blob.type, size: blob.size, blob, description: 'synthetic bytes'});
const snapshot = snapshotIncidentForExport(makeIncident({title: 'synthetic', notes: 'test only', items: [item]}));
const original = snapshot.items[0];
const integrity = await inspectOriginalBlob(original.blob, original.size);
const archivePath = safeArchivePath(original.id, original.name);
const zip = new JSZip();
zip.file(archivePath, Buffer.from(await original.blob.arrayBuffer()), {binary: true, createFolders: false});
zip.file('manifest.json', JSON.stringify(buildManifest({...snapshot, items: [{...original, archivePath, blobSize: integrity.size, sha256: integrity.sha256, fileIncluded: true}]})));
const encoded = await zip.generateAsync({type: 'nodebuffer'});
const decoded = await JSZip.loadAsync(encoded);
const restored = await decoded.file(archivePath).async('uint8array');
const manifest = JSON.parse(await decoded.file('manifest.json').async('string'));
if (!Buffer.from(restored).equals(Buffer.from(bytes)) || manifest.incident.items[0].sha256 !== integrity.sha256 || !manifest.incident.items[0].fileIncluded) throw Error('Synthetic export round-trip failed');
console.log(JSON.stringify({status: 'pass', syntheticBytes: bytes.length, zipBytes: encoded.length, hashMatched: true, manifestMatched: true, limitation: 'Node Buffer; browser Blob and UI download not exercised'}));
