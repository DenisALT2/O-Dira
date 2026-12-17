import {
  AlertTriangle,
  Cloud,
  Download,
  FolderSync,
  Loader2,
  LogOut,
  RefreshCw,
  Upload,
} from 'lucide-react';
import type { AuthUserProfile } from '../../services/firebaseAuth';
import { AccessibleTooltip } from '../ui';

export function GoogleIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function GoogleDriveIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 87.3 78"
      aria-hidden="true"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z"
        fill="#0066DA"
      />
      <path
        d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z"
        fill="#00AC47"
      />
      <path
        d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z"
        fill="#EA4335"
      />
      <path
        d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z"
        fill="#00832D"
      />
      <path
        d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"
        fill="#2684FC"
      />
      <path
        d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z"
        fill="#FFBA00"
      />
    </svg>
  );
}

export interface FirebaseCloudPanelProps {
  connected: boolean;
  driveConnected: boolean;
  driveNeedsReauth?: boolean;
  driveFolderId?: string | null;
  driveFolderName?: string;
  firestoreCircuitOpen?: boolean;
  userProfile: AuthUserProfile | null;
  loggingIn: boolean;
  syncing: boolean;
  hasPending: boolean;
  lastSyncedAt: string | null;
  errorMsg: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveNow: () => void;
  onLoadFromCloud: () => void;
}

