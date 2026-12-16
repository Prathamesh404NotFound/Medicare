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
  recordMapToList,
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
  backend: firestoreDb ? 'firestore' : realtimeDb ? 'rtdb' : 'local',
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
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    notifySyncState({
      status: 'permission-denied',
      errorMessage:
        'Database access denied by security rules. Deploy firestore.rules (or database.rules.json) in Firebase Console.',
    });
    return 'handled';
  }

  if (kind === 'quota-exceeded') {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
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

export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested || !firestoreDb) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
  } catch (error) {
    const kind = classifyFirebaseDbError(error);
    if (kind === 'firestore-uninitialized' && realtimeDb) {
      notifySyncState({ backend: 'rtdb', status: 'idle' });
      return;
    }
    if (kind === 'offline') {
      console.error('Please check your Firebase configuration or internet connection.');
      notifySyncState({ status: 'offline' });
    }
    // Note: permission-denied on test/connection confirms Firestore is online & enforcing rules.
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

export async function saveCloudUserProfile(profile: UserProfile): Promise<void> {
  const uid = profile.uid;
  if (!uid) return;

  const cleanProfile = stripUndefinedDeep({ ...profile });
  if (cleanProfile.profileImage && cleanProfile.profileImage.length > 240_000) {
    delete cleanProfile.profileImage;
  }

  if (syncState.backend === 'firestore' && firestoreDb) {
    const path = `users/${uid}`;
    try {
      await setDoc(doc(firestoreDb, 'users', uid), cleanProfile, { merge: true });
      markSynced();
      return;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      await rtdbSet(rtdbRef(realtimeDb, `users/${uid}/profile`), cleanProfile);
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/profile`);
    }
  }
}

// ---------- Workspace Load & Live Sync ----------

interface LoadWorkspaceResult {
  workspace: UserWorkspaceData;
  existsInCloud: boolean;
}

function buildWorkspaceFromRtdbSnapshot(uid: string, raw: Record<string, unknown> | null): LoadWorkspaceResult {
  if (!raw) {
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
    notifications.length > 0;

  return {
    existsInCloud: hasCloudContent,
    workspace: {
      medicines,
      doses,
      prescriptions,
      healthRecords,
      emergencyContacts,
      caregivers,
      caregiverAudit,
      notifications,
      settings,
    },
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
        workspace: {
          medicines,
          doses,
          prescriptions,
          healthRecords,
          emergencyContacts,
          caregivers,
          caregiverAudit,
          notifications,
          settings,
        },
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
            onPatch({ settings: snap.data() as UserSettings });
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

// ---------- Targeted Mutations ----------

export async function syncSettingsToDb(uid: string, settings: UserSettings): Promise<void> {
  if (!uid) return;
  const clean = stripUndefinedDeep(settings);

  if (syncState.backend === 'firestore' && firestoreDb) {
    const path = `users/${uid}/settings/preferences`;
    try {
      await setDoc(doc(firestoreDb, 'users', uid, 'settings', 'preferences'), clean);
      markSynced();
      return;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      await rtdbSet(rtdbRef(realtimeDb, `users/${uid}/settings`), clean);
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/settings`);
    }
  }
}

export async function syncMedicineAndDosesToDb(
  uid: string,
  medicine: Medicine,
  upsertDoses: DoseRecord[],
  deleteDoseIds: string[] = [],
): Promise<void> {
  if (!uid) return;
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
      return;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {
        [`users/${uid}/medicines/${medicine.medicineId}`]: cleanMed,
      };
      for (const delId of deleteDoseIds) {
        updates[`users/${uid}/doses/${delId}`] = null;
      }
      for (const dose of upsertDoses) {
        updates[`users/${uid}/doses/${dose.doseRecordId}`] = stripUndefinedDeep(dose);
      }
      await rtdbUpdate(rtdbRef(realtimeDb), updates);
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/medicines/${medicine.medicineId}`);
    }
  }
}

export async function deleteMedicineAndDosesFromDb(
  uid: string,
  medicineId: string,
  deleteDoseIds: string[],
): Promise<void> {
  if (!uid) return;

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
      return;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.DELETE, path);
      if (res !== 'switched-to-rtdb') return;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {
        [`users/${uid}/medicines/${medicineId}`]: null,
      };
      for (const delId of deleteDoseIds) {
        updates[`users/${uid}/doses/${delId}`] = null;
      }
      await rtdbUpdate(rtdbRef(realtimeDb), updates);
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.DELETE, `users/${uid}/medicines/${medicineId}`);
    }
  }
}

export async function syncDosesAndNotificationsToDb(
  uid: string,
  doses: DoseRecord[],
  notifications: AppNotification[] = [],
): Promise<void> {
  if (!uid || (doses.length === 0 && notifications.length === 0)) return;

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
      return;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {};
      for (const d of doses) {
        updates[`users/${uid}/doses/${d.doseRecordId}`] = stripUndefinedDeep(d);
      }
      for (const n of notifications) {
        updates[`users/${uid}/notifications/${n.notificationId}`] = stripUndefinedDeep(n);
      }
      await rtdbUpdate(rtdbRef(realtimeDb), updates);
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/doses`);
    }
  }
}

