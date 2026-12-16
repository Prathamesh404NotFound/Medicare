import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { LanguageCode, UserProfile } from '../types';
import {
  createEmptyWorkspace,
  deleteUserProfile,
  deleteWorkspaceData,
  loadUserProfile,
  loadWorkspaceData,
  saveUserProfile,
  saveWorkspaceData,
} from '../services/storageService';
import {
  changePasswordFirebase,
  deleteCurrentFirebaseUser,
  isFirebaseAuthConfigured,
  registerWithEmailFirebase,
  resolveGoogleRedirectResult,
  sendPasswordResetFirebase,
  signInWithEmailFirebase,
  signInWithGooglePopup,
  signOutFirebase,
  subscribeToFirebaseAuthState,
  syncFirebaseDisplayName,
} from '../services/firebase';
import {
  deleteAllUserDatabaseData,
  loadCloudUserProfile,
  saveCloudUserProfile,
} from '../services/databaseService';
import {
  mergeFirebaseUserProfile,
  type FirebaseAuthUserPayload,
} from '../utils/firebaseAuthHelpers';
import i18n, { setAppLanguage } from '../i18n';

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
  authConfigured: boolean;
  login: (email: string, password: string, rememberMe: boolean) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string; redirected?: boolean }>;
  register: (payload: RegisterPayload) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const hydrateFirebaseUser = useCallback(
    (
      fbUser: FirebaseAuthUserPayload,
      overrides?: {
        fullNameOverride?: string;
        dateOfBirth?: string;
        phone?: string;
        preferredLanguage?: LanguageCode;
      },
    ) => {
      const existingProfile = loadUserProfile(fbUser.uid);
      const currentLang = (
        i18n.language === 'hi' || i18n.language === 'mr' ? i18n.language : 'en'
      ) as LanguageCode;
      const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

      const profile = mergeFirebaseUserProfile(fbUser, existingProfile, {
        fullNameOverride: overrides?.fullNameOverride,
        dateOfBirth: overrides?.dateOfBirth,
        phone: overrides?.phone,
        preferredLanguage: overrides?.preferredLanguage || existingProfile?.preferredLanguage || currentLang,
        timeZone: existingProfile?.timeZone || detectedTz,
      });

      saveUserProfile(profile);
      if (!loadWorkspaceData(profile.uid)) {
        saveWorkspaceData(profile.uid, createEmptyWorkspace(profile.uid));
      }
      setUser(profile);
      setAppLanguage(profile.preferredLanguage);

      // Sync profile with Firebase cloud database asynchronously
      void (async () => {
        const cloudProfile = await loadCloudUserProfile(fbUser.uid);
        if (cloudProfile) {
          const mergedCloud = mergeFirebaseUserProfile(fbUser, cloudProfile, {
            fullNameOverride: overrides?.fullNameOverride,
            dateOfBirth: overrides?.dateOfBirth,
            phone: overrides?.phone,
            preferredLanguage:
              overrides?.preferredLanguage || cloudProfile.preferredLanguage || currentLang,
            timeZone: cloudProfile.timeZone || detectedTz,
          });
          saveUserProfile(mergedCloud);
          setUser((curr) => (curr?.uid === fbUser.uid ? mergedCloud : curr));
          setAppLanguage(mergedCloud.preferredLanguage);
          if (overrides) {
            await saveCloudUserProfile(mergedCloud);
          }
        } else {
          await saveCloudUserProfile(profile);
        }
      })();

      return profile;
    },
    [],
  );

  useEffect(() => {
    let active = true;

    // Clean up any legacy demo/local-password storage keys from earlier versions
    try {
      localStorage.removeItem('medicare_accounts_v1');
      localStorage.removeItem('medicare_active_session_v1');
      sessionStorage.removeItem('medicare_active_session_v1');
      localStorage.removeItem('medicare_contact_submissions_v1');
    } catch {
      // ignore storage access issues
    }

    if (!isFirebaseAuthConfigured) {
      setAuthReady(true);
      return;
    }

    void resolveGoogleRedirectResult().then((res) => {
      if (!active) return;
      if (res.user) {
        hydrateFirebaseUser(res.user);
      }
    });

    const unsubscribe = subscribeToFirebaseAuthState((fbUser) => {
      if (!active) return;
      if (fbUser) {
        hydrateFirebaseUser(fbUser);
      } else {
        setUser(null);
      }
      setAuthReady(true);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [hydrateFirebaseUser]);

  const login = useCallback(
    async (email: string, password: string, rememberMe: boolean) => {
      const res = await signInWithEmailFirebase(email, password, rememberMe);
      if (!res.ok || !res.user) {
        return { ok: false, error: res.error || 'Unable to sign in.' };
      }
      hydrateFirebaseUser(res.user);
      return { ok: true };
    },
    [hydrateFirebaseUser],
  );

  const loginWithGoogle = useCallback(async () => {
    const res = await signInWithGooglePopup();
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    if (res.redirected) {
      return { ok: true, redirected: true };
    }
    if (!res.user) {
      return { ok: false, error: 'Google sign-in did not return an account profile.' };
    }
    hydrateFirebaseUser(res.user);
    return { ok: true };
  }, [hydrateFirebaseUser]);

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const res = await registerWithEmailFirebase(payload.fullName, payload.email, payload.password);
      if (!res.ok || !res.user) {
        return { ok: false, error: res.error || 'Unable to create account.' };
      }
      hydrateFirebaseUser(res.user, {
        fullNameOverride: payload.fullName,
        dateOfBirth: payload.dateOfBirth,
        phone: payload.phone,
        preferredLanguage: payload.preferredLanguage,
      });
      return { ok: true };
    },
    [hydrateFirebaseUser],
  );

  const logout = useCallback(() => {
    setUser(null);
    document.documentElement.classList.remove('dark');
    void signOutFirebase();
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
      if (patch.fullName && patch.fullName !== prev.fullName) {
        void syncFirebaseDisplayName(patch.fullName);
      }
      saveUserProfile(updated);
      void saveCloudUserProfile(updated);
      return updated;
    });
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!user) return { ok: false, error: 'No active session.' };
      if (user.authProvider === 'google') {
        return {
          ok: false,
          error: 'This account is signed in with Google (Gmail). Manage your password in your Google Account.',
        };
      }
      return changePasswordFirebase(currentPassword, newPassword);
    },
    [user],
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    return sendPasswordResetFirebase(email);
  }, []);

  const deleteAccount = useCallback(async () => {
    if (!user) return;
    const uid = user.uid;
    deleteUserProfile(uid);
    deleteWorkspaceData(uid);
    setUser(null);
    document.documentElement.classList.remove('dark');
    await deleteAllUserDatabaseData(uid);
    await deleteCurrentFirebaseUser();
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        authConfigured: isFirebaseAuthConfigured,
        login,
        loginWithGoogle,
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
