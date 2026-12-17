/* MAYBE trial · student results after the hour. Shares globals from js/core.js.
   Audience: the candidate. Coaching for growth, their own recordings and evidence, skill shapes with provenance.
   Never here: cohort rank, would-hire, the manager's verdict note, the hidden activity log. */
IC.rdl = 'M12 3v12M7 10l5 5 5-5M4 21h16';
IC.rlock = 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4';
IC.reye = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6';

const rClip = C => rSecs(C.lines[C.lines.length - 1][0]) + 8;
const res = { call: 'Call 1 · Jonas', tab: 'Feedback', t: 0, playing: false, hi: -1 };
const rSecs = s => { const [m, x] = String(s).split(':').map(Number); return m * 60 + x; };
const rMmss = n => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;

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
    <div class="row dim" style="font-size:11.5px;gap:12px;margin-top:8px;flex-wrap:wrap"><span class="row" style="gap:5px"><i class="r-key good"></i>Strong moment</span><span class="row" style="gap:5px"><i class="r-key miss"></i>To work on</span><span style="margin-left:auto">Key moments of a ${C.len} call · ${C.at} into your hour</span></div>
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

function resPanel() {
  const R = T.results, C = R.calls[res.call];
  if (res.tab === 'Feedback') return `<div class="r-pad r-grid2">
    ${[['What went well', R.well, 'good'], ['What to improve', R.improve, 'miss']].map(([t, l, k]) => `<div><div class="row" style="margin-bottom:6px"><b>${t}</b><span style="margin-left:auto">${PV.ai}</span></div>${l.map(([x, call, at], i) => `<div class="r-fb ${k} in" style="animation-delay:${i * 70}ms"><div>${esc(x)}</div>${resMoment(call, at)}</div>`).join('')}</div>`).join('')}
    <div class="r-span panel r-next"><div class="row label" style="gap:6px">${ic('flag', 13)} One thing to practise next time</div><p>${esc(R.practise)}</p><div class="row dim" style="font-size:12px;gap:6px">From Katrin's 1:1s and your calls ${PV.ai}</div></div>
    <div class="r-span"><div class="row" style="margin-bottom:8px"><b>Across your three calls</b><span class="mut" style="font-size:12.5px">your own numbers, call by call</span><span style="margin-left:auto">${PV.rule}</span></div>
      <div class="r-prog">${R.progress.map(([l, v]) => `<div class="panel"><div class="mut" style="font-size:12.5px">${l}</div><div class="row mono" style="gap:8px;margin-top:6px;font-size:20px">${v.map((x, i) => `<span class="${i === 1 ? 'acc' : ''}">${x}</span>${i < v.length - 1 ? '<span class="dim" style="font-size:14px">→</span>' : ''}`).join('')}</div><div class="row dim" style="font-size:11.5px;gap:14px;margin-top:2px"><span>Call 1</span><span>Call 2</span><span>Call 3</span></div></div>`).join('')}</div></div>
    <div class="r-span r-outcome"><span class="mut">Deal outcome, kept apart from your scores</span><b>${R.outcome}</b>${PV.rule}</div>
  </div>`;
  if (res.tab === 'Scorecard') {
    const S = R.scorecard[res.call];
    if (!S) return `<div class="r-pad mut" style="font-size:14px">1:1s with Katrin aren't scored. They're coaching: what she told you is in Feedback, and the recording is on the left.</div>`;
    const got = S.reduce((a, s) => a + s[1], 0), max = S.reduce((a, s) => a + s[2], 0);
    return `<div class="r-pad"><div class="row" style="margin-bottom:12px;flex-wrap:wrap"><b>${esc(res.call)} by stage</b><span class="mono acc" style="font-size:18px;margin-left:auto">${got}<span class="dim">/${max}</span></span></div>
      ${S.map(([st, p, m, pv, crit], i) => `<div class="r-stage in" style="animation-delay:${i * 60}ms"><div class="row"><b style="font-size:14px">${st}</b>${PV[pv]}<span class="mono" style="margin-left:auto">${p}/${m}</span></div><div class="r-meter"><i style="width:${p / m * 100}%"></i></div>${crit.map(([c, ok]) => `<div class="row r-crit ${ok ? 'ok' : 'no'}">${ok ? ic('check', 13) : '<span class="r-x0">–</span>'}${esc(c)}</div>`).join('')}</div>`).join('')}
      <div class="dim" style="font-size:12px;margin-top:10px">Rule-based stages are checked against the recording and the CRM. AI review stages are read by an AI against the same criteria, and a person at Plotline can see both.</div></div>`;
  }
  if (res.tab === 'Analytics') return `<div class="r-pad" style="display:flex;flex-direction:column;gap:16px"><div class="row" style="flex-wrap:wrap">${PV.rule}<span class="mut" style="font-size:13px">Measured from the audio. Not part of any skill score.</span></div>
    <div class="r-tiles">${R.analytics.map(([a, b, v, lo, hi, gl, gh, note], i) => { const pct = x => Math.max(0, Math.min(100, (x - lo) / (hi - lo) * 100)); const ok = v >= gl && v <= gh; return `<div class="panel r-tile in" style="animation-delay:${i * 50}ms"><div class="row"><span class="mut" style="font-size:13px">${a}</span><span class="r-ok ${ok ? 'ok' : 'out'}">${ok ? 'In range' : 'Outside range'}</span></div><div class="mono r-big">${b}</div><div class="r-range"><span style="left:${pct(gl)}%;width:${pct(gh) - pct(gl)}%"></span><i style="left:${pct(v)}%"></i></div><div class="dim" style="font-size:11.5px;margin-top:6px">${note} · good ${a === 'Longest monologue' ? 'under 0:45' : a === 'Time to first question' ? 'under 0:20' : a === 'Talk / listen' ? '40–50%' : a === 'Filler words' ? 'under 2 / min' : a === 'Talk speed' ? '130–160 wpm' : '10+'}</div></div>`; }).join('')}</div>
    <div class="panel" style="padding:14px 16px"><b style="font-size:14px">Your talk share per call</b>${R.talkByCall.map(([c, v]) => `<div class="row" style="margin-top:10px;font-size:13.5px"><span style="width:52px">${c}</span><div class="r-bar"><div class="in" style="width:${v}%;${v > 50 ? 'background:var(--bad)' : ''}"></div><i></i></div><span class="mono" style="width:40px;text-align:right">${v}%</span></div>`).join('')}<div class="dim" style="font-size:12px;margin-top:8px">Line at 45%: a good share for discovery calls</div></div></div>`;
  if (res.tab === 'Objections') return `<div class="r-pad"><div class="row" style="margin-bottom:8px"><b>What the buyers pushed back on</b><span style="margin-left:auto">${PV.ai}</span></div><div style="overflow-x:auto"><table class="tbl r-obj"><thead><tr><th>Objection</th><th>What you did</th><th>Result</th><th>Moment</th></tr></thead><tbody>${R.objections.map(([o, r, s, call, at]) => `<tr><td>${esc(o)}</td><td class="mut">${esc(r)}</td><td><span class="r-res ${s === 'Handled' ? 'ok' : 'no'}">${s}</span></td><td>${resMoment(call, at)}</td></tr>`).join('')}</tbody></table></div></div>`;
  if (res.tab === 'Skills') return `<div class="r-pad"><div class="row" style="justify-content:space-around;flex-wrap:wrap;margin-bottom:8px">${[['Sales craft', T.hard, R.hard], ['How you work', T.soft, R.soft]].map(([t, a, v]) => `<div style="text-align:center"><div class="mut" style="font-size:12.5px">${t} · <span class="mono acc">${avg(v)}</span></div>${hex(v, a, { size: 230, font: 10.5 })}</div>`).join('')}</div>
    <div class="r-grid2">${[['Sales craft', T.hard, R.hard], ['How you work', T.soft, R.soft]].map(([t, a, v]) => `<div><b>${t}</b>${a.map((k, i) => `<div class="r-skill"><div class="row" style="font-size:14px">${k}<span class="mono acc" style="margin-left:auto">${v[i]}</span></div><div class="r-meter"><i style="width:${v[i]}%"></i></div><div class="row mut" style="font-size:12.5px;align-items:flex-start">${T.skillInfo[k][0]}<span style="margin-left:auto">${PV[T.skillInfo[k][1]]}</span></div></div>`).join('')}</div>`).join('')}</div>
    <div class="dim" style="font-size:12px;margin-top:10px">One hour, three calls: a first shape, not a verdict on you. Try another trial and it gets sharper.</div></div>`;
  return '';
}

