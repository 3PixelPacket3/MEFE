import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  browserLocalPersistence,
  setPersistence,
  GoogleAuthProvider,
  OAuthProvider,
  EmailAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
  confirmPasswordReset,
  applyActionCode,
  updatePassword,
  verifyBeforeUpdateEmail,
  reauthenticateWithCredential,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  Firestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { getFunctions, Functions, httpsCallable } from 'firebase/functions';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  AppCheck,
} from 'firebase/app-check';
import { isNativePlatform } from '../utils/platform';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '',
};

const recaptchaEnterpriseKey = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY || '';
const legacyAppCheckKey = import.meta.env.VITE_FIREBASE_APPCHECK_KEY || '';
const functionsRegion = import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION || 'us-central1';
const firestoreDatabaseId =
  import.meta.env.VITE_FIREBASE_DATABASE_ID ||
  (firebaseConfig.projectId === 'mefe-88be4' ? 'mefe' : '(default)');

function buildActionCodeSettings() {
  if (typeof window === 'undefined') return undefined;
  return {
    url: `${window.location.origin}/auth/action`,
    handleCodeInApp: false,
  };
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storageBucket: FirebaseStorage | null = null;
let functions: Functions | null = null;
let appCheck: AppCheck | null = null;

export const isFirebaseConfigured = (): boolean => {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.apiKey !== 'YOUR_FIREBASE_API_KEY' &&
      firebaseConfig.apiKey !== 'MY_FIREBASE_API_KEY' &&
      firebaseConfig.apiKey.trim().length > 8
  );
};

if (isFirebaseConfigured()) {
  try {
    const existingApps = getApps();
    app = existingApps.length === 0 ? initializeApp(firebaseConfig) : existingApps[0];

    auth = getAuth(app);
    setPersistence(auth, browserLocalPersistence).catch(() => {});

    try {
      db = initializeFirestore(
        app,
        {
          localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
          }),
        },
        firestoreDatabaseId
      );
    } catch {
      db = getFirestore(app, firestoreDatabaseId);
    }

    storageBucket = getStorage(app);
    functions = getFunctions(app, functionsRegion);

    // Initialize Firebase App Check (reCAPTCHA Enterprise on Web; native App Attest / Play Integrity ready)
    if (typeof window !== 'undefined' && !isNativePlatform()) {
      const enterpriseClean =
        recaptchaEnterpriseKey &&
        recaptchaEnterpriseKey !== 'YOUR_RECAPTCHA_ENTERPRISE_SITE_KEY'
          ? recaptchaEnterpriseKey
          : '';
      if (enterpriseClean) {
        try {
          appCheck = initializeAppCheck(app, {
            provider: new ReCaptchaEnterpriseProvider(enterpriseClean),
            isTokenAutoRefreshEnabled: true,
          });
        } catch {
          // Ignore duplicate init during HMR
        }
      } else if (legacyAppCheckKey) {
        try {
          appCheck = initializeAppCheck(app, {
            provider: new ReCaptchaV3Provider(legacyAppCheckKey),
            isTokenAutoRefreshEnabled: true,
          });
        } catch {
          // Ignore duplicate init during HMR
        }
      }
    }
  } catch (error) {
    console.warn('Firebase initialization skipped:', error);
  }
}

export {
  app,
  auth,
  db,
  storageBucket,
  functions,
  appCheck,
  onAuthStateChanged,
  verifyPasswordResetCode,
  confirmPasswordReset,
  applyActionCode,
};
export type { FirebaseUser };

export interface AuthProviderProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  emailVerified: boolean;
  provider: 'password' | 'google.com' | 'apple.com';
}

export async function signInWithGoogleFirebase(): Promise<AuthProviderProfile | null> {
  if (!auth) return null;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const fbUser = result.user;
  return {
    uid: fbUser.uid,
    email: fbUser.email || '',
    displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Member',
    photoURL: fbUser.photoURL || null,
    emailVerified: fbUser.emailVerified,
    provider: 'google.com',
  };
}

