/* MAYBE trial · student results after the hour. Shares globals from js/core.js and js/hour.js.
   Audience: the candidate. Coaching for growth, their own recordings and evidence, skill shapes with provenance.
   Never here: cohort rank, would-hire, the manager's verdict note, red flags, the hidden activity log.
   Live hour (chat B): when MAYBE_HOUR has calls from this session, every tab shows those calls, their grades and
   their moments. With no live call it shows the sample hour (data/results.js) and says so. */
IC.rdl = 'M12 3v12M7 10l5 5 5-5M4 21h16';
IC.rlock = 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4';
IC.reye = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6';
IC.ex = IC.ex || 'M6 6l12 12M18 6L6 18';
/* tab ids stay the same (code and tests use them); only the words on the tabs are plainer */
const R_TABS = { Feedback: 'Feedback', Scorecard: 'Step by step', Analytics: 'Talk numbers', Objections: 'Pushback', Skills: 'Skills' };

const rClip = C => C.recMs ? C.recMs / 1000 : rSecs(C.lines.length ? C.lines[C.lines.length - 1][0] : '0:00') + 8;

/* ---------- the recording of a live call (chat A: call:ended.recording + TRIAL_AUDIO.url) ----------
   One <audio> for the page, outside the DOM, so a repaint never stops it. No recording, no player: only the transcript. */
const resA = { key: '', url: null, el: null };
function resAudio() {
  if (resA.el) return resA.el;
  const a = resA.el = new Audio(); a.preload = 'auto';
  a.addEventListener('timeupdate', () => {
    if (!location.hash.startsWith('#results') || !resR().calls[res.call] || !resR().calls[res.call].recMs) return;
    const C = resR().calls[res.call]; res.t = Math.min(rClip(C), a.currentTime);
    const idx = C.lines.reduce((k, l, i) => rSecs(l[0]) <= res.t ? i : k, -1);
    if (idx !== res.hi) { res.hi = idx; resPaint(true); } else resPaint(false);
  });
  a.addEventListener('play', () => { res.playing = true; resPaint(true); });
  a.addEventListener('pause', () => { res.playing = false; resPaint(true); });
  return a;
}
/* the call shown has a recording: load its URL once, then repaint with the player */
function resWantAudio(C) {
  const r = C && C.live && C.live.detail.recording;
  if (!r) return 'none';
  if (resA.key === r.id) return resA.url === 'loading' ? 'loading' : resA.url ? 'ready' : 'none';
  resA.key = r.id; resA.url = 'loading';
  if (resA.el) { resA.el.pause(); resA.el.removeAttribute('src'); }
  MAYBE_HOUR.audioUrl(C.live).then(url => {
    if (resA.key !== r.id) return;
    resA.url = url || null;
    if (url) { resAudio().src = url; }
    if (location.hash.startsWith('#results')) resRepaint();
  });
  return 'loading';
}
const resUsesAudio = C => !!(C && C.recMs && resA.url && resA.url !== 'loading' && C.live && resA.key === C.live.detail.recording.id);
const res = { call: 'Call 1 · Jonas', tab: 'Feedback', t: 0, playing: false, hi: -1 };
const rSecs = s => { const [m, x] = String(s).split(':').map(Number); return m * 60 + x; };
const rMmss = n => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;

/* ---------- live hour → the shapes results.js already paints (paquete 3, 2.1: the adapter) ---------- */
function resOneOnOne() { try { return JSON.parse(sessionStorage.getItem('maybe-hour-1on1') || '[]'); } catch { return []; } }
const R_ORDER = ['discovery', 'next_step', 'objections', 'value', 'opener']; /* sections by their points */
const R_LABEL = { opener: 'Opener', discovery: 'Discovery', value: 'Value', objections: 'Objections', next_step: 'Next step' };
function resLive() {
  if (!window.MAYBE_HOUR) return null;
  const all = MAYBE_HOUR.calls(); if (!all.length) return null;
  /* no review reachable at all (no network, no API): the sample hour, with a note, instead of empty panels */
  if (all.every(c => c.status === 'error' && !c.grade)) return null;
  const S = MAYBE_HOUR.summary(), calls = {}, keyOf = {};
  all.forEach((c, i) => {
    const key = `Call ${i + 1} · ${hFirst(c.prospect)}`, g = c.grade, marks = {};
    keyOf[c.prospect] = key;
    /* each line the checks quote gets a mark: a miss wins over a good on the same line */
    if (g) g.checks.forEach(ch => {
      if (!ch.turnId || ch.status === 'not_applicable') return;
      const mark = ch.status === 'met' ? 'good' : 'miss';
      if (!marks[ch.turnId] || mark === 'miss') marks[ch.turnId] = [mark, ch.label];
    });
    const last = c.detail.turns[c.detail.turns.length - 1];
    calls[key] = {
      buyer: c.prospect, live: c, grade: g, recMs: c.detail.recording && c.detail.recording.durationMs ? c.detail.recording.durationMs : 0,
      len: hMs(Math.max(c.detail.durationMs || 0, last ? last.atMs + 4000 : 0)),
      at: hMs(Math.max(0, c.detail.startedAt - trialStart)),
      lines: c.detail.turns.map(t => [hMs(t.atMs), t.speaker === 'candidate' ? 'You' : hFirst(c.prospect), t.text, ...(marks[t.id] || [])]),
    };
  });
  const oo = resOneOnOne();
  if (oo.length) calls['1:1 · Katrin'] = { buyer: 'katrin', coaching: true, len: hMs(oo[oo.length - 1].atMs + 5000), at: '', lines: oo.map(l => [hMs(l.atMs), l.who === 'katrin' ? 'Katrin' : 'You', l.text]) };
  /* what went well / what to improve: a fixed rule, not the AI. One per section, by the section's points, 3 at most in the hour. */
  const G = S.graded;
  const across = (k, fmt) => {
    const out = [];
    for (const sec of R_ORDER) {
      for (const c of G) { const x = (c.grade[k] || []).find(y => y.section === sec && y.quote); if (x) { out.push(fmt(x, c)); break; } }
      if (out.length === 3) break;
    }
    return out;
  };
  const well = across('wentWell', (x, c) => [`${x.text}`, keyOf[c.prospect], hMs(x.atMs), true]);
  const improve = across('toImprove', (x, c) => [x.text, keyOf[c.prospect], hMs(x.atMs), true]);
  /* one thing to practise: the tip of the missed check that weighs most (its section's points / checks in it) */
  const failed = G.flatMap(c => c.grade.sections.flatMap(s => s.checks.filter(ch => ch.status === 'missed').map(ch => ({ ch, w: s.points / s.checks.length }))));
  const partly = G.flatMap(c => c.grade.sections.flatMap(s => s.checks.filter(ch => ch.status === 'partial').map(ch => ({ ch, w: s.points / s.checks.length }))));
  const top = (failed.length ? failed : partly).sort((a, b) => b.w - a.w)[0];
  const mark = st => st === 'met' ? '✓' : st === 'not_applicable' || st == null ? '–' : '✗';
  const o = S.outcomes;
  return {
    live: true, S, keyOf, calls, well, improve,
    practise: top ? top.ch.tip : 'Keep doing what you did: ask first, then end with a day and a time.',
    practiseFrom: top ? top.ch.label : '',
    outcome: G.length ? [o.booked && `${o.booked} booked`, o.advanced && `${o.advanced} advanced`, o.not_advanced && `${o.not_advanced} not advanced`].filter(Boolean).join(' · ') : 'Still reviewing',
    /* the curve of the hour (paquete 3, 2.4): before and after Katrin's tip */
    progress: [
      ['Questions before your first pitch', G.map(c => c.grade.stats.questionsBeforePitch)],
      ['Seconds to your first question', G.map(c => c.grade.stats.firstQuestionSec == null ? '—' : c.grade.stats.firstQuestionSec)],
      ['Asked before answering pushback', G.map(c => mark(c.grade.coach.status))],
    ],
    progressCalls: G.map(c => keyOf[c.prospect].split(' · ')[0]),
    objections: G.flatMap(c => c.grade.objections.map(x => [`"${x.objection}"`, x.response, x.handled === 'handled' ? 'Handled' : x.handled === 'partly' ? 'Partly' : 'Missed', keyOf[c.prospect], hMs(x.atMs)])),
  };
}
const resR = () => resLive() || T.results;

