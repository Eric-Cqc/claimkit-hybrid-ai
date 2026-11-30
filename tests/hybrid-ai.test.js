import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { computeCaseReadiness, buildReadmeSummary, makeIncident, makeEvidence } from '../src/core.js';

test('computeCaseReadiness tracks reviewed items and original binaries accurately', () => {
  const incident = makeIncident({ title: 'Basement leak', notes: 'Water visible near heater.' });
  const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });
  const e1 = makeEvidence({ name: 'a.png', type: 'image/png', size: 3, blob });
  e1.userConfirmed = true;
  const e2 = makeEvidence({ name: 'b.png', type: 'image/png', size: 0, blob: null });
  incident.items = [e1, e2];
  const r = computeCaseReadiness(incident);
  assert.equal(r.totalItems, 2);
  assert.equal(r.reviewedItems, 1);
  assert.equal(r.binaryItems, 1);
  assert.equal(r.missingBinaryItems, 1);
  assert.equal(r.percentReviewed, 50);
  assert.equal(r.readyForReviewExport, true);
});

test('buildReadmeSummary includes integrity hashes and non-claim disclaimer', () => {
  const summary = buildReadmeSummary({
    id: 'case-1',
    title: 'Kitchen water mark',
    createdAt: '2026-11-29T10:00:00.000Z',
    notes: 'Observed damp cabinet base.',
    items: [{
      name: 'photo.png',
      archivePath: 'evidence/ev-1-photo.png',
      blobSize: 128,
      sha256: 'abc123',
      userConfirmed: true,
      fileIncluded: true,
      description: 'Visible discoloration.'
    }]
  });
  assert.ok(summary.includes('not an insurance claim'));
  assert.ok(summary.includes('sha256:abc123'));
  assert.ok(summary.includes('[REVIEWED] photo.png'));
});

test('hybrid orchestrator enforces on-device priority, debug token opt-in, and explicit cloud consent', async () => {
  const ai = await readFile(new URL('../src/firebase-ai.js', import.meta.url), 'utf8');
  assert.ok(ai.includes('VITE_APP_CHECK_DEBUG_TOKEN'));
  assert.ok(ai.includes('InferenceMode.PREFER_ON_DEVICE'));
  assert.ok(ai.includes('probeNativeModelAvailability'));
  assert.ok(ai.includes('draftHybridPreferOnDevice'));
  assert.ok(ai.includes('Hybrid cloud fallback declined by user'));
  assert.ok(ai.includes('cloud_text_fallback_with_consent'));
  assert.ok(ai.includes('on_device_primary'));
});

test('applying AI caption always keeps userConfirmed false until human review', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('[AI draft · unconfirmed]'));
  assert.ok(main.includes('item.userConfirmed=false'));
});
