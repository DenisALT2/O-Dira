export type UcnAnimatronicId =
  | 'freddy_php'
  | 'bonnie_sql'
  | 'chica_css'
  | 'foxy_git'
  | 'mangle_react'
  | 'spring_ts'
  | 'puppet_async'
  | 'golden_pdo'
  | 'phantom_dom'
  | 'scrap_rust'
  | 'music_docker'
  | 'endo_jwt';

export type UcnAiArchetype =
  | 'corridor_right'
  | 'corridor_left'
  | 'sprinter_left'
  | 'vent_crawler'
  | 'vent_lure'
  | 'music_box'
  | 'mask_invader'
  | 'flashlight_invader'
  | 'thermal_stalker'
  | 'noise_stalker'
  | 'camera_shy';

export type StageInstrument =
  | 'mic'
  | 'guitar'
  | 'keyboard'
  | 'drums'
  | 'keytar'
  | 'synth'
  | 'musicbox'
  | 'dj'
  | 'sax'
  | 'bass';

export interface UcnAnimatronicDef {
  id: UcnAnimatronicId;
  name: string;
  role: string;
  archetype: UcnAiArchetype;
  instrument: StageInstrument;
  color: string;
  unlockPriceQ: number;
  dayBonusQ: number;
  mechanicSummary: string;
  counterHint: string;
  route: Array<{ x: number; y: number; camId: string }>;
}

