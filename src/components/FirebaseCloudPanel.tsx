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
import type { AuthUserProfile } from '../services/firebaseAuth';
import { DRIVE_ROOT_FOLDER_NAME } from '../services/driveService';
import { AccessibleTooltip } from './ui';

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
  driveFolderName = DRIVE_ROOT_FOLDER_NAME,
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
          : 'Pasta conectada'
      : driveNeedsReauth
        ? 'Reconectar permissão do Drive'
        : 'Não conectado';

  const statusDotClass = driveConnected
    ? 'bg-emerald-500'
    : driveNeedsReauth
      ? 'bg-amber-400'
      : 'bg-slate-400';

  return (
    <div className="rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AccessibleTooltip
          title={driveFolderName}
          content="Cofre e arquivos na pasta O-DIRÃ Vault do Google Drive · Chat e jogos no Firestore."
          side="top"
        >
          <div tabIndex={0} className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)] rounded-lg">
            <div className="w-9 h-9 rounded-xl bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] flex items-center justify-center shrink-0">
              <Cloud className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-[var(--cg-ink)] truncate">
              Google Drive &amp; Conta Google
            </h3>
          </div>
        </AccessibleTooltip>

        {connected && userProfile ? (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#5C2327] text-[#FCA5A5] hover:bg-[#3B181C]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={loggingIn}
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-xl bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white disabled:opacity-50"
          >
            {loggingIn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />}
            <span>{loggingIn ? 'Conectando...' : 'Conectar com Google'}</span>
          </button>
        )}
      </div>

      {/* O-DIRÃ Vault folder connection status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <FolderSync className="w-4 h-4 text-[var(--cg-accent-text)] shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--cg-ink)]">
              <span className="truncate">{driveFolderName}</span>
              <span className={`w-2 h-2 rounded-full shrink-0 ${statusDotClass}`} />
            </div>
            <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">
              {driveStatusLabel}
              {driveFolderId ? ' · books/ · media/ · backups/' : ''}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={syncing || loggingIn}
          onClick={onSaveNow}
          data-testid="drive-force-sync-btn"
          className={
            connected
              ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white disabled:opacity-50'
              : 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] disabled:opacity-50'
          }
        >
          {syncing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          <span>{driveConnected ? 'Sincronizar agora' : driveNeedsReauth ? 'Reconectar e sincronizar' : 'Sincronizar agora'}</span>
        </button>
      </div>

      {firestoreCircuitOpen && (
        <div
          role="status"
          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-amber-500/35 bg-amber-500/10 text-xs text-amber-200"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            Cota diária do Firestore atingida nesta sessão. Seu cofre continua salvando normalmente no Google Drive e no IndexedDB.
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="px-3 py-2 rounded-lg bg-[#3A181B] border border-[#6B272D] text-xs text-[#FECACA]">
          {errorMsg}
        </div>
      )}

      {connected && userProfile && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--cg-border)]">
          <div className="flex items-center gap-2.5 min-w-0">
            {userProfile.photoURL ? (
              <img
                src={userProfile.photoURL}
                alt={userProfile.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full border border-[var(--cg-border)] object-cover"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] flex items-center justify-center text-xs font-semibold">
                {userProfile.displayName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--cg-ink)] truncate">
                {userProfile.displayName}
              </div>
              <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                {userProfile.email}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={syncing || loggingIn}
            onClick={onLoadFromCloud}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Restaurar do Drive</span>
          </button>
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
 * Compact Google Drive folder status + manual sync button for the Cofre tab.
 */
export function DriveVaultStatusCard({
  driveConnected,
  driveNeedsReauth,
  driveFolderName = DRIVE_ROOT_FOLDER_NAME,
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
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--cg-ink)]">
              <span className="truncate">{driveFolderName}</span>
              <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
            </div>
            <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">{statusText}</div>
          </div>
        </div>

        <button
          type="button"
          disabled={syncing}
          onClick={onForceSync}
          data-testid="cofre-drive-sync-btn"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white disabled:opacity-50"
        >
          {syncing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          <span>{driveConnected ? 'Sincronizar agora' : 'Conectar e sincronizar'}</span>
        </button>
      </div>

      {firestoreCircuitOpen && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 text-[11px] text-amber-200">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Firestore pausado por cota nesta sessão · Google Drive e IndexedDB ativos.</span>
        </div>
      )}
    </div>
  );
}
