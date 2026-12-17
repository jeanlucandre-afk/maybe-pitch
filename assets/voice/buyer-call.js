/* Live voice for the sales trial's calls (app/trial, #call): the student talks to Jonas, Aylin or Tom over OpenAI Realtime (WebRTC).
 * The same engine as the deck's Mara (assets/voice/mara.js), without the slide: the call screen draws everything from the callbacks below.
 * The buyer picks up and speaks first. The page never sees the real key: /api/realtime-session?prospect=<id> gives a short-lived one.
 * The buyer "picks up" at the first sound of the opening line. Until then, any problem (no key, no microphone, no network,
 * an opening line that never comes) calls on.unavailable(reason) and nothing else:
 * the call screen then plays the scripted call. After pick-up the call reconnects once by itself, then waits for "Try again".
 * Rehearsal switches in the URL: ?ptt=1 (hold T to talk; the T key does nothing without it) ?vad=server ?noise=near|far|off ?voicedebug.
 * See app/trial/VOICE.md.
 *
 *   const call = MAYBE_VOICE.start({ prospect: 'jonas', on: { pickup, turn, drop, mode, level, phase, notice, media, unavailable, ended } });
 * Each turn: { id, speaker, text, atMs, endMs, latencyMs } (ms from pick-up; latencyMs = the buyer's first sound after the student stopped).
 * on.media({ mic, remote }) hands over the call's audio streams (for the recording), again after a reconnect.
 *   call.hangUp(); call.setMuted(true); call.setHeld(true); call.retry(); call.unlockAudio(); call.transcript();
 */
