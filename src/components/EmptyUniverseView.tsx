import { useRef, useState } from 'react';
import {
  Check,
  Cloud,
  FolderCheck,
  FolderOpen,
  HardDrive,
  LogOut,
  Palette,
  Plus,
  RefreshCw,
  Upload,
} from 'lucide-react';
import type { AppSettings, ArtModuleId, Universe } from '../types/vault';
import {
  ART_MODULES,
  nextDefaultSpaceName,
  resolveAutoSpaceIcon,
} from '../data/workspaceFormats';
import type { LocalFolderStatus } from '../store/localFolderDb';
import { DynamicIcon } from './IconRegistry';
import { useCustomization } from './CustomizationProvider';

export interface CreateWorkspacePayload {
  modules: ArtModuleId[];
  name: string;
  tagline?: string;
}

interface EmptyUniverseViewProps {
  settings: AppSettings;
  existingUniverses: Universe[];
  driveConnected?: boolean;
  driveLoggingIn?: boolean;
  driveUserEmail?: string;
  localFolderStatus: LocalFolderStatus;
  onConnectDrive?: () => void;
  onSignOutDrive?: () => void;
  onOpenDriveSettings?: () => void;
  onPickLocalFolder: (forceNew?: boolean) => void;
  onClearLocalFolder: () => void;
  onCreateUniverse: (data: CreateWorkspacePayload) => void;
  onImportVaultFile: (file: File) => void;
  onOpenSettings: () => void;
}

