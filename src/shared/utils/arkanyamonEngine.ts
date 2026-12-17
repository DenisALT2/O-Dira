// Motor puro de regras do Arkanyamon TCG V5.0 (port fiel de arkanyamon-tcg/js/regras.js).
// Diferença intencional pedida: ZERO pontuação (sem vitórias/derrotas) e ZERO níveis
// (sem nvArkanya/nvRubranya, sem bloqueio de cartas e sem multiplicadores de nível).

import {
  ARK_DEFAULT_ESSENCES,
  ARK_MAX_ESSENCES,
  ARK_SUPPORTS,
  ARK_SUPPORT_IDS,
  ARK_TRAY_DEFAULT,
  migrateLegacyEssenceId,
  resolveCardBattleStats,
  safeHexColor,
  type ArkSupportDef,
} from '../../core/data/arkanyamonCatalog';
import type {
  ArkAccount,
  ArkCard,
  ArkEssenceCost,
  ArkEssenceId,
  ArkSupportId,
} from '../../core/types/vault';

export type BattlePlayerNum = 1 | 2;

export interface BattlePlayerProfile {
  accountId: string;
  nome: string;
  corTema: string;
  cartasDeck: string[];
  essenciasDeck: ArkEssenceId[];
}

export interface BattleItem {
  idItem: number;
  categoria: 'essencia' | 'suporte';
  tipo: ArkEssenceId | ArkSupportId;
  zona: 'mao' | 'ativa';
}

export interface BattleCardInstance {
  carta: ArkCard;
  hp: number;
  maxHp: number;
  atk1: number;
  atk2: number;
  cargaHab: number;
  escudo: number;
}

export interface BattleFloatingText {
  texto: string;
  cura: boolean;
}

export interface BattleSideState {
  numero: BattlePlayerNum;
  perfil: BattlePlayerProfile;
  deckSorteado: boolean;
  banco: Array<BattleCardInstance | null>; // sempre 3 posições
  ativa: BattleCardInstance | null;
  itens: BattleItem[];
}

export interface BattleState {
  1: BattleSideState;
  2: BattleSideState;
  turno: BattlePlayerNum;
  rodada: number;
  acoes: number;
  vencedor: BattlePlayerNum | null;
}

export interface AbilityExecutionResult {
  disparou: true;
  autoPassiva?: boolean;
  nomeHab: string;
  mensagem: string;
  numOponente: BattlePlayerNum;
  flutuanteProprio: BattleFloatingText | null;
  flutuanteOponente: BattleFloatingText | null;
  abate: boolean;
  vencedor: BattlePlayerNum | null;
}

export function accountToBattleProfile(account: ArkAccount): BattlePlayerProfile {
  const rawEss =
    Array.isArray(account.deckEssences) && account.deckEssences.length > 0
      ? Array.from(new Set(account.deckEssences.map((e) => migrateLegacyEssenceId(e)))).slice(
          0,
          ARK_MAX_ESSENCES
        )
      : [...ARK_DEFAULT_ESSENCES];
  return {
    accountId: account.id,
    nome: account.name || 'Jogador',
    corTema: safeHexColor(account.trayColor, ARK_TRAY_DEFAULT),
    cartasDeck: Array.isArray(account.deckCardIds) ? account.deckCardIds.slice(0, 6) : [],
    essenciasDeck: rawEss,
  };
}

export function countActiveEssences(itens: BattleItem[]): Partial<Record<ArkEssenceId, number>> {
  const contagem: Partial<Record<ArkEssenceId, number>> = {};
  for (const item of itens) {
    if (item.zona === 'ativa' && item.categoria === 'essencia') {
      const k = migrateLegacyEssenceId(item.tipo);
      contagem[k] = (contagem[k] || 0) + 1;
    }
  }
  return contagem;
}

export function canPayCost(itens: BattleItem[], custo: ArkEssenceCost[] | undefined): boolean {
  if (!Array.isArray(custo) || custo.length === 0) return false;
  const ativas = countActiveEssences(itens);
  return custo.every((c) => (ativas[migrateLegacyEssenceId(c.tipo)] || 0) >= c.qtd);
}

