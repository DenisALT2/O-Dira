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
import { AccessibleTooltip } from './ui';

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
  const showCardDescriptions = Boolean(settings.chrome.showCardDescriptions);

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
    <div className="h-full overflow-y-auto bg-transparent flex items-start sm:items-center justify-center px-4 pt-14 pb-8 sm:py-5">
      <div className="w-full max-w-4xl space-y-4 my-auto">
        {/* Cabeçalho compacto */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] flex items-center justify-center border border-[var(--cg-border)]">
              <DynamicIcon name={settings.identity.brandIcon || 'compass'} className="w-4 h-4" />
            </div>
            <h1 className="font-editorial text-2xl font-semibold text-[var(--cg-ink)] tracking-tight">
              {settings.identity.brandName || 'O-Dirã'}
            </h1>
          </div>
          {showCardDescriptions && settings.identity.brandSubtitle && (
            <p className="text-xs text-[var(--cg-ink-muted)] max-w-xl mx-auto mt-1">
              {settings.identity.brandSubtitle}
            </p>
          )}
        </div>

        {/* Caixa principal compacta */}
        <div className="rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-4 sm:p-5 space-y-4 shadow-xl">
          {/* Seção 1: Criar novo espaço */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <AccessibleTooltip
                title="Criação rápida ou combinada"
                content="Clique em um módulo para criar um espaço na hora, ou marque vários para combinar ferramentas."
                side="right"
              >
                <h2 tabIndex={0} className="text-sm font-semibold text-[var(--cg-ink)] inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)] rounded">
                  1. Novo espaço ({defaultName})
                </h2>
              </AccessibleTooltip>

              {selectedModules.length >= 2 && (
                <button
                  type="button"
                  onClick={handleCreateCombined}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-xl transition-colors whitespace-nowrap"
                >
                  <DynamicIcon
                    name={resolveAutoSpaceIcon(selectedModules)}
                    className="w-3.5 h-3.5"
                  />
                  <span>
                    Criar {defaultName} ({selectedModules.length})
                  </span>
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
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
                    <AccessibleTooltip
                      title={cMeta?.label || mod.label}
                      content={`${mod.subtitle} — ${mod.description}`}
                      side="top"
                    >
                      <button
                        type="button"
                        onClick={() => handleQuickCreateModule(mod.id)}
                        aria-label={`Criar ${defaultName} com ${cMeta?.label || mod.label}`}
                        className="w-full h-full text-left p-2.5 pr-9 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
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
                            <div className="text-sm font-semibold text-[var(--cg-ink)] truncate">
                              {cMeta?.label || mod.label}
                            </div>
                            {showCardDescriptions && (
                              <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                                {mod.subtitle}
                              </div>
                            )}
                          </div>
                        </div>
                      </button>
                    </AccessibleTooltip>

                    <AccessibleTooltip content="Marcar para combinar módulos neste espaço" side="top">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        aria-label={`Combinar módulo ${mod.label}`}
                        onClick={() => toggleModuleSelection(mod.id)}
                        className={`absolute top-1/2 -translate-y-1/2 right-2.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          checked
                            ? 'bg-[var(--cg-accent)] border-[var(--cg-accent)] text-white'
                            : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-transparent hover:border-[var(--cg-accent)]'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                      </button>
                    </AccessibleTooltip>
                  </div>
                );
              })}
            </div>

            {selectedModules.length === 1 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleCreateCombined}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-xl transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Criar {defaultName}</span>
                </button>
              </div>
            )}
          </section>

          <div className="border-t border-[var(--cg-border)]" />

          {/* Seção 2: Armazenamento */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-semibold text-[var(--cg-ink)]">
              2. Armazenamento
            </h2>

            <div className="grid sm:grid-cols-2 gap-3">
              {/* Google Drive & Nuvem */}
              <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] p-3.5 flex flex-col justify-between gap-2.5">
                <AccessibleTooltip
                  title="Google Drive & Nuvem"
                  content="Sincroniza o cofre e mídias na pasta O-DIRÃ Vault do Google Drive e habilita Chat Global e convites."
                  side="top"
                >
                  <div tabIndex={0} className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)] rounded-lg">
                    <div className="w-8 h-8 rounded-lg bg-[#FFCA28]/20 text-[#FFC107] flex items-center justify-center shrink-0">
                      <Cloud className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--cg-ink)] truncate">
                        Google Drive &amp; Nuvem
                      </div>
                      {showCardDescriptions && (
                        <p className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                          O-DIRÃ Vault · Chat Global · Convites
                        </p>
                      )}
                    </div>
                  </div>
                </AccessibleTooltip>

                {driveConnected ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--cg-border)]">
                    <span className="text-xs text-[#4ADE80] truncate">
                      {driveUserEmail || 'Conectado ao Google Drive'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onOpenDriveSettings && (
                        <button
                          type="button"
                          onClick={onOpenDriveSettings}
                          className="px-2.5 py-1 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] whitespace-nowrap"
                        >
                          Gerenciar
                        </button>
                      )}
                      {onSignOutDrive && (
                        <AccessibleTooltip content="Sair da conta Google" side="top">
                          <button
                            type="button"
                            onClick={onSignOutDrive}
                            aria-label="Sair da conta Google"
                            className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                          </button>
                        </AccessibleTooltip>
                      )}
                    </div>
                  </div>
                ) : (
                  onConnectDrive && (
                    <button
                      type="button"
                      onClick={onConnectDrive}
                      disabled={driveLoggingIn}
                      className="w-full h-8 px-3 inline-flex items-center justify-center gap-2 text-xs font-medium text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-xl transition-colors disabled:opacity-50"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      <span>{driveLoggingIn ? 'Entrando...' : 'Conectar com Google'}</span>
                    </button>
                  )
                )}
              </div>

              {/* Login Local */}
              <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] p-3.5 flex flex-col justify-between gap-2.5">
                <AccessibleTooltip
                  title="Pasta local no PC"
                  content="Vincula uma pasta do dispositivo para salvar tudo localmente sem selecionar novamente a cada acesso."
                  side="top"
                >
                  <div tabIndex={0} className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)] rounded-lg">
                    <div className="w-8 h-8 rounded-lg bg-[#1B4332]/60 text-[#34D399] flex items-center justify-center shrink-0">
                      {localFolderStatus.hasHandle && localFolderStatus.permission === 'granted' ? (
                        <FolderCheck className="w-4 h-4" />
                      ) : (
                        <HardDrive className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--cg-ink)] truncate">Login Local</div>
                      {showCardDescriptions && (
                        <p className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                          Sincronização em pasta do dispositivo
                        </p>
                      )}
                    </div>
                  </div>
                </AccessibleTooltip>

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
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)] whitespace-nowrap"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Reconectar pasta
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onPickLocalFolder(true)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] whitespace-nowrap"
                          >
                            <FolderOpen className="w-3 h-3" />
                            Trocar pasta
                          </button>
                        )}
                        <AccessibleTooltip content="Desvincular pasta local" side="top">
                          <button
                            type="button"
                            onClick={onClearLocalFolder}
                            aria-label="Desvincular pasta local"
                            className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                          </button>
                        </AccessibleTooltip>
                      </div>
                    </>
                  ) : (
                    <div className="w-full flex flex-wrap items-center gap-2">
                      {localFolderStatus.supported ? (
                        <button
                          type="button"
                          onClick={() => onPickLocalFolder(true)}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors whitespace-nowrap"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-[#34D399]" />
                          <span>Escolher pasta no PC</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-[var(--cg-ink-muted)]">
                          Salvo no navegador
                        </span>
                      )}
                      <AccessibleTooltip content="Importar arquivo de backup (.json)" side="top">
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors whitespace-nowrap"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Importar .json</span>
                        </button>
                      </AccessibleTooltip>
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
