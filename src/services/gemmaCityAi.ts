export const LOCAL_GEMMA_KEY_STORAGE = 'odira_gemma_api_key';

const LEGACY_GEMINI_KEY_STORAGE = 'odira_gemini_api_key';
export const GEMMA_MODELS = [
  'gemma-4-26b-a4b-it',
  'gemma-4-31b-it',
  'gemma-3-27b-it',
] as const;
const GEMMA_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const DEFAULT_MIN_COOLDOWN_MS = 4500;
const PLAYER_DEBOUNCE_MS = 700;
const WINDOW_MS = 60_000;
const DEFAULT_MAX_CALLS_PER_WINDOW = 10;
const REQUEST_TIMEOUT_MS = 15_000;

export interface GemmaRuntimeConfig {
  enabled: boolean;
  minCooldownMs: number;
  maxCallsPerMinute: number;
}

const runtimeConfig: GemmaRuntimeConfig = {
  enabled: true,
  minCooldownMs: DEFAULT_MIN_COOLDOWN_MS,
  maxCallsPerMinute: DEFAULT_MAX_CALLS_PER_WINDOW,
};

export type GemmaStatusState = 'online' | 'no_key' | 'disabled' | 'error' | 'idle';

export interface GemmaStatusSnapshot {
  state: GemmaStatusState;
  model: string | null;
  lastHttpStatus: number | null;
  lastErrorMessage: string | null;
  updatedAt: number;
}

type GemmaStatusListener = (snapshot: GemmaStatusSnapshot) => void;
const statusListeners = new Set<GemmaStatusListener>();

function computeInitialStatus(): GemmaStatusSnapshot {
  if (!runtimeConfig.enabled) {
    return {
      state: 'disabled',
      model: null,
      lastHttpStatus: null,
      lastErrorMessage: 'IA dos NPCs desativada nas Configurações.',
      updatedAt: Date.now(),
    };
  }
  const key = getLocalGemmaApiKey();
  return {
    state: key ? 'idle' : 'no_key',
    model: key ? GEMMA_MODELS[0] : null,
    lastHttpStatus: null,
    lastErrorMessage: null,
    updatedAt: Date.now(),
  };
}

let statusSnapshot: GemmaStatusSnapshot | null = null;

function ensureStatus(): GemmaStatusSnapshot {
  if (!statusSnapshot) {
    statusSnapshot = computeInitialStatus();
  }
  return statusSnapshot;
}

