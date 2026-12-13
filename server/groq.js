import { readFileSync } from 'node:fs';

const SYSTEM_PROMPT = readFileSync(new URL('../system_prompt.txt', import.meta.url), 'utf8');
// Groq lists limits per model, so a second model keeps the chat alive when the first runs out.
const FALLBACK_MODEL = 'qwen/qwen3.8-27b';
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

export function groqReply(env, fetcher = fetch) {
  const models = [...new Set([env.GROQ_MODEL || 'openai/gpt-oss-120b', FALLBACK_MODEL])];
  const ask = (model, messages) => fetcher('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model, temperature: 0.6, max_tokens: 1200,
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
      ...(model.startsWith('openai/gpt-oss-') ? { reasoning_effort: 'low' } : {})
    }),
    // Two attempts must finish before the browser gives up at 55 seconds.
    signal: AbortSignal.timeout(25_000)
  });
  return async messages => {
    if (!env.API_KEY) fail(503, 'AI belum dikonfigurasi.');
    let response;
    for (const model of models) {
      response = await ask(model, messages);
      if (response.status !== 429) break;
    }
    if (response.status === 429) fail(429, 'Gym Bro sibuk sekarang. Cuba lagi sebentar.');
    if (!response.ok) fail(502, 'AI tak dapat membalas sekarang. Cuba lagi.');
    const text = (await response.json()).choices?.[0]?.message?.content?.trim();
    if (!text) fail(502, 'AI memberi balasan kosong. Cuba lagi.');
    return text;
  };
}
