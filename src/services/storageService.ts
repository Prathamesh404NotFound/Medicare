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

const PROFILES_KEY = 'medicare_user_profiles_v1';

export interface UserWorkspaceData {
  medicines: Medicine[];
  doses: DoseRecord[];
  prescriptions: Prescription[];
  healthRecords: HealthRecord[];
  emergencyContacts: EmergencyContact[];
  caregivers: CaregiverAccess[];
  caregiverAudit: CaregiverAuditEntry[];
  notifications: AppNotification[];
  settings: UserSettings;
}

export function createDefaultSettings(userId: string): UserSettings {
  return {
    userId,
    remindersEnabled: true,
    browserNotificationsEnabled: true,
    soundEnabled: true,
    soundTone: 'gentle_chime',
    voiceRemindersEnabled: false,
    voiceLanguage: 'en',
    snoozeDurationMinutes: 10,
    missedGracePeriodMinutes: 60,
    caregiverMissedAlertsEnabled: false,
    theme: 'light',
    compactMode: false,
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptyWorkspace(userId: string): UserWorkspaceData {
  return {
    medicines: [],
    doses: [],
    prescriptions: [],
    healthRecords: [],
    emergencyContacts: [],
    caregivers: [],
    caregiverAudit: [],
    notifications: [],
    settings: createDefaultSettings(userId),
  };
}

export function loadUserProfile(uid: string): UserProfile | null {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, UserProfile>;
    return map[uid] || null;
  } catch {
    return null;
  }
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, UserProfile>) : {};
    map[profile.uid] = profile;
    localStorage.setItem(PROFILES_KEY, JSON.stringify(map));
  } catch (err) {
    console.warn('Unable to save user profile metadata:', err);
  }
}

export function deleteUserProfile(uid: string): void {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return;
    const map = JSON.parse(raw) as Record<string, UserProfile>;
    delete map[uid];
    localStorage.setItem(PROFILES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function workspaceKey(uid: string): string {
  return `medicare_workspace_${uid}_v1`;
}

export function loadWorkspaceData(uid: string): UserWorkspaceData | null {
  try {
    const raw = localStorage.getItem(workspaceKey(uid));
    return raw ? (JSON.parse(raw) as UserWorkspaceData) : null;
  } catch {
    return null;
  }
}

export function saveWorkspaceData(uid: string, data: UserWorkspaceData): void {
  try {
    localStorage.setItem(workspaceKey(uid), JSON.stringify(data));
  } catch (err) {
    console.warn('Unable to save workspace data to localStorage:', err);
  }
}

export function deleteWorkspaceData(uid: string): void {
  localStorage.removeItem(workspaceKey(uid));
}
