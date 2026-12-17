export const LOCAL_GEMMA_KEY_STORAGE = 'odira_gemma_api_key';

const LEGACY_GEMINI_KEY_STORAGE = 'odira_gemini_api_key';
const GEMMA_PRIMARY_MODEL = 'gemma-3-27b-it';
const GEMMA_FALLBACK_MODEL = 'gemma-3-12b-it';
const GEMMA_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const DEFAULT_MIN_COOLDOWN_MS = 4500;
const WINDOW_MS = 60_000;
const DEFAULT_MAX_CALLS_PER_WINDOW = 10;
const REQUEST_TIMEOUT_MS = 8000;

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
}

export interface CityDialogueResult {
  text: string;
  source: 'gemma' | 'offline';
}

interface GemmaGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

interface RateLimitState {
  lastCallAt: number;
  callTimestamps: number[];
  queue: Promise<void>;
}

const rateState: RateLimitState = {
  lastCallAt: 0,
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
  if (typeof window === 'undefined' || !window.localStorage) return;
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

export function hasLocalGemmaApiKey(): boolean {
  return getLocalGemmaApiKey().length > 0;
}

function pruneRollingWindow(now: number): void {
  const cutoff = now - WINDOW_MS;
  rateState.callTimestamps = rateState.callTimestamps.filter((ts) => ts > cutoff);
}

function canAttemptNetworkCall(now: number): boolean {
  if (!runtimeConfig.enabled) return false;
  if (now - rateState.lastCallAt < runtimeConfig.minCooldownMs) {
    return false;
  }
  pruneRollingWindow(now);
  return rateState.callTimestamps.length < runtimeConfig.maxCallsPerMinute;
}

function recordNetworkAttempt(now: number): void {
  rateState.lastCallAt = now;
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

async function fetchGemmaModel(
  model: string,
  apiKey: string,
  prompt: string,
  maxOutputTokens: number
): Promise<{ status: number; text: string | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const url = `${GEMMA_API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.85,
          maxOutputTokens,
        },
      }),
    });

    if (!response.ok) {
      return { status: response.status, text: null };
    }

    const data = (await response.json()) as GemmaGenerateContentResponse;
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const cleaned = rawText
      .replace(/^["'“”]+|["'“”]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    return { status: response.status, text: cleaned || null };
  } catch {
    return { status: 0, text: null };
  } finally {
    clearTimeout(timer);
  }
}

async function callGemmaWithRateLimit(
  prompt: string,
  maxOutputTokens: number
): Promise<string | null> {
  if (!runtimeConfig.enabled) return null;
  const apiKey = getLocalGemmaApiKey();
  if (!apiKey) return null;

  return enqueueSequential(async () => {
    const now = Date.now();
    if (!canAttemptNetworkCall(now)) {
      return null;
    }

    recordNetworkAttempt(now);
    const primary = await fetchGemmaModel(GEMMA_PRIMARY_MODEL, apiKey, prompt, maxOutputTokens);
    if (primary.text) {
      return primary.text;
    }

    if (primary.status === 404 || primary.status === 429) {
      const fallback = await fetchGemmaModel(GEMMA_FALLBACK_MODEL, apiKey, prompt, maxOutputTokens);
      if (fallback.text) {
        return fallback.text;
      }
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
    return {
      ok: false,
      latencyMs: 0,
      status: 0,
      message: 'Nenhuma chave da API Gemma informada.',
    };
  }

  const startedAt = Date.now();
  const prompt = 'Responda exatamente com: OK';
  const primary = await fetchGemmaModel(GEMMA_PRIMARY_MODEL, apiKey, prompt, 16);
  if (primary.text) {
    return {
      ok: true,
      model: GEMMA_PRIMARY_MODEL,
      latencyMs: Date.now() - startedAt,
      status: primary.status,
      message: `Conexão confirmada com ${GEMMA_PRIMARY_MODEL} (${Date.now() - startedAt} ms).`,
    };
  }

  if (primary.status === 404 || primary.status === 429) {
    const fallback = await fetchGemmaModel(GEMMA_FALLBACK_MODEL, apiKey, prompt, 16);
    if (fallback.text) {
      return {
        ok: true,
        model: GEMMA_FALLBACK_MODEL,
        latencyMs: Date.now() - startedAt,
        status: fallback.status,
        message: `Conexão confirmada via fallback ${GEMMA_FALLBACK_MODEL} (${Date.now() - startedAt} ms).`,
      };
    }
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      status: fallback.status || primary.status,
      message:
        fallback.status === 429 || primary.status === 429
          ? 'Limite de requisições (429) atingido no momento. Tente novamente em instantes.'
          : 'Modelo indisponível no momento (404).',
    };
  }

  if (primary.status === 400 || primary.status === 401 || primary.status === 403) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      status: primary.status,
      message: `Chave inválida ou sem permissão (HTTP ${primary.status}).`,
    };
  }

  return {
    ok: false,
    latencyMs: Date.now() - startedAt,
    status: primary.status,
    message:
      primary.status === 0
        ? 'Falha de rede ou timeout ao conectar com a API do Google.'
        : `Erro inesperado (HTTP ${primary.status}).`,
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
    if (msg.includes('arte') || msg.includes('desenh') || msg.includes('cor') || msg.includes('gartic')) {
      return `As luzes de ${loc} estão com uma paleta incrível hoje! Passa lá no Ateliê Gartic IA para rabiscar comigo depois.`;
    }
    return pickDeterministic(
      [
        `Estou estudando os contrastes de ${loc} — cada pixel dessa praça daria uma tela maravilhosa!`,
        `Entre um esboço no Gartic e uma experiência maluca no Lab Ragdoll, nunca falta inspiração por aqui.`,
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
        `${partner}, tive uma ideia genial para desenhar no Ateliê Gartic mais tarde!`,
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

  const interactionContext = params.playerMessage
    ? `O jogador disse para você: "${params.playerMessage}". Responda diretamente ao jogador.`
    : params.partnerName
      ? `Você acabou de cruzar com ${params.partnerName} em ${params.locationLabel}. Puxe uma conversa rápida e natural com ${params.partnerName}.`
      : `Diga um comentário espontâneo sobre o momento atual em ${params.locationLabel}.`;

  const prompt = [
    `Você é ${params.npcName}, ${params.npcRole} na cidade pixel-art de Quimê.`,
    `Personalidade: ${params.personality}.`,
    `Local atual: ${params.locationLabel}.`,
    params.nearbyGame ? `Atração próxima: ${params.nearbyGame}.` : '',
    `Resumo de longo prazo: ${summaryText}`,
    `Memórias recentes: ${recentMemories}`,
    interactionContext,
    `Responda em português brasileiro (PT-BR), com 1 a 2 frases curtas, vivas e no personagem. Não use markdown, asteriscos ou aspas externas.`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const gemmaText = await callGemmaWithRateLimit(prompt, 120);
    if (gemmaText) {
      return { text: gemmaText, source: 'gemma' };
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

  const prompt = [
    `Resuma em exatamente 1 frase curta em português (PT-BR) as memórias de ${npcName} em Quimê.`,
    previousSummary ? `Resumo anterior: ${previousSummary}` : '',
    `Memórias para consolidar: ${cleanMemories.join(' | ')}`,
    `Responda apenas com a frase final, sem aspas ou marcadores.`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const gemmaSummary = await callGemmaWithRateLimit(prompt, 90);
    if (gemmaSummary) {
      return gemmaSummary;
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
