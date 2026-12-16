import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  get as rtdbGet,
  onValue as rtdbOnValue,
  ref as rtdbRef,
  remove as rtdbRemove,
  set as rtdbSet,
  update as rtdbUpdate,
} from 'firebase/database';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadString,
} from 'firebase/storage';
import {
  activeFirebaseDatabaseMode,
  firebaseAuth,
  firebaseStorage,
  firestoreDb,
  realtimeDb,
} from './firebase';
import {
  createDefaultSettings,
  createEmptyWorkspace,
  type UserWorkspaceData,
} from './storageService';
import {
  classifyFirebaseDbError,
  FIRESTORE_MAX_INLINE_PRESCRIPTION_BYTES,
  normalizeWorkspaceRecords,
  recordMapToList,
  RTDB_MAX_INLINE_PRESCRIPTION_BYTES,
  sanitizePrescriptionForDb,
  stripUndefinedDeep,
} from '../utils/databaseHelpers';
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

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type ActiveDbBackend = 'firestore' | 'rtdb' | 'local';

export type DbSyncStatus =
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'permission-denied'
  | 'quota-exceeded'
  | 'offline'
  | 'error';

export interface DatabaseSyncState {
  backend: ActiveDbBackend;
  status: DbSyncStatus;
  lastSyncedAt?: string;
  errorMessage?: string;
}

type SyncListener = (state: DatabaseSyncState) => void;

const syncListeners = new Set<SyncListener>();

let syncState: DatabaseSyncState = {
  backend: activeFirebaseDatabaseMode,
  status: 'idle',
};

let connectionTested = false;

function notifySyncState(patch: Partial<DatabaseSyncState>): void {
  syncState = { ...syncState, ...patch };
  for (const listener of syncListeners) {
    listener(syncState);
  }
}

export function getDatabaseSyncState(): DatabaseSyncState {
  return syncState;
}