function updateGemmaStatus(patch: Partial<GemmaStatusSnapshot>): void {
  const prev = ensureStatus();
  statusSnapshot = {
    ...prev,
    ...patch,
    updatedAt: Date.now(),
  };
  for (const listener of statusListeners) {
    try {
      listener(statusSnapshot);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getGemmaStatus(): GemmaStatusSnapshot {
  return { ...ensureStatus() };
}

export function subscribeGemmaStatus(listener: GemmaStatusListener): () => void {
  statusListeners.add(listener);
  listener(getGemmaStatus());
  return () => {
    statusListeners.delete(listener);
  };
}

export function configureGemmaRuntime(config: Partial<GemmaRuntimeConfig>): void {
  if (typeof config.enabled === 'boolean') {
    runtimeConfig.enabled = config.enabled;
  }
  if (typeof config.minCooldownMs === 'number' && Number.isFinite(config.minCooldownMs)) {
    runtimeConfig.minCooldownMs = Math.max(1500, Math.min(30000, Math.round(config.minCooldownMs)));
  }
  if (typeof config.maxCallsPerMinute === 'number' && Number.isFinite(config.maxCallsPerMinute)) {
    runtimeConfig.maxCallsPerMinute = Math.max(1, Math.min(30, Math.round(config.maxCallsPerMinute)));
  }
  const hasKey = getLocalGemmaApiKey().length > 0;
  if (!runtimeConfig.enabled) {
    updateGemmaStatus({
      state: 'disabled',
      lastErrorMessage: 'IA dos NPCs desativada nas Configurações.',
    });
  } else if (!hasKey) {
    updateGemmaStatus({ state: 'no_key', model: null, lastHttpStatus: null, lastErrorMessage: null });
  } else if (ensureStatus().state === 'disabled') {
    updateGemmaStatus({ state: 'idle', model: GEMMA_MODELS[0], lastErrorMessage: null });
  }
}

export function getGemmaRuntimeConfig(): GemmaRuntimeConfig {
  return { ...runtimeConfig };
}

export interface CityDialogueParams {
  npcName: string;
  npcRole: string;
  personality: string;
  locationLabel: string;
  shortMemories: string[];
  longSummary: string;
  partnerName?: string;
  playerMessage?: string;
  nearbyGame?: string;
  dayPhase?: 'manha' | 'tarde' | 'noite';
  priority?: 'player' | 'autonomous';
  conversationHistory?: Array<{ role: 'user' | 'model'; text: string }>;
}

export interface CityDialogueResult {
  text: string;
  source: 'gemma' | 'offline';
  model?: string;
}

interface GemmaPart {
  text?: string;
  thought?: boolean;
}

interface GemmaGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: GemmaPart[];
    };
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

interface RateLimitState {
  lastAutonomousCallAt: number;
  lastPlayerCallAt: number;
  callTimestamps: number[];
  queue: Promise<void>;
}

const rateState: RateLimitState = {
  lastAutonomousCallAt: 0,
  lastPlayerCallAt: 0,
  callTimestamps: [],
  queue: Promise.resolve(),
};

function getEnvApiKey(): string {
  try {
    const env = import.meta.env as Record<string, string | boolean | undefined> | undefined;
    const raw = env?.VITE_GEMINI_API_KEY;
    return typeof raw === 'string' ? raw.trim() : '';
  } catch {
    return '';
  }
}

export function getLocalGemmaApiKey(): string {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const gemmaKey = window.localStorage.getItem(LOCAL_GEMMA_KEY_STORAGE)?.trim();
      if (gemmaKey) return gemmaKey;

      const legacyKey = window.localStorage.getItem(LEGACY_GEMINI_KEY_STORAGE)?.trim();
      if (legacyKey) return legacyKey;
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  }
  return getEnvApiKey();
}

export function setLocalGemmaApiKey(key: string): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const trimmed = key.trim();
      if (trimmed) {
        window.localStorage.setItem(LOCAL_GEMMA_KEY_STORAGE, trimmed);
      } else {
        window.localStorage.removeItem(LOCAL_GEMMA_KEY_STORAGE);
      }
    } catch {
      // Ignore storage write errors
    }
  }

  const resolved = getLocalGemmaApiKey();
  if (!runtimeConfig.enabled) {
    updateGemmaStatus({ state: 'disabled' });
  } else if (!resolved) {
    updateGemmaStatus({ state: 'no_key', model: null, lastHttpStatus: null, lastErrorMessage: null });
  } else {
    updateGemmaStatus({
      state: 'idle',
      model: GEMMA_MODELS[0],
      lastHttpStatus: null,
      lastErrorMessage: null,
    });
  }
}

export function hasLocalGemmaApiKey(): boolean {
  return getLocalGemmaApiKey().length > 0;
}

function pruneRollingWindow(now: number): void {
  const cutoff = now - WINDOW_MS;
  rateState.callTimestamps = rateState.callTimestamps.filter((ts) => ts > cutoff);
}

function canAttemptNetworkCall(now: number, priority: 'player' | 'autonomous'): boolean {
  if (!runtimeConfig.enabled) return false;
  if (priority === 'player') {
    if (now - rateState.lastPlayerCallAt < PLAYER_DEBOUNCE_MS) {
      return false;
    }
  } else if (now - rateState.lastAutonomousCallAt < runtimeConfig.minCooldownMs) {
    return false;
  }
  pruneRollingWindow(now);
  return rateState.callTimestamps.length < runtimeConfig.maxCallsPerMinute;
}

