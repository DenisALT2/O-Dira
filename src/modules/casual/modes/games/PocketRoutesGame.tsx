import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Award,
  BookOpen,
  Compass,
  HardDrive,
  Heart,
  Loader2,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Swords,
  X,
} from 'lucide-react';
import { casualSfx } from '../../../../shared/utils/casualAudio';
import { generateAiJson, useAiAvailability } from '../../../../services/aiService';
import {
  parsePocketEncounterJson,
  type ParsedPocketChoice,
  type ParsedPocketEncounter,
} from '../../../../shared/utils/aiJsonLogic';
import { AccessibleTooltip } from '../../../../shared/ui';
import { GameAiToggle } from '../../shared/GameAiToggle';
import {
  KANTO_151,
  ROUTE_MAPS,
  ROUTE_ORDER,
  TYPE_COLORS,
  awardXpToMonster,
  calcBattleDamage,
  calculateCatchChance,
  chooseStarter,
  createInitialPocketState,
  createMonsterInstance,
  getEffectiveRouteGrid,
  getSpecies,
  getTypeMultiplier,
  healParty,
  movePlayerOnRoute,
  travelToRoute,
  type MonsterInstance,
  type MonsterMove,
  type PocketGameState,
  type RouteBiome,
  type RouteMapId,
} from '../../../../shared/utils/pocketRoutesLogic';
import { KantoSpriteRenderer, PokeballIconSvg } from './KantoSpriteRenderer';

interface KantoGymDef {
  id: string;
  city: string;
  leader: string;
  badgeName: string;
  badgeColor: string;
  preDialogue: string;
  postDialogue: string;
  rewardCoins: number;
  team: Array<{ speciesId: string; level: number }>;
}

const KANTO_GYMS: KantoGymDef[] = [
  {
    id: 'gym_pewter',
    city: 'Pewter City',
    leader: 'Brock',
    badgeName: 'Insígnia Rocha',
    badgeColor: '#A8A29E',
    preDialogue: 'Brock: "Minha defesa de pedra é impenetrável! Mostre a força do seu time!"',
    postDialogue: 'Brock: "Impressionante! Você rachou minha defesa. Leve a Insígnia Rocha!"',
    rewardCoins: 350,
    team: [
      { speciesId: 'geodude', level: 10 },
      { speciesId: 'onix', level: 12 },
    ],
  },
  {
    id: 'gym_cerulean',
    city: 'Cerulean City',
    leader: 'Misty',
    badgeName: 'Insígnia Cascata',
    badgeColor: '#38BDF8',
    preDialogue: 'Misty: "Meus Pokémon de Água vão lavar sua estratégia da arena!"',
    postDialogue: 'Misty: "Você surfou nas minhas ondas com maestria! Aqui está a Insígnia Cascata!"',
    rewardCoins: 450,
    team: [
      { speciesId: 'staryu', level: 16 },
      { speciesId: 'starmie', level: 19 },
    ],
  },
  {
    id: 'gym_vermilion',
    city: 'Vermilion City',
    leader: 'Lt. Surge',
    badgeName: 'Insígnia Trovão',
    badgeColor: '#FACC15',
    preDialogue: 'Lt. Surge: "Ei, recruta! Vamos ver se você aguenta a alta voltagem de Vermilion!"',
    postDialogue: 'Lt. Surge: "Chocante! Você resistiu à tempestade. A Insígnia Trovão é sua!"',
    rewardCoins: 550,
    team: [
      { speciesId: 'voltorb', level: 21 },
      { speciesId: 'pikachu', level: 22 },
      { speciesId: 'raichu', level: 25 },
    ],
  },
  {
    id: 'gym_celadon',
    city: 'Celadon City',
    leader: 'Erika',
    badgeName: 'Insígnia Arco-Íris',
    badgeColor: '#4ADE80',
    preDialogue: 'Erika: "A natureza é bela, mas também implacável. Aceite meu desafio!"',
    postDialogue: 'Erika: "Que batalha encantadora! Aceite com honra a Insígnia Arco-Íris."',
    rewardCoins: 650,
    team: [
      { speciesId: 'victreebel', level: 28 },
      { speciesId: 'tangela', level: 28 },
      { speciesId: 'vileplume', level: 30 },
    ],
  },
  {
    id: 'gym_saffron',
    city: 'Saffron City',
    leader: 'Sabrina',
    badgeName: 'Insígnia Pântano',
    badgeColor: '#E879F9',
    preDialogue: 'Sabrina: "Eu já previ sua chegada há três anos. Consegue mudar seu destino?"',
    postDialogue: 'Sabrina: "Seu vínculo superou minhas previsões. Receba a Insígnia Pântano."',
    rewardCoins: 800,
    team: [
      { speciesId: 'kadabra', level: 36 },
      { speciesId: 'mrmime', level: 37 },
      { speciesId: 'alakazam', level: 40 },
    ],
  },
  {
    id: 'gym_viridian',
    city: 'Viridian City',
    leader: 'Giovanni',
    badgeName: 'Insígnia Terra',
    badgeColor: '#F97316',
    preDialogue: 'Giovanni: "Então chegou até mim. Testarei o poder absoluto da Terra contra você!"',
    postDialogue: 'Giovanni: "Você provou ser digno da Liga Kanto. Tome a Insígnia Terra!"',
    rewardCoins: 1000,
    team: [
      { speciesId: 'rhyhorn', level: 42 },
      { speciesId: 'dugtrio', level: 43 },
      { speciesId: 'nidoking', level: 46 },
    ],
  },
];

interface PocketRoutesGameProps {
  bestDexCaught: number;
  onRecordDexCaught: (caughtCount: number) => void;
}

const STORAGE_KEY = 'odira_pocket_routes_kanto151_v2';
const SHINY_STORAGE_KEY = 'odira_pocket_routes_shiny_v1';
const SHINY_CHANCE = 1 / 32;

interface ShinyRegistry {
  uids: string[];
  speciesIds: string[];
}

function loadShinyRegistry(): ShinyRegistry {
  try {
    const raw = localStorage.getItem(SHINY_STORAGE_KEY);
    if (!raw) return { uids: [], speciesIds: [] };
    const parsed = JSON.parse(raw) as Partial<ShinyRegistry>;
    return {
      uids: Array.isArray(parsed.uids) ? parsed.uids.filter((v): v is string => typeof v === 'string') : [],
      speciesIds: Array.isArray(parsed.speciesIds)
        ? parsed.speciesIds.filter((v): v is string => typeof v === 'string')
        : [],
    };
  } catch {
    return { uids: [], speciesIds: [] };
  }
}

interface BiomeTheme {
  groundA: string;
  groundB: string;
  path: string;
  pathEdge: string;
  wallBase: string;
  wallTop: string;
  wallHi: string;
  tallGrassBg: string;
  tallGrassBlade: string;
  waterA: string;
  waterB: string;
  particleColor: string;
  skyGrad: string;
  horizonColor: string;
  platformGrad: string;
}

const BIOME_THEMES: Record<RouteBiome, BiomeTheme> = {
  meadow: {
    groundA: '#5CA44E',
    groundB: '#539946',
    path: '#DFC08B',
    pathEdge: '#C29D63',
    wallBase: '#1F4727',
    wallTop: '#2E6937',
    wallHi: '#46924E',
    tallGrassBg: '#377330',
    tallGrassBlade: '#86EFAC',
    waterA: '#0284C7',
    waterB: '#38BDF8',
    particleColor: 'rgba(254, 249, 195, 0.55)',
    skyGrad: 'from-[#1D4E78] via-[#3A7D8C] to-[#2B6842]',
    horizonColor: '#1E4A36',
    platformGrad: 'from-emerald-600/80 to-emerald-950/90',
  },
  forest: {
    groundA: '#468740',
    groundB: '#3E7A38',
    path: '#CEAE79',
    pathEdge: '#AA8954',
    wallBase: '#16351E',
    wallTop: '#22522C',
    wallHi: '#397B44',
    tallGrassBg: '#275925',
    tallGrassBlade: '#6EE7B7',
    waterA: '#0369A1',
    waterB: '#38BDF8',
    particleColor: 'rgba(187, 247, 208, 0.5)',
    skyGrad: 'from-[#163C38] via-[#265D46] to-[#1D482A]',
    horizonColor: '#143324',
    platformGrad: 'from-emerald-700/80 to-emerald-950/90',
  },
  cave: {
    groundA: '#645D57',
    groundB: '#5B544F',
    path: '#8C7F73',
    pathEdge: '#6E6359',
    wallBase: '#292524',
    wallTop: '#44403C',
    wallHi: '#57534E',
    tallGrassBg: '#4A433D',
    tallGrassBlade: '#D6D3D1',
    waterA: '#1E40AF',
    waterB: '#60A5FA',
    particleColor: 'rgba(214, 211, 209, 0.4)',
    skyGrad: 'from-[#1C1917] via-[#352F2B] to-[#292524]',
    horizonColor: '#1C1917',
    platformGrad: 'from-stone-500/80 to-stone-900/90',
  },
  coast: {
    groundA: '#4E9A68',
    groundB: '#468E5F',
    path: '#F1D9A8',
    pathEdge: '#D8B97F',
    wallBase: '#1B4942',
    wallTop: '#2A6D63',
    wallHi: '#42998A',
    tallGrassBg: '#2B6E4E',
    tallGrassBlade: '#6EE7B7',
    waterA: '#0369A1',
    waterB: '#7DD3FC',
    particleColor: 'rgba(186, 230, 253, 0.55)',
    skyGrad: 'from-[#0C4A6E] via-[#0284C7] to-[#1E5963]',
    horizonColor: '#0E445A',
    platformGrad: 'from-cyan-600/75 to-slate-900/90',
  },
  electric: {
    groundA: '#4E5D52',
    groundB: '#455449',
    path: '#94A3B8',
    pathEdge: '#64748B',
    wallBase: '#1E293B',
    wallTop: '#334155',
    wallHi: '#475569',
    tallGrassBg: '#37473D',
    tallGrassBlade: '#FDE047',
    waterA: '#0284C7',
    waterB: '#38BDF8',
    particleColor: 'rgba(250, 204, 21, 0.65)',
    skyGrad: 'from-[#172554] via-[#1E3A5F] to-[#263238]',
    horizonColor: '#111827',
    platformGrad: 'from-amber-500/55 to-slate-900/90',
  },
  ghost: {
    groundA: '#43385A',
    groundB: '#3B3050',
    path: '#7C6D91',
    pathEdge: '#5B4E70',
    wallBase: '#1E1630',
    wallTop: '#31244D',
    wallHi: '#4B3873',
    tallGrassBg: '#2E2245',
    tallGrassBlade: '#C4B5FD',
    waterA: '#3730A3',
    waterB: '#818CF8',
    particleColor: 'rgba(196, 181, 253, 0.55)',
    skyGrad: 'from-[#1A1033] via-[#311B5C] to-[#1F1638]',
    horizonColor: '#140C29',
    platformGrad: 'from-violet-600/70 to-slate-950/90',
  },
  ice_volcano: {
    groundA: '#546E7A',
    groundB: '#4A626D',
    path: '#C7A98B',
    pathEdge: '#9D7D62',
    wallBase: '#27272A',
    wallTop: '#522E2E',
    wallHi: '#B45309',
    tallGrassBg: '#3F4F5A',
    tallGrassBlade: '#93C5FD',
    waterA: '#0EA5E9',
    waterB: '#E0F2FE',
    particleColor: 'rgba(251, 146, 60, 0.6)',
    skyGrad: 'from-[#1E293B] via-[#5C2626] to-[#2A2029]',
    horizonColor: '#1F151A',
    platformGrad: 'from-orange-600/65 to-slate-950/90',
  },
  victory: {
    groundA: '#4A5568',
    groundB: '#414B5C',
    path: '#D6B882',
    pathEdge: '#B08F57',
    wallBase: '#1A202C',
    wallTop: '#3B2F63',
    wallHi: '#6366F1',
    tallGrassBg: '#323A52',
    tallGrassBlade: '#A5B4FC',
    waterA: '#1D4ED8',
    waterB: '#93C5FD',
    particleColor: 'rgba(165, 180, 252, 0.6)',
    skyGrad: 'from-[#0F172A] via-[#312E81] to-[#1E1B4B]',
    horizonColor: '#0F172A',
    platformGrad: 'from-indigo-600/75 to-slate-950/90',
  },
};

