import { useEffect, useState } from 'react';
import type { CharacterChatModelId } from '../core/types/vault';

export type AiModelId = CharacterChatModelId;

export const DEFAULT_AI_MODEL: AiModelId = 'gemma-3-27b-it';
export const FALLBACK_AI_MODEL: AiModelId = 'gemini-2.5-flash';
export const LOCAL_GEMINI_KEY_STORAGE = 'odira_gemini_api_key';

export interface GenerateAiOptions {
  prompt: string;
  systemPrompt?: string;
  model?: AiModelId;
  expectJson?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  signal?: AbortSignal;
  /** Optional base64 image (without data: prefix) for vision/canvas calls (auto-routes to gemini-2.5-flash). */
  imageBase64?: string;
  imageMimeType?: string;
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

interface GeminiRestResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    message?: string;
    code?: number;
  };
}

let cachedAvailability: boolean | null = null;
let inFlightCheck: Promise<boolean> | null = null;

export function getLocalGeminiApiKey(): string {
  try {
    if (typeof window !== 'undefined') {
      const stored = window.localStorage.getItem(LOCAL_GEMINI_KEY_STORAGE)?.trim();
      if (stored) return stored;
    }
  } catch {
    // ignore storage errors
  }
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  return env?.VITE_GEMINI_API_KEY?.trim() || '';
}

export function setLocalGeminiApiKey(key: string): void {
  try {
    if (typeof window !== 'undefined') {
      const trimmed = key.trim();
      if (trimmed) {
        window.localStorage.setItem(LOCAL_GEMINI_KEY_STORAGE, trimmed);
      } else {
        window.localStorage.removeItem(LOCAL_GEMINI_KEY_STORAGE);
      }
      cachedAvailability = trimmed ? true : null;
      window.dispatchEvent(new CustomEvent('odira:ai-key-changed'));
    }
  } catch {
    // ignore
  }
}

export function hasLocalGeminiApiKey(): boolean {
  return Boolean(getLocalGeminiApiKey());
}

export async function fetchAiAvailability(force = false): Promise<boolean> {
  if (hasLocalGeminiApiKey()) {
    cachedAvailability = true;
    return true;
  }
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
    available: hasLocalGeminiApiKey() || (cachedAvailability ?? false),
    checked: hasLocalGeminiApiKey() || cachedAvailability !== null,
  }));

  useEffect(() => {
    let active = true;
    const refresh = (force = false) => {
      void fetchAiAvailability(force).then((available) => {
        if (active) setState({ available, checked: true });
      });
    };
    refresh(false);
    const onKeyChange = () => refresh(true);
    window.addEventListener('odira:ai-key-changed', onKeyChange);
    return () => {
      active = false;
      window.removeEventListener('odira:ai-key-changed', onKeyChange);
    };
  }, []);

  return state;
}

async function callGeminiDirect(
  apiKey: string,
  model: AiModelId,
  options: GenerateAiOptions
): Promise<{ text: string; status: number }> {
  const isGemma = model.startsWith('gemma-');
  const parts: Array<{ text?: string; inline_data?: { mime_type: string; data: string } }> = [];

  const fullPrompt =
    isGemma && options.systemPrompt
      ? `[INSTRUÇÕES DO SISTEMA]\n${options.systemPrompt}\n\n[SOLICITAÇÃO]\n${options.prompt}`
      : options.prompt;

  parts.push({ text: fullPrompt });

  if (options.imageBase64) {
    const cleanBase64 = options.imageBase64.replace(/^data:[^;]+;base64,/, '');
    parts.push({
      inline_data: {
        mime_type: options.imageMimeType || 'image/png',
        data: cleanBase64,
      },
    });
  }

  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: options.temperature ?? (options.expectJson ? 0.35 : 0.7),
      ...(options.maxOutputTokens ? { maxOutputTokens: options.maxOutputTokens } : {}),
      ...(!isGemma && options.expectJson ? { responseMimeType: 'application/json' } : {}),
    },
  };

  if (!isGemma && options.systemPrompt) {
    body.systemInstruction = { parts: [{ text: options.systemPrompt }] };
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: options.signal,
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => ({}))) as GeminiRestResponse;
  if (!res.ok) {
    const errMsg = data.error?.message || `Erro HTTP ${res.status} na API Gemini.`;
    const err = new Error(errMsg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  const text =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('')
      .trim() || '';

  return { text, status: res.status };
}

export async function generateAiText(options: GenerateAiOptions): Promise<GenerateAiResult> {
  const localKey = getLocalGeminiApiKey();
  const preferredModel: AiModelId = options.imageBase64
    ? FALLBACK_AI_MODEL
    : (options.model ?? DEFAULT_AI_MODEL);

  if (localKey) {
    try {
      const { text } = await callGeminiDirect(localKey, preferredModel, options);
      if (!text) throw new Error('O modelo não retornou conteúdo.');
      return { text, modelUsed: preferredModel, retriedFrom429: false };
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (preferredModel !== FALLBACK_AI_MODEL) {
        const { text } = await callGeminiDirect(localKey, FALLBACK_AI_MODEL, options);
        if (!text) throw new Error('O modelo fallback não retornou conteúdo.');
        return {
          text,
          modelUsed: FALLBACK_AI_MODEL,
          retriedFrom429: status === 429,
        };
      }
      throw err;
    }
  }

  const res = await fetch('/api/ai/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: options.signal,
    body: JSON.stringify({
      prompt: options.prompt,
      systemPrompt: options.systemPrompt,
      model: preferredModel,
      expectJson: Boolean(options.expectJson),
      temperature: options.temperature,
      maxOutputTokens: options.maxOutputTokens,
      imageBase64: options.imageBase64,
      imageMimeType: options.imageMimeType,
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
    modelUsed: data.modelUsed ?? preferredModel,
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
