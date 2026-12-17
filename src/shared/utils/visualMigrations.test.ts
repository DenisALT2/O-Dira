import { describe, expect, it } from 'vitest';
import type { VaultDatabase } from '../../core/types/vault';
import { migrateGalleryTreesToMoodBoards } from './visualMigrations';

function createMinimalVault(overrides: Partial<VaultDatabase> = {}): VaultDatabase {
  return {
    version: 2,
    activeUniverseId: 'u1',
    universes: [
      {
        id: 'u1',
        name: 'Universo Teste',
        tagline: '',
        genre: '',
        calendarName: 'Calendário',
        eras: [],
        description: '',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    notes: [],
    timelineEvents: [],
    maps: [],
    genealogyTrees: [],
    whiteboards: [],
    standaloneTasks: [],
    inboxItems: [],
    ...overrides,
  };
}

describe('migrateGalleryTreesToMoodBoards', () => {
  it('migrates gallery people and relations into a MoodBoard tree card and is idempotent', () => {
    const vault = createMinimalVault({
      galleryData: {
        u1: {
          folders: [],
          items: [],
          people: [
            {
              id: 'p1',
              name: 'Aeliana',
              epithet: 'Fundadora',
              house: 'Casa Sol',
              birthYear: '100',
              deathYear: '180',
              status: 'falecido',
              generation: 0,
              x: 0,
              y: 0,
              color: '#38bdf8',
              notes: '',
            },
            {
              id: 'p2',
              name: 'Kael',
              epithet: 'Herdeiro',
              house: '',
              birthYear: '125',
              deathYear: '',
              status: 'vivo',
              generation: 1,
              x: 0,
              y: 100,
              color: '#818cf8',
              notes: '',
            },
          ],
          relations: [{ id: 'r1', fromId: 'p1', toId: 'p2', kind: 'filiacao' }],
        },
      },
    });

    const migrated = migrateGalleryTreesToMoodBoards(vault);
    expect(migrated.migrations?.galleryTreesToMoodBoardV1).toBe(true);

    const boards = migrated.visualData?.u1?.moodboards ?? [];
    expect(boards).toHaveLength(1);
    expect(boards[0].name).toBe('MoodBoard Principal');
    expect(boards[0].cards).toHaveLength(1);

    const card = boards[0].cards[0];
    expect(card.kind).toBe('tree');
    expect(card.title).toBe('Árvore Genealógica');
    expect(card.width).toBe(440);
    expect(card.treeData?.migratedFrom).toBe('gallery_arvore');
    expect(card.treeData?.nodes).toHaveLength(2);
    expect(card.treeData?.nodes[0]).toMatchObject({
      id: 'p1',
      parentId: null,
      label: 'Aeliana',
      subtitle: 'Fundadora · 100–180',
      order: 0,
    });
    expect(card.treeData?.nodes[1]).toMatchObject({
      id: 'p2',
      parentId: 'p1',
      label: 'Kael',
      subtitle: 'Herdeiro · 125',
      order: 1,
    });

    // Idempotent second call
    const secondPass = migrateGalleryTreesToMoodBoards(migrated);
    expect(secondPass).toBe(migrated);
    expect(secondPass.visualData?.u1?.moodboards[0].cards).toHaveLength(1);
  });

  it('also migrates standalone genealogyTrees and marks flag even when empty', () => {
    const vault = createMinimalVault({
      genealogyTrees: [
        {
          id: 'gt1',
          universeId: 'u1',
          name: 'Casa Norte',
          description: '',
          members: [
            {
              id: 'm1',
              name: 'Lyra',
              epithet: '',
              house: 'Norte',
              birthYear: '',
              deathYear: '',
              status: 'vivo',
              generation: 0,
              x: 0,
              y: 0,
              color: '#34d399',
              notes: '',
            },
          ],
          relations: [],
        },
      ],
    });

    const migrated = migrateGalleryTreesToMoodBoards(vault);
    expect(migrated.migrations?.galleryTreesToMoodBoardV1).toBe(true);
    expect(migrated.visualData?.u1?.moodboards[0].cards[0].treeData?.nodes[0].label).toBe('Lyra');

    const emptyMigrated = migrateGalleryTreesToMoodBoards(createMinimalVault());
    expect(emptyMigrated.migrations?.galleryTreesToMoodBoardV1).toBe(true);
    expect(emptyMigrated.visualData?.u1).toBeUndefined();
  });
});