export function spendEssences(itens: BattleItem[], custo: ArkEssenceCost[]): BattleItem[] {
  const faltando: Partial<Record<ArkEssenceId, number>> = {};
  for (const c of custo) {
    const k = migrateLegacyEssenceId(c.tipo);
    faltando[k] = (faltando[k] || 0) + c.qtd;
  }
  return itens.filter((item) => {
    if (item.zona === 'ativa' && item.categoria === 'essencia') {
      const k = migrateLegacyEssenceId(item.tipo);
      if ((faltando[k] || 0) > 0) {
        faltando[k] = (faltando[k] || 0) - 1;
        return false;
      }
    }
    return true;
  });
}

// Embaralhamento Fisher-Yates para sortear até 3 especialistas do deck (de até 6)
export function drawDeck3(
  cartasDoDeck: ArkCard[],
  aleatorio: () => number = Math.random
): [ArkCard | null, ArkCard | null, ArkCard | null] {
  const copia = [...cartasDoDeck];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return [copia[0] || null, copia[1] || null, copia[2] || null];
}

// Sorteio ponderado original: essência peso 4, suporte peso 1 (máx. 6 essências)
export function drawBattleItems(
  essenciasJogador: ArkEssenceId[],
  quantidade: number,
  proximoIdItem: () => number,
  aleatorio: () => number = Math.random
): BattleItem[] {
  const baseEss =
    essenciasJogador && essenciasJogador.length > 0
      ? essenciasJogador.slice(0, ARK_MAX_ESSENCES)
      : ARK_DEFAULT_ESSENCES;

  const urna: Array<{ categoria: 'essencia' | 'suporte'; tipo: ArkEssenceId | ArkSupportId; peso: number }> =
    baseEss.map((id) => ({ categoria: 'essencia', tipo: id, peso: 4 }));

  for (const suporteId of ARK_SUPPORT_IDS) {
    urna.push({ categoria: 'suporte', tipo: suporteId, peso: 1 });
  }

  const pesoTotal = urna.reduce((soma, item) => soma + item.peso, 0);
  const sorteados: BattleItem[] = [];
  for (let i = 0; i < quantidade; i += 1) {
    let sorteio = aleatorio() * pesoTotal;
    let escolhido = urna[urna.length - 1];
    for (const entrada of urna) {
      sorteio -= entrada.peso;
      if (sorteio <= 0) {
        escolhido = entrada;
        break;
      }
    }
    sorteados.push({
      idItem: proximoIdItem(),
      categoria: escolhido.categoria,
      tipo: escolhido.tipo,
      zona: 'mao',
    });
  }
  return sorteados;
}

export function createBattleState(
  jogador1: BattlePlayerProfile,
  jogador2: BattlePlayerProfile
): BattleState {
  const criarLado = (numero: BattlePlayerNum, perfil: BattlePlayerProfile): BattleSideState => ({
    numero,
    perfil,
    deckSorteado: false,
    banco: [null, null, null],
    ativa: null,
    itens: [],
  });
  return {
    1: criarLado(1, jogador1),
    2: criarLado(2, jogador2),
    turno: 1,
    rodada: 1,
    acoes: 0,
    vencedor: null,
  };
}

export function cloneBattleState(state: BattleState): BattleState {
  const cloneSide = (s: BattleSideState): BattleSideState => ({
    ...s,
    perfil: {
      ...s.perfil,
      cartasDeck: [...s.perfil.cartasDeck],
      essenciasDeck: [...s.perfil.essenciasDeck],
    },
    banco: s.banco.map((b) => (b ? { ...b } : null)),
    ativa: s.ativa ? { ...s.ativa } : null,
    itens: s.itens.map((it) => ({ ...it })),
  });
  return {
    1: cloneSide(state[1]),
    2: cloneSide(state[2]),
    turno: state.turno,
    rodada: state.rodada,
    acoes: state.acoes,
    vencedor: state.vencedor,
  };
}

// Instancia especialista com seus atributos puros (sem multiplicadores de nível)
export function instantiateBattleCard(carta: ArkCard): BattleCardInstance {
  const stats = resolveCardBattleStats(carta);
  return {
    carta,
    hp: stats.hp,
    maxHp: stats.hp,
    atk1: stats.atk1,
    atk2: stats.atk2,
    cargaHab: 0,
    escudo: 0,
  };
}

export function getMaxCharge(carta: ArkCard): number {
  return Math.max(1, Math.min(6, Math.trunc(Number(carta?.habCargaMax) || 3)));
}

export function isAbilityReady(inst: BattleCardInstance | null): boolean {
  if (!inst) return false;
  return (inst.cargaHab || 0) >= getMaxCharge(inst.carta);
}

