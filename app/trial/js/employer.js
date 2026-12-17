/* MAYBE trial · employer views: cohort (#employer) and candidate profile (#candidate-<id>, #candidate-live).
   Audience: the hiring manager. Everything the candidate doesn't see: cohort comparison, would-hire notes, coachability
   against the cohort, the hidden activity timeline and the synthetic market review. Flow: compare → evidence → a person invites. */
IC.estar = 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z';
IC.eclip = 'M9 4h6v3H9zM7 5H5v16h14V5h-2';
IC.edoor = 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10';

const emp = { sort: 'rank', dir: 1, f: new Set(), sel: new Set(), bulk: false };
/* standing: a rule-based composite of the AI skill scores plus coachability, so the hiring team can see who did the task best.
   It ranks the students on this page; it never decides. */
const eScore = c => Math.round(avg(c.h) * .45 + avg(c.so) * .35 + Math.max(0, c.q[2] - c.q[0]) * 4);
const eRanked = () => eAll().slice().sort((a, b) => eScore(b) - eScore(a));
const eRank = c => eRanked().findIndex(x => x.id === c.id) + 1;
const eAbove = c => c.h.filter((v, i) => v > T.cohortMedian.h[i]).length + c.so.filter((v, i) => v > T.cohortMedian.so[i]).length;
const ecand = { id: '', t: 0, pick: -1, playing: false, invite: false, sent: '' };
const E_LANES = ['Prep', 'Calls', 'Katrin', 'Inbox', 'CRM', 'Flags'];
const eSec = s => { if (typeof s === 'number') return s; const [m, x] = String(s).split(':').map(Number); return m * 60 + (x || 0); };
const eMm = n => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}`;
const eFirst = c => c.n.split(' ')[0];

/* status (shortlist / invited / not now) is the employer's own decision: kept for this browser session */
const eStat = () => { try { return JSON.parse(sessionStorage.getItem('maybe-emp-status') || '{}'); } catch { return {}; } };
const eSetStat = (id, v) => { const s = eStat(); if (v) s[id] = v; else delete s[id]; try { sessionStorage.setItem('maybe-emp-status', JSON.stringify(s)); } catch { } };
const eStatChip = id => { const v = eStat()[id]; return v === 'invited' ? '<span class="e-st inv">Next round</span>' : v === 'short' ? '<span class="e-st sh">Shortlisted</span>' : v === 'notnow' ? '<span class="e-st nn">Not now</span>' : '<span class="e-st">To review</span>'; };

/* ---------- the hidden activity log → timeline events ---------- */
function eFromSample(c) {
  const pn = id => ((people()[id] || {}).name || id).split(' ')[0];
  return c.tl.map(([at, k, a, b]) => {
    const s = eSec(at);
    switch (k) {
      case 'sheet': return { at: s, dur: a, k, lane: 'Prep', label: 'Read the product sheet', detail: `${eMm(a)} on it` };
      case 'video': return { at: s, dur: a, k, lane: 'Prep', label: 'Welcome video from Katrin', detail: b };
      case 'quiz': return { at: s, k, lane: 'Prep', label: 'Onboarding check', detail: `${b ? 'Right' : 'Wrong'} answer after ${a} s` };
      case 'note': return { at: s, dur: a, k, lane: 'Prep', label: 'Opened Sam\'s handover note', detail: `${a} s reading the previous rep's notes` };
      case 'visit': return { at: s, k, lane: 'Prep', label: 'Saw Tom\'s pricing-page visit', detail: 'Opened the CRM activity feed for Nordlicht' };
      case 'dial': return { at: s, k, lane: 'Calls', label: 'First dial', detail: `${eMm(s)} after the hour started` };
      case 'call': return { at: s, dur: a, k, lane: 'Calls', label: `Call with ${pn(b)}`, detail: `${eMm(a)} long` };
      case 'oneone': return { at: s, dur: a, k, lane: 'Katrin', label: '1:1 with Katrin', detail: `${eMm(a)} · AI manager` };
      case 'help': return { at: s, k, lane: 'Katrin', label: 'Asked Katrin for help', detail: `"${a}"` };
      case 'curve': return { at: s, k, lane: 'Inbox', label: 'Tom\'s price email arrived', detail: 'Curveball: "Is this even worth it for nine people?"' };
      case 'reply': return { at: s, k, lane: 'Inbox', label: 'Replied to Tom', detail: `"${a}"` };
      case 'log': return { at: s, k, lane: 'CRM', label: 'Logged in the CRM', detail: a };
      case 'away': return { at: s, dur: a, k, lane: 'Flags', label: 'Left the trial tab', detail: `${a} s away` };
      case 'paste': return { at: s, k, lane: 'Flags', label: 'Pasted text', detail: a };
      case 'end': return { at: s, k, lane: 'Calls', label: 'Finished the hour', detail: '' };
    }
    return null;
  }).filter(Boolean);
}
/* live: real events from TRIAL_LOG (this browser), ignoring presenter navigation to results/employer */
function eLiveLog() {
  const log = (window.TRIAL_LOG ? TRIAL_LOG.read() : []).filter(e => !/^(results|employer|candidate)/.test(e.route || '') && !(e.type === 'route' && /^(results|employer|candidate)/.test(e.to || '')));
  return log.filter(e => e.type !== 'route').length ? log : null;
}
function eFromLog(log) {
  const ev = [], t0 = log[0].at; let away = null, dialed = false;
  const q = t => t ? `"${String(t).slice(0, 90)}"` : '';
  const skip = /^(route|mic\.|doc\.step|quiz\.shown|call\.whisper_open|call\.summary|call\.connected|manager\.toast|manager\.feedback|debrief\.(mic|camera|captions|probe|end))/;
  for (const e of log) {
    const s = Math.max(0, e.at - t0), ty = e.type || '', sub = ty.split('.').slice(1).join(' ') || ty;
    if (skip.test(ty)) continue;
    const P = (k, lane, label, detail = '', dur) => ev.push({ at: s, k, lane, label, detail, dur });
    if (ty === 'hour.start') P('end', 'Calls', 'Hour clock started', e.onboardingSecs != null ? `after ${eMm(e.onboardingSecs)} of onboarding` : '');
    else if (ty.startsWith('video.')) P('video', 'Prep', `Welcome video: ${sub}`, e.watched != null ? `watched ${eMm(e.watched)}${e.of ? ' of ' + eMm(e.of) : ''}${e.pauses ? ` · ${e.pauses} pauses` : ''}` : '');
    else if (ty.startsWith('quiz.')) P('quiz', 'Prep', ty === 'quiz.skipped' ? 'Skipped the onboarding check' : 'Answered the onboarding check', e.secs != null ? `after ${e.secs} s` : '');
    else if (/^doc\.handoff/.test(ty)) P('note', 'Prep', ty.endsWith('open') ? `Opened Sam's handover: ${e.account || ''}` : 'Read Sam\'s handover notes', e.secs != null ? `${e.secs} s` : '');
    else if (ty === 'doc.consent') P('sheet', 'Prep', 'Agreed to recording and review', e.secs != null ? `after ${e.secs} s` : '');
    else if (/^(doc|sheet|product)\./.test(ty)) P('sheet', 'Prep', 'Read the product sheet', [e.secs != null ? `${e.secs} s` : '', e.depth != null ? `scrolled ${e.depth}%` : ''].filter(Boolean).join(' · '));
    else if (ty === 'crm.view') { const v = String(e.view || ''); if (/note|sam|hand|activ/i.test(v)) P('note', 'Prep', 'Opened prior notes', v); else if (/pric|visit/i.test(v)) P('visit', 'Prep', 'Saw the pricing visit', v); else P('log', 'CRM', `Opened ${v || 'a CRM page'}`); }
    else if (ty === 'call.whisper') P('help', 'Katrin', 'Whispered to Katrin mid-call', q(e.text));
    else if (ty === 'call.disposition') P('log', 'CRM', 'Logged the call outcome', [e.outcome, e.notesCoverage ? `notes cover ${e.notesCoverage.covered.length}/${e.notesCoverage.of} facts` : ''].filter(Boolean).join(' · '));
    else if (ty === 'call.log_attempt') { if (!e.ok) P('log', 'CRM', 'Tried to log with missing fields', (e.errors || []).join(', ')); }
    else if (ty.startsWith('call.')) { const first = !dialed && /dial|start/.test(ty); if (first) dialed = true; P(first ? 'dial' : 'call', 'Calls', first ? 'First dial' : `Call: ${sub.replace('_', ' ')}${e.on != null ? (e.on ? ' on' : ' off') : ''}`, first ? `${eMm(s)} into the session` : e.by ? `ended by ${e.by}` : ''); }
    else if (ty.startsWith('debrief.')) P(ty === 'debrief.left_early' ? 'away' : 'help', ty === 'debrief.left_early' ? 'Flags' : 'Katrin', ty === 'debrief.join' ? 'Joined the 1:1 with Katrin' : ty === 'debrief.left_early' ? 'Left the 1:1 early' : 'Answered Katrin in the 1:1', q(e.text));
    else if (ty.startsWith('manager.')) P('help', 'Katrin', 'Message to Katrin', q(e.text));
    else if (/^(curveball|email)\./.test(ty)) { const r = /reply|sent|send/.test(ty); P(r ? 'reply' : 'curve', 'Inbox', r ? 'Replied to Tom' : ty === 'curveball.opened_during_call' ? 'Opened Tom\'s email during a call' : 'Tom\'s price email arrived', q(e.text)); }
    else if (/^(notes\.|crm\.)/.test(ty)) P('log', 'CRM', ty === 'notes.own' ? 'Wrote own call notes' : `CRM: ${sub}`, e.field || e.stage || '');
    else if (ty === 'tab.hidden') away = s;
    else if (ty === 'tab.visible' && away != null) { ev.push({ at: away, dur: Math.max(1, s - away), k: 'away', lane: 'Flags', label: 'Left the trial tab', detail: `${Math.max(1, s - away)} s away` }); away = null; }
    else if (/paste/.test(ty)) P('paste', 'Flags', 'Pasted text', e.into || e.where ? `into ${e.into || e.where}` : '');
    else if (/^clipboard/.test(ty)) P('paste', 'Flags', 'Copied text');
    else P('log', 'CRM', ty);
  }
  return ev;
}
function eLive() {
  const log = eLiveLog(); if (!log) return null;
  const R = T.results;
  return { id: 'live', live: true, n: 'You · this session', s: 'Live log from this browser', h: R.hard, so: R.soft, talk: 44, wpm: 151, fill: 2.1, mono: '0:52', q: R.progress[0][1], demos: 2, o: R.outcome, v: 'Pending', tags: ['Live session'],
    note: 'I write my note when the hour is finished. The calls and scores on this page are the demo\'s scripted sample; the timeline above is real, from this browser.',
    ev: R.well.map(([x, call]) => [call.split(' · ')[1] || 'Call', x, '']), obj: R.objections.map(([o, r, s, call, at]) => [o, r, s, `${call.split(' · ')[0]} ${at}`]), mk: T.liveMarket, nc: null, log };
}
const eAll = () => { const l = eLive(); return l ? [l, ...T.cands] : T.cands; };
const eGet = id => id === 'live' ? eLive() : T.cands.find(c => c.id === id);
const eEvents = c => c.live ? eFromLog(c.log) : eFromSample(c);

