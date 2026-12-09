import {
  browserLocalPersistence,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebaseClient';
import type { ArtModuleId, CrossModuleLink, Universe, VaultDatabase } from '../types/vault';

export interface AuthUserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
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
  onAuthSuccess: (user: User) => void,
  onAuthFailure: () => void
): () => void {
  void initFirebasePersistence();
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      onAuthSuccess(user);
    } else {
      onAuthFailure();
    }
  });
}

export async function syncUserProfileToFirestore(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const uid = user.uid;
  const profile = toUserProfile(user);

  const userRef = doc(db, 'users', uid);
  try {
    const existing = await getDoc(userRef);
    if (existing.exists()) {
      await setDoc(userRef, {
        uid,
        displayName: profile.displayName.slice(0, 80),
        photoURL: profile.photoURL.slice(0, 500),
        createdAt: existing.data()?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(userRef, {
        uid,
        displayName: profile.displayName.slice(0, 80),
        photoURL: profile.photoURL.slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  const privateRef = doc(db, 'users', uid, 'private', 'info');
  try {
    await setDoc(privateRef, {
      uid,
      email: profile.email.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/info`);
  }
}

export async function firebaseGoogleSignIn(): Promise<{ user: User }> {
  await initFirebasePersistence();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  await syncUserProfileToFirestore(result.user);
  return { user: result.user };
}

export async function firebaseLogout(): Promise<void> {
  await signOut(auth);
}

/**
 * Removes undefined values (unsupported by Firestore) and strips heavy inline
 * data URLs / text (>45KB) so every Firestore space document stays well under 1 MiB.
 * Binary assets remain stored in IndexedDB / Local Folder and are rehydrated by blobId.
 */
function sanitizeForFirestore<T>(value: T, keyHint = ''): T {
  if (value === undefined || value === null) return value;
  if (typeof value === 'string') {
    if (value.length > 48000 && (value.startsWith('data:') || keyHint === 'inlineText' || keyHint === 'externalText')) {
      return '' as unknown as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .filter((v) => v !== undefined)
      .map((item) => sanitizeForFirestore(item, keyHint)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = sanitizeForFirestore(v, k);
    }
    return out as T;
  }
  return value;
}

interface FirestoreSpacePayload {
  uid: string;
  spaceId: string;
  name: string;
  modules: ArtModuleId[];
  universe: Record<string, unknown>;
  notes: unknown[];
  avatars: unknown[];
  crossLinks: CrossModuleLink[];
  createdAt: Timestamp | ReturnType<typeof serverTimestamp>;
  updatedAt: ReturnType<typeof serverTimestamp>;
}

export async function saveVaultToFirestore(uid: string, vault: VaultDatabase): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== uid || !user.emailVerified) return;

  const metaRef = doc(db, 'users', uid, 'vault', 'meta');
  const spaceOrder = vault.universes.map((u) => u.id).slice(0, 100);
  try {
    await setDoc(metaRef, {
      uid,
      activeUniverseId: (vault.activeUniverseId || '').slice(0, 128),
      spaceOrder,
      settings: sanitizeForFirestore(vault.settings || {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/vault/meta`);
  }

  for (const universe of vault.universes.slice(0, 100)) {
    const spaceId = universe.id;
    const spaceRef = doc(db, 'users', uid, 'spaces', spaceId);
    let existingCreatedAt: Timestamp | null = null;
    try {
      const snap = await getDoc(spaceRef);
      if (snap.exists()) {
        existingCreatedAt = (snap.data()?.createdAt as Timestamp) ?? null;
      }
    } catch {
      existingCreatedAt = null;
    }

    const modules: ArtModuleId[] =
      Array.isArray(universe.modules) && universe.modules.length > 0
        ? universe.modules
        : ['visual'];

    const spaceNotes = vault.notes.filter((n) => n.universeId === spaceId).slice(0, 400);
    const spaceAvatars = (vault.characterAvatars || [])
      .filter((a) => a.universeId === spaceId)
      .slice(0, 100);

    const universeBundle = sanitizeForFirestore({
      meta: universe,
      folders: (vault.folders || []).filter((f) => f.universeId === spaceId),
      locations: (vault.locations || []).filter((l) => l.universeId === spaceId),
      timelineEvents: vault.timelineEvents.filter((t) => t.universeId === spaceId),
      maps: vault.maps.filter((m) => m.universeId === spaceId),
      genealogyTrees: vault.genealogyTrees.filter((g) => g.universeId === spaceId),
      whiteboards: vault.whiteboards.filter((w) => w.universeId === spaceId),
      standaloneTasks: vault.standaloneTasks.filter((t) => t.universeId === spaceId),
      inboxItems: vault.inboxItems.filter((i) => i.universeId === spaceId),
      visualData: vault.visualData?.[spaceId] ?? null,
      musicData: vault.musicData?.[spaceId] ?? null,
      casualData: vault.casualData?.[spaceId] ?? null,
      calendarData: vault.calendarData?.[spaceId] ?? null,
      libraryData: vault.libraryData?.[spaceId] ?? null,
      figData: vault.figData?.[spaceId] ?? null,
      studioData: vault.studioData?.[spaceId] ?? null,
      galleryData: vault.galleryData?.[spaceId] ?? null,
      arkanyamonData: vault.arkanyamonData?.[spaceId] ?? null,
    });

    const payload: FirestoreSpacePayload = {
      uid,
      spaceId,
      name: (universe.name || 'Espaço').slice(0, 100),
      modules,
      universe: universeBundle,
      notes: sanitizeForFirestore(spaceNotes),
      avatars: sanitizeForFirestore(spaceAvatars),
      crossLinks: sanitizeForFirestore(
        ((vault as unknown as { crossLinks?: CrossModuleLink[] }).crossLinks || []).slice(0, 500)
      ),
      createdAt: existingCreatedAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(spaceRef, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/spaces/${spaceId}`);
    }
  }
}

export async function deleteSpaceFromFirestore(uid: string, spaceId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== uid || !user.emailVerified) return;
  try {
    await deleteDoc(doc(db, 'users', uid, 'spaces', spaceId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/spaces/${spaceId}`);
  }
}

export async function loadVaultFromFirestore(uid: string): Promise<VaultDatabase | null> {
  const metaPath = `users/${uid}/vault/meta`;
  let metaData: Record<string, unknown> | null = null;
  try {
    const metaSnap = await getDoc(doc(db, 'users', uid, 'vault', 'meta'));
    if (metaSnap.exists()) {
      metaData = metaSnap.data() as Record<string, unknown>;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, metaPath);
  }

  const spacesPath = `users/${uid}/spaces`;
  let spaceDocs: Array<Record<string, unknown>> = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'spaces'),
      where('uid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    spaceDocs = snap.docs.map((d) => d.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, spacesPath);
  }

  if (!metaData && spaceDocs.length === 0) return null;

  const order = Array.isArray(metaData?.spaceOrder) ? (metaData?.spaceOrder as string[]) : [];
  spaceDocs.sort((a, b) => {
    const ia = order.indexOf(String(a.spaceId || ''));
    const ib = order.indexOf(String(b.spaceId || ''));
    if (ia === -1 && ib === -1) return 0;
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  const universes: Universe[] = [];
  const notes: VaultDatabase['notes'] = [];
  const folders: NonNullable<VaultDatabase['folders']> = [];
  const locations: NonNullable<VaultDatabase['locations']> = [];
  const characterAvatars: NonNullable<VaultDatabase['characterAvatars']> = [];
  const timelineEvents: VaultDatabase['timelineEvents'] = [];
  const maps: VaultDatabase['maps'] = [];
  const genealogyTrees: VaultDatabase['genealogyTrees'] = [];
  const whiteboards: VaultDatabase['whiteboards'] = [];
  const standaloneTasks: VaultDatabase['standaloneTasks'] = [];
  const inboxItems: VaultDatabase['inboxItems'] = [];
  const visualData: NonNullable<VaultDatabase['visualData']> = {};
  const musicData: NonNullable<VaultDatabase['musicData']> = {};
  const casualData: NonNullable<VaultDatabase['casualData']> = {};
  const calendarData: NonNullable<VaultDatabase['calendarData']> = {};
  const libraryData: NonNullable<VaultDatabase['libraryData']> = {};
  const figData: NonNullable<VaultDatabase['figData']> = {};
  const studioData: NonNullable<VaultDatabase['studioData']> = {};
  const galleryData: NonNullable<VaultDatabase['galleryData']> = {};
  const arkanyamonData: NonNullable<VaultDatabase['arkanyamonData']> = {};
  const crossLinks: CrossModuleLink[] = [];

  for (const sdoc of spaceDocs) {
    const spaceId = String(sdoc.spaceId || '');
    const bundle = (sdoc.universe as Record<string, unknown>) || {};
    if (bundle.meta) {
      universes.push(bundle.meta as Universe);
    }
    if (Array.isArray(sdoc.notes)) notes.push(...(sdoc.notes as VaultDatabase['notes']));
    if (Array.isArray(sdoc.avatars)) characterAvatars.push(...(sdoc.avatars as NonNullable<VaultDatabase['characterAvatars']>));
    if (Array.isArray(sdoc.crossLinks)) crossLinks.push(...(sdoc.crossLinks as CrossModuleLink[]));
    if (Array.isArray(bundle.folders)) folders.push(...(bundle.folders as NonNullable<VaultDatabase['folders']>));
    if (Array.isArray(bundle.locations)) locations.push(...(bundle.locations as NonNullable<VaultDatabase['locations']>));
    if (Array.isArray(bundle.timelineEvents)) timelineEvents.push(...(bundle.timelineEvents as VaultDatabase['timelineEvents']));
    if (Array.isArray(bundle.maps)) maps.push(...(bundle.maps as VaultDatabase['maps']));
    if (Array.isArray(bundle.genealogyTrees)) genealogyTrees.push(...(bundle.genealogyTrees as VaultDatabase['genealogyTrees']));
    if (Array.isArray(bundle.whiteboards)) whiteboards.push(...(bundle.whiteboards as VaultDatabase['whiteboards']));
    if (Array.isArray(bundle.standaloneTasks)) standaloneTasks.push(...(bundle.standaloneTasks as VaultDatabase['standaloneTasks']));
    if (Array.isArray(bundle.inboxItems)) inboxItems.push(...(bundle.inboxItems as VaultDatabase['inboxItems']));
    if (bundle.visualData) visualData[spaceId] = bundle.visualData as NonNullable<VaultDatabase['visualData']>[string];
    if (bundle.musicData) musicData[spaceId] = bundle.musicData as NonNullable<VaultDatabase['musicData']>[string];
    if (bundle.casualData) casualData[spaceId] = bundle.casualData as NonNullable<VaultDatabase['casualData']>[string];
    if (bundle.calendarData) calendarData[spaceId] = bundle.calendarData as NonNullable<VaultDatabase['calendarData']>[string];
    if (bundle.libraryData) libraryData[spaceId] = bundle.libraryData as NonNullable<VaultDatabase['libraryData']>[string];
    if (bundle.figData) figData[spaceId] = bundle.figData as NonNullable<VaultDatabase['figData']>[string];
    if (bundle.studioData) studioData[spaceId] = bundle.studioData as NonNullable<VaultDatabase['studioData']>[string];
    if (bundle.galleryData) galleryData[spaceId] = bundle.galleryData as NonNullable<VaultDatabase['galleryData']>[string];
    if (bundle.arkanyamonData) arkanyamonData[spaceId] = bundle.arkanyamonData as NonNullable<VaultDatabase['arkanyamonData']>[string];
  }

  return {
    version: 3,
    activeUniverseId: String(metaData?.activeUniverseId || universes[0]?.id || ''),
    universes,
    notes,
    folders,
    locations,
    characterAvatars,
    timelineEvents,
    maps,
    genealogyTrees,
    whiteboards,
    standaloneTasks,
    inboxItems,
    visualData,
    musicData,
    casualData,
    calendarData,
    libraryData,
    figData,
    studioData,
    galleryData,
    arkanyamonData,
    crossLinks,
    settings: metaData?.settings as VaultDatabase['settings'],
  } as VaultDatabase & { crossLinks?: CrossModuleLink[] };
}
