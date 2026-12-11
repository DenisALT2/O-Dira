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

export interface PersistedDriveToken {
  accessToken: string;
  expiresAt: number;
  email: string;
}

const DRIVE_TOKEN_KEY_PREFIX = 'odira_drive_token_';
const DRIVE_AUTH_HISTORY_PREFIX = 'odira_drive_ever_auth_';
const TOKEN_SAFETY_MARGIN_SEC = 120; // 2 minutes safety margin

let cachedDriveAccessToken: string | null = null;
let cachedDriveTokenExpiresAt = 0;
let cachedDriveTokenAcquiredAt = 0;
let cachedDriveTokenUid: string | null = null;
const syncedProfileUidsThisSession = new Set<string>();

function getDriveTokenStorageKey(uid: string): string {
  return `${DRIVE_TOKEN_KEY_PREFIX}${uid}`;
}

function getDriveAuthHistoryKey(uid: string): string {
  return `${DRIVE_AUTH_HISTORY_PREFIX}${uid}`;
}

export function savePersistedDriveToken(
  uid: string,
  accessToken: string,
  email: string,
  expiresInSec = 3600
): void {
  const clean = accessToken.trim();
  if (!uid || !clean) return;
  const expiresAt = Date.now() + Math.max(60, expiresInSec - TOKEN_SAFETY_MARGIN_SEC) * 1000;
  cachedDriveAccessToken = clean;
  cachedDriveTokenExpiresAt = expiresAt;
  cachedDriveTokenAcquiredAt = Date.now();
  cachedDriveTokenUid = uid;
  try {
    if (typeof localStorage !== 'undefined') {
      const payload: PersistedDriveToken = { accessToken: clean, expiresAt, email };
      localStorage.setItem(getDriveTokenStorageKey(uid), JSON.stringify(payload));
      localStorage.setItem(getDriveAuthHistoryKey(uid), '1');
    }
  } catch {
    // Ignore storage quota/restriction errors
  }
}

export function restorePersistedDriveToken(uid: string): PersistedDriveToken | null {
  if (!uid) return null;
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(getDriveTokenStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedDriveToken>;
    if (
      !parsed ||
      typeof parsed.accessToken !== 'string' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return null;
    }
    if (Date.now() >= parsed.expiresAt) {
      localStorage.removeItem(getDriveTokenStorageKey(uid));
      return null;
    }
    cachedDriveAccessToken = parsed.accessToken;
    cachedDriveTokenExpiresAt = parsed.expiresAt;
    cachedDriveTokenAcquiredAt = Date.now();
    cachedDriveTokenUid = uid;
    return {
      accessToken: parsed.accessToken,
      expiresAt: parsed.expiresAt,
      email: typeof parsed.email === 'string' ? parsed.email : '',
    };
  } catch {
    return null;
  }
}

export function hasPreviouslyAuthorizedDrive(uid: string): boolean {
  if (!uid) return false;
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(getDriveAuthHistoryKey(uid)) === '1';
  } catch {
    return false;
  }
}

export function setDriveAccessToken(
  token: string | null,
  meta?: { uid?: string; email?: string; expiresInSec?: number }
): void {
  const clean = token && token.trim() ? token.trim() : null;
  if (!clean) {
    clearDriveAccessToken(meta?.uid);
    return;
  }
  const uid = meta?.uid || auth.currentUser?.uid || cachedDriveTokenUid;
  const email = meta?.email || auth.currentUser?.email || '';
  if (uid) {
    savePersistedDriveToken(uid, clean, email, meta?.expiresInSec ?? 3600);
  } else {
    cachedDriveAccessToken = clean;
    cachedDriveTokenExpiresAt = Date.now() + (3600 - TOKEN_SAFETY_MARGIN_SEC) * 1000;
    cachedDriveTokenAcquiredAt = Date.now();
  }
}

export function getDriveAccessToken(): string | null {
  if (cachedDriveAccessToken && cachedDriveTokenExpiresAt > 0 && Date.now() >= cachedDriveTokenExpiresAt) {
    cachedDriveAccessToken = null;
    cachedDriveTokenExpiresAt = 0;
  }
  return cachedDriveAccessToken;
}

