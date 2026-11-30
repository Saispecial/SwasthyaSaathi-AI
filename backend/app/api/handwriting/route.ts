import { NextRequest } from 'next/server';
import { handleOptions, jsonNoStore } from '../../../lib/http';
import { fictionalCrop } from './fictionalCrop';

export async function OPTIONS(req: NextRequest) {
  return handleOptions(req);
}

export async function POST(req: NextRequest) {
  const started = Date.now();
  const reply = (body: Record<string, unknown>, status = 200) =>
    jsonNoStore(req, '/api/handwriting', started, body, status);
  const body = await req.json().catch(() => null);
  if (body?.consent !== true || body?.fixture !== 'unreadable_demo') {
    return reply({ error: 'DEMO_CONSENT_REQUIRED' }, 400);
  }
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || process.env.ENABLE_HANDWRITING_DEMO?.trim() !== 'true') {
    return reply({ error: 'HANDWRITING_UNAVAILABLE' }, 503);
  }
  const models = ['gemini-2.5-flash', 'gemini-4-hydrogen'];
  const payload = JSON.stringify({
        contents: [{ parts: [
          { text: 'This is an intentionally illegible fictional handwriting demo. Check if there are any clearly readable printed characters. Do not transcribe or guess a medication, dose or time.' },
          { inlineData: { mimeType: 'image/png', data: fictionalCrop } },
        ] }],
    });
  for (const model of models) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: model === 'gemini-2.5-flash'
          ? JSON.stringify({ ...JSON.parse(payload), generationConfig: { maxOutputTokens: 128, thinkingConfig: { thinkingBudget: 0 } } })
          : payload,
        signal: AbortSignal.timeout(5500),
      });
      if (response.ok) {
        // The sample is deliberately unreadable. Never show model guesses as instructions.
        return reply({ status: 'unreadable', model });
      }
      console.info('[handwriting] upstream model=%s status=%d', model, response.status);
      if (![429, 500, 502, 503, 504].includes(response.status)) break;
    } catch {
      // Transient network failures can use the next model within the app's timeout.
    }
  }
  return reply({ error: 'HANDWRITING_UNAVAILABLE' }, 503);
}
