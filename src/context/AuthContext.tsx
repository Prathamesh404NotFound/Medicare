import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { LanguageCode, UserProfile } from '../types';
import { buildDemoSeedData, DEMO_USER_ID } from '../constants/demoData';
import {
  deleteWorkspaceData,
  loadAccounts,
  loadActiveSession,
  saveAccounts,
  saveActiveSession,
  saveWorkspaceData,
  createEmptyWorkspace,
  loadWorkspaceData,
} from '../services/storageService';
import { generateId, hashPassword, verifyPassword } from '../utils/crypto';
import { setAppLanguage } from '../i18n';

interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  dateOfBirth: string;
  gender?: string;
  phone?: string;
  preferredLanguage: LanguageCode;
}

interface AuthContextValue {
  user: UserProfile | null;
  authReady: boolean;
  isDemo: boolean;
  login: (email: string, password: string, rememberMe: boolean) => Promise<{ ok: boolean; error?: string }>;
  loginDemo: () => void;
  register: (payload: RegisterPayload) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  deleteAccount: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const session = loadActiveSession();
    if (session) {
      if (session.isDemo || session.uid === DEMO_USER_ID) {
        const seed = buildDemoSeedData();
        const existingWorkspace = loadWorkspaceData(DEMO_USER_ID);
        if (!existingWorkspace) {
          saveWorkspaceData(DEMO_USER_ID, {
            medicines: seed.medicines,
            doses: seed.doses,
            prescriptions: seed.prescriptions,
            healthRecords: seed.healthRecords,
            emergencyContacts: seed.emergencyContacts,
            caregivers: seed.caregivers,
            caregiverAudit: seed.caregiverAudit,
            notifications: seed.notifications,
            settings: seed.settings,
          });
        }
        setUser(seed.profile);
        setAppLanguage(seed.profile.preferredLanguage);
      } else {
        const accounts = loadAccounts();
        const matched = accounts.find((a) => a.uid === session.uid);
        if (matched) {
          setUser(matched.profile);
          setAppLanguage(matched.profile.preferredLanguage);
        } else {
          saveActiveSession(null);
        }
      }
    }
    setAuthReady(true);
  }, []);

  const loginDemo = useCallback(() => {
    const seed = buildDemoSeedData();
    saveWorkspaceData(DEMO_USER_ID, {
      medicines: seed.medicines,
      doses: seed.doses,
      prescriptions: seed.prescriptions,
      healthRecords: seed.healthRecords,
      emergencyContacts: seed.emergencyContacts,
      caregivers: seed.caregivers,
      caregiverAudit: seed.caregiverAudit,
      notifications: seed.notifications,
      settings: seed.settings,
    });
    saveActiveSession({ uid: DEMO_USER_ID, isDemo: true, rememberMe: false });
    setUser(seed.profile);
    setAppLanguage(seed.profile.preferredLanguage);
  }, []);

  const login = useCallback(async (email: string, password: string, rememberMe: boolean) => {
    const normalized = email.trim().toLowerCase();
    const accounts = loadAccounts();
    const matched = accounts.find((a) => a.email.toLowerCase() === normalized);
    if (!matched) {
      return { ok: false, error: 'Invalid email or password. Please check your credentials.' };
    }
    const valid = await verifyPassword(password, matched.passwordHash);
    if (!valid) {
      return { ok: false, error: 'Invalid email or password. Please check your credentials.' };
    }
    if (!loadWorkspaceData(matched.uid)) {
      saveWorkspaceData(matched.uid, createEmptyWorkspace(matched.uid));
    }
    saveActiveSession({ uid: matched.uid, isDemo: false, rememberMe });
    setUser(matched.profile);
    setAppLanguage(matched.profile.preferredLanguage);
    return { ok: true };
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const normalized = payload.email.trim().toLowerCase();
    const accounts = loadAccounts();
    if (accounts.some((a) => a.email.toLowerCase() === normalized)) {
      return { ok: false, error: 'An account with this email address already exists.' };
    }

    const uid = generateId('usr');
    const nowIso = new Date().toISOString();
    const passwordHash = await hashPassword(payload.password);
    const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

    const profile: UserProfile = {
      uid,
      fullName: payload.fullName.trim(),
      email: normalized,
      dateOfBirth: payload.dateOfBirth,
      gender: payload.gender?.trim() || undefined,
      phone: payload.phone?.trim() || undefined,
      preferredLanguage: payload.preferredLanguage,
      timeZone: detectedTz,
      onboardingCompleted: false,
      isDemo: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    saveAccounts([...accounts, { uid, email: normalized, passwordHash, profile }]);
    saveWorkspaceData(uid, createEmptyWorkspace(uid));
    saveActiveSession({ uid, isDemo: false, rememberMe: true });
    setUser(profile);
    setAppLanguage(payload.preferredLanguage);
    return { ok: true };
  }, []);

  const logout = useCallback(() => {
    saveActiveSession(null);
    setUser(null);
    document.documentElement.classList.remove('dark');
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated: UserProfile = {
        ...prev,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      if (patch.preferredLanguage) {
        setAppLanguage(patch.preferredLanguage);
      }
      if (!prev.isDemo) {
        const accounts = loadAccounts();
        const next = accounts.map((a) => (a.uid === prev.uid ? { ...a, profile: updated } : a));
        saveAccounts(next);
      }
      return updated;
    });
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!user) return { ok: false, error: 'No active session.' };
      if (user.isDemo) {
        return { ok: false, error: 'Password cannot be modified in Demo Mode.' };
      }
      const accounts = loadAccounts();
      const idx = accounts.findIndex((a) => a.uid === user.uid);
      if (idx === -1) return { ok: false, error: 'Account record not found.' };
      const valid = await verifyPassword(currentPassword, accounts[idx].passwordHash);
      if (!valid) return { ok: false, error: 'Current password is incorrect.' };
      const newHash = await hashPassword(newPassword);
      accounts[idx] = { ...accounts[idx], passwordHash: newHash };
      saveAccounts(accounts);
      return { ok: true };
    },
    [user],
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    const normalized = email.trim().toLowerCase();
    const accounts = loadAccounts();
    const exists = accounts.some((a) => a.email.toLowerCase() === normalized);
    if (!exists) {
      return {
        ok: true,
        message: 'If an account matches this email, password reset instructions have been prepared (note: email delivery requires Firebase Auth configuration).',
      };
    }
    return {
      ok: true,
      message: 'Password reset instructions prepared for your registered email. In local-only mode, you can also update your password in Settings after signing in.',
    };
  }, []);

  const deleteAccount = useCallback(() => {
    if (!user) return;
    if (!user.isDemo) {
      const accounts = loadAccounts().filter((a) => a.uid !== user.uid);
      saveAccounts(accounts);
    }
    deleteWorkspaceData(user.uid);
    saveActiveSession(null);
    setUser(null);
    document.documentElement.classList.remove('dark');
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isDemo: Boolean(user?.isDemo),
        login,
        loginDemo,
        register,
        logout,
        updateProfile,
        changePassword,
        requestPasswordReset,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
