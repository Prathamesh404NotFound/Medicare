import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyFirebaseDbError,
  mergeCloudAndLocalWorkspace,
  recordMapToList,
  sanitizePrescriptionForDb,
  stripUndefinedDeep,
  workspaceHasAnyData,
} from './databaseHelpers';
import { createEmptyWorkspace } from '../services/storageService';
import type { Prescription } from '../types';

test('stripUndefinedDeep removes nested undefined properties without mutating arrays', () => {
  const input = {
    medicineId: 'med_1',
    instructions: undefined,
    frequencyConfig: {
      intervalHours: undefined,
      weekdays: [1, 3, 5],
    },
    reminderTimes: ['08:00', '20:00'],
  };

  const cleaned = stripUndefinedDeep(input);
  assert.equal('instructions' in cleaned, false);
  assert.equal('intervalHours' in cleaned.frequencyConfig, false);
  assert.deepEqual(cleaned.frequencyConfig.weekdays, [1, 3, 5]);
  assert.deepEqual(cleaned.reminderTimes, ['08:00', '20:00']);
});

test('sanitizePrescriptionForDb drops inline fileDataUrl when Storage URL exists or payload exceeds limit', () => {
  const baseRx: Prescription = {
    prescriptionId: 'rx_1',
    userId: 'u_1',
    title: 'Cardio Rx',
    doctorName: 'Dr. Rao',
    prescriptionDate: '2026-06-01',
    fileName: 'rx.pdf',
    fileType: 'application/pdf',
    fileSize: 12000,
    fileDataUrl: 'data:application/pdf;base64,' + 'A'.repeat(100),
    uploadedAt: '2026-06-01T10:00:00.000Z',
  };

  const withUrl = sanitizePrescriptionForDb({
    ...baseRx,
    fileUrl: 'https://firebasestorage.googleapis.com/v0/b/medicare-b/rx.pdf',
    storagePath: 'users/u_1/prescriptions/rx_1/rx.pdf',
  });
  assert.equal('fileDataUrl' in withUrl, false);
  assert.ok(withUrl.fileUrl);

  const oversized = sanitizePrescriptionForDb({
    ...baseRx,
    fileDataUrl: 'data:image/png;base64,' + 'B'.repeat(400_000),
  });
  assert.equal('fileDataUrl' in oversized, false);

  const compactInline = sanitizePrescriptionForDb(baseRx);
  assert.ok(compactInline.fileDataUrl);
});

test('classifyFirebaseDbError categorizes permission, uninitialized Firestore, quota, and offline states', () => {
  assert.equal(classifyFirebaseDbError({ code: 'permission-denied' }), 'permission-denied');
  assert.equal(
    classifyFirebaseDbError({ message: 'Missing or insufficient permissions.' }),
    'permission-denied',
  );
  assert.equal(
    classifyFirebaseDbError({ code: 'not-found', message: 'The database (default) does not exist' }),
    'firestore-uninitialized',
  );
  assert.equal(
    classifyFirebaseDbError({ code: 'failed-precondition', message: 'Cloud Firestore API has not been used' }),
    'firestore-uninitialized',
  );
  assert.equal(classifyFirebaseDbError({ code: 'resource-exhausted' }), 'quota-exceeded');
  assert.equal(
    classifyFirebaseDbError({ message: 'Failed to get document because the client is offline' }),
    'offline',
  );
});

test('recordMapToList and mergeCloudAndLocalWorkspace preserve cloud source of truth and local fallback previews', () => {
  const list = recordMapToList({ a: { id: 'a' }, b: { id: 'b' } });
  assert.equal(list.length, 2);

  const local = createEmptyWorkspace('u_1');
  local.prescriptions.push({
    prescriptionId: 'rx_1',
    userId: 'u_1',
    title: 'Lab Rx',
    doctorName: 'Dr. Sen',
    prescriptionDate: '2026-06-01',
    fileName: 'lab.png',
    fileType: 'image/png',
    fileSize: 5000,
    fileDataUrl: 'data:image/png;base64,INLINE_PREVIEW',
    uploadedAt: '2026-06-01T10:00:00.000Z',
  });
  assert.equal(workspaceHasAnyData(local), true);

  const cloud = createEmptyWorkspace('u_1');
  cloud.prescriptions.push({
    prescriptionId: 'rx_1',
    userId: 'u_1',
    title: 'Lab Rx',
    doctorName: 'Dr. Sen',
    prescriptionDate: '2026-06-01',
    fileName: 'lab.png',
    fileType: 'image/png',
    fileSize: 5000,
    uploadedAt: '2026-06-01T10:00:00.000Z',
  });

  const merged = mergeCloudAndLocalWorkspace(cloud, local, true);
  assert.equal(merged.prescriptions[0].fileDataUrl, 'data:image/png;base64,INLINE_PREVIEW');
});
