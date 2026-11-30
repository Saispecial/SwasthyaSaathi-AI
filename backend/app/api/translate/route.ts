import { NextRequest } from 'next/server';
import { handleOptions, jsonNoStore } from '../../../lib/http';
import { isSupportedLanguage } from '../../../lib/languages';
import { translateWithSarvam } from '../../../lib/providers';

export async function OPTIONS(req: NextRequest) {
  return handleOptions(req);
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const body = (await req.json()) as {
      text?: unknown;
      sourceLanguageCode?: unknown;
      targetLanguageCode?: unknown;
    };

    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text || text.length > 2000) {
      return jsonNoStore(req, '/api/translate', startedAt, { error: 'INVALID_TEXT' }, 400);
    }

    const sourceLanguageCode = isSupportedLanguage(body.sourceLanguageCode)
      ? body.sourceLanguageCode
      : 'en-IN';

    if (!isSupportedLanguage(body.targetLanguageCode)) {
      return jsonNoStore(req, '/api/translate', startedAt, { error: 'UNSUPPORTED_LANGUAGE' }, 400);
    }

    const result = await translateWithSarvam({
      text,
      sourceLanguageCode,
      targetLanguageCode: body.targetLanguageCode,
    });

    if (!result.ok) {
      return jsonNoStore(
        req,
        '/api/translate',
        startedAt,
        { error: result.errorCode || 'TRANSLATE_UNAVAILABLE' },
        503
      );
    }

    return jsonNoStore(req, '/api/translate', startedAt, {
      translatedText: result.translatedText,
      numericVerified: result.numericVerified,
      provider: result.provider,
    });
  } catch {
    return jsonNoStore(req, '/api/translate', startedAt, { error: 'BAD_REQUEST' }, 400);
  }
}
