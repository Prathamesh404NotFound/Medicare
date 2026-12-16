import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFirebaseConfigFromEnv,
  mapFirebaseAuthError,
  mergeFirebaseUserProfile,
} from './firebaseAuthHelpers';
import type { UserProfile } from '../types';

test('buildFirebaseConfigFromEnv requires core Firebase web config fields', () => {
  const missing = buildFirebaseConfigFromEnv({
    VITE_FIREBASE_API_KEY: 'key-123',
    VITE_FIREBASE_AUTH_DOMAIN: '',
    VITE_FIREBASE_PROJECT_ID: 'medicare-b',
    VITE_FIREBASE_APP_ID: 'app-1',
  });
  assert.equal(missing.isConfigured, false);
  assert.equal(missing.options, null);

  const valid = buildFirebaseConfigFromEnv({
    VITE_FIREBASE_API_KEY: '  AIzaTestKey  ',
    VITE_FIREBASE_AUTH_DOMAIN: 'medicare-b.firebaseapp.com',
    VITE_FIREBASE_DATABASE_URL: 'https://medicare-b-default-rtdb.asia-southeast1.firebasedatabase.app',
    VITE_FIREBASE_PROJECT_ID: 'medicare-b',
    VITE_FIREBASE_STORAGE_BUCKET: 'medicare-b.firebasestorage.app',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '440102893179',
    VITE_FIREBASE_APP_ID: '1:440102893179:web:c0dfed128e4bc7f12654de',
    VITE_FIREBASE_MEASUREMENT_ID: 'G-632P7DW124',
  });

  assert.equal(valid.isConfigured, true);
  assert.equal(valid.options?.apiKey, 'AIzaTestKey');
  assert.equal(valid.options?.projectId, 'medicare-b');
  assert.equal(valid.options?.measurementId, 'G-632P7DW124');
});

test('mapFirebaseAuthError translates Google and email/password auth failures clearly', () => {
  assert.match(mapFirebaseAuthError({ code: 'auth/popup-closed-by-user' }), /cancelled/i);
  assert.match(
    mapFirebaseAuthError({ code: 'auth/unauthorized-domain' }, 'localhost'),
    /Authorized domains/i,
  );
  assert.match(
    mapFirebaseAuthError({ code: 'auth/unauthorized-domain' }, 'localhost'),
    /localhost/,
  );
  assert.match(
    mapFirebaseAuthError({ code: 'auth/operation-not-allowed' }),
    /Sign-in method/i,
  );
  assert.match(
    mapFirebaseAuthError({ code: 'auth/invalid-credential' }),
    /Invalid email or password/i,
  );
  assert.match(
    mapFirebaseAuthError({ code: 'auth/email-already-in-use' }),
    /already exists/i,
  );
  assert.match(
    mapFirebaseAuthError({ code: 'auth/weak-password' }),
    /at least 8 characters/i,
  );
  assert.match(
    mapFirebaseAuthError({ message: 'Firebase: Error (auth/popup-blocked).' }),
    /blocked/i,
  );
});

test('mergeFirebaseUserProfile creates and preserves Google and email profiles', () => {
  const createdGoogle = mergeFirebaseUserProfile(
    {
      uid: 'fb-uid-1',
      email: 'Patient.One@Gmail.com ',
      displayName: 'Patient One',
      photoURL: 'https://example.com/avatar.png',
      provider: 'google',
    },
    null,
    { preferredLanguage: 'hi', timeZone: 'Asia/Kolkata', nowIso: '2026-01-01T00:00:00.000Z' },
  );

  assert.equal(createdGoogle.uid, 'fb-uid-1');
  assert.equal(createdGoogle.email, 'patient.one@gmail.com');
  assert.equal(createdGoogle.fullName, 'Patient One');
  assert.equal(createdGoogle.profileImage, 'https://example.com/avatar.png');
  assert.equal(createdGoogle.preferredLanguage, 'hi');
  assert.equal(createdGoogle.timeZone, 'Asia/Kolkata');
  assert.equal(createdGoogle.authProvider, 'google');

  const existing: UserProfile = {
    ...createdGoogle,
    fullName: 'Custom Edited Name',
    dateOfBirth: '1992-05-14',
    phone: '+91 9876543210',
    preferredLanguage: 'mr',
  };

  const merged = mergeFirebaseUserProfile(
    {
      uid: 'fb-uid-1',
      email: 'patient.one@gmail.com',
      displayName: 'Google Display Name',
      photoURL: 'https://example.com/new.png',
      provider: 'google',
    },
    existing,
    { nowIso: '2026-02-01T00:00:00.000Z' },
  );

  assert.equal(merged.fullName, 'Custom Edited Name');
  assert.equal(merged.dateOfBirth, '1992-05-14');
  assert.equal(merged.phone, '+91 9876543210');
  assert.equal(merged.preferredLanguage, 'mr');
  assert.equal(merged.createdAt, '2026-01-01T00:00:00.000Z');
  assert.equal(merged.updatedAt, '2026-02-01T00:00:00.000Z');

  const createdPassword = mergeFirebaseUserProfile(
    {
      uid: 'fb-uid-2',
      email: 'user@domain.com',
      displayName: null,
      photoURL: null,
      provider: 'password',
    },
    null,
    {
      fullNameOverride: 'Aarav Kulkarni',
      dateOfBirth: '1988-09-10',
      preferredLanguage: 'en',
      timeZone: 'Asia/Kolkata',
    },
  );
  assert.equal(createdPassword.authProvider, 'password');
  assert.equal(createdPassword.fullName, 'Aarav Kulkarni');
  assert.equal(createdPassword.dateOfBirth, '1988-09-10');

  const upgraded = mergeFirebaseUserProfile(
    {
      uid: 'fb-uid-2',
      email: 'user@domain.com',
      displayName: 'Aarav Kulkarni',
      photoURL: null,
      provider: 'password',
    },
    {
      ...createdPassword,
      fullName: 'user',
    },
  );
  assert.equal(upgraded.fullName, 'Aarav Kulkarni');
});
