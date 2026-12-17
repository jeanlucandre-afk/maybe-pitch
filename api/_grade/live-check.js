// Checks the grading with real OpenAI on the nine test calls, each graded several times. Spends credits
// (about 2 requests per grading). Never prints the key.
//   node api/_grade/live-check.js            all nine calls, 3 times each
//   node api/_grade/live-check.js 1 tom-bad  one call, once
// Pass: every call gets the outcome and flags a person expects, with the AI (not the fallback), and the
// repeats agree on outcome, flags and coachability.

const fs = require('node:fs');
const path = require('node:path');

for (const file of ['.env.local', '.env']) {
  const full = path.join(__dirname, '..', '..', file);
  if (!fs.existsSync(full)) continue;
  for (const line of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

const { gradeCall } = require('./engine');
const { CALLS } = require('../../app/trial/data/test-calls');

const repeats = Number(process.argv[2]) || 3;
const only = process.argv.slice(3);

(async () => {
  if (!process.env.OPENAI_API_KEY) { console.log('No OPENAI_API_KEY in .env.local: nothing to check.'); process.exit(2); }
  let failed = 0;
  const ids = Object.keys(CALLS).filter((id) => !only.length || only.includes(id));
  await Promise.all(ids.map(async (id) => {
    const call = CALLS[id];
    const runs = [];
    for (let i = 0; i < repeats; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      runs.push(await gradeCall({ prospect: call.prospect, turns: call.turns, notes: call.notes, disposition: call.disposition, afterFeedback: call.prospect !== 'jonas' }));
    }
    const sig = (g) => `${g.outcome.label}|${g.flags.map((f) => f.kind).sort().join(',')}|${g.coach.status}`;
    const problems = [];
    for (const g of runs) {
      if (g.outcome.label !== call.expect.outcome) problems.push(`outcome ${g.outcome.label}`);
      for (const kind of call.expect.flags) if (!g.flags.some((f) => f.kind === kind)) problems.push(`no ${kind} flag`);
      if (!call.expect.flags.length && call.expect.outcome === 'booked' && g.flags.length) problems.push(`flags ${g.flags.map((f) => `${f.kind}: "${f.quote}"`).join('; ')}`);
      if (call.expect.coach && g.coach.status !== call.expect.coach) problems.push(`coach ${g.coach.status}`);
      if (g.fallback.length) problems.push(`fallback: ${g.fallback.join(' · ')}`);
    }
    const sigs = [...new Set(runs.map(sig))];
    if (sigs.length > 1) problems.push(`repeats disagree: ${sigs.join(' / ')}`);
    const scores = runs.map((g) => g.score);
    const times = runs.map((g) => (g.elapsedMs / 1000).toFixed(1));
    if (problems.length) failed += 1;
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${id.padEnd(14)} ${runs[0].outcome.text.padEnd(38)} score ${scores.join('/')} · flags ${runs[0].flags.map((f) => f.kind).join(',') || '-'} · coach ${runs[0].coach.status} · ${times.join('/')} s${problems.length ? `\n     ${[...new Set(problems)].join('\n     ')}` : ''}`);
    if (process.env.SHOW) console.log(JSON.stringify(runs[0], null, 1));
  }));
  console.log(failed ? `${failed} call(s) failed` : 'All calls as expected.');
  process.exit(failed ? 1 : 0);
})();
