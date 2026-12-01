import assert from 'node:assert/strict';
import test from 'node:test';
import { explainMedicalTermWithFailover } from '../lib/providers.ts';

const params = { term: 'Hemoglobin', contextKind: 'lab_test', targetLanguageCode: 'hi-IN' };
const explanation = 'Hemoglobin carries oxygen in the blood. Ask your doctor about your report.';

test('real provider code: Gemini failures make exactly one OpenRouter request', async (t) => {
  const original = { ...process.env };
  t.after(() => { process.env = original; });
  process.env.GEMINI_API_KEY = 'test-gemini';
  process.env.OPENROUTER_API_KEY = 'test-openrouter';
  delete process.env.OPENROUTER_MODEL;
  delete process.env.SIMULATE_GEMINI_OUTAGE;
  for (const status of ['timeout', 429, 503, 504]) {
    const calls = [];
    const outcome = await explainMedicalTermWithFailover(params, async (url, init) => {
      calls.push(String(url));
      if (calls.length === 1) {
        if (status === 'timeout') throw new DOMException('Timed out', 'TimeoutError');
        return new Response('{}', { status });
      }
      assert.equal(url, 'https://openrouter.ai/api/v1/chat/completions');
      assert.equal(init.headers.Authorization, 'Bearer test-openrouter');
      const body = JSON.parse(init.body);
      assert.equal(body.model, 'nvidia/nemotron-3.5-super-vl:free');
      assert.deepEqual(body.provider.max_price, { prompt: 0, completion: 0, request: 0 });
      assert.equal(body.messages.length, 2);
      return Response.json({ choices: [{ message: { content: explanation } }] });
    });
    assert.equal(calls.length, 2);
    assert.equal(outcome.provider, 'openrouter');
    assert.equal(outcome.triedFallback, true);
  }
});

test('permanent errors do not fallback; fallback failure is not retried', async (t) => {
  const original = { ...process.env };
  t.after(() => { process.env = original; });
  process.env.GEMINI_API_KEY = 'test-gemini';
  process.env.OPENROUTER_API_KEY = 'test-openrouter';
  delete process.env.SIMULATE_GEMINI_OUTAGE;
  for (const status of [400, 401, 403, 500]) {
    let calls = 0;
    const result = await explainMedicalTermWithFailover(params, async () => {
      calls++;
      return new Response('{}', { status });
    });
    assert.equal(calls, 1);
    assert.equal(result.errorCode, `GEMINI_HTTP_${status}`);
  }
  let calls = 0;
  const result = await explainMedicalTermWithFailover(params, async () => {
    calls++;
    return new Response('{}', { status: 429 });
  });
  assert.equal(calls, 2);
  assert.equal(result.ok, false);
  assert.equal(result.triedFallback, true);
});

test('missing optional key makes no fallback request; Gemini success remains primary', async (t) => {
  const original = { ...process.env };
  t.after(() => { process.env = original; });
  process.env.GEMINI_API_KEY = 'test-gemini';
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.SIMULATE_GEMINI_OUTAGE;
  let calls = 0;
  const failed = await explainMedicalTermWithFailover(params, async () => {
    calls++;
    return new Response('{}', { status: 503 });
  });
  assert.equal(calls, 1);
  assert.equal(failed.triedFallback, false);
  const success = await explainMedicalTermWithFailover(params, async () =>
    Response.json({ candidates: [{ content: { parts: [{ text: explanation }] } }] }));
  assert.equal(success.provider, 'gemini');
  assert.equal(success.triedFallback, false);
});

test('Gemini uses its output budget for complete short replies and rejects truncated text', async (t) => {
  const original = { ...process.env };
  t.after(() => { process.env = original; });
  process.env.GEMINI_API_KEY = 'test-gemini';
  delete process.env.SIMULATE_GEMINI_OUTAGE;
  const outcome = await explainMedicalTermWithFailover(params, async (_url, init) => {
    const body = JSON.parse(init.body);
    assert.equal(body.generationConfig.thinkingConfig.thinkingBudget, 0);
    assert.equal(body.generationConfig.maxOutputTokens, 512);
    return Response.json({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'Unfinished sentence' }] } }] });
  });
  assert.equal(outcome.ok, false);
  assert.equal(outcome.errorCode, 'GEMINI_INCOMPLETE');
  assert.equal(outcome.explanation, undefined);
});


test('Gemini receives the actual question and requested reply language in question mode', async (t) => {
  const original = { ...process.env };
  t.after(() => { process.env = original; });
  process.env.GEMINI_API_KEY = 'test-gemini';
  delete process.env.SIMULATE_GEMINI_OUTAGE;
  const question = 'Hemoglobin \u0915\u0947 \u0932\u093f\u090f food choices \u0915\u094d\u092f\u093e \u0939\u0948\u0902?';
  const result = await explainMedicalTermWithFailover({ ...params, question }, async (_url, init) => {
    const { contents, systemInstruction } = JSON.parse(init.body);
    assert.deepEqual(JSON.parse(contents[0].parts[0].text), {
      replyLanguage: 'Hindi', languageCode: 'hi-IN', topicType: 'lab_test',
      topic: 'Hemoglobin', question,
    });
    assert.match(systemInstruction.parts[0].text, /Answer the actual health-literacy question/);
    assert.match(systemInstruction.parts[0].text, /NEVER interpret any personal test number/);
    return Response.json({ candidates: [{ content: { parts: [{ text: explanation }] } }] });
  });
  assert.equal(result.provider, 'gemini');
});
