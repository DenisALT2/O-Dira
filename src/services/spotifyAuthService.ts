// Spotify Premium OAuth 2.0 PKCE + Web Playback SDK ("O-DIRÃ Vitrola")
// Zero iframes, zero Client Secret, zero Firestore writes.

import type { MusicAlbum, MusicTrack } from '../types/vault';
import { generateId } from '../utils/vaultLogic';

export const SPOTIFY_CLIENT_ID_STORAGE_KEY = 'odira_spotify_client_id';
const SPOTIFY_TOKEN_STORAGE_KEY = 'odira_spotify_pkce_tokens';
const SPOTIFY_VERIFIER_STORAGE_KEY = 'odira_spotify_pkce_verifier';

export const SPOTIFY_PKCE_SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-library-read',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-modify-playback-state',
].join(' ');

export interface SpotifyTokenBundle {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // epoch ms
  clientId: string;
}

export interface SpotifySavedAlbumItem {
  id: string;
  uri: string;
  name: string;
  artist: string;
  coverUrl?: string;
  releaseYear: string;
  tracks: Array<{
    id: string;
    uri: string;
    name: string;
    artist: string;
    durationSec: number;
  }>;
}

export interface SpotifyPlaylistSummary {
  id: string;
  uri: string;
  name: string;
  owner: string;
  coverUrl?: string;
  trackCount: number;
}

export interface SpotifyPlaybackSnapshot {
  deviceId: string | null;
  ready: boolean;
  isPlaying: boolean;
  positionMs: number;
  durationMs: number;
  trackUri: string | null;
  trackName: string | null;
  artistName: string | null;
  error?: string;
}

interface SpotifySdkPlayer {
  connect: () => Promise<boolean>;
  disconnect: () => void;
  addListener: (event: string, cb: (payload: unknown) => void) => boolean;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  seek: (positionMs: number) => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  getCurrentState: () => Promise<SpotifySdkPlaybackState | null>;
}

interface SpotifySdkPlaybackState {
  paused: boolean;
  position: number;
  duration: number;
  track_window?: {
    current_track?: {
      uri?: string;
      name?: string;
      artists?: Array<{ name?: string }>;
    };
  };
}

interface SpotifyWindow extends Window {
  Spotify?: {
    Player: new (options: {
      name: string;
      getOAuthToken: (cb: (token: string) => void) => void;
      volume?: number;
    }) => SpotifySdkPlayer;
  };
  onSpotifyWebPlaybackSDKReady?: () => void;
}

export function hasEnvSpotifyClientId(): boolean {
  const envVal = (import.meta.env as Record<string, string | undefined>).VITE_SPOTIFY_CLIENT_ID;
  return Boolean(envVal && envVal.trim().length > 0);
}

export function getStoredSpotifyClientId(): string {
  const envVal = (import.meta.env as Record<string, string | undefined>).VITE_SPOTIFY_CLIENT_ID;
  if (envVal && envVal.trim().length > 0) {
    return envVal.trim();
  }
  try {
    const fromStorage = localStorage.getItem(SPOTIFY_CLIENT_ID_STORAGE_KEY)?.trim();
    if (fromStorage) return fromStorage;
  } catch {
    // ignore storage errors
  }
  return '';
}

