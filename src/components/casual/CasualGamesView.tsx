import {
  Bomb,
  Box,
  Camera,
  Compass,
  Crown,
  Flame,
  FlaskConical,
  Gamepad2,
  Grid3X3,
  MessageCircle,
  ScanEye,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import type {
  ArkanyamonWorkspaceData,
  CasualGameId,
  CasualWorkspaceData,
} from '../../types/vault';
import { resolveUnlockedDinoSkins } from '../../utils/casualGamesLogic';
import { ArkanyamonView } from '../arkanyamon/ArkanyamonView';
import { FnafGame } from './FnafGame';
import { MinesweeperGame } from './MinesweeperGame';
import { MinecraftGame } from './MinecraftGame';
import { FireWaterGame } from './FireWaterGame';
import { RagdollPlaygroundGame } from './RagdollPlaygroundGame';
import { NotMyNeighborGame } from './NotMyNeighborGame';
import { PocketRoutesGame } from './PocketRoutesGame';
import { ChessGamePanel, MemoryGamePanel, TicTacToePanel } from './ClassicBoardGames';
import { DinoRunPanel, SnakeGamePanel, TowerDefensePanel } from './ArcadeStrategyGames';

interface CasualGamesViewProps {
  data: CasualWorkspaceData;
  arkanyamonData: ArkanyamonWorkspaceData;
  activeGame: CasualGameId;
  onSelectGame: (game: CasualGameId) => void;
  onUpdateCasual: (updater: (prev: CasualWorkspaceData) => CasualWorkspaceData) => void;
  onUpdateArkanyamon: (updater: (prev: ArkanyamonWorkspaceData) => ArkanyamonWorkspaceData) => void;
  onInviteFriend?: (game: CasualGameId) => void;
  onNotify: (msg: string) => void;
  onRequestGoogleSignIn?: () => void;
  onMajorChange?: () => void;
}

const GAME_LIST: Array<{ id: CasualGameId; label: string; icon: typeof Gamepad2 }> = [
  { id: 'arkanyamon', label: 'Arkanyamon', icon: Sparkles },
  { id: 'minecraft', label: 'Minecraft 3D', icon: Box },
  { id: 'fogo_agua', label: 'Fogo & Água', icon: Flame },
  { id: 'playground', label: 'Sandbox Ragdoll', icon: FlaskConical },
  { id: 'vizinho', label: 'Portaria D.D.D.', icon: ScanEye },
  { id: 'pocket_monsters', label: 'Pocket Routes', icon: Compass },
  { id: 'xadrez', label: 'Xadrez', icon: Crown },
  { id: 'snake', label: 'Snake Game', icon: Gamepad2 },
  { id: 'dino', label: 'Dino Run', icon: Zap },
  { id: 'velha', label: 'Jogo da Velha', icon: Grid3X3 },
  { id: 'memoria', label: 'Jogo da Memória', icon: Trophy },
  { id: 'tower_defense', label: 'Tower Defense', icon: Shield },
  { id: 'fnaf1', label: 'FNAF', icon: Camera },
  { id: 'campo_minado', label: 'Campo Minado', icon: Bomb },
];

export function CasualGamesView({
  data,
  arkanyamonData,
  activeGame,
  onSelectGame,
  onUpdateCasual,
  onUpdateArkanyamon,
  onInviteFriend,
  onNotify,
  onRequestGoogleSignIn,
  onMajorChange,
}: CasualGamesViewProps) {
  const activeGameMeta = GAME_LIST.find((g) => g.id === activeGame) || GAME_LIST[0];

  return (
    <div className="flex flex-col h-full bg-[var(--cg-bg)]">
      {/* Unified Single Header Bar */}
      <div
        data-custom-id="cas:header"
        data-custom-label="Cabeçalho Casual"
        className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="hidden lg:flex items-center gap-2 text-xs font-semibold text-[var(--cg-ink)]">
            {activeGameMeta && <activeGameMeta.icon className="w-3.5 h-3.5 text-[#F59E0B]" />}
            <span>{activeGameMeta?.label}</span>
          </div>
          <div className="flex lg:hidden items-center gap-1 overflow-x-auto">
            {GAME_LIST.map(({ id, label, icon: Icon }) => {
              const active = activeGame === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectGame(id)}
                  aria-label={label}
                  title={label}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="cg-legend">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {onInviteFriend && (
          <button
            type="button"
            onClick={() => onInviteFriend(activeGame)}
            title="Convidar amigo no Chat"
            aria-label="Convidar amigo no Chat"
            data-custom-id="cas:invite"
            data-custom-label="Convidar"
            data-custom-icon="message-circle"
            className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[#38BDF8] hover:border-[var(--cg-accent)] shrink-0 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Active Game Area */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {activeGame === 'arkanyamon' && (
          <ArkanyamonView
            data={arkanyamonData}
            onUpdateData={onUpdateArkanyamon}
            onInviteFriend={onInviteFriend ? () => onInviteFriend('arkanyamon') : undefined}
            onNotify={onNotify}
            onRequestGoogleSignIn={onRequestGoogleSignIn}
            onMajorChange={onMajorChange}
          />
        )}
        {activeGame === 'minecraft' && (
          <MinecraftGame
            bestBlocksPlaced={data.highScores.minecraftBlocksPlaced || 0}
            onRecordBlocksPlaced={(count) =>
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: {
                  ...prev.highScores,
                  minecraftBlocksPlaced: Math.max(prev.highScores.minecraftBlocksPlaced || 0, count),
                },
              }))
            }
          />
        )}
        {activeGame === 'fogo_agua' && (
          <FireWaterGame
            levelsCleared={data.highScores.fireWaterLevelsCleared || 0}
            onRecordLevelCleared={(cleared) => {
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: {
                  ...prev.highScores,
                  fireWaterLevelsCleared: Math.max(
                    prev.highScores.fireWaterLevelsCleared || 0,
                    cleared
                  ),
                },
              }));
              onNotify(`Fase ${cleared} do Templo Fogo & Água concluída!`);
            }}
          />
        )}
        {activeGame === 'playground' && (
          <RagdollPlaygroundGame
            bestInteractions={data.highScores.playgroundInteractions || 0}
            onRecordInteractions={(count) =>
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: {
                  ...prev.highScores,
                  playgroundInteractions: Math.max(prev.highScores.playgroundInteractions || 0, count),
                },
              }))
            }
          />
        )}
        {activeGame === 'vizinho' && (
          <NotMyNeighborGame
            shiftsCleared={data.highScores.neighborShiftsCleared || 0}
            onShiftCleared={(shiftNum) => {
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: {
                  ...prev.highScores,
                  neighborShiftsCleared: Math.max(prev.highScores.neighborShiftsCleared || 0, shiftNum),
                },
              }));
              onNotify(`Turno ${shiftNum} da Portaria D.D.D. concluído!`);
            }}
          />
        )}
        {activeGame === 'pocket_monsters' && (
          <PocketRoutesGame
            bestDexCaught={data.highScores.pocketDexCaught || 0}
            onRecordDexCaught={(caughtCount) =>
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: {
                  ...prev.highScores,
                  pocketDexCaught: Math.max(prev.highScores.pocketDexCaught || 0, caughtCount),
                },
              }))
            }
          />
        )}
        {activeGame === 'xadrez' && (
          <ChessGamePanel
            wins={data.highScores.chessWins}
            onWin={() =>
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: { ...prev.highScores, chessWins: prev.highScores.chessWins + 1 },
              }))
            }
          />
        )}
        {activeGame === 'snake' && (
          <SnakeGamePanel
            bestScore={data.highScores.snake}
            onSaveBest={(s) => {
              if (s > data.highScores.snake) {
                onUpdateCasual((prev) => ({
                  ...prev,
                  highScores: { ...prev.highScores, snake: s },
                }));
              }
            }}
          />
        )}
        {activeGame === 'dino' && (
          <DinoRunPanel
            bestScore={data.highScores.dino}
            unlockedSkins={data.unlockedDinoSkins}
            selectedSkinId={data.selectedDinoSkin}
            onSelectSkin={(skinId) =>
              onUpdateCasual((prev) => ({ ...prev, selectedDinoSkin: skinId }))
            }
            onRecordScore={(s) => {
              const best = Math.max(data.highScores.dino, s);
              const unlocked = Array.from(
                new Set([...data.unlockedDinoSkins, ...resolveUnlockedDinoSkins(best)])
              );
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: { ...prev.highScores, dino: best },
                unlockedDinoSkins: unlocked,
              }));
            }}
          />
        )}
        {activeGame === 'velha' && (
          <TicTacToePanel
            wins={data.highScores.tttWins}
            onWin={() =>
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: { ...prev.highScores, tttWins: prev.highScores.tttWins + 1 },
              }))
            }
          />
        )}
        {activeGame === 'memoria' && (
          <MemoryGamePanel
            bestMoves={data.highScores.memoryBestMoves}
            onComplete={(moves) =>
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: {
                  ...prev.highScores,
                  memoryBestMoves:
                    prev.highScores.memoryBestMoves === 0
                      ? moves
                      : Math.min(prev.highScores.memoryBestMoves, moves),
                },
              }))
            }
          />
        )}
        {activeGame === 'tower_defense' && (
          <TowerDefensePanel
            bestWave={data.highScores.towerDefenseBestWave}
            onBestWave={(w) => {
              if (w > data.highScores.towerDefenseBestWave) {
                onUpdateCasual((prev) => ({
                  ...prev,
                  highScores: { ...prev.highScores, towerDefenseBestWave: w },
                }));
              }
            }}
          />
        )}
        {activeGame === 'fnaf1' && (
          <FnafGame
            nightsCleared={data.highScores.fnafNightsCleared || 0}
            bestCustomTotal={data.highScores.fnafBestCustomTotal || 0}
            onShiftVictory={(nightNum, aiTotal) => {
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: {
                  ...prev.highScores,
                  fnafNightsCleared: Math.max(prev.highScores.fnafNightsCleared || 0, nightNum),
                  fnafBestCustomTotal: Math.max(prev.highScores.fnafBestCustomTotal || 0, aiTotal),
                },
              }));
              onNotify(`Você sobreviveu até as 6:00 AM na Noite ${nightNum}!`);
            }}
          />
        )}
        {activeGame === 'campo_minado' && (
          <MinesweeperGame
            records={{
              iniciante: data.highScores.minesweeperIniciante ?? null,
              intermediario: data.highScores.minesweeperIntermediario ?? null,
              experiente: data.highScores.minesweeperExperiente ?? null,
            }}
            onNewRecord={(presetKey, seconds) => {
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: {
                  ...prev.highScores,
                  minesweeperIniciante:
                    presetKey === 'iniciante' ? seconds : prev.highScores.minesweeperIniciante ?? null,
                  minesweeperIntermediario:
                    presetKey === 'intermediario'
                      ? seconds
                      : prev.highScores.minesweeperIntermediario ?? null,
                  minesweeperExperiente:
                    presetKey === 'experiente' ? seconds : prev.highScores.minesweeperExperiente ?? null,
                },
              }));
              onNotify(`Novo recorde no Campo Minado (${presetKey}): ${seconds}s!`);
            }}
          />
        )}
      </div>
    </div>
  );
}
