import type {
  CharacterChatMessage,
  CharacterChatModelId,
  VaultNote,
  WorldBibleEntry,
  WorldLocation,
} from '../../core/types/vault';

export const DEFAULT_ROLEPLAY_MODEL: CharacterChatModelId = 'gemma-3-27b-it';

export const ROLEPLAY_MODEL_OPTIONS: Array<{
  id: CharacterChatModelId;
  label: string;
  shortLabel: string;
}> = [
  {
    id: 'gemma-3-27b-it',
    label: 'Gemma 27B (Econômico)',
    shortLabel: 'Gemma 27B',
  },
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash (Avançado)',
    shortLabel: 'Gemini 2.5 Flash',
  },
];

export const MAX_ROLEPLAY_HISTORY_MESSAGES = 16;

export function getActiveSwipeText(msg: CharacterChatMessage): string {
  if (!msg.swipes || msg.swipes.length === 0) return '';
  const idx = Math.max(0, Math.min(msg.swipes.length - 1, msg.activeSwipeIndex ?? 0));
  return msg.swipes[idx] ?? '';
}

export interface CompilePromptContext {
  allNotes: VaultNote[];
  locations?: WorldLocation[];
  bibleEntries?: WorldBibleEntry[];
  scenario?: string;
}

function extractWikiTargets(text: string): string[] {
  const found: string[] = [];
  const regex = /\[\[([^\]]+)\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const clean = match[1].trim();
    if (clean) found.push(clean.toLowerCase());
  }
  return found;
}

export function collectRelatedLoreSnippets(
  character: VaultNote,
  ctx: CompilePromptContext
): Array<{ title: string; kind: string; summary: string }> {
  const prof = character.characterProfile || {};
  const corpus = [
    character.summary || '',
    character.properties?.linhagem || '',
    character.properties?.localizacao || '',
    prof.origin || '',
    prof.occupation || '',
    prof.personality || '',
    prof.internalArc || '',
    prof.externalArc || '',
    prof.roleplayGuidelines || '',
    prof.roleplayExamples || '',
    ctx.scenario || '',
    ...(character.characterTopics || []).map((t) => `${t.title} ${t.content}`),
    ...(character.blocks || []).map((b) => b.content),
  ]
    .join('\n')
    .trim();

  const wikiSet = new Set(extractWikiTargets(corpus));
  const corpusLower = corpus.toLowerCase();

  const matches: Array<{ title: string; kind: string; summary: string }> = [];
  const seen = new Set<string>();

  const tryAdd = (title: string, kind: string, snippet: string) => {
    const cleanTitle = (title || '').trim();
    if (!cleanTitle || cleanTitle.toLowerCase() === (character.title || '').trim().toLowerCase()) {
      return;
    }
    const key = cleanTitle.toLowerCase();
    if (seen.has(key)) return;
    const isWikiMatch = wikiSet.has(key);
    const isDirectNameMatch = cleanTitle.length >= 3 && corpusLower.includes(key);
    if (!isWikiMatch && !isDirectNameMatch) return;

    seen.add(key);
    matches.push({
      title: cleanTitle,
      kind,
      summary: (snippet || '').replace(/\s+/g, ' ').trim().slice(0, 220),
    });
  };

  for (const n of ctx.allNotes || []) {
    if (n.id === character.id) continue;
    const bodySnippet =
      n.summary?.trim() ||
      n.blocks?.find((b) => b.content?.trim())?.content ||
      n.properties?.papel ||
      '';
    tryAdd(n.title, n.type, bodySnippet);
  }

  for (const loc of ctx.locations || []) {
    tryAdd(loc.name, loc.kind || 'Local', loc.summary || loc.lore || loc.region);
  }

  for (const wb of ctx.bibleEntries || []) {
    tryAdd(wb.title, wb.category, wb.summary || wb.lore);
  }

  return matches.slice(0, 8);
}

