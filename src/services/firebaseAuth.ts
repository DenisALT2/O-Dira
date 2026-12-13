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
const DRIVE_OAUTH_TOKEN_KEY = 'odira_drive_oauth_token_v1';
const DRIVE_AUTH_HISTORY_PREFIX = 'odira_drive_ever_auth_';
const TOKEN_SAFETY_MARGIN_SEC = 300; // 5 minutes safety margin
const DRIVE_TOKEN_ENDPOINT = '/api/drive-token';

export class DriveReconnectRequiredError extends Error {
  readonly needsReconnect = true;

  constructor(message = 'Reconectar permissão do Drive') {
    super(message);
    this.name = 'DriveReconnectRequiredError';
  }
}

interface DriveTokenApiResponse {
  accessToken?: string;
  expiresIn?: number;
  needsReconnect?: boolean;
  error?: string;
}

let cachedDriveAccessToken: string | null = null;
let cachedDriveTokenExpiresAt = 0;
let cachedDriveTokenAcquiredAt = 0;
let cachedDriveTokenUid: string | null = null;
let activeDriveRefreshPromise: Promise<string> | null = null;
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
  if (!clean) return;
  const expiresAt = Date.now() + Math.max(60, expiresInSec - TOKEN_SAFETY_MARGIN_SEC) * 1000;
  cachedDriveAccessToken = clean;
  cachedDriveTokenExpiresAt = expiresAt;
  cachedDriveTokenAcquiredAt = Date.now();
  if (uid) {
    cachedDriveTokenUid = uid;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const payload: PersistedDriveToken = { accessToken: clean, expiresAt, email };
      localStorage.setItem(DRIVE_OAUTH_TOKEN_KEY, JSON.stringify({ accessToken: clean, expiresAt }));
      if (uid) {
        localStorage.setItem(getDriveTokenStorageKey(uid), JSON.stringify(payload));
        localStorage.setItem(getDriveAuthHistoryKey(uid), '1');
      }
    }
  } catch {
    // Ignore storage quota/restriction errors
  }
}

function readStoredDriveToken(): { accessToken: string; expiresAt: number } | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(DRIVE_OAUTH_TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<{ accessToken: string; expiresAt: number }>;
    if (typeof parsed.accessToken === 'string' && typeof parsed.expiresAt === 'number') {
      return { accessToken: parsed.accessToken, expiresAt: parsed.expiresAt };
    }
  } catch {
    // Ignore storage read failure
  }
  return null;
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
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(DRIVE_OAUTH_TOKEN_KEY);
      if (targetUid) {
        localStorage.removeItem(getDriveTokenStorageKey(targetUid));
      }
    }
  } catch {
    // Ignore
  }
}

interface GisCodeResponse {
  code?: string;
  error?: string;
  error_description?: string;
}

interface GisCodeClient {
  requestCode: () => void;
}

