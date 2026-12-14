import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FolderOpen,
  Loader2,
  MessageSquare,
  PhoneCall,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { casualSfx } from '../../utils/casualAudio';
import {
  BUILDING_RESIDENTS,
  advanceToNextVisitor,
  calculateShiftRank,
  createShift,
  evaluateVisitorDecision,
  type NeighborShiftState,
  type ResidentAppearance,
  type ShiftVisitor,
} from '../../utils/neighborLogic';
import { generateAiJson, generateAiText, useAiAvailability } from '../../services/aiService';
import { parseNeighborProfileJson } from '../../utils/aiJsonLogic';
import { AccessibleTooltip } from '../ui';
import { GameAiToggle } from './GameAiToggle';

interface NotMyNeighborGameProps {
  shiftsCleared: number;
  onShiftCleared: (shiftNumber: number) => void;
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
        <radialGradient id={`${uid}_bg`} cx="50%" cy="38%" r="70%">
          <stop offset="0%" stopColor="#353D34" />
          <stop offset="68%" stopColor="#222821" />
          <stop offset="100%" stopColor="#141814" />
        </radialGradient>
        <radialGradient id={`${uid}_skin`} cx="38%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="35%" stopColor={skinColor} />
          <stop offset="85%" stopColor={skinColor} />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.35" />
        </radialGradient>
        <linearGradient id={`${uid}_shirt`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="35%" stopColor={shirtColor} />
          <stop offset="100%" stopColor="#090D16" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id={`${uid}_hair`} x1="25%" y1="0%" x2="75%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="38%" stopColor={hairColor} />
          <stop offset="100%" stopColor="#09090B" stopOpacity="0.42" />
        </linearGradient>
        <pattern id={`${uid}_weave`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M 0 3 L 6 3 M 3 0 L 3 6" stroke="rgba(255,255,255,0.08)" strokeWidth="0.7" />
        </pattern>
      </defs>

      {/* Photo Frame & Subtle Studio Vignette */}
      <rect width="160" height="160" rx="9" fill="#151915" />
      <rect x="6" y="6" width="148" height="148" rx="6" fill={`url(#${uid}_bg)`} stroke="#424B40" strokeWidth="2" />
      <rect x="10" y="10" width="140" height="140" rx="4" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />

      {/* Shoulders / Textured Shirt + Lapel */}
      <path d="M 26 155 Q 33 116 80 116 Q 127 116 134 155 Z" fill={shirtColor} />
      <path d="M 26 155 Q 33 116 80 116 Q 127 116 134 155 Z" fill={`url(#${uid}_shirt)`} />
      <path d="M 26 155 Q 33 116 80 116 Q 127 116 134 155 Z" fill={`url(#${uid}_weave)`} />
      <path d="M 65 117 L 80 138 L 95 117 Z" fill="#F1F5F9" opacity="0.9" />
      <path d="M 64 117 L 75 138 L 69 141 L 58 121 Z" fill="rgba(0,0,0,0.22)" />
      <path d="M 96 117 L 85 138 L 91 141 L 102 121 Z" fill="rgba(0,0,0,0.22)" />
      <line x1="80" y1="138" x2="80" y2="154" stroke="rgba(0,0,0,0.28)" strokeWidth="1.4" />
      <circle cx="80" cy="145" r="1.8" fill="rgba(255,255,255,0.55)" />

      {/* Neck with cast jaw shadow */}
      <rect x="68" y="95" width="24" height="25" rx="8" fill={skinColor} />
      <rect x="68" y="95" width="24" height="25" rx="8" fill={`url(#${uid}_skin)`} />
      <ellipse cx="80" cy="103" rx="13" ry="6" fill="rgba(0,0,0,0.22)" />

      {/* Hair back */}
      {hairStyle === 'ondulado' && (
        <>
          <ellipse cx="80" cy="65" rx="42" ry="45" fill={hairColor} />
          <ellipse cx="80" cy="65" rx="42" ry="45" fill={`url(#${uid}_hair)`} />
        </>
      )}
      {hairStyle === 'coque' && (
        <>
          <circle cx="80" cy="24" r="16" fill={hairColor} />
          <circle cx="80" cy="24" r="16" fill={`url(#${uid}_hair)`} />
          <ellipse cx="80" cy="60" rx="36" ry="34" fill={hairColor} />
        </>
      )}

      {/* Ears with inner depth */}
      <circle cx="44" cy="70" r="7.2" fill={skinColor} stroke="rgba(15,23,42,0.45)" strokeWidth="1" />
      <circle cx="44.8" cy="70.5" r="3.4" fill="rgba(0,0,0,0.16)" />
      <circle cx="116" cy="70" r="7.2" fill={skinColor} stroke="rgba(15,23,42,0.45)" strokeWidth="1" />
      <circle cx="115.2" cy="70.5" r="3.4" fill="rgba(0,0,0,0.16)" />
      {accessory === 'brinco' && (
        <>
          <circle cx="44" cy="79" r="3.6" fill="#FACC15" stroke="#713F12" strokeWidth="1.1" />
          <circle cx="43.2" cy="78.2" r="1.1" fill="#FEF9C3" />
          <circle cx="116" cy="79" r="3.6" fill="#FACC15" stroke="#713F12" strokeWidth="1.1" />
          <circle cx="115.2" cy="78.2" r="1.1" fill="#FEF9C3" />
        </>
      )}

      {/* Face with sculpted gradient & warm cheeks */}
      <ellipse cx="80" cy="68" rx="33" ry="38" fill={skinColor} />
      <ellipse cx="80" cy="68" rx="33" ry="38" fill={`url(#${uid}_skin)`} stroke="#1F2937" strokeWidth="1.5" />
      <ellipse cx="58" cy="78" rx="7.5" ry="4" fill="#FB7185" opacity="0.18" />
      <ellipse cx="102" cy="78" rx="7.5" ry="4" fill="#FB7185" opacity="0.18" />

      {/* Hair front with highlight sheen */}
      {hairStyle === 'curto' && (
        <>
          <path d="M 47 56 Q 52 25 80 25 Q 108 25 113 56 Q 98 42 80 44 Q 62 42 47 56 Z" fill={hairColor} />
          <path d="M 47 56 Q 52 25 80 25 Q 108 25 113 56 Q 98 42 80 44 Q 62 42 47 56 Z" fill={`url(#${uid}_hair)`} />
          <path d="M 58 37 Q 76 30 96 36" stroke="rgba(255,255,255,0.28)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </>
      )}
      {hairStyle === 'franja' && (
        <>
          <path d="M 45 64 Q 46 24 80 24 Q 114 24 115 64 L 106 50 L 94 56 L 80 48 L 66 56 L 54 50 Z" fill={hairColor} />
          <path d="M 45 64 Q 46 24 80 24 Q 114 24 115 64 L 106 50 L 94 56 L 80 48 L 66 56 L 54 50 Z" fill={`url(#${uid}_hair)`} />
          <path d="M 56 36 Q 78 29 102 36" stroke="rgba(255,255,255,0.25)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </>
      )}
      {hairStyle === 'ondulado' && (
        <>
          <path d="M 46 58 Q 52 24 80 24 Q 108 24 114 58 Q 96 42 80 44 Q 64 42 46 58 Z" fill={hairColor} />
          <path d="M 46 58 Q 52 24 80 24 Q 108 24 114 58 Q 96 42 80 44 Q 64 42 46 58 Z" fill={`url(#${uid}_hair)`} />
          <path d="M 58 35 Q 80 28 100 35" stroke="rgba(255,255,255,0.26)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </>
      )}
      {hairStyle === 'coque' && (
        <>
          <path d="M 48 54 Q 54 28 80 28 Q 106 28 112 54 Q 95 40 80 42 Q 65 40 48 54 Z" fill={hairColor} />
          <path d="M 48 54 Q 54 28 80 28 Q 106 28 112 54 Q 95 40 80 42 Q 65 40 48 54 Z" fill={`url(#${uid}_hair)`} />
        </>
      )}

      {/* Eyes with glassy catchlights */}
      {eyeAnomaly === 'oco' ? (
        <>
          <ellipse cx="66" cy="66" rx="7.2" ry="6.2" fill="#050505" />
          <ellipse cx="94" cy="66" rx="7.2" ry="6.2" fill="#050505" />
        </>
      ) : eyeAnomaly === 'desalinhado' ? (
        <>
          <circle cx="65" cy="61" r="6" fill="#F8FAFC" stroke="#111827" strokeWidth="1.2" />
          <circle cx="66" cy="61" r="3" fill={eyeColor} />
          <circle cx="66" cy="61" r="1.4" fill="#09090B" />
          <circle cx="64.8" cy="59.6" r="1" fill="#FFFFFF" />
          <circle cx="95" cy="72" r="6" fill="#F8FAFC" stroke="#111827" strokeWidth="1.2" />
          <circle cx="94" cy="72" r="3" fill={eyeColor} />
          <circle cx="94" cy="72" r="1.4" fill="#09090B" />
          <circle cx="92.8" cy="70.6" r="1" fill="#FFFFFF" />
        </>
      ) : (
        <>
          <circle cx="66" cy="66" r="5.8" fill="#F8FAFC" stroke="#111827" strokeWidth="1.2" />
          <circle
            cx="66"
            cy="66"
            r="3.1"
            fill={eyeAnomaly === 'vermelho' ? '#DC2626' : eyeColor}
          />
          <circle cx="66" cy="66" r="1.4" fill="#09090B" />
          <circle cx="64.5" cy="64.5" r="1.1" fill="#FFFFFF" />
          <circle cx="94" cy="66" r="5.8" fill="#F8FAFC" stroke="#111827" strokeWidth="1.2" />
          <circle
            cx="94"
            cy="66"
            r="3.1"
            fill={eyeAnomaly === 'vermelho' ? '#DC2626' : eyeColor}
          />
          <circle cx="94" cy="66" r="1.4" fill="#09090B" />
          <circle cx="92.5" cy="64.5" r="1.1" fill="#FFFFFF" />
        </>
      )}

      {/* Eyebrows */}
      <path d="M 57 56 Q 66 52.5 74 56" stroke="#1F2937" strokeWidth="2.3" fill="none" strokeLinecap="round" />
      <path d="M 86 56 Q 94 52.5 103 56" stroke="#1F2937" strokeWidth="2.3" fill="none" strokeLinecap="round" />

      {/* Sculpted Nose + soft shadow */}
      <path d="M 80 68 L 77 79 L 83 79" stroke="#78350F" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.7" />
      <ellipse cx="80" cy="81" rx="4" ry="1.6" fill="rgba(0,0,0,0.12)" />

      {/* Facial Features */}
      {facialFeature === 'pinta' && <circle cx="99" cy="83" r="2.3" fill="#292524" />}
      {facialFeature === 'cicatriz' && (
        <g>
          <path d="M 55 75 L 65 86" stroke="#991B1B" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M 58 77 L 60 75 M 61 81 L 63 79" stroke="#7F1D1D" strokeWidth="1" strokeLinecap="round" />
        </g>
      )}
      {facialFeature === 'bigode' && (
        <path d="M 65 86 Q 73 80 80 84 Q 87 80 95 86 Q 87 90 80 87 Q 73 90 65 86 Z" fill={hairColor} stroke="rgba(0,0,0,0.25)" strokeWidth="0.6" />
      )}
      {facialFeature === 'barba' && (
        <path d="M 51 80 Q 54 108 80 110 Q 106 108 109 80 Q 98 95 80 96 Q 62 95 51 80 Z" fill={hairColor} opacity="0.92" />
      )}

      {/* Mouth */}
      {mouthAnomaly === 'sem_boca' ? null : mouthAnomaly === 'sorriso_largo' ? (
        <path d="M 56 87 Q 80 105 104 87 Q 80 96 56 87 Z" fill="#111827" stroke="#F8FAFC" strokeWidth="1" />
      ) : (
        <path d="M 70 90 Q 80 95 90 90" stroke="#7C2D12" strokeWidth="2.1" fill="none" strokeLinecap="round" />
      )}

      {/* Accessories */}
      {accessory === 'oculos' && (
        <g stroke="#1E293B" strokeWidth="2.2" fill="rgba(224,242,254,0.2)">
          <rect x="55" y="59" width="21" height="14" rx="4" />
          <rect x="84" y="59" width="21" height="14" rx="4" />
          <line x1="76" y1="66" x2="84" y2="66" />
          <line x1="58" y1="62" x2="63" y2="62" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" />
          <line x1="87" y1="62" x2="92" y2="62" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" />
        </g>
      )}
      {accessory === 'chapeu' && (
        <g>
          <ellipse cx="80" cy="36" rx="44" ry="8" fill="#374151" stroke="#111827" strokeWidth="1" />
          <path d="M 52 36 L 58 14 L 102 14 L 108 36 Z" fill="#1F2937" stroke="#111827" strokeWidth="1" />
          <rect x="55" y="29" width="50" height="5" fill="#D97706" />
          <line x1="60" y1="18" x2="96" y2="18" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" />
        </g>
      )}
      {accessory === 'boina' && (
        <g>
          <path d="M 44 44 Q 54 16 92 22 Q 118 26 112 44 Q 80 34 44 44 Z" fill="#991B1B" stroke="#450A0A" strokeWidth="1" />
          <path d="M 56 32 Q 78 24 100 30" stroke="rgba(255,255,255,0.22)" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

export function NotMyNeighborGame({
  shiftsCleared,
  onShiftCleared,
}: NotMyNeighborGameProps) {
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

  if (shift.status === 'title') {
    return (
      <div className="h-full flex items-center justify-center bg-[#141713] text-stone-100 p-6">
        <div className="max-w-lg w-full border border-stone-700/80 bg-[#1B1F19] rounded-2xl p-7 space-y-5 shadow-2xl">
          <div className="space-y-2">
            <p className="text-xs font-mono tracking-widest text-amber-400">
              DEPARTAMENTO DE DETECÇÃO DE DOPPELGÄNGERS · 1955
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-stone-50">Três Batidinhas Na Porta</h2>
            <p className="text-sm text-stone-300 leading-relaxed">
              Você é o porteiro do edifício. Confira o rosto na janela, a identidade, o selo D.D.D.
              e a Lista de Hoje antes de destrancar a porta. Se algo estiver errado, ligue para o
              apartamento ou acione a emergência.
            </p>
          </div>

          <div className="flex items-center justify-between text-xs text-stone-400 border-y border-stone-700/70 py-3 tabular-nums">
            <span>Turnos concluídos: <strong className="text-amber-300">{shiftsCleared}</strong></span>
            <span>8 Moradores · 4 Andares</span>
          </div>

          <button
            type="button"
            data-start="true"
            onClick={() => startNewShift(Math.max(1, shiftsCleared + 1))}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Iniciar Turno {Math.max(1, shiftsCleared + 1)}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#141713] text-stone-100">
      {/* Compact Shift Strip */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-stone-800 bg-[#1B1F19] text-xs shrink-0 tabular-nums">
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
        <div className="lg:col-span-7 flex flex-col p-5 gap-4 border-b lg:border-b-0 lg:border-r border-stone-800 bg-[#161A15] overflow-y-auto">
          {shift.status === 'jumpscare' ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 bg-red-950/50 border border-red-700/70 rounded-2xl p-6">
              <AlertTriangle className="w-14 h-14 text-red-400" />
              {visitor && <ResidentPortraitSvg appearance={visitor.appearance} size={148} />}
              <div className="space-y-1 max-w-md">
                <h3 className="text-2xl font-bold text-red-200">INVASÃO NO PRÉDIO!</h3>
                <p className="text-sm text-red-100/90">{shift.lastFeedback}</p>
              </div>
              <button
                type="button"
                data-start="true"
                onClick={() => startNewShift(shift.shiftNumber)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Tentar Turno Novamente</span>
              </button>
            </div>
          ) : shift.status === 'shift_complete' ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 bg-emerald-950/30 border border-emerald-700/60 rounded-2xl p-6">
              <CheckCircle2 className="w-12 h-12 text-emerald-400" />
              <div className="space-y-1">
                <h3 className="text-2xl font-bold text-emerald-200">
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
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-semibold text-sm cursor-pointer"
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
                <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-xl border-2 border-stone-700 bg-[#10130F] p-4 relative">
                  <div className="w-full flex items-center justify-between text-[10px] font-mono text-stone-400 mb-2">
                    <span>JANELA DA PORTARIA</span>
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
        <div className="lg:col-span-5 flex flex-col min-h-0 bg-[#1B1F19] p-4 gap-3">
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
