import { useRef, useState, type CSSProperties } from 'react';
import {
  Check,
  FolderCheck,
  FolderOpen,
  HardDrive,
  LogOut,
  RefreshCw,
  Upload,
} from 'lucide-react';
import type { AppSettings, ArtModuleId, Universe } from '../core/types/vault';
import {
  ART_MODULES,
  getModuleAccentCss,
  nextDefaultSpaceName,
  resolveAutoSpaceIcon,
} from '../core/registry/workspaceFormats';
import type { LocalFolderStatus } from '../core/store/localFolderDb';
import { DynamicIcon } from '../core/registry/IconRegistry';
import { GoogleDriveIcon, GoogleIcon } from '../shared/components/FirebaseCloudPanel';
import { useCustomization } from '../core/contexts/CustomizationProvider';
import { AccessibleTooltip } from '../shared/ui';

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
  onGoHome?: () => void;
  onConnectDrive?: () => void;
  onSignOutDrive?: () => void;
  onOpenDriveSettings?: () => void;
  onPickLocalFolder: (forceNew?: boolean) => void;
  onClearLocalFolder: () => void;
  onCreateUniverse: (data: CreateWorkspacePayload) => void;
  onImportVaultFile: (file: File) => void;
}

export function EmptyUniverseView({
  settings,
  existingUniverses,
  driveConnected = false,
  driveLoggingIn = false,
  driveUserEmail,
  localFolderStatus,
  onGoHome,
  onConnectDrive,
  onSignOutDrive,
  onOpenDriveSettings,
  onPickLocalFolder,
  onClearLocalFolder,
  onCreateUniverse,
  onImportVaultFile,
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
    <div className="h-full overflow-y-auto bg-transparent flex items-start sm:items-center justify-center px-4 pt-12 pb-10 sm:py-8">
      <div className="w-full max-w-4xl space-y-6 my-auto">
        {/* Cabeçalho de boas-vindas com destaque animado nas cores dos módulos */}
        <div className="text-center space-y-2">
          <h1 className="font-editorial tracking-tight leading-[1.02]">
            <span className="block text-2xl sm:text-3xl font-medium text-[var(--text-secondary)]">
              Bem Vinde ao
            </span>
            <span className="block mt-1.5">
              <AccessibleTooltip content="Voltar ao Início ou Base" side="bottom">
                <button
                  type="button"
                  onClick={onGoHome}
                  aria-label="O-DIRÃ — Ir para o Início ou Base"
                  className="text-5xl sm:text-6xl md:text-7xl lg:text-[5.25rem] font-extrabold tracking-tight leading-[0.98] odira-brand-shimmer px-1 pb-1 rounded-xl cursor-pointer transition-transform duration-200 hover:scale-[1.015] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)]"
                >
                  O-DIRÃ
                </button>
              </AccessibleTooltip>
            </span>
          </h1>

          {showCardDescriptions && settings.identity.brandSubtitle && (
            <p className="text-xs text-[var(--cg-ink-muted)] max-w-xl mx-auto">
              {settings.identity.brandSubtitle}
            </p>
          )}
        </div>

        {/* Caixa principal */}
        <div className="rounded-2xl odira-surface-card bg-[var(--cg-surface)] border border-[var(--cg-border)] p-4 sm:p-6 space-y-5 shadow-xl">
          {/* Seção 1: Criar novo espaço */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 min-h-[30px]">
              <AccessibleTooltip
                title="Criação rápida ou combinada"
                content="Clique em um módulo para criar um espaço na hora, ou marque vários para combinar ferramentas."
                side="right"
              >
                <h2
                  tabIndex={0}
                  className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[var(--cg-ink)] inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)] rounded"
                >
                  NOVO ESPAÇO
                </h2>
              </AccessibleTooltip>

              {selectedModules.length >= 1 && (
                <button
                  type="button"
                  onClick={handleCreateCombined}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium text-[var(--accent-contrast)] bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <DynamicIcon
                    name={resolveAutoSpaceIcon(selectedModules)}
                    className="w-3.5 h-3.5"
                  />
                  <span>
                    Criar {defaultName}
                    {selectedModules.length > 1 ? ` (${selectedModules.length})` : ''}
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
                const modColor = getModuleAccentCss(mod.id);
                const isBaseWhite = mod.id === 'base';

                const cardStyle: CSSProperties = {
                  ...cMeta?.style,
                  ['--mod-color' as string]: modColor,
                };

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
                    data-mod={mod.id}
                    data-selected={checked ? 'true' : 'false'}
                    data-custom-id={`empty_mod:${mod.id}`}
                    data-custom-label={mod.label}
                    data-custom-icon={mod.iconName}
                    style={cardStyle}
                    className={`odira-mod-card group relative rounded-xl border bg-[var(--cg-surface-soft)] ${
                      dropModId === mod.id && dragModId !== mod.id
                        ? 'ring-2 ring-[var(--cg-accent)]'
                        : ''
                    } ${checked ? '' : 'border-[var(--cg-border)]'}`}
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
                        className="relative z-10 w-full h-full text-left p-2.5 pr-12 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)] cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="odira-mod-icon-badge w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                            style={{
                              backgroundColor: `color-mix(in srgb, ${modColor} 15%, transparent)`,
                              borderColor: `color-mix(in srgb, ${modColor} 28%, transparent)`,
                              color: modColor,
                            }}
                          >
                            {cMeta?.override?.icon ? (
                              <DynamicIcon
                                name={cMeta.override.icon}
                                className="w-4 h-4 odira-mod-icon"
                              />
                            ) : (
                              <Icon className="w-4 h-4 odira-mod-icon" strokeWidth={1.7} />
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
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleModuleSelection(mod.id);
                        }}
                        style={
                          checked
                            ? {
                                backgroundColor: modColor,
                                borderColor: modColor,
                                color: isBaseWhite ? 'var(--cg-bg)' : '#FFFFFF',
                              }
                            : undefined
                        }
                        className={`absolute top-1/2 -translate-y-1/2 right-2.5 z-20 w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)] ${
                          checked
                            ? 'shadow-xs scale-[1.02]'
                            : 'border-[var(--text-secondary)]/50 bg-[var(--cg-surface)]/90 text-transparent hover:border-[var(--text-primary)]/80 hover:scale-105'
                        }`}
                      >
                        <Check className="w-4 h-4" strokeWidth={2.75} />
                      </button>
                    </AccessibleTooltip>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="border-t border-[var(--cg-border)]" />

          {/* Seção 2: Armazenamento (Nuvem em destaque + Save Local compacto) */}
          <section className="space-y-2.5">
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[var(--cg-ink)]">
              ARMAZENAMENTO
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-[1.55fr_1fr] gap-3 items-stretch">
              {/* Drive & Nuvem (símbolo Google no lugar da palavra) */}
              <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] p-3.5 flex flex-col justify-between gap-3">
                <AccessibleTooltip
                  title="Sincronizar na Nuvem"
                  content="Sincroniza seus espaços e mídias no Drive e ativa o Chat Global e convites."
                  side="top"
                >
                  <div
                    tabIndex={0}
                    className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)] rounded-lg"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] flex items-center justify-center shrink-0">
                      <GoogleDriveIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--cg-ink)] flex items-center gap-1.5 truncate">
                        <GoogleIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Drive &amp; Nuvem</span>
                      </div>
                      {showCardDescriptions && (
                        <p className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                          Drive · Chat Global · Convites
                        </p>
                      )}
                    </div>
                  </div>
                </AccessibleTooltip>

                {driveConnected ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--cg-border)]">
                    <span className="text-xs text-emerald-400 truncate">
                      {driveUserEmail || 'Conectado na nuvem'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onOpenDriveSettings && (
                        <button
                          type="button"
                          onClick={onOpenDriveSettings}
                          className="px-2.5 py-1 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] whitespace-nowrap cursor-pointer"
                        >
                          Gerenciar
                        </button>
                      )}
                      {onSignOutDrive && (
                        <AccessibleTooltip content="Desconectar conta na nuvem" side="top">
                          <button
                            type="button"
                            onClick={onSignOutDrive}
                            aria-label="Desconectar conta na nuvem"
                            className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5] cursor-pointer"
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
                      aria-label="Conectar com Google"
                      className="w-full h-9 px-3.5 inline-flex items-center justify-center gap-2 text-xs font-semibold text-[var(--accent-contrast)] bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <GoogleIcon className="w-4 h-4 shrink-0 bg-white rounded-full p-0.5" />
                      <span>{driveLoggingIn ? 'Entrando...' : 'Conectar conta'}</span>
                    </button>
                  )
                )}
              </div>

              {/* Save Local (mais compacto e discreto, com Restaurar Backup dentro) */}
              <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)]/70 p-3 flex flex-col justify-between gap-2">
                <AccessibleTooltip
                  title="Save Local"
                  content="Salve seus dados em uma pasta do dispositivo ou restaure um arquivo de backup (.json)."
                  side="top"
                >
                  <div
                    tabIndex={0}
                    className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)] rounded-lg"
                  >
                    <div className="w-6 h-6 rounded-md bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                      {localFolderStatus.hasHandle && localFolderStatus.permission === 'granted' ? (
                        <FolderCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                      ) : (
                        <HardDrive className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--cg-ink)] truncate">
                        Save Local
                      </div>
                      {localFolderStatus.hasHandle && (
                        <div className="text-[10px] text-emerald-400 truncate">
                          {localFolderStatus.folderName || 'Pasta vinculada'}
                        </div>
                      )}
                    </div>
                  </div>
                </AccessibleTooltip>

                <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[var(--cg-border)]/70">
                  {localFolderStatus.hasHandle ? (
                    <>
                      {localFolderStatus.permission !== 'granted' ? (
                        <button
                          type="button"
                          onClick={() => onPickLocalFolder(false)}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg bg-[var(--cg-accent)] text-[var(--accent-contrast)] hover:bg-[var(--cg-accent-hover)] whitespace-nowrap cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Reconectar</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onPickLocalFolder(true)}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] whitespace-nowrap cursor-pointer"
                        >
                          <FolderOpen className="w-3 h-3 text-emerald-400" />
                          <span>Pasta</span>
                        </button>
                      )}

                      <AccessibleTooltip content="Restaurar backup (.json)" side="top">
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          aria-label="Restaurar backup (.json)"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] whitespace-nowrap cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Restaurar</span>
                        </button>
                      </AccessibleTooltip>

                      <AccessibleTooltip content="Desvincular pasta local" side="top">
                        <button
                          type="button"
                          onClick={onClearLocalFolder}
                          aria-label="Desvincular pasta local"
                          className="p-1 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5] cursor-pointer"
                        >
                          <LogOut className="w-3 h-3" />
                        </button>
                      </AccessibleTooltip>
                    </>
                  ) : (
                    <>
                      {localFolderStatus.supported && (
                        <button
                          type="button"
                          onClick={() => onPickLocalFolder(true)}
                          aria-label="Escolher pasta local no computador"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <FolderOpen className="w-3 h-3 text-emerald-400" />
                          <span>Pasta local</span>
                        </button>
                      )}
                      <AccessibleTooltip content="Restaurar backup completo (.json)" side="top">
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          aria-label="Restaurar backup (.json)"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Restaurar .json</span>
                        </button>
                      </AccessibleTooltip>
                    </>
                  )}
                </div>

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
          </section>
        </div>
      </div>
    </div>
  );
}
