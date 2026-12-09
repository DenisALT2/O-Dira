import type { CustomTemplate, EditorMode, EntityType, NoteBlock, VaultNote } from '../types/vault';
import { generateId } from '../utils/vaultLogic';

export interface NoteTemplate {
  id: string;
  label: string;
  type: EntityType;
  description: string;
  supertags: string[];
  defaultPapel?: string;
  buildBlocks: (vars: { title: string; universeName: string; date: string }) => NoteBlock[];
}

export const NOTE_TEMPLATES: NoteTemplate[] = [
  {
    id: 'tpl_mundo',
    label: 'Mundo ou Reino',
    type: 'mundo',
    description: 'Geografia, clima, política, cultura e leis naturais.',
    supertags: ['Cenário', 'Geografia'],
    defaultPapel: 'Região principal',
    buildBlocks: ({ title }) => [
      { id: generateId('b'), type: 'h2', content: 'Visão geral', indent: 0 },
      {
        id: generateId('b'),
        type: 'paragraph',
        content: `Resumo essencial sobre ${title}, seu papel no equilíbrio do universo e atmosfera dominante.`,
        indent: 0,
      },
      { id: generateId('b'), type: 'h2', content: 'Geografia e clima', indent: 0 },
      { id: generateId('b'), type: 'bullet', content: 'Fronteiras e biomas predominantes', indent: 0 },
      { id: generateId('b'), type: 'bullet', content: 'Rotas comerciais e recursos estratégicos', indent: 0 },
      { id: generateId('b'), type: 'h2', content: 'Sociedade e governo', indent: 0 },
      {
        id: generateId('b'),
        type: 'paragraph',
        content: 'Estrutura de poder, casas influentes, leis e tensões internas.',
        indent: 0,
      },
      { id: generateId('b'), type: 'h2', content: 'Pendências de desenvolvimento', indent: 0 },
      {
        id: generateId('b'),
        type: 'task',
        content: 'Marcar principais cidades no atlas',
        checked: false,
        indent: 0,
      },
    ],
  },
  {
    id: 'tpl_personagem',
    label: 'Personagem detalhado',
    type: 'personagem',
    description: 'Biografia, motivações, aparência, vínculos e arco narrativo.',
    supertags: ['Elenco'],
    defaultPapel: 'Coadjuvante',
    buildBlocks: ({ title }) => [
      { id: generateId('b'), type: 'h2', content: 'Identidade e presença', indent: 0 },
      {
        id: generateId('b'),
        type: 'paragraph',
        content: `Primeira impressão de ${title}, gestos marcantes, voz e traços físicos.`,
        indent: 0,
      },
      { id: generateId('b'), type: 'h2', content: 'Motivações e conflitos', indent: 0 },
      { id: generateId('b'), type: 'bullet', content: 'Desejo explícito:', indent: 0 },
      { id: generateId('b'), type: 'bullet', content: 'Temor oculto ou falha trágica:', indent: 0 },
      { id: generateId('b'), type: 'bullet', content: 'Segredo guardado:', indent: 0 },
      { id: generateId('b'), type: 'h2', content: 'Vínculos e linhagem', indent: 0 },
      {
        id: generateId('b'),
        type: 'paragraph',
        content: 'Conecte aqui aliados, rivais ou familiares usando [[Nome]].',
        indent: 0,
      },
      { id: generateId('b'), type: 'h2', content: 'Arco narrativo', indent: 0 },
      { id: generateId('b'), type: 'quote', content: 'Frase ou lema característico.', indent: 0 },
      {
        id: generateId('b'),
        type: 'task',
        content: 'Adicionar personagem à árvore genealógica',
        checked: false,
        indent: 0,
      },
    ],
  },
  {
    id: 'tpl_historia',
    label: 'História ou Capítulo',
    type: 'historia',
    description: 'Sinopse, elenco em cena, escaleta e rascunho em prosa.',
    supertags: ['Narrativa'],
    defaultPapel: 'Capítulo',
    buildBlocks: () => [
      {
        id: generateId('b'),
        type: 'callout',
        content: 'Objetivo dramático: o que muda entre a primeira e a última cena?',
        indent: 0,
      },
      { id: generateId('b'), type: 'h2', content: 'Escaleta de cenas', indent: 0 },
      { id: generateId('b'), type: 'numbered', content: 'Abertura — gancho e ambientação', indent: 0 },
      { id: generateId('b'), type: 'numbered', content: 'Complicação — choque de interesses', indent: 0 },
      { id: generateId('b'), type: 'numbered', content: 'Virada — consequência irreversível', indent: 0 },
      { id: generateId('b'), type: 'h2', content: 'Manuscrito', indent: 0 },
      { id: generateId('b'), type: 'paragraph', content: '', indent: 0 },
    ],
  },
  {
    id: 'tpl_lugar',
    label: 'Localização',
    type: 'lugar',
    description: 'Cidade, porto, ruína ou santuário ligado ao mapa.',
    supertags: ['Geografia'],
    defaultPapel: 'Assentamento',
    buildBlocks: () => [
      { id: generateId('b'), type: 'h2', content: 'Arquitetura e atmosfera', indent: 0 },
      { id: generateId('b'), type: 'paragraph', content: 'Sons, cheiros, luz e marcos visuais.', indent: 0 },
      { id: generateId('b'), type: 'h2', content: 'Pontos de interesse', indent: 0 },
      { id: generateId('b'), type: 'bullet', content: 'Marco principal', indent: 0 },
      { id: generateId('b'), type: 'h2', content: 'História local', indent: 0 },
      { id: generateId('b'), type: 'paragraph', content: 'Fundação, eventos marcantes e rumores.', indent: 0 },
    ],
  },
  {
    id: 'tpl_faccao',
    label: 'Facção ou Casa',
    type: 'faccao',
    description: 'Ordem, guilda, dinastia ou organização política.',
    supertags: ['Política'],
    defaultPapel: 'Organização',
    buildBlocks: () => [
      { id: generateId('b'), type: 'h2', content: 'Doutrina e propósito', indent: 0 },
      { id: generateId('b'), type: 'paragraph', content: 'Insígnia, lema e objetivos declarados.', indent: 0 },
      { id: generateId('b'), type: 'h2', content: 'Hierarquia e membros', indent: 0 },
      {
        id: generateId('b'),
        type: 'table',
        content: '',
        indent: 0,
        tableData: [
          ['Cargo', 'Responsável', 'Função'],
          ['Liderança', '[[Definir]]', 'Comando supremo'],
          ['Conselho', '—', 'Estratégia e finanças'],
        ],
      },
    ],
  },
  {
    id: 'tpl_artefato',
    label: 'Artefato ou Sistema',
    type: 'artefato',
    description: 'Relíquia, tecnologia, sistema de magia ou língua.',
    supertags: ['Lore'],
    defaultPapel: 'Elemento central',
    buildBlocks: () => [
      { id: generateId('b'), type: 'h2', content: 'Origem e forma', indent: 0 },
      { id: generateId('b'), type: 'paragraph', content: 'Material, aparência e criadores.', indent: 0 },
      { id: generateId('b'), type: 'h2', content: 'Regras e limitações', indent: 0 },
      { id: generateId('b'), type: 'bullet', content: 'Custo de uso ou restrição física:', indent: 0 },
      { id: generateId('b'), type: 'bullet', content: 'Consequências narrativas:', indent: 0 },
    ],
  },
  {
    id: 'tpl_diario',
    label: 'Nota diária de escrita',
    type: 'diario',
    description: 'Registro diário de ideias, meta de palavras e revisões.',
    supertags: ['Diário'],
    buildBlocks: ({ date, universeName }) => [
      {
        id: generateId('b'),
        type: 'paragraph',
        content: `Sessão de criação em ${universeName} (${date}).`,
        indent: 0,
      },
      { id: generateId('b'), type: 'h2', content: 'Foco do dia', indent: 0 },
      { id: generateId('b'), type: 'task', content: 'Avançar rascunho do capítulo ativo', checked: false, indent: 0 },
      { id: generateId('b'), type: 'h2', content: 'Notas rápidas e descobertas', indent: 0 },
      { id: generateId('b'), type: 'bullet', content: '', indent: 0 },
    ],
  },
  {
    id: 'tpl_rpg',
    label: 'Campanha / Ficha RPG',
    type: 'historia',
    description: 'Mesa de RPG, regras da casa, ganchos de sessão, NPCs e encontros.',
    supertags: ['RPG', 'Campanha'],
    defaultPapel: 'Campanha RPG',
    buildBlocks: ({ title }) => [
      { id: generateId('b'), type: 'h2', content: `Premissa de ${title}`, indent: 0 },
      {
        id: generateId('b'),
        type: 'paragraph',
        content: 'Tom da mesa, nível inicial, sistema de regras e conflito central.',
        indent: 0,
      },
      { id: generateId('b'), type: 'h2', content: 'Grupo & Atributos', indent: 0 },
      {
        id: generateId('b'),
        type: 'table',
        content: '',
        indent: 0,
        tableData: [
          ['Personagem', 'Classe / Papel', 'Motivação'],
          ['Jogador 1', '—', '—'],
          ['Jogador 2', '—', '—'],
        ],
      },
      { id: generateId('b'), type: 'h2', content: 'Ganchos e Próxima Sessão', indent: 0 },
      { id: generateId('b'), type: 'task', content: 'Definir encontro inicial e mapa tático', checked: false, indent: 0 },
    ],
  },
  {
    id: 'tpl_nota',
    label: 'Nota em branco',
    type: 'nota',
    description: 'Folha limpa para prosa ou outliner livre.',
    supertags: [],
    buildBlocks: () => [{ id: generateId('b'), type: 'paragraph', content: '', indent: 0 }],
  },
];

