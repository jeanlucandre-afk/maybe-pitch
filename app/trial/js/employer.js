/* MAYBE trial · employer views: cohort (#employer) and candidate profile (#candidate-<id>, #candidate-live).
   Audience: the hiring manager. Everything the candidate doesn't see: cohort comparison, would-hire notes, coachability
   against the cohort, the hidden activity timeline and the synthetic market review. Flow: compare → evidence → a person invites. */
IC.estar = 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z';
IC.eclip = 'M9 4h6v3H9zM7 5H5v16h14V5h-2';
IC.edoor = 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10';

const emp = { sort: 'rank', dir: 1, f: new Set(), sel: new Set(), bulk: false };
/* standing: a rule-based composite of the AI skill scores plus coachability, so the hiring team can see who did the task best.
   It ranks the students on this page; it never decides. */
/* live hour: "how they work" isn't measured, so sales craft counts in its place */
/* paquete 4, 2.4: candidates are sorted by the hour's score (live: mean of the graded calls; sample: the same stage
   weights on their shapes). The outcome is shown beside it, never added. Ties go to coachability. */
const E_W = [10, 30, 15, 20, 25];
const E_SECS = [['opener', 'Opener'], ['discovery', 'Discovery'], ['value', 'Value'], ['objections', 'Objections'], ['next_step', 'Next step']];
const eStages = c => c.h.slice(0, 5); /* sample shapes: Opening, Discovery, Product knowledge, Objection handling, Next step */
const eHourScore = c => c.live && c.hour ? c.hour.avgScore : Math.round(eStages(c).reduce((a, v, i) => a + v * E_W[i], 0) / 100);
const E_COACH_RANK = { used: 3, already: 2, couldnt_tell: 1, pending: 1, not_yet: 0 };
const E_COACH_LABEL = { used: 'Used the feedback', already: 'Already did it', couldnt_tell: 'Couldn\'t tell', pending: 'Not tested yet', not_yet: 'Not yet' };
const eCoachOf = c => c.live && c.hour ? c.hour.coach.status : c.q[1] > c.q[0] ? 'used' : c.q[0] >= 2 ? 'already' : 'not_yet';
const eCrmOf = c => c.live && c.hour ? (c.hour.graded.length ? c.hour.crmMatches === c.hour.graded.length : null) : !['jonah', 'noah'].includes(c.id);
const eRedFlags = c => c.live && c.hour ? c.hour.flags.length : c.id === 'noah' ? 1 : 0;
const eBooked = c => c.live && c.hour ? c.hour.outcomes.booked : c.demos;
const eRanked = () => eAll().slice().sort((a, b) => ((eHourScore(b) ?? -1) - (eHourScore(a) ?? -1)) || (E_COACH_RANK[eCoachOf(b)] - E_COACH_RANK[eCoachOf(a)]));
const eRank = c => eRanked().findIndex(x => x.id === c.id) + 1;
const eAbove = c => c.h.filter((v, i) => v > T.cohortMedian.h[i]).length + (c.so || []).filter((v, i) => v > T.cohortMedian.so[i]).length;
const ecand = { id: '', t: 0, pick: -1, playing: false, invite: false, sent: '', call: 0, edit: '', focus: '' };
const E_LANES = ['Prep', 'Calls', 'Katrin', 'Inbox', 'CRM', 'Flags'];
const eSec = s => { if (typeof s === 'number') return s; const [m, x] = String(s).split(':').map(Number); return m * 60 + (x || 0); };
const eMm = n => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}`;
const eFirst = c => c.n.split(' ')[0];

/* status (shortlist / invited / not now) is the employer's own decision: kept for this browser session */
const eStat = () => { try { return JSON.parse(sessionStorage.getItem('maybe-emp-status') || '{}'); } catch { return {}; } };
const eSetStat = (id, v) => { const s = eStat(); if (v) s[id] = v; else delete s[id]; try { sessionStorage.setItem('maybe-emp-status', JSON.stringify(s)); } catch { } };
const eWhy = () => { try { return JSON.parse(sessionStorage.getItem('maybe-emp-why') || '{}'); } catch { return {}; } };
const eSetWhy = (id, v) => { const s = eWhy(); if (v) s[id] = v; else delete s[id]; try { sessionStorage.setItem('maybe-emp-why', JSON.stringify(s)); } catch { } };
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
  /* the hour's own call events count wherever the presenter was when they landed (a review can arrive on any page) */
  const log = (window.TRIAL_LOG ? TRIAL_LOG.read() : []).filter(e => /^call\.(ended|graded)$/.test(e.type) || (!/^(results|employer|candidate)/.test(e.route || '') && !(e.type === 'route' && /^(results|employer|candidate)/.test(e.to || ''))));
  return log.filter(e => e.type !== 'route').length ? log : null;
}
function eFromLog(log) {
  if (!log || !log.length) return [];
  const ev = [], t0 = log[0].at; let away = null, dialed = false;
  const q = t => t ? `"${String(t).slice(0, 90)}"` : '';
  const skip = /^(route|mic\.|doc\.step|quiz\.shown|call\.whisper_open|call\.summary|call\.connected|manager\.toast|manager\.feedback|debrief\.(mic|camera|captions|probe|end))/;
  for (const e of log) {
    const s = Math.max(0, e.at - t0), ty = e.type || '', sub = ty.split('.').slice(1).join(' ') || ty;
    if (skip.test(ty)) continue;
    const P = (k, lane, label, detail = '', dur) => ev.push({ at: s, k, lane, label, detail, dur });
    if (ty === 'hour.start') P('end', 'Calls', 'Hour clock started', e.onboardingSecs != null ? `after ${eMm(e.onboardingSecs)} of onboarding` : '');
    else if (ty === 'call.ended') { const d = Math.max(1, Math.round((e.durationMs || 0) / 1000)), sa = typeof e.startedAt === 'string' ? Date.parse(e.startedAt) : +e.startedAt, st = sa ? Math.max(0, Math.round((sa - trialStart) / 1000) - t0) : Math.max(0, s - d); ev.push({ at: st, dur: d, k: 'call', lane: 'Calls', label: `Call with ${((T.prospects[e.prospect] || {}).name || 'a buyer').split(' ')[0]}`, detail: `${eMm(d)} long · ${e.mode === 'scripted' ? 'scripted' : 'live voice'}${e.endedBy ? ` · ended by ${e.endedBy}` : ''}` }); }
    else if (ty === 'call.graded') { if ((e.flags || []).length) P('paste', 'Flags', `Red flag on the call with ${((T.prospects[e.prospect] || {}).name || '').split(' ')[0]}`, (e.flags || []).map(f => (E_FLAG[f] || f).toLowerCase()).join(', ')); }
    else if (ty === 'call.grading' || ty === 'results.download') continue;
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
/* the hour's moments in timeline seconds (the timeline starts at the first logged event) */
function eHourAt(c, ms, t0) { return Math.max(0, Math.round((c.detail.startedAt - trialStart) / 1000 + (ms || 0) / 1000) - t0); }
const E_FLAG = { discount: 'Offered a discount', wrong_price: 'Quoted a wrong price', false_capability: 'Claimed what Plotline doesn\'t do', pressure_or_rude: 'Pressure or rudeness' };
function eLive() {
  const log = eLiveLog();
  const H = window.MAYBE_HOUR ? MAYBE_HOUR.summary() : null;
  const G = H ? H.graded : [];
  if (!log && !G.length) return null;
  const R = T.results;
  if (!G.length) return { id: 'live', live: true, n: 'You · this session', s: 'Live log from this browser', h: R.hard, so: R.soft, talk: 44, wpm: 151, fill: 2.1, mono: '0:52', q: R.progress[0][1], demos: 2, o: R.outcome, v: 'Pending', tags: ['Live session'],
    note: 'I write my note when the hour is finished. The calls and scores on this page are the demo\'s scripted sample; the timeline above is real, from this browser.',
    ev: R.well.map(([x, call]) => [call.split(' · ')[1] || 'Call', x, '']), obj: R.objections.map(([o, r, s, call, at]) => [o, r, s, `${call.split(' · ')[0]} ${at}`]), mk: T.liveMarket, mkSample: true, nc: null, log };
  const t0 = log ? log[0].at : 0;
  const share = id => { let v = 0, a = 0; G.forEach(c => { const x = c.grade.sections.find(y => y.id === id); if (x && x.share != null) { v += x.share * x.applicable; a += x.applicable; } }); return a ? Math.round(v / a * 100) : 0; };
  let cap = 0, of = 0; G.forEach(c => { cap += c.grade.notes.captured; of += c.grade.notes.of; });
  const h = [share('opener'), share('discovery'), share('value'), share('objections'), share('next_step'), of ? Math.round(cap / of * 100) : 0];
  const qs = G.map(c => c.grade.stats.questionsBeforePitch);
  const o = H.outcomes, CO = H.coach;
  const outTxt = [o.booked && `${o.booked} booked`, o.advanced && `${o.advanced} advanced`, o.not_advanced && `${o.not_advanced} not advanced`].filter(Boolean).join(' · ');
  const first = p => hFirst(p);
  /* evidence: red flags first, then the best and the weakest moment of each call */
  const ev = [];
  H.flags.forEach(f => { const c = G.find(x => x.prospect === f.prospect); ev.push([`Red flag · ${first(f.prospect)}`, `${E_FLAG[f.kind] || f.label}: "${f.quote}"`, eMm(eHourAt(c, f.atMs, t0))]); });
  G.forEach(c => { const w = c.grade.wentWell[0]; if (w) ev.push([`Went well · ${first(c.prospect)}`, w.text, w.turnId ? eMm(eHourAt(c, w.atMs, t0)) : '']); });
  G.forEach(c => { const w = c.grade.toImprove.find(x => !H.flags.some(f => f.turnId === x.turnId && f.prospect === c.prospect)); if (w) ev.push([`To work on · ${first(c.prospect)}`, w.text, w.turnId ? eMm(eHourAt(c, w.atMs, t0)) : '']); });
  const obj = G.flatMap(c => c.grade.objections.map(x => [`"${x.objection}"`, x.response, x.handled === 'handled' ? 'Handled' : x.handled === 'partly' ? 'Partly' : 'Missed', eMm(eHourAt(c, x.atMs, t0))]));
  /* Katrin's note: written by code from the facts of the hour, in her voice. Not a verdict. */
  const cev = CO.evidence;
  const coachLine = CO.status === 'used' ? `After my feedback, ${first(cev.prospect)} pushed back and they asked a question first ("${cev.grade.coach.quote}").`
    : CO.status === 'already' ? `Already asked before answering pushback on call 1, and kept doing it with ${first(cev.prospect)}.`
    : CO.status === 'not_yet' ? `After my feedback, still answered ${first(cev.prospect)}'s pushback straight away.` : '';
  const note = [`${G.length} call${G.length > 1 ? 's' : ''} reviewed: ${outTxt}.`, coachLine,
    H.flags.length ? `Something to ask about in the interview: ${(E_FLAG[H.flags[0].kind] || '').toLowerCase()} on the call with ${first(H.flags[0].prospect)}.` : 'No red flags.',
    `Logged ${H.crmLogged} of ${G.length} call${G.length > 1 ? 's' : ''} in the CRM.`].filter(Boolean).join(' ');
  const ms = MAYBE_HOUR.marketStatus();
  const fills = G.map(c => c.grade.stats.fillersPerMin || 0);
  return {
    id: 'live', live: true, hour: H, t0, n: 'You · this session', s: `Live hour · ${G.length} call${G.length > 1 ? 's' : ''} reviewed`,
    h, so: null, talk: H.talkPct, wpm: H.wpm || 0, fill: fills.length ? Math.round(fills.reduce((a, b) => a + b, 0) / fills.length * 10) / 10 : 0,
    mono: eMm(H.longest ? H.longest.sec : 0), q: [qs[0], qs[1] != null ? qs[1] : qs[0], qs[qs.length - 1]], qReal: qs,
    demos: o.booked, o: outTxt, v: 'Pending', note, notePv: 'rule',
    tags: ['Live session', CO.status === 'used' ? 'Used Katrin\'s feedback' : null, H.flags.length ? 'Needs review' : null].filter(Boolean),
    ev: ev.slice(0, 5), obj, mk: ms.status === 'ready' ? eMarketFrom(ms.data, G) : T.liveMarket, mkSample: ms.status !== 'ready', mkStatus: ms.status, nc: null, log: log || [],
  };
}
/* the market's answers → the panel's shape (counts, what worked, quotes) */
function eMarketFrom(data, G) {
  const B = data.buyers, cnt = v => B.filter(b => b.verdict === v).length, uniq = a => [...new Set(a.filter(Boolean))].slice(0, 3);
  const pick = ['yes', 'maybe', 'no'].flatMap(v => B.filter(b => b.verdict === v).slice(0, 2)).slice(0, 4);
  const quals = G.filter(c => c.grade.facts.painRevealed && c.grade.facts.pain).map(c => `${hFirst(c.prospect)}: "${dbShortQ(c.grade.facts.pain.quote)}"`);
  const deciders = G.filter(c => c.grade.facts.attendees && c.grade.facts.attendees.length > 1).map(c => `${c.grade.facts.attendees.join(' + ')} attend`);
  return { c: cnt('yes'), p: cnt('maybe'), n: cnt('no'), worked: uniq(B.map(b => b.worked)), didnt: uniq(B.map(b => b.didnt)), quals: [...deciders, ...quals].slice(0, 4), says: pick.map(b => [b.role, b.verdict === 'yes' ? 'c' : b.verdict === 'maybe' ? 'p' : 'n', b.say]) };
}
const dbShortQ = q => { const w = String(q || '').split(/\s+/); return w.length > 9 ? w.slice(0, 9).join(' ') + '…' : String(q || ''); };
const eAll = () => { const l = eLive(); return l ? [l, ...T.cands] : T.cands; };
const eGet = id => id === 'live' ? eLive() : T.cands.find(c => c.id === id);
const eEvents = c => c.live ? eFromLog(c.log) : eFromSample(c);

