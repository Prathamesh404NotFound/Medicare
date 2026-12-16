import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyFirebaseDbError,
  mergeCloudAndLocalWorkspace,
  normalizeCaregiverRecord,
  normalizeMedicineRecord,
  normalizeWorkspaceRecords,
  recordMapToList,
  RTDB_MAX_INLINE_PRESCRIPTION_BYTES,
  sanitizePrescriptionForDb,
  stripUndefinedDeep,
  workspaceHasAnyData,
} from './databaseHelpers';
import { createEmptyWorkspace } from '../services/storageService';
import type { CaregiverAccess, Medicine, Prescription } from '../types';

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

test('sanitizePrescriptionForDb preserves inline fileDataUrl up to RTDB limit and drops when Storage URL exists', () => {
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

  const largeFile = {
    ...baseRx,
    fileDataUrl: 'data:image/png;base64,' + 'B'.repeat(500_000),
  };

  const firestoreTrimmed = sanitizePrescriptionForDb(largeFile);
  assert.equal('fileDataUrl' in firestoreTrimmed, false);

  const rtdbKept = sanitizePrescriptionForDb(largeFile, RTDB_MAX_INLINE_PRESCRIPTION_BYTES);
  assert.ok(rtdbKept.fileDataUrl);
});

test('classifyFirebaseDbError categorizes RTDB and Firestore permission, uninitialized, quota, and offline states', () => {
  assert.equal(classifyFirebaseDbError({ code: 'permission-denied' }), 'permission-denied');
  assert.equal(
    classifyFirebaseDbError(new Error('PERMISSION_DENIED: Permission denied')),
    'permission-denied',
  );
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

test('normalizeMedicineRecord and normalizeCaregiverRecord repair stripped RTDB arrays and objects', () => {
  const rawMed = {
    medicineId: 'med_1',
    medicineName: 'Metformin',
    medicineType: 'tablet',
    dosage: '500',
    dosageUnit: 'mg',
    startDate: '2026-06-01',
    isOngoing: true,
    frequencyType: 'selected_weekdays',
    reminderTimes: { '0': '08:00', '1': '20:00' },
    frequencyConfig: { weekdays: { '0': 1, '1': 4 } },
    createdAt: '2026-06-01T10:00:00.000Z',
    updatedAt: '2026-06-01T10:00:00.000Z',
  } as unknown as Medicine;

  const normalizedMed = normalizeMedicineRecord(rawMed, 'u_1');
  assert.equal(normalizedMed.userId, 'u_1');
  assert.deepEqual(normalizedMed.reminderTimes, ['08:00', '20:00']);
  assert.deepEqual(normalizedMed.frequencyConfig.weekdays, [1, 4]);
  assert.equal(normalizedMed.frequencyConfig.dosesPerDay, 2);

  const partialMed = normalizeMedicineRecord(
    {
      ...rawMed,
      reminderTimes: undefined as unknown as string[],
      frequencyConfig: undefined as unknown as Medicine['frequencyConfig'],
    },
    'u_1',
  );
  assert.deepEqual(partialMed.reminderTimes, ['08:00']);
  assert.equal(partialMed.frequencyConfig.dosesPerDay, 1);

  const rawCaregiver = {
    caregiverId: 'cg_1',
    name: 'Anita',
    email: 'anita@example.com',
    relationship: 'Sister',
    status: 'active',
    inviteCode: 'MC-1234',
    permissions: { viewSchedule: true },
    invitedAt: '2026-06-01T10:00:00.000Z',
    updatedAt: '2026-06-01T10:00:00.000Z',
  } as unknown as CaregiverAccess;

  const normalizedCg = normalizeCaregiverRecord(rawCaregiver, 'u_1');
  assert.equal(normalizedCg.permissions.viewSchedule, true);
  assert.equal(normalizedCg.permissions.viewDoseStatus, false);
  assert.equal(normalizedCg.permissions.receiveMissedAlerts, false);
});

test('normalizeWorkspaceRecords sorts RTDB collections newest-first and enforces userId on settings', () => {
  const ws = createEmptyWorkspace('guest');
  ws.medicines = [
    normalizeMedicineRecord(
      {
        medicineId: 'm_old',
        medicineName: 'Older Med',
        medicineType: 'tablet',
        dosage: '1',
        dosageUnit: 'tab',
        startDate: '2026-06-01',
        isOngoing: true,
        frequencyType: 'once_daily',
        frequencyConfig: { dosesPerDay: 1 },
        reminderTimes: ['08:00'],
        foodTiming: 'after_food',
        category: 'General',
        status: 'active',
        userId: 'u_1',
        createdAt: '2026-06-01T08:00:00.000Z',
        updatedAt: '2026-06-01T08:00:00.000Z',
      },
      'u_1',
    ),
    normalizeMedicineRecord(
      {
        medicineId: 'm_new',
        medicineName: 'Newer Med',
        medicineType: 'tablet',
        dosage: '1',
        dosageUnit: 'tab',
        startDate: '2026-06-02',
        isOngoing: true,
        frequencyType: 'once_daily',
        frequencyConfig: { dosesPerDay: 1 },
        reminderTimes: ['09:00'],
        foodTiming: 'after_food',
        category: 'General',
        status: 'active',
        userId: 'u_1',
        createdAt: '2026-06-02T08:00:00.000Z',
        updatedAt: '2026-06-02T08:00:00.000Z',
      },
      'u_1',
    ),
  ];

  const normalized = normalizeWorkspaceRecords('u_1', ws);
  assert.equal(normalized.settings.userId, 'u_1');
  assert.equal(normalized.medicines[0].medicineId, 'm_new');
  assert.equal(normalized.medicines[1].medicineId, 'm_old');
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
