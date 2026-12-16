import type {
  AppNotification,
  CaregiverAccess,
  CaregiverAuditEntry,
  DoseRecord,
  EmergencyContact,
  HealthRecord,
  Medicine,
  Prescription,
  UserProfile,
  UserSettings,
} from '../types';
import { GENERATED_ASSETS } from './assets';
import {
  addDaysToDateString,
  buildScheduledIso,
  formatDateInTimeZone,
} from '../utils/scheduling';

export const DEMO_USER_ID = 'demo_user_prathamesh';

export function buildDemoSeedData(timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata') {
  const now = new Date();
  const nowIso = now.toISOString();
  const todayStr = formatDateInTimeZone(now, timeZone);
  const startDate = addDaysToDateString(todayStr, -13);
  const futureEnd = addDaysToDateString(todayStr, 30);

  const profile: UserProfile = {
    uid: DEMO_USER_ID,
    fullName: 'Prathamesh Jadhav (Demo)',
    email: 'demo@medicare-example.local',
    dateOfBirth: '1992-06-14',
    gender: 'Male',
    phone: '+91 98000 00000',
    preferredLanguage: 'en',
    timeZone,
    emergencyContactName: 'Ananya Jadhav',
    emergencyContactPhone: '+91 98111 00000',
    profileImage: GENERATED_ASSETS.avatarDemoUser,
    onboardingCompleted: true,
    isDemo: true,
    createdAt: buildScheduledIso(startDate, '08:00', timeZone),
    updatedAt: nowIso,
  };

  const medicines: Medicine[] = [
    {
      medicineId: 'demo_med_vitd',
      userId: DEMO_USER_ID,
      medicineName: 'Vitamin D',
      imageUrl: GENERATED_ASSETS.medVitaminSoftgel,
      category: 'Supplement (Sample)',
      medicineType: 'capsule',
      dosage: '1',
      dosageUnit: 'capsule',
      foodTiming: 'after_food',
      instructions: 'Sample entry: Take after breakfast with water.',
      storageInstructions: 'Sample note: Store in a cool, dry place.',
      startDate,
      endDate: futureEnd,
      isOngoing: true,
      frequencyType: 'once_daily',
      frequencyConfig: { dosesPerDay: 1 },
      reminderTimes: ['08:00'],
      doctorName: 'Dr. R. Kulkarni (Sample)',
      pharmacyDetails: 'Neighborhood Pharmacy (Sample)',
      expiryDate: addDaysToDateString(todayStr, 180),
      refillQuantity: 30,
      remainingQuantity: 18,
      refillThreshold: 7,
      status: 'active',
      createdAt: buildScheduledIso(startDate, '08:00', timeZone),
      updatedAt: nowIso,
    },
    {
      medicineId: 'demo_med_paracetamol',
      userId: DEMO_USER_ID,
      medicineName: 'Paracetamol',
      imageUrl: GENERATED_ASSETS.medWhiteTablets,
      category: 'General Care (Sample)',
      medicineType: 'tablet',
      dosage: '1',
      dosageUnit: 'tablet',
      foodTiming: 'after_food',
      instructions: 'Sample entry: Take after lunch as listed on sample prescription.',
      storageInstructions: 'Sample note: Keep below 25°C away from moisture.',
      startDate,
      endDate: addDaysToDateString(todayStr, 7),
      isOngoing: false,
      frequencyType: 'once_daily',
      frequencyConfig: { dosesPerDay: 1 },
      reminderTimes: ['14:00'],
      doctorName: 'Dr. S. Deshmukh (Sample)',
      pharmacyDetails: 'City Care Chemist (Sample)',
      expiryDate: addDaysToDateString(todayStr, 20), // triggers expiring soon alert
      refillQuantity: 15,
      remainingQuantity: 4, // triggers refill alert
      refillThreshold: 5,
      status: 'active',
      createdAt: buildScheduledIso(startDate, '09:00', timeZone),
      updatedAt: nowIso,
    },
    {
      medicineId: 'demo_med_calcium',
      userId: DEMO_USER_ID,
      medicineName: 'Calcium',
      imageUrl: GENERATED_ASSETS.medWhiteTablets,
      category: 'Bone Health (Sample)',
      medicineType: 'tablet',
      dosage: '1',
      dosageUnit: 'tablet',
      foodTiming: 'after_food',
      instructions: 'Sample entry: Take after dinner with a full glass of water.',
      storageInstructions: 'Sample note: Tightly cap container after use.',
      startDate,
      endDate: futureEnd,
      isOngoing: true,
      frequencyType: 'once_daily',
      frequencyConfig: { dosesPerDay: 1 },
      reminderTimes: ['21:00'],
      doctorName: 'Dr. R. Kulkarni (Sample)',
      pharmacyDetails: 'Neighborhood Pharmacy (Sample)',
      expiryDate: addDaysToDateString(todayStr, 260),
      refillQuantity: 30,
      remainingQuantity: 22,
      refillThreshold: 6,
      status: 'active',
      createdAt: buildScheduledIso(startDate, '09:00', timeZone),
      updatedAt: nowIso,
    },
  ];

  // Build 13 prior days of realistic deterministic history + today's live doses
  const doses: DoseRecord[] = [];
  for (let offset = -13; offset <= 0; offset++) {
    const dateStr = addDaysToDateString(todayStr, offset);
    for (const med of medicines) {
      const timeStr = med.reminderTimes[0];
      const scheduledAt = buildScheduledIso(dateStr, timeStr, timeZone);
      let status: DoseRecord['status'] = 'upcoming';
      let takenAt: string | undefined;

      if (offset < 0) {
        // Deterministic pattern: mostly taken, occasional missed for realistic analytics
        const isMissed =
          (offset === -5 && med.medicineId === 'demo_med_paracetamol') ||
          (offset === -9 && med.medicineId === 'demo_med_calcium') ||
          (offset === -2 && med.medicineId === 'demo_med_paracetamol');
        status = isMissed ? 'missed' : 'taken';
        if (status === 'taken') {
          const takenMs = new Date(scheduledAt).getTime() + 6 * 60 * 1000;
          takenAt = new Date(takenMs).toISOString();
        }
      } else {
        // Today: keep Vitamin D taken if morning already passed, or make middle dose actionable
        if (med.medicineId === 'demo_med_vitd') {
          status = 'taken';
          takenAt = new Date(new Date(scheduledAt).getTime() + 4 * 60 * 1000).toISOString();
        } else if (med.medicineId === 'demo_med_paracetamol') {
          status = 'due';
        } else {
          status = 'upcoming';
        }
      }

      doses.push({
        doseRecordId: `${med.medicineId}_${dateStr}_${timeStr.replace(':', '')}`,
        userId: DEMO_USER_ID,
        medicineId: med.medicineId,
        medicineName: med.medicineName,
        dosageSummary: `${med.dosage} ${med.dosageUnit}`,
        medicineType: med.medicineType,
        imageUrl: med.imageUrl,
        instructions: med.instructions,
        foodTiming: med.foodTiming,
        scheduledDate: dateStr,
        scheduledTime: timeStr,
        scheduledAt,
        takenAt,
        status,
        snoozeCount: 0,
        notes: status === 'taken' ? 'Logged in sample demo routine' : undefined,
        createdAt: scheduledAt,
        updatedAt: takenAt || scheduledAt,
      });
    }
  }

  // Create clean SVG data URL for sample prescription preview
  const svgPrescription = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">
    <rect width="800" height="1000" fill="#FFFFFF"/>
    <rect x="40" y="40" width="720" height="110" rx="8" fill="#F0F9FA" stroke="#CBE7EA"/>
    <text x="70" y="88" font-family="sans-serif" font-size="26" font-weight="bold" fill="#0D7377">SAMPLE CLINIC PRESCRIPTION (DEMO)</text>
    <text x="70" y="122" font-family="sans-serif" font-size="16" fill="#475569">Dr. R. Kulkarni · General Wellness Clinic · Fictional Demo Document</text>
    <text x="70" y="210" font-family="sans-serif" font-size="18" font-weight="bold" fill="#172B3A">Patient: Prathamesh Jadhav (Sample Record)</text>
    <text x="70" y="242" font-family="sans-serif" font-size="15" fill="#64748B">Date: ${addDaysToDateString(todayStr, -14)}</text>
    <line x1="70" y1="275" x2="730" y2="275" stroke="#E2E8F0" stroke-width="2"/>
    <text x="70" y="330" font-family="sans-serif" font-size="20" font-weight="bold" fill="#0D7377">Rx Summary (Sample Entries)</text>
    <text x="70" y="380" font-family="sans-serif" font-size="17" fill="#172B3A">1. Vitamin D — 1 capsule · Once daily at 8:00 AM (After breakfast)</text>
    <text x="70" y="425" font-family="sans-serif" font-size="17" fill="#172B3A">2. Paracetamol — 1 tablet · Once daily at 2:00 PM (After lunch)</text>
    <text x="70" y="470" font-family="sans-serif" font-size="17" fill="#172B3A">3. Calcium — 1 tablet · Once daily at 9:00 PM (After dinner)</text>
    <rect x="70" y="540" width="660" height="90" rx="8" fill="#FFFBEB" stroke="#FDE68A"/>
    <text x="90" y="580" font-family="sans-serif" font-size="14" font-weight="bold" fill="#92400E">Notice: Sample Demo Prescription Image</text>
    <text x="90" y="606" font-family="sans-serif" font-size="13" fill="#92400E">This is fictional sample data for demonstrating MediCare's prescription viewer.</text>
  </svg>`;
  const sampleRxDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgPrescription)}`;

  const prescriptions: Prescription[] = [
    {
      prescriptionId: 'demo_rx_1',
      userId: DEMO_USER_ID,
      title: 'Annual Wellness & Supplement Plan (Sample)',
      doctorName: 'Dr. R. Kulkarni',
      clinicName: 'City Wellness Clinic (Sample)',
      prescriptionDate: addDaysToDateString(todayStr, -14),
      fileName: 'sample-wellness-prescription.png',
      fileType: 'image/png',
      fileSize: 42800,
      fileDataUrl: sampleRxDataUrl,
      notes: 'Sample routine notes entered manually for demo preview.',
      extractedMedicinesNote: 'Vitamin D (8:00 AM), Calcium (9:00 PM)',
      uploadedAt: buildScheduledIso(addDaysToDateString(todayStr, -13), '10:00', timeZone),
    },
    {
      prescriptionId: 'demo_rx_2',
      userId: DEMO_USER_ID,
      title: 'Fever & Recovery Follow-up (Sample)',
      doctorName: 'Dr. S. Deshmukh',
      clinicName: 'CarePlus Polyclinic (Sample)',
      prescriptionDate: addDaysToDateString(todayStr, -7),
      fileName: 'sample-followup-rx.png',
      fileType: 'image/png',
      fileSize: 38400,
      fileDataUrl: sampleRxDataUrl,
      notes: 'Sample short-term follow-up prescription.',
      extractedMedicinesNote: 'Paracetamol (2:00 PM)',
      uploadedAt: buildScheduledIso(addDaysToDateString(todayStr, -7), '16:15', timeZone),
    },
  ];

  const healthRecords: HealthRecord[] = [
    {
      recordId: 'demo_hr_bp_1',
      userId: DEMO_USER_ID,
      recordType: 'blood_pressure',
      measurementValue: 122,
      secondaryValue: 80,
      unit: 'mmHg',
      measuredAt: buildScheduledIso(addDaysToDateString(todayStr, -10), '08:30', timeZone),
      notes: 'Morning seated reading (sample)',
      createdAt: nowIso,
    },
    {
      recordId: 'demo_hr_bp_2',
      userId: DEMO_USER_ID,
      recordType: 'blood_pressure',
      measurementValue: 118,
      secondaryValue: 78,
      unit: 'mmHg',
      measuredAt: buildScheduledIso(addDaysToDateString(todayStr, -5), '08:25', timeZone),
      notes: 'Morning seated reading (sample)',
      createdAt: nowIso,
    },
    {
      recordId: 'demo_hr_bp_3',
      userId: DEMO_USER_ID,
      recordType: 'blood_pressure',
      measurementValue: 120,
      secondaryValue: 79,
      unit: 'mmHg',
      measuredAt: buildScheduledIso(todayStr, '08:20', timeZone),
      notes: 'Today morning reading (sample)',
      createdAt: nowIso,
    },
    {
      recordId: 'demo_hr_sugar_1',
      userId: DEMO_USER_ID,
      recordType: 'blood_sugar',
      measurementValue: 96,
      unit: 'mg/dL',
      context: 'fasting',
      measuredAt: buildScheduledIso(addDaysToDateString(todayStr, -6), '07:45', timeZone),
      notes: 'Fasting morning check (sample)',
      createdAt: nowIso,
    },
    {
      recordId: 'demo_hr_sugar_2',
      userId: DEMO_USER_ID,
      recordType: 'blood_sugar',
      measurementValue: 128,
      unit: 'mg/dL',
      context: 'after_meal',
      measuredAt: buildScheduledIso(addDaysToDateString(todayStr, -2), '14:45', timeZone),
      notes: '2 hrs after lunch (sample)',
      createdAt: nowIso,
    },
    {
      recordId: 'demo_hr_weight_1',
      userId: DEMO_USER_ID,
      recordType: 'weight',
      measurementValue: 72.4,
      unit: 'kg',
      measuredAt: buildScheduledIso(addDaysToDateString(todayStr, -12), '07:30', timeZone),
      notes: 'Weekly check-in (sample)',
      createdAt: nowIso,
    },
    {
      recordId: 'demo_hr_weight_2',
      userId: DEMO_USER_ID,
      recordType: 'weight',
      measurementValue: 71.9,
      unit: 'kg',
      measuredAt: buildScheduledIso(todayStr, '07:30', timeZone),
      notes: 'Morning check-in (sample)',
      createdAt: nowIso,
    },
  ];

  const emergencyContacts: EmergencyContact[] = [
    {
      contactId: 'demo_ec_1',
      userId: DEMO_USER_ID,
      name: 'Ananya Jadhav (Sample)',
      relationship: 'Spouse',
      phone: '+91 98111 00000',
      email: 'ananya.sample@medicare.local',
      isPrimary: true,
      createdAt: nowIso,
    },
  ];

  const caregivers: CaregiverAccess[] = [
    {
      caregiverId: 'demo_cg_1',
      userId: DEMO_USER_ID,
      name: 'Ananya Jadhav (Sample)',
      email: 'ananya.sample@medicare.local',
      relationship: 'Family Caregiver',
      status: 'active',
      inviteCode: 'MC-DEMO-4821',
      permissions: {
        viewSchedule: true,
        viewDoseStatus: true,
        receiveMissedAlerts: true,
        viewAdherenceReports: false,
        includeMedicineNamesInAlerts: false,
      },
      invitedAt: buildScheduledIso(addDaysToDateString(todayStr, -10), '10:00', timeZone),
      updatedAt: nowIso,
    },
  ];

  const caregiverAudit: CaregiverAuditEntry[] = [
    {
      auditId: 'demo_audit_1',
      userId: DEMO_USER_ID,
      caregiverName: 'Ananya Jadhav (Sample)',
      action: 'Granted schedule & missed-dose alert access (medicine names hidden in alerts)',
      timestamp: buildScheduledIso(addDaysToDateString(todayStr, -10), '10:05', timeZone),
    },
  ];

  const notifications: AppNotification[] = [
    {
      notificationId: 'demo_notif_1',
      userId: DEMO_USER_ID,
      title: 'Paracetamol dose is due',
      message: 'Sample reminder: Paracetamol — 1 tablet scheduled for 2:00 PM.',
      type: 'reminder',
      read: false,
      doseRecordId: `demo_med_paracetamol_${todayStr}_1400`,
      medicineId: 'demo_med_paracetamol',
      createdAt: nowIso,
    },
    {
      notificationId: 'demo_notif_2',
      userId: DEMO_USER_ID,
      title: 'Refill threshold reached',
      message: 'Paracetamol has 4 tablets remaining (threshold: 5).',
      type: 'refill',
      read: false,
      medicineId: 'demo_med_paracetamol',
      createdAt: nowIso,
    },
  ];

  const settings: UserSettings = {
    userId: DEMO_USER_ID,
    remindersEnabled: true,
    browserNotificationsEnabled: false,
    soundEnabled: true,
    soundTone: 'gentle_chime',
    voiceRemindersEnabled: true,
    voiceLanguage: 'en',
    snoozeDurationMinutes: 10,
    missedGracePeriodMinutes: 60,
    caregiverMissedAlertsEnabled: true,
    theme: 'light',
    compactMode: false,
    updatedAt: nowIso,
  };

  return {
    profile,
    medicines,
    doses,
    prescriptions,
    healthRecords,
    emergencyContacts,
    caregivers,
    caregiverAudit,
    notifications,
    settings,
  };
}
