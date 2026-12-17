// The simulated student, in the browser: a text-to-speech voice talks to the AI buyer through the real call screen
// (#call-<id>) and the same WebRTC path as the demo. Only the microphone is replaced, by the TTS audio.
// Loaded by hand into the trial page on the local dev server (never deployed):
//   const s = document.createElement('script'); s.src = '/_quality/scenarios.js'; document.head.append(s);
//   then the same for '/_quality/driver.js', then: await QUALITY.run('jonas-good')
// Every run posts its timeline, the call:ended detail and the engine's counters to /_quality/result.
(function () {
  'use strict';
  if (window.QUALITY) return;
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const now = () => performance.now();

  // ---------- the microphone is the TTS ----------
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const dest = ctx.createMediaStreamDestination();
  // A real microphone is never exactly silent: a quiet room under the voice (about -50 dBFS), as a headset would give.
  // Pure digital silence kept the server's turn detection waiting for 18 s in the first test call.
  const ROOM = Number(new URLSearchParams(location.search).get('room') || 0.003);
  if (ROOM > 0) {
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * ROOM;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.connect(dest);
    src.start();
  }
  const realGUM = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    if (!constraints || !constraints.audio) return realGUM(constraints);
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    return new MediaStream(dest.stream.getAudioTracks().map((t) => t.clone())); // a fresh track per call: the engine stops its own
  };
  const ttsCache = new Map();
  async function tts(text, voice) {
    const key = `${voice}|${text}`;
    if (ttsCache.has(key)) return ttsCache.get(key);
    const r = await fetch('/_quality/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice }) });
    if (!r.ok) throw new Error(`tts ${r.status}`);
    const buf = await ctx.decodeAudioData(await r.arrayBuffer());
    ttsCache.set(key, buf);
    return buf;
  }

  // ---------- the buyer as the student hears it: onsets for the latency, and an optional echo (?echo=0.15) ----------
  // The echo stands for laptop speakers with no echo cancellation at all: the buyer's voice goes back into the microphone.
  const ECHO = Number(new URLSearchParams(location.search).get('echo') || 0);
  let remoteSrc = null, remoteAn = null, remoteBuf = null, echoGain = null;
  function hearBuyer(stream) {
    try {
      if (remoteSrc) { remoteSrc.disconnect(); if (echoGain) echoGain.disconnect(); }
      remoteSrc = ctx.createMediaStreamSource(stream);
      remoteAn = ctx.createAnalyser();
      remoteAn.fftSize = 1024;
      remoteBuf = new Float32Array(remoteAn.fftSize);
      remoteSrc.connect(remoteAn);
      if (ECHO > 0) {
        // laptop speakers: the buyer comes back into the microphone, quieter and a little late (?echodelay=, ms; 60 by default)
        echoGain = ctx.createGain();
        echoGain.gain.value = ECHO;
        const delay = ctx.createDelay(1);
        delay.delayTime.value = Number(new URLSearchParams(location.search).get('echodelay') || 60) / 1000;
        remoteSrc.connect(delay); delay.connect(echoGain); echoGain.connect(dest);
      }
    } catch (e) { console.warn('[quality] cannot hear the buyer', e && e.name); }
  }
  let onAir = false, quietSince = 0, lastTick = 0;
  setInterval(() => {
    // A late tick means the page was frozen or throttled (hidden pane): the engine's own ticks were late too, and the call is suspect.
    const gap = now() - lastTick;
    lastTick = now();
    if (run && gap > 400) run.events.push({ at: run.rel(), name: 'timerGap', ms: Math.round(gap) });
    if (!run || !remoteAn) return;
    remoteAn.getFloatTimeDomainData(remoteBuf);
    let sum = 0;
    for (const x of remoteBuf) sum += x * x;
    const level = Math.sqrt(sum / remoteBuf.length);
    if (level > 0.01) {
      if (!onAir && now() - quietSince > 300) run.events.push({ at: run.rel(), name: 'remoteOn', overRep: run.speaking });
      onAir = true;
    } else if (onAir) { onAir = false; quietSince = now(); run.events.push({ at: run.rel(), name: 'remoteOff' }); }
  }, 20);

  // ---------- watching the engine through the real call screen ----------
  let run = null;
  const V = window.MAYBE_VOICE;
  if (!V) throw new Error('Load the trial page first: MAYBE_VOICE is missing');
  const realStart = V.start;
  V.start = (opts) => {
    const on = {};
    for (const [name, fn] of Object.entries(opts.on || {})) {
      on[name] = (...args) => {
        if (run && name !== 'level') run.event(name, args);
        if (name === 'media' && args[0] && args[0].remote) hearBuyer(args[0].remote);
        return fn(...args);
      };
    }
    const handle = realStart({ ...opts, on });
    if (run) run.handle = handle;
    return handle;
  };

  function Run(id) {
    const r = { id, t0: now(), events: [], rep: [], speaking: false, mode: 'idle', modeAt: now(), buyerSpoke: false, lastBuyer: '', ended: false, detail: null, engine: null, pickedAt: null, ttsSeconds: 0, problems: [], seen: new Set() };
    const rel = () => Math.round(now() - (r.pickedAt || r.t0));
    r.event = (name, args) => {
      const a = args[0];
      const e = { at: rel(), name };
      if (name === 'turn') {
        // the first words (for timing) and the final line (for the text); the deltas in between would only weigh
        const seen = r.seen.has(a.id);
        r.seen.add(a.id);
        if (a.speaker === 'prospect') { r.lastBuyer = a.text; if (r.speaking) e.overRep = true; }
        if (seen && !a.final) return;
        Object.assign(e, { id: a.id, speaker: a.speaker, text: a.text, final: a.final, first: !seen });
      }
      else if (name === 'mode') { e.mode = a; r.mode = a; r.modeAt = now(); if (a === 'agent') { r.buyerSpoke = true; if (r.speaking) e.overRep = true; } }
      else if (name === 'pickup') { r.pickedAt = now(); e.at = 0; e.buyerVersion = a && a.buyerVersion; }
      else if (name === 'phase') { e.phase = a; if (a === 'ending') r.ended = true; }
      else if (name === 'notice') e.notice = a && a.text;
      else if (name === 'unavailable') { e.reason = a; r.unavailable = a; }
      else if (name === 'ended') { r.ended = true; r.engine = { endedBy: a.endedBy, durationMs: a.durationMs, buyerVersion: a.buyerVersion, cues: a.cues, quality: a.quality, turns: a.turns }; }
      r.events.push(e);
    };
    r.rel = rel;
    return r;
  }

  // The buyer has said something since the student's last line and has been quiet for a moment.
  async function buyerDone(r, timeoutMs = 16000) {
    const start = now();
    while (now() - start < timeoutMs) {
      if (r.ended) return 'ended';
      if (r.buyerSpoke && r.mode !== 'agent' && now() - r.modeAt > 1100) return 'done';
      await wait(100);
    }
    return 'timeout';
  }

  async function play(r, text) {
    const buf = await tts(text, 'echo');
    r.ttsSeconds += buf.duration;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(dest);
    src.start();
    await new Promise((ok) => { src.onended = ok; });
    return buf.duration;
  }
  // text: a line, or several parts said with a thinking pause of gapMs between them.
  async function say(r, text, kind = 'say', gapMs = 0) {
    const parts = Array.isArray(text) ? text : [text];
    await Promise.all(parts.map((t) => tts(t, 'echo'))); // ready before the first word, so the pause is only the pause
    const t0 = r.rel();
    r.speaking = true;
    r.buyerSpoke = false;
    let seconds = 0;
    for (let k = 0; k < parts.length; k++) {
      if (k) { r.speaking = false; await wait(gapMs); r.speaking = true; }
      seconds += await play(r, parts[k]);
    }
    r.speaking = false;
    r.rep.push({ text: parts.join(' … '), kind, t0, t1: r.rel(), seconds: Math.round(seconds * 10) / 10, gapMs: parts.length > 1 ? gapMs : 0 });
  }
  // Talk over the buyer: once they have been speaking for afterMs.
  async function interrupt(r, text, afterMs) {
    await tts(text, 'echo');
    for (let i = 0; i < 150 && r.mode !== 'agent'; i++) await wait(100);
    await wait(afterMs);
    r.interruptAt = r.rel();
    await say(r, text, 'interrupt');
  }

  function reset(pid) {
    /* the call screen keeps one state per buyer; a test call starts fresh */
    clCalls[pid] = clFresh(pid); // eslint-disable-line no-undef
    if (T.callRecs) delete T.callRecs[pid];
    if (pid === 'jonas') T.call1 = null;
    try { sessionStorage.removeItem(clRecKey(pid)); } catch (e) {} // eslint-disable-line no-undef
  }

  async function logCall(r, log) {
    for (let i = 0; i < 40 && !document.querySelector('[data-call="log"]'); i++) await wait(100);
    const pick = document.querySelector(`[data-cout="${log.outcome}"]`);
    if (!pick) { r.problems.push('no after-call form'); return; }
    pick.click();
    await wait(150);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    set('clnext', log.next); set('cldate', log.date); set('cltimei', log.time); set('clwho', log.who);
    document.getElementById('cln').value = `test call ${r.id}`;
    document.getElementById('cln').dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-call="log"]').click();
  }

  async function runScenario(id) {
    const sc = (window.QUALITY_SCENARIOS || {})[id];
    if (!sc) throw new Error(`unknown scenario ${id}`);
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    const r = run = Run(id);
    const gotEnded = new Promise((ok) => document.addEventListener('call:ended', (e) => { if (e.detail.prospect === sc.prospect) ok(e.detail); }, { once: true }));
    reset(sc.prospect);
    location.hash = '#crm';
    await wait(300);
    location.hash = `#call-${sc.prospect}`;
    for (let i = 0; i < 300 && !r.pickedAt && !r.unavailable; i++) await wait(100);
    if (!r.pickedAt) { r.problems.push(`no pick-up (${r.unavailable || 'timeout'})`); return finish(r, sc, null); }

    const used = new Set();
    const steps = sc.steps.slice();
    while (!r.ended) {
      const state = await buyerDone(r);
      if (state === 'ended') break;
      const answer = (sc.answers || []).find(([re], k) => !used.has(k) && re.test(r.lastBuyer));
      let step;
      if (answer) { used.add(sc.answers.indexOf(answer)); step = { say: answer[1], kind: 'answer' }; }
      else step = steps.shift();
      if (!step) break;
      if (step.silence) { await wait(step.silence); continue; }
      if (step.hangup) { document.querySelector('[data-call="end"]').click(); break; }
      if (step.interrupt) {
        // say a line that makes the buyer talk, then talk over the answer
        await say(r, step.say, 'say');
        await interrupt(r, step.interrupt, step.afterMs || 1200);
        continue;
      }
      await say(r, step.say || step.monologue, step.kind || (step.monologue ? 'monologue' : 'say'), step.gapMs || 0);
    }
    // A good call ends with the buyer hanging up; give them the time to.
    for (let i = 0; i < 200 && !r.ended; i++) await wait(100);
    if (!r.ended) { r.repHungUp = true; document.querySelector('[data-call="end"]').click(); }
    await wait(800);
    await logCall(r, sc.log);
    const detail = await Promise.race([gotEnded, wait(9000).then(() => null)]);
    return finish(r, sc, detail);
  }

  async function finish(r, sc, detail) {
    run = null;
    const result = { id: r.id, prospect: sc.prospect, path: sc.path, expect: sc.expect, at: new Date().toISOString(), problems: r.problems, repHungUp: !!r.repHungUp, unavailable: r.unavailable || null, ttsSeconds: Math.round(r.ttsSeconds), rep: r.rep, events: r.events, engine: r.engine, detail };
    await fetch('/_quality/result', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result) }).catch(() => {});
    return { id: r.id, endedBy: detail && detail.endedBy, endReason: detail && detail.endReason, turns: detail && detail.turns.length, problems: r.problems };
  }

  window.QUALITY = { run: runScenario, ctx, tts, dest }; // dest: the synthetic microphone, for live-probe.js
})();
