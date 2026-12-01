import { Capacitor } from '@capacitor/core';
import type { LanguageCode } from '../i18n/languages';

export type OutboundDisclosureKind = 'audio' | 'selected-text' | 'medical-term' | 'question' | null;

type DisclosureListener = (kind: OutboundDisclosureKind) => void;
const disclosureListeners = new Set<DisclosureListener>();
let activeDisclosures = 0;

export function subscribeOutboundDisclosure(listener: DisclosureListener): () => void {
  disclosureListeners.add(listener);
  return () => {
    disclosureListeners.delete(listener);
  };
}

function notifyDisclosure(kind: OutboundDisclosureKind) {
  for (const fn of disclosureListeners) {
    fn(kind);
  }
}

async function withDisclosure<T>(kind: Exclude<OutboundDisclosureKind, null>, fn: () => Promise<T>): Promise<T> {
  activeDisclosures += 1;
  notifyDisclosure(kind);
  try {
    return await fn();
  } finally {
    activeDisclosures = Math.max(0, activeDisclosures - 1);
    if (activeDisclosures === 0) {
      notifyDisclosure(null);
    }
  }
}

let runtimeBackendUrlOverride: string | null = null;
let runtimeSimulateGeminiOutage: 'none' | 'timeout' | '429' = 'none';

export function setRuntimeBackendUrl(url: string | null) {
  runtimeBackendUrlOverride = url ? url.replace(/\/+$/, '') : null;
}

export function getEffectiveBackendUrl(): string {
  if (runtimeBackendUrlOverride) return runtimeBackendUrlOverride;
  const envUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  if (Capacitor.isNativePlatform()) {
    return 'https://swasthyasaathi-api.vercel.app';
  }
  return 'https://localhost:3443';
}

export function setRuntimeSimulateGeminiOutage(mode: 'none' | 'timeout' | '429') {
  runtimeSimulateGeminiOutage = mode;
}

export function getRuntimeSimulateGeminiOutage(): 'none' | 'timeout' | '429' {
  return runtimeSimulateGeminiOutage;
}

export async function translateSelectedLineApi(params: {
  text: string;
  targetLanguageCode: LanguageCode;
  signal?: AbortSignal;
}): Promise<{
  ok: boolean;
  translatedText?: string;
  provider?: string;
  error?: string;
}> {
  if (params.targetLanguageCode === 'en-IN') {
    return { ok: true, translatedText: params.text, provider: 'passthrough-en-IN' };
  }

  return withDisclosure('selected-text', async () => {
    try {
      const resp = await fetch(`${getEffectiveBackendUrl()}/api/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: params.text,
          sourceLanguageCode: 'en-IN',
          targetLanguageCode: params.targetLanguageCode,
        }),
        signal: params.signal,
      });
      if (!resp.ok) {
        const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
        return { ok: false, error: errBody.error || `HTTP_${resp.status}` };
      }
      const data = (await resp.json()) as { translatedText?: string; provider?: string };
      return {
        ok: Boolean(data.translatedText),
        translatedText: data.translatedText,
        provider: data.provider,
      };
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { ok: false, error: 'ABORTED' };
      }
      return { ok: false, error: 'NETWORK_UNAVAILABLE' };
    }
  });
}

export async function synthesizeSpeechBulbulApi(params: {
  text: string;
  targetLanguageCode: LanguageCode;
  signal?: AbortSignal;
}): Promise<{
  ok: boolean;
  audioBase64?: string;
  mimeType?: string;
  error?: string;
}> {
  return withDisclosure('selected-text', async () => {
    try {
      const resp = await fetch(`${getEffectiveBackendUrl()}/api/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: params.text,
          targetLanguageCode: params.targetLanguageCode,
        }),
        signal: params.signal,
      });
      if (!resp.ok) {
        const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
        return { ok: false, error: errBody.error || `HTTP_${resp.status}` };
      }
      const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
      return {
        ok: Boolean(data.audioBase64),
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
      };
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { ok: false, error: 'ABORTED' };
      }
      return { ok: false, error: 'NETWORK_UNAVAILABLE' };
    }
  });
}

export async function transcribeAudioSaarasApi(params: {
  audioBlob: Blob;
  languageCode?: LanguageCode;
  signal?: AbortSignal;
}): Promise<{
  ok: boolean;
  transcript?: string;
  detectedLanguageCode?: string;
  error?: string;
}> {
  return withDisclosure('audio', async () => {
    try {
      const form = new FormData();
      const mime = params.audioBlob.type.toLowerCase();
      const extension = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'webm';
      form.append('audio', params.audioBlob, `speech.${extension}`);
      if (params.languageCode) {
        form.append('languageCode', params.languageCode);
      }
      const resp = await fetch(`${getEffectiveBackendUrl()}/api/stt`, {
        method: 'POST',
        body: form,
        signal: params.signal,
      });
      if (!resp.ok) {
        const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
        return { ok: false, error: errBody.error || `HTTP_${resp.status}` };
      }
      const data = (await resp.json()) as { transcript?: string; detectedLanguageCode?: string };
      return {
        ok: true,
        transcript: data.transcript || '',
        detectedLanguageCode: data.detectedLanguageCode,
      };
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { ok: false, error: 'ABORTED' };
      }
      return { ok: false, error: 'NETWORK_UNAVAILABLE' };
    }
  });
}

export async function explainTermGeminiApi(params: {
  term: string;
  question?: string;
  contextKind: 'lab_test' | 'medicine';
  targetLanguageCode: LanguageCode;
  signal?: AbortSignal;
}): Promise<{
  ok: boolean;
  explanation?: string;
  provider?: string;
  triedFallback?: boolean;
  error?: string;
}> {
  return withDisclosure(params.question ? 'question' : 'medical-term', async () => {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (runtimeSimulateGeminiOutage !== 'none') {
        headers['x-test-simulate-gemini-outage'] = runtimeSimulateGeminiOutage;
      }

      const resp = await fetch(`${getEffectiveBackendUrl()}/api/explain`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          term: params.term,
          question: params.question,
          contextKind: params.contextKind,
          targetLanguageCode: params.targetLanguageCode,
        }),
        signal: params.signal,
      });
      const data = (await resp.json().catch(() => ({}))) as {
        explanation?: string;
        provider?: string;
        triedFallback?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.explanation) {
        return {
          ok: false,
          error: data.error || `HTTP_${resp.status}`,
          triedFallback: data.triedFallback,
        };
      }
      return {
        ok: true,
        explanation: data.explanation,
        provider: data.provider,
        triedFallback: data.triedFallback,
      };
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { ok: false, error: 'ABORTED' };
      }
      return { ok: false, error: 'NETWORK_UNAVAILABLE' };
    }
  });
}

export async function checkBackendHealthApi(): Promise<{
  reachable: boolean;
  https?: boolean;
  providers?: {
    sarvamConfigured: boolean;
    geminiConfigured: boolean;
    openRouterConfigured: boolean;
    simulateGeminiOutage: boolean;
  };
}> {
  try {
    const resp = await fetch(`${getEffectiveBackendUrl()}/api/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(3500),
    });
    if (!resp.ok) return { reachable: false };
    const data = (await resp.json()) as {
      https?: boolean;
      providers?: {
        sarvamConfigured: boolean;
        geminiConfigured: boolean;
        openRouterConfigured: boolean;
        simulateGeminiOutage: boolean;
      };
    };
    return {
      reachable: true,
      https: data.https,
      providers: data.providers,
    };
  } catch {
    return { reachable: false };
  }
}