function BiomeBackdropSvg({ biome, horizonColor }: { biome: RouteBiome; horizonColor: string }) {
  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
      viewBox="0 0 640 300"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {biome === 'forest' && (
        <g>
          {/* Filtered canopy sunbeams */}
          <polygon points="110,0 185,0 130,300 45,300" fill="rgba(254,249,195,0.08)" />
          <polygon points="360,0 440,0 380,300 280,300" fill="rgba(187,247,208,0.07)" />
          {/* Distant forest ridge */}
          <path d="M0 300 L0 195 Q110 155 230 185 T470 170 T640 190 L640 300 Z" fill={horizonColor} opacity="0.55" />
          {/* Pine & oak silhouettes */}
          {[35, 115, 205, 430, 520, 595].map((tx, idx) => (
            <g key={tx} opacity={idx % 2 === 0 ? 0.55 : 0.42}>
              <rect x={tx - 6} y={185} width={12} height={95} fill="#0F2417" />
              <polygon points={`${tx},92 ${tx - 38},195 ${tx + 38},195`} fill="#143622" />
              <polygon points={`${tx},122 ${tx - 44},215 ${tx + 44},215`} fill="#1A472B" />
            </g>
          ))}
          <circle cx="155" cy="140" r="3" fill="#FEF08A" opacity="0.6" />
          <circle cx="480" cy="115" r="2.5" fill="#A7F3D0" opacity="0.65" />
          <circle cx="315" cy="95" r="2" fill="#FEF08A" opacity="0.5" />
        </g>
      )}

      {biome === 'meadow' && (
        <g>
          <circle cx="520" cy="58" r="32" fill="rgba(254,240,138,0.22)" />
          <circle cx="520" cy="58" r="19" fill="rgba(254,249,195,0.45)" />
          <ellipse cx="140" cy="58" rx="46" ry="14" fill="rgba(255,255,255,0.12)" />
          <ellipse cx="320" cy="44" rx="58" ry="16" fill="rgba(255,255,255,0.1)" />
          <path d="M0 300 L0 198 Q140 142 290 186 T640 174 L640 300 Z" fill={horizonColor} opacity="0.45" />
          <path d="M0 300 L0 226 Q170 188 350 218 T640 205 L640 300 Z" fill="#173D26" opacity="0.6" />
        </g>
      )}

      {biome === 'cave' && (
        <g>
          {/* Ceiling stalactites */}
          <polygon points="0,0 640,0 640,42 575,92 520,38 450,82 390,34 310,98 250,36 165,86 110,30 45,78 0,48" fill="#141110" opacity="0.82" />
          {/* Cavern walls & stalagmites */}
          <path d="M0 300 L0 170 L65 215 L125 148 L195 225 L310 192 L435 225 L515 152 L585 205 L640 165 L640 300 Z" fill={horizonColor} opacity="0.72" />
          {/* Glowing mineral crystals */}
          <polygon points="82,226 94,186 106,226" fill="#38BDF8" opacity="0.45" />
          <polygon points="98,228 112,198 122,228" fill="#818CF8" opacity="0.4" />
          <polygon points="524,218 538,176 550,218" fill="#38BDF8" opacity="0.42" />
          <polygon points="546,222 558,194 568,222" fill="#A78BFA" opacity="0.38" />
        </g>
      )}

      {biome === 'coast' && (
        <g>
          {/* Sun & ocean reflection */}
          <circle cx="320" cy="84" r="34" fill="rgba(254,240,138,0.28)" />
          <circle cx="320" cy="84" r="20" fill="rgba(254,249,195,0.55)" />
          {/* Distant island & lighthouse */}
          <path d="M445 182 Q505 146 575 182 Z" fill="#0F3545" opacity="0.7" />
          <rect x="506" y="128" width="10" height="36" fill="#E2E8F0" opacity="0.5" />
          <polygon points="503,128 519,128 511,118" fill="#EF4444" opacity="0.65" />
          {/* Ocean horizon & shimmering wave bands */}
          <rect x="0" y="180" width="640" height="120" fill="#0369A1" opacity="0.42" />
          <path d="M0 205 Q60 195 120 205 T240 205 T360 205 T480 205 T640 205" stroke="rgba(186,230,253,0.32)" strokeWidth="2.5" fill="none" />
          <path d="M0 232 Q70 222 140 232 T280 232 T420 232 T560 232 T640 232" stroke="rgba(125,211,252,0.25)" strokeWidth="2" fill="none" />
          <ellipse cx="320" cy="198" rx="52" ry="6" fill="rgba(254,249,195,0.26)" />
        </g>
      )}

      {biome === 'electric' && (
        <g>
          {/* Power plant silhouette & transmission towers */}
          <path d="M0 300 L0 196 L95 196 L95 138 L145 138 L145 196 L230 196 L250 118 L295 118 L315 196 L465 196 L465 150 L545 150 L545 196 L640 196 L640 300 Z" fill="#0F172A" opacity="0.72" />
          {/* Lit industrial windows */}
          {[106, 122, 478, 496, 514].map((wx) => (
            <rect key={wx} x={wx} y={162} width={10} height={14} rx="1" fill="#FACC15" opacity="0.55" />
          ))}
          {/* High-voltage pylon & crackling arcs */}
          <path d="M380 196 L396 86 L412 196 M372 114 L420 114 M376 142 L416 142" stroke="#64748B" strokeWidth="2.5" fill="none" opacity="0.65" />
          <polyline points="295,112 325,94 318,108 352,86 382,102" stroke="#FDE047" strokeWidth="2" fill="none" opacity="0.55" />
          <polyline points="412,100 444,82 438,98 470,76" stroke="#38BDF8" strokeWidth="1.8" fill="none" opacity="0.5" />
        </g>
      )}

      {biome === 'ghost' && (
        <g>
          {/* Crescent moon & lavender mist */}
          <circle cx="515" cy="64" r="24" fill="#E9D5FF" opacity="0.32" />
          <circle cx="525" cy="58" r="21" fill="#1A1033" opacity="0.92" />
          <path d="M0 300 L0 198 Q160 165 320 195 T640 185 L640 300 Z" fill={horizonColor} opacity="0.68" />
          {/* Pokémon Tower spire */}
          <polygon points="290,192 315,96 340,192" fill="#241540" opacity="0.8" />
          <rect x="309" y="138" width="12" height="18" rx="5" fill="#C084FC" opacity="0.45" />
          <ellipse cx="180" cy="225" rx="120" ry="16" fill="rgba(196,181,253,0.12)" />
        </g>
      )}

      {biome === 'ice_volcano' && (
        <g>
          {/* Volcanic peak & glacial crag */}
          <polygon points="0,300 0,210 140,104 265,215 390,185 510,96 640,208 640,300" fill={horizonColor} opacity="0.72" />
          <polygon points="118,122 140,104 162,122 148,136 132,134" fill="#F97316" opacity="0.55" />
          <polygon points="484,120 510,96 536,120 520,132 500,128" fill="#BAE6FD" opacity="0.5" />
          <circle cx="145" cy="82" r="3" fill="#FB923C" opacity="0.65" />
          <circle cx="170" cy="68" r="2.5" fill="#FDE047" opacity="0.55" />
        </g>
      )}

      {biome === 'victory' && (
        <g>
          {/* Starry Liga Kanto summit */}
          {[70, 155, 240, 340, 445, 555].map((sx, idx) => (
            <circle key={sx} cx={sx} cy={35 + (idx % 3) * 24} r={idx % 2 === 0 ? 2 : 1.5} fill="#E0E7FF" opacity="0.65" />
          ))}
          <path d="M0 300 L0 188 L120 148 L240 192 L320 135 L400 192 L520 148 L640 188 L640 300 Z" fill={horizonColor} opacity="0.7" />
          <rect x="278" y="132" width="12" height="72" fill="#312E81" opacity="0.7" />
          <rect x="350" y="132" width="12" height="72" fill="#312E81" opacity="0.7" />
          <rect x="270" y="122" width="100" height="12" rx="2" fill="#4338CA" opacity="0.75" />
        </g>
      )}
    </svg>
  );
}

function loadSavedGame(): PocketGameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialPocketState();
    const parsed = JSON.parse(raw) as PocketGameState;
    if (
      parsed &&
      typeof parsed === 'object' &&
      Array.isArray(parsed.party) &&
      ROUTE_MAPS[parsed.mapId]
    ) {
      return {
        ...createInitialPocketState(),
        ...parsed,
        inventory: {
          ...createInitialPocketState().inventory,
          ...(parsed.inventory || {}),
        },
        visitedMaps:
          Array.isArray(parsed.visitedMaps) && parsed.visitedMaps.length > 0
            ? parsed.visitedMaps
            : [parsed.mapId],
        badgeNames: Array.isArray(parsed.badgeNames) ? parsed.badgeNames : [],
        battle: null,
      };
    }
  } catch {
    // ignore invalid save
  }
  return createInitialPocketState();
}