function resMoment(call, t, label) {
  return `<button class="r-moment" data-rjump="${esc(call)}|${t}" title="Play this moment">${ic('play', 10)}<span>${esc(call.split(' · ')[0])} · ${t}</span>${label ? ` ${esc(label)}` : ''}</button>`;
}

function resPlayer(C) {
  const len = rClip(C), p = people()[C.buyer] || {};
  /* waveform: deterministic bars; markers at each tagged line */
  const bars = Array.from({ length: 64 }, (_, i) => 22 + ((i * 53 + (i % 7) * 31) % 70));
  const marks = C.lines.map(([t, , , m], i) => m ? `<button class="r-mark ${m}" style="left:${Math.min(99, rSecs(t) / len * 100)}%" data-rline="${i}" aria-label="Moment at ${t}"></button>` : '').join('');
  const who = C.coaching ? 'Your manager · AI' : 'Potential buyer · AI';
  return `<div class="panel r-player">
    <div class="row" style="flex-wrap:wrap;gap:6px">
      <span class="r-who">${av('you', 22)}<span><b>You</b><span class="mut"> · Rep</span></span></span>
      <span class="r-who">${av(C.buyer, 22)}<span><b>${esc(p.name || '')}</b><span class="mut"> · ${C.coaching ? 'Sales lead' : esc((p.role || '') + ', ' + (p.co || ''))}</span></span></span>
      <span class="pv ai" style="margin-left:auto">${who}</span>
    </div>
    <div class="row" style="gap:12px;margin-top:12px">
      <button class="btn r-play" data-rplay aria-label="${res.playing ? 'Pause' : 'Play'}">${ic(res.playing ? 'pause' : 'play', 14)}</button>
      <div class="r-wave" data-rseek>
        <div class="r-bars">${bars.map((h, i) => `<i style="height:${h}%" class="${i / bars.length * len <= res.t ? 'on' : ''}"></i>`).join('')}</div>
        ${marks}
        <span class="r-head" style="left:${res.t / len * 100}%"></span>
      </div>
      <span class="mono r-time">${rMmss(res.t)} / ${rMmss(rClip(C))}</span>
    </div>
    <div class="row dim" style="font-size:11.5px;gap:12px;margin-top:8px;flex-wrap:wrap"><span class="row" style="gap:5px"><i class="r-key good"></i>Strong moment</span><span class="row" style="gap:5px"><i class="r-key miss"></i>To work on</span><span style="margin-left:auto">${C.live ? `Your recording · kept only in this browser${C.at ? ` · ${C.at} into your hour` : ''}` : C.coaching && C.at === '' ? 'Your 1:1, as typed' : `Key moments of a ${C.len} call · ${C.at} into your hour`}</span></div>
  </div>`;
}

/* live call: the real player when there is a recording, a short wait while it loads, nothing without one */
function resLivePlayer(C) {
  const st = resWantAudio(C);
  if (st === 'ready') return resPlayer(C);
  if (st === 'loading') return `<div class="panel r-player r-loading"><span class="db-dots"><i></i><i></i><i></i></span> Loading your recording…</div>`;
  return '';
}
function resRepaint() {
  if (!location.hash.startsWith('#results')) return;
  const keep = { t: res.t, hi: res.hi }, sc = $('#r-tx') ? $('#r-tx').scrollTop : 0;
  render(); res.t = keep.t; res.hi = keep.hi; resPaint(true);
  const box = $('#r-tx'); if (box) box.scrollTop = sc;
}