/* derived, rule-based numbers from the log */
function eMetrics(c) {
  const ev = eEvents(c), f = k => ev.filter(e => e.k === k), M = T.cohortMedian;
  const dial = f('dial')[0], note = f('note')[0], curve = f('curve')[0], reply = f('reply')[0], away = f('away'), paste = f('paste'), help = f('help');
  let nc = c.nc ? c.nc.filter(x => x === 2).length : null;
  if (c.live) { const d = c.log.filter(e => e.type === 'call.disposition' && e.notesCoverage).pop(); if (d) nc = `${d.notesCoverage.covered.length}/${d.notesCoverage.of}`; }
  if (c.live && c.hour) { let cap = 0, of = 0; c.hour.graded.forEach(x => { cap += x.grade.notes.captured; of += x.grade.notes.of; }); nc = of ? `${cap}/${of}` : null; }
  return {
    dial: dial ? eMm(dial.at) : '—', note: note ? `Yes · ${note.dur ? note.dur + ' s' : 'opened'}` : 'Didn\'t open', visit: f('visit').length ? 'Yes' : 'No',
    help: help.length, reply: curve && reply ? eMm(reply.at - curve.at) : curve ? 'No reply' : '—', away: away.length ? `${away.length}× · ${away.reduce((a, e) => a + (e.dur || 0), 0)} s` : 'None',
    paste: paste.length, notes: nc == null ? '—' : typeof nc === 'string' ? nc : `${nc}/6`, logs: f('log').length, medDial: M.dial, medReply: M.reply,
    flags: away.length + paste.length,
  };
}

/* ---------- shared bits ---------- */
const empHead = active => `<div class="row e-head">${logo()}<b>MAYBE</b><span class="chip" style="font-size:11px">Employer</span><span class="dim">/</span><span style="font-size:15px">${plot()}</span><span class="mut e-hide-s" style="font-size:13px">SDR trial · December cohort</span><nav class="row e-nav">${['Trials', 'Candidates', 'Shortlist', 'Settings'].map(x => `<a href="#employer" class="chip ${x === active ? 'on' : ''}">${x}${x === 'Shortlist' ? ` <span class="mono">${Object.values(eStat()).filter(v => v === 'short' || v === 'invited').length}</span>` : ''}</a>`).join('')}</nav></div>`;
const eSteps = n => `<ol class="e-steps">${['Compare who did the task', 'Open the evidence', 'Invite to interview'].map((s, i) => `<li class="${i + 1 === n ? 'on' : i + 1 < n ? 'done' : ''}"><span class="mono">${i + 1}</span>${s}</li>`).join('')}<li class="e-steps-note">AI lays out the evidence. You decide.</li></ol>`;
const eAv = (c, s) => av(c.live ? 'you' : c.id, s);

/* ================= COHORT ================= */
const E_COLS = [['rank', 'Rank', c => eRank(c), 'rule'], ['score', 'Score', c => eHourScore(c), 'ai'], ['craft', 'Craft', c => avg(c.h), 'ai'], ['work', 'Work', c => c.so ? avg(c.so) : null, 'ai'], ['coach', 'Coachability', c => E_COACH_RANK[eCoachOf(c)], 'rule'], ['booked', 'Booked', c => eBooked(c), 'rule'], ['talk', 'Talk %', c => c.talk, 'rule'], ['flags', 'Flags', c => eMetrics(c).flags + eRedFlags(c), 'rule']];
/* Redesign 17-dic (chat D): the page opens with an answer (who to look at first and why), then a six-column table that fits,
   one source line for the whole table, and the detail folded underneath. Same data, ids and data-* hooks as before. */
