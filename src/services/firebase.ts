import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile as updateFirebaseAuthProfile,
  type Auth,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { getDatabase, type Database } from 'firebase/database';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import {
  buildFirebaseConfigFromEnv,
  mapFirebaseAuthError,
  type FirebaseAuthUserPayload,
} from '../utils/firebaseAuthHelpers';

const parsedConfig = buildFirebaseConfigFromEnv({
  VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
  VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  VITE_FIREBASE_DATABASE_URL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_STORAGE_BUCKET: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  VITE_FIREBASE_MESSAGING_SENDER_ID: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID,
  VITE_FIREBASE_MEASUREMENT_ID: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
});

const preferFirestore = import.meta.env.VITE_FIREBASE_USE_FIRESTORE === 'true';

export let firebaseApp: FirebaseApp | null = null;
export let firebaseAuth: Auth | null = null;
export let firestoreDb: Firestore | null = null;
export let realtimeDb: Database | null = null;
export let firebaseStorage: FirebaseStorage | null = null;

if (parsedConfig.isConfigured && parsedConfig.options) {
  firebaseApp = getApps().length > 0 ? getApp() : initializeApp(parsedConfig.options);
  firebaseAuth = getAuth(firebaseApp);

  // Initialize Realtime Database first when databaseURL is configured so RTDB is used directly
  // without opening failing Firestore WebChannel connections when Firestore isn't provisioned.
  if (parsedConfig.options.databaseURL) {
    try {
      realtimeDb = getDatabase(firebaseApp, parsedConfig.options.databaseURL);
    } catch {
      realtimeDb = null;
    }
  }

  if (preferFirestore || !realtimeDb) {
    try {
      firestoreDb = initializeFirestore(firebaseApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      try {
        firestoreDb = getFirestore(firebaseApp);
      } catch {
        firestoreDb = null;
      }
    }
  }

  if (parsedConfig.options.storageBucket) {
    try {
      firebaseStorage = getStorage(firebaseApp);
    } catch {
      firebaseStorage = null;
    }
  }
}

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const activeFirebaseDatabaseMode: 'rtdb' | 'firestore' | 'local' = realtimeDb && !preferFirestore
  ? 'rtdb'
  : firestoreDb
    ? 'firestore'
    : realtimeDb
      ? 'rtdb'
      : 'local';

export const isFirebaseAuthConfigured = Boolean(firebaseAuth);
export const isFirebaseDbConfigured = Boolean(firestoreDb || realtimeDb);
export const hasRealtimeDbConfig = Boolean(realtimeDb);
export const hasStorageConfig = Boolean(firebaseStorage);
export const firebaseProjectId = parsedConfig.options?.projectId || null;

function currentHostname(): string | undefined {
  return typeof window !== 'undefined' ? window.location.hostname : undefined;
}

function toFirebaseAuthPayload(user: User): FirebaseAuthUserPayload {
  const isGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    provider: isGoogle ? 'google' : 'password',
  };
}

export async function signInWithGooglePopup(): Promise<{
  ok: boolean;
  user?: FirebaseAuthUserPayload;
  redirected?: boolean;
  error?: string;
}> {
  if (!firebaseAuth) {
    return {
      ok: false,
      error: 'Authentication is not configured. Add your VITE_FIREBASE_* environment variables.',
    };
  }

  try {
    await setPersistence(firebaseAuth, browserLocalPersistence);
    const result = await signInWithPopup(firebaseAuth, googleProvider);
    return { ok: true, user: toFirebaseAuthPayload(result.user) };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';

    if (
      code === 'auth/popup-blocked' &&
      typeof window !== 'undefined' &&
      window.self === window.top
    ) {
      try {
        await signInWithRedirect(firebaseAuth, googleProvider);
        return { ok: true, redirected: true };
      } catch (redirectErr) {
        return {
          ok: false,
          error: mapFirebaseAuthError(redirectErr, currentHostname()),
        };
      }
    }

    return {
      ok: false,
      error: mapFirebaseAuthError(err, currentHostname()),
    };
  }
}

