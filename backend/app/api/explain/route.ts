import { NextRequest } from 'next/server';
import { handleOptions, jsonNoStore } from '../../../lib/http';
import { isSupportedLanguage } from '../../../lib/languages';
import { explainMedicalTermWithFailover } from '../../../lib/providers';

export async function OPTIONS(req: NextRequest) {
  return handleOptions(req);
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const body = (await req.json()) as {
      term?: unknown;
      question?: unknown;
      contextKind?: unknown;
      targetLanguageCode?: unknown;
    };

    const term = typeof body.term === 'string' ? body.term.trim() : '';
    if (!term || term.length > 160) {
      return jsonNoStore(req, '/api/explain', startedAt, { error: 'INVALID_TERM' }, 400);
    }
    if (!isSupportedLanguage(body.targetLanguageCode)) {
      return jsonNoStore(req, '/api/explain', startedAt, { error: 'UNSUPPORTED_LANGUAGE' }, 400);
    }

    const question = typeof body.question === 'string' ? body.question.trim() : '';
    if (body.question !== undefined && (!question || question.length > 800)) {
      return jsonNoStore(req, '/api/explain', startedAt, { error: 'INVALID_QUESTION' }, 400);
    }

    const contextKind = body.contextKind === 'medicine' ? 'medicine' : 'lab_test';
    const simHeader =
      process.env.ALLOW_TEST_SIMULATION === 'true'
        ? req.headers.get('x-test-simulate-gemini-outage')
        : null;
    const simulateGeminiFailure =
      simHeader === 'timeout' || simHeader === '429' ? simHeader : 'none';

    const outcome = await explainMedicalTermWithFailover({
      term,
      question: question || undefined,
      contextKind,
      targetLanguageCode: body.targetLanguageCode,
      simulateGeminiFailure,
    });

    if (!outcome.ok || !outcome.explanation) {
      return jsonNoStore(
        req,
        '/api/explain',
        startedAt,
        {
          error: outcome.errorCode || 'EXPLANATION_UNAVAILABLE',
          retainRow: true,
          offerRepeat: true,
          triedFallback: Boolean(outcome.triedFallback),
        },
        503
      );
    }

    return jsonNoStore(req, '/api/explain', startedAt, {
      explanation: outcome.explanation,
      provider: outcome.provider,
      triedFallback: Boolean(outcome.triedFallback),
    });
  } catch {
    return jsonNoStore(
      req,
      '/api/explain',
      startedAt,
      { error: 'BAD_REQUEST', retainRow: true, offerRepeat: true },
      400
    );
  }
}