export function compileCharacterSystemPrompt(
  character: VaultNote,
  ctx: CompilePromptContext
): string {
  const prof = character.characterProfile || {};
  const lines: string[] = [];

  lines.push(
    `Você deve interpretar exclusivamente a personagem "${character.title || 'Personagem'}" em primeira pessoa.`
  );
  lines.push(
    'REGRAS DE INTERPRETAÇÃO: Nunca saia do personagem, nunca diga que é uma IA ou modelo de linguagem. Descreva ações, gestos e expressões entre *asteriscos* e falas normalmente em texto corrido. Mantenha consistência psicológica, vocabulário próprio e limites narrativos da ficha.'
  );

  lines.push('', '[IDENTIDADE]');
  if (prof.fullName) lines.push(`Nome completo: ${prof.fullName}`);
  if (prof.aliases) lines.push(`Apelidos/Títulos: ${prof.aliases}`);
  if (character.properties?.papel) lines.push(`Papel: ${character.properties.papel}`);
  if (prof.age) lines.push(`Idade: ${prof.age}`);
  if (prof.species) lines.push(`Espécie/Raça: ${prof.species}`);
  if (prof.origin || character.properties?.linhagem) {
    lines.push(`Origem/Facção: ${prof.origin || character.properties?.linhagem}`);
  }
  if (prof.occupation) lines.push(`Ocupação: ${prof.occupation}`);
  if (prof.appearance) lines.push(`Aparência: ${prof.appearance}`);
  if (character.summary) lines.push(`Resumo: ${character.summary}`);

  if (prof.archetype || prof.personality || prof.desire || prof.fear || prof.flaw || prof.internalArc) {
    lines.push('', '[PSICOLOGIA E ARCO]');
    if (prof.archetype) lines.push(`Arquétipo: ${prof.archetype}`);
    if (prof.personality) lines.push(`Personalidade: ${prof.personality}`);
    if (prof.desire) lines.push(`Desejo central: ${prof.desire}`);
    if (prof.fear) lines.push(`Medo profundo: ${prof.fear}`);
    if (prof.flaw) lines.push(`Falha: ${prof.flaw}`);
    if (prof.internalArc) lines.push(`Arco interno: ${prof.internalArc}`);
    if (prof.externalArc) lines.push(`Arco externo: ${prof.externalArc}`);
  }

  if (prof.powerSource || prof.combatStyle || prof.weaknesses || (prof.abilities && prof.abilities.length > 0)) {
    lines.push('', '[HABILIDADES E LIMITES]');
    if (prof.powerSource) lines.push(`Fonte de poder: ${prof.powerSource}`);
    if (prof.combatStyle) lines.push(`Estilo: ${prof.combatStyle}`);
    if (prof.weaknesses) lines.push(`Fraquezas: ${prof.weaknesses}`);
    if (prof.abilities && prof.abilities.length > 0) {
      lines.push(
        `Poderes: ${prof.abilities
          .slice(0, 6)
          .map((a) => `${a.name}${a.description ? ` (${a.description.slice(0, 80)})` : ''}`)
          .join('; ')}`
      );
    }
  }

  if (prof.relations && prof.relations.length > 0) {
    lines.push('', '[RELAÇÕES]');
    prof.relations.slice(0, 6).forEach((r) => {
      lines.push(`- ${r.targetName} (${r.kind}, afinidade ${r.affinity}): ${r.notes || ''}`);
    });
  }

  lines.push('', '[ESTILO E DIRETRIZES DE ROLEPLAY]');
  if (prof.roleplayTone || prof.voiceTone) {
    lines.push(`Tom de voz & maneirismos: ${prof.roleplayTone || prof.voiceTone}`);
  }
  if (prof.roleplayGuidelines) {
    lines.push(`Diretrizes, postura e segredos: ${prof.roleplayGuidelines}`);
  }
  if (prof.roleplayExamples) {
    lines.push(`Exemplos de diálogo (few-shot):\n${prof.roleplayExamples}`);
  }

  const loreSnippets = collectRelatedLoreSnippets(character, ctx);
  if (loreSnippets.length > 0) {
    lines.push('', '[CONTEXTO DE LORE DO UNIVERSO]');
    loreSnippets.forEach((item) => {
      lines.push(`- ${item.title} [${item.kind}]: ${item.summary || 'Entidade do universo.'}`);
    });
  }

  if (ctx.scenario?.trim()) {
    lines.push('', `[CENÁRIO ATUAL DA CENA]\n${ctx.scenario.trim()}`);
  }

  return lines.join('\n').trim();
}