(function () {
  'use strict';

  const REQUEST_MS = 10000, CONNECT_MS = 15000, LINK_GRACE_MS = 6000, RETRY_MS = 600;
  const REPLY_NUDGE_MS = 6000, REPLY_GIVE_UP_MS = 14000, OPENING_GIVE_UP_MS = 12000;
  const SPEECH_WATCHDOG_MS = 25000, HANGUP_WATCHDOG_MS = 15000, HANGUP_TAIL_MS = 700, MIC_TAIL_MS = 350;
  const MIN_TALK_MS = 250, TALK_TAIL_MS = 200, DRAIN_MS = 3000, MIC_PROMPT_MS = 700, CUT_IN_HOLD_MS = 8000;
  const HOLD_NOTICE_MS = 8000, MIN_AFTER_RETRY_MS = 60000, TICK_MS = 500;
  // The server's turn detection sometimes keeps waiting long after the student stopped (11 s and 18 s on semantic_vad medium,
  // 3 of 7 turns on server_vad in the real test calls). When this computer's microphone has heard no voice for this long,
  // the turn is closed here, and the server's detection pauses until the buyer has answered (no second reply can cut in).
  // Checked ten times a second on a short window, so the end of a turn is never later than about a second.
  // 800 ms: pauses inside a sentence run up to about 0.8 s (measured), and 650 ms let the buyer talk into them.
  // A longer pause is not lost: if they go on before the buyer makes a sound, the reply is cancelled and the parts merge.
  const STALL_MS = Number(new URLSearchParams(location.search).get('endms')) || 800, STALL_MIN_TURN_MS = 700, VOICE_TICK_MS = 100;
  // Who decides that the student has finished: this computer ('local', the default) or the server ('server', ?turns=server).
  // Local: one judge, no races. The server's turn detection is off; the page sends the turn when the microphone has carried
  // no voice for END_MS, and falls back to the server's detection by itself when it cannot measure the microphone.
  const END_MS = STALL_MS, MIN_VOICE_MS = 250;
  // Echo and interruptions (voice v2, after Luc's test on 17 Dec):
  // - the microphone reopens only when the buyer's voice has been quiet in the speakers for REOPEN_MS, not when the server
  //   says it finished sending (the speakers may still be playing: with laptop speakers the buyer could hear itself);
  // - the student can interrupt: a clear voice for BARGE_MS over the buyer stops the buyer and opens the microphone.
  //   Heard on a copy of the microphone that is never sent, so nothing reaches the server until the student really talks.
  // REMOTE_ON is a voice, not the line's own hiss (OpenAI's stream sits around 0.01 between words: a real test call kept the
  // microphone shut with 0.01). REOPEN_CAP_MS: never wait longer than this after the server's stop, whatever the speakers do.
  const REOPEN_MS = 250, REMOTE_ON = 0.03, REOPEN_CAP_MS = 1200, BARGE_MS = 300, BARGE_MIN = 0.03;
  // The wait adapts to the student: each time they go on right after a turn was sent (they were mid-thought), it grows by
  // END_STEP_MS, up to END_MAX_MS. Someone who thinks in long pauses stops being talked over after the first time.
  const END_STEP_MS = 300, END_MAX_MS = 1700, MIDTHOUGHT_MS = 3000;
  const MAX_TURNS = 200, MAX_TURN_LENGTH = 2000;
  // quietMs: the buyer checks in after that much silence; silentMs: after that much more, the buyer says goodbye (brief: 20 s).
  const DEFAULTS = { ringMinMs: 3800, wrapMs: 330000, maxMs: 390000, monologueMs: 40000, monologueEnds: false, quietMs: 8000, silentMs: 12000 };

  const GOODBYE = /\b(good ?bye|bye(?:-bye)?|take care|ciao|tsch(?:ü|u)ss)\b[.!]*\s*$/i;
  const NO_CREDITS = /insufficient_quota|credit_balance_exhausted|spend_limit_exceeded|usage_limit_exceeded/;
  const SESSION_OVER = /session_expired/;
  const WORDS = /[\p{L}\p{N}]/u;
  const FLUSH = 'flush';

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

  // System messages to the buyer. Their persona says how to react to each (api/_voice/buyers.js).
  // Wording from research package 2, section 2.5.
  const SAY = {
    wrap: 'Time is up: you have to go now. In your next reply, if every condition under The decision has happened, agree with your exact sentence; otherwise say your ending sentence. Then call end_call.',
    monologue: 'The rep has been talking for a long time without asking anything. Cut in now with one short sentence, in character.',
    monologueEnd: 'The rep has talked too long. Say your ending sentence now and call end_call.',
    quiet: 'The line has been quiet for a while. Ask briefly if the rep is still there.',
    silent: 'The line is still silent. Say your ending sentence now and call end_call.',
    held: secs => `The rep put you on hold for ${secs} seconds and is back now. React briefly, as your instructions say under Hold.`,
    dropped: 'The connection dropped for a moment. Do not greet the rep again, do not repeat your opening line and do not mention it. The conversation so far:\n',
  };

  const params = new URLSearchParams(location.search);
  const DEBUG = params.has('voicedebug');
  const VAD_SERVER = { type: 'server_vad', threshold: Number(params.get('vadth')) || 0.6, prefix_padding_ms: 300, silence_duration_ms: Number(params.get('vadms')) || 800, create_response: true, interrupt_response: true };
  const VAD_OVERRIDE = params.get('vad') === 'server' ? VAD_SERVER : null;
  const NOISE = { near: { type: 'near_field' }, far: { type: 'far_field' }, off: null };
  const NOISE_OVERRIDE = NOISE[params.get('noise')];

  let call = null;
  let manual = params.get('ptt') === '1', talking = false;
  const PTT_KEYS = params.has('ptt'); // a stray T must not switch a student's call to push to talk
  const TURNS = params.get('turns') === 'server' || VAD_OVERRIDE ? 'server' : 'local';
  const BARGE = params.get('barge') !== '0';

  const now = () => performance.now();
  const elapsed = c => Math.max(0, Math.round(now() - c.startedAt));
  function emit(c, name, ...args) {
    const fn = c.on && c.on[name];
    if (typeof fn !== 'function') return;
    try { fn(...args); } catch (error) { console.warn('[voice] handler failed', name, error); }
  }

  // ---------- notice ----------
  function noticeFor(c) {
    if (!c || c.phase === 'ending') return null;
    if (c.phase === 'failed') return { text: c.problem, action: 'Try again', kind: 'failed' };
    if (c.phase === 'reconnecting') return { text: 'Connection lost. Reconnecting…', kind: 'reconnecting' };
    if (c.phase === 'connecting') return c.everLive ? { text: 'Reconnecting…', kind: 'reconnecting' } : c.waitingForMic ? { text: 'Allow the microphone to start the call.', kind: 'mic' } : null;
    if (c.audioBlocked) return { text: 'The call has no sound yet.', action: 'Turn on sound', kind: 'sound' };
    if (manual && c.answered) return { text: talking ? 'Talking… let go to send.' : 'Push to talk: hold the button (or T) while you speak.', kind: 'ptt' };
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

  // ---------- turns ----------
  function turn(c, id, speaker) {
    let t = c.byId.get(id);
    if (!t) {
      const atMs = speaker === 'candidate' && c.talkStartedAt != null ? c.talkStartedAt : elapsed(c);
      t = { id, speaker, text: '', atMs, endMs: null, final: false, responseId: null };
      c.byId.set(id, t);
      c.turns.push(t);
    }
    return t;
  }
  // A buyer's line starts when its sound starts, and ends when its sound ends.
  const startOf = (c, t) => (t.responseId && c.audioAt.has(t.responseId) ? c.audioAt.get(t.responseId) : t.atMs);
  const endOf = (c, t) => (t.speaker === 'prospect' ? (t.responseId && c.audioEnd.get(t.responseId)) || null : t.endMs);
  function show(c, t) {
    if (!WORDS.test(t.text)) return;
    t.shown = true;
    emit(c, 'turn', { id: t.id, speaker: t.speaker, text: t.text, atMs: startOf(c, t), final: t.final });
  }
  function dropTurn(c, t) {
    c.turns.splice(c.turns.indexOf(t), 1);
    c.byId.delete(t.id);
    if (t.shown) emit(c, 'drop', t.id);
  }
  function lastSaidIsTheirs(c) {
    const said = c.turns.filter(t => WORDS.test(t.text) || c.pending.has(t.id));
    return said.length > 0 && said[said.length - 1].speaker === 'candidate';
  }
  function finalTurns(c) {
    let last = 0;
    const end = elapsed(c);
    return c.turns
      .filter(t => WORDS.test(t.text))
      .slice(-MAX_TURNS)
      .map(t => {
        last = Math.max(last, startOf(c, t));
        const said = endOf(c, t);
        const endMs = Math.max(last, said != null ? said : Math.min(end, last + 400 * t.text.split(/\s+/).length)); // no end event: estimated from the words
        const latency = t.speaker === 'prospect' && t.responseId ? c.latency.get(t.responseId) : undefined;
        return { id: t.id, speaker: t.speaker, text: t.text.replace(/’/g, "'").trim().slice(0, MAX_TURN_LENGTH), atMs: last, endMs, latencyMs: latency == null ? null : latency };
      });
  }
  function addUsage(c, usage) {
    if (!usage) return;
    const u = c.quality.usage, i = usage.input_token_details || {}, o = usage.output_token_details || {}, cached = i.cached_tokens_details || {};
    u.inputAudio += i.audio_tokens || 0;
    u.inputText += i.text_tokens || 0;
    u.cachedAudio += cached.audio_tokens || 0;
    u.cachedText += cached.text_tokens || (cached.audio_tokens ? 0 : i.cached_tokens || 0);
    u.outputAudio += o.audio_tokens || 0;
    u.outputText += o.text_tokens || 0;
    u.responses += 1;
  }
  function latencyReport(c) {
    const all = Array.from(c.latency.values()).sort((a, b) => a - b);
    if (!all.length) return;
    const at = q => all[Math.min(all.length - 1, Math.floor(q * all.length))];
    console.info(`[voice] reply latency p50 ${at(0.5)} ms · p90 ${at(0.9)} ms · ${all.length} replies`);
  }

  // ---------- microphone, sound, level ----------
  function updateMic(c) {
    const track = c.link && c.link.track;
    if (!track) return;
    // what the speakers play, not what the server sent; capped, so a hissing line can never keep the microphone shut
    const quiet = c.barging || now() - (c.remoteAt || 0) > REOPEN_MS || now() - (c.agentStoppedAt || 0) > REOPEN_CAP_MS;
    const open = manual ? talking || !!c.talkTail : (!c.agentSpeaking && !c.micHold && quiet) || c.barging;
    track.enabled = c.phase === 'live' && c.answered && !c.hangingUp && !c.muted && !c.held && open;
  }
  function refreshMode(c) {
    if (c.ended) return;
    const mode = c.held ? 'idle' : c.agentSpeaking ? 'agent' : c.userSpeaking || (talking && call === c) ? 'you' : 'idle';
    if (mode !== c.mode) { c.mode = mode; emit(c, 'mode', mode); }
  }
  function goQuiet(c) {
    c.agentSpeaking = c.userSpeaking = false;
    refreshMode(c);
    emit(c, 'level', 0);
  }
  function rms(analyser, data) {
    if (!analyser) return 0;
    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (const sample of data) sum += sample * sample;
    return Math.max(0, Math.min(1, (Math.sqrt(sum / data.length) - 0.012) * 7));
  }
  function levels(c, link) {
    if (link.closed || c.link !== link) return;
    const mic = link.track && link.track.enabled ? rms(link.micAnalyser, link.micData) : 0;
    emit(c, 'level', Math.max(mic, c.held ? 0 : rms(link.remoteAnalyser, link.remoteData)));
    link.raf = requestAnimationFrame(() => levels(c, link));
  }
  function listen(link, stream, size = 1024) {
    if (!link.ctx) return {};
    try {
      const analyser = link.ctx.createAnalyser();
      analyser.fftSize = size;
      link.ctx.createMediaStreamSource(stream).connect(analyser);
      return { analyser, data: new Float32Array(analyser.fftSize) };
    } catch (error) { return {}; } // the orb is decoration: never lose a call over it
  }
  function unlockAudio(c) {
    const link = c && c.link;
    if (!link) return;
    if (link.ctx && link.ctx.state === 'suspended') link.ctx.resume().catch(() => {});
    if (link.audio && link.audio.srcObject && link.audio.paused) {
      link.audio.play().then(() => { c.audioBlocked = false; renderNotice(c); }).catch(() => {});
    }
  }

  // ---------- sending to Realtime ----------
  function send(c, event) {
    const channel = c.link && c.link.channel;
    if (!channel || channel.readyState !== 'open') return false;
    if (event.type === 'response.create') c.askedAt = now(); // replies this page asked for, as opposed to the server's own
    try { channel.send(JSON.stringify(event)); return true; } catch (error) { return false; }
  }
  const system = (c, text) => send(c, { type: 'conversation.item.create', item: { type: 'message', role: 'system', content: [{ type: 'input_text', text }] } });
  const idle = c => !c.responseActive && !c.userSpeaking && !c.agentSpeaking && !talking;
  function sendSession(c, input) { send(c, { type: 'session.update', session: { type: 'realtime', audio: { input } } }); }
  function sendStartupSettings(c) {
    const input = {};
    const link = c.link;
    c.localTurns = TURNS === 'local' && !!(link && link.voiceAnalyser && link.ctx && link.ctx.state === 'running');
    if (manual || c.localTurns) input.turn_detection = null;
    else if (VAD_OVERRIDE) input.turn_detection = VAD_OVERRIDE;
    if (NOISE_OVERRIDE !== undefined) input.noise_reduction = NOISE_OVERRIDE;
    if (Object.keys(input).length) sendSession(c, input);
  }
  function sendHistory(c) {
    const lines = finalTurns(c).map(t => `${t.speaker === 'candidate' ? 'The rep' : 'You'}: ${t.text}`);
    if (lines.length) system(c, SAY.dropped + lines.join('\n'));
  }
  function ask(c, text) {
    system(c, text);
    if (idle(c)) { send(c, { type: 'response.create' }); watchForReply(c); }
  }

  // ---------- push to talk (?ptt=1, or hold T) ----------
  function setManual(c, on) {
    if (manual === on) return;
    manual = on;
    if (!on) releaseTalk(c);
    if (c && c.phase === 'live') {
      sendSession(c, { turn_detection: on || c.localTurns ? null : VAD_OVERRIDE || c.autoDetection || { type: 'semantic_vad' } });
      if (on) { c.userSpeaking = false; clearTimeout(c.monologueTimer); }
      updateMic(c);
      refreshMode(c);
    }
    renderNotice(c);
  }
  function pressTalk(c) {
    if (talking || !c || c.muted || c.held || c.phase !== 'live' || c.hangingUp || !c.answered) return;
    talking = true;
    c.lastActivity = now();
    if (c.talkTail) { clearTimeout(c.talkTail); c.talkTail = null; }
    else {
      c.talkStartedAt = elapsed(c);
      send(c, { type: 'input_audio_buffer.clear' });
      send(c, { type: 'response.cancel' });
      if (c.agentSpeaking) send(c, { type: 'output_audio_buffer.clear' });
    }
    updateMic(c);
    refreshMode(c);
    renderNotice(c);
  }
  function askAgainAfterTap(c) {
    if (manual && c.owesReply && !talking && !c.talkTail && lastSaidIsTheirs(c)) send(c, { type: 'response.create' });
  }
  function releaseTalk(c) {
    if (!talking) return;
    talking = false;
    if (c) {
      const tooShort = c.talkStartedAt == null || elapsed(c) - c.talkStartedAt < MIN_TALK_MS;
      c.talkTail = setTimeout(() => {
        c.talkTail = null;
        if (c.phase === 'live') {
          if (tooShort) { send(c, { type: 'input_audio_buffer.clear' }); c.talkStartedAt = null; askAgainAfterTap(c); }
          else { send(c, { type: 'input_audio_buffer.commit' }); send(c, { type: 'response.create' }); }
        }
        c.lastActivity = now();
        updateMic(c);
      }, tooShort ? 0 : TALK_TAIL_MS);
      refreshMode(c);
    }
    renderNotice(c);
  }

  // ---------- the buyer speaking and hanging up ----------
  function speakingStarted(c, responseId) {
    if (!c.everLive) pickUp(c);
    c.agentSpeaking = true;
    c.lastActivity = now();
    if (responseId) {
      c.spoken.add(responseId);
      // The sound is the true start: it overrides the words' stand-in.
      c.audioAt.set(responseId, elapsed(c));
      // How long the student waited: from when they stopped to the buyer's first sound. Only for replies to them.
      if (c.replyFrom != null) c.latency.set(responseId, Math.max(0, elapsed(c) - c.replyFrom));
      else if (c.latency.has(responseId) && c.latencyFrom.has(responseId)) c.latency.set(responseId, Math.max(0, elapsed(c) - c.latencyFrom.get(responseId)));
    }
    c.replyFrom = null;
    c.lastResponse = responseId || c.lastResponse;
    clearTimeout(c.micTailTimer);
    clearTimeout(c.cutInTimer);
    c.micHold = false;
    clearTimeout(c.speechWatchdog);
    c.speechWatchdog = setTimeout(() => { if (c.agentSpeaking) speakingStopped(c, true); }, SPEECH_WATCHDOG_MS);
    updateMic(c);
    refreshMode(c);
  }
  function speakingStopped(c, immediate, responseId) {
    if (!c.agentSpeaking) return;
    c.agentSpeaking = false;
    c.agentStoppedAt = now();
    c.lastActivity = now();
    const said = responseId || c.lastResponse;
    if (said && !c.audioEnd.has(said)) c.audioEnd.set(said, elapsed(c));
    resumeDetection(c);
    if (c.localTurns && !c.userSpeaking && !talking) send(c, { type: 'input_audio_buffer.clear' });
    clearTimeout(c.speechWatchdog);
    if (!c.answered) answered(c);
    refreshMode(c);
    if (c.hangingUp) { hangUpSoon(c, HANGUP_TAIL_MS); return; }
    // The server finished sending, not the speakers playing: hold the mic a moment so the room does not trigger it.
    c.micHold = !immediate;
    clearTimeout(c.micTailTimer);
    if (c.micHold) c.micTailTimer = setTimeout(() => { c.micHold = false; updateMic(c); }, MIC_TAIL_MS);
    updateMic(c);
  }
  // The opening line is over: from now on the student can talk.
  function answered(c) {
    if (c.answered) return;
    c.answered = true;
    clearTimeout(c.openingTimer);
    c.lastActivity = now();
    updateMic(c);
    renderNotice(c);
  }
  function hangUpSoon(c, ms) {
    clearTimeout(c.hangUpTimer);
    c.hangUpTimer = setTimeout(() => endCall(c, true, c.closer || 'prospect'), ms);
  }
  function hangUpAfterSpeech(c, responseId, hasMessage, by) {
    c.hangingUp = true;
    c.closer = by;
    updateMic(c);
    if (c.agentSpeaking || (hasMessage && !c.spoken.has(responseId))) hangUpSoon(c, HANGUP_WATCHDOG_MS);
    else hangUpSoon(c, hasMessage ? HANGUP_TAIL_MS : 0);
  }

  // ---------- a reply that does not come ----------
  function watchForReply(c) {
    clearTimeout(c.replyTimer);
    c.replyTimer = setTimeout(() => {
      if (c.phase !== 'live' || c.responseActive) return;
      send(c, { type: 'response.create' });
      c.replyTimer = setTimeout(() => {
        if (c.phase === 'live' && !c.responseActive) fail(c, 'noAnswer');
      }, REPLY_GIVE_UP_MS);
    }, REPLY_NUDGE_MS);
  }
  function ignoreNoise(c) {
    const t = c.byId.get(c.lastCommitted);
    if (!t || t.speaker !== 'candidate' || c.turns[c.turns.length - 1] !== t) return;
    c.ignored.add(t.id);
    dropTurn(c, t);
  }
  function onResponseDone(c, response) {
    c.responseActive = false;
    c.lastActivity = now();
    const id = response.id, status = response.status, output = Array.isArray(response.output) ? response.output : [];
    addUsage(c, response.usage);
    if (!c.spoken.has(response.id) && !c.agentSpeaking && status !== 'in_progress') resumeDetection(c); // no sound came: listen again
    // A line that started to sound and did not finish: what the student heard was cut (not when the student interrupted it).
    if (status !== 'completed' && c.spoken.has(id) && id !== c.bargedResponse) c.quality.cut += 1;
    const calls = output.filter(item => item.type === 'function_call');
    const hasMessage = output.some(item => item.type === 'message');
    calls.filter(item => item.name === 'wait_for_user' && item.call_id).forEach(item => {
      send(c, { type: 'conversation.item.create', item: { type: 'function_call_output', call_id: item.call_id, output: '{}' } });
    });
    if (status !== 'completed' && !c.spoken.has(id)) {
      c.closingResponse = null;
      c.turns.filter(t => t.responseId === id).forEach(t => dropTurn(c, t)); // never said out loud
    }
    if (status === 'failed') {
      const code = String((response.status_details && response.status_details.error && response.status_details.error.code) || '');
      console.warn('[voice] response failed', code);
      if (NO_CREDITS.test(code)) { fail(c, 'credits'); return; }
      if (++c.failedResponses >= 2) { fail(c, 'noAnswer'); return; }
      send(c, c.everLive ? { type: 'response.create' } : { type: 'response.create', response: { tool_choice: 'none' } });
    }
    if (status === 'completed') c.failedResponses = 0;
    // A cut-in the student's voice cancelled before it made a sound: once more (package 2, section 2.5).
    if (status === 'cancelled' && id === c.cutInResponse && !c.spoken.has(id) && !c.cutInResent) {
      c.cutInResent = true;
      clearTimeout(c.resendTimer);
      c.resendTimer = setTimeout(() => { if (c.phase === 'live' && !c.responseActive) { c.cutInPending = true; send(c, { type: 'response.create' }); } }, 300);
    }
    if (status === 'cancelled' && !c.spoken.has(id)) { c.owesReply = true; askAgainAfterTap(c); }
    else if (c.spoken.has(id)) c.owesReply = false;
    if (status === 'completed' && !hasMessage && calls.length && calls.every(item => item.name === 'wait_for_user')) {
      ignoreNoise(c);
      if (c.owesReply && !talking && !c.userSpeaking) {
        c.owesReply = false;
        if (lastSaidIsTheirs(c)) send(c, { type: 'response.create', response: { tool_choice: 'none' } });
      }
    }
    if (!c.everLive && status === 'completed') {
      if (hasMessage) pickUp(c); // words but no audio event: the line is open anyway
      else if (++c.emptyOpenings >= 2) { fail(c, 'noAnswer'); return; } // an opening with no words: once more, then the script
      else { send(c, { type: 'response.create', response: { tool_choice: 'none' } }); return; }
    }
    const closes = calls.some(item => item.name === 'end_call') || c.closingResponse === id;
    c.closingResponse = null;
    // The goodbye the buyer was made to say (below): once it is said, the line closes.
    if (status === 'completed' && c.endAfter === id) { c.endAfter = null; hangUpAfterSpeech(c, id, hasMessage, 'prospect'); return; }
    // Hanging up without a word (seen in three real test calls): the student would hear nothing.
    // The buyer is made to say a goodbye with no tools at hand, and the line closes after it.
    if (status === 'completed' && closes && !hasMessage && !saidGoodbye(c) && c.quality.silentEnds < 2) {
      c.quality.silentEnds += 1;
      note(c, 'silentEnd', { id });
      calls.filter(item => item.name === 'end_call' && item.call_id).forEach(item => {
        send(c, { type: 'conversation.item.create', item: { type: 'function_call_output', call_id: item.call_id, output: JSON.stringify({ done: false, reason: 'You hung up without saying anything. Say it out loud now.' }) } });
      });
      system(c, 'Say your goodbye to the rep out loud now, in one short sentence, in character. The call ends right after it.');
      c.awaitGoodbye = true;
      send(c, { type: 'response.create', response: { tool_choice: 'none' } });
      watchForReply(c);
      return;
    }
    if (status === 'completed' && closes) hangUpAfterSpeech(c, id, hasMessage, 'prospect');
  }
  // The buyer's last spoken line already closed the call: a goodbye, or one of the ending sentences.
  const CLOSING = /send me (something|an email)|let me think about it|i need to get back to it|i have to go|i'?ll let you go|i'?ll email you/i;
  function saidGoodbye(c) {
    const last = c.turns.filter(t => t.speaker === 'prospect' && WORDS.test(t.text)).pop();
    return !!last && (GOODBYE.test(last.text) || CLOSING.test(last.text));
  }
  function onError(c, error) {
    const code = String((error && (error.code || error.type)) || '');
    console.warn('[voice]', code, error && error.message);
    if (NO_CREDITS.test(code)) fail(c, 'credits');
    else if (SESSION_OVER.test(code)) fail(c, 'network', true);
  }

  // ---------- Realtime events ----------
  // What the quality report needs to explain a turn: a short line per event that matters, not the audio stream.
  const NOTE = /^(input_audio_buffer\.(speech_started|speech_stopped|committed)|response\.(created|done)|output_audio_buffer\.(started|stopped|cleared)|error)$/;
  function note(c, what, extra) {
    if (c.quality.log.length < 400) c.quality.log.push(Object.assign({ at: elapsed(c), what }, extra || {}));
  }
  function onEvent(c, event) {
    if (DEBUG) console.debug('[voice]', elapsed(c), event.type, event);
    const type = event.type;
    if (NOTE.test(type)) {
      const r = event.response;
      note(c, type, r ? { id: r.id, status: r.status, out: (r.output || []).map(o => o.type === 'function_call' ? o.name : o.type).join(',') } : event.response_id ? { id: event.response_id } : event.item_id ? { item: event.item_id } : event.error ? { code: String(event.error.code || event.error.type || ''), message: String(event.error.message || '').slice(0, 120) } : null);
    }
    const isTheirTranscript = /^conversation\.item\.input_audio_transcription\./.test(type);
    if (c.phase === 'ending' && type !== 'input_audio_buffer.committed' && !isTheirTranscript) return;
    if (isTheirTranscript && c.ignored.has(event.item_id)) { c.pending.delete(event.item_id); drained(c); return; }
    if (type === 'session.created') {
      const detection = event.session && event.session.audio && event.session.audio.input && event.session.audio.input.turn_detection;
      if (detection) c.autoDetection = detection;
    } else if (type === 'input_audio_buffer.speech_started') {
      if (manual) return;
      if (c.agentSpeaking) c.quality.overlaps += 1; // both talking at once (the microphone should be closed)
      c.userSpeaking = true;
      c.lastActivity = now();
      c.speechStartedAt = now();
      c.voiceAt = now();
      c.speakingItem = event.item_id;
      c.heardStart.add(event.item_id);
      c.silenceNudged = c.silenceEnding = false;
      turn(c, event.item_id, 'candidate');
      clearTimeout(c.monologueTimer);
      c.monologueTimer = setTimeout(() => cutIn(c), c.opts.monologueMs);
      refreshMode(c);
    } else if (type === 'input_audio_buffer.speech_stopped') {
      c.userSpeaking = false;
      c.lastActivity = now();
      const t = c.byId.get(event.item_id);
      if (t && t.speaker === 'candidate' && t.endMs == null) t.endMs = elapsed(c);
      c.replyFrom = elapsed(c);
      clearTimeout(c.monologueTimer);
      refreshMode(c);
    } else if (type === 'input_audio_buffer.committed') {
      // A turn the server closed while this page had the microphone shut, with no start of speech: nothing the student said
      // can be in it (seen after a cut-in: the transcription then invented a whole line). It is not part of the call.
      const ours = c.expectCommit;
      c.expectCommit = false;
      // (with local turns the server never closes a turn by itself: every turn is this page's)
      if (!ours && !manual && !c.localTurns && !c.heardStart.has(event.item_id) && !(c.link && c.link.track && c.link.track.enabled)) {
        c.ignored.add(event.item_id);
        c.phantomAt = now();
        c.quality.phantoms += 1;
        note(c, 'phantom', { item: event.item_id });
        return;
      }
      const said = turn(c, event.item_id, 'candidate');
      if (ours && c.localEndMs != null) { said.endMs = c.localEndMs; c.localEndMs = null; }
      if (said.endMs == null) said.endMs = elapsed(c); // push to talk: no speech_stopped
      if (c.replyFrom == null) c.replyFrom = said.endMs;
      c.lastCommitted = event.item_id;
      c.lastActivity = now();
      c.silenceNudged = c.silenceEnding = false;
      if (!talking) c.talkStartedAt = null;
      c.pending.delete(FLUSH);
      c.pending.add(event.item_id);
      if (c.phase === 'live' && !c.cuttingIn) watchForReply(c);
      c.cuttingIn = false;
    } else if (type === 'conversation.item.input_audio_transcription.delta') {
      const t = turn(c, event.item_id, 'candidate');
      if (t.final || !event.delta) return;
      t.text += event.delta;
      show(c, t);
    } else if (type === 'conversation.item.input_audio_transcription.completed') {
      const t = turn(c, event.item_id, 'candidate');
      if (event.transcript) t.text = event.transcript;
      t.final = true;
      c.pending.delete(event.item_id);
      show(c, t);
      drained(c);
    } else if (type === 'conversation.item.input_audio_transcription.failed') {
      console.warn('[voice] transcription failed', event.error && event.error.code);
      c.pending.delete(event.item_id);
      drained(c);
    } else if (type === 'response.created') {
      c.responseActive = true;
      c.lastActivity = now();
      clearTimeout(c.replyTimer);
      if (c.cutInPending && event.response) { c.cutInResponse = event.response.id; c.cutInPending = false; }
      if (c.awaitGoodbye && event.response) { c.endAfter = event.response.id; c.awaitGoodbye = false; }
      // The server's own reply to a turn that was not part of the call: cancelled before it makes a sound.
      else if (c.phantomAt && now() - c.phantomAt < 1500 && now() - (c.askedAt || 0) > 1500 && !c.hangingUp && event.response) {
        c.phantomAt = 0;
        send(c, { type: 'response.cancel', response_id: event.response.id });
        note(c, 'phantomReplyCancelled', { id: event.response.id });
      }
    } else if (type === 'response.output_item.added') {
      if (event.item && event.item.type === 'message') turn(c, event.item.id, 'prospect').responseId = event.response_id;
    } else if (type === 'response.output_audio_transcript.delta') {
      // Words arrive with the sound. If the sound event is missing, the first words stand in for it.
      if (!c.everLive) pickUp(c);
      if (event.response_id && !c.audioAt.has(event.response_id)) {
        c.audioAt.set(event.response_id, elapsed(c));
        if (c.replyFrom != null && !c.latency.has(event.response_id)) { c.latency.set(event.response_id, Math.max(0, elapsed(c) - c.replyFrom)); c.latencyFrom.set(event.response_id, c.replyFrom); c.replyFrom = null; }
      }
      const t = turn(c, event.item_id, 'prospect');
      if (event.response_id) t.responseId = event.response_id;
      if (t.final || !event.delta) return;
      t.text += event.delta;
      show(c, t);
    } else if (type === 'response.output_audio_transcript.done') {
      const t = turn(c, event.item_id, 'prospect');
      if (event.transcript) t.text = event.transcript;
      t.final = true;
      show(c, t);
      if (GOODBYE.test(t.text)) c.closingResponse = event.response_id;
    } else if (type === 'output_audio_buffer.started') {
      speakingStarted(c, event.response_id);
    } else if (type === 'output_audio_buffer.stopped') {
      speakingStopped(c, false, event.response_id);
    } else if (type === 'output_audio_buffer.cleared') {
      if (c.agentSpeaking) c.quality.cleared += 1;
      speakingStopped(c, true, event.response_id);
    } else if (type === 'response.done') {
      if (event.response) onResponseDone(c, event.response);
    } else if (type === 'error') {
      onError(c, event.error);
    }
  }

  // The student has talked without a break for too long: end their turn and let the buyer cut in.
  function cutIn(c) {
    if (c.phase !== 'live' || !c.userSpeaking || manual || c.hangingUp) return;
    c.cuttingIn = true;
    c.micHold = true; // their voice would otherwise cancel the buyer's reply straight away
    updateMic(c);
    clearTimeout(c.cutInTimer);
    c.cutInTimer = setTimeout(() => { c.micHold = false; updateMic(c); }, CUT_IN_HOLD_MS);
    c.userSpeaking = false;
    c.cutIns = (c.cutIns || 0) + 1;
    note(c, 'cutIn');
    if (c.opts.monologueEnds) c.monologueEnding = true;
    pauseDetection(c);
    c.expectCommit = true;
    if (c.localTurns) c.localEndMs = elapsed(c);
    send(c, { type: 'input_audio_buffer.commit' });
    system(c, c.opts.monologueEnds ? SAY.monologueEnd : SAY.monologue);
    c.cutInPending = true;
    send(c, { type: 'response.create' });
    watchForReply(c);
    refreshMode(c);
  }

  function rawLevel(analyser, data) {
    if (!analyser) return 0;
    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (const x of data) sum += x * x;
    return Math.sqrt(sum / data.length);
  }
  // Ten times a second: is the buyer audible in the speakers, and is the student talking over them?
  // Laptop speakers: the buyer's own voice comes back into the microphone (Luc's test, 17 Dec). How much is learnt in each
  // call, while only the buyer talks; an interruption has to be clearly above that echo, not only above the room.
  // The bar sits ECHO_MARGIN times above 80 % of the echo's own peaks (as in buyer-live.js).
  const ECHO_MARGIN = 2, ECHO_PCT = 0.8, ECHO_START = 0.6, ECHO_MIN_SAMPLES = 15;
  const pctOf = (list, q) => { if (!list.length) return 0; const s = list.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
  const medianOf = list => pctOf(list, 0.5);
  function listenRoom(c) {
    const link = c.link;
    if (!link || !link.ctx || link.ctx.state !== 'running') return;
    const remote = link.remoteAnalyser ? rawLevel(link.remoteAnalyser, link.remoteData) : 0;
    if (remote > REMOTE_ON) c.remoteAt = now();
    c.remoteHist = (c.remoteHist || []).concat(remote).slice(-3); // the echo arrives a little late
    updateMic(c);
    if (!BARGE || !c.localTurns || manual || !c.agentSpeaking || c.muted || c.held || c.hangingUp || !link.voiceAnalyser) { c.bargeTicks = 0; return; }
    const level = rawLevel(link.voiceAnalyser, link.voiceData);
    const room = medianOf((c.noise || []).map(x => x[1]));
    const buyerNow = Math.max(...c.remoteHist);
    if (remote > REMOTE_ON && !c.barging) { c.echo = (c.echo || []).concat(Math.max(0, level - room) / buyerNow).slice(-200); }
    c.coupling = c.echo && c.echo.length >= ECHO_MIN_SAMPLES ? pctOf(c.echo, ECHO_PCT) : ECHO_START;
    const bar = Math.max(BARGE_MIN, room * 4, c.coupling * buyerNow * ECHO_MARGIN);
    c.bargeTicks = level > bar ? (c.bargeTicks || 0) + 1 : Math.max(0, (c.bargeTicks || 0) - 1);
    if (c.bargeTicks * VOICE_TICK_MS >= BARGE_MS) bargeIn(c);
  }
  function waitLonger(c) {
    const before = c.endMs || END_MS;
    c.endMs = Math.min(END_MAX_MS, before + END_STEP_MS);
    if (c.endMs !== before) note(c, 'endMs', { ms: c.endMs });
  }
  // The student talks over the buyer: the buyer stops, the microphone opens, and this is the student's turn.
  function bargeIn(c) {
    if (now() - (c.lastSentAt || 0) < MIDTHOUGHT_MS) waitLonger(c); // they were still talking: the buyer came in too early
    c.bargeTicks = 0;
    c.bargedResponse = c.lastResponse;
    c.quality.bargeIns += 1;
    note(c, 'bargeIn');
    send(c, { type: 'response.cancel' });
    send(c, { type: 'output_audio_buffer.clear' });
    speakingStopped(c, true);
    send(c, { type: 'input_audio_buffer.clear' });
    c.barging = true;
    const t = now();
    c.userSpeaking = true;
    c.localStart = t - BARGE_MS;
    c.voiceAt = t;
    c.talkStartedAt = Math.max(0, elapsed(c) - BARGE_MS);
    c.lastActivity = t;
    c.silenceNudged = c.silenceEnding = false;
    clearTimeout(c.monologueTimer);
    c.monologueTimer = setTimeout(() => cutIn(c), c.opts.monologueMs);
    updateMic(c);
    refreshMode(c);
  }

  // Is the student's microphone carrying a voice right now? Measured against the room's own noise, so a quiet room
  // and a noisy one both work; null when it cannot tell (no audio context running), and then nothing is decided from it.
  function localVoice(c) {
    const link = c.link;
    if (!link || !link.voiceAnalyser || !link.ctx || link.ctx.state !== 'running') return null;
    link.voiceAnalyser.getFloatTimeDomainData(link.voiceData);
    let sum = 0;
    for (const x of link.voiceData) sum += x * x;
    const level = Math.sqrt(sum / link.voiceData.length);
    const t = now();
    // The room's noise: the typical look of the last 10 seconds when nobody was talking (an open microphone only).
    if (!c.userSpeaking && !c.agentSpeaking && link.track && link.track.enabled) {
      c.noise = (c.noise || []).filter(x => t - x[0] < 10000);
      c.noise.push([t, level]);
    }
    const sorted = (c.noise || []).map(x => x[1]).sort((a, b) => a - b);
    const room = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
    return level > Math.max(0.006, room * 2.5);
  }
  // Local turns: the student starts when the microphone carries a voice, and has finished after END_MS without one.
  function localTurns(c) {
    if (manual || (c.agentSpeaking && !c.barging) || c.micHold || c.muted || c.cuttingIn || !(c.link && c.link.track && c.link.track.enabled)) { if (!c.userSpeaking) c.voiceAt = now(); return; }
    const voice = localVoice(c);
    if (voice === null) {
      // cannot hear any more (audio context stopped): hand the turns back to the server
      if (++c.deafTicks > 20) { c.localTurns = false; note(c, 'turnsToServer'); sendSession(c, { turn_detection: VAD_OVERRIDE || c.autoDetection || { type: 'server_vad', threshold: 0.6, prefix_padding_ms: 300, silence_duration_ms: 650, create_response: true, interrupt_response: true } }); }
      return;
    }
    c.deafTicks = 0;
    const t = now();
    if (voice) {
      c.voiceAt = t;
      if (!c.userSpeaking) {
        // They go on after a pause, before the buyer has made a sound: the reply on its way is cancelled, as the server would.
        if (c.responseActive && !c.agentSpeaking) { send(c, { type: 'response.cancel' }); clearTimeout(c.replyTimer); note(c, 'localResume'); }
        if (t - (c.lastSentAt || 0) < MIDTHOUGHT_MS) waitLonger(c);
        c.userSpeaking = true;
        c.localStart = t;
        c.talkStartedAt = Math.max(0, elapsed(c) - VOICE_TICK_MS);
        c.lastActivity = t;
        c.silenceNudged = c.silenceEnding = false;
        clearTimeout(c.monologueTimer);
        c.monologueTimer = setTimeout(() => cutIn(c), c.opts.monologueMs);
        note(c, 'localStart');
        refreshMode(c);
      }
      return;
    }
    if (!c.userSpeaking || t - c.voiceAt < (c.endMs || END_MS)) return;
    c.userSpeaking = false;
    clearTimeout(c.monologueTimer);
    c.lastActivity = t;
    refreshMode(c);
    if (c.voiceAt - c.localStart < MIN_VOICE_MS) { c.talkStartedAt = null; c.barging = false; note(c, 'localBlip'); return; } // a click or a cough
    c.barging = false;
    c.lastSentAt = t;
    c.localEndMs = Math.max(0, Math.round(c.voiceAt - c.startedAt));
    c.replyFrom = c.localEndMs;
    c.expectCommit = true;
    note(c, 'localEnd');
    send(c, { type: 'input_audio_buffer.commit' });
    send(c, { type: 'response.create' });
    watchForReply(c);
  }

  function stallGuard(c) {
    if (c.localTurns) { localTurns(c); return; }
    const voice = localVoice(c); // also learns the room's noise between turns
    if (!c.userSpeaking || manual || c.phase !== 'live' || c.cuttingIn) { c.voiceAt = now(); return; }
    if (voice === null || voice) { c.voiceAt = now(); return; }
    if (now() - c.voiceAt < STALL_MS || now() - c.speechStartedAt < STALL_MIN_TURN_MS) return;
    // The student stopped; the server has not noticed. Close the turn and ask for the reply.
    c.quality.stalls += 1;
    note(c, 'stall', { item: c.speakingItem, quietMs: Math.round(now() - c.voiceAt) });
    c.userSpeaking = false;
    clearTimeout(c.monologueTimer);
    const t = c.byId.get(c.speakingItem);
    if (t && t.endMs == null) t.endMs = Math.max(t.atMs, Math.round(c.voiceAt - c.startedAt));
    c.replyFrom = t && t.endMs != null ? t.endMs : elapsed(c);
    pauseDetection(c);
    send(c, { type: 'input_audio_buffer.commit' });
    send(c, { type: 'response.create' });
    watchForReply(c);
    refreshMode(c);
  }
  // A turn this page closed itself (stall guard, cut-in): the server's turn detection is paused until the buyer has answered.
  // Otherwise it wakes up late, opens a second, empty turn and cancels the reply that is already sounding (final round, 17 Dec).
  function pauseDetection(c) {
    if (manual || c.vadPaused || c.localTurns) return;
    c.vadPaused = true;
    sendSession(c, { turn_detection: null });
    clearTimeout(c.vadTimer);
    c.vadTimer = setTimeout(() => resumeDetection(c), 20000); // never leave it off
  }
  function resumeDetection(c) {
    if (!c.vadPaused) return;
    c.vadPaused = false;
    clearTimeout(c.vadTimer);
    if (!manual && c.phase === 'live') sendSession(c, { turn_detection: VAD_OVERRIDE || c.autoDetection || { type: 'server_vad', threshold: 0.6, prefix_padding_ms: 300, silence_duration_ms: 650, create_response: true, interrupt_response: true } });
  }

  // Twice a second: a stalled turn, silence on the line, and the end of the call.
  function tick(c) {
    if (c.phase !== 'live' || !c.answered || c.hangingUp || c.held) return;
    if (!idle(c) || c.pending.size || c.talkTail) return;
    const quiet = now() - c.lastActivity;
    const limit = !c.silenceNudged ? c.opts.quietMs : !c.silenceEnding ? c.opts.silentMs : c.opts.quietMs;
    if (quiet < limit) return;
    c.lastActivity = now();
    if (!c.silenceNudged) { c.silenceNudged = true; ask(c, SAY.quiet); }
    else if (!c.silenceEnding) { c.silenceEnding = true; ask(c, SAY.silent); }
    else endCall(c, true, 'prospect'); // they said goodbye without hanging up
  }

  // ---------- connecting ----------
  function classify(error) {
    if (error && error.problem) return error.problem;
    const name = error && error.name;
    return name === 'AbortError' || name === 'TypeError' || name === 'TimeoutError' ? 'network' : 'server';
  }
  function micProblem(error) {
    const name = error && error.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') return 'micDenied';
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'micMissing';
    if (name === 'NotReadableError') return 'micBusy';
    return 'micLost';
  }
  const problemError = problem => Object.assign(new Error(problem), { problem });

  async function request(link, url, options, read) {
    const timeout = new AbortController();
    const abort = () => timeout.abort();
    const timer = setTimeout(abort, REQUEST_MS);
    link.abort.signal.addEventListener('abort', abort, { once: true });
    try {
      return await read(await fetch(url, { ...options, signal: timeout.signal }));
    } finally {
      clearTimeout(timer);
      link.abort.signal.removeEventListener('abort', abort);
    }
  }
  async function getToken(c, link) {
    const effort = (params.get('effort') ? `&effort=${encodeURIComponent(params.get('effort'))}` : '') + (params.get('model') ? `&model=${encodeURIComponent(params.get('model'))}` : ''); // rehearsals only
    return request(link, `${c.opts.endpoint}?prospect=${encodeURIComponent(c.prospect)}${effort}`, { method: 'POST' }, async response => {
      const body = await response.json().catch(() => ({}));
      if (response.status === 503 && body.code === 'not_configured') throw problemError('notConfigured');
      if (response.ok && typeof body.value === 'string') { if (body.buyerVersion) c.buyerVersion = String(body.buyerVersion); return body.value; }
      if (body.code === 'no_credits') throw problemError('credits');
      if (response.status === 429) throw problemError('busy');
      if (response.status === 403) throw problemError('origin');
      if (response.status === 404) throw problemError('noServer'); // a static server with no api/
      console.warn('[voice] session answered', response.status, body.code);
      throw problemError('server');
    });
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
    if (link.track) link.track.onended = null;
    if (link.stream) link.stream.getTracks().forEach(track => track.stop());
    if (link.probe && link.probe !== link.stream) link.probe.getTracks().forEach(track => track.stop());
    if (link.audio) { link.audio.pause(); link.audio.srcObject = null; }
    if (link.ctx) link.ctx.close().catch(() => {});
  }
  function clearCallTimers(c) {
    [c.replyTimer, c.micTailTimer, c.speechWatchdog, c.monologueTimer, c.cutInTimer, c.wrapTimer, c.endTimer, c.retryTimer, c.hangUpTimer, c.talkTail, c.openingTimer, c.pickupTimer, c.resendTimer, c.vadTimer].forEach(clearTimeout);
    clearInterval(c.ticker);
    clearInterval(c.voiceTicker);
    c.talkTail = null;
  }
  function linkLost(c, link) {
    if (c.link !== link || link.closed) return;
    fail(c, 'network', c.phase === 'live');
  }

  async function openLink(c) {
    const link = { abort: new AbortController(), closed: false };
    c.link = link;
    const alive = () => call === c && c.link === link && !link.closed;
    renderNotice(c);
    try {
      if (!window.RTCPeerConnection) throw problemError('unsupported');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw problemError('insecure');
      const token = await getToken(c, link);
      if (!alive()) return;

      const promptTimer = setTimeout(() => { if (alive()) { c.waitingForMic = true; renderNotice(c); } }, MIC_PROMPT_MS);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        .catch(error => { throw problemError(micProblem(error)); })
        .finally(() => clearTimeout(promptTimer));
      c.waitingForMic = false;
      if (!alive()) { stream.getTracks().forEach(track => track.stop()); return; }
      renderNotice(c);
      link.stream = stream;
      link.track = stream.getAudioTracks()[0];
      link.track.enabled = false;
      link.track.onended = () => { if (alive() && c.phase !== 'ending') fail(c, 'micLost'); };

      try {
        link.ctx = new (window.AudioContext || window.webkitAudioContext)();
        link.ctx.resume().catch(() => {});
      } catch (error) { link.ctx = null; }
      const mic = listen(link, stream);
      link.micAnalyser = mic.analyser;
      link.micData = mic.data;
      link.probe = stream.clone ? stream.clone() : stream; // a copy that is never muted: the student can be heard over the buyer
      if (link.probe !== stream) link.probe.getAudioTracks().forEach(t => { t.enabled = true; }); // a clone copies the muted state: the first v2 test heard nothing
      const voice = listen(link, link.probe, 4096); // about 85 ms per look, ten looks a second
      link.voiceAnalyser = voice.analyser;
      link.voiceData = voice.data;
      link.micStream = stream;

      const pc = link.pc = new RTCPeerConnection();
      link.audio = new Audio();
      link.audio.autoplay = true;
      link.audio.muted = c.held;
      pc.ontrack = event => {
        if (!alive() || link.audio.srcObject) return;
        link.audio.srcObject = event.streams[0];
        link.remoteStream = event.streams[0];
        if (c.everLive) emit(c, 'media', { mic: link.micStream, remote: link.remoteStream }); // after a reconnect; the first one goes with pickup
        const remote = listen(link, event.streams[0]);
        link.remoteAnalyser = remote.analyser;
        link.remoteData = remote.data;
        link.audio.play().catch(error => {
          if (error.name !== 'NotAllowedError' || !alive()) return;
          c.audioBlocked = true;
          renderNotice(c);
        });
      };
      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        if (state === 'connected') { clearTimeout(link.graceTimer); link.graceTimer = null; }
        else if (state === 'failed') linkLost(c, link);
        else if (state === 'disconnected' && !link.graceTimer) link.graceTimer = setTimeout(() => linkLost(c, link), LINK_GRACE_MS);
      };
      pc.addTrack(link.track, stream);

      const channel = link.channel = pc.createDataChannel('oai-events');
      channel.onopen = () => {
        if (!alive()) return;
        clearTimeout(link.connectTimer);
        goLive(c, link);
      };
      channel.onmessage = event => {
        if (!alive() && !c.draining) return;
        let parsed;
        try { parsed = JSON.parse(event.data); } catch (error) { return; }
        try { onEvent(c, parsed); } catch (error) { console.warn('[voice] event not handled', parsed.type, error); }
      };
      channel.onclose = () => {
        if (c.draining) finish(c);
        else linkLost(c, link);
      };
      channel.onerror = event => console.warn('[voice] data channel error', event && event.error);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (!alive()) return;
      const sdp = await request(link, 'https://api.openai.com/v1/realtime/calls', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/sdp' },
        body: offer.sdp,
      }, async response => {
        if (response.ok) return response.text();
        console.warn('[voice] calls answered', response.status);
        throw problemError(response.status === 429 ? 'busy' : 'server');
      });
      if (!alive()) return;
      await pc.setRemoteDescription({ type: 'answer', sdp });
      if (!alive()) return;
      link.connectTimer = setTimeout(() => { if (alive() && c.phase !== 'live') fail(c, 'network'); }, CONNECT_MS);
    } catch (error) {
      c.waitingForMic = false;
      if (!alive()) return;
      if (!(error && error.problem)) console.warn('[voice] could not connect', error);
      fail(c, classify(error));
    }
  }

  function goLive(c, link) {
    c.phase = 'live';
    sendStartupSettings(c);
    if (c.everLive) {
      c.vadPaused = false; // a new session listens with its own settings
      sendHistory(c);
      // The silence clock starts again: the drop was nobody's silence.
      c.lastActivity = now();
      c.silenceNudged = c.silenceEnding = false;
      // The drop left the student's last line unanswered, or the buyer never got to finish the opening.
      if (lastSaidIsTheirs(c) || !c.answered) { send(c, { type: 'response.create' }); watchForReply(c); }
      emit(c, 'phase', 'live');
    }
    updateMic(c);
    if (link.ctx && link.ctx.state === 'suspended') link.ctx.resume().catch(() => {});
    levels(c, link);
    renderNotice(c);
    if (!c.everLive) {
      // The phone rings a little longer, then the buyer is asked for the opening line. It still rings until that line sounds.
      const wait = Math.max(0, c.opts.ringMinMs - (now() - c.dialedAt));
      c.pickupTimer = setTimeout(() => askOpening(c), wait);
    } else armTimers(c);
  }

  // No tools on the opening: it must be words, not wait_for_user or end_call.
  function askOpening(c) {
    if (call !== c || c.phase !== 'live' || c.everLive) return;
    send(c, { type: 'response.create', response: { tool_choice: 'none' } });
    clearTimeout(c.openingTimer);
    c.openingTimer = setTimeout(() => { if (!c.everLive) fail(c, 'noAnswer'); }, OPENING_GIVE_UP_MS);
  }

  // The first sound of the opening line: now the call exists, and its clock starts.
  function pickUp(c) {
    if (call !== c || c.phase !== 'live' || c.everLive) return;
    clearTimeout(c.openingTimer);
    const base = elapsed(c);
    c.everLive = true;
    c.startedAt = now();
    c.startedAtIso = new Date().toISOString();
    c.lastActivity = now();
    c.turns.forEach(t => { t.atMs = Math.max(0, t.atMs - base); if (t.endMs != null) t.endMs = Math.max(0, t.endMs - base); });
    c.ticker = setInterval(() => tick(c), TICK_MS);
    c.voiceTicker = setInterval(() => { if (c.phase !== 'live' || !c.answered || c.hangingUp) return; listenRoom(c); if (!c.held) stallGuard(c); }, VOICE_TICK_MS);
    armTimers(c);
    emit(c, 'pickup', { startedAt: c.startedAtIso, buyerVersion: c.buyerVersion });
    if (c.link && c.link.remoteStream) emit(c, 'media', { mic: c.link.micStream, remote: c.link.remoteStream });
    emit(c, 'phase', 'live');
  }

  // Armed on every connection, so a late retry still gets some time.
  function armTimers(c) {
    const left = Math.max(MIN_AFTER_RETRY_MS, c.opts.maxMs - elapsed(c));
    clearTimeout(c.wrapTimer);
    clearTimeout(c.endTimer);
    c.wrapTimer = setTimeout(() => {
      if (c.phase !== 'live' || c.hangingUp) return;
      if (c.held) { c.wrapPending = true; return; } // nobody hears a goodbye on hold
      c.timeUp = true;
      ask(c, SAY.wrap);
    }, Math.max(0, left - (c.opts.maxMs - c.opts.wrapMs)));
    c.endTimer = setTimeout(() => {
      if (c.phase !== 'live') return;
      c.timeUp = true;
      if (c.agentSpeaking) hangUpAfterSpeech(c, null, true, 'timeout');
      else endCall(c, true, 'timeout');
    }, left);
  }

  // Before pick-up every problem is unavailable(): the screen plays the scripted call. After it, the call stays open.
  function fail(c, problem, canAutoRetry) {
    if (call !== c || c.phase === 'ending' || c.phase === 'failed') return;
    if (!c.everLive) { giveUp(c, problem); return; }
    if (c.hangingUp || c.closingResponse) { endCall(c, true, c.closer || 'prospect'); return; }
    if (talking) { talking = false; clearTimeout(c.talkTail); c.talkTail = null; }
    const link = c.link;
    if (link) { releaseMedia(link); closeTransport(link); c.link = null; }
    [c.replyTimer, c.micTailTimer, c.speechWatchdog, c.monologueTimer, c.cutInTimer, c.hangUpTimer, c.openingTimer, c.resendTimer].forEach(clearTimeout);
    c.responseActive = c.hangingUp = c.micHold = c.audioBlocked = c.owesReply = c.cuttingIn = false;
    c.failedResponses = 0;
    c.talkStartedAt = null;
    c.pending.clear();
    goQuiet(c);
    if (canAutoRetry && !c.autoRetried) {
      c.autoRetried = true;
      c.quality.reconnects += 1;
      c.phase = 'reconnecting';
      emit(c, 'phase', 'reconnecting');
      renderNotice(c);
      c.retryTimer = setTimeout(() => { if (call === c && c.phase === 'reconnecting') { c.phase = 'connecting'; openLink(c); } }, RETRY_MS);
      return;
    }
    c.phase = 'failed';
    c.problem = PROBLEM[problem] || PROBLEM.server;
    c.problemKind = problem;
    emit(c, 'phase', 'failed', { problem });
    renderNotice(c);
  }

  function giveUp(c, problem) {
    if (c.link) { releaseMedia(c.link); closeTransport(c.link); c.link = null; }
    clearCallTimers(c);
    c.phase = 'ending';
    c.ended = true; // no call happened: no ended()
    if (call === c) call = null;
    emit(c, 'unavailable', problem);
  }

  function retry(c) {
    if (call !== c || c.phase !== 'failed') return;
    c.phase = 'connecting';
    emit(c, 'phase', 'connecting');
    openLink(c);
  }

  // ---------- ending ----------
  function endCall(c, drain, by) {
    if (c.ended || c.phase === 'ending') return;
    if (!c.everLive) { giveUp(c, 'cancelled'); return; }
    c.endedBy = by === 'candidate' && c.phase !== 'live' ? 'error' : by; // hanging up a broken line
    const link = c.link;
    const channelOpen = !!(link && link.channel && link.channel.readyState === 'open');
    if (drain && channelOpen && (c.userSpeaking || talking || c.talkTail)) {
      c.pending.add(FLUSH);
      send(c, { type: 'input_audio_buffer.commit' });
    }
    if (c.responseActive && !c.hangingUp) {
      if (channelOpen) send(c, { type: 'response.cancel' });
      c.turns.filter(t => t.responseId && !c.spoken.has(t.responseId)).forEach(t => dropTurn(c, t));
    }
    c.durationMs = elapsed(c);
    c.phase = 'ending';
    talking = false;
    clearCallTimers(c);
    if (call === c) call = null;
    if (link) { releaseMedia(link); link.closed = true; }
    goQuiet(c);
    emit(c, 'notice', null);
    emit(c, 'phase', 'ending', { endedBy: c.endedBy });
    if (drain && channelOpen && c.pending.size) {
      c.draining = true;
      c.drainTimer = setTimeout(() => finish(c), DRAIN_MS);
    } else finish(c);
  }
  function drained(c) { if (c.draining && !c.pending.size) finish(c); }
  function finish(c) {
    if (c.ended) return;
    c.ended = true;
    c.draining = false;
    clearTimeout(c.drainTimer);
    if (c.link) { closeTransport(c.link); c.link = null; }
    latencyReport(c);
    emit(c, 'ended', {
      turns: finalTurns(c), endedBy: c.endedBy, durationMs: c.durationMs, startedAt: c.startedAtIso, buyerVersion: c.buyerVersion || null,
      cues: { monologue: !!c.monologueEnding, cutIns: c.cutIns || 0, silence: !!c.silenceEnding, wrapAsked: !!c.timeUp },
      quality: JSON.parse(JSON.stringify(Object.assign(c.quality, { echo: Math.round((c.coupling || 0) * 1000) / 1000 }))),
    });
  }

  // ---------- public ----------
  function start(options) {
    if (call) endCall(call, false, 'candidate');
    talking = false;
    const given = Object.fromEntries(Object.entries(options || {}).filter(([, v]) => v !== undefined)); // undefined keeps the default
    const opts = Object.assign({ endpoint: '/api/realtime-session' }, DEFAULTS, given);
    const c = {
      prospect: String(opts.prospect || ''), opts, on: opts.on || {},
      dialedAt: now(), startedAt: now(), startedAtIso: null, durationMs: 0, endedBy: null, closer: null,
      turns: [], byId: new Map(), pending: new Set(), spoken: new Set(), ignored: new Set(),
      phase: 'connecting', mode: 'idle', link: null, everLive: false, autoRetried: false, failedResponses: 0,
      agentSpeaking: false, userSpeaking: false, responseActive: false, micHold: false, hangingUp: false,
      audioBlocked: false, waitingForMic: false, talkStartedAt: null, closingResponse: null, answered: false,
      lastCommitted: null, owesReply: false, draining: false, ended: false, muted: !!opts.muted, held: false,
      lastActivity: now(), silenceNudged: false, silenceEnding: false, cuttingIn: false, timeUp: false, noticeKey: null,
      audioAt: new Map(), audioEnd: new Map(), latency: new Map(), replyFrom: null, lastResponse: null, buyerVersion: null,
      emptyOpenings: 0, wrapPending: false, latencyFrom: new Map(), localTurns: false, deafTicks: 0, expectCommit: false, localEndMs: null,
      heardStart: new Set(), askedAt: 0, phantomAt: 0,
      remoteAt: 0, barging: false, bargeTicks: 0,
      quality: { cut: 0, cleared: 0, overlaps: 0, reconnects: 0, stalls: 0, silentEnds: 0, phantoms: 0, bargeIns: 0, log: [], usage: { inputAudio: 0, inputText: 0, cachedAudio: 0, cachedText: 0, outputAudio: 0, outputText: 0, responses: 0 } },
    };
    call = c;
    if (DEBUG) window.__voiceCall = c; // rehearsals only: the call's state, for the console
    openLink(c);
    return {
      hangUp: () => { if (c.phase === 'ending' || c.ended) return; c.hangingUp ? endCall(c, true, c.closer || 'prospect') : endCall(c, true, 'candidate'); },
      cancel: () => { if (!c.everLive && !c.ended) giveUp(c, 'cancelled'); },
      setMuted: on => { c.muted = !!on; if (c.muted && talking) releaseTalk(c); updateMic(c); },
      setHeld: on => {
        on = !!on;
        if (on === c.held || c.ended) return;
        c.held = on;
        if (on) { c.heldAt = now(); if (talking) releaseTalk(c); }
        if (c.link && c.link.audio) c.link.audio.muted = on;
        updateMic(c);
        refreshMode(c);
        if (!on) {
          const secs = Math.round((now() - c.heldAt) / 1000);
          c.lastActivity = now();
          if (secs * 1000 >= HOLD_NOTICE_MS && c.phase === 'live' && c.answered && !c.hangingUp) ask(c, SAY.held(secs));
          if (c.wrapPending && c.phase === 'live' && !c.hangingUp) { c.wrapPending = false; c.timeUp = true; ask(c, SAY.wrap); }
        }
      },
      retry: () => retry(c),
      unlockAudio: () => unlockAudio(c),
      // Push to talk for a noisy room: the screen's button (and T) holds the microphone open.
      setPushToTalk: on => { if (call === c) setManual(c, !!on); },
      talk: down => { if (call !== c) return; if (down) { setManual(c, true); pressTalk(c); } else releaseTalk(c); },
      get pushToTalk() { return manual; },
      transcript: () => finalTurns(c),
      get phase() { return c.phase; },
      get live() { return c.everLive && !c.ended; },
    };
  }

  // ---------- keys: hold T to talk (any time), Shift+T back to automatic ----------
  const isTyping = target => !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName || ''));
  document.addEventListener('keydown', e => {
    if (!call || e.ctrlKey || e.altKey || e.metaKey || isTyping(e.target)) return;
    unlockAudio(call);
    if (!(PTT_KEYS || manual) || (e.key || '').toLowerCase() !== 't') return;
    e.preventDefault();
    if (e.repeat && (talking || !manual)) return;
    if (e.shiftKey) { setManual(call, false); return; }
    setManual(call, true);
    pressTalk(call);
  });
  document.addEventListener('keyup', e => { if ((e.key || '').toLowerCase() === 't') releaseTalk(call); });
  window.addEventListener('blur', () => releaseTalk(call));
  document.addEventListener('pointerdown', () => { if (call) unlockAudio(call); });
  window.addEventListener('offline', () => {
    const c = call, link = c && c.link;
    if (c && c.phase === 'live' && link && !link.graceTimer) link.graceTimer = setTimeout(() => linkLost(c, link), LINK_GRACE_MS);
  });
  window.addEventListener('online', () => {
    if (!call) return;
    if (call.phase === 'failed' && call.problemKind === 'network') retry(call);
    const link = call.link;
    if (link && link.graceTimer && link.pc && link.pc.connectionState === 'connected') { clearTimeout(link.graceTimer); link.graceTimer = null; }
  });
  window.addEventListener('pagehide', () => { if (call) endCall(call, false, 'candidate'); });

  window.MAYBE_VOICE = {
    start,
    supported: () => !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    get active() { return !!call; },
  };
})();
