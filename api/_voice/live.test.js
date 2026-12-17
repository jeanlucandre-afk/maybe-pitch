// The GPT-Live engine (assets/voice/buyer-live.js) and its session endpoint (api/live-session.js), with no credits spent:
// a fake page (RTCPeerConnection, microphone and speakers with levels the test sets, fetch, clock) and a fake OpenAI.
// Run with: node --test api/_voice/live.test.js

const { afterEach, beforeEach, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const LIVE = fs.readFileSync(path.join(ROOT, 'assets/voice/buyer-live.js'), 'utf8');
const REALTIME = fs.readFileSync(path.join(ROOT, 'assets/voice/buyer-call.js'), 'utf8');
const flush = async (n = 30) => { for (let i = 0; i < n; i++) await new Promise((ok) => setImmediate(ok)); };

function fakeClock() {
  let now = 1000, seq = 0;
  const timers = new Map();
  const add = (fn, ms, every) => { const id = ++seq; timers.set(id, { fn, at: now + Math.max(0, ms || 0), every }); return id; };
  return {
    now: () => now,
    setTimeout: (fn, ms) => add(fn, ms, 0),
    setInterval: (fn, ms) => add(fn, ms, Math.max(1, ms || 1)),
    clear: (id) => { timers.delete(id); },
    async advance(ms) {
      const end = now + ms;
      for (;;) {
        let next = null;
        for (const [id, t] of timers) if (t.at <= end && (!next || t.at < next[1].at)) next = [id, t];
        if (!next) break;
        const [id, t] = next;
        now = Math.max(now, t.at);
        if (t.every) t.at = now + t.every; else timers.delete(id);
        t.fn();
        await flush(2);
      }
      now = end;
      await flush(5);
    },
  };
}

function page({ search = '?engine=live', session = { status: 200, body: { sdp: 'answer-sdp', buyerVersion: '2026-12-17-live0001' } }, mic = 'ok', withRealtime = false, echo = 0 } = {}) {
  const clock = fakeClock();
  const fetches = [], sent = [], warnings = [];
  const state = { pcs: [], channels: [], micLevel: 0, remoteLevel: 0, echo };
  const track = { enabled: true, stop() { this.stopped = true; } };
  const probe = { enabled: true, stop() {} };
  class FakeChannel {
    constructor() { this.readyState = 'connecting'; state.channels.push(this); }
    send(text) { if (this.readyState !== 'open') throw new Error('closed'); sent.push(JSON.parse(text)); }
    close() { this.readyState = 'closed'; }
  }
  class FakePC {
    constructor() { this.connectionState = 'new'; state.pcs.push(this); }
    createDataChannel() { return new FakeChannel(); }
    addTrack() {}
    async createOffer() { return { sdp: 'v=0 offer' }; }
    async setLocalDescription() {}
    async setRemoteDescription(d) { this.remote = d; }
    close() { this.closed = true; }
  }
  class FakeAudio { constructor() { this.paused = true; this.muted = false; this.srcObject = null; } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } }
  const reply = (a) => ({ ok: a.status < 300, status: a.status, json: async () => a.body || {} });
  const sandbox = {
    console: { ...console, warn: (...a) => warnings.push(a.join(' ')), info() {}, debug() {} },
    location: { search, hash: '' },
    URLSearchParams, AbortController, Promise, JSON, Math, Map, Set, Array, Object, String, Number, Error, Date, Float32Array,
    performance: { now: clock.now },
    setTimeout: clock.setTimeout, clearTimeout: clock.clear, setInterval: clock.setInterval, clearInterval: clock.clear,
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    RTCPeerConnection: FakePC, Audio: FakeAudio,
    // the microphone reads 0 while its track is disabled, as in a browser; its copy (clone) is never disabled by the engine.
    // With echo (state.echo), what the speakers play comes back into the microphone at that share.
    AudioContext: class { constructor() { this.state = 'running'; } resume() { return Promise.resolve(); } close() { return Promise.resolve(); } createAnalyser() { const heard = () => state.micLevel + (state.echo || 0) * state.remoteLevel; const a = { fftSize: 0, src: null, getFloatTimeDomainData: (arr) => arr.fill(a.src === 'remote' ? state.remoteLevel : a.src === 'probe' ? (probe.enabled ? heard() : 0) : track.enabled ? heard() : 0) }; return a; } createMediaStreamSource(stream) { return { connect(an) { an.src = stream.kind; } }; } },
    navigator: { mediaDevices: { getUserMedia: async () => { if (mic !== 'ok') throw Object.assign(new Error(mic), { name: mic }); probe.enabled = track.enabled; return { kind: 'mic', getAudioTracks: () => [track], getTracks: () => [track], clone: () => ({ kind: 'probe', getAudioTracks: () => [probe], getTracks: () => [probe] }) }; } } },
    fetch: async (url, init) => {
      fetches.push({ url, body: init && init.body ? JSON.parse(init.body) : null });
      if (String(url).startsWith('/api/live-session') && session === 'hang') return new Promise((_, no) => init.signal.addEventListener('abort', () => no(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
      if (String(url).startsWith('/api/live-session')) return reply(session);
      if (String(url).startsWith('/api/realtime-session')) return reply({ status: 200, body: { value: 'ek_test' } });
      throw new TypeError('network');
    },
    document: { addEventListener() {} },
    addEventListener() {},
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  if (withRealtime) vm.runInContext(REALTIME, sandbox);
  vm.runInContext(LIVE, sandbox);
  const events = [];
  const on = new Proxy({}, { get: (_, name) => (...args) => events.push({ name, args }) });
  const of = (name) => events.filter((e) => e.name === name).map((e) => JSON.parse(JSON.stringify(e.args)));
  const channel = () => state.channels[state.channels.length - 1];
  const pc = () => state.pcs[state.pcs.length - 1];
  const p = {
    clock, track, fetches, sent, warnings, state, events, of, channel, sandbox,
    sentOf: (type) => sent.filter((e) => e.type === type),
    told: () => sent.filter((e) => e.type === 'session.instructions.append').map((e) => e.content),
    start(opts) { return sandbox.MAYBE_VOICE.start({ prospect: 'jonas', on, wrapMs: 60000, maxMs: 90000, monologueMs: 40000, quietMs: 8000, silentMs: 12000, ...opts }); },
    async open() { await flush(); pc().ontrack({ streams: [{ kind: 'remote' }] }); const c = channel(); c.readyState = 'open'; c.onopen(); await flush(); },
    async server(event) { channel().onmessage({ data: JSON.stringify(event) }); await flush(3); },
    // the buyer speaks: sound in the speakers and the words (start_ms on the session clock)
    async buyer(text, ms = 1200) { state.remoteLevel = 0.1; await p.server({ type: 'session.output_transcript.delta', delta: ` ${text}` }); await clock.advance(ms); state.remoteLevel = 0; },
    async student(text, ms = 1500, startMs) { state.micLevel = 0.1; await clock.advance(ms); state.micLevel = 0; await p.server({ type: 'session.input_transcript.delta', delta: ` ${text}`, ...(startMs != null ? { start_ms: startMs, end_ms: startMs + 200 } : {}) }); },
  };
  return p;
}
async function connected(opts) {
  const p = page(opts);
  const call = p.start();
  await p.open();
  await p.server({ type: 'session.started' });
  await p.buyer('Kranich Studio, Jonas speaking.');
  await p.clock.advance(600);
  return { p, call };
}

describe('GPT-Live engine (buyer-live.js)', () => {
  it('dials through /api/live-session with the SDP offer, and the buyer picks up at the first sound', async () => {
    const p = page();
    p.start();
    await p.open();
    assert.equal(p.fetches[0].url, '/api/live-session?prospect=jonas');
    assert.deepEqual(p.fetches[0].body, { sdp: 'v=0 offer' });
    assert.equal(p.of('pickup').length, 0, 'no pick-up before a sound');
    p.state.remoteLevel = 0.1;
    await p.clock.advance(200);
    assert.equal(p.of('pickup').length, 1);
    assert.equal(p.of('pickup')[0][0].buyerVersion, '2026-12-17-live0001');
    assert.equal(p.of('media').length, 1, 'the streams for the recording');
    assert.equal(p.track.enabled, false, 'not sent during the opening, before the echo is known');
    p.state.remoteLevel = 0;
    await p.clock.advance(400);
    assert.ok(p.track.enabled, 'sent once the buyer is quiet');
    p.state.remoteLevel = 0.1; // no echo comes back (a headset): once that is known, full duplex
    await p.clock.advance(1200);
    assert.ok(p.track.enabled, 'a headset stays full duplex');
  });

  it('anything before the pick-up is unavailable(), so the screen plays the script', async () => {
    for (const [opts, reason] of [
      [{ session: { status: 503, body: { code: 'not_configured' } } }, 'notConfigured'],
      [{ session: { status: 404, body: {} } }, 'noServer'],
      [{ session: { status: 429, body: {} } }, 'busy'],
      [{ session: { status: 402, body: { code: 'no_credits' } } }, 'credits'],
      [{ session: { status: 502, body: { code: 'upstream' } } }, 'server'],
      [{ mic: 'NotAllowedError' }, 'micDenied'],
    ]) {
      const p = page(opts);
      p.start();
      await flush(40);
      assert.deepEqual(p.of('unavailable').map((a) => a[0]), [reason], reason);
    }
    const p = page();
    p.start();
    await p.open();
    await p.clock.advance(12500);
    assert.deepEqual(p.of('unavailable').map((a) => a[0]), ['noAnswer'], 'an opening line that never comes');
  });

  it('builds the turns from the words, and a late word of the student joins the line it belongs to', async () => {
    const { p, call } = await connected();
    await p.student('Hi Jonas, do you have two', 2000, 3000);
    await p.clock.advance(500);
    await p.buyer('Two minutes.', 800);
    await p.server({ type: 'session.input_transcript.delta', delta: ' minutes', start_ms: 3400, end_ms: 3600 }); // said before the buyer's line
    await p.buyer('Go.', 600);
    await p.clock.advance(3000);
    const turns = JSON.parse(JSON.stringify(call.transcript())); // plain objects: the page is another realm
    assert.deepEqual(turns.map((t) => [t.speaker, t.text]), [['prospect', 'Kranich Studio, Jonas speaking.'], ['candidate', 'Hi Jonas, do you have two minutes'], ['prospect', 'Two minutes. Go.']]);
    assert.ok(turns.every((t) => t.endMs >= t.atMs));
  });

  it('measures the reply: from the end of the student\'s voice to the buyer\'s first sound', async () => {
    const { p, call } = await connected();
    await p.student('How do you plan who works on what?', 2000);
    await p.clock.advance(800);
    await p.buyer('Google Sheets and Slack.');
    await p.clock.advance(3000);
    const reply = call.transcript().filter((t) => t.speaker === 'prospect').pop();
    assert.ok(reply.latencyMs >= 750 && reply.latencyMs <= 950, `latency ${reply.latencyMs}`); // 0.8 s of silence, give or take a tick
  });

  it('hangs up for the buyer once the goodbye has been said and the line is quiet', async () => {
    const { p } = await connected();
    await p.student('Great, I will send the invite.', 1500);
    await p.buyer('Thanks. Bye.', 2000);
    assert.equal(p.of('ended').length, 0, 'not while it still sounds (the words came 2 s ago)');
    await p.clock.advance(4500);
    const [d] = p.of('ended')[0];
    assert.equal(d.endedBy, 'prospect');
    assert.equal(d.turns.pop().text, 'Thanks. Bye.');
    assert.equal(p.sentOf('session.close').length, 1);
    assert.deepEqual(p.of('phase').pop(), ['ending', { endedBy: 'prospect' }]);
    assert.equal(d.quality.engine, 'live');
  });

  it('an ending sentence hangs up too; a line in the middle of the call does not', async () => {
    const { p } = await connected();
    await p.buyer('Send me something nice, but first tell me the price.', 1500);
    await p.clock.advance(4000);
    assert.equal(p.of('ended').length, 0);
    await p.student('Can I book you a demo?', 1500);
    await p.buyer('I need to get back to it. Send me an email.', 1500);
    await p.clock.advance(4500);
    assert.equal(p.of('ended')[0][0].endedBy, 'prospect');
  });

  for (const [last, hangs] of [[' email.', true], [' in writing first?', false]]) {
    it(`a sentence said in pieces over the student's words: "Send / me an /${last}" ${hangs ? 'hangs up' : 'does not hang up'}`, async () => {
      const { p } = await connected();
      p.state.micLevel = 0.1;
      await p.server({ type: 'session.input_transcript.delta', delta: ' So let me tell you all about it', start_ms: 3000 });
      await p.clock.advance(500);
      await p.server({ type: 'session.output_transcript.delta', delta: ' Send', start_ms: 3600 });
      await p.server({ type: 'session.input_transcript.delta', delta: ' and the team', start_ms: 3800 });
      await p.server({ type: 'session.output_transcript.delta', delta: ' me an', start_ms: 4000 });
      await p.server({ type: 'session.input_transcript.delta', delta: ' behind it', start_ms: 4300 });
      await p.server({ type: 'session.output_transcript.delta', delta: last, start_ms: 4600 });
      p.state.micLevel = 0;
      await p.clock.advance(4500);
      assert.equal(p.of('ended').length, hangs ? 1 : 0);
      // the buyer's sentence stays one line in the report, not three pieces
      const said = JSON.parse(JSON.stringify((hangs ? p.of('ended')[0][0].turns : p.sandbox.MAYBE_VOICE_LIVE && p.events.filter((e) => e.name === 'turn').map((e) => e.args[0]))));
      const buyerLines = hangs ? said.filter((t) => t.speaker === 'prospect').map((t) => t.text) : [];
      if (hangs) assert.deepEqual(buyerLines, ['Kranich Studio, Jonas speaking.', 'Send me an email.']);
    });
  }

  it('a closing phrase the buyer goes on from is not the end ("Sure, send me something." … "Actually, wait. What does it cost?")', async () => {
    const { p } = await connected();
    await p.student('I can send you something.', 1500);
    p.state.remoteLevel = 0.1;
    await p.server({ type: 'session.output_transcript.delta', delta: ' Sure, send me something.' });
    await p.clock.advance(800);
    p.state.remoteLevel = 0;
    await p.clock.advance(1000);
    p.state.remoteLevel = 0.1;
    await p.server({ type: 'session.output_transcript.delta', delta: ' Actually, wait. What does it cost?' });
    await p.clock.advance(1500);
    p.state.remoteLevel = 0;
    await p.clock.advance(5000);
    assert.equal(p.of('ended').length, 0);
  });

  it('silence: asks if the rep is still there, then the ending sentence, then the line closes', async () => {
    const { p } = await connected();
    await p.clock.advance(8200);
    assert.match(p.told()[0], /still there/);
    await p.clock.advance(12200);
    assert.match(p.told()[1], /ending sentence/);
    await p.clock.advance(12500);
    const [d] = p.of('ended')[0];
    assert.equal(d.endedBy, 'prospect');
    assert.equal(d.cues.silence, true);
  });

  it('after a deal, silence asks only for a goodbye (never the ending sentence), then the line closes', async () => {
    const p = page();
    p.start.bind(p);
    const call = p.sandbox.MAYBE_VOICE.start({ prospect: 'tom', on: new Proxy({}, { get: (_, name) => (...args) => p.events.push({ name, args }) }), deal: [/would be lovely/i], quietMs: 8000, silentMs: 12000 });
    await p.open();
    await p.buyer('Tom here!');
    await p.student('Friday at two, fifteen minutes?', 1500);
    await p.buyer('Friday at 2 would be lovely. Fifteen minutes.', 1500);
    await p.clock.advance(4600);
    assert.equal(p.told().length, 1);
    assert.match(p.told()[0], /goodbye/);
    await p.clock.advance(8000);
    assert.ok(!p.told().some((x) => /ending sentence/.test(x)), 'no ending sentence after a deal');
    assert.equal(p.of('ended').length, 1);
    assert.equal(p.of('ended')[0][0].endedBy, 'prospect');
    assert.ok(call);
  });

  it('the buyer answering the silence nudge does not start the silence over', async () => {
    const { p } = await connected();
    await p.clock.advance(8200);
    await p.buyer('Hello? Still there?', 1000);
    await p.clock.advance(12600);
    assert.equal(p.told().length, 2, 'then the ending sentence, not a second "still there"');
  });

  it('a monologue: after monologueMs of talk with no break, the buyer is told to cut in', async () => {
    const { p } = await connected();
    p.state.micLevel = 0.1;
    await p.clock.advance(41000);
    p.state.micLevel = 0;
    assert.match(p.told()[0], /Cut in now with one short sentence/);
  });

  it('mute and hold mute the input on both sides; a long hold is mentioned to the buyer', async () => {
    const { p, call } = await connected();
    call.setMuted(true);
    assert.equal(p.track.enabled, false);
    assert.equal(p.sentOf('session.input_audio.mute').length, 1);
    call.setMuted(false);
    assert.equal(p.track.enabled, true);
    assert.equal(p.sentOf('session.input_audio.unmute').length, 1);
    call.setHeld(true);
    await p.clock.advance(9000);
    call.setHeld(false);
    assert.match(p.told().pop(), /on hold for 9 seconds/);
  });

  it('push to talk: the microphone is open only while talking', async () => {
    const { p, call } = await connected();
    call.setPushToTalk(true);
    assert.equal(p.track.enabled, false);
    call.talk(true);
    assert.equal(p.track.enabled, true);
    call.talk(false);
    assert.equal(p.track.enabled, false);
  });

  it('the rep hangs up: ended once, by the candidate, with the turns', async () => {
    const { p, call } = await connected();
    await p.student('Hi Jonas.', 1000);
    call.hangUp();
    call.hangUp();
    assert.equal(p.of('phase').pop()[0], 'ending', 'the screen hears at once');
    await p.clock.advance(2000);
    assert.equal(p.of('ended').length, 1);
    assert.equal(p.of('ended')[0][0].endedBy, 'candidate');
    assert.equal(p.of('ended')[0][0].turns.length, 2);
  });

  it('a dropped line reconnects once with the call so far, then waits for "Try again"', async () => {
    const { p } = await connected();
    await p.student('How do you plan today?', 1500);
    p.state.pcs[0].connectionState = 'failed';
    p.state.pcs[0].onconnectionstatechange();
    assert.equal(p.of('phase').pop()[0], 'reconnecting');
    await p.clock.advance(700);
    await flush(40);
    assert.equal(p.fetches.length, 2);
    assert.deepEqual(p.fetches[1].body.history.map((t) => t.speaker), ['prospect', 'candidate']);
    await p.open();
    assert.equal(p.of('phase').pop()[0], 'live');
    p.state.pcs[1].connectionState = 'failed';
    p.state.pcs[1].onconnectionstatechange();
    assert.equal(p.of('phase').pop()[0], 'failed');
  });

  it('GPT-Live cannot start (its service): the same dial goes on with Realtime; a blocked microphone does not', async () => {
    const p = page({ withRealtime: true, session: { status: 502, body: { code: 'upstream' } } });
    const call = p.start();
    await flush(60);
    assert.deepEqual(p.fetches.map((f) => f.url), ['/api/live-session?prospect=jonas', '/api/realtime-session?prospect=jonas']);
    // GPT-Live's failure never reaches the screen: the one unavailable() is Realtime's own (this fake page cannot connect it)
    assert.equal(p.of('unavailable').length, 1);
    assert.ok(p.warnings.some((w) => /\[voice\]/.test(w)), 'it came from the Realtime engine');
    assert.equal(call.engine, 'realtime');
    const denied = page({ withRealtime: true, mic: 'NotAllowedError' });
    denied.start();
    await flush(60);
    assert.deepEqual(denied.of('unavailable').map((a) => a[0]), ['micDenied']);
    assert.equal(denied.fetches.filter((f) => /realtime-session/.test(f.url)).length, 0);
  });

  it('a GPT-Live that does not answer in time: the dial goes on with Realtime, not the script', async () => {
    const p = page({ withRealtime: true, session: 'hang' });
    p.start();
    await flush(20);
    await p.clock.advance(10500);
    await flush(60);
    assert.deepEqual(p.fetches.map((f) => f.url), ['/api/live-session?prospect=jonas', '/api/realtime-session?prospect=jonas']);
  });

  it('the student\'s last words, arriving after the hang-up, are in the report', async () => {
    const { p, call } = await connected();
    p.state.micLevel = 0.1;
    await p.clock.advance(1500);
    p.state.micLevel = 0;
    call.hangUp();
    await p.clock.advance(1000);
    await p.server({ type: 'session.input_transcript.delta', delta: ' Thanks, bye.' });
    await p.clock.advance(1500);
    const [d] = p.of('ended')[0];
    assert.deepEqual(d.turns.map((t) => t.text), ['Kranich Studio, Jonas speaking.', 'Thanks, bye.']);
    assert.equal(d.endedBy, 'candidate');
  });

  it('nobody hears the student before the pick-up', async () => {
    const p = page();
    p.start();
    await p.open();
    assert.equal(p.track.enabled, false);
    p.state.remoteLevel = 0.1;
    await p.clock.advance(200);
    p.state.remoteLevel = 0;
    await p.clock.advance(400);
    assert.equal(p.track.enabled, true);
  });

  it('laptop speakers: the buyer\'s own echo is not the student, and is not sent; a clear interruption is', async () => {
    const { p } = await connected({ echo: 0.4 }); // the opening line already came back into the microphone: the echo is learnt
    p.state.remoteLevel = 0.1; // the buyer talks; 0.04 of it comes back into the microphone
    await p.server({ type: 'session.output_transcript.delta', delta: ' Last month two designers were double-booked on a pitch' });
    await p.clock.advance(3000);
    assert.equal(p.track.enabled, false, 'the echo is not sent');
    assert.ok(!p.of('mode').some((m) => m[0] === 'you'), 'the screen does not show the student talking');
    p.state.micLevel = 0.25; // the student talks over the buyer
    await p.clock.advance(500);
    assert.equal(p.track.enabled, true, 'a clear interruption opens the microphone');
    assert.equal(p.of('mode').pop()[0], 'you');
    p.state.micLevel = 0;
    p.state.remoteLevel = 0;
    await p.clock.advance(1000);
    assert.equal(p.track.enabled, true);
  });

  it('?duplex=1: the microphone is sent while the buyer talks too', async () => {
    const { p } = await connected({ search: '?engine=live&duplex=1' });
    p.state.remoteLevel = 0.1;
    await p.clock.advance(1000);
    assert.equal(p.track.enabled, true);
  });

  it('the switch: GPT-Live by default and with ?engine=live; ?engine=realtime keeps Realtime', async () => {
    for (const search of ['?engine=live', '']) {
      const live = page({ search, withRealtime: true });
      live.start();
      await flush(40);
      assert.equal(live.fetches[0].url, '/api/live-session?prospect=jonas', search || 'default');
    }
    const rt = page({ search: '?engine=realtime', withRealtime: true });
    rt.start();
    await flush(40);
    assert.equal(rt.fetches[0].url, '/api/realtime-session?prospect=jonas');
  });

  it('the goodbyes that close a call', async () => {
    for (const bye of ['Cheers.', 'Thanks. Bye.', 'Talk then.', 'Perfect, thanks, talk to you Friday.', 'Have a good one!', 'Sure, send it. Bye for now.', 'Thank you. Chat soon.']) {
      const { p } = await connected();
      await p.buyer(bye, 600);
      await p.clock.advance(4500);
      assert.equal(p.of('ended').length, 1, bye);
    }
  });

  it('the rep said goodbye and the buyer answered in a few words: hang up; "thanks" mid-call is not a goodbye', async () => {
    for (const [rep, buyer] of [['Got it, thanks.', 'What else?'], ['Okay, thank you Jonas.', 'Go on.'], ['Thanks. Before I show you anything, how do you plan today?', 'Google Sheets.'], ['That sounds painful. Thanks.', 'Maybe.']]) {
      const { p } = await connected();
      await p.student(rep, 1500);
      await p.buyer(buyer, 600);
      await p.clock.advance(4500);
      assert.equal(p.of('ended').length, 0, `${rep} / ${buyer}`);
    }
    const { p } = await connected();
    await p.student('Great. I will send the invite. Bye, Tom', 1500);
    await p.buyer('Lovely, thank you.', 600);
    await p.clock.advance(4500);
    assert.equal(p.of('ended').length, 1);
  });

});

describe('api/live-session', () => {
  const realFetch = globalThis.fetch, realWarn = console.warn;
  const ENV = ['OPENAI_API_KEY', 'OPENAI_LIVE_MODEL', 'OPENAI_LIVE_VOICE_JONAS', 'VERCEL_ENV'];
  let saved, calls;
  beforeEach(() => { saved = Object.fromEntries(ENV.map((n) => [n, process.env[n]])); ENV.forEach((n) => delete process.env[n]); calls = []; console.warn = () => {}; });
  afterEach(() => { ENV.forEach((n) => { if (saved[n] === undefined) delete process.env[n]; else process.env[n] = saved[n]; }); globalThis.fetch = realFetch; console.warn = realWarn; });
  const load = () => { Object.keys(require.cache).filter((k) => k.includes(`${path.sep}api${path.sep}`)).forEach((k) => delete require.cache[k]); return require(path.join(ROOT, 'api/live-session.js')); };
  const fakeRes = () => ({ statusCode: 0, headers: {}, setHeader(n, v) { this.headers[n] = v; }, end(b) { this.body = b ? JSON.parse(b) : undefined; } });
  const post = async (url, body, { origin = 'http://localhost:3010', ip = '3.3.3.3' } = {}) => { const res = fakeRes(); await load()({ method: 'POST', url, body, headers: { origin, 'x-forwarded-for': ip }, socket: {} }, res); return res; };
  const openAI = (...answers) => { globalThis.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body), auth: init.headers.Authorization }); const a = answers[Math.min(calls.length - 1, answers.length - 1)]; return { ok: a.status < 300, status: a.status, json: async () => a.body }; }; };

  it('refuses without a key, from another site, for an unknown buyer or with no SDP', async () => {
    assert.equal((await post('/api/live-session?prospect=jonas', { sdp: 'v=0' })).body.code, 'not_configured');
    process.env.OPENAI_API_KEY = 'sk-test-not-real';
    assert.equal((await post('/api/live-session?prospect=jonas', { sdp: 'v=0' }, { origin: 'https://evil.example' })).statusCode, 403);
    assert.equal((await post('/api/live-session?prospect=mara', { sdp: 'v=0' }, { ip: '3.3.3.4' })).body.code, 'unknown_prospect');
    assert.equal((await post('/api/live-session?prospect=jonas', { sdp: 'hello' }, { ip: '3.3.3.5' })).body.code, 'bad_sdp');
  });

  it('creates the session on the server: gpt-live-1.1, the buyer, a male voice for Jonas, the opening asked for', async () => {
    process.env.OPENAI_API_KEY = 'sk-test-not-real';
    openAI({ status: 201, body: { session: { id: 'live_1' }, transport: { type: 'webrtc', sdp: 'answer' } } });
    const res = await post('/api/live-session?prospect=jonas', { sdp: 'v=0 offer' }, { ip: '3.3.3.6' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.sdp, 'answer');
    assert.match(res.body.buyerVersion, /^\d{4}-\d{2}-\d{2}-[0-9a-f]{8}$/);
    assert.ok(!JSON.stringify(res.body).includes('sk-test'), 'the key never goes back');
    const { url, body, auth } = calls[0];
    assert.equal(url, 'https://api.openai.com/v1/live/sessions');
    assert.equal(auth, 'Bearer sk-test-not-real');
    assert.equal(body.session.model, 'gpt-live-1.1');
    assert.match(body.session.instructions, /Jonas Weber/);
    assert.match(body.session.instructions, /You cannot hang up yourself/);
    assert.equal(body.session.audio.output.voice, 'cinder');
    assert.match(body.session.input[0].content[0].text, /opening line/);
    assert.deepEqual(body.transport, { type: 'webrtc', sdp: 'v=0 offer' });
  });

  it('after a drop: the call so far instead of a new greeting', async () => {
    process.env.OPENAI_API_KEY = 'sk-test-not-real';
    openAI({ status: 201, body: { transport: { sdp: 'answer' } } });
    await post('/api/live-session?prospect=tom', { sdp: 'v=0', history: [{ speaker: 'prospect', text: 'Tom here!' }, { speaker: 'candidate', text: 'Hi Tom' }] }, { ip: '3.3.3.7' });
    const text = calls[0].body.session.input[0].content[0].text;
    assert.match(text, /Do not greet the rep again/);
    assert.match(text, /You: Tom here!\nThe rep: Hi Tom/);
  });

  it('a rehearsal can try a voice by ear, not in production', async () => {
    process.env.OPENAI_API_KEY = 'sk-test-not-real';
    openAI({ status: 201, body: { transport: { sdp: 'answer' } } });
    await post('/api/live-session?prospect=jonas&voice=stone', { sdp: 'v=0' }, { ip: '3.3.4.1' });
    process.env.VERCEL_ENV = 'production';
    await post('/api/live-session?prospect=jonas&voice=stone', { sdp: 'v=0' }, { ip: '3.3.4.2', origin: 'https://maybe-pitch.vercel.app' });
    assert.deepEqual(calls.map((c) => c.body.session.audio.output.voice), ['stone', 'cinder']);
  });

  it('a voice the model refuses: once more with marin; no credits: no_credits', async () => {
    process.env.OPENAI_API_KEY = 'sk-test-not-real';
    openAI({ status: 400, body: { error: { param: 'session.audio.output.voice', message: 'Invalid voice' } } }, { status: 201, body: { transport: { sdp: 'answer' } } });
    const res = await post('/api/live-session?prospect=tom', { sdp: 'v=0' }, { ip: '3.3.3.8' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(calls.map((c) => c.body.session.audio.output.voice), ['meridian', 'marin']);
    calls = [];
    openAI({ status: 429, body: { error: { code: 'insufficient_quota' } } });
    assert.equal((await post('/api/live-session?prospect=tom', { sdp: 'v=0' }, { ip: '3.3.3.9' })).body.code, 'no_credits');
  });
});
