/* GPT-Live engine for the sales trial's buyers (voice v2b, 17 Dec): gpt-live-1.1, full duplex, over WebRTC.
 * Same interface as assets/voice/buyer-call.js (MAYBE_VOICE.start, the same callbacks and handle), so the call screen and the
 * quality bench work unchanged. Chosen with ?engine=live or ?engine=realtime; the default is ENGINE_DEFAULT below.
 * What GPT-Live does by itself, and Realtime needed the page for: knowing when the student has finished, letting the student
 * interrupt, waiting through a pause mid-sentence (measured on Luc's cases, CALIDAD-VOZ-v2.md).
 * What the page still does: hang up (GPT-Live has no end_call: the call ends once the buyer's goodbye or ending sentence has
 * been said and the line is quiet), the silence, monologue and time-up nudges (session.instructions.append), mute, hold,
 * push to talk, one reconnect, the turns and the report. The session is made by api/live-session.js: the key stays there.
 * Each turn: { id, speaker, text, atMs, endMs, latencyMs } (ms from pick-up; latencyMs = the buyer's first sound after the
 * student's voice stopped, as heard on this computer).
 */
(function () {
  'use strict';
  if (window.MAYBE_VOICE_LIVE) return;

  // GPT-Live by default since 17 Dec (CALIDAD-VOZ-v2.md: 8/8 calls right, replies sooner, no talking into the student's pauses).
  // ?engine=realtime goes back to OpenAI Realtime (assets/voice/buyer-call.js); if GPT-Live cannot start, a dial falls back to it.
  const ENGINE_DEFAULT = 'live';
  const params = new URLSearchParams(location.search);
  const ENGINE = (params.get('engine') || ENGINE_DEFAULT).toLowerCase() === 'live' ? 'live' : 'realtime';
  const DEBUG = params.has('voicedebug');
  const SPEAKER_SAFE = params.get('duplex') !== '1';

  const REQUEST_MS = 10000, CONNECT_MS = 12000, LINK_GRACE_MS = 6000, RETRY_MS = 600, OPENING_GIVE_UP_MS = 12000, MIC_PROMPT_MS = 700;
  const TICK_MS = 50, HOLD_NOTICE_MS = 8000, MIN_AFTER_RETRY_MS = 60000;
  // Sound: the buyer is speaking while the speakers carry more than the line's hiss (about 0.01); the student while the
  // microphone carries a voice above the room's own noise. HANG_MS bridges the gaps between words.
  const REMOTE_ON = 0.025, MIC_MIN = 0.006, HANG_MS = 400, ONSET_QUIET_MS = 300;
  // A line is over when its speaker has been quiet and sent no words for this long, or when the other one starts a line.
  const TURN_IDLE_MS = 2500, SPLIT_GAP_MS = 900;
  // Laptop speakers (Luc's test, 17 Dec): the buyer comes back into the microphone. GPT-Live then hears itself and cuts its own
  // lines short (measured with 40 % echo: "…team lost", "…me and", a question left unanswered). So, by default, while the
  // buyer is audible the microphone is sent only when the student has the floor: they were already talking, or they talk
  // over the buyer clearly (BARGE_MS of voice above the room and above the buyer's own echo). ?duplex=1: always sent.
  // The echo is learnt in each call: how much of the buyer's level comes back into the microphone while only the buyer talks.
  // The bar sits ECHO_MARGIN times above 80 % of the echo's own peaks (a median let 2 echo peaks through at 40 % echo, 17 Dec).
  // The gate only works when this call has an echo (ECHO_GATE): with a headset the line stays full duplex, as measured 8/8.
  const REOPEN_MS = 250, BARGE_MS = 300, ECHO_MARGIN = 2, ECHO_PCT = 0.8, ECHO_START = 0.6, ECHO_MIN_SAMPLES = 15, ECHO_GATE = 0.08;
  // Hang up: the buyer's goodbye or ending sentence has been said, no words for HANGUP_WORDS_MS and the speakers quiet for HANGUP_QUIET_MS.
  const HANGUP_WORDS_MS = 900, HANGUP_QUIET_MS = 1300, HANGUP_MAX_MS = 15000;
  const MONOLOGUE_GAP_MS = 1500; // a student "talking without a break": no pause longer than this
  const SILENT_END_MS = 10000; // after the last silence nudge, the page hangs up if the buyer did not
  const DEAL_QUIET_MS = 4000, DEAL_END_MS = 6000; // after a deal: a goodbye asked for after 4 s of quiet, the line closed 6 s later
  const DRAIN_MS = 1800; // after hanging up, the last words still on their way
  const MAX_TURNS = 200, MAX_TURN_LENGTH = 2000;
  const DEFAULTS = { endpoint: '/api/live-session', wrapMs: 330000, maxMs: 390000, monologueMs: 40000, monologueEnds: false, quietMs: 8000, silentMs: 12000 };

  // A buyer's last words that close the call ("Cheers." ended a test call that then never hung up, 17 Dec).
  const GOODBYE = /\b(good ?bye|bye(?:-bye| now| for now)?|cheers|take care|ciao|tsch(?:ü|u)ss|(?:talk|speak|chat) (?:to you )?(?:then|soon|later|on \w+|friday|tuesday|thursday|next week)|see you(?: \w+)?|have a (?:good|great|nice) (?:one|day|evening|weekend))\b[.!]*\s*$/i;
  // The rep said goodbye ("Great, I will send the invite. Bye, Tom") and the buyer answered in a few words, not a question:
  // the call is over. A bare "thanks" is not a goodbye ("Got it, thanks." / "What else?" went on, review 17 Dec).
  const REP_CLOSE = /\b(bye|good ?bye|talk soon|speak soon|see you(?: \w+)?|take care|have a (?:good|great|nice) \w+)\b[\s,]*(?:\w+)?[.!]*\s*$/i;
  const SHORT_REPLY_WORDS = 6;
  const ENDING = /\b(send me an email|send me something(?: short)?|i need to get back to it)\b[.!]*\s*$/i;
  const WORDS = /[\p{L}\p{N}]/u;

  const PROBLEM = {
    micDenied: 'Microphone blocked. Allow it in the address bar, then try again.',
    micMissing: 'No microphone found. Connect one, then try again.',
    micBusy: 'The microphone is in use by another app. Close it, then try again.',
    micLost: 'The microphone stopped working. Check it, then try again.',
    insecure: 'The microphone only works on HTTPS or localhost.',
    unsupported: 'This browser cannot make the call. Use Chrome.',
    network: 'Connection lost. Check the internet, then try again.',
    credits: 'The voice service is out of credits.',
    busy: 'Too many attempts. Wait a moment, then try again.',
    origin: 'This address is not allowed to start a call.',
    noAnswer: 'The line went quiet. Try again.',
    server: 'The call could not connect. Try again.',
  };
  // The page's messages to the buyer (as in buyer-call.js, without end_call: the page hangs up).
  const SAY = {
    wrap: 'Time is up: you have to go now. Right now, if every condition under The decision has happened, agree with your exact sentence; otherwise say your ending sentence.',
    monologue: 'The rep has been talking for a long time without asking anything. Cut in now with one short sentence, in character.',
    monologueEnd: 'The rep has talked too long. Cut in now and say your ending sentence.',
    quiet: 'The line has been quiet for a while. Ask briefly, right now, if the rep is still there.',
    silent: 'The line is still silent. Say your ending sentence now.',
    // after a deal the ending sentence would undo it (the grading reads a later "let me think about it" as no deal)
    afterDeal: 'The rep has nothing more to say. Say a warm, short goodbye now, ending with "Bye." Do not change what you agreed.',
    held: secs => `The rep put you on hold for ${secs} seconds and is back now. React briefly, as your instructions say under Hold.`,
  };

  let current = null;
  const now = () => performance.now();
  const elapsed = c => Math.max(0, Math.round(now() - c.startedAt));
  function emit(c, name, ...args) {
    const fn = c.on && c.on[name];
    if (typeof fn !== 'function') return;
    try { fn(...args); } catch (error) { console.warn('[voice-live] handler failed', name, error); }
  }
  function note(c, what, extra) { if (c.quality.log.length < 400) c.quality.log.push(Object.assign({ at: elapsed(c), what }, extra || {})); }

  // ---------- notice ----------
  function noticeFor(c) {
    if (!c || c.phase === 'ending') return null;
    if (c.phase === 'failed') return { text: c.problem, action: 'Try again', kind: 'failed' };
    if (c.phase === 'reconnecting') return { text: 'Connection lost. Reconnecting…', kind: 'reconnecting' };
    if (c.phase === 'connecting') return c.everLive ? { text: 'Reconnecting…', kind: 'reconnecting' } : c.waitingForMic ? { text: 'Allow the microphone to start the call.', kind: 'mic' } : null;
    if (c.audioBlocked) return { text: 'The call has no sound yet.', action: 'Turn on sound', kind: 'sound' };
    if (c.manual && c.everLive) return { text: c.talking ? 'Talking… let go to send.' : 'Push to talk: hold the button while you speak.', kind: 'ptt' };
    return null;
  }
  function renderNotice(c) {
    if (!c || c.ended) return;
    const shown = noticeFor(c);
    const key = shown ? `${shown.kind}|${shown.text}` : '';
    if (key === c.noticeKey) return;
    c.noticeKey = key;
    emit(c, 'notice', shown);
  }

  // ---------- turns, from the transcript deltas ----------
  // start_ms/end_ms are on the session's clock: mapped to the call's clock through the moment the session started.
  const callMs = (c, sessionMs) => (typeof sessionMs === 'number' && c.link && c.link.sessionAt != null ? Math.max(0, Math.round(c.link.sessionAt + sessionMs - c.startedAt)) : elapsed(c));
  function openTurn(c, speaker, atMs) {
    const t = { id: `${speaker === 'candidate' ? 'u' : 'b'}${++c.seq}`, speaker, text: '', atMs, endMs: null, final: false, lastWordAt: now(), latencyMs: null };
    c.turns.push(t);
    if (c.turns.length > MAX_TURNS * 2) c.turns.splice(0, c.turns.length - MAX_TURNS * 2);
    return t;
  }
  function closeTurn(c, t) {
    if (!t || t.final) return;
    t.final = true;
    if (t.endMs == null) t.endMs = elapsed(c);
    show(c, t);
    if (t.speaker === 'prospect') checkClosing(c, t);
  }
  function show(c, t) {
    if (!WORDS.test(t.text)) return;
    emit(c, 'turn', { id: t.id, speaker: t.speaker, text: t.text.trim(), atMs: t.atMs, final: t.final });
  }
  // The words arrive late (the student's about 1.3 s after they were said, measured): each one goes by when it was said.
  // A line of one speaker goes on until the other one has started a line since; a late word joins the line it belongs to.
  function onWords(c, speaker, event) {
    const delta = String(event.delta || '');
    if (!delta) return;
    if (!c.everLive && speaker === 'prospect') pickUp(c);
    const key = speaker === 'prospect' ? 'outTurn' : 'inTurn';
    const other = speaker === 'prospect' ? 'inTurn' : 'outTurn';
    const at = callMs(c, event.start_ms);
    const theirs = c[other];
    let t = c[key];
    // Talking over each other, the words interleave: a line is only cut where its own speaker paused (SPLIT_GAP_MS), so a
    // sentence said over the other one stays whole ("Send me something" / "short" / ". Bye" split one, 17 Dec).
    // wordEnd: when its last word ended, on the words' own clock (endMs may have been set from the page's clock when it closed)
    const gap = !t ? Infinity : typeof event.start_ms === 'number' && t.wordEnd != null ? at - t.wordEnd : now() - t.lastWordAt;
    const theyCameBetween = t && theirs && WORDS.test(theirs.text) && theirs.atMs > t.atMs && theirs.atMs <= at && gap > SPLIT_GAP_MS;
    if (speaker === 'prospect' && c.closingTurn && WORDS.test(delta) && !c.hangingUp) { c.closingTurn = null; c.closingAt = 0; } // they went on: read it again when they stop
    if (!t || theyCameBetween || (t.final && !(theirs && theirs.atMs > at) && now() - t.lastWordAt > TURN_IDLE_MS)) {
      if (theirs && !theirs.final && WORDS.test(delta) && (theirs.wordEnd == null || theirs.wordEnd <= at)) closeTurn(c, theirs); // the other one has finished
      if (t && !t.final) closeTurn(c, t);
      t = c[key] = openTurn(c, speaker, at);
      if (speaker === 'prospect') { t.latencyMs = c.pendingLatency; c.pendingLatency = null; }
    }
    t.text = (t.text + delta).slice(0, MAX_TURN_LENGTH);
    t.lastWordAt = now();
    if (typeof event.end_ms === 'number') t.endMs = Math.max(t.endMs || 0, callMs(c, event.end_ms));
    const wordEnd = typeof event.end_ms === 'number' ? callMs(c, event.end_ms) : typeof event.start_ms === 'number' ? at : null;
    if (wordEnd != null) t.wordEnd = Math.max(t.wordEnd || 0, wordEnd);
    c.lastActivity = now();
    show(c, t);
  }
  function finalTurns(c) {
    let last = 0;
    return c.turns
      .filter(t => WORDS.test(t.text))
      .slice(-MAX_TURNS)
      .map(t => {
        last = Math.max(last, t.atMs);
        const endMs = Math.max(last, t.endMs != null ? t.endMs : last + 400 * t.text.trim().split(/\s+/).length);
        return { id: t.id, speaker: t.speaker, text: t.text.replace(/’/g, "'").replace(/\s+/g, ' ').trim().slice(0, MAX_TURN_LENGTH), atMs: last, endMs, latencyMs: t.latencyMs == null ? null : t.latencyMs };
      });
  }

  // ---------- the buyer hangs up ----------
  // Read together with the buyer's other words of the last seconds: talked over, a sentence arrives in pieces ("Send" / "me something" / "short.").
  const CLOSING_WINDOW_MS = 8000;
  function checkClosing(c, t) {
    const recent = c.turns.filter(x => x.speaker === 'prospect' && (x === t || now() - x.lastWordAt < CLOSING_WINDOW_MS));
    const text = recent.map(x => x.text).join(' ').replace(/\s+/g, ' ').trim();
    const before = c.turns.filter(x => x.speaker === 'candidate' && x.atMs <= t.atMs && WORDS.test(x.text)).pop();
    const repClosed = !!before && REP_CLOSE.test(before.text.replace(/\s+/g, ' ').trim()) && !/\?/.test(t.text) && t.text.trim().split(/\s+/).length <= SHORT_REPLY_WORDS;
    if (!c.dealDone && (c.opts.deal || []).some(re => re && typeof re.test === 'function' && re.test(text))) { c.dealDone = true; note(c, 'deal'); }
    if (!(GOODBYE.test(text) || ENDING.test(text) || repClosed)) return;
    if (!c.closingTurn) note(c, 'closing', { text: text.slice(-80) });
    c.closingTurn = t;
    c.closingAt = c.closingAt || now();
    if (c.studentStreakStart && c.studentAt - c.studentStreakStart > 20000 && now() - c.studentAt < 5000) c.monologueEnding = true; // cut off a long monologue
  }

  // ---------- sound ----------
  function level(analyser, data) {
    if (!analyser) return 0;
    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (const x of data) sum += x * x;
    return Math.sqrt(sum / data.length);
  }
  const orb = x => Math.max(0, Math.min(1, (x - 0.012) * 7));
  const percentile = (list, q) => { if (!list.length) return 0; const s = list.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
  const median = list => percentile(list, 0.5);
  function listen(link, stream, size) {
    if (!link.ctx) return {};
    try {
      const analyser = link.ctx.createAnalyser();
      analyser.fftSize = size || 1024;
      link.ctx.createMediaStreamSource(stream).connect(analyser);
      return { analyser, data: new Float32Array(analyser.fftSize) };
    } catch (error) { return {}; }
  }
  function updateMic(c) {
    const track = c.link && c.link.track;
    if (!track) return;
    const listening = c.phase === 'live' && c.everLive && !c.muted && !c.held && !c.hangingUp && (!c.manual || c.talking); // nobody hears you before the pick-up
    const buyerAudible = now() - (c.buyerAt || -1e9) < REOPEN_MS;
    const gate = SPEAKER_SAFE && !c.manual && (c.coupling == null ? ECHO_START : c.coupling) > ECHO_GATE; // speakers heard in this call
    track.enabled = listening && (!gate || !buyerAudible || c.floor);
  }
  function refreshMode(c) {
    if (c.ended) return;
    const mode = c.held ? 'idle' : c.studentOn || (c.manual && c.talking) ? 'you' : c.buyerOn ? 'agent' : 'idle';
    if (mode !== c.mode) { c.mode = mode; emit(c, 'mode', mode); }
  }
  // Twenty times a second: who is audible, the turns, the nudges and the hang-up.
  function tick(c) {
    const link = c.link;
    if (!link || link.closed || c.ended) return;
    const t = now();
    if (link.ctx && link.ctx.state === 'running') {
      const remote = c.held ? 0 : level(link.remoteAnalyser, link.remoteData);
      c.remoteHist.push(remote);
      if (c.remoteHist.length > 4) c.remoteHist.shift(); // the echo arrives a little late: the last 200 ms of the buyer
      if (remote > REMOTE_ON) {
        if (!c.buyerOn && t - (c.buyerOffAt || 0) > ONSET_QUIET_MS) onBuyerSound(c, t);
        c.buyerAt = t;
      }
      const wasBuyer = c.buyerOn;
      c.buyerOn = t - (c.buyerAt || -1e9) < HANG_MS;
      if (wasBuyer && !c.buyerOn) c.buyerOffAt = c.buyerAt;
      // the student, heard on a copy of the microphone that is never muted by the gate
      const listening = c.everLive && !c.muted && !c.held && !c.hangingUp && (!c.manual || c.talking);
      const mic = listening ? level(link.voiceAnalyser, link.voiceData) : 0;
      if (listening && !c.studentOn && !c.buyerOn) { c.noise.push(mic); if (c.noise.length > 200) c.noise.shift(); }
      const room = median(c.noise);
      const buyerNow = Math.max(...c.remoteHist);
      // learnt whenever the buyer is audible and the student does not have the floor (a short try at interrupting barely moves the median)
      if (listening && remote > REMOTE_ON && !c.floor) { c.echo.push(Math.max(0, mic - room) / buyerNow); if (c.echo.length > 200) c.echo.shift(); }
      const coupling = c.echo.length >= ECHO_MIN_SAMPLES ? percentile(c.echo, ECHO_PCT) : ECHO_START;
      c.coupling = coupling;
      const voice = listening && mic > Math.max(MIC_MIN, room * 2.5, coupling * buyerNow * ECHO_MARGIN);
      if (voice) {
        if (!c.studentOn) onStudentSound(c, t);
        c.studentAt = t;
      }
      const wasStudent = c.studentOn;
      c.studentOn = t - (c.studentAt || -1e9) < HANG_MS;
      if (wasStudent && !c.studentOn) c.studentOffAt = c.studentAt;
      // the floor: the student started while the buyer was quiet, or talked over the buyer clearly for BARGE_MS
      const buyerAudible = t - (c.buyerAt || -1e9) < REOPEN_MS;
      c.bargeRun = voice ? (c.bargeRun || 0) + TICK_MS : Math.max(0, (c.bargeRun || 0) - TICK_MS);
      if (!c.floor && c.studentOn && (!buyerAudible || c.bargeRun >= BARGE_MS)) {
        c.floor = true;
        if (buyerAudible) { c.quality.bargeIns += 1; note(c, 'bargeIn'); }
      }
      if (!c.studentOn) c.floor = false;
      updateMic(c);
      if (c.buyerOn || c.studentOn) c.lastActivity = t;
      if (c.buyerOn && c.studentOn && !c.overlapping) { c.overlapping = true; c.quality.overlaps += 1; }
      if (!(c.buyerOn && c.studentOn)) c.overlapping = false;
      refreshMode(c);
    }
    if (c.phase !== 'live' || !c.everLive) return;
    // lines left open: closed once their speaker has been quiet and wordless for a while
    for (const key of ['outTurn', 'inTurn']) {
      const open = c[key];
      const quiet = key === 'outTurn' ? !c.buyerOn : !c.studentOn;
      if (open && !open.final && quiet && t - open.lastWordAt > TURN_IDLE_MS) closeTurn(c, open);
    }
    if (c.outTurn && !c.outTurn.final && t - c.outTurn.lastWordAt > HANGUP_WORDS_MS) checkClosing(c, c.outTurn);
    if (c.closingTurn) {
      const said = c.closingTurn.lastWordAt;
      const quietFor = t - Math.max(c.buyerAt || 0, said);
      if ((t - said > HANGUP_WORDS_MS && quietFor > HANGUP_QUIET_MS) || t - c.closingAt > HANGUP_MAX_MS) { endCall(c, 'prospect'); return; }
    }
    if (c.held || c.hangingUp || c.closingTurn) return;
    // a monologue: the student has talked with no break for monologueMs
    if (c.studentStreakStart && c.studentOn && !c.cutInSent && t - c.studentStreakStart > c.opts.monologueMs) {
      c.cutInSent = true;
      c.cutIns += 1;
      if (c.opts.monologueEnds) c.monologueEnding = true;
      note(c, 'cutIn');
      instruct(c, c.opts.monologueEnds ? SAY.monologueEnd : SAY.monologue);
    }
    // silence on the line
    if (!c.buyerOn && !c.studentOn && c.dealDone) {
      const quiet = t - c.lastActivity;
      if (!c.byeAsked && quiet > DEAL_QUIET_MS) { c.byeAsked = true; c.lastActivity = t; note(c, 'afterDeal'); instruct(c, SAY.afterDeal); }
      else if (c.byeAsked && quiet > DEAL_END_MS) endCall(c, 'prospect');
      return;
    }
    if (!c.buyerOn && !c.studentOn) {
      const quiet = t - c.lastActivity;
      if (!c.silenceNudged && quiet > c.opts.quietMs) { c.silenceNudged = true; c.lastActivity = t; note(c, 'quiet'); instruct(c, SAY.quiet); }
      else if (c.silenceNudged && !c.silenceEnding && quiet > c.opts.silentMs) { c.silenceEnding = true; c.lastActivity = t; note(c, 'silent'); instruct(c, SAY.silent); }
      else if (c.silenceEnding && quiet > SILENT_END_MS) { endCall(c, 'prospect'); }
    }
  }
  function onBuyerSound(c, t) {
    if (!c.everLive) { pickUp(c); return; }
    // the latency of this line: from the end of the student's voice, if the student spoke since the buyer last did
    if (c.studentOffAt && c.studentOffAt > (c.buyerOffAt || 0) && !c.studentOn) {
      const ms = Math.round(t - c.studentOffAt);
      c.latencies.push(ms);
      const open = c.outTurn && !c.outTurn.final && now() - c.outTurn.lastWordAt < 1500 && c.outTurn.latencyMs == null ? c.outTurn : null;
      if (open) open.latencyMs = ms; else c.pendingLatency = ms;
    }
  }
  function onStudentSound(c, t) {
    if (!c.studentStreakStart || t - (c.studentAt || 0) > MONOLOGUE_GAP_MS) { c.studentStreakStart = t; c.cutInSent = false; }
    c.silenceNudged = c.silenceEnding = false;
  }

  // ---------- talking to GPT-Live ----------
  let seq = 0;
  function send(c, event) {
    const channel = c.link && c.link.channel;
    if (!channel || channel.readyState !== 'open') return false;
    try { channel.send(JSON.stringify(Object.assign({ event_id: `evt_page_${++seq}` }, event))); return true; } catch (error) { return false; }
  }
  const instruct = (c, content) => send(c, { type: 'session.instructions.append', delegation_id: null, content });
  function onEvent(c, event) {
    switch (event.type) {
      case 'session.started': if (c.link) c.link.sessionAt = now(); note(c, 'session.started'); break;
      case 'session.output_transcript.delta': onWords(c, 'prospect', event); break;
      case 'session.input_transcript.delta': onWords(c, 'candidate', event); break;
      case 'session.usage.updated': if (event.usage && typeof event.usage.seconds === 'number') c.usageSeconds[c.links] = event.usage.seconds; break;
      case 'session.closed':
        if (event.usage && typeof event.usage.seconds === 'number') c.usageSeconds[c.links] = event.usage.seconds;
        note(c, 'session.closed', { reason: event.reason });
        if (c.phase === 'live' && !c.hangingUp && !c.ended) fail(c, event.reason === 'content' ? 'server' : 'network', true);
        break;
      case 'error': {
        const e = event.error || {};
        note(c, 'error', { code: e.code || e.type });
        console.warn('[voice-live] error', e.code || e.type, e.message);
        if (/insufficient_quota|credit/.test(`${e.code} ${e.type}`)) fail(c, 'credits');
        break;
      }
      default: break;
    }
  }

  // ---------- connecting ----------
  const problemError = problem => Object.assign(new Error(problem), { problem });
  function micProblem(error) {
    const name = error && error.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') return 'micDenied';
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'micMissing';
    if (name === 'NotReadableError') return 'micBusy';
    return 'micLost';
  }
  function classify(error) {
    if (error && error.problem) return error.problem;
    const name = error && error.name;
    return name === 'AbortError' || name === 'TypeError' || name === 'TimeoutError' ? 'network' : 'server';
  }
  async function getAnswer(c, link, sdp) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), REQUEST_MS);
    const abort = () => timeout.abort();
    link.abort.signal.addEventListener('abort', abort, { once: true });
    try {
      const body = JSON.stringify(c.everLive ? { sdp, history: finalTurns(c).map(t => ({ speaker: t.speaker, text: t.text })) } : { sdp });
      const voice = params.get('livevoice') ? `&voice=${encodeURIComponent(params.get('livevoice'))}` : ''; // rehearsals: try a voice by ear (not in production)
      const response = await fetch(`${c.opts.endpoint}?prospect=${encodeURIComponent(c.prospect)}${voice}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: timeout.signal });
      const data = await response.json().catch(() => ({}));
      if (response.status === 503 && data.code === 'not_configured') throw problemError('notConfigured');
      if (response.ok && typeof data.sdp === 'string') { if (data.buyerVersion) c.buyerVersion = String(data.buyerVersion); return data.sdp; }
      if (data.code === 'no_credits') throw problemError('credits');
      if (response.status === 429) throw problemError('busy');
      if (response.status === 403) throw problemError('origin');
      if (response.status === 404) throw problemError('noServer');
      console.warn('[voice-live] session answered', response.status, data.code);
      throw problemError('server');
    } finally {
      clearTimeout(timer);
      link.abort.signal.removeEventListener('abort', abort);
    }
  }
  function closeTransport(link) {
    clearTimeout(link.connectTimer);
    clearTimeout(link.graceTimer);
    if (link.channel) { link.channel.onopen = link.channel.onmessage = link.channel.onclose = link.channel.onerror = null; try { link.channel.close(); } catch (error) {} }
    if (link.pc) { link.pc.ontrack = link.pc.onconnectionstatechange = null; try { link.pc.close(); } catch (error) {} }
  }
  function releaseMedia(link) {
    link.closed = true;
    link.abort.abort();
    cancelAnimationFrame(link.raf);
    clearInterval(link.ticker);
    if (link.track) link.track.onended = null;
    if (link.stream) link.stream.getTracks().forEach(track => track.stop());
    if (link.probe && link.probe !== link.stream) link.probe.getTracks().forEach(track => track.stop());
    if (link.audio) { link.audio.pause(); link.audio.srcObject = null; }
    if (link.ctx) link.ctx.close().catch(() => {});
  }
  function levels(c, link) {
    if (link.closed || c.link !== link) return;
    const mic = link.track && link.track.enabled ? orb(level(link.micAnalyser, link.micData)) : 0;
    emit(c, 'level', Math.max(mic, c.held ? 0 : orb(level(link.remoteAnalyser, link.remoteData))));
    link.raf = requestAnimationFrame(() => levels(c, link));
  }
  function linkLost(c, link) {
    if (c.link !== link || link.closed) return;
    fail(c, 'network', c.everLive);
  }

  async function openLink(c) {
    const link = { abort: new AbortController(), closed: false, sessionAt: null };
    c.link = link;
    c.links += 1;
    const alive = () => current === c && c.link === link && !link.closed;
    renderNotice(c);
    try {
      if (!window.RTCPeerConnection) throw problemError('unsupported');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw problemError('insecure');
      const promptTimer = setTimeout(() => { if (alive()) { c.waitingForMic = true; renderNotice(c); } }, MIC_PROMPT_MS);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        .catch(error => { throw problemError(micProblem(error)); })
        .finally(() => clearTimeout(promptTimer));
      c.waitingForMic = false;
      if (!alive()) { stream.getTracks().forEach(track => track.stop()); return; }
      renderNotice(c);
      link.stream = stream;
      link.track = stream.getAudioTracks()[0];
      link.track.enabled = false; // opens when the line is live
      link.track.onended = () => { if (alive() && c.phase !== 'ending') fail(c, 'micLost'); };
      try { link.ctx = new (window.AudioContext || window.webkitAudioContext)(); link.ctx.resume().catch(() => {}); } catch (error) { link.ctx = null; }
      const mic = listen(link, stream, 2048);
      link.micAnalyser = mic.analyser;
      link.micData = mic.data;
      link.probe = stream.clone ? stream.clone() : stream; // a copy the gate never mutes: the student is heard over the buyer
      if (link.probe !== stream) link.probe.getAudioTracks().forEach(track => { track.enabled = true; }); // a clone copies the muted state
      const voice = listen(link, link.probe, 4096); // about 85 ms a look: steadier than single syllables
      link.voiceAnalyser = voice.analyser;
      link.voiceData = voice.data;

      const pc = link.pc = new RTCPeerConnection();
      link.audio = new Audio();
      link.audio.autoplay = true;
      link.audio.muted = c.held;
      pc.ontrack = event => {
        if (!alive() || link.audio.srcObject) return;
        link.audio.srcObject = event.streams[0];
        link.remoteStream = event.streams[0];
        if (c.everLive) emit(c, 'media', { mic: link.stream, remote: link.remoteStream });
        const remote = listen(link, event.streams[0], 1024);
        link.remoteAnalyser = remote.analyser;
        link.remoteData = remote.data;
        link.audio.play().catch(error => { if (error.name === 'NotAllowedError' && alive()) { c.audioBlocked = true; renderNotice(c); } });
      };
      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        if (state === 'connected') { clearTimeout(link.graceTimer); link.graceTimer = null; }
        else if (state === 'failed') linkLost(c, link);
        else if (state === 'disconnected' && !link.graceTimer) link.graceTimer = setTimeout(() => linkLost(c, link), LINK_GRACE_MS);
      };
      pc.addTrack(link.track, stream);
      const channel = link.channel = pc.createDataChannel('oai-events');
      channel.onopen = () => { if (alive()) { clearTimeout(link.connectTimer); goLive(c, link); } };
      channel.onmessage = event => {
        const draining = c.drainLink === link && !c.ended;
        if (!alive() && !draining) return;
        let parsed;
        try { parsed = JSON.parse(event.data); } catch (error) { return; }
        if (draining && !/^session\.(input|output)_transcript\.delta$|^session\.(closed|usage\.updated)$/.test(parsed.type)) return;
        try { onEvent(c, parsed); } catch (error) { console.warn('[voice-live] event not handled', parsed.type, error); }
      };
      channel.onclose = () => { if (c.phase !== 'ending') linkLost(c, link); };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (!alive()) return;
      const sdp = await getAnswer(c, link, offer.sdp);
      if (!alive()) return;
      if (link.sessionAt == null) link.sessionAt = now(); // until session.started says otherwise
      await pc.setRemoteDescription({ type: 'answer', sdp });
      if (!alive()) return;
      link.connectTimer = setTimeout(() => { if (alive() && c.phase !== 'live') fail(c, 'network'); }, CONNECT_MS);
      link.ticker = setInterval(() => tick(c), TICK_MS);
    } catch (error) {
      c.waitingForMic = false;
      if (!alive()) return;
      if (!(error && error.problem)) console.warn('[voice-live] could not connect', error);
      fail(c, classify(error));
    }
  }
  function goLive(c, link) {
    c.phase = 'live';
    updateMic(c);
    if (c.muted || c.held) send(c, { type: 'session.input_audio.mute' });
    if (link.ctx && link.ctx.state === 'suspended') link.ctx.resume().catch(() => {});
    levels(c, link);
    renderNotice(c);
    if (c.everLive) {
      c.lastActivity = now();
      c.silenceNudged = c.silenceEnding = false;
      emit(c, 'phase', 'live');
      armTimers(c);
    } else {
      clearTimeout(c.openingTimer);
      c.openingTimer = setTimeout(() => { if (!c.everLive) fail(c, 'noAnswer'); }, OPENING_GIVE_UP_MS);
    }
  }
  // The first sound (or word) of the opening line: the call exists, and its clock starts.
  function pickUp(c) {
    if (current !== c || c.phase !== 'live' || c.everLive) return;
    clearTimeout(c.openingTimer);
    const base = elapsed(c);
    c.everLive = true;
    c.startedAt = now();
    c.startedAtIso = new Date().toISOString();
    c.lastActivity = now();
    c.turns.forEach(t => { t.atMs = Math.max(0, t.atMs - base); if (t.endMs != null) t.endMs = Math.max(0, t.endMs - base); });
    note(c, 'pickup');
    updateMic(c);
    armTimers(c);
    emit(c, 'pickup', { startedAt: c.startedAtIso, buyerVersion: c.buyerVersion });
    if (c.link && c.link.remoteStream) emit(c, 'media', { mic: c.link.stream, remote: c.link.remoteStream });
    emit(c, 'phase', 'live');
    renderNotice(c);
  }
  function armTimers(c) {
    const left = Math.max(MIN_AFTER_RETRY_MS, c.opts.maxMs - elapsed(c));
    clearTimeout(c.wrapTimer);
    clearTimeout(c.endTimer);
    c.wrapTimer = setTimeout(() => {
      if (c.phase !== 'live' || c.hangingUp || c.closingTurn) return;
      if (c.held) { c.wrapPending = true; return; }
      c.timeUp = true;
      note(c, 'wrap');
      instruct(c, SAY.wrap);
    }, Math.max(0, left - (c.opts.maxMs - c.opts.wrapMs)));
    let waited = 0;
    const timeUp = () => {
      if (c.phase !== 'live') return;
      c.timeUp = true;
      if (c.buyerOn && waited++ < 10) { c.endTimer = setTimeout(timeUp, 1000); return; } // not mid-word: up to 10 s more
      endCall(c, 'timeout');
    };
    c.endTimer = setTimeout(timeUp, left);
  }

  // Before pick-up every problem is unavailable(): the screen plays the scripted call. After it, the call reconnects once.
  function fail(c, problem, canAutoRetry) {
    if (current !== c || c.phase === 'ending' || c.phase === 'failed') return;
    // Before the pick-up, a GPT-Live that answers too slowly or never connects, on a computer that is online, is GPT-Live's
    // problem, not the network's: 'slow', so the dial goes on with Realtime (review 17 Dec).
    if (!c.everLive && problem === 'network' && !(navigator && navigator.onLine === false)) problem = 'slow';
    if (!c.everLive) { giveUp(c, problem); return; }
    if (c.closingTurn) { endCall(c, 'prospect'); return; }
    const link = c.link;
    if (link) { releaseMedia(link); closeTransport(link); c.link = null; }
    [c.openingTimer].forEach(clearTimeout);
    c.buyerOn = c.studentOn = false;
    if (c.outTurn) closeTurn(c, c.outTurn);
    if (c.inTurn) closeTurn(c, c.inTurn);
    refreshMode(c);
    emit(c, 'level', 0);
    if (canAutoRetry && !c.autoRetried) {
      c.autoRetried = true;
      c.quality.reconnects += 1;
      c.phase = 'reconnecting';
      emit(c, 'phase', 'reconnecting');
      renderNotice(c);
      c.retryTimer = setTimeout(() => { if (current === c && c.phase === 'reconnecting') { c.phase = 'connecting'; openLink(c); } }, RETRY_MS);
      return;
    }
    c.phase = 'failed';
    c.problem = PROBLEM[problem] || PROBLEM.server;
    c.problemKind = problem;
    emit(c, 'phase', 'failed', { problem });
    renderNotice(c);
  }
  function clearTimers(c) { [c.openingTimer, c.wrapTimer, c.endTimer, c.retryTimer].forEach(clearTimeout); }
  function giveUp(c, problem) {
    if (c.link) { releaseMedia(c.link); closeTransport(c.link); c.link = null; }
    clearTimers(c);
    c.phase = 'ending';
    c.ended = true;
    if (current === c) current = null;
    emit(c, 'unavailable', problem);
  }
  function retry(c) {
    if (current !== c || c.phase !== 'failed') return;
    c.phase = 'connecting';
    emit(c, 'phase', 'connecting');
    openLink(c);
  }
  function endCall(c, by) {
    if (c.ended || c.phase === 'ending') return;
    if (!c.everLive) { giveUp(c, 'cancelled'); return; }
    c.endedBy = by === 'candidate' && c.phase !== 'live' ? 'error' : by;
    c.hangingUp = true;
    if (c.outTurn) closeTurn(c, c.outTurn);
    if (c.inTurn) closeTurn(c, c.inTurn);
    c.durationMs = elapsed(c);
    c.phase = 'ending';
    clearTimers(c);
    const link = c.link;
    if (link) {
      send(c, { type: 'session.close' });
      releaseMedia(link);
      // The student's last words arrive about 1.3 s late: they still count for DRAIN_MS (call.js waits 3.5 s for the turns).
      c.drainLink = link;
      c.drainTimer = setTimeout(() => { c.drainLink = null; closeTransport(link); finish(c); }, DRAIN_MS);
    }
    c.link = null;
    if (current === c) current = null;
    c.buyerOn = c.studentOn = false;
    refreshMode(c);
    emit(c, 'level', 0);
    emit(c, 'notice', null);
    emit(c, 'phase', 'ending', { endedBy: c.endedBy });
    if (!link) finish(c);
  }
  function finish(c) {
    if (c.ended) return;
    c.ended = true;
    clearTimeout(c.drainTimer);
    if (c.outTurn) closeTurn(c, c.outTurn);
    if (c.inTurn) closeTurn(c, c.inTurn);
    const seconds = Object.values(c.usageSeconds).reduce((a, b) => a + b, 0);
    c.quality.usage = { seconds, model: 'gpt-live-1.1' };
    c.quality.echo = Math.round((c.coupling || 0) * 1000) / 1000; // how much of the buyer came back into the microphone
    c.quality.speakerGate = (c.coupling || 0) > ECHO_GATE;
    const all = c.latencies.slice().sort((a, b) => a - b);
    if (all.length) console.info(`[voice-live] reply latency p50 ${all[Math.floor(all.length / 2)]} ms · p90 ${all[Math.min(all.length - 1, Math.floor(all.length * 0.9))]} ms · ${all.length} replies`);
    emit(c, 'ended', {
      turns: finalTurns(c), endedBy: c.endedBy, durationMs: c.durationMs, startedAt: c.startedAtIso, buyerVersion: c.buyerVersion || null,
      cues: { monologue: !!c.monologueEnding, cutIns: c.cutIns || 0, silence: !!c.silenceEnding, wrapAsked: !!c.timeUp },
      quality: JSON.parse(JSON.stringify(c.quality)),
    });
  }

  // ---------- public ----------
  function start(options) {
    if (current) endCall(current, 'candidate');
    const given = Object.fromEntries(Object.entries(options || {}).filter(([, v]) => v !== undefined));
    const opts = Object.assign({}, DEFAULTS, given);
    if (!given.endpoint || /realtime-session/.test(given.endpoint)) opts.endpoint = DEFAULTS.endpoint;
    const c = {
      prospect: String(opts.prospect || ''), opts, on: opts.on || {},
      dialedAt: now(), startedAt: now(), startedAtIso: null, durationMs: 0, endedBy: null,
      turns: [], seq: 0, outTurn: null, inTurn: null, pendingLatency: null, latencies: [],
      phase: 'connecting', mode: 'idle', link: null, links: 0, everLive: false, autoRetried: false,
      buyerOn: false, studentOn: false, buyerAt: 0, studentAt: 0, buyerOffAt: 0, studentOffAt: 0, noise: [],
      remoteHist: [], echo: [], coupling: ECHO_START, floor: false, bargeRun: 0,
      studentStreakStart: 0, cutInSent: false, cutIns: 0, overlapping: false,
      muted: !!opts.muted, held: false, manual: params.get('ptt') === '1', talking: false,
      lastActivity: now(), silenceNudged: false, silenceEnding: false, timeUp: false, wrapPending: false, monologueEnding: false,
      closingTurn: null, closingAt: 0, hangingUp: false, audioBlocked: false, waitingForMic: false, noticeKey: null, ended: false,
      buyerVersion: null, usageSeconds: {},
      quality: { engine: 'live', cut: 0, cleared: 0, overlaps: 0, reconnects: 0, stalls: 0, silentEnds: 0, phantoms: 0, bargeIns: 0, log: [], usage: {} },
    };
    current = c;
    if (DEBUG) window.__voiceCall = c;
    openLink(c);
    const setInput = () => { updateMic(c); send(c, { type: c.muted || c.held ? 'session.input_audio.mute' : 'session.input_audio.unmute' }); };
    return {
      hangUp: () => { if (c.phase === 'ending' || c.ended) return; endCall(c, c.closingTurn ? 'prospect' : 'candidate'); },
      cancel: () => { if (!c.everLive && !c.ended) giveUp(c, 'cancelled'); },
      setMuted: on => { c.muted = !!on; setInput(); },
      setHeld: on => {
        on = !!on;
        if (on === c.held || c.ended) return;
        c.held = on;
        if (on) c.heldAt = now();
        if (c.link && c.link.audio) c.link.audio.muted = on;
        setInput();
        refreshMode(c);
        if (!on) {
          const secs = Math.round((now() - c.heldAt) / 1000);
          c.lastActivity = now();
          if (secs * 1000 >= HOLD_NOTICE_MS && c.phase === 'live' && !c.closingTurn) instruct(c, SAY.held(secs));
          if (c.wrapPending && c.phase === 'live') { c.wrapPending = false; c.timeUp = true; instruct(c, SAY.wrap); }
        }
      },
      retry: () => retry(c),
      unlockAudio: () => {
        const link = c.link;
        if (!link) return;
        if (link.ctx && link.ctx.state === 'suspended') link.ctx.resume().catch(() => {});
        if (link.audio && link.audio.srcObject && link.audio.paused) link.audio.play().then(() => { c.audioBlocked = false; renderNotice(c); }).catch(() => {});
      },
      setPushToTalk: on => { c.manual = !!on; c.talking = false; updateMic(c); renderNotice(c); },
      talk: down => { if (current !== c) return; if (down) c.manual = true; c.talking = !!down; updateMic(c); refreshMode(c); renderNotice(c); },
      get pushToTalk() { return c.manual; },
      transcript: () => finalTurns(c),
      get phase() { return c.phase; },
      get live() { return c.everLive && !c.ended; },
    };
  }
  const supported = () => !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  window.addEventListener('pagehide', () => { if (current) endCall(current, 'candidate'); });
  document.addEventListener('pointerdown', () => {
    const link = current && current.link;
    if (link && link.ctx && link.ctx.state === 'suspended') link.ctx.resume().catch(() => {});
  });

  // GPT-Live could not start (its service, not the student's microphone or network): the same dial goes on with Realtime,
  // and only if that fails too does the screen play the script. One handle for the call screen, whichever engine answered.
  const TRY_REALTIME = new Set(['server', 'noServer', 'noAnswer', 'busy', 'slow']);
  function startWithFallback(options, realtime) {
    let active = null, switched = false;
    const given = (options && options.on) || {};
    const unavailable = given.unavailable;
    const on = new Proxy(given, { get: (target, name) => (name === 'unavailable' ? onUnavailable : target[name]) });
    function onUnavailable(reason) {
      if (!switched && realtime && TRY_REALTIME.has(reason)) {
        switched = true;
        console.info('[voice-live] GPT-Live unavailable (' + reason + '): the call goes on with Realtime');
        active = realtime(Object.assign({}, options, { endpoint: undefined }));
        return;
      }
      if (typeof unavailable === 'function') unavailable(reason);
    }
    const first = start(Object.assign({}, options, { on }));
    if (!switched) active = first;
    const h = () => active;
    return {
      hangUp: () => h().hangUp(), cancel: () => h().cancel(), setMuted: on => h().setMuted(on), setHeld: on => h().setHeld(on),
      retry: () => h().retry(), unlockAudio: () => h().unlockAudio(), setPushToTalk: on => h().setPushToTalk(on), talk: down => h().talk(down),
      transcript: () => h().transcript(),
      get pushToTalk() { return h().pushToTalk; }, get phase() { return h().phase; }, get live() { return h().live; },
      get engine() { return switched ? 'realtime' : 'live'; },
    };
  }

  window.MAYBE_VOICE_LIVE = { start, supported, engine: ENGINE };
  // The engine switch: the call screen keeps calling MAYBE_VOICE.start.
  const V = window.MAYBE_VOICE;
  if (V && !V.liveWrapped) {
    const realtime = V.start;
    V.start = options => (ENGINE === 'live' ? startWithFallback(options, realtime) : realtime(options));
    V.liveWrapped = true;
    V.engine = ENGINE;
  } else if (!V && ENGINE === 'live') {
    window.MAYBE_VOICE = { start: options => startWithFallback(options, null), supported, engine: ENGINE, liveWrapped: true, get active() { return !!current; } };
  }
})();
