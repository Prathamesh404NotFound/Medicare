import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDoseNotificationPayload,
  buildMissedDoseNotificationPayload,
  collectInventoryNotifications,
} from './notificationService';
import type { AppNotification, DoseRecord, Medicine } from '../types';

test('buildDoseNotificationPayload and buildMissedDoseNotificationPayload create PWA-ready payloads', () => {
  const dose: DoseRecord = {
    doseRecordId: 'dose_1',
    userId: 'usr_1',
    medicineId: 'med_1',
    medicineName: 'Metformin',
    dosageSummary: '500 mg tablet',
    medicineType: 'tablet',
    foodTiming: 'after_food',
    scheduledDate: '2026-12-16',
    scheduledTime: '08:00',
    scheduledAt: '2026-12-16T08:00:00.000Z',
    status: 'due',
    snoozeCount: 0,
    createdAt: '2026-12-16T00:00:00.000Z',
    updatedAt: '2026-12-16T08:00:00.000Z',
  };

  const duePayload = buildDoseNotificationPayload(dose);
  assert.equal(duePayload.title, 'MediCare Reminder: Metformin');
  assert.match(duePayload.body, /500 mg tablet/);
  assert.equal(duePayload.icon, '/pwa-192x192.png');
  assert.equal(duePayload.requireInteraction, true);

  const missedPayload = buildMissedDoseNotificationPayload(dose);
  assert.equal(missedPayload.title, 'Missed Dose: Metformin');
  assert.equal(missedPayload.requireInteraction, false);
});

test('collectInventoryNotifications creates low-stock and expiry alerts once per medicine per day', () => {
  const med: Medicine = {
    medicineId: 'med_low',
    userId: 'usr_1',
    medicineName: 'Atorvastatin',
    category: 'Cardiac',
    medicineType: 'tablet',
    dosage: '10',
    dosageUnit: 'mg',
    foodTiming: 'after_food',
    startDate: '2026-12-01',
    isOngoing: true,
    frequencyType: 'once_daily',
    frequencyConfig: {},
    reminderTimes: ['21:00'],
    remainingQuantity: 3,
    refillThreshold: 5,
    expiryDate: '2026-12-20',
    status: 'active',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  const firstRun = collectInventoryNotifications(
    [med],
    [],
    '2026-12-16',
    'usr_1',
    '2026-12-16T09:00:00.000Z',
  );
  assert.equal(firstRun.length, 2);
  assert.equal(firstRun[0].type, 'refill');
  assert.equal(firstRun[1].type, 'expiry');

  const secondRun = collectInventoryNotifications(
    [med],
    firstRun as AppNotification[],
    '2026-12-16',
    'usr_1',
    '2026-12-16T10:00:00.000Z',
  );
  assert.equal(secondRun.length, 0);
});
