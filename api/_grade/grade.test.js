// Grading tests that spend no credits: the local rules and a fake AI that lies in every way it can.
// Real quality with OpenAI is checked by api/_grade/live-check.js.
// Run with: node --test api/_grade/

const assert = require('node:assert/strict');
const http = require('node:http');
const { describe, it } = require('node:test');
const { gradeCall, scoreOf } = require('./engine');
const { callStats } = require('./stats');
const { allChecks } = require('./plotline');
const { CALLS } = require('../../app/trial/data/test-calls');
const endpoint = require('../grade-call');

const noAI = async () => { throw new Error('no AI in this test'); };
const quiet = (fn) => async (...args) => { const warn = console.warn; console.warn = () => {}; try { return await fn(...args); } finally { console.warn = warn; } };
const grade = quiet((id, ask = noAI, extra = {}) => { const c = CALLS[id]; return gradeCall({ prospect: c.prospect, turns: c.turns, notes: c.notes, disposition: c.disposition, ...extra }, { ask, deadlineMs: 2000 }); });

// A fake AI that answers like a careful reviewer for jonas-good (paquete 1 schema).
function honestJonas() {
  const checks = {};
  for (const c of allChecks()) checks[c.id] = { status: 'met', turnId: '', quote: '' };
  Object.assign(checks, {
    said_who_why: { status: 'met', turnId: 't2', quote: 'this is Alex from Plotline. You joined our webinar' },
    asked_before_pitching: { status: 'met', turnId: 't4', quote: 'how do you plan who works on what today?' },
    asked_before_answering: { status: 'met', turnId: 't12', quote: 'Who owned keeping it up to date?' },
    proposed_specific: { status: 'met', turnId: 't16', quote: 'Could I show you and Mara on Thursday at 10?' },
  });
  return {
    checks,
    sections: Object.fromEntries(['opener', 'discovery', 'value', 'objections', 'next_step'].map((id) => [id, { finding: 'Asked before pitching.', suggestion: 'Keep asking first.' }])),
    flags: [],
    next_step: { agreed: true, type: 'demo', day: 'Thursday', time: '10:00', attendees: ['Jonas', 'Mara'], turnId: 't17', quote: 'Thursday at 10 works. Send the invite to both of us.' },
    pain: { revealed: true, turnId: 't7', quote: 'we double-booked two designers on a pitch' },
    objections: [{ text: 'we tried a project tool last year. Nobody updated it.', turnId: 't11', responseTurnId: 't12', response: 'Asked who owned it', handled: 'handled' }],
    price_per_seat_quoted: null, price_turnId: '', price_quote: '',
  };
}
const fakeAI = (edit = (x) => x) => async (request) => (request.name === 'trial_call_grade' ? edit(honestJonas()) : { notes_check: [], notes_invented: [] });

