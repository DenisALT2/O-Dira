import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Cloud, Layers, Menu, Search, Volume2, VolumeX } from 'lucide-react';
import { CustomizationProvider } from './components/CustomizationProvider';
import { ContextMenuProvider } from './components/ContextMenu';
import { Sidebar } from './components/Sidebar';
import { DynamicIcon } from './components/IconRegistry';
import { getArtModuleMeta, getUniverseModules } from './data/workspaceFormats';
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
  normalizeLoadedVault,
  saveBlob,
  setStoredActiveSection,
} from './services/storageService';
import { generateId } from './utils/vaultLogic';

const BaseHubView = lazy(() => import('./modules/base/BaseHubView'));
const RpgHubView = lazy(() => import('./modules/rpg/RpgHubView'));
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

function ODirãShell() {
  const app = useVaultApp();
  const [uiSoundOn, setUiSoundOn] = useState<boolean>(() => isUiSoundEnabled());
  const [crossSpacePickerOpen, setCrossSpacePickerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('odira_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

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

  const handleExportBlackboardToGallery = async (name: string, blob: Blob) => {
    const blobId = `gal_lousa_${generateId('lb')}`;
    await saveBlob(blobId, blob, { name: `${name}.png`, type: blob.type || 'image/png' });
    const now = new Date().toISOString();
    app.handleUpdateGallery((prev) => ({
      ...prev,
      items: [
        {
          id: generateId('gal'),
          folderId: null,
          name,
          relativePath: `estudo/${name}`,
          kind: 'image',
          blobId,
          mimeType: blob.type || 'image/png',
          size: blob.size,
          tags: ['lousa', 'pontual'],
          personIds: [],
          favorite: false,
          addedAt: now,
        },
        ...prev.items,
      ],
    }));
    app.markMajorChange();
    app.showNotice(`Lousa "${name}" salva na Galeria Visual!`);
  };

  return (
    <CustomizationProvider
      settings={app.appSettings}
      onUpdateSettings={app.handleUpdateSettings}
    >
      <GlobalAudioProvider musicData={app.activeMusicData} onNotify={app.showNotice}>
      <div
        className="h-screen w-screen overflow-hidden flex bg-[var(--cg-bg)] text-[var(--cg-ink)] relative"
        style={{
          flexDirection:
            app.appSettings.chrome.sidebarPosition === 'right' ? 'row-reverse' : 'row',
        }}
      >
        <div
          className="relative flex w-full h-full overflow-hidden"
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
            mobileOpen={app.mobileOpen}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
            settings={app.appSettings}
            onCloseMobile={() => app.setMobileOpen(false)}
            onSwitchUniverse={app.handleSwitchUniverse}
            onOpenNewUniverse={() => app.setNewUniverseOpen(true)}
            onSelectArtModule={(modId) => {
              app.setActiveArtModule(modId);
              app.setActiveSection('inicio');
            }}
            onToggleSpaceModule={app.handleToggleSpaceModule}
            onNavigate={app.setActiveSection}
            onOpenSearch={() => app.setSearchOpen(true)}
            onExportJson={app.handleExportVaultJson}
            onOpenSettings={() => {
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
              app.setSettingsInitialTab('drive');
              app.setActiveSection('configuracoes');
            }}
            localFolderStatus={app.localFolderStatus}
            onPickLocalFolder={app.handlePickLocalFolder}
            visualTool={app.visualTool}
            onSelectVisualTool={app.handleSelectVisualTool}
            literaryTool={app.literaryTool}
            onSelectLiteraryTool={app.setLiteraryTool}
            libraryData={app.activeLibraryData}
            activeBookId={app.activeBookId}
            onSelectBook={app.setActiveBookId}
            musicTool={app.musicTool}
            onSelectMusicTool={app.setMusicTool}
            musicData={app.activeMusicData}
            studioData={app.activeStudioData}
            galleryData={app.activeGalleryData}
            activeCasualGame={app.activeCasualGame}
            onSelectCasualGame={(gid) => {
              if (gid) app.setActiveCasualGame(gid);
            }}
            calendarSection={app.calendarSection}
            calendarData={app.activeCalendarData}
            activeProfessorId={app.activeProfessorId}
            activeStudyDocId={app.activeStudyDocId}
            onNavigateCalendar={(sec) => {
              app.setCalendarSection(sec);
              if (sec === 'cal_horarios') app.setStudySubTab('horarios');
              else if (sec === 'cal_professores') app.setStudySubTab('professores');
            }}
            onSelectProfessor={(pid) => {
              app.setActiveProfessorId(pid);
              app.setStudySubTab('professores');
              app.setCalendarSection('cal_estudos');
            }}
            onSelectStudyDoc={(did) => {
              app.setActiveStudyDocId(did);
              app.setStudySubTab('materiais');
              app.setCalendarSection('cal_estudos');
            }}
          />

          {/* Main Content Shell */}
          <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
            <header className="h-10 md:h-9 shrink-0 px-2.5 md:px-3 border-b border-[var(--cg-border)] bg-[var(--cg-surface)]/95 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => app.setMobileOpen(true)}
                  aria-label="Abrir menu lateral"
                  title="Abrir menu lateral"
                  data-custom-id="hdr:menu"
                  data-custom-label="Menu"
                  data-custom-icon="layers"
                  className="md:hidden p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06] shrink-0"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="md:hidden flex items-center gap-1.5 shrink-0">
                  <DynamicIcon
                    name={app.appSettings.identity.brandIcon || 'compass'}
                    className="w-4 h-4 text-[var(--cg-accent-text)]"
                  />
                  <span className="font-editorial text-xs font-semibold text-[var(--cg-ink)] tracking-tight">
                    {app.appSettings.identity.brandName || 'O-Dirã'}
                  </span>
                </div>
                {app.activeUniverse && (
                  <span className="text-[11px] font-semibold text-[var(--cg-ink-muted)] truncate">
                    <span className="md:hidden opacity-40 mr-1">/</span>
                    {app.activeUniverse.name}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 md:gap-1.5 shrink-0">
                <AccessibleTooltip
                  content={
                    app.driveConnected
                      ? app.firebaseSyncing
                        ? 'Sincronizando Cofre Drive...'
                        : 'Cofre Google Drive conectado'
                      : 'Status do Cofre Google Drive'
                  }
                  side="bottom"
                >
                  <button
                    type="button"
                    onClick={() => { app.setSettingsInitialTab('drive'); app.setActiveSection('configuracoes'); }}
                    aria-label="Status do Cofre"
                    className="md:hidden relative p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06] transition"
                  >
                    <Cloud
                      className={`w-3.5 h-3.5 ${
                        app.driveConnected ? 'text-emerald-400' : 'text-[var(--cg-ink-muted)]'
                      }`}
                    />
                    {app.firebasePending && (
                      <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-400" />
                    )}
                  </button>
                </AccessibleTooltip>

                <AccessibleTooltip content="Seletor Unificado Cross-Space (Cofre)" side="bottom">
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound('click');
                      setCrossSpacePickerOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06] transition"
                  >
                    <Layers className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
                    <span className="hidden sm:inline">Cofre</span>
                  </button>
                </AccessibleTooltip>

                <AccessibleTooltip content="Paleta de Comandos & Rolagem Rápida" shortcut="Ctrl+K" side="bottom">
                  <button
                    type="button"
                    onClick={() => app.setSearchOpen(true)}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)]/60 text-[11px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] transition"
                  >
                    <Search className="w-3 h-3" />
                    <span className="hidden sm:inline font-mono">Ctrl+K</span>
                  </button>
                </AccessibleTooltip>

                <AccessibleTooltip
                  content={uiSoundOn ? 'Desativar micro-sons táteis de UI' : 'Ativar micro-sons táteis de UI'}
                  side="bottom"
                >
                  <button
                    type="button"
                    onClick={() => toggleUiSound()}
                    aria-label="Alternar micro-sons de interface"
                    className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06] transition"
                  >
                    {uiSoundOn ? (
                      <Volume2 className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 opacity-60" />
                    )}
                  </button>
                </AccessibleTooltip>
              </div>
            </header>

            {/* Layer 0: Base theme color inside isolated workspace stacking context */}
            <main className="flex-1 min-h-0 overflow-hidden relative isolate bg-[var(--cg-bg)] odira-bg-stage">
              {/* Layer 1: Custom Space/Module Background (solid color, gradient, or image) */}
              {app.resolvedBg.hasCustomLayer && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-[1] overflow-hidden select-none"
                >
                  <div
                    className="absolute inset-0 transition-all duration-300"
                    style={{
                      ...app.resolvedBg.layerStyle,
                      filter:
                        app.resolvedBg.blurPx > 0 ? `blur(${app.resolvedBg.blurPx}px)` : undefined,
                      transform: app.resolvedBg.blurPx > 0 ? 'scale(1.04)' : undefined,
                    }}
                  />
                  {app.resolvedBg.scrimOpacity > 0 && (
                    <div
                      className="absolute inset-0 bg-black"
                      style={{ opacity: app.resolvedBg.scrimOpacity }}
                    />
                  )}
                </div>
              )}

              {/* Layer 2: Discrete Pure SVG Thematic Background Pattern per Module/Context */}
              {app.activeUniverse && app.activeSection === 'inicio' && (
                <ThematicBackground
                  context={app.thematicBgContext}
                  enabled={app.appSettings.theme.canvasPattern !== 'liso'}
                  hasCustomBackground={app.resolvedBg.hasCustomLayer}
                />
              )}

              {/* Layer 3: Workspace Interactive Content */}
              <div className="relative z-10 h-full w-full overflow-hidden bg-transparent odira-workspace-content">
                <Suspense fallback={<ODirãLoadingFallback />}>
                  {app.showEmptyHome && (
                    <EmptyUniverseView
                      settings={app.appSettings}
                      existingUniverses={app.vault.universes}
                      driveConnected={Boolean(app.firebaseUser)}
                      driveLoggingIn={app.firebaseLoggingIn}
                      driveUserEmail={app.firebaseUser?.email}
                      localFolderStatus={app.localFolderStatus}
                      onConnectDrive={app.handleFirebaseSignIn}
                      onSignOutDrive={app.handleFirebaseSignOut}
                      onOpenDriveSettings={() => {
                        app.setSettingsInitialTab('drive');
                        app.setActiveSection('configuracoes');
                      }}
                      onPickLocalFolder={app.handlePickLocalFolder}
                      onClearLocalFolder={app.handleClearLocalFolder}
                      onCreateUniverse={app.handleCreateWorkspace}
                      onImportVaultFile={app.handleImportVaultFile}
                      onOpenSettings={() => {
                        app.setSettingsInitialTab('aparencia');
                        app.setActiveSection('configuracoes');
                      }}
                    />
                  )}

                  {app.activeSection === 'configuracoes' && (
                    <SettingsView
                      settings={app.appSettings}
                      universes={app.vault.universes}
                      activeUniverseId={app.activeSpaceId}
                      initialTab={app.settingsInitialTab}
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
                        app.ensureModuleAndOpen('casual', () => app.setActiveCasualGame(gameId));
                        app.showNotice('Abrindo jogo do convite!');
                      }}
                      shareableGalleryItems={app.activeGalleryData.items}
                      shareableNotes={app.spaceNotes}
                      shareableBooks={app.activeLibraryData.books}
                      shareableTracks={app.activeMusicData.tracks}
                      onNotify={app.showNotice}
                    />
                  )}

                  {app.activeUniverse && app.activeSection === 'inicio' && (
                    <>
                      {app.activeArtModule === 'base' && (
                        <BaseHubView
                          universe={app.activeUniverse}
                          notes={app.spaceNotes}
                          avatars={app.spaceAvatars}
                          galleryData={app.activeGalleryData}
                          calendarData={app.activeCalendarData}
                          casualData={app.activeCasualData}
                          activeCasualGame={app.activeCasualGame}
                          rpgData={app.activeRpgData}
                          onJumpToModule={(mod) => app.ensureModuleAndOpen(mod)}
                          onOpenNote={(noteId) => {
                            app.setActiveNoteId(noteId);
                            app.setLiteraryTool('documentos');
                            app.ensureModuleAndOpen('literario');
                          }}
                          onOpenCharacterChat={(noteId) => {
                            app.setActiveNoteId(noteId);
                            app.setLiteraryTool('personagens');
                            app.ensureModuleAndOpen('literario');
                          }}
                          onCreateNewChapter={() => {
                            app.ensureModuleAndOpen('literario');
                            app.setNewNoteOpen(true);
                          }}
                          onOpenCasualGame={(gid) => {
                            app.ensureModuleAndOpen('casual', () => app.setActiveCasualGame(gid));
                          }}
                          onToggleTodo={(todoId) => {
                            app.handleUpdateCalendar((prev) => ({
                              ...prev,
                              todos: (prev.todos || []).map((t) =>
                                t.id === todoId ? { ...t, checked: !t.checked } : t
                              ),
                            }));
                          }}
                          onOpenCrossSpacePicker={() => setCrossSpacePickerOpen(true)}
                          onOpenCommandPalette={() => app.setSearchOpen(true)}
                        />
                      )}

                      {app.activeArtModule === 'rpg' && (
                        <RpgHubView
                          vault={app.vault}
                          activeUniverseId={app.activeUniverse.id}
                          data={app.activeRpgData}
                          literaryCharacters={app.spaceNotes.filter((n) => n.type === 'personagem')}
                          avatars={app.spaceAvatars}
                          bibleEntries={app.spaceBibleEntries}
                          musicData={app.activeMusicData}
                          userName={app.firebaseUser?.displayName || 'Mestre'}
                          onUpdateData={app.handleUpdateRpg}
                          onShareRoomToChat={(code, campName) => {
                            app.setActiveSection('chat');
                            app.showNotice(`Sala RPG "${campName}" (${code}) pronta para compartilhar no Chat Global!`);
                          }}
                          onNotify={app.showNotice}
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
                          onJumpToModule={(mod) => app.ensureModuleAndOpen(mod)}
                          onNotify={app.showNotice}
                          onMajorChange={app.markMajorChange}
                        />
                      )}

                      {app.activeArtModule === 'literario' && (
                        <LiteraryModuleView
                          vault={app.vault}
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
                          studioProjects={app.activeStudioData.projects}
                          crossLinks={app.vault.crossLinks || []}
                          firebaseUid={app.firebaseUser?.uid || null}
                          onChangeLiteraryTool={app.setLiteraryTool}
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
                          onRenameSupertag={(oldTag, newTag) => {
                            const univId = app.activeUniverse?.id;
                            app.updateVault((prev) => ({
                              ...prev,
                              notes: prev.notes.map((n) =>
                                n.universeId === univId
                                  ? {
                                      ...n,
                                      supertags: n.supertags.map((t) =>
                                        t === oldTag ? newTag : t
                                      ),
                                    }
                                  : n
                              ),
                            }));
                          }}
                          onImportNote={(note) => {
                            if (!app.activeUniverse) return;
                            app.updateVault(
                              (prev) => ({
                                ...prev,
                                notes: [{ ...note, universeId: app.activeUniverse!.id }, ...prev.notes],
                              }),
                              true
                            );
                          }}
                          onImportVaultJson={(db) => app.setVault(normalizeLoadedVault(db))}
                          onClearVault={app.handleClearEntireVault}
                          onAddCrossLink={app.handleAddCrossLink}
                          onRemoveCrossLink={app.handleRemoveCrossLink}
                          onJumpToModuleItem={(mod) => app.ensureModuleAndOpen(mod)}
                          onNotify={app.showNotice}
                          onMajorChange={app.markMajorChange}
                        />
                      )}

                      {app.activeArtModule === 'musico' && (
                        <MusicModuleView
                          data={app.activeMusicData}
                          activeTool={app.musicTool}
                          connectedEmail={app.firebaseUser?.email}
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
                          onSelectGame={app.setActiveCasualGame}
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
                          onExportBlackboardToGallery={handleExportBlackboardToGallery}
                          onNotify={app.showNotice}
                        />
                      )}
                    </>
                  )}
                </Suspense>
              </div>
            </main>

            {/* Mobile Bottom Navigation Bar (< 768px) */}
            <nav
              aria-label="Navegação Mobile"
              className="md:hidden shrink-0 h-14 border-t border-[var(--cg-border)] bg-[#141820]/95 backdrop-blur-md flex items-center justify-around px-1 z-30"
            >
              {getUniverseModules(app.activeUniverse)
                .slice(0, 4)
                .map((modId) => {
                  const meta = getArtModuleMeta(modId);
                  const ModIcon = meta.icon;
                  const isActive =
                    app.activeSection === 'inicio' && app.activeArtModule === modId;
                  return (
                    <button
                      key={modId}
                      type="button"
                      onClick={() => {
                        app.setActiveArtModule(modId);
                        app.setActiveSection('inicio');
                      }}
                      aria-label={meta.label}
                      className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg transition-colors ${
                        isActive
                          ? 'text-[var(--cg-accent-text)]'
                          : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                      }`}
                    >
                      <ModIcon className="w-4 h-4 shrink-0" />
                      <span className="text-[10px] font-medium truncate max-w-[64px]">
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              <button
                type="button"
                onClick={() => app.setMobileOpen(true)}
                aria-label="Menu e Módulos"
                className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] transition-colors"
              >
                <Menu className="w-4 h-4 shrink-0" />
                <span className="text-[10px] font-medium truncate max-w-[64px]">Menu</span>
              </button>
            </nav>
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
            onSwitchUniverse={app.handleSwitchUniverse}
            onSelectModule={(mod) => app.ensureModuleAndOpen(mod)}
            onSelectGame={(gid) => {
              app.ensureModuleAndOpen('casual', () => app.setActiveCasualGame(gid));
            }}
            onSelectBook={(bookId) => {
              app.setActiveBookId(bookId);
              app.setLiteraryTool('biblioteca');
              app.ensureModuleAndOpen('literario');
            }}
            onSelectNote={(noteId) => {
              app.setActiveNoteId(noteId);
              app.setLiteraryTool('documentos');
              app.ensureModuleAndOpen('literario');
            }}
            onNavigate={(sec) => {
              if (sec === 'chat' || sec === 'configuracoes') {
                app.setActiveSection(sec);
              } else if (sec === 'cronologia' || sec === 'mapas') {
                app.setWorldSubTab(sec === 'mapas' ? 'mapas' : 'cronologia');
                app.setLiteraryTool('worldbuilding');
                app.ensureModuleAndOpen('literario');
              } else if (sec === 'grafo') {
                app.setLiteraryTool('grafo');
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
              if (asset.kind === 'note') {
                app.setActiveNoteId(asset.id.replace(/^note:/, ''));
                app.setLiteraryTool('documentos');
                app.ensureModuleAndOpen('literario');
              } else if (asset.kind === 'rpg_system' || asset.kind === 'rpg_sheet') {
                app.ensureModuleAndOpen('rpg');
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
            onCreate={app.handleCreateWorkspace}
          />

          <NewNoteModal
            open={app.newNoteOpen}
            customTemplates={app.appSettings.customTemplates}
            onClose={() => {
              app.setNewNoteOpen(false);
              app.setPendingDocFolderId(null);
            }}
            onCreate={app.handleCreateNoteFromTemplate}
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
              className="fixed bottom-16 right-4 z-50 px-3.5 py-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] text-xs font-medium text-[var(--cg-ink)] shadow-2xl"
            >
              {app.notice}
            </div>
          )}
        </div>
      </div>
      </GlobalAudioProvider>
    </CustomizationProvider>
  );
}
