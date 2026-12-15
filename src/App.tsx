import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, Cloud, Menu, Move } from 'lucide-react';
import { CustomizationProvider, useCustomization } from './components/CustomizationProvider';
import { ReorderModeBanner } from './components/common/Reorderable';
import { ContextMenuProvider } from './components/ContextMenu';
import { Sidebar } from './components/Sidebar';
import { DynamicIcon } from './components/IconRegistry';
import { getArtModuleMeta, getModuleAccentCss, getUniverseModules } from './data/workspaceFormats';
import { EmptyUniverseView } from './components/EmptyUniverseView';
import { DriveVaultStatusCard, FirebaseCloudPanel } from './components/FirebaseCloudPanel';
import { CommandPalette } from './components/CommandPalette';
import { CrossSpaceAssetModal } from './components/CrossSpaceAssetModal';
import { AccessibleTooltip } from './components/ui';
import { NewNoteModal, NewUniverseModal, QuickCaptureModal } from './components/QuickModals';
import { ModuleErrorBoundary } from './components/ModuleErrorBoundary';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DriveConflictModal } from './components/DriveConflictModal';
import { ThematicBackground } from './components/ThematicBackground';
import { AnimatedBackgroundLayer } from './components/AnimatedBackgroundLayer';
import { CursorAmbientGlow, useCursorGlowTracker } from './components/CursorAmbientGlow';
import { GlobalAudioProvider, GlobalMiniPlayer } from './contexts/GlobalAudioContext';
import { useVaultApp } from './hooks/useVaultApp';
import { DEFAULT_SETTINGS, mergeSettings } from './data/settingsDefaults';
import {
  isUiSoundEnabled,
  playUiSound,
  subscribeUiSound,
  toggleUiSound,
} from './services/uiSoundService';
import {
  BLOCKED_ASSET_URL_EVENT,
  LOCAL_FILE_URL_WARNING,
  setStoredActiveSection,
} from './services/storageService';

