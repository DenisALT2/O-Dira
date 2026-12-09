import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { ArtModuleId, CasualGameId } from '../types/vault';
import { db, handleFirestoreError, OperationType } from './firebaseClient';

export interface GlobalChatMessage {
  id: string;
  roomId: 'global';
  senderId: string;
  senderName: string;
  senderPhoto: string;
  kind: 'text' | 'file' | 'game_invite';
  text: string;
  attachmentName?: string;
  attachmentModule?: string;
  attachmentSummary?: string;
  attachmentDataUrl?: string;
  inviteId?: string;
  inviteGameId?: CasualGameId;
  createdAt?: Timestamp | null;
}

export interface GlobalGameInvite {
  id: string;
  roomId: 'global';
  gameId: CasualGameId;
  gameLabel: string;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  status: 'open' | 'accepted' | 'cancelled';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

function clampStr(value: string | undefined | null, maxLen: number): string {
  if (!value) return '';
  return value.trim().slice(0, maxLen);
}

function safeDisplayName(user: User): string {
  const raw = clampStr(user.displayName || user.email?.split('@')[0] || 'Artista', 80);
  return raw.length >= 1 ? raw : 'Artista';
}

function safePhotoUrl(user: User): string {
  const raw = user.photoURL || '';
  return raw.startsWith('https://') ? raw.slice(0, 500) : '';
}

export async function syncChatUserProfile(user: User): Promise<void> {
  if (!user?.uid) return;
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  const displayName = safeDisplayName(user);
  const photoURL = safePhotoUrl(user);
  const email = clampStr(user.email, 200);

  try {
    const publicRef = doc(db, 'users', uid);
    const snap = await getDoc(publicRef);
    if (snap.exists()) {
      await updateDoc(publicRef, {
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(publicRef, {
        uid,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  try {
    const privRef = doc(db, 'users', uid, 'private', 'info');
    const privSnap = await getDoc(privRef);
    if (privSnap.exists()) {
      await updateDoc(privRef, {
        email,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(privRef, {
        uid,
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export function subscribeGlobalMessages(
  onData: (messages: GlobalChatMessage[]) => void,
  onError?: (err: Error) => void
): () => void {
  const colPath = 'chat_messages';
  const q = query(
    collection(db, colPath),
    where('roomId', '==', 'global'),
    orderBy('createdAt', 'asc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: GlobalChatMessage[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<GlobalChatMessage, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeGameInvites(
  onData: (invites: GlobalGameInvite[]) => void,
  onError?: (err: Error) => void
): () => void {
  const colPath = 'game_invites';
  const q = query(
    collection(db, colPath),
    where('roomId', '==', 'global'),
    orderBy('createdAt', 'desc'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: GlobalGameInvite[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<GlobalGameInvite, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function sendChatText(user: User, text: string): Promise<void> {
  const cleanText = clampStr(text, 2000);
  if (!cleanText) return;
  const colPath = 'chat_messages';
  try {
    await addDoc(collection(db, colPath), {
      roomId: 'global',
      senderId: user.uid,
      senderName: safeDisplayName(user),
      senderPhoto: safePhotoUrl(user),
      kind: 'text',
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}

export async function sendChatAttachment(
  user: User,
  input: {
    text?: string;
    attachmentName: string;
    attachmentModule: ArtModuleId | 'arquivo';
    attachmentSummary?: string;
    attachmentDataUrl?: string;
  }
): Promise<void> {
  const colPath = 'chat_messages';
  const safeName = clampStr(input.attachmentName, 140) || 'Arquivo compartilhado';
  const safeModule = clampStr(input.attachmentModule, 40) || 'visual';
  const safeSummary = clampStr(input.attachmentSummary, 300);
  const safeDataUrl =
    input.attachmentDataUrl && input.attachmentDataUrl.length <= 180000
      ? input.attachmentDataUrl
      : '';
  const payload: Record<string, unknown> = {
    roomId: 'global',
    senderId: user.uid,
    senderName: safeDisplayName(user),
    senderPhoto: safePhotoUrl(user),
    kind: 'file',
    text: clampStr(input.text || `Compartilhou "${safeName}"`, 2000),
    attachmentName: safeName,
    attachmentModule: safeModule,
    createdAt: serverTimestamp(),
  };
  if (safeSummary) payload.attachmentSummary = safeSummary;
  if (safeDataUrl) payload.attachmentDataUrl = safeDataUrl;

  try {
    await addDoc(collection(db, colPath), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}

export async function sendGameInvite(
  user: User,
  gameId: CasualGameId,
  gameLabel: string,
  note?: string
): Promise<string> {
  const invitesPath = 'game_invites';
  const messagesPath = 'chat_messages';
  const cleanLabel = clampStr(gameLabel, 60) || gameId;
  const hostName = safeDisplayName(user);
  let inviteId = '';

  try {
    const inviteRef = await addDoc(collection(db, invitesPath), {
      roomId: 'global',
      gameId,
      gameLabel: cleanLabel,
      hostId: user.uid,
      hostName,
      guestId: '',
      guestName: '',
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    inviteId = inviteRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, invitesPath);
  }

  try {
    await addDoc(collection(db, messagesPath), {
      roomId: 'global',
      senderId: user.uid,
      senderName: hostName,
      senderPhoto: safePhotoUrl(user),
      kind: 'game_invite',
      text: clampStr(note || `Convidou para jogar ${cleanLabel}!`, 2000),
      inviteId,
      inviteGameId: gameId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, messagesPath);
  }

  return inviteId;
}

export async function acceptGameInvite(inviteId: string, user: User): Promise<void> {
  const path = `game_invites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'game_invites', inviteId), {
      guestId: user.uid,
      guestName: safeDisplayName(user),
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelGameInvite(inviteId: string): Promise<void> {
  const path = `game_invites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'game_invites', inviteId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteChatMessage(messageId: string): Promise<void> {
  const path = `chat_messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'chat_messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
