import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  browserLocalPersistence,
  setPersistence,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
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
import { initializeAppCheck, ReCaptchaV3Provider, AppCheck } from 'firebase/app-check';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '',
};

const appCheckSiteKey = import.meta.env.VITE_FIREBASE_APPCHECK_KEY || '';
const functionsRegion = import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION || 'us-central1';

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
      firebaseConfig.apiKey !== 'MY_FIREBASE_API_KEY' &&
      firebaseConfig.apiKey.trim().length > 8
  );
};

if (isFirebaseConfigured()) {
  try {
    const existingApps = getApps();
    app = existingApps.length === 0 ? initializeApp(firebaseConfig) : existingApps[0];

    // Firebase Auth with browserLocalPersistence
    auth = getAuth(app);
    setPersistence(auth, browserLocalPersistence).catch((err) => {
      console.warn('Auth persistence setup notice:', err);
    });

    // Cloud Firestore with persistent IndexedDB multi-tab offline cache
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      // Fallback if already initialized (e.g. HMR)
      db = getFirestore(app);
    }

    // Firebase Storage & Gen 2 Functions
    storageBucket = getStorage(app);
    functions = getFunctions(app, functionsRegion);

    // Firebase App Check (when configured in production)
    if (appCheckSiteKey && typeof window !== 'undefined') {
      try {
        appCheck = initializeAppCheck(app, {
          provider: new ReCaptchaV3Provider(appCheckSiteKey),
          isTokenAutoRefreshEnabled: true,
        });
      } catch (err) {
        console.warn('App Check initialization skipped:', err);
      }
    }
  } catch (error) {
    console.warn('Firebase initialization skipped or failed:', error);
  }
}

export { app, auth, db, storageBucket, functions, appCheck, onAuthStateChanged };
export type { FirebaseUser };

export interface AuthProviderProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  provider: 'google' | 'apple' | 'email';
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
    photoURL: fbUser.photoURL || '',
    provider: 'google',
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
    displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Apple Member',
    photoURL: fbUser.photoURL || '',
    provider: 'apple',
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
    photoURL: fbUser.photoURL || '',
    provider: 'email',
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
  return {
    uid: fbUser.uid,
    email: fbUser.email || email,
    displayName: displayName || fbUser.displayName || email.split('@')[0],
    photoURL: fbUser.photoURL || '',
    provider: 'email',
  };
}

export async function sendFirebasePasswordReset(email: string): Promise<boolean> {
  if (!auth) return false;
  await sendPasswordResetEmail(auth, email);
  return true;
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
  if (!functions || !auth?.currentUser) {
    return null;
  }
  const fn = httpsCallable<TReq, TRes>(functions, functionName);
  const res = await fn(payload);
  return res.data;
}
