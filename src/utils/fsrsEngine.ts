/**
 * Pure TypeScript FSRS (Free Spaced Repetition Scheduler — DSR model:
 * Difficulty, Stability, Retrievability) with configurable target retention,
 * plus optional legacy SM-2 scheduler for Pontual Flashcards.
 */

export type FsrsRating = 1 | 2 | 3 | 4; // 1: Again, 2: Hard, 3: Good, 4: Easy

export interface FsrsCardState {
  difficulty: number; // 1..10
  stability: number; // days
  reps: number;
  lapses: number;
  lastReviewAt: number; // epoch ms
  dueAt: number; // epoch ms
}

export interface FsrsScheduleResult {
  nextState: FsrsCardState;
  intervalDays: number;
  retrievability: number;
}

const MS_PER_DAY = 86_400_000;
const FSRS_FACTOR = 19 / 81;
const FSRS_DECAY = -0.5;

// Default FSRS-4.5 initial stability weights (days) for Again / Hard / Good / Easy
const INITIAL_STABILITY: Record<FsrsRating, number> = {
  1: 0.4,
  2: 1.2,
  3: 3.1,
  4: 7.5,
};

export function createNewFsrsCard(nowMs = Date.now()): FsrsCardState {
  return {
    difficulty: 5.0,
    stability: 0,
    reps: 0,
    lapses: 0,
    lastReviewAt: nowMs,
    dueAt: nowMs,
  };
}

/**
 * Computes Retrievability R(t, S) = (1 + FACTOR * t / S)^DECAY
 */
export function computeFsrsRetrievability(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  if (elapsedDays <= 0) return 1;
  return Math.pow(1 + (FSRS_FACTOR * elapsedDays) / stability, FSRS_DECAY);
}

/**
 * Computes next interval in days for a target retention (e.g. 0.90).
 */
export function computeFsrsIntervalDays(stability: number, targetRetention = 0.9): number {
  const r = Math.max(0.7, Math.min(0.98, targetRetention));
  const raw = (stability / FSRS_FACTOR) * (Math.pow(r, 1 / FSRS_DECAY) - 1);
  return Math.max(1, Math.round(raw));
}

export function reviewFsrsCard(
  card: FsrsCardState,
  rating: FsrsRating,
  options?: { nowMs?: number; targetRetention?: number }
): FsrsScheduleResult {
  const nowMs = options?.nowMs ?? Date.now();
  const targetRetention = options?.targetRetention ?? 0.9;

  if (card.reps === 0 || card.stability <= 0) {
    const s = INITIAL_STABILITY[rating];
    const d = Math.max(1, Math.min(10, 5.5 - (rating - 3) * 1.1));
    const intervalDays = rating === 1 ? 1 : computeFsrsIntervalDays(s, targetRetention);
    return {
      nextState: {
        difficulty: Number(d.toFixed(3)),
        stability: Number(s.toFixed(3)),
        reps: 1,
        lapses: rating === 1 ? card.lapses + 1 : card.lapses,
        lastReviewAt: nowMs,
        dueAt: nowMs + intervalDays * MS_PER_DAY,
      },
      intervalDays,
      retrievability: 1,
    };
  }

  const elapsedDays = Math.max(0, (nowMs - card.lastReviewAt) / MS_PER_DAY);
  const retrievability = computeFsrsRetrievability(elapsedDays, card.stability);

  // Update Difficulty D in [1, 10]
  const deltaD = -(rating - 3) * 0.7;
  const nextD = Math.max(1, Math.min(10, card.difficulty + deltaD));

  // Update Stability S
  let nextS: number;
  let nextLapses = card.lapses;
  if (rating === 1) {
    // Lapse: stability drops but retains partial memory trace
    nextS = Math.max(0.5, card.stability * 0.35);
    nextLapses += 1;
  } else {
    const hardPenalty = rating === 2 ? 0.8 : 1.0;
    const easyBonus = rating === 4 ? 1.3 : 1.0;
    const growth =
      1 +
      Math.exp(0.9) *
        (11 - nextD) *
        Math.pow(card.stability, -0.15) *
        (Math.exp((1 - retrievability) * 0.9) - 1) *
        hardPenalty *
        easyBonus;
    nextS = Math.max(card.stability + 0.5, card.stability * growth);
  }

  const intervalDays = rating === 1 ? 1 : computeFsrsIntervalDays(nextS, targetRetention);
  return {
    nextState: {
      difficulty: Number(nextD.toFixed(3)),
      stability: Number(nextS.toFixed(3)),
      reps: card.reps + 1,
      lapses: nextLapses,
      lastReviewAt: nowMs,
      dueAt: nowMs + intervalDays * MS_PER_DAY,
    },
    intervalDays,
    retrievability: Number(retrievability.toFixed(4)),
  };
}

/* ============================================================================
 * OPTIONAL LEGACY SM-2 SCHEDULER
 * ============================================================================ */

export interface Sm2CardState {
  easeFactor: number;
  intervalDays: number;
  reps: number;
}

export function reviewSm2Card(card: Sm2CardState, quality: 0 | 1 | 2 | 3 | 4 | 5): Sm2CardState {
  if (quality < 3) {
    return {
      easeFactor: Math.max(1.3, card.easeFactor - 0.2),
      intervalDays: 1,
      reps: 0,
    };
  }
  const nextReps = card.reps + 1;
  const nextInterval =
    nextReps === 1 ? 1 : nextReps === 2 ? 6 : Math.round(card.intervalDays * card.easeFactor);
  const nextEf = Math.max(
    1.3,
    card.easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
  );
  return {
    easeFactor: Number(nextEf.toFixed(3)),
    intervalDays: nextInterval,
    reps: nextReps,
  };
}