function applyDamageWithShield(
  instanciaAlvo: BattleCardInstance,
  danoBruto: number
): { danoReal: number; absorvido: number } {
  const bruto = Math.max(0, Math.trunc(danoBruto));
  const escudoAntes = Math.max(0, Math.trunc(instanciaAlvo.escudo || 0));
  const absorvido = Math.min(escudoAntes, bruto);
  const danoReal = bruto - absorvido;
  instanciaAlvo.escudo = escudoAntes - absorvido;
  instanciaAlvo.hp -= danoReal;
  return { danoReal, absorvido };
}

export function checkMandatoryTurn(
  batalha: BattleState,
  numJogador: BattlePlayerNum
): { ok: true } | { ok: false; erro: string } {
  if (batalha.vencedor) {
    return { ok: false, erro: 'A partida já terminou.' };
  }
  if (batalha.turno !== numJogador) {
    const nomeDaVez = batalha[batalha.turno]?.perfil?.nome || `Jogador ${batalha.turno}`;
    return { ok: false, erro: `Aguarde! Agora é a vez de ${nomeDaVez}.` };
  }
  return { ok: true };
}

export function swapActiveCard(
  lado: BattleSideState,
  indiceBanco: number
): { ok: true; carta: ArkCard; trocou: boolean } | { ok: false; motivo: string } {
  const escolhida = lado.banco[indiceBanco];
  if (!escolhida) return { ok: false, motivo: 'Espaço vazio no banco.' };
  const anterior = lado.ativa && lado.ativa.hp > 0 ? lado.ativa : null;
  lado.banco[indiceBanco] = anterior;
  lado.ativa = escolhida;
  return { ok: true, carta: escolhida.carta, trocou: Boolean(anterior) };
}

export function swapActiveCardInTurn(
  batalha: BattleState,
  numJogador: BattlePlayerNum,
  indiceBanco: number
): { ok: true; carta: ArkCard; trocou: boolean } | { ok: false; erro: string } {
  if (batalha.vencedor) return { ok: false, erro: 'A partida já terminou.' };
  const lado = batalha[numJogador];
  if (lado.ativa && lado.ativa.hp > 0) {
    const checagem = checkMandatoryTurn(batalha, numJogador);
    if (!checagem.ok) return checagem;
  }
  const res = swapActiveCard(lado, indiceBanco);
  if (!res.ok) return { ok: false, erro: res.motivo };
  return res;
}

export function countRemainingCards(lado: BattleSideState): number {
  return lado.banco.filter(Boolean).length + (lado.ativa ? 1 : 0);
}

export function checkVictory(
  batalha: BattleState,
  numAtacante: BattlePlayerNum
): BattlePlayerNum | 'abate' | null {
  const numAlvo: BattlePlayerNum = numAtacante === 1 ? 2 : 1;
  const alvo = batalha[numAlvo];
  if (alvo.ativa && alvo.ativa.hp > 0) return null;
  alvo.ativa = null;
  if (alvo.deckSorteado && alvo.banco.every((c) => !c)) {
    batalha.vencedor = numAtacante;
    return numAtacante;
  }
  return 'abate';
}

