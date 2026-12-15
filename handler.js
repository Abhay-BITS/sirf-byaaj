// The API. The same code runs on your computer (server.js) and on Vercel (api/[name].js).
import { askHimmat, hear, AiError } from './himmat.js';
import { decide } from './rules.js';

export const fromEnv = () => ({
  key: process.env.GROQ_API_KEY,
  base: process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1',
  model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  voiceModel: process.env.GROQ_VOICE_MODEL || 'whisper-large-v3-turbo'
});

async function body(req, max) {
  const parts = []; let size = 0;
  for await (const p of req) { size += p.length; if (size > max) throw new AiError('That is too long.', 413); parts.push(p); }
  return Buffer.concat(parts);
}
const num = (v, lo, hi) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) throw new AiError('Please check the numbers.', 400); return n; };

// A simple limit so nobody can use up the AI key. Each Vercel copy of the app counts on its own.
const PER_MINUTE = 30, ALL_PER_MINUTE = 120;
let minute = 0, counts = new Map(), total = 0;
function slowDown(req) {
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) { minute = now; counts = new Map(); total = 0; }
  const who = (process.env.VERCEL && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket?.remoteAddress || '?';
  const n = (counts.get(who) || 0) + 1; counts.set(who, n);
  if (n > PER_MINUTE || ++total > ALL_PER_MINUTE) throw new AiError('Too many messages right now. Wait a minute and try again.', 429);
}

export async function handle(req, res, { key, base, model, voiceModel }) {
  const send = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
  try {
    const path = new URL(req.url, 'http://x').pathname;
    if (req.method === 'GET' && path === '/api/health') return send(200, { ai: Boolean(key) });
    if (req.method !== 'POST' || !['/api/talk', '/api/listen'].includes(path)) return send(404, { error: 'Not found' });
    const from = req.headers.origin; let host = null; try { host = from && new URL(from).host; } catch { host = 'bad'; }
    if (host && host !== req.headers.host) return send(403, { error: 'Please use the app page.' });
    if (!key) return send(503, { error: 'Himmat is asleep. He needs an AI key to work. See the README.' });
    slowDown(req);

    if (path === '/api/listen') {
      const type = String(req.headers['content-type'] || '');
      if (!type.startsWith('audio/')) throw new AiError('Please send a voice recording.', 415);
      const audio = await body(req, 4 * 1024 * 1024);
      return send(200, { text: await hear({ key, base, model: voiceModel, audio, type, lang: req.headers['x-lang'] }) });
    }

    let b; try { b = JSON.parse(await body(req, 100 * 1024)); } catch (e) { if (e instanceof AiError) throw e; throw new AiError('Bad request.', 400); }
    const person = {
      fd: num(b.fd, 1000, 100000000), rate: num(b.rate, 1, 15),
      month: Math.floor(num(b.month, 1, 600)), lastPercent: Math.floor(num(b.lastPercent, 0, 100)),
      game: ['stayed', 'sold'].includes(b.game) ? b.game : 'none', marketFell: b.marketFell === true,
      lang: ['hi', 'en'].includes(b.lang) ? b.lang : 'auto'
    };
    const messages = (Array.isArray(b.messages) ? b.messages : []).slice(-16)
      .filter(m => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string' && m.content.trim())
      .map(m => ({ role: m.role, content: m.content.slice(0, 1500) }));
    if (!messages.length || messages.at(-1).role !== 'user') throw new AiError('Say something to Himmat first.', 400);

    const ai = await askHimmat({ key, base, model, person, messages });
    const final = decide({ ...person, calm: ai.calm, wantPercent: ai.want_percent });
    send(200, { reply: ai.reply, fear: ai.fear, calm: ai.calm, why: ai.why, playGame: ai.play_game && person.game === 'none', aiWanted: ai.want_percent, ...final });
  } catch (e) {
    if (!(e instanceof AiError)) console.error(e);
    if (!res.headersSent) send(e instanceof AiError ? e.status : 500, { error: e instanceof AiError ? e.message : 'Something went wrong. Please try again.' });
    else res.end();
  }
}