export function subscribeDbSyncState(listener: SyncListener): () => void {
  syncListeners.add(listener);
  listener(syncState);
  return () => {
    syncListeners.delete(listener);
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): FirestoreErrorInfo {
  const currentUser = firebaseAuth?.currentUser;
  return {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function recordDbFailure(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): 'switched-to-rtdb' | 'handled' {
  const kind = classifyFirebaseDbError(error);
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);

  if (kind === 'firestore-uninitialized' && realtimeDb && syncState.backend === 'firestore') {
    notifySyncState({
      backend: 'rtdb',
      status: 'syncing',
      errorMessage: undefined,
    });
    return 'switched-to-rtdb';
  }

  if (kind === 'permission-denied') {
    const label = syncState.backend === 'rtdb' ? 'Realtime Database' : 'Firestore';
    console.error(`${label} Error: `, JSON.stringify(errInfo));
    notifySyncState({
      status: 'permission-denied',
      errorMessage:
        syncState.backend === 'rtdb'
          ? 'Firebase Realtime Database denied access (permission_denied). Publish database.rules.json in Firebase Console -> Realtime Database -> Rules.'
          : 'Database access denied by security rules. Deploy firestore.rules (or database.rules.json) in Firebase Console.',
    });
    return 'handled';
  }

  if (kind === 'quota-exceeded') {
    console.error('Database Error: ', JSON.stringify(errInfo));
    notifySyncState({
      status: 'quota-exceeded',
      errorMessage: 'Firebase database daily quota exceeded. Changes remain cached locally.',
    });
    return 'handled';
  }

  if (kind === 'offline') {
    notifySyncState({
      status: 'offline',
      errorMessage: 'Offline — changes cached locally and will sync when online.',
    });
    return 'handled';
  }

  console.error('Database Error: ', JSON.stringify(errInfo));
  notifySyncState({
    status: 'error',
    errorMessage: errInfo.error,
  });
  return 'handled';
}

function markSynced(): void {
  notifySyncState({
    status: 'synced',
    lastSyncedAt: new Date().toISOString(),
    errorMessage: undefined,
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested || syncState.backend !== 'firestore' || !firestoreDb) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
  } catch (error) {
    const kind = classifyFirebaseDbError(error);
    if (kind === 'firestore-uninitialized' && realtimeDb) {
      notifySyncState({ backend: 'rtdb', status: 'idle', errorMessage: undefined });
      return;
    }
    if (kind === 'offline') {
      console.error('Please check your Firebase configuration or internet connection.');
      notifySyncState({ status: 'offline' });
    }
  }
}

// ---------- Profile ----------

export async function loadCloudUserProfile(uid: string): Promise<UserProfile | null> {
  if (!uid) return null;
  await testFirestoreConnection();

  if (syncState.backend === 'firestore' && firestoreDb) {
    const path = `users/${uid}`;
    try {
      const snap = await getDoc(doc(firestoreDb, 'users', uid));
      markSynced();
      return snap.exists() ? (snap.data() as UserProfile) : null;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.GET, path);
      if (res !== 'switched-to-rtdb') return null;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const snap = await rtdbGet(rtdbRef(realtimeDb, `users/${uid}/profile`));
      markSynced();
      return snap.exists() ? (snap.val() as UserProfile) : null;
    } catch (error) {
      recordDbFailure(error, OperationType.GET, `users/${uid}/profile`);
      return null;
    }
  }

  return null;
}

export async function saveCloudUserProfile(profile: UserProfile): Promise<boolean> {
  const uid = profile.uid;
  if (!uid) return false;

  const cleanProfile = stripUndefinedDeep({
    ...profile,
    uid,
    fullName: profile.fullName?.trim() || 'MediCare User',
    email: profile.email?.trim() || '',
  });
  if (cleanProfile.profileImage && cleanProfile.profileImage.length > 240_000) {
    delete cleanProfile.profileImage;
  }

  if (syncState.backend === 'firestore' && firestoreDb) {
    const path = `users/${uid}`;
    try {
      await setDoc(doc(firestoreDb, 'users', uid), cleanProfile, { merge: true });
      markSynced();
      return true;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return false;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      await rtdbSet(rtdbRef(realtimeDb, `users/${uid}/profile`), cleanProfile);
      markSynced();
      return true;
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/profile`);
      return false;
    }
  }

  return false;
}

// ---------- Workspace Load & Live Sync ----------

interface LoadWorkspaceResult {
  workspace: UserWorkspaceData;
  existsInCloud: boolean;
}

function buildWorkspaceFromRtdbSnapshot(uid: string, raw: Record<string, unknown> | null): LoadWorkspaceResult {
  if (!raw || typeof raw !== 'object') {
    return { workspace: createEmptyWorkspace(uid), existsInCloud: false };
  }

  const medicines = recordMapToList<Medicine>(raw.medicines as Record<string, Medicine> | undefined);
  const doses = recordMapToList<DoseRecord>(raw.doses as Record<string, DoseRecord> | undefined);
  const prescriptions = recordMapToList<Prescription>(
    raw.prescriptions as Record<string, Prescription> | undefined,
  );
  const healthRecords = recordMapToList<HealthRecord>(
    raw.healthRecords as Record<string, HealthRecord> | undefined,
  );
  const emergencyContacts = recordMapToList<EmergencyContact>(
    raw.emergencyContacts as Record<string, EmergencyContact> | undefined,
  );
  const caregivers = recordMapToList<CaregiverAccess>(
    raw.caregivers as Record<string, CaregiverAccess> | undefined,
  );
  const caregiverAudit = recordMapToList<CaregiverAuditEntry>(
    raw.caregiverAudit as Record<string, CaregiverAuditEntry> | undefined,
  );
  const notifications = recordMapToList<AppNotification>(
    raw.notifications as Record<string, AppNotification> | undefined,
  );
  const settings = (raw.settings as UserSettings | undefined) || createDefaultSettings(uid);

  const hasCloudContent =
    Boolean(raw.settings) ||
    medicines.length > 0 ||
    doses.length > 0 ||
    prescriptions.length > 0 ||
    healthRecords.length > 0 ||
    emergencyContacts.length > 0 ||
    caregivers.length > 0 ||
    caregiverAudit.length > 0 ||
    notifications.length > 0;

  return {
    existsInCloud: hasCloudContent,
    workspace: normalizeWorkspaceRecords(uid, {
      medicines,
      doses,
      prescriptions,
      healthRecords,
      emergencyContacts,
      caregivers,
      caregiverAudit,
      notifications,
      settings,
    }),
  };
}

export async function loadCloudWorkspace(uid: string): Promise<LoadWorkspaceResult> {
  if (!uid) {
    return { workspace: createEmptyWorkspace('guest'), existsInCloud: false };
  }

  await testFirestoreConnection();
  notifySyncState({ status: 'syncing' });

  if (syncState.backend === 'firestore' && firestoreDb) {
    const basePath = `users/${uid}`;
    try {
      const [
        settingsSnap,
        medsSnap,
        dosesSnap,
        rxSnap,
        hrSnap,
        ecSnap,
        cgSnap,
        auditSnap,
        notifSnap,
      ] = await Promise.all([
        getDoc(doc(firestoreDb, 'users', uid, 'settings', 'preferences')),
        getDocs(query(collection(firestoreDb, 'users', uid, 'medicines'), limit(100))),
        getDocs(
          query(
            collection(firestoreDb, 'users', uid, 'doses'),
            orderBy('scheduledAt', 'desc'),
            limit(250),
          ),
        ),
        getDocs(query(collection(firestoreDb, 'users', uid, 'prescriptions'), limit(100))),
        getDocs(query(collection(firestoreDb, 'users', uid, 'healthRecords'), limit(200))),
        getDocs(query(collection(firestoreDb, 'users', uid, 'emergencyContacts'), limit(50))),
        getDocs(query(collection(firestoreDb, 'users', uid, 'caregivers'), limit(50))),
        getDocs(query(collection(firestoreDb, 'users', uid, 'caregiverAudit'), limit(50))),
        getDocs(
          query(
            collection(firestoreDb, 'users', uid, 'notifications'),
            orderBy('createdAt', 'desc'),
            limit(60),
          ),
        ),
      ]);

      const settings = settingsSnap.exists()
        ? (settingsSnap.data() as UserSettings)
        : createDefaultSettings(uid);

      const medicines = medsSnap.docs.map((d) => d.data() as Medicine);
      const doses = dosesSnap.docs.map((d) => d.data() as DoseRecord);
      const prescriptions = rxSnap.docs.map((d) => d.data() as Prescription);
      const healthRecords = hrSnap.docs.map((d) => d.data() as HealthRecord);
      const emergencyContacts = ecSnap.docs.map((d) => d.data() as EmergencyContact);
      const caregivers = cgSnap.docs.map((d) => d.data() as CaregiverAccess);
      const caregiverAudit = auditSnap.docs.map((d) => d.data() as CaregiverAuditEntry);
      const notifications = notifSnap.docs.map((d) => d.data() as AppNotification);

      const existsInCloud =
        settingsSnap.exists() ||
        medicines.length > 0 ||
        doses.length > 0 ||
        prescriptions.length > 0 ||
        healthRecords.length > 0 ||
        emergencyContacts.length > 0 ||
        caregivers.length > 0 ||
        notifications.length > 0;

      markSynced();
      return {
        existsInCloud,
        workspace: normalizeWorkspaceRecords(uid, {
          medicines,
          doses,
          prescriptions,
          healthRecords,
          emergencyContacts,
          caregivers,
          caregiverAudit,
          notifications,
          settings,
        }),
      };
    } catch (error) {
      const res = recordDbFailure(error, OperationType.LIST, basePath);
      if (res !== 'switched-to-rtdb') {
        return { workspace: createEmptyWorkspace(uid), existsInCloud: false };
      }
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const snap = await rtdbGet(rtdbRef(realtimeDb, `users/${uid}`));
      markSynced();
      return buildWorkspaceFromRtdbSnapshot(
        uid,
        snap.exists() ? (snap.val() as Record<string, unknown>) : null,
      );
    } catch (error) {
      recordDbFailure(error, OperationType.GET, `users/${uid}`);
      return { workspace: createEmptyWorkspace(uid), existsInCloud: false };
    }
  }

  return { workspace: createEmptyWorkspace(uid), existsInCloud: false };
}

export function subscribeCloudWorkspace(
  uid: string,
  onPatch: (patch: Partial<UserWorkspaceData>) => void,
): Unsubscribe {
  if (!uid) return () => {};

  if (syncState.backend === 'firestore' && firestoreDb) {
    const db = firestoreDb;
    const unsubs: Unsubscribe[] = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid, 'settings', 'preferences'),
        (snap) => {
          if (snap.exists()) {
            onPatch({ settings: { ...(snap.data() as UserSettings), userId: uid } });
            markSynced();
          }
        },
        (err) => {
          recordDbFailure(err, OperationType.GET, `users/${uid}/settings/preferences`);
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'medicines'), limit(100)),
        (snap) => {
          onPatch({ medicines: snap.docs.map((d) => d.data() as Medicine) });
          markSynced();
        },
        (err) => {
          recordDbFailure(err, OperationType.LIST, `users/${uid}/medicines`);
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'users', uid, 'doses'),
          orderBy('scheduledAt', 'desc'),
          limit(250),
        ),
        (snap) => {
          onPatch({ doses: snap.docs.map((d) => d.data() as DoseRecord) });
          markSynced();
        },
        (err) => {
          recordDbFailure(err, OperationType.LIST, `users/${uid}/doses`);
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'prescriptions'), limit(100)),
        (snap) => {
          onPatch({ prescriptions: snap.docs.map((d) => d.data() as Prescription) });
        },
        (err) => {
          recordDbFailure(err, OperationType.LIST, `users/${uid}/prescriptions`);
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'healthRecords'), limit(200)),
        (snap) => {
          onPatch({ healthRecords: snap.docs.map((d) => d.data() as HealthRecord) });
        },
        (err) => {
          recordDbFailure(err, OperationType.LIST, `users/${uid}/healthRecords`);
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'emergencyContacts'), limit(50)),
        (snap) => {
          onPatch({ emergencyContacts: snap.docs.map((d) => d.data() as EmergencyContact) });
        },
        (err) => {
          recordDbFailure(err, OperationType.LIST, `users/${uid}/emergencyContacts`);
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'caregivers'), limit(50)),
        (snap) => {
          onPatch({ caregivers: snap.docs.map((d) => d.data() as CaregiverAccess) });
        },
        (err) => {
          recordDbFailure(err, OperationType.LIST, `users/${uid}/caregivers`);
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'caregiverAudit'), limit(50)),
        (snap) => {
          onPatch({ caregiverAudit: snap.docs.map((d) => d.data() as CaregiverAuditEntry) });
        },
        (err) => {
          recordDbFailure(err, OperationType.LIST, `users/${uid}/caregiverAudit`);
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'users', uid, 'notifications'),
          orderBy('createdAt', 'desc'),
          limit(60),
        ),
        (snap) => {
          onPatch({ notifications: snap.docs.map((d) => d.data() as AppNotification) });
        },
        (err) => {
          recordDbFailure(err, OperationType.LIST, `users/${uid}/notifications`);
        },
      ),
    );

    return () => {
      for (const unsub of unsubs) {
        unsub();
      }
    };
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    return rtdbOnValue(
      rtdbRef(realtimeDb, `users/${uid}`),
      (snap) => {
        if (!snap.exists()) return;
        const parsed = buildWorkspaceFromRtdbSnapshot(
          uid,
          snap.val() as Record<string, unknown>,
        );
        if (parsed.existsInCloud) {
          onPatch(parsed.workspace);
          markSynced();
        }
      },
      (err) => {
        recordDbFailure(err, OperationType.LIST, `users/${uid}`);
      },
    );
  }

  return () => {};
}

// ---------- Bulk & Targeted Mutations ----------

export async function syncEntireWorkspaceToDb(
  uid: string,
  workspace: UserWorkspaceData,
): Promise<boolean> {
  if (!uid) return false;
  const normalized = normalizeWorkspaceRecords(uid, workspace);

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {
        settings: stripUndefinedDeep({ ...normalized.settings, userId: uid }),
      };
      for (const med of normalized.medicines) {
        updates[`medicines/${med.medicineId}`] = stripUndefinedDeep(med);
      }
      for (const dose of normalized.doses) {
        updates[`doses/${dose.doseRecordId}`] = stripUndefinedDeep(dose);
      }
      for (const rx of normalized.prescriptions) {
        updates[`prescriptions/${rx.prescriptionId}`] = sanitizePrescriptionForDb(
          rx,
          RTDB_MAX_INLINE_PRESCRIPTION_BYTES,
        );
      }
      for (const hr of normalized.healthRecords) {
        updates[`healthRecords/${hr.recordId}`] = stripUndefinedDeep(hr);
      }
      for (const ec of normalized.emergencyContacts) {
        updates[`emergencyContacts/${ec.contactId}`] = stripUndefinedDeep(ec);
      }
      for (const cg of normalized.caregivers) {
        updates[`caregivers/${cg.caregiverId}`] = stripUndefinedDeep(cg);
      }
      for (const aud of normalized.caregiverAudit) {
        updates[`caregiverAudit/${aud.auditId}`] = stripUndefinedDeep(aud);
      }
      for (const n of normalized.notifications) {
        updates[`notifications/${n.notificationId}`] = stripUndefinedDeep(n);
      }

      await rtdbUpdate(rtdbRef(realtimeDb, `users/${uid}`), updates);
      markSynced();
      return true;
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}`);
      return false;
    }
  }

  // Firestore fallback
  await syncSettingsToDb(uid, normalized.settings);
  for (const med of normalized.medicines) {
    await upsertSubcollectionDoc(uid, 'medicines', med.medicineId, med);
  }
  await syncDosesAndNotificationsToDb(uid, normalized.doses, normalized.notifications);
  for (const rx of normalized.prescriptions) {
    await upsertSubcollectionDoc(
      uid,
      'prescriptions',
      rx.prescriptionId,
      sanitizePrescriptionForDb(rx, FIRESTORE_MAX_INLINE_PRESCRIPTION_BYTES),
    );
  }
  for (const hr of normalized.healthRecords) {
    await upsertSubcollectionDoc(uid, 'healthRecords', hr.recordId, hr);
  }
  await syncEmergencyContactsToDb(uid, normalized.emergencyContacts);
  for (const cg of normalized.caregivers) {
    await syncCaregiverAndAuditToDb(uid, cg);
  }
  for (const aud of normalized.caregiverAudit) {
    await upsertSubcollectionDoc(uid, 'caregiverAudit', aud.auditId, aud);
  }
  return getDatabaseSyncState().status === 'synced';
}

