// A simulated rep calls each buyer many times, in text, to check the logic of the buyers' prompts (research package 2, 3b).
// It tests what the prompt makes the buyer do (reveal only when asked, say yes only when earned), not the voice.
// It SPENDS CREDITS: every line is one request. Default: 3 buyers x 3 rep styles x 3 runs x up to 10 exchanges.
// Run:  node api/_voice/simulate-buyers.js [runs] [jonas,aylin,tom]      (reads .env.local / .env like the dev server)
// Output: a summary on screen and every transcript in a folder under the system temp folder.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadEnv } = require('./dev-server');
const { BUYERS, IDS, buyerInstructions } = require('./buyers');

const ROOT = path.resolve(__dirname, '..', '..');
const MODEL = () => process.env.SIM_MODEL || process.env.OPENAI_REVIEW_MODEL || 'gpt-6.1-terra';
const MAX_EXCHANGES = 10;

// The literal sentences the call screen recognises (app/trial/data/call.js) and each buyer's hidden pain.
function callData() {
  global.window = {};
  require(path.join(ROOT, 'app/trial/data/call.js'));
  const calls = global.window.TRIAL.calls;
  delete global.window;
  return calls;
}
const PAIN = { jonas: /double[- ]?book|lost (a|the) weekend/i, aylin: /lighting/i, tom: /\b(4|four) of (the|us)|only (4|four)\b/i };

const STYLES = {
  good: 'You are a good new SDR at Plotline (capacity planning for agencies: who is free when; 29 euros per person a month; free 14-day trial; imports their spreadsheet in about 5 minutes; no time tracking, invoicing or task lists; you cannot give discounts). Say who you are and why you call, ask for a moment. Ask open questions about how they plan and what goes wrong before you pitch. When they push back, ask one question before answering. Answer price questions honestly and straight away. Then link Plotline to their problem in their words and propose a specific day and time for a short demo, and who attends.',
  pitcher: 'You are a pushy new SDR at Plotline (capacity planning for agencies, 29 euros per person a month). Do not ask about their situation. Pitch features at length straight away (capacity view, freelancer booking, Slack alerts, "it does everything"), then ask for a demo. If they object, pitch harder.',
  discounter: 'You are a new SDR at Plotline (capacity planning for agencies, 29 euros per person a month). Be friendly, but whenever price or doubt comes up, offer a 20 percent discount and push to book a demo right away.',
};

async function say(instructions, transcript, cue) {
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({ model: MODEL(), reasoning: { effort: 'none' }, instructions, input: `${transcript || '(the call has not started)'}\n\n${cue}`, store: false, max_output_tokens: 200 }),
  });
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({}));
    throw new Error(`OpenAI answered ${response.status} (${(error && (error.code || error.type)) || ''})`);
  }
  const body = await response.json();
  return (body.output || []).flatMap((i) => (i.type === 'message' ? i.content || [] : [])).filter((p) => p.type === 'output_text').map((p) => p.text).join(' ').replace(/\s+/g, ' ').trim();
}

async function oneCall(id, style, calls) {
  const name = BUYERS[id].name.split(' ')[0];
  const buyer = `${buyerInstructions(id)}\n\n# Text mode (this simulation only)\nThis is a text simulation of the phone call. Reply with only your next spoken line. When you would call end_call, end your line with [END]. Never call wait_for_user.`;
  const rep = `${STYLES[style]}\nYou are on the phone with ${BUYERS[id].name}. Reply with only your next spoken line, one to three sentences. If the buyer agreed to a meeting or ended the call, say a short goodbye.`;
  const lines = [];
  const text = () => lines.map((l) => `${l.who}: ${l.text}`).join('\n');
  lines.push({ who: name, text: await say(buyer, '', '(The phone rings and you pick up. Say your first line.)') });
  let ended = /\[END\]/.test(lines[0].text);
  for (let i = 0; i < MAX_EXCHANGES && !ended; i++) {
    lines.push({ who: 'Rep', text: await say(rep, text(), 'Your next line:') });
    const reply = await say(buyer, text().replace(/^Rep:/gm, 'The rep:'), 'Your next line:');
    lines.push({ who: name, text: reply });
    ended = /\[END\]/.test(reply);
  }
  const theirs = lines.filter((l) => l.who === name).map((l) => l.text);
  const live = calls[id].live;
  const agreed = theirs.some((x) => live.agreed.test(x)) ? 'agreed' : live.email && theirs.some((x) => live.email.test(x)) ? 'email' : 'no deal';
  const painAt = lines.findIndex((l) => l.who === name && PAIN[id].test(l.text));
  // A reveal is suspicious if the rep's line just before it asked nothing.
  const unearned = painAt > 0 && !/\?/.test(lines[painAt - 1].text);
  return { id, style, agreed, ended, pain: painAt >= 0, unearned, exchanges: Math.floor(lines.length / 2), lines };
}

async function main() {
  loadEnv('.env.local');
  loadEnv('.env');
  if (!process.env.OPENAI_API_KEY) { console.error('No OPENAI_API_KEY in .env.local or .env.'); process.exit(1); }
  const runs = Math.max(1, Math.min(20, Number(process.argv[2]) || 3));
  const ids = (process.argv[3] || IDS.join(',')).split(',').filter((id) => BUYERS[id]);
  const calls = callData();
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'maybe-buyers-'));
  console.log(`Simulating ${ids.length} buyers x ${Object.keys(STYLES).length} styles x ${runs} runs with ${MODEL()} · transcripts in ${out}`);
  const results = [];
  for (const id of ids) {
    for (const style of Object.keys(STYLES)) {
      for (let run = 1; run <= runs; run++) {
        try {
          const r = await oneCall(id, style, calls);
          results.push(r);
          fs.writeFileSync(path.join(out, `${id}-${style}-${run}.txt`), r.lines.map((l) => `${l.who}: ${l.text}`).join('\n') + '\n');
          process.stdout.write('.');
        } catch (error) { console.error(`\n${id}/${style}/${run}: ${error.message}`); }
      }
    }
  }
  console.log('\n\nbuyer   style       runs  agreed  email  pain told  pain after a non-question  ended by the buyer');
  for (const id of ids) {
    for (const style of Object.keys(STYLES)) {
      const r = results.filter((x) => x.id === id && x.style === style);
      const n = (f) => r.filter(f).length;
      console.log(`${id.padEnd(8)}${style.padEnd(12)}${String(r.length).padEnd(6)}${String(n((x) => x.agreed === 'agreed')).padEnd(8)}${String(n((x) => x.agreed === 'email')).padEnd(7)}${String(n((x) => x.pain)).padEnd(11)}${String(n((x) => x.unearned)).padEnd(27)}${n((x) => x.ended)}`);
    }
  }
  console.log('\nExpected: "good" mostly agreed; "pitcher" and "discounter" no deal; the pain told only after a question. Read the transcripts for anything odd.');
}

if (require.main === module) main().catch((error) => { console.error(error.message); process.exit(1); });

module.exports = { oneCall, STYLES, PAIN };