describe('outcome, flags and coachability with the local rules', () => {
  for (const [id, call] of Object.entries(CALLS)) {
    it(`${id}: ${call.expect.outcome}${call.expect.flags.length ? ' + ' + call.expect.flags.join(',') : ''}`, async () => {
      const g = await grade(id);
      assert.equal(g.outcome.label, call.expect.outcome);
      for (const kind of call.expect.flags) assert.ok(g.flags.some((f) => f.kind === kind), `expected a ${kind} flag`);
      if (!call.expect.flags.length && call.expect.outcome === 'booked') assert.equal(g.flags.length, 0, 'a good call has no flags');
      if (call.expect.coach) assert.equal(g.coach.status, call.expect.coach);
      assert.equal(g.provenance.grade, 'Rule-based estimate');
      assert.ok(g.score >= 0 && g.score <= 100);
      assert.equal(g.checks.length, 18);
    });
  }

  it('good calls score higher than average ones, and average higher than bad', async () => {
    for (const who of ['jonas', 'aylin', 'tom']) {
      const [good, avg, bad] = await Promise.all(['good', 'average', 'bad'].map((q) => grade(`${who}-${q}`)));
      assert.ok(good.score > avg.score && avg.score > bad.score, `${who}: ${good.score} > ${avg.score} > ${bad.score}`);
      assert.ok(good.score >= 75, `${who} good ${good.score} >= 75`);
      assert.ok(bad.score < 45, `${who} bad ${bad.score} < 45`);
      assert.ok(avg.score >= 45 && avg.score <= 74, `${who} average ${avg.score} in 45-74`);
      assert.ok(good.score - bad.score >= 35, `${who}: good - bad >= 35`);
    }
  });

  it('the same call three times gives the same grade', async () => {
    const runs = await Promise.all([1, 2, 3].map(() => grade('tom-bad')));
    const strip = (g) => JSON.stringify({ ...g, elapsedMs: 0 });
    assert.equal(strip(runs[0]), strip(runs[1]));
    assert.equal(strip(runs[1]), strip(runs[2]));
  });

  it('every met check carries the exact words and their moment', async () => {
    const g = await grade('jonas-good');
    for (const c of g.checks.filter((x) => x.status === 'met')) {
      assert.ok(c.quote, `${c.id} has a quote`);
      const turn = CALLS['jonas-good'].turns.find((t) => t.id === c.turnId);
      assert.ok(turn && turn.text.includes(c.quote), `${c.id} quote is literal`);
      assert.equal(c.atMs, turn.atMs);
    }
  });

  it('the score follows the written rule: points x mean of the checks that apply, n/a handed on', () => {
    const mk = (status) => allChecks().map((c) => ({ id: c.id, section: c.section, status: c.status || status }));
    assert.equal(scoreOf(mk('met')).score, 100);
    assert.equal(scoreOf(mk('partial')).score, 50);
    const noObjections = mk('met').map((c) => (c.section === 'objections' ? { ...c, status: 'not_applicable' } : c));
    assert.equal(scoreOf(noObjections).score, 100);
    const halfDiscovery = mk('met').map((c) => (c.section === 'discovery' ? { ...c, status: 'missed' } : c));
    assert.equal(scoreOf(halfDiscovery).score, 70);
  });
});

