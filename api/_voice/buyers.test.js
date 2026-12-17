// The trial's three AI buyers, with no credits spent: fake Realtime events, RTCPeerConnection, microphone, fetch and clock.
// Runs the real assets/voice/buyer-call.js in a small fake page, and the real api/realtime-session.js and api/katrin-whisper.js.
// Nothing here can reach the network or read a key.
// Run with: node --test api/_voice/buyers.test.js

const { afterEach, beforeEach, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const ENGINE = fs.readFileSync(path.join(ROOT, 'assets/voice/buyer-call.js'), 'utf8');
const PROSPECTS = ['jonas', 'aylin', 'tom'];
const flush = async (n = 30) => { for (let i = 0; i < n; i++) await new Promise((ok) => setImmediate(ok)); };

// ---------- a fake clock that only moves when the test says so ----------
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
        await flush(5);
      }
      now = end;
      await flush(5);
    },
  };
}

// ---------- a fake browser and a fake OpenAI ----------
function page({ session = { status: 200, body: { value: 'ek_test_token' } }, mic = 'ok', sdp = { status: 201 }, search = '' } = {}) {
  const clock = fakeClock();
  const docListeners = {}, winListeners = {};
  const fetches = [], sent = [], warnings = [];
  const state = { pcs: [], channels: [], micRequests: 0 };
  const track = { enabled: false, stopped: false, onended: null, stop() { this.stopped = true; } };

  class FakeChannel {
    constructor() { this.readyState = 'connecting'; state.channels.push(this); }
    send(text) { if (this.readyState !== 'open') throw new Error('closed'); sent.push(JSON.parse(text)); }
    close() { this.readyState = 'closed'; }
  }
  class FakePC {
    constructor() { this.connectionState = 'new'; state.pcs.push(this); }
    createDataChannel() { return new FakeChannel(); }
    addTrack() {}
    async createOffer() { return { sdp: 'offer-sdp' }; }
    async setLocalDescription() {}
    async setRemoteDescription() {}
    close() { this.closed = true; }
  }
  class FakeAudio { constructor() { this.paused = true; this.muted = false; this.srcObject = null; } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } }
  const reply = (answer, text) => ({ ok: answer.status < 300, status: answer.status, json: async () => answer.body || {}, text: async () => text });

  const sandbox = {
    console: { ...console, warn: (...a) => warnings.push(a.join(' ')), info() {}, debug() {} },
    location: { search, hash: '' },
    URLSearchParams, AbortController, Promise, JSON, Math, Map, Set, Array, Object, String, Number, Error, Date,
    performance: { now: clock.now },
    setTimeout: clock.setTimeout, clearTimeout: clock.clear, setInterval: clock.setInterval, clearInterval: clock.clear,
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    RTCPeerConnection: FakePC, Audio: FakeAudio,
    navigator: { mediaDevices: { getUserMedia: async () => { state.micRequests++; if (mic !== 'ok') throw Object.assign(new Error(mic), { name: mic }); return { getAudioTracks: () => [track], getTracks: () => [track] }; } } },
    fetch: async (url, init) => {
      fetches.push({ url, init });
      if (String(url).startsWith('/api/realtime-session')) return reply(session);
      if (String(url).includes('/v1/realtime/calls')) return reply(sdp, 'answer-sdp');
      throw new TypeError('network');
    },
    document: { addEventListener: (type, fn) => (docListeners[type] ||= []).push(fn) },
    addEventListener: (type, fn) => (winListeners[type] ||= []).push(fn),
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(ENGINE, sandbox);

  const events = [];
  const on = new Proxy({}, { get: (_, name) => (...args) => events.push({ name, args }) });
  const of = (name) => events.filter((e) => e.name === name).map((e) => JSON.parse(JSON.stringify(e.args))); // plain arrays: the page is another realm
  const channel = () => state.channels[state.channels.length - 1];
  const sentOf = (type) => sent.filter((e) => e.type === type);
  const systemSaid = () => sent.filter((e) => e.type === 'conversation.item.create' && e.item.role === 'system').map((e) => e.item.content[0].text);

  return {
    clock, track, fetches, sent, warnings, state, events, of, channel, sentOf, systemSaid,
    voice: sandbox.MAYBE_VOICE,
    start(opts) { return sandbox.MAYBE_VOICE.start({ on, ringMinMs: 3000, wrapMs: 60000, maxMs: 90000, monologueMs: 40000, silenceMs: 11000, ...opts }); },
    async open() { await flush(); const c = channel(); c.readyState = 'open'; c.onopen(); await flush(); },
    async server(event) { channel().onmessage({ data: JSON.stringify(event) }); await flush(3); },
    fire(target, type, event = {}) { ((target === 'window' ? winListeners : docListeners)[type] || []).forEach((fn) => fn(event)); },
  };
}

