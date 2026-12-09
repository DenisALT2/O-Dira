import { CheckCircle2, Cloud, Download, Loader2, LogOut, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import type { AuthUserProfile } from '../services/firebaseAuth';

interface FirebaseCloudPanelProps {
  connected: boolean;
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

export function FirebaseCloudPanel({
  connected,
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
  return (
    <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFCA28]/15 text-[#FFC107] flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--cg-ink)]">
              Nuvem Firebase (Firestore & Auth)
            </h3>
            <p className="text-xs text-[var(--cg-ink-muted)] mt-0.5">
              Sua sessão permanece conectada indefinidamente neste navegador até você clicar em sair.
            </p>
          </div>
        </div>

        {connected && userProfile ? (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#5C2327] text-[#FCA5A5] hover:bg-[#3B181C]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair do Firebase</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={loggingIn}
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-xl bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white disabled:opacity-50"
          >
            {loggingIn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />}
            <span>{loggingIn ? 'Conectando...' : 'Entrar com Google (Firebase)'}</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="px-3 py-2 rounded-lg bg-[#3A181B] border border-[#6B272D] text-xs text-[#FECACA]">
          {errorMsg}
        </div>
      )}

      {connected && userProfile && (
        <div className="space-y-3 pt-3 border-t border-[var(--cg-border)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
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

            <div className="inline-flex items-center gap-1.5 text-[11px] text-[#4ADE80]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {syncing
                  ? 'Sincronizando...'
                  : hasPending
                  ? 'Alterações pendentes'
                  : lastSyncedAt
                  ? `Salvo às ${new Date(lastSyncedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
                  : 'Conectado'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={onSaveNow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white disabled:opacity-50"
            >
              {syncing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>Salvar agora no Firebase</span>
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={onLoadFromCloud}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Restaurar dados do Firebase</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-[var(--cg-ink-muted)]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" />
            <span>
              Arquivos binários pesados (vídeos, áudios e PDFs) ficam no armazenamento local rápido e seus espaços, notas, pastas, álbuns e configurações sincronizam no Firestore.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
