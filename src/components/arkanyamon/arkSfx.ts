/**
 * Web Audio synth SFX presets & Musico (`odira_sfx_*`) playback for Arkanyamon cards.
 */

export interface ArkSfxOption {
  id: string;
  label: string;
  source: 'synth' | 'musico';
}

export const ARK_SYNTH_SFX_PRESETS: ArkSfxOption[] = [
  { id: 'sfx:impacto', label: 'Impacto', source: 'synth' },
  { id: 'sfx:magia', label: 'Magia', source: 'synth' },
  { id: 'sfx:laser', label: 'Laser', source: 'synth' },
  { id: 'sfx:explosao', label: 'Explosão', source: 'synth' },
  { id: 'sfx:trovao', label: 'Trovão', source: 'synth' },
  { id: 'sfx:cura', label: 'Cura', source: 'synth' },
];

export function listSavedMusicoSfx(): ArkSfxOption[] {
  if (typeof window === 'undefined') return [];
  const results: ArkSfxOption[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith('odira_sfx_')) continue;
      const rawName = key.slice('odira_sfx_'.length).replace(/[_-]+/g, ' ').trim();
      results.push({
        id: key,
        label: `Musico: ${rawName || key}`,
        source: 'musico',
      });
    }
  } catch {
    // ignore storage errors
  }
  return results.sort((a, b) => a.label.localeCompare(b.label));
}

export function isCustomArkSfx(value?: string | null): boolean {
  if (!value) return false;
  return value.startsWith('sfx:') || value.startsWith('odira_sfx_');
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctor = w.AudioContext || w.webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

export function playArkSynthSfx(presetId: string, volume = 0.6): boolean {
  if (presetId.startsWith('odira_sfx_')) {
    try {
      const stored = window.localStorage.getItem(presetId);
      if (!stored) return false;
      if (stored.startsWith('data:audio') || stored.startsWith('http') || stored.startsWith('blob:')) {
        const audio = new Audio(stored);
        audio.volume = Math.max(0, Math.min(1, volume));
        void audio.play().catch(() => {});
        return true;
      }
      // Fallback: if stored JSON has a dataUrl/url field
      try {
        const parsed = JSON.parse(stored) as { dataUrl?: string; url?: string; preset?: string };
        if (parsed.dataUrl || parsed.url) {
          const audio = new Audio(parsed.dataUrl || parsed.url);
          audio.volume = Math.max(0, Math.min(1, volume));
          void audio.play().catch(() => {});
          return true;
        }
        if (parsed.preset) {
          return playArkSynthSfx(`sfx:${parsed.preset}`, volume);
        }
      } catch {
        // ignore JSON parse failure
      }
    } catch {
      return false;
    }
    return false;
  }

  if (!presetId.startsWith('sfx:')) return false;
  const ctx = getAudioContext();
  if (!ctx) return false;

  const now = ctx.currentTime;
  const gain = ctx.createGain();
  const vol = Math.max(0.05, Math.min(1, volume)) * 0.35;
  gain.connect(ctx.destination);

  const kind = presetId.slice(4);
  if (kind === 'impacto') {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.25);
  } else if (kind === 'magia') {
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      g.gain.setValueAtTime(vol * 0.55, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.24);
    });
  } else if (kind === 'laser') {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1280, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.26);
    gain.gain.setValueAtTime(vol * 0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.29);
  } else if (kind === 'explosao') {
    const bufferSize = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.11));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.34);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    noise.connect(filter);
    filter.connect(gain);
    noise.start(now);
  } else if (kind === 'trovao') {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.setValueAtTime(240, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.36);
    gain.gain.setValueAtTime(vol * 0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.4);
  } else if (kind === 'cura') {
    const freqs = [440, 554.37, 659.25, 880];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.07);
      g.gain.setValueAtTime(vol * 0.5, now + idx * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.3);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.32);
    });
  } else {
    return false;
  }

  window.setTimeout(() => {
    void ctx.close().catch(() => {});
  }, 650);
  return true;
}
