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
  const [activeReminderDoseId, setActiveReminderDoseId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const notifiedDoseIdsRef = useRef<Set<string>>(new Set());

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

  // Load workspace for authenticated user
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setWorkspace(null);
      setActiveReminderDoseId(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const loaded = loadWorkspaceData(user.uid) || createEmptyWorkspace(user.uid);
    const now = new Date();
    const nowIso = now.toISOString();
    const todayStr = formatDateInTimeZone(now, user.timeZone);
    const rangeEnd = addDaysToDateString(todayStr, 6);

    // Ensure active medicines have scheduled doses generated for today..+6 days
    let generated: DoseRecord[] = [];
    for (const med of loaded.medicines) {
      if (med.status === 'active') {
        const created = generateDosesForMedicine(
          med,
          todayStr,
          rangeEnd,
          [...loaded.doses, ...generated],
          nowIso,
          user.timeZone,
          todayStr,
        );
        generated = [...generated, ...created];
      }
    }

    const mergedDoses = [...loaded.doses, ...generated];
    const evaluated = evaluateDueAndMissedDoses(
      mergedDoses,
      nowIso,
      loaded.settings.missedGracePeriodMinutes,
    );

    const startupNotifications: AppNotification[] = [];
    for (const d of evaluated.newlyDue) {
      if (!notifiedDoseIdsRef.current.has(d.doseRecordId)) {
        notifiedDoseIdsRef.current.add(d.doseRecordId);
        startupNotifications.push({
          notificationId: generateId('ntf'),
          userId: user.uid,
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
      loaded.medicines,
      [...startupNotifications, ...loaded.notifications],
      todayStr,
      user.uid,
      nowIso,
    );

    const hydrated: UserWorkspaceData = {
      ...loaded,
      doses: evaluated.updatedDoses,
      notifications: [...startupNotifications, ...inventoryNotifs, ...loaded.notifications].slice(0, 60),
    };
    saveWorkspaceData(user.uid, hydrated);
    setWorkspace(hydrated);
    setLoading(false);
  }, [authReady, user]);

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
      if (!user) return;
      setWorkspace((prev) => {
        const base = prev || createEmptyWorkspace(user.uid);
        const next = updater(base);
        saveWorkspaceData(user.uid, next);
        return next;
      });
    },
    [user],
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
    if (!user || !workspace) return;

    const runCheck = () => {
      const now = new Date();
      const nowIso = now.toISOString();
      const todayStr = formatDateInTimeZone(now, user.timeZone);
      const { updatedDoses, newlyDue, newlyMissed } = evaluateDueAndMissedDoses(
        workspace.doses,
        nowIso,
        workspace.settings.missedGracePeriodMinutes,
      );

      const inventoryNotifs = collectInventoryNotifications(
        workspace.medicines,
        workspace.notifications,
        todayStr,
        user.uid,
        nowIso,
      );

      if (newlyDue.length > 0 || newlyMissed.length > 0 || inventoryNotifs.length > 0) {
        const newNotifs: AppNotification[] = [...inventoryNotifs];
        for (const d of newlyDue) {
          if (!notifiedDoseIdsRef.current.has(d.doseRecordId)) {
            notifiedDoseIdsRef.current.add(d.doseRecordId);
            newNotifs.push({
              notificationId: generateId('ntf'),
              userId: user.uid,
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
            userId: user.uid,
            title: `Missed dose: ${d.medicineName}`,
            message: `Scheduled for ${d.scheduledTime} on ${d.scheduledDate}.`,
            type: 'missed',
            read: false,
            doseRecordId: d.doseRecordId,
            medicineId: d.medicineId,
            createdAt: nowIso,
          });
          if (workspace.settings.browserNotificationsEnabled) {
            void dispatchSystemNotification(buildMissedDoseNotificationPayload(d));
          }
          void notifyCaregiversOfMissedDose(d, workspace);
        }

        if (newlyDue.length > 0 || newlyMissed.length > 0 || newNotifs.length > 0) {
          persistWorkspace((prev) => ({
            ...prev,
            doses: updatedDoses,
            notifications: [...newNotifs, ...prev.notifications].slice(0, 60),
          }));
        }

        if (newlyDue.length > 0 && workspace.settings.remindersEnabled) {
          setActiveReminderDoseId(newlyDue[0].doseRecordId);
          triggerSoundAndVoice(newlyDue[0], workspace.settings);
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
  }, [user, workspace, persistWorkspace, notifyCaregiversOfMissedDose, triggerSoundAndVoice]);

  const addMedicine = useCallback(
    (input: Omit<Medicine, 'medicineId' | 'userId' | 'createdAt' | 'updatedAt'>): Medicine => {
      const now = new Date();
      const nowIso = now.toISOString();
      const medicineId = generateId('med');
      const newMed: Medicine = {
        ...input,
        medicineId,
        userId: user!.uid,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const todayStr = formatDateInTimeZone(now, user?.timeZone);
      const rangeEnd = addDaysToDateString(todayStr, 6);

      persistWorkspace((prev) => {
        const generated = generateDosesForMedicine(
          newMed,
          todayStr,
          rangeEnd,
          prev.doses,
          nowIso,
          user?.timeZone,
        );
        return {
          ...prev,
          medicines: [newMed, ...prev.medicines],
          doses: [...prev.doses, ...generated],
        };
      });
      pushToast({ type: 'success', title: `${newMed.medicineName} added`, description: 'Scheduled doses generated.' });
      return newMed;
    },
    [user, persistWorkspace, pushToast],
  );

  const updateMedicine = useCallback(
    (medicineId: string, patch: Partial<Medicine>) => {
      const now = new Date();
      const nowIso = now.toISOString();
      const todayStr = formatDateInTimeZone(now, user?.timeZone);
      const rangeEnd = addDaysToDateString(todayStr, 6);

      persistWorkspace((prev) => {
        const nextMeds = prev.medicines.map((m) =>
          m.medicineId === medicineId ? { ...m, ...patch, updatedAt: nowIso } : m,
        );
        const updatedMed = nextMeds.find((m) => m.medicineId === medicineId);
        if (!updatedMed) return prev;

        // Preserve all historical doses (past dates or already resolved doses)
        // Only regenerate future unresolved doses >= todayStr if schedule changed
        const preservedDoses = prev.doses.filter((d) => {
          if (d.medicineId !== medicineId) return true;
          if (d.scheduledDate < todayStr) return true;
          if (d.status === 'taken' || d.status === 'missed' || d.status === 'skipped') return true;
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
                user?.timeZone,
                todayStr,
              )
            : [];

        return {
          ...prev,
          medicines: nextMeds,
          doses: [...preservedDoses, ...futureDoses],
        };
      });
      pushToast({ type: 'success', title: 'Medicine updated', description: 'Past dose history was preserved.' });
    },
    [user?.timeZone, persistWorkspace, pushToast],
  );

  const setMedicineStatus = useCallback(
    (medicineId: string, status: MedicineStatus) => {
      updateMedicine(medicineId, { status });
    },
    [updateMedicine],
  );

  const deleteMedicine = useCallback(
    (medicineId: string) => {
      persistWorkspace((prev) => ({
        ...prev,
        medicines: prev.medicines.filter((m) => m.medicineId !== medicineId),
        // Remove upcoming unresolved doses for deleted medicine; keep taken/missed history intact or clean?
        doses: prev.doses.filter(
          (d) =>
            d.medicineId !== medicineId ||
            d.status === 'taken' ||
            d.status === 'missed' ||
            d.status === 'skipped',
        ),
      }));
      pushToast({ type: 'info', title: 'Medicine removed' });
    },
    [persistWorkspace, pushToast],
  );

  const restockMedicine = useCallback(
    (medicineId: string, addedQuantity: number) => {
      const nowIso = new Date().toISOString();
      persistWorkspace((prev) => ({
        ...prev,
        medicines: prev.medicines.map((m) => {
          if (m.medicineId !== medicineId) return m;
          const nextQty = (m.remainingQuantity ?? 0) + addedQuantity;
          return { ...m, remainingQuantity: nextQty, updatedAt: nowIso };
        }),
      }));
      pushToast({ type: 'success', title: 'Refill quantity updated' });
    },
    [persistWorkspace, pushToast],
  );

  const markDoseTaken = useCallback(
    (doseRecordId: string, notes?: string) => {
      const nowIso = new Date().toISOString();
      let alreadyRecorded = false;

      persistWorkspace((prev) => {
        const target = prev.doses.find((d) => d.doseRecordId === doseRecordId);
        if (!target || target.status === 'taken') {
          alreadyRecorded = true;
          return prev;
        }

        const nextDoses = prev.doses.map((d) =>
          d.doseRecordId === doseRecordId
            ? {
                ...d,
                status: 'taken' as const,
                takenAt: nowIso,
                snoozedUntil: undefined,
                notes: notes ?? d.notes,
                updatedAt: nowIso,
              }
            : d,
        );

        const newNotifs: AppNotification[] = [];
        const nextMeds = prev.medicines.map((m) => {
          if (m.medicineId !== target.medicineId) return m;
          if (typeof m.remainingQuantity !== 'number') return m;
          const nextQty = Math.max(0, m.remainingQuantity - 1);
          const threshold = m.refillThreshold ?? 5;
          if (nextQty <= threshold && m.remainingQuantity > threshold) {
            newNotifs.push({
              notificationId: generateId('ntf'),
              userId: m.userId,
              title: `Refill reminder: ${m.medicineName}`,
              message: `${nextQty} remaining (threshold: ${threshold}).`,
              type: 'refill',
              read: false,
              medicineId: m.medicineId,
              createdAt: nowIso,
            });
          }
          return { ...m, remainingQuantity: nextQty, updatedAt: nowIso };
        });

        return {
          ...prev,
          doses: nextDoses,
          medicines: nextMeds,
          notifications: [...newNotifs, ...prev.notifications].slice(0, 60),
        };
      });

      if (!alreadyRecorded) {
        if (activeReminderDoseId === doseRecordId) {
          setActiveReminderDoseId(null);
        }
        pushToast({ type: 'success', title: 'Dose marked as taken' });
      }
    },
    [persistWorkspace, activeReminderDoseId, pushToast],
  );

  const markDoseMissed = useCallback(
    (doseRecordId: string, notes?: string) => {
      const nowIso = new Date().toISOString();
      persistWorkspace((prev) => {
        const target = prev.doses.find((d) => d.doseRecordId === doseRecordId);
        if (!target || target.status === 'taken' || target.status === 'missed') {
          return prev;
        }
        const updatedDose: DoseRecord = {
          ...target,
          status: 'missed',
          snoozedUntil: undefined,
          notes: notes ?? target.notes,
          updatedAt: nowIso,
        };
        void notifyCaregiversOfMissedDose(updatedDose, prev);
        return {
          ...prev,
          doses: prev.doses.map((d) => (d.doseRecordId === doseRecordId ? updatedDose : d)),
        };
      });
      if (activeReminderDoseId === doseRecordId) {
        setActiveReminderDoseId(null);
      }
      pushToast({ type: 'warning', title: 'Dose marked as missed' });
    },
    [persistWorkspace, activeReminderDoseId, notifyCaregiversOfMissedDose, pushToast],
  );

  const markDoseSkipped = useCallback(
    (doseRecordId: string, notes?: string) => {
      const nowIso = new Date().toISOString();
      persistWorkspace((prev) => ({
        ...prev,
        doses: prev.doses.map((d) =>
          d.doseRecordId === doseRecordId && d.status !== 'taken'
            ? { ...d, status: 'skipped' as const, notes: notes ?? d.notes, updatedAt: nowIso }
            : d,
        ),
      }));
      if (activeReminderDoseId === doseRecordId) {
        setActiveReminderDoseId(null);
      }
      pushToast({ type: 'info', title: 'Dose marked as skipped' });
    },
    [persistWorkspace, activeReminderDoseId, pushToast],
  );

  const snoozeDose = useCallback(
    (doseRecordId: string, minutes?: number) => {
      const duration = minutes ?? workspace?.settings.snoozeDurationMinutes ?? 10;
      const now = new Date();
      const nowIso = now.toISOString();
      const snoozedUntil = new Date(now.getTime() + duration * 60 * 1000).toISOString();

      persistWorkspace((prev) => ({
        ...prev,
        doses: prev.doses.map((d) =>
          d.doseRecordId === doseRecordId && d.status !== 'taken'
            ? {
                ...d,
                status: 'snoozed' as const,
                snoozedUntil,
                snoozeCount: d.snoozeCount + 1,
                updatedAt: nowIso,
              }
            : d,
        ),
      }));
      if (activeReminderDoseId === doseRecordId) {
        setActiveReminderDoseId(null);
      }
      pushToast({
        type: 'info',
        title: `Snoozed for ${duration} minutes`,
        description: `We'll remind you again at ${new Date(snoozedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
      });
    },
    [workspace?.settings.snoozeDurationMinutes, persistWorkspace, activeReminderDoseId, pushToast],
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
      const newRx: Prescription = {
        ...input,
        prescriptionId: generateId('rx'),
        userId: user!.uid,
        uploadedAt: new Date().toISOString(),
      };
      persistWorkspace((prev) => ({
        ...prev,
        prescriptions: [newRx, ...prev.prescriptions],
      }));
      pushToast({ type: 'success', title: 'Prescription saved securely' });
      return newRx;
    },
    [user, persistWorkspace, pushToast],
  );

  const updatePrescription = useCallback(
    (prescriptionId: string, patch: Partial<Prescription>) => {
      persistWorkspace((prev) => ({
        ...prev,
        prescriptions: prev.prescriptions.map((p) =>
          p.prescriptionId === prescriptionId ? { ...p, ...patch } : p,
        ),
      }));
      pushToast({ type: 'success', title: 'Prescription updated' });
    },
    [persistWorkspace, pushToast],
  );

  const deletePrescription = useCallback(
    (prescriptionId: string) => {
      persistWorkspace((prev) => ({
        ...prev,
        prescriptions: prev.prescriptions.filter((p) => p.prescriptionId !== prescriptionId),
      }));
      pushToast({ type: 'info', title: 'Prescription deleted' });
    },
    [persistWorkspace, pushToast],
  );

  const addHealthRecord = useCallback(
    (input: Omit<HealthRecord, 'recordId' | 'userId' | 'createdAt'>): HealthRecord => {
      const record: HealthRecord = {
        ...input,
        recordId: generateId('hr'),
        userId: user!.uid,
        createdAt: new Date().toISOString(),
      };
      persistWorkspace((prev) => ({
        ...prev,
        healthRecords: [record, ...prev.healthRecords],
      }));
      pushToast({ type: 'success', title: 'Health reading recorded' });
      return record;
    },
    [user, persistWorkspace, pushToast],
  );

  const updateHealthRecord = useCallback(
    (recordId: string, patch: Partial<HealthRecord>) => {
      persistWorkspace((prev) => ({
        ...prev,
        healthRecords: prev.healthRecords.map((r) =>
          r.recordId === recordId ? { ...r, ...patch } : r,
        ),
      }));
      pushToast({ type: 'success', title: 'Health record updated' });
    },
    [persistWorkspace, pushToast],
  );

  const deleteHealthRecord = useCallback(
    (recordId: string) => {
      persistWorkspace((prev) => ({
        ...prev,
        healthRecords: prev.healthRecords.filter((r) => r.recordId !== recordId),
      }));
      pushToast({ type: 'info', title: 'Health record deleted' });
    },
    [persistWorkspace, pushToast],
  );

  const addEmergencyContact = useCallback(
    (input: Omit<EmergencyContact, 'contactId' | 'userId' | 'createdAt'>) => {
      const contact: EmergencyContact = {
        ...input,
        contactId: generateId('ec'),
        userId: user!.uid,
        createdAt: new Date().toISOString(),
      };
      persistWorkspace((prev) => ({
        ...prev,
        emergencyContacts: [
          contact,
          ...prev.emergencyContacts.map((c) =>
            input.isPrimary ? { ...c, isPrimary: false } : c,
          ),
        ],
      }));
      pushToast({ type: 'success', title: 'Emergency contact saved' });
    },
    [user, persistWorkspace, pushToast],
  );

  const updateEmergencyContact = useCallback(
    (contactId: string, patch: Partial<EmergencyContact>) => {
      persistWorkspace((prev) => ({
        ...prev,
        emergencyContacts: prev.emergencyContacts.map((c) => {
          if (c.contactId === contactId) return { ...c, ...patch };
          return patch.isPrimary ? { ...c, isPrimary: false } : c;
        }),
      }));
      pushToast({ type: 'success', title: 'Emergency contact updated' });
    },
    [persistWorkspace, pushToast],
  );

  const deleteEmergencyContact = useCallback(
    (contactId: string) => {
      persistWorkspace((prev) => ({
        ...prev,
        emergencyContacts: prev.emergencyContacts.filter((c) => c.contactId !== contactId),
      }));
      pushToast({ type: 'info', title: 'Emergency contact removed' });
    },
    [persistWorkspace, pushToast],
  );

  const inviteCaregiver = useCallback(
    (input: {
      name: string;
      email: string;
      relationship: string;
      permissions: CaregiverPermissions;
    }): CaregiverAccess => {
      const nowIso = new Date().toISOString();
      const inviteCode = `MC-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const entry: CaregiverAccess = {
        caregiverId: generateId('cg'),
        userId: user!.uid,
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
        userId: user!.uid,
        caregiverName: entry.name,
        action: `Caregiver invited with ${Object.entries(input.permissions)
          .filter(([, v]) => v)
          .map(([k]) => k)
          .join(', ') || 'minimal'} permissions`,
        timestamp: nowIso,
      };
      persistWorkspace((prev) => ({
        ...prev,
        caregivers: [entry, ...prev.caregivers],
        caregiverAudit: [audit, ...prev.caregiverAudit].slice(0, 50),
      }));
      pushToast({ type: 'success', title: `Caregiver access granted to ${entry.name}` });
      return entry;
    },
    [user, persistWorkspace, pushToast],
  );

  const updateCaregiverPermissions = useCallback(
    (caregiverId: string, permissions: CaregiverPermissions) => {
      const nowIso = new Date().toISOString();
      persistWorkspace((prev) => {
        const target = prev.caregivers.find((c) => c.caregiverId === caregiverId);
        const audit: CaregiverAuditEntry[] = target
          ? [
              {
                auditId: generateId('aud'),
                userId: prev.settings.userId,
                caregiverName: target.name,
                action: 'Updated caregiver permission settings',
                timestamp: nowIso,
              },
              ...prev.caregiverAudit,
            ].slice(0, 50)
          : prev.caregiverAudit;
        return {
          ...prev,
          caregivers: prev.caregivers.map((c) =>
            c.caregiverId === caregiverId ? { ...c, permissions, updatedAt: nowIso } : c,
          ),
          caregiverAudit: audit,
        };
      });
      pushToast({ type: 'success', title: 'Caregiver permissions updated' });
    },
    [persistWorkspace, pushToast],
  );

  const revokeCaregiver = useCallback(
    (caregiverId: string) => {
      const nowIso = new Date().toISOString();
      persistWorkspace((prev) => {
        const target = prev.caregivers.find((c) => c.caregiverId === caregiverId);
        const audit: CaregiverAuditEntry[] = target
          ? [
              {
                auditId: generateId('aud'),
                userId: prev.settings.userId,
                caregiverName: target.name,
                action: 'Revoked caregiver access immediately',
                timestamp: nowIso,
              },
              ...prev.caregiverAudit,
            ].slice(0, 50)
          : prev.caregiverAudit;
        return {
          ...prev,
          caregivers: prev.caregivers.map((c) =>
            c.caregiverId === caregiverId ? { ...c, status: 'revoked' as const, updatedAt: nowIso } : c,
          ),
          caregiverAudit: audit,
        };
      });
      pushToast({ type: 'info', title: 'Caregiver access revoked' });
    },
    [persistWorkspace, pushToast],
  );

  const markNotificationRead = useCallback(
    (notificationId: string) => {
      persistWorkspace((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.notificationId === notificationId ? { ...n, read: true } : n,
        ),
      }));
    },
    [persistWorkspace],
  );

  const markAllNotificationsRead = useCallback(() => {
    persistWorkspace((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, [persistWorkspace]);

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      const nowIso = new Date().toISOString();
      persistWorkspace((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
          updatedAt: nowIso,
        },
      }));
      pushToast({ type: 'success', title: 'Preferences saved' });
    },
    [persistWorkspace, pushToast],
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
    if (!user) return;
    const nowIso = new Date().toISOString();
    const currentSettings = workspace?.settings;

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

    persistWorkspace((prev) => ({
      ...prev,
      notifications: [
        {
          notificationId: generateId('ntf'),
          userId: user.uid,
          title: 'Test notification triggered',
          message: dispatched
            ? 'System notification and in-app alert center are working.'
            : 'In-app notification logged. Enable browser permission for desktop/device banners.',
          type: 'system' as const,
          read: false,
          createdAt: nowIso,
        },
        ...prev.notifications,
      ].slice(0, 60),
    }));

    pushToast({
      type: dispatched ? 'success' : 'info',
      title: dispatched ? 'Test notification sent' : 'In-app test notification logged',
      description: dispatched
        ? 'Check your desktop or device notification tray.'
        : 'Allow browser notification permission to see OS-level banners.',
    });
  }, [user, workspace?.settings, updateSettings, persistWorkspace, pushToast]);

  const activeReminderDose = useMemo(() => {
    if (!activeReminderDoseId || !workspace) return null;
    return workspace.doses.find((d) => d.doseRecordId === activeReminderDoseId) || null;
  }, [activeReminderDoseId, workspace]);

  const defaultSettings = useMemo(
    () => createDefaultSettings(user?.uid || 'guest'),
    [user?.uid],
  );

  return (
    <MediCareContext.Provider
      value={{
        loading,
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
