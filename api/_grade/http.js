// Shared request handling for the trial endpoints (grading, Katrin, market): same origins, throttle and
// body checks as api/review-sales.js. The key never reaches the browser.

const requests = new Map();

function originAllowed(origin) {
  const allowed = new Set(['https://maybe-pitch.vercel.app']);
  for (const name of ['VERCEL_URL', 'VERCEL_BRANCH_URL', 'VERCEL_PROJECT_PRODUCTION_URL']) {
    if (process.env[name]) allowed.add(`https://${process.env[name]}`);
  }
  if (allowed.has(origin)) return true;
  // Same-origin requests from a browser may omit Origin on some navigations; a fetch with a JSON body always sends it.
  return process.env.VERCEL_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || '');
}

// Best-effort per-instance throttle, not a distributed security boundary.
function tooManyRequests(req, perMinute) {
  const now = Date.now();
  for (const [key, record] of requests) if (record.until <= now) requests.delete(key);
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const key = `${req.url}|${ip}`;
  const record = requests.get(key) || { count: 0, until: now + 60000 };
  record.count += 1;
  requests.set(key, record);
  return record.count > perMinute;
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 400000) throw new Error('too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null');
}

const MAX_TURNS = 300;
const MAX_TURN_LENGTH = 3000;

function parseTurns(value) {
  if (!Array.isArray(value) || value.length > MAX_TURNS) return null;
  const ok = value.every((t) => t && typeof t.id === 'string' && t.id.length <= 40 && (t.speaker === 'candidate' || t.speaker === 'prospect') && typeof t.text === 'string' && t.text.length <= MAX_TURN_LENGTH && Number.isFinite(t.atMs) && t.atMs >= 0);
  if (!ok) return null;
  // endMs and latencyMs are optional (chat A sends them when it has them); anything else is dropped.
  return value.map((t) => ({
    id: t.id, speaker: t.speaker, text: t.text, atMs: Math.round(t.atMs),
    ...(Number.isFinite(t.endMs) && t.endMs >= t.atMs ? { endMs: Math.round(t.endMs) } : {}),
    ...(Number.isFinite(t.latencyMs) && t.latencyMs >= 0 ? { latencyMs: Math.round(t.latencyMs) } : {}),
  })).sort((a, b) => a.atMs - b.atMs);
}

const PROSPECTS = ['jonas', 'aylin', 'tom'];

// Every endpoint: POST only, allowed origin, throttle, JSON body. Returns the body or null (answer already sent).
async function guard(req, res, perMinute) {
  if (req.method !== 'POST') { sendJson(res, 405, { error: 'Method not allowed' }); return null; }
  if (!originAllowed(req.headers.origin)) { sendJson(res, 403, { error: 'Origin not allowed' }); return null; }
  if (tooManyRequests(req, perMinute)) { sendJson(res, 429, { error: 'Too many requests. Try again shortly.' }); return null; }
  try { return (await readBody(req)) || {}; } catch (_) { sendJson(res, 400, { error: 'Send a JSON body.' }); return null; }
}

module.exports = { guard, sendJson, parseTurns, PROSPECTS };
