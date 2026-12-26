import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'linkspot-8ba6c.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'linkspot-8ba6c',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'linkspot-8ba6c.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1045764631864',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    !firebaseConfig.apiKey.startsWith('your-') &&
    !firebaseConfig.appId.startsWith('your-')
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let googleProvider: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  setPersistence(auth, browserLocalPersistence).catch(() => {});
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
}

export { auth };

export async function signInWithGooglePopup(): Promise<string> {
  if (!isFirebaseConfigured || !auth || !googleProvider) {
    throw new Error(
      'Google Sign-In is not configured yet. Add VITE_FIREBASE_API_KEY and VITE_FIREBASE_APP_ID from Firebase Console (project linkspot-8ba6c) to frontend/.env.'
    );
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    return await result.user.getIdToken();
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Google sign-in was cancelled.');
    }
    if (code === 'auth/popup-blocked') {
      throw new Error(
        'Popup was blocked by your browser. Please allow popups for this site and try again.'
      );
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        'This domain is not authorized in Firebase Console > Authentication > Settings > Authorized domains.'
      );
    }
    throw new Error((err as Error).message || 'Google sign-in failed.');
  }
}

let googleAuthInProgress = false;

export function setGoogleAuthInProgress(inProgress: boolean): void {
  googleAuthInProgress = inProgress;
}

export function isGoogleAuthInProgress(): boolean {
  return googleAuthInProgress;
}

export async function getFirebaseIdToken(): Promise<string | null> {
  if (!isFirebaseConfigured || !auth?.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function signOutFirebase(): Promise<void> {
  if (auth) {
    await firebaseSignOut(auth).catch(() => {});
  }
}
