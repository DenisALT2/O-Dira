import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  DoorOpen,
  FolderOpen,
  Loader2,
  Lock,
  LockOpen,
  MessageSquare,
  PhoneCall,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { QuimeAvatarConfig } from '../../../../core/types/vault';
import { DEFAULT_QUIME_AVATAR, QuimeAvatarSvg } from '../../quime/QuimeAvatarSvg';
import { casualSfx } from '../../../../shared/utils/casualAudio';
import {
  BUILDING_RESIDENTS,
  advanceToNextVisitor,
  calculateShiftRank,
  createShift,
  evaluateVisitorDecision,
  type NeighborShiftState,
  type ResidentAppearance,
  type ShiftVisitor,
} from '../../../../shared/utils/neighborLogic';
import { generateAiJson, generateAiText, useAiAvailability } from '../../../../services/aiService';
import { parseNeighborProfileJson } from '../../../../shared/utils/aiJsonLogic';
import { AccessibleTooltip } from '../../../../shared/ui';
import { GameAiToggle } from '../../shared/GameAiToggle';

export interface NotMyNeighborGameProps {
  shiftsCleared: number;
  onShiftCleared: (shiftNumber: number) => void;
  playerAvatar?: QuimeAvatarConfig;
  inWorld?: boolean;
  onExit?: () => void;
}

const ACCESSORY_LABEL: Record<ResidentAppearance['accessory'], string> = {
  nenhum: 'Nenhum',
  oculos: 'Óculos',
  chapeu: 'Chapéu',
  boina: 'Boina',
  brinco: 'Brinco',
};

const FEATURE_LABEL: Record<ResidentAppearance['facialFeature'], string> = {
  nenhum: 'Nenhum',
  bigode: 'Bigode',
  pinta: 'Pinta',
  cicatriz: 'Cicatriz',
  barba: 'Barba',
};

