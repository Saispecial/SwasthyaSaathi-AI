import { Capacitor } from '@capacitor/core';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../i18n/languages';
import { SwasthyaOcr } from '../plugins/swasthyaOcr';
import { NativeMicrophone } from '../plugins/nativeMicrophone';
import { synthesizeSpeechBulbulApi, transcribeAudioSaarasApi } from '../services/apiClient';

export type VoiceSource = 'sarvam-bulbul' | 'android-tts' | 'web-speech' | 'caption-only';

/**
 * Half-duplex speech controller:
 * 1. Plays speech via Sarvam Bulbul (`bulbul:v3`) over HTTPS, falling back cleanly to
 *    native Android on-device TextToSpeech or Web Speech when offline/unconfigured.
 * 2. Enforces a strict anti-self-triggering lockout while speaking + 450ms post-playback
 *    acoustic decay cooldown so the assistant's own spoken "Save it?" NEVER triggers confirmation.
 * 3. Supports immediate interruption (`interruptPlayback()`), stopping both HTML5 Audio
 *    and native Android TTS immediately.
 */
class SpeechController {
  private webAudioContext: AudioContext | null = null;
  private currentAudio: HTMLAudioElement | null = null;
  private playbackAbort: AbortController | null = null;
  private speaking = false;
  private playbackGeneration = 0;
  private lastSpeechEndedAt = 0;
  private lastSpokenText = '';
  private stateListeners = new Set<(speaking: boolean) => void>();
  private sourceListeners = new Set<(source: VoiceSource) => void>();

  subscribeVoiceSource(listener: (source: VoiceSource) => void): () => void {
    this.sourceListeners.add(listener);
    return () => { this.sourceListeners.delete(listener); };
  }

  private reportSource(source: VoiceSource) {
    for (const listener of this.sourceListeners) listener(source);
  }

  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private recordedChunks: Blob[] = [];

  private static readonly POST_SPEECH_COOLDOWN_MS = 450;

  subscribeSpeakingState(listener: (speaking: boolean) => void): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  private setSpeaking(val: boolean) {
    this.speaking = val;
    if (!val) {
      this.lastSpeechEndedAt = Date.now();
    }
    for (const fn of this.stateListeners) {
      fn(val);
    }
  }

  isCurrentlySpeaking(): boolean {
    return this.speaking;
  }

  getLastSpokenText(): string {
    return this.lastSpokenText;
  }

  isWithinEchoGuardWindow(): boolean {
    if (this.speaking) return true;
    return Date.now() - this.lastSpeechEndedAt < SpeechController.POST_SPEECH_COOLDOWN_MS;
  }