export async function signInWithEmailFirebase(
  email: string,
  password: string,
  rememberMe: boolean,
): Promise<{ ok: boolean; user?: FirebaseAuthUserPayload; error?: string }> {
  if (!firebaseAuth) {
    return {
      ok: false,
      error: 'Authentication is not configured. Add your VITE_FIREBASE_* environment variables.',
    };
  }
  try {
    await setPersistence(
      firebaseAuth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence,
    );
    const result = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
    return { ok: true, user: toFirebaseAuthPayload(result.user) };
  } catch (err) {
    return { ok: false, error: mapFirebaseAuthError(err, currentHostname()) };
  }
}

export async function registerWithEmailFirebase(
  fullName: string,
  email: string,
  password: string,
): Promise<{ ok: boolean; user?: FirebaseAuthUserPayload; error?: string }> {
  if (!firebaseAuth) {
    return {
      ok: false,
      error: 'Authentication is not configured. Add your VITE_FIREBASE_* environment variables.',
    };
  }
  try {
    await setPersistence(firebaseAuth, browserLocalPersistence);
    const cred = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
    if (fullName.trim()) {
      await updateFirebaseAuthProfile(cred.user, { displayName: fullName.trim() });
    }
    return { ok: true, user: toFirebaseAuthPayload(cred.user) };
  } catch (err) {
    return { ok: false, error: mapFirebaseAuthError(err, currentHostname()) };
  }
}

export async function sendPasswordResetFirebase(
  email: string,
): Promise<{ ok: boolean; message: string }> {
  if (!firebaseAuth) {
    return {
      ok: false,
      message: 'Authentication is not configured. Add your VITE_FIREBASE_* environment variables.',
    };
  }
  try {
    await sendPasswordResetEmail(firebaseAuth, email.trim());
    return {
      ok: true,
      message: `Password reset link sent to ${email.trim()}. Check your inbox and spam folder.`,
    };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/user-not-found') {
      return {
        ok: true,
        message: 'If an account matches this email, a password reset link has been sent.',
      };
    }
    return {
      ok: false,
      message: mapFirebaseAuthError(err, currentHostname()),
    };
  }
}

export async function changePasswordFirebase(
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean; error?: string }> {
  const currentUser = firebaseAuth?.currentUser;
  if (!currentUser || !currentUser.email) {
    return { ok: false, error: 'No active email/password session found.' };
  }
  try {
    const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
    await reauthenticateWithCredential(currentUser, credential);
    await updatePassword(currentUser, newPassword);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mapFirebaseAuthError(err, currentHostname()) };
  }
}

export async function syncFirebaseDisplayName(fullName: string): Promise<void> {
  const currentUser = firebaseAuth?.currentUser;
  if (!currentUser || !fullName.trim()) return;
  try {
    await updateFirebaseAuthProfile(currentUser, { displayName: fullName.trim() });
  } catch (err) {
    console.warn('Unable to sync display name to Firebase Auth:', err);
  }
}

export async function resolveGoogleRedirectResult(): Promise<{
  user: FirebaseAuthUserPayload | null;
  error?: string;
}> {
  if (!firebaseAuth) return { user: null };
  try {
    const result = await getRedirectResult(firebaseAuth);
    return { user: result?.user ? toFirebaseAuthPayload(result.user) : null };
  } catch (err) {
    return { user: null, error: mapFirebaseAuthError(err, currentHostname()) };
  }
}

export function subscribeToFirebaseAuthState(
  callback: (user: FirebaseAuthUserPayload | null) => void,
): Unsubscribe {
  if (!firebaseAuth) {
    return () => {};
  }
  return onAuthStateChanged(firebaseAuth, (fbUser) => {
    callback(fbUser ? toFirebaseAuthPayload(fbUser) : null);
  });
}

export async function signOutFirebase(): Promise<void> {
  if (!firebaseAuth) return;
  try {
    await signOut(firebaseAuth);
  } catch (err) {
    console.warn('Firebase signOut error:', err);
  }
}

export async function deleteCurrentFirebaseUser(): Promise<void> {
  if (!firebaseAuth?.currentUser) return;
  try {
    await deleteUser(firebaseAuth.currentUser);
  } catch {
    await signOutFirebase();
  }
}