function executeAbilityEffect(
  batalha: BattleState,
  numJogador: BattlePlayerNum,
  proximoIdItem: (() => number) | null,
  aleatorio: () => number = Math.random
): AbilityExecutionResult | { disparou: false; pendenteOponente: true; erro: string } | null {
  const proprio = batalha[numJogador];
  const numOponente: BattlePlayerNum = numJogador === 1 ? 2 : 1;
  const oponente = batalha[numOponente];
  const inst = proprio.ativa;
  if (!inst) return null;

  const stats = resolveCardBattleStats(inst.carta);
  const nomeHab = stats.habNome;
  const efeito = stats.habEfeito;
  const valor = stats.habValor;

  if ((efeito === 'dano' || efeito === 'drenar' || efeito === 'enfraquecer') && !oponente.ativa) {
    return {
      disparou: false,
      pendenteOponente: true,
      erro: 'O oponente precisa ter um especialista ativo para esta habilidade!',
    };
  }

  inst.cargaHab = 0;

  let mensagem = `${inst.carta.name} ativou ${nomeHab}!`;
  let flutuanteProprio: BattleFloatingText | null = null;
  let flutuanteOponente: BattleFloatingText | null = null;
  let abate = false;
  let vencedor: BattlePlayerNum | null = null;

  switch (efeito) {
    case 'cura':
      inst.hp += valor;
      flutuanteProprio = { texto: `+${valor} HP`, cura: true };
      mensagem = `${nomeHab}: ${inst.carta.name} recuperou +${valor} HP!`;
      break;

    case 'escudo':
      inst.escudo = (inst.escudo || 0) + valor;
      flutuanteProprio = { texto: `+${valor} ESC`, cura: true };
      mensagem = `${nomeHab}: escudo de ${valor} em ${inst.carta.name}!`;
      break;

    case 'bonus_atk':
      inst.atk1 += valor;
      if (stats.atk2 > 0 && stats.custo2.length > 0) {
        inst.atk2 += valor;
      }
      flutuanteProprio = { texto: `+${valor} ATK`, cura: true };
      mensagem = `${nomeHab}: +${valor} ATK para ${inst.carta.name}!`;
      break;

    case 'enfraquecer':
      if (oponente.ativa) {
        oponente.ativa.atk1 = Math.max(5, oponente.ativa.atk1 - valor);
        if (oponente.ativa.atk2 > 0) {
          oponente.ativa.atk2 = Math.max(5, oponente.ativa.atk2 - valor);
        }
        flutuanteOponente = { texto: `-${valor} ATK`, cura: false };
        mensagem = `${nomeHab}: ATK de ${oponente.ativa.carta.name} reduzido em ${valor}!`;
      }
      break;

    case 'comprar': {
      const qtd = Math.max(1, Math.min(6, valor));
      if (proximoIdItem) {
        proprio.itens.push(...drawBattleItems(proprio.perfil.essenciasDeck, qtd, proximoIdItem, aleatorio));
      }
      flutuanteProprio = { texto: `+${qtd} ITENS`, cura: true };
      mensagem = `${nomeHab}: ${proprio.perfil.nome} comprou +${qtd} itens!`;
      break;
    }

    case 'essencia': {
      const qtd = Math.max(1, Math.min(4, valor));
      const listaEss = proprio.perfil.essenciasDeck.slice(0, ARK_MAX_ESSENCES);
      if (listaEss.length > 0 && proximoIdItem) {
        for (let i = 0; i < qtd; i += 1) {
          const tipo = listaEss[Math.floor(aleatorio() * listaEss.length)];
          proprio.itens.push({
            idItem: proximoIdItem(),
            categoria: 'essencia',
            tipo,
            zona: 'ativa',
          });
        }
      }
      flutuanteProprio = { texto: `+${qtd} ESS`, cura: true };
      mensagem = `${nomeHab}: +${qtd} essência(s) ativada(s)!`;
      break;
    }

    case 'drenar':
      if (oponente.ativa) {
        const { danoReal, absorvido } = applyDamageWithShield(oponente.ativa, valor);
        inst.hp += danoReal;
        flutuanteProprio = { texto: `+${danoReal}`, cura: true };
        flutuanteOponente = {
          texto: absorvido > 0 ? `-${danoReal} (${absorvido} esc)` : `-${danoReal}`,
          cura: false,
        };
        const res = checkVictory(batalha, numJogador);
        abate = res === 'abate' || res === numJogador;
        vencedor = res === numJogador ? numJogador : null;
        mensagem = vencedor
          ? `${nomeHab} drenou ${danoReal} HP e venceu o duelo!`
          : `${nomeHab}: drenou ${danoReal} HP!`;
      }
      break;

    case 'dano':
      if (oponente.ativa) {
        const { danoReal, absorvido } = applyDamageWithShield(oponente.ativa, valor);
        flutuanteOponente = {
          texto: absorvido > 0 ? `-${danoReal} (${absorvido} esc)` : `-${danoReal}`,
          cura: false,
        };
        const res = checkVictory(batalha, numJogador);
        abate = res === 'abate' || res === numJogador;
        vencedor = res === numJogador ? numJogador : null;
        mensagem = vencedor
          ? `${nomeHab} causou ${danoReal} e venceu o duelo!`
          : abate
            ? `${nomeHab} abateu o especialista (-${danoReal})!`
            : `${nomeHab}: -${danoReal} HP direto!`;
      }
      break;
  }

  return {
    disparou: true,
    nomeHab,
    mensagem,
    numOponente,
    flutuanteProprio,
    flutuanteOponente,
    abate,
    vencedor,
  };
}

