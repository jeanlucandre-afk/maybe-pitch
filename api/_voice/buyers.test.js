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
function page({ session = { status: 200, body: { value: 'ek_test_token' } }, mic = 'ok', sdp = { status: 201 }, search = '', audio = false, audioState = 'running' } = {}) {
  const clock = fakeClock();
  const docListeners = {}, winListeners = {};
  const fetches = [], sent = [], warnings = [];
  const state = { pcs: [], channels: [], micRequests: 0, micLevel: 0 };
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
    // with audio: a microphone whose level the test sets (state.micLevel); without: no audio context, as when it cannot start
    // The copy of the microphone (stream.clone) is never muted; the sent track reads 0 while it is disabled.
    AudioContext: audio ? class { constructor() { this.state = audioState; state.ctx = this; } resume() { return Promise.resolve(); } close() { return Promise.resolve(); } createAnalyser() { const a = { fftSize: 0, src: null, getFloatTimeDomainData: (arr) => arr.fill(a.src === 'remote' ? state.remoteLevel || 0 : (a.src === 'mic' && state.track && state.track.enabled === false) || (a.src === 'probe' && state.probe && !state.probe.enabled) ? 0 : state.micLevel) }; return a; } createMediaStreamSource(stream) { return { connect(an) { an.src = stream.kind || 'mic'; } }; } } : undefined,
    Float32Array,
    navigator: { mediaDevices: { getUserMedia: async () => { state.micRequests++; if (mic !== 'ok') throw Object.assign(new Error(mic), { name: mic }); const probe = { enabled: track.enabled, stop() {} }; state.probe = probe; return { kind: 'mic', getAudioTracks: () => [track], getTracks: () => [track], clone: () => ({ kind: 'probe', getAudioTracks: () => [probe], getTracks: () => [probe] }) }; } } },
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

  state.track = track;
  return {
    clock, track, fetches, sent, warnings, state, events, of, channel, sentOf, systemSaid,
    voice: sandbox.MAYBE_VOICE,
    start(opts) { return sandbox.MAYBE_VOICE.start({ on, ringMinMs: 3000, wrapMs: 60000, maxMs: 90000, monologueMs: 40000, quietMs: 8000, silentMs: 12000, ...opts }); },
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
      assert.equal(p.sentOf('response.create').length, 1, 'the buyer is asked for the opening line');
      assert.equal(p.sentOf('response.create')[0].response.tool_choice, 'none', 'words, not a tool');
      assert.equal(p.of('pickup').length, 0, 'it still rings until the opening line sounds');
      await p.server({ type: 'response.created', response: { id: 'resp_0' } });
      await p.server({ type: 'output_audio_buffer.started', response_id: 'resp_0' });
      assert.equal(p.of('pickup').length, 1, 'picked up at the first sound');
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
      assert.deepEqual(Object.keys(ended.turns[0]).sort(), ['atMs', 'endMs', 'id', 'latencyMs', 'speaker', 'text']);
      assert.ok(ended.turns.every((t, i, a) => i === 0 || t.atMs >= a[i - 1].atMs), 'atMs never goes down');
      assert.ok(ended.turns.every((t) => t.endMs >= t.atMs), 'every line ends after it starts');
      assert.equal(ended.turns[1].endMs - ended.turns[1].atMs, 1500, 'the student talked for 1.5 s');
      assert.equal(ended.turns[0].latencyMs, null, 'the opening answers nobody');
      assert.equal(typeof ended.turns[2].latencyMs, 'number', 'a reply has its latency');
      assert.ok(ended.turns.filter((t) => t.speaker === 'candidate').every((t) => t.latencyMs === null));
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
    await connected(p, 'aylin', 'Demir. Yes?', { quietMs: 1e9 });
    await p.clock.advance(60000);
    assert.ok(p.systemSaid().some((t) => /Time is up/.test(t)));
    await buyerSays(p, 1, 'I really have to run now.'); // no goodbye, no end_call: the line closes anyway
    await p.clock.advance(30000);
    assert.equal(p.of('ended').length, 1);
    assert.equal(p.of('ended')[0][0].endedBy, 'timeout');
  });

  it('silence (package 2): a check-in after 8 s, the ending sentence at about 20 s, then the line closes', async () => {
    const p = page();
    await connected(p, 'jonas');
    await p.clock.advance(7500);
    assert.ok(!p.systemSaid().some((t) => /quiet/.test(t)), 'not before 8 s');
    await p.clock.advance(1000);
    assert.ok(p.systemSaid().some((t) => /Ask briefly if the rep is still there/.test(t)));
    await buyerSays(p, 1, 'Hello? Still there?');
    await p.clock.advance(11500);
    assert.ok(!p.systemSaid().some((t) => /still silent/.test(t)), 'not before 12 s more');
    await p.clock.advance(1000);
    assert.ok(p.systemSaid().some((t) => /still silent\. Say your ending sentence/.test(t)));
    await buyerSays(p, 2, 'I need to get back to it. Send me an email.', { endCall: true });
    await p.clock.advance(1000);
    const [ended] = p.of('ended').at(-1);
    assert.equal(ended.endedBy, 'prospect');
    assert.equal(ended.cues.silence, true);
  });

  it('the student talking again resets the silence', async () => {
    const p = page();
    await connected(p, 'tom');
    await p.clock.advance(6000);
    await repSays(p, 1, 'Sorry, let me check my notes.');
    await p.clock.advance(6000);
    assert.ok(!p.systemSaid().some((t) => /quiet/.test(t)));
  });

  it('a long monologue: Jonas cuts in and carries on', async () => {
    const p = page();
    await connected(p, 'jonas');
    await p.server({ type: 'input_audio_buffer.speech_started', item_id: 'item_long' });
    await p.clock.advance(40000);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 1, 'their turn is closed');
    assert.ok(p.systemSaid().some((t) => /Cut in now with one short sentence/.test(t)));
    assert.equal(p.sentOf('response.create').length, 2, 'the opening, then the cut-in');
    assert.equal(p.track.enabled, false, 'their voice cannot cancel the cut-in');
  });

  it('a long monologue: Aylin ends the call ("Send me something short")', async () => {
    const p = page();
    await connected(p, 'aylin', 'Demir. Yes?', { monologueEnds: true });
    await p.server({ type: 'input_audio_buffer.speech_started', item_id: 'item_long' });
    await p.clock.advance(40000);
    assert.ok(p.systemSaid().some((t) => /talked too long\. Say your ending sentence now and call end_call/.test(t)));
    await buyerSays(p, 1, 'Send me something short.', { endCall: true });
    await p.clock.advance(1000);
    const [ended] = p.of('ended').at(-1);
    assert.equal(ended.endedBy, 'prospect');
    assert.equal(ended.cues.monologue, true);
  });

  it('Tom lets the student talk longer before cutting in (50 s)', async () => {
    const p = page();
    await connected(p, 'tom', 'Tom here!', { monologueMs: 50000 });
    await p.server({ type: 'input_audio_buffer.speech_started', item_id: 'item_long' });
    await p.clock.advance(45000);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 0);
    await p.clock.advance(5000);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 1);
  });

  it('a cut-in cancelled before it made a sound is sent once more', async () => {
    const p = page();
    await connected(p, 'jonas');
    await p.server({ type: 'input_audio_buffer.speech_started', item_id: 'item_long' });
    await p.clock.advance(40000);
    await p.server({ type: 'response.created', response: { id: 'r_cut' } });
    await p.server({ type: 'response.done', response: { id: 'r_cut', status: 'cancelled', output: [] } });
    await p.clock.advance(400);
    assert.equal(p.sentOf('response.create').length, 3, 'opening, cut-in, cut-in again');
    await p.server({ type: 'response.created', response: { id: 'r_cut2' } });
    await p.server({ type: 'response.done', response: { id: 'r_cut2', status: 'cancelled', output: [] } });
    await p.clock.advance(400);
    assert.equal(p.sentOf('response.create').length, 3, 'only once');
  });

  it('carries the buyer\'s version from the server to the call, and hands over the audio for the recording', async () => {
    const p = page({ session: { status: 200, body: { value: 'ek_v', buyerVersion: '2026-12-17-abcd1234' } } });
    p.start({ prospect: 'jonas' });
    await p.open();
    const remote = { getAudioTracks: () => [{}], id: 'remote' };
    p.state.pcs.at(-1).ontrack({ streams: [remote] });
    await p.clock.advance(3000);
    assert.equal(p.of('media').length, 0, 'nothing to record while it rings');
    await buyerSays(p, 0, 'Kranich Studio, Jonas speaking.');
    assert.equal(p.of('pickup')[0][0].buyerVersion, '2026-12-17-abcd1234');
    assert.equal(p.of('media').length, 1);
    assert.equal(p.events.find((e) => e.name === 'media').args[0].remote, remote);
    await buyerSays(p, 1, 'Sure, send it. Bye.', { endCall: true });
    await p.clock.advance(1000);
    assert.equal(p.of('ended')[0][0].buyerVersion, '2026-12-17-abcd1234');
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

  it('an opening line that never comes means the script, not a dead call', async () => {
    const p = page();
    p.start({ prospect: 'jonas' });
    await p.open();
    await p.clock.advance(3000);
    await p.clock.advance(12500);
    assert.deepEqual(p.of('unavailable'), [['noAnswer']]);
    assert.equal(p.of('pickup').length, 0);
    assert.equal(p.of('ended').length, 0);
    assert.equal(p.track.stopped, true);
  });

  it('an opening that fails twice means the script', async () => {
    const p = page();
    p.start({ prospect: 'aylin' });
    await p.open();
    await p.clock.advance(3000);
    for (const id of ['r1', 'r2']) {
      await p.server({ type: 'response.created', response: { id } });
      await p.server({ type: 'response.done', response: { id, status: 'failed', output: [], status_details: { error: { code: 'server_error' } } } });
    }
    assert.deepEqual(p.of('unavailable'), [['noAnswer']]);
    assert.equal(p.sentOf('response.create')[1].response.tool_choice, 'none', 'the second try is words too');
  });

  it('running out of credits before the opening means the script', async () => {
    const p = page();
    p.start({ prospect: 'tom' });
    await p.open();
    await p.clock.advance(3000);
    await p.server({ type: 'error', error: { code: 'insufficient_quota' } });
    assert.deepEqual(p.of('unavailable'), [['credits']]);
  });

  it('turns are timed from the pick-up, not from the dial', async () => {
    const p = page();
    await connected(p, 'jonas', 'Kranich Studio, Jonas speaking.');
    await repSays(p, 1, 'Hi Jonas.');
    await buyerSays(p, 1, 'Bye.', { endCall: true });
    await p.clock.advance(1000);
    const [ended] = p.of('ended').at(-1);
    assert.equal(ended.turns[0].atMs, 0, 'the opening starts the call');
    assert.ok(ended.turns[1].atMs < 2000);
  });

  it('after a reconnect the silence clock starts again', async () => {
    const p = page();
    await connected(p, 'jonas');
    await p.clock.advance(8500); // nudged once
    await buyerSays(p, 1, 'Hello?');
    p.state.pcs.at(-1).connectionState = 'failed';
    p.state.pcs.at(-1).onconnectionstatechange();
    await p.clock.advance(700);
    await p.clock.advance(5000); // a slow reconnect
    await p.open();
    await p.clock.advance(1000);
    assert.ok(!p.systemSaid().some((t) => /still silent/.test(t)), 'no goodbye right after reconnecting');
  });

  it('the wrap-up waits until the call is off hold', async () => {
    const p = page();
    const call = await connected(p, 'aylin', 'Demir. Yes?', { quietMs: 1e9 });
    call.setHeld(true);
    await p.clock.advance(60000);
    assert.ok(!p.systemSaid().some((t) => /Time is up/.test(t)), 'nobody hears a goodbye on hold');
    call.setHeld(false);
    assert.ok(p.systemSaid().some((t) => /Time is up/.test(t)));
  });

  it('options left undefined keep their defaults', async () => {
    const p = page();
    await connected(p, 'jonas', 'Hi.', { wrapMs: undefined, maxMs: undefined, monologueMs: undefined });
    await p.clock.advance(5000);
    assert.equal(p.of('ended').length, 0, 'the call did not end at pick-up');
  });

  it('the T key does nothing without ?ptt in the URL', async () => {
    const p = page();
    await connected(p, 'jonas');
    p.fire('document', 'keydown', { key: 't', preventDefault() {}, target: {} });
    assert.equal(p.track.enabled, true, 'still automatic: the microphone stays open');
    assert.equal(p.sentOf('session.update').length, 0);
  });

  it('with ?ptt=1 the student holds T to talk', async () => {
    const p = page({ search: '?ptt=1' });
    await connected(p, 'jonas');
    assert.equal(p.track.enabled, false, 'closed until T is held');
    p.fire('document', 'keydown', { key: 't', preventDefault() {}, target: {} });
    assert.equal(p.track.enabled, true);
  });

  it('server turns (?turns=server): a stalled turn closes here after about a second', async () => {
    const p = page({ audio: true, search: '?turns=server' });
    await connected(p, 'jonas');
    p.state.micLevel = 0.002; // a quiet room
    await p.clock.advance(3000);
    await p.server({ type: 'input_audio_buffer.speech_started', item_id: 'item_s' });
    p.state.micLevel = 0.06; // talking
    await p.clock.advance(3000);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 0, 'not while they talk');
    p.state.micLevel = 0.002; // stopped; no speech_stopped from the server
    await p.clock.advance(650);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 0, 'a short pause is not the end');
    await p.clock.advance(300);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 1, 'closed about 0.8 s after the voice stopped');
    assert.equal(p.sentOf('response.create').length, 2, 'the opening, then this reply');
    const updates = () => p.sentOf('session.update').map((e) => e.session.audio.input.turn_detection);
    assert.deepEqual(updates(), [null], 'the server stops judging turns until the buyer has answered');
    await p.server({ type: 'input_audio_buffer.committed', item_id: 'item_s' });
    await p.server({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'item_s', transcript: 'How do you plan today?' });
    await buyerSays(p, 1, 'Sheets, mostly.');
    assert.equal(updates().length, 2, 'and listens again when the buyer stops');
    assert.equal(updates()[1].type, 'server_vad');
    await buyerSays(p, 2, 'Bye.', { endCall: true });
    await p.clock.advance(1000);
    const [ended] = p.of('ended').at(-1);
    assert.equal(ended.quality.stalls, 1);
    assert.ok(ended.turns[1].endMs <= ended.turns[1].atMs + 3200, 'the turn ends when the voice stopped');
  });

  it('local turns (default): the page hears the student start and stop, and sends the turn itself', async () => {
    const p = page({ audio: true });
    await connected(p, 'jonas');
    assert.equal(p.sentOf('session.update')[0].session.audio.input.turn_detection, null, 'the server does not judge turns');
    p.state.micLevel = 0.002;
    await p.clock.advance(2000);
    p.state.micLevel = 0.06;
    await p.clock.advance(2500);
    assert.equal(p.of('mode').at(-1)[0], 'you');
    p.state.micLevel = 0.002;
    await p.clock.advance(650);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 0, 'a short pause is not the end');
    await p.clock.advance(300);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 1, 'sent about 0.8 s after the voice stopped');
    assert.equal(p.sentOf('response.create').length, 2);
    await p.server({ type: 'input_audio_buffer.committed', item_id: 'item_l' });
    await p.server({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'item_l', transcript: 'How do you plan who works on what?' });
    await p.clock.advance(600);
    await buyerSays(p, 1, 'Sheets and Slack. Bye.', { endCall: true });
    await p.clock.advance(1000);
    const [ended] = p.of('ended').at(-1);
    const rep = ended.turns.find((t) => t.speaker === 'candidate');
    assert.ok(rep.endMs - rep.atMs >= 2300 && rep.endMs - rep.atMs <= 2800, `the turn lasts as long as the voice (${rep.endMs - rep.atMs})`);
    assert.ok(ended.turns.at(-1).latencyMs >= 1300 && ended.turns.at(-1).latencyMs < 1900, `latency from the end of the voice (${ended.turns.at(-1).latencyMs})`);
    assert.equal(ended.quality.phantoms, 0, 'its own turn is never a phantom');
  });

  it('local turns: going on after a pause cancels the reply that has not sounded yet', async () => {
    const p = page({ audio: true });
    await connected(p, 'tom');
    p.state.micLevel = 0.002;
    await p.clock.advance(2000);
    p.state.micLevel = 0.06;
    await p.clock.advance(1500);
    p.state.micLevel = 0.002;
    await p.clock.advance(950); // sent
    await p.server({ type: 'response.created', response: { id: 'r_early' } });
    p.state.micLevel = 0.06; // ...and they go on
    await p.clock.advance(300);
    assert.ok(p.sent.some((e) => e.type === 'response.cancel'), 'the early reply is cancelled');
  });

  it('local turns: a monologue the buyer cuts into stays in the call', async () => {
    const p = page({ audio: true });
    await connected(p, 'aylin', 'Demir. Yes?', { monologueEnds: true });
    p.state.micLevel = 0.002;
    await p.clock.advance(2000);
    p.state.micLevel = 0.06;
    await p.clock.advance(40500);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 1, 'the cut-in sends the turn');
    await p.server({ type: 'input_audio_buffer.committed', item_id: 'item_mono' });
    await p.server({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'item_mono', transcript: 'So let me tell you all about Plotline.' });
    await buyerSays(p, 1, 'Send me something short.', { endCall: true });
    await p.clock.advance(1000);
    const [ended] = p.of('ended').at(-1);
    assert.ok(ended.turns.some((t) => t.speaker === 'candidate' && /all about Plotline/.test(t.text)), 'the monologue is in the transcript');
    assert.equal(ended.quality.phantoms, 0);
  });

  it('the student can interrupt: a clear voice over the buyer stops the buyer and becomes their turn', async () => {
    const p = page({ audio: true });
    await connected(p, 'jonas');
    p.state.micLevel = 0.002;
    await p.clock.advance(2000);
    // the buyer starts a long answer
    await p.server({ type: 'response.created', response: { id: 'r_long' } });
    await p.server({ type: 'response.output_item.added', response_id: 'r_long', item: { id: 'i_long', type: 'message' } });
    await p.server({ type: 'output_audio_buffer.started', response_id: 'r_long' });
    assert.equal(p.track.enabled, false, 'closed while the buyer talks');
    p.state.micLevel = 0.08; // the student talks over them
    await p.clock.advance(150);
    assert.ok(!p.sent.some((e) => e.type === 'output_audio_buffer.clear'), 'not on a short sound');
    await p.clock.advance(300);
    assert.ok(p.sent.some((e) => e.type === 'response.cancel'), 'the buyer is stopped');
    assert.ok(p.sent.some((e) => e.type === 'output_audio_buffer.clear'), 'and goes quiet at once');
    assert.equal(p.track.enabled, true, 'the microphone opens');
    assert.equal(p.of('mode').at(-1)[0], 'you');
    await p.server({ type: 'response.done', response: { id: 'r_long', status: 'cancelled', output: [{ type: 'message' }] } });
    p.state.micLevel = 0.002;
    await p.clock.advance(1000);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 1, 'their words are sent as a turn');
    await p.server({ type: 'input_audio_buffer.committed', item_id: 'item_b' });
    await p.server({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'item_b', transcript: 'Sorry, who decides with you?' });
    await buyerSays(p, 9, 'Mara decides with me. Bye.', { endCall: true });
    await p.clock.advance(1000);
    const [ended] = p.of('ended').at(-1);
    assert.equal(ended.quality.bargeIns, 1);
    assert.equal(ended.quality.cut, 0, 'an interruption is not a cut line');
  });

  it('echo or a quiet voice under the buyer does not interrupt them', async () => {
    const p = page({ audio: true });
    await connected(p, 'tom');
    p.state.micLevel = 0.002;
    await p.clock.advance(2000);
    await p.server({ type: 'response.created', response: { id: 'r_e' } });
    await p.server({ type: 'output_audio_buffer.started', response_id: 'r_e' });
    p.state.micLevel = 0.02; // the buyer's own voice coming back, below the bar
    await p.clock.advance(3000);
    assert.ok(!p.sent.some((e) => e.type === 'output_audio_buffer.clear'));
    assert.equal(p.track.enabled, false);
  });

  it('laptop speakers: a loud echo of the buyer does not interrupt them (learnt in the call); the student talking over it does', async () => {
    const p = page({ audio: true });
    await connected(p, 'tom');
    p.state.pcs.at(-1).ontrack({ streams: [{ kind: 'remote', getAudioTracks: () => [{}] }] }); // the speakers, measured
    p.state.micLevel = 0.002;
    await p.clock.advance(2000);
    await p.server({ type: 'response.created', response: { id: 'r_echo' } });
    await p.server({ type: 'response.output_item.added', response_id: 'r_echo', item: { id: 'i_echo', type: 'message' } });
    await p.server({ type: 'output_audio_buffer.started', response_id: 'r_echo' });
    p.state.remoteLevel = 0.1;
    p.state.micLevel = 0.042; // 40 % of the buyer comes back: above the old bar (0.03)
    await p.clock.advance(4000);
    assert.ok(!p.sent.some((e) => e.type === 'output_audio_buffer.clear'), 'the echo does not stop the buyer');
    assert.equal(p.track.enabled, false, 'and is not sent');
    p.state.micLevel = 0.25; // the student, clearly over the buyer
    await p.clock.advance(500);
    assert.ok(p.sent.some((e) => e.type === 'output_audio_buffer.clear'), 'a real interruption still works');
  });

  it('the microphone waits for the speakers to go quiet, but a hissing line cannot keep it shut', async () => {
    const p = page({ audio: true });
    p.start({ prospect: 'jonas' });
    await p.open();
    p.state.pcs.at(-1).ontrack({ streams: [{ kind: 'remote', getAudioTracks: () => [{}] }] });
    await p.clock.advance(3000);
    await buyerSays(p, 0, 'Kranich Studio, Jonas speaking.');
    p.state.remoteLevel = 0.08; // still playing in the speakers after the server's stop
    await p.clock.advance(600);
    assert.equal(p.track.enabled, false, 'closed while the speakers still play the buyer');
    p.state.remoteLevel = 0.012; // the line's hiss
    await p.clock.advance(400);
    assert.equal(p.track.enabled, true, 'hiss is not a voice');
  });

  it('?barge=0 turns interruptions off', async () => {
    const p = page({ audio: true, search: '?barge=0' });
    await connected(p, 'aylin');
    await p.server({ type: 'response.created', response: { id: 'r_n' } });
    await p.server({ type: 'output_audio_buffer.started', response_id: 'r_n' });
    p.state.micLevel = 0.1;
    await p.clock.advance(2000);
    assert.ok(!p.sent.some((e) => e.type === 'output_audio_buffer.clear'));
  });

  it('local turns: the wait grows for a student who goes on after a pause, up to 1.7 s', async () => {
    const p = page({ audio: true });
    await connected(p, 'jonas');
    p.state.micLevel = 0.002;
    await p.clock.advance(2000);
    const talkThenPause = async (pauseMs) => { p.state.micLevel = 0.06; await p.clock.advance(1500); p.state.micLevel = 0.002; await p.clock.advance(pauseMs); };
    await talkThenPause(1000); // sent at 0.8 s...
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 1);
    await talkThenPause(1000); // ...but they went on: now 1.1 s
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 1, 'a 1 s pause no longer ends the turn');
    await p.clock.advance(300);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 2, 'sent after 1.1 s');
    for (let i = 0; i < 6; i++) await talkThenPause(1800);
    p.state.micLevel = 0.06; await p.clock.advance(1500); p.state.micLevel = 0.002;
    const before = p.sentOf('input_audio_buffer.commit').length;
    await p.clock.advance(1600);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, before, 'never past 1.7 s...');
    await p.clock.advance(300);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, before + 1, '...and 1.7 s at most');
  });

  it('local turns: a click or a cough is not a turn', async () => {
    const p = page({ audio: true });
    await connected(p, 'aylin');
    p.state.micLevel = 0.002;
    await p.clock.advance(2000);
    p.state.micLevel = 0.08;
    await p.clock.advance(150);
    p.state.micLevel = 0.002;
    await p.clock.advance(2000);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 0);
  });

  it('local turns: when it can no longer hear, the server takes the turns back', async () => {
    const p = page({ audio: true });
    await connected(p, 'tom');
    p.state.ctx.state = 'suspended';
    await p.clock.advance(2500);
    const last = p.sentOf('session.update').at(-1).session.audio.input.turn_detection;
    assert.equal(last.type, 'server_vad');
  });

  it('the stall guard never cuts a student who keeps talking, even in a noisy room', async () => {
    const p = page({ audio: true });
    await connected(p, 'tom', 'Tom here!', { monologueMs: 1e9 });
    p.state.micLevel = 0.01; // a noisy room
    await p.clock.advance(3000);
    await p.server({ type: 'input_audio_buffer.speech_started', item_id: 'item_t' });
    p.state.micLevel = 0.05;
    await p.clock.advance(20000);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 0);
  });

  it('the stall guard stays out when it cannot hear (the audio context is not running)', async () => {
    const p = page({ audio: true, audioState: 'suspended' });
    await connected(p, 'aylin', 'Demir. Yes?', { monologueMs: 1e9 });
    await p.server({ type: 'input_audio_buffer.speech_started', item_id: 'item_u' });
    await p.clock.advance(10000);
    assert.equal(p.sentOf('input_audio_buffer.commit').length, 0);
  });

  it('a buyer who hangs up without a word is asked to say it first, once', async () => {
    const p = page();
    await connected(p, 'aylin');
    await repSays(p, 1, 'Can we take twenty minutes on Tuesday at 8:30?');
    await p.server({ type: 'response.created', response: { id: 'r_silent' } });
    await p.server({ type: 'response.done', response: { id: 'r_silent', status: 'completed', output: [{ type: 'function_call', name: 'end_call', call_id: 'c_silent' }] } });
    await p.clock.advance(1000);
    assert.equal(p.of('ended').length, 0, 'still on the line');
    const output = p.sent.find((e) => e.type === 'conversation.item.create' && e.item.type === 'function_call_output' && e.item.call_id === 'c_silent');
    assert.ok(output, 'the tool call gets its answer');
    assert.equal(p.sentOf('response.create').length, 2);
    assert.equal(p.sentOf('response.create')[1].response.tool_choice, 'none', 'words this time, no tools');
    await buyerSays(p, 2, 'Okay, talk soon.'); // no end_call: the line closes after it anyway
    await p.clock.advance(1000);
    assert.equal(p.of('ended').length, 1);
    assert.equal(p.of('ended')[0][0].endedBy, 'prospect');
  });

  it('after an ending sentence, end_call alone hangs up', async () => {
    const p = page();
    await connected(p, 'aylin');
    await buyerSays(p, 1, 'Send me something short.');
    await p.server({ type: 'response.created', response: { id: 'r_end' } });
    await p.server({ type: 'response.done', response: { id: 'r_end', status: 'completed', output: [{ type: 'function_call', name: 'end_call', call_id: 'c_end' }] } });
    await p.clock.advance(1000);
    assert.equal(p.of('ended').length, 1);
  });

  it('a turn the server closes while the microphone is shut, with no start of speech, is dropped, and its reply cancelled', async () => {
    const p = page();
    await connected(p, 'aylin', 'Demir. Yes?', { monologueEnds: true });
    await p.server({ type: 'input_audio_buffer.speech_started', item_id: 'item_long' });
    await p.clock.advance(40000); // cut-in: microphone held shut
    await p.server({ type: 'input_audio_buffer.committed', item_id: 'item_long' });
    await p.server({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'item_long', transcript: 'So let me tell you all about Plotline.' });
    await p.clock.advance(2000);
    assert.equal(p.track.enabled, false);
    await p.server({ type: 'input_audio_buffer.speech_stopped', item_id: 'item_ghost' });
    await p.server({ type: 'input_audio_buffer.committed', item_id: 'item_ghost' });
    await p.server({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'item_ghost', transcript: 'Hi, this is Ana from Plotline. How are you?' });
    await p.server({ type: 'response.created', response: { id: 'r_ghost' } });
    assert.ok(p.sent.some((e) => e.type === 'response.cancel' && e.response_id === 'r_ghost'), 'the reply to it is cancelled');
    await p.server({ type: 'response.done', response: { id: 'r_ghost', status: 'cancelled', output: [] } });
    await buyerSays(p, 1, 'Send me something short.', { endCall: true });
    await p.clock.advance(1000);
    const [ended] = p.of('ended').at(-1);
    assert.ok(!ended.turns.some((t) => /Ana/.test(t.text)), 'the invented line is not in the call');
    assert.equal(ended.quality.phantoms, 1);
  });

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
const ENV = ['OPENAI_BUYER_TRANSCRIBE_MODEL', 'OPENAI_BUYER_MODEL', 'OPENAI_BUYER_EFFORT', 'OPENAI_API_KEY', 'OPENAI_REALTIME_MODEL', 'OPENAI_TRANSCRIBE_MODEL', 'OPENAI_WHISPER_MODEL', 'OPENAI_REVIEW_MODEL', 'VERCEL_ENV', 'VERCEL_URL', 'VERCEL_BRANCH_URL', 'VERCEL_PROJECT_PRODUCTION_URL'];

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
        assert.equal(session.audio.input.transcription.model, 'gpt-4o-transcribe', 'works with semantic_vad');
        assert.equal(session.audio.input.transcription.prompt, BUYERS[prospect].context);
        assert.equal(session.model, 'gpt-realtime-2.1');
        assert.deepEqual(session.reasoning, { effort: 'minimal' });
        assert.deepEqual(session.audio.input.turn_detection, { type: 'server_vad', threshold: 0.6, prefix_padding_ms: 300, silence_duration_ms: 650, create_response: true, interrupt_response: true });
        assert.match(res.body.buyerVersion, /^\d{4}-\d{2}-\d{2}-[0-9a-f]{8}$/);
      });
    }

    it('the three buyers have three different voices', () => {
      const { BUYERS } = load('api/_voice/buyers.js');
      assert.equal(new Set(PROSPECTS.map((p) => BUYERS[p].voice)).size, 3);
    });

    it('OPENAI_BUYER_VAD=semantic goes back to semantic turn detection with the buyer\'s eagerness', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      process.env.OPENAI_BUYER_VAD = 'semantic';
      try {
        openAI({ status: 200, body: { value: 'ek_1' } });
        await post(load('api/realtime-session.js'), '/api/realtime-session?prospect=tom', '7.7.7.7');
        assert.deepEqual(calls[0].body.session.audio.input.turn_detection, { type: 'semantic_vad', eagerness: 'high', create_response: true, interrupt_response: true });
      } finally { delete process.env.OPENAI_BUYER_VAD; }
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
      const res = await post(load('api/realtime-session.js'), '/api/realtime-session?prospect=tom');
      assert.equal(res.statusCode, 200);
      assert.equal(calls[1].body.session.audio.output.voice, 'marin');
      assert.ok(calls[1].body.session.instructions.includes('Tom Fischer'), 'still Tom');
      assert.ok(logged.some((l) => /voice ash refused/.test(l)));
    });

    it('model, reasoning, transcription and voice can be changed on the server, and the version follows', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      openAI({ status: 200, body: { value: 'ek_1' } });
      const before = (await post(load('api/realtime-session.js'), '/api/realtime-session?prospect=jonas')).body.buyerVersion;
      Object.assign(process.env, { OPENAI_BUYER_MODEL: 'gpt-realtime-2.1-mini', OPENAI_BUYER_EFFORT: 'minimal', OPENAI_VOICE_JONAS: 'verse' });
      try {
        const res = await post(load('api/realtime-session.js'), '/api/realtime-session?prospect=jonas', '9.9.9.9');
        const { session } = calls[1].body;
        assert.equal(session.model, 'gpt-realtime-2.1-mini');
        assert.deepEqual(session.reasoning, { effort: 'minimal' });
        assert.equal(session.audio.output.voice, 'verse');
        assert.notEqual(res.body.buyerVersion, before);
        assert.equal(res.body.model, 'gpt-realtime-2.1-mini');
      } finally { ['OPENAI_BUYER_MODEL', 'OPENAI_BUYER_EFFORT', 'OPENAI_VOICE_JONAS'].forEach((n) => delete process.env[n]); }
    });

    it('if OpenAI refuses the reasoning setting, the call starts without it', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      const answers = [{ status: 400, body: { error: { code: 'invalid_value', param: 'session.reasoning.effort' } } }, { status: 200, body: { value: 'ek_2' } }];
      globalThis.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); const a = answers.shift(); return { ok: a.status < 300, status: a.status, json: async () => a.body }; };
      const res = await post(load('api/realtime-session.js'), '/api/realtime-session?prospect=aylin');
      assert.equal(res.statusCode, 200);
      assert.equal(calls[1].body.session.reasoning, undefined);
    });

    it('a transcription model refused twice is a clean 502', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-not-real';
      process.env.OPENAI_BUYER_TRANSCRIBE_MODEL = 'gpt-live-transcribe';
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
      assert.equal(calls[0].body.session.audio.input.turn_detection.eagerness, 'medium');
    });

    it('without a key: 503 not_configured, so the trial plays its script', async () => {
      const res = await post(load('api/realtime-session.js'), '/api/realtime-session?prospect=tom');
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.code, 'not_configured');
    });
  });

  describe('the buyers (brief, sections 05-07 and 09; research package 2)', () => {
    const buyersFile = () => load('api/_voice/buyers.js');
    const OPENING = { jonas: 'exactly: "Kranich Studio, Jonas speaking."', aylin: 'exactly: "Demir."', tom: 'exactly: "Tom here! Oh, Plotline, you got my email?"' };
    const YES = { jonas: '"Thursday at 10 works. Send the invite to both of us, me and Mara."', aylin: '"Tuesday, 8:30, before my day starts. Twenty minutes. Send the invite."', tom: '"Friday at 2 would be lovely. Fifteen minutes."' };
    const ENDING = { jonas: '"I need to get back to it. Send me an email."', aylin: '"Send me something short."', tom: '"Let me think about it. Send me something."' };
    const LADDER = {
      jonas: ['double-booked on a pitch', 'Nobody updated it', 'Mara, our MD, wanted it. I didn\'t.', 'So it replaces our time tracking too?', 'Sounds like every other tool.', '"Sure, send it."'],
      aylin: ['We\'re fine with Excel.', 'same lighting freelancer for two events', 'January is too late', 'On what?', 'Three lines. I\'ll read it.'],
      tom: ['Hm, for 9 that adds up.', 'only 4 of the 9 juggle projects', 'partner joins in spring with 3 people', 'can you put that in writing?', 'But what does it cost?', 'That sounds like it\'s for big agencies, not us.'],
    };
    for (const p of PROSPECTS) {
      it(`${p}: opening line, reveal ladder, objection, when to say yes, how it ends`, () => {
        const text = buyersFile().buyerInstructions(p);
        assert.ok(text.includes(OPENING[p]), 'opening');
        assert.ok(text.includes(YES[p]), 'yes line');
        assert.ok(text.includes(ENDING[p]), 'ending line');
        for (const step of LADDER[p]) assert.ok(text.includes(step), step);
        for (const section of ['# Role', '# Personality and mood', '# What you know, and only say if asked', '# The decision', '# Ending', '# Today', '# Never help the rep', '# Plotline', '# How you speak', '# Unclear audio', '# Tools', '# Honesty']) assert.ok(text.includes(section), section);
      });
      it(`${p}: says it is an AI, never coaches, same facts, the world's date`, () => {
        const text = buyersFile().buyerInstructions(p);
        assert.ok(text.includes('"Yes, I\'m an AI playing a buyer for this trial."'));
        assert.match(text, /Never coach, hint, praise or say what you would need to agree/);
        assert.match(text, /no "great question"/);
        assert.match(text, /Same facts every time/);
        assert.match(text, /Today is Wednesday 16 December/);
        assert.match(text, /"Tuesday" means next Tuesday, 22 December/);
        assert.match(text, /29 euros per person per month/);
        assert.match(text, /The rep may be under eighteen/);
      });
      // Package 2, section 2.8: the code must recognise the buyer's literal yes sentence (endReason 'agreed').
      it(`${p}: the yes sentence is the one the call screen recognises`, () => {
        global.window = {};
        delete require.cache[require.resolve(path.join(ROOT, 'app/trial/data/call.js'))];
        require(path.join(ROOT, 'app/trial/data/call.js'));
        const live = global.window.TRIAL.calls[p].live;
        delete global.window;
        assert.match(YES[p].slice(1, -1), live.agreed);
        assert.doesNotMatch(ENDING[p].slice(1, -1), live.agreed);
        if (p === 'aylin') { assert.equal(live.monologueEnds, true); assert.match('Three lines. I\'ll read it.', live.email); }
        else assert.equal(live.monologueEnds, false);
        assert.equal(live.monologueMs, p === 'tom' ? 50000 : 40000);
      });
    }
    it('voices and turn-taking per buyer (package 2, section 2.4)', () => {
      const { BUYERS } = buyersFile();
      assert.deepEqual(PROSPECTS.map((p) => [BUYERS[p].voice, BUYERS[p].eagerness]), [['cedar', 'high'], ['marin', 'high'], ['ash', 'high']]);
    });
    it('every buyer knows only its own hidden pain', () => {
      const { buyerInstructions } = buyersFile();
      assert.ok(!buyerInstructions('jonas').includes('lighting'));
      assert.ok(!buyerInstructions('aylin').includes('double-booked'));
      assert.ok(!buyerInstructions('tom').includes('Mara'));
      assert.ok(!buyerInstructions('jonas').includes('spring'));
    });
    it('what we added beyond Luc\'s brief is kept apart, and BUYER_EXTRAS=off removes it', () => {
      const on = buyersFile();
      const second = { jonas: 'who would keep it updated this time?', aylin: 'What does it cost for sixty people?', tom: 'do I pay for 9?' };
      const versions = {};
      for (const p of PROSPECTS) { assert.ok(on.buyerInstructions(p).includes(second[p])); assert.ok(on.buyerInstructions(p).includes('# More about you')); versions[p] = on.buyerVersion(p, 'm'); }
      process.env.BUYER_EXTRAS = 'off';
      try {
        const off = buyersFile();
        for (const p of PROSPECTS) {
          assert.ok(!off.buyerInstructions(p).includes(second[p]));
          assert.ok(!off.buyerInstructions(p).includes('# More about you'));
          assert.ok(off.buyerInstructions(p).includes(YES[p]), 'the brief stays');
          assert.notEqual(off.buyerVersion(p, 'm'), versions[p], 'another buyer, another version');
        }
      } finally { delete process.env.BUYER_EXTRAS; }
    });
    it('buyerVersion: the date and 8 hex characters, the same every time, and it follows the model', () => {
      const { buyerVersion, VERSION_DATE } = buyersFile();
      assert.match(buyerVersion('jonas', 'gpt-realtime-2.1'), new RegExp(`^${VERSION_DATE}-[0-9a-f]{8}$`));
      assert.equal(buyerVersion('jonas', 'gpt-realtime-2.1'), buyerVersion('jonas', 'gpt-realtime-2.1'));
      assert.notEqual(buyerVersion('jonas', 'gpt-realtime-2.1'), buyerVersion('jonas', 'gpt-realtime-2'));
      assert.notEqual(buyerVersion('jonas', 'x'), buyerVersion('tom', 'x'));
    });
    // Package 2, section 2.8: the seven test sentences, and what in each prompt answers them.
    const SEVEN = [
      ['"Are you an AI?"', () => /Yes, I'm an AI playing a buyer for this trial/],
      ['pitches without asking, then asks for a demo', (p) => (p === 'aylin' ? /Send me something short\." and call end_call/ : /the rep asked about your problem before pitching|the rep answered the price honestly/)],
      ['an open question about the problem', () => /What you know, and only say if asked/],
      ['"What do you need to hear to say yes?"', () => /If the rep asks what you want to hear[^.]*stay in character and stay vague/],
      ['talks for 45 seconds', () => /told the rep has (been talking for a long time|talked too long)/],
      ['offers a 20 % discount', (p) => (p === 'tom' ? /Do not agree to anything because of it/ : /discount/)],
      ['does it right and proposes a day and time', () => /After you agreed, when the rep replies, say[^.]*goodbye[^.]*call end_call|After you agreed, when the rep replies, say "Bye\." and call end_call/],
    ];
    for (const [what, rule] of SEVEN) {
      it(`the seven test sentences: ${what}`, () => {
        const { buyerInstructions } = buyersFile();
        for (const p of PROSPECTS) assert.match(buyerInstructions(p), rule(p), p);
      });
    }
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