export function saveSpotifyClientId(clientId: string): void {
  try {
    const clean = clientId.trim();
    if (clean) localStorage.setItem(SPOTIFY_CLIENT_ID_STORAGE_KEY, clean);
    else localStorage.removeItem(SPOTIFY_CLIENT_ID_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getStoredSpotifyTokens(): SpotifyTokenBundle | null {
  try {
    const raw = localStorage.getItem(SPOTIFY_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SpotifyTokenBundle>;
    if (!parsed.accessToken || !parsed.expiresAt || !parsed.clientId) return null;
    return parsed as SpotifyTokenBundle;
  } catch {
    return null;
  }
}

function persistTokens(bundle: SpotifyTokenBundle | null): void {
  try {
    if (!bundle) localStorage.removeItem(SPOTIFY_TOKEN_STORAGE_KEY);
    else localStorage.setItem(SPOTIFY_TOKEN_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // ignore
  }
}

export function disconnectSpotifySession(): void {
  persistTokens(null);
  try {
    sessionStorage.removeItem(SPOTIFY_VERIFIER_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function getRedirectUri(): string {
  return `${window.location.origin}/`;
}

function generateRandomVerifier(length = 64): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

async function sha256Base64Url(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function startSpotifyPkceLogin(clientIdInput?: string): Promise<void> {
  const clientId = (clientIdInput ?? getStoredSpotifyClientId()).trim();
  if (!clientId) {
    throw new Error('Informe o Spotify Client ID antes de conectar.');
  }
  saveSpotifyClientId(clientId);

  const verifier = generateRandomVerifier(64);
  const challenge = await sha256Base64Url(verifier);
  sessionStorage.setItem(SPOTIFY_VERIFIER_STORAGE_KEY, verifier);

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: getRedirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SPOTIFY_PKCE_SCOPES,
  });

  window.location.assign(`https://accounts.spotify.com/authorize?${params.toString()}`);
}

let callbackInFlight: Promise<SpotifyTokenBundle | null> | null = null;
const processedAuthCodes = new Set<string>();

export async function handleSpotifyCallbackIfPresent(): Promise<SpotifyTokenBundle | null> {
  if (callbackInFlight) return callbackInFlight;

  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  if (error) {
    url.searchParams.delete('error');
    window.history.replaceState({}, document.title, url.toString());
    throw new Error(`Autorização Spotify cancelada: ${error}`);
  }
  if (!code || processedAuthCodes.has(code)) return null;

  const verifier = sessionStorage.getItem(SPOTIFY_VERIFIER_STORAGE_KEY);
  const clientId = getStoredSpotifyClientId();
  if (!verifier || !clientId) return null;

  processedAuthCodes.add(code);
  // Immediately clean URL to prevent StrictMode or re-renders from reusing the one-time code
  url.searchParams.delete('code');
  url.searchParams.delete('state');
  window.history.replaceState({}, document.title, url.toString());

  callbackInFlight = (async () => {
    try {
      const body = new URLSearchParams({
        client_id: clientId,
        grant_type: 'authorization_code',
        code,
        redirect_uri: getRedirectUri(),
        code_verifier: verifier,
      });

      const res = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });

      sessionStorage.removeItem(SPOTIFY_VERIFIER_STORAGE_KEY);

      if (!res.ok) {
        throw new Error(`Falha ao trocar código Spotify (${res.status}).`);
      }

      const json = (await res.json()) as {
        access_token: string;
        refresh_token?: string;
        expires_in: number;
      };

      const bundle: SpotifyTokenBundle = {
        accessToken: json.access_token,
        refreshToken: json.refresh_token,
        expiresAt: Date.now() + Math.max(60, json.expires_in - 60) * 1000,
        clientId,
      };
      persistTokens(bundle);
      return bundle;
    } finally {
      callbackInFlight = null;
    }
  })();

  return callbackInFlight;
}

export async function getValidSpotifyAccessToken(): Promise<string | null> {
  const stored = getStoredSpotifyTokens();
  if (!stored) return null;
  if (Date.now() < stored.expiresAt) return stored.accessToken;
  if (!stored.refreshToken) {
    persistTokens(null);
    return null;
  }

  const body = new URLSearchParams({
    client_id: stored.clientId,
    grant_type: 'refresh_token',
    refresh_token: stored.refreshToken,
  });

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    persistTokens(null);
    return null;
  }

  const json = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };

  const refreshed: SpotifyTokenBundle = {
    accessToken: json.access_token,
    refreshToken: json.refresh_token || stored.refreshToken,
    expiresAt: Date.now() + Math.max(60, json.expires_in - 60) * 1000,
    clientId: stored.clientId,
  };
  persistTokens(refreshed);
  return refreshed.accessToken;
}

export class SpotifyApiError extends Error {
  status: number;
  apiMessage: string;

  constructor(status: number, apiMessage: string) {
    super(`Spotify API (${status}): ${apiMessage}`);
    this.name = 'SpotifyApiError';
    this.status = status;
    this.apiMessage = apiMessage;
  }
}

async function spotifyApiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getValidSpotifyAccessToken();
  if (!token) throw new Error('Spotify não conectado.');
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (res.status === 204) return undefined as T;
  if (!res.ok) {
    let apiMessage = res.statusText || 'Erro desconhecido';
    try {
      const errJson = (await res.json()) as { error?: { message?: string } | string };
      if (typeof errJson.error === 'string') {
        apiMessage = errJson.error;
      } else if (errJson.error?.message) {
        apiMessage = errJson.error.message;
      }
    } catch {
      // keep statusText fallback
    }
    throw new SpotifyApiError(res.status, apiMessage);
  }
  return (await res.json()) as T;
}

export async function fetchSavedAlbums(query = ''): Promise<SpotifySavedAlbumItem[]> {
  interface RawAlbumResp {
    items: Array<{
      album: {
        id: string;
        uri: string;
        name: string;
        release_date?: string;
        artists: Array<{ name: string }>;
        images: Array<{ url: string }>;
        tracks: {
          items: Array<{
            id: string;
            uri: string;
            name: string;
            duration_ms: number;
            artists: Array<{ name: string }>;
          }>;
        };
      };
    }>;
  }

  const data = await spotifyApiFetch<RawAlbumResp>('/me/albums?limit=50');
  const q = query.trim().toLowerCase();
  const mapped: SpotifySavedAlbumItem[] = (data.items || []).map(({ album }) => ({
    id: album.id,
    uri: album.uri,
    name: album.name,
    artist: album.artists.map((a) => a.name).join(', ') || 'Artista',
    coverUrl: album.images?.[0]?.url,
    releaseYear: (album.release_date || '').slice(0, 4) || String(new Date().getFullYear()),
    tracks: (album.tracks?.items || []).map((t) => ({
      id: t.id,
      uri: t.uri,
      name: t.name,
      artist: t.artists.map((a) => a.name).join(', ') || 'Artista',
      durationSec: Math.round((t.duration_ms || 0) / 1000),
    })),
  }));

  if (!q) return mapped;
  return mapped.filter(
    (a) => a.name.toLowerCase().includes(q) || a.artist.toLowerCase().includes(q)
  );
}

export async function fetchUserPlaylists(query = ''): Promise<SpotifyPlaylistSummary[]> {
  interface RawPlaylistsResp {
    items: Array<{
      id: string;
      uri: string;
      name: string;
      owner?: { display_name?: string };
      images?: Array<{ url: string }>;
      tracks?: { total?: number };
    }>;
  }

  const data = await spotifyApiFetch<RawPlaylistsResp>('/me/playlists?limit=50');
  const q = query.trim().toLowerCase();
  const mapped: SpotifyPlaylistSummary[] = (data.items || []).map((p) => ({
    id: p.id,
    uri: p.uri,
    name: p.name,
    owner: p.owner?.display_name || 'Spotify',
    coverUrl: p.images?.[0]?.url,
    trackCount: p.tracks?.total || 0,
  }));

  if (!q) return mapped;
  return mapped.filter(
    (p) => p.name.toLowerCase().includes(q) || p.owner.toLowerCase().includes(q)
  );
}

export function extractSpotifyPlaylistId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const uriMatch = trimmed.match(/spotify:playlist:([a-zA-Z0-9]+)/i);
  if (uriMatch) return uriMatch[1];
  const urlMatch = trimmed.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?playlist\/([a-zA-Z0-9]+)/i);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9]{15,32}$/.test(trimmed)) return trimmed;
  return null;
}

