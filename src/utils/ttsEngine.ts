/**
 * Firefox-safe Web Speech API (speechSynthesis) TTS engine for Biblioteca.
 *
 * - Loads voices immediately AND listens to `onvoiceschanged`.
 * - Splits long passages into short sentences to avoid browser utterance cutoffs.
 * - Handles `SpeechSynthesisErrorEvent` gracefully.
 * - Implements deterministic pause/resume via sentence index + `cancel()`
 *   (because `speechSynthesis.pause()` is unreliable across Firefox & mobile).
 */

export interface TtsPlaybackState {
  status: 'idle' | 'playing' | 'paused' | 'error';
  sentenceIndex: number;
  totalSentences: number;
  errorMessage?: string;
}

export function splitTextIntoSentences(text: string, maxChars = 180): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const rawParts = cleaned.split(/(?<=[.!?;:])\s+|\n+/);
  const result: string[] = [];
  for (const part of rawParts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.length <= maxChars) {
      result.push(trimmed);
    } else {
      const words = trimmed.split(' ');
      let chunk = '';
      for (const word of words) {
        if (chunk.length + word.length + 1 > maxChars && chunk) {
          result.push(chunk.trim());
          chunk = word;
        } else {
          chunk = chunk ? `${chunk} ${word}` : word;
        }
      }
      if (chunk.trim()) result.push(chunk.trim());
    }
  }
  return result;
}

export class LibraryTtsController {
  private voices: SpeechSynthesisVoice[] = [];
  private sentences: string[] = [];
  private currentIndex = 0;
  private status: TtsPlaybackState['status'] = 'idle';
  private selectedVoiceURI: string | null = null;
  private rate = 1.0;
  private lang = 'pt-BR';
  private onStateChange?: (state: TtsPlaybackState) => void;
  private onVoicesChange?: (voices: SpeechSynthesisVoice[]) => void;
  private voicesListenerBound = false;

  constructor(options?: {
    lang?: string;
    rate?: number;
    onStateChange?: (state: TtsPlaybackState) => void;
    onVoicesChange?: (voices: SpeechSynthesisVoice[]) => void;
  }) {
    if (options?.lang) this.lang = options.lang;
    if (options?.rate) this.rate = options.rate;
    this.onStateChange = options?.onStateChange;
    this.onVoicesChange = options?.onVoicesChange;
    this.loadVoices();
  }

  static isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  loadVoices(): SpeechSynthesisVoice[] {
    if (!LibraryTtsController.isSupported()) return [];
    const synth = window.speechSynthesis;
    const update = () => {
      this.voices = synth.getVoices();
      this.onVoicesChange?.(this.voices);
    };
    update();
    if (!this.voicesListenerBound) {
      this.voicesListenerBound = true;
      synth.onvoiceschanged = update;
    }
    return this.voices;
  }

  getVoices(): SpeechSynthesisVoice[] {
    return this.voices.length > 0 ? this.voices : this.loadVoices();
  }

  setVoice(voiceURI: string | null): void {
    this.selectedVoiceURI = voiceURI;
  }

  setRate(rate: number): void {
    this.rate = Math.max(0.5, Math.min(2.0, rate));
  }

  getState(): TtsPlaybackState {
    return {
      status: this.status,
      sentenceIndex: this.currentIndex,
      totalSentences: this.sentences.length,
    };
  }

  private emit(errorMessage?: string): void {
    this.onStateChange?.({
      status: this.status,
      sentenceIndex: this.currentIndex,
      totalSentences: this.sentences.length,
      errorMessage,
    });
  }

  play(text: string, startIndex = 0): void {
    if (!LibraryTtsController.isSupported()) {
      this.status = 'error';
      this.emit('Síntese de voz (speechSynthesis) indisponível neste navegador.');
      return;
    }
    window.speechSynthesis.cancel();
    this.sentences = splitTextIntoSentences(text);
    if (this.sentences.length === 0) {
      this.status = 'idle';
      this.currentIndex = 0;
      this.emit();
      return;
    }
    this.currentIndex = Math.max(0, Math.min(startIndex, this.sentences.length - 1));
    this.status = 'playing';
    this.emit();
    this.speakCurrent();
  }

  pause(): void {
    if (!LibraryTtsController.isSupported()) return;
    if (this.status !== 'playing') return;
    this.status = 'paused';
    window.speechSynthesis.cancel();
    this.emit();
  }

  resume(): void {
    if (!LibraryTtsController.isSupported()) return;
    if (this.status !== 'paused' || this.sentences.length === 0) return;
    this.status = 'playing';
    this.emit();
    this.speakCurrent();
  }

  stop(): void {
    if (LibraryTtsController.isSupported()) {
      window.speechSynthesis.cancel();
    }
    this.status = 'idle';
    this.currentIndex = 0;
    this.emit();
  }

  private speakCurrent(): void {
    if (this.status !== 'playing') return;
    if (this.currentIndex >= this.sentences.length) {
      this.status = 'idle';
      this.currentIndex = 0;
      this.emit();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(this.sentences[this.currentIndex]);
    utterance.lang = this.lang;
    utterance.rate = this.rate;

    const voices = this.getVoices();
    const chosen = this.selectedVoiceURI
      ? voices.find((v) => v.voiceURI === this.selectedVoiceURI)
      : voices.find((v) => v.lang.toLowerCase().startsWith(this.lang.toLowerCase()));
    if (chosen) {
      utterance.voice = chosen;
    }

    utterance.onend = () => {
      if (this.status !== 'playing') return;
      this.currentIndex += 1;
      this.emit();
      this.speakCurrent();
    };

    utterance.onerror = (ev: SpeechSynthesisErrorEvent) => {
      // Ignore expected interruptions triggered by pause() / stop() calling cancel()
      if (ev.error === 'interrupted' || ev.error === 'canceled') return;
      this.status = 'error';
      this.emit(`Erro na leitura TTS (${ev.error || 'desconhecido'}).`);
    };

    window.speechSynthesis.speak(utterance);
  }
}