function resTranscript(C) {
  return `<div class="panel r-tx" id="r-tx">
    <div class="row label" style="padding:12px 16px 6px">Transcript<span class="mono dim" style="margin-left:auto;font-weight:400">${C.lines.length} turns</span></div>
    ${C.lines.map(([t, w, x, m, tag], i) => `<button class="r-line ${i === res.hi ? 'hi' : ''} ${rSecs(t) <= res.t && res.t > 0 ? 'past' : ''}" data-rline="${i}">
      <span class="mono dim r-ts">${t}</span>
      <span class="r-body ${m || ''}"><span class="r-sp ${w === 'You' ? 'me' : ''}">${w === 'You' ? 'You' : esc(w)} ${w !== 'You' ? AI : ''}</span><span class="r-x">${esc(x)}</span>${tag ? `<span class="r-tag ${m}">${m === 'good' ? ic('check', 11) : ic('flag', 11)} ${esc(tag)}</span>` : ''}</span>
    </button>`).join('')}
  </div>`;
}

/* review status of the live calls: being reviewed, or not reachable (then the transcript is still there) */
function resStatus(R) {
  if (!R.live) return '';
  const busy = R.S.calls.filter(c => c.status === 'grading'), err = R.S.calls.filter(c => c.status === 'error');
  return `${busy.map(c => `<div class="r-span r-state in"><span class="db-dots"><i></i><i></i><i></i></span>Reviewing your call with ${esc(hFirst(c.prospect))}. It takes a few seconds.</div>`).join('')}
    ${err.map(c => `<div class="r-span r-state err in">${ic('flag', 13)}<span>The review of your call with ${esc(hFirst(c.prospect))} couldn't load right now. Your transcript is on the left.</span><button class="chip" data-rretry="${c.prospect}">Try again</button></div>`).join('')}`;
}

/* ---------- live tabs ---------- */
function resLiveScore(R) {
  const C = R.calls[res.call];
  if (!C || C.coaching) return `<div class="r-pad mut" style="font-size:14px">1:1s with Katrin aren't scored. They're coaching: what she told you is in Feedback, and the conversation is on the left.</div>`;
  const g = C.grade;
  if (!g) return `<div class="r-pad">${resStatus(R)}</div>`;
  if (g.tooShort) return `<div class="r-pad mut" style="font-size:14px">This call was too short to review: there's nothing to score yet.</div>`;
  const ai = g.provenance.grade === 'AI review';
  /* the student sees the stages and every check with its proof; no total number (paquete 3, 2.5) */
  return `<div class="r-pad"><div class="row" style="margin-bottom:4px;flex-wrap:wrap;gap:8px"><b>How this call went, step by step</b><span style="margin-left:auto">${ai ? '<span class="pv ai">AI review · every line quotes your own words</span>' : '<span class="pv rule">Rule-based estimate</span>'}</span></div>
    <div class="dim" style="font-size:12px;margin-bottom:12px">${esc(res.call)} · the same checks for every call and every student. Click a moment to see it in the transcript.</div>
    ${g.sections.map((s, i) => `<div class="r-stage in" style="animation-delay:${i * 60}ms"><div class="row"><b style="font-size:14px">${esc(s.label)}</b><span class="mono" style="margin-left:auto">${s.applicable ? `${s.met}/${s.applicable}` : '<span class="dim">didn\'t come up</span>'}</span></div>
      <div class="r-meter"><i style="width:${s.share == null ? 0 : s.share * 100}%"></i></div>
      ${s.checks.map(c => `<div class="r-crit2 ${c.status}">${c.status === 'met' ? ic('check', 13) : c.status === 'not_applicable' ? '<span class="r-na">n/a</span>' : c.status === 'partial' ? '<span class="r-half">½</span>' : '<span class="r-x0">–</span>'}<div><div>${esc(c.label)}${c.status === 'partial' ? ' <span class="dim">· partly</span>' : ''}</div>${c.status === 'not_applicable' ? '<div class="r-tip">Didn\'t come up in this call</div>' : c.quote ? `<div class="r-q">Why: "${esc(c.quote)}" ${c.atMs != null ? resMoment(res.call, hMs(c.atMs)) : ''}</div>` : ''}${c.status !== 'met' && c.status !== 'not_applicable' && c.tip ? `<div class="r-tip">${esc(c.tip)}</div>` : ''}</div></div>`).join('')}
      ${s.suggestion && s.checks.some(c => c.status === 'missed' || c.status === 'partial') ? `<div class="r-sugg">${ic('flag', 11)} ${esc(s.suggestion)}</div>` : ''}</div>`).join('')}
    <div class="dim" style="font-size:12px;margin-top:10px">${ai ? 'An AI reads the call against these checks, then code checks every quote against the transcript: a check without your exact words doesn\'t count.' : 'Checked by simple rules because the AI review wasn\'t available. Less precise; a person at Plotline sees the same evidence.'} Whether a meeting was booked is kept apart.</div></div>`;
}