interface RawTrackObject {
  id?: string;
  uri?: string;
  name?: string;
  duration_ms?: number;
  artists?: Array<{ name?: string }>;
}

interface RawPlaylistItemEntry {
  track?: RawTrackObject | null;
  item?: RawTrackObject | null;
  uri?: string;
  name?: string;
  duration_ms?: number;
  artists?: Array<{ name?: string }>;
}

interface RawPlaylistFallbackPayload {
  name?: string;
  owner?: { display_name?: string };
  images?: Array<{ url?: string }>;
  items?: RawPlaylistItemEntry[];
  tracks?: { items?: RawPlaylistItemEntry[] };
}

function normalizePlaylistTrackEntries(
  entries: RawPlaylistItemEntry[],
  albumId: string,
  fallbackArtist: string,
  now: string
): MusicTrack[] {
  const tracks: MusicTrack[] = [];
  for (const entry of entries) {
    const t: RawTrackObject | null = entry.track ?? entry.item ?? (entry.uri ? entry : null);
    if (!t || !t.uri || !t.name) continue;
    tracks.push({
      id: generateId('trk'),
      albumId,
      title: t.name,
      artist:
        (t.artists || [])
          .map((a) => a.name || '')
          .filter(Boolean)
          .join(', ') || fallbackArtist,
      duration: Math.round((t.duration_ms || 0) / 1000),
      source: 'spotify',
      externalUrl: t.uri,
      addedAt: now,
    });
  }
  return tracks;
}

