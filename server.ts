import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

type AllowedRoleplayModel = 'gemma-3-27b-it' | 'gemini-2.5-flash';

interface SanitizedTurn {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

interface SanitizedPayload {
  systemInstruction?: string;
  contents: SanitizedTurn[];
  temperature: number;
  maxOutputTokens: number;
}

const ALLOWED_MODELS = new Set<AllowedRoleplayModel>(['gemma-3-27b-it', 'gemini-2.5-flash']);
const MAX_TURNS = 32;
const MAX_TEXT_LEN = 16000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizePayload(raw: unknown): SanitizedPayload | null {
  if (!isRecord(raw) || !Array.isArray(raw.contents) || raw.contents.length === 0) {
    return null;
  }

  const contents: SanitizedTurn[] = [];
  for (const item of raw.contents.slice(-MAX_TURNS)) {
    if (!isRecord(item)) continue;
    const role = item.role === 'model' ? 'model' : item.role === 'user' ? 'user' : null;
    if (!role || !Array.isArray(item.parts)) continue;
    const text = item.parts
      .map((p) => (isRecord(p) && typeof p.text === 'string' ? p.text : ''))
      .join('')
      .trim()
      .slice(0, MAX_TEXT_LEN);
    if (!text) continue;
    contents.push({ role, parts: [{ text }] });
  }

  if (contents.length === 0) {
    return null;
  }

  let systemInstruction: string | undefined;
  if (isRecord(raw.systemInstruction) && Array.isArray(raw.systemInstruction.parts)) {
    const sysText = raw.systemInstruction.parts
      .map((p) => (isRecord(p) && typeof p.text === 'string' ? p.text : ''))
      .join('\n')
      .trim()
      .slice(0, MAX_TEXT_LEN);
    if (sysText) systemInstruction = sysText;
  }

  let temperature = 0.85;
  let maxOutputTokens = 700;
  if (isRecord(raw.generationConfig)) {
    if (typeof raw.generationConfig.temperature === 'number' && Number.isFinite(raw.generationConfig.temperature)) {
      temperature = Math.min(1.5, Math.max(0, raw.generationConfig.temperature));
    }
    if (
      typeof raw.generationConfig.maxOutputTokens === 'number' &&
      Number.isFinite(raw.generationConfig.maxOutputTokens)
    ) {
      maxOutputTokens = Math.min(2048, Math.max(64, Math.round(raw.generationConfig.maxOutputTokens)));
    }
  }

  return {
    systemInstruction,
    contents,
    temperature,
    maxOutputTokens,
  };
}

function extractApiError(err: unknown): { status: number; message: string } {
  const obj = isRecord(err) ? err : {};
  const status = typeof obj.status === 'number' ? obj.status : 500;
  const rawMessage = typeof obj.message === 'string' ? obj.message : 'Erro ao consultar a Gemini API.';

  if (status === 429 || rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Limite de requisições atingido (429). Tente novamente em instantes.',
    };
  }
  if (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    return {
      status: status === 400 ? 400 : 403,
      message: 'Chave Gemini API inválida ou sem permissão. Verifique em Settings > Secrets.',
    };
  }
  return { status, message: rawMessage };
}

async function generateTurnWithSdk(
  ai: GoogleGenAI,
  model: AllowedRoleplayModel,
  payload: SanitizedPayload
): Promise<string> {
  const response = await ai.models.generateContent({
    model,
    contents: payload.contents,
    config: {
      ...(payload.systemInstruction && !model.startsWith('gemma-')
        ? { systemInstruction: payload.systemInstruction }
        : {}),
      temperature: payload.temperature,
      maxOutputTokens: payload.maxOutputTokens,
    },
  });
  return (response.text ?? '').trim();
}

interface SanitizedGeneralPrompt {
  prompt: string;
  systemPrompt?: string;
  model: AllowedRoleplayModel;
  expectJson: boolean;
  temperature: number;
  maxOutputTokens: number;
}

function sanitizeGeneralPrompt(raw: unknown): SanitizedGeneralPrompt | null {
  if (!isRecord(raw) || typeof raw.prompt !== 'string') return null;
  const prompt = raw.prompt.trim().slice(0, MAX_TEXT_LEN);
  if (!prompt) return null;

  const systemPrompt =
    typeof raw.systemPrompt === 'string' && raw.systemPrompt.trim()
      ? raw.systemPrompt.trim().slice(0, 8000)
      : undefined;

  const requestedModel =
    typeof raw.model === 'string' && ALLOWED_MODELS.has(raw.model as AllowedRoleplayModel)
      ? (raw.model as AllowedRoleplayModel)
      : 'gemma-3-27b-it';

  const expectJson = raw.expectJson === true;
  const temperature =
    typeof raw.temperature === 'number' && Number.isFinite(raw.temperature)
      ? Math.min(1.5, Math.max(0, raw.temperature))
      : expectJson
        ? 0.35
        : 0.7;
  const maxOutputTokens =
    typeof raw.maxOutputTokens === 'number' && Number.isFinite(raw.maxOutputTokens)
      ? Math.min(4096, Math.max(64, Math.round(raw.maxOutputTokens)))
      : 1024;

  return {
    prompt,
    systemPrompt,
    model: requestedModel,
    expectJson,
    temperature,
    maxOutputTokens,
  };
}

