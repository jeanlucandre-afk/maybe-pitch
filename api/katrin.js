// Katrin's replies in the 1:1 after call 1 (app/trial/js/debrief.js).
// POST { stage: 'q1'|'q2'|'q3'|'probe', question, answer, call?: { outcome, wentWell, toImprove, pushback, reply, crm } }
// -> { reply } or { reply: null } when the AI is missing or late: the page then uses her scripted line.

const { katrinReply } = require('./_grade/katrin');
const { guard, sendJson } = require('./_grade/http');

const short = (v, n) => String(v || '').slice(0, n);
const line = (x) => (x && typeof x === 'object' ? { text: short(x.text, 200), quote: short(x.quote, 200) } : null);

module.exports = async (req, res) => {
  const body = await guard(req, res, 30);
  if (!body) return;
  if (!['q1', 'q2', 'q3', 'probe'].includes(body.stage)) return sendJson(res, 400, { error: 'Send { stage, question, answer }' });
  const c = body.call && typeof body.call === 'object' ? body.call : null;
  const call = c ? {
    outcome: short(c.outcome, 120),
    wentWell: (Array.isArray(c.wentWell) ? c.wentWell : []).slice(0, 3).map(line).filter(Boolean),
    toImprove: (Array.isArray(c.toImprove) ? c.toImprove : []).slice(0, 3).map(line).filter(Boolean),
    pushback: short(c.pushback, 200),
    reply: short(c.reply, 200),
    crm: short(c.crm, 300),
  } : null;
  if (!process.env.OPENAI_API_KEY) return sendJson(res, 200, { reply: null, reason: 'not_configured' });
  try {
    sendJson(res, 200, await katrinReply({ stage: body.stage, question: short(body.question, 300), answer: short(body.answer, 1200), call }));
  } catch (error) {
    console.warn('[katrin] scripted line used:', error.message);
    sendJson(res, 200, { reply: null, reason: 'unavailable' });
  }
};
