import { NextRequest } from 'next/server';
import { handleOptions, jsonNoStore } from '../../../lib/http';

export async function OPTIONS(req: NextRequest) {
  return handleOptions(req);
}

export async function GET(req: NextRequest) {
  const startedAt = Date.now();
  const proto = req.headers.get('x-forwarded-proto') || req.nextUrl.protocol.replace(':', '');

  return jsonNoStore(req, '/api/health', startedAt, {
    ok: true,
    https: proto === 'https',
    providers: {
      sarvamConfigured: Boolean(process.env.SARVAM_API_KEY?.trim()),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      openRouterConfigured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      simulateGeminiOutage: process.env.SIMULATE_GEMINI_OUTAGE === 'true',
    },
  });
}
