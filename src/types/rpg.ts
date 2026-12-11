export type RpgRole = 'gm' | 'player';

export type RpgGridType = 'square' | 'hex' | 'none';

export type RpgTokenAlignment = 'ally' | 'enemy' | 'neutral' | 'boss';

export type RpgTokenCondition =
  | 'caido'
  | 'atordoado'
  | 'envenenado'
  | 'oculto'
  | 'concentrando'
  | 'sangrando'
  | 'inspirado';

export interface RpgAttributeDef {
  id: string;
  name: string;
  abbr: string;
  defaultValue: number;
  /** Formula using `val`, e.g. "floor((val - 10) / 2)" or "val" */
  modifierFormula: string;
}

export interface RpgResourceDef {
  id: string;
  name: string;
  abbr: string;
  color: string;
  defaultMax: number;
}

export interface RpgSkillDef {
  id: string;
  name: string;
  attributeId: string;
  /** Roll formula supporting @attr and @bonus, e.g. "1d20 + @for + @bonus" */
  formula: string;
  category?: string;
}

export type RpgCompendiumCategory =
  | 'regra'
  | 'condicao'
  | 'item'
  | 'magia'
  | 'bestiario'
  | 'talento';

export interface RpgCompendiumEntry {
  id: string;
  title: string;
  category: RpgCompendiumCategory;
  summary: string;
  details: string;
  tags: string[];
  formula?: string;
  sourceBibleId?: string;
}

export interface RpgSystem {
  id: string;
  name: string;
  tagline: string;
  accentColor: string;
  diceDefault: string;
  attributes: RpgAttributeDef[];
  resources: RpgResourceDef[];
  skills: RpgSkillDef[];
  compendium: RpgCompendiumEntry[];
  isBuiltIn?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type RpgTokenLayer = 'map' | 'prop' | 'character' | 'drawing';

export interface RpgToken {
  id: string;
  name: string;
  x: number;
  y: number;
  size: 1 | 2 | 3;
  alignment: RpgTokenAlignment;
  hp: number;
  maxHp: number;
  color: string;
  imageUrl?: string;
  avatarSvg?: string;
  sheetId?: string;
  conditions: RpgTokenCondition[];
  hiddenFromPlayers: boolean;
  ownerId?: string;
  rotation?: number;
  scale?: number;
  layer?: RpgTokenLayer;
  parentId?: string;
}

export interface RpgSceneSubMap {
  id: string;
  name: string;
  imageUrl?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  locked?: boolean;
}

export interface RpgFogRegion {
  id: string;
  mode: 'reveal' | 'hide';
  shape: 'brush' | 'rect' | 'polygon';
  points: Array<{ x: number; y: number }>;
  radius?: number;
}

export interface RpgDrawStroke {
  id: string;
  color: string;
  width: number;
  shape: 'freehand' | 'line' | 'rect' | 'circle';
  points: Array<{ x: number; y: number }>;
  author?: string;
}

export interface RpgMapNote {
  id: string;
  x: number;
  y: number;
  title: string;
  text: string;
  gmOnly: boolean;
}

export interface RpgMapPing {
  id: string;
  x: number;
  y: number;
  color: string;
  sender: string;
  createdAt: number;
}

export interface RpgMap {
  id: string;
  name: string;
  imageUrl?: string;
  backgroundColor: string;
  width: number;
  height: number;
  gridType: RpgGridType;
  gridSize: number;
  gridColor: string;
  metersPerCell: number;
  snapToGrid: boolean;
  fogEnabled: boolean;
  fogRegions: RpgFogRegion[];
  tokens: RpgToken[];
  strokes: RpgDrawStroke[];
  notes: RpgMapNote[];
  sceneMaps?: RpgSceneSubMap[];
}

export interface RpgCharacterSheet {
  id: string;
  name: string;
  subtitle: string;
  ownerName: string;
  portraitUrl?: string;
  avatarSvg?: string;
  linkedLiteraryNoteId?: string;
  attributes: Record<string, number>;
  resources: Record<string, { current: number; max: number }>;
  skillBonuses: Record<string, number>;
  attacks: Array<{
    id: string;
    name: string;
    formula: string;
    damageFormula: string;
    notes?: string;
  }>;
  inventory: string;
  biography: string;
  gmNotes: string;
  updatedAt: string;
}

export interface RpgDiceRollDie {
  id: string;
  sides: number;
  value: number;
  sign: number;
  kept: boolean;
}

export interface RpgDiceRollResult {
  formula: string;
  total: number;
  breakdown: string;
  isCrit: boolean;
  isFumble: boolean;
  gmOnly: boolean;
  dice?: RpgDiceRollDie[];
  flatBonus?: number;
}

export interface RpgChatMessage {
  id: string;
  sender: string;
  role: RpgRole;
  kind: 'chat' | 'roll' | 'handout' | 'system';
  text: string;
  roll?: RpgDiceRollResult;
  handoutId?: string;
  createdAt: string;
}

export interface RpgInitiativeItem {
  id: string;
  tokenId?: string;
  sheetId?: string;
  name: string;
  initiative: number;
  hp: number;
  maxHp: number;
  alignment: RpgTokenAlignment;
  conditions: RpgTokenCondition[];
}

export interface RpgHandout {
  id: string;
  title: string;
  kind: 'image' | 'text' | 'clue';
  content: string;
  imageUrl?: string;
  sharedWithPlayers: boolean;
  createdAt: string;
}

export interface RpgCampaign {
  id: string;
  name: string;
  description: string;
  systemId: string;
  sessionNumber: number;
  activeMapId: string;
  maps: RpgMap[];
  sheets: RpgCharacterSheet[];
  initiative: RpgInitiativeItem[];
  activeTurnIndex: number;
  roundNumber: number;
  chatLog: RpgChatMessage[];
  handouts: RpgHandout[];
  gmScreenNotes: string;
  activeRoomId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RpgWorkspaceData {
  activeCampaignId: string | null;
  role: RpgRole;
  systems: RpgSystem[];
  campaigns: RpgCampaign[];
}
