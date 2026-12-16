import type { Prescription } from '../types';
import type { UserWorkspaceData } from '../services/storageService';

export type FirebaseDbErrorKind =
  | 'permission-denied'
  | 'firestore-uninitialized'
  | 'offline'
  | 'quota-exceeded'
  | 'other';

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
  maxInlineBytes = 350_000,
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
    msg.includes('failed to get document because the client is offline')
  ) {
    return 'offline';
  }

  return 'other';
}

export function recordMapToList<T>(value: Record<string, T> | null | undefined): T[] {
  if (!value || typeof value !== 'object') return [];
  return Object.values(value).filter((item): item is T => Boolean(item && typeof item === 'object'));
}

export function workspaceHasAnyData(workspace: UserWorkspaceData | null | undefined): boolean {
  if (!workspace) return false;
  return (
    workspace.medicines.length > 0 ||
    workspace.doses.length > 0 ||
    workspace.prescriptions.length > 0 ||
    workspace.healthRecords.length > 0 ||
    workspace.emergencyContacts.length > 0 ||
    workspace.caregivers.length > 0 ||
    workspace.caregiverAudit.length > 0 ||
    workspace.notifications.length > 0
  );
}

export function mergeCloudAndLocalWorkspace(
  cloud: UserWorkspaceData,
  local: UserWorkspaceData | null,
  cloudExists: boolean,
): UserWorkspaceData {
  if (cloudExists) {
    // Preserve local inline prescription preview if cloud doc holds Storage link/stripped preview
    const localRxById = new Map((local?.prescriptions || []).map((p) => [p.prescriptionId, p]));
    const prescriptions = cloud.prescriptions.map((p) => {
      if (p.fileUrl || p.fileDataUrl) return p;
      const localMatch = localRxById.get(p.prescriptionId);
      return localMatch?.fileDataUrl ? { ...p, fileDataUrl: localMatch.fileDataUrl } : p;
    });
    return {
      ...cloud,
      prescriptions,
    };
  }

  return local || cloud;
}
