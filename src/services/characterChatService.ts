import type {
  CharacterChatMessage,
  CharacterChatModelId,
  VaultNote,
  WorldBibleEntry,
  WorldLocation,
} from '../core/types/vault';
import {
  buildRoleplayApiPayload,
  compileCharacterSystemPrompt,
} from '../shared/utils/characterChatLogic';

export interface SendCharacterChatTurnParams {
  character: VaultNote;
  allNotes: VaultNote[];
  locations?: WorldLocation[];
  bibleEntries?: WorldBibleEntry[];
  scenario: string;
  model: CharacterChatModelId;
  history: CharacterChatMessage[];
  latestUserMessage?: string;
}

export interface SendCharacterChatTurnResult {
  replyText: string;
  modelUsed: CharacterChatModelId;
  retriedFrom429: boolean;
}

interface ServerCharacterChatResponse {
  replyText?: string;
  modelUsed?: CharacterChatModelId;
  retriedFrom429?: boolean;
  error?: string;
}

export async function sendCharacterChatTurn(
  params: SendCharacterChatTurnParams
): Promise<SendCharacterChatTurnResult> {
  const systemPrompt = compileCharacterSystemPrompt(params.character, {
    allNotes: params.allNotes,
    locations: params.locations,
    bibleEntries: params.bibleEntries,
    scenario: params.scenario,
  });

  const payload = buildRoleplayApiPayload(
    params.model,
    systemPrompt,
    params.history,
    params.latestUserMessage
  );

  const fallbackModel: CharacterChatModelId =
    params.model === 'gemma-3-27b-it' ? 'gemini-2.5-flash' : 'gemma-3-27b-it';
  const fallbackPayload = buildRoleplayApiPayload(
    fallbackModel,
    systemPrompt,
    params.history,
    params.latestUserMessage
  );

  const res = await fetch('/api/character-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: params.model,
      payload,
      fallbackPayload,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as ServerCharacterChatResponse;
  if (!res.ok) {
    throw new Error(data.error || `Falha ao gerar resposta da personagem (${res.status}).`);
  }

  const replyText = (data.replyText || '').trim();
  if (!replyText) {
    throw new Error('A personagem não gerou resposta nesta cena. Tente reformular a fala.');
  }

  return {
    replyText,
    modelUsed: data.modelUsed || params.model,
    retriedFrom429: Boolean(data.retriedFrom429),
  };
}
