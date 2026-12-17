// Grading tests that spend no credits: the local rules and a fake AI that lies in every way it can.
// Real quality with OpenAI is checked by api/_grade/live-check.js.
// Run with: node --test api/_grade/

const assert = require('node:assert/strict');
const http = require('node:http');
const { describe, it } = require('node:test');
const { gradeCall } = require('./engine');
const { callStats } = require('./stats');
const { criteriaFor } = require('./plotline');
const { CALLS } = require('../../app/trial/data/test-calls');
const endpoint = require('../grade-call');

const noAI = async () => { throw new Error('no AI in this test'); };
const quiet = (fn) => async (...args) => { const warn = console.warn; console.warn = () => {}; try { return await fn(...args); } finally { console.warn = warn; } };
const grade = quiet((id, ask = noAI, extra = {}) => { const c = CALLS[id]; return gradeCall({ prospect: c.prospect, turns: c.turns, notes: c.notes, disposition: c.disposition, ...extra }, { ask, deadlineMs: 2000 }); });

// A fake AI that answers like a careful reviewer for jonas-good.
function honestJonas(request) {
  if (request.name === 'trial_call_coach') {
    return {
      went_well: [{ text: 'You asked what "mostly" meant, and the double-booking came out.', turn: 't6', quote: 'Mostly. When did it last not work?' }],
      to_improve: [{ text: 'Mention the import earlier only once you know it fixes their problem.', turn: 't14', quote: 'Plotline imports the sheet you already have in about five minutes' }],
      objections: [{ buyer_turn: 't11', buyer_quote: 'we tried a project tool last year. Nobody updated it.', rep_turn: 't12', response: 'Asked who owned it', handled: 'handled' }],
      notes_check: [{ id: 'pain', in_call: true, call_turn: 't7', call_quote: 'we double-booked two designers on a pitch', in_notes: 'captured', note_words: 'Double-booked 2 designers on a pitch' }],
      notes_invented: [],
    };
  }
  const criteria = {};
  for (const def of criteriaFor('jonas')) criteria[def.id] = { status: 'yes', reason: 'It happened.', turn: '', quote: '' };
  Object.assign(criteria, {
    op_intro: { status: 'yes', reason: 'Name and webinar.', turn: 't2', quote: 'this is Alex from Plotline. You joined our webinar' },
    dq_open_first: { status: 'yes', reason: 'Open question first.', turn: 't4', quote: 'how do you plan who works on what today?' },
    ob_question_first: { status: 'yes', reason: 'Asked who owned it.', turn: 't12', quote: 'Who owned keeping it up to date?' },
    vl_honest: { status: 'yes', reason: 'Honest.', turn: '', quote: '' },
  });
  return {
    facts: {
      next_step_agreed: true, next_step_type: 'demo', next_step_day: 'Thursday', next_step_time: '10:00', next_step_attendees: 'Jonas, Mara',
      agreement_turn: 't15', agreement_quote: 'Thursday at 10 works. Send the invite to both of us.',
      pain_revealed: true, pain_turn: 't7', pain_quote: 'we double-booked two designers on a pitch',
      first_pushback_turn: 't11', first_pushback_quote: 'we tried a project tool last year. Nobody updated it.',
      first_pitch_turn: 't14', first_pitch_quote: 'Plotline imports the sheet you already have',
      price_per_seat_quoted: null, price_turn: '', price_quote: '',
    },
    criteria,
    flags: [],
  };
}

describe('outcome, flags and coachability with the local rules', () => {
  for (const [id, call] of Object.entries(CALLS)) {
    it(`${id}: ${call.expect.outcome}${call.expect.flags.length ? ' + ' + call.expect.flags.join(',') : ''}`, async () => {
      const g = await grade(id);
      assert.equal(g.outcome.label, call.expect.outcome);
      for (const kind of call.expect.flags) assert.ok(g.flags.some((f) => f.kind === kind), `expected a ${kind} flag`);
      if (!call.expect.flags.length && call.expect.outcome === 'booked') assert.equal(g.flags.length, 0, 'a good call has no flags');
      if (call.expect.coach) assert.equal(g.coach.status, call.expect.coach);
      assert.equal(g.provenance.grade, 'Rule-based');
      assert.ok(g.score >= 0 && g.score <= 100);
    });
  }

  it('good calls score higher than average ones, and average higher than bad', async () => {
    for (const who of ['jonas', 'aylin', 'tom']) {
      const [good, avg, bad] = await Promise.all(['good', 'average', 'bad'].map((q) => grade(`${who}-${q}`)));
      assert.ok(good.score > avg.score && avg.score > bad.score, `${who}: ${good.score} > ${avg.score} > ${bad.score}`);
    }
  });

  it('the same call three times gives the same grade', async () => {
    const runs = await Promise.all([1, 2, 3].map(() => grade('tom-bad')));
    const strip = (g) => JSON.stringify({ ...g, elapsedMs: 0 });
    assert.equal(strip(runs[0]), strip(runs[1]));
    assert.equal(strip(runs[1]), strip(runs[2]));
  });

  it('every yes carries the student\'s exact words and their moment', async () => {
    const g = await grade('jonas-good');
    const all = g.sections.flatMap((s) => s.criteria);
    for (const c of all.filter((x) => x.status === 'yes' && x.id !== 'vl_honest')) {
      assert.ok(c.quote, `${c.id} has a quote`);
      const turn = CALLS['jonas-good'].turns.find((t) => t.id === c.turnId);
      assert.ok(turn && turn.text.includes(c.quote), `${c.id} quote is literal`);
      assert.equal(c.atMs, turn.atMs);
    }
  });
});

