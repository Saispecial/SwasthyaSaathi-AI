import { NextRequest } from 'next/server';
import { handleOptions, jsonNoStore } from '../../../lib/http';
import { isSupportedLanguage } from '../../../lib/languages';
import { synthesizeWithSarvamBulbul } from '../../../lib/providers';

export async function OPTIONS(req: NextRequest) {
  return handleOptions(req);
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const body = (await req.json()) as {
      text?: unknown;
      targetLanguageCode?: unknown;
    };

    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text || text.length > 2400) {
      return jsonNoStore(req, '/api/tts', startedAt, { error: 'INVALID_TEXT' }, 400);
    }
    if (!isSupportedLanguage(body.targetLanguageCode)) {
      return jsonNoStore(req, '/api/tts', startedAt, { error: 'UNSUPPORTED_LANGUAGE' }, 400);
    }

    const result = await synthesizeWithSarvamBulbul({
      text,
      targetLanguageCode: body.targetLanguageCode,
    });

    if (!result.ok) {
      return jsonNoStore(
        req,
        '/api/tts',
        startedAt,
        { error: result.errorCode || 'TTS_UNAVAILABLE' },
        503
      );
    }

    return jsonNoStore(req, '/api/tts', startedAt, {
      audioBase64: result.audioBase64,
      mimeType: result.mimeType,
      provider: result.provider,
    });
  } catch {
    return jsonNoStore(req, '/api/tts', startedAt, { error: 'BAD_REQUEST' }, 400);
  }
}
