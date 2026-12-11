import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, guardFirestoreWrite, isFirestoreCircuitOpen } from './firebaseClient';

export type P2pRoomKind = 'game' | 'rpg';

export interface P2pPeerInfo {
  peerId: string;
  name: string;
  role: 'host' | 'guest';
  connected: boolean;
}

export type P2pPacket =
  | { type: 'peer_hello'; peerId: string; name: string }
  | { type: 'game_input'; gameId: string; payload: Record<string, unknown> }
  | { type: 'rpg_state_sync'; payload: Record<string, unknown> }
  | { type: 'rpg_token_move'; mapId: string; tokenId: string; x: number; y: number }
  | { type: 'rpg_roll'; payload: Record<string, unknown> }
  | { type: 'rpg_ping'; x: number; y: number; color: string; sender: string }
  | { type: 'rpg_handout'; handoutId: string; title: string; content: string; imageUrl?: string }
  | { type: 'rpg_audio_cue'; action: 'play' | 'pause' | 'sfx'; label: string; url?: string };

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function makePeerId(): string {
  return `peer_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Gerenciador de Sala WebRTC P2P (Star Topology: 1 Host/Mestre <-> N Peers).
 * Usa Firestore exclusivamente para sinalização inicial (offer/answer/ICE)
 * e transfere todo o estado em tempo real via RTCDataChannel (com fallback
 * local via BroadcastChannel para testes entre abas).
 */
export class P2pSessionRoom {
  public readonly roomId: string;
  public readonly kind: P2pRoomKind;
  public readonly isHost: boolean;
  public readonly peerId: string;
  public readonly displayName: string;

  private peers = new Map<string, RTCPeerConnection>();
  private channels = new Map<string, RTCDataChannel>();
  private peerNames = new Map<string, string>();
  private unsubs: Unsubscribe[] = [];
  private bc: BroadcastChannel | null = null;
  private packetListeners = new Set<(packet: P2pPacket, fromPeerId: string) => void>();
  private peerListeners = new Set<(peers: P2pPeerInfo[]) => void>();
  private closed = false;

  constructor(opts: {
    roomId: string;
    kind: P2pRoomKind;
    isHost: boolean;
    displayName: string;
  }) {
    this.roomId = opts.roomId;
    this.kind = opts.kind;
    this.isHost = opts.isHost;
    this.displayName = opts.displayName || 'Participante';
    this.peerId = makePeerId();
  }

  public onPacket(cb: (packet: P2pPacket, fromPeerId: string) => void): () => void {
    this.packetListeners.add(cb);
    return () => this.packetListeners.delete(cb);
  }

  public onPeersChange(cb: (peers: P2pPeerInfo[]) => void): () => void {
    this.peerListeners.add(cb);
    cb(this.getPeers());
    return () => this.peerListeners.delete(cb);
  }

  public getPeers(): P2pPeerInfo[] {
    const out: P2pPeerInfo[] = [];
    this.channels.forEach((ch, id) => {
      out.push({
        peerId: id,
        name: this.peerNames.get(id) || 'Jogador',
        role: this.isHost ? 'guest' : 'host',
        connected: ch.readyState === 'open',
      });
    });
    return out;
  }

  private emitPeers(): void {
    const list = this.getPeers();
    this.peerListeners.forEach((fn) => fn(list));
  }

  private handleIncomingRaw(raw: string, fromPeerId: string): void {
    try {
      const packet = JSON.parse(raw) as P2pPacket;
      if (packet.type === 'peer_hello') {
        this.peerNames.set(fromPeerId, packet.name);
        this.emitPeers();
      }
      this.packetListeners.forEach((fn) => fn(packet, fromPeerId));
    } catch {
      // ignore malformed packets
    }
  }

  public async start(): Promise<void> {
    // Local BroadcastChannel for zero-latency same-browser testing / offline fallback
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.bc = new BroadcastChannel(`odira_p2p_${this.roomId}`);
        this.bc.onmessage = (ev) => {
          const data = ev.data as { from?: string; raw?: string } | null;
          if (!data || data.from === this.peerId || !data.raw) return;
          this.handleIncomingRaw(data.raw, data.from || 'local');
        };
      } catch {
        this.bc = null;
      }
    }

    if (isFirestoreCircuitOpen()) return;

    const signalsCol = collection(db, 'p2pRooms', this.roomId, 'signals');

    if (this.isHost) {
      // Host listens for guest join offers
      const unsub = onSnapshot(signalsCol, (snap) => {
        if (this.closed) return;
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added' && change.type !== 'modified') return;
          const data = change.doc.data() as {
            peerId?: string;
            name?: string;
            offer?: RTCSessionDescriptionInit;
          };
          const guestId = data.peerId || change.doc.id;
          if (!guestId || guestId === this.peerId || !data.offer) return;
          if (this.peers.has(guestId)) return;
          if (data.name) this.peerNames.set(guestId, data.name);
          void this.acceptGuestOffer(guestId, data.offer);
        });
      });
      this.unsubs.push(unsub);
    } else {
      // Guest creates offer and listens for host answer
      await this.connectAsGuest();
    }
  }

  private async acceptGuestOffer(
    guestId: string,
    offer: RTCSessionDescriptionInit
  ): Promise<void> {
    if (typeof RTCPeerConnection === 'undefined') return;
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.peers.set(guestId, pc);

    pc.ondatachannel = (ev) => {
      this.wireDataChannel(guestId, ev.channel);
    };

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      // Wait briefly for ICE gathering
      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === 'complete') return resolve();
        const timer = window.setTimeout(resolve, 1200);
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === 'complete') {
            window.clearTimeout(timer);
            resolve();
          }
        };
      });

      const localDesc = pc.localDescription;
      if (localDesc && !isFirestoreCircuitOpen()) {
        await guardFirestoreWrite(async () => {
          await setDoc(
            doc(db, 'p2pRooms', this.roomId, 'signals', guestId),
            {
              answer: { type: localDesc.type, sdp: localDesc.sdp },
              hostId: this.peerId,
              hostName: this.displayName,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          return true;
        });
      }
    } catch {
      this.peers.delete(guestId);
    }
  }

  private async connectAsGuest(): Promise<void> {
    if (typeof RTCPeerConnection === 'undefined') return;
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.peers.set('host', pc);

    const dc = pc.createDataChannel('odira-sync');
    this.wireDataChannel('host', dc);

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === 'complete') return resolve();
        const timer = window.setTimeout(resolve, 1200);
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === 'complete') {
            window.clearTimeout(timer);
            resolve();
          }
        };
      });

      const localDesc = pc.localDescription;
      if (!localDesc || isFirestoreCircuitOpen()) return;

      const mySignalRef = doc(db, 'p2pRooms', this.roomId, 'signals', this.peerId);
      await guardFirestoreWrite(async () => {
        await setDoc(mySignalRef, {
          peerId: this.peerId,
          name: this.displayName,
          kind: this.kind,
          offer: { type: localDesc.type, sdp: localDesc.sdp },
          createdAt: serverTimestamp(),
        });
        return true;
      });

      const unsub = onSnapshot(mySignalRef, (snap) => {
        if (this.closed || !snap.exists()) return;
        const data = snap.data() as {
          answer?: RTCSessionDescriptionInit;
          hostName?: string;
        };
        if (data.hostName) this.peerNames.set('host', data.hostName);
        if (data.answer && !pc.currentRemoteDescription) {
          void pc.setRemoteDescription(new RTCSessionDescription(data.answer)).catch(() => undefined);
        }
      });
      this.unsubs.push(unsub);
    } catch {
      // ignore
    }
  }

  private wireDataChannel(remoteId: string, dc: RTCDataChannel): void {
    this.channels.set(remoteId, dc);
    dc.onopen = () => {
      this.emitPeers();
      this.send({ type: 'peer_hello', peerId: this.peerId, name: this.displayName });
    };
    dc.onclose = () => {
      this.channels.delete(remoteId);
      this.emitPeers();
    };
    dc.onmessage = (ev) => {
      if (typeof ev.data === 'string') {
        this.handleIncomingRaw(ev.data, remoteId);
      }
    };
  }

  public send(packet: P2pPacket): void {
    const raw = JSON.stringify(packet);
    this.channels.forEach((ch) => {
      if (ch.readyState === 'open') {
        try {
          ch.send(raw);
        } catch {
          // ignore
        }
      }
    });
    if (this.bc) {
      try {
        this.bc.postMessage({ from: this.peerId, raw });
      } catch {
        // ignore
      }
    }
  }

  public close(): void {
    this.closed = true;
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    this.channels.forEach((c) => {
      try {
        c.close();
      } catch {
        // ignore
      }
    });
    this.channels.clear();
    this.peers.forEach((p) => {
      try {
        p.close();
      } catch {
        // ignore
      }
    });
    this.peers.clear();
    if (this.bc) {
      try {
        this.bc.close();
      } catch {
        // ignore
      }
      this.bc = null;
    }
  }
}

export function createP2pRoomCode(prefix: 'rpg' | 'game' = 'rpg'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}
