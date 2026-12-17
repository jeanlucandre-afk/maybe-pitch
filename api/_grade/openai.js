// The OpenAI request for grading, Katrin and the market review, with no dependencies. The key never leaves
// the server. Strict JSON schema and temperature 0, so the same call gets the same answer as far as the model allows.

const OPENAI_RESPONSES = 'https://api.openai.com/v1/responses';
let temperatureSupported = process.env.OPENAI_GRADE_TEMPERATURE !== 'off';

const model = () => process.env.OPENAI_GRADE_MODEL || process.env.OPENAI_REVIEW_MODEL || 'gpt-6.1-terra';

// What the requests of this process spent, from the usage OpenAI reports (for the test scripts' spend cap).
// Dollars per million tokens, from api/_review/eval.js (OpenAI pricing, 2026-11-02); Fast mode costs double.
const PRICES = { 'gpt-6.1-terra': { input: 1, cached: 0.05, output: 5 }, 'gpt-6-luna': { input: 0.1, cached: 0.01, output: 0.5 } };
const usage = { requests: 0, input: 0, cached: 0, output: 0, dollars: 0 };
function count(body, data) {
  const u = data.usage || {};
  const cached = (u.input_tokens_details && u.input_tokens_details.cached_tokens) || 0;
  const price = PRICES[body.model] || PRICES['gpt-6.1-terra'];
  const tier = body.service_tier === 'fast' ? 2 : 1;
  usage.requests += 1;
  usage.input += u.input_tokens || 0;
  usage.cached += cached;
  usage.output += u.output_tokens || 0;
  usage.dollars += (tier * (((u.input_tokens || 0) - cached) * price.input + cached * price.cached + (u.output_tokens || 0) * price.output)) / 1e6;
}
const spend = () => ({ ...usage, dollars: Math.round(usage.dollars * 1000) / 1000 });

async function post(body, signal) {
  return fetch(OPENAI_RESPONSES, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify(body),
  });
}

async function askJSON({ name, instructions, input, schema, maxTokens = 2500, cacheKey = 'maybe-trial-grade' }, signal) {
  if (!process.env.OPENAI_API_KEY) throw new Error('Missing OPENAI_API_KEY');
  const body = {
    model: model(),
    reasoning: { effort: process.env.OPENAI_GRADE_EFFORT || 'none' },
    service_tier: process.env.OPENAI_GRADE_TIER || process.env.OPENAI_REVIEW_TIER || 'fast',
    instructions,
    input,
    store: false,
    max_output_tokens: maxTokens,
    prompt_cache_key: cacheKey,
    text: { verbosity: 'low', format: { type: 'json_schema', name, schema, strict: true } },
  };
  if (temperatureSupported) body.temperature = 0;

  let response = await post(body, signal);
  if (!response.ok && response.status === 400 && temperatureSupported) {
    const detail = await response.text();
    if (/temperature/i.test(detail)) {
      // Some reasoning models refuse a temperature: drop it once and remember.
      temperatureSupported = false;
      delete body.temperature;
      response = await post(body, signal);
    } else {
      throw new Error(`OpenAI answered 400: ${detail.replace(/sk-[\w*-]+/g, '[key]').slice(0, 300)}`);
    }
  }
  // This message only reaches the server log, never the screen.
  if (!response.ok) {
    const detail = (await response.text()).replace(/sk-[\w*-]+/g, '[key]').slice(0, 300);
    throw new Error(`OpenAI answered ${response.status}: ${detail}`);
  }
  const data = await response.json();
  count(body, data);
  if (data.status === 'incomplete') throw new Error('OpenAI cut the answer short');
  const text = (data.output || [])
    .flatMap((item) => (item.type === 'message' ? item.content || [] : []))
    .find((part) => part.type === 'output_text')?.text;
  if (!text) throw new Error('OpenAI returned no text');
  return JSON.parse(text);
}

// Guarantees the limit even if the request hangs and ignores the signal.
function withDeadline(work, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return Promise.race([
    work(controller.signal),
    new Promise((_, reject) => controller.signal.addEventListener('abort', () => reject(new Error('deadline')), { once: true })),
  ]).finally(() => clearTimeout(timer));
}

module.exports = { askJSON, withDeadline, model, spend };
