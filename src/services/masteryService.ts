import type { VaultDatabase } from '../types/vault';

export interface MasteryUnlock {
  id: string;
  minLevel: number;
  kind: 'avatar_border' | 'theme' | 'tcg_pack';
  label: string;
  unlocked: boolean;
}

export interface MasterySnapshot {
  totalXp: number;
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
  creativeFragments: number;
  breakdown: {
    wordsWritten: number;
    visualAssets: number;
    musicAssets: number;
    rpgCampaigns: number;
    tasksCompleted: number;
    casualWins: number;
  };
  unlocks: MasteryUnlock[];
}

const MASTERY_UNLOCK_CATALOG: Array<Omit<MasteryUnlock, 'unlocked'>> = [
  { id: 'border_aurora', minLevel: 2, kind: 'avatar_border', label: 'Borda SVG Aurora Boreal' },
  { id: 'pack_iniciante', minLevel: 3, kind: 'tcg_pack', label: 'Pacote Arkanyamon: Ecos' },
  { id: 'theme_obsidiana', minLevel: 4, kind: 'theme', label: 'Tema Exclusivo: Obsidiana Dourada' },
  { id: 'border_runas', minLevel: 5, kind: 'avatar_border', label: 'Borda SVG Runas Arcanas' },
  { id: 'pack_lendario', minLevel: 7, kind: 'tcg_pack', label: 'Pacote Arkanyamon: Relíquias' },
  { id: 'theme_cyber_ink', minLevel: 9, kind: 'theme', label: 'Tema Exclusivo: Tinta Estelar' },
];

/**
 * Computes organic creator Mastery XP, Level, Creative Fragments, and Unlocks
 * across all O-DIRÃ modules (zero Firestore writes — 100% local deterministic computation).
 */
export function computeVaultMastery(vault: VaultDatabase): MasterySnapshot {
  let wordsWritten = 0;
  for (const n of vault.notes || []) {
    for (const b of n.blocks || []) {
      const w = (b.content || '').trim().split(/\s+/).filter(Boolean).length;
      wordsWritten += w;
    }
  }

  let visualAssets = 0;
  for (const g of Object.values(vault.galleryData || {})) {
    visualAssets += g?.items?.length || 0;
  }
  for (const v of Object.values(vault.visualData || {})) {
    visualAssets += (v?.moodboards?.length || 0) + (v?.scenes3d?.length || 0);
  }

  let musicAssets = 0;
  for (const m of Object.values(vault.musicData || {})) {
    musicAssets += (m?.tracks?.length || 0) + (m?.sfxItems?.length || 0);
  }

  let rpgCampaigns = 0;
  for (const r of Object.values(vault.rpgData || {})) {
    rpgCampaigns += r?.campaigns?.length || 0;
  }

  let tasksCompleted = 0;
  for (const t of vault.standaloneTasks || []) {
    if (t.checked) tasksCompleted++;
  }

  let casualWins = 0;
  for (const c of Object.values(vault.casualData || {})) {
    casualWins += Object.values(c?.highScores || {}).filter((s) => typeof s === 'number' && s > 0).length;
  }

  const totalXp =
    Math.floor(wordsWritten / 15) +
    visualAssets * 25 +
    musicAssets * 30 +
    rpgCampaigns * 60 +
    tasksCompleted * 15 +
    casualWins * 40;

  const xpPerLevel = 250;
  const level = Math.max(1, Math.floor(totalXp / xpPerLevel) + 1);
  const currentLevelXp = totalXp % xpPerLevel;
  const progressPct = Math.min(100, Math.round((currentLevelXp / xpPerLevel) * 100));
  const creativeFragments = Math.floor(totalXp / 10);

  const unlocks: MasteryUnlock[] = MASTERY_UNLOCK_CATALOG.map((u) => ({
    ...u,
    unlocked: level >= u.minLevel,
  }));

  return {
    totalXp,
    level,
    currentLevelXp,
    nextLevelXp: xpPerLevel,
    progressPct,
    creativeFragments,
    breakdown: {
      wordsWritten,
      visualAssets,
      musicAssets,
      rpgCampaigns,
      tasksCompleted,
      casualWins,
    },
    unlocks,
  };
}
