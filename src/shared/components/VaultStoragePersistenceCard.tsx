import { useCallback, useEffect, useState } from 'react';
import { Database, HardDrive, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  getStorageEstimate,
  requestPersistentStorage,
  type StorageEstimateInfo,
} from '../../services/storageService';
import { AccessibleTooltip } from '../ui';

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
          <HardDrive className="w-4 h-4 text-[var(--accent-primary)]" />
          <span className="font-medium text-[var(--text-primary)]">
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
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 text-[var(--text-primary)] hover:border-[var(--accent-primary)]/60 hover:bg-[var(--hover-tint)] active:scale-[0.97] transition-all cursor-pointer disabled:opacity-45"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>

          <AccessibleTooltip
            title={
              info.persisted
                ? 'Armazenamento persistente ativo'
                : 'Ativar armazenamento persistente'
            }
            content={
              info.persisted
                ? 'O navegador protege seus dados locais e não apaga seu cofre automaticamente quando o espaço em disco diminuir.'
                : 'Pede ao navegador para proteger seus dados locais contra limpeza automática quando o espaço em disco diminuir.'
            }
            side="top"
          >
            <button
              type="button"
              onClick={() => {
                if (requesting || !info.supported || info.persisted) return;
                void handleRequestPersist();
              }}
              aria-disabled={requesting || !info.supported || info.persisted}
              aria-label={
                info.persisted
                  ? 'Armazenamento persistente ativo'
                  : 'Proteger dados locais contra limpeza automática do navegador'
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                info.persisted
                  ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 cursor-default'
                  : requesting || !info.supported
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] opacity-50 cursor-not-allowed'
                    : 'bg-[var(--accent-primary)] hover:bg-[var(--cg-accent-hover)] text-[var(--accent-contrast)] shadow-sm active:scale-[0.97] cursor-pointer'
              }`}
            >
              {info.persisted ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Protegido
                </>
              ) : (
                <>
                  <Database className="w-3.5 h-3.5" />
                  {requesting ? 'Solicitando...' : 'Proteger dados'}
                </>
              )}
            </button>
          </AccessibleTooltip>
        </div>
      </div>

      {info.supported && info.quota > 0 && (
        <div className="w-full h-2 rounded-full bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] overflow-hidden">
          <div
            className="h-full bg-[var(--accent-primary)] transition-all"
            style={{ width: `${Math.max(1, Math.min(100, pct))}%` }}
          />
        </div>
      )}

      {feedback && (
        <p className="text-[11px] text-[var(--text-secondary)]">{feedback}</p>
      )}
    </div>
  );
}