/* derived, rule-based numbers from the log */
function eMetrics(c) {
  const ev = eEvents(c), f = k => ev.filter(e => e.k === k), M = T.cohortMedian;
  const dial = f('dial')[0], note = f('note')[0], curve = f('curve')[0], reply = f('reply')[0], away = f('away'), paste = f('paste'), help = f('help');
  let nc = c.nc ? c.nc.filter(x => x === 2).length : null;
  if (c.live) { const d = c.log.filter(e => e.type === 'call.disposition' && e.notesCoverage).pop(); if (d) nc = `${d.notesCoverage.covered.length}/${d.notesCoverage.of}`; }
  return {
    dial: dial ? eMm(dial.at) : '—', note: note ? `Yes · ${note.dur ? note.dur + ' s' : 'opened'}` : 'Didn\'t open', visit: f('visit').length ? 'Yes' : 'No',
    help: help.length, reply: curve && reply ? eMm(reply.at - curve.at) : curve ? 'No reply' : '—', away: away.length ? `${away.length}× · ${away.reduce((a, e) => a + (e.dur || 0), 0)} s` : 'None',
    paste: paste.length, notes: nc == null ? '—' : typeof nc === 'string' ? nc : `${nc}/6`, logs: f('log').length, medDial: M.dial, medReply: M.reply,
    flags: away.length + paste.length,
  };
}

