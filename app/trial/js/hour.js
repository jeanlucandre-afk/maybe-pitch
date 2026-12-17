/* MAYBE trial · the live hour (chat B). Shares globals from js/core.js. Loaded before js/router.js.
   Listens for `call:ended` (fired by the call screen, chat A's contract), sends each call to /api/grade-call and keeps
   the grades for this browser session. #debrief, #results and #employer read MAYBE_HOUR; with no live call they keep
   showing the sample data, and if the API can't be reached they say so and fall back to it, so the demo never breaks.
   Contract of the event: detail = { prospect: 'jonas'|'aylin'|'tom', mode: 'live'|'scripted', startedAt, durationMs, endedBy,
   turns: [{ id, speaker: 'candidate'|'prospect', text, atMs }], whispers, notes, disposition } */
const HOUR_KEY = 'maybe-hour';
const HOUR_ORDER = ['jonas', 'aylin', 'tom'];
const HOUR_FEEDBACK = 'When a buyer pushes back, ask one question before you answer it.';

const MAYBE_HOUR = (() => {
  let state = { calls: {}, market: null };
  try { const saved = JSON.parse(sessionStorage.getItem(HOUR_KEY) || 'null'); if (saved && saved.calls) state = saved; } catch { }
  /* a new trial (log cleared by the presenter) starts a new hour */
  try { if (!readLog().length) state = { calls: {}, market: null }; } catch { }
  const save = () => { try { sessionStorage.setItem(HOUR_KEY, JSON.stringify(state)); } catch { } };
  const emit = () => document.dispatchEvent(new CustomEvent('hour:update'));
  const pending = {};

  const feedbackGiven = () => { try { return !!sessionStorage.getItem('maybe-trial-feedback'); } catch { return false; } };
  /* the CRM entry the student logged for this call (call.js logs `call.disposition`; older entries have no prospect = Jonas) */
  function loggedFor(p) {
    const own = readLog().filter(e => e.type === 'call.disposition' && (e.prospect || e.to || 'jonas') === p).pop();
    return own || null;
  }
  const cleanTurns = turns => turns.filter(t => t && typeof t.text === 'string' && t.text.trim()).map((t, i) => {
    const at = Math.max(0, Math.round(+t.atMs || 0));
    return { id: String(t.id || 't' + (i + 1)), speaker: t.speaker === 'candidate' ? 'candidate' : 'prospect', text: String(t.text).slice(0, 2900), atMs: at,
      ...(Number.isFinite(+t.endMs) && +t.endMs >= at && t.endMs != null ? { endMs: Math.round(+t.endMs) } : {}),
      ...(Number.isFinite(+t.latencyMs) && t.latencyMs != null ? { latencyMs: Math.round(+t.latencyMs) } : {}) };
  });

  function accept(d, fromLog) {
    if (!d || !HOUR_ORDER.includes(d.prospect) || !Array.isArray(d.turns)) return;
    const prev = state.calls[d.prospect];
    const turns = cleanTurns(d.turns);
    const sig = turns.map(t => t.atMs + ':' + t.text.length).join(',');
    /* when the call began: from the event, or worked out from when it was logged (track's `at`, seconds into the hour) */
    /* chat A sends an ISO date; older events and the simulation send milliseconds */
    const given = typeof d.startedAt === 'string' ? Date.parse(d.startedAt) : +d.startedAt;
    const startedAt = given || (d.at != null ? trialStart + d.at * 1000 - (+d.durationMs || 0) : Date.now() - (+d.durationMs || 0));
    /* the same call again (reload, log replay) changes nothing; an older call never replaces a newer one */
    if (prev && (prev.detail.sig === sig || prev.detail.startedAt > startedAt)) return;
    state.calls[d.prospect] = {
      detail: { prospect: d.prospect, sig, mode: d.mode || 'live', startedAt, durationMs: +d.durationMs || 0, endedBy: d.endedBy || '', turns, whispers: d.whispers || [], notes: String(d.notes || ''), disposition: d.disposition || null, buyerVersion: d.buyerVersion || null, recording: d.recording && d.recording.id ? { id: String(d.recording.id), mimeType: d.recording.mimeType || '', durationMs: +d.recording.durationMs || 0 } : null },
      afterFeedback: d.prospect !== 'jonas' && feedbackGiven(),
      status: 'grading', grade: null, error: '', at: Date.now(),
    };
    state.market = null; /* the market reviews the whole hour: redo it when a call is added */
    save(); emit();
    if (!fromLog) track('call.grading', { prospect: d.prospect, turns: turns.length });
    grade(d.prospect);
  }
  /* the newest call.ended per buyer in the log (a retried call keeps only its last attempt) */
  function replayLog() {
    const last = {};
    const when = e => (typeof e.startedAt === 'string' ? Date.parse(e.startedAt) : +e.startedAt) || 0;
    for (const e of readLog()) if (e.type === 'call.ended' && HOUR_ORDER.includes(e.prospect) && (!last[e.prospect] || when(e) >= when(last[e.prospect]))) last[e.prospect] = e;
    Object.values(last).forEach(e => accept(e, true));
  }

  async function grade(p) {
    const c = state.calls[p]; if (!c) return;
    if (pending[p]) { pending[p].again = true; return; }
    const d = c.detail, logged = loggedFor(p);
    /* what the student logged in the CRM counts over what the call event carried */
    const notes = (logged && logged.notes) || d.notes || '';
    const disposition = logged ? { outcome: logged.outcome, next: logged.next, date: logged.date, time: logged.time, who: logged.who, stage: logged.stage } : (d.disposition && d.disposition.outcome ? d.disposition : null);
    const job = pending[p] = { again: false };
    c.status = 'grading'; c.error = ''; save(); emit();
    try {
      const r = await fetch('/api/grade-call', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prospect: p, turns: d.turns, durationMs: d.durationMs, notes, disposition, afterFeedback: c.afterFeedback, buyerVersion: d.buyerVersion }) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const g = await r.json();
      if (!g || !g.outcome || !Array.isArray(g.checks)) throw new Error('bad answer');
      if (state.calls[p] === c) {
        c.grade = g; c.status = 'done'; c.gradedNotes = notes; c.gradedOutcome = disposition && disposition.outcome || '';
        track('call.graded', { prospect: p, outcome: g.outcome.label, score: g.score, flags: g.flags.map(f => f.kind), coach: g.coach.status, provenance: g.provenance.grade, secs: Math.round((g.elapsedMs || 0) / 1000) });
      }
    } catch (e) {
      if (state.calls[p] === c) { c.status = c.grade ? 'done' : 'error'; c.error = String(e.message || e); }
    }
    pending[p] = null; save(); emit();
    /* the call was replaced, or new notes arrived while this one ran: grade what is there now */
    if (state.calls[p] && (state.calls[p] !== c || job.again)) grade(p);
  }

  /* called when a screen opens: a call logged later in the CRM (notes, outcome) is graded again with them */
  function refresh() {
    replayLog();
    for (const p of HOUR_ORDER) {
      const c = state.calls[p]; if (!c || pending[p]) continue;
      if (c.status === 'error' && Date.now() - (c.retryAt || 0) > 15000) { c.retryAt = Date.now(); grade(p); continue; }
      if (c.grade && c.grade.version !== 2) { grade(p); continue; } /* graded by an older version of the rubric */
      const logged = loggedFor(p);
      if (c.status === 'done' && logged && ((logged.notes || '') !== (c.gradedNotes || '') || (logged.outcome || '') !== (c.gradedOutcome || ''))) grade(p);
    }
  }

  document.addEventListener('call:ended', e => accept(e.detail));
  replayLog();
  for (const p of HOUR_ORDER) { const c = state.calls[p]; if (c && (c.status === 'grading' || (c.grade && c.grade.version !== 2)) && !pending[p]) grade(p); }

  /* ---------- the employer's corrections (paquete 1, 3.8): a check changed with a required reason, logged ---------- */
  const H_VALUE = { met: 1, partial: 0.5, missed: 0 };
  function rescore(sections) {
    const live = sections.filter(s => s.checks.some(c => c.status !== 'not_applicable'));
    const pts = live.reduce((a, s) => a + s.points, 0) || 1;
    let total = 0;
    const out = sections.map(s => {
      const ap = s.checks.filter(c => c.status !== 'not_applicable');
      const share = ap.length ? ap.reduce((a, c) => a + H_VALUE[c.status], 0) / ap.length : null;
      if (share != null) total += s.points * 100 / pts * share;
      return { ...s, share, applicable: ap.length, met: ap.filter(c => c.status === 'met').length };
    });
    return { sections: out, score: Math.round(total) };
  }
  function overridesFor(p) { return (state.overrides || {})[p] || {}; }
  /* the grade as the screens show it: the AI's reading with the employer's corrections on top */
  function view(c) {
    const g = c.grade; if (!g) return null;
    const ov = overridesFor(c.prospect);
    if (!Object.keys(ov).length) return g;
    const edit = ch => ov[ch.id] ? { ...ch, status: ov[ch.id].to, edited: true, aiStatus: ch.status, editNote: ov[ch.id].note } : ch;
    const checks = g.checks.map(edit);
    const r = rescore(g.sections.map(s => ({ ...s, checks: s.checks.map(edit) })));
    const find = id => checks.find(x => x.id === id);
    const coachCheck = find('asked_before_answering');
    return { ...g, checks, sections: r.sections, score: g.score == null ? null : r.score, edited: true,
      milestones: { ...g.milestones, permission: find('asked_for_time').status === 'met', pain: ['met', 'partial'].includes(find('found_hidden_pain').status), objection: coachCheck.status === 'met', nextStep: find('buyer_agreed').status === 'met' },
      coach: { ...g.coach, status: coachCheck.status } };
  }
  function override(p, checkId, to, note) {
    const c = state.calls[p]; if (!c || !c.grade || !note || !String(note).trim()) return false;
    const orig = c.grade.checks.find(x => x.id === checkId); if (!orig) return false;
    const was = (overridesFor(p)[checkId] || {}).to || orig.status;
    state.overrides = state.overrides || {};
    state.overrides[p] = { ...overridesFor(p) };
    if (to === orig.status) delete state.overrides[p][checkId];
    else state.overrides[p][checkId] = { to, note: String(note).trim().slice(0, 200), at: Date.now() };
    track('score_override', { call: p, check: checkId, from: was, to, note: String(note).trim().slice(0, 200) });
    save(); emit();
    return true;
  }

  const calls = () => HOUR_ORDER.map(p => state.calls[p] && { prospect: p, ...state.calls[p], grade: state.calls[p].grade && view({ prospect: p, ...state.calls[p] }) }).filter(Boolean).sort((a, b) => a.detail.startedAt - b.detail.startedAt);
  const graded = () => calls().filter(c => c.grade);

  /* Katrin's feedback across the hour (paquete 1, 3.7): the same check before and after her 1:1. Code, no AI. */
  function coach() {
    const all = graded(), first = all.find(c => c.prospect === 'jonas'), later = all.filter(c => c.afterFeedback);
    const before = first ? first.grade.coach.status : 'pending';
    const used = later.find(c => c.grade.coach.status === 'met');
    const tried = later.filter(c => c.grade.coach.status !== 'not_applicable');
    let status = 'pending';
    if (used) status = before === 'met' ? 'already' : 'used';
    else if (tried.length) status = 'not_yet';
    else if (later.length) status = 'couldnt_tell';
    const callNo = c => all.indexOf(c) + 1;
    const label = status === 'used' ? `Used the feedback on call ${callNo(used)}${used.grade.coach.atMs != null ? ` · ${hMs(used.grade.coach.atMs)}` : ''}`
      : { already: 'Already did it', not_yet: 'Not yet', couldnt_tell: 'Couldn\'t tell', pending: 'Not tested yet' }[status];
    return { status, label, before, first, later, evidence: used || tried[0] || null };
  }

  function summary() {
    const g = graded(), out = { booked: 0, advanced: 0, not_advanced: 0 };
    g.forEach(c => out[c.grade.outcome.label]++);
    const st = g.map(c => c.grade.stats);
    const sum = k => st.reduce((a, s) => a + (s[k] || 0), 0);
    const scored = g.filter(c => c.grade.score != null);
    return {
      calls: calls(), graded: g, outcomes: out,
      /* hour score = plain mean of the calls, each call counts the same */
      avgScore: scored.length ? Math.round(scored.reduce((a, c) => a + c.grade.score, 0) / scored.length) : null,
      flags: g.flatMap(c => c.grade.flags.map(f => ({ ...f, prospect: c.prospect }))),
      coach: coach(),
      talkPct: st.length ? Math.round(st.reduce((a, s) => a + s.talkPct, 0) / st.length) : null,
      longest: st.reduce((m, s, i) => s.longestMonologueSec > (m ? m.sec : -1) ? { sec: s.longestMonologueSec, prospect: g[i].prospect, atMs: s.longestMonologueAtMs } : m, null),
      questions: sum('questions'),
      wpm: st.filter(s => s.wpm).length ? Math.round(st.filter(s => s.wpm).reduce((a, s) => a + s.wpm, 0) / st.filter(s => s.wpm).length) : null,
      approx: st.some(s => s.approx),
      crmLogged: g.filter(c => c.grade.crm && c.grade.crm.logged).length,
      crmMatches: g.filter(c => c.grade.crm && c.grade.crm.logged && c.grade.crm.matches).length,
    };
  }

  /* employer market review: synthetic AI buyers judge the hour's calls (api/market-review.js), cached per hour.
     marketStatus() is synchronous for rendering; market() starts the request if needed (never more than once per 30 s on failure). */
  let marketPending = null; const marketFail = {};
  const marketCalls = () => graded().filter(c => c.detail.turns.length && !c.grade.tooShort);
  const marketKey = () => marketCalls().map(c => c.prospect + ':' + c.detail.startedAt).join('|');
  function marketStatus() {
    const key = marketKey(); if (!key) return { status: 'none' };
    if (state.market && state.market.key === key) return { status: 'ready', data: state.market.data };
    if (marketPending && marketPending.key === key) return { status: 'pending' };
    if (marketFail[key] && Date.now() - marketFail[key] < 30000) return { status: 'failed' };
    return { status: 'idle' };
  }
  function market() {
    const st = marketStatus(); if (st.status !== 'idle') return;
    const g = marketCalls(), key = marketKey();
    const p = fetch('/api/market-review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ calls: g.map(c => ({ prospect: c.prospect, turns: c.detail.turns })) }) })
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(data => { if (data && data.available) { state.market = { key, data }; save(); } else marketFail[key] = Date.now(); })
      .catch(() => { marketFail[key] = Date.now(); })
      .finally(() => { marketPending = null; emit(); });
    marketPending = { key, p };
    emit();
  }

  /* For testing without the voice: plays three test calls through the same path as a real hour.
     MAYBE_HOUR.simulate('good') | 'average' | 'bad' | ['jonas-good', 'aylin-average', 'tom-bad'] */
  function simulate(kind = 'good', { audio = false } = {}) {
    const run = () => {
      if (audio) simAudio();
      const C = window.TRIAL_TEST_CALLS.CALLS;
      const ids = Array.isArray(kind) ? kind : HOUR_ORDER.map(p => `${p}-${kind}`);
      const step = Math.min(600000, Math.max(20000, (Date.now() - trialStart) / (ids.length + 1)));
      let t0 = Date.now() - ids.length * step;
      ids.forEach((id, i) => {
        const c = C[id]; if (!c) return;
        if (c.prospect !== 'jonas') { try { sessionStorage.setItem('maybe-trial-feedback', JSON.stringify({ id: 'ask-before-answering-pushback', text: HOUR_FEEDBACK })); } catch { } }
        const durationMs = c.turns[c.turns.length - 1].atMs + 3000;
        const recording = audio ? { id: `sim-${id}-${Date.now()}`, mimeType: 'audio/wav', durationMs } : null;
        if (recording) simAudio().put(recording.id, durationMs);
        const detail = { prospect: c.prospect, mode: 'scripted', startedAt: new Date(Math.round(t0 + i * step)).toISOString(), durationMs, endedBy: 'you', turns: c.turns, whispers: [], notes: c.notes, disposition: c.disposition, recording };
        track('call.ended', detail);
        document.dispatchEvent(new CustomEvent('call:ended', { detail }));
      });
    };
    if (window.TRIAL_TEST_CALLS) return run();
    const s = document.createElement('script'); s.src = 'data/test-calls.js'; s.onload = run; document.head.appendChild(s);
  }
  function reset() { state = { calls: {}, market: null }; save(); emit(); }

  /* Test only: a stand-in for chat A's TRIAL_AUDIO with a generated tone per call, so the players can be tried without a mic. */
  function simAudio() {
    if (window.TRIAL_AUDIO && !window.TRIAL_AUDIO.simulated) return { put() {} };
    const urls = (window.TRIAL_AUDIO && window.TRIAL_AUDIO.urls) || new Map();
    const wav = ms => {
      const rate = 8000, n = Math.round(rate * ms / 1000), buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
      const str = (o, t) => [...t].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
      str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
      for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.sin(i / rate * 2 * Math.PI * (220 + 110 * Math.floor(i / rate / 3 % 2))) * 1500), true);
      return new Blob([buf], { type: 'audio/wav' });
    };
    window.TRIAL_AUDIO = { simulated: true, urls, async url(id) { return urls.get(id) || null; } };
    return { put(id, ms) { urls.set(id, URL.createObjectURL(wav(ms))); } };
  }
  /* the playable recording of a call (chat A: TRIAL_AUDIO.url), or null: then the screens show only the transcript */
  async function audioUrl(c) {
    const r = c && c.detail && c.detail.recording;
    if (!r || !r.id || !window.TRIAL_AUDIO || typeof TRIAL_AUDIO.url !== 'function') return null;
    try { return (await TRIAL_AUDIO.url(r.id)) || null; } catch { return null; }
  }

  return { calls, graded, summary, coach, refresh, grade, market, marketStatus, override, overridesFor, simulate, reset, audioUrl, get state() { return state; } };
})();
window.MAYBE_HOUR = MAYBE_HOUR;

/* ---------- small shared helpers for the screens that show the live hour ---------- */
const hMs = ms => { const s = Math.max(0, Math.floor((ms || 0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const hPerson = p => (T.prospects[p] || {});
const hFirst = p => (hPerson(p).name || p).split(' ')[0];
const H_OUT = { booked: ['Booked', 'ok'], advanced: ['Advanced', 'mid'], not_advanced: ['Not advanced', 'no'] };
const hOutcomeChip = g => `<span class="h-out ${H_OUT[g.outcome.label][1]}">${H_OUT[g.outcome.label][0]}</span>`;
/* "Rule-based" when the AI did not answer: the screens always say where a result came from */
const hPv = label => label === 'AI review' ? PV.ai : PV.rule;
/* the rubric's labels on screen (paquete 1, 3.10) */
const H_FLAG = { discount: 'Offered a discount', wrong_price: 'Quoted a wrong price', false_capability: 'Claimed what Plotline doesn\'t do', pressure_or_rude: 'Pressure or rudeness' };
const H_STATUS = { met: 'Met', partial: 'Partly', missed: 'Missed', not_applicable: 'Didn\'t come up' };
