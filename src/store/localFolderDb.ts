import type { VaultDatabase } from '../types/vault';
import { deepSanitizeVault } from '../utils/assetUrlSanitizer';

const HANDLE_IDB_NAME = 'odira_local_folder_db';
const HANDLE_STORE = 'handles';
const HANDLE_KEY = 'primary_dir';
const VAULT_FILE_NAME = 'odira-cofre.json';
const BLOBS_SUBDIR = 'arquivos';

export interface LocalFolderStatus {
  supported: boolean;
  hasHandle: boolean;
  folderName: string | null;
  permission: 'granted' | 'prompt' | 'denied' | 'unsupported';
  lastSyncedAt: string | null;
}

export function isLocalFolderSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const req = indexedDB.open(HANDLE_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HANDLE_STORE)) {
        db.createObjectStore(HANDLE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Falha ao abrir storage da pasta local'));
  });
}

export async function getStoredDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await openHandleDb();
    return await new Promise<FileSystemDirectoryHandle | null>((resolve) => {
      const tx = db.transaction(HANDLE_STORE, 'readonly');
      const req = tx.objectStore(HANDLE_STORE).get(HANDLE_KEY);
      req.onsuccess = () => resolve((req.result as FileSystemDirectoryHandle) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function saveStoredDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await openHandleDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(HANDLE_STORE, 'readwrite');
    tx.objectStore(HANDLE_STORE).put(handle, HANDLE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearStoredDirectoryHandle(): Promise<void> {
  try {
    const db = await openHandleDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(HANDLE_STORE, 'readwrite');
      tx.objectStore(HANDLE_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

type PermissionCapableHandle = FileSystemDirectoryHandle & {
  queryPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'prompt' | 'denied'>;
  requestPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'prompt' | 'denied'>;
};

export async function checkLocalFolderPermission(
  handle: FileSystemDirectoryHandle | null
): Promise<'granted' | 'prompt' | 'denied'> {
  if (!handle) return 'denied';
  const h = handle as PermissionCapableHandle;
  if (typeof h.queryPermission !== 'function') return 'granted';
  try {
    return await h.queryPermission({ mode: 'readwrite' });
  } catch {
    return 'prompt';
  }
}

export async function verifyOrPickLocalFolder(
  existingHandle?: FileSystemDirectoryHandle | null,
  forceNewPicker = false
): Promise<FileSystemDirectoryHandle | null> {
  if (!isLocalFolderSupported()) return null;
  if (!forceNewPicker && existingHandle) {
    const h = existingHandle as PermissionCapableHandle;
    const perm = await checkLocalFolderPermission(existingHandle);
    if (perm === 'granted') return existingHandle;
    if (typeof h.requestPermission === 'function') {
      const req = await h.requestPermission({ mode: 'readwrite' });
      if (req === 'granted') {
        await saveStoredDirectoryHandle(existingHandle);
        return existingHandle;
      }
    }
  }
  const picker = (window as unknown as {
    showDirectoryPicker: (opts?: { mode?: 'read' | 'readwrite'; id?: string }) => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;
  const picked = await picker({ mode: 'readwrite', id: 'odira-local-vault' });
  await saveStoredDirectoryHandle(picked);
  return picked;
}

export async function readVaultFromLocalFolder(
  handle: FileSystemDirectoryHandle
): Promise<VaultDatabase | null> {
  try {
    const fileHandle = await handle.getFileHandle(VAULT_FILE_NAME, { create: false });
    const file = await fileHandle.getFile();
    const text = await file.text();
    const parsed = deepSanitizeVault(JSON.parse(text) as VaultDatabase);
    if (parsed && Array.isArray(parsed.universes)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function writeVaultToLocalFolder(
  handle: FileSystemDirectoryHandle,
  vault: VaultDatabase
): Promise<boolean> {
  try {
    const fileHandle = await handle.getFileHandle(VAULT_FILE_NAME, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(vault, null, 2));
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

export async function writeBlobToLocalFolder(
  handle: FileSystemDirectoryHandle,
  blobId: string,
  blob: Blob
): Promise<boolean> {
  try {
    const dir = await handle.getDirectoryHandle(BLOBS_SUBDIR, { create: true });
    const fileHandle = await dir.getFileHandle(`${blobId.replace(/[^a-zA-Z0-9_.-]/g, '_')}.bin`, {
      create: true,
    });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

export async function readBlobFromLocalFolder(
  handle: FileSystemDirectoryHandle,
  blobId: string
): Promise<Blob | null> {
  try {
    const dir = await handle.getDirectoryHandle(BLOBS_SUBDIR, { create: false });
    const fileHandle = await dir.getFileHandle(`${blobId.replace(/[^a-zA-Z0-9_.-]/g, '_')}.bin`, {
      create: false,
    });
    return await fileHandle.getFile();
  } catch {
    return null;
  }
}
