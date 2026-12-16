import type {
  AppNotification,
  CaregiverAccess,
  CaregiverAuditEntry,
  ContactSubmission,
  DoseRecord,
  EmergencyContact,
  HealthRecord,
  Medicine,
  Prescription,
  UserProfile,
  UserSettings,
} from '../types';

const ACCOUNTS_KEY = 'medicare_accounts_v1';
const GOOGLE_PROFILES_KEY = 'medicare_google_profiles_v1';
const SESSION_KEY = 'medicare_active_session_v1';
const CONTACT_SUBMISSIONS_KEY = 'medicare_contact_submissions_v1';

export interface StoredAuthAccount {
  uid: string;
  email: string;
  passwordHash: string;
  profile: UserProfile;
}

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
    browserNotificationsEnabled: false,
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

export function loadAccounts(): StoredAuthAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as StoredAuthAccount[]) : [];
  } catch {
    return [];
  }
}

export function saveAccounts(accounts: StoredAuthAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function loadGoogleProfile(uid: string): UserProfile | null {
  try {
    const raw = localStorage.getItem(GOOGLE_PROFILES_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, UserProfile>;
    return map[uid] || null;
  } catch {
    return null;
  }
}

export function saveGoogleProfile(profile: UserProfile): void {
  try {
    const raw = localStorage.getItem(GOOGLE_PROFILES_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, UserProfile>) : {};
    map[profile.uid] = profile;
    localStorage.setItem(GOOGLE_PROFILES_KEY, JSON.stringify(map));
  } catch (err) {
    console.warn('Unable to save Google profile:', err);
  }
}

export function deleteGoogleProfile(uid: string): void {
  try {
    const raw = localStorage.getItem(GOOGLE_PROFILES_KEY);
    if (!raw) return;
    const map = JSON.parse(raw) as Record<string, UserProfile>;
    delete map[uid];
    localStorage.setItem(GOOGLE_PROFILES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export interface ActiveSession {
  uid: string;
  isDemo: boolean;
  rememberMe: boolean;
  authProvider?: 'local' | 'google';
}

export function loadActiveSession(): ActiveSession | null {
  try {
    const fromSession = sessionStorage.getItem(SESSION_KEY);
    if (fromSession) return JSON.parse(fromSession) as ActiveSession;
    const fromLocal = localStorage.getItem(SESSION_KEY);
    return fromLocal ? (JSON.parse(fromLocal) as ActiveSession) : null;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: ActiveSession | null): void {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    return;
  }
  if (session.rememberMe) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    sessionStorage.removeItem(SESSION_KEY);
  } else {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    localStorage.removeItem(SESSION_KEY);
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

export function loadContactSubmissions(): ContactSubmission[] {
  try {
    const raw = localStorage.getItem(CONTACT_SUBMISSIONS_KEY);
    return raw ? (JSON.parse(raw) as ContactSubmission[]) : [];
  } catch {
    return [];
  }
}

export function saveContactSubmission(entry: ContactSubmission): void {
  const existing = loadContactSubmissions();
  localStorage.setItem(CONTACT_SUBMISSIONS_KEY, JSON.stringify([entry, ...existing].slice(0, 25)));
}