function resultsScreen() {
  const R = T.results, C = R.calls[res.call];
  return `<div class="screen">
   <div class="row r-top">
    <div><div class="mut row" style="font-size:13px;gap:6px">${logo('currentColor', 12)} My trials › Plotline · SDR</div><h1 class="h1" style="font-size:26px;margin-top:2px">Your hour at Plotline</h1></div>
    <div class="row" style="gap:8px;flex-wrap:wrap"><span class="chip">3 calls · 2 1:1s</span><span class="chip mono">Dec 16 · 58 min</span><span class="chip">${ic('rlock', 12)} Your evidence</span></div>
    <div class="row" style="margin-left:auto;gap:8px"><button class="btn ghost" data-rdl>${ic('rdl', 14)} Download recordings</button><a class="btn" href="#onboarding">Try another trial</a></div>
   </div>
   <div class="r-who-sees">${ic('reye', 14)}<span>Plotline's hiring team sees the same recordings, notes and skill shapes, and a person there decides whether to invite you. They don't see this coaching page. Nothing is shared outside Plotline unless you add it to your profile.</span></div>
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
  const C = T.results.calls[res.call], len = rClip(C);
  res.t = Math.min(len, res.t + 0.8);
  const idx = C.lines.reduce((k, l, i) => rSecs(l[0]) <= res.t ? i : k, -1);
  if (idx !== res.hi) { res.hi = idx; resPaint(true); } else resPaint(false);
  if (res.t >= len) { res.playing = false; resPaint(true); return; }
  later(resTick, 100);
}
function resPaint(full) {
  const C = T.results.calls[res.call], len = rClip(C);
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
  const C = T.results.calls[res.call]; res.hi = i; res.t = rSecs(C.lines[i][0]); resPaint(true);
}

SCREENS.results = {
  render: resultsScreen,
  enter() { res.playing = false; res.t = 0; res.hi = -1; },
  click(t, ds) {
    if (!t.closest('.r-split, .r-top')) return false;
    if ('rcall' in ds) { res.call = ds.rcall; res.t = 0; res.hi = -1; res.playing = false; clearTimers(); render(); }
    else if ('rtab' in ds) { res.tab = ds.rtab; render(); }
    else if ('rplay' in ds) { res.playing = !res.playing; if (res.playing) { const C = T.results.calls[res.call]; if (res.t >= rClip(C)) res.t = 0; resTick(); } resPaint(true); }
    else if ('rline' in ds) { resSeekTo(+ds.rline); }
    else if ('rjump' in ds) {
      const [call, at] = ds.rjump.split('|'); const C = T.results.calls[call]; if (!C) return true;
      if (call !== res.call) { res.call = call; res.playing = false; clearTimers(); render(); }
      const i = C.lines.findIndex(l => l[0] === at); if (i >= 0) resSeekTo(i);
      const box = $('.r-player'); if (box && box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: 'start' });
    }
    else if ('rdl' in ds) { t.innerHTML = `${ic('check', 14)} Ready · mockup, no file`; t.disabled = true; }
    else return false;
    return true;
  },
};
/* seek by clicking the waveform (div, not a button, so it needs its own listener) */
document.addEventListener('click', e => {
  const w = e.target.closest('[data-rseek]'); if (!w || e.target.closest('.r-mark')) return;
  const C = T.results.calls[res.call], r = w.getBoundingClientRect();
  res.t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * rClip(C);
  res.hi = C.lines.reduce((k, l, i) => rSecs(l[0]) <= res.t ? i : k, -1); resPaint(true);
});