export function getDriveTokenAgeMs(): number {
  if (!cachedDriveAccessToken || !cachedDriveTokenAcquiredAt) return Infinity;
  return Math.max(0, Date.now() - cachedDriveTokenAcquiredAt);
}

export function clearDriveAccessToken(uid?: string): void {
  const targetUid = uid || cachedDriveTokenUid || auth.currentUser?.uid || null;
  cachedDriveAccessToken = null;
  cachedDriveTokenExpiresAt = 0;
  cachedDriveTokenAcquiredAt = 0;
  cachedDriveTokenUid = null;
  if (targetUid) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(getDriveTokenStorageKey(targetUid));
      }
    } catch {
      // Ignore
    }
  }
}

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
}

interface GisWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          hint?: string;
          prompt?: string;
          callback: (resp: GisTokenResponse) => void;
          error_callback?: (err: { type?: string }) => void;
        }) => GisTokenClient;
      };
    };
  };
}

function getGoogleOAuthClientId(): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const fromEnv = env?.VITE_GOOGLE_CLIENT_ID?.trim();
  if (fromEnv) return fromEnv;
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('odira_google_client_id')?.trim() || '';
    }
  } catch {
    // Ignore
  }
  return '';
}

function ensureGisScriptLoaded(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  const win = window as GisWindow;
  if (win.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve(true);
  }
  return new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      const check = () => resolve(Boolean((window as GisWindow).google?.accounts?.oauth2?.initTokenClient));
      existing.addEventListener('load', check, { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      setTimeout(check, 2500);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () =>
      resolve(Boolean((window as GisWindow).google?.accounts?.oauth2?.initTokenClient));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

/**
 * Attempts a silent (zero-popup) OAuth token refresh via Google Identity Services (GIS)
 * using `hint: email` and `prompt: ''` when the user has previously authorized Drive.
 */
export async function trySilentDriveTokenRefresh(
  uid: string,
  email: string
): Promise<string | null> {
  if (!uid || !email || !hasPreviouslyAuthorizedDrive(uid)) return null;
  const clientId = getGoogleOAuthClientId();
  if (!clientId) return null;

  const loaded = await ensureGisScriptLoaded();
  if (!loaded) return null;

  const win = window as GisWindow;
  const initTokenClient = win.google?.accounts?.oauth2?.initTokenClient;
  if (!initTokenClient) return null;

  return new Promise<string | null>((resolve) => {
    let settled = false;
    const finish = (token: string | null) => {
      if (settled) return;
      settled = true;
      resolve(token);
    };

    const timer = setTimeout(() => finish(null), 6000);

    try {
      const client = initTokenClient({
        client_id: clientId,
        scope: GOOGLE_DRIVE_FILE_SCOPE,
        hint: email,
        prompt: '',
        callback: (resp) => {
          clearTimeout(timer);
          if (resp.access_token && !resp.error) {
            const exp = Number(resp.expires_in) || 3600;
            savePersistedDriveToken(uid, resp.access_token, email, exp);
            finish(resp.access_token);
          } else {
            finish(null);
          }
        },
        error_callback: () => {
          clearTimeout(timer);
          finish(null);
        },
      });
      client.requestAccessToken({ prompt: '', hint: email });
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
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
      // Restore valid persisted Drive token from localStorage BEFORE reporting auth state
      if (!getDriveAccessToken()) {
        restorePersistedDriveToken(user.uid);
      }
      onAuthSuccess(user, getDriveAccessToken());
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
  setDriveAccessToken(accessToken, {
    uid: result.user.uid,
    email: result.user.email || '',
    expiresInSec: 3600,
  });
  void syncUserProfileToFirestore(result.user);
  return { user: result.user, accessToken };
}

export async function firebaseLogout(): Promise<void> {
  clearDriveAccessToken(auth.currentUser?.uid);
  syncedProfileUidsThisSession.clear();
  await signOut(auth);
}