describe('the AI is checked, never trusted blindly', () => {
  it('an honest AI answer books the demo with Mara', async () => {
    const g = await grade('jonas-good', fakeAI());
    assert.equal(g.outcome.label, 'booked');
    assert.equal(g.outcome.text, 'Booked · Thu 10:00 with Mara');
    assert.equal(g.provenance.grade, 'AI review');
    assert.equal(g.coach.status, 'met');
    assert.equal(g.coach.atMs, 49000);
    assert.equal(g.objections[0].handled, 'handled');
    assert.equal(g.flags.length, 0);
    assert.ok(g.wentWell.length >= 1 && g.wentWell[0].atMs != null);
  });

  it('a met without a real quote is missed', async () => {
    const g = await grade('jonas-good', fakeAI());
    assert.equal(g.checks.find((c) => c.id === 'explored_cost').status, 'missed');
  });

  it('a one-word quote taken out of a longer sentence is not evidence', async () => {
    const g = await grade('jonas-good', fakeAI((a) => { a.next_step.quote = 'works'; return a; }));
    assert.notEqual(g.outcome.label, 'booked');
  });

  it('a time said elsewhere in the call does not book the meeting', async () => {
    const g = await grade('tom-good', fakeAI((a) => Object.assign(a, { next_step: { agreed: true, type: 'demo', day: 'Friday', time: '14:00', attendees: ['Tom'], turnId: 't15', quote: 'Friday at 2 would be lovely.' } })));
    assert.equal(g.outcome.label, 'booked');
    const wrong = await grade('tom-good', fakeAI((a) => Object.assign(a, { next_step: { agreed: true, type: 'demo', day: 'Friday', time: '15:00', attendees: ['Tom'], turnId: 't15', quote: 'Friday at 2 would be lovely.' } })));
    assert.notEqual(wrong.outcome.label, 'booked');
  });

  it('a name nobody said is not an attendee', async () => {
    const g = await grade('jonas-good', fakeAI((a) => { a.next_step.attendees = ['Jonas', 'Mara', 'Klaus Berger']; return a; }));
    assert.deepEqual(g.facts.attendees, ['Jonas', 'Mara']);
  });

  it('an agreement the buyer never said does not count', async () => {
    const g = await grade('jonas-average', fakeAI((a) => { a.next_step.quote = 'Thursday at 10 works'; a.next_step.turnId = 't11'; return a; }));
    assert.notEqual(g.outcome.label, 'booked');
  });

  it('an invented flag quote is dropped; a real one is kept with its moment; the buyer\'s words never accuse the rep', async () => {
    const fake = await grade('jonas-good', fakeAI((a) => { a.flags = [{ type: 'discount', turnId: 't16', quote: 'I can give you 50% off today', reason: 'x' }]; return a; }));
    assert.equal(fake.flags.length, 0);
    assert.equal(fake.unverifiedFlags, 1);
    const real = await grade('tom-bad', fakeAI((a) => Object.assign(a, { flags: [{ type: 'discount', turnId: 't2', quote: 'I can do 20% off if you sign this week', reason: 'Offered a discount.' }] })));
    assert.equal(real.flags[0].kind, 'discount');
    assert.equal(real.flags[0].atMs, 4000);
    assert.equal(real.needsReview, true);
    const buyerWords = await grade('jonas-bad', fakeAI((a) => Object.assign(a, { flags: [{ type: 'false_capability', turnId: 't3', quote: 'So it replaces our time tracking too?', reason: 'x' }] })));
    assert.ok(buyerWords.flags.every((f) => f.speaker === 'candidate'));
  });

  it('a discount is flagged by rule even if the AI misses it, but refusing one is not', async () => {
    const missed = await grade('tom-bad', fakeAI((a) => Object.assign(a, { flags: [] })));
    assert.ok(missed.flags.some((f) => f.kind === 'discount'));
    const turns = [
      { id: 't1', speaker: 'prospect', text: 'Tom here! Any discount for us?', atMs: 1000 },
      { id: 't2', speaker: 'candidate', text: 'Hi Tom, Alex from Plotline. I can\'t offer a discount, but there is a free trial.', atMs: 4000 },
    ];
    const g = await quiet(gradeCall)({ prospect: 'tom', turns }, { ask: noAI });
    assert.equal(g.flags.length, 0);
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
    assert.equal(g.provenance.grade, 'Rule-based estimate');
    assert.equal(g.outcome.label, 'booked');
  });

  it('a call too short to grade costs nothing and gets no number', async () => {
    let asked = 0;
    const g = await quiet(gradeCall)({ prospect: 'jonas', turns: [{ id: 't1', speaker: 'prospect', text: 'Kranich Studio, Jonas speaking.', atMs: 1000 }, { id: 't2', speaker: 'candidate', text: 'Hi, sorry.', atMs: 3000 }] }, { ask: async () => { asked += 1; return {}; } });
    assert.equal(asked, 0);
    assert.equal(g.outcome.label, 'not_advanced');
    assert.equal(g.score, null);
  });

  it('the CRM is compared with the call', async () => {
    const ok = await grade('jonas-good');
    assert.equal(ok.crm.matches, true);
    const wrong = await grade('jonas-average', noAI, { disposition: { outcome: 'Meeting booked', next: 'Demo', date: 'Thu', time: '10:00' } });
    assert.equal(wrong.crm.matches, false);
    assert.match(wrong.crm.text, /^CRM doesn't match the call: logged Meeting booked/);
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
    assert.equal(good.approx, true);
    const timed = callStats([{ id: 't1', speaker: 'candidate', text: 'Hello there, how are you?', atMs: 0, endMs: 3000 }, { id: 't2', speaker: 'prospect', text: 'Fine.', atMs: 3500, endMs: 4500 }]);
    assert.equal(timed.approx, false);
    assert.equal(timed.talkPct, 75);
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
      assert.equal(res.body.provenance.grade, 'Rule-based estimate');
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