export const UCN_ANIMATRONICS: UcnAnimatronicDef[] = [
  {
    id: 'freddy_php',
    name: 'Freddy PHP',
    role: 'Vocalista · Corredor Direito',
    archetype: 'corridor_right',
    instrument: 'mic',
    color: '#D97706',
    unlockPriceQ: 0,
    dayBonusQ: 12,
    mechanicSummary: 'Avança pelo Corredor Leste até a porta direita. Olhá-lo na câmera atrasa seu avanço.',
    counterHint: 'Feche a Porta Direita (E) ou vigie nas câmeras.',
    route: [
      { x: 16, y: 3, camId: 'cam_stage' },
      { x: 17, y: 10, camId: 'cam_dining' },
      { x: 28, y: 13, camId: 'cam_east' },
      { x: 28, y: 19, camId: 'cam_east' },
      { x: 18, y: 19, camId: 'office' },
    ],
  },
  {
    id: 'bonnie_sql',
    name: 'Bonnie SQL',
    role: 'Guitarrista · Corredor Esquerdo',
    archetype: 'corridor_left',
    instrument: 'guitar',
    color: '#A855F7',
    unlockPriceQ: 0,
    dayBonusQ: 12,
    mechanicSummary: 'Avança sala a sala pelo Corredor Oeste até a porta esquerda.',
    counterHint: 'Cheque com a Luz (L) e feche a Porta Esquerda (Q).',
    route: [
      { x: 13, y: 3, camId: 'cam_stage' },
      { x: 12, y: 10, camId: 'cam_dining' },
      { x: 5, y: 13, camId: 'cam_west' },
      { x: 5, y: 19, camId: 'cam_west' },
      { x: 14, y: 19, camId: 'office' },
    ],
  },
  {
    id: 'chica_css',
    name: 'Chica CSS',
    role: 'Tecladista · Cozinha & Leste',
    archetype: 'corridor_right',
    instrument: 'keyboard',
    color: '#FACC15',
    unlockPriceQ: 0,
    dayBonusQ: 12,
    mechanicSummary: 'Passa pela Cozinha antes de descer pelo Corredor Leste até a porta direita.',
    counterHint: 'Feche a Porta Direita (E) quando aparecer no corredor.',
    route: [
      { x: 20, y: 3, camId: 'cam_stage' },
      { x: 5, y: 6, camId: 'cam_kitchen' },
      { x: 21, y: 11, camId: 'cam_dining' },
      { x: 28, y: 18, camId: 'cam_east' },
      { x: 18, y: 19, camId: 'office' },
    ],
  },
  {
    id: 'foxy_git',
    name: 'Foxy Git',
    role: 'Baterista · Sprint Oeste',
    archetype: 'sprinter_left',
    instrument: 'drums',
    color: '#EF4444',
    unlockPriceQ: 0,
    dayBonusQ: 14,
    mechanicSummary: 'Corredor Rápido! Dispara pelo Corredor Oeste em alta velocidade quando sai dos bastidores.',
    counterHint: 'Reflexo rápido na Porta Esquerda (Q) ao ouvir passos!',
    route: [
      { x: 28, y: 5, camId: 'cam_backstage' },
      { x: 10, y: 8, camId: 'cam_dining' },
      { x: 5, y: 16, camId: 'cam_west' },
      { x: 14, y: 19, camId: 'office' },
    ],
  },
  {
    id: 'mangle_react',
    name: 'Mangle React',
    role: 'Keytar · Duto de Ventilação',
    archetype: 'vent_crawler',
    instrument: 'keytar',
    color: '#EC4899',
    unlockPriceQ: 220,
    dayBonusQ: 18,
    mechanicSummary: 'Rasteja silenciosamente pelo sistema de dutos até o escritório.',
    counterHint: 'Acompanhe no Radar do Duto e feche a Comporta do Duto (V).',
    route: [
      { x: 28, y: 5, camId: 'cam_backstage' },
      { x: 22, y: 12, camId: 'cam_dining' },
      { x: 16, y: 16, camId: 'office' },
    ],
  },
  {
    id: 'spring_ts',
    name: 'Spring TS',
    role: 'Sintetizador · Duto + Isca Sonora',
    archetype: 'vent_lure',
    instrument: 'synth',
    color: '#22C55E',
    unlockPriceQ: 280,
    dayBonusQ: 20,
    mechanicSummary: 'Avança pelos dutos, mas é atraído para longe pela Isca Sonora nas câmeras.',
    counterHint: 'Use a Isca Sonora nas câmeras ou feche a Comporta do Duto (V).',
    route: [
      { x: 5, y: 6, camId: 'cam_kitchen' },
      { x: 12, y: 14, camId: 'cam_dining' },
      { x: 16, y: 16, camId: 'office' },
    ],
  },
  {
    id: 'puppet_async',
    name: 'Puppet Async',
    role: 'Caixa Musical · Salão',
    archetype: 'music_box',
    instrument: 'musicbox',
    color: '#6366F1',
    unlockPriceQ: 320,
    dayBonusQ: 22,
    mechanicSummary: 'Fica contido pela Caixa de Música na CAM 1B. Se a corda acabar, ataca direto!',
    counterHint: 'Abra as Câmeras (C) e segure/clique em Dar Corda na Caixa.',
    route: [
      { x: 16, y: 9, camId: 'cam_dining' },
      { x: 16, y: 18, camId: 'office' },
    ],
  },
  {
    id: 'golden_pdo',
    name: 'Golden PDO',
    role: 'Vocalista Dourado · Invasor',
    archetype: 'mask_invader',
    instrument: 'mic',
    color: '#FDE047',
    unlockPriceQ: 360,
    dayBonusQ: 24,
    mechanicSummary: 'Teleporta-se direto para dentro do escritório piscando as luzes!',
    counterHint: 'Coloque a Máscara (M) rapidamente até ele desaparecer.',
    route: [{ x: 16, y: 19, camId: 'office' }],
  },
  {
    id: 'phantom_dom',
    name: 'Phantom DOM',
    role: 'Baixista · Lanterna',
    archetype: 'flashlight_invader',
    instrument: 'bass',
    color: '#10B981',
    unlockPriceQ: 300,
    dayBonusQ: 18,
    mechanicSummary: 'Surge nas sombras do escritório drenando bateria e causando estática.',
    counterHint: 'Mire/ligue a Lanterna (F) para dissipá-lo.',
    route: [{ x: 15, y: 20, camId: 'office' }],
  },
  {
    id: 'scrap_rust',
    name: 'Scrap Rust',
    role: 'Percussão · Sensível ao Calor',
    archetype: 'thermal_stalker',
    instrument: 'drums',
    color: '#F97316',
    unlockPriceQ: 340,
    dayBonusQ: 22,
    mechanicSummary: 'Fica 3x mais rápido quando a temperatura do escritório passa de 30°C!',
    counterHint: 'Ligue o Ventilador (1) ou AC (2) para manter o escritório frio.',
    route: [
      { x: 5, y: 6, camId: 'cam_kitchen' },
      { x: 5, y: 18, camId: 'cam_west' },
      { x: 14, y: 19, camId: 'office' },
    ],
  },
  {
    id: 'music_docker',
    name: 'DJ Docker',
    role: 'DJ · Sensível a Ruído',
    archetype: 'noise_stalker',
    instrument: 'dj',
    color: '#38BDF8',
    unlockPriceQ: 380,
    dayBonusQ: 25,
    mechanicSummary: 'Irrita-se quando o medidor de Ruído sobe (portas, gerador ou ventilador forte).',
    counterHint: 'Ative a Ventilação Silenciosa (3) e evite deixar portas fechadas sem necessidade.',
    route: [
      { x: 28, y: 5, camId: 'cam_backstage' },
      { x: 28, y: 18, camId: 'cam_east' },
      { x: 18, y: 19, camId: 'office' },
    ],
  },
  {
    id: 'endo_jwt',
    name: 'Endo JWT',
    role: 'Saxofonista · Tímido de Câmera',
    archetype: 'camera_shy',
    instrument: 'sax',
    color: '#94A3B8',
    unlockPriceQ: 420,
    dayBonusQ: 26,
    mechanicSummary: 'Avança quando NÃO é observado e recua ao ouvir a Isca Sonora.',
    counterHint: 'Vigie nas câmeras ou use Isca Sonora + Porta.',
    route: [
      { x: 16, y: 3, camId: 'cam_stage' },
      { x: 16, y: 11, camId: 'cam_dining' },
      { x: 28, y: 16, camId: 'cam_east' },
      { x: 18, y: 19, camId: 'office' },
    ],
  },
];

