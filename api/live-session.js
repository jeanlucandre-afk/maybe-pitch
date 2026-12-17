// GPT-Live trial (voice v2, 17 Dec): a buyer on gpt-live-1.1 instead of gpt-realtime-2.1, to measure it. Not used by the call screen.
// GPT-Live has no ephemeral keys over WebRTC: the browser posts its SDP offer here and this server creates the session
// (POST /v1/live/sessions, developers.openai.com/api/docs/guides/voice-webrtc.md?api=live) and returns OpenAI's SDP answer.
// Refused in production: it is a rehearsal tool until it is measured to be better.

const { BUYERS, buyerInstructions } = require('./_voice/buyers');
const { originAllowed, throttle, sendJson } = require('./_voice/http');

const tooMany = throttle(20);
const MODEL = () => process.env.OPENAI_LIVE_MODEL || 'gpt-live-1.1';

// What changes for a full-duplex voice model (live-prompting.md: backchannel and interruption policies).
const LIVE_NOTES = `

# On this line
You hear the rep while you speak. Do not backchannel ("mm-hm", "right") while the rep talks. If the rep talks over you, stop at once and listen.
When the call starts, you answer the phone first, with your opening line.
There is no backend: never delegate, never say you are checking something.
You cannot hang up yourself: when you would call end_call, say your goodbye and stop talking.`;

function readText(req) {
  if (typeof req.body === 'string') return Promise.resolve(req.body);
  if (Buffer.isBuffer(req.body)) return Promise.resolve(req.body.toString('utf8'));
  return new Promise((ok, no) => { let d = ''; req.on('data', (c) => { d += c; if (d.length > 200000) no(new Error('too large')); }); req.on('end', () => ok(d)); req.on('error', no); });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (process.env.VERCEL_ENV === 'production') return sendJson(res, 404, { error: 'Not here' });
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });
  if (!originAllowed(req.headers.origin)) return sendJson(res, 403, { error: 'Origin not allowed', code: 'origin' });
  if (tooMany(req)) return sendJson(res, 429, { error: 'Too many requests', code: 'rate_limited' });
  if (!process.env.OPENAI_API_KEY) return sendJson(res, 503, { error: 'Not configured', code: 'not_configured' });
  let prospect = null;
  try { prospect = new URL(req.url || '/', 'http://local').searchParams.get('prospect'); } catch (error) { prospect = null; }
  if (!prospect || !Object.prototype.hasOwnProperty.call(BUYERS, prospect)) return sendJson(res, 400, { error: 'Unknown prospect', code: 'unknown_prospect' });
  let sdp;
  try { sdp = await readText(req); } catch (error) { return sendJson(res, 400, { error: 'Bad request' }); }
  if (!/^v=0/.test(sdp || '')) return sendJson(res, 400, { error: 'No SDP offer' });
  const voice = new URL(req.url, 'http://local').searchParams.get('voice') || 'marin';
  // GPT-Live has no event to make it speak first: a developer message at creation asks for the opening line.
  const greet = { type: 'message', role: 'developer', content: [{ type: 'input_text', text: 'The phone rings and you pick up. Say your opening line now, then pause and listen.' }] };
  const body = { session: { model: MODEL(), instructions: buyerInstructions(prospect) + LIVE_NOTES, audio: { output: { voice } }, input: [greet] }, transport: { type: 'webrtc', sdp } };
  try {
    const r = await fetch('https://api.openai.com/v1/live/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = data.error || {};
      console.warn(`[live] OpenAI answered ${r.status} (${e.code || e.type || ''} ${e.param || ''}) ${String(e.message || '').replace(/sk-[\w*-]+/g, '[key]').slice(0, 200)}`);
      return sendJson(res, 502, { error: 'Could not start', code: String(e.code || e.type || r.status), param: e.param || null, message: String(e.message || '').replace(/sk-[\w*-]+/g, '[key]').slice(0, 300) });
    }
    return sendJson(res, 200, { sdp: data.transport && data.transport.sdp, id: data.session && data.session.id, model: MODEL() });
  } catch (error) {
    console.warn(`[live] ${error.name}`);
    return sendJson(res, 502, { error: 'Could not start', code: 'upstream' });
  }
};