export async function syncSettingsToDb(uid: string, settings: UserSettings): Promise<boolean> {
  if (!uid) return false;
  const clean = stripUndefinedDeep({ ...settings, userId: uid });

  if (syncState.backend === 'firestore' && firestoreDb) {
    const path = `users/${uid}/settings/preferences`;
    try {
      await setDoc(doc(firestoreDb, 'users', uid, 'settings', 'preferences'), clean);
      markSynced();
      return true;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return false;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      await rtdbSet(rtdbRef(realtimeDb, `users/${uid}/settings`), clean);
      markSynced();
      return true;
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/settings`);
      return false;
    }
  }

  return false;
}

export async function syncMedicineAndDosesToDb(
  uid: string,
  medicine: Medicine,
  upsertDoses: DoseRecord[],
  deleteDoseIds: string[] = [],
): Promise<boolean> {
  if (!uid) return false;
  const cleanMed = stripUndefinedDeep(medicine);

  if (syncState.backend === 'firestore' && firestoreDb) {
    const db = firestoreDb;
    const path = `users/${uid}/medicines/${medicine.medicineId}`;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', uid, 'medicines', medicine.medicineId), cleanMed);
      for (const delId of deleteDoseIds) {
        batch.delete(doc(db, 'users', uid, 'doses', delId));
      }
      for (const dose of upsertDoses.slice(0, 200)) {
        batch.set(doc(db, 'users', uid, 'doses', dose.doseRecordId), stripUndefinedDeep(dose));
      }
      await batch.commit();
      markSynced();
      return true;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return false;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {
        [`medicines/${medicine.medicineId}`]: cleanMed,
      };
      for (const delId of deleteDoseIds) {
        updates[`doses/${delId}`] = null;
      }
      for (const dose of upsertDoses) {
        updates[`doses/${dose.doseRecordId}`] = stripUndefinedDeep(dose);
      }
      await rtdbUpdate(rtdbRef(realtimeDb, `users/${uid}`), updates);
      markSynced();
      return true;
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/medicines/${medicine.medicineId}`);
      return false;
    }
  }

  return false;
}

