import type { LanguageCode, UserProfile } from '../types';

export interface FirebaseEnvValues {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_DATABASE_URL?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_MEASUREMENT_ID?: string;
}

export interface ParsedFirebaseConfig {
  isConfigured: boolean;
  options: {
    apiKey: string;
    authDomain: string;
    databaseURL?: string;
    projectId: string;
    storageBucket?: string;
    messagingSenderId?: string;
    appId: string;
    measurementId?: string;
  } | null;
}

export interface GoogleUserPayload {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

function cleanEnvValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function buildFirebaseConfigFromEnv(env: FirebaseEnvValues): ParsedFirebaseConfig {
  const apiKey = cleanEnvValue(env.VITE_FIREBASE_API_KEY);
  const authDomain = cleanEnvValue(env.VITE_FIREBASE_AUTH_DOMAIN);
  const projectId = cleanEnvValue(env.VITE_FIREBASE_PROJECT_ID);
  const appId = cleanEnvValue(env.VITE_FIREBASE_APP_ID);

  if (!apiKey || !authDomain || !projectId || !appId) {
    return { isConfigured: false, options: null };
  }

  const databaseURL = cleanEnvValue(env.VITE_FIREBASE_DATABASE_URL);
  const storageBucket = cleanEnvValue(env.VITE_FIREBASE_STORAGE_BUCKET);
  const messagingSenderId = cleanEnvValue(env.VITE_FIREBASE_MESSAGING_SENDER_ID);
  const measurementId = cleanEnvValue(env.VITE_FIREBASE_MEASUREMENT_ID);

  return {
    isConfigured: true,
    options: {
      apiKey,
      authDomain,
      projectId,
      appId,
      ...(databaseURL ? { databaseURL } : {}),
      ...(storageBucket ? { storageBucket } : {}),
      ...(messagingSenderId ? { messagingSenderId } : {}),
      ...(measurementId ? { measurementId } : {}),
    },
  };
}

export function mapFirebaseAuthError(error: unknown, hostname?: string): string {
  const errObj =
    typeof error === 'object' && error !== null
      ? (error as { code?: unknown; message?: unknown })
      : null;
  const code = typeof errObj?.code === 'string' ? errObj.code : '';
  const rawMessage =
    typeof errObj?.message === 'string'
      ? errObj.message
      : typeof error === 'string'
        ? error
        : '';

  const normalizedCode = code || (rawMessage.match(/auth\/[a-z-]+/i)?.[0] ?? '').toLowerCase();

  switch (normalizedCode) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled before completing. Please try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window is already open. Please finish or close it and try again.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
    case 'auth/unauthorized-domain': {
      const hostHint = hostname ? ` (${hostname})` : '';
      return `This domain${hostHint} is not authorized in Firebase Authentication. Add it under Firebase Console -> Authentication -> Settings -> Authorized domains.`;
    }
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is not enabled in Firebase Authentication yet. Enable the Google provider in Firebase Console -> Authentication -> Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Google Sign-In. Check your connection and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/user-disabled':
      return 'This Google account has been disabled in Firebase Authentication.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please wait a moment and try again.';
    default:
      return rawMessage || 'Unable to sign in with Google right now. Please try again.';
  }
}

export function mergeGoogleUserProfile(
  fbUser: GoogleUserPayload,
  existingProfile: UserProfile | null,
  options?: {
    preferredLanguage?: LanguageCode;
    timeZone?: string;
    nowIso?: string;
  },
): UserProfile {
  const nowIso = options?.nowIso || new Date().toISOString();
  const normalizedEmail = (fbUser.email || existingProfile?.email || '').trim().toLowerCase();
  const emailHandle = normalizedEmail.includes('@') ? normalizedEmail.split('@')[0] : '';
  const fallbackName = fbUser.displayName?.trim() || emailHandle || 'MediCare User';

  return {
    uid: fbUser.uid,
    fullName: existingProfile?.fullName?.trim() || fallbackName,
    email: normalizedEmail,
    dateOfBirth: existingProfile?.dateOfBirth || '',
    gender: existingProfile?.gender,
    phone: existingProfile?.phone,
    preferredLanguage: existingProfile?.preferredLanguage || options?.preferredLanguage || 'en',
    timeZone: existingProfile?.timeZone || options?.timeZone || 'UTC',
    emergencyContactName: existingProfile?.emergencyContactName,
    emergencyContactPhone: existingProfile?.emergencyContactPhone,
    profileImage: existingProfile?.profileImage || fbUser.photoURL || undefined,
    authProvider: 'google',
    onboardingCompleted: true,
    isDemo: false,
    createdAt: existingProfile?.createdAt || nowIso,
    updatedAt: nowIso,
  };
}
