import { useCallback, useEffect, useState } from 'react';
import { Database, HardDrive, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  getStorageEstimate,
  requestPersistentStorage,
  type StorageEstimateInfo,
} from '../services/storageService';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function VaultStoragePersistenceCard() {
  const [info, setInfo] = useState<StorageEstimateInfo>({
    usage: 0,
    quota: 0,
    persisted: false,
    supported: false,
  });
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const refreshEstimate = useCallback(async () => {
    setLoading(true);
    try {
      const est = await getStorageEstimate();
      setInfo(est);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshEstimate();
  }, [refreshEstimate]);

  const handleRequestPersist = async () => {
    setRequesting(true);
    setFeedback(null);
    try {
      const granted = await requestPersistentStorage();
      await refreshEstimate();
      setFeedback(
        granted
          ? 'Armazenamento persistente ativado! O navegador não removerá seu cofre automaticamente.'
          : 'O navegador manteve o modo padrão. Adicione o site aos favoritos ou instale como PWA para aumentar a prioridade.'
      );
    } finally {
      setRequesting(false);
    }
  };

  const pct =
    info.quota > 0 ? Math.min(100, Math.round((info.usage / info.quota) * 1000) / 10) : 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <HardDrive className="w-4 h-4 text-[var(--cg-accent)]" />
          <span className="font-medium text-[var(--cg-ink)]">
            Uso estimado:{' '}
            {loading
              ? 'Calculando...'
              : info.supported
                ? `${formatBytes(info.usage)} de ${formatBytes(info.quota)} (${pct}%)`
                : 'API navigator.storage indisponível'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshEstimate()}
            disabled={loading}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>

          <button
            type="button"
            onClick={() => void handleRequestPersist()}
            disabled={requesting || !info.supported || info.persisted}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition ${
              info.persisted
                ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 cursor-default'
                : 'bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white disabled:opacity-50'
            }`}
          >
            {info.persisted ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5" />
                Armazenamento Persistente Ativo
              </>
            ) : (
              <>
                <Database className="w-3.5 h-3.5" />
                {requesting ? 'Solicitando...' : 'Solicitar Armazenamento Persistente'}
              </>
            )}
          </button>
        </div>
      </div>

      {info.supported && info.quota > 0 && (
        <div className="w-full h-2 rounded-full bg-[var(--cg-bg)] border border-[var(--cg-border)] overflow-hidden">
          <div
            className="h-full bg-[var(--cg-accent)] transition-all"
            style={{ width: `${Math.max(1, Math.min(100, pct))}%` }}
          />
        </div>
      )}

      {feedback && (
        <p className="text-[11px] text-[var(--cg-ink-muted)]">{feedback}</p>
      )}
    </div>
  );
}
