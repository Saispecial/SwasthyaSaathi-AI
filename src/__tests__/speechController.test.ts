import { expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { speechController } from '../audio/speechController';
import { SwasthyaOcr } from '../plugins/swasthyaOcr';
import { NativeMicrophone } from '../plugins/nativeMicrophone';
import { transcribeAudioSaarasApi } from '../services/apiClient';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: vi.fn(() => true) } }));
vi.mock('../plugins/nativeMicrophone', () => ({
  NativeMicrophone: {
    start: vi.fn().mockResolvedValue(undefined),
    stop: vi.fn(),
  },
}));
vi.mock('../plugins/swasthyaOcr', () => ({
  SwasthyaOcr: {
    stopOfflineTts: vi.fn().mockResolvedValue({ stopped: true }),
    speakOfflineTts: vi.fn().mockResolvedValue({ spoken: true }),
  },
}));
vi.mock('../services/apiClient', () => ({
  synthesizeSpeechBulbulApi: vi.fn().mockResolvedValue({ ok: true, audioBase64: 'AAA=' }),
  transcribeAudioSaarasApi: vi.fn(),
}));

it('continues to Android TTS if the WebView rejects cloud playback', async () => {
  vi.stubGlobal('Audio', class {
    play() { return Promise.reject(new DOMException('Playback blocked', 'NotAllowedError')); }
  });
  try {
    await expect(speechController.speak('Repeat the reading.', 'en-IN'))
      .resolves.toEqual({ provider: 'android-tts' });
    expect(SwasthyaOcr.speakOfflineTts).toHaveBeenCalledWith({ text: 'Repeat the reading.', locale: 'en-IN' });
  } finally {
    vi.unstubAllGlobals();
  }
});

it('uploads native microphone output as WAV with the selected language', async () => {
  vi.mocked(NativeMicrophone.stop).mockResolvedValueOnce({ wavBase64: btoa('RIFF\0\0\0\0WAVE') });
  vi.mocked(transcribeAudioSaarasApi).mockResolvedValueOnce({ ok: true, transcript: 'నా number మళ్లీ చెప్పండి' });
  await expect(speechController.startRecording()).resolves.toEqual({ started: true });
  await expect(speechController.stopRecordingAndTranscribe('te-IN')).resolves
    .toMatchObject({ ok: true, transcript: 'నా number మళ్లీ చెప్పండి' });
  expect(transcribeAudioSaarasApi).toHaveBeenCalledWith(expect.objectContaining({
    audioBlob: expect.objectContaining({ type: 'audio/wav' }),
    languageCode: 'te-IN',
  }));
});

it('reports a silent Android capture without sending audio to the server', async () => {
  vi.mocked(transcribeAudioSaarasApi).mockClear();
  vi.mocked(NativeMicrophone.stop).mockRejectedValueOnce({ code: 'MIC_NO_SIGNAL' });
  await expect(speechController.stopRecordingAndTranscribe('te-IN')).resolves
    .toEqual({ ok: false, error: 'MIC_NO_SIGNAL' });
  expect(transcribeAudioSaarasApi).not.toHaveBeenCalled();
});


it('plays cloud audio after a browser gesture without using a media element', async () => {
  const source = {
    buffer: null,
    connect: vi.fn(),
    disconnect: vi.fn(),
    onended: null as (() => void) | null,
    start: vi.fn(() => queueMicrotask(() => source.onended?.())),
    stop: vi.fn(),
  };
  const context = {
    state: 'suspended',
    resume: vi.fn(async () => { context.state = 'running'; }),
    decodeAudioData: vi.fn().mockResolvedValue({}),
    createBufferSource: vi.fn(() => source),
    destination: {},
  };
  const elementAudio = vi.fn();
  vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
  vi.stubGlobal('AudioContext', class { constructor() { return context; } });
  vi.stubGlobal('Audio', elementAudio);
  try {
    speechController.unlockWebAudio();
    await expect(speechController.speak('Fictional medicine strength.', 'te-IN'))
      .resolves.toEqual({ provider: 'sarvam-bulbul' });
    expect(context.resume).toHaveBeenCalledOnce();
    expect(source.start).toHaveBeenCalledOnce();
    expect(elementAudio).not.toHaveBeenCalled();
  } finally {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    vi.unstubAllGlobals();
  }
});