function ResidentPortraitSvg({
  appearance,
  size = 160,
  dimmed = false,
}: {
  appearance: ResidentAppearance;
  size?: number;
  dimmed?: boolean;
}) {
  const {
    skinColor,
    hairColor,
    hairStyle,
    eyeColor,
    eyeAnomaly = 'normal',
    accessory,
    facialFeature,
    shirtColor,
    mouthAnomaly = 'normal',
  } = appearance;

  const uid = `res_${skinColor.replace('#', '')}_${hairColor.replace('#', '')}_${shirtColor.replace('#', '')}_${hairStyle}_${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      role="img"
      aria-label="Retrato do visitante"
      className={`shrink-0 ${dimmed ? 'opacity-65' : ''}`}
    >
      <defs>
        <linearGradient id={`${uid}_bg`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#2A312C" />
          <stop offset="100%" stopColor="#171C19" />
        </linearGradient>
        <clipPath id={`${uid}_frame`}>
          <rect x="6" y="6" width="148" height="148" rx="8" />
        </clipPath>
      </defs>

      {/* Clean ID Photo Frame */}
      <rect width="160" height="160" rx="11" fill="#131715" />
      <rect x="6" y="6" width="148" height="148" rx="8" fill={`url(#${uid}_bg)`} />

      <g clipPath={`url(#${uid}_frame)`}>
        {/* Subtle studio backdrop halo */}
        <circle cx="80" cy="70" r="56" fill="#FFFFFF" opacity="0.045" />

        {/* Back Hair Layer */}
        {hairStyle === 'ondulado' && (
          <path
            d="M 41 62 C 37 32 54 20 80 20 C 106 20 123 32 119 62 C 122 80 124 98 117 113 C 108 117 101 112 97 104 L 63 104 C 59 112 52 117 43 113 C 36 98 38 80 41 62 Z"
            fill={hairColor}
            stroke="#111827"
            strokeWidth="1.6"
          />
        )}
        {hairStyle === 'coque' && (
          <g>
            <circle cx="80" cy="24" r="14.5" fill={hairColor} stroke="#111827" strokeWidth="1.6" />
            <path d="M 71 21 Q 80 15 89 21" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="2" fill="none" strokeLinecap="round" />
            <ellipse cx="80" cy="58" rx="34" ry="30" fill={hairColor} />
          </g>
        )}

        {/* Clean Bust & Tailored Collar */}
        <path
          d="M 24 156 C 28 123 47 115 80 115 C 113 115 132 123 136 156 Z"
          fill={shirtColor}
          stroke="#111827"
          strokeWidth="1.6"
        />
        <path d="M 65 115 L 80 135 L 95 115 Z" fill="#F8FAFC" opacity="0.92" />
        <path d="M 65 115 L 74 134 L 65 137 L 57 120 Z" fill="#000000" opacity="0.18" />
        <path d="M 95 115 L 86 134 L 95 137 L 103 120 Z" fill="#000000" opacity="0.18" />
        <line x1="80" y1="135" x2="80" y2="154" stroke="#000000" strokeOpacity="0.22" strokeWidth="1.5" />

        {/* Neck & Clean Chin Cast Shadow */}
        <path
          d="M 68 95 L 92 95 L 92 118 Q 80 124 68 118 Z"
          fill={skinColor}
          stroke="#111827"
          strokeWidth="1.4"
        />
        <path d="M 69 98 Q 80 110 91 98 L 91 106 Q 80 113 69 106 Z" fill="#000000" opacity="0.15" />

        {/* Ears */}
        <path
          d="M 48 64 C 41 64 40 77 48 79"
          fill={skinColor}
          stroke="#111827"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M 112 64 C 119 64 120 77 112 79"
          fill={skinColor}
          stroke="#111827"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {accessory === 'brinco' && (
          <g>
            <circle cx="44.5" cy="82" r="3.4" fill="#FACC15" stroke="#78350F" strokeWidth="1.2" />
            <circle cx="115.5" cy="82" r="3.4" fill="#FACC15" stroke="#78350F" strokeWidth="1.2" />
          </g>
        )}

        {/* Sculpted Minimalist Head Silhouette */}
        <path
          d="M 48 64 C 48 39 61 30 80 30 C 99 30 112 39 112 64 C 112 85 99 103 80 105 C 61 103 48 85 48 64 Z"
          fill={skinColor}
          stroke="#111827"
          strokeWidth="1.7"
        />

        {/* Subtle Cheek Warmth */}
        <ellipse cx="59" cy="78" rx="6.5" ry="3.2" fill="#F43F5E" opacity="0.14" />
        <ellipse cx="101" cy="78" rx="6.5" ry="3.2" fill="#F43F5E" opacity="0.14" />

        {/* Front Hair Silhouettes */}
        {hairStyle === 'curto' && (
          <g>
            <path
              d="M 47 58 C 46 34 60 24 80 24 C 100 24 114 34 113 58 C 106 46 95 41 80 42 C 65 41 54 46 47 58 Z"
              fill={hairColor}
              stroke="#111827"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M 60 34 Q 80 28 98 34" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </g>
        )}
        {hairStyle === 'franja' && (
          <g>
            <path
              d="M 45 64 C 45 34 58 24 80 24 C 102 24 115 34 115 64 L 106 48 L 95 54 L 82 47 L 68 54 L 54 48 Z"
              fill={hairColor}
              stroke="#111827"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M 59 34 Q 80 28 101 34" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </g>
        )}
        {hairStyle === 'ondulado' && (
          <g>
            <path
              d="M 46 60 C 48 33 61 24 80 24 C 99 24 112 33 114 60 C 102 45 92 41 80 43 C 68 41 58 45 46 60 Z"
              fill={hairColor}
              stroke="#111827"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M 60 33 Q 80 27 99 33" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </g>
        )}
        {hairStyle === 'coque' && (
          <path
            d="M 48 56 C 50 35 63 28 80 28 C 97 28 110 35 112 56 C 100 44 91 41 80 42 C 69 41 60 44 48 56 Z"
            fill={hairColor}
            stroke="#111827"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        )}

        {/* Facial Hair (Beard sits cleanly under mouth) */}
        {facialFeature === 'barba' && (
          <path
            d="M 50 76 C 52 98 64 107 80 108 C 96 107 108 98 110 76 C 102 89 93 93 80 94 C 67 93 58 89 50 76 Z"
            fill={hairColor}
            stroke="#111827"
            strokeWidth="1.2"
          />
        )}

        {/* Eyebrows */}
        <path d="M 58 56.5 Q 66 53.5 74 56" stroke="#18181B" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M 86 56 Q 94 53.5 102 56.5" stroke="#18181B" strokeWidth="2.2" fill="none" strokeLinecap="round" />

        {/* Eyes & Doppelgänger Eye Anomalies */}
        {eyeAnomaly === 'oco' ? (
          <g>
            <ellipse cx="66" cy="66" rx="6.8" ry="5.6" fill="#09090B" />
            <ellipse cx="94" cy="66" rx="6.8" ry="5.6" fill="#09090B" />
          </g>
        ) : eyeAnomaly === 'desalinhado' ? (
          <g>
            <ellipse cx="65" cy="61.5" rx="6" ry="5.2" fill="#FFFFFF" stroke="#111827" strokeWidth="1.4" />
            <circle cx="65.5" cy="61.5" r="2.9" fill={eyeColor} />
            <circle cx="65.5" cy="61.5" r="1.3" fill="#09090B" />
            <circle cx="64.3" cy="60.3" r="0.9" fill="#FFFFFF" />
            <ellipse cx="95" cy="71.5" rx="6" ry="5.2" fill="#FFFFFF" stroke="#111827" strokeWidth="1.4" />
            <circle cx="94.5" cy="71.5" r="2.9" fill={eyeColor} />
            <circle cx="94.5" cy="71.5" r="1.3" fill="#09090B" />
            <circle cx="93.3" cy="70.3" r="0.9" fill="#FFFFFF" />
          </g>
        ) : (
          <g>
            <ellipse cx="66" cy="66" rx="5.8" ry="4.9" fill="#FFFFFF" stroke="#111827" strokeWidth="1.4" />
            <circle cx="66" cy="66" r="2.9" fill={eyeAnomaly === 'vermelho' ? '#DC2626' : eyeColor} />
            <circle cx="66" cy="66" r="1.3" fill="#09090B" />
            <circle cx="64.7" cy="64.8" r="0.9" fill="#FFFFFF" />

            <ellipse cx="94" cy="66" rx="5.8" ry="4.9" fill="#FFFFFF" stroke="#111827" strokeWidth="1.4" />
            <circle cx="94" cy="66" r="2.9" fill={eyeAnomaly === 'vermelho' ? '#DC2626' : eyeColor} />
            <circle cx="94" cy="66" r="1.3" fill="#09090B" />
            <circle cx="92.7" cy="64.8" r="0.9" fill="#FFFFFF" />
          </g>
        )}

        {/* Minimalist Nose */}
        <path d="M 80 68 L 78 78 Q 80 79.5 82.5 78" stroke="#111827" strokeOpacity="0.48" strokeWidth="1.6" fill="none" strokeLinecap="round" />

        {/* Facial Marks & Mustache */}
        {facialFeature === 'pinta' && <circle cx="98.5" cy="82.5" r="2.2" fill="#27272A" />}
        {facialFeature === 'cicatriz' && (
          <g stroke="#991B1B" strokeLinecap="round">
            <path d="M 55 75 L 65 86" strokeWidth="2.1" />
            <path d="M 58 77.5 L 60.5 75.5 M 61 81 L 63.5 79" strokeWidth="1.1" />
          </g>
        )}
        {facialFeature === 'bigode' && (
          <path
            d="M 65 85.5 Q 73 80.5 80 84 Q 87 80.5 95 85.5 Q 87 89.5 80 86.8 Q 73 89.5 65 85.5 Z"
            fill={hairColor}
            stroke="#111827"
            strokeWidth="0.9"
          />
        )}

        {/* Mouth & Mouth Anomalies */}
        {mouthAnomaly === 'sem_boca' ? null : mouthAnomaly === 'sorriso_largo' ? (
          <path
            d="M 57 87 Q 80 104 103 87 Q 80 95 57 87 Z"
            fill="#111827"
            stroke="#F8FAFC"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M 71 90 Q 80 94.5 89 90"
            stroke="#451A03"
            strokeOpacity="0.82"
            strokeWidth="2.1"
            fill="none"
            strokeLinecap="round"
          />
        )}

        {/* Stylized Accessories */}
        {accessory === 'oculos' && (
          <g stroke="#18181B" strokeWidth="2.1" fill="rgba(224,242,254,0.18)">
            <rect x="55" y="59.5" width="21" height="13" rx="4.5" />
            <rect x="84" y="59.5" width="21" height="13" rx="4.5" />
            <line x1="76" y1="66" x2="84" y2="66" />
            <line x1="58.5" y1="62.5" x2="62.5" y2="62.5" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.2" strokeLinecap="round" />
            <line x1="87.5" y1="62.5" x2="91.5" y2="62.5" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        )}
        {accessory === 'chapeu' && (
          <g>
            <ellipse cx="80" cy="36" rx="42" ry="7.2" fill="#334155" stroke="#0F172A" strokeWidth="1.4" />
            <path d="M 54 36 L 59 15 L 101 15 L 106 36 Z" fill="#1E293B" stroke="#0F172A" strokeWidth="1.4" strokeLinejoin="round" />
            <rect x="56" y="29" width="48" height="4.8" fill="#D97706" />
          </g>
        )}
        {accessory === 'boina' && (
          <g>
            <path
              d="M 45 43 C 52 19 88 18 112 31 C 116 34 115 41 109 43 C 88 35 64 36 45 43 Z"
              fill="#991B1B"
              stroke="#450A0A"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path d="M 59 31 Q 79 24 98 30" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
        )}
      </g>

      {/* Crisp Frame Border */}
      <rect x="6" y="6" width="148" height="148" rx="8" fill="none" stroke="#47524A" strokeWidth="1.8" />
    </svg>
  );
}