function formatSyncTime(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function FirebaseCloudPanel({
  connected,
  driveConnected,
  driveNeedsReauth = false,
  driveFolderId = null,
  firestoreCircuitOpen = false,
  userProfile,
  loggingIn,
  syncing,
  hasPending,
  lastSyncedAt,
  errorMsg,
  onSignIn,
  onSignOut,
  onSaveNow,
  onLoadFromCloud,
}: FirebaseCloudPanelProps) {
  const syncedTime = formatSyncTime(lastSyncedAt);

  const driveStatusLabel = syncing
    ? 'Sincronizando...'
    : driveConnected
      ? hasPending
        ? 'Alterações pendentes'
        : syncedTime
          ? `Sincronizado às ${syncedTime}`
          : 'Conectado'
      : driveNeedsReauth
        ? 'Reconectar permissão do Drive'
        : 'Não conectado';

  const statusDotClass = driveConnected
    ? 'bg-emerald-500'
    : driveNeedsReauth
      ? 'bg-amber-400'
      : 'bg-slate-400';

  return (
    <div
      style={{ padding: 'var(--odira-pad, 1rem)' }}
      className="odira-surface-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AccessibleTooltip
          title="Sincronizar na Nuvem"
          content="Conecta sua conta Google para manter seu cofre, arquivos e preferências sincronizados no Google Drive."
          side="top"
        >
          <div
            tabIndex={0}
            className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] rounded-lg"
          >
            <div className="w-9 h-9 rounded-xl bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] flex items-center justify-center shrink-0">
              <Cloud className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
              Sincronizar na Nuvem
            </h3>
          </div>
        </AccessibleTooltip>

        {connected && userProfile ? (
          <AccessibleTooltip
            title="Sair da conta Google"
            content="Desconecta sua conta Google desta sessão sem apagar os dados locais."
            side="top"
          >
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sair da conta Google"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-rose-400/60 dark:border-rose-600/60 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>
          </AccessibleTooltip>
        ) : (
          <AccessibleTooltip
            title="Conectar com Google"
            content="Inicia sessão com sua conta Google para habilitar a sincronização na nuvem."
            side="top"
          >
            <button
              type="button"
              disabled={loggingIn}
              onClick={onSignIn}
              aria-label="Conectar com Google para sincronizar na nuvem"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--cg-accent-hover)] text-[var(--accent-contrast)] shadow-sm active:scale-[0.97] transition-all cursor-pointer disabled:opacity-50"
            >
              {loggingIn ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <span className="w-4 h-4 rounded-full bg-white flex items-center justify-center shrink-0">
                  <GoogleIcon className="w-3 h-3" />
                </span>
              )}
              <span>{loggingIn ? 'Conectando...' : 'Conectar com Google'}</span>
            </button>
          </AccessibleTooltip>
        )}
      </div>

      {/* Cloud connection status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <FolderSync className="w-4 h-4 text-[var(--cg-accent-text)] shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
              <span className={`w-2 h-2 rounded-full shrink-0 ${statusDotClass}`} />
              <span className="truncate">{driveStatusLabel}</span>
            </div>
            {driveFolderId && (
              <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                books/ · media/ · backups/
              </div>
            )}
          </div>
        </div>

        <AccessibleTooltip
          title={driveNeedsReauth ? 'Reconectar e sincronizar' : 'Sincronizar'}
          content={
            driveNeedsReauth
              ? 'Renova a permissão de acesso ao Google Drive e envia suas alterações pendentes.'
              : 'Envia imediatamente as alterações locais do seu cofre para o Google Drive.'
          }
          side="top"
        >
          <button
            type="button"
            disabled={syncing || loggingIn}
            onClick={onSaveNow}
            data-testid="drive-force-sync-btn"
            aria-label={
              driveNeedsReauth
                ? 'Reconectar permissão do Google Drive e sincronizar'
                : 'Sincronizar alterações com o Google Drive'
            }
            className={
              connected
                ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--cg-accent-hover)] text-[var(--accent-contrast)] shadow-sm active:scale-[0.97] transition-all cursor-pointer disabled:opacity-50'
                : 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]/60 hover:bg-[var(--hover-tint)] active:scale-[0.97] transition-all cursor-pointer disabled:opacity-50'
            }
          >
            {syncing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>{driveNeedsReauth ? 'Reconectar e sincronizar' : 'Sincronizar'}</span>
          </button>
        </AccessibleTooltip>
      </div>

      {firestoreCircuitOpen && (
        <div
          role="status"
          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-amber-500/35 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>
            Cota diária do Firestore atingida nesta sessão. Seu cofre continua salvando normalmente no Google Drive e no armazenamento local.
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="px-3 py-2 rounded-lg bg-rose-500/12 border border-rose-500/35 text-xs text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {connected && userProfile && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]/70">
          <div className="flex items-center gap-2.5 min-w-0">
            {userProfile.photoURL ? (
              <img
                src={userProfile.photoURL}
                alt={userProfile.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full border border-[var(--border-subtle)] object-cover"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] flex items-center justify-center text-xs font-semibold">
                {userProfile.displayName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {userProfile.displayName}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] truncate">
                {userProfile.email}
              </div>
            </div>
          </div>

          <AccessibleTooltip
            title="Restaurar do Drive"
            content="Baixa a versão mais recente do seu cofre armazenada no Google Drive para este dispositivo."
            side="top"
          >
            <button
              type="button"
              disabled={syncing || loggingIn}
              onClick={onLoadFromCloud}
              aria-label="Restaurar cópia do cofre salva no Google Drive"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 text-[var(--text-primary)] hover:border-[var(--accent-primary)]/60 hover:bg-[var(--hover-tint)] active:scale-[0.97] transition-all cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Restaurar do Drive</span>
            </button>
          </AccessibleTooltip>
        </div>
      )}
    </div>
  );
}

interface DriveVaultStatusCardProps {
  driveConnected: boolean;
  driveNeedsReauth: boolean;
  driveFolderName?: string;
  firestoreCircuitOpen?: boolean;
  syncing: boolean;
  hasPending: boolean;
  lastSyncedAt: string | null;
  onForceSync: () => void;
}

/**
 * Compact Google Drive status + manual sync button.
 */
export function DriveVaultStatusCard({
  driveConnected,
  driveNeedsReauth,
  firestoreCircuitOpen = false,
  syncing,
  hasPending,
  lastSyncedAt,
  onForceSync,
}: DriveVaultStatusCardProps) {
  const syncedTime = formatSyncTime(lastSyncedAt);
  const statusText = syncing
    ? 'Sincronizando cofre...'
    : driveConnected
      ? hasPending
        ? 'Conectado · alterações pendentes'
        : syncedTime
          ? `Conectado · último envio às ${syncedTime}`
          : 'Conectado ao Google Drive'
      : driveNeedsReauth
        ? 'Permissão do Drive expirada · clique para reconectar'
        : 'Desconectado · clique para conectar o Google Drive';

  const dotClass = driveConnected
    ? 'bg-emerald-500'
    : driveNeedsReauth
      ? 'bg-amber-400'
      : 'bg-slate-400';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <FolderSync className="w-4 h-4 text-[var(--cg-accent-text)] shrink-0" />
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
            <div className="text-xs text-[var(--text-secondary)] truncate">{statusText}</div>
          </div>
        </div>

        <button
          type="button"
          disabled={syncing}
          onClick={onForceSync}
          data-testid="cofre-drive-sync-btn"
          aria-label={driveConnected ? 'Sincronizar alterações com o Google Drive' : 'Conectar e sincronizar com o Google Drive'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--cg-accent-hover)] text-[var(--accent-contrast)] shadow-sm active:scale-[0.97] transition-all cursor-pointer disabled:opacity-50"
        >
          {syncing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          <span>{driveConnected ? 'Sincronizar' : 'Conectar e sincronizar'}</span>
        </button>
      </div>

      {firestoreCircuitOpen && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 text-[11px] text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>Firestore pausado por cota nesta sessão · Google Drive e armazenamento local ativos.</span>
        </div>
      )}
    </div>
  );
}
