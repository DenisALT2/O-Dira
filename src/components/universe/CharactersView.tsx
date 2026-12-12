import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Box,
  ChevronDown,
  ChevronRight,
  Folder,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  MessageSquareHeart,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trash2,
  Upload,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterAbilityItem,
  CharacterAvatar,
  CharacterChatSession,
  CharacterProfileData,
  CharacterRelationItem,
  CharacterTopic,
  CharacterVisualLink,
  CrossModuleLink,
  GalleryMediaItem,
  MoodBoard,
  Scene3DData,
  VaultNote,
  WorldBibleEntry,
  WorldLocation,
} from '../../types/vault';
import {
  findBacklinksForTarget,
  type BacklinkMatch,
} from '../../services/crossModuleService';
import { generateId } from '../../utils/vaultLogic';
import { AvatarSvg } from '../avatar/AvatarSvg';
import { CharacterStudioView } from '../avatar/CharacterStudioView';
import { CharacterChatPanel } from './CharacterChatPanel';
import { CharacterDossierView } from './DossierReaderOverlay';
import { useContextMenu } from '../ContextMenu';
import { AccessibleTooltip } from '../ui';

interface CharactersViewProps {
  universeId: string;
  notes: VaultNote[];
  avatars: CharacterAvatar[];
  locations?: WorldLocation[];
  bibleEntries?: WorldBibleEntry[];
  galleryItems?: GalleryMediaItem[];
  moodboards?: MoodBoard[];
  scenes3d?: Scene3DData[];
  crossLinks?: CrossModuleLink[];
  onSelectNote?: (noteId: string) => void;
  onCreateCharacter: () => VaultNote;
  onUpdateNote: (id: string, patch: Partial<VaultNote>) => void;
  onDeleteNote: (id: string) => void;
  onSaveAvatar: (avatar: CharacterAvatar, isNew: boolean) => void;
  onDeleteAvatar: (id: string) => void;
  onApplyAvatarToNote: (noteId: string, previewDataUrl: string, avatarId?: string) => void;
  onExportChatToWordCraft?: (title: string, body: string) => void;
  onNotify: (msg: string) => void;
}

type CharacterSheetTab = 'identidade' | 'psicologia' | 'habilidades' | 'relacoes' | 'galeria';

const SHEET_TABS: Array<{ id: CharacterSheetTab; label: string; icon: typeof User }> = [
  { id: 'identidade', label: 'Identidade', icon: User },
  { id: 'psicologia', label: 'Psicologia & Arco', icon: Sparkles },
  { id: 'habilidades', label: 'Habilidades & Poderes', icon: Swords },
  { id: 'relacoes', label: 'Relações', icon: Users },
  { id: 'galeria', label: 'Galeria Visual', icon: ImageIcon },
];

const TOPIC_COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899', '#06B6D4'];
const RELATION_KINDS = ['Aliado', 'Rival', 'Família', 'Mentor', 'Romance', 'Inimigo', 'Colega'];

export function createDefaultCharacterTopics(): CharacterTopic[] {
  return [
    {
      id: generateId('ctop'),
      title: 'Notas Livres da Ficha',
      color: '#3B82F6',
      collapsed: true,
      content: '',
      fields: [],
    },
  ];
}

