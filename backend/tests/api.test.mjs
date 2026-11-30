import assert from 'node:assert/strict';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { spawn } from 'node:child_process';
import test from 'node:test';

const backendRoot = path.resolve(import.meta.dirname, '..');
const certPath = path.join(backendRoot, 'certs', 'localhost-cert.pem');

function httpsRequestJson(port, routePath, method, bodyObj, extraHeaders = {}) {
  const ca = fs.readFileSync(certPath, 'utf8');
  const payload = bodyObj ? Buffer.from(JSON.stringify(bodyObj), 'utf8') : null;

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: 'localhost',
        port,
        path: routePath,
        method,
        ca,
        headers: {
          ...(payload
            ? {
                'Content-Type': 'application/json',
                'Content-Length': String(payload.length),
              }
            : {}),
          Origin: 'https://localhost',
          ...extraHeaders,
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (d) => {
          raw += d.toString('utf8');
        });
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            json: raw ? JSON.parse(raw) : null,
          });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}



test('Live Next.js HTTPS API routes enforce TLS, no-store headers, outage contract, and zero transcript logging', async () => {
  const testPort = 3543;
  let serverLogs = '';

  const proc = spawn(process.execPath, ['scripts/server-https.mjs'], {
    cwd: backendRoot,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HTTPS_PORT: String(testPort),
      ALLOW_TEST_SIMULATION: 'true',
      GEMINI_API_KEY: '',
      OPENROUTER_API_KEY: '',
    },
  });

  proc.stdout.on('data', (chunk) => {
    serverLogs += chunk.toString('utf8');
  });
  proc.stderr.on('data', (chunk) => {
    serverLogs += chunk.toString('utf8');
  });

  try {
    // Wait for HTTPS server ready message
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('HTTPS server start timeout: ' + serverLogs)), 20000);
      const check = () => {
        if (serverLogs.includes('SwasthyaSaathi HTTPS backend ready')) {
          clearTimeout(timer);
          resolve();
        } else {
          setTimeout(check, 200);
        }
      };
      check();
    });

    // 1. Health endpoint over verified TLS
    const health = await httpsRequestJson(testPort, '/api/health', 'GET', null);
    assert.equal(health.status, 200);
    assert.equal(health.json.ok, true);
    assert.equal(health.json.https, true);
    assert.ok(String(health.headers['cache-control']).includes('no-store'));

    // 2. Translate passthrough for Indian English + verify secret medical string NEVER appears in logs
    const sensitiveText = 'UNIQUE_SENSITIVE_PATIENT_ROW_Hemoglobin_10.8';
    const tr = await httpsRequestJson(testPort, '/api/translate', 'POST', {
      text: sensitiveText,
      sourceLanguageCode: 'en-IN',
      targetLanguageCode: 'en-IN',
    });
    assert.equal(tr.status, 200);
    assert.equal(tr.json.translatedText, sensitiveText);

    // 3. Simulated Gemini outage returns 503 with retainRow: true & offerRepeat: true
    const outage = await httpsRequestJson(
      testPort,
      '/api/explain',
      'POST',
      {
        term: 'Hemoglobin_SENSITIVE_TERM',
        contextKind: 'lab_test',
        targetLanguageCode: 'hi-IN',
      },
      { 'x-test-simulate-gemini-outage': 'timeout' }
    );
    assert.equal(outage.status, 503);
    assert.equal(outage.json.retainRow, true);
    assert.equal(outage.json.offerRepeat, true);

    // 4. Privacy audit on server stdout/stderr logs: ZERO patient text or medical terms logged!
    assert.equal(serverLogs.includes(sensitiveText), false);
    assert.equal(serverLogs.includes('Hemoglobin_SENSITIVE_TERM'), false);
  } finally {
    proc.kill();
  }
});
