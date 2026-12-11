import {
  browserLocalPersistence,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  guardFirestoreWrite,
  handleFirestoreError,
  isFirestoreCircuitOpen,
  OperationType,
} from './firebaseClient';

export const GOOGLE_DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

export interface AuthUserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}

// Keep Google OAuth access token strictly in memory (never in localStorage/sessionStorage).
let cachedDriveAccessToken: string | null = null;
let cachedDriveTokenAcquiredAt = 0;
const syncedProfileUidsThisSession = new Set<string>();

export function setDriveAccessToken(token: string | null): void {
  cachedDriveAccessToken = token && token.trim() ? token.trim() : null;
  cachedDriveTokenAcquiredAt = cachedDriveAccessToken ? Date.now() : 0;
}

export function getDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function getDriveTokenAgeMs(): number {
  if (!cachedDriveAccessToken || !cachedDriveTokenAcquiredAt) return Infinity;
  return Math.max(0, Date.now() - cachedDriveTokenAcquiredAt);
}

export function clearDriveAccessToken(): void {
  cachedDriveAccessToken = null;
  cachedDriveTokenAcquiredAt = 0;
}

export function toUserProfile(user: User): AuthUserProfile {
  return {
    uid: user.uid,
    displayName: user.displayName || user.email || 'Usuário O-Dirã',
    email: user.email || '',
    photoURL: user.photoURL && user.photoURL.startsWith('https://') ? user.photoURL : '',
  };
}

export async function initFirebasePersistence(): Promise<void> {
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch {
    // Fallback silently if storage persistence is restricted in preview frame
  }
}

export function initFirebaseAuth(
  onAuthSuccess: (user: User, accessToken: string | null) => void,
  onAuthFailure: () => void
): () => void {
  void initFirebasePersistence();
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      onAuthSuccess(user, cachedDriveAccessToken);
    } else {
      clearDriveAccessToken();
      syncedProfileUidsThisSession.clear();
      onAuthFailure();
    }
  });
}

/**
 * Syncs only lightweight user profile metadata to Firestore (once per session per UID).
 * Heavy vault data and binary files are persisted in Google Drive + IndexedDB.
 */
export async function syncUserProfileToFirestore(user: User): Promise<void> {
  if (!user.emailVerified || isFirestoreCircuitOpen()) return;
  if (syncedProfileUidsThisSession.has(user.uid)) return;

  const uid = user.uid;
  const profile = toUserProfile(user);

  const publicOk = await guardFirestoreWrite(
    async () => {
      const userRef = doc(db, 'users', uid);
      const existing = await getDoc(userRef);
      await setDoc(userRef, {
        uid,
        displayName: profile.displayName.slice(0, 80),
        photoURL: profile.photoURL.slice(0, 500),
        createdAt: existing.exists()
          ? existing.data()?.createdAt ?? serverTimestamp()
          : serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      } catch {
        // Non-fatal: profile sync must never block local or Drive workflows
      }
    }
  );

  if (!publicOk || isFirestoreCircuitOpen()) return;

  await guardFirestoreWrite(
    async () => {
      const privateRef = doc(db, 'users', uid, 'private', 'info');
      await setDoc(privateRef, {
        uid,
        email: profile.email.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
      return true;
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/info`);
      } catch {
        // Non-fatal
      }
    }
  );

  syncedProfileUidsThisSession.add(uid);
}

/**
 * Signs in with Google via Firebase Auth and requests the `drive.file` scope
 * so O-DIRÃ can sync `odira-vault.json` and binary assets inside `O-DIRÃ Vault`.
 */
export async function firebaseGoogleSignIn(): Promise<{ user: User; accessToken: string | null }> {
  await initFirebasePersistence();
  const provider = new GoogleAuthProvider();
  provider.addScope(GOOGLE_DRIVE_FILE_SCOPE);
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken || null;
  setDriveAccessToken(accessToken);
  void syncUserProfileToFirestore(result.user);
  return { user: result.user, accessToken };
}

export async function firebaseLogout(): Promise<void> {
  clearDriveAccessToken();
  syncedProfileUidsThisSession.clear();
  await signOut(auth);
}
