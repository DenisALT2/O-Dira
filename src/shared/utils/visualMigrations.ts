import type {
  GenealogyMember,
  GenealogyRelation,
  MoodBoard,
  MoodCard,
  MoodTreeNode,
  VaultDatabase,
  VisualWorkspaceData,
} from '../../core/types/vault';
import { generateId } from './vaultLogic';

function formatMemberSubtitle(member: GenealogyMember): string | undefined {
  const roleOrHouse = (member.epithet || member.house || '').trim();
  const birth = (member.birthYear || '').trim();
  const death = (member.deathYear || '').trim();
  const dates = birth && death ? `${birth}–${death}` : birth ? birth : death ? `?–${death}` : '';
  const combined = [roleOrHouse, dates].filter(Boolean).join(' · ');
  return combined || undefined;
}

function wouldCreateCycle(
  nodeId: string,
  candidateParentId: string,
  parentMap: Map<string, string>
): boolean {
  let cursor: string | undefined = candidateParentId;
  const visited = new Set<string>([nodeId]);
  while (cursor) {
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = parentMap.get(cursor);
  }
  return false;
}

function convertGenealogyToTreeNodes(
  members: GenealogyMember[],
  relations: GenealogyRelation[]
): MoodTreeNode[] {
  if (members.length === 0) return [];

  const uniqueMembers: GenealogyMember[] = [];
  const seenIds = new Set<string>();
  for (const m of members) {
    if (!m.id || seenIds.has(m.id)) continue;
    seenIds.add(m.id);
    uniqueMembers.push(m);
  }

  const parentMap = new Map<string, string>();
  for (const rel of relations) {
    const kind = rel.kind as string;
    const isParentChild = kind === 'filiacao' || kind === 'adocao' || kind === 'parent_child';
    if (!isParentChild) continue;
    if (!seenIds.has(rel.fromId) || !seenIds.has(rel.toId) || rel.fromId === rel.toId) continue;
    if (parentMap.has(rel.toId)) continue;
    if (!wouldCreateCycle(rel.toId, rel.fromId, parentMap)) {
      parentMap.set(rel.toId, rel.fromId);
    }
  }

  const sorted = [...uniqueMembers].sort((a, b) => {
    if (a.generation !== b.generation) return a.generation - b.generation;
    if (a.y !== b.y) return a.y - b.y;
    return a.x - b.x;
  });

  return sorted.map((m, idx) => ({
    id: m.id,
    parentId: parentMap.get(m.id) ?? null,
    label: (m.name || '').trim() || 'Sem nome',
    subtitle: formatMemberSubtitle(m),
    color: m.color || undefined,
    order: idx,
  }));
}

function createEmptyVisualWorkspace(board: MoodBoard): VisualWorkspaceData {
  return {
    activeTool: 'inicio',
    recentFiles: [],
    moodboards: [board],
    activeMoodboardId: board.id,
    paintProjects: [],
    activePaintProjectId: '',
    scenes3d: [],
    activeScene3dId: '',
  };
}

/**
 * Migrates legacy Gallery 'Árvore' (people + relations) and GenealogyTree records
 * into reusable `kind: 'tree'` MoodCards inside each universe's MoodBoard.
 * Idempotent via `vault.migrations.galleryTreesToMoodBoardV1`.
 */
export function migrateGalleryTreesToMoodBoards(vault: VaultDatabase): VaultDatabase {
  if (vault.migrations?.galleryTreesToMoodBoardV1) {
    return vault;
  }

  const now = new Date().toISOString();
  const nextVisualData: Record<string, VisualWorkspaceData> = {
    ...(vault.visualData ?? {}),
  };

  for (const space of vault.universes) {
    const spaceId = space.id;
    const gallery = vault.galleryData?.[spaceId];
    const spaceTrees = (vault.genealogyTrees ?? []).filter((t) => t.universeId === spaceId);

    const combinedMembers: GenealogyMember[] = [
      ...(gallery?.people ?? []),
      ...spaceTrees.flatMap((t) => t.members ?? []),
    ];
    const combinedRelations: GenealogyRelation[] = [
      ...(gallery?.relations ?? []),
      ...spaceTrees.flatMap((t) => t.relations ?? []),
    ];

    const nodes = convertGenealogyToTreeNodes(combinedMembers, combinedRelations);
    if (nodes.length === 0) continue;

    const existingVisual = nextVisualData[spaceId];
    const existingBoards = existingVisual?.moodboards ?? [];

    const alreadyMigrated = existingBoards.some((b) =>
      b.cards.some((c) => c.kind === 'tree' && c.treeData?.migratedFrom === 'gallery_arvore')
    );
    if (alreadyMigrated) continue;

    let targetBoard: MoodBoard;
    let updatedBoards: MoodBoard[];

    if (existingBoards.length === 0) {
      targetBoard = {
        id: generateId('mb'),
        name: 'MoodBoard Principal',
        cards: [],
        connectors: [],
        strokes: [],
        frames: [],
        updatedAt: now,
      };
      updatedBoards = [targetBoard];
    } else {
      targetBoard =
        existingBoards.find((b) => b.id === existingVisual?.activeMoodboardId) ?? existingBoards[0];
      updatedBoards = existingBoards;
    }

    const treeCard: MoodCard = {
      id: generateId('mc'),
      kind: 'tree',
      x: 80,
      y: 80,
      width: 440,
      title: 'Árvore Genealógica',
      content: '',
      color: '#1A202C',
      treeData: {
        nodes,
        migratedFrom: 'gallery_arvore',
      },
      order: targetBoard.cards.length,
    };

    const nextBoard: MoodBoard = {
      ...targetBoard,
      cards: [...targetBoard.cards, treeCard],
      updatedAt: now,
    };

    if (!existingVisual) {
      nextVisualData[spaceId] = createEmptyVisualWorkspace(nextBoard);
    } else {
      nextVisualData[spaceId] = {
        ...existingVisual,
        moodboards: updatedBoards.map((b) => (b.id === nextBoard.id ? nextBoard : b)),
        activeMoodboardId: existingVisual.activeMoodboardId || nextBoard.id,
      };
    }
  }

  return {
    ...vault,
    visualData: nextVisualData,
    migrations: {
      ...vault.migrations,
      galleryTreesToMoodBoardV1: true,
    },
  };
}
