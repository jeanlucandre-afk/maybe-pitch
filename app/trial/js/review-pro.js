/* MAYBE trial · the student's review, as five findings, one per page (#results, #results-2 … #results-5), and the full record
   (#results-all). js/results.js keeps the data (resR), the recording, the transcript and the tabs; this file only lays it out.
   SPEC.md rules: no score for the student, every finding says where it comes from, the meetings stay apart from the feedback, the
   sample hour says so. The headlines are fixed sentences chosen by rule; nothing on these pages is written by AI. */
const rs = { play: null, tok: 0, jump: null };
const rsFirst = C => ((people()[C.buyer] || {}).name || '').split(' ')[0];
const rsCalls = R => Object.entries(R.calls).filter(([, C]) => !C.coaching);
const rsT = t => String(t).replace(/^0(\d:)/, '$1');
const rsStrip = x => String(x).replace(/^["“]|["”]$/g, '');
const rsCurly = x => esc(String(x).replace(/["“]([^"”]*)["”]/g, '‘$1’').replace(/(\w)'(\w)/g, '$1’$2'));
const rsQ = x => `“${rsCurly(x)}”`;
const rsNames = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const rsNo = key => (key.match(/\d+/) || [''])[0];

/* the lines of a call with a beginning and an end, in seconds */
function rsTurns(C) {
  const L = C.lines, D = C.live ? C.live.detail.turns : null;
  return L.map((l, i) => { const from = rSecs(l[0]), next = L[i + 1] ? rSecs(L[i + 1][0]) : Infinity, end = D && D[i] && D[i].endMs ? D[i].endMs / 1000 : from + speakDur(l[2]); return { i, you: l[1] === 'You', from, to: Math.max(from + .6, Math.min(next, end)), who: l[1], text: l[2], mark: l[3], tag: l[4] }; });
}
/* the question that opened the conversation: a line of yours the checks marked as good, with a question in it, and the longest answer */
function rsTurn(R) {
  let best = null;
  rsCalls(R).forEach(([key, C]) => C.lines.forEach((l, i) => {
    const a = C.lines[i + 1]; if (l[1] !== 'You' || l[3] !== 'good' || !l[2].includes('?') || !a || a[1] === 'You') return;
    const n = a[2].split(/\s+/).length; if (!best || n > best.n) best = { key, C, i, n };
  }));
  return best;
}
/* did a call end with a meeting: the grade's own outcome; on the sample hour, its "Next step" line */
function rsOutcome(C) {
  if (C.live) return C.grade ? { booked: 'Meeting booked', advanced: 'Moved forward', not_advanced: 'No next step' }[C.grade.outcome.label] : 'Being reviewed';
  const l = C.lines.filter(x => /^Next step/.test(x[4] || '')).pop(); return l && l[3] === 'good' ? 'Meeting booked' : 'No next step';
}
const rsBooked = C => rsOutcome(C) === 'Meeting booked';
const rsTag = (t, k) => `<span class="rp-tag ${k}">${t}</span>`;

/* is there really a recording to hear? asked once per call, so the button never promises a sound that is not there */
const rsSound = {};
function rsProbe(C) {
  const r = C && C.live && C.live.detail.recording; if (!r) return false;
  if (!(r.id in rsSound)) { rsSound[r.id] = false; MAYBE_HOUR.audioUrl(C.live).then(u => { rsSound[r.id] = !!u; if (u && location.hash.startsWith('#results')) resRepaint(); }).catch(() => { }); }
  return rsSound[r.id];
}

/* ---------- the evidence of a finding: the call on two lines, the moment marked, and the words around it ---------- */
function rsEvidence(R, key, lines, { context = 1 } = {}) {
  const C = R.calls[key], Ts = rsTurns(C), len = Math.max(rClip(C), Ts.length ? Ts[Ts.length - 1].to : 0), P = people()[C.buyer] || {}, a = lines[0], b = lines[lines.length - 1], from = Ts[a].from, to = Ts[b].to;
  const show = Ts.slice(Math.max(0, a - context), b + 1 + (lines.length === 1 ? 1 : 0)), sound = rsProbe(C), on = rs.play && rs.play.key === key;
  return `<section class="p-card rp-ev"><header>${av(C.buyer, 36)}<div><h2>Call ${rsNo(key)} with ${esc(P.name || rsFirst(C))}</h2><p>${esc(P.role || '')} at ${esc(P.co || '')}, AI buyer. ${rsT(C.len)} long.</p></div>
      <button class="btn ${sound ? '' : 'ghost'}" data-rsplay="${esc(key)}|${lines.join(',')}" ${sound ? '' : 'disabled'}>${ic(on ? 'pause' : 'play', 15)}${on ? 'Stop' : sound ? `Listen, ${mmss(from)} to ${mmss(to)}` : 'No recording for this call'}</button></header>
    ${PRO.lanes(Ts, len, { focus: [from, to], buyer: rsFirst(C) })}
    <ol class="rp-lines">${show.map(t => `<li class="${lines.includes(t.i) ? 'key' : ''} ${t.you ? 'you' : ''}" data-say="${t.i}"><time>${mmss(t.from)}</time><b>${t.you ? 'You' : esc(t.who)}</b><p>${rsCurly(t.text)}${t.tag && lines.includes(t.i) ? `<small class="${t.mark}">${ic(t.mark === 'good' ? 'check' : 'flag', 13)}${esc(t.tag)}</small>` : ''}</p></li>`).join('')}</ol>
    <footer><a href="#results-all" data-rsopen="${esc(key)}|${C.lines[a][0]}">Read the whole call</a></footer></section>`;
}

/* the findings of this hour: { short, title, lead, body, src } */
function rsFindings(R) {
  const ai = !R.live || R.S.graded.some(c => c.grade.provenance.grade === 'AI review'), src = ai ? PV.ai : PV.rule, calls = rsCalls(R), out = [];
  const t = rsTurn(R);
  if (t) {
    const at = rsT(t.C.lines[t.i][0]), who = rsFirst(t.C), what = t.C.lines[t.i][4];
    out.push({ short: 'What opened the conversation', title: `Your question at ${at} got ${who} to open up`, lead: `It drew ${who}’s longest answer to one of your questions${what ? `, and it met a check we look for: ${esc(what.charAt(0).toLowerCase() + what.slice(1))}` : ''}.`, body: rsEvidence(R, t.key, [t.i, t.i + 1]), src: `${src} marks the line. ${PV.rule} picks it: the good question with the longest answer.` });
  }
  /* Katrin's advice: one pushback per call, and whether you asked first */
  const push = calls.map(([key, C]) => {
    const o = (R.objections || []).filter(x => x[3] === key)[0], s = C.live ? C.grade && C.grade.coach.status : o ? (o[2] === 'Handled' ? 'met' : 'missed') : null;
    return { key, C, o, asked: s === 'met' ? 1 : s === 'missed' ? 0 : null };
  }), seen = push.filter(p => p.o);
  if (seen.length) {
    const after = push.filter(p => p.C.buyer !== 'jonas' && p.asked !== null), did = after.filter(p => p.asked), before = push[0] && push[0].C.buyer === 'jonas' && push[0].asked;
    const title = !after.length ? 'Katrin’s advice has not been tested yet' : did.length ? `After Katrin’s advice, you asked first in ${did.length} of ${after.length} ${after.length === 1 ? 'call' : 'calls'}` : 'After Katrin’s advice, you still answered first';
    out.push({ short: 'Using Katrin’s advice', title, lead: `The advice: ${esc(T.managerFeedback.text.charAt(0).toLowerCase() + T.managerFeedback.text.slice(1))}${before ? ' You had already done it with Jonas.' : ''}`,
      body: `<section class="p-card rp-tbl"><table><thead><tr><th>Call</th><th>The buyer pushed back</th><th>What you did</th><th>Asked first</th><th><span class="sr">Moment</span></th></tr></thead><tbody>${seen.map(p => `<tr><td><span class="rp-who">${av(p.C.buyer, 30)}<span><b>${esc(rsFirst(p.C))}</b><small>${p.C.buyer === 'jonas' ? 'Before the advice' : 'After the advice'}</small></span></span></td><td>${rsQ(rsStrip(p.o[0]))}</td><td>${rsCurly(p.o[1])}</td><td>${p.asked === null ? '–' : p.asked ? rsTag('Yes', 'good') : rsTag('Not yet', 'miss')}</td><td><a href="#results-all" data-rsopen="${esc(p.key)}|${p.o[4]}">${rsT(p.o[4])}</a></td></tr>`).join('')}</tbody></table></section>`,
      src: `${src} finds the first pushback in each call and the line that follows it.` });
  }
  /* what was agreed: counted by rule, apart from the feedback */
  const n = calls.filter(([, C]) => rsBooked(C)).length;
  out.push({ short: 'What was agreed', title: n ? `${n} of ${calls.length} ${calls.length === 1 ? 'call' : 'calls'} ended with a meeting` : 'No call ended with a meeting', lead: 'Counted from what was said on the calls. The result never changes your feedback.',
    body: `<section class="p-card rp-tbl"><table><thead><tr><th>Call</th><th>Result</th><th>What was agreed</th><th>Length</th></tr></thead><tbody>${calls.map(([, C]) => { const g = C.grade, l = C.live ? null : C.lines.filter(x => /^Next step/.test(x[4] || '')).pop(); return `<tr><td><span class="rp-who">${av(C.buyer, 30)}<span><b>${esc(rsFirst(C))}</b><small>${esc((people()[C.buyer] || {}).co || '')}</small></span></span></td><td>${rsTag(rsOutcome(C), rsBooked(C) ? 'good' : 'none')}</td><td>${g ? esc(String(g.outcome.text).replace(/ · /g, ', ')) : l ? rsQ(l[2]) : '–'}</td><td>${rsT(C.len)}</td></tr>`; }).join('')}</tbody></table></section>`,
    src: `${PV.rule} A meeting counts when a day and a time were agreed out loud.` });
  /* one thing to practise */
  const im = (R.improve || []).find(x => x[0] === R.practise) || (R.improve || [])[0], C4 = im && R.calls[im[1]], i4 = C4 ? C4.lines.findIndex(l => l[0] === im[2]) : -1;
  out.push({ short: 'What to practise', title: `Practise next: ${esc(R.practise.charAt(0).toLowerCase() + R.practise.slice(1)).replace(/\.$/, '')}`, lead: im && im[0] !== R.practise ? `Where it would have helped: ${esc(im[0].charAt(0).toLowerCase() + im[0].slice(1))}.` : R.practiseFrom ? `The check it comes from: ${esc(R.practiseFrom.charAt(0).toLowerCase() + R.practiseFrom.slice(1))}. Of the ones you missed, it weighs the most.` : 'The one change that would help most in your next call.',
    body: i4 >= 0 ? rsEvidence(R, im[1], [i4]) : '', src: `${src} reads the checks. ${PV.rule} picks the missed one that weighs the most.` });
  /* the record */
  out.push({ short: 'Your record', title: 'Your record of this hour', lead: `This review is only for you. Plotline’s hiring team sees the same ${R.live ? 'transcripts' : 'recordings'} and notes, and a person there decides whether to invite you.`,
    body: `<section class="p-card rp-rec"><dl class="p-facts"><div><dt>Trial</dt><dd>Sales development representative at Plotline, a made-up company</dd></div><div><dt>Date</dt><dd>${R.live ? new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Sample hour'}</dd></div><div><dt>Calls</dt><dd>${calls.map(([, C]) => `${esc((people()[C.buyer] || {}).name || '')}, ${rsT(C.len)}`).join('<br>')}</dd></div><div><dt>Result</dt><dd>${n} ${n === 1 ? 'meeting' : 'meetings'} booked</dd></div><div><dt>People</dt><dd>The buyers and Katrin are AI. Your words are your own.</dd></div></dl>
      <footer><button class="btn ghost" data-rdl>${ic('rdl', 15)}Download ${R.live ? 'transcripts' : 'recordings'}</button><a class="btn ghost" href="#results-all">Open the full record</a></footer></section>`, src: '' });
  return out;
}

const rsHash = k => '#results' + (k > 1 ? '-' + k : ''), rsAt = arg => Math.max(1, +arg || 1);
function rsNav(R, F, i) {
  return `<nav class="rp-nav" aria-label="Your review"><h2>Your hour at Plotline</h2><p>${rsCalls(R).length} ${rsCalls(R).length === 1 ? 'call' : 'calls'}${R.live ? '' : ' <span class="rm-ai">Sample hour</span>'}</p>
    <ol>${F.map((f, k) => `<li><a href="${rsHash(k + 1)}" class="${k + 1 === i ? 'on' : ''}" ${k + 1 === i ? 'aria-current="page"' : ''}><i>${k + 1}</i>${f.short}</a></li>`).join('')}</ol><a class="rp-all ${i === 0 ? 'on' : ''}" href="#results-all">${ic('note', 16)}Full transcripts and checks</a></nav>`;
}
/* Before the hour is done there is nothing to show, on purpose (SPEC: no scores or "you did well" mid-hour). Say so plainly. */
function rsLocked(H) {
  const nx = PRO.next();
  const rows = H.pids.map((p, k) => { const ph = H.phase(p), st = ph === 'logged' ? 'done' : p === (H.open || H.next) ? 'now' : 'todo'; return `<li>${PRO.mark(st)}${av(p, 32)}<span><b>Call ${k + 1}: ${esc(T.prospects[p].name)}</b><small>${st === 'done' ? 'Done and logged in the CRM' : ph === 'wrap' ? 'Ended, not logged yet' : ph === 'live' || ph === 'ringing' ? 'In progress' : st === 'now' ? 'Your next call' : 'Not started'}</small></span></li>`; }).join('');
  return `<div class="screen pro review locked">${PRO.head('Results', 'Your review of the hour: what went well, what to practise next, and the exact moment behind each point.')}
    <div class="rl-grid"><section class="p-card rl"><header class="rl-t"><span class="rl-i">${ic('padlock', 22)}</span><div><h2>Results open after your ${H.total} calls</h2><p>${H.done ? `You have done ${H.done} of ${H.total}.` : 'You have not made a call yet.'} ${H.left === 1 ? 'One call' : H.left + ' calls'} to go.</p></div></header>
      <ol class="rl-calls">${rows}</ol>
      <p class="rl-why"><b>Why not after each call?</b> During the hour MAYBE shows no scores and no feedback, on purpose: you handle each call on your own, as on a first day at work. The one exception is the single piece of advice Katrin gives you in your 1:1, after call 1.</p>
      <footer><a class="btn" href="${nx.href}">${nx.label}</a></footer></section>
     <section class="p-card rl-what"><header><h2>What you will find here</h2></header><ol><li><span><b>What opened the conversation</b>The question of yours that got a buyer talking, with the lines around it.</span></li><li><span><b>Using Katrin’s advice</b>Whether you asked first when a buyer pushed back, call by call.</span></li><li><span><b>What was agreed</b>Which calls ended with a meeting. Counted apart from any score.</span></li><li><span><b>What to practise next</b>One thing, with the moment it comes from.</span></li><li><span><b>Your record</b>Every transcript and check, each marked Rule-based or AI review.</span></li></ol></section></div>
    <p class="p-note rl-p">Presenting MAYBE? <button class="p-link" data-mapdo="fill">Load a sample hour</button> to show a finished review without making the calls. It is also under Presenter, top right.</p></div>`;
}
function reviewScreen(arg) {
  const H = PRO.hour(); if (!H.unlocked) return rsLocked(H);
  const R = resR(); if (!R.calls[res.call]) res.call = Object.keys(R.calls)[0];
  const waiting = R.live && !R.S.graded.length, F = waiting ? [] : rsFindings(R);
  if (arg === 'all' || waiting) return recordScreen(R, F, waiting && arg !== 'all');
  const i = Math.min(F.length, rsAt(arg)), f = F[i - 1];
  const step = `<nav class="rp-step" aria-label="Findings">${i > 1 ? `<a class="btn ghost" href="${rsHash(i - 1)}">${ic('left', 16)}Previous</a>` : ''}<span>${i} of ${F.length}</span>${i < F.length ? `<a class="btn" href="${rsHash(i + 1)}">Next finding${ic('right', 16)}</a>` : `<a class="btn" href="#results-all">Open full transcripts and checks</a>`}</nav>`;
  return `<div class="screen pro review">${RS_HEAD(R)}<div class="rp-grid">${rsNav(R, F, i)}<div class="rp-main"><p class="p-mut">Finding ${i} of ${F.length}</p><h2 class="rp-h">${f.title}</h2><p class="rp-lead">${f.lead}</p>${f.body}${f.src ? `<p class="p-note">${f.src}</p>` : ''}${step}</div></div></div>`;
}
const RS_HEAD = R => PRO.head('Results', `Your review of the hour${R.live ? '' : ' <span class="rm-ai">Sample hour</span>'}: the findings one by one, each with the moment and the words behind it, and the full transcripts.`);
/* everything behind the findings */
function recordScreen(R, F, waiting) {
  const C = R.calls[res.call], wait = resStatus(R);
  const retry = waiting && R.S.calls.some(c => c.status === 'error') ? '<p><button class="btn" data-rretry="all">Try again</button></p>' : '';
  return `<div class="screen pro review r-split">${RS_HEAD(R)}<div class="rp-grid">${F.length ? rsNav(R, F, 0) : `<nav class="rp-nav"><h2>Your hour at Plotline</h2><p>Your calls are being reviewed.</p></nav>`}<div class="rp-main wide"><h2 class="rp-h">${waiting ? 'Your calls are being reviewed' : 'Full transcripts and checks'}</h2><p class="rp-lead">Choose a call. Press a line to hear it${R.live ? '' : ' (the sample hour has no sound)'}.</p>
    ${wait ? `<div class="r-statusbox">${wait}</div>${retry}` : ''}
    <div class="rp-pick">${Object.entries(R.calls).map(([k, X]) => `<button class="${k === res.call ? 'on' : ''}" data-rcall="${esc(k)}" aria-pressed="${k === res.call}">${av(X.buyer, 30)}<span><b>${esc(rsFirst(X))}</b><small>${X.coaching ? 'Your 1:1' : rsOutcome(X)}${X.len ? `, ${rsT(X.len)}` : ''}</small></span></button>`).join('')}</div>
    <div class="rp-cols"><section class="p-card rp-talk">${C.live ? resLivePlayer(C) : resPlayer(C)}${resTranscript(C)}</section><section class="p-card rp-side"><div class="rm-tabs">${Object.keys(R_TABS).map(x => `<button class="${x === res.tab ? 'on' : ''}" data-rtab="${x}">${R_TABS[x]}</button>`).join('')}</div>${resPanel()}</section></div></div></div></div>`;
}

/* ---------- hearing a finding: the recording, from the first line to the last ---------- */
function rsStop() { rs.tok++; rs.play = null; if (resA.el && !resA.el.paused) resA.el.pause(); }
async function rsPlay(key, lines) {
  const C = resR().calls[key]; if (!C || !C.live) return; rsStop();
  const tok = rs.tok, Ts = rsTurns(C), from = Ts[lines[0]].from, to = Ts[lines[lines.length - 1]].to + .2;
  track('results.moment', { call: key, at: C.lines[lines[0]][0] });
  res.call = key; const url = await MAYBE_HOUR.audioUrl(C.live).catch(() => null); if (!url || tok !== rs.tok) return;
  const a = resAudio(); if (a.src !== url) { resA.key = C.live.detail.recording.id; resA.url = url; a.src = url; }
  rs.play = { key };
  try { if (a.readyState < 1) await new Promise(ok => { a.addEventListener('loadedmetadata', ok, { once: true }); setTimeout(ok, 1500); }); a.currentTime = from; await a.play(); } catch { rs.play = null; return; }
  if (tok !== rs.tok) return; resRepaint();
  const step = () => {
    if (tok !== rs.tok) return; if (a.currentTime >= to || a.ended) { rsStop(); resRepaint(); return; }
    const now = Ts.filter(t => t.from <= a.currentTime + .05).pop();
    document.querySelectorAll('.rp-lines [data-say]').forEach(x => x.classList.toggle('now', now && +x.dataset.say === now.i));
    setTimeout(step, 90);
  };
  step();
}

const rsClick = SCREENS.results.click, rsEnter = SCREENS.results.enter;
Object.assign(SCREENS.results, {
  render: reviewScreen, tone: 'paper',
  enter(arg) { rs.tok++; rs.play = null; rsEnter(arg); if (arg !== 'all') track('results.moment_open', { n: rsAt(arg) }); },
  island: () => '',
  click(t, ds) {
    if ('rsplay' in ds) { const [key, l] = ds.rsplay.split('|'); if (rs.play) { rsStop(); resRepaint(); } else rsPlay(key, l.split(',').map(Number)); return true; }
    if ('rsopen' in ds) { const [call, at] = ds.rsopen.split('|'); res.call = call; rs.jump = at; return true; }
    return rsClick(t, ds);
  },
});
/* arriving at the record from a finding: go to that line */
addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#results')) { if (rs.play) rsStop(); return; }
  if (location.hash === '#results-all' && rs.jump) { const at = rs.jump; rs.jump = null; setTimeout(() => { const i = resR().calls[res.call].lines.findIndex(l => l[0] === at); if (i >= 0) { resSeekTo(i, true); const l = document.querySelectorAll('.r-line')[i]; if (l) l.scrollIntoView({ block: 'center' }); } }, 400); }
});
addEventListener('keydown', e => {
  if (!/^#results(-\d)?$/.test(location.hash) || !$('#map').hidden || e.target.matches('input,textarea,select') || !/^Arrow(Left|Right)$/.test(e.key)) return;
  const n = document.querySelectorAll('.rp-nav ol a').length, k = rsAt(location.hash.split('-')[1]) + (e.key === 'ArrowRight' ? 1 : -1);
  if (k >= 1 && k <= n) location.hash = rsHash(k);
});