export function EmptyUniverseView({
  settings,
  existingUniverses,
  driveConnected = false,
  driveLoggingIn = false,
  driveUserEmail,
  localFolderStatus,
  onConnectDrive,
  onSignOutDrive,
  onOpenDriveSettings,
  onPickLocalFolder,
  onClearLocalFolder,
  onCreateUniverse,
  onImportVaultFile,
  onOpenSettings,
}: EmptyUniverseViewProps) {
  const [selectedModules, setSelectedModules] = useState<ArtModuleId[]>([]);
  const [dragModId, setDragModId] = useState<ArtModuleId | null>(null);
  const [dropModId, setDropModId] = useState<ArtModuleId | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const customization = useCustomization();

  const orderedModules = customization
    ? customization.orderItems('empty_modules', ART_MODULES, (m) => m.id)
    : ART_MODULES;
  const defaultModIds = ART_MODULES.map((m) => m.id);

  const defaultName = nextDefaultSpaceName(existingUniverses);

  const toggleModuleSelection = (id: ArtModuleId) => {
    setSelectedModules((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleQuickCreateModule = (id: ArtModuleId) => {
    onCreateUniverse({
      modules: [id],
      name: defaultName,
    });
  };

  const handleCreateCombined = () => {
    const mods: ArtModuleId[] = selectedModules.length > 0 ? selectedModules : ['visual'];
    onCreateUniverse({
      modules: mods,
      name: defaultName,
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-[var(--cg-bg)] flex items-center justify-center px-5 py-8">
      <div className="w-full max-w-4xl space-y-6">
        {/* Cabeçalho editorial limpo */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] flex items-center justify-center border border-[var(--cg-border)]">
              <DynamicIcon name={settings.identity.brandIcon || 'compass'} className="w-5 h-5" />
            </div>
            <h1 className="font-editorial text-3xl font-semibold text-[var(--cg-ink)] tracking-tight">
              {settings.identity.brandName || 'O-Dirã'}
            </h1>
          </div>
          <p className="text-sm text-[var(--cg-ink-muted)] max-w-2xl mx-auto">
            {settings.identity.brandSubtitle ||
              'A Coletânea Mais Completa e Dinâmica de Ferramentas Para Produzir Arte Humana!'}
          </p>
        </div>

        {/* Caixa principal com 2 seções */}
        <div className="rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-6 space-y-6 shadow-xl">
          {/* Seção 1: Escolher Espaço / Módulos das Artes */}
          <section className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[var(--cg-ink)]">
                  1. Criar novo espaço ({defaultName})
                </h2>
                <p className="text-xs text-[var(--cg-ink-muted)]">
                  Clique em um módulo para criar imediatamente com ícone automático, ou marque vários para combinar.
                </p>
              </div>

              {selectedModules.length >= 2 && (
                <button
                  type="button"
                  onClick={handleCreateCombined}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-xl transition-colors whitespace-nowrap"
                >
                  <DynamicIcon
                    name={resolveAutoSpaceIcon(selectedModules)}
                    className="w-3.5 h-3.5"
                  />
                  <span>
                    Criar {defaultName} ({selectedModules.length} módulos)
                  </span>
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {orderedModules.map((mod) => {
                const cMeta = customization?.getElementMeta(`empty_mod:${mod.id}`, {
                  label: mod.label,
                  description: mod.description,
                });
                if (cMeta?.hidden) return null;
                const Icon = mod.icon;
                const checked = selectedModules.includes(mod.id);
                return (
                  <div
                    key={mod.id}
                    draggable
                    onDragStart={(e) => {
                      setDragModId(mod.id);
                      e.dataTransfer.setData('text/plain', mod.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dropModId !== mod.id) setDropModId(mod.id);
                    }}
                    onDragLeave={() => {
                      if (dropModId === mod.id) setDropModId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const src = (dragModId || e.dataTransfer.getData('text/plain')) as ArtModuleId;
                      if (src && src !== mod.id) {
                        customization?.reorderGroup('empty_modules', defaultModIds, src, mod.id);
                      }
                      setDragModId(null);
                      setDropModId(null);
                    }}
                    onDragEnd={() => {
                      setDragModId(null);
                      setDropModId(null);
                    }}
                    data-custom-id={`empty_mod:${mod.id}`}
                    data-custom-label={mod.label}
                    data-custom-icon="sparkles"
                    style={cMeta?.style}
                    className={`group relative rounded-xl border transition-colors bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] ${
                      dropModId === mod.id && dragModId !== mod.id ? 'ring-2 ring-[var(--cg-accent)]' : ''
                    } ${
                      checked
                        ? 'border-[var(--cg-accent)] ring-1 ring-[var(--cg-accent)]/40'
                        : 'border-[var(--cg-border)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleQuickCreateModule(mod.id)}
                      aria-label={`Criar ${defaultName} com ${cMeta?.label || mod.label} — ${mod.description}`}
                      title={`${cMeta?.label || mod.label} — ${mod.subtitle}`}
                      className="w-full h-full text-left p-3.5 pr-10 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)]"
                    >
                      <div className="flex items-start gap-2.5 mb-2 min-w-0">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `${mod.accentColor}22`,
                            color: mod.accentColor,
                          }}
                        >
                          {cMeta?.override?.icon ? (
                            <DynamicIcon name={cMeta.override.icon} className="w-4 h-4" />
                          ) : (
                            <Icon className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--cg-ink)]">
                            {cMeta?.label || mod.label}
                          </div>
                          <div className="cg-legend text-[11px] text-[var(--cg-ink-muted)] leading-snug">
                            {mod.subtitle}
                          </div>
                        </div>
                      </div>

                      <p className="cg-legend text-xs text-[var(--cg-ink-muted)] leading-relaxed">
                        {mod.description}
                      </p>
                    </button>

                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={`Combinar módulo ${mod.label}`}
                      title="Marcar para combinar módulos"
                      onClick={() => toggleModuleSelection(mod.id)}
                      className={`absolute top-3.5 right-3.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-[var(--cg-accent)] border-[var(--cg-accent)] text-white'
                          : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-transparent hover:border-[var(--cg-accent)]'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>

            {selectedModules.length === 1 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleCreateCombined}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-xl transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Criar {defaultName}</span>
                </button>
              </div>
            )}
          </section>

          <div className="border-t border-[var(--cg-border)]" />

          {/* Seção 2: Login Google Drive e Login Local */}
          <section className="space-y-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--cg-ink)]">
                2. Onde guardar seus dados
              </h2>
              <p className="text-xs text-[var(--cg-ink-muted)]">
                Sua escolha permanece salva entre acessos até você sair ou trocar a pasta.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              {/* Login Firebase */}
              <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#FFCA28]/20 text-[#FFC107] flex items-center justify-center shrink-0">
                    <Cloud className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--cg-ink)]">
                      Login Firebase
                    </div>
                    <p className="text-xs text-[var(--cg-ink-muted)] mt-0.5 leading-relaxed">
                      Salva espaços, arquivos e preferências no Firebase Firestore e habilita o Chat Global com persistência indefinida.
                    </p>
                  </div>
                </div>

                {driveConnected ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--cg-border)]">
                    <span className="text-xs text-[#4ADE80] truncate">
                      {driveUserEmail || 'Conectado ao Firebase'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onOpenDriveSettings && (
                        <button
                          type="button"
                          onClick={onOpenDriveSettings}
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] whitespace-nowrap"
                        >
                          Gerenciar
                        </button>
                      )}
                      {onSignOutDrive && (
                        <button
                          type="button"
                          onClick={onSignOutDrive}
                          title="Sair do Firebase"
                          aria-label="Sair do Firebase"
                          className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  onConnectDrive && (
                    <button
                      type="button"
                      onClick={onConnectDrive}
                      disabled={driveLoggingIn}
                      className="w-full h-9 px-4 inline-flex items-center justify-center gap-2 text-xs font-medium text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-xl transition-colors disabled:opacity-50"
                    >
                      <Cloud className="w-4 h-4" />
                      <span>{driveLoggingIn ? 'Entrando...' : 'Login Firebase'}</span>
                    </button>
                  )
                )}
              </div>

              {/* Login Local */}
              <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#1B4332]/60 text-[#34D399] flex items-center justify-center shrink-0">
                    {localFolderStatus.hasHandle && localFolderStatus.permission === 'granted' ? (
                      <FolderCheck className="w-4 h-4" />
                    ) : (
                      <HardDrive className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--cg-ink)]">Login Local</div>
                    <p className="text-xs text-[var(--cg-ink-muted)] mt-0.5 leading-relaxed">
                      Escolha uma pasta no PC para sincronizar tudo localmente sem precisar selecionar a pasta toda vez.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--cg-border)]">
                  {localFolderStatus.hasHandle ? (
                    <>
                      <span className="text-xs text-[#34D399] truncate">
                        Pasta: {localFolderStatus.folderName || 'Vinculada'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {localFolderStatus.permission !== 'granted' ? (
                          <button
                            type="button"
                            onClick={() => onPickLocalFolder(false)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)] whitespace-nowrap"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Reconectar pasta
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onPickLocalFolder(true)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] whitespace-nowrap"
                          >
                            <FolderOpen className="w-3 h-3" />
                            Trocar pasta
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onClearLocalFolder}
                          title="Desvincular pasta local"
                          aria-label="Desvincular pasta local"
                          className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="w-full flex flex-wrap items-center gap-2">
                      {localFolderStatus.supported ? (
                        <button
                          type="button"
                          onClick={() => onPickLocalFolder(true)}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors whitespace-nowrap"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-[#34D399]" />
                          <span>Escolher pasta no PC</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-[var(--cg-ink-muted)]">
                          Salvo no navegador (use Chrome/Edge para vincular pasta do PC)
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        title="Importar backup (.json)"
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Importar .json</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Barra inferior discreta */}
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Tema e configurações</span>
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Restaurar backup (.json)</span>
          </button>

          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportVaultFile(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </div>
  );
}
