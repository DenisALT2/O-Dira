/**
 * Token Budget & Model Cascade Fallback for Character Chat / Literary AI.
 *
 * - Keeps Character Chat prompts safely below the 15,000 TPM ceiling of `gemma-3-27b-it`
 *   by trimming lore and maintaining a 10–12 turn sliding window.
 * - Defines the cascade fallback chain:
 *   `gemma-3-27b-it` -> `gemini-3.1-flash-lite` -> `gemini-2.5-flash`
 *   with exponential backoff on HTTP 429.
 */

export const AI_MODEL_CASCADE = [
  'gemma-3-27b-it',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
] as const;

export type CascadeModelId = (typeof AI_MODEL_CASCADE)[number];

export const GEMMA_TPM_CEILING = 15_000;
export const DEFAULT_PROMPT_TOKEN_BUDGET = 10_500; // leaves generous headroom under 15k TPM
export const DEFAULT_MAX_CHAT_TURNS = 12;

export interface ChatTurn {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface TokenBudgetInput {
  systemPrompt: string;
  loreEntries: string[];
  turns: ChatTurn[];
  maxTokens?: number;
  maxTurns?: number;
}

export interface TokenBudgetResult {
  systemPrompt: string;
  loreEntries: string[];
  turns: ChatTurn[];
  estimatedTokens: number;
  trimmedLoreCount: number;
  trimmedTurnCount: number;
}

/**
 * Conservative token estimator (~3.6 chars/token for Portuguese/English mixed prose).
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 3.6);
}

/**
 * Applies a strict token budget to Character Chat prompts:
 * 1. Keeps the most recent `maxTurns` (default 12) turns.
 * 2. Trims oldest lore entries first, then oldest turns if still over budget.
 */
export function applyCharacterChatTokenBudget(input: TokenBudgetInput): TokenBudgetResult {
  const maxTokens = Math.min(input.maxTokens ?? DEFAULT_PROMPT_TOKEN_BUDGET, GEMMA_TPM_CEILING - 1_000);
  const maxTurns = Math.max(2, Math.min(12, input.maxTurns ?? DEFAULT_MAX_CHAT_TURNS));

  let turns = input.turns.slice(-maxTurns);
  let trimmedTurnCount = Math.max(0, input.turns.length - turns.length);

  let lore = [...input.loreEntries];
  let trimmedLoreCount = 0;

  const totalTokens = () => {
    let sum = estimateTokens(input.systemPrompt);
    for (const l of lore) sum += estimateTokens(l);
    for (const t of turns) sum += estimateTokens(t.content) + 4;
    return sum;
  };

  while (lore.length > 0 && totalTokens() > maxTokens) {
    lore.pop();
    trimmedLoreCount += 1;
  }

  while (turns.length > 2 && totalTokens() > maxTokens) {
    turns = turns.slice(1);
    trimmedTurnCount += 1;
  }

  return {
    systemPrompt: input.systemPrompt,
    loreEntries: lore,
    turns,
    estimatedTokens: totalTokens(),
    trimmedLoreCount,
    trimmedTurnCount,
  };
}

/**
 * Runs an AI call across `AI_MODEL_CASCADE` with exponential backoff on HTTP 429.
 */
export async function runWithModelCascade<T>(
  executor: (model: CascadeModelId) => Promise<T>,
  options?: { baseDelayMs?: number }
): Promise<{ model: CascadeModelId; result: T }> {
  const baseDelay = options?.baseDelayMs ?? 600;
  let lastError: unknown;

  for (let i = 0; i < AI_MODEL_CASCADE.length; i += 1) {
    const model = AI_MODEL_CASCADE[i];
    try {
      const result = await executor(model);
      return { model, result };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const is429 = /429|rate.?limit|quota/i.test(msg);
      if (is429 && i < AI_MODEL_CASCADE.length - 1) {
        await new Promise((r) => setTimeout(r, baseDelay * Math.pow(2, i)));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Todos os modelos da cascata falharam.');
}
