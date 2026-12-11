import { useEffect, useMemo, useRef, useState } from 'react';
import { CollaborativeCursorsOverlay } from '../../components/P2pCoopWidgets';
import {
  BookOpen,
  Crown,
  Map as MapIcon,
  Plus,
  Radio,
  Shield,
  Users,
  X,
} from 'lucide-react';
import type {
  RpgCampaign,
  RpgHandout,
  RpgMap,
  RpgMapPing,
  RpgRole,
  RpgWorkspaceData,
} from '../../types/rpg';
import type {
  CharacterAvatar,
  MusicWorkspaceData,
  VaultDatabase,
  VaultNote,
  WorldBibleEntry,
} from '../../types/vault';
import { createDefaultRpgCampaign, createDefaultRpgMap } from './rpgPresets';
import { RpgSystemsView } from './RpgSystemsView';
import { RpgTabletopVtt } from './RpgTabletopVtt';
import { RpgSheetDrawer } from './RpgSheetDrawer';
import { RpgCombatSidebar } from './RpgCombatSidebar';
import { CrossSpaceAssetModal, type CrossSpaceAssetPick } from '../../components/CrossSpaceAssetModal';
import { rollDiceFormula } from '../../utils/diceRoller';
import { generateId } from '../../utils/vaultLogic';
import { playUiSound } from '../../services/uiSoundService';
import {
  createP2pRoomCode,
  P2pSessionRoom,
  type P2pPeerInfo,
} from '../../services/p2pSessionService';

export interface RpgHubViewProps {
  vault: VaultDatabase;
  activeUniverseId: string;
  data: RpgWorkspaceData;
  literaryCharacters: VaultNote[];
  avatars: CharacterAvatar[];
  bibleEntries: WorldBibleEntry[];
  musicData: MusicWorkspaceData;
  userName?: string;
  onUpdateData: (updater: (prev: RpgWorkspaceData) => RpgWorkspaceData) => void;
  onShareRoomToChat?: (roomCode: string, campaignName: string) => void;
  onNotify: (msg: string) => void;
}

