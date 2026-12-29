import { initializeApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
  Firestore,
} from 'firebase/firestore';
import { UserBackupSnapshot } from '../types/models';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) || 'unina-informatica-c005.firebaseapp.com',
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) || 'unina-informatica-c005',
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) || 'unina-informatica-c005.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.appId);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

function ensureInitialized() {
  if (!isFirebaseConfigured) return false;
  if (!app) {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  }
  return true;
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  if (!ensureInitialized() || !auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  if (!ensureInitialized() || !auth) {
    throw new Error('Firebase Web non configurato (.env mancante).');
  }
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutGoogle(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

// Strict 5-key schema matching firebase/firestore.rules
export async function uploadCloudBackup(uid: string, snapshot: UserBackupSnapshot): Promise<void> {
  if (!ensureInitialized() || !db) throw new Error('Firebase non inizializzato.');
  const now = Date.now();
  const payload = JSON.stringify({ ...snapshot, exportedAtEpochMs: now });
  if (new TextEncoder().encode(payload).length > 262144) {
    throw new Error('Il backup supera il limite di 256 KiB consentito da Firestore.');
  }
  await setDoc(doc(db, 'users', uid), {
    schemaVersion: 1,
    backupJson: payload,
    updatedAtMs: now,
    updatedAt: serverTimestamp(),
    appVersionCode: 10400,
  });
}

export async function downloadCloudBackup(uid: string): Promise<UserBackupSnapshot | null> {
  if (!ensureInitialized() || !db) throw new Error('Firebase non inizializzato.');
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  if (typeof data?.backupJson !== 'string') return null;
  return JSON.parse(data.backupJson) as UserBackupSnapshot;
}

export async function deleteCloudBackup(uid: string): Promise<void> {
  if (!ensureInitialized() || !db) throw new Error('Firebase non inizializzato.');
  await deleteDoc(doc(db, 'users', uid));
}
