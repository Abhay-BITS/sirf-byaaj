// Runs the app on your own computer. On Vercel, api/[name].js is used instead.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { handle, fromEnv } from './handler.js';

const PUBLIC = new URL('./public/', import.meta.url);
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/crash-2020.json': ['crash-2020.json', 'application/json'],
  '/anek.woff2': ['anek.woff2', 'font/woff2']
};

export function createApp(config) {
  return http.createServer(async (req, res) => {
    const file = req.method === 'GET' && FILES[new URL(req.url, 'http://x').pathname];
    if (!file) return handle(req, res, config);
    res.writeHead(200, { 'Content-Type': file[1], 'Cache-Control': 'no-cache' });
    res.end(await readFile(new URL(file[0], PUBLIC)));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.loadEnvFile(fileURLToPath(new URL('./.env', import.meta.url))); } catch { /* no .env file: use the shell's settings */ }
  const config = fromEnv(), port = Number(process.env.PORT) || 3000;
  createApp(config).listen(port, '127.0.0.1', () => {
    console.log(`Open http://localhost:${port}`);
    if (!config.key) console.log('No GROQ_API_KEY found, so Himmat is asleep. See README.md.');
  });
}
