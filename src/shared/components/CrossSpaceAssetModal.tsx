import { useMemo, useState } from 'react';
import {
  BookOpen,
  FileText,
  Image as ImageIcon,
  Layers,
  Map as MapIcon,
  Music2,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { VaultDatabase } from '../../core/types/vault';
import { AccessibleTooltip } from '../ui';
import { playUiSound } from '../../services/uiSoundService';

export type CrossSpaceAssetCategory = 'visual' | 'audio' | 'text';

export interface CrossSpaceAssetPick {
  id: string;
  category: CrossSpaceAssetCategory;
  kind:
    | 'gallery'
    | 'avatar'
    | 'map'
    | 'track'
    | 'sfx'
    | 'album'
    | 'note'
    | 'bible';
  title: string;
  subtitle: string;
  universeId: string;
  universeName: string;
  imageUrl?: string;
  avatarSvg?: string;
  audioUrl?: string;
  blobId?: string;
  textContent?: string;
  raw?: unknown;
}

export interface CrossSpaceAssetModalProps {
  open: boolean;
  onClose: () => void;
  vault: VaultDatabase;
  activeUniverseId: string;
  defaultCategory?: CrossSpaceAssetCategory;
  allowedCategories?: CrossSpaceAssetCategory[];
  title?: string;
  onSelect: (asset: CrossSpaceAssetPick) => void;
}

export function CrossSpaceAssetModal({
  open,
  onClose,
  vault,
  activeUniverseId,
  defaultCategory = 'visual',
  allowedCategories = ['visual', 'audio', 'text'],
  title = 'Ativos entre espaços',
  onSelect,
}: CrossSpaceAssetModalProps) {
  const [category, setCategory] = useState<CrossSpaceAssetCategory>(defaultCategory);
  const [scope, setScope] = useState<'current' | 'all'>('current');
  const [query, setQuery] = useState('');

  const universeNameMap = useMemo(() => {
    const map = new Map<string, string>();
    vault.universes.forEach((u) => map.set(u.id, u.name));
    return map;
  }, [vault.universes]);

  const allAssets = useMemo<CrossSpaceAssetPick[]>(() => {
    const list: CrossSpaceAssetPick[] = [];
    const targetUniverseIds =
      scope === 'current'
        ? [activeUniverseId]
        : vault.universes.map((u) => u.id);
    const idSet = new Set(targetUniverseIds);

    // 1. Visual: Gallery items, Avatars, Maps
    for (const uId of targetUniverseIds) {
      const uName = universeNameMap.get(uId) || 'Espaço';
      const gal = vault.galleryData?.[uId];
      if (gal?.items) {
        for (const item of gal.items) {
          if (item.kind === 'image' || item.mimeType?.startsWith('image/')) {
            list.push({
              id: `gal:${item.id}`,
              category: 'visual',
              kind: 'gallery',
              title: item.name,
              subtitle: `Galeria · ${uName}`,
              universeId: uId,
              universeName: uName,
              imageUrl: item.thumbDataUrl,
              blobId: item.blobId,
              raw: item,
            });
          }
        }
      }

      // 2. Audio: Music tracks, albums, SFX
      const mus = vault.musicData?.[uId];
      if (mus) {
        for (const track of mus.tracks || []) {
          list.push({
            id: `trk:${track.id}`,
            category: 'audio',
            kind: 'track',
            title: track.title,
            subtitle: `Faixa · ${track.artist || 'O-DIRÃ'} · ${uName}`,
            universeId: uId,
            universeName: uName,
            audioUrl: track.externalUrl,
            blobId: track.blobId,
            raw: track,
          });
        }
        for (const sfx of mus.sfxItems || []) {
          list.push({
            id: `sfx:${sfx.id}`,
            category: 'audio',
            kind: 'sfx',
            title: sfx.name,
            subtitle: `SFX · ${uName}`,
            universeId: uId,
            universeName: uName,
            blobId: sfx.blobId,
            raw: sfx,
          });
        }
        for (const alb of mus.albums || []) {
          list.push({
            id: `alb:${alb.id}`,
            category: 'audio',
            kind: 'album',
            title: alb.title,
            subtitle: `Vinil · ${alb.artist || 'Álbum'} · ${uName}`,
            universeId: uId,
            universeName: uName,
            imageUrl: alb.coverUrl,
            raw: alb,
          });
        }
      }
    }

    // Avatars
    for (const av of vault.characterAvatars || []) {
      if (!idSet.has(av.universeId)) continue;
      const uName = universeNameMap.get(av.universeId) || 'Espaço';
      list.push({
        id: `av:${av.id}`,
        category: 'visual',
        kind: 'avatar',
        title: av.name,
        subtitle: `Avatar SVG · ${uName}`,
        universeId: av.universeId,
        universeName: uName,
        imageUrl: av.previewDataUrl,
        raw: av,
      });
    }

    // World Maps
    for (const mp of vault.maps || []) {
      if (!idSet.has(mp.universeId)) continue;
      const uName = universeNameMap.get(mp.universeId) || 'Espaço';
      list.push({
        id: `map:${mp.id}`,
        category: 'visual',
        kind: 'map',
        title: mp.name,
        subtitle: `Mapa · ${uName}`,
        universeId: mp.universeId,
        universeName: uName,
        imageUrl: mp.imageUrl,
        raw: mp,
      });
    }

    // Notes & Characters
    for (const note of vault.notes || []) {
      if (!idSet.has(note.universeId)) continue;
      const uName = universeNameMap.get(note.universeId) || 'Espaço';
      list.push({
        id: `note:${note.id}`,
        category: 'text',
        kind: 'note',
        title: note.title,
        subtitle: `${note.type === 'personagem' ? 'Personagem' : 'Documento'} · ${uName}`,
        universeId: note.universeId,
        universeName: uName,
        imageUrl: note.coverImage,
        textContent: note.summary || note.blocks.map((b) => b.content).join('\n').slice(0, 600),
        raw: note,
      });
    }

    // World Bible entries
    for (const entry of vault.worldBibleEntries || []) {
      if (!idSet.has(entry.universeId)) continue;
      const uName = universeNameMap.get(entry.universeId) || 'Espaço';
      list.push({
        id: `bible:${entry.id}`,
        category: 'text',
        kind: 'bible',
        title: entry.title,
        subtitle: `Bíblia (${entry.category}) · ${uName}`,
        universeId: entry.universeId,
        universeName: uName,
        textContent: entry.lore || entry.summary,
        raw: entry,
      });
    }

    return list;
  }, [vault, activeUniverseId, scope, universeNameMap]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allAssets.filter((item) => {
      if (item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q)
      );
    });
  }, [allAssets, category, query]);

  if (!open) return null;

  const allTabs: Array<{ id: CrossSpaceAssetCategory; label: string; icon: typeof ImageIcon }> = [
    { id: 'visual', label: 'Imagens / SVGs / Mapas', icon: ImageIcon },
    { id: 'audio', label: 'Áudios / SFX / Vinis', icon: Music2 },
    { id: 'text', label: 'Notas / Textos / Lore', icon: FileText },
  ];
  const tabs = allTabs.filter((t) => allowedCategories.includes(t.id));

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-3xl max-h-[82vh] flex flex-col rounded-2xl border border-[var(--border-subtle)] odira-surface-elevated odira-popover-enter shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Layers className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">{title}</h2>
          </div>

          <div className="flex items-center gap-2">
            {/* Scope Toggle */}
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-0.5 text-[11px]">
              <button
                type="button"
                aria-pressed={scope === 'current'}
                onClick={() => {
                  playUiSound('click');
                  setScope('current');
                }}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  scope === 'current'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Espaço Atual
              </button>
              <button
                type="button"
                aria-pressed={scope === 'all'}
                onClick={() => {
                  playUiSound('click');
                  setScope('all');
                }}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  scope === 'all'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Todos os Espaços
              </button>
            </div>

            <AccessibleTooltip content="Fechar seletor de ativos" side="left">
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar seletor de ativos"
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </AccessibleTooltip>
          </div>
        </div>

        {/* Tabs & Search */}
        <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-surface-elevated)]/40">
          <div className="flex items-center gap-1.5">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = category === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    playUiSound('click');
                    setCategory(t.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border border-[var(--accent-primary)]/40'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Filtrar ativos entre espaços"
              placeholder="Filtrar ativos..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-4 odira-scroll">
          {filtered.length === 0 ? (
            <div className="h-44 flex flex-col items-center justify-center text-center text-xs text-[var(--text-secondary)] gap-2">
              <Sparkles className="w-5 h-5 opacity-60" />
              <span>Nenhum ativo encontrado nesta aba.</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {filtered.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    playUiSound('success');
                    onSelect(asset);
                    onClose();
                  }}
                  className="group text-left p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/65 hover:bg-[var(--hover-tint)] hover:border-[var(--accent-primary)]/60 transition flex items-center gap-2.5 cursor-pointer"
                >
                  <div className="w-11 h-11 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] shrink-0 overflow-hidden flex items-center justify-center">
                    {asset.imageUrl ? (
                      <img
                        src={asset.imageUrl}
                        alt={asset.title}
                        className="w-full h-full object-cover"
                      />
                    ) : asset.kind === 'map' ? (
                      <MapIcon className="w-4 h-4 text-sky-400" />
                    ) : asset.kind === 'avatar' ? (
                      <User className="w-4 h-4 text-amber-400" />
                    ) : asset.category === 'audio' ? (
                      <Music2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <BookOpen className="w-4 h-4 text-violet-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[var(--cg-ink)] truncate group-hover:text-[var(--cg-accent)]">
                      {asset.title}
                    </div>
                    <div className="text-[10px] text-[var(--cg-ink-muted)] truncate">
                      {asset.subtitle}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