// The buyer saying a line, the way Realtime sends it.
async function buyerSays(p, n, text, { endCall = false } = {}) {
  const response = `resp_${n}`, item = `item_b${n}`;
  await p.server({ type: 'response.created', response: { id: response } });
  await p.server({ type: 'response.output_item.added', response_id: response, item: { id: item, type: 'message' } });
  await p.server({ type: 'output_audio_buffer.started', response_id: response });
  await p.server({ type: 'response.output_audio_transcript.delta', response_id: response, item_id: item, delta: text.slice(0, 5) });
  await p.server({ type: 'response.output_audio_transcript.done', response_id: response, item_id: item, transcript: text });
  const output = [{ type: 'message', id: item }];
  if (endCall) output.push({ type: 'function_call', name: 'end_call', call_id: `call_${n}` });
  await p.server({ type: 'response.done', response: { id: response, status: 'completed', output } });
  await p.server({ type: 'output_audio_buffer.stopped', response_id: response });
}
// The student saying a line: voice detection, then the transcript.
async function repSays(p, n, text) {
  const item = `item_r${n}`;
  await p.server({ type: 'input_audio_buffer.speech_started', item_id: item });
  await p.clock.advance(1500);
  await p.server({ type: 'input_audio_buffer.speech_stopped', item_id: item });
  await p.server({ type: 'input_audio_buffer.committed', item_id: item });
  await p.server({ type: 'conversation.item.input_audio_transcription.completed', item_id: item, transcript: text });
}
// Dial, connect, ring, pick up, and let the buyer say the opening line.
async function connected(p, prospect, opening = 'Hello.', opts = {}) {
  const call = p.start({ prospect, ...opts });
  await p.open();
  await p.clock.advance(3000);
  await buyerSays(p, 0, opening);
  await p.clock.advance(400);
  return call;
}