export function CharactersView({
  universeId,
  notes,
  avatars,
  locations = [],
  bibleEntries = [],
  galleryItems = [],
  moodboards = [],
  scenes3d = [],
  crossLinks = [],
  onSelectNote,
  onCreateCharacter,
  onUpdateNote,
  onDeleteNote,
  onSaveAvatar,
  onDeleteAvatar,
  onApplyAvatarToNote,
  onExportChatToWordCraft,
  onNotify,
}: CharactersViewProps) {
  const { openMenu } = useContextMenu();
  const characters = useMemo(
    () =>
      notes
        .filter((n) => n.type === 'personagem')
        .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')),
    [notes]
  );

  const [selectedId, setSelectedId] = useState<string>(characters[0]?.id || '');
  const [query, setQuery] = useState('');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<CharacterSheetTab>('identidade');
  const [chatOpen, setChatOpen] = useState(false);
  const [dossierMode, setDossierMode] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [roleplayExpanded, setRoleplayExpanded] = useState(true);
  const [visualPickerOpen, setVisualPickerOpen] = useState(false);
  const [topicsCollapsed, setTopicsCollapsed] = useState(true);
  const [backlinksCollapsed, setBacklinksCollapsed] = useState(true);
  const uploadRef = useRef<HTMLInputElement>(null);

  const folderNames = useMemo(
    () =>
      Array.from(new Set(characters.map((c) => (c.folderId || '').trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'pt-BR')
      ),
    [characters]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return characters.filter((c) => {
      const cf = (c.folderId || '').trim();
      if (folderFilter === 'none' && cf) return false;
      if (folderFilter !== 'all' && folderFilter !== 'none' && cf !== folderFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        (c.properties.papel || '').toLowerCase().includes(q)
      );
    });
  }, [characters, query, folderFilter]);

  const active = useMemo(
    () => characters.find((c) => c.id === selectedId) || filtered[0] || null,
    [characters, selectedId, filtered]
  );

  const profile: CharacterProfileData = useMemo(
    () => active?.characterProfile || {},
    [active?.characterProfile]
  );

  const patchProfile = (patch: Partial<CharacterProfileData>) => {
    if (!active) return;
    onUpdateNote(active.id, {
      characterProfile: {
        ...profile,
        ...patch,
      },
    });
  };

  const characterBacklinks = useMemo<BacklinkMatch[]>(() => {
    if (!active) return [];
    const base = findBacklinksForTarget(notes, active.title, active.id, crossLinks);
    const seen = new Set(base.map((m) => m.noteId));
    const extras: BacklinkMatch[] = [];
    for (const link of crossLinks) {
      const otherId =
        link.toId === active.id ? link.fromId : link.fromId === active.id ? link.toId : null;
      if (!otherId || seen.has(otherId)) continue;
      const otherNote = notes.find((n) => n.id === otherId);
      if (otherNote) {
        extras.push({
          noteId: otherNote.id,
          noteTitle: otherNote.title,
          noteType: otherNote.type,
          snippet: link.relation || 'Conexão intermodular',
          matchKind: 'crosslink',
        });
        seen.add(otherId);
      }
    }
    return [...base, ...extras];
  }, [active, notes, crossLinks]);

  const linkedAvatar = useMemo(() => {
    if (!active) return null;
    return (
      avatars.find((a) => active.avatarId && a.id === active.avatarId) ||
      avatars.find((a) => a.linkedNoteId === active.id) ||
      null
    );
  }, [active, avatars]);

  const topics = useMemo<CharacterTopic[]>(() => {
    if (!active) return [];
    if (Array.isArray(active.characterTopics) && active.characterTopics.length > 0) {
      return active.characterTopics;
    }
    return [];
  }, [active]);

  const updateTopics = (next: CharacterTopic[]) => {
    if (!active) return;
    onUpdateNote(active.id, { characterTopics: next });
  };

  const addTopic = () => {
    const color = TOPIC_COLORS[topics.length % TOPIC_COLORS.length];
    updateTopics([
      ...topics,
      {
        id: generateId('ctop'),
        title: 'Novo tópico',
        color,
        collapsed: false,
        content: '',
        fields: [],
      },
    ]);
  };

  const handleUploadAvatarPhoto = (file: File) => {
    if (!active) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateNote(active.id, {
          customAvatarUrl: reader.result,
          coverImage: reader.result,
        });
        onNotify('Avatar atualizado.');
      }
    };
    reader.readAsDataURL(file);
  };

  // Abilities CRUD
  const addAbility = () => {
    const item: CharacterAbilityItem = {
      id: generateId('ab'),
      name: 'Nova Habilidade',
      category: 'Ativa',
      level: 'Nível 1',
      cost: '',
      description: '',
    };
    patchProfile({ abilities: [...(profile.abilities || []), item] });
  };

  const updateAbility = (id: string, patch: Partial<CharacterAbilityItem>) => {
    patchProfile({
      abilities: (profile.abilities || []).map((a) => (a.id === id ? { ...a, ...patch } : a)),
    });
  };

  const removeAbility = (id: string) => {
    patchProfile({
      abilities: (profile.abilities || []).filter((a) => a.id !== id),
    });
  };

  // Relations CRUD
  const addRelation = () => {
    const candidate = characters.find((c) => c.id !== active?.id);
    const rel: CharacterRelationItem = {
      id: generateId('rel'),
      targetNoteId: candidate?.id || '',
      targetName: candidate?.title || 'Personagem',
      kind: 'Aliado',
      affinity: 50,
      notes: '',
    };
    patchProfile({ relations: [...(profile.relations || []), rel] });
  };

  const updateRelation = (id: string, patch: Partial<CharacterRelationItem>) => {
    patchProfile({
      relations: (profile.relations || []).map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });
  };

  const removeRelation = (id: string) => {
    patchProfile({
      relations: (profile.relations || []).filter((r) => r.id !== id),
    });
  };

  // Visual Gallery CRUD
  const addVisualLink = (link: Omit<CharacterVisualLink, 'id'>) => {
    if (!active) return;
    const created: CharacterVisualLink = { ...link, id: generateId('vis') };
    const existing = profile.visualLinks || [];
    if (existing.some((v) => v.source === link.source && v.sourceId === link.sourceId)) {
      onNotify('Este recurso visual já está vinculado.');
      return;
    }
    patchProfile({ visualLinks: [...existing, created] });
    setVisualPickerOpen(false);
    onNotify('Referência visual adicionada.');
  };

  const setPrimaryVisual = (vis: CharacterVisualLink) => {
    if (!active) return;
    patchProfile({
      visualLinks: (profile.visualLinks || []).map((v) => ({
        ...v,
        isPrimary: v.id === vis.id,
      })),
    });
    if (vis.source === 'avatar') {
      onUpdateNote(active.id, {
        avatarId: vis.sourceId,
        customAvatarUrl: undefined,
        coverImage: vis.imageUrl || undefined,
      });
    } else if (vis.imageUrl) {
      onUpdateNote(active.id, {
        customAvatarUrl: vis.imageUrl,
        coverImage: vis.imageUrl,
      });
    }
    onNotify('Retrato principal atualizado.');
  };

  // Context menu for character cards
  const handleCharacterContextMenu = (e: React.MouseEvent, ch: VaultNote) => {
    openMenu(
      e,
      [
        {
          id: 'open-chat',
          label: 'Conversar com Personagem',
          icon: <MessageSquareHeart className="w-3.5 h-3.5" />,
          onSelect: () => {
            setSelectedId(ch.id);
            setChatOpen(true);
          },
        },
        {
          id: 'open-studio',
          label: 'Editar Avatar no Estúdio',
          icon: <Sparkles className="w-3.5 h-3.5" />,
          onSelect: () => {
            setSelectedId(ch.id);
            setChatOpen(false);
            setStudioOpen(true);
          },
        },
        { type: 'divider', id: 'ch-div' },
        {
          id: 'del-char',
          label: 'Excluir ficha',
          icon: <Trash2 className="w-3.5 h-3.5" />,
          danger: true,
          onSelect: () => {
            onDeleteNote(ch.id);
            if (selectedId === ch.id) setSelectedId('');
          },
        },
      ],
      ch.title
    );
  };

  // Full inline Avatar Studio mode
  if (studioOpen && active) {
    return (
      <div className="h-full min-h-0 flex flex-col">
        <CharacterStudioView
          universeId={universeId}
          avatars={avatars}
          characterNotes={characters}
          initialLinkedNoteId={active.id}
          initialAvatarId={linkedAvatar?.id}
          initialCharacterName={active.title}
          onSaveAvatar={(av, isNew) => {
            onSaveAvatar({ ...av, linkedNoteId: active.id }, isNew);
            if (av.previewDataUrl) {
              onUpdateNote(active.id, {
                avatarId: av.id,
                coverImage: av.previewDataUrl,
                customAvatarUrl: undefined,
              });
            }
          }}
          onDeleteAvatar={onDeleteAvatar}
          onApplyToCharacterNote={(noteId, previewDataUrl, avId) => {
            onApplyAvatarToNote(noteId, previewDataUrl, avId);
            if (avId) {
              onUpdateNote(noteId, { avatarId: avId, customAvatarUrl: undefined });
            }
          }}
          onCloseStudio={() => setStudioOpen(false)}
          onNotify={onNotify}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 bg-transparent">
      <input
        ref={uploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadAvatarPhoto(f);
          e.target.value = '';
        }}
      />

      {/* Left character roster */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 md:static shrink-0 border-r border-[var(--cg-border)] bg-[var(--cg-sidebar)] flex flex-col min-h-0 transition-all duration-200 ${
          mobileDrawerOpen ? 'translate-x-0 w-64 shadow-2xl' : '-translate-x-full md:translate-x-0'
        } ${sidebarCollapsed ? 'md:w-11' : 'md:w-64'}`}
      >
        {sidebarCollapsed && (
          <div className="hidden md:flex flex-col items-center py-2.5">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expandir personagens"
              aria-label="Expandir barra de personagens"
              className="p-1.5 rounded-md text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className={`p-2.5 border-b border-[var(--cg-border)] space-y-2 ${sidebarCollapsed ? 'md:hidden' : ''}`}>
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-semibold text-[var(--cg-ink)] tabular-nums">
              Personagens ({characters.length})
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const created = onCreateCharacter();
                  onUpdateNote(created.id, { characterTopics: createDefaultCharacterTopics() });
                  setSelectedId(created.id);
                  setChatOpen(false);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)] whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Nova ficha</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                title="Recolher barra"
                aria-label="Recolher barra de personagens"
                className="hidden md:inline-flex p-1.5 rounded-md text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.05]"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Fechar barra de personagens"
                className="md:hidden p-1.5 rounded-md text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--cg-ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar personagem..."
              className="w-full pl-8 pr-2.5 py-1 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
            />
          </div>
          <select
            aria-label="Filtrar por pasta"
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="w-full px-2 py-1 text-xs rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] focus:outline-none"
          >
            <option value="all">Todas as pastas</option>
            <option value="none">Sem pasta</option>
            {folderNames.map((f) => (
              <option key={f} value={f}>
                Pasta: {f}
              </option>
            ))}
          </select>
          {active && (
            <div className="flex items-center gap-1.5 pt-0.5">
              <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--cg-ink-muted)]" />
              <input
                type="text"
                list="char-folder-list"
                value={active.folderId || ''}
                onChange={(e) =>
                  onUpdateNote(active.id, { folderId: e.target.value.trim() || undefined })
                }
                placeholder="Pasta da ficha..."
                aria-label="Pasta da ficha selecionada"
                className="w-full px-2 py-1 text-[11px] rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              />
              <datalist id="char-folder-list">
                {folderNames.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            </div>
          )}
        </div>

        <div className={`flex-1 overflow-y-auto p-1.5 space-y-1 ${sidebarCollapsed ? 'md:hidden' : ''}`}>
          {filtered.map((ch) => {
            const sel = active?.id === ch.id;
            const av =
              avatars.find((a) => ch.avatarId && a.id === ch.avatarId) ||
              avatars.find((a) => a.linkedNoteId === ch.id);
            const thumb = ch.customAvatarUrl || ch.coverImage || av?.previewDataUrl;

            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedId(ch.id)}
                onContextMenu={(e) => handleCharacterContextMenu(e, ch)}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition-colors border ${
                  sel
                    ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/40 text-[var(--cg-ink)]'
                    : 'border-transparent text-[var(--cg-ink-muted)] hover:bg-white/[0.04] hover:text-[var(--cg-ink)]'
                }`}
              >
                <div className="w-8 h-8 rounded-lg overflow-hidden bg-[var(--cg-surface)] border border-[var(--cg-border)] shrink-0 flex items-center justify-center">
                  {thumb ? (
                    <img src={thumb} alt={ch.title} className="w-full h-full object-cover object-top" />
                  ) : (
                    <User className="w-4 h-4 opacity-50" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium truncate">{ch.title || 'Sem nome'}</div>
                  <div className="text-[10px] opacity-65 truncate">
                    {ch.properties.papel || ch.summary || 'Ficha'}
                  </div>
                </div>
              </button>
            );
          })}

          {characters.length === 0 && (
            <div className="px-3 py-6 text-center space-y-2">
              <button
                type="button"
                onClick={() => {
                  const created = onCreateCharacter();
                  onUpdateNote(created.id, { characterTopics: createDefaultCharacterTopics() });
                  setSelectedId(created.id);
                }}
                className="px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] text-white text-xs font-medium"
              >
                + Criar ficha
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area: Roleplay Chat OR 5-Tab Character Sheet */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="md:hidden px-3 h-11 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs font-medium text-[var(--cg-ink)]"
          >
            <PanelLeftOpen className="w-3.5 h-3.5" />
            <span>Personagens</span>
          </button>
          <span className="text-xs text-[var(--cg-ink-muted)] truncate">
            {active?.title || 'Sem personagem'}
          </span>
        </div>
        {!active ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3 p-6">
            <User className="w-10 h-10 text-[var(--cg-ink-muted)] opacity-35" />
            <div className="text-sm font-medium text-[var(--cg-ink)]">Personagens</div>
            <button
              type="button"
              onClick={() => {
                const created = onCreateCharacter();
                onUpdateNote(created.id, { characterTopics: createDefaultCharacterTopics() });
                setSelectedId(created.id);
              }}
              className="px-4 py-2 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-xs font-medium"
            >
              Criar primeira ficha
            </button>
          </div>
        ) : chatOpen ? (
          <CharacterChatPanel
            character={active}
            linkedAvatar={linkedAvatar}
            allNotes={notes}
            locations={locations}
            bibleEntries={bibleEntries}
            onUpdateCharacterChats={(chats: CharacterChatSession[]) =>
              onUpdateNote(active.id, { characterChats: chats })
            }
            onExportToWordCraft={onExportChatToWordCraft}
            onBackToSheet={() => setChatOpen(false)}
            onNotify={onNotify}
          />
        ) : dossierMode ? (
          <CharacterDossierView
            character={active}
            avatarUrl={active.customAvatarUrl || linkedAvatar?.previewDataUrl || active.coverImage}
            onExitDossier={() => setDossierMode(false)}
          />
        ) : (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="max-w-4xl mx-auto space-y-4">
              {/* Compact Header Card */}
              <div className="flex flex-col sm:flex-row gap-4 p-4 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)]">
                <div className="flex flex-col items-center gap-2 shrink-0">
                  <div className="w-32 aspect-square rounded-xl overflow-hidden bg-[var(--cg-bg)] border border-[var(--cg-border)] flex items-center justify-center">
                    {active.customAvatarUrl ? (
                      <img
                        src={active.customAvatarUrl}
                        alt={active.title}
                        className="w-full h-full object-cover"
                      />
                    ) : linkedAvatar ? (
                      <AvatarSvg
                        config={linkedAvatar.config}
                        name={active.title}
                        className="w-full h-full"
                      />
                    ) : active.coverImage ? (
                      <img
                        src={active.coverImage}
                        alt={active.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-8 h-8 text-[var(--cg-ink-muted)] opacity-45" />
                    )}
                  </div>

                  <div className="flex items-center gap-1 w-full">
                    <button
                      type="button"
                      onClick={() => setStudioOpen(true)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-[var(--cg-ink)] text-[11px] font-medium whitespace-nowrap"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{linkedAvatar ? 'Estúdio' : 'Avatar'}</span>
                    </button>
                    <AccessibleTooltip content="Enviar foto própria" side="bottom">
                      <button
                        type="button"
                        onClick={() => uploadRef.current?.click()}
                        aria-label="Fazer upload de foto"
                        className="p-1.5 rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-white"
                      >
                        <Upload className="w-3 h-3" />
                      </button>
                    </AccessibleTooltip>
                  </div>
                </div>

                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <input
                      type="text"
                      value={active.title}
                      onChange={(e) => onUpdateNote(active.id, { title: e.target.value })}
                      placeholder="Nome do personagem..."
                      className="flex-1 min-w-[180px] bg-transparent text-2xl font-bold text-[var(--cg-ink)] focus:outline-none"
                    />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <AccessibleTooltip
                        content="Iniciar chat roleplay em tempo real com esta personagem"
                        side="bottom"
                      >
                        <button
                          type="button"
                          onClick={() => setChatOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-xs font-semibold shadow-sm whitespace-nowrap shrink-0"
                        >
                          <MessageSquareHeart className="w-3.5 h-3.5" />
                          <span>Conversar com Personagem</span>
                        </button>
                      </AccessibleTooltip>
                      <AccessibleTooltip content="Visualização limpa estilo enciclopédia/wiki" side="bottom">
                        <button
                          type="button"
                          onClick={() => setDossierMode(true)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] hover:border-[var(--cg-accent)] text-xs font-medium text-[var(--cg-ink)] whitespace-nowrap shrink-0"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
                          <span>Modo Dossiê</span>
                        </button>
                      </AccessibleTooltip>
                      <AccessibleTooltip content="Excluir ficha" side="bottom">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteNote(active.id);
                            setSelectedId('');
                          }}
                          aria-label="Excluir ficha"
                          className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </AccessibleTooltip>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={active.properties.papel || ''}
                      onChange={(e) =>
                        onUpdateNote(active.id, {
                          properties: { ...active.properties, papel: e.target.value },
                        })
                      }
                      placeholder="Papel / Título (ex: Protagonista, Guardiã)"
                      className="px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                    />
                    <input
                      type="text"
                      value={active.properties.linhagem || ''}
                      onChange={(e) =>
                        onUpdateNote(active.id, {
                          properties: { ...active.properties, linhagem: e.target.value },
                        })
                      }
                      placeholder="Origem / Facção / Linhagem"
                      className="px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                    />
                  </div>

                  <textarea
                    rows={2}
                    value={active.summary}
                    onChange={(e) => onUpdateNote(active.id, { summary: e.target.value })}
                    placeholder="Resumo rápido ou frase marcante..."
                    className="w-full px-2.5 py-1.5 text-xs leading-relaxed rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-none"
                  />
                </div>
              </div>

              {/* 5 Sheet Tabs */}
              <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--cg-border)] pb-1">
                {SHEET_TABS.map(({ id, label, icon: Icon }) => {
                  const isAct = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isAct
                          ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border border-[var(--cg-accent)]/30'
                          : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04] border border-transparent'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* TAB 1: IDENTIDADE */}
              {activeTab === 'identidade' && (
                <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--cg-ink-muted)]">Nome Completo</span>
                      <input
                        type="text"
                        value={profile.fullName || ''}
                        onChange={(e) => patchProfile({ fullName: e.target.value })}
                        placeholder="Nome civil / completo"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--cg-ink-muted)]">Apelidos / Epítetos</span>
                      <input
                        type="text"
                        value={profile.aliases || ''}
                        onChange={(e) => patchProfile({ aliases: e.target.value })}
                        placeholder="Ex.: A Sombra do Norte"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--cg-ink-muted)]">Idade</span>
                      <input
                        type="text"
                        value={profile.age || ''}
                        onChange={(e) => patchProfile({ age: e.target.value })}
                        placeholder="Ex.: 26 anos"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--cg-ink-muted)]">Espécie / Linhagem</span>
                      <input
                        type="text"
                        value={profile.species || ''}
                        onChange={(e) => patchProfile({ species: e.target.value })}
                        placeholder="Humana, Elfo, Androide..."
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--cg-ink-muted)]">Origem / Lar</span>
                      <input
                        type="text"
                        value={profile.origin || ''}
                        onChange={(e) => patchProfile({ origin: e.target.value })}
                        placeholder="Cidade, reino ou planeta"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--cg-ink-muted)]">Ocupação & Status</span>
                      <input
                        type="text"
                        value={profile.occupation || ''}
                        onChange={(e) => patchProfile({ occupation: e.target.value })}
                        placeholder="Ex.: Cartógrafa · Viva"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-[var(--cg-ink-muted)]">Aparência & Vestimenta</span>
                    <textarea
                      rows={4}
                      value={profile.appearance || ''}
                      onChange={(e) => patchProfile({ appearance: e.target.value })}
                      placeholder="Altura, expressão, cicatrizes, vestimenta, postura..."
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] resize-y"
                    />
                  </label>
                </div>
              )}

              {/* TAB 2: PSICOLOGIA & ARCO + PERFIL DE INTERPRETAÇÃO (ROLEPLAY) */}
              {activeTab === 'psicologia' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--cg-ink-muted)]">Arquétipo</span>
                        <input
                          type="text"
                          value={profile.archetype || ''}
                          onChange={(e) => patchProfile({ archetype: e.target.value })}
                          placeholder="Ex.: Exploradora Cética"
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--cg-ink-muted)]">Falha Trágica</span>
                        <input
                          type="text"
                          value={profile.flaw || ''}
                          onChange={(e) => patchProfile({ flaw: e.target.value })}
                          placeholder="Ex.: Incapaz de confiar em aliados"
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--cg-ink-muted)]">Desejo Central</span>
                        <input
                          type="text"
                          value={profile.desire || ''}
                          onChange={(e) => patchProfile({ desire: e.target.value })}
                          placeholder="O que busca acima de tudo?"
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--cg-ink-muted)]">Medo Profundo</span>
                        <input
                          type="text"
                          value={profile.fear || ''}
                          onChange={(e) => patchProfile({ fear: e.target.value })}
                          placeholder="O que mais teme perder ou enfrentar?"
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-[11px] text-[var(--cg-ink-muted)]">Personalidade</span>
                      <textarea
                        rows={2}
                        value={profile.personality || ''}
                        onChange={(e) => patchProfile({ personality: e.target.value })}
                        placeholder="Traços psicológicos, valores, contradições..."
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] resize-y"
                      />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--cg-ink-muted)]">Arco Interno</span>
                        <textarea
                          rows={3}
                          value={profile.internalArc || ''}
                          onChange={(e) => patchProfile({ internalArc: e.target.value })}
                          placeholder="Transformação emocional e moral..."
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] resize-y"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--cg-ink-muted)]">Arco Externo</span>
                        <textarea
                          rows={3}
                          value={profile.externalArc || ''}
                          onChange={(e) => patchProfile({ externalArc: e.target.value })}
                          placeholder="Jornada visível na trama..."
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] resize-y"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Roleplay Interpretation Subsection */}
                  <div className="rounded-xl border border-[var(--cg-accent)]/30 bg-[var(--cg-surface)] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setRoleplayExpanded((v) => !v)}
                      aria-expanded={roleplayExpanded}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-[var(--cg-ink)] hover:bg-white/[0.03]"
                    >
                      <span className="inline-flex items-center gap-2">
                        {roleplayExpanded ? (
                          <ChevronDown className="w-4 h-4 text-[var(--cg-ink-muted)]" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-[var(--cg-ink-muted)]" />
                        )}
                        <MessageSquareHeart className="w-4 h-4 text-[var(--cg-accent-text)]" />
                        <span>Perfil de Interpretação (Roleplay IA)</span>
                      </span>
                      <span className="text-[11px] text-[var(--cg-accent-text)]">
                        Calibra o chat da personagem
                      </span>
                    </button>

                    {roleplayExpanded && (
                      <div className="p-4 pt-2 border-t border-[var(--cg-border)] space-y-3">
                        <label className="block space-y-1">
                          <span className="text-[11px] text-[var(--cg-ink-muted)]">
                            Saudação Inicial (Greeting)
                          </span>
                          <textarea
                            rows={2}
                            value={profile.roleplayGreeting || ''}
                            onChange={(e) => patchProfile({ roleplayGreeting: e.target.value })}
                            placeholder='Ex.: *ajeita o casaco sob a chuva* "Você chegou atrasado. Trouxe o mapa?"'
                            className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] resize-y"
                          />
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[11px] text-[var(--cg-ink-muted)]">
                            Tom de Voz & Maneirismos
                          </span>
                          <input
                            type="text"
                            value={profile.roleplayTone || profile.voiceTone || ''}
                            onChange={(e) => patchProfile({ roleplayTone: e.target.value })}
                            placeholder="Ex.: Sarcástica, frases curtas, gírias portuárias, evita olhar nos olhos"
                            className="w-full px-3 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                          />
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[11px] text-[var(--cg-ink-muted)]">
                            Exemplos de Diálogo (Few-shot)
                          </span>
                          <textarea
                            rows={4}
                            value={profile.roleplayExamples || ''}
                            onChange={(e) => patchProfile({ roleplayExamples: e.target.value })}
                            placeholder={'Usuário: Posso confiar em você?\nPersonagem: *sorri de canto* "Confie no pagamento, não em promessas."'}
                            className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] resize-y"
                          />
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[11px] text-[var(--cg-ink-muted)]">
                            Diretrizes, Limites & Segredos
                          </span>
                          <textarea
                            rows={2}
                            value={profile.roleplayGuidelines || ''}
                            onChange={(e) => patchProfile({ roleplayGuidelines: e.target.value })}
                            placeholder="O que ela sabe, segredos que esconde e postura diante do interlocutor..."
                            className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] resize-y"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: HABILIDADES & PODERES */}
              {activeTab === 'habilidades' && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--cg-ink-muted)]">Fonte de Poder</span>
                      <input
                        type="text"
                        value={profile.powerSource || ''}
                        onChange={(e) => patchProfile({ powerSource: e.target.value })}
                        placeholder="Ex.: Éter astral, engenharia, treino..."
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--cg-ink-muted)]">Estilo de Combate / Tática</span>
                      <input
                        type="text"
                        value={profile.combatStyle || ''}
                        onChange={(e) => patchProfile({ combatStyle: e.target.value })}
                        placeholder="Ex.: Furtividade e lâminas curtas"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--cg-ink-muted)]">Fraquezas & Custos</span>
                      <input
                        type="text"
                        value={profile.weaknesses || ''}
                        onChange={(e) => patchProfile({ weaknesses: e.target.value })}
                        placeholder="Limitações físicas ou mágicas..."
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--cg-ink-muted)]">Equipamento Principal</span>
                      <input
                        type="text"
                        value={profile.equipment || ''}
                        onChange={(e) => patchProfile({ equipment: e.target.value })}
                        placeholder="Armas, relíquias, ferramentas..."
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--cg-ink)]">
                      Lista de Habilidades ({(profile.abilities || []).length})
                    </span>
                    <button
                      type="button"
                      onClick={addAbility}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--cg-accent)] text-white text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Habilidade</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {(profile.abilities || []).map((ab) => (
                      <div
                        key={ab.id}
                        className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Shield className="w-3.5 h-3.5 text-[var(--cg-accent-text)] shrink-0" />
                          <input
                            type="text"
                            value={ab.name}
                            onChange={(e) => updateAbility(ab.id, { name: e.target.value })}
                            placeholder="Nome da habilidade"
                            className="flex-1 min-w-[140px] px-2 py-1 text-xs font-semibold rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                          />
                          <input
                            type="text"
                            value={ab.category}
                            onChange={(e) => updateAbility(ab.id, { category: e.target.value })}
                            placeholder="Tipo (Ativa/Passiva)"
                            className="w-28 px-2 py-1 text-[11px] rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                          />
                          <input
                            type="text"
                            value={ab.level}
                            onChange={(e) => updateAbility(ab.id, { level: e.target.value })}
                            placeholder="Nível / Grau"
                            className="w-24 px-2 py-1 text-[11px] rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                          />
                          <input
                            type="text"
                            value={ab.cost || ''}
                            onChange={(e) => updateAbility(ab.id, { cost: e.target.value })}
                            placeholder="Custo"
                            className="w-24 px-2 py-1 text-[11px] rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                          />
                          <button
                            type="button"
                            onClick={() => removeAbility(ab.id)}
                            aria-label={`Remover ${ab.name}`}
                            className="p-1 text-[var(--cg-ink-muted)] hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={ab.description}
                          onChange={(e) => updateAbility(ab.id, { description: e.target.value })}
                          placeholder="Efeito, alcance e condições..."
                          className="w-full px-2.5 py-1.5 text-xs rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] resize-y"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: RELAÇÕES */}
              {activeTab === 'relacoes' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--cg-ink)]">
                      Vínculos & Afinidade ({(profile.relations || []).length})
                    </span>
                    <button
                      type="button"
                      onClick={addRelation}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--cg-accent)] text-white text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Relação</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {(profile.relations || []).map((rel) => {
                      const targetChar = characters.find((c) => c.id === rel.targetNoteId);
                      const affColor =
                        rel.affinity >= 30
                          ? '#10B981'
                          : rel.affinity <= -30
                          ? '#EF4444'
                          : '#F59E0B';
                      return (
                        <div
                          key={rel.id}
                          className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <Heart className="w-3.5 h-3.5 shrink-0" style={{ color: affColor }} />
                            <select
                              aria-label="Personagem relacionado"
                              value={rel.targetNoteId}
                              onChange={(e) => {
                                const picked = characters.find((c) => c.id === e.target.value);
                                updateRelation(rel.id, {
                                  targetNoteId: e.target.value,
                                  targetName: picked?.title || rel.targetName,
                                });
                              }}
                              className="flex-1 min-w-[160px] px-2 py-1 text-xs font-medium rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                            >
                              <option value="">Personalizado...</option>
                              {characters
                                .filter((c) => c.id !== active.id)
                                .map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.title}
                                  </option>
                                ))}
                            </select>

                            {!rel.targetNoteId && (
                              <input
                                type="text"
                                value={rel.targetName}
                                onChange={(e) => updateRelation(rel.id, { targetName: e.target.value })}
                                placeholder="Nome..."
                                className="w-36 px-2 py-1 text-xs rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                              />
                            )}

                            <select
                              value={rel.kind}
                              onChange={(e) => updateRelation(rel.id, { kind: e.target.value })}
                              className="px-2 py-1 text-xs rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                            >
                              {RELATION_KINDS.map((k) => (
                                <option key={k} value={k}>
                                  {k}
                                </option>
                              ))}
                            </select>

                            {targetChar && (
                              <button
                                type="button"
                                onClick={() => setSelectedId(targetChar.id)}
                                title="Abrir ficha relacionada"
                                className="p-1 text-[var(--cg-accent-text)] hover:bg-white/[0.06] rounded"
                              >
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => removeRelation(rel.id)}
                              aria-label="Remover relação"
                              className="p-1 text-[var(--cg-ink-muted)] hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-[11px] text-[var(--cg-ink-muted)] shrink-0">
                              Afinidade:
                            </span>
                            <input
                              type="range"
                              min={-100}
                              max={100}
                              value={rel.affinity}
                              onChange={(e) =>
                                updateRelation(rel.id, { affinity: Number(e.target.value) })
                              }
                              className="flex-1 accent-[var(--cg-accent)]"
                            />
                            <span
                              className="w-10 text-right font-mono text-[11px] tabular-nums font-semibold"
                              style={{ color: affColor }}
                            >
                              {rel.affinity > 0 ? `+${rel.affinity}` : rel.affinity}
                            </span>
                          </div>

                          <input
                            type="text"
                            value={rel.notes}
                            onChange={(e) => updateRelation(rel.id, { notes: e.target.value })}
                            placeholder="Histórico, tensões, acordos..."
                            className="w-full px-2.5 py-1.5 text-xs rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 5: GALERIA VISUAL */}
              {activeTab === 'galeria' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--cg-ink)]">
                      Referências Visuais ({(profile.visualLinks || []).length})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStudioOpen(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[var(--cg-accent)] text-xs text-[var(--cg-ink)]"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Estúdio Avatar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisualPickerOpen((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--cg-accent)] text-white text-xs font-medium whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Vincular Visual</span>
                      </button>
                    </div>
                  </div>

                  {visualPickerOpen && (
                    <div className="rounded-xl border border-[var(--cg-accent)]/40 bg-[var(--cg-surface)] p-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--cg-ink)]">
                          Escolher do Cofre (Avatar SVG · Estúdio 3D · Galeria · MoodBoard)
                        </span>
                        <button
                          type="button"
                          onClick={() => setVisualPickerOpen(false)}
                          className="p-1 text-[var(--cg-ink-muted)]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-60 overflow-y-auto">
                        {avatars.map((av) => (
                          <button
                            key={`av_${av.id}`}
                            type="button"
                            onClick={() =>
                              addVisualLink({
                                source: 'avatar',
                                sourceId: av.id,
                                label: av.name || 'Avatar SVG',
                                imageUrl: av.previewDataUrl || '',
                              })
                            }
                            className="p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] hover:border-[var(--cg-accent)] text-left space-y-1"
                          >
                            <div className="aspect-square rounded overflow-hidden bg-black/20 flex items-center justify-center">
                              {av.previewDataUrl ? (
                                <img src={av.previewDataUrl} alt={av.name} className="w-full h-full object-cover" />
                              ) : (
                                <AvatarSvg config={av.config} name={av.name} className="w-full h-full" />
                              )}
                            </div>
                            <div className="text-[11px] font-medium text-[var(--cg-ink)] truncate">{av.name}</div>
                            <div className="text-[9px] text-[var(--cg-ink-muted)]">Avatar SVG</div>
                          </button>
                        ))}

                        {scenes3d.map((sc) => (
                          <button
                            key={`3d_${sc.id}`}
                            type="button"
                            onClick={() =>
                              addVisualLink({
                                source: '3d',
                                sourceId: sc.id,
                                label: sc.name,
                                imageUrl: sc.previewDataUrl || '',
                              })
                            }
                            className="p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] hover:border-[var(--cg-accent)] text-left space-y-1"
                          >
                            <div className="aspect-square rounded overflow-hidden bg-black/20 flex items-center justify-center">
                              {sc.previewDataUrl ? (
                                <img src={sc.previewDataUrl} alt={sc.name} className="w-full h-full object-cover" />
                              ) : (
                                <Box className="w-6 h-6 text-[var(--cg-ink-muted)]" />
                              )}
                            </div>
                            <div className="text-[11px] font-medium text-[var(--cg-ink)] truncate">{sc.name}</div>
                            <div className="text-[9px] text-[var(--cg-ink-muted)]">Estúdio 3D</div>
                          </button>
                        ))}

                        {galleryItems
                          .filter((g) => g.kind === 'image')
                          .map((g) => (
                            <button
                              key={`gal_${g.id}`}
                              type="button"
                              onClick={() =>
                                addVisualLink({
                                  source: 'galeria',
                                  sourceId: g.id,
                                  label: g.name,
                                  imageUrl: g.thumbDataUrl || '',
                                })
                              }
                              className="p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] hover:border-[var(--cg-accent)] text-left space-y-1"
                            >
                              <div className="aspect-square rounded overflow-hidden bg-black/20 flex items-center justify-center">
                                {g.thumbDataUrl ? (
                                  <img src={g.thumbDataUrl} alt={g.name} className="w-full h-full object-cover" />
                                ) : (
                                  <ImageIcon className="w-6 h-6 text-[var(--cg-ink-muted)]" />
                                )}
                              </div>
                              <div className="text-[11px] font-medium text-[var(--cg-ink)] truncate">{g.name}</div>
                              <div className="text-[9px] text-[var(--cg-ink-muted)]">Galeria</div>
                            </button>
                          ))}

                        {moodboards.map((mb) => {
                          const firstImg = mb.cards.find((c) => c.imageUrl)?.imageUrl || '';
                          return (
                            <button
                              key={`mb_${mb.id}`}
                              type="button"
                              onClick={() =>
                                addVisualLink({
                                  source: 'moodboard',
                                  sourceId: mb.id,
                                  label: mb.name,
                                  imageUrl: firstImg,
                                })
                              }
                              className="p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] hover:border-[var(--cg-accent)] text-left space-y-1"
                            >
                              <div className="aspect-square rounded overflow-hidden bg-black/20 flex items-center justify-center">
                                {firstImg ? (
                                  <img src={firstImg} alt={mb.name} className="w-full h-full object-cover" />
                                ) : (
                                  <LayoutGrid className="w-6 h-6 text-[var(--cg-ink-muted)]" />
                                )}
                              </div>
                              <div className="text-[11px] font-medium text-[var(--cg-ink)] truncate">{mb.name}</div>
                              <div className="text-[9px] text-[var(--cg-ink-muted)]">MoodBoard</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {(profile.visualLinks || []).map((vis) => {
                      const avObj =
                        vis.source === 'avatar'
                          ? avatars.find((a) => a.id === vis.sourceId)
                          : undefined;
                      return (
                        <div
                          key={vis.id}
                          className={`rounded-xl border overflow-hidden bg-[var(--cg-surface)] ${
                            vis.isPrimary
                              ? 'border-[var(--cg-accent)] ring-1 ring-[var(--cg-accent)]/40'
                              : 'border-[var(--cg-border)]'
                          }`}
                        >
                          <div className="aspect-square bg-[var(--cg-bg)] flex items-center justify-center overflow-hidden">
                            {vis.imageUrl ? (
                              <img src={vis.imageUrl} alt={vis.label} className="w-full h-full object-cover" />
                            ) : avObj ? (
                              <AvatarSvg config={avObj.config} name={vis.label} className="w-full h-full" />
                            ) : (
                              <ImageIcon className="w-7 h-7 text-[var(--cg-ink-muted)] opacity-45" />
                            )}
                          </div>
                          <div className="p-2 space-y-1.5">
                            <div className="text-xs font-medium text-[var(--cg-ink)] truncate">
                              {vis.label}
                            </div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] uppercase text-[var(--cg-ink-muted)]">
                                {vis.source}
                              </span>
                              <div className="flex items-center gap-1">
                                <AccessibleTooltip content="Definir como retrato principal" side="top">
                                  <button
                                    type="button"
                                    onClick={() => setPrimaryVisual(vis)}
                                    aria-label="Definir como retrato principal"
                                    className={`p-1 rounded ${
                                      vis.isPrimary
                                        ? 'text-amber-400'
                                        : 'text-[var(--cg-ink-muted)] hover:text-amber-300'
                                    }`}
                                  >
                                    <Star className="w-3.5 h-3.5" />
                                  </button>
                                </AccessibleTooltip>
                                <button
                                  type="button"
                                  onClick={() =>
                                    patchProfile({
                                      visualLinks: (profile.visualLinks || []).filter(
                                        (x) => x.id !== vis.id
                                      ),
                                    })
                                  }
                                  aria-label={`Desvincular ${vis.label}`}
                                  className="p-1 rounded text-[var(--cg-ink-muted)] hover:text-rose-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Collapsible Legacy Custom Topics */}
              <section className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setTopicsCollapsed((c) => !c)}
                  aria-expanded={!topicsCollapsed}
                  className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-semibold text-[var(--cg-ink)] hover:bg-white/[0.03]"
                >
                  <span className="inline-flex items-center gap-2">
                    {topicsCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-[var(--cg-ink-muted)]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[var(--cg-ink-muted)]" />
                    )}
                    <Palette className="w-3.5 h-3.5 text-[var(--cg-accent-text)]" />
                    <span>Tópicos Extras ({topics.length})</span>
                  </span>
                </button>

                {!topicsCollapsed && (
                  <div className="p-3 pt-1 border-t border-[var(--cg-border)] space-y-2.5">
                    {topics.map((topic) => (
                      <div
                        key={topic.id}
                        className="p-3 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={topic.title}
                            onChange={(e) =>
                              updateTopics(
                                topics.map((t) =>
                                  t.id === topic.id ? { ...t, title: e.target.value } : t
                                )
                              )
                            }
                            className="flex-1 bg-transparent text-xs font-semibold text-[var(--cg-ink)] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => updateTopics(topics.filter((t) => t.id !== topic.id))}
                            aria-label="Remover tópico"
                            className="text-[var(--cg-ink-muted)] hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={topic.content}
                          onChange={(e) =>
                            updateTopics(
                              topics.map((t) =>
                                t.id === topic.id ? { ...t, content: e.target.value } : t
                              )
                            )
                          }
                          placeholder="Notas livres..."
                          className="w-full px-2.5 py-1.5 text-xs rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addTopic}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-dashed border-[var(--cg-border)] text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Novo tópico</span>
                    </button>
                  </div>
                )}
              </section>

              {/* Collapsible Backlinks */}
              <section
                aria-label="Backlinks (Menções Recebidas)"
                className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden"
                style={{ borderLeftWidth: '3px', borderLeftColor: '#14B8A6' }}
              >
                <button
                  type="button"
                  onClick={() => setBacklinksCollapsed((c) => !c)}
                  aria-expanded={!backlinksCollapsed}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2 bg-white/[0.015] hover:bg-white/[0.03] transition-colors text-left"
                >
                  <span className="inline-flex items-center gap-2">
                    {backlinksCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-[var(--cg-ink-muted)]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[var(--cg-ink-muted)]" />
                    )}
                    <Link2 className="w-3.5 h-3.5 text-teal-400" />
                    <span className="text-xs font-semibold text-[var(--cg-ink)]">
                      Backlinks ({characterBacklinks.length})
                    </span>
                  </span>
                </button>

                {!backlinksCollapsed && (
                  <div className="px-4 py-3 border-t border-[var(--cg-border)]/60">
                    {characterBacklinks.length === 0 ? (
                      <p className="text-xs text-[var(--cg-ink-muted)]">
                        Nenhuma menção com [[{active.title || 'Personagem'}]].
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {characterBacklinks.map((match) => (
                          <button
                            key={`${match.noteId}_${match.matchKind}`}
                            type="button"
                            onClick={() => onSelectNote?.(match.noteId)}
                            className="group text-left p-2.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] hover:border-teal-500/60 transition-colors space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[var(--cg-ink)] group-hover:text-teal-300 truncate">
                                {match.noteTitle || 'Sem título'}
                              </span>
                              <ArrowUpRight className="w-3 h-3 text-[var(--cg-ink-muted)] group-hover:text-teal-300 shrink-0" />
                            </div>
                            <p className="text-[11px] text-[var(--cg-ink-muted)] line-clamp-2">
                              {match.snippet}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