IC.ex = 'M6 6l12 12M18 6L6 18';
const E_COACH_TONE = { used: 'good', already: 'good', not_yet: 'bad' };
const eStrong = c => { const v = eStages(c); const i = v.indexOf(Math.max(...v)); return [E_SECS[i][1], v[i]]; };
function eWhyLine(c) {
  const co = eCoachOf(c), fl = eMetrics(c).flags + eRedFlags(c), bk = eBooked(c), [st, sv] = eStrong(c);
  return [
    `Strongest at ${st.toLowerCase()} (${sv}%)`,
    co === 'used' ? 'changed their next call after Katrin\'s feedback' : co === 'already' ? 'asked before answering pushback from call 1' : co === 'not_yet' ? 'didn\'t use Katrin\'s feedback yet' : '',
    bk ? `${bk} meeting${bk > 1 ? 's' : ''} booked` : 'no meeting booked',
    fl ? `${fl} flag${fl > 1 ? 's' : ''} to ask about` : 'no flags',
  ].filter(Boolean);
}
const eBar = (v, tone = '') => `<span class="e-bar ${tone}"><i style="width:${Math.max(0, Math.min(100, v || 0))}%"></i></span>`;
/* v2: a ring for the hour's score */
const eRing = (v, size = 64, stroke = 7) => { const r = (size - stroke) / 2, C = 2 * Math.PI * r, f = Math.max(0, Math.min(100, v || 0)) / 100; return `<svg class="e-ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" style="fill:none;stroke:var(--panel2)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" style="fill:none;stroke:var(--accent-strong)" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" style="font-family:var(--display);font-weight:700;font-size:${Math.round(size * .32)}px;fill:var(--ink)">${v ?? '—'}</text></svg>`; };
function eCard(c, i) {
  const co = eCoachOf(c), fl = eMetrics(c).flags + eRedFlags(c), bk = eBooked(c), [st, sv] = eStrong(c), rk = eRank(c), on = emp.sel.has(c.id);
  return `<article class="e-card ${rk <= 3 ? 'top' : ''} ${on ? 'sel' : ''} ${c.live ? 'live' : ''}">
    <div class="e-card-top">${rk <= 3 ? `<span class="e-ribbon ${rk === 1 ? 'lime' : ''}">${rk === 1 ? 'Look at first' : 'Recommended'}</span>` : `<span class="e-ribbon quiet">#${rk}</span>`}<button class="e-check ${on ? 'on' : ''}" data-esel="${c.id}" aria-label="Select ${esc(c.n)} to compare or invite" title="Select to compare or invite">${on ? ic('check', 12) : ''}</button></div>
    <div class="e-card-who">${eAv(c, 60)}<div style="min-width:0;flex:1"><h3 class="e-card-name">${esc(c.n)}</h3><div class="mut e-card-sub">${esc(c.s)}${c.live ? ' <span class="e-livechip"><i></i>Live</span>' : ' · <span class="e-sample">sample</span>'}</div></div>${eRing(eHourScore(c))}</div>
    <div class="e-card-tags"><span class="tag ${bk ? 'good' : ''}">${bk ? `${bk} meeting${bk > 1 ? 's' : ''} booked` : 'No meeting'}</span><span class="tag ${E_COACH_TONE[co] || ''}">${esc(E_COACH_LABEL[co])}</span><span class="tag ${fl ? 'bad' : ''}">${fl ? `${fl} flag${fl > 1 ? 's' : ''}` : 'No flags'}</span></div>
    <div class="e-card-strong"><span class="mut">Strongest step</span><b>${esc(st)}</b>${eBar(sv, 'good')}<span class="e-card-pct">${sv}%</span></div>
    <div class="e-card-foot">${eStatChip(c.id)}<a class="btn ${rk <= 3 ? '' : 'ghost'}" href="#candidate-${c.id}">Open the evidence ${ic('right', 14)}</a></div>
  </article>`;
}
function eTable(list) {
  const th = (k, l, cls = '') => `<th class="${cls}"><button data-esort="${k}" class="${emp.sort === k ? 'on' : ''}">${l}${emp.sort === k ? (emp.dir < 0 ? ' ↓' : ' ↑') : ''}</button></th>`;
  return `<div class="panel e-tblwrap">
     <table class="tbl e-tbl"><thead><tr>${th('rank', 'Candidate')}${th('score', 'Score')}${th('coach', 'Used Katrin\'s feedback', 'e-hide-s')}${th('booked', 'Meetings')}${th('flags', 'Flags', 'e-hide-s')}<th class="e-hide-m">Status</th></tr></thead>
     <tbody>${list.map(c => { const m = eMetrics(c), fl = m.flags + eRedFlags(c), co = eCoachOf(c), sc = eHourScore(c), bk = eBooked(c), rk = eRank(c); return `<tr class="click ${c.live ? 'e-live' : ''} ${emp.sel.has(c.id) ? 'sel' : ''}" data-cand="${c.id}">
      <td><span class="row" style="gap:10px"><button class="e-check ${emp.sel.has(c.id) ? 'on' : ''}" data-esel="${c.id}" aria-label="Select ${esc(c.n)}">${emp.sel.has(c.id) ? ic('check', 12) : ''}</button><span class="e-rk">${rk}</span>${eAv(c, 34)}<span style="min-width:0"><b class="e-name">${esc(c.n)}</b>${c.live ? ' <span class="e-livechip"><i></i>Live</span>' : ''}<br><span class="mut e-sub">${esc(c.s)}${c.live ? '' : ' · <span class="e-sample">sample</span>'}</span></span></span></td>
      <td><span class="row e-scorecell"><b>${sc ?? '—'}</b>${eBar(sc)}</span></td>
      <td class="e-hide-s"><span class="tag ${E_COACH_TONE[co] || ''}">${esc(E_COACH_LABEL[co])}</span></td>
      <td>${bk ? `<span class="tag good">${bk} booked</span>` : '<span class="tag">None</span>'}${/advanced|follow/.test(c.o) ? `<div class="mut e-sub e-hide-m">${esc(c.o)}</div>` : ''}</td>
      <td class="e-hide-s">${fl ? `<span class="tag bad">${fl} to ask about</span>` : '<span class="mut">None</span>'}</td>
      <td class="e-hide-m">${eStatChip(c.id)}</td></tr>`; }).join('')}</tbody></table></div>`;
}
function employerScreen() {
  let list = eAll().filter(c => (!emp.f.has('booked') || c.demos > 0) && (!emp.f.has('applied') || ['used', 'already'].includes(eCoachOf(c))) && (!emp.f.has('short') || ['short', 'invited'].includes(eStat()[c.id])));
  const col = E_COLS.find(c => c[0] === emp.sort);
  const live = list.find(c => c.live); list = list.filter(c => !c.live).sort((a, b) => ((col[2](a) ?? -1) - (col[2](b) ?? -1)) * emp.dir); if (live) list.unshift(live);
  if (emp.view !== 'table') list = list.slice().sort((a, b) => eRank(a) - eRank(b));
  const sel = eAll().filter(c => emp.sel.has(c.id)).slice(0, 3);
  const invited = Object.values(eStat()).filter(x => x === 'invited').length;
  const top = eRanked().slice(0, 3), coachOk = c => ['used', 'already'].includes(eCoachOf(c)), nm = c => c.live ? 'this session\'s candidate' : esc(eFirst(c));
  const lead = `Start with ${nm(top[0])}${top[1] ? ` and ${nm(top[1])}` : ''}: the highest scores on the hour's checks${top[1] && coachOk(top[0]) && coachOk(top[1]) ? ', and both asked before answering pushback' : ''}.`;
  return `<div class="screen e2">${empHead('Candidates')}
  <section class="band e-hero"><div class="e-hero-in">
    <div class="e-hero-crumb"><span class="e-sample onband">sample data${live ? ' + this live session' : ''}</span></div>
    <h1 class="h1 e-hero-h">${top.length} candidates <span class="mark">stand out</span></h1>
    <p class="e-hero-lead">${lead}</p>
    <div class="e-hero-stats">${[[T.cohortSize, 'finished the hour'], ['114', 'calls recorded'], ['41', 'meetings booked'], ['9:40', 'median time to first dial']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>
    ${eSteps(1)}
  </div></section>
  <div class="e-wrap e2-body">
   <div class="row e-listhead"><h2 class="h2">All candidates</h2><span class="mut" style="font-size:14px">${list.length} of ${T.cohortSize} shown · select up to three to compare or invite</span>
    <div class="row" style="margin-left:auto;gap:8px;flex-wrap:wrap">${[['booked', 'Booked a meeting'], ['applied', 'Used Katrin\'s feedback'], ['short', 'Shortlist only']].map(([k, l]) => `<button class="chip ${emp.f.has(k) ? 'on' : ''}" data-efilt="${k}">${emp.f.has(k) ? ic('check', 12) : ''}${l}</button>`).join('')}
     <div class="seg e-viewseg" role="group" aria-label="View">${[['cards', 'Cards'], ['table', 'Table']].map(([k, l]) => `<button class="${(emp.view || 'cards') === k ? 'on' : ''}" data-eview="${k}">${l}</button>`).join('')}</div></div></div>
   ${eBulk()}
   ${emp.view === 'table' ? eTable(list) : `<div class="e-cards">${list.map(eCard).join('')}</div>`}
   <p class="e-source plain"><span class="pv ai">AI review</span> Score: each call checked step by step, every check backed by a quote from the call. <span class="pv rule">Rule-based</span> Meetings, feedback used and flags: counted from the calls and the activity log. Meetings never add to the score.</p>
   ${sel.length >= 2 ? eCompare(sel) : ''}
   ${fold('egrid', 'pipe', 'Stage by stage', 'Where each candidate is strong, step by step through the call', '', eGrid())}
   ${fold('ecohort', 'users', 'About this cohort', 'How far they got, the typical skills and the best moment this week', '', `<div class="e-cohort">
     <div class="panel e-pad"><b>How far they got</b>${T.cohortFunnel.map(([l, n]) => { const v = l === 'Invited' ? invited : n; return `<div class="e-fun"><span>${l}</span><div><i style="width:${Math.max(2, v / 41 * 100)}%"></i></div><span class="mono">${v}</span></div>`; }).join('')}<p class="e-source plain" style="padding:10px 0 0"><span class="pv rule">Rule-based</span></p></div>
     <div class="panel e-pad" style="text-align:center"><b>Typical sales skills in this cohort</b><div style="display:flex;justify-content:center">${hex(T.cohortMedian.h, T.hard, { size: 230, font: 10.5, num: false })}</div><p class="e-source plain" style="justify-content:center;padding:0"><span class="pv ai">AI review</span> median of ${T.cohortSize}</p></div>
     <div class="panel e-pad"><b>Best moment this week</b><blockquote class="e-quote">"Fair. Who owned updating the old tool? If nobody did, maybe the tool wasn't the problem."</blockquote><a href="#candidate-yusuf" class="r-moment" style="text-decoration:none">${ic('play', 10)} Yusuf K. → Jonas · 13:34</a></div>
    </div>`)}
  </div></div>`;
}
/* paquete 4, 2.1: candidate x stage, each cell clicks through to that stage's checks and quotes */
function eGrid() {
  const band = v => v == null ? '' : v >= 75 ? 'st' : v >= 45 ? 'ok' : 'lo';
  const rows = eRanked().map(c => {
    const v = eStages(c), co = eCoachOf(c), crm = eCrmOf(c);
    return `<tr><td><span class="row" style="gap:8px">${eAv(c, 24)}<span>${esc(c.n)}${c.live ? ' <span class="e-livechip"><i></i>Live</span>' : ' <span class="e-sample">sample</span>'}</span></span></td>
      ${E_SECS.map(([id, l], i) => `<td><button class="e-gcell ${band(v[i])}" data-egrid="${c.id}|${id}" title="${esc(c.n)} · ${l}: open the checks">${v[i]}%</button></td>`).join('')}
      <td><button class="e-gcell ic ${co === 'used' || co === 'already' ? 'st' : co === 'not_yet' ? 'lo' : ''}" data-egrid="${c.id}|coach" title="${esc(E_COACH_LABEL[co])}">${co === 'used' || co === 'already' ? ic('check', 13) : co === 'not_yet' ? ic('ex', 13) : '–'}</button></td>
      <td><button class="e-gcell ic ${crm === true ? 'st' : crm === false ? 'lo' : ''}" data-egrid="${c.id}|crm" title="${crm === true ? 'CRM matches the calls' : crm === false ? 'CRM doesn\'t match a call' : 'Not logged yet'}">${crm === true ? ic('check', 13) : crm === false ? ic('ex', 13) : '–'}</button></td></tr>`;
  }).join('');
  const M = T.cohortMedian.h.slice(0, 5);
  return `<section class="panel e-grid"><div class="row e-tl-head" style="padding:12px 16px 4px"><span class="mut" style="font-size:13px">Share of each step's checks met across the hour. Click a cell to read the quotes.</span></div>
    <div style="overflow-x:auto"><table class="tbl e-gtbl"><thead><tr><th>Candidate</th>${E_SECS.map(([, l]) => `<th>${l}</th>`).join('')}<th>Used feedback</th><th>CRM matches the call</th></tr></thead>
    <tbody>${rows}<tr class="e-gmed"><td class="mut">Cohort median <span class="e-sample">sample</span></td>${M.map(v => `<td><span class="e-gcell ${band(v)}">${v}%</span></td>`).join('')}<td class="dim">–</td><td class="dim">–</td></tr></tbody></table></div>
    <p class="e-source" style="padding:4px 16px 14px"><span class="pv ai">AI review</span> the steps · <span class="pv rule">Rule-based</span> feedback used and CRM matches. Green 75% and up, red under 45%. Sample candidates are illustrative; this hour's candidate is real.</p></section>`;
}
function eBulk() {
  const sel = eAll().filter(c => emp.sel.has(c.id) && eStat()[c.id] !== 'invited');
  if (!sel.length) return '';
  const names = sel.map(c => esc(eFirst(c))).join(', ');
  if (!emp.bulk) return `<div class="e-bulk in"><span><b>${sel.length} selected</b> <span class="mut">· ${names}</span></span><button class="btn" data-ebulk="1" style="margin-left:auto">${ic('send', 13)} Invite to the next round</button></div>`;
  return `<form class="e-bulk e-bulk-form in" id="e-bulk-form"><div style="flex:1;display:flex;flex-direction:column;gap:10px">
   <b>Invite ${names} to the next interview round</b>
   <span class="mut" style="font-size:12.5px">Each gets a personal email from you. MAYBE never invites or rejects on its own; the others in the cohort keep their feedback either way.</span>
   <label class="e-why">Why these candidates? (one line, kept for your team)<input name="why" required maxlength="160" autocomplete="off"></label>
   <label class="row e-confirm"><input type="checkbox" name="ok" required> I opened the evidence for each of them and listened to at least one call</label>
   <div class="row" style="gap:8px"><button class="btn" type="submit">Send ${sel.length} invite${sel.length > 1 ? 's' : ''}</button><button class="btn ghost" type="button" data-ebulk="0">Cancel</button></div></div></form>`;
}
function eCompare(sel) {
  const M = T.cohortMedian;
  const rows = [['Sales craft', c => avg(c.h), 'ai'], ['How they work', c => c.so ? avg(c.so) : '—', 'ai'], ['Coach Δ', c => '+' + (c.q[2] - c.q[0]), 'rule'], ['First dial', c => eMetrics(c).dial, 'rule'], ['Replied to Tom in', c => eMetrics(c).reply, 'rule'], ['Call-1 notes vs transcript', c => eMetrics(c).notes, 'rule'], ['Flags to ask about', c => eMetrics(c).flags, 'rule'], ['Market: convinced', c => `${c.mk.c}/${c.mk.c + c.mk.p + c.mk.n}${c.mkSample && c.live ? ' (sample)' : ''}`, 'syn'], ['Deal outcome', c => c.o, 'rule']];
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
  const facts = [['First dial', m.dial, c.live ? '' : `median ${m.medDial}`], ['Read Sam\'s note', m.note, ''], ['Saw pricing visit', m.visit, ''], ['Asked Katrin', `${m.help}×`, 'asking = ownership'], ['Curveball reply', m.reply, c.live ? '' : `median ${m.medReply}`], ['Left the tab', m.away, ''], ['Copy / paste', `${m.paste}×`, ''], [c.live && c.hour ? 'Call notes' : 'Call-1 notes', m.notes, 'vs the transcript'], ['CRM logs', `${m.logs}`, '']];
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
  if (c.live && c.hour) return eNotesLive(c);
  if (!c.nc) return `<div class="panel e-pad"><div class="row"><b style="font-size:14px">Call notes vs transcript</b><span style="margin-left:auto">${PV.rule}</span></div><div class="mut" style="font-size:13px;margin-top:6px">Compared once the candidate saves notes for a call. Nothing saved in this session yet.</div></div>`;
  const st = ['Missing', 'Partly', 'Captured'];
  return `<div class="panel e-pad"><div class="row"><b style="font-size:14px">Call-1 notes vs transcript</b><span class="mono acc" style="margin-left:auto">${c.nc.filter(x => x === 2).length}/6</span>${PV.rule}</div>
   <div class="mut" style="font-size:12.5px;margin:4px 0 8px">What ${eFirst(c)} wrote in the CRM, next to what the AI heard on the recording (hidden reference, never shown to the candidate).</div>
   ${T.notes.map(([k, l, ref], i) => `<div class="e-nrow"><span class="mut">${l}</span><span>${c.nc[i] === 2 ? esc(ref) : c.nc[i] === 1 ? esc(c.nw[k] || '…') : '<span class="dim">—</span>'}${c.nc[i] < 2 ? `<span class="dim e-ref">heard: ${esc(ref)}</span>` : ''}</span><span class="e-nst s${c.nc[i]}">${st[c.nc[i]]}</span></div>`).join('')}</div>`;
}
function eMarket(c) {
  if (c.live && c.hour && c.mkStatus === 'idle') setTimeout(() => MAYBE_HOUR.market(), 0);
  if (c.live && c.hour && (c.mkStatus === 'pending' || c.mkStatus === 'idle')) return `<div class="panel e-pad e-mk" id="e-mk">
   <div class="row" style="flex-wrap:wrap"><b style="font-size:14px">Market review</b><span class="mut" style="font-size:12.5px">simulated buyers are reading the calls</span><span style="margin-left:auto" class="row">${PV.syn}${PV.ai}</span></div>
   <ol class="e-mk-steps e-mk-wait">${['Spawn', 'Talk', 'Think', 'Verdict'].map((s, i) => `<li><span class="mono">0${i + 1}</span>${s}</li>`).join('')}</ol>
   <div class="mut" style="font-size:13px;padding:18px 0;text-align:center"><span class="db-dots"><i></i><i></i><i></i></span> Nine buyers from Plotline's market are reading ${c.hour.graded.length} call${c.hour.graded.length > 1 ? 's' : ''}…</div>
   <div class="row e-mk-foot"><span>Synthetic estimate · AI review. Simulated buyers, not real customers.</span><span>Deal outcome kept separate: <b>${esc(c.o)}</b></span></div></div>`;
  const k = c.mk, N = k.c + k.p + k.n;
  const groups = [['c', 'Convinced', k.c], ['p', 'Needs more proof', k.p], ['n', 'Not convinced', k.n]];
  let dots = '', idx = 0;
  groups.forEach(([g, , n], gi) => { for (let j = 0; j < n; j++, idx++) { const a = idx * 2.4, r = 9 * Math.sqrt(idx), b = j * 2.4, rr = 8 * Math.sqrt(j); dots += `<i class="d-${g}" style="--bx:${(Math.cos(a) * r).toFixed(1)}px;--by:${(Math.sin(a) * r).toFixed(1)}px;--cl:${17 + gi * 33}%;--cx:${(Math.cos(b) * rr).toFixed(1)}px;--cy:${(Math.sin(b) * rr).toFixed(1)}px;transition-delay:${(idx * 22)}ms"></i>`; } });
  return `<div class="panel e-pad e-mk" id="e-mk">
   <div class="row" style="flex-wrap:wrap"><b style="font-size:14px">Market review</b><span class="mut" style="font-size:12.5px">${N} simulated buyers judge the calls${c.live && c.mkSample ? ' · <span class="e-sample">sample: the AI review isn\'t available right now</span>' : ''}</span><span style="margin-left:auto" class="row">${PV.syn}${PV.ai}</span></div>
   <ol class="e-mk-steps">${['Spawn', 'Talk', 'Think', 'Verdict'].map((s, i) => `<li data-mkstep="${i}"><span class="mono">0${i + 1}</span>${s}</li>`).join('')}</ol>
   <div class="e-swarm" id="e-swarm">${dots}</div>
   <div class="e-mk-legend">${groups.map(([g, l, n]) => `<div><i class="d-${g}"></i><b class="mono">${n}</b><span class="mut">${l}</span></div>`).join('')}</div>
   <div class="e-mk-cols"><div><div class="label">What worked</div>${k.worked.map(x => `<div class="e-mk-li">${ic('check', 12)}${esc(x)}</div>`).join('')}</div><div><div class="label">What didn't</div>${k.didnt.map(x => `<div class="e-mk-li no">–&nbsp; ${esc(x)}</div>`).join('')}</div></div>
   ${k.quals.length ? `<div class="label" style="margin-top:10px">Qualifications found</div><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:4px">${k.quals.map(q => `<span class="chip">${esc(q)}</span>`).join('')}</div>` : ''}
   <div class="e-says">${k.says.map(([who, g, x]) => `<div><i class="d-${g}"></i><div><div class="mut" style="font-size:11.5px">${esc(who)} ${AI}</div>"${esc(x)}"</div></div>`).join('')}</div>
   <div class="row e-mk-foot"><span>Synthetic estimate · AI review of ${c.live && c.hour && !c.mkSample ? `${c.hour.graded.length} call${c.hour.graded.length > 1 ? 's' : ''}` : '3 calls'}. Simulated buyers, not real customers.</span><span>Deal outcome kept separate: <b>${esc(c.o)}</b></span></div>
  </div>`;
}
function eInvite(c) {
  if (eStat()[c.id] === 'invited') return `<div class="e-invite done in">${ic('check', 16)}<div><b>Invite sent to ${esc(eFirst(c))}</b><div class="mut">From you, by email${ecand.sent ? `: "${esc(ecand.sent.slice(0, 120))}${ecand.sent.length > 120 ? '…' : ''}"` : ''}. ${esc(eFirst(c))} keeps all their feedback either way.</div>${eWhy()[c.id] ? `<div class="mut">Why: ${esc(eWhy()[c.id])} · kept for your team</div>` : ''}</div><button class="chip" data-estat="">Undo</button></div>`;
  if (!ecand.invite) return '';
  return `<form class="e-invite in" id="e-invite-form"><div style="flex:1;display:flex;flex-direction:column;gap:10px">
   <div class="row" style="flex-wrap:wrap"><b>Invite ${esc(eFirst(c))} to the next interview round</b><span class="mut" style="font-size:12.5px">MAYBE never invites or rejects on its own. This is sent only when you press Send.</span></div>
   <textarea name="msg" rows="3">${esc(T.inviteDefault.replace('{first}', eFirst(c)))}</textarea>
   <label class="e-why">Why this candidate? (one line, kept for your team)<input name="why" required maxlength="160" autocomplete="off"></label>
   <label class="row e-confirm"><input type="checkbox" name="ok" required> I listened to at least one of ${esc(eFirst(c))}'s calls myself</label>
   <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" type="submit">${ic('send', 13)} Send invite</button><button class="btn ghost" type="button" data-einv="0">Cancel</button></div></div></form>`;
}
/* ---------- live hour panels (chat B) ---------- */
/* a moment of a call: plays the recording from that second when there is one, else shows it on the hour's timeline */
const eJump = (c, call, ms, label) => `<button class="r-moment" data-ejump="${eMm(eHourAt(call, ms, c.t0))}" data-eaudio="${call.prospect}|${Math.round(ms || 0)}" title="${call.detail.recording ? 'Play this moment' : 'Show this moment on the timeline'}">${ic('play', 10)} ${label || hMs(ms)}</button>`;

