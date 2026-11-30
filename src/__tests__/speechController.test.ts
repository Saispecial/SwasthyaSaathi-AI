import { expect, it, vi } from 'vitest';
import { speechController } from '../audio/speechController';
import { SwasthyaOcr } from '../plugins/swasthyaOcr';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('../plugins/swasthyaOcr', () => ({
  SwasthyaOcr: {
    stopOfflineTts: vi.fn().mockResolvedValue({ stopped: true }),
    speakOfflineTts: vi.fn().mockResolvedValue({ spoken: true }),
  },
}));
vi.mock('../services/apiClient', () => ({
  synthesizeSpeechBulbulApi: vi.fn().mockResolvedValue({ ok: true, audioBase64: 'AAA=' }),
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