interface GisWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: {
        initCodeClient: (config: {
          client_id: string;
          scope: string;
          ux_mode: 'popup' | 'redirect';
          access_type?: 'offline' | 'online';
          prompt?: string;
          callback: (resp: GisCodeResponse) => void;
          error_callback?: (err: { type?: string }) => void;
        }) => GisCodeClient;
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
  if (win.google?.accounts?.oauth2?.initCodeClient) {
    return Promise.resolve(true);
  }
  return new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      const check = () => resolve(Boolean((window as GisWindow).google?.accounts?.oauth2?.initCodeClient));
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
      resolve(Boolean((window as GisWindow).google?.accounts?.oauth2?.initCodeClient));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

async function postDriveTokenEndpoint(
  body: { action: 'exchange'; code: string } | { action: 'refresh' } | { action: 'logout' }
): Promise<{ status: number; data: DriveTokenApiResponse }> {
  const res = await fetch(DRIVE_TOKEN_ENDPOINT, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data: DriveTokenApiResponse = {};
  try {
    data = (await res.json()) as DriveTokenApiResponse;
  } catch {
    // Empty or non-JSON response
  }
  return { status: res.status, data };
}

/**
 * Interactive OAuth2 authorization code flow via GIS `initCodeClient` (popup, offline, consent).
 * Exchanges `code` at `POST /api/drive-token` so the server stores `refresh_token` in an HttpOnly cookie.
 */
export async function connectGoogleDriveWithCodeClient(
  uid?: string,
  email?: string
): Promise<string | null> {
  const clientId = getGoogleOAuthClientId();
  if (!clientId) return null;

  const loaded = await ensureGisScriptLoaded();
  if (!loaded) return null;

  const win = window as GisWindow;
  const initCodeClient = win.google?.accounts?.oauth2?.initCodeClient;
  if (!initCodeClient) return null;

  const targetUid = uid || auth.currentUser?.uid || cachedDriveTokenUid || '';
  const targetEmail = email || auth.currentUser?.email || '';

  return new Promise<string | null>((resolve) => {
    let settled = false;
    const finish = (token: string | null) => {
      if (settled) return;
      settled = true;
      resolve(token);
    };

    try {
      const client = initCodeClient({
        client_id: clientId,
        scope: GOOGLE_DRIVE_FILE_SCOPE,
        ux_mode: 'popup',
        access_type: 'offline',
        prompt: 'consent',
        callback: (resp) => {
          if (!resp.code || resp.error) {
            finish(null);
            return;
          }
          void postDriveTokenEndpoint({ action: 'exchange', code: resp.code })
            .then(({ status, data }) => {
              if (status >= 200 && status < 300 && data.accessToken) {
                const expiresIn = typeof data.expiresIn === 'number' && data.expiresIn > 0 ? data.expiresIn : 3600;
                savePersistedDriveToken(targetUid, data.accessToken, targetEmail, expiresIn);
                finish(data.accessToken);
              } else {
                finish(null);
              }
            })
            .catch(() => finish(null));
        },
        error_callback: () => {
          finish(null);
        },
      });
      client.requestCode();
    } catch {
      finish(null);
    }
  });
}

/**
 * Single-flight silent token renewal via `POST /api/drive-token` (`{ action: 'refresh' }`).
 * Reuses any in-flight refresh Promise and throws `DriveReconnectRequiredError` on HTTP 401.
 */
export async function refreshDriveTokenSilent(
  uid?: string,
  email?: string
): Promise<string> {
  if (activeDriveRefreshPromise) {
    return activeDriveRefreshPromise;
  }

  const targetUid = uid || auth.currentUser?.uid || cachedDriveTokenUid || '';
  const targetEmail = email || auth.currentUser?.email || '';

  activeDriveRefreshPromise = (async () => {
    const { status, data } = await postDriveTokenEndpoint({ action: 'refresh' });
    if (status === 401 || data.needsReconnect) {
      clearDriveAccessToken(targetUid || undefined);
      throw new DriveReconnectRequiredError();
    }
    if (status < 200 || status >= 300 || !data.accessToken) {
      throw new Error(data.error || `Falha ao renovar token do Google Drive (${status})`);
    }
    const expiresIn = typeof data.expiresIn === 'number' && data.expiresIn > 0 ? data.expiresIn : 3600;
    savePersistedDriveToken(targetUid, data.accessToken, targetEmail, expiresIn);
    return data.accessToken;
  })();

  try {
    return await activeDriveRefreshPromise;
  } finally {
    activeDriveRefreshPromise = null;
  }
}

/**
 * Returns a valid Drive access token from memory/localStorage when `Date.now() < expiresAt`,
 * or silently refreshes it via `/api/drive-token` (single-flight).
 */
export async function getValidDriveToken(options?: {
  forceRefresh?: boolean;
  uid?: string;
  email?: string;
}): Promise<string> {
  if (!options?.forceRefresh) {
    if (cachedDriveAccessToken && cachedDriveTokenExpiresAt > 0 && Date.now() < cachedDriveTokenExpiresAt) {
      return cachedDriveAccessToken;
    }
    const stored = readStoredDriveToken();
    if (stored && Date.now() < stored.expiresAt) {
      cachedDriveAccessToken = stored.accessToken;
      cachedDriveTokenExpiresAt = stored.expiresAt;
      cachedDriveTokenAcquiredAt = Date.now();
      return stored.accessToken;
    }
    const targetUid = options?.uid || auth.currentUser?.uid || cachedDriveTokenUid;
    if (targetUid) {
      const restored = restorePersistedDriveToken(targetUid);
      if (restored && Date.now() < restored.expiresAt) {
        return restored.accessToken;
      }
    }
  }

  return refreshDriveTokenSilent(options?.uid, options?.email);
}

/**
 * Attempts a silent (zero-popup) OAuth token refresh via `/api/drive-token`.
 */
export async function trySilentDriveTokenRefresh(
  uid: string,
  email: string
): Promise<string | null> {
  try {
    return await refreshDriveTokenSilent(uid, email);
  } catch {
    return null;
  }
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
  void postDriveTokenEndpoint({ action: 'logout' }).catch(() => undefined);
  await signOut(auth);
}
