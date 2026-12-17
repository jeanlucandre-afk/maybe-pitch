// Grades one call of the sales trial as soon as it ends (chat A fires `call:ended`; app/trial/js/hour.js posts here).
// POST { prospect, turns: [{ id, speaker, text, atMs }], durationMs?, notes?, disposition?, afterFeedback? }
// -> the grade: outcome (computed by code), yes/no scorecard with quotes and moments, red flags, stats, coaching.
// Without OPENAI_API_KEY, or if the AI is late, the same shape comes back from local rules ("Rule-based").

const { gradeCall } = require('./_grade/engine');
const { guard, parseTurns, sendJson, PROSPECTS } = require('./_grade/http');

module.exports = async (req, res) => {
  const body = await guard(req, res, 20);
  if (!body) return;
  const turns = parseTurns(body.turns);
  if (!PROSPECTS.includes(body.prospect) || !turns) return sendJson(res, 400, { error: 'Send { prospect: "jonas"|"aylin"|"tom", turns: [...] }' });
  const disposition = body.disposition && typeof body.disposition === 'object'
    ? Object.fromEntries(['outcome', 'next', 'date', 'time', 'who', 'stage'].map((k) => [k, String(body.disposition[k] || '').slice(0, 120)]))
    : null;
  try {
    const grade = await gradeCall({
      prospect: body.prospect,
      turns,
      durationMs: Number(body.durationMs) || 0,
      notes: String(body.notes || '').slice(0, 4000),
      disposition,
      afterFeedback: Boolean(body.afterFeedback),
    });
    sendJson(res, 200, grade);
  } catch (error) {
    console.error('[grade] failed', error);
    sendJson(res, 500, { error: 'The grading could not finish.' });
  }
};