/* call stats: ranges only where there is a source (paquete 3, 2.2). [label, show, value, min, max, good low, good high, note, range, source] */
const R_TILES = [
  ['Talk share', s => `${s.talkPct}%`, s => s.talkPct, 0, 100, 40, 60, 'Your share of the talking time', '40–60%', 'Gong Labs 2025'],
  ['Longest monologue', s => rMmss(s.longestMonologueSec), s => s.longestMonologueSec, 0, 120, 0, 45, 'Talking without the buyer', 'under 0:45', 'MAYBE: buyers cut in at ~40 s'],
  ['Questions before your first pitch', s => `${s.questionsBeforePitch}`, s => s.questionsBeforePitch, 0, 6, 2, 6, 'Before you first described Plotline', '2 or more', 'MAYBE coaching rule'],
  ['Time to first question', s => s.firstQuestionSec == null ? '—' : rMmss(s.firstQuestionSec), s => s.firstQuestionSec, 0, 60, 0, 20, 'From the start of the call', 'under 0:20', 'MAYBE coaching rule'],
  ['Talk speed', s => s.wpm ? `${s.wpm} wpm` : '—', () => null, 0, 0, null, null, 'Words per minute', '', 'No public benchmark'],
  ['Questions asked', s => `${s.questions}`, () => null, 0, 0, null, null, 'All your questions in the call', '', 'More is not better (Gong)'],
  ['Filler words', s => `${s.fillersPerMin} / min`, () => null, 0, 0, null, null, '"um", "uh", "you know", "basically"', '', 'No public benchmark'],
];
function resLiveAnalytics(R) {
  const C = R.calls[res.call], g = C && C.grade;
  const approx = R.S.approx;
  const head = `<div class="row" style="flex-wrap:wrap">${PV.rule}<span class="mut" style="font-size:13px">Measured from the call by rules, not AI.${approx ? ' Approximate to the second.' : ''} Never part of a score.</span></div>`;
  const per = R.S.graded.map(c => [R.keyOf[c.prospect].split(' · ')[0] + ' · ' + hFirst(c.prospect), c.grade.stats.talkPct]);
  const bars = per.length ? `<div class="panel" style="padding:14px 16px"><b style="font-size:14px">Your talk share per call</b>${per.map(([c, v]) => `<div class="row" style="margin-top:10px;font-size:13.5px"><span style="width:108px">${esc(c)}</span><div class="r-bar r-band"><s></s><div class="in" style="width:${v}%;${v > 65 ? 'background:var(--bad)' : ''}"></div></div><span class="mono" style="width:40px;text-align:right">${v}%</span></div>`).join('')}<div class="dim" style="font-size:12px;margin-top:8px">Shaded band: 40–60%, from Gong Labs 2025. Red above 65%.</div></div>` : '';
  /* no filler words in any call: the transcriber probably drops them, so the tile hides */
  const anyFillers = R.S.graded.some(c => c.grade.stats.fillers > 0);
  const tiles = R_TILES.filter(t => t[0] !== 'Filler words' || anyFillers);
  if (!g || g.tooShort) return `<div class="r-pad" style="display:flex;flex-direction:column;gap:16px">${head}<div class="mut" style="font-size:13.5px">${C && C.coaching ? 'Pick a call to see its numbers.' : g ? 'Too short to measure.' : 'The numbers appear when the call is reviewed.'}</div>${bars}</div>`;
  const s = g.stats;
  return `<div class="r-pad" style="display:flex;flex-direction:column;gap:16px">${head}<div class="mut" style="font-size:13px;margin-top:-8px">${esc(res.call)}${approx ? ' · approx.' : ''}</div>
    <div class="r-tiles">${tiles.map(([a, show, num, lo, hi, gl, gh, note, range, src], i) => { const v = num(s); const banded = v != null && gl != null; const pct = x => Math.max(0, Math.min(100, (x - lo) / (hi - lo) * 100)); const ok = banded && v >= gl && v <= gh; return `<div class="panel r-tile in" style="animation-delay:${i * 50}ms"><div class="row"><span class="mut" style="font-size:13px">${a}</span>${banded ? `<span class="r-ok ${ok ? 'ok' : 'out'}">${ok ? 'In range' : 'Outside range'}</span>` : ''}</div><div class="mono r-big">${show(s)}</div>${banded ? `<div class="r-range"><span style="left:${pct(gl)}%;width:${pct(gh) - pct(gl)}%"></span><i style="left:${pct(v)}%"></i></div>` : '<div class="r-range r-none"></div>'}<div class="dim" style="font-size:11.5px;margin-top:6px">${note}${range ? ` · good ${range}` : ' · value only'} · ${src}</div></div>`; }).join('')}</div>
    ${bars}</div>`;
}

function resLiveSkills(R) {
  /* only what the calls measured: each axis is the share of the stage's checks across the reviewed calls */
  const G = R.S.graded.filter(c => !c.grade.tooShort); if (!G.length) return `<div class="r-pad">${resStatus(R)}</div>`;
  const stage = id => { let v = 0, a = 0; G.forEach(c => { const x = c.grade.sections.find(y => y.id === id); if (x && x.share != null) { v += x.share * x.applicable; a += x.applicable; } }); return a ? Math.round(v / a * 100) : 0; };
  const notes = (() => { let cap = 0, of = 0; G.forEach(c => { cap += c.grade.notes.captured; of += c.grade.notes.of; }); return of ? Math.round(cap / of * 100) : 0; })();
  const axes = ['Opener', 'Discovery', 'Value', 'Objections', 'Next step', 'Call notes'];
  const vals = [stage('opener'), stage('discovery'), stage('value'), stage('objections'), stage('next_step'), notes];
  return `<div class="r-pad"><div style="text-align:center"><div class="mut" style="font-size:12.5px">Sales craft · ${G.length} call${G.length > 1 ? 's' : ''} · <span class="mono acc">${avg(vals)}</span></div><div style="display:flex;justify-content:center">${hex(vals, axes, { size: 250, font: 10.5 })}</div></div>
    <div class="r-grid2">${axes.map((k, i) => `<div class="r-skill"><div class="row" style="font-size:14px">${k}<span class="mono acc" style="margin-left:auto">${vals[i]}</span></div><div class="r-meter"><i style="width:${vals[i]}%"></i></div><div class="row mut" style="font-size:12.5px;align-items:flex-start">${i < 5 ? 'Share of this stage\'s checks you met, across your calls' : 'Facts from the call that made it into your own notes'}<span style="margin-left:auto">${PV.ai}</span></div></div>`).join('')}</div>
    <div class="dim" style="font-size:12px;margin-top:10px">One hour, ${G.length} call${G.length > 1 ? 's' : ''}: a first shape, not a verdict on you. How you work (listening, composure, ownership) needs a person's look and isn't scored here.</div></div>`;
}