export async function syncDoseUpdateToDb(
  uid: string,
  dose: DoseRecord,
  updatedMedicine?: Medicine,
  newNotification?: AppNotification,
): Promise<void> {
  if (!uid) return;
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
      return;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.UPDATE, path);
      if (res !== 'switched-to-rtdb') return;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {
        [`users/${uid}/doses/${dose.doseRecordId}`]: cleanDose,
      };
      if (updatedMedicine) {
        updates[`users/${uid}/medicines/${updatedMedicine.medicineId}`] =
          stripUndefinedDeep(updatedMedicine);
      }
      if (newNotification) {
        updates[`users/${uid}/notifications/${newNotification.notificationId}`] =
          stripUndefinedDeep(newNotification);
      }
      await rtdbUpdate(rtdbRef(realtimeDb), updates);
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.UPDATE, `users/${uid}/doses/${dose.doseRecordId}`);
    }
  }
}

export async function uploadAndSavePrescriptionToDb(
  uid: string,
  rx: Prescription,
): Promise<Prescription> {
  if (!uid) return rx;
  let enriched: Prescription = { ...rx };

  // Upload binary file to Firebase Storage when configured so Firestore/RTDB docs stay small
  if (firebaseStorage && rx.fileDataUrl) {
    try {
      const safeName = rx.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `users/${uid}/prescriptions/${rx.prescriptionId}/${safeName}`;
      const fileRef = storageRef(firebaseStorage, path);
      await uploadString(fileRef, rx.fileDataUrl, 'data_url');
      const downloadUrl = await getDownloadURL(fileRef);
      enriched = {
        ...enriched,
        storagePath: path,
        fileUrl: downloadUrl,
      };
    } catch (err) {
      console.warn('Firebase Storage prescription upload skipped, falling back to metadata/inline:', err);
    }
  }

  const dbPayload = sanitizePrescriptionForDb(enriched);

  if (syncState.backend === 'firestore' && firestoreDb) {
    const path = `users/${uid}/prescriptions/${rx.prescriptionId}`;
    try {
      await setDoc(doc(firestoreDb, 'users', uid, 'prescriptions', rx.prescriptionId), dbPayload);
      markSynced();
      return enriched;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.CREATE, path);
      if (res !== 'switched-to-rtdb') return enriched;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      await rtdbSet(
        rtdbRef(realtimeDb, `users/${uid}/prescriptions/${rx.prescriptionId}`),
        dbPayload,
      );
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.CREATE, `users/${uid}/prescriptions/${rx.prescriptionId}`);
    }
  }

  return enriched;
}

export async function deletePrescriptionFromDb(uid: string, rx: Prescription): Promise<void> {
  if (!uid) return;
  if (firebaseStorage && rx.storagePath) {
    try {
      await deleteObject(storageRef(firebaseStorage, rx.storagePath));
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
): Promise<void> {
  if (!uid || !docId) return;
  const clean = stripUndefinedDeep(data);

  if (syncState.backend === 'firestore' && firestoreDb) {
    const path = `users/${uid}/${subcollection}/${docId}`;
    try {
      await setDoc(doc(firestoreDb, 'users', uid, subcollection, docId), clean, { merge: true });
      markSynced();
      return;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      await rtdbSet(rtdbRef(realtimeDb, `users/${uid}/${subcollection}/${docId}`), clean);
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/${subcollection}/${docId}`);
    }
  }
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
): Promise<void> {
  if (!uid || !docId) return;

  if (syncState.backend === 'firestore' && firestoreDb) {
    const path = `users/${uid}/${subcollection}/${docId}`;
    try {
      await deleteDoc(doc(firestoreDb, 'users', uid, subcollection, docId));
      markSynced();
      return;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.DELETE, path);
      if (res !== 'switched-to-rtdb') return;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      await rtdbRemove(rtdbRef(realtimeDb, `users/${uid}/${subcollection}/${docId}`));
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.DELETE, `users/${uid}/${subcollection}/${docId}`);
    }
  }
}

export async function syncEmergencyContactsToDb(
  uid: string,
  contacts: EmergencyContact[],
): Promise<void> {
  if (!uid || contacts.length === 0) return;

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
      return;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {};
      for (const c of contacts) {
        updates[`users/${uid}/emergencyContacts/${c.contactId}`] = stripUndefinedDeep(c);
      }
      await rtdbUpdate(rtdbRef(realtimeDb), updates);
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/emergencyContacts`);
    }
  }
}

export async function syncCaregiverAndAuditToDb(
  uid: string,
  caregiver: CaregiverAccess,
  auditEntry?: CaregiverAuditEntry,
): Promise<void> {
  if (!uid) return;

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
      return;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.WRITE, path);
      if (res !== 'switched-to-rtdb') return;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {
        [`users/${uid}/caregivers/${caregiver.caregiverId}`]: stripUndefinedDeep(caregiver),
      };
      if (auditEntry) {
        updates[`users/${uid}/caregiverAudit/${auditEntry.auditId}`] =
          stripUndefinedDeep(auditEntry);
      }
      await rtdbUpdate(rtdbRef(realtimeDb), updates);
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.WRITE, `users/${uid}/caregivers/${caregiver.caregiverId}`);
    }
  }
}

export async function markNotificationsReadInDb(
  uid: string,
  notificationIds: string[],
): Promise<void> {
  if (!uid || notificationIds.length === 0) return;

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
      return;
    } catch (error) {
      const res = recordDbFailure(error, OperationType.UPDATE, path);
      if (res !== 'switched-to-rtdb') return;
    }
  }

  if (syncState.backend === 'rtdb' && realtimeDb) {
    try {
      const updates: Record<string, unknown> = {};
      for (const id of notificationIds) {
        updates[`users/${uid}/notifications/${id}/read`] = true;
      }
      await rtdbUpdate(rtdbRef(realtimeDb), updates);
      markSynced();
    } catch (error) {
      recordDbFailure(error, OperationType.UPDATE, `users/${uid}/notifications`);
    }
  }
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