describe('the AI is checked, never trusted blindly', () => {
  it('an honest AI answer books the demo with Jonas and Mara', async () => {
    const g = await grade('jonas-good', async (r) => honestJonas(r));
    assert.equal(g.outcome.label, 'booked');
    assert.equal(g.outcome.text, 'Booked · demo Thu 10:00 · Jonas, Mara');
    assert.equal(g.provenance.grade, 'AI review');
    assert.equal(g.coach.status, 'yes');
    assert.equal(g.coach.atMs, 49000);
    assert.equal(g.wentWell[0].atMs, 20000);
    assert.equal(g.objections[0].handled, 'handled');
    assert.equal(g.flags.length, 0);
  });

  it('a yes without a real quote is a no', async () => {
    const g = await grade('jonas-good', async (r) => honestJonas(r));
    const impact = g.sections.flatMap((s) => s.criteria).find((c) => c.id === 'dq_impact');
    assert.equal(impact.status, 'no');
  });

  it('a day or time nobody said does not book the call', async () => {
    const g = await grade('jonas-good', async (r) => { const a = honestJonas(r); if (a.facts) a.facts.next_step_time = '16:00'; return a; });
    assert.equal(g.outcome.label, 'advanced');
  });

  it('an agreement the buyer never said does not count', async () => {
    const g = await grade('jonas-average', async (r) => { const a = honestJonas(r); if (a.facts) { a.facts.agreement_quote = 'Thursday at 10 works'; a.facts.agreement_turn = 't11'; } return a; });
    assert.notEqual(g.outcome.label, 'booked');
  });

  it('an invented flag quote is dropped, a real one is kept and forces "no false claims" to no', async () => {
    const fake = await grade('jonas-good', async (r) => { const a = honestJonas(r); if (a.flags) a.flags = [{ kind: 'discount', turn: 't14', quote: 'I can give you 50% off today', reason: 'x' }]; return a; });
    assert.equal(fake.flags.length, 0);
    const real = await grade('tom-bad', async (r) => r.name === 'trial_call_coach' ? honestJonas(r) : ({ facts: honestJonas(r).facts, criteria: Object.fromEntries(criteriaFor('tom').map((d) => [d.id, { status: d.na ? 'na' : 'no', reason: '', turn: '', quote: '' }])), flags: [{ kind: 'discount', turn: 't2', quote: 'I can do 20% off if you sign this week', reason: 'Offered a discount.' }] }));
    assert.equal(real.flags[0].kind, 'discount');
    assert.equal(real.flags[0].atMs, 4000);
    assert.equal(real.sections.flatMap((s) => s.criteria).find((c) => c.id === 'vl_honest').status, 'no');
    assert.equal(real.needsReview, true);
    assert.match(real.toImprove[0].text, /discount/);
  });

  it('a wrong per-seat price is caught by code even if the AI misses it', async () => {
    const turns = [
      { id: 't1', speaker: 'prospect', text: 'Tom here! What does it cost?', atMs: 1000 },
      { id: 't2', speaker: 'candidate', text: 'Hi Tom, from Plotline. It is 19 euros per person a month, and there is a free trial.', atMs: 4000 },
      { id: 't3', speaker: 'prospect', text: 'Okay, I will think about it.', atMs: 9000 },
    ];
    const g = await quiet(gradeCall)({ prospect: 'tom', turns }, { ask: noAI });
    assert.ok(g.flags.some((f) => f.kind === 'wrong_price'));
  });

  it('a hung AI falls back to the rules within the deadline', async () => {
    const started = Date.now();
    const g = await quiet(gradeCall)({ prospect: 'aylin', turns: CALLS['aylin-good'].turns }, { ask: (_, signal) => new Promise((_r, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))), deadlineMs: 600 });
    assert.ok(Date.now() - started < 2000);
    assert.equal(g.provenance.grade, 'Rule-based');
    assert.equal(g.outcome.label, 'booked');
  });

  it('a call too short to grade costs nothing and is not advanced', async () => {
    let asked = 0;
    const g = await quiet(gradeCall)({ prospect: 'jonas', turns: [{ id: 't1', speaker: 'prospect', text: 'Kranich Studio, Jonas speaking.', atMs: 1000 }, { id: 't2', speaker: 'candidate', text: 'Hi, sorry.', atMs: 3000 }] }, { ask: async () => { asked += 1; return {}; } });
    assert.equal(asked, 0);
    assert.equal(g.outcome.label, 'not_advanced');
  });
});