function recordNetworkAttempt(now: number, priority: 'player' | 'autonomous'): void {
  if (priority === 'player') {
    rateState.lastPlayerCallAt = now;
  } else {
    rateState.lastAutonomousCallAt = now;
  }
  pruneRollingWindow(now);
  rateState.callTimestamps.push(now);
}

function enqueueSequential<T>(task: () => Promise<T>): Promise<T> {
  const next = rateState.queue.then(task, task);
  rateState.queue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

interface FetchModelResult {
  status: number;
  text: string | null;
  errorMessage?: string;
}

function buildGemmaRequestBody(
  model: string,
  systemPrompt: string,
  userPrompt: string,
  maxOutputTokens: number,
  history?: Array<{ role: 'user' | 'model'; text: string }>
): Record<string, unknown> {
  const isGemma4 = model.startsWith('gemma-4');
  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  if (history && history.length > 0) {
    for (const turn of history.slice(-6)) {
      if (!turn.text.trim()) continue;
      contents.push({
        role: turn.role,
        parts: [{ text: turn.text.trim() }],
      });
    }
  }

  const finalUserText = isGemma4 || !systemPrompt.trim()
    ? userPrompt
    : `${systemPrompt.trim()}\n\n${userPrompt}`;

  // Gemma 3 does not support systemInstruction (causes HTTP 400).
  // Gemma 4 requires role: "system" inside systemInstruction (omitting role causes HTTP 500).
  if (!isGemma4 && contents.length > 0 && contents[0].role === 'user' && systemPrompt.trim()) {
    contents[0] = {
      role: 'user',
      parts: [{ text: `${systemPrompt.trim()}\n\n${contents[0].parts[0].text}` }],
    };
    contents.push({ role: 'user', parts: [{ text: userPrompt }] });
  } else {
    contents.push({ role: 'user', parts: [{ text: finalUserText }] });
  }

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature: 0.85,
      maxOutputTokens,
    },
  };

  if (isGemma4 && systemPrompt.trim()) {
    body.systemInstruction = {
      role: 'system',
      parts: [{ text: systemPrompt.trim() }],
    };
  }

  return body;
}

function extractGemmaText(data: GemmaGenerateContentResponse): string | null {
  const parts = data.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) return null;

  // Gemma 4 may emit internal reasoning parts with { thought: true }; filter them out.
  const visibleText = parts
    .filter((part) => part && part.thought !== true && typeof part.text === 'string')
    .map((part) => part.text ?? '')
    .join(' ')
    .replace(/\*\*/g, '')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return visibleText || null;
}