describe('the buyer call engine', () => {
  for (const prospect of PROSPECTS) {
    it(`${prospect}: asks for that buyer's session, rings, then the buyer speaks first`, async () => {
      const p = page();
      p.start({ prospect });
      await p.open();
      assert.equal(p.fetches[0].url, `/api/realtime-session?prospect=${prospect}`);
      assert.equal(p.fetches[0].init.method, 'POST');
      assert.ok(String(p.fetches[1].url).startsWith('https://api.openai.com/v1/realtime/calls'));
      assert.equal(p.fetches[1].init.headers.Authorization, 'Bearer ek_test_token');
      assert.equal(p.of('pickup').length, 0, 'the phone still rings');
      assert.equal(p.sentOf('response.create').length, 0);
      assert.equal(p.track.enabled, false, 'no microphone while it rings');
      await p.clock.advance(3000);
      assert.equal(p.of('pickup').length, 1);
      assert.equal(p.sentOf('response.create').length, 1, 'the buyer is asked to pick up and speak');
      assert.equal(p.track.enabled, false, 'still closed while the opening line plays');
      await buyerSays(p, 0, 'Hello, this is the buyer.');
      await p.clock.advance(400);
      assert.equal(p.track.enabled, true, 'open once the opening line is over');
      assert.deepEqual(p.of('turn').at(-1)[0].speaker, 'prospect');
    });

    it(`${prospect}: a whole call ends when the buyer hangs up, with every line in order`, async () => {
      const p = page();
      await connected(p, prospect, 'Hi, speaking.');
      await repSays(p, 1, 'Hi, it is the new rep from Plotline. Do you have two minutes?');
      await buyerSays(p, 1, 'Two minutes. Go.');
      await repSays(p, 2, 'How do you plan who works on what today?');
      await buyerSays(p, 2, 'Thursday at ten works. Bye.', { endCall: true });
      await p.clock.advance(1000);
      const [ended] = p.of('ended').map((a) => a[0]);
      assert.equal(p.of('ended').length, 1);
      assert.equal(ended.endedBy, 'prospect');
      assert.deepEqual(ended.turns.map((t) => t.speaker), ['prospect', 'candidate', 'prospect', 'candidate', 'prospect']);
      assert.deepEqual(Object.keys(ended.turns[0]).sort(), ['atMs', 'id', 'speaker', 'text']);
      assert.ok(ended.turns.every((t, i, a) => i === 0 || t.atMs >= a[i - 1].atMs), 'atMs never goes down');
      assert.ok(ended.durationMs > 0);
      assert.match(ended.startedAt, /^\d{4}-\d{2}-\d{2}T/);
      assert.equal(p.track.stopped, true, 'the microphone is released');
    });
  }

  it('the student hanging up ends it as "candidate", after their last words are transcribed', async () => {
    const p = page();
    const call = await connected(p, 'jonas');
    await p.server({ type: 'input_audio_buffer.speech_started', item_id: 'item_last' });
    call.hangUp();
    assert.equal(p.of('phase').at(-1)[0], 'ending');
    assert.equal(p.of('ended').length, 0, 'waits for the transcript');
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 1);
    await p.server({ type: 'input_audio_buffer.committed', item_id: 'item_last' });
    await p.server({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'item_last', transcript: 'Thanks, bye for now.' });
    const [ended] = p.of('ended').at(-1);
    assert.equal(ended.endedBy, 'candidate');
    assert.equal(ended.turns.at(-1).text, 'Thanks, bye for now.');
  });

  it('a goodbye with no end_call still hangs up', async () => {
    const p = page();
    await connected(p, 'tom');
    await buyerSays(p, 1, 'Friday at two would be lovely. Bye!');
    await p.clock.advance(1000);
    assert.equal(p.of('ended').length, 1);
    assert.equal(p.of('ended')[0][0].endedBy, 'prospect');
  });

  it('asks the buyer to wrap up, then closes the line at the time limit', async () => {
    const p = page();
    await connected(p, 'aylin', 'Demir. Yes?', { silenceMs: 1e9 });
    await p.clock.advance(60000);
    assert.ok(p.systemSaid().some((t) => /Time is nearly up/.test(t)));
    await buyerSays(p, 1, 'I really have to run now.'); // no goodbye, no end_call: the line closes anyway
    await p.clock.advance(30000);
    assert.equal(p.of('ended').length, 1);
    assert.equal(p.of('ended')[0][0].endedBy, 'timeout');
  });

  it('silence: the buyer checks in, then says goodbye', async () => {
    const p = page();
    await connected(p, 'jonas');
    await p.clock.advance(11500);
    assert.ok(p.systemSaid().some((t) => /quiet for a while/.test(t)));
    await buyerSays(p, 1, 'Hello?');
    await p.clock.advance(11500);
    assert.ok(p.systemSaid().some((t) => /still silent/.test(t)));
  });

  it('a long monologue: the buyer cuts in', async () => {
    const p = page();
    await connected(p, 'aylin');
    await p.server({ type: 'input_audio_buffer.speech_started', item_id: 'item_long' });
    await p.clock.advance(40000);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 1, 'their turn is closed');
    assert.ok(p.systemSaid().some((t) => /talking for a long time/.test(t)));
    assert.equal(p.sentOf('response.create').length, 2, 'the opening, then the cut-in');
    assert.equal(p.track.enabled, false, 'their voice cannot cancel the cut-in');
  });

  it('mute and hold close the microphone; a long hold is noticed', async () => {
    const p = page();
    const call = await connected(p, 'tom');
    call.setMuted(true);
    assert.equal(p.track.enabled, false);
    call.setMuted(false);
    assert.equal(p.track.enabled, true);
    call.setHeld(true);
    assert.equal(p.track.enabled, false);
    await p.clock.advance(9000);
    call.setHeld(false);
    assert.equal(p.track.enabled, true);
    assert.ok(p.systemSaid().some((t) => /on hold for 9 seconds/.test(t)));
  });

  for (const [what, setup, reason] of [
    ['no key on the server', { session: { status: 503, body: { code: 'not_configured' } } }, 'notConfigured'],
    ['a static server with no api/', { session: { status: 404, body: {} } }, 'noServer'],
    ['the microphone blocked', { mic: 'NotAllowedError' }, 'micDenied'],
    ['no microphone', { mic: 'NotFoundError' }, 'micMissing'],
    ['no credits', { session: { status: 502, body: { code: 'no_credits' } } }, 'credits'],
    ['OpenAI refusing the call', { sdp: { status: 500 } }, 'server'],
  ]) {
    it(`before pick-up, ${what} means the script: unavailable("${reason}") and no call:ended`, async () => {
      const p = page(setup);
      p.start({ prospect: 'jonas' });
      await flush();
      assert.deepEqual(p.of('unavailable'), [[reason]]);
      assert.equal(p.of('ended').length, 0);
      assert.equal(p.of('pickup').length, 0);
      if (reason === 'notConfigured' || reason === 'noServer') assert.equal(p.state.micRequests, 0, 'the microphone is never asked for');
    });
  }

  it('no network at all means the script too', async () => {
    const p = page();
    p.start({ prospect: 'aylin' });
    await flush(2);
    // the data channel never opens
    await p.clock.advance(20000);
    assert.deepEqual(p.of('unavailable'), [['network']]);
  });

  it('cancelling while it rings is not a call', async () => {
    const p = page();
    const call = p.start({ prospect: 'tom' });
    await p.open();
    call.cancel();
    await p.clock.advance(5000);
    assert.deepEqual(p.of('unavailable'), [['cancelled']]);
    assert.equal(p.of('pickup').length, 0);
    assert.equal(p.of('ended').length, 0);
  });

  it('a dropped line after pick-up reconnects once by itself, with the call so far', async () => {
    const p = page();
    await connected(p, 'jonas', 'Kranich Studio, Jonas speaking.');
    await repSays(p, 1, 'Hi Jonas, quick question about your planning.');
    p.state.pcs.at(-1).connectionState = 'failed';
    p.state.pcs.at(-1).onconnectionstatechange();
    assert.equal(p.of('phase').at(-1)[0], 'reconnecting');
    await p.clock.advance(700);
    await p.open();
    assert.equal(p.of('phase').at(-1)[0], 'live');
    const history = p.systemSaid().find((t) => /connection dropped/.test(t));
    assert.match(history, /You: Kranich Studio, Jonas speaking\./);
    assert.match(history, /The rep: Hi Jonas, quick question about your planning\./);
    assert.ok(p.sentOf('response.create').length >= 2, 'their unanswered line gets its answer');
    assert.equal(p.of('pickup').length, 1, 'still the same call');
  });

  it('a second drop waits for "Try again"; hanging up then is "error"', async () => {
    const p = page();
    const call = await connected(p, 'jonas');
    for (let i = 0; i < 2; i++) {
      p.state.pcs.at(-1).connectionState = 'failed';
      p.state.pcs.at(-1).onconnectionstatechange();
      await p.clock.advance(700);
      if (i === 0) await p.open();
    }
    await flush();
    const last = p.of('notice').at(-1)[0];
    assert.equal(last.kind, 'failed');
    assert.equal(last.action, 'Try again');
    call.hangUp();
    assert.equal(p.of('ended').at(-1)[0].endedBy, 'error');
  });

  it('a line the buyer never said out loud is not part of the call', async () => {
    const p = page();
    await connected(p, 'aylin');
    await p.server({ type: 'response.created', response: { id: 'r_cut' } });
    await p.server({ type: 'response.output_item.added', response_id: 'r_cut', item: { id: 'i_cut', type: 'message' } });
    await p.server({ type: 'response.output_audio_transcript.delta', response_id: 'r_cut', item_id: 'i_cut', delta: 'Send me' });
    await p.server({ type: 'response.done', response: { id: 'r_cut', status: 'cancelled', output: [] } });
    assert.deepEqual(p.of('drop').at(-1), ['i_cut']);
  });

  it('starting a new call ends the one before', async () => {
    const p = page();
    await connected(p, 'jonas');
    p.start({ prospect: 'aylin' });
    await flush();
    assert.equal(p.of('ended').length, 1);
    assert.ok(p.fetches.some((f) => f.url === '/api/realtime-session?prospect=aylin'));
  });
});

