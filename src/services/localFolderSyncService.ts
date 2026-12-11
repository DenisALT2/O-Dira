import type {
  GalleryMediaItem,
  SfxAudioItem,
  VaultDatabase,
  VaultNote,
} from '../types/vault';
import { getBlob, saveBlob } from '../store/blobDb';
import { generateId } from '../utils/vaultLogic';

export interface LocalMirrorSyncReport {
  exportedMd: number;
  importedMd: number;
  exportedVisual: number;
  importedVisual: number;
  exportedAudio: number;
  importedAudio: number;
  exportedRpg: number;
  importedRpg: number;
  syncedAt: string;
  updatedVault: VaultDatabase;
}

type IterableDirectoryHandle = FileSystemDirectoryHandle & {
  values?: () => AsyncIterable<FileSystemHandle>;
};

function sanitizeFileName(name: string, fallback: string): string {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 _.-]/g, '')
    .trim()
    .replace(/\s+/g, '_');
  return cleaned.slice(0, 72) || fallback;
}

/**
 * Serializes a VaultNote to Obsidian-compatible Markdown with YAML frontmatter.
 */
export function noteToObsidianMarkdown(note: VaultNote): string {
  const tags = Array.isArray(note.supertags) ? note.supertags : [];
  const yamlTags = tags.length > 0 ? `[${tags.map((t: string) => JSON.stringify(t)).join(', ')}]` : '[]';
  const bodyText =
    note.blocks?.map((b) => b.content).filter(Boolean).join('\n\n') || note.summary || '';
  const lines = [
    '---',
    `odira_id: ${JSON.stringify(note.id)}`,
    `title: ${JSON.stringify(note.title || 'Sem título')}`,
    `universe_id: ${JSON.stringify(note.universeId)}`,
    `tags: ${yamlTags}`,
    `updated_at: ${JSON.stringify(note.updatedAt || new Date().toISOString())}`,
    '---',
    '',
    bodyText,
  ];
  return lines.join('\n');
}

/**
 * Parses an Obsidian/Markdown file with optional YAML frontmatter into partial VaultNote fields.
 */