export function RpgHubView({
  vault,
  activeUniverseId,
  data,
  literaryCharacters,
  avatars,
  bibleEntries,
  musicData,
  userName = 'Mestre',
  onUpdateData,
  onShareRoomToChat,
  onNotify,
}: RpgHubViewProps) {
  const [subTab, setSubTab] = useState<'mesa' | 'fichas' | 'sistemas'>('mesa');
  const [pings, setPings] = useState<RpgMapPing[]>([]);
  const [projectedHandout, setProjectedHandout] = useState<RpgHandout | null>(null);
  const [assetPickerTarget, setAssetPickerTarget] = useState<
    null | { kind: 'map' } | { kind: 'token'; tokenId: string }
  >(null);

  // WebRTC P2P Multiplayer Room
  const roomRef = useRef<P2pSessionRoom | null>(null);
  const [syncedView, setSyncedView] = useState<{
    mapId: string;
    panX: number;
    panY: number;
    zoom: number;
    ts: number;
  } | null>(null);
  const [roomCode, setRoomCode] = useState<string>('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [peers, setPeers] = useState<P2pPeerInfo[]>([]);

  const activeCampaign = useMemo<RpgCampaign | null>(
    () => data.campaigns.find((c) => c.id === data.activeCampaignId) || data.campaigns[0] || null,
    [data]
  );

  const activeSystem = useMemo(
    () =>
      data.systems.find((s) => s.id === activeCampaign?.systemId) || data.systems[0],
    [data.systems, activeCampaign]
  );

  const activeMap = useMemo<RpgMap | null>(() => {
    if (!activeCampaign) return null;
    return (
      activeCampaign.maps.find((m) => m.id === activeCampaign.activeMapId) ||
      activeCampaign.maps[0] ||
      null
    );
  }, [activeCampaign]);

  const updateCampaign = (updater: (c: RpgCampaign) => RpgCampaign) => {
    if (!activeCampaign) return;
    onUpdateData((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) =>
        c.id === activeCampaign.id
          ? { ...updater(c), updatedAt: new Date().toISOString() }
          : c
      ),
    }));
  };

  useEffect(() => {
    return () => {
      roomRef.current?.close();
    };
  }, []);

  const connectP2pRoom = async (code: string, isHost: boolean) => {
    roomRef.current?.close();
    const room = new P2pSessionRoom({
      roomId: code,
      kind: 'rpg',
      isHost,
      displayName: userName,
    });
    room.onPeersChange(setPeers);
    room.onPacket((pkt) => {
      if (pkt.type === 'rpg_ping') {
        setPings((prev) => [
          ...prev.slice(-10),
          {
            id: generateId('ping'),
            x: pkt.x,
            y: pkt.y,
            color: pkt.color,
            sender: pkt.sender,
            createdAt: Date.now(),
          },
        ]);
      } else if (pkt.type === 'rpg_token_move') {
        updateCampaign((c) => ({
          ...c,
          maps: c.maps.map((m) =>
            m.id === pkt.mapId
              ? {
                  ...m,
                  tokens: m.tokens.map((t) =>
                    t.id === pkt.tokenId ? { ...t, x: pkt.x, y: pkt.y } : t
                  ),
                }
              : m
          ),
        }));
      } else if (pkt.type === 'rpg_handout') {
        setProjectedHandout({
          id: pkt.handoutId,
          title: pkt.title,
          kind: 'clue',
          content: pkt.content,
          imageUrl: pkt.imageUrl,
          sharedWithPlayers: true,
          createdAt: new Date().toISOString(),
        });
      } else if (pkt.type === 'rpg_view_sync') {
        updateCampaign((c) => ({ ...c, activeMapId: pkt.mapId }));
        setSyncedView({
          mapId: pkt.mapId,
          panX: pkt.panX,
          panY: pkt.panY,
          zoom: pkt.zoom,
          ts: Date.now(),
        });
        onNotify(`Câmera sincronizada pelo Mestre (${pkt.sender})`);
      }
    });
    await room.start();
    roomRef.current = room;
    setRoomCode(code);
    playUiSound('success');
    onNotify(isHost ? `Sala P2P ${code} criada!` : `Conectado à sala ${code}!`);
  };

  const handleRollFormula = (
    label: string,
    formula: string,
    vars: Record<string, number> = {}
  ) => {
    const res = rollDiceFormula(formula, vars);
    playUiSound(res.isCrit ? 'crit' : res.isFumble ? 'fumble' : 'dice');
    const msg = {
      id: generateId('msg'),
      sender: label,
      role: data.role,
      kind: 'roll' as const,
      text: `${res.formula} = ${res.total}`,
      roll: res,
      createdAt: new Date().toISOString(),
    };
    updateCampaign((c) => ({ ...c, chatLog: [...c.chatLog.slice(-60), msg] }));
    roomRef.current?.send({ type: 'rpg_roll', payload: msg as unknown as Record<string, unknown> });
  };

  const handleAssetPicked = (asset: CrossSpaceAssetPick) => {
    if (!assetPickerTarget || !activeMap) return;
    if (assetPickerTarget.kind === 'map' && asset.imageUrl) {
      updateCampaign((c) => ({
        ...c,
        maps: c.maps.map((m) => (m.id === activeMap.id ? { ...m, imageUrl: asset.imageUrl } : m)),
      }));
      onNotify(`Mapa "${asset.title}" aplicado!`);
    } else if (assetPickerTarget.kind === 'token' && asset.imageUrl) {
      updateCampaign((c) => ({
        ...c,
        maps: c.maps.map((m) =>
          m.id === activeMap.id
            ? {
                ...m,
                tokens: m.tokens.map((t) =>
                  t.id === assetPickerTarget.tokenId ? { ...t, imageUrl: asset.imageUrl } : t
                ),
              }
            : m
        ),
      }));
      onNotify(`Avatar "${asset.title}" aplicado ao token!`);
    }
    setAssetPickerTarget(null);
  };

  const rpgRootRef = useRef<HTMLDivElement | null>(null);

  return (
    <div ref={rpgRootRef} className="h-full w-full flex flex-col overflow-hidden relative">
      <CollaborativeCursorsOverlay
        boardId={`rpg_${activeUniverseId}`}
        displayName={userName || 'Mestre/Jogador'}
        containerRef={rpgRootRef}
      />
      {/* Top RPG Campaign & Role Bar */}
      <header className="h-12 shrink-0 px-3 border-b border-[var(--cg-border)] bg-[var(--cg-surface)]/95 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-2">
          <select
            aria-label="Campanha ativa"
            value={activeCampaign?.id || ''}
            onChange={(e) =>
              onUpdateData((prev) => ({ ...prev, activeCampaignId: e.target.value }))
            }
            className="px-2.5 py-1 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs font-bold text-[var(--cg-ink)]"
          >
            {data.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              const name = window.prompt('Nome da nova campanha:');
              if (!name?.trim() || !activeSystem) return;
              const camp = createDefaultRpgCampaign(activeSystem, name.trim());
              onUpdateData((prev) => ({
                ...prev,
                activeCampaignId: camp.id,
                campaigns: [camp, ...prev.campaigns],
              }));
            }}
            aria-label="Nova campanha"
            className="p-1.5 rounded-lg border border-[var(--cg-border)] hover:bg-white/[0.06] text-[var(--cg-ink-muted)]"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          {/* Sub-navigation */}
          <div className="inline-flex rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] p-0.5 text-xs">
            {(
              [
                { id: 'mesa', label: 'Mesa VTT', icon: MapIcon },
                { id: 'fichas', label: 'Fichas', icon: Users },
                { id: 'sistemas', label: 'RPGpedia', icon: BookOpen },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playUiSound('click');
                    setSubTab(t.id);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition ${
                    subTab === t.id
                      ? 'bg-[var(--cg-accent)] text-black font-bold'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: GM/Player Role + P2P Room */}
        <div className="flex items-center gap-2 text-xs">
          {/* Role toggle */}
          <div className="inline-flex rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] p-0.5">
            {(['gm', 'player'] as RpgRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  playUiSound('toggle');
                  onUpdateData((prev) => ({ ...prev, role: r }));
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold transition ${
                  data.role === r
                    ? r === 'gm'
                      ? 'bg-rose-500/25 text-rose-200'
                      : 'bg-sky-500/25 text-sky-200'
                    : 'text-[var(--cg-ink-muted)]'
                }`}
              >
                {r === 'gm' ? <Crown className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
                <span>{r === 'gm' ? 'Mestre' : 'Jogador'}</span>
              </button>
            ))}
          </div>

          {/* P2P Multiplayer */}
          {roomCode ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 text-[11px] font-mono">
              <Radio className="w-3 h-3 animate-pulse" />
              <span>{roomCode}</span>
              <span className="opacity-75">({peers.length}p)</span>
              {onShareRoomToChat && activeCampaign && (
                <button
                  type="button"
                  onClick={() => onShareRoomToChat(roomCode, activeCampaign.name)}
                  className="ml-1 px-1.5 py-0.5 rounded bg-emerald-500/30 hover:bg-emerald-500/40 text-[10px] font-sans font-semibold"
                >
                  Enviar no Chat
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void connectP2pRoom(createP2pRoomCode('rpg'), true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-semibold text-[11px]"
              >
                <Radio className="w-3 h-3" /> Abrir Sala P2P
              </button>
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && joinCodeInput.trim()) {
                    void connectP2pRoom(joinCodeInput.trim(), false);
                  }
                }}
                placeholder="Código..."
                className="w-20 px-2 py-1 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px] font-mono text-[var(--cg-ink)]"
              />
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {subTab === 'mesa' && activeCampaign && activeMap && (
          <>
            <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
              {/* Multi-map selector strip */}
              <div className="h-8 shrink-0 px-3 border-b border-[var(--cg-border)] bg-[var(--cg-bg)]/80 flex items-center gap-1.5 overflow-x-auto text-[11px]">
                {activeCampaign.maps.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateCampaign((c) => ({ ...c, activeMapId: m.id }))}
                    className={`px-2 py-0.5 rounded-md transition ${
                      m.id === activeMap.id
                        ? 'bg-white/[0.12] text-[var(--cg-ink)] font-semibold'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    {m.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const nm = createDefaultRpgMap(`Mapa ${activeCampaign.maps.length + 1}`);
                    updateCampaign((c) => ({
                      ...c,
                      activeMapId: nm.id,
                      maps: [...c.maps, nm],
                    }));
                  }}
                  className="px-2 py-0.5 rounded-md text-[var(--cg-accent)] hover:bg-white/[0.06]"
                >
                  + Mapa
                </button>
              </div>

              <div className="flex-1 min-h-0">
                <RpgTabletopVtt
                  map={activeMap}
                  role={data.role}
                  pings={pings}
                  syncedView={syncedView}
                  onSyncView={(panX, panY, zoom) => {
                    roomRef.current?.send({
                      type: 'rpg_view_sync',
                      mapId: activeMap.id,
                      panX,
                      panY,
                      zoom,
                      sender: userName,
                    });
                    playUiSound('ping');
                    onNotify('Visão sincronizada com os jogadores conectados!');
                  }}
                  onUpdateMap={(updater) =>
                    updateCampaign((c) => ({
                      ...c,
                      maps: c.maps.map((m) => (m.id === activeMap.id ? updater(m) : m)),
                    }))
                  }
                  onTokenMoved={(tokenId, x, y) => {
                    roomRef.current?.send({
                      type: 'rpg_token_move',
                      mapId: activeMap.id,
                      tokenId,
                      x,
                      y,
                    });
                  }}
                  onEmitPing={(x, y) => {
                    const p: RpgMapPing = {
                      id: generateId('ping'),
                      x,
                      y,
                      color: '#F43F5E',
                      sender: userName,
                      createdAt: Date.now(),
                    };
                    setPings((prev) => [...prev.slice(-10), p]);
                    roomRef.current?.send({
                      type: 'rpg_ping',
                      x,
                      y,
                      color: p.color,
                      sender: p.sender,
                    });
                  }}
                  onPickMapImage={() => setAssetPickerTarget({ kind: 'map' })}
                  onPickTokenImage={(tokenId) => setAssetPickerTarget({ kind: 'token', tokenId })}
                />
              </div>
            </div>

            <RpgCombatSidebar
              role={data.role}
              chatLog={activeCampaign.chatLog}
              initiative={activeCampaign.initiative}
              activeTurnIndex={activeCampaign.activeTurnIndex}
              roundNumber={activeCampaign.roundNumber}
              handouts={activeCampaign.handouts}
              mapTokens={activeMap.tokens}
              tracks={musicData.tracks || []}
              sfxItems={musicData.sfxItems || []}
              onRoll={(label, formula) => handleRollFormula(label, formula)}
              onUpdateRollMessage={(msgId, updatedDice, newTotal, newBreakdown) =>
                updateCampaign((c) => ({
                  ...c,
                  chatLog: c.chatLog.map((m) =>
                    m.id === msgId && m.roll
                      ? {
                          ...m,
                          text: `${m.roll.formula} = ${newTotal}`,
                          roll: {
                            ...m.roll,
                            dice: updatedDice,
                            total: newTotal,
                            breakdown: newBreakdown,
                          },
                        }
                      : m
                  ),
                }))
              }
              onSendChat={(text) =>
                updateCampaign((c) => ({
                  ...c,
                  chatLog: [
                    ...c.chatLog.slice(-60),
                    {
                      id: generateId('msg'),
                      sender: userName,
                      role: data.role,
                      kind: 'chat',
                      text,
                      createdAt: new Date().toISOString(),
                    },
                  ],
                }))
              }
              onUpdateInitiative={(items, activeIdx, round) =>
                updateCampaign((c) => ({
                  ...c,
                  initiative: items,
                  activeTurnIndex: activeIdx,
                  roundNumber: round,
                }))
              }
              onCreateHandout={(ho) =>
                updateCampaign((c) => ({ ...c, handouts: [ho, ...c.handouts] }))
              }
              onProjectHandout={(ho) => {
                setProjectedHandout(ho);
                roomRef.current?.send({
                  type: 'rpg_handout',
                  handoutId: ho.id,
                  title: ho.title,
                  content: ho.content,
                  imageUrl: ho.imageUrl,
                });
              }}
              onTriggerAudioCue={(label, url) => {
                playUiSound('click');
                roomRef.current?.send({
                  type: 'rpg_audio_cue',
                  action: 'play',
                  label,
                  url,
                });
                onNotify(`Áudio disparado na mesa: ${label}`);
              }}
              onNotify={onNotify}
            />
          </>
        )}

        {subTab === 'fichas' && activeCampaign && activeSystem && (
          <RpgSheetDrawer
            system={activeSystem}
            sheets={activeCampaign.sheets}
            literaryCharacters={literaryCharacters}
            avatars={avatars}
            onUpdateSheets={(updater) =>
              updateCampaign((c) => ({ ...c, sheets: updater(c.sheets) }))
            }
            onRollFormula={handleRollFormula}
            onNotify={onNotify}
          />
        )}

        {subTab === 'sistemas' && activeSystem && (
          <RpgSystemsView
            systems={data.systems}
            activeSystemId={activeSystem.id}
            bibleEntries={bibleEntries}
            onSelectSystem={(sysId) =>
              updateCampaign((c) => ({ ...c, systemId: sysId }))
            }
            onUpdateSystems={(updater) =>
              onUpdateData((prev) => ({ ...prev, systems: updater(prev.systems) }))
            }
            onNotify={onNotify}
          />
        )}
      </div>

      {/* Projected Handout Modal */}
      {projectedHandout && (
        <div
          className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setProjectedHandout(null)}
        >
          <div
            className="max-w-lg w-full rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--cg-ink)]">{projectedHandout.title}</h3>
              <button
                type="button"
                onClick={() => setProjectedHandout(null)}
                aria-label="Fechar handout"
                className="p-1 rounded-lg hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {projectedHandout.imageUrl && (
              <img
                src={projectedHandout.imageUrl}
                alt={projectedHandout.title}
                className="w-full max-h-64 object-contain rounded-xl border border-[var(--cg-border)]"
              />
            )}
            <p className="text-sm text-[var(--cg-ink)] whitespace-pre-wrap leading-relaxed">
              {projectedHandout.content}
            </p>
          </div>
        </div>
      )}

      {/* Cross-Space Asset Picker */}
      <CrossSpaceAssetModal
        open={Boolean(assetPickerTarget)}
        onClose={() => setAssetPickerTarget(null)}
        vault={vault}
        activeUniverseId={activeUniverseId}
        defaultCategory="visual"
        allowedCategories={['visual']}
        title={
          assetPickerTarget?.kind === 'map'
            ? 'Selecionar Mapa do Cofre'
            : 'Selecionar Avatar / Imagem para Token'
        }
        onSelect={handleAssetPicked}
      />
    </div>
  );
}

export default RpgHubView;
