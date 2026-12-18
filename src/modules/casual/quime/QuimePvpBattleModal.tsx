import { useEffect, useMemo, useState } from 'react';
import { Swords, X } from 'lucide-react';
import { KANTO_151, TYPE_COLORS } from '../../../core/data/kanto151';
import type { QuimePocketMonsterSave } from '../../../core/types/vault';
import { calcPokeredDamage } from '../../../shared/utils/pokeredEngine';
import { KantoSpriteRenderer } from '../modes/games/KantoSpriteRenderer';
import { casualSfx } from '../../../shared/utils/casualAudio';

export interface QuimePvpBattleProps {
  myPeerId: string;
  myName: string;
  myParty: QuimePocketMonsterSave[];
  opponentPeerId: string;
  opponentName: string;
  opponentParty: QuimePocketMonsterSave[];
  incomingMove: { turn: number; moveIndex: number } | null;
  onSendMove: (turn: number, moveIndex: number) => void;
  onFinish: (won: boolean) => void;
}

const SPECIES_MAP = new Map(KANTO_151.map((s) => [s.id, s]));

export function QuimePvpBattleModal({
  myPeerId,
  myName,
  myParty: initialMyParty,
  opponentPeerId,
  opponentName,
  opponentParty: initialOppParty,
  incomingMove,
  onSendMove,
  onFinish,
}: QuimePvpBattleProps) {
  const [myParty, setMyParty] = useState<QuimePocketMonsterSave[]>(() =>
    initialMyParty.map((m) => ({ ...m, movePps: [...m.movePps] }))
  );
  const [oppParty, setOppParty] = useState<QuimePocketMonsterSave[]>(() =>
    initialOppParty.map((m) => ({ ...m, movePps: [...m.movePps] }))
  );
  const [myIdx, setMyIdx] = useState(() => Math.max(0, initialMyParty.findIndex((m) => m.hp > 0)));
  const [oppIdx, setOppIdx] = useState(() => Math.max(0, initialOppParty.findIndex((m) => m.hp > 0)));
  const [turn, setTurn] = useState(1);
  const [myChosenMove, setMyChosenMove] = useState<number | null>(null);
  const [oppChosenMove, setOppChosenMove] = useState<number | null>(null);
  const [log, setLog] = useState(`Batalha PvP iniciada contra ${opponentName}! Escolha seu golpe.`);
  const [finished, setFinished] = useState<'none' | 'won' | 'lost'>('none');

  useEffect(() => {
    if (incomingMove && incomingMove.turn === turn) {
      setOppChosenMove(incomingMove.moveIndex);
    }
  }, [incomingMove, turn]);

  // Resolve turn deterministically once both players picked
  useEffect(() => {
    if (myChosenMove === null || oppChosenMove === null || finished !== 'none') return;

    const mMon = { ...myParty[myIdx] };
    const oMon = { ...oppParty[oppIdx] };
    const mSp = SPECIES_MAP.get(mMon.speciesId) ?? KANTO_151[0];
    const oSp = SPECIES_MAP.get(oMon.speciesId) ?? KANTO_151[0];

    const mMove = mSp.moves[myChosenMove] ?? mSp.moves[0];
    const oMove = oSp.moves[oppChosenMove] ?? oSp.moves[0];

    const iGoFirst = mMon.spd > oMon.spd || (mMon.spd === oMon.spd && myPeerId < opponentPeerId);
    const logs: string[] = [];

    const applyStrike = (
      atkMon: QuimePocketMonsterSave,
      defMon: QuimePocketMonsterSave,
      atkSp: typeof mSp,
      defSp: typeof oSp,
      move: typeof mMove
    ) => {
      if (atkMon.hp <= 0) return;
      const dmg = calcPokeredDamage(atkMon, defMon, move);
      const finalDmg = Math.max(4, dmg.damage || 6);
      defMon.hp = Math.max(0, defMon.hp - finalDmg);
      logs.push(`${atkMon.nickname} usou ${move.name} (-${finalDmg} HP)!`);
    };

    if (iGoFirst) {
      applyStrike(mMon, oMon, mSp, oSp, mMove);
      if (oMon.hp > 0) applyStrike(oMon, mMon, oSp, mSp, oMove);
    } else {
      applyStrike(oMon, mMon, oSp, mSp, oMove);
      if (mMon.hp > 0) applyStrike(mMon, oMon, mSp, oSp, mMove);
    }

    const nextMy = myParty.map((m, i) => (i === myIdx ? mMon : m));
    const nextOpp = oppParty.map((m, i) => (i === oppIdx ? oMon : m));
    setMyParty(nextMy);
    setOppParty(nextOpp);
    casualSfx.click();

    let nextMyIdx = myIdx;
    let nextOppIdx = oppIdx;
    if (oMon.hp <= 0) {
      const aliveOpp = nextOpp.findIndex((m) => m.hp > 0);
      if (aliveOpp === -1) {
        setLog(`${logs.join(' ')} Você venceu ${opponentName}!`);
        setFinished('won');
        casualSfx.victory();
        return;
      }
      nextOppIdx = aliveOpp;
      setOppIdx(aliveOpp);
    }
    if (mMon.hp <= 0) {
      const aliveMy = nextMy.findIndex((m) => m.hp > 0);
      if (aliveMy === -1) {
        setLog(`${logs.join(' ')} ${opponentName} venceu a batalha!`);
        setFinished('lost');
        casualSfx.defeat();
        return;
      }
      nextMyIdx = aliveMy;
      setMyIdx(aliveMy);
    }

    setLog(logs.join(' '));
    setMyChosenMove(null);
    setOppChosenMove(null);
    setTurn((t) => t + 1);
    void nextMyIdx;
    void nextOppIdx;
  }, [finished, myChosenMove, myIdx, myParty, myPeerId, oppChosenMove, oppIdx, oppParty, opponentName, opponentPeerId]);

  const myMon = myParty[myIdx];
  const oppMon = oppParty[oppIdx];
  const mySp = useMemo(() => SPECIES_MAP.get(myMon?.speciesId ?? '') ?? KANTO_151[0], [myMon]);
  const oppSp = useMemo(() => SPECIES_MAP.get(oppMon?.speciesId ?? '') ?? KANTO_151[0], [oppMon]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3">
      <div className="w-full max-w-xl rounded-2xl border border-pink-500/40 bg-slate-900 shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-slate-950">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Swords className="w-4 h-4 text-pink-400" />
            <span>Batalha PvP P2P · {myName} vs {opponentName}</span>
          </div>
          <button
            type="button"
            onClick={() => onFinish(finished === 'won')}
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Arena */}
          <div className="grid grid-cols-2 gap-4 items-center p-4 rounded-xl bg-slate-950 border border-white/10">
            <div className="flex flex-col items-center gap-1.5">
              <KantoSpriteRenderer species={mySp} size={72} shiny={myMon?.isShiny} />
              <div className="text-xs font-bold text-white">{myMon?.nickname} (Nv.{myMon?.level})</div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{ width: `${Math.max(0, Math.round(((myMon?.hp ?? 0) / Math.max(1, myMon?.maxHp ?? 1)) * 100))}%` }}
                />
              </div>
              <div className="text-[10px] font-mono text-slate-300">
                HP {myMon?.hp}/{myMon?.maxHp}
              </div>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <KantoSpriteRenderer species={oppSp} size={72} shiny={oppMon?.isShiny} />
              <div className="text-xs font-bold text-pink-200">{oppMon?.nickname} (Nv.{oppMon?.level})</div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-rose-400 transition-all"
                  style={{ width: `${Math.max(0, Math.round(((oppMon?.hp ?? 0) / Math.max(1, oppMon?.maxHp ?? 1)) * 100))}%` }}
                />
              </div>
              <div className="text-[10px] font-mono text-slate-300">
                HP {oppMon?.hp}/{oppMon?.maxHp}
              </div>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-slate-200">
            {log}
          </div>

          {finished !== 'none' ? (
            <button
              type="button"
              onClick={() => onFinish(finished === 'won')}
              className="w-full py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold cursor-pointer"
            >
              {finished === 'won' ? 'Coletar +250 Q$ e Voltar ao Mapa' : 'Voltar ao Mapa'}
            </button>
          ) : myChosenMove !== null ? (
            <div className="text-center text-xs text-amber-300 py-3 font-semibold">
              Aguardando jogada de {opponentName}...
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {mySp.moves.map((mv, idx) => (
                <button
                  key={mv.name}
                  type="button"
                  onClick={() => {
                    setMyChosenMove(idx);
                    onSendMove(turn, idx);
                  }}
                  className="p-2.5 rounded-xl border border-white/10 bg-slate-950 hover:border-pink-400 text-left cursor-pointer"
                >
                  <div className="text-xs font-bold text-white">{mv.name}</div>
                  <div className="flex items-center justify-between text-[10px] mt-0.5">
                    <span style={{ color: TYPE_COLORS[mv.type] }}>{mv.type}</span>
                    <span className="text-slate-400">Poder {mv.power || '—'}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
