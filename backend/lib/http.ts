import { NextRequest, NextResponse } from 'next/server';

const DEFAULT_ALLOWED = [
  'https://localhost',
  'capacitor://localhost',
  'http://localhost:5173',
  'http://localhost:4173',
  'https://localhost:3443',
];

export function getCorsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const configured = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowList = new Set([...DEFAULT_ALLOWED, ...configured]);
  const allowedOrigin = allowList.has(origin) ? origin : 'https://localhost';

  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-test-simulate-gemini-outage',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    Pragma: 'no-cache',
  };
}

/**
 * Privacy-preserving structured JSON response.
 * Strictly forbids caching and logs ONLY route, HTTP status, and duration —
 * NEVER audio bytes, transcripts, OCR lines, or medical terms.
 */
export function jsonNoStore(
  req: NextRequest,
  routeName: string,
  startedAt: number,
  body: Record<string, unknown>,
  status = 200
): NextResponse {
  const elapsedMs = Date.now() - startedAt;
  if (process.env.SUPPRESS_ACCESS_LOGS !== 'true') {
    process.stdout.write(`[${req.method} ${routeName}] status=${status} durationMs=${elapsedMs}\n`);
  }
  return NextResponse.json(body, {
    status,
    headers: getCorsHeaders(req),
  });
}

export function handleOptions(req: NextRequest): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(req),
  });
}
