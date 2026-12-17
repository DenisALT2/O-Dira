import { AlertTriangle, CloudDownload, GitMerge, HardDriveUpload, X } from 'lucide-react';
import type { DriveVaultRevisionMeta } from '../../services/driveService';
import { AccessibleTooltip } from '../ui';

export interface DriveConflictModalProps {
  open: boolean;
  remoteMeta: DriveVaultRevisionMeta | null;
  localMeta: DriveVaultRevisionMeta | null;
  busy?: boolean;
  onKeepLocal: () => void;
  onDownloadCloud: () => void;
  onMerge: () => void;
  onClose: () => void;
}

export function DriveConflictModal({
  open,
  remoteMeta,
  localMeta,
  busy = false,
  onKeepLocal,
  onDownloadCloud,
  onMerge,
  onClose,
}: DriveConflictModalProps) {
  if (!open || !remoteMeta) return null;

  const formatTime = (iso?: string | null) => {
    if (!iso) return 'desconhecido';
    try {
      return new Date(iso).toLocaleString('pt-BR');
    } catch {
      return iso;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-conflict-title"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg rounded-2xl odira-surface-elevated odira-popover-enter border border-[var(--border-subtle)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-500 dark:text-amber-300">
              <AlertTriangle className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 id="drive-conflict-title" className="text-sm font-semibold text-[var(--text-primary)]">
                Conflito detectado no Google Drive
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                A sobrescrita automática foi pausada para proteger seus dados.
              </p>
            </div>
          </div>
          <AccessibleTooltip content="Fechar janela de conflito" side="left">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Fechar janela de conflito"
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
        </div>

        <div className="p-5 space-y-4 text-xs text-[var(--cg-ink-muted)]">
          <p>
            O arquivo <code className="text-[var(--cg-ink)]">odira-vault.json</code> no Google Drive foi
            alterado em outro dispositivo ou aba desde sua última sincronização.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl bg-[var(--cg-bg)]/70 border border-[var(--cg-border)] p-3 text-[11px]">
            <div>
              <span className="font-semibold text-[var(--cg-ink)] block">Última revisão conhecida</span>
              <span>Modificado: {formatTime(localMeta?.modifiedTime)}</span>
              {localMeta?.headRevisionId && (
                <span className="block opacity-75 truncate">Rev: {localMeta.headRevisionId}</span>
              )}
            </div>
            <div>
              <span className="font-semibold text-amber-300 block">Revisão atual na Nuvem</span>
              <span>Modificado: {formatTime(remoteMeta.modifiedTime)}</span>
              {remoteMeta.headRevisionId && (
                <span className="block opacity-75 truncate">Rev: {remoteMeta.headRevisionId}</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={onMerge}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--cg-accent-hover)] text-[var(--accent-contrast)] font-medium transition disabled:opacity-50 text-left cursor-pointer"
            >
              <GitMerge className="w-4 h-4 shrink-0" />
              <div>
                <div className="text-xs font-semibold">Mesclar (Recomendado)</div>
                <div className="text-[11px] opacity-85">
                  Combina espaços, notas e registros locais e da nuvem preservando os mais recentes.
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={onKeepLocal}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] border border-[var(--cg-border)] text-[var(--cg-ink)] transition disabled:opacity-50 text-left"
            >
              <HardDriveUpload className="w-4 h-4 shrink-0 text-amber-300" />
              <div>
                <div className="text-xs font-semibold">Manter Local + cópia de conflito</div>
                <div className="text-[11px] text-[var(--cg-ink-muted)]">
                  Salva uma cópia datada em backups/ no Drive e envia sua versão local.
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={onDownloadCloud}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] border border-[var(--cg-border)] text-[var(--cg-ink)] transition disabled:opacity-50 text-left"
            >
              <CloudDownload className="w-4 h-4 shrink-0 text-sky-400" />
              <div>
                <div className="text-xs font-semibold">Baixar Nuvem</div>
                <div className="text-[11px] text-[var(--cg-ink-muted)]">
                  Descarta alterações locais pendentes e carrega a versão do Google Drive.
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
