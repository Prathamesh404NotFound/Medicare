import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppNotification,
  CaregiverAccess,
  CaregiverAuditEntry,
  CaregiverPermissions,
  DoseRecord,
  EmergencyContact,
  HealthRecord,
  Medicine,
  MedicineStatus,
  Prescription,
  UserSettings,
} from '../types';
import { useAuth } from './AuthContext';
import {
  createDefaultSettings,
  createEmptyWorkspace,
  loadWorkspaceData,
  saveWorkspaceData,
  type UserWorkspaceData,
} from '../services/storageService';
import {
  deleteMedicineAndDosesFromDb,
  deletePrescriptionFromDb,
  deleteSubcollectionDoc,
  getDatabaseSyncState,
  loadCloudWorkspace,
  markNotificationsReadInDb,
  subscribeCloudWorkspace,
  subscribeDbSyncState,
  syncCaregiverAndAuditToDb,
  syncDosesAndNotificationsToDb,
  syncDoseUpdateToDb,
  syncEmergencyContactsToDb,
  syncMedicineAndDosesToDb,
  syncSettingsToDb,
  syncEntireWorkspaceToDb,
  uploadAndSavePrescriptionToDb,
  upsertSubcollectionDoc,
  type DatabaseSyncState,
} from '../services/databaseService';
import {
  FIRESTORE_MAX_INLINE_PRESCRIPTION_BYTES,
  mergeCloudAndLocalWorkspace,
  normalizeWorkspaceRecords,
  RTDB_MAX_INLINE_PRESCRIPTION_BYTES,
  sanitizePrescriptionForDb,
  workspaceHasAnyData,
} from '../utils/databaseHelpers';
import {
  addDaysToDateString,
  evaluateDueAndMissedDoses,
  formatDateInTimeZone,
  generateDosesForMedicine,
} from '../utils/scheduling';
import { generateId } from '../utils/crypto';
import { buildVoiceReminderText, playReminderTone, speakReminderText } from '../utils/audioAndSpeech';
import {
  buildDoseNotificationPayload,
  buildMissedDoseNotificationPayload,
  collectInventoryNotifications,
  dispatchSystemNotification,
} from '../utils/notificationService';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

interface MediCareContextValue {
  loading: boolean;
  dbSyncState: DatabaseSyncState;
  syncWorkspaceNow: () => Promise<void>;
  medicines: Medicine[];
  doses: DoseRecord[];
  prescriptions: Prescription[];
  healthRecords: HealthRecord[];
  emergencyContacts: EmergencyContact[];
  caregivers: CaregiverAccess[];
  caregiverAudit: CaregiverAuditEntry[];
  notifications: AppNotification[];
  settings: UserSettings;
  activeReminderDose: DoseRecord | null;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  addMedicine: (input: Omit<Medicine, 'medicineId' | 'userId' | 'createdAt' | 'updatedAt'>) => Medicine;
  updateMedicine: (medicineId: string, patch: Partial<Medicine>) => void;
  setMedicineStatus: (medicineId: string, status: MedicineStatus) => void;
  deleteMedicine: (medicineId: string) => void;
  restockMedicine: (medicineId: string, addedQuantity: number) => void;
  markDoseTaken: (doseRecordId: string, notes?: string) => void;
  markDoseMissed: (doseRecordId: string, notes?: string) => void;
  markDoseSkipped: (doseRecordId: string, notes?: string) => void;
  snoozeDose: (doseRecordId: string, minutes?: number) => void;
  triggerReminderModal: (dose: DoseRecord) => void;
  closeReminderModal: () => void;
  addPrescription: (input: Omit<Prescription, 'prescriptionId' | 'userId' | 'uploadedAt'>) => Prescription;
  updatePrescription: (prescriptionId: string, patch: Partial<Prescription>) => void;
  deletePrescription: (prescriptionId: string) => void;
  addHealthRecord: (input: Omit<HealthRecord, 'recordId' | 'userId' | 'createdAt'>) => HealthRecord;
  updateHealthRecord: (recordId: string, patch: Partial<HealthRecord>) => void;
  deleteHealthRecord: (recordId: string) => void;
  addEmergencyContact: (input: Omit<EmergencyContact, 'contactId' | 'userId' | 'createdAt'>) => void;
  updateEmergencyContact: (contactId: string, patch: Partial<EmergencyContact>) => void;
  deleteEmergencyContact: (contactId: string) => void;
  inviteCaregiver: (input: {
    name: string;
    email: string;
    relationship: string;
    permissions: CaregiverPermissions;
  }) => CaregiverAccess;
  updateCaregiverPermissions: (caregiverId: string, permissions: CaregiverPermissions) => void;
  revokeCaregiver: (caregiverId: string) => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  requestBrowserNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
  sendTestNotification: () => Promise<void>;
}

const MediCareContext = createContext<MediCareContextValue | null>(null);

