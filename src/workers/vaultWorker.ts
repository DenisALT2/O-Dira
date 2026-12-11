/**
 * Dedicated Web Worker for off-main-thread Ctrl+K search indexing
 * and Vault JSON backup serialization to keep the UI locked at 60 FPS.
 */

export interface WorkerSearchDoc {
  id: string;
  kind: 'note' | 'book' | 'gallery' | 'track' | 'event' | 'map';
  title: string;
  subtitle?: string;
  searchText: string;
}

export type VaultWorkerRequest =
  | { type: 'INDEX_DOCS'; docs: WorkerSearchDoc[] }
  | { type: 'SEARCH_DOCS'; requestId: number; query: string; limit?: number }
  | { type: 'SERIALIZE_VAULT'; requestId: number; payload: unknown }
  | { type: 'OPFS_WRITE_VAULT'; requestId: number; fileName: string; json: string }
  | { type: 'OPFS_READ_VAULT'; requestId: number; fileName: string }
  | { type: 'OPFS_WRITE_BINARY'; requestId: number; fileName: string; buffer: ArrayBuffer };

export type VaultWorkerResponse =
  | { type: 'INDEX_READY'; count: number }
  | { type: 'SEARCH_RESULTS'; requestId: number; results: WorkerSearchDoc[] }
  | { type: 'SERIALIZE_RESULT'; requestId: number; json: string }
  | { type: 'OPFS_WRITE_RESULT'; requestId: number; ok: boolean; error?: string }
  | { type: 'OPFS_READ_RESULT'; requestId: number; json: string | null; error?: string }
  | { type: 'OPFS_BINARY_RESULT'; requestId: number; ok: boolean; buffer?: ArrayBuffer; error?: string };

export const MAX_VAULT_WORKER_POOL = 4;

interface SyncAccessHandleLike {
  truncate: (newSize: number) => void;
  write: (buffer: Uint8Array, options?: { at?: number }) => number;
  read: (buffer: Uint8Array, options?: { at?: number }) => number;
  getSize: () => number;
  flush: () => void;
  close: () => void;
}

interface OpfsFileHandleWithSync extends FileSystemFileHandle {
  createSyncAccessHandle?: () => Promise<SyncAccessHandleLike>;
}

let indexedDocs: WorkerSearchDoc[] = [];

self.onmessage = (ev: MessageEvent<VaultWorkerRequest>) => {
  const msg = ev.data;
  if (!msg) return;

  if (msg.type === 'INDEX_DOCS') {
    indexedDocs = msg.docs.map((d) => ({
      ...d,
      searchText: `${d.title} ${d.subtitle || ''} ${d.searchText}`.toLowerCase(),
    }));
    const res: VaultWorkerResponse = { type: 'INDEX_READY', count: indexedDocs.length };
    self.postMessage(res);
    return;
  }

  if (msg.type === 'SEARCH_DOCS') {
    const q = msg.query.trim().toLowerCase();
    const limit = msg.limit ?? 30;
    const results = !q
      ? indexedDocs.slice(0, limit)
      : indexedDocs.filter((d) => d.searchText.includes(q)).slice(0, limit);
    const res: VaultWorkerResponse = {
      type: 'SEARCH_RESULTS',
      requestId: msg.requestId,
      results,
    };
    self.postMessage(res);
    return;
  }

  if (msg.type === 'SERIALIZE_VAULT') {
    const json = JSON.stringify(msg.payload, null, 2);
    const res: VaultWorkerResponse = {
      type: 'SERIALIZE_RESULT',
      requestId: msg.requestId,
      json,
    };
    self.postMessage(res);
    return;
  }

  if (msg.type === 'OPFS_WRITE_VAULT') {
    void (async () => {
      try {
        const root = await navigator.storage.getDirectory();
        const fileHandle = (await root.getFileHandle(msg.fileName, {
          create: true,
        })) as OpfsFileHandleWithSync;
        if (typeof fileHandle.createSyncAccessHandle === 'function') {
          const access = await fileHandle.createSyncAccessHandle();
          try {
            const bytes = new TextEncoder().encode(msg.json);
            access.truncate(0);
            access.write(bytes, { at: 0 });
            access.flush();
          } finally {
            access.close();
          }
        } else {
          const writable = await fileHandle.createWritable();
          await writable.write(msg.json);
          await writable.close();
        }
        const res: VaultWorkerResponse = {
          type: 'OPFS_WRITE_RESULT',
          requestId: msg.requestId,
          ok: true,
        };
        self.postMessage(res);
      } catch (err) {
        const res: VaultWorkerResponse = {
          type: 'OPFS_WRITE_RESULT',
          requestId: msg.requestId,
          ok: false,
          error: err instanceof Error ? err.message : 'OPFS write failed',
        };
        self.postMessage(res);
      }
    })();
    return;
  }

  if (msg.type === 'OPFS_READ_VAULT') {
    void (async () => {
      try {
        const root = await navigator.storage.getDirectory();
        const fileHandle = (await root.getFileHandle(msg.fileName, {
          create: false,
        })) as OpfsFileHandleWithSync;
        let json: string;
        if (typeof fileHandle.createSyncAccessHandle === 'function') {
          const access = await fileHandle.createSyncAccessHandle();
          try {
            const size = access.getSize();
            const buf = new Uint8Array(size);
            access.read(buf, { at: 0 });
            json = new TextDecoder().decode(buf);
          } finally {
            access.close();
          }
        } else {
          const file = await fileHandle.getFile();
          json = await file.text();
        }
        const res: VaultWorkerResponse = {
          type: 'OPFS_READ_RESULT',
          requestId: msg.requestId,
          json,
        };
        self.postMessage(res);
      } catch (err) {
        const res: VaultWorkerResponse = {
          type: 'OPFS_READ_RESULT',
          requestId: msg.requestId,
          json: null,
          error: err instanceof Error ? err.message : 'OPFS read failed',
        };
        self.postMessage(res);
      }
    })();
  }
};
