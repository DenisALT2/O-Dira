import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { sanitizeAssetUrl } from '../../services/storageService';
import {
  FileText,
  Gamepad2,
  Image as ImageIcon,
  Music2,
  Paperclip,
  Send,
  Swords,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { auth } from '../../services/firebaseClient';
import {
  acceptGameInvite,
  cancelGameInvite,
  deleteChatMessage,
  sendChatAttachment,
  sendChatText,
  sendGameInvite,
  subscribeGameInvites,
  subscribeGlobalMessages,
  subscribeLocalQuimeInvites,
  syncChatUserProfile,
  type GlobalChatMessage,
  type GlobalGameInvite,
  type LocalQuimeChatInvite,
} from '../../services/chatService';
import type {
  ArtModuleId,
  CasualGameId,
  GalleryMediaItem,
  LibraryBook,
  MusicTrack,
  VaultNote,
} from '../../core/types/vault';
import { GoogleSignInButton } from '../../shared/components/GoogleSignInButton';
import { AccessibleTooltip } from '../../shared/ui';
import { P2pFileTransferBar } from '../../shared/components/P2pCoopWidgets';

const CASUAL_GAMES_FOR_CHAT: Array<{ id: CasualGameId; label: string; desc: string }> = [
  { id: 'arkanyamon', label: 'Arkanyamon', desc: 'Duelo de cartas e essências' },
  { id: 'fogo_agua', label: 'SharkLava e BoyGirl', desc: 'Templo cooperativo de 5 fases' },
  { id: 'vizinho', label: 'Três Batidinhas Na Porta', desc: 'Detecte doppelgängers na portaria' },
  { id: 'pocket_monsters', label: 'Poké Sabor', desc: 'Rotas, grama alta, captura e ginásio' },
  { id: 'xadrez', label: 'Xadrez', desc: 'Partida estratégica clássica' },
  { id: 'snake', label: 'Lúcia, A Cobra', desc: 'Desafio de pontuação 60 FPS' },
  { id: 'dino', label: 'Jurassir: Projeto Verão', desc: 'Corrida com skins desbloqueáveis' },
  { id: 'velha', label: 'Asilo', desc: 'Clássico & Modo Infinito' },
  { id: 'memoria', label: 'Alzheimer', desc: 'Encontre os pares no menor tempo' },
  { id: 'fnaf1', label: 'PHP Extreme', desc: 'Ultimate Custom Night (12 animatrônicos) + Crie sua Pizzaria' },
  { id: 'campo_minado', label: 'Menção Honrosa', desc: 'Quebra-cabeça clássico de minas' },
  { id: 'fnf', label: 'Five Night Fucking Slá', desc: 'Desafio de ritmo 60 FPS' },
  { id: 'soul_battle', label: 'Conto de Baixo', desc: 'Combate em turnos + bullet-hell' },
];

interface GlobalChatViewProps {
  onRequestGoogleSignIn: () => void;
  onJoinGameInvite: (gameId: CasualGameId, invite: GlobalGameInvite) => void;
  shareableGalleryItems: GalleryMediaItem[];
  shareableNotes: VaultNote[];
  shareableBooks: LibraryBook[];
  shareableTracks: MusicTrack[];
  onNotify: (msg: string) => void;
}

function formatMessageTime(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(ts.toDate());
  } catch {
    return '';
  }
}

async function scaleImageFileToDataUrl(file: File): Promise<string | undefined> {
  if (!file.type.startsWith('image/')) return undefined;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 640;
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(undefined);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const jpg = canvas.toDataURL('image/jpeg', 0.72);
        resolve(jpg.length <= 175000 ? jpg : undefined);
      };
      img.onerror = () => resolve(undefined);
      img.src = String(reader.result || '');
    };
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(file);
  });
}

