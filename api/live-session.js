// GPT-Live session for the trial's buyers (voice v2b, 17 Dec): gpt-live-1.1, full duplex, used by assets/voice/buyer-live.js
// (?engine=live). GPT-Live has no short-lived keys for WebRTC: the browser posts its SDP offer here, this server creates the
// session with the project key (POST /v1/live/sessions, developers.openai.com/api/docs/guides/voice-webrtc.md?api=live)
// and returns OpenAI's SDP answer. The key never reaches the browser.
// Body: JSON { sdp, history } (history: the call so far, after a dropped line), or the SDP offer as plain text.
// Answers { sdp, id, buyerVersion, model, voice } or { error, code } with the same codes as api/realtime-session.js.

const { BUYERS, buyerInstructions, buyerVersion } = require('./_voice/buyers');
const { originAllowed, throttle, sendJson } = require('./_voice/http');

const tooMany = throttle(20);
const MODEL = () => process.env.OPENAI_LIVE_MODEL || 'gpt-live-1.1';
const NO_CREDITS = /insufficient_quota|credit_balance_exhausted|spend_limit_exceeded|usage_limit_exceeded/;
// GPT-Live has its own voices (live-conversations.md, "Voice options"; marin is the default). Masculine for Jonas and Tom,
// as on Realtime. Not chosen by ear: OPENAI_LIVE_VOICE_JONAS|AYLIN|TOM changes them without touching code.
const VOICES = { jonas: 'cinder', aylin: 'marin', tom: 'meridian' };

// What changes for a full-duplex voice model (live-prompting.md: backchannel and interruption policies).
const LIVE_NOTES = `

# On this line
You hear the rep while you speak. Do not backchannel ("mm-hm", "right") while the rep talks. If the rep talks over you, stop at once and listen.
When the call starts, you answer the phone first, with your opening line.
There is no backend: never delegate, never say you are checking something.
You cannot hang up yourself: when you would call end_call, say your goodbye or your ending sentence, end it with the word "Bye.", then stop talking. The line closes by itself.
Messages from the system arrive as instructions: follow them at once.`;

const GREET = 'The phone rings and you pick up. Say your opening line now, then pause and listen.';
const DROPPED = 'The line dropped for a moment and the rep called back. Do not greet the rep again, do not repeat your opening line and do not mention the drop. If the rep spoke last, answer that now. The conversation so far:\n';

function readBody(req) {
  const parse = (text) => { const t = String(text || ''); if (/^\s*\{/.test(t)) { try { return JSON.parse(t); } catch (error) { return {}; } } return { sdp: t }; };
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return Promise.resolve(req.body);
  if (typeof req.body === 'string' || Buffer.isBuffer(req.body)) return Promise.resolve(parse(req.body.toString('utf8')));
  return new Promise((ok, no) => {
    let d = '';
    req.on('data', (chunk) => { d += chunk; if (d.length > 300000) no(new Error('too large')); });
    req.on('end', () => ok(parse(d)));
    req.on('error', no);
  });
}

const voiceFor = (prospect) => process.env[`OPENAI_LIVE_VOICE_${prospect.toUpperCase()}`] || VOICES[prospect] || 'marin';

function history(list) {
  if (!Array.isArray(list)) return '';
  return list.slice(-60)
    .map((t) => `${t && t.speaker === 'candidate' ? 'The rep' : 'You'}: ${String((t && t.text) || '').replace(/\s+/g, ' ').slice(0, 600)}`)
    .join('\n').slice(-12000); // the latest lines matter most after a drop
}

function sessionFor(prospect, said) {
  const model = MODEL(), voice = voiceFor(prospect);
  return {
    model,
    instructions: buyerInstructions(prospect) + LIVE_NOTES,
    audio: { output: { voice } },
    input: [{ type: 'message', role: 'developer', content: [{ type: 'input_text', text: said ? DROPPED + said : GREET }] }],
  };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });
  if (!originAllowed(req.headers.origin)) return sendJson(res, 403, { error: 'Origin not allowed', code: 'origin' });
  if (tooMany(req)) return sendJson(res, 429, { error: 'Too many requests', code: 'rate_limited' });
  if (!process.env.OPENAI_API_KEY) return sendJson(res, 503, { error: 'Not configured', code: 'not_configured' });
  let prospect = null;
  try { prospect = new URL(req.url || '/', 'http://local').searchParams.get('prospect'); } catch (error) { prospect = null; }
  if (!prospect || !Object.prototype.hasOwnProperty.call(BUYERS, prospect)) return sendJson(res, 400, { error: 'Unknown prospect', code: 'unknown_prospect' });
  let body;
  try { body = await readBody(req); } catch (error) { return sendJson(res, 400, { error: 'Bad request' }); }
  const sdp = body && typeof body.sdp === 'string' ? body.sdp : '';
  if (!/^v=0/.test(sdp) || sdp.length > 200000) return sendJson(res, 400, { error: 'No SDP offer', code: 'bad_sdp' });
  const session = sessionFor(prospect, history(body.history));
  // Outside production a rehearsal may try another voice by ear (?livevoice=… on the page).
  let tryVoice = null;
  try { tryVoice = new URL(req.url, 'http://local').searchParams.get('voice'); } catch (error) { tryVoice = null; }
  if (tryVoice && process.env.VERCEL_ENV !== 'production' && /^[a-z]{2,20}$/.test(tryVoice)) session.audio.output.voice = tryVoice;
  const create = () => fetch('https://api.openai.com/v1/live/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ session, transport: { type: 'webrtc', sdp } }),
    signal: AbortSignal.timeout(15000),
  });
  try {
    let r = await create();
    let data = await r.json().catch(() => ({}));
    // A voice this model does not have: once more with the default one, rather than no call.
    if (r.status === 400 && /voice/i.test(`${data.error && data.error.param} ${data.error && data.error.message}`) && session.audio.output.voice !== 'marin') {
      console.warn(`[live] voice ${session.audio.output.voice} refused, using marin`);
      session.audio.output.voice = 'marin';
      r = await create();
      data = await r.json().catch(() => ({}));
    }
    if (!r.ok) {
      const e = data.error || {};
      const clean = String(e.message || '').replace(/sk-[\w*-]+/g, '[key]').slice(0, 200);
      console.warn(`[live] OpenAI answered ${r.status} (${e.code || e.type || ''} ${e.param || ''}) ${clean}`);
      if (NO_CREDITS.test(`${e.code} ${e.type}`)) return sendJson(res, 402, { error: 'No credits', code: 'no_credits' });
      if (r.status === 429) return sendJson(res, 429, { error: 'Busy', code: 'rate_limited' });
      return sendJson(res, 502, { error: 'Could not start', code: 'upstream' });
    }
    const answer = data.transport && data.transport.sdp;
    if (!answer) return sendJson(res, 502, { error: 'Could not start', code: 'upstream' });
    const voice = session.audio.output.voice;
    return sendJson(res, 200, { sdp: answer, id: (data.session && data.session.id) || null, buyerVersion: buyerVersion(prospect, { engine: 'live', model: session.model, voice }), model: session.model, voice });
  } catch (error) {
    console.warn(`[live] ${error.name}`);
    return sendJson(res, 502, { error: 'Could not start', code: 'upstream' });
  }
};

module.exports.sessionFor = sessionFor;
module.exports.VOICES = VOICES;
