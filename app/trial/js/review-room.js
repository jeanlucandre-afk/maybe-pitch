/* MAYBE trial · the student's review as a room. The hour told in five moments, one at a time (#results, #results-2 … #results-5),
   and everything behind them on one page (#results-all). js/results.js keeps the data (resR), the recording, the transcript and the
   tabs; this file only tells it. Rules from SPEC.md: no score for the student, every claim says where it comes from, the meetings
   stay apart from the feedback, sample hours say so. Nothing here is written by AI: the headlines are fixed sentences chosen by rule. */
const rs = { play: null, tok: 0 };
const rsFirst = C => ((people()[C.buyer] || {}).name || '').split(' ')[0];
const rsCalls = R => Object.entries(R.calls).filter(([, C]) => !C.coaching);
const rsLen = x => x.length > 190 ? 'xs' : x.length > 100 ? 's' : '';
const rsT = t => String(t).replace(/^0(\d:)/, '$1');
const rsStrip = x => String(x).replace(/^["“]|["”]$/g, '');
const rsQ = (x, max = 999) => { const s = String(x).replace(/["“]([^"”]*)["”]/g, '‘$1’'); return `“${esc(s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s)}”`; };
const rsNames = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

/* 1 · the question that opened the conversation: a line of yours the checks marked as good, with a question in it, and the longest
   answer it got. */
function rsTurn(R) {
  let best = null;
  rsCalls(R).forEach(([key, C]) => C.lines.forEach((l, i) => {
    const a = C.lines[i + 1]; if (l[1] !== 'You' || l[3] !== 'good' || !l[2].includes('?') || !a || a[1] === 'You') return;
    const n = a[2].split(/\s+/).length; if (!best || n > best.n) best = { key, C, i, n, you: l, them: a };
  }));
  return best;
}
/* did a call end with a meeting: the grade's own outcome; on the sample hour, its "Next step" line */
function rsOutcome(C) {
  if (C.live) return C.grade ? { booked: 'Booked', advanced: 'Moved forward', not_advanced: 'No next step' }[C.grade.outcome.label] : 'Being reviewed';
  const l = C.lines.filter(x => /^Next step/.test(x[4] || '')).pop(); return l && l[3] === 'good' ? 'Booked' : 'No next step';
}
const rsBooked = C => rsOutcome(C) === 'Booked';

/* the moments of this hour: { tone, html, play } */
function rsMoments(R) {
  const src = !R.live || R.S.graded.some(c => c.grade.provenance.grade === 'AI review') ? 'AI review' : 'Rule-based';
  const calls = rsCalls(R), out = [];
  const fig = (id, cls, role, o = '') => `<i data-peep="${id}" data-key="review" data-cls="rs-fig ${cls}" data-role="${role}" ${o}></i>`;
  const dots = (c, from, fromS, you) => `<i data-dots="${c}" data-key="review-${c}" data-from="${from}" data-from-s="${fromS}" data-you="${you}" data-you-color="${c === 'white' ? '212,245,60' : '124,58,237'}"></i>`;

  const t = rsTurn(R);
  if (t) out.push({
    tone: 'lav', play: { key: t.key, lines: [t.i, t.i + 1] },
    html: `${dots('violet', '.82,.5', '.8,.75', '.18,.5')}<div class="rs-h"><h1 data-quiet>One question got<br>${esc(rsFirst(t.C))} talking</h1><p data-quiet>From your call with ${esc(rsFirst(t.C))}, ${rsT(t.you[0])} in. ${src}.</p></div>
      ${fig('you', 'a', 'you')}${fig(t.C.buyer, 'b', 'them', 'data-flip data-smile=".6"')}
      <blockquote class="rs-say y ${rsLen(t.you[2])}" data-say="you">${esc(t.you[2])}</blockquote><blockquote class="rs-say j ${rsLen(t.them[2])}" data-say="them">${esc(t.them[2])}</blockquote>`,
  });

  /* 2 · Katrin's advice: one pushback per call, and whether you asked first */
  const push = calls.map(([key, C]) => {
    const all = (R.objections || []).filter(o => o[3] === key), o = all[0];
    const asked = C.live ? C.grade && C.grade.coach.status : o ? (o[2] === 'Handled' ? 'met' : 'missed') : null;
    return { key, C, o, asked: asked === 'met' ? 1 : asked === 'missed' ? 0 : null };
  });
  const seen = push.filter(p => p.o);
  if (seen.length) {
    const before = push[0].C.buyer === 'jonas' && push[0].asked, after = push.filter(p => p.C.buyer !== 'jonas' && p.asked !== null), did = after.filter(p => p.asked);
    const head = !did.length ? (before ? 'You asked first with Jonas' : after.length ? 'The advice is still waiting for its call' : 'Next time someone pushes back, ask first')
      : !before ? `You took the advice into your call with ${esc(rsFirst(did[0].C))}` : did.length === after.length ? 'You asked first, and you kept doing it' : `You asked first with ${esc(rsNames(['Jonas', ...did.map(p => rsFirst(p.C))]))}`;
    out.push({
      tone: 'lav', play: null,
      html: `${dots('violet', '.2,.45', '.5,.2', '.2,.45')}${fig('katrin', 'k', 'them')}
      <section class="rs-right" data-quiet><h1>${head}</h1><p class="rs-lead">Katrin’s advice: ${esc(T.managerFeedback.text.charAt(0).toLowerCase() + T.managerFeedback.text.slice(1))}</p>
      <div class="rs-push">${seen.map(p => `<button data-rjump="${esc(p.key)}|${p.o[4]}"><span class="bust">${av(p.C.buyer, 54)}</span><span><b>${rsQ(rsStrip(p.o[0]))}</b><span>${esc(p.o[1])}</span></span><i class="${p.asked ? 'yes' : ''}">${p.asked === null ? '' : p.asked ? ic('check', 20) : ''}<span>${p.asked === null ? '' : p.asked ? 'Asked first' : 'Answered first'}</span></i></button>`).join('')}</div><p class="rs-src">${src}. Press one to hear it in the call.</p></section>`,
    });
  }

  /* 3 · what was agreed. Counted by rule, kept apart from the feedback. */
  const n = calls.filter(([, C]) => rsBooked(C)).length;
  out.push({
    tone: 'violet', play: null,
    html: `${dots('white', '.5,.55', '.5,.55', '.5,.55')}<div class="rs-h"><h1 data-quiet>${n ? `You booked ${n === 1 ? 'a meeting' : n + ' meetings'}` : 'No meeting this time'}</h1><p data-quiet>Counted from what was said on the calls. It never changes your feedback.</p></div>
      <div class="rs-trio n${calls.length}">${calls.map(([key, C], i) => `<div class="rs-one">${fig(C.buyer, `t ${rsBooked(C) ? '' : 'dusk'}`, '', `data-smile="${rsBooked(C) ? 1 : .3}"`)}<span class="rs-tag ${rsBooked(C) ? 'on' : ''}"><b>${esc(rsFirst(C))}</b>${rsOutcome(C)}</span></div>`).join('')}</div>`,
  });

  /* 4 · one thing to practise: the lime room, like Katrin's advice */
  const im = (R.improve || []).find(x => x[0] === R.practise) || (R.improve || [])[0], C4 = im && R.calls[im[1]], i4 = C4 ? C4.lines.findIndex(l => l[0] === im[2]) : -1, q4 = i4 >= 0 ? C4.lines[i4] : null;
  out.push({
    tone: 'lime', play: q4 && q4[1] === 'You' ? { key: im[1], lines: [i4] } : null,
    html: `${dots('ink', '.24,.42', '.5,.25', '.24,.42')}${fig('you', 'k', 'you')}
      <section class="rs-right" data-quiet><p class="rs-lead">One thing to practise next time</p><h1 class="rs-adv ${rsLen(R.practise)}">${esc(R.practise)}</h1>
      ${im ? `<div class="rs-ev" data-say="you">${im[0] === R.practise ? '' : `<b>${esc(im[0])}</b>`}${q4 ? `<span class="rs-quote">${q4[1] === 'You' ? 'You' : esc(q4[1])}: ${rsQ(q4[2], 150)}</span>` : ''}<span>${rsT(im[2])} into your call with ${esc(im[1].split(' · ')[1] || im[1])}. ${src}.</span></div>` : ''}</section>`,
  });

  /* 5 · yours to keep */
  const line = t ? t.you[2] : '';
  out.push({
    tone: 'lav', play: null,
    html: `${dots('violet', '.25,.5', '.5,.2', '.25,.5')}${fig('you', 'k', '', 'data-smile="1"')}
      <section class="rs-right" data-quiet><h1>This hour is yours</h1>
      <div class="rs-proof"><div class="rs-ph"><span class="map-word">MAYBE<i></i></span><span>${R.live ? new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Sample hour'}</span></div>
       <b>Sales trial at Plotline</b><p>${calls.length} ${calls.length === 1 ? 'call' : 'calls'} with AI buyers${n ? `, ${n} ${n === 1 ? 'meeting' : 'meetings'} booked` : ''}</p>${line ? `<blockquote>${rsQ(line, 120)}</blockquote>` : ''}
       <div class="rs-faces">${calls.map(([, C]) => av(C.buyer, 44)).join('')}${av('katrin', 44)}</div></div>
      <p class="rs-src">This review is only for you. Plotline’s hiring team sees the same ${R.live ? 'transcripts' : 'recordings'} and notes, and a person there decides whether to invite you.</p></section>`,
  });
  return out;
}

/* still being reviewed, or the review could not load */
function rsWaiting(R) {
  const busy = R.S.calls.filter(c => c.status === 'grading'), err = R.S.calls.filter(c => c.status === 'error');
  return `<div class="screen room rs lav"><i data-dots="violet" data-key="review-violet" data-from=".5,.4"></i><i data-peep="katrin" data-key="review" data-cls="rs-fig mid" data-role="them"></i>
    <div class="rs-h"><h1 data-quiet>${busy.length ? 'Reading your calls' : 'The review could not load'}</h1><p data-quiet>${busy.length ? `Your call with ${esc(hFirst(busy[0].prospect))} is being reviewed. It takes a few seconds.` : 'Your calls are saved, and the transcripts are there.'}</p></div></div>`;
}

function reviewScreen(arg) {
  const R = resR(); if (!R.calls[res.call]) res.call = Object.keys(R.calls)[0];
  if (arg === 'all') return everythingScreen(R);
  if (R.live && !R.S.graded.length) return rsWaiting(R);
  const M = rsMoments(R), i = Math.min(M.length, Math.max(1, +arg || 1)) - 1, m = M[i];
  const offline = !R.live && window.MAYBE_HOUR && MAYBE_HOUR.calls().length;
  return `<div class="screen room rs ${m.tone} m-${i + 1}"><nav class="rs-bars" aria-label="Moments">${M.map((_, k) => `<a href="#results${k ? '-' + (k + 1) : ''}" class="${k <= i ? 'f' : ''}" aria-label="Moment ${k + 1} of ${M.length}" ${k === i ? 'aria-current="step"' : ''}></a>`).join('')}</nav>
    ${R.live ? '' : `<div class="rs-sample"><span class="rm-ai">Sample hour</span>${offline ? `<button data-rretry="all">Your own review could not load. Try again</button>` : ''}</div>`}${m.html}</div>`;
}

/* ---------- everything behind the moments ---------- */
function everythingScreen(R) {
  const C = R.calls[res.call], wait = resStatus(R);
  return `<div class="screen rs-all r-split"><header class="rs-allh"><h1>Everything from your hour</h1><p data-quiet>Pick a person, then press any line to hear it.${R.live ? '' : ' <span class="rm-ai">Sample hour</span>'}</p></header>
    <div class="rs-pick" role="tablist">${Object.entries(R.calls).map(([k, X]) => { const on = k === res.call; return `<button role="tab" aria-selected="${on}" class="${on ? 'on' : ''}" data-rcall="${esc(k)}"><span class="rs-pf"><i data-peep="${X.buyer}" data-key="pick-${esc(k.split(' ')[0] + k.split(' ')[1])}" data-cls="rs-pp ${on ? '' : 'tint'}"></i></span><b>${esc(rsFirst(X))}</b><span>${X.coaching ? 'Your 1:1' : rsOutcome(X)}${X.len ? `, ${rsT(X.len)}` : ''}</span></button>`; }).join('')}</div>
    ${wait ? `<div class="r-statusbox">${wait}</div>` : ''}
    <div class="rs-cols"><div class="rs-talk">${C.live ? resLivePlayer(C) : resPlayer(C)}${resTranscript(C)}</div>
     <section class="rs-side"><div class="rm-tabs">${Object.keys(R_TABS).map(x => `<button class="${x === res.tab ? 'on' : ''}" data-rtab="${x}">${R_TABS[x]}</button>`).join('')}</div>${resPanel()}</section></div></div>`;
}

/* is there really a recording to hear? asked once per call, so the button never promises a sound that is not there */
const rsSound = {};
function rsProbe(key, C) {
  const r = C && C.live && C.live.detail.recording; if (!r) return false;
  if (!(r.id in rsSound)) { rsSound[r.id] = false; MAYBE_HOUR.audioUrl(C.live).then(u => { rsSound[r.id] = !!u; if (u) ROOM.island(); }).catch(() => { }); }
  return rsSound[r.id];
}

/* ---------- hearing a moment ---------- */
/* With a recording: the real voices, and the two characters move with them. Without one: the same exchange, acted without sound. */
function rsStop() { rs.tok++; rs.play = null; if (resA.el && !resA.el.paused) resA.el.pause(); document.querySelectorAll('[data-say].on').forEach(x => x.classList.remove('on')); ROOM.island(); }
async function rsPlay(p) {
  const R = resR(), C = R.calls[p.key]; if (!C) return; rsStop();
  const tok = rs.tok, L = C.lines, first = L[p.lines[0]], lastI = p.lines[p.lines.length - 1];
  const start = rSecs(first[0]), next = L[lastI + 1], end = next ? rSecs(next[0]) : rSecs(L[lastI][0]) + speakDur(L[lastI][2]) + 1;
  track('results.moment', { call: p.key, at: first[0] });
  let url = null;
  if (C.live && C.live.detail.recording) { res.call = p.key; url = await MAYBE_HOUR.audioUrl(C.live).catch(() => null); if (tok !== rs.tok) return; }
  const light = who => document.querySelectorAll('[data-say]').forEach(x => x.classList.toggle('on', x.dataset.say === who));
  rs.play = { who: 'listen', level: () => 0 }; ROOM.island();
  if (url) {
    const a = resAudio(); if (resA.key !== C.live.detail.recording.id || a.src !== url) { resA.key = C.live.detail.recording.id; resA.url = url; a.src = url; }
    const lvl = ROOM.listen(a);
    try { if (a.readyState < 1) await new Promise(ok => { a.addEventListener('loadedmetadata', ok, { once: true }); setTimeout(ok, 1500); }); a.currentTime = start; await a.play(); } catch { url = null; }
    if (tok !== rs.tok) return;
    if (url) {
      rs.play.level = lvl;
      const step = () => {
        if (tok !== rs.tok) return; if (a.currentTime >= end || a.ended) { rsStop(); return; }
        const i = p.lines.filter(k => rSecs(L[k][0]) <= a.currentTime + .05).pop() ?? p.lines[0], who = L[i][1] === 'You' ? 'you' : 'them';
        if (rs.play.who !== who) { rs.play.who = who; light(who); } setTimeout(step, 80);
      };
      step(); return;
    }
  }
  for (const k of p.lines) {
    const who = L[k][1] === 'You' ? 'you' : 'them'; rs.play = { who, level: () => ROOM.fake(performance.now() / 1000) }; light(who);
    await new Promise(ok => setTimeout(ok, Math.min(7, speakDur(L[k][2])) * 1000)); if (tok !== rs.tok) return;
    rs.play = { who: 'think', level: () => 0 }; await new Promise(ok => setTimeout(ok, 380)); if (tok !== rs.tok) return;
  }
  rsStop();
}

const rsAt = arg => Math.max(1, +arg || 1);
const rsHash = k => '#results' + (k > 1 ? '-' + k : '');
const rsClick = SCREENS.results.click, rsEnter = SCREENS.results.enter;
Object.assign(SCREENS.results, {
  render: reviewScreen,
  enter(arg) { rs.tok++; rs.play = null; rsEnter(arg); if (arg !== 'all') track('results.moment_open', { n: rsAt(arg) }); },
  tone(arg) { const R = resR(); if (arg === 'all') return 'paper'; if (R.live && !R.S.graded.length) return 'lav'; const M = rsMoments(R); return M[Math.min(M.length, rsAt(arg)) - 1].tone; },
  voice: () => rs.play ? { who: rs.play.who, level: rs.play.level() } : { who: 'listen', level: 0 },
  island(arg) {
    const R = resR();
    if (arg === 'all') return ISL.home + ISL.act('Back to the moments', 'href="#results"', { sec: true }) + ISL.act(R.live ? 'Download transcripts' : 'Download recordings', 'data-rdl', { icon: 'rdl' });
    const all = ISL.act('See everything', 'href="#results-all"', { sec: true });
    if (R.live && !R.S.graded.length) return ISL.home + (R.S.calls.some(c => c.status === 'error') ? ISL.act('Try again', 'data-rretry="all"') : ISL.text('Reviewing…')) + ISL.act('Read the transcripts', 'href="#results-all"', { sec: true });
    const M = rsMoments(R), i = Math.min(M.length, rsAt(arg)), m = M[i - 1], last = i === M.length;
    const go = (k, icon, label) => k < 1 || k > M.length ? ISL.btn(icon, label, 'disabled', { cls: 'solid' }) : ISL.btn(icon, label, `href="${rsHash(k)}"`, { cls: 'solid' });
    const hasSound = m.play && rsProbe(m.play.key, R.calls[m.play.key]);
    const act = m.play ? ISL.act(rs.play ? 'Stop' : hasSound ? 'Hear this moment' : 'Replay this moment', `data-rsplay="${i}"`, { icon: rs.play ? 'pause' : 'play' }) : last ? ISL.act('See everything', 'href="#results-all"') : ISL.act('Next', `href="${rsHash(i + 1)}"`);
    return ISL.home + go(i - 1, 'left', 'Moment before') + ISL.text(`${i} of ${M.length}`) + go(i + 1, 'right', 'Next moment') + (last ? '' : all) + act;
  },
  click(t, ds) {
    if ('rsplay' in ds) { if (rs.play) rsStop(); else { const m = rsMoments(resR())[+ds.rsplay - 1]; if (m && m.play) rsPlay(m.play); } return true; }
    /* a pushback on moment 2 opens the call at that line */
    if ('rjump' in ds && t.closest('.rs')) { const [call, at] = ds.rjump.split('|'); res.call = call; rs.jump = at; location.hash = 'results-all'; return true; }
    return rsClick(t, ds);
  },
});
/* arriving at "everything" from a moment: go to the line and play it */
addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#results')) { if (rs.play) rsStop(); return; }
  if (location.hash === '#results-all' && rs.jump) { const at = rs.jump; rs.jump = null; setTimeout(() => { const i = resR().calls[res.call].lines.findIndex(l => l[0] === at); if (i >= 0) resSeekTo(i, true); }, 700); }
});
addEventListener('keydown', e => {
  if (!/^#results(-\d)?$/.test(location.hash) || !$('#map').hidden || e.target.matches('input,textarea,select') || !/^Arrow(Left|Right)$/.test(e.key)) return;
  const n = document.querySelectorAll('.rs-bars a').length, k = rsAt(location.hash.split('-')[1]) + (e.key === 'ArrowRight' ? 1 : -1);
  if (k >= 1 && k <= n) location.hash = rsHash(k);
});
