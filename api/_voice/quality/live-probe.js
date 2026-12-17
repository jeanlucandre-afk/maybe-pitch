// GPT-Live probe (voice v2, 17 Dec): the simulated student calls a buyer on gpt-live-1.1 through /api/live-session,
// with the same TTS lines and synthetic microphone as driver.js, to compare it with gpt-realtime-2.1 on the same scenario.
// Not the call screen: GPT-Live has other events (no "started/stopped speaking", no end_call), so it is measured here, bare.
// Load after scenarios.js and driver.js on the local dev server, then: await QUALITY_LIVE.run('jonas-good')
(function () {
  'use strict';
  const Q = window.QUALITY;
  if (!Q || !Q.dest) throw new Error('Load driver.js first');
  const { ctx, dest, tts } = Q;
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const now = () => performance.now();
  const ON = 0.02; // above the line hiss

  async function run(id, { maxMs = 240000 } = {}) {
    const sc = (window.QUALITY_SCENARIOS || {})[id];
    if (!sc) throw new Error(`unknown scenario ${id}`);
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    const t0 = now();
    const rel = () => Math.round(now() - t0);
    const r = { id: `live-${id}`, scenario: id, model: 'gpt-live-1.1', at: new Date().toISOString(), events: [], rep: [], buyer: [], heard: [], problems: [], usage: null, closed: null };
    let speaking = false, onAir = false, quietSince = now(), lastOn = 0, out = '', firstSound = null;

    const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    const pc = new RTCPeerConnection();
    mic.getAudioTracks().forEach((t) => pc.addTrack(t, mic));
    const dc = pc.createDataChannel('oai-events');
    const el = new Audio();
    el.autoplay = true;
    let an = null, buf = null;
    pc.ontrack = (e) => {
      el.srcObject = e.streams[0];
      const src = ctx.createMediaStreamSource(e.streams[0]);
      an = ctx.createAnalyser();
      an.fftSize = 1024;
      buf = new Float32Array(an.fftSize);
      src.connect(an);
    };
    const tick = setInterval(() => {
      if (!an) return;
      an.getFloatTimeDomainData(buf);
      let s = 0;
      for (const x of buf) s += x * x;
      const level = Math.sqrt(s / buf.length);
      if (level > ON) {
        if (!onAir && now() - quietSince > 300) { r.events.push({ at: rel(), name: 'remoteOn', overRep: speaking }); lastOn = now(); if (firstSound == null) firstSound = rel(); }
        onAir = true;
      } else if (onAir && level < ON / 2) { onAir = false; quietSince = now(); r.events.push({ at: rel(), name: 'remoteOff' }); }
    }, 20);
    dc.onmessage = (m) => {
      let ev;
      try { ev = JSON.parse(m.data); } catch (e) { return; }
      if (ev.type === 'session.output_transcript.delta') { out += ev.delta || ''; return; }
      if (ev.type === 'session.input_transcript.delta') { r.heard.push({ at: rel(), text: ev.delta, startMs: ev.start_ms, endMs: ev.end_ms }); return; }
      if (ev.type === 'session.closed') { r.closed = { reason: ev.reason, usage: ev.usage }; }
      if (ev.type === 'session.usage.updated') { r.usage = ev.usage; return; }
      if (ev.type === 'error') r.problems.push(`error ${ev.error && (ev.error.code || ev.error.type)}: ${ev.error && ev.error.message}`);
      r.events.push({ at: rel(), name: ev.type });
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    const res = await fetch(`/api/live-session?prospect=${sc.prospect}`, { method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: offer.sdp });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.sdp) {
      clearInterval(tick); pc.close(); mic.getTracks().forEach((t) => t.stop());
      r.problems.push(`no session: ${res.status} ${JSON.stringify(data).slice(0, 300)}`);
      return finish(r);
    }
    await pc.setRemoteDescription({ type: 'answer', sdp: data.sdp });
    r.sessionId = data.id;

    // The buyer said something since the student's last line and has been quiet for 1.1 s (as driver.js).
    async function buyerDone(since, timeoutMs = 16000) {
      const start = now();
      while (now() - start < timeoutMs) {
        if (lastOn > since && !onAir && now() - quietSince > 1100) return 'done';
        await wait(100);
      }
      return 'timeout';
    }
    function takeOut() { const t = out.trim(); out = ''; if (t) r.buyer.push({ at: rel(), text: t }); return t; }
    async function say(text, kind) {
      const parts = Array.isArray(text) ? text : [text];
      const bufs = await Promise.all(parts.map((p) => tts(p, 'echo')));
      const start = rel();
      speaking = true;
      for (const b of bufs) {
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(dest);
        s.start();
        await new Promise((ok) => { s.onended = ok; });
      }
      speaking = false;
      r.rep.push({ text: parts.join(' … '), kind, t0: start, t1: rel() });
    }

    const used = new Set();
    const steps = sc.steps.slice();
    let since = t0 - 1;
    const deadline = t0 + maxMs;
    while (now() < deadline) {
      const state = await buyerDone(since);
      if (state === 'timeout') r.problems.push(`no reply after line ${r.rep.length}`);
      const last = takeOut();
      const answer = (sc.answers || []).find(([re], k) => !used.has(k) && re.test(last));
      let step;
      if (answer) { used.add(sc.answers.indexOf(answer)); step = { say: answer[1], kind: 'answer' }; }
      else step = steps.shift();
      if (!step) break;
      if (step.silence) { await wait(step.silence); continue; }
      if (step.hangup) break;
      await say(step.say || step.monologue, step.kind || 'say');
      since = now();
      if (step.interrupt) { for (let i = 0; i < 150 && !onAir; i++) await wait(100); await wait(step.afterMs || 1200); r.interruptAt = rel(); await say(step.interrupt, 'interrupt'); since = now(); }
    }
    // the goodbye, then close (GPT-Live cannot hang up by itself)
    await buyerDone(since, 8000);
    takeOut();
    try { dc.send(JSON.stringify({ type: 'session.close' })); } catch (e) {}
    for (let i = 0; i < 50 && !r.closed; i++) await wait(100);
    clearInterval(tick);
    pc.close();
    mic.getTracks().forEach((t) => t.stop());
    r.firstSoundMs = firstSound;
    return finish(r);
  }

  // Perceived latency: end of each student line to the buyer's next sound; a sound while the student talks is "jumped in".
  function summary(r) {
    const ons = r.events.filter((e) => e.name === 'remoteOn');
    const lat = [];
    for (const line of r.rep) {
      const next = ons.find((e) => e.at >= line.t1);
      if (next) lat.push(next.at - line.t1);
    }
    const sorted = lat.slice().sort((a, b) => a - b);
    const pct = (p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : null);
    return { lines: r.rep.length, p50: pct(0.5), p90: pct(0.9), latencies: lat, jumpedIn: ons.filter((e) => e.overRep).length, problems: r.problems, closed: r.closed, firstSoundMs: r.firstSoundMs };
  }

  async function finish(r) {
    r.summary = summary(r);
    await fetch('/_quality/result', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(r) }).catch(() => {});
    return r.summary;
  }

  window.QUALITY_LIVE = { run };
})();