async function fetchGemmaModel(
  model: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  maxOutputTokens: number,
  history?: Array<{ role: 'user' | 'model'; text: string }>
): Promise<FetchModelResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const url = `${GEMMA_API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const body = buildGemmaRequestBody(model, systemPrompt, userPrompt, maxOutputTokens, history);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      let apiMsg = `HTTP ${response.status}`;
      try {
        const errJson = (await response.json()) as GemmaGenerateContentResponse;
        if (errJson?.error?.message) {
          apiMsg = errJson.error.message;
        }
      } catch {
        // Ignore JSON parse errors on error body
      }
      return { status: response.status, text: null, errorMessage: apiMsg };
    }

    const data = (await response.json()) as GemmaGenerateContentResponse;
    const cleaned = extractGemmaText(data);
    return {
      status: response.status,
      text: cleaned,
      errorMessage: cleaned ? undefined : 'Resposta vazia do modelo.',
    };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === 'AbortError'
        ? 'Tempo esgotado (timeout) ao consultar a API Gemma.'
        : 'Falha de rede ao conectar com a API do Google.';
    return { status: 0, text: null, errorMessage: msg };
  } finally {
    clearTimeout(timer);
  }
}

async function callGemmaWithFallback(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  maxOutputTokens: number,
  history?: Array<{ role: 'user' | 'model'; text: string }>
): Promise<{ text: string | null; model?: string; status: number; errorMessage?: string }> {
  let lastStatus = 0;
  let lastError: string | undefined;

  for (const model of GEMMA_MODELS) {
    const res = await fetchGemmaModel(
      model,
      apiKey,
      systemPrompt,
      userPrompt,
      maxOutputTokens,
      history
    );
    lastStatus = res.status;
    lastError = res.errorMessage;

    if (res.text) {
      updateGemmaStatus({
        state: 'online',
        model,
        lastHttpStatus: res.status,
        lastErrorMessage: null,
      });
      return { text: res.text, model, status: res.status };
    }

    // Stop early on invalid API key / auth errors
    if (res.status === 401 || res.status === 403) {
      break;
    }
    // Otherwise try next fallback model (404, 429, 500, 503, 400, or empty response)
  }

  updateGemmaStatus({
    state: 'error',
    lastHttpStatus: lastStatus || null,
    lastErrorMessage: lastError ?? 'Falha ao consultar modelos Gemma.',
  });

  return { text: null, status: lastStatus, errorMessage: lastError };
}

async function callGemmaWithRateLimit(
  systemPrompt: string,
  userPrompt: string,
  maxOutputTokens: number,
  priority: 'player' | 'autonomous' = 'autonomous',
  history?: Array<{ role: 'user' | 'model'; text: string }>
): Promise<{ text: string; model?: string } | null> {
  if (!runtimeConfig.enabled) {
    updateGemmaStatus({ state: 'disabled' });
    return null;
  }
  const apiKey = getLocalGemmaApiKey();
  if (!apiKey) {
    updateGemmaStatus({ state: 'no_key', model: null, lastHttpStatus: null, lastErrorMessage: null });
    return null;
  }

  return enqueueSequential(async () => {
    const now = Date.now();
    if (!canAttemptNetworkCall(now, priority)) {
      return null;
    }

    recordNetworkAttempt(now, priority);
    const res = await callGemmaWithFallback(apiKey, systemPrompt, userPrompt, maxOutputTokens, history);
    if (res.text) {
      return { text: res.text, model: res.model };
    }
    return null;
  });
}

export interface GemmaConnectionTestResult {
  ok: boolean;
  model?: string;
  latencyMs: number;
  status: number;
  message: string;
}

export async function testGemmaConnection(explicitKey?: string): Promise<GemmaConnectionTestResult> {
  const apiKey = (explicitKey ?? getLocalGemmaApiKey()).trim();
  if (!apiKey) {
    updateGemmaStatus({ state: 'no_key', model: null, lastHttpStatus: null, lastErrorMessage: null });
    return {
      ok: false,
      latencyMs: 0,
      status: 0,
      message: 'Nenhuma chave da API Gemma informada.',
    };
  }

  const startedAt = Date.now();
  const res = await callGemmaWithFallback(
    apiKey,
    'Você é um verificador de conectividade.',
    'Responda exatamente com: OK',
    16
  );
  const latencyMs = Date.now() - startedAt;

  if (res.text && res.model) {
    return {
      ok: true,
      model: res.model,
      latencyMs,
      status: res.status,
      message: `Conexão confirmada com ${res.model} (${latencyMs} ms).`,
    };
  }

  if (res.status === 400 || res.status === 401 || res.status === 403) {
    return {
      ok: false,
      latencyMs,
      status: res.status,
      message: `Chave inválida ou sem permissão (HTTP ${res.status}): ${res.errorMessage ?? 'Verifique a chave.'}`,
    };
  }

  if (res.status === 429) {
    return {
      ok: false,
      latencyMs,
      status: res.status,
      message: `Limite de requisições (429): ${res.errorMessage ?? 'Tente novamente em instantes.'}`,
    };
  }

  return {
    ok: false,
    latencyMs,
    status: res.status,
    message:
      res.status === 0
        ? res.errorMessage ?? 'Falha de rede ou timeout ao conectar com a API do Google.'
        : `Erro HTTP ${res.status}: ${res.errorMessage ?? 'Falha inesperada.'}`,
  };
}

function pickDeterministic<T>(items: readonly T[], seedText: string): T {
  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0;
  }
  return items[hash % items.length];
}

function buildOfflinePlayerReply(params: CityDialogueParams): string {
  const msg = (params.playerMessage ?? '').toLowerCase();
  const name = params.npcName;
  const loc = params.locationLabel || 'Quimê';
  const seed = `${name}:${msg}:${params.shortMemories.length}:${loc}`;

  if (name.includes('Carvalho')) {
    if (msg.includes('pok') || msg.includes('bosque') || msg.includes('captur')) {
      return `No ${loc}, cada criatura reage ao ambiente — leve Poké Bolas extras e observe a grama alta com calma!`;
    }
    if (msg.includes('oi') || msg.includes('olá') || msg.includes('tudo bem')) {
      return `Olá, jovem pesquisador! Estou catalogando os padrões de energia aqui em ${loc}; cada passo traz uma nova descoberta.`;
    }
    return pickDeterministic(
      [
        `Fascinante! Aqui em ${loc}, os registros de campo mostram que a curiosidade vale mais que qualquer insígnia.`,
        `Anotado no meu caderno! Se passar pelo Centro Poké, aproveite para restaurar sua equipe antes de explorar o sul.`,
        `A ciência de Quimê nunca dorme — observe como os treinadores e as criaturas convivem em harmonia por aqui.`,
      ],
      seed
    );
  }

  if (name.includes('Chica')) {
    if (msg.includes('pizza') || msg.includes('fome') || msg.includes('comida')) {
      return `Saindo do forno agora! Massa crocante da PHP Extreme, só tome cuidado para não esbarrar nos animatrônicos na saída!`;
    }
    if (msg.includes('oi') || msg.includes('olá') || msg.includes('tudo bem')) {
      return `E aí! Que bom te ver em ${loc} — o cheiro de queijo derretido hoje está atraindo a cidade inteira!`;
    }
    return pickDeterministic(
      [
        `Se bater a fome entre um fliperama e outro, a melhor fatia de ${loc} está sempre quentinha te esperando!`,
        `Trabalho duro na cozinha, mas ver a galera sorrindo na Praça Central compensa qualquer turno até as 6AM.`,
        `Dica de chef: nunca enfrente um desafio de estômago vazio — passe na pizzaria antes!`,
      ],
      seed
    );
  }

  if (name.includes('Kaio')) {
    if (msg.includes('xadrez') || msg.includes('jogo') || msg.includes('estratégia') || msg.includes('carta')) {
      return `Todo grande duelo se vence três jogadas antes do primeiro movimento. Quer testar seu raciocínio no Clube de Xadrez ou no Arkanyamon?`;
    }
    return pickDeterministic(
      [
        `Em ${loc}, até uma simples caminhada pode revelar um bom ângulo tático. Pense sempre no próximo turno.`,
        `Seja no tabuleiro de Xadrez ou na arena de Arkanyamon, paciência e leitura do oponente fazem toda a diferença.`,
        `Interessante observação! Vou guardar essa ideia para minha próxima partida contra os mestres da cidade.`,
      ],
      seed
    );
  }

  if (name.includes('Mel')) {
    if (msg.includes('música') || msg.includes('som') || msg.includes('ritmo') || msg.includes('fnf')) {
      return `A batida hoje está em 140 BPM! Cola lá no Palco FNF Slá quando quiser mandar um duelo de ritmo comigo!`;
    }
    return pickDeterministic(
      [
        `Ouvindo a brisa de ${loc}, já criei uma linha de baixo nova na cabeça — a cidade inteira tem groove!`,
        `Se o clima ficar tenso nas Ruínas Conto de Baixo, lembre-se: até no bullet-hell o segredo é manter o ritmo.`,
        `Solta o som! Cada esquina de Quimê merece uma trilha sonora à altura.`,
      ],
      seed
    );
  }

  if (name.includes('Zé')) {
    if (msg.includes('segur') || msg.includes('portaria') || msg.includes('suspeit') || msg.includes('batidinha')) {
      return `Olho vivo! Na Portaria Três Batidinhas a gente confere até a sombra dos visitantes — nada de doppelgänger solto por ${loc}!`;
    }
    return pickDeterministic(
      [
        `Ronda tranquila por ${loc} até agora, mas sigo com a prancheta na mão conferindo cada crachá.`,
        `Se vir alguém agindo estranho perto dos prédios, dê três batidinhas no balcão que eu assumo a inspeção na hora.`,
        `Ordem e segurança mantêm Quimê divertida para todo mundo — pode circular tranquilo, viajante.`,
      ],
      seed
    );
  }

  if (name.includes('Luna')) {
    if (msg.includes('arte') || msg.includes('desenh') || msg.includes('cor') || msg.includes('estúdio') || msg.includes('visual')) {
      return `As luzes de ${loc} estão com uma paleta incrível hoje! Passa lá no Estúdio Visual da Praça Central para ajustar seu visual!`;
    }
    return pickDeterministic(
      [
        `Estou estudando os contrastes de ${loc} — cada pixel dessa praça daria uma pintura maravilhosa!`,
        `Entre uma visita ao Estúdio Visual e os desafios da Galeria Alzheimer, nunca falta inspiração por aqui.`,
        `Adorei trocar ideia com você! Sua energia combina muito com as cores vibrantes de Quimê.`,
      ],
      seed
    );
  }

  const nearbyHint = params.nearbyGame ? ` Aliás, ${params.nearbyGame} está logo ali!` : '';
  return `Que bom conversar com você aqui em ${loc}!${nearbyHint} Aproveite cada canto de Quimê.`;
}

function buildOfflineNpcBanter(params: CityDialogueParams): string {
  const partner = params.partnerName ?? 'vizinho';
  const loc = params.locationLabel || 'Quimê';
  const seed = `${params.npcName}->${partner}:${loc}:${params.shortMemories.length}`;

  if (params.npcName.includes('Carvalho')) {
    return pickDeterministic(
      [
        `${partner}, notei uma energia curiosa perto de ${loc} hoje — você também percebeu?`,
        `Bom te ver, ${partner}! Estou comparando anotações sobre as criaturas daqui.`,
      ],
      seed
    );
  }

  if (params.npcName.includes('Chica')) {
    return pickDeterministic(
      [
        `Ei ${partner}, sobrou uma fatia especial lá na PHP Extreme se quiser passar depois!`,
        `${partner}! O movimento em ${loc} hoje está ótimo para abrir o apetite, né?`,
      ],
      seed
    );
  }

  if (params.npcName.includes('Kaio')) {
    return pickDeterministic(
      [
        `${partner}, estou calculando minha próxima jogada — quer uma revanche no tabuleiro mais tarde?`,
        `Observando ${loc} com você, ${partner}, dá para enxergar ótimas rotas pela cidade.`,
      ],
      seed
    );
  }

  if (params.npcName.includes('Mel')) {
    return pickDeterministic(
      [
        `Ei ${partner}, esse clima de ${loc} pede uma batida nova no Palco FNF!`,
        `Aí ${partner}, já sentiu o groove que está rolando hoje pela Praça Central?`,
      ],
      seed
    );
  }

  if (params.npcName.includes('Zé')) {
    return pickDeterministic(
      [
        `Tudo em ordem desse lado de ${loc}, ${partner}? Sigo de olho na ronda!`,
        `Bom trabalho hoje, ${partner}! Qualquer movimento suspeito é só me chamar.`,
      ],
      seed
    );
  }

  if (params.npcName.includes('Luna')) {
    return pickDeterministic(
      [
        `Olha essa iluminação em ${loc}, ${partner} — parece pintura em pixel art!`,
        `${partner}, tive uma ideia genial de paleta lá no Estúdio Visual hoje!`,
      ],
      seed
    );
  }

  return `Bom te encontrar por ${loc}, ${partner}!`;
}

export async function generateCityDialogue(
  params: CityDialogueParams
): Promise<CityDialogueResult> {
  const recentMemories = params.shortMemories.slice(-4).join(' | ') || 'Nenhuma memória recente.';
  const summaryText = params.longSummary || 'Morador ativo da cidade de Quimê.';
  const phaseLabel =
    params.dayPhase === 'noite'
      ? 'Noite estrelada com postes acesos'
      : params.dayPhase === 'tarde'
        ? 'Fim de tarde dourado'
        : 'Manhã ensolarada';

  const systemPrompt = [
    `Você é ${params.npcName}, ${params.npcRole} na cidade pixel-art de Quimê.`,
    `Personalidade: ${params.personality}.`,
    `Local atual: ${params.locationLabel} (${phaseLabel}).`,
    params.nearbyGame ? `Atração próxima: ${params.nearbyGame}.` : '',
    `Resumo de longo prazo: ${summaryText}`,
    `Memórias recentes: ${recentMemories}`,
    `Responda sempre em português brasileiro (PT-BR), com 1 a 2 frases curtas, vivas e naturais no personagem. Nunca use markdown, asteriscos ou aspas externas.`,
  ]
    .filter(Boolean)
    .join('\n');

  const userPrompt = params.playerMessage
    ? `O viajante disse para você: "${params.playerMessage}". Responda diretamente ao viajante de forma envolvente.`
    : params.partnerName
      ? `Você acabou de cruzar com ${params.partnerName} em ${params.locationLabel}. Puxe uma conversa rápida e natural com ${params.partnerName}.`
      : `Diga um comentário espontâneo sobre o momento atual em ${params.locationLabel}.`;

  try {
    const gemmaRes = await callGemmaWithRateLimit(
      systemPrompt,
      userPrompt,
      140,
      params.priority ?? 'autonomous',
      params.conversationHistory
    );
    if (gemmaRes?.text) {
      return { text: gemmaRes.text, source: 'gemma', model: gemmaRes.model };
    }
  } catch {
    // Never throw: always degrade gracefully to offline PT-BR dialogue
  }

  const offlineText = params.playerMessage
    ? buildOfflinePlayerReply(params)
    : buildOfflineNpcBanter(params);

  return { text: offlineText, source: 'offline' };
}

export async function summarizeNpcMemories(
  npcName: string,
  memories: string[],
  previousSummary: string
): Promise<string> {
  const cleanMemories = memories.map((m) => m.trim()).filter(Boolean);
  if (cleanMemories.length === 0) {
    return previousSummary || `${npcName} segue sua rotina tranquila pelas ruas de Quimê.`;
  }

  const systemPrompt = `Você consolida memórias de moradores da cidade de Quimê em português (PT-BR).`;
  const userPrompt = [
    `Resuma em exatamente 1 frase curta em português (PT-BR) as memórias de ${npcName} em Quimê.`,
    previousSummary ? `Resumo anterior: ${previousSummary}` : '',
    `Memórias para consolidar: ${cleanMemories.join(' | ')}`,
    `Responda apenas com a frase final, sem aspas ou marcadores.`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const gemmaSummary = await callGemmaWithRateLimit(systemPrompt, userPrompt, 90, 'autonomous');
    if (gemmaSummary?.text) {
      return gemmaSummary.text;
    }
  } catch {
    // Fall back deterministically
  }

  const latest = cleanMemories[cleanMemories.length - 1];
  const basePrefix = previousSummary
    ? `${previousSummary.replace(/\.+$/, '')}; recentemente, `
    : `${npcName} `;
  const normalizedLatest = latest.charAt(0).toLowerCase() + latest.slice(1);
  const combined = `${basePrefix}${normalizedLatest}`.replace(/\.+$/, '');
  return `${combined}.`;
}