export interface GeminiContentTurn {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

export interface RoleplayApiPayload {
  systemInstruction?: { parts: Array<{ text: string }> };
  contents: GeminiContentTurn[];
  generationConfig: {
    temperature: number;
    maxOutputTokens: number;
  };
}

export function buildRoleplayApiPayload(
  model: CharacterChatModelId,
  systemPrompt: string,
  history: CharacterChatMessage[],
  latestUserMessage?: string
): RoleplayApiPayload {
  const trimmedHistory = history.slice(-MAX_ROLEPLAY_HISTORY_MESSAGES);
  const turns: GeminiContentTurn[] = trimmedHistory
    .map((m) => ({
      role: m.role,
      parts: [{ text: getActiveSwipeText(m).trim() }],
    }))
    .filter((t) => t.parts[0].text.length > 0);

  if (latestUserMessage && latestUserMessage.trim()) {
    turns.push({
      role: 'user',
      parts: [{ text: latestUserMessage.trim() }],
    });
  }

  // Ensure valid non-empty user-leading conversation for generateContent
  if (turns.length === 0) {
    turns.push({
      role: 'user',
      parts: [{ text: '*Aproximo-me e aguardo sua reação na cena.*' }],
    });
  } else if (turns[0].role === 'model') {
    turns.unshift({
      role: 'user',
      parts: [{ text: '*Início da cena.*' }],
    });
  }

  const isGemma = model.startsWith('gemma-');
  if (isGemma) {
    const gemmaInjected: GeminiContentTurn[] = [
      {
        role: 'user',
        parts: [
          {
            text: `[INSTRUÇÕES DE INTERPRETAÇÃO]\n${systemPrompt}\n\nConfirme que entendeu e permaneça 100% no personagem a partir de agora.`,
          },
        ],
      },
      {
        role: 'model',
        parts: [{ text: '*Assumo completamente a voz, memórias e postura da personagem.*' }],
      },
      ...turns,
    ];
    return {
      contents: gemmaInjected,
      generationConfig: {
        temperature: 0.85,
        maxOutputTokens: 700,
      },
    };
  }

  return {
    systemInstruction: {
      parts: [{ text: systemPrompt }],
    },
    contents: turns,
    generationConfig: {
      temperature: 0.85,
      maxOutputTokens: 700,
    },
  };
}

export interface RoleplaySegment {
  kind: 'action' | 'speech';
  text: string;
}

export function formatRoleplaySegments(rawText: string): RoleplaySegment[] {
  const input = rawText || '';
  const segments: RoleplaySegment[] = [];
  const regex = /\*([^*\n]+)\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'speech', text: input.slice(lastIndex, match.index) });
    }
    segments.push({ kind: 'action', text: match[1] });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < input.length) {
    segments.push({ kind: 'speech', text: input.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ kind: 'speech', text: input }];
}

export function formatChatExportToProse(
  characterTitle: string,
  scenario: string,
  messages: CharacterChatMessage[]
): string {
  const lines: string[] = [];
  if (scenario.trim()) {
    lines.push(`> Cenário: ${scenario.trim()}`, '');
  }
  for (const msg of messages) {
    const text = getActiveSwipeText(msg).trim();
    if (!text) continue;
    const speaker = msg.role === 'model' ? characterTitle || 'Personagem' : 'Interlocutor';
    lines.push(`**${speaker}:** ${text}`, '');
  }
  return lines.join('\n').trim();
}