const BaseHubView = lazy(() => import('./modules/base/BaseHubView'));
const VisualModuleView = lazy(() => import('./modules/visual'));
const LiteraryModuleView = lazy(() => import('./modules/literario'));
const MusicModuleView = lazy(() => import('./modules/musico'));
const CinematicModuleView = lazy(() => import('./modules/cinematico'));
const CasualModuleView = lazy(() => import('./modules/casual'));
const PontualModuleView = lazy(() => import('./modules/pontual'));
const GlobalChatView = lazy(() =>
  import('./components/chat/GlobalChatView').then((m) => ({ default: m.GlobalChatView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);

function ODirãLoadingFallback() {
  return (
    <div className="h-full flex items-center justify-center bg-transparent text-xs text-[var(--cg-ink-muted)]">
      Carregando módulo...
    </div>
  );
}

export default function App() {
  return (
    <ContextMenuProvider enabled>
      <ModuleErrorBoundary
        moduleName="O-DIRÃ Shell"
        layer="shell"
        resetKeys={['root']}
        onGoHome={() => {
          setStoredActiveSection('inicio');
        }}
      >
        <ODirãShell />
      </ModuleErrorBoundary>
    </ContextMenuProvider>
  );
}

function MobileReorderHeaderButton() {
  const customization = useCustomization();
  if (!customization) return null;
  return (
    <AccessibleTooltip
      title={customization.reorderMode ? 'Concluir reorganização' : 'Modo Reorganização'}
      content="Ativar ou desativar arrastar e mover blocos"
      side="bottom"
    >
      <button
        type="button"
        onClick={() => {
          playUiSound('toggle');
          customization.toggleReorderMode();
        }}
        aria-label="Alternar modo de reorganização"
        aria-pressed={customization.reorderMode}
        className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg transition cursor-pointer ${
          customization.reorderMode
            ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)]'
        }`}
      >
        <Move className="w-[16px] h-[16px]" strokeWidth={1.75} />
      </button>
    </AccessibleTooltip>
  );
}

function ODirãShell() {
  const app = useVaultApp();
  useCursorGlowTracker();
  const [uiSoundOn, setUiSoundOn] = useState<boolean>(() => isUiSoundEnabled());
  const [crossSpacePickerOpen, setCrossSpacePickerOpen] = useState(false);
  const [showBaseHub, setShowBaseHub] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('odira_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const handleGoHome = useCallback(() => {
    if (app.activeUniverse) {
      const mods = getUniverseModules(app.activeUniverse);
      if (mods.includes('base')) {
        setShowBaseHub(false);
        app.setActiveArtModule('base');
        app.setActiveSection('inicio');
        return;
      }
    }
    setShowBaseHub(true);
    app.setActiveSection('inicio');
  }, [app.activeUniverse, app.setActiveArtModule, app.setActiveSection]);

  const isViewingBase =
    app.showEmptyHome ||
    (showBaseHub && app.activeSection !== 'chat' && app.activeSection !== 'configuracoes');

  const activeSpaceModules = app.activeUniverse ? getUniverseModules(app.activeUniverse) : [];
  const canCycleModules =
    activeSpaceModules.length > 1 ||
    (activeSpaceModules.length === 1 && (isViewingBase || app.activeSection !== 'inicio'));

  const handleCycleModule = useCallback(() => {
    if (!app.activeUniverse) return;
    const mods = getUniverseModules(app.activeUniverse);
    if (mods.length === 0) return;
    playUiSound('click');
    setShowBaseHub(false);
    if (isViewingBase || app.activeSection !== 'inicio') {
      const target = mods.includes(app.activeArtModule) ? app.activeArtModule : mods[0];
      app.handleSelectArtModule(target);
      return;
    }
    const idx = mods.indexOf(app.activeArtModule);
    const nextMod = mods[(idx + 1) % mods.length];
    app.handleSelectArtModule(nextMod);
  }, [
    app.activeUniverse,
    app.activeArtModule,
    app.activeSection,
    app.handleSelectArtModule,
    isViewingBase,
  ]);

  const isIridescentAccent = app.appSettings.theme.accentMode === 'iridescent';
  const cursorGlowIridescent = isViewingBase || isIridescentAccent;
  const cursorGlowColor =
    !isViewingBase && app.activeUniverse && app.activeSection === 'inicio'
      ? getModuleAccentCss(app.activeArtModule)
      : 'var(--accent-primary)';

  useEffect(() => {
    try {
      localStorage.setItem('odira_sidebar_collapsed', sidebarCollapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        setSidebarCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => subscribeUiSound(setUiSoundOn), []);

  useEffect(() => {
    const onBlockedUrl = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string }>).detail;
      app.showNotice(detail?.message || LOCAL_FILE_URL_WARNING);
    };
    window.addEventListener(BLOCKED_ASSET_URL_EVENT, onBlockedUrl);
    return () => window.removeEventListener(BLOCKED_ASSET_URL_EVENT, onBlockedUrl);
  }, [app.showNotice]);

  return (
    <CustomizationProvider
      settings={app.appSettings}
      onUpdateSettings={app.handleUpdateSettings}
    >
      <GlobalAudioProvider musicData={app.activeMusicData} onNotify={app.showNotice}>
      <div
        className="h-screen w-screen overflow-hidden flex bg-transparent text-[var(--cg-ink)] relative isolate"
        style={{
          flexDirection:
            app.appSettings.chrome.sidebarPosition === 'right' ? 'row-reverse' : 'row',
        }}
      >
        {/* Layer 0: Fluid animated background (static for uploaded/downloaded images) */}
        <AnimatedBackgroundLayer resolvedBg={app.resolvedBg} className="z-0" />

        {/* Layer 1: Soft cursor-following glow strictly above the background and below EVERYTHING else */}
        <CursorAmbientGlow
          className="z-[1]"
          color={cursorGlowColor}
          iridescent={cursorGlowIridescent}
        />

        <div
          className="relative z-10 flex w-full h-full overflow-hidden"
          style={{
            flexDirection:
              app.appSettings.chrome.sidebarPosition === 'right' ? 'row-reverse' : 'row',
          }}
        >
          <Sidebar
            universes={app.vault.universes}
            activeUniverse={app.activeUniverse}
            activeSection={app.activeSection}
            activeArtModule={app.activeArtModule}
            showingBase={isViewingBase}
            mobileOpen={app.mobileOpen}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
            settings={app.appSettings}
            onCloseMobile={() => app.setMobileOpen(false)}
            onGoHome={handleGoHome}
            onSwitchUniverse={(id) => {
              setShowBaseHub(false);
              app.handleSwitchUniverse(id);
            }}
            onOpenNewUniverse={() => app.setNewUniverseOpen(true)}
            onSelectArtModule={(modId) => {
              setShowBaseHub(false);
              app.handleSelectArtModule(modId);
            }}
            onToggleSpaceModule={app.handleToggleSpaceModule}
            onNavigate={(sec) => {
              setShowBaseHub(false);
              app.setActiveSection(sec);
            }}
            onOpenSearch={() => app.setSearchOpen(true)}
            onExportJson={app.handleExportVaultJson}
            onOpenSettings={() => {
              setShowBaseHub(false);
              app.setSettingsInitialTab('aparencia');
              app.setActiveSection('configuracoes');
            }}
            onReorderUniverses={(srcId, targetId) => {
              app.updateVault((prev) => {
                const list = [...prev.universes];
                const si = list.findIndex((u) => u.id === srcId);
                const ti = list.findIndex((u) => u.id === targetId);
                if (si < 0 || ti < 0) return prev;
                const [moved] = list.splice(si, 1);
                list.splice(ti, 0, moved);
                return { ...prev, universes: list };
              }, true);
            }}
            driveStatus={{
              connected: app.driveConnected,
              hasPending: app.firebasePending,
              needsReauth: app.driveNeedsReauth,
              syncing: app.firebaseSyncing,
            }}
            onOpenDrive={() => {
              setShowBaseHub(false);
              app.setSettingsInitialTab('drive');
              app.setActiveSection('configuracoes');
            }}
            localFolderStatus={app.localFolderStatus}
            onPickLocalFolder={app.handlePickLocalFolder}
            onOpenCrossSpace={() => {
              playUiSound('click');
              setCrossSpacePickerOpen(true);
            }}
            uiSoundOn={uiSoundOn}
            onToggleUiSound={() => toggleUiSound()}
            visualTool={app.visualTool}
            onSelectVisualTool={(tool) => {
              setShowBaseHub(false);
              app.handleSelectVisualTool(tool);
            }}
            literaryTool={app.literaryTool}
            onSelectLiteraryTool={(tool) => {
              setShowBaseHub(false);
              app.handleSelectLiteraryTool(tool);
            }}
            libraryData={app.activeLibraryData}
            activeBookId={app.activeBookId}
            onSelectBook={app.setActiveBookId}
            musicTool={app.musicTool}
            onSelectMusicTool={(tool) => {
              setShowBaseHub(false);
              app.setMusicTool(tool);
            }}
            musicData={app.activeMusicData}
            studioData={app.activeStudioData}
            onSelectCinematicTab={(tab) => {
              setShowBaseHub(false);
              app.handleUpdateStudio((prev) => {
                const targetId = prev.activeProjectId || prev.projects[0]?.id;
                if (!targetId) return prev;
                return {
                  ...prev,
                  projects: prev.projects.map((p) =>
                    p.id === targetId ? { ...p, activeTab: tab } : p
                  ),
                };
              });
            }}
            galleryData={app.activeGalleryData}
            activeCasualGame={app.activeCasualGame}
            casualShowHub={app.casualShowHub}
            onSelectCasualHub={() => {
              setShowBaseHub(false);
              app.setCasualShowHub(true);
            }}
            onSelectCasualGame={(gid) => {
              setShowBaseHub(false);
              if (gid) {
                app.setActiveCasualGame(gid);
                app.setCasualShowHub(false);
              } else {
                app.setCasualShowHub(true);
              }
            }}
            calendarSection={app.calendarSection}
            onNavigateCalendar={(sec) => {
              setShowBaseHub(false);
              app.setCalendarSection(sec);
              if (sec === 'cal_horarios') app.setStudySubTab('horarios');
              else if (sec === 'cal_professores') app.setStudySubTab('professores');
            }}
          />

          {/* Main Content Shell (100vh on desktop, compact drawer trigger on mobile) */}
          <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
            <header className="md:hidden h-12 shrink-0 px-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <AccessibleTooltip content="Abrir menu lateral" side="bottom">
                  <button
                    type="button"
                    onClick={() => app.setMobileOpen(true)}
                    aria-label="Abrir menu lateral"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] active:scale-[0.97] shrink-0"
                  >
                    <Menu className="w-[18px] h-[18px]" strokeWidth={1.75} />
                  </button>
                </AccessibleTooltip>
                <AccessibleTooltip
                  content={
                    app.activeUniverse && getUniverseModules(app.activeUniverse).includes('base')
                      ? 'Ir para o Início'
                      : 'Ir para a Base'
                  }
                  side="bottom"
                >
                  <button
                    type="button"
                    onClick={handleGoHome}
                    aria-label={`${app.appSettings.identity.brandName || 'O-Dirã'} — Ir para Início ou Base`}
                    className="flex items-center gap-1.5 shrink-0 px-1.5 py-1 rounded-lg hover:bg-[var(--hover-tint)] active:scale-[0.97] transition cursor-pointer"
                  >
                    <DynamicIcon
                      name={app.appSettings.identity.brandIcon || 'compass'}
                      className="w-[18px] h-[18px] odira-brand-icon-anim"
                    />
                    <span className="font-editorial text-xs font-semibold text-[var(--text-primary)] tracking-tight">
                      {app.appSettings.identity.brandName || 'O-Dirã'}
                    </span>
                  </button>
                </AccessibleTooltip>
                {app.activeUniverse && !isViewingBase && (() => {
                  const activeModMeta = getArtModuleMeta(app.activeArtModule);
                  const activeModColor = getModuleAccentCss(app.activeArtModule);
                  const ActiveModIcon = activeModMeta.icon;
                  return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)] truncate min-w-0">
                      <span className="opacity-40">/</span>
                      {app.activeSection === 'inicio' ? (
                        <>
                          <ActiveModIcon
                            className="w-3.5 h-3.5 shrink-0"
                            strokeWidth={1.85}
                            style={{ color: activeModColor }}
                          />
                          <span className="truncate text-[var(--text-primary)]">
                            {activeModMeta.label}
                          </span>
                        </>
                      ) : (
                        <span className="truncate">{app.activeUniverse.name}</span>
                      )}
                    </span>
                  );
                })()}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {canCycleModules && (() => {
                  const idx = activeSpaceModules.indexOf(app.activeArtModule);
                  const nextModId =
                    isViewingBase || app.activeSection !== 'inicio'
                      ? activeSpaceModules.includes(app.activeArtModule)
                        ? app.activeArtModule
                        : activeSpaceModules[0]
                      : activeSpaceModules[(idx + 1) % activeSpaceModules.length];
                  const nextMeta = getArtModuleMeta(nextModId);
                  const nextColor = getModuleAccentCss(nextModId);
                  return (
                    <AccessibleTooltip
                      title="Alternar módulo"
                      content={`Próximo: ${nextMeta.label}`}
                      side="bottom"
                    >
                      <button
                        type="button"
                        onClick={handleCycleModule}
                        aria-label={`Alternar módulo (próximo: ${nextMeta.label})`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] active:scale-[0.95] transition cursor-pointer"
                      >
                        <ArrowLeftRight
                          className="w-[17px] h-[17px]"
                          strokeWidth={1.85}
                          style={{ color: nextColor }}
                        />
                      </button>
                    </AccessibleTooltip>
                  );
                })()}
                <MobileReorderHeaderButton />
                <AccessibleTooltip
                  title="Sincronizar na Nuvem"
                  content={
                    app.driveConnected
                      ? app.firebaseSyncing
                        ? 'Sincronizando alterações com o Google Drive...'
                        : 'Conectado ao Google Drive'
                      : 'Conectar conta Google para sincronizar na nuvem'
                  }
                  side="bottom"
                >
                  <button
                    type="button"
                    onClick={() => {
                      app.setSettingsInitialTab('drive');
                      app.setActiveSection('configuracoes');
                    }}
                    aria-label="Sincronizar na nuvem"
                    className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] active:scale-[0.97] transition"
                  >
                    <Cloud
                      className={`w-[16px] h-[16px] ${
                        app.driveConnected
                          ? 'text-emerald-500 dark:text-emerald-400'
                          : 'text-[var(--text-secondary)]'
                      }`}
                      strokeWidth={1.75}
                    />
                    {app.firebasePending && (
                      <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-amber-400" />
                    )}
                  </button>
                </AccessibleTooltip>
              </div>
            </header>

            {/* Transparent workspace stage over unified animated background + cursor glow */}
            <main className="flex-1 min-h-0 overflow-hidden relative isolate bg-transparent odira-bg-stage">
              {/* Discrete Pure SVG Thematic Background Pattern per Module/Context (Base & Início share the unified multi-module pattern) */}
              {(isViewingBase || (app.activeUniverse && app.activeSection === 'inicio')) && (
                <ThematicBackground
                  context={isViewingBase ? 'base' : app.thematicBgContext}
                  enabled={app.appSettings.theme.canvasPattern !== 'liso'}
                  hasCustomBackground={app.resolvedBg.hasCustomLayer}
                />
              )}

              {/* Workspace Interactive Content */}
              <div className="relative z-10 h-full w-full overflow-hidden bg-transparent odira-workspace-content">
                <Suspense fallback={<ODirãLoadingFallback />}>
                  {isViewingBase && (
                    <EmptyUniverseView
                      settings={app.appSettings}
                      existingUniverses={app.vault.universes}
                      driveConnected={Boolean(app.firebaseUser)}
                      driveLoggingIn={app.firebaseLoggingIn}
                      driveUserEmail={app.firebaseUser?.email}
                      localFolderStatus={app.localFolderStatus}
                      onGoHome={handleGoHome}
                      onConnectDrive={app.handleFirebaseSignIn}
                      onSignOutDrive={app.handleFirebaseSignOut}
                      onOpenDriveSettings={() => {
                        setShowBaseHub(false);
                        app.setSettingsInitialTab('drive');
                        app.setActiveSection('configuracoes');
                      }}
                      onPickLocalFolder={app.handlePickLocalFolder}
                      onClearLocalFolder={app.handleClearLocalFolder}
                      onCreateUniverse={(data) => {
                        setShowBaseHub(false);
                        app.handleCreateWorkspace(data);
                      }}
                      onImportVaultFile={app.handleImportVaultFile}
                    />
                  )}

                  {app.activeSection === 'configuracoes' && (
                    <SettingsView
                      settings={app.appSettings}
                      universes={app.vault.universes}
                      activeUniverseId={app.activeSpaceId}
                      initialTab={app.settingsInitialTab}
                      accountDisplayName={app.firebaseUser?.displayName || app.firebaseUser?.email || null}
                      drivePanel={
                        <FirebaseCloudPanel
                          connected={Boolean(app.firebaseUser)}
                          driveConnected={app.driveConnected}
                          driveNeedsReauth={app.driveNeedsReauth}
                          driveFolderId={app.driveFolderId}
                          driveFolderName={app.driveFolderName}
                          firestoreCircuitOpen={app.firestoreCircuitOpen}
                          userProfile={app.firebaseUser}
                          loggingIn={app.firebaseLoggingIn}
                          syncing={app.firebaseSyncing}
                          hasPending={app.firebasePending}
                          lastSyncedAt={app.firebaseLastSyncedAt}
                          errorMsg={app.firebaseError}
                          onSignIn={app.handleFirebaseSignIn}
                          onSignOut={app.handleFirebaseSignOut}
                          onSaveNow={app.handleForceSyncDrive}
                          onLoadFromCloud={app.handleLoadFromDrive}
                        />
                      }
                      driveStatusCard={
                        <DriveVaultStatusCard
                          driveConnected={app.driveConnected}
                          driveNeedsReauth={app.driveNeedsReauth}
                          driveFolderName={app.driveFolderName}
                          firestoreCircuitOpen={app.firestoreCircuitOpen}
                          syncing={app.firebaseSyncing}
                          hasPending={app.firebasePending}
                          lastSyncedAt={app.firebaseLastSyncedAt}
                          onForceSync={app.handleForceSyncDrive}
                        />
                      }
                      onUpdateSettings={app.handleUpdateSettings}
                      onResetSettings={() =>
                        app.updateVault((prev) => ({
                          ...prev,
                          settings: mergeSettings(DEFAULT_SETTINGS),
                        }))
                      }
                      onOpenNewUniverse={() => app.setNewUniverseOpen(true)}
                      onSwitchUniverse={app.handleSwitchUniverse}
                      onRenameUniverse={app.handleRenameUniverse}
                      onDuplicateUniverse={app.handleDuplicateUniverse}
                      onDeleteUniverse={app.handleDeleteUniverse}
                      onExportVaultJson={app.handleExportVaultJson}
                      onImportVaultJson={app.handleImportVaultFile}
                      onClearEntireVault={app.handleClearEntireVault}
                      onPruneOrphanBlobs={app.handlePruneOrphanBlobs}
                      onNotify={app.showNotice}
                    />
                  )}

                  {app.activeSection === 'chat' && (
                    <GlobalChatView
                      onRequestGoogleSignIn={app.handleFirebaseSignIn}
                      onJoinGameInvite={(gameId) => {
                        app.ensureModuleAndOpen('casual', () => {
                          app.setActiveCasualGame(gameId);
                          app.setCasualShowHub(false);
                        });
                        app.showNotice('Abrindo jogo do convite!');
                      }}
                      shareableGalleryItems={app.activeGalleryData.items}
                      shareableNotes={app.spaceNotes}
                      shareableBooks={app.activeLibraryData.books}
                      shareableTracks={app.activeMusicData.tracks}
                      onNotify={app.showNotice}
                    />
                  )}

                  {app.activeUniverse && app.activeSection === 'inicio' && !isViewingBase && (
                    <div
                      className="h-full w-full flex flex-col min-h-0"
                      data-odira-module={app.activeArtModule}
                    >
                      {app.activeArtModule === 'base' && (
                        <BaseHubView
                          universe={app.activeUniverse}
                          userDisplayName={app.effectiveDisplayName}
                          customDisplayName={app.appSettings.identity.customDisplayName || ''}
                          onUpdateCustomDisplayName={(name) =>
                            app.handleUpdateSettings((prev) => ({
                              ...prev,
                              identity: {
                                ...prev.identity,
                                customDisplayName: name,
                              },
                            }))
                          }
                          quickNotes={app.vault.quickNotes || []}
                          onAddQuickNote={app.handleAddQuickNote}
                          onUpdateQuickNote={app.handleUpdateQuickNote}
                          onDeleteQuickNote={app.handleDeleteQuickNote}
                          notes={app.spaceNotes}
                          avatars={app.spaceAvatars}
                          events={app.spaceEvents}
                          maps={app.spaceMaps}
                          bibleEntries={app.spaceBibleEntries}
                          visualData={app.activeVisualData}
                          galleryData={app.activeGalleryData}
                          libraryData={app.activeLibraryData}
                          musicData={app.activeMusicData}
                          studioData={app.activeStudioData}
                          calendarData={app.activeCalendarData}
                          casualData={app.activeCasualData}
                          activeCasualGame={app.activeCasualGame}
                          onJumpToModule={(mod) => {
                            setShowBaseHub(false);
                            app.ensureModuleAndOpen(mod, () => app.resetModuleToHome(mod));
                          }}
                          onOpenVisualTool={(tool) => {
                            setShowBaseHub(false);
                            app.handleSelectVisualTool(tool);
                            app.ensureModuleAndOpen('visual');
                          }}
                          onOpenLiteraryTool={(tool) => {
                            setShowBaseHub(false);
                            app.handleSelectLiteraryTool(tool);
                            app.ensureModuleAndOpen('literario');
                          }}
                          onOpenBook={(bookId) => {
                            setShowBaseHub(false);
                            app.setActiveBookId(bookId);
                            app.setLiteraryTool('biblioteca');
                            app.ensureModuleAndOpen('literario');
                          }}
                          onOpenNote={(noteId) => {
                            setShowBaseHub(false);
                            app.setActiveNoteId(noteId);
                            app.setLiteraryTool('documentos');
                            app.ensureModuleAndOpen('literario');
                          }}
                          onCreateNewChapter={() => {
                            setShowBaseHub(false);
                            app.ensureModuleAndOpen('literario');
                            app.setNewNoteOpen(true);
                          }}
                          onOpenMusicTool={(tool) => {
                            setShowBaseHub(false);
                            app.setMusicTool(tool);
                            app.ensureModuleAndOpen('musico');
                          }}
                          onOpenCasualGame={(gid) => {
                            setShowBaseHub(false);
                            app.ensureModuleAndOpen('casual', () => {
                              app.setActiveCasualGame(gid);
                              app.setCasualShowHub(false);
                            });
                          }}
                          onOpenCalendarSection={(sec) => {
                            setShowBaseHub(false);
                            app.setCalendarSection(sec);
                            app.ensureModuleAndOpen('pontual');
                          }}
                          onToggleTodo={(todoId) => {
                            app.handleUpdateCalendar((prev) => ({
                              ...prev,
                              todos: (prev.todos || []).map((t) =>
                                t.id === todoId ? { ...t, checked: !t.checked } : t
                              ),
                            }));
                          }}
                        />
                      )}

                      {app.activeArtModule === 'visual' && (
                        <VisualModuleView
                          universeId={app.activeUniverse.id}
                          visualData={app.activeVisualData}
                          galleryData={app.activeGalleryData}
                          avatars={app.spaceAvatars}
                          characterNotes={app.spaceNotes.filter((n) => n.type === 'personagem')}
                          onUpdateVisual={app.handleUpdateVisual}
                          onUpdateGallery={app.handleUpdateGallery}
                          onSaveAvatar={app.handleSaveAvatar}
                          onDeleteAvatar={app.handleDeleteAvatar}
                          onApplyToCharacterNote={app.handleApplyAvatarToNote}
                          onJumpToModule={(mod) =>
                            app.ensureModuleAndOpen(mod, () => app.resetModuleToHome(mod))
                          }
                          onNotify={app.showNotice}
                          onMajorChange={app.markMajorChange}
                        />
                      )}

                      {app.activeArtModule === 'literario' && (
                        <LiteraryModuleView
                          universe={app.activeUniverse}
                          literaryTool={app.literaryTool}
                          worldSubTab={app.worldSubTab}
                          darkMode={app.themePreset.dark}
                          settings={app.appSettings}
                          notes={app.spaceNotes}
                          folders={app.spaceFolders}
                          avatars={app.spaceAvatars}
                          events={app.spaceEvents}
                          maps={app.spaceMaps}
                          locations={app.spaceLocations}
                          bibleEntries={app.spaceBibleEntries}
                          conlangDictionaries={app.spaceConlangDictionaries}
                          libraryData={app.activeLibraryData}
                          activeBookId={app.activeBookId}
                          activeNoteId={app.activeNoteId}
                          galleryItems={app.activeGalleryData.items}
                          moodboards={app.activeVisualData.moodboards}
                          scenes3d={app.activeVisualData.scenes3d}
                          albums={app.activeMusicData.albums}
                          sfxItems={app.activeMusicData.sfxItems}
                          crossLinks={app.vault.crossLinks || []}
                          firebaseUid={app.firebaseUser?.uid || null}
                          onChangeLiteraryTool={app.handleSelectLiteraryTool}
                          onChangeWorldSubTab={app.setWorldSubTab}
                          onSelectBook={app.setActiveBookId}
                          onSelectNote={app.setActiveNoteId}
                          onUpdateLibrary={app.handleUpdateLibrary}
                          onCreateDocument={(folderId) => {
                            app.setPendingDocFolderId(folderId ?? null);
                            app.setNewNoteOpen(true);
                          }}
                          onCreateCharacterNote={(created) => {
                            app.updateVault((prev) => ({ ...prev, notes: [created, ...prev.notes] }), true);
                          }}
                          onCreateLinkedNote={app.handleCreateLinkedNote}
                          onUpdateNote={app.handleUpdateNote}
                          onDeleteNote={app.handleDeleteNote}
                          onExportNoteMd={app.handleExportNoteMd}
                          onCreateFolder={app.handleCreateFolder}
                          onDeleteFolder={app.handleDeleteFolder}
                          onSaveEvent={app.handleSaveEvent}
                          onDeleteEvent={app.handleDeleteEvent}
                          onUpdateEras={app.handleUpdateEras}
                          onCreateMap={app.handleCreateMap}
                          onUpdateMap={app.handleUpdateMap}
                          onDeleteMap={app.handleDeleteMap}
                          onCreateLocation={app.handleCreateLocation}
                          onUpdateLocation={app.handleUpdateLocation}
                          onDeleteLocation={app.handleDeleteLocation}
                          onSaveBibleEntry={app.handleSaveBibleEntry}
                          onDeleteBibleEntry={app.handleDeleteBibleEntry}
                          onSaveConlangDict={app.handleSaveConlangDict}
                          onDeleteConlangDict={app.handleDeleteConlangDict}
                          onSaveWordToDictionary={app.handleSaveWordToDictionary}
                          onSaveAvatar={app.handleSaveAvatar}
                          onDeleteAvatar={app.handleDeleteAvatar}
                          onApplyAvatarToNote={app.handleApplyAvatarToNote}
                          onNotify={app.showNotice}
                          onMajorChange={app.markMajorChange}
                        />
                      )}

                      {app.activeArtModule === 'musico' && (
                        <MusicModuleView
                          data={app.activeMusicData}
                          activeTool={app.musicTool}
                          onChangeTool={app.setMusicTool}
                          onUpdateData={app.handleUpdateMusic}
                          onNotify={app.showNotice}
                          onMajorChange={app.markMajorChange}
                        />
                      )}

                      {app.activeArtModule === 'cinematico' && (
                        <CinematicModuleView
                          data={app.activeStudioData}
                          onUpdateData={app.handleUpdateStudio}
                          onNotify={app.showNotice}
                          onRequestGoogleSignIn={app.handleFirebaseSignIn}
                        />
                      )}

                      {app.activeArtModule === 'casual' && (
                        <CasualModuleView
                          data={app.activeCasualData}
                          arkanyamonData={app.activeArkData}
                          activeGame={app.activeCasualGame}
                          showHub={app.casualShowHub}
                          onShowHubChange={app.setCasualShowHub}
                          onSelectGame={(gid) => {
                            app.setActiveCasualGame(gid);
                            app.setCasualShowHub(false);
                          }}
                          onUpdateCasual={app.handleUpdateCasual}
                          onUpdateArkanyamon={app.handleUpdateArkanyamon}
                          onInviteFriend={() => {
                            app.setActiveSection('chat');
                            app.showNotice('Use "Convidar para Jogo" no Chat Global!');
                          }}
                          onNotify={app.showNotice}
                          onRequestGoogleSignIn={app.handleFirebaseSignIn}
                          onMajorChange={app.markMajorChange}
                        />
                      )}

                      {app.activeArtModule === 'pontual' && (
                        <PontualModuleView
                          workspaceName={app.activeUniverse.name}
                          calendarSection={app.calendarSection}
                          data={app.activeCalendarData}
                          studySubTab={app.studySubTab}
                          activeProfessorId={app.activeProfessorId}
                          activeStudyDocId={app.activeStudyDocId}
                          onUpdateData={app.handleUpdateCalendar}
                          onChangeCalendarSection={app.setCalendarSection}
                          onSelectSubTab={app.setStudySubTab}
                          onSelectProfessorId={app.setActiveProfessorId}
                          onSelectStudyDocId={app.setActiveStudyDocId}
                          onCreateStudyDocForSubject={app.handleCreateStudyDocForSubject}
                          onNotify={app.showNotice}
                        />
                      )}
                    </div>
                  )}
                </Suspense>
              </div>
            </main>
          </div>

          {/* Global Modals & Overlays */}
          <CommandPalette
            open={app.searchOpen}
            onClose={() => app.setSearchOpen(false)}
            universes={app.vault.universes}
            activeUniverseId={app.activeSpaceId}
            notes={app.spaceNotes}
            books={app.activeLibraryData.books}
            galleryItems={app.activeGalleryData.items}
            tracks={app.activeMusicData.tracks}
            events={app.spaceEvents}
            maps={app.spaceMaps}
            trees={app.spaceTrees}
            settings={app.appSettings}
            onToggleFocus={() => undefined}
            onSwitchUniverse={(id) => {
              setShowBaseHub(false);
              app.handleSwitchUniverse(id);
            }}
            onSelectModule={(mod) => {
              setShowBaseHub(false);
              app.ensureModuleAndOpen(mod, () => app.resetModuleToHome(mod));
            }}
            onSelectGame={(gid) => {
              setShowBaseHub(false);
              app.ensureModuleAndOpen('casual', () => {
                app.setActiveCasualGame(gid);
                app.setCasualShowHub(false);
              });
            }}
            onSelectBook={(bookId) => {
              setShowBaseHub(false);
              app.setActiveBookId(bookId);
              app.setLiteraryTool('biblioteca');
              app.ensureModuleAndOpen('literario');
            }}
            onSelectNote={(noteId) => {
              setShowBaseHub(false);
              app.setActiveNoteId(noteId);
              app.setLiteraryTool('documentos');
              app.ensureModuleAndOpen('literario');
            }}
            onNavigate={(sec) => {
              setShowBaseHub(false);
              if (sec === 'chat' || sec === 'configuracoes') {
                app.setActiveSection(sec);
              } else if (sec === 'cronologia' || sec === 'mapas') {
                app.setWorldSubTab(sec === 'mapas' ? 'mapas' : 'cronologia');
                app.setLiteraryTool('worldbuilding');
                app.ensureModuleAndOpen('literario');
              } else if (sec === 'diario') {
                app.setCalendarSection('cal_agenda');
                app.ensureModuleAndOpen('pontual');
              } else {
                app.setActiveSection('inicio');
              }
            }}
            onOpenNewNote={() => app.setNewNoteOpen(true)}
            onOpenQuickCapture={() => app.setQuickCaptureOpen(true)}
            onExportJson={app.handleExportVaultJson}
          />

          <CrossSpaceAssetModal
            open={crossSpacePickerOpen}
            onClose={() => setCrossSpacePickerOpen(false)}
            vault={app.vault}
            activeUniverseId={app.activeSpaceId}
            onSelect={(asset) => {
              setShowBaseHub(false);
              if (asset.kind === 'note') {
                app.setActiveNoteId(asset.id.replace(/^note:/, ''));
                app.setLiteraryTool('documentos');
                app.ensureModuleAndOpen('literario');
              } else if (asset.category === 'audio') {
                app.ensureModuleAndOpen('musico');
              } else {
                app.ensureModuleAndOpen('visual');
              }
              app.showNotice(`Ativo "${asset.title}" aberto a partir de ${asset.universeName}!`);
            }}
          />

          <NewUniverseModal
            open={app.newUniverseOpen}
            existingUniverses={app.vault.universes}
            defaultModule={app.activeArtModule}
            onClose={() => app.setNewUniverseOpen(false)}
            onCreate={(data) => {
              setShowBaseHub(false);
              app.handleCreateWorkspace(data);
            }}
          />

          <NewNoteModal
            open={app.newNoteOpen}
            onClose={() => {
              app.setNewNoteOpen(false);
              app.setPendingDocFolderId(null);
            }}
            onCreate={app.handleCreateDocument}
          />

          <QuickCaptureModal
            open={app.quickCaptureOpen}
            onClose={() => app.setQuickCaptureOpen(false)}
            onCaptureInbox={app.handleCaptureInbox}
            onCaptureJournal={app.handleCaptureJournal}
          />

          <ConfirmDialog
            open={Boolean(app.confirmDialog)}
            title={app.confirmDialog?.title || ''}
            message={app.confirmDialog?.message || ''}
            confirmLabel={app.confirmDialog?.confirmLabel || 'Confirmar'}
            onConfirm={() => app.confirmDialog?.onConfirm()}
            onCancel={() => app.setConfirmDialog(null)}
          />

          <GlobalMiniPlayer
            onOpenTurntable={() => {
              setShowBaseHub(false);
              app.ensureModuleAndOpen('musico');
              app.setMusicTool('albuns');
            }}
          />

          <DriveConflictModal
            open={Boolean(app.driveConflict)}
            remoteMeta={app.driveConflict?.remoteMeta ?? null}
            localMeta={app.driveConflict?.localMeta ?? null}
            busy={app.driveConflictBusy}
            onKeepLocal={() => void app.resolveDriveConflictKeepLocal()}
            onDownloadCloud={() => void app.resolveDriveConflictDownloadCloud()}
            onMerge={() => void app.resolveDriveConflictMerge()}
            onClose={app.dismissDriveConflict}
          />

          {app.driveNeedsReauth && app.firebasePending && (
            <button
              type="button"
              onClick={() => void app.handleDrivePillSync()}
              disabled={app.firebaseSyncing}
              className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-amber-400/50 bg-[var(--cg-surface)]/95 hover:bg-amber-500/15 text-xs font-semibold text-amber-200 shadow-2xl backdrop-blur-md transition cursor-pointer disabled:opacity-60"
            >
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              {app.firebaseSyncing ? 'Sincronizando Drive...' : 'Sincronizar Drive'}
            </button>
          )}

          {app.notice && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-[72px] md:bottom-16 right-4 z-50 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/95 backdrop-blur-md text-xs font-medium text-[var(--text-primary)] shadow-[var(--shadow-elevated)] odira-popover-enter"
            >
              {app.notice}
            </div>
          )}
          <ReorderModeBanner />
        </div>
      </div>
      </GlobalAudioProvider>
    </CustomizationProvider>
  );
}