export const UCN_ANIMATRONIC_MAP = new Map<UcnAnimatronicId, UcnAnimatronicDef>(
  UCN_ANIMATRONICS.map((a) => [a.id, a])
);

export interface UcnPresetDef {
  id: string;
  label: string;
  desc: string;
  levels: Partial<Record<UcnAnimatronicId, number>>;
}

export const UCN_PRESETS: UcnPresetDef[] = [
  {
    id: 'classica',
    label: 'Noite Clássica',
    desc: 'Os 4 clássicos no nível 5.',
    levels: { freddy_php: 5, bonnie_sql: 5, chica_css: 5, foxy_git: 5 },
  },
  {
    id: 'dutos',
    label: 'Caos nos Dutos',
    desc: 'Ventilação, calor e ruído no nível 10.',
    levels: { mangle_react: 10, spring_ts: 10, scrap_rust: 10, music_docker: 10 },
  },
  {
    id: 'show_completo',
    label: 'Show Completo',
    desc: '8 animatrônicos no nível 8.',
    levels: {
      freddy_php: 8,
      bonnie_sql: 8,
      chica_css: 8,
      foxy_git: 8,
      mangle_react: 8,
      puppet_async: 8,
      golden_pdo: 8,
      scrap_rust: 8,
    },
  },
  {
    id: 'pesadelo_20',
    label: 'Pesadelo Tudo no 20',
    desc: 'Todos os animatrônicos desbloqueados na dificuldade máxima (20)!',
    levels: {
      freddy_php: 20,
      bonnie_sql: 20,
      chica_css: 20,
      foxy_git: 20,
      mangle_react: 20,
      spring_ts: 20,
      puppet_async: 20,
      golden_pdo: 20,
      phantom_dom: 20,
      scrap_rust: 20,
      music_docker: 20,
      endo_jwt: 20,
    },
  },
];

export interface PizzeriaUpgradeCatalogItem {
  key: 'stageLevel' | 'tablesLevel' | 'kitchenLevel' | 'securityLevel' | 'autoStaff';
  name: string;
  desc: string;
  maxLevel: number;
  basePriceQ: number;
  stepPriceQ: number;
}

export const PIZZERIA_UPGRADES_CATALOG: PizzeriaUpgradeCatalogItem[] = [
  {
    key: 'stageLevel',
    name: 'Palco Neon & Áudio',
    desc: 'Aumenta a receita diurna do show (+30% Q$ por cliente) e luzes sincronizadas.',
    maxLevel: 3,
    basePriceQ: 240,
    stepPriceQ: 260,
  },
  {
    key: 'tablesLevel',
    name: 'Salão & Mesas VIP',
    desc: 'Atrai mais clientes simultâneos e acelera estrelas de reputação.',
    maxLevel: 3,
    basePriceQ: 220,
    stepPriceQ: 240,
  },
  {
    key: 'kitchenLevel',
    name: 'Forno Turbo & Cardápio',
    desc: 'Aumenta o valor das pizzas e gera mais Pizzas Especiais para seus Pokémon!',
    maxLevel: 3,
    basePriceQ: 260,
    stepPriceQ: 280,
  },
  {
    key: 'securityLevel',
    name: 'Gerador & Portas Econômicas',
    desc: 'Reduz o consumo de bateria na UCN noturna (-12% por nível).',
    maxLevel: 3,
    basePriceQ: 300,
    stepPriceQ: 320,
  },
  {
    key: 'autoStaff',
    name: 'Garçom Automático',
    desc: 'Atende pedidos nas mesas automaticamente durante o modo diurno!',
    maxLevel: 1,
    basePriceQ: 550,
    stepPriceQ: 0,
  },
];

export interface DayStageTrack {
  id: string;
  title: string;
  bpm: number;
  minPopularity: number;
}

export const DAY_STAGE_TRACKS: DayStageTrack[] = [
  { id: 'php_classic', title: 'PHP Extreme Showtime', bpm: 118, minPopularity: 0 },
  { id: 'quime_groove', title: 'Quimê Synthwave', bpm: 128, minPopularity: 0 },
  { id: 'fnf_encore', title: 'Batalha FNF Encore (FNF Slá)', bpm: 142, minPopularity: 1 },
  { id: 'fnf_boss', title: 'Overdrive Neon (FNF Slá Lv.3)', bpm: 156, minPopularity: 3 },
];

export function calculateUcnTargetScore(levels: Record<string, number>): number {
  let sum = 0;
  for (const def of UCN_ANIMATRONICS) {
    const lv = Math.max(0, Math.min(20, levels[def.id] ?? 0));
    sum += lv * 10;
  }
  return sum;
}

export function calculateUcnRewardQ(targetScore: number): number {
  if (targetScore <= 0) return 60;
  return Math.round(90 + targetScore * 0.65);
}