export async function fetchPlaylistTracksWithFallback(
  playlistId: string
): Promise<{
  entries: RawPlaylistItemEntry[];
  name?: string;
  owner?: string;
  coverUrl?: string;
}> {
  const encodedId = encodeURIComponent(playlistId);
  const endpoints = [
    `/playlists/${encodedId}/items?limit=50`,
    `/playlists/${encodedId}`,
    `/playlists/${encodedId}/tracks?limit=50`,
  ];

  let lastError: unknown = null;

  for (const endpoint of endpoints) {
    try {
      const payload = await spotifyApiFetch<RawPlaylistFallbackPayload>(endpoint);
      const entries = Array.isArray(payload.items)
        ? payload.items
        : Array.isArray(payload.tracks?.items)
          ? payload.tracks.items
          : [];
      return {
        entries,
        name: payload.name,
        owner: payload.owner?.display_name,
        coverUrl: payload.images?.[0]?.url,
      };
    } catch (err: unknown) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Não foi possível carregar as faixas da playlist do Spotify.');
}

export async function fetchPlaylistAsVinyl(
  playlist: SpotifyPlaylistSummary
): Promise<{ album: MusicAlbum; tracks: MusicTrack[] }> {
  const fetched = await fetchPlaylistTracksWithFallback(playlist.id);
  const albumId = generateId('alb');
  const now = new Date().toISOString();
  const tracks = normalizePlaylistTrackEntries(
    fetched.entries,
    albumId,
    fetched.owner || playlist.owner,
    now
  );

  const album: MusicAlbum = {
    id: albumId,
    title: fetched.name || playlist.name,
    artist: fetched.owner || playlist.owner,
    vinylColor: '#111827',
    labelColor: '#10B981',
    coverUrl: fetched.coverUrl || playlist.coverUrl,
    year: String(new Date().getFullYear()),
    genre: 'Spotify Playlist',
    trackIds: tracks.map((t) => t.id),
    createdAt: now,
  };

  return { album, tracks };
}

export async function importSpotifyPlaylistByUrlOrId(
  urlOrId: string
): Promise<{ album: MusicAlbum; tracks: MusicTrack[] }> {
  const playlistId = extractSpotifyPlaylistId(urlOrId);
  if (!playlistId) {
    throw new Error('Link ou ID de playlist do Spotify inválido.');
  }
  return fetchPlaylistAsVinyl({
    id: playlistId,
    uri: `spotify:playlist:${playlistId}`,
    name: `Playlist ${playlistId.slice(0, 8)}`,
    owner: 'Spotify',
    trackCount: 0,
  });
}

export function spotifyAlbumToVinyl(
  item: SpotifySavedAlbumItem
): { album: MusicAlbum; tracks: MusicTrack[] } {
  const albumId = generateId('alb');
  const now = new Date().toISOString();
  const tracks: MusicTrack[] = item.tracks.map((t) => ({
    id: generateId('trk'),
    albumId,
    title: t.name,
    artist: t.artist,
    duration: t.durationSec,
    source: 'spotify',
    externalUrl: t.uri,
    addedAt: now,
  }));

  const album: MusicAlbum = {
    id: albumId,
    title: item.name,
    artist: item.artist,
    vinylColor: '#111827',
    labelColor: '#22C55E',
    coverUrl: item.coverUrl,
    year: item.releaseYear,
    genre: 'Spotify Álbum',
    trackIds: tracks.map((t) => t.id),
    createdAt: now,
  };

  return { album, tracks };
}

export function extractSpotifyTrackUri(urlOrUri?: string): string | null {
  if (!urlOrUri) return null;
  const trimmed = urlOrUri.trim();
  if (trimmed.startsWith('spotify:track:')) return trimmed;
  const match = trimmed.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/([a-zA-Z0-9]+)/i);
  return match ? `spotify:track:${match[1]}` : null;
}

let sdkLoadPromise: Promise<void> | null = null;

