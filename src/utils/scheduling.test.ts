import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAdherenceStats,
  calculateAgeFromDob,
  evaluateDueAndMissedDoses,
  evaluatePasswordStrength,
  expandReminderTimesForMedicine,
  generateDosesForMedicine,
  getExpiryStatus,
  getRefillStatus,
} from './scheduling';
import type { DoseRecord, Medicine } from '../types';

const sampleMed: Medicine = {
  medicineId: 'med_1',
  userId: 'user_1',
  medicineName: 'Vitamin D',
  category: 'Supplement',
  medicineType: 'capsule',
  dosage: '1',
  dosageUnit: 'capsule',
  foodTiming: 'after_food',
  startDate: '2026-12-10',
  endDate: '2026-12-20',
  isOngoing: false,
  frequencyType: 'twice_daily',
  frequencyConfig: { dosesPerDay: 2 },
  reminderTimes: ['08:00', '20:00'],
  status: 'active',
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

test('generates deterministic doses within treatment period without duplicating existing doses', () => {
  const firstRun = generateDosesForMedicine(
    sampleMed,
    '2026-12-09',
    '2026-12-12',
    [],
    '2026-12-11T10:00:00.000Z',
    'UTC',
  );
  // 2026-12-10, 2026-12-11, 2026-12-12 -> 3 days * 2 times = 6 doses (2026-12-09 excluded)
  assert.equal(firstRun.length, 6);

  const secondRun = generateDosesForMedicine(
    sampleMed,
    '2026-12-09',
    '2026-12-12',
    firstRun,
    '2026-12-11T10:00:00.000Z',
    'UTC',
  );
  assert.equal(secondRun.length, 0);
});

test('skips paused or completed medicines and respects protectBeforeDateStr for historical integrity', () => {
  const paused: Medicine = { ...sampleMed, status: 'paused' };
  assert.equal(
    generateDosesForMedicine(paused, '2026-12-10', '2026-12-15', [], '2026-12-12T00:00:00Z', 'UTC')
      .length,
    0,
  );

  const futureOnly = generateDosesForMedicine(
    sampleMed,
    '2026-12-10',
    '2026-12-15',
    [],
    '2026-12-13T00:00:00Z',
    'UTC',
    '2026-12-13',
  );
  assert.ok(futureOnly.every((d) => d.scheduledDate >= '2026-12-13'));
  assert.equal(futureOnly.length, 6);
});

test('expands interval-based schedules cleanly', () => {
  const intervalMed: Medicine = {
    ...sampleMed,
    frequencyType: 'every_x_hours',
    frequencyConfig: { intervalHours: 6 },
    reminderTimes: ['06:00'],
  };
  assert.deepEqual(expandReminderTimesForMedicine(intervalMed), ['06:00', '12:00', '18:00']);
});

test('evaluates due, snoozed, and missed doses accurately with grace period', () => {
  const doses: DoseRecord[] = [
    {
      doseRecordId: 'd1',
      userId: 'u1',
      medicineId: 'm1',
      medicineName: 'Vitamin D',
      dosageSummary: '1 capsule',
      medicineType: 'capsule',
      foodTiming: 'after_food',
      scheduledDate: '2026-12-15',
      scheduledTime: '08:00',
      scheduledAt: '2026-12-15T08:00:00.000Z',
      status: 'upcoming',
      snoozeCount: 0,
      createdAt: '2026-12-15T00:00:00.000Z',
      updatedAt: '2026-12-15T00:00:00.000Z',
    },
    {
      doseRecordId: 'd2',
      userId: 'u1',
      medicineId: 'm1',
      medicineName: 'Paracetamol',
      dosageSummary: '1 tablet',
      medicineType: 'tablet',
      foodTiming: 'after_food',
      scheduledDate: '2026-12-15',
      scheduledTime: '10:00',
      scheduledAt: '2026-12-15T10:00:00.000Z',
      status: 'upcoming',
      snoozeCount: 0,
      createdAt: '2026-12-15T00:00:00.000Z',
      updatedAt: '2026-12-15T00:00:00.000Z',
    },
  ];

  // At 10:15 UTC with 60m grace period: d1 (08:00) is missed, d2 (10:00) is due
  const { updatedDoses, newlyDue, newlyMissed } = evaluateDueAndMissedDoses(
    doses,
    '2026-12-15T10:15:00.000Z',
    60,
  );
  assert.equal(updatedDoses[0].status, 'missed');
  assert.equal(updatedDoses[1].status, 'due');
  assert.equal(newlyMissed.length, 1);
  assert.equal(newlyDue.length, 1);
});

test('calculates adherence percentage excluding future upcoming doses', () => {
  const doses: DoseRecord[] = [
    {
      doseRecordId: '1',
      userId: 'u1',
      medicineId: 'med_1',
      medicineName: 'Vitamin D',
      dosageSummary: '1 capsule',
      medicineType: 'capsule',
      foodTiming: 'after_food',
      scheduledDate: '2026-12-14',
      scheduledTime: '08:00',
      scheduledAt: '2026-12-14T08:00:00.000Z',
      status: 'taken',
      takenAt: '2026-12-14T08:05:00.000Z',
      snoozeCount: 0,
      createdAt: '2026-12-14T00:00:00.000Z',
      updatedAt: '2026-12-14T08:05:00.000Z',
    },
    {
      doseRecordId: '2',
      userId: 'u1',
      medicineId: 'med_1',
      medicineName: 'Vitamin D',
      dosageSummary: '1 capsule',
      medicineType: 'capsule',
      foodTiming: 'after_food',
      scheduledDate: '2026-12-15',
      scheduledTime: '08:00',
      scheduledAt: '2026-12-15T08:00:00.000Z',
      status: 'missed',
      snoozeCount: 0,
      createdAt: '2026-12-15T00:00:00.000Z',
      updatedAt: '2026-12-15T09:00:00.000Z',
    },
    {
      doseRecordId: '3',
      userId: 'u1',
      medicineId: 'med_1',
      medicineName: 'Vitamin D',
      dosageSummary: '1 capsule',
      medicineType: 'capsule',
      foodTiming: 'after_food',
      scheduledDate: '2026-12-15',
      scheduledTime: '22:00',
      scheduledAt: '2026-12-15T22:00:00.000Z',
      status: 'upcoming',
      snoozeCount: 0,
      createdAt: '2026-12-15T00:00:00.000Z',
      updatedAt: '2026-12-15T00:00:00.000Z',
    },
  ];

  const stats = calculateAdherenceStats(
    doses,
    [sampleMed],
    '2026-12-15T12:00:00.000Z',
    7,
    'UTC',
  );
  assert.equal(stats.totalEligible, 2);
  assert.equal(stats.takenCount, 1);
  assert.equal(stats.missedCount, 1);
  assert.equal(stats.adherencePercentage, 50);
});

test('computes expiry, refill, age, and password strength helpers', () => {
  assert.equal(getExpiryStatus('2026-12-01', '2026-12-15'), 'expired');
  assert.equal(getExpiryStatus('2026-12-25', '2026-12-15'), 'expiring_soon');
  assert.equal(getExpiryStatus('2027-06-01', '2026-12-15'), 'ok');

  assert.equal(getRefillStatus(0, 5), 'empty');
  assert.equal(getRefillStatus(4, 5), 'low');
  assert.equal(getRefillStatus(12, 5), 'ok');

  assert.equal(calculateAgeFromDob('1992-05-10', '2026-12-15'), 34);
  assert.equal(evaluatePasswordStrength('abc').label, 'weak');
  assert.equal(evaluatePasswordStrength('MediCare@2026').label, 'strong');
});
