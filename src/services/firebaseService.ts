// Unified Firebase service: Google Auth, Firestore Vault sync, fragmented
// chunked Library book sync (cross-device), and Global Chat realtime rooms.

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebaseClient';

export {
  auth,
  db,
  firebaseApp,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
  type FirestoreErrorInfo,
} from './firebaseClient';

export {
  deleteSpaceFromFirestore,
  firebaseGoogleSignIn,
  firebaseLogout,
  initFirebaseAuth,
  initFirebasePersistence,
  loadVaultFromFirestore,
  saveVaultToFirestore,
  syncUserProfileToFirestore,
  toUserProfile,
  type AuthUserProfile,
} from './firebaseAuth';

export {
  acceptGameInvite,
  cancelGameInvite,
  deleteChatMessage,
  sendChatAttachment,
  sendChatText,
  sendGameInvite,
  subscribeGameInvites,
  subscribeGlobalMessages,
  syncChatUserProfile,
  type GlobalChatMessage,
  type GlobalGameInvite,
} from './chatService';

// --- Fragmented Chunked Book Sync (Cross-Device Firestore Persistence) ---

// ~520 KB of base64 text (~390 KB raw bytes) keeps each Firestore doc safely < 1 MiB
const BOOK_CHUNK_BASE64_LEN = 520_000;
const MAX_BOOK_CHUNKS = 120; // ~46 MB max per book

export interface BookChunkUploadResult {
  bookId: string;
  totalChunks: number;
  byteLength: number;
  syncedAt: string;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const step = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(i + step, bytes.length));
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

function base64ToUint8Array(b64: string): Uint8Array {
  const binary = atob(b64);
  const len = binary.length;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function sanitizeBookIdForDoc(bookId: string): string {
  return bookId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
}

/**
 * Splits a binary book Blob (PDF/EPUB/etc.) into safe base64 chunks and uploads
 * them under `users/{uid}/book_chunks/{bookId}_p_{index}` for cross-device sync.
 */
export async function uploadBookChunksToFirestore(
  uid: string,
  bookId: string,
  blob: Blob,
  onProgress?: (done: number, total: number) => void
): Promise<BookChunkUploadResult | null> {
  const user = auth.currentUser;
  if (!user || user.uid !== uid || !user.emailVerified) return null;

  const safeBookId = sanitizeBookIdForDoc(bookId);
  const buffer = await blob.arrayBuffer();
  const base64 = uint8ArrayToBase64(new Uint8Array(buffer));
  const totalChunks = Math.max(1, Math.ceil(base64.length / BOOK_CHUNK_BASE64_LEN));
  if (totalChunks > MAX_BOOK_CHUNKS) {
    throw new Error('Livro excede o limite de sincronização em nuvem (~45 MB).');
  }

  const mimeType = (blob.type || 'application/pdf').slice(0, 120);

  for (let i = 0; i < totalChunks; i++) {
    const slice = base64.slice(i * BOOK_CHUNK_BASE64_LEN, (i + 1) * BOOK_CHUNK_BASE64_LEN);
    const chunkId = `${safeBookId}_p_${String(i).padStart(3, '0')}`;
    const chunkRef = doc(db, 'users', uid, 'book_chunks', chunkId);
    try {
      await setDoc(chunkRef, {
        uid,
        bookId: safeBookId,
        chunkIndex: i,
        totalChunks,
        mimeType,
        data: slice,
        updatedAt: serverTimestamp(),
      });
      onProgress?.(i + 1, totalChunks);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/book_chunks/${chunkId}`);
    }
  }

  return {
    bookId: safeBookId,
    totalChunks,
    byteLength: buffer.byteLength,
    syncedAt: new Date().toISOString(),
  };
}

/**
 * Reassembles a fragmented book stored in Firestore chunks into a local Blob.
 */
export async function downloadBookChunksFromFirestore(
  uid: string,
  bookId: string
): Promise<Blob | null> {
  const user = auth.currentUser;
  if (!user || user.uid !== uid) return null;

  const safeBookId = sanitizeBookIdForDoc(bookId);
  const colPath = `users/${uid}/book_chunks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'book_chunks'),
      where('uid', '==', uid),
      where('bookId', '==', safeBookId),
      limit(MAX_BOOK_CHUNKS)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;

    const docs = snap.docs
      .map((d) => d.data() as { chunkIndex: number; totalChunks: number; mimeType?: string; data: string })
      .sort((a, b) => a.chunkIndex - b.chunkIndex);

    const expected = docs[0]?.totalChunks || docs.length;
    if (docs.length < expected) return null;

    const joinedBase64 = docs.map((d) => d.data || '').join('');
    const bytes = base64ToUint8Array(joinedBase64);
    const mimeType = docs[0]?.mimeType || 'application/pdf';
    return new Blob([bytes.buffer as ArrayBuffer], { type: mimeType });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

/**
 * Deletes all Firestore chunks associated with a removed Library book.
 */
export async function deleteBookChunksFromFirestore(uid: string, bookId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== uid || !user.emailVerified) return;

  const safeBookId = sanitizeBookIdForDoc(bookId);
  try {
    const q = query(
      collection(db, 'users', uid, 'book_chunks'),
      where('uid', '==', uid),
      where('bookId', '==', safeBookId),
      limit(MAX_BOOK_CHUNKS)
    );
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/book_chunks/${safeBookId}`);
  }
}