function resPanel() {
  const R = resR(), C = R.calls[res.call];
  const lv = R.live;
  const fbPv = lv && R.S.graded.some(c => c.grade.provenance.grade !== 'AI review') ? PV.rule : PV.ai;
  if (res.tab === 'Feedback') return `<div class="r-pad r-grid2">
    ${resStatus(R)}
    ${[['What went well', R.well, 'good'], ['What to improve', R.improve, 'miss']].map(([t, l, k]) => `<div><h3 class="h3 r-fbh ${k}">${t}</h3>${l.length ? l.map(([x, call, at, moment = true], i) => `<div class="r-fb ${k} in" style="animation-delay:${i * 70}ms"><div>${esc(x)}</div>${moment ? resMoment(call, at) : ''}</div>`).join('') : `<div class="mut" style="font-size:13.5px;padding:8px 0">${lv && R.S.graded.length ? 'Nothing to list here for these calls.' : 'Appears when a call is reviewed.'}</div>`}</div>`).join('')}
    <div class="r-span"><div class="row" style="margin-bottom:10px;flex-wrap:wrap;gap:4px 10px"><h3 class="h3">Across your ${lv ? (R.S.graded.length === 1 ? 'call' : R.S.graded.length + ' calls') : 'three calls'}</h3><span class="mut" style="font-size:13px">your own numbers, call by call${lv ? '. Katrin\'s tip came after call 1' : ''}</span></div>
      <div class="r-prog">${R.progress.map(([l, v]) => `<div class="panel"><div class="mut" style="font-size:13px">${l}</div><div class="row r-progv">${v.length ? v.map((x, i) => `<span class="${i === v.length - 1 && v.length > 1 ? 'acc' : ''}">${x === '✓' ? ic('check', 18) : x === '✗' ? ic('ex', 18) : x}</span>${i < v.length - 1 ? `<span class="dim r-arrow">${ic('right', 14)}</span>` : ''}`).join('') : '<span class="dim">—</span>'}</div><div class="row dim" style="font-size:12px;gap:14px;margin-top:2px">${(lv ? R.progressCalls : ['Call 1', 'Call 2', 'Call 3']).map(c => `<span>${c}</span>`).join('')}</div></div>`).join('')}</div></div>
    <p class="r-span r-source">${fbPv} What went well and what to improve, each tied to a moment you can replay. ${PV.rule} The numbers across your calls and the meeting outcome, counted from the calls. The outcome never changes your feedback.</p>
  </div>`;
  if (res.tab === 'Scorecard') {
    if (lv) return resLiveScore(R);
    const S = R.scorecard[res.call];
    if (!S) return `<div class="r-pad mut" style="font-size:14px">1:1s with Katrin aren't scored. They're coaching: what she told you is in Feedback, and the recording is on the left.</div>`;
    const got = S.reduce((a, s) => a + s[1], 0), max = S.reduce((a, s) => a + s[2], 0);
    return `<div class="r-pad"><div class="row" style="margin-bottom:12px;flex-wrap:wrap"><b>${esc(res.call)} by stage</b><span class="mono acc" style="font-size:18px;margin-left:auto">${got}<span class="dim">/${max}</span></span></div>
      ${S.map(([st, p, m, pv, crit], i) => `<div class="r-stage in" style="animation-delay:${i * 60}ms"><div class="row"><b style="font-size:14px">${st}</b>${PV[pv]}<span class="mono" style="margin-left:auto">${p}/${m}</span></div><div class="r-meter"><i style="width:${p / m * 100}%"></i></div>${crit.map(([c, ok]) => `<div class="row r-crit ${ok ? 'ok' : 'no'}">${ok ? ic('check', 13) : '<span class="r-x0">–</span>'}${esc(c)}</div>`).join('')}</div>`).join('')}
      <div class="dim" style="font-size:12px;margin-top:10px">Rule-based stages are checked against the recording and the CRM. AI review stages are read by an AI against the same criteria, and a person at Plotline can see both.</div></div>`;
  }
  if (res.tab === 'Analytics') {
    if (lv) return resLiveAnalytics(R);
    return `<div class="r-pad" style="display:flex;flex-direction:column;gap:16px"><div class="row" style="flex-wrap:wrap">${PV.rule}<span class="mut" style="font-size:13px">Measured from the audio. Not part of any skill score.</span></div>
    <div class="r-tiles">${R.analytics.map(([a, b, v, lo, hi, gl, gh, note], i) => { const pct = x => Math.max(0, Math.min(100, (x - lo) / (hi - lo) * 100)); const ok = v >= gl && v <= gh; return `<div class="panel r-tile in" style="animation-delay:${i * 50}ms"><div class="row"><span class="mut" style="font-size:13px">${a}</span><span class="r-ok ${ok ? 'ok' : 'out'}">${ok ? 'In range' : 'Outside range'}</span></div><div class="mono r-big">${b}</div><div class="r-range"><span style="left:${pct(gl)}%;width:${pct(gh) - pct(gl)}%"></span><i style="left:${pct(v)}%"></i></div><div class="dim" style="font-size:11.5px;margin-top:6px">${note} · good ${a === 'Longest monologue' ? 'under 0:45' : a === 'Time to first question' ? 'under 0:20' : a === 'Talk / listen' ? '40–60%' : a === 'Filler words' ? 'under 2 / min' : a === 'Talk speed' ? '130–160 wpm' : '10+'}</div></div>`; }).join('')}</div>
    <div class="panel" style="padding:14px 16px"><b style="font-size:14px">Your talk share per call</b>${R.talkByCall.map(([c, v]) => `<div class="row" style="margin-top:10px;font-size:13.5px"><span style="width:52px">${c}</span><div class="r-bar"><div class="in" style="width:${v}%;${v > 50 ? 'background:var(--bad)' : ''}"></div><i></i></div><span class="mono" style="width:40px;text-align:right">${v}%</span></div>`).join('')}<div class="dim" style="font-size:12px;margin-top:8px">Line at 45%: a good share for discovery calls</div></div></div>`;
  }
  if (res.tab === 'Objections') return `<div class="r-pad"><div class="row" style="margin-bottom:8px"><b>What the buyers pushed back on</b><span style="margin-left:auto">${fbPv}</span></div>${R.objections.length ? `<div style="overflow-x:auto"><table class="tbl r-obj"><thead><tr><th>Objection</th><th>What you did</th><th>Result</th><th>Moment</th></tr></thead><tbody>${R.objections.map(([o, r, s, call, at]) => `<tr><td>${esc(o)}</td><td class="mut">${esc(r)}</td><td><span class="r-res ${s === 'Handled' ? 'ok' : s === 'Partly' ? 'pt' : 'no'}">${s}</span></td><td>${resMoment(call, at)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="mut" style="font-size:13.5px">${lv && R.S.graded.length ? 'No clear pushback in your reviewed calls.' : 'Appears when a call is reviewed.'}</div>`}</div>`;
  if (res.tab === 'Skills') {
    if (lv) return resLiveSkills(R);
    return `<div class="r-pad"><div class="row" style="justify-content:space-around;flex-wrap:wrap;margin-bottom:8px">${[['Sales craft', T.hard, R.hard], ['How you work', T.soft, R.soft]].map(([t, a, v]) => `<div style="text-align:center"><div class="mut" style="font-size:12.5px">${t} · <span class="mono acc">${avg(v)}</span></div>${hex(v, a, { size: 230, font: 10.5 })}</div>`).join('')}</div>
    <div class="r-grid2">${[['Sales craft', T.hard, R.hard], ['How you work', T.soft, R.soft]].map(([t, a, v]) => `<div><b>${t}</b>${a.map((k, i) => `<div class="r-skill"><div class="row" style="font-size:14px">${k}<span class="mono acc" style="margin-left:auto">${v[i]}</span></div><div class="r-meter"><i style="width:${v[i]}%"></i></div><div class="row mut" style="font-size:12.5px;align-items:flex-start">${T.skillInfo[k][0]}<span style="margin-left:auto">${PV[T.skillInfo[k][1]]}</span></div></div>`).join('')}</div>`).join('')}</div>
    <div class="dim" style="font-size:12px;margin-top:10px">One hour, three calls: a first shape, not a verdict on you. Try another trial and it gets sharper.</div></div>`;
  }
  return '';
}


/* v2 (17-dic, chat D): a report read top to bottom (what went well, one thing to practise, what to improve, the curve),
   with the calls, the recording and the transcript in a panel that stays beside it, and the deeper tabs underneath. */
function resReport(R) {
  const lv = R.live, n = lv ? R.S.graded.length : 3;
  const booked = lv ? R.S.outcomes.booked : (String(R.outcome).match(/(\d+)\s*(booked|demo)/) || [])[1];
  const item = k => ([x, call, at, moment = true], i) => `<li class="r-item ${k}"><span class="r-item-ic">${ic(k === 'good' ? 'check' : 'flag', 14)}</span><div><div>${esc(x)}</div>${moment ? resMoment(call, at) : ''}</div></li>`;
  const empty = `<p class="mut r-empty">${lv && R.S.graded.length ? 'Nothing to list here for these calls.' : 'Appears when a call is reviewed.'}</p>`;
  const fbPv = lv && R.S.graded.some(c => c.grade.provenance.grade !== 'AI review') ? PV.rule : PV.ai;
  return `<article class="r-report in">
    ${resStatus(R) ? `<div class="r-statusbox">${resStatus(R)}</div>` : ''}
    <section class="r-sec"><h2 class="h2 r-sech good">What you did well</h2>${R.well.length ? `<ul class="r-items">${R.well.map(item('good')).join('')}</ul>` : empty}</section>
    <section class="r-practise2"><div class="r-practise2-k">${ic('flag', 16)} One thing to practise next time</div><p>${esc(R.practise)}</p><div class="r-practise2-src">${lv ? `From your scorecards${R.practiseFrom ? `: "${esc(R.practiseFrom)}" is the step that weighs most` : ''}` : 'Katrin\'s one piece of feedback from your 1:1'}</div></section>
    <section class="r-sec"><h2 class="h2 r-sech warn">What to improve</h2>${R.improve.length ? `<ul class="r-items">${R.improve.map(item('miss')).join('')}</ul>` : empty}</section>
    <section class="r-sec"><h2 class="h2">Across your ${n === 1 ? 'call' : n + ' calls'}</h2><p class="mut r-secsub">Your own numbers, call by call${lv ? '. Katrin\'s tip came after call 1.' : '.'}</p>
      <div class="r-prog">${R.progress.map(([l, v]) => `<div class="r-progc"><div class="mut" style="font-size:13.5px">${l}</div><div class="row r-progv">${v.length ? v.map((x, i) => `<span class="${i === v.length - 1 && v.length > 1 ? 'acc' : ''}">${x === '✓' ? ic('check', 18) : x === '✗' ? ic('ex', 18) : x}</span>${i < v.length - 1 ? `<span class="dim r-arrow">${ic('right', 14)}</span>` : ''}`).join('') : '<span class="dim">—</span>'}</div><div class="row dim" style="font-size:12px;gap:14px;margin-top:2px">${(lv ? R.progressCalls : ['Call 1', 'Call 2', 'Call 3']).map(c => `<span>${c}</span>`).join('')}</div></div>`).join('')}</div></section>
    <section class="r-sec r-meet"><div><h2 class="h3">The meetings</h2><p class="mut r-secsub">Kept apart from your feedback: booking a meeting never changes it.</p></div><span class="tag ${booked ? 'good' : ''} r-meettag">${esc(R.outcome)}</span></section>
    <p class="r-source">${fbPv} what went well and what to improve, each tied to a moment you can replay · ${PV.rule} the numbers and the meetings, counted from the calls</p>
  </article>`;
}

/* v3 (17-dic, chat D): a call-review page, laid out like the call reviews sales teams know (Hyperbound and others):
   the hour in three cards first, then one call at a time: pick the call, its steps at a glance, the recording across the
   page, the transcript on the left and the tabs (feedback, steps, numbers, pushback, skills) on the right. MAYBE's own
   rules stay: no total score for the student, a source on every section, the meetings kept apart. */
function resStages(R, C) {
  if (!C) return '';
  if (C.coaching) return `<div class="r3-stages"><span class="mut">1:1s with Katrin aren't scored. They're coaching.</span></div>`;
  let st = [], pv = '';
  if (R.live) { const g = C.grade; if (!g) return `<div class="r3-stages"><span class="mut">Reviewing this call…</span></div>`; if (g.tooShort) return `<div class="r3-stages"><span class="mut">Too short to review.</span></div>`; st = g.sections.map(x => [x.label, x.applicable ? `${x.met}/${x.applicable}` : '–', x.share]); pv = g.provenance.grade === 'AI review' ? PV.ai : PV.rule; }
  else { const S = R.scorecard[res.call]; if (!S) return ''; st = S.map(([l, p, m]) => [l, `${p}/${m}`, p / m]); pv = PV.ai; }
  return `<div class="r3-stages"><span class="r3-stages-l">Steps of this call</span>${st.map(([l, v, sh]) => `<button class="r3-stage ${sh == null ? '' : sh >= .75 ? 'good' : sh >= .45 ? 'warn' : 'bad'}" data-rtab="Scorecard" title="Open the steps">${esc(l)} <b>${v}</b></button>`).join('')}<span class="r3-stages-pv">${pv}</span></div>`;
}
function resultsScreen() {
  const R = resR();
  if (!R.calls[res.call]) res.call = Object.keys(R.calls)[0];
  const C = R.calls[res.call];
  const lv = R.live, nCalls = lv ? R.S.calls.length : 3;
  const mins = lv ? Math.max(1, Math.round((Date.now() - trialStart) / 60000)) : 58;
  const day = new Date().toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
  const booked = lv ? R.S.outcomes.booked : (String(R.outcome).match(/(\d+)\s*(booked|demo)/) || [])[1];
  const best = R.well[0];
  return `<div class="screen r3"><div class="r3-wrap r-split">
   <div class="row r-top r3-head">
    <div><div class="mut row r-crumb">${logo('currentColor', 12)} My trials › Plotline · SDR</div><h1 class="h1">Your hour at Plotline</h1>
     <div class="r-meta">${nCalls} call${nCalls === 1 ? '' : 's'} · ${lv ? (R.calls['1:1 · Katrin'] ? 'one 1:1 with Katrin' : 'no 1:1 yet') : 'two 1:1s with Katrin'} · ${lv ? day : 'Dec 16'} · ${mins} min ${lv ? '' : '<span class="r-sample" title="No call from this session yet: this is the sample hour">Sample hour</span>'}</div></div>
    <div class="row" style="margin-left:auto;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-rdl>${ic('rdl', 14)} ${lv ? 'Download transcripts' : 'Download recordings'}</button><a class="btn" href="#onboarding">Try another trial</a></div>
   </div>
   ${!lv && window.MAYBE_HOUR && MAYBE_HOUR.calls().length ? `<div class="r-who-sees r-offline">${ic('flag', 14)}<span>Your calls are saved, but their review can't load right now (no connection). Below is the sample hour; your own review appears here when it's back.</span><button class="chip" data-rretry="all">Try again</button></div>` : ''}
   <section class="r3-sum">
    <div class="band r3-practise"><div class="r3-k">${ic('flag', 15)} One thing to practise next time</div><p>${esc(R.practise)}</p><div class="r3-src">${lv ? `From your scorecards${R.practiseFrom ? `: "${esc(R.practiseFrom)}" weighs most` : ''}` : 'Katrin\'s one piece of feedback from your 1:1'}</div></div>
    <div class="r3-card"><div class="r3-k good">${ic('check', 15)} What you did best</div>${best ? `<p>${esc(best[0])}</p>${best[3] !== false ? resMoment(best[1], best[2]) : ''}<span class="r3-more">${R.well.length > 1 ? `${R.well.length - 1} more in Feedback, below` : ''}</span>` : `<p class="mut">${lv ? 'Appears when a call is reviewed.' : ''}</p>`}</div>
    <div class="r3-card"><div class="r3-k">${ic('cal', 15)} Meetings</div><b class="r3-big ${booked ? 'good' : ''}">${esc(R.outcome)}</b><span class="mut" style="font-size:13px">Kept apart from your feedback: a booking never changes it.</span><span style="margin-top:auto">${PV.rule}</span></div>
   </section>
   <div class="r-mine3">${ic('rlock', 14)}<span><b>This page is yours.</b> Plotline's hiring team sees the same ${lv ? 'transcripts' : 'recordings'} and notes, and a person there decides whether to invite you. They don't see this coaching page.</span></div>
   ${resStatus(R) ? `<div class="r-statusbox">${resStatus(R)}</div>` : ''}
   <section class="r3-review">
    <div class="row r3-reviewh"><h2 class="h2">Call review</h2><span class="mut">Pick a call. Click a line or a moment to hear it.</span></div>
    <div class="r3-calls">${Object.entries(R.calls).map(([k, X], i) => { const g = X.grade, p = people()[X.buyer] || {}; return `<button class="r3-call ${k === res.call ? 'on' : ''}" data-rcall="${esc(k)}">${av(X.buyer, 40)}<span class="r3-call-t"><b>${esc(k)}</b><span>${X.coaching ? 'Your manager · AI' : esc(p.co || '')} · ${esc(X.len || '')}</span></span>${g ? hOutcomeChip(g) : X.coaching ? '<span class="tag">coaching</span>' : ''}</button>`; }).join('')}</div>
    <div class="r3-stage-row">${resStages(R, C)}</div>
    ${C.live ? resLivePlayer(C) : resPlayer(C)}
    <div class="r3-grid">
     ${resTranscript(C)}
     <section class="panel r-right r3-panel">
      <div class="tabs">${['Feedback', 'Scorecard', 'Analytics', 'Objections', 'Skills'].map(x => `<button class="${x === res.tab ? 'on' : ''}" data-rtab="${x}">${R_TABS[x]}</button>`).join('')}</div>
      ${resPanel()}
     </section>
    </div>
   </section>
  </div></div>`;
}

/* playback: advances a simulated clock (x8 speed) and lights up the transcript; no audio file in the mockup */
function resTick() {
  if (!res.playing) return;
  const C = resR().calls[res.call], len = rClip(C);
  res.t = Math.min(len, res.t + 0.8);
  const idx = C.lines.reduce((k, l, i) => rSecs(l[0]) <= res.t ? i : k, -1);
  if (idx !== res.hi) { res.hi = idx; resPaint(true); } else resPaint(false);
  if (res.t >= len) { res.playing = false; resPaint(true); return; }
  later(resTick, 100);
}
function resPaint(full) {
  const C = resR().calls[res.call], len = rClip(C);
  const head = $('.r-head'); if (head) head.style.left = (res.t / len * 100) + '%';
  const tm = $('.r-time'); if (tm) tm.textContent = `${rMmss(res.t)} / ${rMmss(rClip(C))}`;
  document.querySelectorAll('.r-bars i').forEach((b, i, all) => b.classList.toggle('on', i / all.length * len <= res.t));
  if (!full) return;
  const pb = $('.r-play'); if (pb) { pb.innerHTML = ic(res.playing ? 'pause' : 'play', 14); pb.setAttribute('aria-label', res.playing ? 'Pause' : 'Play'); }
  document.querySelectorAll('.r-line').forEach((el, i) => { el.classList.toggle('hi', i === res.hi); el.classList.toggle('past', rSecs(C.lines[i][0]) <= res.t && res.t > 0); });
  const hi = document.querySelector('.r-line.hi'), box = $('#r-tx');
  if (hi && box) { const top = hi.offsetTop - box.offsetTop; if (box.scrollHeight > box.clientHeight + 4) box.scrollTo({ top: Math.max(0, top - 60), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
}
function resSeekTo(i, play) {
  const C = resR().calls[res.call]; res.hi = i; res.t = rSecs(C.lines[i][0]); resPaint(true);
  if (resUsesAudio(C)) { const a = resAudio(); a.currentTime = res.t; if (play) a.play().catch(() => { }); }
}
function resDownload() {
  const R = resR(); if (!R.live) return false;
  const text = Object.entries(R.calls).map(([k, C]) => `${k}\n${C.lines.map(([t, w, x]) => `[${t}] ${w}: ${x}`).join('\n')}`).join('\n\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = 'plotline-trial-transcripts.txt'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  track('results.download', { calls: Object.keys(R.calls).length });
  return true;
}

SCREENS.results = {
  render: resultsScreen,
  enter() { res.playing = false; res.t = 0; res.hi = -1; if (resA.el) { resA.el.pause(); resA.el.currentTime = 0; } if (window.MAYBE_HOUR) MAYBE_HOUR.refresh(); },
  click(t, ds) {
    if (!t.closest('.r-split, .r-top, .r-offline, .r-answer, .r-hero')) return false;
    if ('rcall' in ds) { res.call = ds.rcall; res.t = 0; res.hi = -1; res.playing = false; if (resA.el) resA.el.pause(); clearTimers(); render(); }
    else if ('rtab' in ds) { res.tab = ds.rtab; render(); }
    else if ('rretry' in ds) { if (window.MAYBE_HOUR) (ds.rretry === 'all' ? MAYBE_HOUR.calls().map(c => c.prospect) : [ds.rretry]).forEach(p => MAYBE_HOUR.grade(p)); }
    else if ('rplay' in ds) {
      const C = resR().calls[res.call];
      if (resUsesAudio(C)) { const a = resAudio(); if (a.paused) { if (a.currentTime >= rClip(C) - 0.2) a.currentTime = 0; a.play().catch(() => { }); } else a.pause(); return true; }
      res.playing = !res.playing; if (res.playing) { if (res.t >= rClip(C)) res.t = 0; resTick(); } resPaint(true);
    }
    else if ('rline' in ds) { resSeekTo(+ds.rline); }
    else if ('rjump' in ds) {
      const [call, at] = ds.rjump.split('|'); const C = resR().calls[call]; if (!C) return true;
      if (call !== res.call) { res.call = call; res.playing = false; if (resA.el) resA.el.pause(); clearTimers(); render(); }
      const i = C.lines.findIndex(l => l[0] === at); if (i >= 0) resSeekTo(i, true);
      /* the quoted line lights up for two seconds (paquete 3, 2.3) */
      const line = document.querySelectorAll('.r-line')[i]; if (line) { line.classList.remove('flash'); void line.offsetWidth; line.classList.add('flash'); setTimeout(() => line.classList.remove('flash'), 2000); }
      const box = $('.r-player'); if (box && box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: 'start' });
    }
    else if ('rdl' in ds) { if (!resDownload()) { t.innerHTML = `${ic('check', 14)} Ready · mockup, no file`; t.disabled = true; } }
    else return false;
    return true;
  },
};
/* seek by clicking the waveform (div, not a button, so it needs its own listener) */
document.addEventListener('click', e => {
  const w = e.target.closest('[data-rseek]'); if (!w || e.target.closest('.r-mark')) return;
  const C = resR().calls[res.call], r = w.getBoundingClientRect();
  res.t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * rClip(C);
  if (resUsesAudio(C)) resAudio().currentTime = res.t;
  res.hi = C.lines.reduce((k, l, i) => rSecs(l[0]) <= res.t ? i : k, -1); resPaint(true);
});
/* a review arrives while the page is open: repaint the right panel (and the transcript marks) without losing the place */
document.addEventListener('hour:update', () => {
  if (!location.hash.startsWith('#results')) return;
  const keep = { t: res.t, hi: res.hi }, sc = $('#r-tx') ? $('#r-tx').scrollTop : 0;
  render(); res.t = keep.t; res.hi = keep.hi; resPaint(true);
  const box = $('#r-tx'); if (box) box.scrollTop = sc;
});
/* leaving the results page stops the recording */
addEventListener('hashchange', () => { if (!location.hash.startsWith('#results') && resA.el && !resA.el.paused) resA.el.pause(); });