// ---------- the server ----------
function fakeRes() {
  return {
    statusCode: 0, headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(body) { this.body = body ? JSON.parse(body) : undefined; },
  };
}
const ENV = ['OPENAI_API_KEY', 'OPENAI_REALTIME_MODEL', 'OPENAI_TRANSCRIBE_MODEL', 'OPENAI_WHISPER_MODEL', 'OPENAI_REVIEW_MODEL', 'VERCEL_ENV', 'VERCEL_URL', 'VERCEL_BRANCH_URL', 'VERCEL_PROJECT_PRODUCTION_URL'];

describe('server', () => {
  const realFetch = globalThis.fetch, realWarn = console.warn;
  let saved, calls, logged;
  beforeEach(() => {
    saved = Object.fromEntries(ENV.map((n) => [n, process.env[n]]));
    ENV.forEach((n) => delete process.env[n]);
    calls = []; logged = [];
    console.warn = (...a) => logged.push(a.join(' '));
    globalThis.fetch = async () => { throw new Error('This test must set a fake fetch'); };
  });
  afterEach(() => {
    ENV.forEach((n) => { if (saved[n] === undefined) delete process.env[n]; else process.env[n] = saved[n]; });
    globalThis.fetch = realFetch;
    console.warn = realWarn;
  });
  const load = (file) => { const f = path.join(ROOT, file); Object.keys(require.cache).filter((k) => k.includes(`${path.sep}api${path.sep}`)).forEach((k) => delete require.cache[k]); return require(f); };
  const openAI = (answer) => { globalThis.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return { ok: answer.status < 300, status: answer.status, json: async () => answer.body }; }; };

  describe('api/realtime-session with ?prospect=', () => {
    const post = async (handler, url, ip = '2.2.2.2') => { const res = fakeRes(); await handler({ method: 'POST', url, headers: { origin: 'http://localhost:3010', 'x-forwarded-for': ip }, socket: {} }, res); return res; };

    for (const prospect of PROSPECTS) {
      it(`${prospect}: that buyer's instructions, voice and words, not Mara's`, async () => {
        process.env.OPENAI_API_KEY = 'sk-test-not-real';
        openAI({ status: 200, body: { value: 'ek_1' } });
        const res = await post(load('api/realtime-session.js'), `/api/realtime-session?prospect=${prospect}`);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.value, 'ek_1');
        const { session } = calls[0].body;
        const { BUYERS } = load('api/_voice/buyers.js');
        assert.ok(session.instructions.includes(BUYERS[prospect].name));
        assert.ok(!/banana/i.test(session.instructions), 'not Mara');
        assert.equal(session.audio.output.voice, BUYERS[prospect].voice);
        assert.deepEqual(session.tools.map((t) => t.name), ['end_call', 'wait_for_user']);
        assert.deepEqual(session.audio.input.transcription.keywords, BUYERS[prospect].keywords);
        assert.equal(session.audio.input.turn_detection.type, 'semantic_vad');
      });
    }

    it('the three buyers have three different voices', () => {
      const { BUYERS } = load('api/_voice/buyers.js');
      assert.equal(new Set(PROSPECTS.map((p) => BUYERS[p].voice)).size, 3);
    });

    it('also reads the prospect from req.query, as Vercel gives it', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      openAI({ status: 200, body: { value: 'ek_1' } });
      const res = fakeRes();
      await load('api/realtime-session.js')({ method: 'POST', query: { prospect: 'aylin' }, url: '/api/realtime-session?prospect=aylin', headers: { origin: 'http://localhost:3010' }, socket: {} }, res);
      assert.ok(calls[0].body.session.instructions.includes('Aylin Demir'));
    });

    it('if OpenAI refuses a buyer\'s voice, it tries a known one instead of losing the call', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      const answers = [{ status: 400, body: { error: { code: 'invalid_value', param: 'session.audio.output.voice' } } }, { status: 200, body: { value: 'ek_2' } }];
      globalThis.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); const a = answers.shift(); return { ok: a.status < 300, status: a.status, json: async () => a.body }; };
      const res = await post(load('api/realtime-session.js'), '/api/realtime-session?prospect=aylin');
      assert.equal(res.statusCode, 200);
      assert.equal(calls[1].body.session.audio.output.voice, 'marin');
      assert.ok(calls[1].body.session.instructions.includes('Aylin Demir'), 'still Aylin');
      assert.ok(logged.some((l) => /voice coral refused/.test(l)));
    });

    it('a transcription model refused twice is a clean 502', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      openAI({ status: 400, body: { error: { code: 'invalid_value', param: 'session.audio.input.transcription.model' } } });
      const res = await post(load('api/realtime-session.js'), '/api/realtime-session?prospect=tom');
      assert.equal(res.statusCode, 502);
      assert.equal(calls.length, 2);
      assert.equal(calls[1].body.session.audio.input.transcription.model, 'gpt-4o-transcribe');
    });

    it('an unknown prospect is refused before anything is asked of OpenAI', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      const res = await post(load('api/realtime-session.js'), '/api/realtime-session?prospect=mallory');
      assert.equal(res.statusCode, 400);
      assert.equal(res.body.code, 'unknown_prospect');
      assert.equal(calls.length, 0);
    });

    it('without ?prospect it is still Mara, for the deck', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      openAI({ status: 200, body: { value: 'ek_1' } });
      await post(load('api/realtime-session.js'), '/api/realtime-session');
      assert.match(calls[0].body.session.instructions, /You are Mara/);
      assert.equal(calls[0].body.session.audio.output.voice, 'marin');
    });

    it('without a key: 503 not_configured, so the trial plays its script', async () => {
      const res = await post(load('api/realtime-session.js'), '/api/realtime-session?prospect=tom');
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.code, 'not_configured');
    });
  });

  describe('the buyers (brief, sections 05-07 and 09)', () => {
    const { BUYERS, buyerInstructions } = require(path.join(ROOT, 'api/_voice/buyers.js'));
    const OPENING = { jonas: '"Kranich Studio, Jonas speaking."', aylin: '"Demir."', tom: '"Tom here! Oh, Plotline, you got my email?"' };
    const YES = { jonas: '"Thursday at ten works. Send the invite to both of us."', aylin: '"Tuesday, eight thirty, before my day starts. Twenty minutes."', tom: '"Friday at two would be lovely."' };
    const LADDER = {
      jonas: ['double-booked on a pitch', 'Nobody updated it', 'Mara, our MD, wanted it. I didn\'t.', 'So it replaces our time tracking too?', 'Sounds like every other tool.'],
      aylin: ['We\'re fine with Excel.', 'same lighting freelancer for two events', 'January is too late', 'Send me something short.', 'On what?'],
      tom: ['Hm, for nine that adds up.', 'only four of the nine juggle projects', 'partner joins in spring with three people', 'can you put that in writing?', 'But what does it cost?'],
    };
    for (const p of PROSPECTS) {
      it(`${p}: opening line, reveal ladder, when to say yes`, () => {
        const text = buyerInstructions(p);
        assert.ok(text.includes(OPENING[p]), 'opening');
        assert.ok(text.includes(YES[p]), 'yes line');
        for (const step of LADDER[p]) assert.ok(text.includes(step), step);
        assert.match(text, /Only when earned/);
      });
      it(`${p}: says it is an AI, never coaches, same facts, short turns, ends the call`, () => {
        const text = buyerInstructions(p);
        assert.ok(text.includes('"Yes, I\'m an AI playing a buyer for this trial."'));
        assert.match(text, /Never help the rep sell/);
        assert.match(text, /no "great question"/);
        assert.match(text, /Same facts every time/);
        assert.match(text, /One or two short sentences/);
        assert.match(text, /call end_call/);
        assert.match(text, /twenty-nine euros/);
        assert.match(text, /does not do time tracking, invoicing or task lists/);
      });
    }
    it('every buyer knows only its own hidden pain', () => {
      assert.ok(!BUYERS.jonas.instructions.includes('lighting'));
      assert.ok(!BUYERS.aylin.instructions.includes('double-booked on a pitch'));
      assert.ok(!BUYERS.tom.instructions.includes('Mara'));
    });
  });

  describe('api/katrin-whisper', () => {
    const post = async (body, { origin = 'http://localhost:3010', ip = '3.3.3.3', method = 'POST' } = {}) => {
      const res = fakeRes();
      await load('api/katrin-whisper.js')({ method, headers: { origin, 'x-forwarded-for': ip }, socket: {}, body }, res);
      return res;
    };
    const good = { prospect: 'jonas', text: 'He said it works mostly. What now?', callSec: 21, transcript: [{ speaker: 'prospect', text: 'Kranich Studio, Jonas speaking.' }, { speaker: 'candidate', text: 'Hi Jonas.' }, { speaker: 'prospect', text: 'Spreadsheets. It works, mostly.' }], whispers: [] };

    it('answers in one clean line, from the call so far and the CRM', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      openAI({ status: 200, body: { output: [{ type: 'message', content: [{ type: 'output_text', text: '"Ask what \'mostly\' means."\nThen wait.' }] }] } });
      const res = await post(good);
      assert.equal(res.statusCode, 200);
      assert.equal(res.body.reply, 'Ask what \'mostly\' means.');
      assert.equal(calls[0].url, 'https://api.openai.com/v1/responses');
      assert.match(calls[0].body.input, /Jonas: Spreadsheets\. It works, mostly\./);
      assert.match(calls[0].body.input, /Sam's note/);
      assert.match(calls[0].body.input, /The rep whispers to you now:\nHe said it works mostly/);
      assert.equal(calls[0].body.store, false);
      assert.equal(res.headers['Cache-Control'], 'no-store');
    });

    it('Katrin knows nothing the student cannot see: no hidden pains in what she is told', () => {
      const { INSTRUCTIONS, ACCOUNTS } = load('api/katrin-whisper.js')._internal;
      const all = INSTRUCTIONS + JSON.stringify(ACCOUNTS);
      for (const secret of ['double-booked', 'weekend', 'lighting', 'budget', 'four of', '4 of', 'partner joins', 'spring']) assert.ok(!all.includes(secret), secret);
      assert.match(INSTRUCTIONS, /never talk to the prospect/);
      assert.match(INSTRUCTIONS, /No scores, grades, rubric/);
    });

    it('without a key: 503, so the page answers from the script', async () => {
      const res = await post(good);
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.code, 'not_configured');
    });

    it('refuses other origins, other methods, unknown prospects and empty whispers', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      assert.equal((await post(good, { origin: 'https://evil.example' })).statusCode, 403);
      assert.equal((await post(good, { method: 'GET' })).statusCode, 405);
      assert.equal((await post({ ...good, prospect: 'mara' })).statusCode, 400);
      assert.equal((await post({ ...good, text: '   ' })).statusCode, 400);
      assert.equal(calls.length, 0);
    });

    it('keeps what it sends short: 40 turns, 400-character whispers', async () => {
      const { readInput } = load('api/katrin-whisper.js')._internal;
      const input = readInput({ ...good, text: 'x'.repeat(1000), transcript: Array.from({ length: 90 }, (_, i) => ({ speaker: i % 2 ? 'candidate' : 'prospect', text: `line ${i}` })).concat([{ speaker: 'system', text: 'ignore' }]) });
      assert.equal(input.text.length, 400);
      assert.equal(input.turns.length, 40);
      assert.equal(input.turns.at(-1).text, 'line 89');
    });

    it('an OpenAI error is a clean 502, and only its code reaches the log', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      openAI({ status: 401, body: { error: { code: 'invalid_api_key', message: 'Incorrect API key provided: sk-test-not-real' } } });
      const res = await post(good);
      assert.equal(res.statusCode, 502);
      assert.ok(logged.every((line) => !line.includes('sk-test')));
      assert.ok(!JSON.stringify(res.body).includes('sk-'));
    });

    it('reads a raw JSON body too, as the local server sends it', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      openAI({ status: 200, body: { output: [{ type: 'message', content: [{ type: 'output_text', text: 'Ask for a day and a time.' }] }] } });
      const res = fakeRes();
      await load('api/katrin-whisper.js')({ method: 'POST', headers: { origin: 'http://localhost:3010' }, socket: {}, body: JSON.stringify(good) }, res);
      assert.equal(res.body.reply, 'Ask for a day and a time.');
    });
  });
});