export function advanceAbilityCharge(
  batalha: BattleState,
  numJogador: BattlePlayerNum,
  motivo: 'turno' | 'ataque' | 'dano',
  proximoIdItem: (() => number) | null = null,
  aleatorio: () => number = Math.random
): AbilityExecutionResult | { autoPassiva: false; cargaHab: number; maxCarga: number } | null {
  const lado = batalha[numJogador];
  const inst = lado?.ativa;
  if (!inst || inst.hp <= 0 || batalha.vencedor) return null;

  const tipo = inst.carta.habTipo || 'ativa';
  let ganho = 0;
  if (motivo === 'turno') ganho = 1;
  else if (motivo === 'ataque' && tipo === 'ofensiva') ganho = 1;
  else if (motivo === 'dano' && tipo === 'defensiva') ganho = 1;

  if (ganho === 0) return null;

  const maxCarga = getMaxCharge(inst.carta);
  inst.cargaHab = Math.min(maxCarga, (inst.cargaHab || 0) + ganho);

  if (tipo === 'passiva' && inst.cargaHab >= maxCarga) {
    const efeito = executeAbilityEffect(batalha, numJogador, proximoIdItem, aleatorio);
    if (efeito && efeito.disparou) {
      return { ...efeito, autoPassiva: true };
    }
  }
  return { autoPassiva: false, cargaHab: inst.cargaHab, maxCarga };
}

export function useAbility(
  batalha: BattleState,
  numJogador: BattlePlayerNum,
  proximoIdItem: () => number,
  aleatorio: () => number = Math.random
): ({ ok: true } & AbilityExecutionResult) | { ok: false; erro: string } {
  const checagem = checkMandatoryTurn(batalha, numJogador);
  if (!checagem.ok) return checagem;

  const lado = batalha[numJogador];
  if (!lado.ativa) return { ok: false, erro: 'Coloque um especialista ativo primeiro!' };

  const tipo = lado.ativa.carta.habTipo || 'ativa';
  if (tipo === 'passiva') {
    return {
      ok: false,
      erro: 'Habilidades passivas disparam automaticamente ao completar a carga.',
    };
  }

  const maxCarga = getMaxCharge(lado.ativa.carta);
  if ((lado.ativa.cargaHab || 0) < maxCarga) {
    return {
      ok: false,
      erro: `Habilidade ainda carregando (${lado.ativa.cargaHab || 0}/${maxCarga}).`,
    };
  }

  const res = executeAbilityEffect(batalha, numJogador, proximoIdItem, aleatorio);
  if (!res || !res.disparou) {
    return { ok: false, erro: res?.erro || 'Não foi possível usar a habilidade agora.' };
  }

  batalha.acoes += 1;
  return { ok: true, ...res };
}

export function passTurn(
  batalha: BattleState,
  proximoIdItem: (() => number) | null = null,
  aleatorio: () => number = Math.random
):
  | {
      ok: true;
      turno: BattlePlayerNum;
      rodada: number;
      passiva: AbilityExecutionResult | null;
    }
  | { ok: false; erro: string } {
  if (batalha.vencedor) return { ok: false, erro: 'A partida já terminou.' };
  const proximo: BattlePlayerNum = batalha.turno === 1 ? 2 : 1;
  batalha.turno = proximo;
  if (proximo === 1) batalha.rodada += 1;
  const carga = advanceAbilityCharge(batalha, proximo, 'turno', proximoIdItem, aleatorio);
  const passiva = carga && 'disparou' in carga && carga.autoPassiva ? carga : null;
  return {
    ok: true,
    turno: proximo,
    rodada: batalha.rodada,
    passiva,
  };
}

