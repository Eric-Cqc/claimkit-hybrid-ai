import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { makeIncident, buildManifest, buildReadmeSummary, safeArchivePath, sha256Hex } from '../src/core.js';
import { verifyEvidenceZip, buildPrivacyBoundaryPreview } from '../src/verify-pack.js';

async function buildSampleZip(bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4, 5])) {
  const inc = makeIncident({ id: 'inc-verify-01', title: 'Water Pipe Leak', notes: 'Private homeowner note: policy #998877' });
  const archivePath = safeArchivePath('item-1', 'pipe-photo.png');
  const hash = await sha256Hex(new Blob([bytes]));
  inc.items = [
    {
      id: 'item-1',
      name: 'pipe-photo.png',
      type: 'image/png',
      size: bytes.byteLength,
      description: 'Visible moisture along sink base',
      capturedAt: '2026-11-29T10:00:00.000Z',
      userConfirmed: true,
      blob: new Blob([bytes], { type: 'image/png' }),
      archivePath,
      blobSize: bytes.byteLength,
      sha256: hash,
      fileIncluded: true,
    },
  ];
  const zip = new JSZip();
  zip.file(archivePath, bytes, { binary: true });
  zip.file('README.txt', buildReadmeSummary(inc));
  zip.file('manifest.json', JSON.stringify(buildManifest(inc), null, 2));
  return { inc, archivePath, zipBytes: await zip.generateAsync({ type: 'uint8array' }) };
}

test('verifyEvidenceZip verifies clean exported archive byte-for-byte', async () => {
  const { zipBytes } = await buildSampleZip();
  const res = await verifyEvidenceZip(zipBytes);
  assert.equal(res.valid, true);
  assert.equal(res.verifiedCount, 1);
  assert.equal(res.mismatches.length, 0);
  assert.equal(res.missingFiles.length, 0);
  assert.equal(res.unexpectedFiles.length, 0);
});

test('verifyEvidenceZip immediately detects a 1-byte tamper in archived evidence', async () => {
  const { archivePath, zipBytes } = await buildSampleZip();
  const loaded = await JSZip.loadAsync(zipBytes);
  const original = await loaded.file(archivePath).async('uint8array');
  const tampered = new Uint8Array(original);
  tampered[tampered.length - 1] ^= 0xff;
  loaded.file(archivePath, tampered, { binary: true });
  const tamperedZip = await loaded.generateAsync({ type: 'uint8array' });

  const res = await verifyEvidenceZip(tamperedZip);
  assert.equal(res.valid, false);
  assert.equal(res.mismatches.length, 1);
  assert.equal(res.mismatches[0].archivePath, archivePath);
  assert.notEqual(res.mismatches[0].expectedSha256, res.mismatches[0].actualSha256);
});

test('verifyEvidenceZip rejects unexpected injected files inside archive', async () => {
  const { zipBytes } = await buildSampleZip();
  const loaded = await JSZip.loadAsync(zipBytes);
  loaded.file('evidence/rogue-injected.txt', 'injected');
  const rogueZip = await loaded.generateAsync({ type: 'uint8array' });

  const res = await verifyEvidenceZip(rogueZip);
  assert.equal(res.valid, false);
  assert.deepEqual(res.unexpectedFiles, ['evidence/rogue-injected.txt']);
});

test('buildPrivacyBoundaryPreview isolates binary bytes and private incident notes from cloud payload', () => {
  const inc = makeIncident({ title: 'Leak', notes: 'Secret policy #998877 and address 42 Oak St' });
  inc.items = [
    { id: 'a1', name: 'leak.jpg', size: 245000, description: 'Damp baseboard under sink' },
  ];
  const preview = buildPrivacyBoundaryPreview(inc, 'a1');
  assert.ok(preview.staysOnDeviceBytes > 245000);
  assert.deepEqual(preview.cloudPayload, {
    fileName: 'leak.jpg',
    userDescription: 'Damp baseboard under sink',
  });
  assert.ok(!JSON.stringify(preview.cloudPayload).includes('998877'));
});
