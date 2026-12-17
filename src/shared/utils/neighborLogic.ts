export interface ResidentAppearance {
  skinColor: string;
  hairColor: string;
  hairStyle: 'curto' | 'ondulado' | 'careca' | 'coque' | 'franja';
  eyeColor: string;
  eyeAnomaly?: 'normal' | 'oco' | 'desalinhado' | 'vermelho';
  accessory: 'nenhum' | 'oculos' | 'chapeu' | 'boina' | 'brinco';
  facialFeature: 'nenhum' | 'bigode' | 'pinta' | 'cicatriz' | 'barba';
  shirtColor: string;
  mouthAnomaly?: 'normal' | 'sorriso_largo' | 'sem_boca';
}

export interface ResidentProfile {
  id: string;
  name: string;
  apartment: string;
  floor: number;
  idNumber: string;
  occupation: string;
  appearance: ResidentAppearance;
}

export type AnomalyKind =
  | 'nenhuma'
  | 'olhos_estranhos'
  | 'acessorio_errado'
  | 'traco_faltando'
  | 'boca_estranha'
  | 'id_falso'
  | 'apto_errado'
  | 'selo_invalido'
  | 'fora_da_lista';

export interface VisitorDocument {
  shownName: string;
  shownApartment: string;
  shownIdNumber: string;
  hasValidSeal: boolean;
  entryPassReason: string;
}

export interface ShiftVisitor {
  uid: string;
  residentId: string;
  isDoppelganger: boolean;
  anomalies: AnomalyKind[];
  appearance: ResidentAppearance;
  document: VisitorDocument;
  onTodayList: boolean;
  greeting: string;
  questionAnswer: string;
  phoneResponse: {
    status: 'sem_resposta' | 'morador_em_casa' | 'linha_muda';
    text: string;
  };
}

export interface NeighborShiftState {
  shiftNumber: number;
  visitors: ShiftVisitor[];
  todayListIds: string[];
  currentIndex: number;
  correctCount: number;
  wronglyDeniedCount: number;
  doppelgangersCaught: number;
  status: 'title' | 'waiting' | 'inspecting' | 'resolved_ok' | 'resolved_ddd' | 'jumpscare' | 'shift_complete';
  lastFeedback: string;
  inspectedPhone: boolean;
  askedQuestion: boolean;
}

