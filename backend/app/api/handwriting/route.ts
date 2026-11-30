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
  if (!key || process.env.ENABLE_HANDWRITING_DEMO !== 'true') {
    return reply({ error: 'HANDWRITING_UNAVAILABLE' }, 503);
  }
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [
          { text: 'This is an intentionally illegible fictional handwriting demo. Check if there are any clearly readable printed characters. Do not transcribe or guess a medication, dose or time.' },
          { inlineData: { mimeType: 'image/png', data: fictionalCrop } },
        ] }],
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return reply({ error: 'HANDWRITING_UNAVAILABLE' }, 503);
    // The sample is deliberately unreadable. Never show model guesses as instructions.
    return reply({ status: 'unreadable' });
  } catch {
    return reply({ error: 'HANDWRITING_UNAVAILABLE' }, 503);
  }
}
