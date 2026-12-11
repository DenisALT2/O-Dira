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
  | { type: 'SERIALIZE_VAULT'; requestId: number; payload: unknown };

export type VaultWorkerResponse =
  | { type: 'INDEX_READY'; count: number }
  | { type: 'SEARCH_RESULTS'; requestId: number; results: WorkerSearchDoc[] }
  | { type: 'SERIALIZE_RESULT'; requestId: number; json: string };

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
  }
};
