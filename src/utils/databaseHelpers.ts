import type {
  CaregiverAccess,
  Medicine,
  Prescription,
  UserSettings,
} from '../types';
import {
  createDefaultSettings,
  type UserWorkspaceData,
} from '../services/storageService';

export type FirebaseDbErrorKind =
  | 'permission-denied'
  | 'firestore-uninitialized'
  | 'offline'
  | 'quota-exceeded'
  | 'other';

export const RTDB_MAX_INLINE_PRESCRIPTION_BYTES = 4_500_000;
export const FIRESTORE_MAX_INLINE_PRESCRIPTION_BYTES = 350_000;

export function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) {
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out as T;
  }
  return value;
}

export function sanitizePrescriptionForDb(
  rx: Prescription,
  maxInlineBytes = FIRESTORE_MAX_INLINE_PRESCRIPTION_BYTES,
): Prescription {
  const cleaned = { ...rx };
  if (cleaned.fileUrl) {
    delete cleaned.fileDataUrl;
    return stripUndefinedDeep(cleaned);
  }
  if (cleaned.fileDataUrl && cleaned.fileDataUrl.length > maxInlineBytes) {
    delete cleaned.fileDataUrl;
  }
  return stripUndefinedDeep(cleaned);
}

export function classifyFirebaseDbError(error: unknown): FirebaseDbErrorKind {
  const errObj =
    typeof error === 'object' && error !== null
      ? (error as { code?: unknown; message?: unknown })
      : null;
  const code = typeof errObj?.code === 'string' ? errObj.code.toLowerCase() : '';
  const msg =
    typeof errObj?.message === 'string'
      ? errObj.message.toLowerCase()
      : typeof error === 'string'
        ? error.toLowerCase()
        : '';

  if (
    code.includes('permission-denied') ||
    code.includes('permission_denied') ||
    msg.includes('permission_denied') ||
    msg.includes('permission denied') ||
    msg.includes('missing or insufficient permissions')
  ) {
    return 'permission-denied';
  }

  if (
    code === 'not-found' ||
    code === 'failed-precondition' ||
    code === 'unimplemented' ||
    msg.includes('database (default) does not exist') ||
    msg.includes('cloud firestore api has not been used') ||
    msg.includes('has not been initialized') ||
    msg.includes('firestore is not available')
  ) {
    return 'firestore-uninitialized';
  }

  if (code === 'resource-exhausted' || msg.includes('quota exceeded')) {
    return 'quota-exceeded';
  }

  if (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('network error') ||
    msg.includes('disconnected') ||
    msg.includes('failed to get document because the client is offline')
  ) {
    return 'offline';
  }

  return 'other';
}

export function recordMapToList<T>(value: Record<string, T> | T[] | null | undefined): T[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.filter((item): item is T => Boolean(item && typeof item === 'object'));
  }
  if (typeof value !== 'object') return [];
  return Object.values(value).filter((item): item is T => Boolean(item && typeof item === 'object'));
}

export function toStringArray(value: unknown, fallback: string[] = []): string[] {
  if (Array.isArray(value)) {
    const cleaned = value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
    return cleaned.length > 0 ? cleaned : fallback;
  }
  if (value && typeof value === 'object') {
    const cleaned = Object.values(value as Record<string, unknown>).filter(
      (v): v is string => typeof v === 'string' && v.trim().length > 0,
    );
    return cleaned.length > 0 ? cleaned : fallback;
  }
  return fallback;
}

export function toNumberArray(value: unknown): number[] | undefined {
  const raw = Array.isArray(value)
    ? value
    : value && typeof value === 'object'
      ? Object.values(value as Record<string, unknown>)
      : null;
  if (!raw) return undefined;
  const nums = raw.map((n) => Number(n)).filter((n) => Number.isFinite(n));
  return nums.length > 0 ? nums : undefined;
}

export function normalizeMedicineRecord(raw: Medicine, fallbackUid?: string): Medicine {
  const reminderTimes = toStringArray(raw.reminderTimes, ['08:00']);
  const freqCfg = raw.frequencyConfig && typeof raw.frequencyConfig === 'object'
    ? raw.frequencyConfig
    : {};
  const intervalHours =
    typeof freqCfg.intervalHours === 'number' && Number.isFinite(freqCfg.intervalHours)
      ? freqCfg.intervalHours
      : undefined;
  const weekdays = toNumberArray(freqCfg.weekdays);

  return {
    ...raw,
    userId: raw.userId || fallbackUid || '',
    category: raw.category || 'General Care',
    foodTiming: raw.foodTiming || 'as_directed',
    frequencyType: raw.frequencyType || 'once_daily',
    frequencyConfig: {
      ...(intervalHours !== undefined ? { intervalHours } : {}),
      ...(weekdays ? { weekdays } : {}),
      dosesPerDay:
        typeof freqCfg.dosesPerDay === 'number' && Number.isFinite(freqCfg.dosesPerDay)
          ? freqCfg.dosesPerDay
          : reminderTimes.length,
    },
    reminderTimes,
    status: raw.status || 'active',
  };
}