export async function signInWithAppleFirebase(): Promise<AuthProviderProfile | null> {
  if (!auth) return null;
  const provider = new OAuthProvider('apple.com');
  provider.addScope('email');
  provider.addScope('name');
  const result = await signInWithPopup(auth, provider);
  const fbUser = result.user;
  return {
    uid: fbUser.uid,
    email: fbUser.email || `${fbUser.uid}@privaterelay.appleid.com`,
    displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Member',
    photoURL: fbUser.photoURL || null,
    emailVerified: fbUser.emailVerified,
    provider: 'apple.com',
  };
}

export async function signInWithEmailFirebase(
  email: string,
  password: string
): Promise<AuthProviderProfile | null> {
  if (!auth) return null;
  const result = await signInWithEmailAndPassword(auth, email, password);
  const fbUser = result.user;
  return {
    uid: fbUser.uid,
    email: fbUser.email || email,
    displayName: fbUser.displayName || email.split('@')[0],
    photoURL: fbUser.photoURL || null,
    emailVerified: fbUser.emailVerified,
    provider: 'password',
  };
}

export async function signUpWithEmailFirebase(
  email: string,
  password: string,
  displayName?: string
): Promise<AuthProviderProfile | null> {
  if (!auth) return null;
  const result = await createUserWithEmailAndPassword(auth, email, password);
  const fbUser = result.user;
  try {
    await sendEmailVerification(fbUser, buildActionCodeSettings());
  } catch {
    // Non-fatal if verification rate-limited
  }
  return {
    uid: fbUser.uid,
    email: fbUser.email || email,
    displayName: displayName || fbUser.displayName || email.split('@')[0],
    photoURL: fbUser.photoURL || null,
    emailVerified: fbUser.emailVerified,
    provider: 'password',
  };
}

export async function resendVerificationEmailFirebase(): Promise<boolean> {
  if (!auth?.currentUser) return false;
  await sendEmailVerification(auth.currentUser, buildActionCodeSettings());
  return true;
}

export async function sendFirebasePasswordReset(email: string): Promise<boolean> {
  if (!auth) return false;
  await sendPasswordResetEmail(auth, email, buildActionCodeSettings());
  return true;
}

export async function verifyResetCodeFirebase(oobCode: string): Promise<string> {
  if (!auth) throw new Error('Firebase Authentication is not configured.');
  return verifyPasswordResetCode(auth, oobCode);
}

export async function confirmResetPasswordFirebase(
  oobCode: string,
  newPassword: string
): Promise<void> {
  if (!auth) throw new Error('Firebase Authentication is not configured.');
  await confirmPasswordReset(auth, oobCode, newPassword);
}

export async function applyEmailVerificationCodeFirebase(oobCode: string): Promise<void> {
  if (!auth) throw new Error('Firebase Authentication is not configured.');
  await applyActionCode(auth, oobCode);
}

export async function reauthenticateAndChangePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (!auth?.currentUser || !auth.currentUser.email) {
    throw new Error('Not signed in with an email/password account.');
  }
  const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
  await reauthenticateWithCredential(auth.currentUser, cred);
  await updatePassword(auth.currentUser, newPassword);
}

export async function reauthenticateAndChangeEmail(
  currentPassword: string,
  newEmail: string
): Promise<void> {
  if (!auth?.currentUser || !auth.currentUser.email) {
    throw new Error('Not signed in with an email/password account.');
  }
  const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
  await reauthenticateWithCredential(auth.currentUser, cred);
  await verifyBeforeUpdateEmail(auth.currentUser, newEmail, buildActionCodeSettings());
}

export async function reauthenticatePasswordForDeletion(currentPassword: string): Promise<void> {
  if (!auth?.currentUser || !auth.currentUser.email) return;
  const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
  await reauthenticateWithCredential(auth.currentUser, cred);
}

export async function signOutFirebase(): Promise<void> {
  if (auth) {
    await signOut(auth);
  }
}

export async function callCloudFunction<TReq, TRes>(
  functionName: string,
  payload: TReq
): Promise<TRes | null> {
  // Avoid firing 404 preflight calls when Cloud Functions are not enabled/deployed yet
  if (import.meta.env.VITE_FUNCTIONS_ENABLED !== 'true') {
    return null;
  }
  if (!functions || !auth?.currentUser) {
    return null;
  }
  const fn = httpsCallable<TReq, TRes>(functions, functionName);
  const res = await fn(payload);
  return res.data;
}