async function generateGeneralWithSdk(
  ai: GoogleGenAI,
  model: AllowedRoleplayModel,
  opts: SanitizedGeneralPrompt
): Promise<string> {
  const isGemma = model.startsWith('gemma-');
  const foldedUserText =
    isGemma && opts.systemPrompt
      ? `[INSTRUÇÕES]\n${opts.systemPrompt}\n\n[SOLICITAÇÃO]\n${opts.prompt}`
      : opts.prompt;

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts: [{ text: foldedUserText }] }],
    config: {
      ...(!isGemma && opts.systemPrompt ? { systemInstruction: opts.systemPrompt } : {}),
      ...(!isGemma && opts.expectJson ? { responseMimeType: 'application/json' } : {}),
      temperature: opts.temperature,
      maxOutputTokens: opts.maxOutputTokens,
    },
  });
  return (response.text ?? '').trim();
}

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT || 3000);
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const distDir = path.resolve(__dirname, 'dist');

  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  app.post('/api/ai/generate', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'Chave Gemini API não configurada no servidor. Verifique Settings > Secrets.',
      });
      return;
    }

    const opts = sanitizeGeneralPrompt(req.body);
    if (!opts) {
      res.status(400).json({ error: 'Prompt inválido ou vazio.' });
      return;
    }

    const fallbackModel: AllowedRoleplayModel =
      opts.model === 'gemma-3-27b-it' ? 'gemini-2.5-flash' : 'gemma-3-27b-it';

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    try {
      const text = await generateGeneralWithSdk(ai, opts.model, opts);
      if (!text) {
        res.status(502).json({ error: 'Resposta vazia do modelo de IA.' });
        return;
      }
      res.json({ text, modelUsed: opts.model, retriedFrom429: false });
    } catch (primaryErr) {
      const parsedPrimary = extractApiError(primaryErr);
      if (parsedPrimary.status === 429) {
        try {
          const retryText = await generateGeneralWithSdk(ai, fallbackModel, opts);
          if (retryText) {
            res.json({ text: retryText, modelUsed: fallbackModel, retriedFrom429: true });
            return;
          }
        } catch (retryErr) {
          const parsedRetry = extractApiError(retryErr);
          res.status(parsedRetry.status).json({ error: parsedRetry.message });
          return;
        }
      }
      res.status(parsedPrimary.status).json({ error: parsedPrimary.message });
    }
  });

  app.post('/api/character-chat', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'Chave Gemini API não configurada no servidor. Verifique Settings > Secrets.',
      });
      return;
    }

    if (!isRecord(req.body)) {
      res.status(400).json({ error: 'Corpo da requisição inválido.' });
      return;
    }

    const modelRaw = req.body.model;
    if (typeof modelRaw !== 'string' || !ALLOWED_MODELS.has(modelRaw as AllowedRoleplayModel)) {
      res.status(400).json({ error: 'Modelo de roleplay não suportado.' });
      return;
    }
    const primaryModel = modelRaw as AllowedRoleplayModel;
    const primaryPayload = sanitizePayload(req.body.payload);
    if (!primaryPayload) {
      res.status(400).json({ error: 'Histórico da conversa inválido ou vazio.' });
      return;
    }

    const fallbackModel: AllowedRoleplayModel =
      primaryModel === 'gemma-3-27b-it' ? 'gemini-2.5-flash' : 'gemma-3-27b-it';
    const fallbackPayload = sanitizePayload(req.body.fallbackPayload) || primaryPayload;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    try {
      const replyText = await generateTurnWithSdk(ai, primaryModel, primaryPayload);
      if (!replyText) {
        res.status(502).json({
          error: 'A personagem não gerou resposta nesta cena. Tente reformular a fala.',
        });
        return;
      }
      res.json({
        replyText,
        modelUsed: primaryModel,
        retriedFrom429: false,
      });
    } catch (primaryErr) {
      const parsedPrimary = extractApiError(primaryErr);
      if (parsedPrimary.status === 429) {
        try {
          const retryText = await generateTurnWithSdk(ai, fallbackModel, fallbackPayload);
          if (retryText) {
            res.json({
              replyText: retryText,
              modelUsed: fallbackModel,
              retriedFrom429: true,
            });
            return;
          }
        } catch (retryErr) {
          const parsedRetry = extractApiError(retryErr);
          res.status(parsedRetry.status).json({ error: parsedRetry.message });
          return;
        }
      }
      res.status(parsedPrimary.status).json({ error: parsedPrimary.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/.*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`O-Dirã server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