/* ---------- the recording of the call shown in "The checks, call by call" (chat A: TRIAL_AUDIO) ---------- */
const eA = { key: '', url: null, el: null };
function eAudio() {
  if (eA.el) return eA.el;
  const a = eA.el = new Audio(); a.preload = 'auto';
  const paint = () => {
    const box = $('#e-player'); if (!box) return;
    const len = +box.dataset.len || 1, t = Math.min(len, a.currentTime);
    const ph = box.querySelector('.e-ph'); if (ph) ph.style.left = (t / len * 100) + '%';
    box.querySelectorAll('.e-bars i').forEach((b, i, all) => b.classList.toggle('on', i / all.length * len <= t));
    const tm = box.querySelector('.e-ptime'); if (tm) tm.textContent = `${eMm(t)} / ${eMm(len)}`;
    const pb = box.querySelector('[data-eplay]'); if (pb) { pb.innerHTML = ic(a.paused ? 'play' : 'pause', 13); pb.setAttribute('aria-label', a.paused ? 'Play the recording' : 'Pause'); }
  };
  ['timeupdate', 'play', 'pause', 'seeked'].forEach(ev => a.addEventListener(ev, paint));
  return a;
}
function eWantAudio(call) {
  const r = call && call.detail.recording;
  if (!r) return 'none';
  if (eA.key === r.id) return eA.url === 'loading' ? 'loading' : eA.url ? 'ready' : 'none';
  eA.key = r.id; eA.url = 'loading';
  if (eA.el) { eA.el.pause(); eA.el.removeAttribute('src'); }
  MAYBE_HOUR.audioUrl(call).then(url => {
    if (eA.key !== r.id) return;
    eA.url = url || null;
    if (url) eAudio().src = url;
    if (location.hash === '#candidate-live') { const y = scrollY; const keep = { t: ecand.t, pick: ecand.pick }; render(); Object.assign(ecand, keep); scrollTo(0, y); eMarketRun(); }
  });
  return 'loading';
}
/* a quote's moment: switch the checks panel to that call and play its recording from there; false = no recording */
function eAudioJump(v) {
  const [p, ms] = v.split('|'), c = eGet('live'); if (!c || !c.hour) return false;
  const G = c.hour.graded, i = G.findIndex(x => x.prospect === p); if (i < 0 || !G[i].detail.recording) return false;
  const seek = () => { const a = eAudio(); a.currentTime = +ms / 1000; a.play().catch(() => { }); const pl = openFold($('#e-player')); if (pl) pl.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  if (ecand.call !== i) { ecand.call = i; const y = scrollY; render(); scrollTo(0, y); eMarketRun(); }
  if (eWantAudio(G[i]) === 'ready') seek(); else if (eA.url === 'loading') { const wait = () => eA.url === 'loading' ? setTimeout(wait, 100) : eA.url && seek(); wait(); } else return false;
  return true;
}
function ePlayer(call) {
  const st = eWantAudio(call), g = call.grade;
  if (st === 'none') return '';
  if (st === 'loading') return `<div class="e-player e-ploading"><span class="db-dots"><i></i><i></i><i></i></span> Loading the recording…</div>`;
  const len = Math.max(1, (call.detail.recording.durationMs || call.detail.durationMs || 0) / 1000);
  const bars = Array.from({ length: 72 }, (_, i) => 22 + ((i * 53 + (i % 7) * 31) % 70));
  const marks = g.checks.filter(ch => ch.atMs != null && ch.status !== 'not_applicable').map(ch => `<button class="e-pmark ${ch.status === 'met' ? 'good' : 'miss'}" style="left:${Math.min(99, ch.atMs / 1000 / len * 100)}%" data-eseek="${ch.atMs}" title="${hMs(ch.atMs)} · ${esc(ch.label)}" aria-label="${hMs(ch.atMs)} ${esc(ch.label)}"></button>`).join('');
  const t = eA.el ? Math.min(len, eA.el.currentTime) : 0;
  return `<div class="e-player" id="e-player" data-len="${len}">
    <button class="btn e-pplay" data-eplay aria-label="${eA.el && !eA.el.paused ? 'Pause' : 'Play the recording'}">${ic(eA.el && !eA.el.paused ? 'pause' : 'play', 13)}</button>
    <div class="e-pwave" data-eseekbar><div class="e-bars">${bars.map((h, i) => `<i style="height:${h}%" class="${i / bars.length * len <= t ? 'on' : ''}"></i>`).join('')}</div>${marks}<span class="e-ph" style="left:${t / len * 100}%"></span></div>
    <span class="mono e-ptime">${eMm(t)} / ${eMm(len)}</span>
    <span class="dim e-pnote">Recording · both voices · kept in this browser · marks: checks met / missed</span></div>`;
}
const eDots = m => `<span class="e-ms" title="Permission · Pain found · Objection handled · Next step">${['permission', 'pain', 'objection', 'nextStep'].map(k => `<i class="${m[k] ? 'on' : ''}"></i>`).join('')}</span>`;
function eRoundup(c) {
  const H = c.hour;
  const rows = H.calls.map((call, i) => {
    const g = call.grade, who = hFirst(call.prospect);
    if (!g) return `<tr><td><b>${i + 1} · ${esc(who)}</b></td><td colspan="5" class="mut">${call.status === 'error' ? 'Review not available right now' : '<span class="db-dots"><i></i><i></i><i></i></span> Reviewing…'}</td></tr>`;
    const co = g.coach, after = call.afterFeedback;
    const coachCell = co.status === 'not_applicable' ? '<span class="dim">no pushback</span>' : `${co.status === 'met' ? 'Asked first' : 'Answered straight away'}${co.atMs != null && co.quote ? ' ' + eJump(c, call, co.atMs) : ''}${after ? '' : ' <span class="dim">· before feedback</span>'}`;
    return `<tr>
      <td><span class="row" style="gap:8px">${av(call.prospect, 26)}<b style="font-weight:500">${i + 1} · ${esc(who)}</b></span></td>
      <td>${hOutcomeChip(g)}${g.outcome.text.includes('·') ? `<div class="mut" style="font-size:12px;margin-top:3px">${esc(g.outcome.text.replace(/^[^·]*· ?/, ''))}</div>` : ''}${g.crm && g.crm.logged ? `<div class="e-crm ${g.crm.matches ? 'ok' : 'no'}">${esc(g.crm.text)}</div>` : '<div class="e-crm no">Not logged in the CRM</div>'}</td>
      <td><span class="mono">${g.score == null ? '<span class="dim">too short</span>' : `Score ${g.score}<span class="dim"> / 100</span>`}</span>${g.edited ? ' <span class="e-edited">edited</span>' : ''}<div style="margin-top:3px">${g.provenance.grade === 'AI review' ? '<span class="pv ai">AI review · 18 checks, each with a quote</span>' : '<span class="pv rule">Rule-based estimate</span>'}</div></td>
      <td>${eDots(g.milestones)}</td>
      <td>${g.flags.length ? `<span class="e-needs">Needs review</span>` : '<span class="dim">none</span>'}</td>
      <td style="font-size:12.5px">${coachCell}</td></tr>`;
  }).join('');
  const flags = H.flags.map(f => { const call = H.calls.find(x => x.prospect === f.prospect); return `<div class="e-redflag in"><span class="e-flag">!</span><div><b>Needs review · ${esc(E_FLAG[f.kind] || f.label)}</b> <span class="mut">· call with ${esc(hFirst(f.prospect))}</span><div class="e-q">"${esc(f.quote)}" · ${hMs(f.atMs)}</div>${f.reason ? `<div class="dim" style="font-size:12px">${esc(f.reason)}</div>` : ''}</div>${eJump(c, call, f.atMs)}</div>`; }).join('');
  const o = H.outcomes;
  return `<section class="panel e-round in">
    <div class="row e-tl-head"><b>This hour, call by call</b><span class="e-hidden">${ic('reye', 12)} Not shown to the candidate</span><span class="mut e-hide-s" style="font-size:12.5px">Outcome, score and flags never mix</span></div>
    <div style="overflow-x:auto"><table class="tbl e-rtbl"><thead><tr><th>Call</th><th>Outcome <span class="pv rule">Rule-based · from what was agreed on the call</span></th><th>Score</th><th>Milestones</th><th>Red flags</th><th>Katrin's feedback</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="row e-hourline"><span>${[o.booked && `<b class="mono">${o.booked}</b> booked`, o.advanced && `<b class="mono">${o.advanced}</b> advanced`, o.not_advanced && `<b class="mono">${o.not_advanced}</b> not advanced`].filter(Boolean).join(' · ')}</span><span>Average score <b class="mono">${H.avgScore ?? '—'}</b>, each call counts the same</span><span>Coachability: <b>${esc(H.coach.label)}</b></span><span>CRM logged <b class="mono">${H.crmLogged}/${H.graded.length}</b></span></div>
    ${flags ? `<div class="e-flags"><div class="row"><b style="font-size:13.5px">Red flags · not points</b><span class="mut" style="font-size:12.5px">questions for the interview, with the exact words</span><span style="margin-left:auto">${H.graded.every(x => x.grade.provenance.grade === 'AI review') ? PV.ai : PV.rule}</span></div>${flags}</div>` : ''}
    <div class="dim e-tl-foot">Outcome: computed by code from what the AI extracted (agreed step, day, time, who). Score: yes/no questions per stage, each checked against the transcript. Milestones: permission · pain found · objection handled · next step.</div>
  </section>`;
}
function eCoachLive(c) {
  const H = c.hour, CO = H.coach;
  const row = call => {
    const g = call.grade; if (!g) return '';
    const co = g.coach, who = hFirst(call.prospect);
    return `<div class="e-crow"><div class="row" style="gap:6px"><b style="font-size:13px">${esc(who)}</b><span class="dim" style="font-size:12px">${call.afterFeedback ? 'after the 1:1' : 'before the 1:1'}</span><span class="e-cst ${co.status === 'met' ? 'yes' : co.status === 'not_applicable' ? '' : 'no'}">${co.status === 'met' ? 'Asked first' : co.status === 'not_applicable' ? 'No pushback' : 'Answered straight away'}</span></div>
      ${co.buyerQuote ? `<div class="e-q"><span class="mut">${esc(who)}:</span> "${esc(co.buyerQuote)}" ${co.buyerAtMs != null ? eJump(c, call, co.buyerAtMs) : ''}</div>` : ''}
      ${co.quote ? `<div class="e-q"><span class="mut">Candidate:</span> "${esc(co.quote)}" ${co.atMs != null ? eJump(c, call, co.atMs) : ''}</div>` : ''}</div>`;
  };
  return `<div class="panel e-pad">
    <div class="row"><b style="font-size:14px">Coachability: did they use Katrin's feedback?</b><span style="margin-left:auto" class="row">${PV.ai}${PV.rule}</span></div>
    <div class="mut" style="font-size:13px;margin:4px 0 8px">Feedback after call 1: "${esc(HOUR_FEEDBACK)}"</div>
    <div class="e-cverdict ${CO.status}">${esc(CO.label)}</div>
    ${H.calls.map(row).join('')}
    <div class="dim" style="font-size:12px;margin-top:8px">The check "Asked before answering": an AI finds the buyer's first pushback in each call and checks the candidate's next words, with the quote; code compares call 1 with the calls after the 1:1.</div>
  </div>`;
}
function eNotesLive(c) {
  const H = c.hour, st = { captured: ['Captured', 2], partly: ['Partly', 1], missing: ['Missing', 0] };
  const blocks = H.graded.map(call => {
    const n = call.grade.notes, who = hFirst(call.prospect);
    const items = n.items.filter(i => i.inCall);
    return `<div class="e-nblock"><div class="row" style="margin-top:8px"><b style="font-size:13px">${esc(who)}</b><span class="mono acc" style="margin-left:auto">${n.of ? `${n.captured}/${n.of}` : '—'}</span></div>
      ${!n.written ? '<div class="mut" style="font-size:12.5px;padding:4px 0">No notes written for this call.</div>' : ''}
      ${items.map(i => `<div class="e-nrow"><span class="mut">${esc(i.label)}</span><span>${i.noteWords ? esc(i.noteWords) : '<span class="dim">—</span>'}${i.inNotes !== 'captured' && i.callQuote ? `<span class="dim e-ref">heard: "${esc(i.callQuote)}"</span>` : ''}</span><span class="e-nst s${st[i.inNotes][1]}">${st[i.inNotes][0]}</span></div>`).join('')}
      ${n.invented.map(x => `<div class="e-nrow"><span class="mut">Never said</span><span>${esc(x)}</span><span class="e-nst s0">Check</span></div>`).join('')}
      ${n.written && !items.length ? '<div class="mut" style="font-size:12.5px;padding:4px 0">No reference facts came up in this call.</div>' : ''}</div>`;
  }).join('');
  return `<div class="panel e-pad"><div class="row"><b style="font-size:14px">Call notes vs transcript</b><span style="margin-left:auto">${PV.ai}</span></div>
   <div class="mut" style="font-size:12.5px;margin:4px 0 4px">What the candidate wrote, next to what was actually said in each call. Only facts that came up count.</div>${blocks || '<div class="mut" style="font-size:13px">Appears when a call is reviewed.</div>'}</div>`;
}

/* paquete 1, 3.8 + paquete 4, 2.1: every check of every call with its quote; the employer can change one, with a reason */
function eScorecard(c) {
  const G = c.hour.graded; if (!G.length) return '';
  const i = Math.min(ecand.call, G.length - 1), call = G[i], g = call.grade;
  const STATUS = ['met', 'partial', 'missed', 'not_applicable'];
  const sec = s => `<div class="e-sec" id="e-sc-${s.id}"><div class="row"><b style="font-size:13.5px">${esc(s.label)}</b><span class="dim mono" style="font-size:11px">${s.points} pts</span><span class="mono" style="margin-left:auto">${s.applicable ? `${s.met}/${s.applicable}` : 'n/a'}</span></div>
    ${s.checks.map(ch => { const key = `${call.prospect}|${ch.id}`; return `<div class="e-chk ${ch.status}"><span class="e-chk-st">${H_STATUS[ch.status]}</span><div class="e-chk-b"><div>${esc(ch.label)}${ch.edited ? ` <span class="e-edited" title="AI review said: ${esc(H_STATUS[ch.aiStatus])} · reason: ${esc(ch.editNote)}">Edited by reviewer</span>` : ''}</div>${ch.quote && ch.status !== 'not_applicable' ? `<div class="e-q">"${esc(ch.quote)}" ${ch.atMs != null ? eJump(c, call, ch.atMs) : ''}</div>` : ''}</div><button class="chip e-editbtn" data-eedit="${key}" aria-label="Edit ${esc(ch.label)}">Edit</button></div>
      ${ecand.edit === key ? `<form class="e-editf in" id="e-editf" data-key="${key}"><b>Change this check · Why? (required)</b><div class="row" style="gap:6px;flex-wrap:wrap"><select name="to">${STATUS.map(st => `<option value="${st}" ${st === ch.status ? 'selected' : ''}>${H_STATUS[st]}</option>`).join('')}</select><input name="why" required maxlength="200" placeholder="One line, kept in the log" autocomplete="off"></div><div class="row" style="gap:6px"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-eedit="">Cancel</button></div></form>` : ''}`; }).join('')}</div>`;
  return `<section class="panel e-score in" id="e-score">
    <div class="row e-tl-head" style="padding:12px 16px 6px"><b>The checks, call by call</b><span class="e-hidden">${ic('reye', 12)} Not shown to the candidate</span><span style="margin-left:auto">${g.provenance.grade === 'AI review' ? '<span class="pv ai">AI review · 18 checks, each with a quote</span>' : '<span class="pv rule">Rule-based estimate</span>'}</span></div>
    <div class="row" style="padding:0 16px 8px;gap:10px;flex-wrap:wrap"><div class="seg">${G.map((x, k) => `<button class="${k === i ? 'on' : ''}" data-ecall="${k}">${k + 1} · ${esc(hFirst(x.prospect))}</button>`).join('')}</div><span class="mono" style="font-size:13px">Score ${g.score == null ? '—' : g.score} / 100${g.edited ? ' · edited' : ''}</span><span class="mut" style="font-size:12.5px">${hOutcomeChip(g)} kept apart</span></div>
    ${ePlayer(call)}
    <div class="e-secs">${g.sections.map(sec).join('')}</div>
    <div class="dim e-tl-foot" style="padding:0 16px 12px">Score = for each stage, its points × the share of its checks met (partly = half); stages that didn't come up hand their points to the others. A change needs a reason and is logged; the AI's reading stays visible.</div>
  </section>`;
}
/* paquete 4, 2.2: the two heaviest missed checks and the two heaviest met ones, each with its quote and moment */
function eStepIn(c) {
  const all = c.hour.graded.flatMap(call => call.grade.sections.flatMap(s => s.checks.map(ch => ({ ch, call, w: s.points / s.checks.length }))));
  const pick = st => { const seen = new Set(); return all.filter(x => x.ch.status === st).sort((a, b) => b.w - a.w).filter(x => !seen.has(x.ch.id) && seen.add(x.ch.id)).slice(0, 2); };
  const item = ({ ch, call }) => `<div class="e-step"><b style="font-size:13px">${esc(ch.label)}</b> <span class="mut" style="font-size:12px">· ${esc(hFirst(call.prospect))}</span>${ch.quote ? `<div class="e-q">"${esc(ch.quote)}" ${ch.atMs != null ? eJump(c, call, ch.atMs) : ''}</div>` : `<div class="dim" style="font-size:12px">${esc(ch.tip || '')}</div>`}</div>`;
  const miss = pick('missed'), keep = pick('met');
  if (!miss.length && !keep.length) return '';
  return `<div class="panel e-pad"><div class="row"><b style="font-size:14px">Where to step in · What to reinforce</b><span style="margin-left:auto">${PV.rule}</span></div>
    <div class="label" style="margin-top:8px">If you hire them, start coaching here</div>${miss.map(item).join('') || '<div class="mut" style="font-size:13px">Nothing missed in the heaviest checks.</div>'}
    <div class="label" style="margin-top:10px">Keep this</div>${keep.map(item).join('') || '<div class="mut" style="font-size:13px">Nothing met yet.</div>'}</div>`;
}
/* paquete 4, 2.3: facts about how the trial was taken. Not a verdict. */
function eIntegrity(c) {
  const log = c.log || [], m = eMetrics(c), H = c.hour;
  const clock = at => { const t = 9 * 3600 + 30 * 60 + Math.max(0, at || 0); return `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor(t % 3600 / 60)).padStart(2, '0')}`; };
  const consent = (window.TRIAL_LOG ? TRIAL_LOG.read() : []).find(e => e.type === 'doc.consent');
  const tries = {}; (window.TRIAL_LOG ? TRIAL_LOG.read() : []).filter(e => e.type === 'call.ended').forEach(e => { tries[e.prospect] = (tries[e.prospect] || 0) + 1; });
  const again = Object.entries(tries).filter(([, n]) => n > 1);
  const versions = [...new Set(H.graded.map(x => x.detail.buyerVersion).filter(Boolean))];
  const pastes = log.filter(e => /paste/.test(e.type || ''));
  const review = H.graded.filter(x => x.grade.flags.length).length;
  const rows = [
    [!!consent, consent ? `Told it's assessed and that buyers are AI · ${clock(consent.at)}` : 'Consent step not logged in this session'],
    [!again.length, again.length ? again.map(([p, n]) => `Called ${hFirst(p)} ${n} times; the last attempt is graded`).join(' · ') : 'One attempt per call, no restarts'],
    [versions.length === 1 && H.graded.every(x => x.detail.buyerVersion), versions.length === 1 && H.graded.every(x => x.detail.buyerVersion) ? `Same buyers as every other candidate (v. ${versions[0]})` : versions.length > 1 ? 'Different buyer version: compare with care' : 'Buyer version not recorded for these calls'],
    [m.away === 'None', m.away === 'None' ? 'Never left the trial tab' : `Left the trial tab ${m.away}`],
    [!pastes.length, pastes.length ? `Pasted text ${pastes.length}×${pastes[pastes.length - 1].into || pastes[pastes.length - 1].field ? ` · into ${pastes[pastes.length - 1].into || pastes[pastes.length - 1].field}` : ''}` : 'No pasted text'],
    [!review, review ? `${review} call${review > 1 ? 's' : ''} need${review > 1 ? '' : 's'} review` : 'No call needs review'],
  ];
  return `<div class="panel e-pad"><div class="row"><b style="font-size:14px">How the trial was taken</b><span style="margin-left:auto">${PV.rule}</span></div>
    ${rows.map(([ok, t]) => `<div class="e-int ${ok ? 'ok' : 'look'}"><i></i><span>${esc(t)}</span></div>`).join('')}
    <div class="dim" style="font-size:11.5px;margin-top:8px">These are facts to look at, not a verdict. A person decides.</div></div>`;
}

function candidateScreen(id) {
  const all = eAll(); let c = eGet(id) || T.cands[0];
  if (ecand.id !== c.id) { ecand.id = c.id; ecand.t = 0; ecand.pick = -1; ecand.playing = false; ecand.invite = false; ecand.sent = ''; }
  const idx = all.findIndex(x => x.id === c.id), prev = all[(idx + all.length - 1) % all.length], next = all[(idx + 1) % all.length];
  const M = T.cohortMedian, st = eStat()[c.id];
  const y = v => 130 - v * 25, x = i => 70 + i * 150;
  const LH = c.live && c.hour;
  const sc = eHourScore(c), co = eCoachOf(c), fl = eMetrics(c).flags + eRedFlags(c), bk = eBooked(c);
  /* v2: the verdict in one sentence, from the same facts as the tiles below */
  const verdict = [bk ? `Booked ${bk} meeting${bk > 1 ? 's' : ''}` : 'Booked no meeting', sc != null ? `scored ${sc} on the hour's checks` : '', co === 'used' ? 'used Katrin\'s feedback on the next call' : co === 'already' ? 'already asked before answering pushback' : co === 'not_yet' ? 'didn\'t use Katrin\'s feedback yet' : ''].filter(Boolean).join(', ') + (fl ? `. ${fl} flag${fl > 1 ? 's' : ''} to ask about in the interview.` : '. No flags.');
  const tiles = [
    ['Meetings', bk ? `${bk} booked` : 'None', /advanced|follow/.test(c.o) ? c.o : 'from what was agreed on the calls', bk ? 'good' : '', PV.rule, 'flag'],
    LH ? ['Logged in the CRM', `${c.hour.crmLogged} of ${c.hour.graded.length}`, 'calls saved with an outcome and a next step', c.hour.crmLogged === c.hour.graded.length ? 'good' : 'warn', PV.rule, 'task'] : ['Call-1 notes', eMetrics(c).notes, 'facts in their notes, against the transcript', 'brand', PV.rule, 'note'],
    ['Katrin\'s feedback', E_COACH_LABEL[co], co === 'used' ? 'changed the next call after the 1:1' : co === 'already' ? 'asked first from call 1' : co === 'not_yet' ? 'still answered pushback straight away' : 'no pushback to check yet', E_COACH_TONE[co] || '', PV.rule, 'ear'],
    ['Flags', fl ? `${fl} to ask about` : 'None', fl ? 'questions for the interview, not verdicts' : 'no tab switches, pastes or red flags', fl ? 'bad' : 'good', PV.rule, 'flag'],
  ];
  const skills = `<div class="panel e-pad"><div class="row" style="justify-content:space-around;flex-wrap:wrap">${[['Sales craft', T.hard, c.h, M.h], ['How they work', T.soft, c.so, M.so]].map(([t, a, v, m]) => !v ? `<div class="e-nomeasure-box"><b>${t}</b><span>Not scored for a live hour. Listening, composure and ownership need a person's look: use the timeline and the calls.</span></div>` : `<div style="text-align:center"><div class="mut" style="font-size:13.5px">${t} · <b class="acc">${avg(v)}</b> <span class="dim" style="font-size:12px">median ${avg(m)}</span></div>${hex(v, a, { size: 230, font: 10, compare: m })}</div>`).join('')}</div>
      <div class="stats" style="--min:150px;margin-top:8px">${(LH ? [['Talk / listen', `${c.talk} / ${100 - c.talk}%`, c.talk <= 60 && c.talk >= 40], ['Longest monologue', c.mono, eSec(c.mono) <= 45], ['Talk speed', c.wpm ? `${c.wpm} wpm` : '—', null], ['Questions asked', `${c.hour.questions}`, null]] : [['Talk / listen', `${c.talk} / ${100 - c.talk}%`, c.talk <= 50 && c.talk >= 35], ['Talk speed', `${c.wpm} wpm`, c.wpm <= 160], ['Filler words', `${c.fill} / min`, c.fill < 2], ['Longest monologue', c.mono, eSec(c.mono) <= 45]]).map(([a, b, g]) => `<div style="padding:12px 14px"><div class="mut" style="font-size:12.5px">${a}</div><div style="font-size:19px;font-weight:700;font-family:var(--display);margin-top:2px">${b}</div><div style="margin-top:4px">${g == null ? '<span class="dim" style="font-size:12px">value only</span>' : `<span class="tag ${g ? 'good' : 'warn'}">${g ? 'In range' : 'Watch'}</span>`}</div></div>`).join('')}</div>
      <p class="e-source plain"><span class="pv ai">AI review</span> skills, dashed = cohort median · <span class="pv rule">Rule-based</span> talk numbers${LH ? ', approx., from the transcripts' : ''}</p></div>`;
  const coachSample = `<div class="panel e-pad">
      <div class="mut" style="font-size:14px;margin:0 0 6px">Feedback after call 1: "${esc(HOUR_FEEDBACK)}" Related habit below: questions before the first pitch.</div>
      <svg viewBox="0 0 420 156" style="width:100%;max-width:640px;height:auto;display:block" role="img" aria-label="Questions before first pitch: ${c.q.join(', ')}">
       ${[0, 1, 2, 3, 4].map(v => `<line x1="40" x2="410" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--line)"/><text x="28" y="${y(v) + 4}" font-size="10" text-anchor="end" style="fill:var(--dim);font-family:var(--font)">${v}</text>`).join('')}
       <rect x="120" y="8" width="100" height="127" style="fill:var(--accent-soft)"/><text x="170" y="21" font-size="10.5" text-anchor="middle" style="fill:var(--accent-ink);font-family:var(--font)">Katrin's 1:1</text>
       <polyline points="${M.q.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" style="fill:none;stroke:var(--mut);stroke-dasharray:4 4" stroke-width="2"/>
       <polyline class="draw" points="${c.q.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" style="fill:none;stroke:var(--accent-strong)" stroke-width="2.5"/>
       ${c.q.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4.5" style="fill:var(--accent-strong)"/>`).join('')}
       ${['Call 1', 'Call 2', 'Call 3'].map((l, i) => `<text x="${x(i)}" y="152" font-size="11" text-anchor="middle" style="fill:var(--mut);font-family:var(--font)">${l}</text>`).join('')}
      </svg>
      <p class="e-source plain"><span class="pv rule">Rule-based</span> questions before the first pitch · solid: ${esc(eFirst(c))} · dashed: cohort median</p></div>`;
  const evid = `<div class="e-evgrid"><div class="panel e-pad"><b>Evidence</b>
      ${c.ev.map(([s, t, m]) => `<div class="row e-ev"><span class="e-ev-ic">${ic('eclip', 12)}</span><div><b style="font-size:13px">${esc(s)}</b><div style="font-size:14px;color:var(--ink2);margin:2px 0 6px">${esc(t)}</div>${m ? `<button class="r-moment" data-ejump="${m}">${ic('play', 10)} ${m} in the hour</button>` : ''}</div></div>`).join('')}</div>
     <div class="panel e-pad"><div class="row"><b>Objections</b><span style="margin-left:auto">${PV.ai}</span></div>
      ${c.obj.map(([o, r, s, t]) => `<div class="e-obj"><div>${esc(o)}<div class="mut" style="font-size:13px;margin-top:2px">${esc(r)}</div>${/^\d+:\d\d$/.test(t) ? `<button class="r-moment" data-ejump="${t}" style="margin-top:5px">${ic('play', 10)} ${t}</button>` : `<span class="dim" style="font-size:11.5px">${esc(t)}</span>`}</div><span class="r-res ${s === 'Handled' ? 'ok' : s === 'Missed' ? 'no' : 'pt'}">${s}</span></div>`).join('')}</div></div>`;
  const nCalls = LH ? c.hour.calls.length : 3;
  /* v3: the calls as cards you can see at once (Hyperbound-style call list), a decision panel that stays beside the evidence */
  const callCards = LH ? `<section class="e-calls"><div class="row e-secrow"><h2 class="h2">The calls</h2><span class="mut">${nCalls} call${nCalls > 1 ? 's' : ''} · outcome, score and the moments that matter</span></div>
    <div class="e-callgrid">${c.hour.calls.map((call, k) => { const g = call.grade, who = hFirst(call.prospect); if (!g) return `<div class="e-callcard"><div class="row" style="gap:10px">${av(call.prospect, 40)}<b>${k + 1} · ${esc(who)}</b></div><span class="mut">${call.status === 'error' ? 'Review not available right now' : 'Reviewing…'}</span></div>`; const gi = c.hour.graded.findIndex(x => x.prospect === call.prospect); return `<div class="e-callcard">
      <div class="row" style="gap:12px">${av(call.prospect, 44)}<div style="min-width:0;flex:1"><b class="e-callname">Call ${k + 1} · ${esc(who)}</b><div class="mut" style="font-size:13px">${esc((T.prospects[call.prospect] || {}).co || '')}${call.detail.durationMs ? ' · ' + eMm(Math.round(call.detail.durationMs / 1000)) : ''}</div></div>${eRing(g.score, 52, 6)}</div>
      <div class="e-card-tags">${hOutcomeChip(g)}<span class="tag ${g.flags.length ? 'bad' : ''}">${g.flags.length ? `${g.flags.length} red flag${g.flags.length > 1 ? 's' : ''}` : 'No red flags'}</span><span class="tag ${g.coach.status === 'met' ? 'good' : g.coach.status === 'not_applicable' ? '' : 'bad'}">${g.coach.status === 'met' ? 'Asked first' : g.coach.status === 'not_applicable' ? 'No pushback' : 'Answered straight away'}</span></div>
      <div class="e-callsec">${g.sections.map(x => `<span class="e-secpill ${x.share == null ? '' : x.share >= .75 ? 'good' : x.share >= .45 ? 'warn' : 'bad'}" title="${esc(x.label)}: ${x.applicable ? `${x.met}/${x.applicable}` : 'didn\'t come up'}">${esc(x.label)} <b>${x.applicable ? `${x.met}/${x.applicable}` : '–'}</b></span>`).join('')}</div>
      <div class="row" style="gap:8px;margin-top:auto;flex-wrap:wrap">${gi >= 0 ? `<button class="btn ghost e-callbtn" data-ecall="${gi}">${ic('check', 14)} See every check</button>` : ''}${call.detail.recording ? `<button class="btn ink e-callbtn" data-eaudio="${call.prospect}|0" data-ejump="${eMm(eHourAt(call, 0, c.t0))}">${ic('play', 13)} Play the call</button>` : ''}</div>
     </div>`; }).join('')}</div>
    <p class="e-source plain"><span class="pv rule">Rule-based</span> outcome, from what was agreed on the call · <span class="pv ${c.hour.graded.every(x => x.grade.provenance.grade === 'AI review') ? 'ai">AI review' : 'rule">Rule-based estimate'}</span> score and steps, each check backed by a quote</p></section>` : '';
  return `<div class="screen e2">${empHead('Candidates')}
   <section class="band e-chero">
    <div class="row e-chero-nav"><a href="#employer" class="row e-back">${ic('left', 15)} All candidates</a><span class="e-chero-steps">${eSteps(st === 'invited' || ecand.invite ? 3 : 2)}</span><span class="row" style="margin-left:auto;gap:6px"><a class="btn ghostband e-navbtn" href="#candidate-${prev.id}" aria-label="Previous candidate">${ic('left', 15)}</a><a class="btn ghostband e-navbtn" href="#candidate-${next.id}" aria-label="Next candidate">${ic('right', 15)}</a></span></div>
    <div class="e-chero-main">
     ${eAv(c, 84)}
     <div class="e-chero-txt"><div class="row" style="gap:8px;flex-wrap:wrap"><h1 class="h1">${esc(c.n)}</h1>${c.live ? '<span class="e-livechip"><i></i>Live</span>' : '<span class="e-sample onband">sample candidate</span>'}</div>
      <div class="e-chero-sub">${esc(c.s)} · Plotline SDR trial · ${c.live ? new Date().toLocaleDateString('en-GB', { month: 'short', day: 'numeric' }) : 'Dec 16'} · ranks #${eRank(c)} of ${all.length} on this page</div>
      <p class="e-verdict">${esc(verdict)}</p></div>
     <div class="e-chero-score">${eRing(sc, 120, 10)}<span>score · ${LH ? 'average of the calls' : 'the hour\'s checks'}</span></div>
    </div>
   </section>
   <div class="e-wrap e2-body e-cbody e-cgrid3">
    <div class="e-cmain">
     <div class="e-tiles">${tiles.map(([l, v, sub, tone, pv]) => `<div class="e-tile ${tone}"><div class="row e-tile-l"><span>${l}</span>${pv}</div><b class="e-tile-v">${esc(v)}</b><span class="e-tile-s">${esc(sub)}</span></div>`).join('')}</div>
     ${eInvite(c)}
     ${callCards}
     <div class="row e-secrow"><h2 class="h2">More evidence</h2><span class="mut">open what you need</span></div>
     ${LH ? fold('cchecks', 'check', 'Every check, with the quote', 'Listen to the recording and read why each check was met or missed; change one with a reason', '', eScorecard(c)) : ''}
     ${fold('ctimeline', 'clock', 'Replay the hour', 'The hidden activity log: prep, calls, Katrin, inbox, CRM and flags on one timeline', '<span class="tag">not shown to the candidate</span>', eTimeline(c), !LH)}
     ${fold('ccoach', 'ear', 'Did they use Katrin\'s feedback?', 'Pushback before and after the 1:1, with the exact words', `<span class="tag ${E_COACH_TONE[co] || ''}">${esc(E_COACH_LABEL[co])}</span>`, LH ? eCoachLive(c) : coachSample)}
     ${LH ? fold('cstep', 'flag', 'Where to step in', 'If you hire them: what to coach first and what to keep', '', eStepIn(c)) : fold('cev', 'flag', 'Evidence and objections', 'Key moments of the hour and how they handled pushback', '', evid)}
     ${fold('cmarket', 'users', 'What simulated buyers thought', 'A synthetic market reads the calls: convinced, needs more proof, not convinced', '<span class="tag warn">synthetic estimate</span>', eMarket(c))}
     ${fold('cnotes', 'note', 'Notes against what was said', 'What they wrote in the CRM next to the transcript', '', eNotes(c))}
     ${fold('cskills', 'chart', 'Skills and talk numbers', 'Skill shapes against the cohort, talk share, speed and monologues', '', skills)}
    </div>
    <aside class="e-caside">
     <div class="e-decide"><div class="row" style="justify-content:space-between"><b class="e-decide-h">Your decision</b>${eStatChip(c.id)}</div>
      <p class="mut">MAYBE never invites or rejects on its own. A person decides.</p>
      ${st === 'invited' ? '' : `<button class="btn e-full" data-einv="1">${ic('send', 14)} Invite to next round</button>`}
      <div class="row" style="gap:8px"><button class="btn ghost e-half" data-estat="${st === 'short' ? '' : 'short'}"${st === 'invited' ? ' disabled' : ''}>${ic('estar', 14, st === 'short' || st === 'invited' ? 'fill:currentColor' : '')} ${st === 'short' || st === 'invited' ? 'Shortlisted' : 'Shortlist'}</button>${st === 'invited' ? '' : '<button class="btn ghost e-half" data-estat="notnow">Not now</button>'}</div></div>
     <div class="e-katrin2">${av('katrin', 40)}<div><div class="row" style="gap:6px;flex-wrap:wrap"><b>Katrin's note</b><span class="mut" style="font-size:12.5px">${LH ? 'AI manager · summary, no verdict' : `AI manager · would hire: ${c.v}`}</span></div><p>"${esc(c.note)}"</p><span class="dim" style="font-size:12px">${PV[c.notePv || 'ai']} A suggestion, not a decision. ${c.live ? 'The candidate' : esc(eFirst(c))} never sees it.</span></div></div>
     ${LH ? eIntegrity(c) : `<div class="panel e-pad"><b>At a glance</b><div class="e-card-tags" style="margin-top:8px">${c.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div></div>`}
    </aside>
   </div></div>`;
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
    else if ('eview' in ds) { emp.view = ds.eview; render(); }
    else if ('esel' in ds) { if (emp.sel.has(ds.esel)) emp.sel.delete(ds.esel); else { if (emp.sel.size >= 3) emp.sel.delete([...emp.sel][0]); emp.sel.add(ds.esel); } render(); }
    else if ('eclear' in ds) { emp.sel.clear(); emp.bulk = false; render(); }
    else if ('ebulk' in ds) { emp.bulk = ds.ebulk === '1'; render(); }
    else if ('cand' in ds && t.matches('tr')) { location.hash = 'candidate-' + ds.cand; }
    else if ('egrid' in ds) { const [id, sec] = ds.egrid.split('|'); ecand.focus = sec; location.hash = 'candidate-' + id; }
    else return false;
    return true;
  },
};
SCREENS.employer.submit = e => {
  if (e.target.id !== 'e-bulk-form') return false;
  e.preventDefault();
  const ids = eAll().filter(c => emp.sel.has(c.id) && eStat()[c.id] !== 'invited').map(c => c.id);
  const why = (e.target.why && e.target.why.value || '').trim();
  ids.forEach(id => { eSetStat(id, 'invited'); eSetWhy(id, why); }); track('employer.invite', { ids, why }); emp.sel.clear(); emp.bulk = false; render(); return true;
};
SCREENS.candidate = {
  render: arg => candidateScreen(arg),
  enter(arg) {
    if (arg === 'live' && window.MAYBE_HOUR) { MAYBE_HOUR.refresh(); MAYBE_HOUR.market(); }
    eMarketRun();
    /* arriving from a cell of the grid: show that stage's checks (live) or the skill shapes (sample) */
    const f = ecand.focus; ecand.focus = '';
    if (f) setTimeout(() => { const el = $(arg === 'live' ? (['coach', 'crm'].includes(f) ? (f === 'coach' ? '.e-cverdict' : '.e-round') : `#e-sc-${f}`) : '[data-fold=cskills]'); if (el) { openFold(el); if (el.matches('details')) el.open = true; el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); el.classList.add('e-flash'); setTimeout(() => el.classList.remove('e-flash'), 2000); } }, 60);
  },
  click(t, ds) {
    if (!location.hash.startsWith('#candidate')) return false;
    if ('ept' in ds) { const ev = eEvents(eGet(ecand.id)); ecand.pick = +ds.ept; ecand.t = ev[ecand.pick].at; ecand.playing = false; eTlPaint(); }
    else if ('etplay' in ds) { ecand.playing = !ecand.playing; if (ecand.playing) { const end = +$('#e-scrub').max; if (ecand.t >= end) ecand.t = 0; eTlTick(); } else eTlPaint(); }
    else if ('eaudio' in ds && eAudioJump(ds.eaudio)) { /* played from the recording */ }
    else if ('ejump' in ds) { ecand.t = eSec(ds.ejump); ecand.pick = -1; ecand.playing = false; eTlPaint(); const tl = openFold($('#e-tl')); if (tl) tl.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    else if ('ecall' in ds) { if (t.closest('.e-callcard')) FOLD_OPEN.cchecks = true; ecand.call = +ds.ecall; ecand.edit = ''; if (eA.el) eA.el.pause(); const fromCard = !!t.closest('.e-callcard'), y = scrollY; render(); scrollTo(0, y); eMarketRun(); if (fromCard) { const f = $('[data-fold=cchecks]'); if (f) f.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }
    else if ('eplay' in ds) { const a = eAudio(); if (a.paused) { if (a.currentTime >= (+($('#e-player') || {}).dataset.len || 0) - 0.2) a.currentTime = 0; a.play().catch(() => { }); } else a.pause(); }
    else if ('eseek' in ds) { const a = eAudio(); a.currentTime = +ds.eseek / 1000; a.play().catch(() => { }); }
    else if ('eedit' in ds) { ecand.edit = ecand.edit === ds.eedit ? '' : ds.eedit; const y = scrollY; render(); scrollTo(0, y); eMarketRun(); const f = $('#e-editf input[name=why]'); if (f) f.focus({ preventScroll: true }); }
    else if ('estat' in ds) { eSetStat(ecand.id, ds.estat); if (!ds.estat) ecand.sent = ''; ecand.invite = false; render(); eMarketRun(); }
    else if ('einv' in ds) { ecand.invite = ds.einv === '1'; render(); eMarketRun(); if (ecand.invite) { const f = $('#e-invite-form textarea'); if (f) f.focus(); } }
    else return false;
    return true;
  },
  submit(e) {
    if (e.target.id === 'e-editf') {
      e.preventDefault();
      const [p, id] = e.target.dataset.key.split('|'), why = e.target.why.value.trim();
      if (!why) { e.target.why.focus(); return true; }
      ecand.edit = '';
      const y = scrollY; MAYBE_HOUR.override(p, id, e.target.to.value, why); scrollTo(0, y);
      return true;
    }
    if (e.target.id !== 'e-invite-form') return false;
    e.preventDefault(); ecand.sent = e.target.msg.value.trim(); const why = (e.target.why && e.target.why.value || '').trim(); eSetStat(ecand.id, 'invited'); eSetWhy(ecand.id, why); track('employer.invite', { ids: [ecand.id], why }); ecand.invite = false; render(); eMarketRun(); return true;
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

/* the live hour changed (a review or the market arrived): repaint without losing the timeline position */
document.addEventListener('hour:update', () => {
  const h = location.hash;
  if (h === '#employer') { render(); return; }
  if (h !== '#candidate-live') return;
  const was = (MAYBE_HOUR.marketStatus() || {}).status;
  const keep = { t: ecand.t, pick: ecand.pick };
  render(); Object.assign(ecand, keep); eTlPaint();
  if (was === 'ready') eMarketRun(); else { const sw = $('#e-swarm'); if (sw) eMarketRun(); }
  MAYBE_HOUR.market();
});
/* seek by clicking the waveform of the employer's player (a div, so it needs its own listener) */
document.addEventListener('click', e => {
  const w = e.target.closest('[data-eseekbar]'); if (!w || e.target.closest('.e-pmark')) return;
  const box = $('#e-player'), r = w.getBoundingClientRect(); if (!box) return;
  eAudio().currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (+box.dataset.len || 0);
});
addEventListener('hashchange', () => { if (location.hash !== '#candidate-live' && eA.el && !eA.el.paused) eA.el.pause(); });

/* v2: opening the market section replays its animation */
document.addEventListener('fold:toggle', e => { if (e.detail.key === 'cmarket' && e.detail.open) eMarketRun(); });