/* ---------- shared bits ---------- */
const empHead = active => `<div class="row e-head">${logo()}<b>MAYBE</b><span class="chip" style="font-size:11px">Employer</span><span class="dim">/</span><span style="font-size:15px">${plot()}</span><span class="mut e-hide-s" style="font-size:13px">SDR trial · December cohort</span><nav class="row e-nav">${['Trials', 'Candidates', 'Shortlist', 'Settings'].map(x => `<a href="#employer" class="chip ${x === active ? 'on' : ''}">${x}${x === 'Shortlist' ? ` <span class="mono">${Object.values(eStat()).filter(v => v === 'short' || v === 'invited').length}</span>` : ''}</a>`).join('')}</nav></div>`;
const eSteps = n => `<ol class="e-steps">${['Compare who did the task', 'Open the evidence', 'Invite to interview'].map((s, i) => `<li class="${i + 1 === n ? 'on' : i + 1 < n ? 'done' : ''}"><span class="mono">${i + 1}</span>${s}</li>`).join('')}<li class="e-steps-note">AI lays out the evidence. A person decides.</li></ol>`;
const eAv = (c, s) => av(c.live ? 'you' : c.id, s);

/* ================= COHORT ================= */
const E_COLS = [['rank', 'Rank', c => eRank(c), 'rule'], ['craft', 'Craft', c => avg(c.h), 'ai'], ['work', 'Work', c => avg(c.so), 'ai'], ['disc', 'Discovery', c => c.h[1], 'ai'], ['obj', 'Objections', c => c.h[3], 'ai'], ['coach', 'Coach Δ', c => c.q[2] - c.q[0], 'rule'], ['talk', 'Talk %', c => c.talk, 'rule'], ['flags', 'Flags', c => eMetrics(c).flags, 'rule']];
function employerScreen() {
  let list = eAll().filter(c => (!emp.f.has('booked') || c.demos > 0) && (!emp.f.has('applied') || c.q[1] > c.q[0]) && (!emp.f.has('short') || ['short', 'invited'].includes(eStat()[c.id])));
  const col = E_COLS.find(c => c[0] === emp.sort);
  const live = list.find(c => c.live); list = list.filter(c => !c.live).sort((a, b) => (col[2](a) - col[2](b)) * emp.dir); if (live) list.unshift(live);
  const sel = eAll().filter(c => emp.sel.has(c.id)).slice(0, 3);
  return `<div class="screen">${empHead('Candidates')}${eSteps(sel.length >= 2 ? 1 : 1)}
  <div class="split e-split" style="--cols:minmax(0,1fr) 340px">
   <main class="e-main">
    <div class="row" style="flex-wrap:wrap;align-items:flex-end;gap:8px 12px"><h1 class="h1" style="font-size:26px">${T.cohortSize} students did the hour</h1><span class="mut" style="font-size:13px">showing 5 · sample data${live ? ' + this live session' : ''}</span>
     <div class="row" style="margin-left:auto;gap:8px;flex-wrap:wrap">${[['booked', 'Booked ≥ 1 demo'], ['applied', 'Used Katrin\'s feedback'], ['short', 'Shortlist only']].map(([k, l]) => `<button class="chip ${emp.f.has(k) ? 'on' : ''}" data-efilt="${k}">${l}</button>`).join('')}</div></div>
    <div class="stats" style="--min:150px">${[['38', 'finished the hour', 'rule'], ['114', 'calls recorded', 'rule'], ['41', 'demos booked', 'rule'], ['9:40', 'median time to first dial', 'rule'], ['63%', 'used Katrin\'s feedback in call 2', 'ai']].map(([a, b, p], i) => `<div class="panel in" style="padding:12px 14px;animation-delay:${i * 60}ms"><div class="mono" style="font-size:22px;font-weight:500;letter-spacing:-.03em">${a}</div><div class="mut" style="font-size:12.5px;margin:2px 0 7px">${b}</div>${PV[p]}</div>`).join('')}</div>
    <section class="panel" style="overflow:auto">
     <table class="tbl e-tbl"><thead><tr><th><span class="e-hide-s">Compare</span></th><th>Student</th><th class="e-hide-m">Shapes</th>${E_COLS.map(([k, l]) => `<th><button data-esort="${k}" class="${emp.sort === k ? 'on' : ''}">${l}${emp.sort === k ? (emp.dir < 0 ? ' ↓' : ' ↑') : ''}</button></th>`).join('')}<th>Deal outcome</th><th>Katrin ${AI}</th><th>Status</th></tr></thead>
     <tbody>${list.map((c, i) => { const m = eMetrics(c); return `<tr class="click ${c.live ? 'e-live' : ''}" data-cand="${c.id}"><td><button class="e-check ${emp.sel.has(c.id) ? 'on' : ''}" data-esel="${c.id}" aria-label="Compare ${esc(c.n)}">${emp.sel.has(c.id) ? ic('check', 12) : ''}</button></td><td><span class="row">${eAv(c, 34)}<span><b style="font-weight:500">${esc(c.n)}</b>${c.live ? ' <span class="e-livechip"><i></i>Live</span>' : ''}<br><span class="mut" style="font-size:12px">${esc(c.s)}</span></span></span></td><td class="e-hide-m"><span class="row" style="gap:2px">${hex(c.h, T.hard, { size: 46, labels: false })}${hex(c.so, T.soft, { size: 46, labels: false })}</span></td>${E_COLS.map(([k, , f]) => { const v = f(c); return `<td class="mono" style="${emp.sort === k ? 'color:var(--accent-ink);font-weight:600' : ''}">${k === 'rank' ? `#${v}${v <= 2 ? ' <span class="e-top">Top</span>' : ''}` : k === 'coach' ? (v > 0 ? '+' : '') + v : k === 'talk' ? v + '%' : k === 'flags' ? (v ? `<span class="e-flag">${v}</span>` : '<span class="dim">0</span>') : v}</td>`; }).join('')}<td><span class="chip">${esc(c.o)}</span></td><td style="font-size:13px">${c.v}</td><td>${eStatChip(c.id)}</td></tr>`; }).join('')}</tbody></table>
     <div class="row e-legend"><span class="mut">Skill scores</span>${PV.ai}<span class="mut">· Coach Δ = questions before the pitch, call 3 minus call 1 · talk %, flags</span>${PV.rule}<span class="mut">· Katrin = the AI manager's would-hire note · deal outcome kept apart from scores</span></div>
    </section>
    ${eBulk()}
    ${sel.length >= 2 ? eCompare(sel) : sel.length ? '' : `<div class="e-hint">${ic('users', 15)} Tick students to compare them side by side or move them to the next interview round.</div>`}
   </main>
   <aside class="e-aside">
    <div class="panel" style="padding:14px 16px"><div class="row"><b style="font-size:14px">This cohort</b><span style="margin-left:auto">${PV.rule}</span></div>
     ${T.cohortFunnel.map(([l, n], i) => { const v = l === 'Invited' ? Object.values(eStat()).filter(x => x === 'invited').length : n; return `<div class="e-fun"><span>${l}</span><div><i class="in" style="width:${Math.max(2, v / 41 * 100)}%;animation-delay:${i * 80}ms"></i></div><span class="mono">${v}</span></div>`; }).join('')}</div>
    <div class="panel" style="padding:14px 16px"><div class="row"><b style="font-size:14px">Where calls are lost</b><span style="margin-left:auto">${PV.ai}</span></div>
     <div class="e-heat">${['', '0-1m', '1-2m', '2-3m', '3-4m', '4m+'].map(x => `<span>${x}</span>`).join('')}${T.heat.map(([s, v]) => `<span>${s}</span>` + v.map(x => `<i title="${s}: ${Math.round(x * 100)}%" style="background:color-mix(in srgb,var(--accent-strong) ${Math.round(6 + x * 80)}%,transparent)"></i>`).join('')).join('')}</div>
     <div class="mut" style="font-size:12.5px;margin-top:10px">Most students lose the call after minute 4, when it's time to agree a demo time.</div></div>
    <div class="panel" style="padding:14px 16px;text-align:center"><b style="font-size:14px">Cohort shape · sales craft</b><div style="display:flex;justify-content:center">${hex(T.cohortMedian.h, T.hard, { size: 230, font: 10, num: false })}</div><div class="dim" style="font-size:12px">Median of ${T.cohortSize} · ${PV.ai}</div></div>
    <div class="panel" style="padding:14px 16px"><div class="label">Best moment this week</div><div style="font-size:14.5px;margin:6px 0">"Fair. Who owned updating the old tool? If nobody did, maybe the tool wasn't the problem."</div><a href="#candidate-yusuf" class="r-moment" style="text-decoration:none">${ic('play', 10)} Yusuf K. → Jonas · 13:34</a></div>
   </aside></div></div>`;
}
function eBulk() {
  const sel = eAll().filter(c => emp.sel.has(c.id) && eStat()[c.id] !== 'invited');
  if (!sel.length) return '';
  const names = sel.map(c => esc(eFirst(c))).join(', ');
  if (!emp.bulk) return `<div class="e-bulk in"><span><b>${sel.length} selected</b> <span class="mut">· ${names}</span></span><button class="btn" data-ebulk="1" style="margin-left:auto">${ic('send', 13)} Invite to the next round</button></div>`;
  return `<form class="e-bulk e-bulk-form in" id="e-bulk-form"><div style="flex:1;display:flex;flex-direction:column;gap:10px">
   <b>Invite ${names} to the next interview round</b>
   <span class="mut" style="font-size:12.5px">Each gets a personal email from you. MAYBE never invites or rejects on its own; the others in the cohort keep their feedback either way.</span>
   <label class="row e-confirm"><input type="checkbox" name="ok" required> I opened the evidence for each of them and listened to at least one call</label>
   <div class="row" style="gap:8px"><button class="btn" type="submit">Send ${sel.length} invite${sel.length > 1 ? 's' : ''}</button><button class="btn ghost" type="button" data-ebulk="0">Cancel</button></div></div></form>`;
}
function eCompare(sel) {
  const M = T.cohortMedian;
  const rows = [['Sales craft', c => avg(c.h), 'ai'], ['How they work', c => avg(c.so), 'ai'], ['Coach Δ', c => '+' + (c.q[2] - c.q[0]), 'rule'], ['First dial', c => eMetrics(c).dial, 'rule'], ['Replied to Tom in', c => eMetrics(c).reply, 'rule'], ['Call-1 notes vs transcript', c => eMetrics(c).notes, 'rule'], ['Flags to ask about', c => eMetrics(c).flags, 'rule'], ['Market: convinced', c => `${c.mk.c}/24`, 'syn'], ['Deal outcome', c => c.o, 'rule']];
  return `<section class="panel e-cmp in"><div class="row" style="padding:12px 16px;border-bottom:1px solid var(--line)"><b>Side by side</b><span class="mut" style="font-size:12.5px">dashed = cohort median</span><button class="chip" style="margin-left:auto" data-eclear>Clear</button></div>
   <div class="e-cmp-grid" style="--n:${sel.length}"><div class="e-cmp-lab"><div style="height:206px"></div>${rows.map(([l, , p]) => `<div class="e-cmp-cell"><span>${l}</span>${PV[p]}</div>`).join('')}<div class="e-cmp-cell"></div></div>
   ${sel.map(c => `<div class="e-cmp-col"><div class="row" style="gap:8px;height:44px">${eAv(c, 30)}<b>${esc(c.n)}</b></div><div style="display:flex;justify-content:center">${hex(c.h, T.hard, { size: 162, labels: false, compare: M.h })}</div>${rows.map(([l, f]) => `<div class="e-cmp-cell mono"><span class="e-cmp-m">${l}</span>${esc(f(c))}</div>`).join('')}<div class="e-cmp-cell"><a class="btn ghost" href="#candidate-${c.id}" style="height:32px;font-size:13px">Open evidence ${ic('right', 13)}</a></div></div>`).join('')}</div></section>`;
}

/* ================= CANDIDATE ================= */
function eTimeline(c) {
  const ev = eEvents(c), end = Math.max(c.live ? 120 : 3600, ...ev.map(e => e.at + (e.dur || 0) + 20));
  const step = c.live ? [30, 60, 120, 300, 600].find(s => end / s <= 8) || 600 : 600;
  const P = s => Math.min(100, s / end * 100);
  const cur = ecand.pick >= 0 ? ev[ecand.pick] : ev.filter(e => e.at <= ecand.t).pop();
  const m = eMetrics(c);
  const facts = [['First dial', m.dial, c.live ? '' : `median ${m.medDial}`], ['Read Sam\'s note', m.note, ''], ['Saw pricing visit', m.visit, ''], ['Asked Katrin', `${m.help}×`, 'asking = ownership'], ['Curveball reply', m.reply, c.live ? '' : `median ${m.medReply}`], ['Left the tab', m.away, ''], ['Copy / paste', `${m.paste}×`, ''], ['Call-1 notes', m.notes, 'vs the transcript'], ['CRM logs', `${m.logs}`, '']];
  return `<section class="panel e-tl" id="e-tl">
   <div class="row e-tl-head"><b>Activity timeline</b><span class="e-hidden">${ic('reye', 12)} Not shown to the candidate</span><span class="mut e-hide-s" style="font-size:12.5px">${c.live ? 'Real events from this browser session' : 'Logged during the hour · sample data'}</span><span style="margin-left:auto">${PV.rule}</span></div>
   <div class="e-facts">${facts.map(([a, b, n]) => `<div><span class="mut">${a}</span><b class="mono">${esc(b)}</b>${n ? `<span class="dim">${n}</span>` : ''}</div>`).join('')}</div>
   <div class="e-track-wrap">
    <div class="e-ticks"><span></span><div>${Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => `<span style="left:${P(i * step)}%">${eMm(i * step)}</span>`).join('')}</div></div>
    ${E_LANES.map(L => `<div class="e-lane"><span class="e-lane-l">${L}</span><div class="e-lane-t">${ev.map((e, i) => e.lane !== L ? '' : e.dur && e.dur / end > .008 ? `<button class="e-span k-${e.k} ${cur === e ? 'on' : ''}" style="left:${P(e.at)}%;width:${Math.max(.8, P(e.dur))}%" data-ept="${i}" title="${eMm(e.at)} · ${esc(e.label)}"></button>` : `<button class="e-pt k-${e.k} ${cur === e ? 'on' : ''}" style="left:${P(e.at)}%" data-ept="${i}" title="${eMm(e.at)} · ${esc(e.label)}"></button>`).join('')}</div></div>`).join('')}
    <div class="e-playhead" style="--x:${P(ecand.t)}"></div>
   </div>
   <div class="row e-scrub-row"><button class="btn e-tl-play" data-etplay aria-label="${ecand.playing ? 'Pause replay' : 'Replay the hour'}">${ic(ecand.playing ? 'pause' : 'play', 13)}</button><input type="range" id="e-scrub" min="0" max="${end}" step="5" value="${ecand.t}" aria-label="Scrub through the hour"><span class="mono e-tl-time">${eMm(ecand.t)} / ${eMm(end)}</span></div>
   <div class="e-now" aria-live="polite">${cur ? `<span class="mono e-now-t">${eMm(cur.at)}</span><span class="e-now-k k-${cur.k}"></span><div><b>${esc(cur.label)}</b><span class="mut"> · ${cur.lane}</span><div class="mut">${esc(cur.detail || '')}</div></div>` : '<span class="mut">Press play to replay the hour, or click a marker.</span>'}</div>
   <div class="dim e-tl-foot">Candidates are told at the start that the hour is recorded and reviewed. Flags are questions for the interview, not verdicts: a tab switch can be a doorbell.</div>
  </section>`;
}
function eNotes(c) {
  if (!c.nc) return `<div class="panel e-pad"><div class="row"><b style="font-size:14px">Call notes vs transcript</b><span style="margin-left:auto">${PV.rule}</span></div><div class="mut" style="font-size:13px;margin-top:6px">Compared once the candidate saves notes for a call. Nothing saved in this session yet.</div></div>`;
  const st = ['Missing', 'Partly', 'Captured'];
  return `<div class="panel e-pad"><div class="row"><b style="font-size:14px">Call-1 notes vs transcript</b><span class="mono acc" style="margin-left:auto">${c.nc.filter(x => x === 2).length}/6</span>${PV.rule}</div>
   <div class="mut" style="font-size:12.5px;margin:4px 0 8px">What ${eFirst(c)} wrote in the CRM, next to what the AI heard on the recording (hidden reference, never shown to the candidate).</div>
   ${T.notes.map(([k, l, ref], i) => `<div class="e-nrow"><span class="mut">${l}</span><span>${c.nc[i] === 2 ? esc(ref) : c.nc[i] === 1 ? esc(c.nw[k] || '…') : '<span class="dim">—</span>'}${c.nc[i] < 2 ? `<span class="dim e-ref">heard: ${esc(ref)}</span>` : ''}</span><span class="e-nst s${c.nc[i]}">${st[c.nc[i]]}</span></div>`).join('')}</div>`;
}
function eMarket(c) {
  const k = c.mk, N = k.c + k.p + k.n;
  const groups = [['c', 'Convinced', k.c], ['p', 'Needs more proof', k.p], ['n', 'Not convinced', k.n]];
  let dots = '', idx = 0;
  groups.forEach(([g, , n], gi) => { for (let j = 0; j < n; j++, idx++) { const a = idx * 2.4, r = 9 * Math.sqrt(idx), b = j * 2.4, rr = 8 * Math.sqrt(j); dots += `<i class="d-${g}" style="--bx:${(Math.cos(a) * r).toFixed(1)}px;--by:${(Math.sin(a) * r).toFixed(1)}px;--cl:${17 + gi * 33}%;--cx:${(Math.cos(b) * rr).toFixed(1)}px;--cy:${(Math.sin(b) * rr).toFixed(1)}px;transition-delay:${(idx * 22)}ms"></i>`; } });
  return `<div class="panel e-pad e-mk">
   <div class="row" style="flex-wrap:wrap"><b style="font-size:14px">Market review</b><span class="mut" style="font-size:12.5px">${N} simulated buyers judge the calls</span><span style="margin-left:auto" class="row">${PV.syn}${PV.ai}</span></div>
   <ol class="e-mk-steps">${['Spawn', 'Talk', 'Think', 'Verdict'].map((s, i) => `<li data-mkstep="${i}"><span class="mono">0${i + 1}</span>${s}</li>`).join('')}</ol>
   <div class="e-swarm" id="e-swarm">${dots}</div>
   <div class="e-mk-legend">${groups.map(([g, l, n]) => `<div><i class="d-${g}"></i><b class="mono">${n}</b><span class="mut">${l}</span></div>`).join('')}</div>
   <div class="e-mk-cols"><div><div class="label">What worked</div>${k.worked.map(x => `<div class="e-mk-li">${ic('check', 12)}${esc(x)}</div>`).join('')}</div><div><div class="label">What didn't</div>${k.didnt.map(x => `<div class="e-mk-li no">–&nbsp; ${esc(x)}</div>`).join('')}</div></div>
   ${k.quals.length ? `<div class="label" style="margin-top:10px">Qualifications found</div><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:4px">${k.quals.map(q => `<span class="chip">${esc(q)}</span>`).join('')}</div>` : ''}
   <div class="e-says">${k.says.map(([who, g, x]) => `<div><i class="d-${g}"></i><div><div class="mut" style="font-size:11.5px">${esc(who)} ${AI}</div>"${esc(x)}"</div></div>`).join('')}</div>
   <div class="row e-mk-foot"><span>Synthetic estimate · AI review of 3 calls. Simulated buyers, not real customers.</span><span>Deal outcome kept separate: <b>${esc(c.o)}</b></span></div>
  </div>`;
}
function eInvite(c) {
  if (eStat()[c.id] === 'invited') return `<div class="e-invite done in">${ic('check', 16)}<div><b>Invite sent to ${esc(eFirst(c))}</b><div class="mut">From you, by email${ecand.sent ? `: "${esc(ecand.sent.slice(0, 120))}${ecand.sent.length > 120 ? '…' : ''}"` : ''}. ${esc(eFirst(c))} keeps all their feedback either way.</div></div><button class="chip" data-estat="">Undo</button></div>`;
  if (!ecand.invite) return '';
  return `<form class="e-invite in" id="e-invite-form"><div style="flex:1;display:flex;flex-direction:column;gap:10px">
   <div class="row" style="flex-wrap:wrap"><b>Invite ${esc(eFirst(c))} to the next interview round</b><span class="mut" style="font-size:12.5px">MAYBE never invites or rejects on its own. This is sent only when you press Send.</span></div>
   <textarea name="msg" rows="3">${esc(T.inviteDefault.replace('{first}', eFirst(c)))}</textarea>
   <label class="row e-confirm"><input type="checkbox" name="ok" required> I listened to at least one of ${esc(eFirst(c))}'s calls myself</label>
   <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" type="submit">${ic('send', 13)} Send invite</button><button class="btn ghost" type="button" data-einv="0">Cancel</button></div></div></form>`;
}
function candidateScreen(id) {
  const all = eAll(); let c = eGet(id) || T.cands[0];
  if (ecand.id !== c.id) { ecand.id = c.id; ecand.t = 0; ecand.pick = -1; ecand.playing = false; ecand.invite = false; ecand.sent = ''; }
  const idx = all.findIndex(x => x.id === c.id), prev = all[(idx + all.length - 1) % all.length], next = all[(idx + 1) % all.length];
  const M = T.cohortMedian, st = eStat()[c.id];
  const y = v => 130 - v * 25, x = i => 70 + i * 150;
  return `<div class="screen">${empHead('Candidates')}${eSteps(st === 'invited' || ecand.invite ? 3 : 2)}
   <div class="row e-chead">
    <a href="#employer" class="mut row" style="font-size:13px;text-decoration:none;gap:4px">${ic('left', 14)} Cohort</a>${eAv(c, 48)}
    <div><h1 class="h2">${esc(c.n)} ${c.live ? '<span class="e-livechip"><i></i>Live</span>' : ''}</h1><div class="mut" style="font-size:13px">${esc(c.s)} · Plotline SDR trial · Dec 16</div><div class="e-standing">${eRank(c) <= 2 ? '<span class="e-top">Top</span>' : ''}Ranks <b class="mono">#${eRank(c)}</b> of ${eAll().length} on this page · above the cohort median on <b class="mono">${eAbove(c)}</b> of 12 skills ${PV.rule}</div></div>
    <div class="row" style="gap:6px;flex-wrap:wrap">${c.tags.map(t => `<span class="chip">${esc(t)}</span>`).join('')}${eStatChip(c.id)}</div>
    <div class="row e-cact"><a class="chip" href="#candidate-${prev.id}" aria-label="Previous candidate">${ic('left', 14)}</a><a class="chip" href="#candidate-${next.id}" aria-label="Next candidate">${ic('right', 14)}</a>
     <button class="btn ghost" data-estat="${st === 'short' ? '' : 'short'}"${st === 'invited' ? ' disabled' : ''}>${ic('estar', 14, st === 'short' || st === 'invited' ? 'fill:currentColor' : '')} ${st === 'short' || st === 'invited' ? 'Shortlisted' : 'Shortlist'}</button>
     ${st === 'invited' ? '' : `<button class="btn ghost" data-estat="notnow">Not now</button><button class="btn" data-einv="1">Invite to next round</button>`}</div>
   </div>
   ${eInvite(c)}
   <div class="e-body">
    ${eTimeline(c)}
    <div class="split e-cgrid" style="--cols:minmax(0,1.1fr) minmax(0,1fr) minmax(0,.9fr)">
    <section class="e-col">
     <div class="panel e-pad"><div class="row"><b style="font-size:14px">Skills</b><span class="dim" style="font-size:12px">dashed = cohort median</span><span style="margin-left:auto">${PV.ai}</span></div>
      <div class="row" style="justify-content:space-around;flex-wrap:wrap">${[['Sales craft', T.hard, c.h, M.h], ['How they work', T.soft, c.so, M.so]].map(([t, a, v, m]) => `<div style="text-align:center"><div class="mut" style="font-size:13px">${t} · <span class="mono acc">${avg(v)}</span> <span class="dim mono" style="font-size:11.5px">median ${avg(m)}</span></div>${hex(v, a, { size: 210, font: 9.5, compare: m })}</div>`).join('')}</div>
      <div class="stats" style="--min:130px;margin-top:8px">${[['Talk / listen', `${c.talk} / ${100 - c.talk}%`, c.talk <= 50 && c.talk >= 35], ['Talk speed', `${c.wpm} wpm`, c.wpm <= 160], ['Filler words', `${c.fill} / min`, c.fill < 2], ['Longest monologue', c.mono, eSec(c.mono) <= 45]].map(([a, b, g]) => `<div style="padding:10px 12px"><div class="mut" style="font-size:12px">${a}</div><div class="mono" style="font-size:17px;font-weight:500;margin-top:2px">${b}</div><div class="row mut" style="font-size:11.5px;gap:6px;margin-top:2px"><span class="dot" style="background:${g ? 'var(--accent-strong)' : 'var(--bad)'}"></span>${g ? 'In range' : 'Watch'}</div></div>`).join('')}</div>
      <div class="row dim" style="font-size:11.5px;gap:6px;margin-top:8px">Talk analytics ${PV.rule}</div></div>
     ${eNotes(c)}
    </section>
    <section class="e-col">
     <div class="panel e-pad">
      <div class="row"><b style="font-size:14px">Coachability: did they use Katrin's feedback?</b><span style="margin-left:auto">${PV.rule}</span></div>
      <div class="mut" style="font-size:13px;margin:4px 0 6px">Feedback after call 1: "Ask two questions before you show anything."</div>
      <svg viewBox="0 0 420 156" style="width:100%;height:auto;display:block" role="img" aria-label="Questions before first pitch: ${c.q.join(', ')}">
       ${[0, 1, 2, 3, 4].map(v => `<line x1="40" x2="410" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--line)"/><text x="28" y="${y(v) + 4}" font-size="10" font-family="Geist Mono" text-anchor="end" style="fill:var(--dim)">${v}</text>`).join('')}
       <rect x="120" y="8" width="100" height="127" style="fill:var(--accent-soft)"/><text x="170" y="21" font-size="10.5" text-anchor="middle" font-family="Geist" style="fill:var(--accent-ink)">Katrin's 1:1</text>
       <polyline points="${M.q.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" style="fill:none;stroke:var(--mut);stroke-dasharray:4 4" stroke-width="2"/>
       <polyline class="draw" points="${c.q.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" style="fill:none;stroke:var(--accent-strong)" stroke-width="2.5"/>
       ${c.q.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4.5" style="fill:var(--accent-strong)"/>`).join('')}
       ${['Call 1', 'Call 2', 'Call 3'].map((l, i) => `<text x="${x(i)}" y="152" font-size="11" text-anchor="middle" font-family="Geist" style="fill:var(--mut)">${l}</text>`).join('')}
      </svg>
      <div class="dim" style="font-size:12px">Questions before the first pitch · solid: ${esc(eFirst(c))} · dashed: cohort median</div>
     </div>
     ${eMarket(c)}
    </section>
    <aside class="e-col">
     <div class="panel e-pad e-katrin"><div class="row">${av('katrin', 36)}<div><b style="font-size:14px">Katrin's note</b><div class="acc" style="font-size:12px">AI manager · would hire: ${c.v}</div></div><span style="margin-left:auto">${PV.ai}</span></div>
      <div style="font-size:14.5px;line-height:1.55;margin-top:10px">"${esc(c.note)}"</div><div class="dim" style="font-size:11.5px;margin-top:8px">A suggestion for you, not a decision. ${esc(eFirst(c))} never sees this note.</div></div>
     <div class="panel e-pad"><b style="font-size:14px">Evidence</b>
      ${c.ev.map(([s, t, m], i) => `<div class="row in e-ev" style="animation-delay:${i * 80}ms"><span class="e-ev-ic">${ic('eclip', 12)}</span><div><b style="font-size:12.5px">${esc(s)}</b><div style="font-size:13.5px;color:var(--ink2);margin:2px 0 6px">${esc(t)}</div>${m ? `<button class="r-moment" data-ejump="${m}">${ic('play', 10)} ${m} in the hour</button>` : ''}</div></div>`).join('')}</div>
     <div class="panel e-pad"><div class="row"><b style="font-size:14px">Objections</b><span style="margin-left:auto">${PV.ai}</span></div>
      ${c.obj.map(([o, r, s, t], i) => `<div class="e-obj in" style="animation-delay:${i * 70}ms"><div>${esc(o)}<div class="mut" style="font-size:12.5px;margin-top:2px">${esc(r)}</div>${/^\d+:\d\d$/.test(t) ? `<button class="r-moment" data-ejump="${t}" style="margin-top:5px">${ic('play', 10)} ${t}</button>` : `<span class="mono dim" style="font-size:11px">${esc(t)}</span>`}</div><span class="r-res ${s === 'Handled' ? 'ok' : s === 'Missed' ? 'no' : 'pt'}">${s}</span></div>`).join('')}</div>
     <div class="r-outcome"><span class="mut">Deal outcome, kept apart</span><b>${esc(c.o)}</b>${PV.rule}</div>
    </aside>
   </div></div></div>`;
}

/* ---------- behaviour ---------- */
function eTlPaint() {
  const c = eGet(ecand.id); if (!c) return;
  const box = $('#e-tl'); if (!box) return;
  const tmp = document.createElement('div'); tmp.innerHTML = eTimeline(c);
  box.replaceWith(tmp.firstElementChild);
}
function eTlTick() {
  if (!ecand.playing || !location.hash.startsWith('#candidate')) { ecand.playing = false; return; }
  const c = eGet(ecand.id), end = +($('#e-scrub') || {}).max || 3600;
  ecand.t = Math.min(end, ecand.t + end / 140); ecand.pick = -1;
  if (ecand.t >= end) ecand.playing = false;
  eTlPaint();
  if (ecand.playing) later(eTlTick, 90);
}
function eMarketRun() {
  const sw = $('#e-swarm'); if (!sw) return;
  const steps = [...document.querySelectorAll('[data-mkstep]')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const set = n => { steps.forEach((s, i) => { s.classList.toggle('on', i === n); s.classList.toggle('done', i < n); }); sw.dataset.phase = n; };
  if (reduce) { set(3); return; }
  set(0); later(() => set(1), 700); later(() => set(2), 1500); later(() => set(3), 2300);
}

SCREENS.employer = {
  render: employerScreen,
  click(t, ds) {
    if ('esort' in ds) { if (emp.sort === ds.esort) emp.dir *= -1; else { emp.sort = ds.esort; emp.dir = ['talk', 'flags', 'rank'].includes(ds.esort) ? 1 : -1; } render(); }
    else if ('efilt' in ds) { emp.f.has(ds.efilt) ? emp.f.delete(ds.efilt) : emp.f.add(ds.efilt); render(); }
    else if ('esel' in ds) { if (emp.sel.has(ds.esel)) emp.sel.delete(ds.esel); else { if (emp.sel.size >= 3) emp.sel.delete([...emp.sel][0]); emp.sel.add(ds.esel); } render(); }
    else if ('eclear' in ds) { emp.sel.clear(); emp.bulk = false; render(); }
    else if ('ebulk' in ds) { emp.bulk = ds.ebulk === '1'; render(); }
    else if ('cand' in ds && t.matches('tr')) { location.hash = 'candidate-' + ds.cand; }
    else return false;
    return true;
  },
};
SCREENS.employer.submit = e => {
  if (e.target.id !== 'e-bulk-form') return false;
  e.preventDefault();
  const ids = eAll().filter(c => emp.sel.has(c.id) && eStat()[c.id] !== 'invited').map(c => c.id);
  ids.forEach(id => eSetStat(id, 'invited')); emp.sel.clear(); emp.bulk = false; render(); return true;
};
SCREENS.candidate = {
  render: arg => candidateScreen(arg),
  enter() { eMarketRun(); },
  click(t, ds) {
    if (!location.hash.startsWith('#candidate')) return false;
    if ('ept' in ds) { const ev = eEvents(eGet(ecand.id)); ecand.pick = +ds.ept; ecand.t = ev[ecand.pick].at; ecand.playing = false; eTlPaint(); }
    else if ('etplay' in ds) { ecand.playing = !ecand.playing; if (ecand.playing) { const end = +$('#e-scrub').max; if (ecand.t >= end) ecand.t = 0; eTlTick(); } else eTlPaint(); }
    else if ('ejump' in ds) { ecand.t = eSec(ds.ejump); ecand.pick = -1; ecand.playing = false; eTlPaint(); const tl = $('#e-tl'); if (tl) tl.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    else if ('estat' in ds) { eSetStat(ecand.id, ds.estat); if (!ds.estat) ecand.sent = ''; ecand.invite = false; render(); eMarketRun(); }
    else if ('einv' in ds) { ecand.invite = ds.einv === '1'; render(); eMarketRun(); if (ecand.invite) { const f = $('#e-invite-form textarea'); if (f) f.focus(); } }
    else return false;
    return true;
  },
  submit(e) {
    if (e.target.id !== 'e-invite-form') return false;
    e.preventDefault(); ecand.sent = e.target.msg.value.trim(); eSetStat(ecand.id, 'invited'); ecand.invite = false; render(); eMarketRun(); return true;
  },
};
document.addEventListener('input', e => {
  if (e.target.id !== 'e-scrub') return;
  ecand.t = +e.target.value; ecand.pick = -1; ecand.playing = false;
  const c = eGet(ecand.id); if (!c) return;
  /* light update while dragging: playhead, time, current event card */
  const end = +e.target.max, ph = $('.e-playhead'); if (ph) ph.style.setProperty('--x', ecand.t / end * 100);
  const tm = $('.e-tl-time'); if (tm) tm.textContent = `${eMm(ecand.t)} / ${eMm(end)}`;
  clearTimeout(eTlPaint.d); eTlPaint.d = setTimeout(() => { const f = document.activeElement === e.target; eTlPaint(); if (f) { const s = $('#e-scrub'); if (s) s.focus(); } }, 120);
});
