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

export interface FirebaseAuthUserPayload {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  provider: 'google' | 'password';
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
      return 'This sign-in provider is not enabled in Firebase Authentication yet. Enable Google and Email/Password under Firebase Console -> Authentication -> Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials or continue with Google.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in or using Continue with Google.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 8 characters with letters and numbers.';
    case 'auth/requires-recent-login':
      return 'For your security, please sign out and sign back in before completing this action.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to authentication. Check your connection and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    case 'auth/too-many-requests':
      return 'Too many authentication attempts. Please wait a moment and try again.';
    default:
      return rawMessage || 'Authentication request failed. Please try again.';
  }
}

export function mergeFirebaseUserProfile(
  fbUser: FirebaseAuthUserPayload,
  existingProfile: UserProfile | null,
  options?: {
    fullNameOverride?: string;
    dateOfBirth?: string;
    phone?: string;
    preferredLanguage?: LanguageCode;
    timeZone?: string;
    nowIso?: string;
  },
): UserProfile {
  const nowIso = options?.nowIso || new Date().toISOString();
  const normalizedEmail = (fbUser.email || existingProfile?.email || '').trim().toLowerCase();
  const emailHandle = normalizedEmail.includes('@') ? normalizedEmail.split('@')[0] : '';
  const existingName = existingProfile?.fullName?.trim();
  const isPlaceholderExisting =
    !existingName || existingName === emailHandle || existingName === 'MediCare User';
  const fallbackName =
    options?.fullNameOverride?.trim() ||
    (!isPlaceholderExisting ? existingName : fbUser.displayName?.trim() || existingName) ||
    fbUser.displayName?.trim() ||
    emailHandle ||
    'MediCare User';

  return {
    uid: fbUser.uid,
    fullName: fallbackName,
    email: normalizedEmail,
    dateOfBirth: options?.dateOfBirth || existingProfile?.dateOfBirth || '',
    gender: existingProfile?.gender,
    phone: options?.phone?.trim() || existingProfile?.phone,
    preferredLanguage: options?.preferredLanguage || existingProfile?.preferredLanguage || 'en',
    timeZone: options?.timeZone || existingProfile?.timeZone || 'UTC',
    emergencyContactName: existingProfile?.emergencyContactName,
    emergencyContactPhone: existingProfile?.emergencyContactPhone,
    profileImage: existingProfile?.profileImage || fbUser.photoURL || undefined,
    authProvider: fbUser.provider,
    onboardingCompleted: true,
    createdAt: existingProfile?.createdAt || nowIso,
    updatedAt: nowIso,
  };
}
