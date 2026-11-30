import { NextRequest } from 'next/server';
import { handleOptions, jsonNoStore } from '../../../lib/http';
import { isSupportedLanguage } from '../../../lib/languages';
import { transcribeWithSarvamSaaras } from '../../../lib/providers';

export async function OPTIONS(req: NextRequest) {
  return handleOptions(req);
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const formData = await req.formData();
    const audio = formData.get('audio') || formData.get('file');
    const langRaw = formData.get('languageCode');

    if (!(audio instanceof Blob) || audio.size === 0) {
      return jsonNoStore(req, '/api/stt', startedAt, { error: 'INVALID_AUDIO' }, 400);
    }
    // Keep under Vercel Serverless Function 4.5 MB request body limit
    if (audio.size > 4 * 1024 * 1024) {
      return jsonNoStore(req, '/api/stt', startedAt, { error: 'AUDIO_TOO_LARGE' }, 413);
    }

    const languageCode = isSupportedLanguage(langRaw) ? langRaw : undefined;
    const result = await transcribeWithSarvamSaaras({
      audioBlob: audio,
      fileName: audio.type.includes('mp4') ? 'utterance.m4a'
        : audio.type.includes('ogg') ? 'utterance.ogg'
        : audio.type.includes('wav') ? 'utterance.wav' : 'utterance.webm',
      languageCode,
    });

    if (!result.ok) {
      return jsonNoStore(
        req,
        '/api/stt',
        startedAt,
        { error: result.errorCode || 'STT_UNAVAILABLE' },
        503
      );
    }

    return jsonNoStore(req, '/api/stt', startedAt, {
      transcript: result.transcript || '',
      detectedLanguageCode: result.detectedLanguageCode,
      provider: result.provider,
    });
  } catch {
    return jsonNoStore(req, '/api/stt', startedAt, { error: 'BAD_REQUEST' }, 400);
  }
}
