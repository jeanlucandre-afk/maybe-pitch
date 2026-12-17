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
    const own = readLog().filter(e => e.type === 'call.disposition' && (e.prospect || 'jonas') === p).pop();
    return own || null;
  }

  function accept(d, fromLog) {
    if (!d || !HOUR_ORDER.includes(d.prospect) || !Array.isArray(d.turns)) return;
    const prev = state.calls[d.prospect];
    if (prev && prev.detail.startedAt === d.startedAt && prev.detail.turns.length === d.turns.length) return;
    const turns = d.turns.filter(t => t && typeof t.text === 'string' && t.text.trim()).map((t, i) => ({ id: String(t.id || 't' + (i + 1)), speaker: t.speaker === 'candidate' ? 'candidate' : 'prospect', text: String(t.text).slice(0, 2900), atMs: Math.max(0, Math.round(+t.atMs || 0)) }));
    state.calls[d.prospect] = {
      detail: { prospect: d.prospect, mode: d.mode || 'live', startedAt: d.startedAt || Date.now(), durationMs: +d.durationMs || 0, endedBy: d.endedBy || '', turns, whispers: d.whispers || [], notes: String(d.notes || ''), disposition: d.disposition || null },
      afterFeedback: d.prospect !== 'jonas' && feedbackGiven(),
      status: 'grading', grade: null, error: '', at: Date.now(),
    };
    state.market = null; /* the market reviews the whole hour: redo it when a call is added */
    save(); emit();
    if (!fromLog) track('call.grading', { prospect: d.prospect, turns: turns.length });
    grade(d.prospect);
  }

  async function grade(p) {
    const c = state.calls[p]; if (!c || pending[p]) return;
    const d = c.detail, logged = loggedFor(p);
    const notes = (logged && logged.notes) || d.notes || '';
    const disposition = d.disposition || (logged ? { outcome: logged.outcome, next: logged.next, date: logged.date, time: logged.time, who: logged.who, stage: logged.stage } : null);
    pending[p] = true; c.status = 'grading'; c.error = ''; save(); emit();
    try {
      const r = await fetch('/api/grade-call', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prospect: p, turns: d.turns, durationMs: d.durationMs, notes, disposition, afterFeedback: c.afterFeedback }) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const g = await r.json();
      if (!g || !g.outcome) throw new Error('bad answer');
      c.grade = g; c.status = 'done'; c.gradedNotes = notes; c.gradedOutcome = disposition && disposition.outcome || '';
      track('call.graded', { prospect: p, outcome: g.outcome.label, score: g.score, flags: g.flags.map(f => f.kind), coach: g.coach.status, provenance: g.provenance.grade, secs: Math.round((g.elapsedMs || 0) / 1000) });
    } catch (e) {
      c.status = 'error'; c.error = String(e.message || e);
    }
    pending[p] = false; save(); emit();
  }

  /* called when a screen opens: a call logged later in the CRM (notes, outcome) is graded again with them */
  function refresh() {
    for (const e of readLog()) if (e.type === 'call.ended') accept(e, true);
    for (const p of HOUR_ORDER) {
      const c = state.calls[p]; if (!c) continue;
      if (c.status === 'error' && !pending[p] && Date.now() - (c.retryAt || 0) > 15000) { c.retryAt = Date.now(); grade(p); continue; }
      const logged = loggedFor(p);
      if (c.status === 'done' && logged && ((logged.notes || '') !== (c.gradedNotes || '') || (logged.outcome || '') !== (c.gradedOutcome || ''))) grade(p);
    }
  }

  document.addEventListener('call:ended', e => accept(e.detail));
  for (const e of readLog()) if (e.type === 'call.ended') accept(e, true);
  for (const p of HOUR_ORDER) { const c = state.calls[p]; if (c && c.status === 'grading' && !pending[p]) grade(p); }

  const calls = () => HOUR_ORDER.map(p => state.calls[p] && { prospect: p, ...state.calls[p] }).filter(Boolean).sort((a, b) => a.detail.startedAt - b.detail.startedAt);
  const graded = () => calls().filter(c => c.grade);

  /* Katrin's feedback across the hour (employer only): call 1 before it, calls 2 and 3 after it. Rule-based from the AI's per-call check. */
  function coach() {
    const all = graded(), first = all.find(c => c.prospect === 'jonas'), later = all.filter(c => c.afterFeedback);
    const before = first ? first.grade.coach.status : 'pending';
    const used = later.find(c => c.grade.coach.status === 'yes'), missed = later.find(c => c.grade.coach.status === 'no');
    let status = 'pending';
    if (used) status = before === 'yes' ? 'already' : 'used';
    else if (missed) status = 'not_yet';
    else if (later.length) status = 'no_pushback';
    const label = { used: 'Used the feedback', already: 'Already did it, kept doing it', not_yet: 'Not yet', no_pushback: 'No pushback to test it', pending: 'Not tested yet' }[status];
    return { status, label, before, first, later, evidence: used || missed || null };
  }

  function summary() {
    const g = graded(), out = { booked: 0, advanced: 0, not_advanced: 0 };
    g.forEach(c => out[c.grade.outcome.label]++);
    const st = g.map(c => c.grade.stats);
    const sum = k => st.reduce((a, s) => a + (s[k] || 0), 0);
    return {
      calls: calls(), graded: g, outcomes: out,
      avgScore: g.length ? Math.round(g.reduce((a, c) => a + c.grade.score, 0) / g.length) : null,
      flags: g.flatMap(c => c.grade.flags.map(f => ({ ...f, prospect: c.prospect }))),
      coach: coach(),
      talkPct: st.length ? Math.round(st.reduce((a, s) => a + s.talkPct, 0) / st.length) : null,
      longest: st.reduce((m, s, i) => s.longestMonologueSec > (m ? m.sec : -1) ? { sec: s.longestMonologueSec, prospect: g[i].prospect, atMs: s.longestMonologueAtMs } : m, null),
      questions: sum('questions'),
      wpm: st.filter(s => s.wpm).length ? Math.round(st.filter(s => s.wpm).reduce((a, s) => a + s.wpm, 0) / st.filter(s => s.wpm).length) : null,
      crmLogged: g.filter(c => c.grade.crm && c.grade.crm.logged).length,
    };
  }

  /* employer market review: synthetic AI buyers judge the hour's calls (api/market-review.js), cached per hour.
     marketStatus() is synchronous for rendering; market() starts the request if needed (never more than once per 30 s on failure). */
  let marketPending = null; const marketFail = {};
  const marketKey = () => graded().map(c => c.prospect + ':' + c.detail.startedAt + ':' + c.grade.score).join('|');
  function marketStatus() {
    const key = marketKey(); if (!key) return { status: 'none' };
    if (state.market && state.market.key === key) return { status: 'ready', data: state.market.data };
    if (marketPending && marketPending.key === key) return { status: 'pending' };
    if (marketFail[key] && Date.now() - marketFail[key] < 30000) return { status: 'failed' };
    return { status: 'idle' };
  }
  function market() {
    const st = marketStatus(); if (st.status !== 'idle') return;
    const g = graded(), key = marketKey();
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
  function simulate(kind = 'good') {
    const run = () => {
      const C = window.TRIAL_TEST_CALLS.CALLS;
      const ids = Array.isArray(kind) ? kind : HOUR_ORDER.map(p => `${p}-${kind}`);
      const step = Math.min(600000, Math.max(20000, (Date.now() - trialStart) / (ids.length + 1)));
      let t0 = Date.now() - ids.length * step;
      ids.forEach((id, i) => {
        const c = C[id]; if (!c) return;
        if (c.prospect !== 'jonas') { try { sessionStorage.setItem('maybe-trial-feedback', JSON.stringify({ id: 'ask-before-answering-pushback', text: HOUR_FEEDBACK })); } catch { } }
        const detail = { prospect: c.prospect, mode: 'scripted', startedAt: Math.round(t0 + i * step), durationMs: c.turns[c.turns.length - 1].atMs + 3000, endedBy: 'you', turns: c.turns, whispers: [], notes: c.notes, disposition: c.disposition };
        track('call.ended', detail);
        document.dispatchEvent(new CustomEvent('call:ended', { detail }));
      });
    };
    if (window.TRIAL_TEST_CALLS) return run();
    const s = document.createElement('script'); s.src = 'data/test-calls.js'; s.onload = run; document.head.appendChild(s);
  }
  function reset() { state = { calls: {}, market: null }; save(); emit(); }

  return { calls, graded, summary, coach, refresh, grade, market, marketStatus, simulate, reset, get state() { return state; } };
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