export function parseObsidianMarkdown(
  rawText: string,
  fileName: string
): {
  id?: string;
  title: string;
  tags: string[];
  updatedAt?: string;
  content: string;
} {
  const defaultTitle = fileName.replace(/\.md$/i, '').replace(/_/g, ' ').trim() || 'Nota Importada';
  const trimmed = rawText.replace(/^\uFEFF/, '');
  if (!trimmed.startsWith('---\n') && !trimmed.startsWith('---\r\n')) {
    return { title: defaultTitle, tags: [], content: trimmed };
  }

  const endIdx = trimmed.indexOf('\n---', 3);
  if (endIdx < 0) {
    return { title: defaultTitle, tags: [], content: trimmed };
  }

  const frontmatter = trimmed.slice(4, endIdx);
  const body = trimmed.slice(endIdx + 4).replace(/^\r?\n/, '');
  let id: string | undefined;
  let title = defaultTitle;
  let updatedAt: string | undefined;
  let tags: string[] = [];

  for (const line of frontmatter.split(/\r?\n/)) {
    const sep = line.indexOf(':');
    if (sep < 0) continue;
    const key = line.slice(0, sep).trim();
    const rawVal = line.slice(sep + 1).trim();
    const unquoted = rawVal.replace(/^["']|["']$/g, '');
    if (key === 'odira_id' && unquoted) id = unquoted;
    if (key === 'title' && unquoted) title = unquoted;
    if (key === 'updated_at' && unquoted) updatedAt = unquoted;
    if (key === 'tags') {
      if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
        try {
          const parsed = JSON.parse(rawVal) as unknown;
          if (Array.isArray(parsed)) {
            tags = parsed.filter((x): x is string => typeof x === 'string');
          }
        } catch {
          tags = rawVal
            .slice(1, -1)
            .split(',')
            .map((s) => s.trim().replace(/^["']|["']$/g, ''))
            .filter(Boolean);
        }
      }
    }
  }

  return { id, title, tags, updatedAt, content: body };
}

async function listSubdirFiles(dir: FileSystemDirectoryHandle): Promise<FileSystemFileHandle[]> {
  const files: FileSystemFileHandle[] = [];
  const iterDir = dir as IterableDirectoryHandle;
  if (typeof iterDir.values !== 'function') return files;
  try {
    for await (const entry of iterDir.values()) {
      if (entry.kind === 'file') {
        files.push(entry as FileSystemFileHandle);
      }
    }
  } catch {
    // ignore permission or browser iteration error
  }
  return files;
}

async function writeTextFile(
  dir: FileSystemDirectoryHandle,
  fileName: string,
  content: string
): Promise<boolean> {
  try {
    const fh = await dir.getFileHandle(fileName, { create: true });
    const writable = await fh.createWritable();
    await writable.write(content);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

async function writeBlobFile(
  dir: FileSystemDirectoryHandle,
  fileName: string,
  blob: Blob
): Promise<boolean> {
  try {
    const fh = await dir.getFileHandle(fileName, { create: true });
    const writable = await fh.createWritable();
    await writable.write(blob);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

/**
 * Bidirectional mirror sync between the O-DIRÃ Vault and organized local PC folders:
 *   /Literario/*.md  (Obsidian-compatible Markdown notes)
 *   /Visual/*.png    (Gallery images)
 *   /Musico/*.wav    (Audio & SFX assets)
 *   /RPG/*.json      (RPG / Story JSON data)
 */
export async function syncVaultBidirectionalWithLocalFolder(
  rootHandle: FileSystemDirectoryHandle,
  vault: VaultDatabase,
  activeUniverseId: string
): Promise<LocalMirrorSyncReport> {
  const now = new Date().toISOString();
  let exportedMd = 0;
  let importedMd = 0;
  let exportedVisual = 0;
  let importedVisual = 0;
  let exportedAudio = 0;
  let importedAudio = 0;
  let exportedRpg = 0;
  let importedRpg = 0;

  const litDir = await rootHandle.getDirectoryHandle('Literario', { create: true });
  const visDir = await rootHandle.getDirectoryHandle('Visual', { create: true });
  const musDir = await rootHandle.getDirectoryHandle('Musico', { create: true });
  const rpgDir = await rootHandle.getDirectoryHandle('RPG', { create: true });

  // 1. /Literario/*.md — Export active universe notes, then import new/updated .md files
  const nextNotes = [...vault.notes];
  const noteById = new Map(nextNotes.map((n) => [n.id, n]));
  const activeNotes = nextNotes.filter((n) => n.universeId === activeUniverseId);

  for (const note of activeNotes) {
    const fileName = `${sanitizeFileName(note.title || note.id, note.id)}.md`;
    const ok = await writeTextFile(litDir, fileName, noteToObsidianMarkdown(note));
    if (ok) exportedMd++;
  }

  const mdFiles = await listSubdirFiles(litDir);
  for (const fh of mdFiles) {
    if (!fh.name.toLowerCase().endsWith('.md')) continue;
    try {
      const file = await fh.getFile();
      const text = await file.text();
      const parsed = parseObsidianMarkdown(text, fh.name);
      const existing = parsed.id ? noteById.get(parsed.id) : undefined;
      if (existing) {
        const diskMs = file.lastModified;
        const noteMs = Date.parse(existing.updatedAt || '') || 0;
        const existingText =
          existing.blocks?.map((b) => b.content).filter(Boolean).join('\n\n') || '';
        if (diskMs > noteMs + 2000 && parsed.content !== existingText) {
          const idx = nextNotes.findIndex((n) => n.id === existing.id);
          if (idx >= 0) {
            nextNotes[idx] = {
              ...existing,
              title: parsed.title || existing.title,
              blocks: [
                { id: generateId('blk'), type: 'paragraph', content: parsed.content, indent: 0 },
              ],
              supertags: parsed.tags.length > 0 ? parsed.tags : existing.supertags,
              updatedAt: new Date(diskMs).toISOString(),
            };
            importedMd++;
          }
        }
      } else {
        const newNote: VaultNote = {
          id: parsed.id || generateId('note'),
          universeId: activeUniverseId,
          title: parsed.title,
          aliases: [],
          type: 'historia',
          supertags: parsed.tags,
          summary: parsed.content.slice(0, 140),
          editorMode: 'documento',
          blocks: [
            { id: generateId('blk'), type: 'paragraph', content: parsed.content, indent: 0 },
          ],
          properties: { status: 'rascunho', custom: {} },
          snapshots: [],
          createdAt: now,
          updatedAt: parsed.updatedAt || now,
        };
        nextNotes.unshift(newNote);
        noteById.set(newNote.id, newNote);
        importedMd++;
      }
    } catch {
      // skip unreadable file
    }
  }

  // 2. /Visual/*.png — Export gallery images & import new .png files
  const activeGallery = vault.galleryData?.[activeUniverseId];
  const nextGalleryItems: GalleryMediaItem[] = activeGallery ? [...activeGallery.items] : [];
  const existingVisualNames = new Set(
    nextGalleryItems.map((it) => `${sanitizeFileName(it.name, it.id)}.png`.toLowerCase())
  );

  for (const item of nextGalleryItems) {
    if (item.kind !== 'image' || !item.blobId) continue;
    try {
      const blob = await getBlob(item.blobId);
      if (blob) {
        const fileName = `${sanitizeFileName(item.name, item.id)}.png`;
        if (await writeBlobFile(visDir, fileName, blob)) exportedVisual++;
      }
    } catch {
      // skip missing blob
    }
  }

  const visFiles = await listSubdirFiles(visDir);
  for (const fh of visFiles) {
    if (!fh.name.toLowerCase().endsWith('.png')) continue;
    if (existingVisualNames.has(fh.name.toLowerCase())) continue;
    try {
      const file = await fh.getFile();
      const blobId = `local_vis_${generateId('img')}`;
      await saveBlob(blobId, file, { name: fh.name, type: file.type || 'image/png' });
      const baseName = fh.name.replace(/\.png$/i, '');
      nextGalleryItems.unshift({
        id: generateId('gal'),
        folderId: null,
        name: baseName,
        relativePath: `Visual/${fh.name}`,
        kind: 'image',
        blobId,
        mimeType: file.type || 'image/png',
        size: file.size,
        tags: ['pasta-local'],
        personIds: [],
        favorite: false,
        addedAt: now,
      });
      existingVisualNames.add(fh.name.toLowerCase());
      importedVisual++;
    } catch {
      // skip
    }
  }

  // 3. /Musico/*.wav — Export music/SFX blobs & import new .wav files
  const activeMusic = vault.musicData?.[activeUniverseId];
  const nextSfxItems: SfxAudioItem[] = activeMusic ? [...activeMusic.sfxItems] : [];
  const existingAudioNames = new Set(
    [
      ...(activeMusic?.tracks || []).map((t) => `${sanitizeFileName(t.title, t.id)}.wav`.toLowerCase()),
      ...nextSfxItems.map((s) => `${sanitizeFileName(s.name, s.id)}.wav`.toLowerCase()),
    ]
  );

  for (const sfx of nextSfxItems) {
    if (!sfx.blobId) continue;
    try {
      const blob = await getBlob(sfx.blobId);
      if (blob) {
        const fileName = `${sanitizeFileName(sfx.name, sfx.id)}.wav`;
        if (await writeBlobFile(musDir, fileName, blob)) exportedAudio++;
      }
    } catch {
      // skip
    }
  }

  const musFiles = await listSubdirFiles(musDir);
  for (const fh of musFiles) {
    if (!fh.name.toLowerCase().endsWith('.wav')) continue;
    if (existingAudioNames.has(fh.name.toLowerCase())) continue;
    try {
      const file = await fh.getFile();
      const blobId = `local_sfx_${generateId('wav')}`;
      await saveBlob(blobId, file, { name: fh.name, type: file.type || 'audio/wav' });
      nextSfxItems.unshift({
        id: generateId('sfx'),
        folderId: null,
        name: fh.name.replace(/\.wav$/i, ''),
        category: 'Pasta Local',
        iconId: 'spark',
        color: '#818cf8',
        source: 'upload',
        blobId,
        duration: 0,
        createdAt: now,
      });
      existingAudioNames.add(fh.name.toLowerCase());
      importedAudio++;
    } catch {
      // skip
    }
  }

  // 4. /RPG/*.json — Export local RPG & Story snapshots from localStorage
  try {
    const rpgRaw = localStorage.getItem(`odira_rpg_state_${activeUniverseId}`);
    if (rpgRaw) {
      if (await writeTextFile(rpgDir, `rpg-${sanitizeFileName(activeUniverseId, 'mesa')}.json`, rpgRaw)) {
        exportedRpg++;
      }
    }
    const storyRaw = localStorage.getItem(`odira_story_engine_${activeUniverseId}`);
    if (storyRaw) {
      if (await writeTextFile(rpgDir, `story-${sanitizeFileName(activeUniverseId, 'arg')}.odira-story.json`, storyRaw)) {
        exportedRpg++;
      }
    }
  } catch {
    // ignore storage access issues
  }

  const rpgFiles = await listSubdirFiles(rpgDir);
  for (const fh of rpgFiles) {
    if (!fh.name.toLowerCase().endsWith('.json')) continue;
    try {
      const file = await fh.getFile();
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (fh.name.endsWith('.odira-story.json') && Array.isArray(parsed.nodes)) {
        localStorage.setItem(`odira_story_engine_${activeUniverseId}`, text);
        importedRpg++;
      }
    } catch {
      // ignore invalid json
    }
  }

  const updatedVault: VaultDatabase = {
    ...vault,
    notes: nextNotes,
    galleryData: activeGallery
      ? {
          ...vault.galleryData,
          [activeUniverseId]: {
            ...activeGallery,
            items: nextGalleryItems,
          },
        }
      : vault.galleryData,
    musicData: activeMusic
      ? {
          ...vault.musicData,
          [activeUniverseId]: {
            ...activeMusic,
            sfxItems: nextSfxItems,
          },
        }
      : vault.musicData,
  };

  return {
    exportedMd,
    importedMd,
    exportedVisual,
    importedVisual,
    exportedAudio,
    importedAudio,
    exportedRpg,
    importedRpg,
    syncedAt: now,
    updatedVault,
  };
}
