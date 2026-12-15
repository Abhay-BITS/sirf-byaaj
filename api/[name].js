// Vercel runs this for /api/health, /api/talk and /api/listen.
import { handle, fromEnv } from '../handler.js';

export const config = { api: { bodyParser: false }, maxDuration: 60 };
export default (req, res) => handle(req, res, fromEnv());