export function buildAllTemplates(customTemplates: CustomTemplate[] = []): NoteTemplate[] {
  const customMapped: NoteTemplate[] = customTemplates.map((ct) => ({
    id: ct.id,
    label: ct.label,
    type: ct.type,
    description: ct.description,
    supertags: [...ct.supertags],
    buildBlocks: () => {
      if (!ct.headings || ct.headings.length === 0) {
        return [{ id: generateId('b'), type: 'paragraph', content: '', indent: 0 }];
      }
      const list: NoteBlock[] = [];
      for (const heading of ct.headings) {
        list.push({ id: generateId('b'), type: 'h2', content: heading, indent: 0 });
        list.push({ id: generateId('b'), type: 'paragraph', content: '', indent: 0 });
      }
      return list;
    },
  }));
  return [...NOTE_TEMPLATES, ...customMapped];
}

export function createNoteFromTemplate(
  template: NoteTemplate,
  opts: {
    universeId: string;
    universeName: string;
    title: string;
    date?: string;
    journalDate?: string;
    defaultMode?: EditorMode;
  }
): VaultNote {
  const now = new Date().toISOString();
  const dateLabel =
    opts.date ||
    new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  return {
    id: generateId('note'),
    universeId: opts.universeId,
    title: opts.title.trim() || 'Sem título',
    aliases: [],
    type: template.type,
    supertags: [...template.supertags],
    summary: '',
    editorMode: opts.defaultMode || 'documento',
    blocks: template.buildBlocks({
      title: opts.title.trim() || 'Sem título',
      universeName: opts.universeName,
      date: dateLabel,
    }),
    properties: {
      status: 'rascunho',
      mundoNome: opts.universeName,
      importancia: 3,
      papel: template.defaultPapel,
      custom: {},
    },
    journalDate: opts.journalDate,
    snapshots: [],
    createdAt: now,
    updatedAt: now,
  };
}
