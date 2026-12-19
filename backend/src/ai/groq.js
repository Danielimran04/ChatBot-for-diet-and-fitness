import { readFileSync } from 'node:fs';

const SYSTEM_PROMPT = readFileSync(new URL('./system_prompt.txt', import.meta.url), 'utf8');
// Groq lists limits per model, so a second model keeps the chat alive when the first runs out.
const FALLBACK_MODEL = 'qwen/qwen3.8-27b';
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

/**
 * Sends the conversation to Groq and returns the HTTP response, trying the second model when the
 * first is rate limited. Shared by the one-shot reply and the streaming reply below.
 */
function groqClient(env, fetcher) {
  const models = [...new Set([env.GROQ_MODEL || 'openai/gpt-oss-120b', FALLBACK_MODEL])];
  const ask = (model, messages, stream, timeout) => fetcher('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model, temperature: 0.6, max_tokens: 1200, stream,
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
      ...(model.startsWith('openai/gpt-oss-') ? { reasoning_effort: 'low' } : {})
    }),
    signal: AbortSignal.timeout(timeout)
  });
  return async (messages, stream, timeout) => {
    if (!env.API_KEY) fail(503, 'The AI is not configured yet.');
    let response;
    for (const model of models) {
      response = await ask(model, messages, stream, timeout);
      if (response.status !== 429) break;
    }
    if (response.status === 429) fail(429, 'Gym Bro is busy right now. Please try again shortly.');
    if (!response.ok) fail(502, "Gym Bro can't reply right now. Please try again.");
    return response;
  };
}

/** The whole answer at once. */
export function groqReply(env, fetcher = fetch) {
  const open = groqClient(env, fetcher);
  // Two attempts must finish before the browser gives up at 55 seconds.
  return async messages => {
    const response = await open(messages, false, 25_000);
    const text = (await response.json()).choices?.[0]?.message?.content?.trim();
    if (!text) fail(502, 'Gym Bro sent an empty reply. Please try again.');
    return text;
  };
}

/**
 * The answer in pieces, as Groq writes it (server-sent events). Returns an async generator that yields
 * small strings of text. Errors such as "rate limited" are thrown when the first piece is requested,
 * before anything has been sent to the browser.
 */
export function groqStream(env, fetcher = fetch) {
  const open = groqClient(env, fetcher);
  return async function* (messages) {
    const response = await open(messages, true, 50_000);
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let end;
      while ((end = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, end).trim();
        buffer = buffer.slice(end + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') return;
        let piece;
        try { piece = JSON.parse(data).choices?.[0]?.delta?.content; } catch { continue; }
        if (piece) yield piece;
      }
    }
  };
}