export function executeAttack(
  batalha: BattleState,
  numAtacante: BattlePlayerNum,
  numAtaque: 1 | 2,
  proximoIdItem: (() => number) | null = null,
  aleatorio: () => number = Math.random
):
  | {
      ok: true;
      dano: number;
      danoBruto: number;
      absorvido: number;
      nomeGolpe: string;
      numAlvo: BattlePlayerNum;
      abate: boolean;
      vencedor: BattlePlayerNum | null;
      passivaProximo: AbilityExecutionResult | null;
    }
  | { ok: false; erro: string } {
  const checagem = checkMandatoryTurn(batalha, numAtacante);
  if (!checagem.ok) return checagem;

  const atacante = batalha[numAtacante];
  const numAlvo: BattlePlayerNum = numAtacante === 1 ? 2 : 1;
  const alvo = batalha[numAlvo];

  if (!atacante.ativa) return { ok: false, erro: 'Coloque um especialista ativo primeiro!' };
  if (!alvo.ativa) return { ok: false, erro: 'O oponente não tem especialista ativo!' };

  const stats = resolveCardBattleStats(atacante.ativa.carta);
  const primeiro = numAtaque === 1;
  const danoBruto = primeiro ? atacante.ativa.atk1 : atacante.ativa.atk2;
  const custo = primeiro ? stats.custo1 : stats.custo2;
  const nomeGolpe = primeiro ? stats.nomeAtk1 : stats.nomeAtk2;

  if (danoBruto <= 0 || custo.length === 0) {
    return { ok: false, erro: 'Esta carta não possui segundo ataque.' };
  }
  if (!canPayCost(atacante.itens, custo)) {
    return { ok: false, erro: 'Essências ativas insuficientes para este golpe!' };
  }

  atacante.itens = spendEssences(atacante.itens, custo);
  const { danoReal, absorvido } = applyDamageWithShield(alvo.ativa, danoBruto);
  batalha.acoes += 1;

  // Carga ofensiva extra para quem atacou
  advanceAbilityCharge(batalha, numAtacante, 'ataque', proximoIdItem, aleatorio);

  const resultado = checkVictory(batalha, numAtacante);
  let passivaProximo: AbilityExecutionResult | null = null;

  if (resultado !== numAtacante) {
    if (resultado === null && danoBruto > 0) {
      advanceAbilityCharge(batalha, numAlvo, 'dano', proximoIdItem, aleatorio);
    }
    batalha.turno = numAlvo;
    if (numAlvo === 1) batalha.rodada += 1;
    const carga = advanceAbilityCharge(batalha, numAlvo, 'turno', proximoIdItem, aleatorio);
    if (carga && 'disparou' in carga && carga.autoPassiva) {
      passivaProximo = carga;
    }
  }

  return {
    ok: true,
    dano: danoReal,
    danoBruto,
    absorvido,
    nomeGolpe,
    numAlvo,
    abate: resultado === 'abate' || resultado === numAtacante,
    vencedor: resultado === numAtacante ? numAtacante : passivaProximo?.vencedor ?? null,
    passivaProximo,
  };
}