export function GlobalChatView({
  onRequestGoogleSignIn,
  onJoinGameInvite,
  shareableGalleryItems,
  shareableNotes,
  shareableBooks,
  shareableTracks,
  onNotify,
}: GlobalChatViewProps) {
  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  const [messages, setMessages] = useState<GlobalChatMessage[]>([]);
  const [invites, setInvites] = useState<GlobalGameInvite[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteNote, setInviteNote] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [localQuimeInvites, setLocalQuimeInvites] = useState<LocalQuimeChatInvite[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const localFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => subscribeLocalQuimeInvites(setLocalQuimeInvites), []);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        void syncChatUserProfile(nextUser).catch(() => undefined);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!user) {
      setMessages([]);
      setInvites([]);
      return;
    }
    setChatError(null);
    const unsubMsgs = subscribeGlobalMessages(
      (list) => {
        setMessages(list);
      },
      (err) => {
        setChatError(err.message);
      }
    );
    const unsubInvites = subscribeGameInvites(
      (list) => {
        setInvites(list);
      },
      (err) => {
        setChatError(err.message);
      }
    );
    return () => {
      unsubMsgs();
      unsubInvites();
    };
  }, [user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const inviteById = useMemo(
    () => new Map(invites.map((inv) => [inv.id, inv])),
    [invites]
  );

  const openInvites = useMemo(
    () => invites.filter((inv) => inv.status === 'open').slice(0, 4),
    [invites]
  );

  const handleSendText = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !draft.trim() || sending) return;
    const text = draft.trim();
    setDraft('');
    setSending(true);
    try {
      await sendChatText(user, text);
    } catch {
      onNotify('Não foi possível enviar a mensagem.');
    } finally {
      setSending(false);
    }
  };

  const handleShareWorkspaceAsset = async (payload: {
    name: string;
    module: ArtModuleId | 'arquivo';
    summary: string;
    dataUrl?: string;
  }) => {
    if (!user) return;
    setShareOpen(false);
    setSending(true);
    try {
      await sendChatAttachment(user, {
        attachmentName: payload.name,
        attachmentModule: payload.module,
        attachmentSummary: payload.summary,
        attachmentDataUrl: payload.dataUrl,
      });
      onNotify(`"${payload.name}" compartilhado no chat.`);
    } catch {
      onNotify('Falha ao compartilhar arquivo.');
    } finally {
      setSending(false);
    }
  };

  const handleSharePcFile = async (file: File) => {
    if (!user) return;
    setShareOpen(false);
    setSending(true);
    try {
      const scaledImg = await scaleImageFileToDataUrl(file);
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      await sendChatAttachment(user, {
        attachmentName: file.name,
        attachmentModule: 'arquivo',
        attachmentSummary: `Arquivo local · ${sizeKb} KB`,
        attachmentDataUrl: scaledImg,
      });
      onNotify(`Arquivo "${file.name}" compartilhado.`);
    } catch {
      onNotify('Não foi possível compartilhar o arquivo.');
    } finally {
      setSending(false);
    }
  };

  const handleCreateInvite = async (gameId: CasualGameId, gameLabel: string) => {
    if (!user) return;
    setInviteOpen(false);
    setSending(true);
    try {
      await sendGameInvite(user, gameId, gameLabel, inviteNote.trim() || undefined);
      setInviteNote('');
      onNotify(`Convite para ${gameLabel} enviado!`);
    } catch {
      onNotify('Erro ao enviar convite de jogo.');
    } finally {
      setSending(false);
    }
  };

  const handleAcceptInvite = async (invite: GlobalGameInvite) => {
    if (!user) return;
    try {
      if (invite.hostId !== user.uid && invite.status === 'open') {
        await acceptGameInvite(invite.id, user);
      }
      onJoinGameInvite(invite.gameId, invite);
    } catch {
      onNotify('Não foi possível entrar na partida.');
    }
  };

  const handleCancelInvite = async (inviteId: string) => {
    try {
      await cancelGameInvite(inviteId);
    } catch {
      onNotify('Não foi possível cancelar o convite.');
    }
  };

  const renderLocalQuimeCards = () =>
    localQuimeInvites.length > 0 ? (
      <div className="space-y-2 w-full">
        {localQuimeInvites.map((inv) => (
          <div
            key={inv.id}
            className="rounded-xl border border-pink-500/40 bg-pink-500/10 p-3 flex flex-wrap items-center justify-between gap-2 text-left"
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--cg-ink)] truncate">
                {inv.hostName} te convidou para explorar Quimê!
              </div>
              <div className="text-[11px] text-emerald-300 font-medium">
                Online • {inv.playerCount}/4 jogadores · Sala {inv.roomCode}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onJoinGameInvite('pocket_monsters', {
                  id: inv.id,
                  roomId: 'global',
                  gameId: 'pocket_monsters',
                  gameLabel: 'Mundo Quimê',
                  hostId: inv.hostName,
                  hostName: inv.hostName,
                  guestId: '',
                  guestName: '',
                  status: 'open',
                  quimeRoomCode: inv.roomCode,
                  quimePlayerCount: inv.playerCount,
                })
              }
              className="px-3 py-1.5 rounded-lg bg-[#EC4899] hover:brightness-110 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Entrar na Sala
            </button>
          </div>
        ))}
      </div>
    ) : null;

  if (!user) {
    return (
      <div className="h-full flex items-center justify-center p-4 bg-transparent">
        <div className="max-w-md w-full rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-5 text-center space-y-3.5">
          <div className="w-10 h-10 rounded-xl bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] mx-auto flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <h2 className="font-editorial text-lg font-semibold text-[var(--cg-ink)]">
            Chat Global
          </h2>
          {renderLocalQuimeCards()}
          <div className="flex justify-center">
            <AccessibleTooltip
              content="Entre com sua conta Google para conversar em tempo real, compartilhar obras e convidar amigos."
              side="bottom"
            >
              <div>
                <GoogleSignInButton
                  onClick={onRequestGoogleSignIn}
                  label="Entrar com Google"
                />
              </div>
            </AccessibleTooltip>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-transparent overflow-hidden">
      <P2pFileTransferBar displayName={user.displayName || user.email || 'Usuário'} />
      {localQuimeInvites.length > 0 && (
        <div className="px-4 pt-2 shrink-0">{renderLocalQuimeCards()}</div>
      )}
      {/* Barra superior do chat */}
      <div className="shrink-0 px-4 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-[var(--cg-accent-text)] shrink-0" />
          <h2 className="text-sm font-semibold text-[var(--cg-ink)] truncate">
            Chat Global
          </h2>
          <span className="text-[11px] text-[var(--cg-ink-muted)] truncate hidden sm:inline">
            · {user.displayName || user.email}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <AccessibleTooltip content="Compartilhar arquivo ou obra do seu espaço no chat" side="bottom">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors whitespace-nowrap"
            >
              <Paperclip className="w-3.5 h-3.5" />
              <span>Compartilhar</span>
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Enviar convite para uma partida nos jogos casuais" side="bottom">
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-[var(--accent-contrast)] hover:bg-[var(--cg-accent-hover)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Convidar</span>
            </button>
          </AccessibleTooltip>
        </div>
      </div>

      {/* Convites abertos no topo */}
      {openInvites.length > 0 && (
        <div className="shrink-0 px-4 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)] flex items-center gap-2 overflow-x-auto">
          {openInvites.map((inv) => (
            <div
              key={inv.id}
              className="shrink-0 flex items-center gap-2 px-2.5 py-1 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-xs"
            >
              <Swords className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
              <span className="font-medium text-[var(--cg-ink)] whitespace-nowrap">
                {inv.hostName} · {inv.gameLabel}
              </span>
              <button
                type="button"
                onClick={() => void handleAcceptInvite(inv)}
                className="px-2 py-0.5 rounded-md bg-[var(--cg-accent)] text-[var(--accent-contrast)] text-[11px] font-medium hover:bg-[var(--cg-accent-hover)] whitespace-nowrap cursor-pointer"
              >
                {inv.hostId === user.uid ? 'Abrir' : 'Jogar'}
              </button>
              {inv.hostId === user.uid && (
                <AccessibleTooltip content="Cancelar convite" side="bottom">
                  <button
                    type="button"
                    aria-label="Cancelar convite"
                    onClick={() => void handleCancelInvite(inv.id)}
                    className="text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </AccessibleTooltip>
              )}
            </div>
          ))}
        </div>
      )}

      {chatError && (
        <div className="mx-5 mt-3 px-3.5 py-2 rounded-xl bg-[#3A181B] border border-[#6B272D] text-xs text-[#FECACA]">
          Não foi possível sincronizar todas as mensagens agora. Verifique sua conexão.
        </div>
      )}

      {/* Feed de mensagens */}
      <div className="flex-1 overflow-y-auto px-4 md:px-5 pt-4 pb-24 space-y-3 odira-scroll">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center text-xs text-[var(--cg-ink-muted)]">
            Nenhuma mensagem ainda. Comece uma conversa, compartilhe uma arte ou convide alguém para jogar.
          </div>
        ) : (
          messages.map((msg) => {
            const mine = msg.senderId === user.uid;
            const invite = msg.inviteId ? inviteById.get(msg.inviteId) : undefined;
            return (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${mine ? 'justify-end' : 'justify-start'}`}
              >
                {!mine && (
                  <div className="w-8 h-8 rounded-full bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] overflow-hidden shrink-0 flex items-center justify-center text-xs font-semibold text-[var(--cg-ink)]">
                    {msg.senderPhoto ? (
                      <img
                        src={msg.senderPhoto}
                        alt={msg.senderName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      msg.senderName.slice(0, 1).toUpperCase()
                    )}
                  </div>
                )}

                <div
                  className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 border space-y-2 ${
                    mine
                      ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/40 text-[var(--cg-ink)]'
                      : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[11px] font-semibold text-[var(--cg-ink)]">
                      {mine ? 'Você' : msg.senderName}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-[var(--cg-ink-muted)] tabular-nums">
                        {formatMessageTime(msg.createdAt)}
                      </span>
                      {mine && (
                        <button
                          type="button"
                          onClick={() => void deleteChatMessage(msg.id)}
                          title="Apagar mensagem"
                          aria-label="Apagar mensagem"
                          className="text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {msg.text && (
                    <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                      {msg.text}
                    </p>
                  )}

                  {msg.kind === 'file' && (() => {
                    const safeAttachmentUrl = sanitizeAssetUrl(msg.attachmentDataUrl);
                    return (
                    <div className="rounded-xl bg-[var(--cg-bg)]/80 border border-[var(--cg-border)] p-2.5 space-y-2">
                      {safeAttachmentUrl && (
                        <img
                          src={safeAttachmentUrl}
                          alt={msg.attachmentName || 'Anexo'}
                          className="max-h-56 rounded-lg object-contain mx-auto"
                        />
                      )}
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-medium truncate">
                            {msg.attachmentName || 'Arquivo'}
                          </div>
                          {msg.attachmentSummary && (
                            <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                              {msg.attachmentSummary}
                            </div>
                          )}
                        </div>
                        {safeAttachmentUrl && (
                          <a
                            href={safeAttachmentUrl}
                            download={msg.attachmentName || 'arquivo.jpg'}
                            className="px-2 py-1 rounded-md border border-[var(--cg-border)] text-[11px] hover:border-[var(--cg-accent)] whitespace-nowrap"
                          >
                            Baixar
                          </a>
                        )}
                      </div>
                    </div>
                    );
                  })()}

                  {msg.kind === 'game_invite' && msg.inviteGameId && (
                    <div className="rounded-xl bg-[var(--cg-bg)]/80 border border-[var(--cg-border)] p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Gamepad2 className="w-4 h-4 text-[#A78BFA] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">
                            {invite?.gameLabel ||
                              CASUAL_GAMES_FOR_CHAT.find((g) => g.id === msg.inviteGameId)?.label ||
                              msg.inviteGameId}
                          </div>
                          <div className="text-[11px] text-[var(--cg-ink-muted)]">
                            {invite?.status === 'accepted'
                              ? `Aceito por ${invite.guestName || 'jogador'}`
                              : invite?.status === 'cancelled'
                              ? 'Convite cancelado'
                              : 'Aguardando oponente'}
                          </div>
                        </div>
                      </div>

                      {(!invite || invite.status !== 'cancelled') && (
                        <button
                          type="button"
                          onClick={() =>
                            invite
                              ? void handleAcceptInvite(invite)
                              : onJoinGameInvite(msg.inviteGameId!, {
                                  id: msg.inviteId || msg.id,
                                  roomId: 'global',
                                  gameId: msg.inviteGameId!,
                                  gameLabel: msg.inviteGameId!,
                                  hostId: msg.senderId,
                                  hostName: msg.senderName,
                                  quimeRoomCode: msg.quimeRoomCode,
                                  quimePlayerCount: msg.quimePlayerCount,
                                  guestId: user.uid,
                                  guestName: user.displayName || 'Jogador',
                                  status: 'open',
                                })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] text-white text-xs font-medium hover:bg-[var(--cg-accent-hover)] whitespace-nowrap"
                        >
                          {invite?.hostId === user.uid ? 'Abrir mesa' : 'Aceitar e jogar'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Campo de envio com margem segura para o Mini-Player Global */}
      <form
        onSubmit={(e) => void handleSendText(e)}
        className="shrink-0 px-4 md:px-5 pt-3 pb-3 md:pb-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center gap-2 md:pr-[24rem]"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={2000}
          placeholder="Escreva uma mensagem para seus amigos..."
          aria-label="Mensagem no Chat Global"
          className="flex-1 min-w-0 min-h-[40px] md:min-h-[36px] px-3.5 py-2 text-xs rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/75 focus:outline-none focus-visible:border-[var(--accent-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/35 transition-colors"
        />
        <button
          type="submit"
          disabled={!draft.trim() || sending}
          aria-label="Enviar mensagem"
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] md:min-h-[36px] px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:brightness-110 active:scale-[0.97] disabled:opacity-45 whitespace-nowrap transition-all cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Enviar</span>
        </button>
      </form>

      {/* Modal Compartilhar Arquivo */}
      {shareOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/55"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShareOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-5 space-y-4 shadow-2xl max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--cg-ink)]">
                Compartilhar arquivo ou criação
              </h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="p-1 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => localFileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs font-medium text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
            >
              <Upload className="w-4 h-4" />
              <span>Enviar arquivo do computador</span>
            </button>
            <input
              ref={localFileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleSharePcFile(file);
                e.target.value = '';
              }}
            />

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {shareableGalleryItems.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[var(--cg-ink-muted)]">
                    Galeria Visual
                  </div>
                  {shareableGalleryItems.slice(0, 8).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        void handleShareWorkspaceAsset({
                          name: item.name,
                          module: 'visual',
                          summary: item.description || item.mimeType || 'Imagem da Galeria',
                          dataUrl: item.thumbDataUrl,
                        })
                      }
                      className="w-full flex items-center gap-2.5 p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] text-left text-xs"
                    >
                      <ImageIcon className="w-4 h-4 text-[#60A5FA] shrink-0" />
                      <span className="truncate flex-1">{item.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {(shareableNotes.length > 0 || shareableBooks.length > 0) && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[var(--cg-ink-muted)]">
                    Literário (Documentos e Livros)
                  </div>
                  {shareableNotes.slice(0, 6).map((note) => (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() =>
                        void handleShareWorkspaceAsset({
                          name: note.title,
                          module: 'literario',
                          summary: note.summary || `${note.blocks.length} blocos de texto`,
                        })
                      }
                      className="w-full flex items-center gap-2.5 p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] text-left text-xs"
                    >
                      <FileText className="w-4 h-4 text-[#F59E0B] shrink-0" />
                      <span className="truncate flex-1">{note.title}</span>
                    </button>
                  ))}
                  {shareableBooks.slice(0, 4).map((book) => (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() =>
                        void handleShareWorkspaceAsset({
                          name: book.title,
                          module: 'literario',
                          summary: `Livro · ${book.author || 'Biblioteca'} (${book.format.toUpperCase()})`,
                        })
                      }
                      className="w-full flex items-center gap-2.5 p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] text-left text-xs"
                    >
                      <FileText className="w-4 h-4 text-[#F59E0B] shrink-0" />
                      <span className="truncate flex-1">{book.title}</span>
                    </button>
                  ))}
                </div>
              )}

              {shareableTracks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[var(--cg-ink-muted)]">Músico</div>
                  {shareableTracks.slice(0, 6).map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() =>
                        void handleShareWorkspaceAsset({
                          name: tr.title,
                          module: 'musico',
                          summary: `${tr.artist} · ${Math.round(tr.duration)}s`,
                        })
                      }
                      className="w-full flex items-center gap-2.5 p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] text-left text-xs"
                    >
                      <Music2 className="w-4 h-4 text-[#34D399] shrink-0" />
                      <span className="truncate flex-1">{tr.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Convidar para Jogo */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/55"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setInviteOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--cg-ink)]">
                Convidar para jogar
              </h3>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="p-1 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              value={inviteNote}
              onChange={(e) => setInviteNote(e.target.value)}
              maxLength={120}
              placeholder="Mensagem opcional do convite (ex: Bora uma partida agora?)"
              className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
            />

            <div className="grid sm:grid-cols-2 gap-2">
              {CASUAL_GAMES_FOR_CHAT.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => void handleCreateInvite(g.id, g.label)}
                  className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] text-left space-y-0.5 transition-colors"
                >
                  <div className="text-xs font-semibold text-[var(--cg-ink)]">{g.label}</div>
                  <div className="text-[11px] text-[var(--cg-ink-muted)]">{g.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
