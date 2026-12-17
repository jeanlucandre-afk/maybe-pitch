/* MAYBE trial · student results after the hour. Shares globals from js/core.js and js/hour.js.
   Audience: the candidate. Coaching for growth, their own recordings and evidence, skill shapes with provenance.
   Never here: cohort rank, would-hire, the manager's verdict note, red flags, the hidden activity log.
   Live hour (chat B): when MAYBE_HOUR has calls from this session, every tab shows those calls, their grades and
   their moments. With no live call it shows the sample hour (data/results.js) and says so. */
IC.rdl = 'M12 3v12M7 10l5 5 5-5M4 21h16';
IC.rlock = 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4';
IC.reye = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6';

const rClip = C => rSecs(C.lines.length ? C.lines[C.lines.length - 1][0] : '0:00') + 8;
const res = { call: 'Call 1 · Jonas', tab: 'Feedback', t: 0, playing: false, hi: -1 };
const rSecs = s => { const [m, x] = String(s).split(':').map(Number); return m * 60 + x; };
const rMmss = n => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;

/* ---------- live hour → the same shape as T.results, plus the grades ---------- */
function resOneOnOne() { try { return JSON.parse(sessionStorage.getItem('maybe-hour-1on1') || '[]'); } catch { return []; } }
function resLive() {
  if (!window.MAYBE_HOUR) return null;
  const all = MAYBE_HOUR.calls(); if (!all.length) return null;
  /* no review reachable at all (no network, no API): the sample hour, with a note, instead of empty panels */
  if (all.every(c => c.status === 'error' && !c.grade)) return null;
  const S = MAYBE_HOUR.summary(), calls = {}, keyOf = {};
  all.forEach((c, i) => {
    const key = `Call ${i + 1} · ${hFirst(c.prospect)}`, g = c.grade, marks = {};
    keyOf[c.prospect] = key;
    if (g) {
      g.wentWell.forEach(w => { if (w.turnId && !marks[w.turnId]) marks[w.turnId] = ['good', w.text]; });
      g.toImprove.forEach(w => { if (w.turnId) marks[w.turnId] = ['miss', w.text]; });
    }
    const last = c.detail.turns[c.detail.turns.length - 1];
    calls[key] = {
      buyer: c.prospect, live: c, grade: g,
      len: hMs(Math.max(c.detail.durationMs || 0, last ? last.atMs + 4000 : 0)),
      at: hMs(Math.max(0, c.detail.startedAt - trialStart)),
      lines: c.detail.turns.map(t => [hMs(t.atMs), t.speaker === 'candidate' ? 'You' : hFirst(c.prospect), t.text, ...(marks[t.id] || [])]),
    };
  });
  const oo = resOneOnOne();
  if (oo.length) calls['1:1 · Katrin'] = { buyer: 'katrin', coaching: true, len: hMs(oo[oo.length - 1].atMs + 5000), at: '', lines: oo.map(l => [hMs(l.atMs), l.who === 'katrin' ? 'Katrin' : 'You', l.text]) };
  /* coaching lines across the hour: the best of each call first, then the next ones */
  const pickAcross = k => { const out = []; for (let r = 0; r < 3 && out.length < 3; r++) S.graded.forEach(c => { const x = c.grade[k][r]; if (x && out.length < 3) out.push([x.text, keyOf[c.prospect], hMs(x.atMs), !!x.turnId]); }); return out; };
  const n = S.graded.length, o = S.outcomes;
  return {
    live: true, S, keyOf, calls,
    well: pickAcross('wentWell'), improve: pickAcross('toImprove'),
    practise: HOUR_FEEDBACK,
    outcome: n ? [o.booked && `${o.booked} booked`, o.advanced && `${o.advanced} advanced`, o.not_advanced && `${o.not_advanced} not advanced`].filter(Boolean).join(' · ') : 'Still reviewing',
    progress: [['Questions before your first pitch', S.graded.map(c => c.grade.stats.questionsBeforePitch)], ['Seconds to your first question', S.graded.map(c => c.grade.stats.firstQuestionSec == null ? '—' : c.grade.stats.firstQuestionSec)]],
    progressCalls: S.graded.map(c => keyOf[c.prospect].split(' · ')[0]),
    objections: S.graded.flatMap(c => c.grade.objections.map(x => [`"${x.objection}"`, x.response, x.handled === 'handled' ? 'Handled' : x.handled === 'partly' ? 'Partly' : 'Missed', keyOf[c.prospect], hMs(x.atMs)])),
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
    <div class="row dim" style="font-size:11.5px;gap:12px;margin-top:8px;flex-wrap:wrap"><span class="row" style="gap:5px"><i class="r-key good"></i>Strong moment</span><span class="row" style="gap:5px"><i class="r-key miss"></i>To work on</span><span style="margin-left:auto">${C.live ? `Transcript replay · no audio kept${C.at ? ` · ${C.at} into your hour` : ''}` : C.coaching && C.at === '' ? 'Your 1:1, as typed' : `Key moments of a ${C.len} call · ${C.at} into your hour`}</span></div>
  </div>`;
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
  const pv = hPv(g.provenance.grade);
  return `<div class="r-pad"><div class="row" style="margin-bottom:4px;flex-wrap:wrap"><b>${esc(res.call)} by stage</b>${pv}<span class="mono acc" style="font-size:18px;margin-left:auto">${g.score}<span class="dim">/100</span></span></div>
    <div class="dim" style="font-size:12px;margin-bottom:12px">Yes/no questions anyone could answer from the transcript. Each yes shows your words and the moment. Weights per stage; questions that didn't come up don't count.</div>
    ${g.sections.map((s, i) => `<div class="r-stage in" style="animation-delay:${i * 60}ms"><div class="row"><b style="font-size:14px">${s.label}</b><span class="mono dim" style="font-size:11.5px">weight ${s.weight}</span><span class="mono" style="margin-left:auto">${s.applicable ? `${s.met}/${s.applicable}` : 'n/a'}</span></div>
      <div class="r-meter"><i style="width:${s.applicable ? s.met / s.applicable * 100 : 0}%"></i></div>
      ${s.criteria.map(c => `<div class="r-crit2 ${c.status}">${c.status === 'yes' ? ic('check', 13) : c.status === 'na' ? '<span class="r-na">n/a</span>' : '<span class="r-x0">–</span>'}<div><div>${esc(c.label)}</div>${c.quote && c.status !== 'na' ? `<div class="r-q">"${esc(c.quote)}" ${c.atMs != null ? resMoment(res.call, hMs(c.atMs)) : ''}</div>` : ''}${c.status === 'no' && c.tip ? `<div class="r-tip">${esc(c.tip)}</div>` : ''}</div></div>`).join('')}</div>`).join('')}
    <div class="dim" style="font-size:12px;margin-top:10px">${g.provenance.grade === 'AI review' ? 'Read by an AI against the same questions for every student, then checked by code: a yes without your exact words doesn\'t count.' : 'Checked by simple rules because the AI review wasn\'t available. Less precise; a person at Plotline sees the same evidence.'}</div></div>`;
}

const R_TILES = [
  ['Talk share', s => `${s.talkPct}%`, s => s.talkPct, 0, 100, 40, 60, 'good 40–60% · Gong Labs 2025: won deals 57%', 'Your share of the talking time'],
  ['Longest monologue', s => rMmss(s.longestMonologueSec), s => s.longestMonologueSec, 0, 120, 0, 45, 'good under 0:45 · our buyers cut in after about 40 s', 'Talking without a pause from the buyer'],
  ['Questions before your first pitch', s => `${s.questionsBeforePitch}`, s => s.questionsBeforePitch, 0, 8, 2, 8, 'good 2 or more · Katrin\'s coaching', 'Before you first described Plotline'],
  ['Talk speed', s => s.wpm ? `${s.wpm} wpm` : '—', s => null, 0, 0, 0, 0, 'value only · no reliable public benchmark', 'Words per minute, approx.'],
  ['Questions asked', s => `${s.questions}`, s => null, 0, 0, 0, 0, 'value only · more is not better (Gong)', 'All your questions in the call'],
  ['Time to first question', s => s.firstQuestionSec == null ? '—' : rMmss(s.firstQuestionSec), s => null, 0, 0, 0, 0, 'value only', 'From the first word of the call'],
];
function resLiveAnalytics(R) {
  const C = R.calls[res.call], g = C && C.grade;
  const head = `<div class="row" style="flex-wrap:wrap">${PV.rule}<span class="mut" style="font-size:13px">Measured by code from the transcript, approx. Never part of any score.</span></div>`;
  const per = R.S.graded.map(c => [R.keyOf[c.prospect].split(' · ')[0] + ' · ' + hFirst(c.prospect), c.grade.stats.talkPct]);
  const bars = per.length ? `<div class="panel" style="padding:14px 16px"><b style="font-size:14px">Your talk share per call</b>${per.map(([c, v]) => `<div class="row" style="margin-top:10px;font-size:13.5px"><span style="width:108px">${esc(c)}</span><div class="r-bar"><div class="in" style="width:${v}%;${v > 65 ? 'background:var(--bad)' : ''}"></div><i style="left:60%"></i></div><span class="mono" style="width:40px;text-align:right">${v}%</span></div>`).join('')}<div class="dim" style="font-size:12px;margin-top:8px">Line at 60%: above 65% went with worse results in Gong's studies.</div></div>` : '';
  if (!g) return `<div class="r-pad" style="display:flex;flex-direction:column;gap:16px">${head}<div class="mut" style="font-size:13.5px">${C && C.coaching ? 'Pick a call to see its numbers.' : 'The numbers appear when the call is reviewed.'}</div>${bars}</div>`;
  const s = g.stats;
  return `<div class="r-pad" style="display:flex;flex-direction:column;gap:16px">${head}<div class="mut" style="font-size:13px;margin-top:-8px">${esc(res.call)}</div>
    <div class="r-tiles">${R_TILES.map(([a, show, num, lo, hi, gl, gh, src, note], i) => { const v = num(s); const banded = v != null && hi > lo; const pct = x => Math.max(0, Math.min(100, (x - lo) / (hi - lo) * 100)); const ok = banded && v >= gl && v <= gh; return `<div class="panel r-tile in" style="animation-delay:${i * 50}ms"><div class="row"><span class="mut" style="font-size:13px">${a}</span>${banded ? `<span class="r-ok ${ok ? 'ok' : 'out'}">${ok ? 'In range' : 'Outside range'}</span>` : ''}</div><div class="mono r-big">${show(s)}</div>${banded ? `<div class="r-range"><span style="left:${pct(gl)}%;width:${pct(gh) - pct(gl)}%"></span><i style="left:${pct(v)}%"></i></div>` : '<div class="r-range r-none"></div>'}<div class="dim" style="font-size:11.5px;margin-top:6px">${note} · ${src}</div></div>`; }).join('')}</div>
    ${bars}</div>`;
}

function resLiveSkills(R) {
  /* only what the calls measured: each sales-craft axis is the share of yes answers in that stage across the graded calls */
  const G = R.S.graded; if (!G.length) return `<div class="r-pad">${resStatus(R)}</div>`;
  const stage = id => { let m = 0, a = 0; G.forEach(c => { const s = c.grade.sections.find(x => x.id === id); if (s) { m += s.met; a += s.applicable; } }); return a ? Math.round(m / a * 100) : 0; };
  const notes = (() => { let cap = 0, of = 0; G.forEach(c => { cap += c.grade.notes.captured; of += c.grade.notes.of; }); return of ? Math.round(cap / of * 100) : 0; })();
  const axes = ['Opener', 'Discovery', 'Value', 'Objections', 'Next step', 'Call notes'];
  const vals = [stage('op'), stage('dq'), stage('vl'), stage('ob'), stage('ns'), notes];
  return `<div class="r-pad"><div style="text-align:center"><div class="mut" style="font-size:12.5px">Sales craft · ${G.length} call${G.length > 1 ? 's' : ''} · <span class="mono acc">${avg(vals)}</span></div><div style="display:flex;justify-content:center">${hex(vals, axes, { size: 250, font: 10.5 })}</div></div>
    <div class="r-grid2">${axes.map((k, i) => `<div class="r-skill"><div class="row" style="font-size:14px">${k}<span class="mono acc" style="margin-left:auto">${vals[i]}</span></div><div class="r-meter"><i style="width:${vals[i]}%"></i></div><div class="row mut" style="font-size:12.5px;align-items:flex-start">${i < 5 ? 'Share of yes answers in this stage of your scorecards' : 'Facts from the call that made it into your own notes'}<span style="margin-left:auto">${i < 5 ? PV.ai : PV.ai}</span></div></div>`).join('')}</div>
    <div class="dim" style="font-size:12px;margin-top:10px">One hour, ${G.length} call${G.length > 1 ? 's' : ''}: a first shape, not a verdict on you. How you work (listening, composure, ownership) needs a person's look and isn't scored here.</div></div>`;
}

function resPanel() {
  const R = resR(), C = R.calls[res.call];
  const lv = R.live;
  const fbPv = lv && R.S.graded.some(c => c.grade.provenance.coach !== 'AI review') ? PV.rule : PV.ai;
  if (res.tab === 'Feedback') return `<div class="r-pad r-grid2">
    ${resStatus(R)}
    ${[['What went well', R.well, 'good'], ['What to improve', R.improve, 'miss']].map(([t, l, k]) => `<div><div class="row" style="margin-bottom:6px"><b>${t}</b><span style="margin-left:auto">${fbPv}</span></div>${l.length ? l.map(([x, call, at, moment = true], i) => `<div class="r-fb ${k} in" style="animation-delay:${i * 70}ms"><div>${esc(x)}</div>${moment ? resMoment(call, at) : ''}</div>`).join('') : `<div class="mut" style="font-size:13.5px;padding:8px 0">${lv && R.S.graded.length ? 'Nothing to list here for these calls.' : 'Appears when a call is reviewed.'}</div>`}</div>`).join('')}
    <div class="r-span panel r-next"><div class="row label" style="gap:6px">${ic('flag', 13)} One thing to practise next time</div><p>${esc(R.practise)}</p><div class="row dim" style="font-size:12px;gap:6px">Katrin's one piece of feedback from your 1:1 ${PV.ai}</div></div>
    <div class="r-span"><div class="row" style="margin-bottom:8px;flex-wrap:wrap"><b>Across your ${lv ? (R.S.graded.length === 1 ? 'call' : R.S.graded.length + ' calls') : 'three calls'}</b><span class="mut" style="font-size:12.5px">your own numbers, call by call</span><span style="margin-left:auto">${PV.rule}</span></div>
      <div class="r-prog">${R.progress.map(([l, v]) => `<div class="panel"><div class="mut" style="font-size:12.5px">${l}</div><div class="row mono" style="gap:8px;margin-top:6px;font-size:20px">${v.length ? v.map((x, i) => `<span class="${i === 1 ? 'acc' : ''}">${x}</span>${i < v.length - 1 ? '<span class="dim" style="font-size:14px">→</span>' : ''}`).join('') : '<span class="dim">—</span>'}</div><div class="row dim" style="font-size:11.5px;gap:14px;margin-top:2px">${(lv ? R.progressCalls : ['Call 1', 'Call 2', 'Call 3']).map(c => `<span>${c}</span>`).join('')}</div></div>`).join('')}</div></div>
    <div class="r-span r-outcome"><span class="mut">Deal outcome, kept apart from your scores</span><b>${esc(R.outcome)}</b>${PV.rule}</div>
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

function resultsScreen() {
  const R = resR();
  if (!R.calls[res.call]) res.call = Object.keys(R.calls)[0];
  const C = R.calls[res.call];
  const lv = R.live, nCalls = lv ? R.S.calls.length : 3;
  const mins = lv ? Math.max(1, Math.round((Date.now() - trialStart) / 60000)) : 58;
  const day = new Date().toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
  return `<div class="screen">
   <div class="row r-top">
    <div><div class="mut row" style="font-size:13px;gap:6px">${logo('currentColor', 12)} My trials › Plotline · SDR</div><h1 class="h1" style="font-size:26px;margin-top:2px">Your hour at Plotline</h1></div>
    <div class="row" style="gap:8px;flex-wrap:wrap"><span class="chip">${nCalls} call${nCalls === 1 ? '' : 's'} · ${lv ? (R.calls['1:1 · Katrin'] ? '1 1:1' : 'no 1:1 yet') : '2 1:1s'}</span><span class="chip mono">${lv ? day : 'Dec 16'} · ${mins} min</span><span class="chip">${ic('rlock', 12)} Your evidence</span>${lv ? '' : '<span class="chip r-sample" title="No call from this session yet: this is the sample hour">Sample hour</span>'}</div>
    <div class="row" style="margin-left:auto;gap:8px"><button class="btn ghost" data-rdl>${ic('rdl', 14)} ${lv ? 'Download transcripts' : 'Download recordings'}</button><a class="btn" href="#onboarding">Try another trial</a></div>
   </div>
   ${!lv && window.MAYBE_HOUR && MAYBE_HOUR.calls().length ? `<div class="r-who-sees r-offline">${ic('flag', 14)}<span>Your calls are saved, but their review can't load right now (no connection). Below is the sample hour; your own review appears here when it's back.</span><button class="chip" data-rretry="all">Try again</button></div>` : ''}
   <div class="r-who-sees">${ic('reye', 14)}<span>Plotline's hiring team sees the same ${lv ? 'transcripts' : 'recordings'}, notes and skill shapes, and a person there decides whether to invite you. They don't see this coaching page. Nothing is shared outside Plotline unless you add it to your profile.</span></div>
   <div class="split r-split">
    <section class="r-left">
     <div class="seg">${Object.keys(R.calls).map(c => `<button class="${c === res.call ? 'on' : ''}" data-rcall="${esc(c)}">${esc(c)}</button>`).join('')}</div>
     ${resPlayer(C)}
     ${resTranscript(C)}
    </section>
    <section class="panel r-right">
     <div class="tabs">${['Feedback', 'Scorecard', 'Analytics', 'Objections', 'Skills'].map(x => `<button class="${x === res.tab ? 'on' : ''}" data-rtab="${x}">${x}</button>`).join('')}</div>
     ${resPanel()}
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
function resSeekTo(i) {
  const C = resR().calls[res.call]; res.hi = i; res.t = rSecs(C.lines[i][0]); resPaint(true);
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
  enter() { res.playing = false; res.t = 0; res.hi = -1; if (window.MAYBE_HOUR) MAYBE_HOUR.refresh(); },
  click(t, ds) {
    if (!t.closest('.r-split, .r-top, .r-offline')) return false;
    if ('rcall' in ds) { res.call = ds.rcall; res.t = 0; res.hi = -1; res.playing = false; clearTimers(); render(); }
    else if ('rtab' in ds) { res.tab = ds.rtab; render(); }
    else if ('rretry' in ds) { if (window.MAYBE_HOUR) (ds.rretry === 'all' ? MAYBE_HOUR.calls().map(c => c.prospect) : [ds.rretry]).forEach(p => MAYBE_HOUR.grade(p)); }
    else if ('rplay' in ds) { res.playing = !res.playing; if (res.playing) { const C = resR().calls[res.call]; if (res.t >= rClip(C)) res.t = 0; resTick(); } resPaint(true); }
    else if ('rline' in ds) { resSeekTo(+ds.rline); }
    else if ('rjump' in ds) {
      const [call, at] = ds.rjump.split('|'); const C = resR().calls[call]; if (!C) return true;
      if (call !== res.call) { res.call = call; res.playing = false; clearTimers(); render(); }
      const i = C.lines.findIndex(l => l[0] === at); if (i >= 0) resSeekTo(i);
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
  res.hi = C.lines.reduce((k, l, i) => rSecs(l[0]) <= res.t ? i : k, -1); resPaint(true);
});
/* a review arrives while the page is open: repaint the right panel (and the transcript marks) without losing the place */
document.addEventListener('hour:update', () => {
  if (!location.hash.startsWith('#results')) return;
  const keep = { t: res.t, hi: res.hi }, sc = $('#r-tx') ? $('#r-tx').scrollTop : 0;
  render(); res.t = keep.t; res.hi = keep.hi; resPaint(true);
  const box = $('#r-tx'); if (box) box.scrollTop = sc;
});
