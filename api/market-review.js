// Market review for the employer's candidate page (app/trial/js/employer.js): simulated ICP buyers judge the hour.
// POST { calls: [{ prospect, turns }] } -> { buyers: [{ role, verdict, say, worked, didnt }], of, available }
// Without the AI: { available: false } and the page shows its labelled sample instead.

const { marketReview } = require('./_grade/market');
const { guard, parseTurns, sendJson, PROSPECTS } = require('./_grade/http');

module.exports = async (req, res) => {
  const body = await guard(req, res, 10);
  if (!body) return;
  const calls = Array.isArray(body.calls) ? body.calls.slice(0, 3).map((c) => ({ prospect: c && c.prospect, turns: parseTurns(c && c.turns) })) : [];
  if (!calls.length || calls.some((c) => !PROSPECTS.includes(c.prospect) || !c.turns || !c.turns.length)) return sendJson(res, 400, { error: 'Send { calls: [{ prospect, turns }] }' });
  if (!process.env.OPENAI_API_KEY) return sendJson(res, 200, { available: false, reason: 'not_configured' });
  try {
    const result = await marketReview(calls);
    sendJson(res, 200, { available: result.buyers.length >= 3, ...result });
  } catch (error) {
    console.warn('[market] unavailable:', error.message);
    sendJson(res, 200, { available: false, reason: 'unavailable' });
  }
};
