import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  deleteUser,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import {
  buildFirebaseConfigFromEnv,
  mapFirebaseAuthError,
  type GoogleUserPayload,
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

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;

if (parsedConfig.isConfigured && parsedConfig.options) {
  firebaseApp = getApps().length > 0 ? getApp() : initializeApp(parsedConfig.options);
  firebaseAuth = getAuth(firebaseApp);
}

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const isFirebaseAuthConfigured = Boolean(firebaseAuth);

function toGoogleUserPayload(user: User): GoogleUserPayload {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
  };
}

export async function signInWithGooglePopup(): Promise<{
  ok: boolean;
  user?: GoogleUserPayload;
  redirected?: boolean;
  error?: string;
}> {
  if (!firebaseAuth) {
    return {
      ok: false,
      error: 'Google Sign-In is not configured. Check your VITE_FIREBASE_* environment variables.',
    };
  }

  try {
    const result = await signInWithPopup(firebaseAuth, googleProvider);
    return { ok: true, user: toGoogleUserPayload(result.user) };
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
          error: mapFirebaseAuthError(redirectErr, window.location.hostname),
        };
      }
    }

    const hostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
    return {
      ok: false,
      error: mapFirebaseAuthError(err, hostname),
    };
  }
}

export async function resolveGoogleRedirectResult(): Promise<{
  user: GoogleUserPayload | null;
  error?: string;
}> {
  if (!firebaseAuth) return { user: null };
  try {
    const result = await getRedirectResult(firebaseAuth);
    return { user: result?.user ? toGoogleUserPayload(result.user) : null };
  } catch (err) {
    const hostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
    return { user: null, error: mapFirebaseAuthError(err, hostname) };
  }
}

export function subscribeToFirebaseAuthState(
  callback: (user: GoogleUserPayload | null) => void,
): Unsubscribe {
  if (!firebaseAuth) {
    return () => {};
  }
  return onAuthStateChanged(firebaseAuth, (fbUser) => {
    callback(fbUser ? toGoogleUserPayload(fbUser) : null);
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