export function PocketRoutesGame({
  bestDexCaught,
  onRecordDexCaught,
}: PocketRoutesGameProps) {
  const [game, setGame] = useState<PocketGameState>(() => loadSavedGame());
  const [shinyReg, setShinyReg] = useState<ShinyRegistry>(() => loadShinyRegistry());
  const [wildShinyUid, setWildShinyUid] = useState<string | null>(null);
  const [sideTab, setSideTab] = useState<'equipe' | 'dex' | 'loja'>('equipe');
  const [teamSubTab, setTeamSubTab] = useState<'party' | 'pc'>('party');
  const [swapStorageUid, setSwapStorageUid] = useState<string | null>(null);
  const [dexFilter, setDexFilter] = useState<'all' | 'caught' | 'seen'>('all');
  const [dexQuery, setDexQuery] = useState('');
  const [battleSubMenu, setBattleSubMenu] = useState<'moves' | 'bag' | 'party'>('moves');
  const [hitTarget, setHitTarget] = useState<'none' | 'player' | 'enemy'>('none');
  const [vfxBurst, setVfxBurst] = useState<{
    target: 'enemy' | 'player';
    color: string;
    label: string;
  } | null>(null);
  const [ballThrowAnim, setBallThrowAnim] = useState<{
    ballType: 'pokeball' | 'superball' | 'ultraball';
    phase: 'arc' | 'shake' | 'caught' | 'broke';
    seq: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const vfxTimerRef = useRef<number | null>(null);
  const ballThrowTimersRef = useRef<number[]>([]);
  const gameRef = useRef(game);
  gameRef.current = game;
  const shinyRegRef = useRef(shinyReg);
  shinyRegRef.current = shinyReg;
  const visualPosRef = useRef({ x: game.playerX, y: game.playerY, stepPhase: 0 });
  const followerPosRef = useRef({ x: Math.max(0, game.playerX - 1), y: game.playerY });
  const { available: aiAvailable } = useAiAvailability();
  const [aiGemmaEnabled, setAiGemmaEnabled] = useState(false);
  const [aiEncounter, setAiEncounter] = useState<ParsedPocketEncounter | null>(null);
  const [aiEncounterLoading, setAiEncounterLoading] = useState(false);
  const [gymModalOpen, setGymModalOpen] = useState(false);
  const [selectedGym, setSelectedGym] = useState<KantoGymDef | null>(null);

  const startGymChallenge = useCallback((gym: KantoGymDef) => {
    setGame((prev) => {
      const firstAlive = prev.party.findIndex((m) => m.hp > 0);
      if (firstAlive < 0) {
        return { ...prev, toast: 'Cure seu time no Centro Pokémon antes de desafiar o Ginásio!' };
      }
      const enemyParty: MonsterInstance[] = gym.team.map((t) =>
        createMonsterInstance(t.speciesId, t.level)
      );
      return {
        ...prev,
        battle: {
          kind: 'trainer',
          trainerId: gym.id,
          trainerName: `Líder ${gym.leader} (${gym.city})`,
          isBoss: true,
          badgeName: gym.badgeName,
          rewardCoins: gym.rewardCoins,
          enemyParty,
          enemyIndex: 0,
          activePartyIndex: firstAlive,
          phase: 'player_turn',
          log: `${gym.preDialogue} ${gym.leader} enviou ${enemyParty[0].nickname}!`,
          ballShakes: 0,
          lastPlayerAnim: 0,
          lastEnemyAnim: 0,
        },
      };
    });
    setSelectedGym(null);
    setGymModalOpen(false);
    casualSfx.click();
  }, []);
  const aiStepsRef = useRef(0);
  const aiAbortRef = useRef<AbortController | null>(null);

  const onRecordRef = useRef(onRecordDexCaught);
  onRecordRef.current = onRecordDexCaught;

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
      if (vfxTimerRef.current !== null) window.clearTimeout(vfxTimerRef.current);
      for (const id of ballThrowTimersRef.current) window.clearTimeout(id);
      ballThrowTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (game.battle) {
      aiAbortRef.current?.abort();
      setAiEncounter(null);
      setAiEncounterLoading(false);
    }
  }, [game.battle]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...game, battle: null }));
    } catch {
      // ignore quota
    }
    if (game.caughtIds.length > bestDexCaught) {
      onRecordRef.current(game.caughtIds.length);
    }
  }, [game, bestDexCaught]);

  useEffect(() => {
    try {
      localStorage.setItem(SHINY_STORAGE_KEY, JSON.stringify(shinyReg));
    } catch {
      // ignore quota
    }
  }, [shinyReg]);

  const isMonShiny = useCallback(
    (uid: string) => wildShinyUid === uid || shinyReg.uids.includes(uid),
    [shinyReg.uids, wildShinyUid]
  );

  // Per-route capture progress (X/Y unique wild species caught on each of the 8 Kanto routes)
  const routeCaptureProgress = useMemo(() => {
    const caughtSet = new Set(game.caughtIds);
    const map = {} as Record<RouteMapId, { caught: number; total: number; pct: number }>;
    for (const rid of ROUTE_ORDER) {
      const def = ROUTE_MAPS[rid];
      const uniqueSpecies = Array.from(new Set(def.encounters.map((e) => e.speciesId)));
      const caught = uniqueSpecies.filter((id) => caughtSet.has(id)).length;
      const total = uniqueSpecies.length;
      map[rid] = {
        caught,
        total,
        pct: total > 0 ? Math.round((caught / total) * 100) : 0,
      };
    }
    return map;
  }, [game.caughtIds]);

  // Snap visual coordinates when changing map
  useEffect(() => {
    visualPosRef.current.x = game.playerX;
    visualPosRef.current.y = game.playerY;
  }, [game.mapId]);

  const triggerAiRouteEncounter = useCallback(
    async (mapId: RouteMapId) => {
      if (!aiGemmaEnabled || !aiAvailable || aiEncounterLoading) return;
      aiAbortRef.current?.abort();
      const ctrl = new AbortController();
      aiAbortRef.current = ctrl;
      setAiEncounterLoading(true);
      try {
        const routeDef = ROUTE_MAPS[mapId];
        const prompt = [
          `Gere 1 evento narrativo rápido de exploração em ${routeDef.name} (bioma ${routeDef.biome}).`,
          `Ofereça de 2 a 3 escolhas curtas com pequenas recompensas ou custos em moedas (-15 a +35) e cura opcional (0 a 30%).`,
          `Responda APENAS JSON válido: {"title":"...","description":"máx 2 frases","choices":[{"label":"...","outcomeText":"...","coinsDelta":10,"healPct":0}]}`,
        ].join('\n');

        const res = await generateAiJson(
          {
            prompt,
            systemPrompt: 'Você narra encontros curtos de aventura em rotas de RPG clássico.',
            temperature: 0.75,
            maxOutputTokens: 280,
            signal: ctrl.signal,
          },
          parsePocketEncounterJson
        );

        if (!ctrl.signal.aborted && res.data && !gameRef.current.battle) {
          setAiEncounter(res.data);
          casualSfx.gem();
        }
      } catch {
        // silent offline fallback
      } finally {
        if (!ctrl.signal.aborted) setAiEncounterLoading(false);
      }
    },
    [aiGemmaEnabled, aiAvailable, aiEncounterLoading]
  );

  const handleResolveAiChoice = useCallback((choice: ParsedPocketChoice) => {
    setGame((prev) => ({
      ...prev,
      inventory: {
        ...prev.inventory,
        coins: Math.max(0, prev.inventory.coins + choice.coinsDelta),
      },
      party:
        choice.healPct > 0
          ? prev.party.map((mon) => ({
              ...mon,
              hp: Math.min(mon.maxHp, mon.hp + Math.ceil((mon.maxHp * choice.healPct) / 100)),
            }))
          : prev.party,
      toast: choice.outcomeText,
    }));
    setAiEncounter(null);
    casualSfx.match();
  }, []);

  const handleStep = useCallback(
    (dx: number, dy: number) => {
      if (aiEncounter) return;
      let triggeredPeacefulStep = false;
      let currentMapAfterStep: RouteMapId = gameRef.current.mapId;

      setGame((prev) => {
        if (!prev.starterChosen || prev.battle) return prev;
        const next = movePlayerOnRoute(prev, dx, dy);
        currentMapAfterStep = next.mapId;
        if (next.battle && !prev.battle) {
          if (next.battle.kind === 'wild') {
            const foe = next.battle.enemyParty[0];
            if (foe && Math.random() < SHINY_CHANCE) {
              setWildShinyUid(foe.uid);
              casualSfx.victory();
              return {
                ...next,
                battle: {
                  ...next.battle,
                  log: `✨ Brilho raro! Um ${foe.nickname} SHINY ★ (Nv.${foe.level}) selvagem apareceu!`,
                },
              };
            }
            setWildShinyUid(null);
          } else {
            setWildShinyUid(null);
          }
          casualSfx.check();
        } else if (next.mapId !== prev.mapId) {
          casualSfx.switch();
        } else if (next.collectedPickups.length > prev.collectedPickups.length) {
          casualSfx.gem();
        } else if (next.toast !== prev.toast && next.toast.includes('Centro Pokémon')) {
          casualSfx.match();
        } else if (next.playerX !== prev.playerX || next.playerY !== prev.playerY) {
          visualPosRef.current.stepPhase += 1;
          triggeredPeacefulStep = true;
          casualSfx.move();
        }
        return next;
      });

      if (triggeredPeacefulStep && aiGemmaEnabled && aiAvailable && !aiEncounterLoading) {
        aiStepsRef.current += 1;
        if (aiStepsRef.current >= 14) {
          aiStepsRef.current = 0;
          void triggerAiRouteEncounter(currentMapAfterStep);
        }
      }
    },
    [aiEncounter, aiGemmaEnabled, aiAvailable, aiEncounterLoading, triggerAiRouteEncounter]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (gameRef.current.battle || !gameRef.current.starterChosen || aiEncounter) return;
      const key = e.key.toLowerCase();
      if (key === 'arrowup' || key === 'w') {
        e.preventDefault();
        handleStep(0, -1);
      } else if (key === 'arrowdown' || key === 's') {
        e.preventDefault();
        handleStep(0, 1);
      } else if (key === 'arrowleft' || key === 'a') {
        e.preventDefault();
        handleStep(-1, 0);
      } else if (key === 'arrowright' || key === 'd') {
        e.preventDefault();
        handleStep(1, 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStep, aiEncounter]);

  // Rich GBA-inspired animated 2D Overworld Tilemap Renderer
  useEffect(() => {
    if (!game.starterChosen || game.battle) return;
    let raf = 0;
    const render = (now: number) => {
      const canvas = canvasRef.current;
      const g = gameRef.current;
      if (canvas && !g.battle) {
        const ctx = canvas.getContext('2d');
        const map = ROUTE_MAPS[g.mapId];
        if (ctx && map) {
          const theme = BIOME_THEMES[map.biome];
          const tile = 48;
          const t = now * 0.003;

          // Smooth sub-tile player movement interpolation
          visualPosRef.current.x += (g.playerX - visualPosRef.current.x) * 0.34;
          visualPosRef.current.y += (g.playerY - visualPosRef.current.y) * 0.34;

          ctx.clearRect(0, 0, canvas.width, canvas.height);

          const activeGrid = getEffectiveRouteGrid(map.id, g.routeSeed ?? 0);
          for (let y = 0; y < map.height; y++) {
            const row = activeGrid[y] || map.grid[y];
            for (let x = 0; x < map.width; x++) {
              const ch = row[x];
              const px = x * tile;
              const py = y * tile;
              const checker = (x + y) % 2 === 0;

              if (ch === '.' || ch === 'P') {
                ctx.fillStyle = theme.path;
                ctx.fillRect(px, py, tile, tile);
                // Subtle warm path pebbles & edge trim
                ctx.fillStyle = theme.pathEdge;
                ctx.globalAlpha = 0.25;
                ctx.fillRect(px + ((x * 13 + y * 7) % 30) + 6, py + ((x * 5 + y * 11) % 28) + 6, 7, 4);
                ctx.fillRect(px + ((x * 17 + y * 3) % 26) + 12, py + ((x * 9 + y * 19) % 26) + 12, 5, 3);
                ctx.globalAlpha = 1;
              } else if (ch === '~') {
                ctx.fillStyle = theme.waterA;
                ctx.fillRect(px, py, tile, tile);
                const wave = Math.sin(t * 2 + x * 0.9 + y * 0.7) * 3;
                ctx.strokeStyle = theme.waterB;
                ctx.globalAlpha = 0.65;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(px + 8, py + 15 + wave);
                ctx.lineTo(px + 26, py + 15 + wave);
                ctx.moveTo(px + 18, py + 32 - wave);
                ctx.lineTo(px + 38, py + 32 - wave);
                ctx.stroke();
                ctx.globalAlpha = 1;
              } else {
                ctx.fillStyle = checker ? theme.groundA : theme.groundB;
                ctx.fillRect(px, py, tile, tile);
                // Tiny wildflowers on open grass in meadow/forest/coast
                if (
                  ch === ',' &&
                  (map.biome === 'meadow' || map.biome === 'forest' || map.biome === 'coast') &&
                  (x * 7 + y * 13) % 7 === 0
                ) {
                  ctx.fillStyle = (x + y) % 3 === 0 ? '#FEF08A' : '#FBCFE8';
                  ctx.beginPath();
                  ctx.arc(px + 14, py + 18, 2.5, 0, Math.PI * 2);
                  ctx.arc(px + 34, py + 30, 2.2, 0, Math.PI * 2);
                  ctx.fill();
                }
              }

              // Layered Pine Tree / Rock Wall with shadow
              if (ch === '#') {
                ctx.fillStyle = theme.wallBase;
                ctx.fillRect(px, py, tile, tile);
                ctx.fillStyle = 'rgba(0,0,0,0.28)';
                ctx.beginPath();
                ctx.ellipse(px + tile / 2 + 2, py + tile - 8, 18, 7, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = theme.wallTop;
                ctx.beginPath();
                ctx.arc(px + tile / 2, py + tile / 2 - 2, 19, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = theme.wallHi;
                ctx.beginPath();
                ctx.arc(px + tile / 2 - 5, py + tile / 2 - 7, 10, 0, Math.PI * 2);
                ctx.fill();
              }

              // Lush Swaying Tall Grass (Encounters)
              if (ch === 'G') {
                ctx.fillStyle = theme.tallGrassBg;
                ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
                const sway = Math.sin(t * 2.5 + x * 0.8 + y * 0.6) * 2.8;
                ctx.strokeStyle = theme.tallGrassBlade;
                ctx.lineWidth = 2.4;
                ctx.lineCap = 'round';
                for (let b = 0; b < 4; b++) {
                  const bx = px + 8 + b * 10;
                  ctx.beginPath();
                  ctx.moveTo(bx, py + 40);
                  ctx.quadraticCurveTo(bx + sway * 0.5, py + 24, bx + sway, py + 12 + (b % 2) * 4);
                  ctx.stroke();
                }
              }

              // Pokémon Center Healing Pad
              if (ch === 'H') {
                const pulse = 0.78 + Math.sin(t * 3) * 0.22;
                ctx.fillStyle = '#FEF2F2';
                ctx.fillRect(px + 4, py + 4, tile - 8, tile - 8);
                ctx.strokeStyle = '#DC2626';
                ctx.lineWidth = 2.5;
                ctx.strokeRect(px + 4, py + 4, tile - 8, tile - 8);
                ctx.globalAlpha = pulse;
                ctx.fillStyle = '#DC2626';
                ctx.fillRect(px + 20, py + 11, 8, 26);
                ctx.fillRect(px + 11, py + 20, 26, 8);
                ctx.globalAlpha = 1;
              }

              // Portal Route Chevron
              if (ch === 'P') {
                const bob = Math.sin(t * 4) * 2.5;
                ctx.fillStyle = '#F59E0B';
                ctx.beginPath();
                if (y === 0) {
                  ctx.moveTo(px + 24, py + 8 + bob);
                  ctx.lineTo(px + 13, py + 24 + bob);
                  ctx.lineTo(px + 35, py + 24 + bob);
                } else {
                  ctx.moveTo(px + 24, py + 40 - bob);
                  ctx.lineTo(px + 13, py + 24 - bob);
                  ctx.lineTo(px + 35, py + 24 - bob);
                }
                ctx.closePath();
                ctx.fill();
              }
            }
          }

          // Item Pokéballs on ground
          for (const pk of map.pickups) {
            if (g.collectedPickups.includes(pk.id)) continue;
            const cx = pk.x * tile + tile / 2;
            const cy = pk.y * tile + tile / 2 + Math.sin(t * 3.5) * 2;
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath();
            ctx.ellipse(cx, cy + 12, 9, 4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = pk.item === 'ultraball' ? '#1E293B' : pk.item === 'superball' ? '#2563EB' : '#EF4444';
            ctx.beginPath();
            ctx.arc(cx, cy, 10, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(cx, cy, 10, 0, Math.PI);
            ctx.fill();
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, 10, 0, Math.PI * 2);
            ctx.moveTo(cx - 10, cy);
            ctx.lineTo(cx + 10, cy);
            ctx.stroke();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Gym Leaders & Trainers (shaded outfits, hair, eyes, badges)
          for (const tr of map.trainers) {
            const defeated = g.defeatedTrainers.includes(tr.id);
            const cx = tr.x * tile + tile / 2;
            const cy = tr.y * tile + tile / 2;
            ctx.fillStyle = 'rgba(0,0,0,0.34)';
            ctx.beginPath();
            ctx.ellipse(cx, cy + 16, 13, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            // Boots
            ctx.fillStyle = '#1E293B';
            ctx.fillRect(cx - 7, cy + 12, 5, 4);
            ctx.fillRect(cx + 2, cy + 12, 5, 4);
            // Shaded tunic / coat
            const coatGrad = ctx.createLinearGradient(cx - 11, cy - 2, cx + 11, cy + 15);
            if (tr.isBoss) {
              coatGrad.addColorStop(0, '#A855F7');
              coatGrad.addColorStop(1, '#581C87');
            } else if (defeated) {
              coatGrad.addColorStop(0, '#94A3B8');
              coatGrad.addColorStop(1, '#475569');
            } else {
              coatGrad.addColorStop(0, '#FB923C');
              coatGrad.addColorStop(1, '#C2410C');
            }
            ctx.fillStyle = coatGrad;
            ctx.beginPath();
            ctx.roundRect(cx - 11, cy - 1, 22, 15, 5);
            ctx.fill();
            ctx.strokeStyle = 'rgba(15,23,42,0.55)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            // Inner shirt lapel
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(cx - 2.5, cy + 1, 5, 11);
            // Shaded head
            const headGrad = ctx.createRadialGradient(cx - 3, cy - 11, 2, cx, cy - 8, 11);
            headGrad.addColorStop(0, '#FEF3C7');
            headGrad.addColorStop(1, '#E5B97E');
            ctx.fillStyle = headGrad;
            ctx.beginPath();
            ctx.arc(cx, cy - 8, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(15,23,42,0.5)';
            ctx.stroke();
            // Crown / Hair
            ctx.fillStyle = tr.isBoss ? '#FACC15' : '#1E293B';
            ctx.beginPath();
            ctx.arc(cx, cy - 11, 10.5, Math.PI, 0);
            ctx.fill();
            // Eyes
            ctx.fillStyle = '#0F172A';
            ctx.fillRect(cx - 4.5, cy - 7, 2.2, 3);
            ctx.fillRect(cx + 2.3, cy - 7, 2.2, 3);
            if (!defeated) {
              const bounce = Math.sin(t * 4.5) * 2.5;
              ctx.fillStyle = tr.isBoss ? '#FACC15' : '#EF4444';
              ctx.font = 'bold 16px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(tr.isBoss ? '★' : '!', cx, cy - 22 + bounce);
            }
          }

          // Player Kanto Trainer (Shaded Red Jacket, Backpack, Detailed Cap)
          const px = visualPosRef.current.x * tile + tile / 2;
          const py = visualPosRef.current.y * tile + tile / 2;
          const walkBob = Math.abs(g.playerX - visualPosRef.current.x) + Math.abs(g.playerY - visualPosRef.current.y) > 0.04
            ? Math.sin(t * 14) * 2.2
            : 0;
          ctx.fillStyle = 'rgba(0,0,0,0.36)';
          ctx.beginPath();
          ctx.ellipse(px, py + 16, 13, 5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Boots
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(px - 7, py + 12 + walkBob, 5, 4);
          ctx.fillRect(px + 2, py + 12 + walkBob, 5, 4);

          // Shaded Red Jacket
          const jacketGrad = ctx.createLinearGradient(px - 10, py, px + 10, py + 14);
          jacketGrad.addColorStop(0, '#F87171');
          jacketGrad.addColorStop(0.4, '#DC2626');
          jacketGrad.addColorStop(1, '#991B1B');
          ctx.fillStyle = jacketGrad;
          ctx.beginPath();
          ctx.roundRect(px - 10.5, py + walkBob, 21, 14, 4.5);
          ctx.fill();
          ctx.strokeStyle = 'rgba(15,23,42,0.55)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          // White vest + collar trim
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(px - 3, py + 1.5 + walkBob, 6, 11.5);
          // Head with warm gradient
          const pHeadGrad = ctx.createRadialGradient(px - 3, py - 10 + walkBob, 2, px, py - 7 + walkBob, 11);
          pHeadGrad.addColorStop(0, '#FEF3C7');
          pHeadGrad.addColorStop(1, '#E5B97E');
          ctx.fillStyle = pHeadGrad;
          ctx.beginPath();
          ctx.arc(px, py - 7 + walkBob, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(15,23,42,0.5)';
          ctx.stroke();
          // Cap with highlight & visor
          const capGrad = ctx.createLinearGradient(px - 10, py - 18 + walkBob, px + 10, py - 9 + walkBob);
          capGrad.addColorStop(0, '#EF4444');
          capGrad.addColorStop(1, '#991B1B');
          ctx.fillStyle = capGrad;
          ctx.beginPath();
          ctx.arc(px, py - 10 + walkBob, 10.6, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(px - 4.5, py - 14.5 + walkBob, 9, 3.2);
          ctx.fillStyle = '#7F1D1D';
          ctx.fillRect(px - 11.5, py - 11 + walkBob, 23, 3);
          // Eyes when facing down/sides
          if (g.facing !== 'up') {
            ctx.fillStyle = '#0F172A';
            const eyeShift = g.facing === 'left' ? -3 : g.facing === 'right' ? 3 : 0;
            ctx.fillRect(px - 4.2 + eyeShift, py - 6.5 + walkBob, 2.4, 3.2);
            ctx.fillRect(px + 2 + eyeShift, py - 6.5 + walkBob, 2.4, 3.2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(px - 4 + eyeShift, py - 6.2 + walkBob, 1, 1);
            ctx.fillRect(px + 2.2 + eyeShift, py - 6.2 + walkBob, 1, 1);
          }

          // Pokémon Seguidor (first living party Pokémon walking behind the trainer)
          const followerMon = g.party.find((m) => m.hp > 0);
          if (followerMon) {
            const targetFx =
              g.facing === 'left'
                ? visualPosRef.current.x + 0.92
                : g.facing === 'right'
                  ? visualPosRef.current.x - 0.92
                  : visualPosRef.current.x;
            const targetFy =
              g.facing === 'up'
                ? visualPosRef.current.y + 0.92
                : g.facing === 'down'
                  ? visualPosRef.current.y - 0.92
                  : visualPosRef.current.y;
            followerPosRef.current.x += (targetFx - followerPosRef.current.x) * 0.14;
            followerPosRef.current.y += (targetFy - followerPosRef.current.y) * 0.14;
            const fx = followerPosRef.current.x * tile + tile / 2;
            const fy = followerPosRef.current.y * tile + tile / 2;
            const fSpecies = getSpecies(followerMon.speciesId);
            const fShiny = shinyRegRef.current.uids.includes(followerMon.uid);
            const fColor = fShiny ? '#FACC15' : (fSpecies ? TYPE_COLORS[fSpecies.type] : '#38BDF8');
            const fBob = Math.sin(t * 9 + 1.2) * 2.2;

            // Shadow
            ctx.fillStyle = 'rgba(0,0,0,0.32)';
            ctx.beginPath();
            ctx.ellipse(fx, fy + 13, 9.5, 4, 0, 0, Math.PI * 2);
            ctx.fill();

            // Body
            const fGrad = ctx.createRadialGradient(fx - 3, fy - 3 + fBob, 2, fx, fy + fBob, 11);
            fGrad.addColorStop(0, '#FFFFFF');
            fGrad.addColorStop(0.35, fColor);
            fGrad.addColorStop(1, '#0F172A');
            ctx.fillStyle = fGrad;
            ctx.beginPath();
            ctx.arc(fx, fy + 1 + fBob, 9.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = fShiny ? '#FEF08A' : 'rgba(15,23,42,0.7)';
            ctx.lineWidth = fShiny ? 1.8 : 1.2;
            ctx.stroke();

            // Ears & eyes
            ctx.fillStyle = fColor;
            ctx.beginPath();
            ctx.moveTo(fx - 7, fy - 5 + fBob);
            ctx.lineTo(fx - 10, fy - 12 + fBob);
            ctx.lineTo(fx - 2, fy - 8 + fBob);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(fx + 7, fy - 5 + fBob);
            ctx.lineTo(fx + 10, fy - 12 + fBob);
            ctx.lineTo(fx + 2, fy - 8 + fBob);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#0F172A';
            ctx.fillRect(fx - 4, fy - 1 + fBob, 2.2, 2.8);
            ctx.fillRect(fx + 2, fy - 1 + fBob, 2.2, 2.8);

            // Shiny animated sparkle aura
            if (fShiny) {
              ctx.fillStyle = '#FEF08A';
              for (let s = 0; s < 4; s += 1) {
                const ang = t * 3.2 + (s * Math.PI) / 2;
                const sx = fx + Math.cos(ang) * 13;
                const sy = fy + fBob + Math.sin(ang) * 11;
                ctx.beginPath();
                ctx.arc(sx, sy, 1.8 + Math.sin(t * 8 + s) * 0.6, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }

          // Floating atmospheric biome particles
          ctx.fillStyle = theme.particleColor;
          for (let i = 0; i < 14; i++) {
            const pX = ((i * 97 + now * 0.018 * (1 + (i % 3) * 0.3)) % canvas.width);
            const pY = ((i * 63 + Math.sin(t + i) * 24 + canvas.height) % canvas.height);
            ctx.beginPath();
            ctx.arc(pX, pY, 1.8 + (i % 2), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [game.starterChosen, game.battle]);

  const filteredDex = useMemo(() => {
    const q = dexQuery.trim().toLowerCase();
    return KANTO_151.filter((sp) => {
      if (dexFilter === 'caught' && !game.caughtIds.includes(sp.id)) return false;
      if (dexFilter === 'seen' && !game.seenIds.includes(sp.id) && !game.caughtIds.includes(sp.id)) {
        return false;
      }
      if (!q) return true;
      const num = String(sp.dexNumber).padStart(3, '0');
      return (
        sp.name.toLowerCase().includes(q) ||
        num.includes(q) ||
        String(sp.dexNumber) === q ||
        sp.type.toLowerCase().includes(q) ||
        (sp.secondaryType?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [dexFilter, dexQuery, game.caughtIds, game.seenIds]);

  const triggerVfx = (target: 'enemy' | 'player', color: string, label: string) => {
    if (vfxTimerRef.current !== null) window.clearTimeout(vfxTimerRef.current);
    setHitTarget(target);
    setVfxBurst({ target, color, label });
    vfxTimerRef.current = window.setTimeout(() => {
      setHitTarget('none');
      setVfxBurst(null);
      vfxTimerRef.current = null;
    }, 360);
  };

  const finishVictory = (prev: PocketGameState): PocketGameState => {
    const b = prev.battle;
    if (!b) return prev;
    setWildShinyUid(null);
    const defeatedTrainers =
      b.trainerId && !prev.defeatedTrainers.includes(b.trainerId)
        ? [...prev.defeatedTrainers, b.trainerId]
        : prev.defeatedTrainers;
    const badgeNames =
      b.badgeName && !prev.badgeNames.includes(b.badgeName)
        ? [...prev.badgeNames, b.badgeName]
        : prev.badgeNames;
    return {
      ...prev,
      defeatedTrainers,
      badgeNames,
      badges: badgeNames.length,
      inventory: { ...prev.inventory, coins: prev.inventory.coins + b.rewardCoins },
      battle: null,
      toast: b.badgeName
        ? `Você venceu ${b.trainerName} e ganhou a ${b.badgeName} (+${b.rewardCoins} moedas)!`
        : `Vitória! +${b.rewardCoins} moedas.`,
    };
  };

  const runEnemyTurn = (stateAfterPlayer: PocketGameState, prefixLog: string): PocketGameState => {
    const b = stateAfterPlayer.battle;
    if (!b) return stateAfterPlayer;
    const enemy = b.enemyParty[b.enemyIndex];
    const active = stateAfterPlayer.party[b.activePartyIndex];
    if (!enemy || !active || enemy.hp <= 0) return stateAfterPlayer;

    const enemySpecies = getSpecies(enemy.speciesId);
    const attackMoves = enemySpecies.moves.filter((m) => m.kind === 'attack');
    const chosenMove =
      attackMoves[Math.floor(Math.random() * attackMoves.length)] || enemySpecies.moves[0];
    const { damage, multiplier } = calcBattleDamage(
      enemy,
      active,
      chosenMove,
      0.92 + Math.random() * 0.16
    );
    const nextHp = Math.max(0, active.hp - damage);

    const nextParty = stateAfterPlayer.party.map((m, idx) =>
      idx === b.activePartyIndex ? { ...m, hp: nextHp } : m
    );

    const effText =
      multiplier >= 2
        ? ' Super efetivo!'
        : multiplier < 1
        ? ' Pouco efetivo.'
        : '';
    const log = `${prefixLog} ${enemy.nickname} usou ${chosenMove.name} (-${damage} HP).${effText}`;

    if (nextHp <= 0) {
      const nextAlive = nextParty.findIndex((m) => m.hp > 0);
      if (nextAlive < 0) {
        casualSfx.defeat();
        return {
          ...stateAfterPlayer,
          party: nextParty,
          battle: {
            ...b,
            phase: 'defeat',
            log: `${log} Toda sua equipe desmaiou! Voltando ao Centro Pokémon.`,
          },
        };
      }
      return {
        ...stateAfterPlayer,
        party: nextParty,
        battle: {
          ...b,
          activePartyIndex: nextAlive,
          log: `${log} ${active.nickname} desmaiou! Vai, ${nextParty[nextAlive].nickname}!`,
        },
      };
    }

    return {
      ...stateAfterPlayer,
      party: nextParty,
      battle: { ...b, log },
    };
  };

  const handleUseMove = (move: MonsterMove) => {
    if (!game.battle || game.battle.phase !== 'player_turn') return;
    const b = game.battle;
    const active = game.party[b.activePartyIndex];
    const enemy = b.enemyParty[b.enemyIndex];
    if (!active || !enemy) return;

    if (move.kind === 'heal') {
      const healAmt = Math.round(active.maxHp * 0.44);
      const healedHp = Math.min(active.maxHp, active.hp + healAmt);
      casualSfx.gem();
      triggerVfx('player', '#34D399', `+${healedHp - active.hp} HP`);
      const updatedParty = game.party.map((m, i) =>
        i === b.activePartyIndex ? { ...m, hp: healedHp } : m
      );
      setGame(
        runEnemyTurn(
          { ...game, party: updatedParty },
          `${active.nickname} usou ${move.name} (+${healedHp - active.hp} HP)!`
        )
      );
      return;
    }

    const { damage, multiplier } = calcBattleDamage(
      active,
      enemy,
      move,
      0.92 + Math.random() * 0.16
    );
    const enemyNextHp = Math.max(0, enemy.hp - damage);
    triggerVfx(
      'enemy',
      TYPE_COLORS[move.type],
      multiplier >= 2 ? `-${damage} SUPER!` : `-${damage}`
    );
    casualSfx.capture();

    const effText =
      multiplier >= 2
        ? ' Super efetivo!'
        : multiplier < 1
        ? ' Pouco efetivo.'
        : '';
    const playerMsg = `${active.nickname} usou ${move.name} (-${damage} HP)!${effText}`;

    const updatedEnemies = b.enemyParty.map((e, i) =>
      i === b.enemyIndex ? { ...e, hp: enemyNextHp } : e
    );

    if (enemyNextHp <= 0) {
      const xpGain = enemy.level * 22 + 18;
      const { updated: xpMon, leveledUp, evolvedFrom, evolvedTo } = awardXpToMonster(active, xpGain);
      const nextParty = game.party.map((m, i) => (i === b.activePartyIndex ? xpMon : m));
      const lvText = leveledUp ? ` Subiu para Nv.${xpMon.level}!` : '';
      const evoText =
        evolvedFrom && evolvedTo ? ` ★ ${evolvedFrom} evoluiu para ${evolvedTo}!` : '';
      const updatedCaught =
        evolvedTo && !game.caughtIds.includes(xpMon.speciesId)
          ? [...game.caughtIds, xpMon.speciesId]
          : game.caughtIds;
      const updatedSeen =
        evolvedTo && !game.seenIds.includes(xpMon.speciesId)
          ? [...game.seenIds, xpMon.speciesId]
          : game.seenIds;

      const nextEnemyIdx = b.enemyIndex + 1;
      if (nextEnemyIdx < updatedEnemies.length) {
        const nextFoe = updatedEnemies[nextEnemyIdx];
        casualSfx.match();
        setGame({
          ...game,
          party: nextParty,
          caughtIds: updatedCaught,
          seenIds: Array.from(new Set([...updatedSeen, nextFoe.speciesId])),
          battle: {
            ...b,
            enemyParty: updatedEnemies,
            enemyIndex: nextEnemyIdx,
            log: `${playerMsg} ${enemy.nickname} caiu (+${xpGain} XP${lvText}${evoText}). ${b.trainerName} enviou ${nextFoe.nickname}!`,
          },
        });
      } else {
        casualSfx.victory();
        setGame({
          ...game,
          party: nextParty,
          caughtIds: updatedCaught,
          seenIds: updatedSeen,
          battle: {
            ...b,
            enemyParty: updatedEnemies,
            phase: 'victory',
            log: `${playerMsg} ${enemy.nickname} foi derrotado! (+${xpGain} XP${lvText}${evoText})`,
          },
        });
      }
      return;
    }

    setGame(
      runEnemyTurn({ ...game, battle: { ...b, enemyParty: updatedEnemies } }, playerMsg)
    );
  };

  const handleThrowBall = (ballType: 'pokeball' | 'superball' | 'ultraball') => {
    if (!game.battle || game.battle.phase !== 'player_turn' || ballThrowAnim) return;
    if (game.battle.kind !== 'wild') {
      setGame((prev) =>
        prev.battle
          ? {
              ...prev,
              battle: {
                ...prev.battle,
                log: 'Não é possível capturar Pokémon de outro treinador!',
              },
            }
          : prev
      );
      return;
    }
    if (game.inventory[ballType] <= 0) return;

    const enemy = game.battle.enemyParty[game.battle.enemyIndex];
    const chance = calculateCatchChance(enemy, ballType);
    const caught = Math.random() < chance;
    const nextInventory = { ...game.inventory, [ballType]: game.inventory[ballType] - 1 };
    const ballLabel =
      ballType === 'ultraball'
        ? 'Ultra Bola'
        : ballType === 'superball'
        ? 'Super Bola'
        : 'Pokébola';

    // Deduct ball immediately and start throw arc
    casualSfx.move();
    const seq = Date.now();
    setBallThrowAnim({ ballType, phase: 'arc', seq });
    setGame((prev) =>
      prev.battle
        ? {
            ...prev,
            inventory: nextInventory,
            battle: { ...prev.battle, log: `Você arremessou ${ballLabel} em ${enemy.nickname}...` },
          }
        : prev
    );

    const t1 = window.setTimeout(() => {
      casualSfx.click();
      setBallThrowAnim({ ballType, phase: 'shake', seq });
    }, 440);

    const t2 = window.setTimeout(() => {
      const cur = gameRef.current;
      if (!cur.battle) {
        setBallThrowAnim(null);
        return;
      }
      if (caught) {
        casualSfx.victory();
        const caughtIsShiny = wildShinyUid === enemy.uid;
        setBallThrowAnim({ ballType, phase: 'caught', seq });
        triggerVfx('enemy', '#FACC15', caughtIsShiny ? '★ SHINY CAPTURADO!' : 'CAPTURADO!');
        const caughtIds = Array.from(new Set([...cur.caughtIds, enemy.speciesId]));
        const intoParty = cur.party.length < 6;
        const sp = getSpecies(enemy.speciesId);
        if (caughtIsShiny) {
          setShinyReg((prev) => ({
            uids: prev.uids.includes(enemy.uid) ? prev.uids : [...prev.uids, enemy.uid],
            speciesIds: prev.speciesIds.includes(enemy.speciesId)
              ? prev.speciesIds
              : [...prev.speciesIds, enemy.speciesId],
          }));
        }
        setGame({
          ...cur,
          caughtIds,
          party: intoParty ? [...cur.party, enemy] : cur.party,
          storage: intoParty ? cur.storage : [...cur.storage, enemy],
          battle: {
            ...cur.battle,
            phase: 'caught',
            ballShakes: 3,
            log: `Gotcha! #${String(sp.dexNumber).padStart(3, '0')} ${enemy.nickname}${
              caughtIsShiny ? ' ★ SHINY' : ''
            } (Nv.${enemy.level}) foi capturado${
              intoParty ? ' e entrou na sua equipe!' : ' e salvo no PC Box!'
            }`,
          },
        });
        const tClear = window.setTimeout(() => setBallThrowAnim(null), 900);
        ballThrowTimersRef.current.push(tClear);
      } else {
        casualSfx.flip();
        setBallThrowAnim({ ballType, phase: 'broke', seq });
        triggerVfx('enemy', '#CBD5E1', 'ESCAPOU!');
        setGame(
          runEnemyTurn(
            cur,
            `Você lançou ${ballLabel}... quase! ${enemy.nickname} escapou!`
          )
        );
        const tClear = window.setTimeout(() => setBallThrowAnim(null), 420);
        ballThrowTimersRef.current.push(tClear);
      }
    }, 1150);

    ballThrowTimersRef.current.push(t1, t2);
  };

  const handleUsePotion = () => {
    if (!game.battle || game.battle.phase !== 'player_turn' || game.inventory.potion <= 0) return;
    const b = game.battle;
    const active = game.party[b.activePartyIndex];
    if (!active || active.hp >= active.maxHp) return;
    const nextHp = Math.min(active.maxHp, active.hp + 55);
    casualSfx.gem();
    triggerVfx('player', '#34D399', `+${nextHp - active.hp} HP`);
    const nextParty = game.party.map((m, i) =>
      i === b.activePartyIndex ? { ...m, hp: nextHp } : m
    );
    setGame(
      runEnemyTurn(
        {
          ...game,
          party: nextParty,
          inventory: { ...game.inventory, potion: game.inventory.potion - 1 },
        },
        `Usou Poção em ${active.nickname} (+${nextHp - active.hp} HP)!`
      )
    );
  };

  const handleSwitchParty = (idx: number) => {
    if (!game.battle || game.battle.phase !== 'player_turn') return;
    const target = game.party[idx];
    if (!target || target.hp <= 0 || idx === game.battle.activePartyIndex) return;
    casualSfx.switch();
    setBattleSubMenu('moves');
    setGame(
      runEnemyTurn(
        { ...game, battle: { ...game.battle, activePartyIndex: idx } },
        `Vai, ${target.nickname}!`
      )
    );
  };

  const handleFlee = () => {
    if (!game.battle || game.battle.kind !== 'wild') return;
    casualSfx.move();
    setWildShinyUid(null);
    setGame({ ...game, battle: null, toast: 'Você fugiu com segurança para a trilha.' });
  };

  const handleDepositToPc = (partyIdx: number) => {
    if (game.battle || game.party.length <= 1) return;
    const mon = game.party[partyIdx];
    if (!mon) return;
    casualSfx.switch();
    setSwapStorageUid(null);
    setGame((prev) => {
      if (prev.party.length <= 1) return prev;
      const nextParty = prev.party.filter((_, i) => i !== partyIdx);
      return {
        ...prev,
        party: nextParty,
        storage: [...prev.storage, mon],
        toast: `${mon.nickname} foi transferido para o PC Box.`,
      };
    });
  };

  const handleWithdrawFromPc = (storageUid: string) => {
    if (game.battle || game.party.length >= 6) return;
    const mon = game.storage.find((m) => m.uid === storageUid);
    if (!mon) return;
    casualSfx.match();
    setSwapStorageUid(null);
    setGame((prev) => {
      if (prev.party.length >= 6) return prev;
      return {
        ...prev,
        party: [...prev.party, mon],
        storage: prev.storage.filter((m) => m.uid !== storageUid),
        toast: `${mon.nickname} entrou na sua Equipe Ativa!`,
      };
    });
  };

  const handleSwapWithPc = (partyIdx: number, storageUid: string) => {
    if (game.battle) return;
    const partyMon = game.party[partyIdx];
    const boxMon = game.storage.find((m) => m.uid === storageUid);
    if (!partyMon || !boxMon) return;
    casualSfx.switch();
    setSwapStorageUid(null);
    setGame((prev) => ({
      ...prev,
      party: prev.party.map((m, i) => (i === partyIdx ? boxMon : m)),
      storage: prev.storage.map((m) => (m.uid === storageUid ? partyMon : m)),
      toast: `Trocou ${partyMon.nickname} por ${boxMon.nickname} do PC Box!`,
    }));
  };

  const handleSetPartyLead = (partyIdx: number) => {
    if (game.battle || partyIdx <= 0 || partyIdx >= game.party.length) return;
    casualSfx.click();
    setGame((prev) => {
      const next = [...prev.party];
      const [chosen] = next.splice(partyIdx, 1);
      if (!chosen) return prev;
      next.unshift(chosen);
      return {
        ...prev,
        party: next,
        toast: `${chosen.nickname} agora lidera sua equipe!`,
      };
    });
  };

  const handleBuyItem = (
    item: 'pokeball' | 'superball' | 'ultraball' | 'potion',
    price: number
  ) => {
    if (game.inventory.coins < price) return;
    casualSfx.gem();
    const names = {
      pokeball: 'Pokébola',
      superball: 'Super Bola',
      ultraball: 'Ultra Bola',
      potion: 'Poção',
    };
    setGame((prev) => ({
      ...prev,
      inventory: {
        ...prev.inventory,
        coins: prev.inventory.coins - price,
        [item]: prev.inventory[item] + 1,
      },
      toast: `Comprou 1x ${names[item]}!`,
    }));
  };

  // Classic Kanto Starter Selection (Bulbasaur #001, Charmander #004, Squirtle #007)
  if (!game.starterChosen) {
    const starters: Array<{
      id: 'bulbasaur' | 'charmander' | 'squirtle';
      desc: string;
    }> = [
      { id: 'bulbasaur', desc: '#001 Planta / Venenoso · Forte contra Brock e Misty.' },
      { id: 'charmander', desc: '#004 Fogo · Alta velocidade e evolui para Charizard.' },
      { id: 'squirtle', desc: '#007 Água · Defesa firme e evolui para Blastoise.' },
    ];
    return (
      <div className="h-full flex items-center justify-center bg-gradient-to-b from-[#0E1A16] via-[#11221B] to-[#0B1210] text-slate-100 p-6">
        <div className="max-w-3xl w-full bg-[#13221B]/95 border border-emerald-800/60 rounded-2xl p-7 space-y-6 shadow-2xl">
          <div className="text-center space-y-1.5">
            <p className="text-xs font-mono tracking-widest text-emerald-400">
              REGIÃO DE KANTO · POKÉDEX COMPLETA 151 POKÉMON · 8 ROTAS
            </p>
            <h2 className="text-3xl font-bold text-white tracking-tight">Poké Sabor</h2>
            <p className="text-sm text-emerald-100/80 max-w-xl mx-auto">
              Escolha seu inicial com o Prof. Carvalho para explorar de Vila Pallet até a Caverna
              Cerulean, evoluir sua equipe e capturar todos os 151 Pokémon originais.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {starters.map(({ id, desc }) => {
              const sp = getSpecies(id);
              return (
                <button
                  key={id}
                  type="button"
                  data-start={id === 'charmander' ? 'true' : undefined}
                  onClick={() => {
                    casualSfx.victory();
                    setGame((prev) => chooseStarter(prev, id));
                  }}
                  className="group flex flex-col items-center gap-3 p-4 rounded-xl border border-emerald-800/70 bg-[#0E1813] hover:border-amber-400 hover:bg-[#172820] transition-all cursor-pointer text-center"
                >
                  <KantoSpriteRenderer species={sp} size={112} animateIdle />
                  <div>
                    <div className="text-base font-bold text-white group-hover:text-amber-300 transition-colors">
                      {sp.name}
                    </div>
                    <div className="text-xs font-semibold" style={{ color: TYPE_COLORS[sp.type] }}>
                      {sp.type}
                      {sp.secondaryType ? ` / ${sp.secondaryType}` : ''}
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const currentMap = ROUTE_MAPS[game.mapId];
  const currentTheme = BIOME_THEMES[currentMap.biome];
  const battle = game.battle;
  const activeMon: MonsterInstance | undefined = battle
    ? game.party[battle.activePartyIndex]
    : game.party[0];
  const enemyMon: MonsterInstance | undefined = battle
    ? battle.enemyParty[battle.enemyIndex]
    : undefined;

  const hpBarColor = (hp: number, max: number) => {
    const pct = hp / Math.max(1, max);
    if (pct > 0.5) return 'bg-emerald-500';
    if (pct > 0.22) return 'bg-amber-400';
    return 'bg-rose-500';
  };

  return (
    <div className="flex flex-col h-full bg-[#0C1411] text-slate-100">
      {/* Compact Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-emerald-950 bg-[#121D17] text-xs shrink-0 tabular-nums">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-bold text-emerald-300">{currentMap.name}</span>
          <span className="text-slate-500">·</span>
          <span className="text-amber-300 font-semibold">{game.inventory.coins} moedas</span>
          <span className="text-slate-500">·</span>
          <span>
            Pokédex <strong className="text-white">{game.caughtIds.length}</strong>/151
          </span>
          {game.badges > 0 && (
            <>
              <span className="text-slate-500">·</span>
              <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                <Award className="w-3.5 h-3.5" />
                {game.badges} {game.badges === 1 ? 'Insígnia' : 'Insígnias'}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <AccessibleTooltip
            title="Ginásios & Insígnias de Kanto"
            content="Desafie Brock, Misty, Lt. Surge, Erika, Sabrina e Giovanni para conquistar todas as 6 Insígnias."
            side="bottom"
          >
            <button
              type="button"
              onClick={() => setGymModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <Award className="w-3.5 h-3.5" />
              Ginásios ({game.badgeNames.length}/6)
            </button>
          </AccessibleTooltip>
          <GameAiToggle
            enabled={aiGemmaEnabled}
            onChange={(next) => {
              aiStepsRef.current = 0;
              setAiGemmaEnabled(next);
            }}
            compact
          />
          {gymModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
              <div className="w-full max-w-lg rounded-2xl border border-emerald-800/70 bg-[#0F1914] p-4 shadow-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-emerald-900/60 pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                      <Award className="w-4 h-4" />
                      Ginásios de Kanto &amp; Perfil de Insígnias
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Insígnias conquistadas: {game.badgeNames.length}/{KANTO_GYMS.length}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGym(null);
                      setGymModalOpen(false);
                    }}
                    className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {selectedGym ? (
                  <div className="space-y-3 rounded-xl border border-amber-500/30 bg-black/35 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white">
                        Líder {selectedGym.leader} · {selectedGym.city}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold text-slate-950"
                        style={{ backgroundColor: selectedGym.badgeColor }}
                      >
                        {selectedGym.badgeName}
                      </span>
                    </div>
                    <p className="text-xs italic text-emerald-100 leading-relaxed">
                      {game.badgeNames.includes(selectedGym.badgeName)
                        ? selectedGym.postDialogue
                        : selectedGym.preDialogue}
                    </p>
                    <div className="text-[11px] text-slate-300">
                      Time: {selectedGym.team.map((t) => `${getSpecies(t.speciesId)?.name || t.speciesId} Nv.${t.level}`).join(' · ')}
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedGym(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white"
                      >
                        Voltar
                      </button>
                      <button
                        type="button"
                        onClick={() => startGymChallenge(selectedGym)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400"
                      >
                        <Swords className="w-3.5 h-3.5" />
                        Desafiar {selectedGym.leader}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[60vh] overflow-y-auto">
                    {KANTO_GYMS.map((gym) => {
                      const won = game.badgeNames.includes(gym.badgeName);
                      return (
                        <button
                          key={gym.id}
                          type="button"
                          onClick={() => setSelectedGym(gym)}
                          className={`text-left rounded-xl border p-2.5 transition-all ${
                            won
                              ? 'border-amber-400/50 bg-amber-500/10 hover:bg-amber-500/20'
                              : 'border-emerald-900/70 bg-black/30 hover:border-emerald-500/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-xs text-white">{gym.leader}</span>
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-bold text-slate-950"
                              style={{ backgroundColor: gym.badgeColor }}
                            >
                              {won ? `✓ ${gym.badgeName}` : gym.badgeName}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {gym.city} · {gym.team.length} Pokémon
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
          {false && (
          <AccessibleTooltip
            title="Eventos Dinâmicos (Gemma)"
            content={
              aiAvailable
                ? 'Ativa encontros narrativos ocasionais com escolhas ao caminhar pelas rotas.'
                : 'Requer GEMINI_API_KEY configurada nos Segredos do servidor.'
            }
            side="bottom"
          >
            <button
              type="button"
              disabled={!aiAvailable}
              onClick={() => {
                aiStepsRef.current = 0;
                setAiGemmaEnabled((v) => !v);
              }}
              aria-pressed={aiGemmaEnabled && aiAvailable}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                !aiAvailable
                  ? 'border-slate-800 bg-slate-900/60 text-slate-500 opacity-55 cursor-not-allowed'
                  : aiGemmaEnabled
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200 cursor-pointer'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:text-slate-100 cursor-pointer'
              }`}
            >
              {aiEncounterLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>IA (Gemma): {aiGemmaEnabled && aiAvailable ? 'On' : 'Off'}</span>
            </button>
          </AccessibleTooltip>
          )}
          <button
            type="button"
            onClick={() => {
              casualSfx.match();
              setGame((prev) => healParty(prev));
            }}
            disabled={Boolean(battle)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700/85 hover:bg-emerald-600 disabled:opacity-40 text-white font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Centro Pokémon</span>
          </button>
          <button
            type="button"
            onClick={() => {
              aiAbortRef.current?.abort();
              setAiEncounter(null);
              localStorage.removeItem(STORAGE_KEY);
              localStorage.removeItem(SHINY_STORAGE_KEY);
              setShinyReg({ uids: [], speciesIds: [] });
              setWildShinyUid(null);
              setSwapStorageUid(null);
              setGame(createInitialPocketState());
            }}
            aria-label="Nova aventura"
            title="Nova aventura"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
        {/* Stage Column */}
        <div className="lg:col-span-8 flex flex-col p-4 gap-3 border-b lg:border-b-0 lg:border-r border-emerald-950 min-h-0">
          {battle && activeMon && enemyMon ? (
            /* SCENIC BIOME-MATCHED BATTLE SCREEN */
            <div className="flex-1 flex flex-col justify-between rounded-2xl border border-emerald-900/70 bg-[#0E1714] p-4 gap-3 overflow-hidden">
              {/* Panoramic Battle Stage */}
              <div
                className={`relative flex-1 min-h-[290px] rounded-xl border border-white/10 bg-gradient-to-b ${currentTheme.skyGrad} p-4 flex flex-col justify-between overflow-hidden`}
              >
                <style>{`
                  @keyframes pkBallArc {
                    0% { transform: translate(-240px, 120px) scale(0.65) rotate(0deg); opacity: 0.9; }
                    45% { transform: translate(-110px, -78px) scale(1.1) rotate(360deg); opacity: 1; }
                    100% { transform: translate(0px, 6px) scale(0.95) rotate(720deg); opacity: 1; }
                  }
                  @keyframes pkBallShake {
                    0%, 100% { transform: translate(0px, 6px) rotate(0deg); }
                    20% { transform: translate(-5px, 6px) rotate(-22deg); }
                    40% { transform: translate(5px, 6px) rotate(22deg); }
                    60% { transform: translate(-4px, 6px) rotate(-16deg); }
                    80% { transform: translate(4px, 6px) rotate(16deg); }
                  }
                  @keyframes pkStrikeRing {
                    0% { transform: scale(0.35); opacity: 0.95; }
                    100% { transform: scale(2.1); opacity: 0; }
                  }
                `}</style>

                {/* Illustrated Biome Backdrop */}
                <BiomeBackdropSvg biome={currentMap.biome} horizonColor={currentTheme.horizonColor} />

                {/* Enemy Row (Status Plate Left + Sprite Right) */}
                {(() => {
                  const enemyShiny = isMonShiny(enemyMon.uid);
                  const enemySp = getSpecies(enemyMon.speciesId);
                  const enemyHiddenInBall =
                    ballThrowAnim &&
                    (ballThrowAnim.phase === 'shake' || ballThrowAnim.phase === 'caught');
                  return (
                    <div className="relative z-10 flex items-start justify-between gap-4">
                      <div
                        className={`w-64 rounded-xl bg-slate-950/85 border px-3.5 py-2.5 space-y-1.5 shadow-lg ${
                          enemyShiny ? 'border-amber-400/80 shadow-amber-500/20' : 'border-slate-700/80'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs gap-1">
                          <span className="font-bold text-white truncate inline-flex items-center gap-1">
                            #{String(enemySp.dexNumber).padStart(3, '0')} {enemyMon.nickname}
                            {enemyShiny && (
                              <span
                                title="Pokémon Shiny raro!"
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/70 text-[9px] font-black text-amber-300 shrink-0"
                              >
                                <Sparkles className="w-2.5 h-2.5" />★
                              </span>
                            )}
                          </span>
                          <span className="font-mono text-amber-300 shrink-0 ml-1">
                            Nv.{enemyMon.level}
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 ease-out ${hpBarColor(enemyMon.hp, enemyMon.maxHp)}`}
                            style={{ width: `${Math.max(0, (enemyMon.hp / enemyMon.maxHp) * 100)}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] font-mono text-slate-300 tabular-nums">
                          <span>
                            HP {enemyMon.hp}/{enemyMon.maxHp}
                          </span>
                          <span style={{ color: TYPE_COLORS[enemySp.type] }}>
                            {enemySp.type}
                            {enemySp.secondaryType ? `/${enemySp.secondaryType}` : ''}
                          </span>
                        </div>
                      </div>

                      <div className="relative flex flex-col items-center mr-4 sm:mr-10 mt-1">
                        <div
                          className={`absolute bottom-1 w-36 h-8 rounded-full bg-gradient-to-b ${currentTheme.platformGrad} border border-white/20 shadow-lg`}
                        />
                        {enemyShiny && !enemyHiddenInBall && (
                          <span className="absolute -top-2 -right-2 z-20 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black shadow-lg animate-pulse">
                            <Sparkles className="w-3 h-3" />★ SHINY
                          </span>
                        )}
                        {vfxBurst?.target === 'enemy' && (
                          <>
                            <span
                              aria-hidden="true"
                              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full z-20 pointer-events-none"
                              style={{
                                border: `3px solid ${vfxBurst.color}`,
                                boxShadow: `0 0 18px ${vfxBurst.color}`,
                                animation: 'pkStrikeRing 420ms ease-out forwards',
                              }}
                            />
                            <div
                              className="absolute -top-3 z-20 px-2.5 py-0.5 rounded-md font-mono text-xs font-extrabold text-slate-950 shadow-lg animate-bounce"
                              style={{ backgroundColor: vfxBurst.color }}
                            >
                              {vfxBurst.label}
                            </div>
                          </>
                        )}
                        {ballThrowAnim && (
                          <div
                            key={`${ballThrowAnim.seq}-${ballThrowAnim.phase}`}
                            className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none"
                          >
                            <div
                              style={{
                                animation:
                                  ballThrowAnim.phase === 'arc'
                                    ? 'pkBallArc 440ms cubic-bezier(0.22, 0.72, 0.36, 1) forwards'
                                    : ballThrowAnim.phase === 'shake'
                                      ? 'pkBallShake 620ms ease-in-out infinite'
                                      : undefined,
                              }}
                              className="relative flex items-center justify-center"
                            >
                              <PokeballIconSvg size={44} variant={ballThrowAnim.ballType} />
                              {ballThrowAnim.phase === 'caught' && (
                                <Sparkles className="absolute -top-3 -right-3 w-5 h-5 text-amber-300 animate-ping" />
                              )}
                            </div>
                          </div>
                        )}
                        <div
                          className={`relative z-10 transition-all duration-300 ${
                            enemyHiddenInBall ? 'scale-0 opacity-0' : 'scale-100 opacity-100'
                          }`}
                          style={
                            enemyShiny
                              ? {
                                  filter:
                                    'hue-rotate(38deg) saturate(1.35) drop-shadow(0 0 10px rgba(251,191,36,0.75))',
                                }
                              : undefined
                          }
                        >
                          <KantoSpriteRenderer
                            species={enemySp}
                            size={132}
                            hit={hitTarget === 'enemy'}
                            animateIdle
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Player Row (Sprite Left + Status Plate Right) */}
                {(() => {
                  const playerShiny = isMonShiny(activeMon.uid);
                  const playerSp = getSpecies(activeMon.speciesId);
                  return (
                    <div className="relative z-10 flex items-end justify-between gap-4">
                      <div className="relative flex flex-col items-center ml-4 sm:ml-10">
                        <div
                          className={`absolute bottom-1 w-40 h-9 rounded-full bg-gradient-to-b ${currentTheme.platformGrad} border border-white/20 shadow-lg`}
                        />
                        {vfxBurst?.target === 'player' && (
                          <>
                            <span
                              aria-hidden="true"
                              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full z-20 pointer-events-none"
                              style={{
                                border: `3px solid ${vfxBurst.color}`,
                                boxShadow: `0 0 18px ${vfxBurst.color}`,
                                animation: 'pkStrikeRing 420ms ease-out forwards',
                              }}
                            />
                            <div
                              className="absolute -top-3 z-20 px-2.5 py-0.5 rounded-md font-mono text-xs font-extrabold text-slate-950 shadow-lg animate-bounce"
                              style={{ backgroundColor: vfxBurst.color }}
                            >
                              {vfxBurst.label}
                            </div>
                          </>
                        )}
                        <div
                          className="relative z-10"
                          style={
                            playerShiny
                              ? {
                                  filter:
                                    'hue-rotate(38deg) saturate(1.35) drop-shadow(0 0 10px rgba(251,191,36,0.75))',
                                }
                              : undefined
                          }
                        >
                          <KantoSpriteRenderer
                            species={playerSp}
                            size={140}
                            flip
                            hit={hitTarget === 'player'}
                          />
                        </div>
                      </div>

                      <div
                        className={`w-64 rounded-xl bg-slate-950/85 border px-3.5 py-2.5 space-y-1.5 shadow-lg ${
                          playerShiny ? 'border-amber-400/80' : 'border-slate-700/80'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs gap-1">
                          <span className="font-bold text-white truncate inline-flex items-center gap-1">
                            {activeMon.nickname}
                            {playerShiny && (
                              <span className="inline-flex items-center gap-0.5 px-1 rounded bg-amber-400/20 border border-amber-300/60 text-[9px] font-black text-amber-300">
                                <Sparkles className="w-2.5 h-2.5" />★
                              </span>
                            )}
                          </span>
                          <span className="font-mono text-emerald-300">Nv.{activeMon.level}</span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 ease-out ${hpBarColor(activeMon.hp, activeMon.maxHp)}`}
                            style={{ width: `${Math.max(0, (activeMon.hp / activeMon.maxHp) * 100)}%` }}
                          />
                        </div>
                        <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-sky-400 transition-all duration-500 ease-out"
                            style={{
                              width: `${Math.min(100, (activeMon.xp / Math.max(1, activeMon.xpToNext)) * 100)}%`,
                            }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] font-mono text-slate-300 tabular-nums">
                          <span>
                            HP {activeMon.hp}/{activeMon.maxHp}
                          </span>
                          <span>
                            XP {activeMon.xp}/{activeMon.xpToNext}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Battle Dialogue Log */}
              <div className="rounded-xl bg-slate-950/90 border border-slate-700/80 px-4 py-3 text-sm text-slate-100 shrink-0">
                {battle.log}
              </div>

              {/* Battle Command Deck */}
              {battle.phase === 'victory' || battle.phase === 'caught' ? (
                <button
                  type="button"
                  onClick={() => setGame((prev) => finishVictory(prev))}
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer"
                >
                  Continuar na Rota
                </button>
              ) : battle.phase === 'defeat' ? (
                <button
                  type="button"
                  onClick={() => {
                    setWildShinyUid(null);
                    setGame((prev) => ({
                      ...healParty(prev),
                      mapId: 'pallet_town',
                      playerX: 6,
                      playerY: 5,
                      battle: null,
                    }));
                  }}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
                >
                  Voltar ao Centro Pokémon (Vila Pallet)
                </button>
              ) : (
                <div className="space-y-2.5 shrink-0">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBattleSubMenu('moves')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        battleSubMenu === 'moves'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      Golpes
                    </button>
                    <button
                      type="button"
                      onClick={() => setBattleSubMenu('bag')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        battleSubMenu === 'bag'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      Mochila & Pokébolas
                    </button>
                    <button
                      type="button"
                      onClick={() => setBattleSubMenu('party')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        battleSubMenu === 'party'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      Trocar Equipe
                    </button>
                    {battle.kind === 'wild' && (
                      <button
                        type="button"
                        onClick={handleFlee}
                        className="ml-auto px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer"
                      >
                        Fugir
                      </button>
                    )}
                  </div>

                  {battleSubMenu === 'moves' && (
                    <div className="grid grid-cols-2 gap-2">
                      {getSpecies(activeMon.speciesId).moves.map((mv) => {
                        const enemySp = getSpecies(enemyMon.speciesId);
                        const mult =
                          mv.kind === 'attack'
                            ? getTypeMultiplier(mv.type, enemySp.type, enemySp.secondaryType)
                            : 1;
                        const effBadge =
                          mv.kind !== 'attack'
                            ? null
                            : mult >= 2
                              ? {
                                  label: `Super efetivo ${mult}×`,
                                  cls: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
                                }
                              : mult <= 0.35
                                ? {
                                    label: 'Sem efeito',
                                    cls: 'bg-slate-700/70 border-slate-500/50 text-slate-300',
                                  }
                                : mult < 1
                                  ? {
                                      label: `Pouco efetivo ${mult}×`,
                                      cls: 'bg-amber-500/15 border-amber-400/45 text-amber-300',
                                    }
                                  : null;

                        return (
                          <button
                            key={mv.id}
                            type="button"
                            onClick={() => handleUseMove(mv)}
                            className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-800/95 hover:bg-slate-700 border border-slate-700 text-left transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-white truncate">
                                  {mv.name}
                                </span>
                                {effBadge && (
                                  <span
                                    className={`px-1.5 py-[1px] rounded border text-[9.5px] font-semibold leading-tight whitespace-nowrap ${effBadge.cls}`}
                                  >
                                    {effBadge.label}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px]" style={{ color: TYPE_COLORS[mv.type] }}>
                                {mv.type} · {mv.kind === 'heal' ? 'Cura' : `Poder ${mv.power}`}
                              </div>
                            </div>
                            <Swords className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {battleSubMenu === 'bag' && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <button
                        type="button"
                        disabled={game.inventory.pokeball <= 0}
                        onClick={() => handleThrowBall('pokeball')}
                        className="inline-flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-rose-950/70 hover:bg-rose-900/70 border border-rose-700/60 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
                      >
                        <PokeballIconSvg variant="pokeball" size={18} />
                        <span>Pokébola ({game.inventory.pokeball})</span>
                      </button>
                      <button
                        type="button"
                        disabled={game.inventory.superball <= 0}
                        onClick={() => handleThrowBall('superball')}
                        className="inline-flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-sky-950/70 hover:bg-sky-900/70 border border-sky-700/60 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
                      >
                        <PokeballIconSvg variant="superball" size={18} />
                        <span>Super ({game.inventory.superball})</span>
                      </button>
                      <button
                        type="button"
                        disabled={game.inventory.ultraball <= 0}
                        onClick={() => handleThrowBall('ultraball')}
                        className="inline-flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-amber-950/70 hover:bg-amber-900/70 border border-amber-600/60 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
                      >
                        <PokeballIconSvg variant="ultraball" size={18} />
                        <span>Ultra ({game.inventory.ultraball})</span>
                      </button>
                      <button
                        type="button"
                        disabled={game.inventory.potion <= 0}
                        onClick={handleUsePotion}
                        className="p-2.5 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-700/60 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
                      >
                        Poção +55 ({game.inventory.potion})
                      </button>
                    </div>
                  )}

                  {battleSubMenu === 'party' && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {game.party.map((mon, idx) => {
                        const shiny = isMonShiny(mon.uid);
                        return (
                          <button
                            key={mon.uid}
                            type="button"
                            disabled={mon.hp <= 0 || idx === battle.activePartyIndex}
                            onClick={() => handleSwitchParty(idx)}
                            className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-45 text-left text-xs cursor-pointer"
                          >
                            <div style={shiny ? { filter: 'hue-rotate(38deg) saturate(1.35)' } : undefined}>
                              <KantoSpriteRenderer species={getSpecies(mon.speciesId)} size={34} />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-white truncate">
                                {mon.nickname} {shiny ? '★ ' : ''}Nv.{mon.level}
                              </div>
                              <div className="text-emerald-300 font-mono">
                                HP {mon.hp}/{mon.maxHp}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* OVERWORLD MAP VIEW + QUICK KANTO ROUTE BAR WITH CAPTURE PROGRESS */
            <>
              <div className="space-y-1.5 shrink-0">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  {ROUTE_ORDER.map((rid: RouteMapId) => {
                    const r = ROUTE_MAPS[rid];
                    const active = game.mapId === rid;
                    const prog = routeCaptureProgress[rid];
                    const complete = prog.total > 0 && prog.caught >= prog.total;
                    return (
                      <button
                        key={rid}
                        type="button"
                        onClick={() => {
                          casualSfx.switch();
                          setGame((prev) => travelToRoute(prev, rid));
                        }}
                        title={`${r.name}: ${prog.caught}/${prog.total} espécies capturadas`}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer flex flex-col gap-0.5 ${
                          active
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>{r.shortName}</span>
                          <span
                            className={`text-[9.5px] font-mono tabular-nums ${
                              complete
                                ? 'text-amber-300 font-bold'
                                : active
                                  ? 'text-emerald-100'
                                  : 'text-slate-400'
                            }`}
                          >
                            {prog.caught}/{prog.total}
                            {complete ? ' ★' : ''}
                          </span>
                        </div>
                        <div className="w-full h-1 rounded-full bg-black/35 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              complete ? 'bg-amber-300' : active ? 'bg-white/90' : 'bg-emerald-400'
                            }`}
                            style={{ width: `${prog.pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Active Route Capture Progress Strip */}
                {(() => {
                  const prog = routeCaptureProgress[game.mapId];
                  const complete = prog.total > 0 && prog.caught >= prog.total;
                  return (
                    <div className="flex items-center gap-2.5 px-2.5 py-1 rounded-lg bg-[#0B1410] border border-emerald-950/90 text-[11px]">
                      <span className="text-slate-400 whitespace-nowrap">
                        Captura na rota:
                      </span>
                      <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            complete ? 'bg-amber-400' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${prog.pct}%` }}
                        />
                      </div>
                      <span
                        className={`font-mono font-semibold tabular-nums whitespace-nowrap ${
                          complete ? 'text-amber-300' : 'text-emerald-300'
                        }`}
                      >
                        {prog.caught}/{prog.total} espécies capturadas
                      </span>
                    </div>
                  );
                })()}
              </div>

              <div className="flex-1 min-h-0 flex items-center justify-center bg-[#09110D] rounded-2xl border border-emerald-950 p-2.5">
                <canvas
                  ref={canvasRef}
                  width={14 * 48}
                  height={10 * 48}
                  data-testid="pocket-routes-canvas"
                  className="w-full h-full max-w-[740px] object-contain rounded-lg border border-emerald-900/50"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="text-xs text-emerald-100/90 flex-1 min-w-[200px]">
                  <p className="font-medium">{game.toast}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {currentMap.subtitle} · WASD ou Setas para explorar
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Andar para esquerda"
                    onClick={() => handleStep(-1, 0)}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      aria-label="Andar para cima"
                      onClick={() => handleStep(0, -1)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Andar para baixo"
                      onClick={() => handleStep(0, 1)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    aria-label="Andar para direita"
                    onClick={() => handleStep(1, 0)}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {aiEncounter && (
                <div className="rounded-xl border border-amber-400/50 bg-[#131F19] p-3.5 space-y-2.5 shadow-xl shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{aiEncounter.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAiEncounter(null)}
                      aria-label="Fechar encontro"
                      className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {aiEncounter.description}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {aiEncounter.choices.map((ch, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleResolveAiChoice(ch)}
                        className="text-left px-2.5 py-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-700/60 text-xs text-emerald-100 font-medium transition-colors cursor-pointer"
                      >
                        {ch.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Side Panel: Equipe + PC Box / Pokédex 151 / Loja */}
        <div className="lg:col-span-4 flex flex-col min-h-0 bg-[#101A15] p-4 gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950/75 border border-emerald-950 shrink-0">
            <button
              type="button"
              onClick={() => setSideTab('equipe')}
              className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                sideTab === 'equipe'
                  ? 'bg-emerald-600/30 text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Equipe ({game.party.length}/6)</span>
            </button>
            <button
              type="button"
              onClick={() => setSideTab('dex')}
              className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                sideTab === 'dex'
                  ? 'bg-emerald-600/30 text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Pokédex 151</span>
            </button>
            <button
              type="button"
              onClick={() => setSideTab('loja')}
              className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                sideTab === 'loja'
                  ? 'bg-emerald-600/30 text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Loja</span>
            </button>
          </div>

          {sideTab === 'equipe' && (
            <div className="flex-1 min-h-0 flex flex-col gap-2">
              {/* Active Party / PC Box Switcher */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setTeamSubTab('party')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    teamSubTab === 'party'
                      ? 'bg-emerald-600/25 border-emerald-500/50 text-emerald-200'
                      : 'bg-[#0B120E] border-emerald-950 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Equipe Ativa ({game.party.length}/6)
                </button>
                <button
                  type="button"
                  onClick={() => setTeamSubTab('pc')}
                  className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    teamSubTab === 'pc'
                      ? 'bg-sky-600/25 border-sky-500/50 text-sky-200'
                      : 'bg-[#0B120E] border-emerald-950 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <HardDrive className="w-3 h-3" />
                  <span>PC Box ({game.storage.length})</span>
                </button>
              </div>

              {swapStorageUid && (
                <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/50 text-[11px] text-amber-200 flex items-center justify-between gap-2 shrink-0">
                  <span>Clique em um Pokémon da Equipe Ativa para trocar!</span>
                  <button
                    type="button"
                    onClick={() => setSwapStorageUid(null)}
                    className="text-[10px] underline text-amber-300 cursor-pointer shrink-0"
                  >
                    Cancelar
                  </button>
                </div>
              )}

              {teamSubTab === 'party' ? (
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {game.party.map((mon, idx) => {
                    const sp = getSpecies(mon.speciesId);
                    const shiny = isMonShiny(mon.uid);
                    return (
                      <div
                        key={mon.uid}
                        onClick={() => {
                          if (swapStorageUid && !battle) handleSwapWithPc(idx, swapStorageUid);
                        }}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border bg-[#0B120E] transition-colors ${
                          swapStorageUid
                            ? 'border-amber-400/70 hover:bg-amber-950/30 cursor-pointer'
                            : shiny
                              ? 'border-amber-500/55'
                              : 'border-emerald-950'
                        }`}
                      >
                        <div
                          className="relative shrink-0"
                          style={shiny ? { filter: 'hue-rotate(38deg) saturate(1.35)' } : undefined}
                        >
                          <KantoSpriteRenderer species={sp} size={50} />
                          {shiny && (
                            <span
                              title="Shiny"
                              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[9px] font-black shadow"
                            >
                              ★
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between text-xs gap-1">
                            <span className="font-semibold text-white truncate inline-flex items-center gap-1">
                              #{String(sp.dexNumber).padStart(3, '0')} {mon.nickname}
                              {shiny && <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />}
                            </span>
                            <span className="font-mono text-emerald-300 shrink-0">
                              Nv.{mon.level}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden my-1">
                            <div
                              className={`h-full ${hpBarColor(mon.hp, mon.maxHp)}`}
                              style={{ width: `${Math.max(0, (mon.hp / mon.maxHp) * 100)}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10.5px] text-slate-400 font-mono tabular-nums">
                            <span>
                              HP {mon.hp}/{mon.maxHp}
                            </span>
                            <span style={{ color: TYPE_COLORS[sp.type] }}>{sp.type}</span>
                          </div>
                          {!battle && !swapStorageUid && (
                            <div className="flex items-center gap-1.5 mt-1.5">
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleSetPartyLead(idx)}
                                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-emerald-300 cursor-pointer"
                                >
                                  Líder
                                </button>
                              )}
                              {idx === 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-[10px] text-emerald-300 font-semibold">
                                  Líder
                                </span>
                              )}
                              {game.party.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleDepositToPc(idx)}
                                  className="ml-auto px-1.5 py-0.5 rounded bg-slate-800 hover:bg-sky-900/60 text-[10px] text-sky-300 cursor-pointer"
                                >
                                  Enviar ao PC
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <div className="pt-2 border-t border-emerald-950 grid grid-cols-2 gap-1.5 text-xs text-slate-300 tabular-nums">
                    <div className="flex items-center gap-1.5">
                      <PokeballIconSvg variant="pokeball" size={16} />
                      <span>Pokébola: {game.inventory.pokeball}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <PokeballIconSvg variant="superball" size={16} />
                      <span>Super: {game.inventory.superball}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <PokeballIconSvg variant="ultraball" size={16} />
                      <span>Ultra: {game.inventory.ultraball}</span>
                    </div>
                    <div>Poções: {game.inventory.potion}</div>
                  </div>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {game.storage.length === 0 ? (
                    <div className="rounded-xl border border-emerald-950 bg-[#0B120E] p-5 text-center space-y-1.5">
                      <HardDrive className="w-6 h-6 text-slate-500 mx-auto" />
                      <p className="text-xs font-medium text-slate-300">PC Box vazio</p>
                      <p className="text-[11px] text-slate-500">
                        Capture mais de 6 Pokémon ou envie membros da equipe para o PC para organizar
                        e trocar seu time.
                      </p>
                    </div>
                  ) : (
                    game.storage.map((mon) => {
                      const sp = getSpecies(mon.speciesId);
                      const shiny = isMonShiny(mon.uid);
                      return (
                        <div
                          key={mon.uid}
                          className={`flex items-center gap-2.5 p-2.5 rounded-xl border bg-[#0B120E] ${
                            shiny ? 'border-amber-500/55' : 'border-sky-950/80'
                          }`}
                        >
                          <div
                            className="relative shrink-0"
                            style={shiny ? { filter: 'hue-rotate(38deg) saturate(1.35)' } : undefined}
                          >
                            <KantoSpriteRenderer species={sp} size={46} />
                            {shiny && (
                              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[9px] font-black shadow">
                                ★
                              </span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between text-xs gap-1">
                              <span className="font-semibold text-white truncate inline-flex items-center gap-1">
                                #{String(sp.dexNumber).padStart(3, '0')} {mon.nickname}
                                {shiny && <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />}
                              </span>
                              <span className="font-mono text-sky-300 shrink-0">
                                Nv.{mon.level}
                              </span>
                            </div>
                            <div className="text-[10.5px] font-mono text-slate-400 flex items-center justify-between">
                              <span>
                                HP {mon.hp}/{mon.maxHp}
                              </span>
                              <span style={{ color: TYPE_COLORS[sp.type] }}>{sp.type}</span>
                            </div>
                            {!battle && (
                              <div className="flex items-center gap-1.5 mt-1.5">
                                {game.party.length < 6 ? (
                                  <button
                                    type="button"
                                    onClick={() => handleWithdrawFromPc(mon.uid)}
                                    className="px-2 py-0.5 rounded bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/50 text-[10px] font-semibold text-emerald-200 cursor-pointer"
                                  >
                                    Trazer à Equipe
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSwapStorageUid(mon.uid);
                                    setTeamSubTab('party');
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-[10px] font-semibold text-amber-200 cursor-pointer"
                                >
                                  <ArrowLeftRight className="w-2.5 h-2.5" />
                                  Trocar
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {sideTab === 'dex' && (
            <div className="flex-1 min-h-0 flex flex-col gap-2">
              <div className="relative shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dexQuery}
                  onChange={(e) => setDexQuery(e.target.value)}
                  placeholder="Buscar entre os 151 (nome, nº ou tipo)..."
                  aria-label="Buscar na Pokédex 151"
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0B120E] border border-emerald-950 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex items-center gap-1 shrink-0 text-[11px]">
                {(
                  [
                    ['all', `Todos (151)`],
                    ['caught', `Capturados (${game.caughtIds.length})`],
                    ['seen', `Vistos (${game.seenIds.length})`],
                  ] as const
                ).map(([f, lbl]) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setDexFilter(f)}
                    className={`flex-1 py-1 rounded-md font-medium cursor-pointer ${
                      dexFilter === f
                        ? 'bg-emerald-600/30 text-emerald-300'
                        : 'bg-[#0B120E] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
                {shinyReg.speciesIds.length > 0 && (
                  <span
                    title="Espécies Shiny registradas"
                    className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded-md bg-amber-500/20 border border-amber-400/45 text-amber-300 font-mono text-[10px] font-bold shrink-0"
                  >
                    <Star className="w-2.5 h-2.5 fill-current" />
                    {shinyReg.speciesIds.length}
                  </span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-2 pr-1">
                {filteredDex.map((sp) => {
                  const caught = game.caughtIds.includes(sp.id);
                  const seen = game.seenIds.includes(sp.id) || caught;
                  const hasShiny = shinyReg.speciesIds.includes(sp.id);
                  return (
                    <div
                      key={sp.id}
                      className={`relative flex items-center gap-2 p-2 rounded-xl border text-xs ${
                        hasShiny
                          ? 'border-amber-500/65 bg-amber-950/20'
                          : caught
                            ? 'border-emerald-700/70 bg-emerald-950/30'
                            : 'border-slate-800/80 bg-[#0B120E]'
                      }`}
                    >
                      {hasShiny && (
                        <span
                          title="Shiny registrado!"
                          className="absolute top-1 right-1 inline-flex items-center gap-0.5 px-1 py-[1px] rounded bg-amber-400/20 border border-amber-300/60 text-[9px] font-black text-amber-300"
                        >
                          <Sparkles className="w-2.5 h-2.5" />★
                        </span>
                      )}
                      <div style={hasShiny ? { filter: 'hue-rotate(38deg) saturate(1.35)' } : undefined}>
                        <KantoSpriteRenderer species={sp} size={46} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">
                          #{String(sp.dexNumber).padStart(3, '0')} {sp.name}
                        </div>
                        <div className="text-[11px] truncate" style={{ color: TYPE_COLORS[sp.type] }}>
                          {sp.type}
                          {sp.secondaryType ? `/${sp.secondaryType}` : ''}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {hasShiny ? 'Shiny ★' : caught ? 'Capturado' : seen ? 'Visto' : 'Selvagem'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {sideTab === 'loja' && (
            <div className="flex-1 space-y-2.5 text-xs overflow-y-auto pr-1">
              <p className="text-slate-400">
                Use suas moedas de batalha no PokéMart de Kanto para capturar todos os 151.
              </p>
              {[
                {
                  id: 'pokeball' as const,
                  name: 'Pokébola',
                  desc: 'Captura Pokémon selvagens nas rotas',
                  price: 60,
                },
                {
                  id: 'superball' as const,
                  name: 'Super Bola',
                  desc: 'Taxa de captura +65% maior',
                  price: 140,
                },
                {
                  id: 'ultraball' as const,
                  name: 'Ultra Bola',
                  desc: 'Taxa +130% — ideal para Lendários (#144–#151)',
                  price: 260,
                },
                {
                  id: 'potion' as const,
                  name: 'Poção de Cura',
                  desc: 'Restaura +55 HP em batalha',
                  price: 80,
                },
              ].map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl border border-emerald-950 bg-[#0B120E]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.id !== 'potion' && <PokeballIconSvg variant={item.id} size={22} />}
                    <div className="min-w-0">
                      <div className="font-semibold text-white">{item.name}</div>
                      <div className="text-[11px] text-slate-400">{item.desc}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={game.inventory.coins < item.price}
                    onClick={() => handleBuyItem(item.id, item.price)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold whitespace-nowrap cursor-pointer"
                  >
                    {item.price} moedas
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