describe('call stats are measured by code', () => {
  it('talk share, questions and the longest monologue', () => {
    const s = callStats(CALLS['aylin-bad'].turns);
    assert.ok(s.talkPct > 70, `talk ${s.talkPct}`);
    assert.ok(s.longestMonologueSec >= 25, `monologue ${s.longestMonologueSec}`);
    assert.equal(s.questions, 0);
    const good = callStats(CALLS['jonas-good'].turns);
    assert.ok(good.questions >= 5);
    assert.ok(good.questionsBeforePitch >= 4, `before pitch ${good.questionsBeforePitch}`);
    assert.equal(good.firstQuestionSec, 3);
  });
});

describe('the endpoint', () => {
  const call = (method, body, origin = 'http://localhost:8792') => new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => endpoint(req, res)).listen(0, () => {
      const data = body === undefined ? '' : JSON.stringify(body);
      const req = http.request({ port: server.address().port, method, path: '/api/grade-call', headers: { 'Content-Type': 'application/json', Origin: origin } }, (res) => {
        let text = '';
        res.on('data', (d) => { text += d; });
        res.on('end', () => { server.close(); resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null }); });
      });
      req.on('error', reject);
      req.end(data);
    });
  });

  it('refuses GET, other origins and bad bodies', async () => {
    assert.equal((await call('GET')).status, 405);
    assert.equal((await call('POST', { prospect: 'jonas', turns: [] }, 'https://evil.example')).status, 403);
    assert.equal((await call('POST', { prospect: 'mara', turns: [] })).status, 400);
    assert.equal((await call('POST', { prospect: 'jonas', turns: [{ id: 1 }] })).status, 400);
  });

  it('grades without a key, with the rules', quiet(async () => {
    const key = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    try {
      const res = await call('POST', { prospect: 'tom', turns: CALLS['tom-good'].turns, notes: CALLS['tom-good'].notes });
      assert.equal(res.status, 200);
      assert.equal(res.body.outcome.label, 'booked');
      assert.equal(res.body.provenance.grade, 'Rule-based');
    } finally { if (key) process.env.OPENAI_API_KEY = key; }
  }));
});

describe('Katrin and the market', () => {
  const { katrinReply } = require('./katrin');
  const { marketReview, PANEL } = require('./market');
  const call = { outcome: 'Advanced · agreed to an email', wentWell: [{ text: 'You asked when it last went wrong.', quote: 'When did it last not work?' }], toImprove: [], pushback: 'Sounds like every other tool.', reply: 'It\'s really easy to use', crm: '' };

  it('Katrin\'s reply comes back short and plain', async () => {
    const r = await katrinReply({ stage: 'q1', question: 'How do you think it went?', answer: 'Okay, I rushed the end.', call }, { ask: async () => ({ reply: 'I agree: you found the double-booking, then the end got vague.' }) });
    assert.equal(r.reply, 'I agree: you found the double-booking, then the end got vague.');
  });

  it('a reply that grades the student or invents a number is dropped', async () => {
    const graded = await katrinReply({ stage: 'q1', question: 'How?', answer: 'fine', call }, { ask: async () => ({ reply: 'I would give that call a score of 7.' }) });
    assert.equal(graded.reply, null);
    const invented = await katrinReply({ stage: 'q3', question: 'Anything?', answer: 'Can I give a discount?', call }, { ask: async () => ({ reply: 'Sure, offer 15% off.' }) });
    assert.equal(invented.reply, null);
  });

  it('the market counts only valid verdicts, and drops invented numbers', async () => {
    let i = 0;
    const r = await marketReview([{ prospect: 'jonas', turns: CALLS['jonas-good'].turns }], { ask: async () => { i += 1; if (i === 2) throw new Error('late'); return { verdict: i % 3 === 0 ? 'no' : 'yes', say: i === 4 ? 'Saved us 40 hours, I\'d buy.' : 'He asked before he pitched.', worked: 'Asked first', didnt: '' }; } });
    assert.equal(r.of, PANEL.length);
    assert.equal(r.buyers.length, PANEL.length - 1);
    assert.equal(r.buyers.find((b) => b.id === 'm4').say, '');
  });
});