export const BUILDING_RESIDENTS: ResidentProfile[] = [
  {
    id: 'res_101',
    name: 'Arthur Medeiros',
    apartment: '101',
    floor: 1,
    idNumber: 'DDD-4108',
    occupation: 'Relojoeiro',
    appearance: {
      skinColor: '#E8C4A0',
      hairColor: '#4A3728',
      hairStyle: 'curto',
      eyeColor: '#2F4858',
      accessory: 'oculos',
      facialFeature: 'bigode',
      shirtColor: '#3B5249',
    },
  },
  {
    id: 'res_102',
    name: 'Clara Nogueira',
    apartment: '102',
    floor: 1,
    idNumber: 'DDD-2274',
    occupation: 'Bibliotecária',
    appearance: {
      skinColor: '#F1D4BA',
      hairColor: '#7C2D12',
      hairStyle: 'coque',
      eyeColor: '#166534',
      accessory: 'brinco',
      facialFeature: 'pinta',
      shirtColor: '#7E22CE',
    },
  },
  {
    id: 'res_201',
    name: 'Hector Silveira',
    apartment: '201',
    floor: 2,
    idNumber: 'DDD-8831',
    occupation: 'Carteiro',
    appearance: {
      skinColor: '#C68E63',
      hairColor: '#1F2937',
      hairStyle: 'careca',
      eyeColor: '#3E2723',
      accessory: 'chapeu',
      facialFeature: 'barba',
      shirtColor: '#1D4ED8',
    },
  },
  {
    id: 'res_202',
    name: 'Beatriz Lemos',
    apartment: '202',
    floor: 2,
    idNumber: 'DDD-5910',
    occupation: 'Pintora',
    appearance: {
      skinColor: '#D9A782',
      hairColor: '#18181B',
      hairStyle: 'franja',
      eyeColor: '#4338CA',
      accessory: 'boina',
      facialFeature: 'nenhum',
      shirtColor: '#B91C1C',
    },
  },
  {
    id: 'res_301',
    name: 'Dr. Otávio Ferraz',
    apartment: '301',
    floor: 3,
    idNumber: 'DDD-7045',
    occupation: 'Químico',
    appearance: {
      skinColor: '#EED2B5',
      hairColor: '#9CA3AF',
      hairStyle: 'curto',
      eyeColor: '#0F766E',
      accessory: 'oculos',
      facialFeature: 'cicatriz',
      shirtColor: '#475569',
    },
  },
  {
    id: 'res_302',
    name: 'Helena Tavares',
    apartment: '302',
    floor: 3,
    idNumber: 'DDD-3369',
    occupation: 'Pianista',
    appearance: {
      skinColor: '#A9714B',
      hairColor: '#1C1917',
      hairStyle: 'ondulado',
      eyeColor: '#451A03',
      accessory: 'brinco',
      facialFeature: 'pinta',
      shirtColor: '#0F766E',
    },
  },
  {
    id: 'res_401',
    name: 'Bruno Vasconcelos',
    apartment: '401',
    floor: 4,
    idNumber: 'DDD-6192',
    occupation: 'Jornalista',
    appearance: {
      skinColor: '#E2B691',
      hairColor: '#92400E',
      hairStyle: 'ondulado',
      eyeColor: '#1E3A8A',
      accessory: 'chapeu',
      facialFeature: 'nenhum',
      shirtColor: '#92400E',
    },
  },
  {
    id: 'res_402',
    name: 'Dona Marta Paiva',
    apartment: '402',
    floor: 4,
    idNumber: 'DDD-1504',
    occupation: 'Costureira',
    appearance: {
      skinColor: '#F3D8C0',
      hairColor: '#D1D5DB',
      hairStyle: 'coque',
      eyeColor: '#334155',
      accessory: 'oculos',
      facialFeature: 'nenhum',
      shirtColor: '#BE185D',
    },
  },
];

export function describeAnomaly(kind: AnomalyKind): string {
  switch (kind) {
    case 'olhos_estranhos':
      return 'Olhos anômalos não batem com a foto';
    case 'acessorio_errado':
      return 'Acessório diferente do registro';
    case 'traco_faltando':
      return 'Traço facial ausente ou trocado';
    case 'boca_estranha':
      return 'Expressão bucal não-humana';
    case 'id_falso':
      return 'Número da identidade adulterado';
    case 'apto_errado':
      return 'Apartamento incorreto no documento';
    case 'selo_invalido':
      return 'Selo oficial D.D.D. ausente/falsificado';
    case 'fora_da_lista':
      return 'Não consta na Lista de Entradas de hoje';
    default:
      return 'Nenhuma anomalia';
  }
}

function mutateIdNumber(id: string): string {
  const digits = id.replace(/\D/g, '');
  const last = Number(digits.slice(-1) || '0');
  const next = (last + 3) % 10;
  return `DDD-${digits.slice(0, 3)}${next}`;
}

function pickFrom<T>(arr: T[], rand: () => number): T {
  return arr[Math.floor(rand() * arr.length) % arr.length];
}