  async interruptPlayback(): Promise<void> {
    ++this.playbackGeneration;
    const wasSpeaking = this.speaking;
    if (this.playbackAbort) {
      this.playbackAbort.abort();
      this.playbackAbort = null;
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.src = '';
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (Capacitor.isNativePlatform()) {
      try {
        await SwasthyaOcr.stopOfflineTts();
      } catch {
        // ignore
      }
    }
    if (wasSpeaking && !this.playbackAbort) this.setSpeaking(false);
  }

  unlockWebAudio = (): void => {
    if (Capacitor.isNativePlatform() || typeof AudioContext === 'undefined') return;
    try {
      const context = this.webAudioContext ??= new AudioContext();
      if (context.state !== 'running') void context.resume().catch(() => {});
    } catch {
      // Keep the browser's media-element and device-voice fallbacks available.
    }
  };

  private async playDecodedWebAudio(base64: string, signal: AbortSignal): Promise<boolean> {
    const context = this.webAudioContext;
    if (!context || context.state !== 'running' || signal.aborted) return false;

    try {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const buffer = await context.decodeAudioData(bytes.buffer);
      if (signal.aborted) return false;

      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      return await new Promise<boolean>((resolve) => {
        const finish = (played: boolean) => {
          signal.removeEventListener('abort', stop);
          source.onended = null;
          source.disconnect();
          resolve(played);
        };
        const stop = () => {
          source.stop();
          finish(false);
        };
        source.onended = () => finish(true);
        signal.addEventListener('abort', stop, { once: true });
        try {
          source.start();
          this.reportSource('sarvam-bulbul');
        } catch {
          finish(false);
        }
      });
    } catch {
      return false;
    }
  }

  async speak(
    text: string,
    lang: LanguageCode,
    options?: { preferOffline?: boolean; onStarted?: () => void }
  ): Promise<{ provider: 'sarvam-bulbul' | 'android-tts' | 'web-speech' | 'caption-only' | 'interrupted' }> {
    const stopping = this.interruptPlayback();
    const generation = this.playbackGeneration;
    await stopping;
    if (generation !== this.playbackGeneration) return { provider: 'interrupted' };
    this.lastSpokenText = text;

    const abortController = new AbortController();
    this.playbackAbort = abortController;
    this.setSpeaking(true);
    options?.onStarted?.();

    try {
      if (!options?.preferOffline && navigator.onLine) {
        const bulbul = await synthesizeSpeechBulbulApi({
          text,
          targetLanguageCode: lang,
          signal: abortController.signal,
        });
        if (abortController.signal.aborted) {
          return { provider: 'interrupted' };
        }
        if (bulbul.ok && bulbul.audioBase64) {
          const played = await this.playDecodedWebAudio(bulbul.audioBase64, abortController.signal) || await this.playBase64Audio(
            bulbul.audioBase64,
            bulbul.mimeType || 'audio/wav',
            abortController.signal
          );
          if (played) return { provider: 'sarvam-bulbul' };
        }
      }

      if (abortController.signal.aborted) {
        return { provider: 'interrupted' };
      }

      // Offline / fallback TTS on Android native plugin
      const locale =
        SUPPORTED_LANGUAGES.find((l) => l.code === lang)?.ttsLocale || lang;

      if (Capacitor.isNativePlatform()) {
        try {
          const native = await SwasthyaOcr.speakOfflineTts({ text, locale });
          if (abortController.signal.aborted) {
            return { provider: 'interrupted' };
          }
          if (native.spoken) {
            this.reportSource('android-tts');
            return { provider: 'android-tts' };
          }
        } catch {
          // continue to web fallback
        }
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const ok = await new Promise<boolean>((resolve) => {
          const utter = new SpeechSynthesisUtterance(text);
          utter.lang = locale;
          utter.onstart = () => this.reportSource('web-speech');
          utter.onend = () => resolve(true);
          utter.onerror = () => resolve(false);
          abortController.signal.addEventListener(
            'abort',
            () => {
              window.speechSynthesis.cancel();
              resolve(false);
            },
            { once: true }
          );
          window.speechSynthesis.speak(utter);
        });
        if (abortController.signal.aborted) return { provider: 'interrupted' };
        if (!ok) this.reportSource('caption-only');
        return { provider: ok ? 'web-speech' : 'caption-only' };
      }

      this.reportSource('caption-only');
      return { provider: 'caption-only' };
    } finally {
      if (this.playbackAbort === abortController) {
        this.playbackAbort = null;
        this.setSpeaking(false);
      }
    }
  }

  private playBase64Audio(
    base64: string,
    mimeType: string,
    signal: AbortSignal
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (signal.aborted) {
        resolve(false);
        return;
      }
      const audio = new Audio(`data:${mimeType};base64,${base64}`);
      this.currentAudio = audio;
      audio.onplaying = () => {
        if (!signal.aborted && this.currentAudio === audio) this.reportSource('sarvam-bulbul');
      };

      const onAbort = () => {
        audio.pause();
        audio.src = '';
        resolve(false);
      };
      signal.addEventListener('abort', onAbort, { once: true });

      audio.onended = () => {
        signal.removeEventListener('abort', onAbort);
        if (this.currentAudio === audio) this.currentAudio = null;
        resolve(true);
      };
      audio.onerror = () => {
        signal.removeEventListener('abort', onAbort);
        if (this.currentAudio === audio) this.currentAudio = null;
        resolve(false);
      };
      audio.play().catch(() => {
        signal.removeEventListener('abort', onAbort);
        if (this.currentAudio === audio) this.currentAudio = null;
        resolve(false);
      });
    });
  }

  /**
   * Starts microphone capture AFTER interrupting any ongoing assistant speech
   * and waiting a brief 220ms acoustic decay window so speaker output cannot bleed into mic.
   */
  async startRecording(): Promise<{ started: boolean; error?: string }> {
    if (this.speaking) {
      await this.interruptPlayback();
      await new Promise((r) => setTimeout(r, 220));
    } else if (this.isWithinEchoGuardWindow()) {
      const remaining =
        SpeechController.POST_SPEECH_COOLDOWN_MS - (Date.now() - this.lastSpeechEndedAt);
      if (remaining > 0) {
        await new Promise((r) => setTimeout(r, remaining));
      }
    }

    if (Capacitor.isNativePlatform()) {
      try {
        await NativeMicrophone.start();
        return { started: true };
      } catch (error) {
        return { started: false, error: microphoneError(error) };
      }
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return { started: false, error: 'MIC_UNSUPPORTED' };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this.mediaStream = stream;
      this.recordedChunks = [];
      const preferred = ['audio/webm;codecs=opus', 'audio/webm'].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = preferred ? new MediaRecorder(stream, { mimeType: preferred }) : new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };
      this.mediaRecorder = recorder;
      recorder.start();
      return { started: true };
    } catch {
      this.mediaStream?.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
      this.mediaRecorder = null;
      return { started: false, error: 'MIC_UNAVAILABLE' };
    }
  }

  async stopRecordingAndTranscribe(lang?: LanguageCode): Promise<{
    ok: boolean;
    transcript?: string;
    error?: string;
  }> {
    if (Capacitor.isNativePlatform()) {
      try {
        const { wavBase64 } = await NativeMicrophone.stop();
        const pcm = Uint8Array.from(atob(wavBase64), (char) => char.charCodeAt(0));
        return await this.transcribe(new Blob([pcm], { type: 'audio/wav' }), lang);
      } catch (error) {
        return { ok: false, error: microphoneError(error) };
      }
    }

    const recorder = this.mediaRecorder;
    if (!recorder) {
      return { ok: false, error: 'NOT_RECORDING' };
    }

    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        const outBlob = new Blob(this.recordedChunks, {
          type: recorder.mimeType || 'audio/webm',
        });
        // Immediately wipe in-memory audio chunks after creating ephemeral request blob
        this.recordedChunks = [];
        if (this.mediaStream) {
          this.mediaStream.getTracks().forEach((t) => t.stop());
          this.mediaStream = null;
        }
        this.mediaRecorder = null;
        resolve(outBlob);
      };
      if (recorder.state !== 'inactive') {
        recorder.stop();
      } else {
        recorder.onstop?.(new Event('stop'));
      }
    });

    if (blob.size < 250) {
      return { ok: false, error: 'AUDIO_EMPTY' };
    }

    return this.transcribe(blob, lang);
  }

  private async transcribe(blob: Blob, lang?: LanguageCode) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 16000);
    try {
      const outcome = await transcribeAudioSaarasApi({ audioBlob: blob, languageCode: lang, signal: abort.signal });
      if (abort.signal.aborted) return { ok: false, error: 'STT_TIMEOUT' };
      if (outcome.ok && !outcome.transcript?.trim()) return { ok: false, error: 'STT_EMPTY_TRANSCRIPT' };
      return outcome;
    } finally {
      clearTimeout(timer);
    }
  }
}

function microphoneError(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^MIC_[A-Z_]+$/.test(code) ? code : 'MIC_UNAVAILABLE';
}

export const speechController = new SpeechController();