export function MediCareProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();
  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState<UserWorkspaceData | null>(null);
  const [dbSyncState, setDbSyncState] = useState<DatabaseSyncState>(() => getDatabaseSyncState());
  const [activeReminderDoseId, setActiveReminderDoseId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const notifiedDoseIdsRef = useRef<Set<string>>(new Set());
  const workspaceRef = useRef<UserWorkspaceData | null>(null);
  const userTimeZoneRef = useRef<string | undefined>(user?.timeZone);
  const mutationEpochRef = useRef(0);
  const lastAlertedDbErrorRef = useRef<string | null>(null);

  useEffect(() => {
    workspaceRef.current = workspace;
  }, [workspace]);

  useEffect(() => {
    userTimeZoneRef.current = user?.timeZone;
  }, [user?.timeZone]);

  useEffect(() => {
    return subscribeDbSyncState(setDbSyncState);
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = generateId('tst');
    setToasts((prev) => [...prev, { ...toast, id }].slice(-4));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    if (
      (dbSyncState.status === 'permission-denied' ||
        dbSyncState.status === 'quota-exceeded' ||
        dbSyncState.status === 'error') &&
      dbSyncState.errorMessage &&
      lastAlertedDbErrorRef.current !== `${dbSyncState.status}:${dbSyncState.errorMessage}`
    ) {
      lastAlertedDbErrorRef.current = `${dbSyncState.status}:${dbSyncState.errorMessage}`;
      pushToast({
        type: 'warning',
        title:
          dbSyncState.status === 'permission-denied'
            ? 'Cloud database rules blocked save'
            : 'Cloud database sync issue',
        description: dbSyncState.errorMessage,
      });
    } else if (dbSyncState.status === 'synced') {
      lastAlertedDbErrorRef.current = null;
    }
  }, [dbSyncState.status, dbSyncState.errorMessage, pushToast]);

  const hydrateAndEvaluate = useCallback(
    (uid: string, source: UserWorkspaceData, timeZone?: string) => {
      const now = new Date();
      const nowIso = now.toISOString();
      const todayStr = formatDateInTimeZone(now, timeZone);
      const rangeEnd = addDaysToDateString(todayStr, 6);

      let generated: DoseRecord[] = [];
      for (const med of source.medicines) {
        if (med.status === 'active') {
          const created = generateDosesForMedicine(
            med,
            todayStr,
            rangeEnd,
            [...source.doses, ...generated],
            nowIso,
            timeZone,
            todayStr,
          );
          generated = [...generated, ...created];
        }
      }

      const mergedDoses = [...source.doses, ...generated];
      const evaluated = evaluateDueAndMissedDoses(
        mergedDoses,
        nowIso,
        source.settings.missedGracePeriodMinutes,
      );

      const startupNotifications: AppNotification[] = [];
      for (const d of evaluated.newlyDue) {
        if (!notifiedDoseIdsRef.current.has(d.doseRecordId)) {
          notifiedDoseIdsRef.current.add(d.doseRecordId);
          startupNotifications.push({
            notificationId: generateId('ntf'),
            userId: uid,
            title: `${d.medicineName} is due`,
            message: `${d.dosageSummary} scheduled for ${d.scheduledTime}.`,
            type: 'reminder',
            read: false,
            doseRecordId: d.doseRecordId,
            medicineId: d.medicineId,
            createdAt: nowIso,
          });
        }
      }

      const inventoryNotifs = collectInventoryNotifications(
        source.medicines,
        [...startupNotifications, ...source.notifications],
        todayStr,
        uid,
        nowIso,
      );

      const hydrated: UserWorkspaceData = {
        ...source,
        doses: evaluated.updatedDoses,
        notifications: [...startupNotifications, ...inventoryNotifs, ...source.notifications].slice(0, 60),
      };

      const changedDoses = [...generated, ...evaluated.newlyDue, ...evaluated.newlyMissed];
      const newNotifs = [...startupNotifications, ...inventoryNotifs];

      return { hydrated, changedDoses, newNotifs };
    },
    [],
  );

  // Load workspace for authenticated user (instant local hydration + cloud DB fetch + live sync)
  const uid = user?.uid || null;

  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setWorkspace(null);
      workspaceRef.current = null;
      setActiveReminderDoseId(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    const localLoaded = normalizeWorkspaceRecords(
      uid,
      loadWorkspaceData(uid) || createEmptyWorkspace(uid),
    );
    const localResult = hydrateAndEvaluate(uid, localLoaded, userTimeZoneRef.current);
    saveWorkspaceData(uid, localResult.hydrated);
    workspaceRef.current = localResult.hydrated;
    setWorkspace(localResult.hydrated);
    setLoading(false);

    const epochAtLoadStart = mutationEpochRef.current;
    let unsubscribeCloud = () => {};

    void (async () => {
      const cloudRes = await loadCloudWorkspace(uid);
      if (cancelled) return;

      const userMutatedWhileLoading = mutationEpochRef.current !== epochAtLoadStart;

      if (!userMutatedWhileLoading) {
        const mergedSource = mergeCloudAndLocalWorkspace(
          cloudRes.workspace,
          loadWorkspaceData(uid),
          cloudRes.existsInCloud,
        );
        const cloudResult = hydrateAndEvaluate(uid, mergedSource, userTimeZoneRef.current);

        saveWorkspaceData(uid, cloudResult.hydrated);
        workspaceRef.current = cloudResult.hydrated;
        setWorkspace(cloudResult.hydrated);

        if (!cloudRes.existsInCloud) {
          if (workspaceHasAnyData(localLoaded)) {
            await syncEntireWorkspaceToDb(uid, cloudResult.hydrated);
          } else {
            await syncSettingsToDb(uid, cloudResult.hydrated.settings);
          }
        } else if (cloudResult.changedDoses.length > 0 || cloudResult.newNotifs.length > 0) {
          await syncDosesAndNotificationsToDb(uid, cloudResult.changedDoses, cloudResult.newNotifs);
        }
      } else if (workspaceRef.current) {
        // User added or modified data locally while initial cloud read was in flight; sync it up
        await syncEntireWorkspaceToDb(uid, workspaceRef.current);
      }

      if (cancelled) return;

      unsubscribeCloud = subscribeCloudWorkspace(uid, (patch) => {
        if (cancelled) return;
        const current = workspaceRef.current || createEmptyWorkspace(uid);
        let nextPrescriptions = patch.prescriptions ?? current.prescriptions;
        if (patch.prescriptions) {
          const prevById = new Map(current.prescriptions.map((p) => [p.prescriptionId, p]));
          nextPrescriptions = patch.prescriptions.map((p) => {
            if (p.fileUrl || p.fileDataUrl) return p;
            const existing = prevById.get(p.prescriptionId);
            return existing?.fileDataUrl ? { ...p, fileDataUrl: existing.fileDataUrl } : p;
          });
        }
        const next = normalizeWorkspaceRecords(uid, {
          ...current,
          ...patch,
          prescriptions: nextPrescriptions,
        });
        saveWorkspaceData(uid, next);
        workspaceRef.current = next;
        setWorkspace(next);
      });
    })();

    return () => {
      cancelled = true;
      unsubscribeCloud();
    };
  }, [authReady, uid, hydrateAndEvaluate]);

  const syncWorkspaceNow = useCallback(async () => {
    if (!uid) return;
    const localSnapshot = workspaceRef.current || loadWorkspaceData(uid);
    const cloudRes = await loadCloudWorkspace(uid);
    const currentSync = getDatabaseSyncState();
    if (
      currentSync.status === 'permission-denied' ||
      currentSync.status === 'error' ||
      currentSync.status === 'offline'
    ) {
      pushToast({
        type: 'warning',
        title: 'Cloud sync failed',
        description: currentSync.errorMessage || 'Unable to reach Firebase database.',
      });
      return;
    }

    const merged = mergeCloudAndLocalWorkspace(
      cloudRes.workspace,
      localSnapshot,
      cloudRes.existsInCloud,
    );
    const result = hydrateAndEvaluate(uid, merged, userTimeZoneRef.current);
    saveWorkspaceData(uid, result.hydrated);
    workspaceRef.current = result.hydrated;
    setWorkspace(result.hydrated);

    if (!cloudRes.existsInCloud && workspaceHasAnyData(result.hydrated)) {
      await syncEntireWorkspaceToDb(uid, result.hydrated);
    } else if (result.changedDoses.length > 0 || result.newNotifs.length > 0) {
      await syncDosesAndNotificationsToDb(uid, result.changedDoses, result.newNotifs);
    }

    const postSync = getDatabaseSyncState();
    if (postSync.status === 'synced') {
      pushToast({ type: 'success', title: 'Cloud database synced' });
    } else {
      pushToast({
        type: 'warning',
        title: 'Cloud sync incomplete',
        description: postSync.errorMessage || 'Check Firebase database connection and rules.',
      });
    }
  }, [uid, hydrateAndEvaluate, pushToast]);

  // Apply theme class to document root
  useEffect(() => {
    const theme = workspace?.settings.theme || 'light';
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [workspace?.settings.theme]);

  const persistWorkspace = useCallback(
    (updater: (prev: UserWorkspaceData) => UserWorkspaceData) => {
      if (!uid) return;
      mutationEpochRef.current += 1;
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const next = normalizeWorkspaceRecords(uid, updater(base));
      saveWorkspaceData(uid, next);
      workspaceRef.current = next;
      setWorkspace(next);
    },
    [uid],
  );

  const notifyCaregiversOfMissedDose = useCallback(
    async (dose: DoseRecord, currentWorkspace: UserWorkspaceData) => {
      if (!currentWorkspace.settings.caregiverMissedAlertsEnabled) return;
      const eligibleCaregivers = currentWorkspace.caregivers.filter(
        (c) => c.status === 'active' && c.permissions.receiveMissedAlerts,
      );
      if (eligibleCaregivers.length === 0) return;

      for (const cg of eligibleCaregivers) {
        try {
          await fetch('/api/caregiver/notify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              caregiverName: cg.name,
              caregiverEmail: cg.email,
              includeMedicineName: cg.permissions.includeMedicineNamesInAlerts,
              medicineName: cg.permissions.includeMedicineNamesInAlerts ? dose.medicineName : undefined,
              scheduledTime: `${dose.scheduledDate} ${dose.scheduledTime}`,
            }),
          });
        } catch {
          // non-blocking network fallback
        }
      }
    },
    [],
  );

  const triggerSoundAndVoice = useCallback(
    (dose: DoseRecord, currentSettings: UserSettings) => {
      if (currentSettings.soundEnabled) {
        playReminderTone(currentSettings.soundTone);
      }
      if (currentSettings.voiceRemindersEnabled) {
        const msg = buildVoiceReminderText(
          dose.medicineName,
          dose.dosageSummary,
          currentSettings.voiceLanguage || user?.preferredLanguage || 'en',
        );
        speakReminderText(msg, currentSettings.voiceLanguage || user?.preferredLanguage || 'en');
      }
      if (currentSettings.browserNotificationsEnabled) {
        void dispatchSystemNotification(buildDoseNotificationPayload(dose));
      }
    },
    [user?.preferredLanguage],
  );

  // Foreground reminder + inventory check loop (immediate + every 15s + tab focus)
  useEffect(() => {
    if (!uid || !workspace) return;

    const runCheck = () => {
      const current = workspaceRef.current;
      if (!current) return;
      const now = new Date();
      const nowIso = now.toISOString();
      const todayStr = formatDateInTimeZone(now, userTimeZoneRef.current);
      const { updatedDoses, newlyDue, newlyMissed } = evaluateDueAndMissedDoses(
        current.doses,
        nowIso,
        current.settings.missedGracePeriodMinutes,
      );

      const inventoryNotifs = collectInventoryNotifications(
        current.medicines,
        current.notifications,
        todayStr,
        uid,
        nowIso,
      );

      if (newlyDue.length > 0 || newlyMissed.length > 0 || inventoryNotifs.length > 0) {
        const newNotifs: AppNotification[] = [...inventoryNotifs];
        for (const d of newlyDue) {
          if (!notifiedDoseIdsRef.current.has(d.doseRecordId)) {
            notifiedDoseIdsRef.current.add(d.doseRecordId);
            newNotifs.push({
              notificationId: generateId('ntf'),
              userId: uid,
              title: `${d.medicineName} is due`,
              message: `${d.dosageSummary} scheduled for ${d.scheduledTime}.`,
              type: 'reminder',
              read: false,
              doseRecordId: d.doseRecordId,
              medicineId: d.medicineId,
              createdAt: nowIso,
            });
          }
        }
        for (const d of newlyMissed) {
          newNotifs.push({
            notificationId: generateId('ntf'),
            userId: uid,
            title: `Missed dose: ${d.medicineName}`,
            message: `Scheduled for ${d.scheduledTime} on ${d.scheduledDate}.`,
            type: 'missed',
            read: false,
            doseRecordId: d.doseRecordId,
            medicineId: d.medicineId,
            createdAt: nowIso,
          });
          if (current.settings.browserNotificationsEnabled) {
            void dispatchSystemNotification(buildMissedDoseNotificationPayload(d));
          }
          void notifyCaregiversOfMissedDose(d, current);
        }

        if (newlyDue.length > 0 || newlyMissed.length > 0 || newNotifs.length > 0) {
          persistWorkspace((prev) => ({
            ...prev,
            doses: updatedDoses,
            notifications: [...newNotifs, ...prev.notifications].slice(0, 60),
          }));
          void syncDosesAndNotificationsToDb(uid, [...newlyDue, ...newlyMissed], newNotifs);
        }

        if (newlyDue.length > 0 && current.settings.remindersEnabled) {
          setActiveReminderDoseId(newlyDue[0].doseRecordId);
          triggerSoundAndVoice(newlyDue[0], current.settings);
        }
      }
    };

    const timer = setInterval(runCheck, 15000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') runCheck();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [uid, workspace, persistWorkspace, notifyCaregiversOfMissedDose, triggerSoundAndVoice]);

  const addMedicine = useCallback(
    (input: Omit<Medicine, 'medicineId' | 'userId' | 'createdAt' | 'updatedAt'>): Medicine => {
      const now = new Date();
      const nowIso = now.toISOString();
      const medicineId = generateId('med');
      const activeUid = uid!;
      const newMed: Medicine = {
        ...input,
        medicineId,
        userId: activeUid,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const todayStr = formatDateInTimeZone(now, userTimeZoneRef.current);
      const rangeEnd = addDaysToDateString(todayStr, 6);

      const base = workspaceRef.current || createEmptyWorkspace(activeUid);
      const generated = generateDosesForMedicine(
        newMed,
        todayStr,
        rangeEnd,
        base.doses,
        nowIso,
        userTimeZoneRef.current,
      );

      persistWorkspace((prev) => ({
        ...prev,
        medicines: [newMed, ...prev.medicines],
        doses: [...prev.doses, ...generated],
      }));
      void syncMedicineAndDosesToDb(activeUid, newMed, generated);

      pushToast({ type: 'success', title: `${newMed.medicineName} added`, description: 'Scheduled doses generated.' });
      return newMed;
    },
    [uid, persistWorkspace, pushToast],
  );

  const updateMedicine = useCallback(
    (medicineId: string, patch: Partial<Medicine>) => {
      if (!uid) return;
      const now = new Date();
      const nowIso = now.toISOString();
      const todayStr = formatDateInTimeZone(now, userTimeZoneRef.current);
      const rangeEnd = addDaysToDateString(todayStr, 6);

      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const existingMed = base.medicines.find((m) => m.medicineId === medicineId);
      if (!existingMed) return;
      const updatedMed: Medicine = { ...existingMed, ...patch, updatedAt: nowIso };

      const removedDoseIds: string[] = [];
      const preservedDoses = base.doses.filter((d) => {
        if (d.medicineId !== medicineId) return true;
        if (d.scheduledDate < todayStr) return true;
        if (d.status === 'taken' || d.status === 'missed' || d.status === 'skipped') return true;
        removedDoseIds.push(d.doseRecordId);
        return false;
      });

      const futureDoses =
        updatedMed.status === 'active'
          ? generateDosesForMedicine(
              updatedMed,
              todayStr,
              rangeEnd,
              preservedDoses,
              nowIso,
              userTimeZoneRef.current,
              todayStr,
            )
          : [];

      persistWorkspace((prev) => ({
        ...prev,
        medicines: prev.medicines.map((m) => (m.medicineId === medicineId ? updatedMed : m)),
        doses: [...preservedDoses, ...futureDoses],
      }));

      void syncMedicineAndDosesToDb(uid, updatedMed, futureDoses, removedDoseIds);
      pushToast({ type: 'success', title: 'Medicine updated', description: 'Past dose history was preserved.' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const setMedicineStatus = useCallback(
    (medicineId: string, status: MedicineStatus) => {
      updateMedicine(medicineId, { status });
    },
    [updateMedicine],
  );

  const deleteMedicine = useCallback(
    (medicineId: string) => {
      if (!uid) return;
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const removedDoseIds: string[] = [];
      for (const d of base.doses) {
        if (
          d.medicineId === medicineId &&
          d.status !== 'taken' &&
          d.status !== 'missed' &&
          d.status !== 'skipped'
        ) {
          removedDoseIds.push(d.doseRecordId);
        }
      }

      persistWorkspace((prev) => ({
        ...prev,
        medicines: prev.medicines.filter((m) => m.medicineId !== medicineId),
        doses: prev.doses.filter(
          (d) =>
            d.medicineId !== medicineId ||
            d.status === 'taken' ||
            d.status === 'missed' ||
            d.status === 'skipped',
        ),
      }));
      void deleteMedicineAndDosesFromDb(uid, medicineId, removedDoseIds);
      pushToast({ type: 'info', title: 'Medicine removed' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const restockMedicine = useCallback(
    (medicineId: string, addedQuantity: number) => {
      if (!uid) return;
      const nowIso = new Date().toISOString();
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const target = base.medicines.find((m) => m.medicineId === medicineId);
      if (!target) return;
      const updatedMed: Medicine = {
        ...target,
        remainingQuantity: (target.remainingQuantity ?? 0) + addedQuantity,
        updatedAt: nowIso,
      };
      persistWorkspace((prev) => ({
        ...prev,
        medicines: prev.medicines.map((m) => (m.medicineId === medicineId ? updatedMed : m)),
      }));
      void upsertSubcollectionDoc(uid, 'medicines', medicineId, updatedMed);
      pushToast({ type: 'success', title: 'Refill quantity updated' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const markDoseTaken = useCallback(
    (doseRecordId: string, notes?: string) => {
      if (!uid) return;
      const nowIso = new Date().toISOString();
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const target = base.doses.find((d) => d.doseRecordId === doseRecordId);
      if (!target || target.status === 'taken') return;

      const updatedDose: DoseRecord = {
        ...target,
        status: 'taken',
        takenAt: nowIso,
        snoozedUntil: undefined,
        notes: notes ?? target.notes,
        updatedAt: nowIso,
      };

      let updatedMed: Medicine | undefined;
      let refillNotif: AppNotification | undefined;

      const nextMeds = base.medicines.map((m) => {
        if (m.medicineId !== target.medicineId) return m;
        if (typeof m.remainingQuantity !== 'number') return m;
        const nextQty = Math.max(0, m.remainingQuantity - 1);
        const threshold = m.refillThreshold ?? 5;
        if (nextQty <= threshold && m.remainingQuantity > threshold) {
          refillNotif = {
            notificationId: generateId('ntf'),
            userId: m.userId,
            title: `Refill reminder: ${m.medicineName}`,
            message: `${nextQty} remaining (threshold: ${threshold}).`,
            type: 'refill',
            read: false,
            medicineId: m.medicineId,
            createdAt: nowIso,
          };
        }
        updatedMed = { ...m, remainingQuantity: nextQty, updatedAt: nowIso };
        return updatedMed;
      });

      persistWorkspace((prev) => ({
        ...prev,
        doses: prev.doses.map((d) => (d.doseRecordId === doseRecordId ? updatedDose : d)),
        medicines: nextMeds,
        notifications: (refillNotif ? [refillNotif, ...prev.notifications] : prev.notifications).slice(
          0,
          60,
        ),
      }));

      void syncDoseUpdateToDb(uid, updatedDose, updatedMed, refillNotif);

      if (activeReminderDoseId === doseRecordId) {
        setActiveReminderDoseId(null);
      }
      pushToast({ type: 'success', title: 'Dose marked as taken' });
    },
    [uid, persistWorkspace, activeReminderDoseId, pushToast],
  );

  const markDoseMissed = useCallback(
    (doseRecordId: string, notes?: string) => {
      if (!uid) return;
      const nowIso = new Date().toISOString();
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const target = base.doses.find((d) => d.doseRecordId === doseRecordId);
      if (!target || target.status === 'taken' || target.status === 'missed') return;

      const updatedDose: DoseRecord = {
        ...target,
        status: 'missed',
        snoozedUntil: undefined,
        notes: notes ?? target.notes,
        updatedAt: nowIso,
      };

      void notifyCaregiversOfMissedDose(updatedDose, base);
      persistWorkspace((prev) => ({
        ...prev,
        doses: prev.doses.map((d) => (d.doseRecordId === doseRecordId ? updatedDose : d)),
      }));
      void syncDoseUpdateToDb(uid, updatedDose);

      if (activeReminderDoseId === doseRecordId) {
        setActiveReminderDoseId(null);
      }
      pushToast({ type: 'warning', title: 'Dose marked as missed' });
    },
    [uid, persistWorkspace, activeReminderDoseId, notifyCaregiversOfMissedDose, pushToast],
  );

  const markDoseSkipped = useCallback(
    (doseRecordId: string, notes?: string) => {
      if (!uid) return;
      const nowIso = new Date().toISOString();
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const target = base.doses.find((d) => d.doseRecordId === doseRecordId);
      if (!target || target.status === 'taken') return;

      const updatedDose: DoseRecord = {
        ...target,
        status: 'skipped',
        notes: notes ?? target.notes,
        updatedAt: nowIso,
      };
      persistWorkspace((prev) => ({
        ...prev,
        doses: prev.doses.map((d) => (d.doseRecordId === doseRecordId ? updatedDose : d)),
      }));
      void syncDoseUpdateToDb(uid, updatedDose);

      if (activeReminderDoseId === doseRecordId) {
        setActiveReminderDoseId(null);
      }
      pushToast({ type: 'info', title: 'Dose marked as skipped' });
    },
    [uid, persistWorkspace, activeReminderDoseId, pushToast],
  );

  const snoozeDose = useCallback(
    (doseRecordId: string, minutes?: number) => {
      if (!uid) return;
      const duration = minutes ?? workspaceRef.current?.settings.snoozeDurationMinutes ?? 10;
      const now = new Date();
      const nowIso = now.toISOString();
      const snoozedUntil = new Date(now.getTime() + duration * 60 * 1000).toISOString();
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const target = base.doses.find((d) => d.doseRecordId === doseRecordId);
      if (!target || target.status === 'taken') return;

      const updatedDose: DoseRecord = {
        ...target,
        status: 'snoozed',
        snoozedUntil,
        snoozeCount: target.snoozeCount + 1,
        updatedAt: nowIso,
      };

      persistWorkspace((prev) => ({
        ...prev,
        doses: prev.doses.map((d) => (d.doseRecordId === doseRecordId ? updatedDose : d)),
      }));
      void syncDoseUpdateToDb(uid, updatedDose);

      if (activeReminderDoseId === doseRecordId) {
        setActiveReminderDoseId(null);
      }
      pushToast({
        type: 'info',
        title: `Snoozed for ${duration} minutes`,
        description: `We'll remind you again at ${new Date(snoozedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
      });
    },
    [uid, persistWorkspace, activeReminderDoseId, pushToast],
  );

  const triggerReminderModal = useCallback(
    (dose: DoseRecord) => {
      setActiveReminderDoseId(dose.doseRecordId);
      if (workspace?.settings) {
        triggerSoundAndVoice(dose, workspace.settings);
      }
    },
    [workspace?.settings, triggerSoundAndVoice],
  );

  const closeReminderModal = useCallback(() => {
    setActiveReminderDoseId(null);
  }, []);

  const addPrescription = useCallback(
    (input: Omit<Prescription, 'prescriptionId' | 'userId' | 'uploadedAt'>): Prescription => {
      const activeUid = uid!;
      const newRx: Prescription = {
        ...input,
        prescriptionId: generateId('rx'),
        userId: activeUid,
        uploadedAt: new Date().toISOString(),
      };
      persistWorkspace((prev) => ({
        ...prev,
        prescriptions: [newRx, ...prev.prescriptions],
      }));
      void uploadAndSavePrescriptionToDb(activeUid, newRx).then((savedRx) => {
        if (savedRx.fileUrl || savedRx.storagePath) {
          persistWorkspace((prev) => ({
            ...prev,
            prescriptions: prev.prescriptions.map((p) =>
              p.prescriptionId === savedRx.prescriptionId ? savedRx : p,
            ),
          }));
        }
      });
      pushToast({ type: 'success', title: 'Prescription saved securely' });
      return newRx;
    },
    [uid, persistWorkspace, pushToast],
  );

  const updatePrescription = useCallback(
    (prescriptionId: string, patch: Partial<Prescription>) => {
      if (!uid) return;
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const target = base.prescriptions.find((p) => p.prescriptionId === prescriptionId);
      if (!target) return;
      const updated = { ...target, ...patch };
      persistWorkspace((prev) => ({
        ...prev,
        prescriptions: prev.prescriptions.map((p) =>
          p.prescriptionId === prescriptionId ? updated : p,
        ),
      }));
      void upsertSubcollectionDoc(
        uid,
        'prescriptions',
        prescriptionId,
        sanitizePrescriptionForDb(
          updated,
          getDatabaseSyncState().backend === 'rtdb'
            ? RTDB_MAX_INLINE_PRESCRIPTION_BYTES
            : FIRESTORE_MAX_INLINE_PRESCRIPTION_BYTES,
        ),
      );
      pushToast({ type: 'success', title: 'Prescription updated' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const deletePrescription = useCallback(
    (prescriptionId: string) => {
      if (!uid) return;
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const target = base.prescriptions.find((p) => p.prescriptionId === prescriptionId);
      persistWorkspace((prev) => ({
        ...prev,
        prescriptions: prev.prescriptions.filter((p) => p.prescriptionId !== prescriptionId),
      }));
      if (target) {
        void deletePrescriptionFromDb(uid, target);
      } else {
        void deleteSubcollectionDoc(uid, 'prescriptions', prescriptionId);
      }
      pushToast({ type: 'info', title: 'Prescription deleted' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const addHealthRecord = useCallback(
    (input: Omit<HealthRecord, 'recordId' | 'userId' | 'createdAt'>): HealthRecord => {
      const activeUid = uid!;
      const record: HealthRecord = {
        ...input,
        recordId: generateId('hr'),
        userId: activeUid,
        createdAt: new Date().toISOString(),
      };
      persistWorkspace((prev) => ({
        ...prev,
        healthRecords: [record, ...prev.healthRecords],
      }));
      void upsertSubcollectionDoc(activeUid, 'healthRecords', record.recordId, record);
      pushToast({ type: 'success', title: 'Health reading recorded' });
      return record;
    },
    [uid, persistWorkspace, pushToast],
  );

  const updateHealthRecord = useCallback(
    (recordId: string, patch: Partial<HealthRecord>) => {
      if (!uid) return;
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const target = base.healthRecords.find((r) => r.recordId === recordId);
      if (!target) return;
      const updated = { ...target, ...patch };
      persistWorkspace((prev) => ({
        ...prev,
        healthRecords: prev.healthRecords.map((r) => (r.recordId === recordId ? updated : r)),
      }));
      void upsertSubcollectionDoc(uid, 'healthRecords', recordId, updated);
      pushToast({ type: 'success', title: 'Health record updated' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const deleteHealthRecord = useCallback(
    (recordId: string) => {
      if (!uid) return;
      persistWorkspace((prev) => ({
        ...prev,
        healthRecords: prev.healthRecords.filter((r) => r.recordId !== recordId),
      }));
      void deleteSubcollectionDoc(uid, 'healthRecords', recordId);
      pushToast({ type: 'info', title: 'Health record deleted' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const addEmergencyContact = useCallback(
    (input: Omit<EmergencyContact, 'contactId' | 'userId' | 'createdAt'>) => {
      const activeUid = uid!;
      const contact: EmergencyContact = {
        ...input,
        contactId: generateId('ec'),
        userId: activeUid,
        createdAt: new Date().toISOString(),
      };
      const base = workspaceRef.current || createEmptyWorkspace(activeUid);
      const nextContacts = [
        contact,
        ...base.emergencyContacts.map((c) => (input.isPrimary ? { ...c, isPrimary: false } : c)),
      ];
      persistWorkspace((prev) => ({
        ...prev,
        emergencyContacts: nextContacts,
      }));
      void syncEmergencyContactsToDb(
        activeUid,
        input.isPrimary ? nextContacts : [contact],
      );
      pushToast({ type: 'success', title: 'Emergency contact saved' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const updateEmergencyContact = useCallback(
    (contactId: string, patch: Partial<EmergencyContact>) => {
      if (!uid) return;
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const nextContacts = base.emergencyContacts.map((c) => {
        if (c.contactId === contactId) return { ...c, ...patch };
        return patch.isPrimary ? { ...c, isPrimary: false } : c;
      });
      persistWorkspace((prev) => ({
        ...prev,
        emergencyContacts: nextContacts,
      }));
      const changed = patch.isPrimary
        ? nextContacts
        : nextContacts.filter((c) => c.contactId === contactId);
      void syncEmergencyContactsToDb(uid, changed);
      pushToast({ type: 'success', title: 'Emergency contact updated' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const deleteEmergencyContact = useCallback(
    (contactId: string) => {
      if (!uid) return;
      persistWorkspace((prev) => ({
        ...prev,
        emergencyContacts: prev.emergencyContacts.filter((c) => c.contactId !== contactId),
      }));
      void deleteSubcollectionDoc(uid, 'emergencyContacts', contactId);
      pushToast({ type: 'info', title: 'Emergency contact removed' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const inviteCaregiver = useCallback(
    (input: {
      name: string;
      email: string;
      relationship: string;
      permissions: CaregiverPermissions;
    }): CaregiverAccess => {
      const activeUid = uid!;
      const nowIso = new Date().toISOString();
      const inviteCode = `MC-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const entry: CaregiverAccess = {
        caregiverId: generateId('cg'),
        userId: activeUid,
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        relationship: input.relationship.trim(),
        status: 'active',
        inviteCode,
        permissions: input.permissions,
        invitedAt: nowIso,
        updatedAt: nowIso,
      };
      const audit: CaregiverAuditEntry = {
        auditId: generateId('aud'),
        userId: activeUid,
        caregiverName: entry.name,
        action: `Caregiver invited with ${
          Object.entries(input.permissions)
            .filter(([, v]) => v)
            .map(([k]) => k)
            .join(', ') || 'minimal'
        } permissions`,
        timestamp: nowIso,
      };
      persistWorkspace((prev) => ({
        ...prev,
        caregivers: [entry, ...prev.caregivers],
        caregiverAudit: [audit, ...prev.caregiverAudit].slice(0, 50),
      }));
      void syncCaregiverAndAuditToDb(activeUid, entry, audit);
      pushToast({ type: 'success', title: `Caregiver access granted to ${entry.name}` });
      return entry;
    },
    [uid, persistWorkspace, pushToast],
  );

  const updateCaregiverPermissions = useCallback(
    (caregiverId: string, permissions: CaregiverPermissions) => {
      if (!uid) return;
      const nowIso = new Date().toISOString();
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const target = base.caregivers.find((c) => c.caregiverId === caregiverId);
      if (!target) return;
      const updatedCaregiver: CaregiverAccess = {
        ...target,
        permissions,
        updatedAt: nowIso,
      };
      const audit: CaregiverAuditEntry = {
        auditId: generateId('aud'),
        userId: uid,
        caregiverName: target.name,
        action: 'Updated caregiver permission settings',
        timestamp: nowIso,
      };
      persistWorkspace((prev) => ({
        ...prev,
        caregivers: prev.caregivers.map((c) =>
          c.caregiverId === caregiverId ? updatedCaregiver : c,
        ),
        caregiverAudit: [audit, ...prev.caregiverAudit].slice(0, 50),
      }));
      void syncCaregiverAndAuditToDb(uid, updatedCaregiver, audit);
      pushToast({ type: 'success', title: 'Caregiver permissions updated' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const revokeCaregiver = useCallback(
    (caregiverId: string) => {
      if (!uid) return;
      const nowIso = new Date().toISOString();
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const target = base.caregivers.find((c) => c.caregiverId === caregiverId);
      if (!target) return;
      const updatedCaregiver: CaregiverAccess = {
        ...target,
        status: 'revoked',
        updatedAt: nowIso,
      };
      const audit: CaregiverAuditEntry = {
        auditId: generateId('aud'),
        userId: uid,
        caregiverName: target.name,
        action: 'Revoked caregiver access immediately',
        timestamp: nowIso,
      };
      persistWorkspace((prev) => ({
        ...prev,
        caregivers: prev.caregivers.map((c) =>
          c.caregiverId === caregiverId ? updatedCaregiver : c,
        ),
        caregiverAudit: [audit, ...prev.caregiverAudit].slice(0, 50),
      }));
      void syncCaregiverAndAuditToDb(uid, updatedCaregiver, audit);
      pushToast({ type: 'info', title: 'Caregiver access revoked' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const markNotificationRead = useCallback(
    (notificationId: string) => {
      if (!uid) return;
      persistWorkspace((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.notificationId === notificationId ? { ...n, read: true } : n,
        ),
      }));
      void markNotificationsReadInDb(uid, [notificationId]);
    },
    [uid, persistWorkspace],
  );

  const markAllNotificationsRead = useCallback(() => {
    if (!uid) return;
    const unreadIds = (workspaceRef.current?.notifications || [])
      .filter((n) => !n.read)
      .map((n) => n.notificationId);
    persistWorkspace((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    if (unreadIds.length > 0) {
      void markNotificationsReadInDb(uid, unreadIds);
    }
  }, [uid, persistWorkspace]);

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      if (!uid) return;
      const nowIso = new Date().toISOString();
      const base = workspaceRef.current || createEmptyWorkspace(uid);
      const nextSettings: UserSettings = {
        ...base.settings,
        ...patch,
        updatedAt: nowIso,
      };
      persistWorkspace((prev) => ({
        ...prev,
        settings: nextSettings,
      }));
      void syncSettingsToDb(uid, nextSettings);
      pushToast({ type: 'success', title: 'Preferences saved' });
    },
    [uid, persistWorkspace, pushToast],
  );

  const requestBrowserNotificationPermission = useCallback(async () => {
    if (typeof Notification === 'undefined') {
      pushToast({
        type: 'warning',
        title: 'Browser notifications unsupported',
        description: 'This browser does not support desktop notification prompts.',
      });
      return 'unsupported' as const;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        updateSettings({ browserNotificationsEnabled: true });
        await dispatchSystemNotification({
          title: 'MediCare Notifications Active',
          body: 'You will receive medication reminders and missed-dose alerts here.',
          tag: 'medicare-permission-enabled',
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          requireInteraction: false,
        });
        pushToast({ type: 'success', title: 'Browser & app notifications enabled' });
      } else {
        updateSettings({ browserNotificationsEnabled: false });
        pushToast({
          type: 'warning',
          title: 'Notification permission not granted',
          description: 'Allow notifications in browser site settings to receive desktop/mobile alerts.',
        });
      }
      return permission;
    } catch {
      return 'denied' as const;
    }
  }, [updateSettings, pushToast]);

  const sendTestNotification = useCallback(async () => {
    if (!uid) return;
    const nowIso = new Date().toISOString();
    const currentSettings = workspaceRef.current?.settings;

    if (currentSettings?.soundEnabled) {
      playReminderTone(currentSettings.soundTone);
    }

    let granted = typeof Notification !== 'undefined' && Notification.permission === 'granted';
    if (!granted && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const perm = await Notification.requestPermission().catch(() => 'denied');
      granted = perm === 'granted';
      if (granted) {
        updateSettings({ browserNotificationsEnabled: true });
      }
    }

    const dispatched = granted
      ? await dispatchSystemNotification({
          title: 'MediCare Test Reminder',
          body: 'Notification alerts and reminder chimes are active on this device.',
          tag: `medicare-test-${Date.now()}`,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          requireInteraction: false,
        })
      : false;

    const testNotif: AppNotification = {
      notificationId: generateId('ntf'),
      userId: uid,
      title: 'Test notification triggered',
      message: dispatched
        ? 'System notification and in-app alert center are working.'
        : 'In-app notification logged. Enable browser permission for desktop/device banners.',
      type: 'system',
      read: false,
      createdAt: nowIso,
    };

    persistWorkspace((prev) => ({
      ...prev,
      notifications: [testNotif, ...prev.notifications].slice(0, 60),
    }));
    void upsertSubcollectionDoc(uid, 'notifications', testNotif.notificationId, testNotif);

    pushToast({
      type: dispatched ? 'success' : 'info',
      title: dispatched ? 'Test notification sent' : 'In-app test notification logged',
      description: dispatched
        ? 'Check your desktop or device notification tray.'
        : 'Allow browser notification permission to see OS-level banners.',
    });
  }, [uid, updateSettings, persistWorkspace, pushToast]);

  const activeReminderDose = useMemo(() => {
    if (!activeReminderDoseId || !workspace) return null;
    return workspace.doses.find((d) => d.doseRecordId === activeReminderDoseId) || null;
  }, [activeReminderDoseId, workspace]);

  const defaultSettings = useMemo(
    () => createDefaultSettings(uid || 'guest'),
    [uid],
  );

  return (
    <MediCareContext.Provider
      value={{
        loading,
        dbSyncState,
        syncWorkspaceNow,
        medicines: workspace?.medicines || [],
        doses: workspace?.doses || [],
        prescriptions: workspace?.prescriptions || [],
        healthRecords: workspace?.healthRecords || [],
        emergencyContacts: workspace?.emergencyContacts || [],
        caregivers: workspace?.caregivers || [],
        caregiverAudit: workspace?.caregiverAudit || [],
        notifications: workspace?.notifications || [],
        settings: workspace?.settings || defaultSettings,
        activeReminderDose,
        toasts,
        dismissToast,
        pushToast,
        addMedicine,
        updateMedicine,
        setMedicineStatus,
        deleteMedicine,
        restockMedicine,
        markDoseTaken,
        markDoseMissed,
        markDoseSkipped,
        snoozeDose,
        triggerReminderModal,
        closeReminderModal,
        addPrescription,
        updatePrescription,
        deletePrescription,
        addHealthRecord,
        updateHealthRecord,
        deleteHealthRecord,
        addEmergencyContact,
        updateEmergencyContact,
        deleteEmergencyContact,
        inviteCaregiver,
        updateCaregiverPermissions,
        revokeCaregiver,
        markNotificationRead,
        markAllNotificationsRead,
        updateSettings,
        requestBrowserNotificationPermission,
        sendTestNotification,
      }}
    >
      {children}
    </MediCareContext.Provider>
  );
}

export function useMediCare(): MediCareContextValue {
  const ctx = useContext(MediCareContext);
  if (!ctx) throw new Error('useMediCare must be used inside MediCareProvider');
  return ctx;
}
