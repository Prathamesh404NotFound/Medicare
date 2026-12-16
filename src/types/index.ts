export type LanguageCode = 'en' | 'hi' | 'mr';

export type ThemeMode = 'light' | 'dark';

export type MedicineType =
  | 'tablet'
  | 'capsule'
  | 'syrup'
  | 'injection'
  | 'drops'
  | 'inhaler'
  | 'cream'
  | 'other';

export type FoodTiming =
  | 'before_food'
  | 'after_food'
  | 'with_food'
  | 'as_directed';

export type FrequencyType =
  | 'once_daily'
  | 'twice_daily'
  | 'three_times_daily'
  | 'four_times_daily'
  | 'every_x_hours'
  | 'weekly'
  | 'selected_weekdays'
  | 'custom';

export type MedicineStatus = 'active' | 'paused' | 'completed';

export type DoseStatus =
  | 'upcoming'
  | 'due'
  | 'taken'
  | 'missed'
  | 'snoozed'
  | 'skipped';

export type HealthRecordType = 'blood_pressure' | 'blood_sugar' | 'weight';

export type SugarContext = 'fasting' | 'before_meal' | 'after_meal' | 'other';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  dateOfBirth: string;
  gender?: string;
  phone?: string;
  preferredLanguage: LanguageCode;
  timeZone: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  profileImage?: string;
  authProvider?: 'password' | 'google';
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FrequencyConfig {
  intervalHours?: number;
  weekdays?: number[]; // 0 = Sun ... 6 = Sat
  dosesPerDay?: number;
}

export interface Medicine {
  medicineId: string;
  userId: string;
  medicineName: string;
  imageUrl?: string;
  category: string;
  medicineType: MedicineType;
  dosage: string;
  dosageUnit: string;
  foodTiming: FoodTiming;
  instructions?: string;
  storageInstructions?: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  isOngoing: boolean;
  frequencyType: FrequencyType;
  frequencyConfig: FrequencyConfig;
  reminderTimes: string[]; // HH:mm in 24h format e.g. ["08:00", "20:00"]
  doctorName?: string;
  pharmacyDetails?: string;
  expiryDate?: string; // YYYY-MM-DD
  refillQuantity?: number;
  remainingQuantity?: number;
  refillThreshold?: number;
  status: MedicineStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DoseRecord {
  doseRecordId: string;
  userId: string;
  medicineId: string;
  medicineName: string;
  dosageSummary: string;
  medicineType: MedicineType;
  imageUrl?: string;
  instructions?: string;
  foodTiming: FoodTiming;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  scheduledAt: string; // ISO string
  takenAt?: string; // ISO string
  status: DoseStatus;
  snoozedUntil?: string; // ISO string
  snoozeCount: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Prescription {
  prescriptionId: string;
  userId: string;
  title: string;
  doctorName: string;
  clinicName?: string;
  prescriptionDate: string;
  fileName: string;
  fileType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/jpg' | 'text/plain';
  fileSize: number;
  fileUrl?: string;
  storagePath?: string;
  fileDataUrl?: string;
  notes?: string;
  extractedMedicinesNote?: string;
  uploadedAt: string;
}

export interface HealthRecord {
  recordId: string;
  userId: string;
  recordType: HealthRecordType;
  measurementValue: number;
  secondaryValue?: number; // diastolic for blood pressure
  unit: string;
  context?: SugarContext;
  measuredAt: string; // ISO string
  notes?: string;
  createdAt: string;
}

export interface EmergencyContact {
  contactId: string;
  userId: string;
  name: string;
  relationship: string;
  phone: string;
  email?: string;
  isPrimary: boolean;
  createdAt: string;
}

export interface CaregiverPermissions {
  viewSchedule: boolean;
  viewDoseStatus: boolean;
  receiveMissedAlerts: boolean;
  viewAdherenceReports: boolean;
  includeMedicineNamesInAlerts: boolean;
}

export interface CaregiverAccess {
  caregiverId: string;
  userId: string;
  name: string;
  email: string;
  relationship: string;
  status: 'pending' | 'active' | 'revoked';
  inviteCode: string;
  permissions: CaregiverPermissions;
  invitedAt: string;
  updatedAt: string;
}

export interface CaregiverAuditEntry {
  auditId: string;
  userId: string;
  caregiverName: string;
  action: string;
  timestamp: string;
}

export interface AppNotification {
  notificationId: string;
  userId: string;
  title: string;
  message: string;
  type: 'reminder' | 'missed' | 'refill' | 'expiry' | 'caregiver' | 'system';
  read: boolean;
  doseRecordId?: string;
  medicineId?: string;
  createdAt: string;
}

export interface UserSettings {
  userId: string;
  remindersEnabled: boolean;
  browserNotificationsEnabled: boolean;
  soundEnabled: boolean;
  soundTone: 'gentle_chime' | 'soft_bell' | 'clinical_pulse';
  voiceRemindersEnabled: boolean;
  voiceLanguage: LanguageCode;
  snoozeDurationMinutes: 5 | 10 | 15 | 30;
  missedGracePeriodMinutes: 30 | 60 | 120;
  caregiverMissedAlertsEnabled: boolean;
  theme: ThemeMode;
  compactMode: boolean;
  updatedAt: string;
}

export interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  kind: 'support' | 'feedback';
  createdAt: string;
}

export interface AdherenceDailyPoint {
  date: string;
  label: string;
  taken: number;
  missed: number;
  pending: number;
  adherenceRate: number;
}

export interface MedicineAdherenceBreakdown {
  medicineId: string;
  medicineName: string;
  taken: number;
  missed: number;
  eligible: number;
  adherenceRate: number;
}

export interface AdherenceStats {
  totalEligible: number;
  takenCount: number;
  missedCount: number;
  pendingCount: number;
  snoozedCount: number;
  skippedCount: number;
  adherencePercentage: number;
  dailySeries: AdherenceDailyPoint[];
  medicineBreakdown: MedicineAdherenceBreakdown[];
  bestDay: { date: string; adherenceRate: number } | null;
}