export function normalizeCaregiverRecord(raw: CaregiverAccess, fallbackUid?: string): CaregiverAccess {
  const perms = (raw.permissions || {}) as Partial<CaregiverAccess['permissions']>;
  return {
    ...raw,
    userId: raw.userId || fallbackUid || '',
    status: raw.status || 'active',
    permissions: {
      viewSchedule: Boolean(perms.viewSchedule),
      viewDoseStatus: Boolean(perms.viewDoseStatus),
      receiveMissedAlerts: Boolean(perms.receiveMissedAlerts),
      viewAdherenceReports: Boolean(perms.viewAdherenceReports),
      includeMedicineNamesInAlerts: Boolean(perms.includeMedicineNamesInAlerts),
    },
  };
}

export function normalizeUserSettings(
  raw: Partial<UserSettings> | null | undefined,
  uid: string,
): UserSettings {
  const defaults = createDefaultSettings(uid);
  return {
    ...defaults,
    ...(raw || {}),
    userId: uid,
  };
}

function compareDesc(a: string | undefined, b: string | undefined): number {
  return (b || '').localeCompare(a || '');
}

export function normalizeWorkspaceRecords(
  uid: string,
  workspace: UserWorkspaceData,
): UserWorkspaceData {
  const medicines = [...(workspace.medicines || [])]
    .map((m) => normalizeMedicineRecord(m, uid))
    .sort((a, b) => compareDesc(a.createdAt, b.createdAt));

  const doses = [...(workspace.doses || [])].sort((a, b) =>
    compareDesc(a.scheduledAt, b.scheduledAt),
  );

  const prescriptions = [...(workspace.prescriptions || [])].sort((a, b) =>
    compareDesc(a.uploadedAt, b.uploadedAt),
  );

  const healthRecords = [...(workspace.healthRecords || [])].sort((a, b) =>
    compareDesc(a.measuredAt, b.measuredAt),
  );

  const emergencyContacts = [...(workspace.emergencyContacts || [])].sort((a, b) => {
    if (Boolean(a.isPrimary) !== Boolean(b.isPrimary)) {
      return a.isPrimary ? -1 : 1;
    }
    return compareDesc(a.createdAt, b.createdAt);
  });

  const caregivers = [...(workspace.caregivers || [])]
    .map((c) => normalizeCaregiverRecord(c, uid))
    .sort((a, b) => compareDesc(a.invitedAt, b.invitedAt));

  const caregiverAudit = [...(workspace.caregiverAudit || [])].sort((a, b) =>
    compareDesc(a.timestamp, b.timestamp),
  );

  const notifications = [...(workspace.notifications || [])].sort((a, b) =>
    compareDesc(a.createdAt, b.createdAt),
  );

  const settings = normalizeUserSettings(workspace.settings, uid);

  return {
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

export function workspaceHasAnyData(workspace: UserWorkspaceData | null | undefined): boolean {
  if (!workspace) return false;
  return (
    (workspace.medicines?.length || 0) > 0 ||
    (workspace.doses?.length || 0) > 0 ||
    (workspace.prescriptions?.length || 0) > 0 ||
    (workspace.healthRecords?.length || 0) > 0 ||
    (workspace.emergencyContacts?.length || 0) > 0 ||
    (workspace.caregivers?.length || 0) > 0 ||
    (workspace.caregiverAudit?.length || 0) > 0 ||
    (workspace.notifications?.length || 0) > 0
  );
}

export function mergeCloudAndLocalWorkspace(
  cloud: UserWorkspaceData,
  local: UserWorkspaceData | null,
  cloudExists: boolean,
): UserWorkspaceData {
  const uid = cloud.settings?.userId || local?.settings?.userId || 'guest';
  if (cloudExists) {
    // Preserve local inline prescription preview if cloud doc holds Storage link/stripped preview
    const localRxById = new Map((local?.prescriptions || []).map((p) => [p.prescriptionId, p]));
    const prescriptions = (cloud.prescriptions || []).map((p) => {
      if (p.fileUrl || p.fileDataUrl) return p;
      const localMatch = localRxById.get(p.prescriptionId);
      return localMatch?.fileDataUrl ? { ...p, fileDataUrl: localMatch.fileDataUrl } : p;
    });
    return normalizeWorkspaceRecords(uid, {
      ...cloud,
      prescriptions,
    });
  }

  return normalizeWorkspaceRecords(uid, local || cloud);
}