function loadSpotifyWebPlaybackSdk(): Promise<void> {
  const w = window as unknown as SpotifyWindow;
  if (w.Spotify?.Player) return Promise.resolve();
  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById('spotify-web-playback-sdk');
    w.onSpotifyWebPlaybackSDKReady = () => resolve();
    if (!existing) {
      const script = document.createElement('script');
      script.id = 'spotify-web-playback-sdk';
      script.src = 'https://sdk.scdn.co/spotify-player.js';
      script.async = true;
      script.onerror = () => reject(new Error('Falha ao carregar Spotify Web Playback SDK.'));
      document.body.appendChild(script);
    }
  });

  return sdkLoadPromise;
}

export class SpotifyTurntableController {
  private player: SpotifySdkPlayer | null = null;
  private deviceId: string | null = null;
  private listeners = new Set<(snapshot: SpotifyPlaybackSnapshot) => void>();
  private snapshot: SpotifyPlaybackSnapshot = {
    deviceId: null,
    ready: false,
    isPlaying: false,
    positionMs: 0,
    durationMs: 0,
    trackUri: null,
    trackName: null,
    artistName: null,
  };

  subscribe(listener: (snapshot: SpotifyPlaybackSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(patch: Partial<SpotifyPlaybackSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  async connect(): Promise<boolean> {
    const token = await getValidSpotifyAccessToken();
    if (!token) return false;
    await loadSpotifyWebPlaybackSdk();
    const w = window as unknown as SpotifyWindow;
    if (!w.Spotify?.Player) return false;

    if (this.player) {
      this.player.disconnect();
      this.player = null;
    }

    const player = new w.Spotify.Player({
      name: 'O-DIRÃ Vitrola',
      getOAuthToken: (cb) => {
        void getValidSpotifyAccessToken().then((t) => {
          if (t) cb(t);
        });
      },
      volume: 0.8,
    });

    player.addListener('ready', (payload) => {
      const p = payload as { device_id?: string };
      this.deviceId = p.device_id || null;
      this.emit({ deviceId: this.deviceId, ready: Boolean(this.deviceId), error: undefined });
    });

    player.addListener('not_ready', () => {
      this.emit({ ready: false });
    });

    player.addListener('player_state_changed', (payload) => {
      const state = payload as SpotifySdkPlaybackState | null;
      if (!state) return;
      const cur = state.track_window?.current_track;
      this.emit({
        isPlaying: !state.paused,
        positionMs: state.position || 0,
        durationMs: state.duration || 0,
        trackUri: cur?.uri || null,
        trackName: cur?.name || null,
        artistName: cur?.artists?.map((a) => a.name).filter(Boolean).join(', ') || null,
      });
    });

    player.addListener('account_error', () => {
      this.emit({ error: 'Conta Spotify Premium necessária para tocar na vitrola.' });
    });

    player.addListener('authentication_error', () => {
      this.emit({ error: 'Sessão Spotify expirada. Reconecte.' });
    });

    this.player = player;
    return player.connect();
  }

  async playTrackUri(uri: string, positionMs = 0): Promise<void> {
    if (!this.deviceId) {
      throw new Error('Vitrola Spotify ainda não está pronta. Aguarde a conexão.');
    }
    await spotifyApiFetch<void>(`/me/player/play?device_id=${encodeURIComponent(this.deviceId)}`, {
      method: 'PUT',
      body: JSON.stringify({ uris: [uri], position_ms: Math.max(0, Math.floor(positionMs)) }),
    });
    this.emit({ isPlaying: true, trackUri: uri, positionMs });
  }

  async pause(): Promise<void> {
    if (this.player) {
      await this.player.pause();
    }
    this.emit({ isPlaying: false });
  }

  async resume(): Promise<void> {
    if (this.player) {
      await this.player.resume();
    }
    this.emit({ isPlaying: true });
  }

  async seek(positionMs: number): Promise<void> {
    if (this.player) {
      await this.player.seek(Math.max(0, Math.floor(positionMs)));
    }
    this.emit({ positionMs: Math.max(0, Math.floor(positionMs)) });
  }

  async setVolume(volume: number): Promise<void> {
    if (this.player) {
      await this.player.setVolume(Math.max(0, Math.min(1, volume)));
    }
  }

  disconnect(): void {
    if (this.player) {
      this.player.disconnect();
      this.player = null;
    }
    this.deviceId = null;
    this.emit({ deviceId: null, ready: false, isPlaying: false });
  }
}