export async function deleteMedicineAndDosesFromDb(
  uid: string,
  medicineId: string,
  deleteDoseIds: string[],
): Promise<boolean> {
  if (!uid) return false;

  if (syncState.backend === 'firestore' && firestoreDb) {
    const db = firestoreDb;
    const path = `users/${uid}/medicines/${medicineId}`;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', uid, 'medicines', medicineId));
      for (const delId of deleteDoseIds.slice(0, 250)) {
        batch.delete(doc(db, 'users', uid, 'doses', delId));
      }
      await batch.commit();
      markSynced();
      return true;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.DELETE, path);
      if (res !== 'switched-to-rtdb') return false;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {
        [`medicines/${medicineId}`]: null,
      };
      for (const delId of deleteDoseIds) {
        updates[`doses/${delId}`] = null;
      }
      await rtdbUpdate(rtdbRef(realtimeDb, `users/${uid}`), updates);
      markSynced();
      return true;
    } catch (error) {
      recordDbFailure(error, OperationType.DELETE, `users/${uid}/medicines/${medicineId}`);
      return false;
    }
  }

  return false;
}

export async function syncDosesAndNotificationsToDb(
  uid: string,
  doses: DoseRecord[],
  notifications: AppNotification[] = [],
): Promise<boolean> {
  if (!uid || (doses.length === 0 && notifications.length === 0)) return true;

  if (syncState.backend === 'firestore' && firestoreDb) {
    const db = firestoreDb;
    const path = `users/${uid}/doses`;
    try {
      const batch = writeBatch(db);
      for (const d of doses.slice(0, 200)) {
        batch.set(doc(db, 'users', uid, 'doses', d.doseRecordId), stripUndefinedDeep(d));
      }
      for (const n of notifications.slice(0, 50)) {
        batch.set(doc(db, 'users', uid, 'notifications', n.notificationId), stripUndefinedDeep(n));
      }
      await batch.commit();
      markSynced();
      return true;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return false;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {};
      for (const d of doses) {
        updates[`doses/${d.doseRecordId}`] = stripUndefinedDeep(d);
      }
      for (const n of notifications) {
        updates[`notifications/${n.notificationId}`] = stripUndefinedDeep(n);
      }
      await rtdbUpdate(rtdbRef(realtimeDb, `users/${uid}`), updates);
      markSynced();
      return true;
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/doses`);
      return false;
    }
  }

  return false;
}

export async function syncDoseUpdateToDb(
  uid: string,
  dose: DoseRecord,
  updatedMedicine?: Medicine,
  newNotification?: AppNotification,
): Promise<boolean> {
  if (!uid) return false;
  const cleanDose = stripUndefinedDeep(dose);

  if (syncState.backend === 'firestore' && firestoreDb) {
    const db = firestoreDb;
    const path = `users/${uid}/doses/${dose.doseRecordId}`;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', uid, 'doses', dose.doseRecordId), cleanDose);
      if (updatedMedicine) {
        batch.set(
          doc(db, 'users', uid, 'medicines', updatedMedicine.medicineId),
          stripUndefinedDeep(updatedMedicine),
        );
      }
      if (newNotification) {
        batch.set(
          doc(db, 'users', uid, 'notifications', newNotification.notificationId),
          stripUndefinedDeep(newNotification),
        );
      }
      await batch.commit();
      markSynced();
      return true;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.UPDATE, path);
      if (res !== 'switched-to-rtdb') return false;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {
        [`doses/${dose.doseRecordId}`]: cleanDose,
      };
      if (updatedMedicine) {
        updates[`medicines/${updatedMedicine.medicineId}`] =
          stripUndefinedDeep(updatedMedicine);
      }
      if (newNotification) {
        updates[`notifications/${newNotification.notificationId}`] =
          stripUndefinedDeep(newNotification);
      }
      await rtdbUpdate(rtdbRef(realtimeDb, `users/${uid}`), updates);
      markSynced();
      return true;
    } catch (error) {
      recordDbFailure(error, OperationType.UPDATE, `users/${uid}/doses/${dose.doseRecordId}`);
      return false;
    }
  }

  return false;
}

export async function uploadAndSavePrescriptionToDb(
  uid: string,
  rx: Prescription,
): Promise<Prescription> {
  if (!uid) return rx;
  let enriched: Prescription = { ...rx };

  // 1. Persist immediately to RTDB/Firestore first so unconfigured or slow Firebase Storage never blocks saving.
  const initialMaxBytes =
    syncState.backend === 'rtdb'
      ? RTDB_MAX_INLINE_PRESCRIPTION_BYTES
      : FIRESTORE_MAX_INLINE_PRESCRIPTION_BYTES;
  const initialPayload = sanitizePrescriptionForDb(enriched, initialMaxBytes);

  if (syncState.backend === 'firestore' && firestoreDb) {
    const path = `users/${uid}/prescriptions/${rx.prescriptionId}`;
    try {
      await setDoc(doc(firestoreDb, 'users', uid, 'prescriptions', rx.prescriptionId), initialPayload);
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.CREATE, path);
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const rtdbPayload = sanitizePrescriptionForDb(enriched, RTDB_MAX_INLINE_PRESCRIPTION_BYTES);
      await rtdbSet(
        rtdbRef(realtimeDb, `users/${uid}/prescriptions/${rx.prescriptionId}`),
        rtdbPayload,
      );
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.CREATE, `users/${uid}/prescriptions/${rx.prescriptionId}`);
      return enriched;
    }
  }

  // 2. Best-effort background upload to Firebase Storage (if configured) to offload binary bytes.
  if (firebaseStorage && rx.fileDataUrl) {
    try {
      const safeName = rx.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `users/${uid}/prescriptions/${rx.prescriptionId}/${safeName}`;
      const fileRef = storageRef(firebaseStorage, path);
      await withTimeout(uploadString(fileRef, rx.fileDataUrl, 'data_url'), 5000, 'Storage upload');
      const downloadUrl = await withTimeout(getDownloadURL(fileRef), 4000, 'Storage URL fetch');
      enriched = {
        ...enriched,
        storagePath: path,
        fileUrl: downloadUrl,
      };
      const storageLinkedPayload = sanitizePrescriptionForDb(enriched, initialMaxBytes);
      if (syncState.backend === 'firestore' && firestoreDb) {
        await setDoc(
          doc(firestoreDb, 'users', uid, 'prescriptions', rx.prescriptionId),
          storageLinkedPayload,
          { merge: true },
        );
      } else if (syncState.backend === 'rtdb' && realtimeDb) {
        await rtdbSet(
          rtdbRef(realtimeDb, `users/${uid}/prescriptions/${rx.prescriptionId}`),
          sanitizePrescriptionForDb(enriched, RTDB_MAX_INLINE_PRESCRIPTION_BYTES),
        );
      }
      markSynced();
    } catch (err) {
      console.warn('Firebase Storage prescription upload skipped, kept inline in database:', err);
    }
  }

  return enriched;
}

export async function deletePrescriptionFromDb(uid: string, rx: Prescription): Promise<void> {
  if (!uid) return;
  if (firebaseStorage && rx.storagePath) {
    try {
      await withTimeout(
        deleteObject(storageRef(firebaseStorage, rx.storagePath)),
        4000,
        'Storage delete',
      );
    } catch {
      // ignore missing storage object
    }
  }
  await deleteSubcollectionDoc(uid, 'prescriptions', rx.prescriptionId);
}

export async function upsertSubcollectionDoc<T extends object>(
  uid: string,
  subcollection:
    | 'medicines'
    | 'prescriptions'
    | 'healthRecords'
    | 'emergencyContacts'
    | 'caregivers'
    | 'caregiverAudit'
    | 'notifications',
  docId: string,
  data: T,
): Promise<boolean> {
  if (!uid || !docId) return false;
  const clean = stripUndefinedDeep(data);

  if (syncState.backend === 'firestore' && firestoreDb) {
    const path = `users/${uid}/${subcollection}/${docId}`;
    try {
      await setDoc(doc(firestoreDb, 'users', uid, subcollection, docId), clean, { merge: true });
      markSynced();
      return true;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return false;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      await rtdbSet(rtdbRef(realtimeDb, `users/${uid}/${subcollection}/${docId}`), clean);
      markSynced();
      return true;
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/${subcollection}/${docId}`);
      return false;
    }
  }

  return false;
}

