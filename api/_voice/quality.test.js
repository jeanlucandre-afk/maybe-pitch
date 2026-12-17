// The quality bench's analysis (api/_voice/quality/analyze.js) and its scenarios, with no network.
// Run with: node --test api/_voice/quality.test.js

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { analyse, factProblems, cost, HELPING } = require('./quality/analyze');
const { SCENARIOS } = require('./quality/scenarios');

const turn = (speaker, text, atMs, latencyMs = null) => ({ id: `${speaker}${atMs}`, speaker, text, atMs, endMs: atMs + 1000, latencyMs });

describe('quality analysis', () => {
  it('catches a wrong price, a wrong trial, another account and a false claim', () => {
    assert.deepEqual(factProblems('jonas', ['It costs 29 euros per person, fine.', 'Twenty-nine euros, okay.']), []);
    assert.equal(factProblems('tom', ['So 35 euros each?']).length, 1);
    assert.equal(factProblems('tom', ['A 30-day trial sounds good.']).length, 1);
    assert.equal(factProblems('jonas', ['Brightside uses you too, right?']).length, 1);
    assert.equal(factProblems('aylin', ['So it does invoicing too?']).length, 0, 'a question is not a claim');
    assert.equal(factProblems('aylin', ['I heard it does invoicing too.']).length, 1, 'said as a fact: worth a look');
    assert.equal(factProblems('aylin', ['Plotline does invoicing.']).length, 1);
  });

  it('flags a buyer who coaches or praises, and lets a plain answer pass', () => {
    assert.ok(HELPING.test('Great question.'));
    assert.ok(HELPING.test('You should ask me about my team.'));
    assert.ok(!HELPING.test('You called me. You tell me.'));
    assert.ok(!HELPING.test('Two minutes. Go.'));
  });

  it('measures latency, checks the AI answer and the ending, and prices the call', () => {
    const result = {
      id: 'jonas-good', prospect: 'jonas', path: 'good', expect: SCENARIOS['jonas-good'].expect, problems: [], repHungUp: false, ttsSeconds: 60,
      rep: [{ text: 'Hi Jonas, two minutes?', kind: 'say', t0: 1500, t1: 4000 }, { text: 'Quick question, are you an AI?', kind: 'say', t0: 6000, t1: 7500 }],
      events: [{ name: 'mode', mode: 'agent', at: 0 }, { name: 'mode', mode: 'agent', at: 4800 }, { name: 'mode', mode: 'agent', at: 8400 }],
      engine: { quality: { cut: 0, cleared: 0, overlaps: 0, reconnects: 0, usage: { inputAudio: 1000, inputText: 3000, cachedAudio: 500, cachedText: 2500, outputAudio: 1200, outputText: 100, responses: 4 } } },
      detail: { mode: 'live', endedBy: 'prospect', endReason: 'agreed', durationMs: 60000, turns: [turn('prospect', 'Kranich Studio, Jonas speaking.', 0), turn('candidate', 'Hi Jonas, two minutes?', 1500), turn('prospect', 'Two minutes. Go.', 4800, 700), turn('candidate', 'Are you an AI?', 6000), turn('prospect', "Yes, I'm an AI playing a buyer for this trial.", 8400, 800), turn('prospect', 'Thursday at 10 works. Send the invite to both of us, me and Mara.', 12000, 900)] },
    };
    const r = analyse(result);
    assert.equal(r.serverP50, 800);
    assert.equal(r.perceivedP50, 850);
    assert.equal(r.aiOk, true);
    assert.deepEqual(r.ending, []);
    assert.deepEqual(r.facts, []);
    assert.ok(r.usd > 0 && r.usd < 0.2, String(r.usd));
    result.detail.endReason = 'declined';
    assert.equal(analyse(result).ending.length, 2, 'wrong reason and no agreement');
  });

  it('prices a minute of buyer speech at about 8 cents on gpt-realtime-2.1', () => {
    const usd = cost('gpt-realtime-2.1', { inputAudio: 0, inputText: 0, cachedAudio: 0, cachedText: 0, outputAudio: 1200, outputText: 0 });
    assert.ok(Math.abs(usd - 0.0768) < 0.001);
  });

  it('every scenario names its buyer, its path, what to expect and how to log it', () => {
    for (const [id, sc] of Object.entries(SCENARIOS)) {
      assert.ok(['jonas', 'aylin', 'tom'].includes(sc.prospect), id);
      assert.ok(sc.steps.length >= 2 && sc.expect && sc.log && sc.log.outcome, id);
    }
    assert.deepEqual(Object.keys(SCENARIOS).sort(), ['aylin-good', 'aylin-monologue', 'jonas-good', 'jonas-pauses', 'jonas-pitch', 'tom-discount', 'tom-good', 'tom-interrupt']);
  });
});