function SecurityBoothHeader({
  avatar,
  inWorld,
  doorState,
  peepholeActive,
  onExit,
}: {
  avatar: QuimeAvatarConfig;
  inWorld?: boolean;
  doorState: 'locked' | 'open' | 'alarm';
  peepholeActive: boolean;
  onExit?: () => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 border-b-2 border-[#4B3A28] bg-[#1F1A14] text-stone-100"
      style={{ imageRendering: 'pixelated' }}
    >
      <div className="flex items-center gap-3 min-w-0">
        {/* Pixel Security Room Vignette: Player Avatar + Door/Peephole/Lock */}
        <div className="flex items-center gap-2 px-2 py-1 border-2 border-[#5D4933] bg-[#14110D] shadow-[2px_2px_0_#080705]">
          <QuimeAvatarSvg avatar={avatar} facing="right" size={32} />
          <div className="h-7 w-[2px] bg-[#3E3122]" aria-hidden="true" />
          <div className="flex items-center gap-1.5" title="Porta e Olho Mágico da Casa Misteriosa">
            {/* Pixel Door + Peephole */}
            <svg
              width="24"
              height="28"
              viewBox="0 0 12 14"
              shapeRendering="crispEdges"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect x="0" y="0" width="12" height="14" fill="#3B2A1A" />
              <rect x="1" y="1" width="10" height="12" fill="#5C4026" />
              <rect x="2" y="2" width="8" height="4" fill="#46301B" />
              <rect x="2" y="8" width="8" height="4" fill="#46301B" />
              {/* Peephole */}
              <rect
                x="5"
                y="3"
                width="2"
                height="2"
                fill={
                  doorState === 'alarm'
                    ? '#EF4444'
                    : peepholeActive
                      ? '#FBBF24'
                      : '#1C1917'
                }
              />
              {/* Knob */}
              <rect x="8" y="7" width="1" height="2" fill="#D97706" />
            </svg>
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[10px] font-mono font-bold uppercase ${
                doorState === 'alarm'
                  ? 'border-rose-500 bg-rose-950/80 text-rose-300 animate-pulse'
                  : doorState === 'open'
                    ? 'border-emerald-500 bg-emerald-950/80 text-emerald-300'
                    : 'border-amber-600/70 bg-amber-950/60 text-amber-300'
              }`}
            >
              {doorState === 'open' ? (
                <LockOpen className="w-3 h-3" />
              ) : (
                <Lock className="w-3 h-3" />
              )}
              <span>
                {doorState === 'alarm'
                  ? 'ALARME'
                  : doorState === 'open'
                    ? 'DESTRANCADA'
                    : 'TRANCADA'}
              </span>
            </span>
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-amber-400 truncate">
            {inWorld
              ? 'Quimê · Casa Misteriosa · Quartinho de Segurança'
              : 'Quartinho de Segurança · Casa Misteriosa de Quimê'}
          </div>
          <div className="text-xs font-mono font-bold text-stone-100 truncate">
            Porteiro: {avatar.trainerName || 'Viajante'}
          </div>
        </div>
      </div>

      {onExit && (
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border-2 border-[#6B543B] bg-[#2B2219] hover:bg-[#3A2E21] text-amber-200 font-mono font-bold text-xs shadow-[2px_2px_0_#080705] transition-colors cursor-pointer shrink-0"
        >
          <DoorOpen className="w-3.5 h-3.5" />
          <span>Voltar à Casa Misteriosa</span>
        </button>
      )}
    </div>
  );
}

export function NotMyNeighborGame({
  shiftsCleared,
  onShiftCleared,
  playerAvatar,
  inWorld = false,
  onExit,
}: NotMyNeighborGameProps) {
  const activeAvatar = playerAvatar ?? DEFAULT_QUIME_AVATAR;
  const [shift, setShift] = useState<NeighborShiftState>(() => ({
    ...createShift(1),
    status: 'title',
  }));
  const [drawerTab, setDrawerTab] = useState<'moradores' | 'lista'>('moradores');
  const [selectedFloor, setSelectedFloor] = useState<number>(1);
  const [phoneLog, setPhoneLog] = useState<string | null>(null);
  const [dialogText, setDialogText] = useState<string | null>(null);
  const [checks, setChecks] = useState({ rosto: false, id: false, selo: false, lista: false });
  const [stampState, setStampState] = useState<{ kind: 'APROVADO' | 'NEGADO'; seq: number } | null>(null);
  const [comparedResidentId, setComparedResidentId] = useState<string | null>(null);
  const [inspectLens, setInspectLens] = useState(false);
  const { available: aiAvailable } = useAiAvailability();
  const [aiGemmaEnabled, setAiGemmaEnabled] = useState(false);
  const [nightmareMode, setNightmareMode] = useState(false);
  const [escapedImpostorPending, setEscapedImpostorPending] = useState(false);
  const [sabotageLights, setSabotageLights] = useState(false);
  const [invasionCountdown, setInvasionCountdown] = useState<number | null>(null);

  useEffect(() => {
    if (invasionCountdown === null) return;
    if (invasionCountdown <= 0) {
      setInvasionCountdown(null);
      setSabotageLights(false);
      casualSfx.jumpscare();
      setShift((prev) => ({ ...prev, status: 'jumpscare' }));
      return;
    }
    const id = window.setTimeout(() => {
      setInvasionCountdown((prev) => (prev === null ? null : Math.max(0, Number((prev - 0.1).toFixed(1)))));
    }, 100);
    return () => window.clearTimeout(id);
  }, [invasionCountdown]);
  const [aiLoading, setAiLoading] = useState(false);
  const [customQuestion, setCustomQuestion] = useState('');
  const [customQuestionsLeft, setCustomQuestionsLeft] = useState(2);
  const [qaLog, setQaLog] = useState<Array<{ q: string; a: string }>>([]);
  const aiAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
    };
  }, []);

  const visitor = shift.visitors[shift.currentIndex];
  const floorResidents = useMemo(
    () => BUILDING_RESIDENTS.filter((r) => r.floor === selectedFloor),
    [selectedFloor]
  );
  const comparedResident = useMemo(
    () => BUILDING_RESIDENTS.find((r) => r.id === comparedResidentId) ?? null,
    [comparedResidentId]
  );

  // Subtle visual clues derived deterministically from the presented document & portrait
  const documentClues = useMemo(() => {
    if (!visitor) {
      return {
        hasInkSmudge: false,
        idPatternOdd: false,
        aptMismatch: false,
        isExpiredDoc: false,
        validityDate: '12/1956',
        hasPortraitAnomaly: false,
      };
    }
    const hasInkSmudge = !visitor.document.hasValidSeal;
    const idPatternOdd = !/^DDD-\d{4}$/.test(visitor.document.shownIdNumber);
    const isExpiredDoc = hasInkSmudge || idPatternOdd;
    const seedNum = visitor.document.shownIdNumber.charCodeAt(visitor.document.shownIdNumber.length - 1) || 5;
    const validityDate = isExpiredDoc
      ? `${String((seedNum % 9) + 1).padStart(2, '0')}/1954`
      : `${String((seedNum % 11) + 1).padStart(2, '0')}/1957`;
    const hasPortraitAnomaly =
      (visitor.appearance.eyeAnomaly && visitor.appearance.eyeAnomaly !== 'normal') ||
      (visitor.appearance.mouthAnomaly && visitor.appearance.mouthAnomaly !== 'normal');
    const aptMismatch = comparedResident
      ? comparedResident.apartment !== visitor.document.shownApartment ||
        comparedResident.idNumber !== visitor.document.shownIdNumber ||
        comparedResident.name !== visitor.document.shownName
      : false;
    return {
      hasInkSmudge,
      idPatternOdd,
      aptMismatch,
      isExpiredDoc,
      validityDate,
      hasPortraitAnomaly: Boolean(hasPortraitAnomaly),
    };
  }, [visitor, comparedResident]);

  const requestVisitorAiGreeting = async (targetVisitor: ShiftVisitor | undefined) => {
    aiAbortRef.current?.abort();
    if (!targetVisitor || !aiGemmaEnabled || !aiAvailable) return;
    const ctrl = new AbortController();
    aiAbortRef.current = ctrl;
    setAiLoading(true);
    try {
      const resident = BUILDING_RESIDENTS.find((r) => r.id === targetVisitor.residentId);
      const prompt = [
        `Gere uma saudação e álibi curtos (em português, estilo 1955) de um visitante na portaria.`,
        `Nome no documento: ${targetVisitor.document.shownName}. Apartamento: ${targetVisitor.document.shownApartment}.`,
        `Motivo informado: ${targetVisitor.document.entryPassReason}. Profissão real do morador: ${resident?.occupation ?? 'Desconhecida'}.`,
        targetVisitor.isDoppelganger
          ? `Segredo: é um doppelgänger tentando se passar pelo morador (anomalias: ${targetVisitor.anomalies.join(', ') || 'sutil'}). Seja sutilmente estranho sem confessar.`
          : `É o morador verdadeiro voltando para casa.`,
        `Responda APENAS JSON válido: {"greeting":"...","alibi":"..."}`,
      ].join('\n');
      const res = await generateAiJson(
        {
          prompt,
          systemPrompt: 'Você interpreta personagens de mistério em 1955 em um prédio vigiado pelo D.D.D.',
          temperature: 0.7,
          maxOutputTokens: 200,
          signal: ctrl.signal,
        },
        parseNeighborProfileJson
      );
      if (!ctrl.signal.aborted && res.data) {
        setDialogText(`${res.data.greeting} ${res.data.alibi !== res.data.greeting ? res.data.alibi : ''}`.trim());
      }
    } catch {
      // fallback to deterministic greeting silently
    } finally {
      if (!ctrl.signal.aborted) setAiLoading(false);
    }
  };

  const handleCustomInterrogation = async () => {
    const trimmed = customQuestion.trim();
    if (!trimmed || !visitor || shift.status !== 'inspecting' || !aiGemmaEnabled || !aiAvailable) return;
    if (customQuestionsLeft <= 0 || aiLoading) return;
    aiAbortRef.current?.abort();
    const ctrl = new AbortController();
    aiAbortRef.current = ctrl;
    setAiLoading(true);
    try {
      const resident = BUILDING_RESIDENTS.find((r) => r.id === visitor.residentId);
      const prompt = [
        `Você está na portaria de um prédio em 1955 respondendo ao porteiro em até 2 frases curtas (português).`,
        `Identidade apresentada: ${visitor.document.shownName}, Apto ${visitor.document.shownApartment}. Motivo: ${visitor.document.entryPassReason}.`,
        `Profissão do morador oficial: ${resident?.occupation ?? 'Desconhecida'}.`,
        visitor.isDoppelganger
          ? `Você é um impostor/doppelgänger (falhas: ${visitor.anomalies.join(', ')}). Nunca confesse diretamente, mas dê uma resposta levemente nervosa, vaga ou contraditória.`
          : `Você é o morador real. Responda com naturalidade e coerência.`,
        `Pergunta do porteiro: "${trimmed}"`,
      ].join('\n');
      const res = await generateAiText({
        prompt,
        temperature: 0.7,
        maxOutputTokens: 150,
        signal: ctrl.signal,
      });
      if (!ctrl.signal.aborted) {
        setQaLog((prev) => [...prev, { q: trimmed, a: res.text.slice(0, 260) }]);
        setCustomQuestion('');
        setCustomQuestionsLeft((n) => Math.max(0, n - 1));
        casualSfx.click();
      }
    } catch {
      // keep question if failed
    } finally {
      if (!ctrl.signal.aborted) setAiLoading(false);
    }
  };

  const startNewShift = (shiftNumber: number) => {
    aiAbortRef.current?.abort();
    const fresh = createShift(shiftNumber);
    setShift({ ...fresh, status: 'inspecting' });
    setPhoneLog(null);
    setChecks({ rosto: false, id: false, selo: false, lista: false });
    setStampState(null);
    setComparedResidentId(null);
    setQaLog([]);
    setCustomQuestion('');
    setCustomQuestionsLeft(2);
    setAiLoading(false);
    setDialogText(fresh.visitors[0]?.greeting || null);
    casualSfx.switch();
    void requestVisitorAiGreeting(fresh.visitors[0]);
  };

  const handleCallApartment = () => {
    if (!visitor || shift.status !== 'inspecting') return;
    setShift((prev) => ({ ...prev, inspectedPhone: true }));
    setPhoneLog(visitor.phoneResponse.text);
    casualSfx.click();
  };

  const handleAskVisitor = () => {
    if (!visitor || shift.status !== 'inspecting') return;
    setShift((prev) => ({ ...prev, askedQuestion: true }));
    setDialogText(visitor.questionAnswer);
    casualSfx.click();
  };

  const handleDecision = (decision: 'allow' | 'ddd') => {
    if (!visitor || shift.status !== 'inspecting') return;
    setStampState((prev) => ({
      kind: decision === 'allow' ? 'APROVADO' : 'NEGADO',
      seq: (prev?.seq ?? 0) + 1,
    }));
    const next = evaluateVisitorDecision(shift, decision);
    if (nightmareMode && decision === 'allow' && visitor.isDoppelganger) {
      setEscapedImpostorPending(true);
      setShift({ ...next, status: 'resolved_ok' });
      casualSfx.defeat();
      return;
    }
    setShift(next);
    if (next.status === 'jumpscare') {
      casualSfx.jumpscare();
    } else if (decision === 'ddd' && visitor.isDoppelganger) {
      casualSfx.check();
    } else if (decision === 'allow' && !visitor.isDoppelganger) {
      casualSfx.match();
    } else {
      casualSfx.defeat();
    }
  };

  const handleNextVisitor = () => {
    aiAbortRef.current?.abort();
    const next = advanceToNextVisitor(shift);
    setShift(next);
    setPhoneLog(null);
    setStampState(null);
    setComparedResidentId(null);
    setQaLog([]);
    setCustomQuestion('');
    setCustomQuestionsLeft(2);
    setAiLoading(false);
    setChecks({ rosto: false, id: false, selo: false, lista: false });
    if (escapedImpostorPending && next.status !== 'shift_complete') {
      setEscapedImpostorPending(false);
      setSabotageLights(true);
      setInvasionCountdown(3.0);
      casualSfx.defeat();
    }
    if (next.status === 'shift_complete') {
      casualSfx.victory();
      onShiftCleared(next.shiftNumber);
    } else {
      const nextVisitor = next.visitors[next.currentIndex];
      setDialogText(nextVisitor?.greeting || null);
      casualSfx.switch();
      void requestVisitorAiGreeting(nextVisitor);
    }
  };

  const doorState: 'locked' | 'open' | 'alarm' =
    invasionCountdown !== null || shift.status === 'jumpscare' || shift.status === 'resolved_ddd'
      ? 'alarm'
      : shift.status === 'resolved_ok'
        ? 'open'
        : 'locked';

  if (shift.status === 'title') {
    return (
      <div
        className="h-full flex flex-col bg-[#14120F] text-stone-100"
        style={{ imageRendering: 'pixelated' }}
      >
        <SecurityBoothHeader
          avatar={activeAvatar}
          inWorld={inWorld}
          doorState="locked"
          peepholeActive={false}
          onExit={onExit}
        />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-lg w-full border-2 border-[#5D4933] bg-[#1D1914] p-7 space-y-5 shadow-[6px_6px_0_#070604]">
            <div className="space-y-2">
              <p className="text-xs font-mono tracking-widest text-amber-400">
                QUARTINHO DE SEGURANÇA · CASA MISTERIOSA · D.D.D. 1955
              </p>
              <h2 className="text-3xl font-bold font-mono tracking-tight text-stone-50">
                Três Batidinhas Na Porta
              </h2>
              <p className="text-sm text-stone-300 leading-relaxed">
                Do quartinho de segurança da Casa Misteriosa, confira pelo olho mágico o rosto na janela,
                a identidade, o selo D.D.D. e a Lista de Hoje antes de destrancar a porta. Se algo estiver
                errado, ligue para o apartamento ou acione a emergência.
              </p>
            </div>

            <div className="flex items-center justify-between text-xs font-mono text-stone-400 border-y-2 border-[#3E3122] py-3 tabular-nums">
              <span>
                Turnos concluídos: <strong className="text-amber-300">{shiftsCleared}</strong>
              </span>
              <span>8 Moradores · 4 Andares</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-start="true"
                onClick={() => startNewShift(Math.max(1, shiftsCleared + 1))}
                className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-5 py-3 border-2 border-amber-300 bg-amber-500 hover:bg-amber-400 text-stone-950 font-mono font-bold text-sm shadow-[3px_3px_0_#070604] transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Iniciar Turno {Math.max(1, shiftsCleared + 1)}</span>
              </button>
              {onExit && (
                <button
                  type="button"
                  onClick={onExit}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 border-2 border-[#5D4933] bg-[#262019] hover:bg-[#332A20] text-amber-200 font-mono font-bold text-xs shadow-[3px_3px_0_#070604] transition-colors cursor-pointer"
                >
                  <DoorOpen className="w-4 h-4" />
                  <span>Sair do Quartinho</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col h-full bg-[#14120F] text-stone-100"
      style={{ imageRendering: 'pixelated' }}
    >
      <SecurityBoothHeader
        avatar={activeAvatar}
        inWorld={inWorld}
        doorState={doorState}
        peepholeActive={shift.status === 'inspecting'}
        onExit={onExit}
      />

      {/* Compact Shift Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b-2 border-[#3E3122] bg-[#191612] text-xs shrink-0 tabular-nums font-mono">
        <div className="flex items-center gap-4">
          <span className="font-semibold text-amber-300">Turno {shift.shiftNumber}</span>
          <span className="text-stone-300">
            Visitante {Math.min(shift.currentIndex + 1, shift.visitors.length)}/{shift.visitors.length}
          </span>
          <span className="text-emerald-400">Acertos: {shift.correctCount}</span>
          {shift.wronglyDeniedCount > 0 && (
            <span className="text-rose-400">Erros: {shift.wronglyDeniedCount}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <AccessibleTooltip
            title="Modo Pesadelo / Invasão"
            content="Se um impostor passar, ele retorna no próximo turno sabotando luzes/interfone com contagem de 3s para travar a blindagem!"
            side="bottom"
          >
            <button
              type="button"
              onClick={() => setNightmareMode((v) => !v)}
              aria-pressed={nightmareMode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                nightmareMode
                  ? 'border-rose-500/70 bg-rose-600/25 text-rose-200'
                  : 'border-stone-700 bg-stone-800 text-stone-300 hover:text-stone-100'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Pesadelo: {nightmareMode ? 'On' : 'Off'}</span>
            </button>
          </AccessibleTooltip>
          <GameAiToggle
            enabled={aiGemmaEnabled}
            onChange={setAiGemmaEnabled}
            compact
          />
          {invasionCountdown !== null && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-red-950/85 p-4 animate-pulse">
              <div className="w-full max-w-md rounded-2xl border-2 border-red-500 bg-[#1a0505] p-6 text-center shadow-2xl space-y-4">
                <div className="text-xs font-mono tracking-widest text-red-400 uppercase">
                  ALERTA D.D.D. · SABOTAGEM DE LUZES E INTERFONE
                </div>
                <h3 className="text-2xl font-black text-white">
                  IMPOSTOR RETORNANDO!
                </h3>
                <div className="text-4xl font-mono font-black text-red-400 tabular-nums">
                  {invasionCountdown.toFixed(1)}s
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setInvasionCountdown(null);
                    setSabotageLights(false);
                    casualSfx.check();
                    setDialogText('Blindagem travada a tempo! O impostor foi repelido pelo D.D.D.');
                  }}
                  className="w-full py-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-sm tracking-wide shadow-lg cursor-pointer"
                >
                  TRAVAR BLINDAGEM (LOCKDOWN)
                </button>
              </div>
            </div>
          )}
          {sabotageLights && invasionCountdown === null && (
            <span className="text-[11px] font-mono text-rose-400">INTERFONE INSTÁVEL</span>
          )}
          {false && (
          <AccessibleTooltip
            title="Diálogos com IA (Gemma)"
            content={
              aiAvailable
                ? 'Ativa saudações inéditas e até 2 perguntas livres por visitante.'
                : 'Requer GEMINI_API_KEY configurada nos Segredos do servidor.'
            }
            side="bottom"
          >
            <button
              type="button"
              disabled={!aiAvailable}
              onClick={() => setAiGemmaEnabled((v) => !v)}
              aria-pressed={aiGemmaEnabled && aiAvailable}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                !aiAvailable
                  ? 'border-stone-800 bg-stone-900/60 text-stone-500 opacity-55 cursor-not-allowed'
                  : aiGemmaEnabled
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200 cursor-pointer'
                    : 'border-stone-700 bg-stone-800 text-stone-300 hover:text-stone-100 cursor-pointer'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>IA (Gemma): {aiGemmaEnabled && aiAvailable ? 'On' : 'Off'}</span>
            </button>
          </AccessibleTooltip>
          )}
          <button
            type="button"
            onClick={() => startNewShift(shift.shiftNumber)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reiniciar</span>
          </button>
        </div>
      </div>

      {/* Main Split: Left Inspection Booth Window + Right Reference Dossier */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
        {/* Booth Window & Controls */}
        <div className="lg:col-span-7 flex flex-col p-5 gap-4 border-b-2 lg:border-b-0 lg:border-r-2 border-[#3E3122] bg-[#16130F] overflow-y-auto">
          {shift.status === 'jumpscare' ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 bg-red-950/50 border-2 border-red-700/70 p-6 shadow-[4px_4px_0_#080705]">
              <AlertTriangle className="w-14 h-14 text-red-400" />
              {visitor && <ResidentPortraitSvg appearance={visitor.appearance} size={148} />}
              <div className="space-y-1 max-w-md">
                <h3 className="text-2xl font-bold font-mono text-red-200">INVASÃO NO PRÉDIO!</h3>
                <p className="text-sm text-red-100/90">{shift.lastFeedback}</p>
              </div>
              <button
                type="button"
                data-start="true"
                onClick={() => startNewShift(shift.shiftNumber)}
                className="inline-flex items-center gap-2 px-5 py-2.5 border-2 border-red-400 bg-red-600 hover:bg-red-500 text-white font-mono font-bold text-sm shadow-[3px_3px_0_#080705] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Tentar Turno Novamente</span>
              </button>
            </div>
          ) : shift.status === 'shift_complete' ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 bg-emerald-950/30 border-2 border-emerald-700/60 p-6 shadow-[4px_4px_0_#080705]">
              <CheckCircle2 className="w-12 h-12 text-emerald-400" />
              <div className="space-y-1">
                <h3 className="text-2xl font-bold font-mono text-emerald-200">
                  Turno {shift.shiftNumber} Concluído · Nota {calculateShiftRank(shift)}
                </h3>
                <p className="text-sm text-stone-300">
                  Doppelgängers barrados: {shift.doppelgangersCaught} · Moradores barrados por engano:{' '}
                  {shift.wronglyDeniedCount}
                </p>
              </div>
              <button
                type="button"
                data-start="true"
                onClick={() => startNewShift(shift.shiftNumber + 1)}
                className="inline-flex items-center gap-2 px-5 py-2.5 border-2 border-emerald-300 bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-mono font-bold text-sm shadow-[3px_3px_0_#080705] cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Próximo Turno ({shift.shiftNumber + 1})</span>
              </button>
            </div>
          ) : (
            <>
              {/* Security Window + Visitor Document */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
                {/* Glass Window */}
                <div className="sm:col-span-5 flex flex-col items-center justify-center border-2 border-[#5D4933] bg-[#0F0D0A] p-4 relative shadow-[3px_3px_0_#080705]">
                  <div className="w-full flex items-center justify-between text-[10px] font-mono text-amber-300/90 mb-2">
                    <span>OLHO MÁGICO · JANELA</span>
                    <button
                      type="button"
                      onClick={() => setInspectLens((v) => !v)}
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold transition-colors cursor-pointer ${
                        inspectLens
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-stone-700 bg-stone-900 text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      {inspectLens ? 'Lupa ON' : 'Lupa'}
                    </button>
                  </div>
                  {visitor && (
                    <div className={`flex items-center justify-center gap-2 ${comparedResident ? 'flex-row' : 'flex-col'}`}>
                      <div className="flex flex-col items-center">
                        <ResidentPortraitSvg
                          appearance={visitor.appearance}
                          size={comparedResident ? 116 : 164}
                          dimmed={shift.status !== 'inspecting'}
                        />
                        {comparedResident && (
                          <span className="mt-1 text-[9px] font-mono text-stone-400">VISITANTE</span>
                        )}
                      </div>
                      {comparedResident && (
                        <div className="flex flex-col items-center">
                          <div className="relative">
                            <ResidentPortraitSvg appearance={comparedResident.appearance} size={116} />
                            <button
                              type="button"
                              onClick={() => setComparedResidentId(null)}
                              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-stone-900 border border-stone-600 text-[10px] text-stone-200 hover:bg-rose-600 cursor-pointer"
                              title="Fechar comparação"
                            >
                              ×
                            </button>
                          </div>
                          <span className="mt-1 text-[9px] font-mono text-amber-300 truncate max-w-[116px]">
                            FICHA: {comparedResident.name.split(' ')[0]}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  {shift.status !== 'inspecting' && (
                    <div className="mt-2 text-xs font-semibold text-amber-300 text-center">
                      {shift.status === 'resolved_ok'
                        ? 'Porta liberada.'
                        : 'Protocolo D.D.D. acionado.'}
                    </div>
                  )}
                </div>

                {/* Presented Documents */}
                <div className="sm:col-span-7 flex flex-col justify-between gap-3">
                  {visitor && (
                    <div className="relative overflow-hidden rounded-xl border border-amber-900/50 bg-[#252118] p-4 space-y-2.5 text-stone-100">
                      <style>{`
                        @keyframes dddStampSlam {
                          0% { transform: scale(2.15) rotate(-22deg); opacity: 0; }
                          65% { transform: scale(0.94) rotate(-11deg); opacity: 1; }
                          100% { transform: scale(1) rotate(-12deg); opacity: 1; }
                        }
                      `}</style>

                      {/* Subtle Coffee Ring & Ink Stain Clues on paper */}
                      <div
                        className="pointer-events-none absolute -top-4 -right-4 w-20 h-20 rounded-full border-4 border-amber-900/20 opacity-45"
                        aria-hidden="true"
                      />
                      <div
                        className="pointer-events-none absolute -bottom-5 left-10 w-16 h-16 rounded-full border-[3px] border-amber-800/15 opacity-40"
                        aria-hidden="true"
                      />
                      {documentClues.hasInkSmudge && (
                        <>
                          <div
                            className="pointer-events-none absolute top-7 right-6 w-14 h-6 rounded-full bg-rose-950/65 blur-[2px] -rotate-6"
                            title="Mancha suspeita sobre a área do selo"
                            aria-hidden="true"
                          />
                          <div
                            className="pointer-events-none absolute bottom-6 right-16 w-7 h-3 rounded-full bg-stone-950/55 blur-[1.5px] rotate-12"
                            aria-hidden="true"
                          />
                        </>
                      )}

                      {/* Animated Physical Rubber Stamp Slam */}
                      {stampState && (
                        <div
                          key={stampState.seq}
                          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
                        >
                          <div
                            style={{ animation: 'dddStampSlam 260ms cubic-bezier(0.18, 0.89, 0.32, 1.28) forwards' }}
                            className={`px-5 py-2 rounded-lg border-4 font-mono font-black tracking-[0.22em] text-xl uppercase shadow-lg ${
                              stampState.kind === 'APROVADO'
                                ? 'border-emerald-400/90 text-emerald-300 bg-emerald-950/80 shadow-emerald-950/60'
                                : 'border-rose-500/90 text-rose-300 bg-rose-950/85 shadow-rose-950/60'
                            }`}
                          >
                            {stampState.kind}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between border-b border-amber-800/40 pb-2 relative gap-2">
                        <span className="text-xs font-mono tracking-wider text-amber-300">
                          IDENTIDADE APRESENTADA
                        </span>
                        <div className="flex items-center gap-1.5">
                          {/* Embossed Official vs Forged D.D.D. SVG Seal */}
                          <svg
                            width="22"
                            height="22"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            className="shrink-0"
                          >
                            {visitor.document.hasValidSeal ? (
                              <g>
                                <circle cx="12" cy="12" r="10" fill="rgba(16,185,129,0.22)" stroke="#34D399" strokeWidth="1.6" />
                                <circle cx="12" cy="12" r="7" fill="none" stroke="#A7F3D0" strokeWidth="0.9" strokeDasharray="2 1.5" />
                                <text x="12" y="14.5" textAnchor="middle" fill="#6EE7B7" fontSize="6" fontWeight="bold" fontFamily="monospace">
                                  DDD
                                </text>
                              </g>
                            ) : (
                              <g>
                                <circle cx="12" cy="12" r="10" fill="rgba(225,29,72,0.18)" stroke="#FB7185" strokeWidth="1.4" strokeDasharray="4 3" />
                                <path d="M7 7 L17 17 M17 7 L7 17" stroke="#FDA4AF" strokeWidth="1.4" opacity="0.8" />
                              </g>
                            )}
                          </svg>
                          <span
                            className={`text-[11px] font-mono font-semibold ${
                              visitor.document.hasValidSeal ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {visitor.document.hasValidSeal ? 'SELO D.D.D. VÁLIDO' : 'SELO AUSENTE / BORRADO'}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-2 gap-x-2 text-xs relative">
                        <div>
                          <div className="text-stone-400">Nome</div>
                          <div className="font-semibold text-sm text-stone-50">
                            {visitor.document.shownName}
                          </div>
                        </div>
                        <div>
                          <div className="text-stone-400">Apartamento</div>
                          <div className="font-semibold text-sm font-mono text-amber-200">
                            Apto {visitor.document.shownApartment}
                          </div>
                        </div>
                        <div>
                          <div className="text-stone-400">Validade</div>
                          <div
                            className={`font-semibold font-mono ${
                              inspectLens && documentClues.isExpiredDoc
                                ? 'text-rose-300 underline decoration-wavy'
                                : documentClues.isExpiredDoc
                                  ? 'text-amber-200/85'
                                  : 'text-emerald-300/90'
                            }`}
                          >
                            {documentClues.validityDate}
                          </div>
                        </div>
                        <div>
                          <div className="text-stone-400">Nº Registro</div>
                          <div
                            className={`font-semibold font-mono ${
                              inspectLens && (documentClues.idPatternOdd || documentClues.aptMismatch)
                                ? 'text-rose-300 underline decoration-wavy'
                                : 'text-stone-100'
                            }`}
                          >
                            {visitor.document.shownIdNumber}
                          </div>
                        </div>
                        <div className="sm:col-span-2">
                          <div className="text-stone-400">Motivo</div>
                          <div className="text-stone-200 truncate">
                            {visitor.document.entryPassReason}
                          </div>
                        </div>
                      </div>

                      {inspectLens && (
                        <div className="pt-2 border-t border-amber-800/30 flex flex-wrap gap-1.5 text-[10px] font-mono">
                          <span
                            className={`px-2 py-0.5 rounded ${
                              documentClues.hasInkSmudge
                                ? 'bg-rose-950/80 text-rose-300 border border-rose-700/50'
                                : 'bg-emerald-950/60 text-emerald-300'
                            }`}
                          >
                            {documentClues.hasInkSmudge ? 'Pista: borrão no selo' : 'Selo nítido'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded ${
                              documentClues.isExpiredDoc
                                ? 'bg-rose-950/80 text-rose-300 border border-rose-700/50'
                                : 'bg-emerald-950/60 text-emerald-300'
                            }`}
                          >
                            {documentClues.isExpiredDoc
                              ? `Validade vencida (${documentClues.validityDate})`
                              : `Validade OK (${documentClues.validityDate})`}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded ${
                              documentClues.idPatternOdd
                                ? 'bg-rose-950/80 text-rose-300 border border-rose-700/50'
                                : 'bg-stone-900 text-stone-300'
                            }`}
                          >
                            {documentClues.idPatternOdd ? 'Pista: formato ID atípico' : 'Padrão ID DDD-####'}
                          </span>
                          {documentClues.hasPortraitAnomaly && (
                            <span className="px-2 py-0.5 rounded bg-rose-950/80 text-rose-300 border border-rose-700/50">
                              Lupa: traço facial anômalo!
                            </span>
                          )}
                          {comparedResident && (
                            <span
                              className={`px-2 py-0.5 rounded ${
                                documentClues.aptMismatch
                                  ? 'bg-rose-950/80 text-rose-300 border border-rose-700/50'
                                  : 'bg-emerald-950/60 text-emerald-300'
                              }`}
                            >
                              {documentClues.aptMismatch
                                ? 'Divergência c/ Ficha selecionada!'
                                : 'Dados batem c/ Ficha'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Speech & Phone Transcript */}
                  <div className="rounded-xl border border-stone-800 bg-[#1B201A] p-3.5 space-y-2 text-xs">
                    {dialogText && (
                      <p className="text-stone-200 leading-relaxed">
                        <span className="font-semibold text-amber-300">Visitante: </span>
                        {dialogText}
                        {aiLoading && (
                          <Loader2 className="inline-block w-3 h-3 ml-1.5 animate-spin text-amber-400" />
                        )}
                      </p>
                    )}
                    {qaLog.map((entry, idx) => (
                      <div key={idx} className="border-t border-stone-800/80 pt-1.5 space-y-0.5">
                        <p className="text-stone-400">
                          <span className="font-semibold text-stone-300">Você: </span>
                          {entry.q}
                        </p>
                        <p className="text-stone-200">
                          <span className="font-semibold text-amber-300">Visitante: </span>
                          {entry.a}
                        </p>
                      </div>
                    ))}
                    {phoneLog && (
                      <p className="text-sky-300 border-t border-stone-700/70 pt-2 leading-relaxed">
                        <span className="font-semibold">Interfone: </span>
                        {phoneLog}
                      </p>
                    )}
                    {shift.status !== 'inspecting' && (
                      <p className="text-amber-200 border-t border-stone-700/70 pt-2 font-medium">
                        {shift.lastFeedback}
                      </p>
                    )}

                    {aiGemmaEnabled && aiAvailable && shift.status === 'inspecting' && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleCustomInterrogation();
                        }}
                        className="flex items-center gap-1.5 pt-2 border-t border-stone-800/80"
                      >
                        <input
                          type="text"
                          value={customQuestion}
                          onChange={(e) => setCustomQuestion(e.target.value)}
                          disabled={customQuestionsLeft <= 0 || aiLoading}
                          maxLength={140}
                          placeholder={
                            customQuestionsLeft > 0
                              ? `Pergunta livre ao visitante (${customQuestionsLeft} restantes)...`
                              : 'Limite de perguntas atingido'
                          }
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#121611] border border-stone-700 text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-400 disabled:opacity-50"
                        />
                        <button
                          type="submit"
                          disabled={customQuestionsLeft <= 0 || aiLoading || !customQuestion.trim()}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-stone-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                          <span>Perguntar</span>
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>

              {/* Interactive Inspection Checklist (Security Desk Pad) */}
              <div className="rounded-xl border border-stone-800 bg-[#1A1E18] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-stone-400">
                  <span>PRANCHETA DE CONFERÊNCIA</span>
                  <span>Marque o que já verificou na Pasta / Lista</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['rosto', 'Aparência'],
                      ['id', 'Nº Registro & Apto'],
                      ['selo', 'Selo D.D.D.'],
                      ['lista', 'Lista de Hoje'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                        checks[key]
                          ? 'border-emerald-700/70 bg-emerald-950/35 text-emerald-200'
                          : 'border-stone-800 bg-[#121611] text-stone-300 hover:border-stone-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checks[key]}
                        onChange={(e) =>
                          setChecks((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                        className="accent-emerald-500"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Booth Action Desk */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-800">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={shift.status !== 'inspecting'}
                    onClick={handleCallApartment}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 disabled:opacity-45 text-xs font-medium text-sky-300 transition-colors cursor-pointer"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>Ligar pro Apto</span>
                  </button>
                  <button
                    type="button"
                    disabled={shift.status !== 'inspecting'}
                    onClick={handleAskVisitor}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 disabled:opacity-45 text-xs font-medium text-stone-200 transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Interrogar</span>
                  </button>
                </div>

                {shift.status === 'inspecting' ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDecision('allow')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Deixar Entrar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision('ddd')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <ShieldAlert className="w-4 h-4" />
                      <span>Acionar D.D.D.</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextVisitor}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <span>
                      {shift.currentIndex + 1 >= shift.visitors.length
                        ? 'Finalizar Turno'
                        : 'Chamar Próximo'}
                    </span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right Side: Reference Folder & Today's Entry List */}
        <div className="lg:col-span-5 flex flex-col min-h-0 bg-[#1A1612] p-4 gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-900/90 border border-stone-800">
            <button
              type="button"
              onClick={() => setDrawerTab('moradores')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                drawerTab === 'moradores'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Pasta de Moradores</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('lista')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                drawerTab === 'lista'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Lista de Hoje ({shift.todayListIds.length})</span>
            </button>
          </div>

          {drawerTab === 'moradores' ? (
            <>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4].map((floor) => (
                  <button
                    key={floor}
                    type="button"
                    onClick={() => setSelectedFloor(floor)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      selectedFloor === floor
                        ? 'bg-stone-700 text-amber-300'
                        : 'bg-stone-900/70 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {floor}º Andar
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {floorResidents.map((res) => {
                  const isComparing = comparedResidentId === res.id;
                  return (
                    <div
                      key={res.id}
                      className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                        isComparing
                          ? 'border-amber-400/80 bg-amber-950/25'
                          : 'border-stone-800 bg-[#141813]'
                      }`}
                    >
                      <ResidentPortraitSvg appearance={res.appearance} size={86} />
                      <div className="min-w-0 flex-1 space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-semibold text-sm text-stone-100 truncate">
                            {res.name}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setComparedResidentId((prev) => (prev === res.id ? null : res.id))
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors cursor-pointer shrink-0 ${
                              isComparing
                                ? 'bg-amber-500 text-stone-950 border-amber-400'
                                : 'bg-stone-900 text-amber-300 border-stone-700 hover:border-amber-500/60'
                            }`}
                          >
                            {isComparing ? 'Comparando' : 'Comparar foto'}
                          </button>
                        </div>
                        <div className="text-amber-300 font-mono">
                          Apto {res.apartment} · {res.idNumber}
                        </div>
                        <div className="text-stone-400">{res.occupation}</div>
                        <div className="text-[11px] text-stone-400">
                          Acessório:{' '}
                          <span className="text-stone-200">
                            {ACCESSORY_LABEL[res.appearance.accessory]}
                          </span>{' '}
                          · Traço:{' '}
                          <span className="text-stone-200">
                            {FEATURE_LABEL[res.appearance.facialFeature]}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto rounded-xl border border-stone-800 bg-[#141813] p-4 space-y-2">
              <div className="text-xs font-mono text-amber-300 border-b border-stone-800 pb-2">
                MORADORES ESPERADOS HOJE
              </div>
              {shift.todayListIds.map((id) => {
                const res = BUILDING_RESIDENTS.find((r) => r.id === id);
                if (!res) return null;
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between py-1.5 border-b border-stone-800/60 text-xs"
                  >
                    <span className="font-medium text-stone-100">{res.name}</span>
                    <span className="font-mono text-stone-400">
                      Apto {res.apartment} · {res.idNumber}
                    </span>
                  </div>
                );
              })}
              <p className="text-[11px] text-stone-400 pt-2">
                Qualquer visitante cujo nome não esteja nesta lista é suspeito.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