export async function deleteSubcollectionDoc(
  uid: string,
  subcollection:
    | 'medicines'
    | 'doses'
    | 'prescriptions'
    | 'healthRecords'
    | 'emergencyContacts'
    | 'caregivers'
    | 'caregiverAudit'
    | 'notifications',
  docId: string,
): Promise<boolean> {
  if (!uid || !docId) return false;

  if (syncState.backend === 'firestore' && firestoreDb) {
    const path = `users/${uid}/${subcollection}/${docId}`;
    try {
      await deleteDoc(doc(firestoreDb, 'users', uid, subcollection, docId));
      markSynced();
      return true;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.DELETE, path);
      if (res !== 'switched-to-rtdb') return false;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      await rtdbRemove(rtdbRef(realtimeDb, `users/${uid}/${subcollection}/${docId}`));
      markSynced();
      return true;
    } catch (error) {
      recordDbFailure(error, OperationType.DELETE, `users/${uid}/${subcollection}/${docId}`);
      return false;
    }
  }

  return false;
}

export async function syncEmergencyContactsToDb(
  uid: string,
  contacts: EmergencyContact[],
): Promise<boolean> {
  if (!uid || contacts.length === 0) return true;

  if (syncState.backend === 'firestore' && firestoreDb) {
    const db = firestoreDb;
    const path = `users/${uid}/emergencyContacts`;
    try {
      const batch = writeBatch(db);
      for (const c of contacts) {
        batch.set(doc(db, 'users', uid, 'emergencyContacts', c.contactId), stripUndefinedDeep(c));
      }
      await batch.commit();
      markSynced();
      return true;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return false;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {};
      for (const c of contacts) {
        updates[`emergencyContacts/${c.contactId}`] = stripUndefinedDeep(c);
      }
      await rtdbUpdate(rtdbRef(realtimeDb, `users/${uid}`), updates);
      markSynced();
      return true;
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/emergencyContacts`);
      return false;
    }
  }

  return false;
}

export async function syncCaregiverAndAuditToDb(
  uid: string,
  caregiver: CaregiverAccess,
  auditEntry?: CaregiverAuditEntry,
): Promise<boolean> {
  if (!uid) return false;

  if (syncState.backend === 'firestore' && firestoreDb) {
    const db = firestoreDb;
    const path = `users/${uid}/caregivers/${caregiver.caregiverId}`;
    try {
      const batch = writeBatch(db);
      batch.set(
        doc(db, 'users', uid, 'caregivers', caregiver.caregiverId),
        stripUndefinedDeep(caregiver),
      );
      if (auditEntry) {
        batch.set(
          doc(db, 'users', uid, 'caregiverAudit', auditEntry.auditId),
          stripUndefinedDeep(auditEntry),
        );
      }
      await batch.commit();
      markSynced();
      return true;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return false;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {
        [`caregivers/${caregiver.caregiverId}`]: stripUndefinedDeep(caregiver),
      };
      if (auditEntry) {
        updates[`caregiverAudit/${auditEntry.auditId}`] =
          stripUndefinedDeep(auditEntry);
      }
      await rtdbUpdate(rtdbRef(realtimeDb, `users/${uid}`), updates);
      markSynced();
      return true;
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/caregivers/${caregiver.caregiverId}`);
      return false;
    }
  }

  return false;
}