export function executeSupport(
  batalha: BattleState,
  numJogador: BattlePlayerNum,
  idItemAlvo: number,
  proximoIdItem: () => number,
  aleatorio: () => number = Math.random
):
  | {
      ok: true;
      suporte: ArkSupportDef;
      mensagem: string;
      numOponente: BattlePlayerNum;
      flutuanteProprio: BattleFloatingText | null;
      flutuanteOponente: BattleFloatingText | null;
      abate: boolean;
      vencedor: BattlePlayerNum | null;
    }
  | { ok: false; erro: string } {
  const checagem = checkMandatoryTurn(batalha, numJogador);
  if (!checagem.ok) return checagem;

  const proprio = batalha[numJogador];
  const numOponente: BattlePlayerNum = numJogador === 1 ? 2 : 1;
  const oponente = batalha[numOponente];

  const item = proprio.itens.find((i) => i.idItem === idItemAlvo && i.categoria === 'suporte');
  if (!item) return { ok: false, erro: 'Carta de suporte não encontrada.' };

  const supId = item.tipo as ArkSupportId;
  const suporte = ARK_SUPPORTS[supId];
  if (!suporte) return { ok: false, erro: 'Suporte inválido.' };

  if (supId !== 'ruth' && !proprio.ativa) {
    return { ok: false, erro: 'Coloque um especialista ativo para usar este suporte!' };
  }
  if (['leo', 'hugo', 'monah', 'clara', 'araldo'].includes(supId) && !oponente.ativa) {
    return { ok: false, erro: 'O oponente precisa ter um especialista ativo!' };
  }

  proprio.itens = proprio.itens.filter((i) => i.idItem !== idItemAlvo);
  batalha.acoes += 1;

  let mensagem = `${suporte.nome} ativado!`;
  let flutuanteProprio: BattleFloatingText | null = null;
  let flutuanteOponente: BattleFloatingText | null = null;
  let abate = false;
  let vencedor: BattlePlayerNum | null = null;

  switch (supId) {
    case 'leo':
      if (oponente.ativa && proprio.ativa) {
        if (oponente.ativa.hp <= 30) {
          mensagem = 'LEO É INDIGNO DE MORTE! (HP inimigo ≤ 30)';
        } else {
          oponente.ativa.hp -= 30;
          proprio.ativa.hp += 30;
          flutuanteProprio = { texto: '+30', cura: true };
          flutuanteOponente = { texto: '-30', cura: false };
          advanceAbilityCharge(batalha, numOponente, 'dano', proximoIdItem, aleatorio);
          mensagem = 'Leonardo roubou 30 HP!';
        }
      }
      break;

    case 'MEDO':
      if (proprio.ativa) {
        let descartar = 4;
        let removidos = 0;
        proprio.itens = proprio.itens.filter((i) => {
          if (i.zona === 'mao' && descartar > 0) {
            descartar -= 1;
            removidos += 1;
            return false;
          }
          return true;
        });
        proprio.ativa.hp += 40;
        flutuanteProprio = { texto: '+40', cura: true };
        mensagem = `MEDO: +40 HP (${removidos} descartados da mão)!`;
      }
      break;

    case 'ruth':
      proprio.itens.push(...drawBattleItems(proprio.perfil.essenciasDeck, 4, proximoIdItem, aleatorio));
      mensagem = 'Ruth: +4 ITENS comprados!';
      break;

    case 'hugo':
      if (proprio.ativa && oponente.ativa) {
        const myStats = resolveCardBattleStats(proprio.ativa.carta);
        proprio.ativa.atk1 = oponente.ativa.atk1;
        proprio.ativa.atk2 = myStats.custo2.length > 0 ? oponente.ativa.atk2 : 0;
        mensagem = `Hugo copiou os ataques de ${oponente.ativa.carta.name}!`;
      }
      break;

    case 'monah':
      if (proprio.ativa && oponente.ativa) {
        const cura = Math.floor(oponente.ativa.hp * 0.3);
        proprio.ativa.hp += cura;
        flutuanteProprio = { texto: `+${cura}`, cura: true };
        mensagem = `Monah: +${cura} HP!`;
      }
      break;

    case 'hannya':
      if (proprio.ativa) {
        const myStats = resolveCardBattleStats(proprio.ativa.carta);
        proprio.ativa.atk1 += 30;
        if (myStats.custo2.length > 0) {
          proprio.ativa.atk2 += 30;
        }
        flutuanteProprio = { texto: '+30 ATK', cura: true };
        mensagem = 'Hannya: +30 ATK!';
      }
      break;

    case 'araldo':
      if (oponente.ativa) {
        oponente.ativa.hp = Math.max(1, Math.floor(oponente.ativa.hp / 2));
        oponente.ativa.atk1 = Math.floor(oponente.ativa.atk1 / 2);
        oponente.ativa.atk2 = Math.floor(oponente.ativa.atk2 / 2);
        flutuanteOponente = { texto: '÷2', cura: false };
        mensagem = 'Araldo dividiu HP e ATK inimigos por 2!';
      }
      break;

    case 'clara':
      if (proprio.ativa && oponente.ativa) {
        const danoBruto = proprio.ativa.atk1 + proprio.ativa.atk2;
        const { danoReal, absorvido } = applyDamageWithShield(oponente.ativa, danoBruto);
        flutuanteOponente = {
          texto: absorvido > 0 ? `-${danoReal} (${absorvido} esc)` : `-${danoReal}`,
          cura: false,
        };
        const res = checkVictory(batalha, numJogador);
        if (res === numJogador) {
          abate = true;
          vencedor = numJogador;
          mensagem = `Clara causou ${danoReal} de dano e venceu o duelo!`;
        } else if (res === 'abate') {
          abate = true;
          mensagem = `Clara abateu o especialista (-${danoReal} HP)!`;
        } else {
          advanceAbilityCharge(batalha, numOponente, 'dano', proximoIdItem, aleatorio);
          mensagem =
            absorvido > 0
              ? `Clara: -${danoReal} HP (${absorvido} absorvido pelo escudo)!`
              : `Clara: -${danoReal} HP direto!`;
        }
      }
      break;
  }

  return {
    ok: true,
    suporte,
    mensagem,
    numOponente,
    flutuanteProprio,
    flutuanteOponente,
    abate,
    vencedor,
  };
}
