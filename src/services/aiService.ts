import { useEffect, useState } from 'react';
import type { CharacterChatModelId } from '../types/vault';

export type AiModelId = CharacterChatModelId;

export const DEFAULT_AI_MODEL: AiModelId = 'gemma-3-27b-it';

export interface GenerateAiOptions {
  prompt: string;
  systemPrompt?: string;
  model?: AiModelId;
  expectJson?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  signal?: AbortSignal;
}

export interface GenerateAiResult {
  text: string;
  modelUsed: AiModelId;
  retriedFrom429: boolean;
}

interface HealthResponse {
  ok?: boolean;
  geminiConfigured?: boolean;
}

interface ServerGenerateResponse {
  text?: string;
  modelUsed?: AiModelId;
  retriedFrom429?: boolean;
  error?: string;
}

let cachedAvailability: boolean | null = null;
let inFlightCheck: Promise<boolean> | null = null;

export async function fetchAiAvailability(force = false): Promise<boolean> {
  if (cachedAvailability !== null && !force) {
    return cachedAvailability;
  }
  if (inFlightCheck && !force) {
    return inFlightCheck;
  }

  inFlightCheck = (async () => {
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (!res.ok) {
        cachedAvailability = false;
        return false;
      }
      const data = (await res.json()) as HealthResponse;
      cachedAvailability = Boolean(data.geminiConfigured);
      return cachedAvailability;
    } catch {
      cachedAvailability = false;
      return false;
    } finally {
      inFlightCheck = null;
    }
  })();

  return inFlightCheck;
}

export function useAiAvailability(): { available: boolean; checked: boolean } {
  const [state, setState] = useState<{ available: boolean; checked: boolean }>(() => ({
    available: cachedAvailability ?? false,
    checked: cachedAvailability !== null,
  }));

  useEffect(() => {
    let active = true;
    void fetchAiAvailability().then((available) => {
      if (active) setState({ available, checked: true });
    });
    return () => {
      active = false;
    };
  }, []);

  return state;
}

export async function generateAiText(options: GenerateAiOptions): Promise<GenerateAiResult> {
  const res = await fetch('/api/ai/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: options.signal,
    body: JSON.stringify({
      prompt: options.prompt,
      systemPrompt: options.systemPrompt,
      model: options.model ?? DEFAULT_AI_MODEL,
      expectJson: Boolean(options.expectJson),
      temperature: options.temperature,
      maxOutputTokens: options.maxOutputTokens,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as ServerGenerateResponse;
  if (!res.ok) {
    if (res.status === 503) {
      cachedAvailability = false;
    }
    throw new Error(data.error || `Falha ao consultar a IA (${res.status}).`);
  }

  const text = (data.text || '').trim();
  if (!text) {
    throw new Error('O modelo não retornou conteúdo.');
  }

  return {
    text,
    modelUsed: data.modelUsed ?? options.model ?? DEFAULT_AI_MODEL,
    retriedFrom429: Boolean(data.retriedFrom429),
  };
}

export async function generateAiJson<T>(
  options: Omit<GenerateAiOptions, 'expectJson'>,
  parser: (rawText: string) => T
): Promise<{ data: T; modelUsed: AiModelId; retriedFrom429: boolean }> {
  const res = await generateAiText({ ...options, expectJson: true });
  return {
    data: parser(res.text),
    modelUsed: res.modelUsed,
    retriedFrom429: res.retriedFrom429,
  };
}