export async function markNotificationsReadInDb(
  uid: string,
  notificationIds: string[],
): Promise<boolean> {
  if (!uid || notificationIds.length === 0) return true;

  if (syncState.backend === 'firestore' && firestoreDb) {
    const db = firestoreDb;
    const path = `users/${uid}/notifications`;
    try {
      if (notificationIds.length === 1) {
        await updateDoc(doc(db, 'users', uid, 'notifications', notificationIds[0]), { read: true });
      } else {
        const batch = writeBatch(db);
        for (const id of notificationIds.slice(0, 100)) {
          batch.update(doc(db, 'users', uid, 'notifications', id), { read: true });
        }
        await batch.commit();
      }
      markSynced();
      return true;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.UPDATE, path);
      if (res !== 'switched-to-rtdb') return false;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {};
      for (const id of notificationIds) {
        updates[`notifications/${id}/read`] = true;
      }
      await rtdbUpdate(rtdbRef(realtimeDb, `users/${uid}`), updates);
      markSynced();
      return true;
    } catch (error) {
      recordDbFailure(error, OperationType.UPDATE, `users/${uid}/notifications`);
      return false;
    }
  }

  return false;
}

export async function deleteAllUserDatabaseData(uid: string): Promise<void> {
  if (!uid) return;

  if (syncState.backend === 'firestore' && firestoreDb) {
    const db = firestoreDb;
    const subcollections = [
      'medicines',
      'doses',
      'prescriptions',
      'healthRecords',
      'emergencyContacts',
      'caregivers',
      'caregiverAudit',
      'notifications',
    ] as const;

    try {
      for (const sub of subcollections) {
        const snap = await getDocs(query(collection(db, 'users', uid, sub), limit(300)));
        if (!snap.empty) {
          const batch = writeBatch(db);
          snap.docs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }
      await deleteDoc(doc(db, 'users', uid, 'settings', 'preferences')).catch(() => {});
      await deleteDoc(doc(db, 'users', uid)).catch(() => {});
      return;
    } catch (error) {
      recordDbFailure(error, OperationType.DELETE, `users/${uid}`);
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      await rtdbRemove(rtdbRef(realtimeDb, `users/${uid}`));
    } catch (error) {
      recordDbFailure(error, OperationType.DELETE, `users/${uid}`);
    }
  }
}
