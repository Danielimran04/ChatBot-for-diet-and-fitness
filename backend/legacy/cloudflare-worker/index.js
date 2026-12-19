import { MongoClient } from 'mongodb';
import SYSTEM_PROMPT from '../../../src/ai/system_prompt.txt';
import { createApp } from './app.js';

const app = createApp({
  async connect(env) {
    if (!env.MONGODB_URI) throw Object.assign(new Error('Database belum dikonfigurasi.'), { status: 503 });
    const client = new MongoClient(env.MONGODB_URI, { maxPoolSize: 2, minPoolSize: 0, serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000 });
    try {
      await client.connect();
      return { db: client.db(env.MONGODB_DB || 'fitness_db'), close: () => client.close() };
    } catch (error) { await client.close(); throw error; }
  },
  async reply(env, messages) {
    if (!env.API_KEY) throw Object.assign(new Error('AI belum dikonfigurasi.'), { status: 503 });
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', headers: { Authorization: `Bearer ${env.API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: env.GROQ_MODEL || 'openai/gpt-oss-20b', messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages], temperature: 0.6, max_tokens: 1200, ...((env.GROQ_MODEL || 'openai/gpt-oss-20b').startsWith('openai/gpt-oss-') ? { reasoning_effort: 'low' } : {}) }),
      signal: AbortSignal.timeout(35000)
    });
    if (!response.ok) throw Object.assign(new Error(response.status === 429 ? 'Gym Bro sibuk sekarang. Cuba lagi sebentar.' : 'AI tak dapat membalas sekarang. Cuba lagi.'), { status: response.status === 429 ? 429 : 502 });
    const data = await response.json();
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw Object.assign(new Error('AI memberi balasan kosong. Cuba lagi.'), { status: 502 });
    return text;
  }
});
export default { fetch: (request, env) => app.fetch(request, env) };