export function createShift(
  shiftNumber: number,
  rand: () => number = Math.random
): NeighborShiftState {
  const pool = [...BUILDING_RESIDENTS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const visitorCount = Math.min(pool.length, 5 + Math.min(3, shiftNumber));
  const selected = pool.slice(0, visitorCount);

  // Guarantee a balanced mix: roughly half real, half doppelgängers
  const doppelCount = Math.max(2, Math.floor(visitorCount * 0.5));
  const doppelIndices = new Set<number>();
  while (doppelIndices.size < doppelCount) {
    doppelIndices.add(Math.floor(rand() * visitorCount));
  }

  const todayListIds: string[] = [];
  const visitors: ShiftVisitor[] = selected.map((res, idx) => {
    const isDoppel = doppelIndices.has(idx);
    const appearance: ResidentAppearance = {
      ...res.appearance,
      eyeAnomaly: 'normal',
      mouthAnomaly: 'normal',
    };
    const doc: VisitorDocument = {
      shownName: res.name,
      shownApartment: res.apartment,
      shownIdNumber: res.idNumber,
      hasValidSeal: true,
      entryPassReason: `Retorno do expediente (${res.occupation})`,
    };

    const anomalies: AnomalyKind[] = [];
    let onTodayList = true;

    if (!isDoppel) {
      todayListIds.push(res.id);
    } else {
      // Pick 1 or 2 anomalies depending on shift
      const visualPool: AnomalyKind[] = [
        'olhos_estranhos',
        'acessorio_errado',
        'boca_estranha',
      ];
      if (res.appearance.facialFeature !== 'nenhum') {
        visualPool.push('traco_faltando');
      }
      const docPool: AnomalyKind[] = [
        'id_falso',
        'apto_errado',
        'selo_invalido',
        'fora_da_lista',
      ];

      const primary =
        rand() < 0.55 ? pickFrom(visualPool, rand) : pickFrom(docPool, rand);
      anomalies.push(primary);
      if (shiftNumber === 1 && rand() < 0.6) {
        const secondary = visualPool.includes(primary)
          ? pickFrom(docPool, rand)
          : pickFrom(visualPool, rand);
        anomalies.push(secondary);
      }

      if (!anomalies.includes('fora_da_lista')) {
        todayListIds.push(res.id);
      } else {
        onTodayList = false;
      }

      for (const anom of anomalies) {
        if (anom === 'olhos_estranhos') {
          appearance.eyeAnomaly = pickFrom(['oco', 'desalinhado', 'vermelho'], rand);
        } else if (anom === 'acessorio_errado') {
          const alts: ResidentAppearance['accessory'][] = [
            'nenhum',
            'oculos',
            'chapeu',
            'boina',
            'brinco',
          ].filter((a) => a !== res.appearance.accessory) as ResidentAppearance['accessory'][];
          appearance.accessory = pickFrom(alts, rand);
        } else if (anom === 'traco_faltando') {
          appearance.facialFeature = 'nenhum';
        } else if (anom === 'boca_estranha') {
          appearance.mouthAnomaly = pickFrom(['sorriso_largo', 'sem_boca'], rand);
        } else if (anom === 'id_falso') {
          doc.shownIdNumber = mutateIdNumber(res.idNumber);
        } else if (anom === 'apto_errado') {
          const otherAptos = BUILDING_RESIDENTS.map((r) => r.apartment).filter(
            (a) => a !== res.apartment
          );
          doc.shownApartment = pickFrom(otherAptos, rand);
        } else if (anom === 'selo_invalido') {
          doc.hasValidSeal = false;
        }
      }
    }

    const residentAtHomeTrap = isDoppel && rand() < 0.65;
    const phoneResponse: ShiftVisitor['phoneResponse'] = residentAtHomeTrap
      ? {
          status: 'morador_em_casa',
          text: `"Alô? Aqui é ${res.name}, estou dentro do Apto ${res.apartment} agora! Quem está aí embaixo?!"`,
        }
      : isDoppel
      ? {
          status: 'linha_muda',
          text: 'Estática estranha na linha... ninguém atende no apartamento.',
        }
      : {
          status: 'sem_resposta',
          text: `Telefone tocou no Apto ${res.apartment} e ninguém atendeu (morador realmente está fora).`,
        };

    const greeting = isDoppel
      ? pickFrom(
          [
            `Boa noite, porteiro... sou eu, ${res.name}. Deixe-me entrar logo.`,
            `Olá humano... digo, vizinho. Aqui estão meus papéis do ${res.apartment}.`,
            `Está frio aqui fora. Abra a porta para o ${res.apartment}, sim?`,
          ],
          rand
        )
      : pickFrom(
          [
            `Boa noite! Dia longo como ${res.occupation.toLowerCase()}. Aqui está minha identidade.`,
            `Olá porteiro! Tudo certo no prédio? Seguem os documentos do Apto ${res.apartment}.`,
            `Oi! Esqueci quase a chave, mas a autorização está em mãos.`,
          ],
          rand
        );

    const questionAnswer = isDoppel
      ? anomalies.includes('fora_da_lista')
        ? `"A lista de hoje? Ah... o síndico certamente esqueceu de anotar meu nome."`
        : anomalies.includes('id_falso') || anomalies.includes('selo_invalido')
        ? `"Meu documento está perfeitamente normal! Pare de olhar tanto e abra!"`
        : `"Meu rosto? Só estou um pouco cansado hoje... abra a tranca."`
      : `"Trabalho como ${res.occupation} e moro no Apto ${res.apartment}. Minha ficha na pasta está atualizada!"`;

    return {
      uid: `vis_${shiftNumber}_${idx}`,
      residentId: res.id,
      isDoppelganger: isDoppel,
      anomalies,
      appearance,
      document: doc,
      onTodayList,
      greeting,
      questionAnswer,
      phoneResponse,
    };
  });

  return {
    shiftNumber,
    visitors,
    todayListIds,
    currentIndex: 0,
    correctCount: 0,
    wronglyDeniedCount: 0,
    doppelgangersCaught: 0,
    status: 'waiting',
    lastFeedback: `Turno ${shiftNumber} iniciado. Chame o primeiro visitante na janela.`,
    inspectedPhone: false,
    askedQuestion: false,
  };
}

export function evaluateVisitorDecision(
  state: NeighborShiftState,
  decision: 'allow' | 'ddd'
): NeighborShiftState {
  const visitor = state.visitors[state.currentIndex];
  if (!visitor) return state;

  if (decision === 'allow') {
    if (visitor.isDoppelganger) {
      const reasons = visitor.anomalies.map(describeAnomaly).join(' · ');
      return {
        ...state,
        status: 'jumpscare',
        lastFeedback: `Você deixou um Doppelgänger entrar! Pistas ignoradas: ${reasons}.`,
      };
    }
    return {
      ...state,
      correctCount: state.correctCount + 1,
      status: 'resolved_ok',
      lastFeedback: `Correto! ${visitor.document.shownName} era morador real e entrou com segurança.`,
    };
  }

  // decision === 'ddd'
  if (visitor.isDoppelganger) {
    const reasons = visitor.anomalies.map(describeAnomaly).join(' · ');
    return {
      ...state,
      correctCount: state.correctCount + 1,
      doppelgangersCaught: state.doppelgangersCaught + 1,
      status: 'resolved_ddd',
      lastFeedback: `D.D.D. acionado com sucesso! Doppelgänger neutralizado (${reasons}).`,
    };
  }

  return {
    ...state,
    wronglyDeniedCount: state.wronglyDeniedCount + 1,
    status: 'resolved_ddd',
    lastFeedback: `Atenção! ${visitor.document.shownName} era um morador real! Penalidade aplicada na nota.`,
  };
}

export function advanceToNextVisitor(state: NeighborShiftState): NeighborShiftState {
  const nextIndex = state.currentIndex + 1;
  if (nextIndex >= state.visitors.length) {
    return {
      ...state,
      status: 'shift_complete',
      lastFeedback: `Turno ${state.shiftNumber} concluído!`,
    };
  }
  return {
    ...state,
    currentIndex: nextIndex,
    status: 'inspecting',
    inspectedPhone: false,
    askedQuestion: false,
    lastFeedback: `Visitante ${nextIndex + 1} de ${state.visitors.length} chegou à janela.`,
  };
}

export function calculateShiftRank(state: NeighborShiftState): 'S' | 'A' | 'B' | 'C' {
  if (state.wronglyDeniedCount === 0) return 'S';
  if (state.wronglyDeniedCount === 1) return 'A';
  if (state.wronglyDeniedCount === 2) return 'B';
  return 'C';
}
