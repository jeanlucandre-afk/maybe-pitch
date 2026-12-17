/* MAYBE trial · the company's side: the room with everyone (#employer) and one person's hour (#candidate-<id>, #candidate-live).
   Audience: the hiring manager. Everything the candidate doesn't see: the comparison, would-hire notes, coachability, the
   hidden activity log and the simulated market. Flow: compare, open the evidence, a person invites.
   First the data behind both rooms (chats B and D), then THE ROOMS (direction E). */
IC.estar = 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z';
const emp = { sort: 'score', dir: -1, f: new Set(), sel: new Set(), bulk: false, who: '', live: false, q: 0, sheet: '', view: 'table', talk: 0 };
/* standing: a rule-based composite of the AI skill scores plus coachability, so the hiring team can see who did the task best.
   It ranks the students on this page; it never decides. */
/* live hour: "how they work" isn't measured, so sales craft counts in its place */
/* paquete 4, 2.4: candidates are sorted by the hour's score (live: mean of the graded calls; sample: the same stage
   weights on their shapes). The outcome is shown beside it, never added. Ties go to coachability. */
const E_W = [10, 30, 15, 20, 25];
const E_SECS = [['opener', 'Opener'], ['discovery', 'Discovery'], ['value', 'Value'], ['objections', 'Objections'], ['next_step', 'Next step']];
const eStages = c => c.h.slice(0, 5); /* sample shapes: Opening, Discovery, Product knowledge, Objection handling, Next step */
const eHourScore = c => c.live ? (c.hour ? c.hour.avgScore : null) : Math.round(eStages(c).reduce((a, v, i) => a + v * E_W[i], 0) / 100);
const E_COACH_RANK = { used: 3, already: 2, couldnt_tell: 1, pending: 1, not_yet: 0 };
const E_COACH_LABEL = { used: 'Used the feedback', already: 'Already did it', couldnt_tell: 'Couldn\'t tell', pending: 'Not tested yet', not_yet: 'Not yet' };
const eCoachOf = c => c.live ? (c.hour ? c.hour.coach.status : 'pending') : c.q[1] > c.q[0] ? 'used' : c.q[0] >= 2 ? 'already' : 'not_yet';
const eCrmOf = c => c.live ? (c.hour && c.hour.graded.length ? c.hour.crmMatches === c.hour.graded.length : null) : !['jonah', 'noah'].includes(c.id);
const eRedFlags = c => c.live ? (c.hour ? c.hour.flags.length : 0) : c.id === 'noah' ? 1 : 0;
const eBooked = c => c.live ? (c.hour ? c.hour.outcomes.booked : 0) : c.demos;
const eRanked = () => eAll().slice().sort((a, b) => ((eHourScore(b) ?? -1) - (eHourScore(a) ?? -1)) || (E_COACH_RANK[eCoachOf(b)] - E_COACH_RANK[eCoachOf(a)]));
const ecand = { id: '', t: 0, pick: -1, playing: false, invite: false, sent: '', edit: '', focus: '', sheet: '', tab: '', mo: -1 };
const E_LANES = ['Prep', 'Calls', 'Katrin', 'Inbox', 'CRM', 'Flags'];
const eSec = s => { if (typeof s === 'number') return s; const [m, x] = String(s).split(':').map(Number); return m * 60 + (x || 0); };
const eMm = n => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}`;
const eFirst = c => c.n.split(' ')[0];

/* status (shortlist / invited / not now) is the employer's own decision: kept for this browser session */
const eStat = () => { try { return JSON.parse(sessionStorage.getItem('maybe-emp-status') || '{}'); } catch { return {}; } };
const eSetStat = (id, v) => { const s = eStat(); if (v) s[id] = v; else delete s[id]; try { sessionStorage.setItem('maybe-emp-status', JSON.stringify(s)); } catch { } };
const eWhy = () => { try { return JSON.parse(sessionStorage.getItem('maybe-emp-why') || '{}'); } catch { return {}; } };
const eSetWhy = (id, v) => { const s = eWhy(); if (v) s[id] = v; else delete s[id]; try { sessionStorage.setItem('maybe-emp-why', JSON.stringify(s)); } catch { } };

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
      case 'call': return { at: s, dur: a, k, who: b, lane: 'Calls', label: `Call with ${pn(b)}`, detail: `${eMm(a)} long` };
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
/* the log's own names, in words a manager reads. '' = nothing worth a line (it is said by another event) */
const E_DID = {
  'crm.dial': '', 'crm.log': '', 'call.recording': '', 'crm.task': 'Ticked off a task', 'crm.task_created': 'Added a task', 'crm.notifications': 'Looked at the notifications', 'notes.own': 'Wrote their own call notes', 'notes.saved': 'Saved the call notes', 'chat.message': 'Wrote in the team chat',
  'call.voice': 'The call started', 'call.voice_drop': 'The voice connection dropped', 'call.to_demo': 'Switched to the scripted call', 'call.push_to_talk': 'Used push to talk', 'call.muted_on_turn': 'Stayed on mute when it was their turn', 'call.whisper_reply': 'Katrin whispered back', 'call.end': 'The call ended',
  'video.play': 'Started Katrin’s welcome', 'video.watch': 'Watched Katrin’s welcome', 'video.end': 'Finished Katrin’s welcome', 'video.ended': 'Finished Katrin’s welcome', 'video.skip': 'Skipped Katrin’s welcome', 'video.cc': 'Switched the captions',
};
const E_PLACE = { home: 'the start page', inbox: 'the inbox', mail: 'an email', pipe: 'the pipeline', pipeline: 'the pipeline', deal: 'a deal', deals: 'the pipeline', seq: 'an email sequence', sequences: 'the email sequences', chat: 'the team chat', contacts: 'the contacts', companies: 'the companies', tasks: 'the tasks', people: 'the contacts', reports: 'the reports' };
const eCrmPlace = v => { const [a, b] = String(v || '').split(':'); return a === 'deal' && b ? `the ${eCapWord(b)} deal` : E_PLACE[a] || 'the CRM'; };
const eCapWord = s => s.charAt(0).toUpperCase() + s.slice(1);
function eFromLog(log) {
  if (!log || !log.length) return [];
  const ev = [], t0 = log[0].at; let away = null, dialed = false;
  const q = t => t ? `"${String(t).slice(0, 90)}"` : '';
  const skip = /^(route|mic\.|doc\.step|quiz\.shown|call\.whisper_open|call\.summary|call\.connected|manager\.toast|manager\.feedback|debrief\.(mic|camera|captions|probe|end))/;
  for (const e of log) {
    const s = Math.max(0, e.at - t0), ty = e.type || '', sub = ty.split('.').slice(1).join(' ') || ty;
    if (skip.test(ty) || E_DID[ty] === '') continue;
    const P = (k, lane, label, detail = '', dur) => ev.push({ at: s, k, lane, label, detail, dur, ty, who: e.prospect });
    if (ty === 'hour.start') P('end', 'Calls', 'Hour clock started', e.onboardingSecs != null ? `after ${eMm(e.onboardingSecs)} of onboarding` : '');
    else if (ty === 'call.ended') { const d = Math.max(1, Math.round((e.durationMs || 0) / 1000)), sa = typeof e.startedAt === 'string' ? Date.parse(e.startedAt) : +e.startedAt, st = sa ? Math.max(0, Math.round((sa - trialStart) / 1000) - t0) : Math.max(0, s - d); ev.push({ at: st, dur: d, k: 'call', ty, who: e.prospect, lane: 'Calls', label: `Call with ${((T.prospects[e.prospect] || {}).name || 'a buyer').split(' ')[0]}`, detail: `${eMm(d)} long · ${e.mode === 'scripted' ? 'scripted' : 'live voice'}${e.endedBy ? ` · ended by ${e.endedBy}` : ''}` }); }
    else if (ty === 'call.graded') { if ((e.flags || []).length) P('paste', 'Flags', `Red flag on the call with ${((T.prospects[e.prospect] || {}).name || '').split(' ')[0]}`, (e.flags || []).map(f => (E_FLAG[f] || f).toLowerCase()).join(', ')); }
    else if (ty === 'call.grading' || ty === 'results.download') continue;
    else if (ty.startsWith('video.')) P('video', 'Prep', E_DID[ty] || 'Katrin’s welcome', e.watched != null ? `watched ${eMm(e.watched)}${e.of ? ' of ' + eMm(e.of) : ''}${e.pauses ? ` · ${e.pauses} pauses` : ''}` : '');
    else if (ty.startsWith('quiz.')) P('quiz', 'Prep', ty === 'quiz.skipped' ? 'Skipped the onboarding check' : 'Answered the onboarding check', e.secs != null ? `after ${e.secs} s` : '');
    else if (/^doc\.handoff/.test(ty)) P('note', 'Prep', ty.endsWith('open') ? `Opened Sam's handover: ${e.account || ''}` : 'Read Sam\'s handover notes', e.secs != null ? `${e.secs} s` : '');
    else if (ty === 'doc.consent') P('sheet', 'Prep', 'Agreed to recording and review', e.secs != null ? `after ${e.secs} s` : '');
    else if (/^(doc|sheet|product)\./.test(ty)) P('sheet', 'Prep', 'Read the product sheet', [e.secs != null ? `${e.secs} s` : '', e.depth != null ? `scrolled ${e.depth}%` : ''].filter(Boolean).join(' · '));
    else if (ty === 'crm.view') { const v = String(e.view || ''); if (/note|sam|hand|activ/i.test(v)) P('note', 'Prep', 'Opened prior notes', v); else if (/pric|visit/i.test(v)) P('visit', 'Prep', 'Saw the pricing visit', v); else P('log', 'CRM', `Opened ${eCrmPlace(v)}`); }
    else if (ty === 'call.whisper') P('help', 'Katrin', 'Whispered to Katrin mid-call', q(e.text));
    else if (ty === 'call.disposition') P('log', 'CRM', 'Logged the call outcome', [e.outcome, e.notesCoverage ? `notes cover ${e.notesCoverage.covered.length}/${e.notesCoverage.of} facts` : ''].filter(Boolean).join(' · '));
    else if (ty === 'call.log_attempt') { if (!e.ok) P('log', 'CRM', 'Tried to log with missing fields', (e.errors || []).join(', ')); }
    else if (ty.startsWith('call.')) { const first = !dialed && /dial|start/.test(ty); if (first) dialed = true; P(first ? 'dial' : 'call', 'Calls', first ? 'First dial' : E_DID[ty] || { 'call.mute': e.on ? 'Went on mute' : 'Came off mute', 'call.hold': e.on ? 'Put the buyer on hold' : 'Took the buyer off hold' }[ty] || `Call: ${sub.replace('_', ' ')}${e.on != null ? (e.on ? ' on' : ' off') : ''}`, first ? `${eMm(s)} into the session` : e.by ? `ended by ${e.by}` : ''); }
    else if (ty.startsWith('debrief.')) P(ty === 'debrief.left_early' ? 'away' : 'help', ty === 'debrief.left_early' ? 'Flags' : 'Katrin', ty === 'debrief.join' ? 'Joined the 1:1 with Katrin' : ty === 'debrief.left_early' ? 'Left the 1:1 early' : 'Answered Katrin in the 1:1', q(e.text));
    else if (ty === 'manager.nudge') P('nudge', 'Katrin', 'Katrin checked in', ''); else if (ty === 'manager.crm_check') continue;
    else if (ty.startsWith('manager.')) P('help', 'Katrin', 'Message to Katrin', q(e.text));
    else if (/^(curveball|email)\./.test(ty)) {
      /* Tom's price email lands once (in the inbox or over a call); only an answer to it is a reply */
      if (/reply_started|compose/.test(ty) || /arrived|shown/.test(ty) && ev.some(x => x.k === 'curve')) continue;
      const [k, l] = { 'curveball.replied': ['reply', 'Replied to Tom'], 'curveball.opened_during_call': ['mailnote', 'Opened Tom\'s email during a call'], 'curveball.prospect_replied': ['mailnote', 'Tom wrote back'], 'email.sent': ['mailnote', 'Sent an email'] }[ty] || ['curve', 'Tom\'s price email arrived'];
      P(k, 'Inbox', l, q(e.text));
    }
    else if (/^(notes\.|crm\.)/.test(ty)) P('log', 'CRM', E_DID[ty] || 'Worked in the CRM', e.field || e.stage || '');
    else if (ty === 'tab.hidden') away = s;
    else if (ty === 'tab.visible' && away != null) { ev.push({ at: away, dur: Math.max(1, s - away), k: 'away', lane: 'Flags', label: 'Left the trial tab', detail: `${Math.max(1, s - away)} s away` }); away = null; }
    else if (/paste/.test(ty)) P('paste', 'Flags', 'Pasted text', e.into || e.where ? `into ${e.into || e.where}` : '');
    else if (/^clipboard/.test(ty)) P('paste', 'Flags', 'Copied text');
    else P('log', 'CRM', E_DID[ty] || eCapWord(ty.replace(/[._]/g, ' ')));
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
  const dial = f('dial')[0], note = f('note')[0], curve = f('curve')[0], reply = f('reply')[0], away = f('away'), paste = f('paste'), help = f('help').filter(e => !/^debrief/.test(e.ty || ''));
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

/* ================================================================================================
   THE ROOMS (direction E, 18-dic). Two screens, one night-violet room:
     #employer          the same sentence said to every candidate, and what each one answered
     #candidate-<id>    the person on the left with your decision; their whole hour on the right, to walk through
   Detail opens on a white sheet over the room. Everything the old pages showed is on one of those sheets.
   ================================================================================================ */

/* ---------- words ---------- */
const eOpen = c => !!(c.live && !c.hour);                       /* a live session with no reviewed call yet */
const eName = c => c.live ? 'You, this session' : c.n;
const eThis = c => c.live ? 'this candidate' : eFirst(c);
const ePl = s => String(s == null ? '' : s).replace(/ · /g, ', ');
const eUnq = s => String(s || '').trim().replace(/^["“]+|["”]+$/g, '');
const eQt = s => `“${eTy(eUnq(s))}”`;
/* straight quotes in the data become proper ones on screen */
const eTy = s => esc(ePl(s).replace(/"([^"]*)"/g, '“$1”').replace(/(\w)'(\w)/g, '$1’$2'));
/* a word with a hyphen never breaks in two lines */
const eNb = s => esc(s).replace(/[^\s]+-[^\s]+/g, '<span class="e-nb">$&</span>');
const eCut = (s, n) => { const w = String(s || '').trim().split(/\s+/); return w.length > n ? w.slice(0, n).join(' ') + '…' : w.join(' '); };
const E_NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const eNum = n => E_NUM[n] || String(n);
const eCap = s => s.charAt(0).toUpperCase() + s.slice(1);
const eMeet = c => { const b = eBooked(c); return b ? `${b} meeting${b > 1 ? 's' : ''}` : 'No meeting'; };
const eShort = c => !!(c.live && c.hour && c.hour.avgScore == null);   /* reviewed, but too short to score */
const eStrong = c => { const v = eStages(c), i = v.indexOf(Math.max(...v)); return [E_SECS[i][1], v[i]]; };
const eRes = r => `<b class="e-res ${r === 'Handled' ? 'ok' : r === 'Missed' ? 'no' : 'mid'}">${r}</b>`;
const eFace = (id, cls = '') => `<span class="e-face ${cls}"><img src="img/peeps/${id}.svg" alt=""></span>`;
const eSampleTag = c => c.live ? '<i class="e-live">live</i>' : '<i class="e-smp">sample</i>';
const eByAi = c => !c.live || !!c.hour && c.hour.graded.every(x => x.grade.provenance.grade === 'AI review');
const eNoAi = L => L.some(c => !eOpen(c) && !eByAi(c)) ? ` ${PV.rule} this session’s score and steps, because the AI review wasn’t available.` : '';
const ePvG = c => eByAi(c) ? PV.ai : PV.rule;
const eGradePv = g => g.provenance.grade === 'AI review' ? '<span class="pv ai">AI review</span>' : '<span class="pv rule">Rule-based estimate</span>';
IC.ex = 'M6 6l12 12M18 6L6 18';
IC.table = 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 10v9';

/* ---------- painting: a repaint keeps the scroll, the keyboard focus and the open sheet where they were ---------- */
const eUi = { sheet: '', fresh: false, ans: '' };
function ePaint() {
  const mark = n => n && n.nodeType === 1 && app.contains(n) ? n.tagName + '|' + n.id + '|' + (n.getAttribute('href') || '') + '|' + JSON.stringify(n.dataset) : '';
  const was = mark(document.activeElement);
  const keep = ['.e-ca', '#e-hour', '.e-sh', '.e-sh-b'].map(s => { const n = $(s); return n ? [s, n.dataset.k, n.scrollTop] : null; }).filter(Boolean);
  render();
  for (const [s, k, top] of keep) { const n = $(s); if (n && n.dataset.k === k) n.scrollTop = top; }
  if (was) { const n = [...app.querySelectorAll(was.split('|')[0])].find(x => mark(x) === was); if (n) n.focus({ preventScroll: true }); }
  eMarketRun(!eUi.fresh); eHourSync();
}
/* a sheet arrives only when it opens, not on every repaint */
function eSheetBox(key, label, cls, inner) {
  const fresh = eUi.sheet !== key; eUi.sheet = key; eUi.fresh = fresh;
  return `<section class="e-sh rm-sheet ${cls} ${fresh ? 'rm-arrive' : ''}" role="dialog" aria-label="${esc(label)}" data-k="${esc(key)}">${inner}</section>`;
}
const eShHead = (title, sub = '', before = '') => `<header class="e-sh-h">${before}<div class="e-sh-t"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button class="e-x" data-esheet="" aria-label="Close">${ic('ex', 20)}</button></header>`;
const eShBody = (key, html) => `<div class="e-sh-b" data-k="${esc(key)}">${html}</div>`;

/* ================= THE COMPANY'S ROOM ================= */
/* what each buyer said to everyone: the sample cohort's own data, one line per buyer */
const E_ASK = ['jonas', 'aylin', 'tom'];
const eAsked = i => eUnq(T.cands[0].obj[i][0]);
/* who stands in the room: highest score first. This session joins once it has a call. */
function eLineup() {
  const n = window.MAYBE_HOUR ? MAYBE_HOUR.calls().length : 0;
  return eRanked().filter(c => !eOpen(c) || n);
}
/* who is lit: the person you picked or just came from; this session lights up the first time its calls are reviewed */
function eSel(L) {
  const mine = L.find(c => c.live && c.hour);
  if (mine && !emp.live) { emp.live = true; emp.who = 'live'; }
  return L.find(c => c.id === emp.who) || L[0];
}
/* what this person answered to that buyer's pushback */
function eAnswer(c, i) {
  const p = E_ASK[i], who = hFirst(p);
  if (!c.live) { const [said, did, res, at] = c.obj[i]; return { said: eUnq(said), did, res, meta: `${at} into the hour`, pv: PV.ai }; }
  const call = (c.hour ? c.hour.calls : MAYBE_HOUR.calls()).find(x => x.prospect === p);
  if (!call) return { none: `No call with ${who} in this session yet.`, tag: 'No call' };
  const g = call.grade;
  if (!g) return { none: call.status === 'error' ? 'The review of this call is not available right now.' : 'This call is being reviewed…', tag: call.status === 'error' ? 'Not reviewed' : 'In review' };
  const o = (g.objections || [])[0];
  if (!o) return { none: 'No pushback in this call.', tag: 'No pushback', call };
  const turns = call.detail.turns, r = turns.find(t => t.id === o.replyTurnId), next = r ? turns[turns.indexOf(r) + 1] : null;
  return { said: o.objection, saidAt: o.atMs, words: r ? r.text : '', did: o.response, res: eCap(o.handled), meta: `${hMs(r ? r.atMs : o.atMs)} into the call`, pv: eGradePv(g), call, replyAt: r ? r.atMs : o.atMs, from: o.atMs, until: r ? r.endMs || (next ? next.atMs : 0) : 0 };
}
const eHearBtn = (call, from, until, label) => call && eWantAudio(call) === 'ready' ? `<button class="e-hearb" data-ehear="${call.prospect}|${Math.round(from)}|${Math.round(until || 0)}">${ic('play', 16)}<span>${label}</span></button>` : '';

function employerScreen() {
  const L = eLineup(), c = eSel(L), n = L.length, at = L.indexOf(c), i = emp.q || 0, p = E_ASK[i], P = T.prospects[p], a = eAnswer(c, i);
  emp.who = c.id;
  const heard = L.filter(x => !eAnswer(x, i).none).length, w = 100 / n, x = (at + .5) / n;
  const own = c.live && a.said;
  const ask = `<header class="e-ask" data-quiet>
     <div class="rm-tabs e-who" role="group" aria-label="Buyer">${E_ASK.map((id, k) => `<button class="${k === i ? 'on' : ''}" data-easkq="${k}" aria-pressed="${k === i}">${eFace(id)}${hFirst(id)}</button>`).join('')}</div>
     <p>${esc(P.name)} <span class="rm-ai">AI buyer</span> ${own ? `said it like this, ${hMs(a.saidAt)} into the call` : heard === n ? `said this to all ${eNum(n)} of them` : `said this to ${eNum(heard)} of them`}</p>
     <h1 class="${(own ? a.said : eAsked(i)).length > 44 ? 'long' : ''}">${eQt(own ? eCut(a.said, 16) : eAsked(i))}</h1></header>`;
  const row = L.map((k, j) => {
    const on = k === c, r = eAnswer(k, i), st = eStat()[k.id], sc = eHourScore(k);
    return `<button class="rm-press e-p ${on ? 'on' : ''}" style="--l:${(j * w).toFixed(3)}%;--wd:${w.toFixed(3)}%" data-epick="${k.id}" aria-pressed="${on}">
      <i data-peep="${k.live ? 'you' : k.id}" data-key="employer" data-cls="e-fig ${on ? '' : 'dusk'}" data-role="${on ? 'them' : 'ear'}" data-smile=".85"></i>
      <span class="e-tag">${st ? `<em class="e-said ${st}">${st === 'invited' ? 'Next round' : st === 'short' ? 'Shortlisted' : 'Not now'}</em>` : ''}<b>${k.live ? 'You<span class="e-xw">, this session</span>' : esc(k.n)} ${eSampleTag(k)}</b><span>${sc == null ? (eShort(k) ? 'Too short to score' : 'No score yet') : `${eMeet(k)}, score ${sc}`}</span>${r.res ? eRes(r.res) : `<b class="e-res none">${r.tag}</b>`}</span></button>`;
  }).join('');
  const left = at >= n / 2, key = c.id + i, fresh = eUi.ans !== key; eUi.ans = key;   /* the answer arrives once, not on every repaint */
  const bubble = `<div class="e-ans ${left ? 'l' : 'r'} ${!at || at === n - 1 ? 'edge' : ''} ${fresh ? 'in' : ''}" style="--x:${(x * 100).toFixed(2)}%;--w:${w.toFixed(2)}%" aria-live="polite" data-quiet>
     ${a.none ? `<p>${a.none}</p>` : `<p>${a.words ? eQt(eCut(a.words, 30)) : eNb(a.did)}</p><small>${eRes(a.res)}<span>${a.meta}</span>${a.pv}</small>`}
     <div class="e-ans-a">${a.call && !a.none ? eHearBtn(a.call, a.from, a.until, 'Hear it') : ''}<a class="e-more" href="#candidate-${c.id}">See the whole hour</a></div></div>`;
  const sheet = emp.sheet === 'compare' ? eCompareSheet(L) : emp.sheet === 'invite' ? eSheetBox('invite:' + c.id, `Invite ${eThis(c)}`, `e-sh-side ${left ? 'l' : 'r'}`, eInviteSheet(c)) : (eUi.sheet = '', eUi.fresh = false, '');
  return `<div class="screen room night e-room e-co ${emp.sheet ? 'has-sheet' : ''}">
    <i data-dots="white" data-key="night" data-from="${x.toFixed(3)},.6" data-from-s=".5,.62" data-you=".5,.14" data-you-s=".5,.16" data-you-color="255,255,255"></i>
    <p class="e-side a" data-quiet>Sales trial at Plotline. ${eCap(eNum(T.cands.length))} sample people${L.some(k => k.live) ? ' and this session, live' : ''}. Highest score on the left.</p>
    <p class="e-side b" data-quiet>${L.some(k => !eOpen(k) && !eByAi(k)) ? 'This session’s score: simple rules. Sample scores: AI review.' : 'Score: AI review, every check with its quote.'} Meetings are counted apart and never change it.</p>
    ${ask}<div class="e-line" ${emp.sheet ? 'inert' : ''}>${row}</div>${emp.sheet ? '' : bubble}${sheet}</div>`;
}

/* ---------- everyone, on one sheet: the table, step by step, the group ---------- */
const E_COLS = [['score', c => eHourScore(c)], ['booked', c => eBooked(c)], ['coach', c => E_COACH_RANK[eCoachOf(c)]], ['flags', c => eMetrics(c).flags + eRedFlags(c)]];
const E_COACH_TONE = { used: 'ok', already: 'ok', not_yet: 'no' };
function eCompareSheet(L) {
  const v = emp.view || 'table', invited = Object.values(eStat()).filter(x => x === 'invited').length;
  const body = v === 'steps' ? eGrid(L) : v === 'group' ? eGroup(invited) : eTable(L);
  return eSheetBox('compare', 'Compare everyone', 'e-sh-wide', `${eShHead('Everyone who did the hour', `A sample group of ${T.cohortSize} students. Here are ${eNum(T.cands.length)} of them${L.some(c => c.live) ? ', and this session, live' : ''}.`)}
    <div class="rm-tabs e-tabs" role="group" aria-label="View">${[['table', 'Side by side'], ['steps', 'Step by step'], ['group', 'The group']].map(([k, l]) => `<button class="${v === k ? 'on' : ''}" data-eview="${k}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>
    ${eShBody('compare:' + v, body)}`);
}
function eTable(all) {
  let list = all.filter(c => (!emp.f.has('booked') || eBooked(c) > 0) && (!emp.f.has('applied') || ['used', 'already'].includes(eCoachOf(c))) && (!emp.f.has('short') || ['short', 'invited'].includes(eStat()[c.id])));
  const col = E_COLS.find(c => c[0] === emp.sort) || E_COLS[0];
  list = list.slice().sort((a, b) => ((col[1](a) ?? -1) - (col[1](b) ?? -1)) * emp.dir);
  const th = (k, l, pv, cls = '') => `<th class="${cls}"><button data-esort="${k}" class="${emp.sort === k ? 'on' : ''}" aria-label="Sort by ${l}">${l}<span class="e-arr">${emp.sort === k ? (emp.dir < 0 ? '↓' : '↑') : ''}</span></button>${pv || ''}</th>`;
  const sel = all.filter(c => emp.sel.has(c.id) && !eOpen(c)).slice(0, 3);
  return `<div class="e-filters">${[['booked', 'Booked a meeting'], ['applied', 'Used Katrin’s advice'], ['short', 'Shortlist only']].map(([k, l]) => `<button class="e-chip ${emp.f.has(k) ? 'on' : ''}" data-efilt="${k}" aria-pressed="${emp.f.has(k)}">${emp.f.has(k) ? ic('check', 15) : ''}${l}</button>`).join('')}<span>Pick up to three to see them next to each other, or to invite them together.</span></div>
   ${eBulk()}
   <div class="e-scroll"><table class="e-tbl"><thead><tr><th>Candidate</th>${th('score', 'Score', PV.ai)}${th('booked', 'Meetings', PV.rule)}${th('coach', 'Katrin’s advice', PV.rule)}${th('flags', 'To ask about', PV.rule)}<th class="e-opt">Strongest step ${PV.ai}</th><th>Your decision</th></tr></thead>
    <tbody>${list.map(c => { const ask = eAskAbout(c), co = eCoachOf(c), sc = eHourScore(c), [st, sv] = eStrong(c), on = emp.sel.has(c.id); return `<tr class="click ${on ? 'sel' : ''}" data-cand="${c.id}">
     <td><span class="e-cellwho"><button class="e-check ${on ? 'on' : ''}" data-esel="${c.id}" aria-pressed="${on}" aria-label="Pick ${esc(eName(c))}" ${eOpen(c) ? 'disabled' : ''}>${on ? ic('check', 15) : ''}</button>${eFace(c.live ? 'you' : c.id, 'm')}<span><a href="#candidate-${c.id}">${esc(eName(c))}</a> ${eSampleTag(c)}<small>${esc(ePl(c.s))}</small></span></span></td>
     <td class="e-num">${sc ?? '–'}${sc != null && !eByAi(c) ? PV.rule : ''}</td><td>${eOpen(c) ? '–' : eMeet(c)}</td>
     <td><b class="e-res ${E_COACH_TONE[co] || 'none'}">${esc(E_COACH_LABEL[co])}</b></td>
     <td class="e-asktd">${ask.length ? esc(eCap(eAnd(ask))) : 'Nothing'}</td><td class="e-opt">${eOpen(c) || eShort(c) ? '–' : `${st}, ${sv}%`}</td><td>${eStatWord(c.id)}</td></tr>`; }).join('') || '<tr><td colspan="7" class="e-empty">Nobody matches these filters. Turn one off to see people again.</td></tr>'}</tbody></table></div>
   <p class="e-src">The list is sorted by score. Meetings are shown next to it and never added. Ties go to whoever used the advice.${eNoAi(all)}</p>
   ${sel.length >= 2 ? eCompare(sel) : ''}`;
}
const eStatWord = id => ({ invited: 'Next round', short: 'Shortlisted', notnow: 'Not now' })[eStat()[id]] || 'To review';
/* paquete 4, 2.1: candidate x stage, each cell clicks through to that stage's checks and quotes */
function eGrid(L) {
  const band = v => v == null ? '' : v >= 75 ? 'ok' : v >= 45 ? 'mid' : 'no';
  const yes = (v, id, sec, t) => `<button class="e-cell ic ${v === true ? 'ok' : v === false ? 'no' : ''}" data-egrid="${id}|${sec}" aria-label="${esc(t)}">${v === true ? ic('check', 18) : v === false ? ic('ex', 18) : '–'}</button>`;
  const rows = L.filter(c => !eOpen(c)).map(c => {
    const v = eStages(c), co = eCoachOf(c), crm = eCrmOf(c);
    return `<tr><td><span class="e-cellwho">${eFace(c.live ? 'you' : c.id, 'm')}<span>${esc(eName(c))} ${eSampleTag(c)}</span></span></td>
      ${E_SECS.map(([id, l], i) => `<td><button class="e-cell ${band(v[i])}" data-egrid="${c.id}|${id}" aria-label="${esc(eName(c))}, ${l}: ${v[i]}%, open the checks">${v[i]}%</button></td>`).join('')}
      <td>${yes(['used', 'already'].includes(co) ? true : co === 'not_yet' ? false : null, c.id, 'coach', `${eName(c)}: ${E_COACH_LABEL[co]}`)}</td>
      <td>${yes(crm, c.id, 'crm', `${eName(c)}: ${crm === true ? 'the CRM matches the calls' : crm === false ? 'the CRM doesn’t match a call' : 'not logged yet'}`)}</td></tr>`;
  }).join('');
  const M = T.cohortMedian.h.slice(0, 5);
  return `<p class="e-lead">Where each person is strong, from hello to next step. Press a cell to read the quotes behind it.</p>
   <div class="e-scroll"><table class="e-tbl"><thead><tr><th>Candidate</th>${E_SECS.map(([, l]) => `<th>${l}</th>`).join('')}<th>Used the advice</th><th>CRM matches</th></tr></thead>
   <tbody>${rows}<tr class="e-med"><td>The middle of the group <i class="e-smp">sample</i></td>${M.map(v => `<td><span class="e-cell ${band(v)}">${v}%</span></td>`).join('')}<td>–</td><td>–</td></tr></tbody></table></div>
   <p class="e-src">${PV.ai} share of each step’s checks met across the hour. ${PV.rule} advice used and CRM. Green from 75%, red under 45%. Sample people are illustrative. This session is real.${eNoAi(L)}</p>`;
}
function eGroup(invited) {
  const top = Math.max(...T.cohortFunnel.map(x => x[1]));
  return `<div class="e-two">
    <section><h3>How far they got</h3>${T.cohortFunnel.map(([l, n]) => { const v = l === 'Invited' ? invited : n; return `<div class="e-fun"><span>${l}</span><div><i style="width:${Math.max(v ? 2 : 0, v / top * 100)}%"></i></div><b>${v}</b></div>`; }).join('')}
     <dl class="e-rows">${[['Calls recorded', '114'], ['Meetings booked', '41'], ['Middle time to the first call', T.cohortMedian.dial], ['Used Katrin’s advice on the second call', '63%']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
     <p class="e-src">${PV.rule} counted from the activity log. Sample group.</p></section>
    <section><h3>The typical shape of this group</h3><div class="e-hexbox">${hex(T.cohortMedian.h, T.hard, { size: 330, font: 13, num: false })}</div><p class="e-src">${PV.ai} middle of ${T.cohortSize} sample students.</p></section>
   </div>
   <section class="e-best"><h3>Best moment this week <i class="e-smp">sample</i></h3><blockquote>“Fair. Who owned updating the old tool? If nobody did, maybe the tool wasn’t the problem.”</blockquote><a class="e-link" href="#candidate-yusuf">Yusuf K. to Jonas, 13:34 into his hour ${ic('right', 16)}</a></section>`;
}
function eBulk() {
  const sel = eAll().filter(c => emp.sel.has(c.id) && !eOpen(c) && eStat()[c.id] !== 'invited');
  if (!sel.length) return '';
  const names = sel.map(c => esc(c.live ? 'this session' : eFirst(c))).join(', ').replace(/, ([^,]*)$/, ' and $1');
  if (!emp.bulk) return `<div class="e-bulk"><b>${eCap(names)}</b><button class="e-b" data-ebulk="1">Invite to the next round</button><button class="e-b quiet" data-eclear>Clear</button></div>`;
  return `<form class="e-bulk e-form" id="e-bulk-form"><h3>Invite ${names} to the next round</h3>
   <p>Each gets a personal email from you. MAYBE never invites or rejects on its own. Everyone else in the group keeps their feedback either way.</p>
   <label>Why these people? One line, kept for your team<input name="why" required maxlength="160" autocomplete="off"></label>
   <label class="e-ok"><input type="checkbox" name="ok" required><span>I opened the evidence for each of them</span></label>
   <div class="e-acts"><button class="e-b" type="submit">Send ${sel.length} invite${sel.length > 1 ? 's' : ''}</button><button class="e-b quiet" type="button" data-ebulk="0">Cancel</button></div></form>`;
}
function eCompare(sel) {
  const M = T.cohortMedian;
  const rows = [['Sales craft', c => avg(c.h), 'ai'], ['How they work', c => c.so ? avg(c.so) : 'Not scored', 'ai'], ['Questions before the pitch, call 1 to 3', c => { const q = c.qReal || c.q; return q.join(', '); }, 'rule'], ['First call after', c => eMetrics(c).dial, 'rule'], ['Answered Tom’s email in', c => eMetrics(c).reply, 'rule'], ['Facts caught in the notes', c => eMetrics(c).notes.replace('/', ' of '), 'rule'], ['Things to ask about', c => eMetrics(c).flags + eRedFlags(c), 'rule'], ['Simulated buyers convinced', c => `${c.mk.c} of ${c.mk.c + c.mk.p + c.mk.n}${c.mkSample && c.live ? ', sample' : ''}`, 'syn'], ['What came of the calls', c => ePl(c.o), 'rule']];
  return `<section class="e-cmp"><h3>${eAnd(sel.map(c => esc(c.live ? 'This session' : eFirst(c))))}</h3>
   <div class="e-scroll"><table class="e-tbl e-cmp-t"><thead><tr><th></th>${sel.map(c => `<th>${eFace(c.live ? 'you' : c.id, 'm')}<a href="#candidate-${c.id}">${esc(eName(c))}</a>${hex(c.h, T.hard, { size: 170, labels: false, compare: M.h })}</th>`).join('')}</tr></thead>
   <tbody>${rows.map(([l, f, p]) => `<tr><th scope="row">${l} ${PV[p]}</th>${sel.map(c => `<td>${esc(f(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="e-src">The dashed shape is the middle of the group.${eNoAi(sel)}</p></section>`;
}

/* ---------- inviting: from either room, always with a reason ---------- */
function eInviteSheet(c) {
  if (eStat()[c.id] === 'invited') return `${eShHead(`${esc(eCap(eThis(c)))} is in the next round`)}
   ${eShBody('invite', `<p class="e-lead">The invite went out from you, by email. ${esc(eCap(eThis(c)))} keeps all the feedback either way.</p>
    ${ecand.sent && ecand.id === c.id ? `<blockquote>${eQt(ecand.sent)}</blockquote>` : ''}
    ${eWhy()[c.id] ? `<p class="e-whyline"><b>Why:</b> ${esc(eWhy()[c.id])}<small>Kept for your team</small></p>` : ''}
    <div class="e-acts"><button class="e-b" data-esheet="">Done</button><button class="e-b quiet" data-estat="">Undo the invite</button></div>`)}`;
  const ear = c.live && c.hour && c.hour.graded.some(x => x.detail.recording);
  return `${eShHead(`Invite ${esc(eThis(c))}`, 'MAYBE never invites or rejects on its own. Nothing is sent until you press Send.')}
   ${eShBody('invite', `<form class="e-form" id="e-invite-form">
    <label>Why ${c.live ? 'this candidate' : esc(eFirst(c))}? One line, kept for your team<input name="why" required maxlength="160" autocomplete="off"></label>
    <label>Your email<textarea name="msg" rows="5">${esc(T.inviteDefault.replace('{first}', c.live ? 'there' : eFirst(c)))}</textarea></label>
    <label class="e-ok"><input type="checkbox" name="ok" required><span>${ear ? 'I listened to at least one of the calls myself' : `I went through ${c.live ? 'the' : esc(eFirst(c)) + '’s'} evidence myself`}</span></label>
    <div class="e-acts"><button class="e-b lime" type="submit">Send the invite</button><button class="e-b quiet" type="button" data-einv="0">Cancel</button></div></form>`)}`;
}

/* ================= THE CANDIDATE'S HOUR ================= */
/* ---------- the hour as a story: the log's events become the moments a person would tell you about ----------
   Calls are the big ones; what happened during a call (a whisper, an email, a tab switch) is told inside it. The full log,
   event by event, stays on the sheet "How the hour was taken". */
function eKind(c, e) {
  const ty = e.ty || '';
  if (e.k === 'call' && e.who && e.dur) return 'call';
  if (e.k === 'dial') return '';
  if (e.k === 'oneone' || /^debrief\./.test(ty)) return 'katrin';
  if (ty === 'call.graded') return '';                                /* the flag is shown on its call, with the words */
  if (e.lane === 'Flags') return 'flag';
  if (e.k === 'curve') return 'mail';
  if (e.k === 'reply') return 'reply';
  if (e.k === 'help') return 'help';
  if (e.k === 'end') return c.live ? '' : 'end';
  if (e.k === 'log' && (!c.live || ty === 'call.disposition')) return 'log';
  if (e.lane === 'Prep') return 'prep';
  if (e.lane === 'Calls') return '';                                  /* mute, hold, line noise: in the full log */
  return 'small';
}
const E_RED = /\d+\s?%|discount/i;
const eQuoteOf = s => { const m = String(s || '').match(/"([^"]+)"/); return m ? m[1] : ''; };
function eMoments(c) {
  const all = eEvents(c).slice().sort((a, b) => a.at - b.at || (b.dur || 0) - (a.dur || 0)), out = [];
  const calls = all.filter(e => eKind(c, e) === 'call');
  const during = e => calls.find(k => e.at >= k.at && e.at < k.at + k.dur);
  for (const e of all) {
    const kind = eKind(c, e); if (!kind) continue;
    if (kind !== 'call') {
      const k = during(e), m = k && out.find(x => x.ev[0] === k);
      if (m) { if (['help', 'mail', 'reply', 'flag'].includes(kind)) m.in.push([kind, e]); continue; }
    }
    const last = out[out.length - 1];
    if (last && last.kind === kind && ['prep', 'small', 'katrin', 'flag'].includes(kind)) { last.ev.push(e); last.dur = Math.max(last.dur, e.at + (e.dur || 0) - last.at); continue; }
    out.push({ kind, at: e.at, dur: e.dur || 0, ev: [e], in: [], lines: [] });
  }
  /* the sample evidence goes where it happened */
  if (!c.live) c.ev.forEach(([label, text, t]) => {
    const s = eSec(t), m = out.filter(x => x.kind === 'call' && s >= x.at && s <= x.at + x.dur + 15).pop() || out.filter(x => x.at <= s).pop();
    if (m) m.lines.push(['note', text]);
  });
  /* the same buyer called twice live: only the last call is reviewed */
  if (c.live) out.forEach((m, i) => { m.earlier = m.kind === 'call' && out.slice(i + 1).some(x => x.kind === 'call' && x.ev[0].who === m.ev[0].who); });
  return out.map(m => eTell(c, m)).concat(eAfter(c, out.some(m => m.kind === 'katrin')));
}
const eAdvice = c => [['them', HOUR_FEEDBACK], ['res', { used: 'Used it on the next call', already: 'Already did this on the first call', not_yet: 'Didn’t use it on the next call', couldnt_tell: 'Nobody pushed back after it, so it can’t be checked', pending: 'Not checked yet' }[eCoachOf(c)], eCoachOf(c)]];
/* one moment → its face, its title and what to show under it */
function eTell(c, m) {
  const e = m.ev[0], L = m.lines, flagLine = ev => ev.k === 'away' ? `Left the trial tab for ${ev.dur} s` : ev.k === 'paste' ? (/^Copied/.test(ev.label) ? 'Copied text' : `Pasted ${ev.detail ? ePl(ev.detail) : 'text'}`) : ev.label;
  if (m.kind === 'call') {
    const i = E_ASK.indexOf(e.who), who = hFirst(e.who);
    Object.assign(m, { who: e.who, face: e.who, big: true, title: `Called ${who}`, sheet: 'call:' + e.who });
    const told = [];
    if (m.earlier) { m.sheet = ''; m.facts = [`${eMm(m.dur)} long`]; told.push(['plain', `An earlier try. Only the last call with ${who} is reviewed.`]); }
    else if (c.live) {
      const call = c.hour && c.hour.calls.find(x => x.prospect === e.who), g = call && call.grade, a = i >= 0 ? eAnswer(c, i) : { none: 'No review yet.' };
      if (g) m.facts = [g.outcome.text.replace(' · ', ', '), g.score == null ? 'Too short to score' : `Score ${g.score}`]; if (g && g.score != null) m.pv = eGradePv(g);
      if (a.none) told.push(['plain', a.none]);
      else { told.push(['them', a.said, '', [call, a.saidAt]]); told.push(['you', a.words || a.did, a.res, [call, a.replyAt, a.until], !a.words]); }
      if (g) g.flags.forEach(f => told.push(['flag', `${E_FLAG[f.kind] || f.label}: “${eUnq(f.quote)}”`, '', [call, f.atMs]]));
      if (call && !g) m.facts = [call.status === 'error' ? 'Review not available right now' : 'Being reviewed'];
    } else if (i >= 0 && c.obj[i]) {
      /* Noah called Jonas twice: the pushback belongs to the call it happened in */
      const [said, did, res, at] = c.obj[i], s = eSec(at), mine = s >= m.at - 60 && s <= m.at + m.dur + 60;
      m.facts = [`${eMm(m.dur)} long`];
      if (mine) { told.push(['them', said]); told.push(['you', did, res, null, true]); if (E_RED.test(did)) told.push(['flag', 'Needs review: a trainee can’t give discounts']); }
    }
    m.in.forEach(([k, x]) => told.push(k === 'flag' ? ['flag', flagLine(x)] : ['note', k === 'mail' ? 'Tom’s price email arrived during the call' : k === 'reply' ? 'Answered Tom’s email during the call' : `Whispered to Katrin${eQuoteOf(x.detail) ? `: “${eQuoteOf(x.detail)}”` : ''}`]));
    m.lines = told.concat(L);
    return m;
  }
  if (m.kind === 'prep') {
    const first = c.live ? 0 : (c.tl.find(x => x[1] === 'dial') || [0])[0], mins = first ? Math.round(eSec(first) / 60) : 0;
    const say = x => ({ sheet: () => `read the product page for ${eMm(x.dur)}`, video: () => `Katrin’s message ${ePl(x.detail)}`, quiz: () => ePl(x.detail).replace(/^Right answer after/, 'got the check right in').replace(/^Wrong answer after/, 'got the check wrong in'), note: () => `${x.dur} s on Sam’s notes`, visit: () => 'saw that Tom had looked at the prices' })[x.k];
    const list = c.live ? [...new Set(m.ev.map(x => x.k === 'video' ? (m.ev.some(v => v.ty === 'video.skip') ? 'skipped' : 'watched') + ' Katrin’s welcome' : x.label.charAt(0).toLowerCase() + x.label.slice(1).replace(/'/g, '’')))] : m.ev.map(x => say(x) ? say(x)() : x.label);
    m.title = mins ? `Got ready for ${mins} minute${mins > 1 ? 's' : ''}` : 'Got ready';
    m.lines = [['note', eCap(list.slice(0, 5).join(', ')) + (list.length > 5 ? `, and ${list.length - 5} more` : '')]];
    m.sheet = 'taken';
  } else if (m.kind === 'katrin') {
    const second = !c.live && m.at > 2400;
    m.face = 'katrin'; m.sheet = second ? '' : 'katrin';
    m.title = second ? 'Wrapped up with Katrin' : 'Sat down with Katrin';
    if (!second) m.lines = eAdvice(c).concat(L);
  } else if (m.kind === 'flag') {
    const away = m.ev.filter(x => x.k === 'away'), rest = m.ev.filter(x => x.k !== 'away');
    m.ask = true; m.sheet = 'taken';
    m.title = away.length > 1 && !rest.length ? `Left the trial tab ${away.length} times` : flagLine(m.ev[0]);
    const more = (away.length > 1 && !rest.length ? [`${away.reduce((a, x) => a + (x.dur || 0), 0)} s in all`] : m.ev.slice(1).map(flagLine));
    m.lines = [['note', [...more, 'A question for the interview, not a verdict'].join('. ') + '.']].concat(L);
  } else if (m.kind === 'mail') { m.title = 'Tom’s price email landed'; const q = eQuoteOf(e.detail); if (q) m.lines = [['them', q]].concat(L); }
  else if (m.kind === 'reply') { m.title = 'Answered Tom'; const q = eQuoteOf(e.detail); m.lines = [...(q ? [['you', q]] : []), ...(E_RED.test(q) ? [['flag', 'Needs review: a trainee can’t give discounts']] : [])].concat(L); }
  else if (m.kind === 'help') { m.title = 'Asked Katrin for help'; const q = eQuoteOf(e.detail); if (q) m.lines = [['you', q]].concat(L); }
  else if (m.kind === 'log') {
    const [who, what] = c.live ? [hFirst(e.who || 'jonas'), ePl(String(e.detail || '').split(' · ')[0])] : String(e.detail).split(': ');
    const g = c.live && c.hour && (c.hour.calls.find(x => x.prospect === (e.who || 'jonas')) || {}).grade;
    m.title = `Logged ${who}`; m.sheet = c.live ? 'call:' + (e.who || 'jonas') + ':notes' : 'notes';
    m.lines = [['note', eCap(what || '')]];
    if (g && g.crm && g.crm.logged) m.lines.push([g.crm.matches ? 'note' : 'flag', g.crm.text]);
    if (!c.live && who === 'Jonas') m.lines.push(['note', `The notes caught ${c.nc.filter(x => x === 2).length} of 6 facts from the call`]);
    if (!c.live && who !== 'Jonas') m.sheet = '';
    m.lines = m.lines.concat(L);
  } else if (m.kind === 'end') { m.title = 'Finished the hour'; m.lines = L; }
  else { const list = [...new Set(m.ev.map(x => x.label))].map((l, i) => i && !/^Katrin|^Tom/.test(l) ? l.charAt(0).toLowerCase() + l.slice(1) : l); m.title = 'Worked in the CRM'; m.lines = [['note', list.slice(0, 4).join(', ') + (list.length > 4 ? `, and ${list.length - 4} more` : '')]]; m.sheet = 'taken'; }
  return m;
}
/* what comes after the hour: Katrin's note, the simulated market, what to coach, the shapes, how it was taken */
function eAfter(c, met) {
  if (eOpen(c)) return [{ kind: 'after', title: 'How the hour was taken', lines: [['note', 'Every event in this browser, one by one']], sheet: 'taken' }];
  const A = [], LH = c.live && c.hour, mk = c.mk, N = mk.c + mk.p + mk.n, waiting = LH && ['pending', 'idle'].includes(c.mkStatus);
  A.push({ kind: 'after', first: true, face: 'katrin', title: LH ? 'Katrin sums it up' : { Yes: 'Katrin would hire', Maybe: 'Katrin says maybe', 'Not yet': 'Katrin says not yet' }[c.v] || 'Katrin’s note', lines: [['them', c.note], ['src', `${PV[c.notePv || 'ai']} A suggestion from an AI manager, not a decision. ${LH ? 'The candidate' : esc(eFirst(c))} never sees it.`]] });
  if (!met) A.push({ kind: 'after', title: 'Katrin’s advice', lines: eAdvice(c), sheet: 'katrin' });
  const si = LH ? eStepPick(c) : null;
  if (LH && si.miss.length && !eShort(c)) A.push({ kind: 'after', title: 'If you hire them, start here', lines: [['plain', si.miss.map(x => x.ch.tip || x.ch.label).join(' ')], ['src', PV.rule + ' the missed checks that weigh most']], sheet: 'coach' });
  if (!LH) A.push({ kind: 'after', title: 'What stands out', lines: [['plain', c.tags.map((t, i) => i ? t.charAt(0).toLowerCase() + t.slice(1) : t).join(', ')]], sheet: 'coach' });
  if (eShort(c)) A.push({ kind: 'after', title: 'Nothing for simulated buyers to read yet', lines: [['src', 'The calls were too short.']] });
  else A.push({ kind: 'after', title: waiting ? 'Simulated buyers are reading the calls' : `${mk.c} of ${N} simulated buyers would take the meeting`, lines: [['src', `${PV.syn} ${PV.ai} Not real customers.${LH && c.mkSample && !waiting ? ' Sample: the review is not available right now.' : ''}`]], sheet: 'market' });
  const [st, sv] = eStrong(c);
  A.push({ kind: 'after', title: eShort(c) ? 'Skills and talk numbers' : `Strongest at ${st.toLowerCase()}`, lines: [['src', eShort(c) ? `${ePvG(c)} Little to go on: the calls were too short.` : `${ePvG(c)} ${sv}% of that step. All the skills against the group.`]], sheet: 'skills' });
  A.push({ kind: 'after', title: 'How the hour was taken', lines: [['src', `${PV.rule} Tabs, pastes, timing and the full log.`]], sheet: 'taken' });
  return A;
}

/* things to ask about in the interview, in words */
function eAskAbout(c) {
  if (eOpen(c)) return [];
  const ev = eEvents(c), out = [], away = ev.filter(e => e.k === 'away'), paste = ev.filter(e => e.k === 'paste' && e.ty !== 'call.graded');
  if (c.live && c.hour) { const seen = new Set(); c.hour.flags.forEach(f => { if (!seen.has(f.kind + f.prospect)) { seen.add(f.kind + f.prospect); out.push(({ discount: 'a discount offered to ', wrong_price: 'a wrong price given to ', false_capability: 'a claim Plotline can’t keep, made to ', pressure_or_rude: 'pressure on ' })[f.kind] + hFirst(f.prospect)); } }); }
  else if (eRedFlags(c)) out.push('a discount nobody allowed');
  if (away.length) out.push((n => `${n} second${n === 1 ? '' : 's'} outside the tab`)(away.reduce((a, e) => a + (e.dur || 0), 0)));
  if (paste.length) out.push(paste.every(e => /^Copied/.test(e.label)) ? 'copied text' : 'pasted text');
  return out;
}
const eAnd = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];

/* ---------- the room ---------- */
function candidateScreen(id) {
  const c = eGet(id) || T.cands[0], all = eLineup(), L = all.some(x => x.id === c.id) ? all : [c, ...all];
  if (ecand.id !== c.id) Object.assign(ecand, { id: c.id, t: 0, pick: -1, playing: false, invite: false, sent: '', edit: '', sheet: ecand.sheet === 'invite' ? '' : ecand.sheet, mo: -1 });
  if (all.some(x => x.id === c.id)) emp.who = c.id;
  const st = eStat()[c.id], sc = eHourScore(c), LH = c.live && c.hour, co = eCoachOf(c), ask = eAskAbout(c);
  const M = eMoments(c); if (ecand.mo < 0 || ecand.mo >= M.length) ecand.mo = Math.max(0, M.findIndex(m => m.kind === 'call'));
  const verdict = eOpen(c) ? 'No call has been reviewed in this session yet. What you see here is real: it happened in this browser.'
    : `${{ used: 'Took Katrin’s advice into the next call.', already: 'Already asked before answering pushback, from the first call.', not_yet: 'Hasn’t used Katrin’s advice yet.', couldnt_tell: 'Nobody pushed back after Katrin’s advice, so it can’t be checked.', pending: 'Katrin’s advice isn’t tested yet.' }[co]} ${ask.length ? `Ask about ${eAnd(ask)}.` : 'Nothing to ask about.'}`;
  const sheet = eSheetFor(c, M);
  return `<div class="screen room night e-room e-ca ${sheet ? 'has-sheet' : ''}" data-k="${c.id}">
    <i data-dots="white" data-key="hour" data-from=".19,.56" data-from-s=".74,.2" data-you=".7,.1" data-you-s=".3,.6" data-you-color="255,255,255"></i>
    <i data-peep="${c.live ? 'you' : c.id}" data-key="candidate" data-cls="e-one" data-role="them" data-smile=".85"></i>
    <section class="e-left" data-quiet><a class="e-back" href="#employer">${ic('left', 18)}Everyone</a>
     <h1>${esc(c.live ? 'You' : c.n)}${c.live ? '<small>this session</small>' : ''}</h1><p class="e-sub">${esc(c.live ? (LH ? `${eCap(eNum(c.hour.graded.length))} call${c.hour.graded.length > 1 ? 's' : ''} reviewed` : 'Live, from this browser') : ePl(c.s))} ${eSampleTag(c)}</p>
     <p class="e-verdict">${esc(verdict)}</p>
     ${eOpen(c) ? '' : `<dl class="e-pair"><div><dt>Score ${ePvG(c)}</dt><dd>${sc ?? '–'}</dd></div><div><dt>Meetings ${PV.rule}</dt><dd>${eBooked(c)}</dd></div></dl>`}
    </section>
    <div class="e-choice" role="group" aria-label="Your decision"><span>${st === 'invited' ? 'In the next round' : 'Your decision'}</span>${st === 'invited' ? '<button class="e-pick on" data-einv="1">See the invite</button>' : `<button class="e-pick ${st === 'short' ? 'on' : ''}" data-estat="${st === 'short' ? '' : 'short'}" aria-pressed="${st === 'short'}">${ic('estar', 16, st === 'short' ? 'fill:currentColor' : '')}${st === 'short' ? 'Shortlisted' : 'Shortlist'}</button><button class="e-pick ${st === 'notnow' ? 'on' : ''}" data-estat="${st === 'notnow' ? '' : 'notnow'}" aria-pressed="${st === 'notnow'}">Not now</button>`}</div>
    <div>${eTrack(c, M)}
    <div class="e-hour" id="e-hour" data-quiet data-k="${c.id}" ${sheet ? 'inert' : ''}><ol>${M.map((m, i) => eMoment(c, m, i)).join('')}</ol></div></div>
    ${sheet}</div>`;
}
/* one line of the story */
function eLineHtml(c, [k, text, res, play, plain]) {
  const b = play && play[0] ? eMomentBtn(play[0], play[1], play[2]) : '';
  if (k === 'src') return `<p class="e-l src">${text}</p>`;
  if (k === 'res') return `<p class="e-l res ${res === 'used' || res === 'already' ? 'ok' : res === 'not_yet' ? 'no' : ''}">${esc(text)}</p>`;
  if (k === 'flag') return `<p class="e-l flag">${eTy(text)} ${b}</p>`;
  if (k === 'them') return `<p class="e-l them">${eQt(eCut(text, 60))} ${b}</p>`;
  if (k === 'you') return `<p class="e-l you">${plain ? esc(text) : eQt(eCut(text, 34))} ${res ? eRes(res) : ''} ${b}</p>`;
  return `<p class="e-l ${k}">${eTy(text)}</p>`;
}
function eMoment(c, m, i) {
  /* before any review there is only the log to open */
  const sheet = !eOpen(c) || m.sheet === 'taken' ? m.sheet : '';
  return `<li class="e-mo ${m.kind} ${m.big ? 'big' : ''} ${m.ask ? 'ask' : ''} ${i === ecand.mo ? 'on' : ''}" data-i="${i}">${m.first ? '<h2 class="e-div">After the hour</h2>' : ''}
    <span class="e-time">${m.at == null ? '' : eMm(m.at)}</span><span class="e-node">${m.face ? eFace(m.face) : ''}</span>
    <div><h3>${sheet ? `<button data-esheet="${sheet}" data-mo="${i}">${esc(m.title)}${ic('right', 20)}</button>` : esc(m.title)}</h3>${m.facts ? `<p class="e-l facts">${m.facts.map((f, k) => `<span>${esc(f)}${m.pv && k === m.facts.length - 1 ? ' ' + m.pv : ''}</span>`).join('')}</p>` : ''}${m.lines.map(l => eLineHtml(c, l)).join('')}</div></li>`;
}
/* play this second of the call, or open the words when there is no recording */
const eCanHear = call => { const u = eRecOf(call); return !!u && u !== 'loading'; };
const eMomentBtn = (call, ms, until) => `<button class="e-at" data-eaudio="${call.prospect}|${Math.round(ms || 0)}|${Math.round(until || 0)}" aria-label="${eCanHear(call) ? 'Hear' : 'Read'} this moment, ${hMs(ms)}">${ic(eCanHear(call) ? 'play' : 'right', 13)}${hMs(ms)}</button>`;

/* the whole hour in one line: calls and talks with Katrin as long as they were, everything else a mark */
function eTrack(c, M) {
  const T_ = M.filter(m => m.at != null), end = Math.max(c.live ? 120 : 3600, ...T_.map(m => m.at + m.dur + 10)), P = s => Math.min(100, s / end * 100);
  const step = c.live ? [30, 60, 120, 300, 600, 900].find(s => end / s <= 6) || 900 : 900, lab = s => end > 600 ? String(Math.round(s / 60)) : eMm(s);
  let x0 = 0; /* test calls can overlap: never draw one on top of the other */
  const marks = M.map((m, i) => {
    if (m.at == null) return '';
    const long = m.kind === 'call' || m.kind === 'katrin' && m.dur > 20, l = Math.max(P(m.at), long ? x0 : 0), w = long ? Math.max(1.6, P(m.dur)) : 0;
    if (long) x0 = l + w + .4;
    return long ? `<button class="e-seg ${m.kind} ${m.who || ''}" tabindex="-1" data-mo="${i}" style="left:${Math.min(l, 100 - w)}%;width:${w}%">${eFace(m.face)}</button>` : `<button class="e-tick ${m.kind}" tabindex="-1" data-mo="${i}" style="left:${l}%"></button>`;
  }).join('');
  return `<div class="e-track" aria-hidden="true" data-end="${end}"><div class="e-rail">${marks}</div><div class="e-scale">${Array.from({ length: Math.floor(end / step) + 1 }, (_, k) => `<span style="left:${P(k * step)}%">${lab(k * step)}${end > 600 && k === Math.floor(end / step) ? ' min' : ''}</span>`).join('')}</div></div>`;
}
/* what scrolls: the story on a wide screen, the whole page on a phone */
const eScroller = () => { const h = $('#e-hour'); return h && (/auto|scroll/.test(getComputedStyle(h).overflowY) ? h : h.closest('.e-ca')); };
/* the moment you are at: lit in the story, marked on the line */
function eHourSync(scroll) {
  const box = eScroller(); if (!box) return;
  const items = [...box.querySelectorAll('.e-mo')], line = Math.max(box.getBoundingClientRect().top, $('.e-track').getBoundingClientRect().bottom) + box.clientHeight * .22;
  if (scroll) { let k = 0; items.forEach((n, i) => { if (n.getBoundingClientRect().top <= line) k = i; }); if (box.scrollTop + box.clientHeight >= box.scrollHeight - 4) k = items.length - 1; ecand.mo = k; }
  items.forEach((n, i) => n.classList.toggle('on', i === ecand.mo));
  app.querySelectorAll('.e-track [data-mo]').forEach(n => n.classList.toggle('on', +n.dataset.mo === ecand.mo));
}
const eStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function eGoTo(i, { focus = false, jump = false } = {}) {
  const box = eScroller(), n = box && box.querySelector(`.e-mo[data-i="${i}"]`); if (!n) return;
  ecand.mo = i; eGoTo.until = performance.now() + (jump || eStill() ? 60 : 700);
  const at = n.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop, page = box.id !== 'e-hour';
  /* arriving: stay at the top when the first call is in sight from there (always, on a phone) */
  const top = jump && (page || at < box.clientHeight * .3) ? 0 : at - (page ? $('.e-track').offsetHeight + 12 : box.clientHeight * .12);
  box.scrollTo({ top, behavior: jump || eStill() ? 'auto' : 'smooth' }); eHourSync();
  if (focus) { const b = n.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
}
document.addEventListener('scroll', e => { if (e.target.nodeType === 1 && e.target.matches('#e-hour,.e-ca') && performance.now() > (eGoTo.until || 0)) eHourSync(true); }, true);

/* ================= THE EVIDENCE, ON A SHEET ================= */
function eSheetFor(c, M) {
  let s = ecand.sheet;
  if (ecand.invite && s !== 'invite') s = ecand.sheet = 'invite';
  if (!s) { eUi.sheet = ''; eUi.fresh = false; return ''; }
  const LH = c.live && c.hour;
  if (eOpen(c) && s !== 'taken') { ecand.sheet = eUi.sheet = ''; return ''; }
  if (LH && s === 'notes') { s = ecand.sheet = 'call:' + c.hour.calls[0].prospect; ecand.tab = 'notes'; }
  const [k, who] = s.split(':');
  const box = (label, inner) => eSheetBox(c.id + ':' + k + (who ? ':' + who : ''), label, 'e-sh-right', inner);
  if (k === 'invite') return box(`Invite ${eThis(c)}`, eInviteSheet(c));
  if (k === 'call') return box(`The call with ${hFirst(who)}`, LH ? eCallSheet(c, who) : eCallSample(c, who, M));
  if (k === 'katrin') return box('Katrin’s advice', LH ? eCoachLive(c) : eCoachSample(c));
  if (k === 'notes') return box('Notes', eNotesSample(c));
  if (k === 'market') return box('Simulated buyers', eMarket(c));
  if (k === 'coach') return box('What to coach first', LH ? eStepIn(c) : eStands(c));
  if (k === 'skills') return box('Skills', eSkills(c));
  if (k === 'taken') return box('How the hour was taken', eTaken(c));
  ecand.sheet = ''; return '';
}

/* ---------- the recording (chat A: TRIAL_AUDIO). One <audio> for both rooms, outside the page, so a repaint never stops it ---------- */
const eA = { key: '', el: null, call: null, until: 0, line: -1 };
function eAudio() {
  if (eA.el) return eA.el;
  const a = eA.el = new Audio(); a.preload = 'auto';
  ROOM.listen(a);
  const paint = () => {
    if (eA.until && a.currentTime >= eA.until && !a.paused) { eA.until = 0; a.pause(); return; }
    document.querySelectorAll('[data-ehear]').forEach(b => { const on = !a.paused; b.classList.toggle('on', on); const t = b.querySelector('span'); if (t) t.textContent = on ? 'Stop' : 'Hear it'; const i = b.querySelector('svg'); if (i) i.outerHTML = ic(on ? 'pause' : 'play', 16); });
    const box = $('#e-player'); if (!box) return;
    const len = +box.dataset.len || 1, t = Math.min(len, a.currentTime);
    const ph = box.querySelector('.e-ph'); if (ph) ph.style.left = (t / len * 100) + '%';
    const tm = box.querySelector('.e-ptime'); if (tm) tm.textContent = `${eMm(Math.floor(t))} of ${eMm(Math.floor(len))}`;
    const pb = box.querySelector('[data-eplay]'); if (pb) { pb.innerHTML = ic(a.paused ? 'play' : 'pause', 20); pb.setAttribute('aria-label', a.paused ? 'Play the call' : 'Pause'); }
    /* the words being said light up */
    const lines = [...document.querySelectorAll('.e-talk [data-at]')]; let k = -1; lines.forEach((n, i) => { if (+n.dataset.at <= t * 1000 + 80) k = i; });
    if (a.paused && !a.currentTime) k = -1;
    lines.forEach((n, i) => n.classList.toggle('on', i === k));
    if (k !== eA.line) { eA.line = k; const body = $('.e-sh-b'); if (k >= 0 && !a.paused && body && lines[k]) { const r = lines[k].getBoundingClientRect(), b = body.getBoundingClientRect(); if (r.top < b.top + 8 || r.bottom > b.bottom - 30) body.scrollTo({ top: body.scrollTop + r.top - b.top - b.height * .3, behavior: eStill() ? 'auto' : 'smooth' }); } }
  };
  ['timeupdate', 'play', 'pause', 'seeked'].forEach(ev => a.addEventListener(ev, paint));
  return a;
}
/* recording id → 'loading', its url, or null when it can't be played here (then there is no play button, only the words) */
const eRec = {};
function eRecOf(call) {
  const r = call && call.detail.recording;
  if (!r) return null;
  if (!(r.id in eRec)) {
    eRec[r.id] = 'loading';
    MAYBE_HOUR.audioUrl(call).then(url => { eRec[r.id] = url || null; if (/^#(employer$|candidate-live)/.test(location.hash)) ePaint(); });
  }
  return eRec[r.id];
}
function eWantAudio(call) {
  const url = eRecOf(call);
  if (!url || url === 'loading') return url || 'none';
  if (eA.key !== call.detail.recording.id) { Object.assign(eA, { key: call.detail.recording.id, call, until: 0, line: -1 }); const a = eAudio(); a.pause(); a.src = url; }
  return 'ready';
}
/* play a call from a second (and stop at another); false = there is no recording to play */
function ePlayFrom(call, ms, until) {
  const go = () => { const a = eAudio(); eA.until = until ? until / 1000 : 0; a.currentTime = ms / 1000; a.play().catch(() => { }); };
  const st = eWantAudio(call);
  if (st === 'ready') { go(); return true; }
  if (st === 'loading') { const wait = () => { const s = eWantAudio(call); if (s === 'loading') setTimeout(wait, 80); else if (s === 'ready') go(); }; wait(); return true; }
  return false;
}
/* who is talking right now in the recording, and how loud: the candidate's own character says it */
function eVoice() {
  const a = eA.el;
  if (a && !a.paused && eA.call) {
    const t = a.currentTime * 1000 + 60; let cur = null;
    for (const x of eA.call.detail.turns) { if (x.atMs <= t) cur = x; else break; }
    if (!cur || cur.endMs && t > cur.endMs + 300) return { who: 'listen', level: 0 };
    return { who: cur.speaker === 'candidate' ? 'them' : 'you', level: ROOM.listen(a)() };
  }
  /* someone you have just picked says their answer: no sound, a second of it */
  if (emp.talk > performance.now() && location.hash === '#employer') return { who: 'them', level: ROOM.fake(performance.now() / 1000) };
  return { who: 'listen', level: 0 };
}
/* the call as it was: who talked when, and where each check was met or missed */
function ePlayer(call) {
  const st = eWantAudio(call), g = call.grade, turns = call.detail.turns;
  const rec = call.detail.recording, len = Math.max(1, ((st === 'ready' && rec.durationMs) || call.detail.durationMs || (turns.length ? turns[turns.length - 1].atMs + 4000 : 0)) / 1000), P = ms => Math.min(100, ms / 1000 / len * 100);
  const segs = turns.map((t, i) => { const n = turns[i + 1], end = t.endMs || (n ? Math.min(n.atMs, t.atMs + t.text.split(/\s+/).length * 420 + 400) : len * 1000); return `<i class="${t.speaker === 'candidate' ? 'you' : 'them'}" style="left:${P(t.atMs)}%;width:${Math.max(.5, P(end) - P(t.atMs) - .25)}%"></i>`; }).join('');
  const marks = g.checks.filter(ch => ch.atMs != null && ch.status !== 'not_applicable').map(ch => `<button class="e-pmark ${{ met: 'good', partial: 'half' }[ch.status] || 'miss'}" tabindex="-1" style="left:${Math.min(99, P(ch.atMs))}%" data-eseek="${ch.atMs}" aria-label="${hMs(ch.atMs)} ${esc(ch.label)}"></button>`).join('');
  const now = eA.el && st === 'ready' ? Math.min(len, eA.el.currentTime) : 0, on = eA.el && !eA.el.paused && st === 'ready';
  return `<div class="e-player ${st}" id="e-player" data-len="${len}">
    ${st === 'ready' ? `<button class="e-pplay" data-eplay aria-label="${on ? 'Pause' : 'Play the call'}">${ic(on ? 'pause' : 'play', 20)}</button>` : ''}
    <div class="e-pw"><div class="e-pwave" ${st === 'ready' ? 'data-eseekbar' : ''}>${segs}${marks}${st === 'ready' ? `<span class="e-ph" style="left:${now / len * 100}%"></span>` : ''}</div>
     <div class="e-pnote"><span><i class="them"></i>${esc(hFirst(call.prospect))}</span><span><i class="you"></i>Candidate</span><span><i class="ok"></i>Check met</span><span><i class="miss"></i>Missed</span><span class="e-ptime">${st === 'ready' ? `${eMm(Math.floor(now))} of ${eMm(Math.floor(len))}` : st === 'loading' ? 'Loading the recording…' : 'No recording, read it below'}</span></div></div></div>`;
}

/* ---------- one call: what came out, how it was done, every check with its words ---------- */
function eCallSheet(c, who) {
  const H = c.hour, call = H.calls.find(x => x.prospect === who), first = hFirst(who), P = T.prospects[who] || {};
  const face = `<span class="e-face xl"><i data-peep="${who}" data-key="sheet" data-cls="e-facep" data-role="you" data-smile=".5"></i></span>`;
  if (!call) return eShHead(`The call with ${first}`, 'This session has no call with this buyer yet.', face);
  const k = H.calls.indexOf(call) + 1, g = call.grade, turns = call.detail.turns;
  const head = eShHead(`The call with ${first}`, `Call ${k}${call.detail.durationMs ? `, ${eMm(Math.round(call.detail.durationMs / 1000))} long` : ''}. ${esc(P.name)} is an AI buyer.`, face);
  if (!g) return head + eShBody('call', `<p class="e-lead">${call.status === 'error' ? 'The review of this call is not available right now.' : 'This call is being reviewed. It takes a few seconds.'}</p>${eTalk(c, call)}`);
  const tab = ecand.tab || 'said';
  const facts = `<div class="e-outs"><div><b>${eTy(g.outcome.text)}</b><p>${PV.rule} from what was agreed on the call. ${g.crm && g.crm.logged ? `<span class="${g.crm.matches ? '' : 'e-no'}">${eTy(g.crm.text)}.</span>` : 'Not logged in the CRM.'}</p></div>
    <div><b>${g.score == null ? 'Too short to score' : `${g.score}<small> of 100</small>`}</b><p>${eGradePv(g)} ${g.provenance.grade === 'AI review' ? '18 checks, each with its quote.' : 'Simple rules, because the AI review wasn’t available.'}${g.edited ? ' You changed at least one.' : ''}</p></div></div>`;
  const flags = g.flags.length ? `<div class="e-flags">${g.flags.map(f => `<div><b>Needs review: ${esc((E_FLAG[f.kind] || f.label).toLowerCase())}</b><p>${eQt(f.quote)} ${eMomentBtn(call, f.atMs)}</p>${f.reason ? `<small>${esc(f.reason)}</small>` : ''}</div>`).join('')}</div>` : '';
  const tabs = `<div class="rm-tabs e-tabs" role="group" aria-label="View">${[['said', 'What was said'], ['checks', 'Every check'], ['notes', 'Their notes']].map(([id, l]) => `<button class="${id === tab ? 'on' : ''}" data-etab="${id}" aria-pressed="${id === tab}">${l}</button>`).join('')}</div>`;
  const others = H.calls.length > 1 ? `<div class="e-hops" role="group" aria-label="Calls">${H.calls.map(x => `<button class="${x === call ? 'on' : ''}" data-ecall="${x.prospect}" aria-pressed="${x === call}" aria-label="The call with ${hFirst(x.prospect)}">${eFace(x.prospect, 'm')}</button>`).join('')}</div>` : '';
  return `${head}${facts}${flags}${ePlayer(call)}<div class="e-tabrow">${tabs}${others}</div>${eShBody('call:' + tab, tab === 'checks' ? eScorecard(c, call) : tab === 'notes' ? eNotesLive(call) : eTalk(c, call))}`;
}
/* the conversation, with the checks on the line that proves them */
function eTalk(c, call) {
  const g = call.grade, play = eWantAudio(call) === 'ready', first = hFirst(call.prospect);
  return `<ol class="e-talk">${call.detail.turns.map(t => {
    const ch = g ? g.checks.filter(x => x.turnId === t.id && x.status !== 'not_applicable') : [], fl = g ? g.flags.filter(x => x.turnId === t.id) : [];
    const me = t.speaker === 'candidate', words = `<span class="e-words">${esc(t.text)}</span>`;
    return `<li class="${me ? 'you' : 'them'}" data-at="${t.atMs}"><span class="e-when">${hMs(t.atMs)}<em>${me ? 'Candidate' : first}</em></span>
      <div>${play ? `<button class="e-sayb" data-eseek="${t.atMs}" title="Hear it from ${hMs(t.atMs)}">${words}</button>` : words}
      ${fl.length || ch.length ? `<div class="e-marks">${fl.map(f => `<span class="e-mark no">${ic('flag', 14)}${esc(E_FLAG[f.kind] || f.label)}</span>`).join('')}${ch.map(x => `<button class="e-mark ${x.status === 'met' ? 'ok' : x.status === 'partial' ? 'mid' : 'no'}" data-echeck="${x.id}">${ic(x.status === 'met' ? 'check' : x.status === 'partial' ? 'right' : 'ex', 14)}${esc(x.label)}</button>`).join('')}</div>` : ''}</div></li>`;
  }).join('')}</ol>`;
}
/* the four milestones of a call, as a sentence */
function eMiles(m) {
  const W = { permission: ['got permission to talk', 'didn’t ask for their time'], pain: ['found the problem', 'didn’t find the problem'], objection: ['handled the pushback', 'didn’t handle the pushback'], nextStep: ['left with a next step', 'left without a next step'] }, ks = Object.keys(W);
  const yes = ks.filter(k => m[k]).map(k => W[k][0]), no = ks.filter(k => !m[k]).map(k => W[k][1]);
  return [yes, no].filter(l => l.length).map(l => eCap(eAnd(l)) + '.').join(' ');
}
/* paquete 1, 3.8 + paquete 4, 2.1: every check with its quote; the employer can change one, with a reason */
function eScorecard(c, call) {
  const g = call.grade, STATUS = ['met', 'partial', 'missed', 'not_applicable'];
  return `<div id="e-score">${g.milestones ? `<p class="e-lead">${eMiles(g.milestones)}</p>` : ''}${g.sections.map(s => `<section class="e-sec" id="e-sc-${s.id}"><header><h3>${esc(s.label)}</h3><span>${s.applicable ? `${s.met} of ${s.applicable} met` : 'Didn’t come up'}, worth ${s.points}</span></header>
    ${s.checks.map(ch => { const key = `${call.prospect}|${ch.id}`, open = ecand.edit === key; return `<div class="e-chk ${ch.status}" id="e-ch-${ch.id}"><b class="e-res ${ch.status === 'met' ? 'ok' : ch.status === 'partial' ? 'mid' : ch.status === 'missed' ? 'no' : 'none'}">${esc(H_STATUS[ch.status])}</b>
      <div><h4>${esc(ch.label)}</h4>${ch.quote && ch.status !== 'not_applicable' ? `<p>${eQt(ch.quote)} ${ch.atMs != null ? eMomentBtn(call, ch.atMs) : ''}</p>` : ''}${ch.edited ? `<p class="e-edited">You changed this. The ${g.provenance.grade === 'AI review' ? 'AI review' : 'rule'} said ${esc(H_STATUS[ch.aiStatus].toLowerCase())}. Your reason: ${esc(ch.editNote)}</p>` : ''}</div>
      <button class="e-link" data-eedit="${key}" aria-expanded="${open}" aria-label="Change ${esc(ch.label)}">${open ? 'Close' : 'Change'}</button></div>
      ${open ? `<form class="e-form e-editf" id="e-editf" data-key="${key}"><div class="e-formrow"><label>This check is<select name="to">${STATUS.map(x => `<option value="${x}" ${x === ch.status ? 'selected' : ''}>${H_STATUS[x]}</option>`).join('')}</select></label><label>Why? One line, kept in the log<input name="why" required maxlength="200" autocomplete="off"></label></div><div class="e-acts"><button class="e-b" type="submit">Save the change</button></div></form>` : ''}`; }).join('')}</section>`).join('')}
    <p class="e-src">The score takes each step’s points times the share of its checks met, and half for partly. A step that didn’t come up hands its points to the others. A change needs a reason and is logged, and the first reading stays visible.</p></div>`;
}
function eNotesLive(call) {
  const n = call.grade.notes, items = n.items.filter(i => i.inCall), W = { captured: ['In the notes', 'ok'], partly: ['Partly', 'mid'], missing: ['Missing', 'no'] };
  return `<p class="e-lead">${n.written ? `The notes caught ${n.captured} of the ${n.of} facts that came up.` : 'No notes were written for this call.'}</p>
   <div class="e-nts">${items.map(i => `<div><b class="e-res ${W[i.inNotes][1]}">${W[i.inNotes][0]}</b><div><h4>${esc(i.label)}</h4>${i.noteWords ? `<p>Wrote: ${esc(i.noteWords)}</p>` : ''}${i.callQuote ? `<p class="e-heard">${hFirst(call.prospect)} said: ${eQt(i.callQuote)} ${i.callAtMs != null ? eMomentBtn(call, i.callAtMs) : ''}</p>` : ''}</div></div>`).join('')}${n.invented.map(x => `<div><b class="e-res no">Never said</b><div><h4>In the notes, not in the call</h4><p>${esc(x)}</p></div></div>`).join('')}</div>
   <p class="e-src">${eGradePv(call.grade)} compares what they wrote with what was said. Only facts that came up count.</p>`;
}
/* a sample candidate's call: no recording and no transcript, so it says what it has */
function eCallSample(c, who, M) {
  const first = hFirst(who), P = T.prospects[who] || {}, i = E_ASK.indexOf(who), ms = M.filter(m => m.kind === 'call' && m.who === who), face = `<span class="e-face xl"><i data-peep="${who}" data-key="sheet" data-cls="e-facep" data-smile=".5"></i></span>`;
  const [said, did, res, at] = c.obj[i], notes = ms.flatMap(m => m.lines.filter(l => l[0] === 'note' || l[0] === 'flag'));
  return `${eShHead(`The call with ${first}`, `${ms.map(m => eMm(m.dur)).join(' and ')} long. ${esc(P.name)} is an AI buyer.`, face)}
   ${eShBody('call', `<div class="e-moment"><p class="them">${eQt(said)}</p><p class="you">${esc(did)}</p><small>${eRes(res)} <span>${at} into the hour</span> ${PV.ai}</small></div>
    ${notes.length ? `<h3>Also in this call</h3><ul class="e-ul">${notes.map(l => `<li class="${l[0]}">${eTy(l[1])}</li>`).join('')}</ul>` : ''}
    ${who === 'jonas' && c.nc ? `<button class="e-link e-go" data-esheet="notes">What ${esc(eFirst(c))} wrote down, next to what Jonas said ${ic('right', 17)}</button>` : ''}
    <p class="e-src"><i class="e-smp">sample</i> ${esc(eFirst(c))} is an example, so there is no recording or transcript to open. This session’s calls have both.</p>`)}`;
}

/* ---------- Katrin's advice: before and after ---------- */
function eCoachLive(c) {
  const H = c.hour, CO = H.coach, title = { used: 'The advice worked', already: 'Already did this', not_yet: 'Hasn’t used the advice yet', couldnt_tell: 'Couldn’t be checked', pending: 'Not checked yet' }[CO.status];
  const row = call => {
    const g = call.grade; if (!g) return '';
    const co = g.coach, who = hFirst(call.prospect);
    return `<section class="e-turn"><header><h3>${call.afterFeedback ? 'After the advice' : 'Before the advice'}, with ${who}</h3><b class="e-res ${co.status === 'met' ? 'ok' : co.status === 'not_applicable' ? 'none' : 'no'}">${co.status === 'met' ? 'Asked first' : co.status === 'not_applicable' ? 'No pushback' : 'Answered straight away'}</b></header>
      ${co.buyerQuote ? `<p class="them">${eQt(co.buyerQuote)} ${co.buyerAtMs != null ? eMomentBtn(call, co.buyerAtMs) : ''}</p>` : ''}${co.quote ? `<p class="you">${eQt(co.quote)} ${co.atMs != null ? eMomentBtn(call, co.atMs) : ''}</p>` : ''}</section>`;
  };
  return `${eShHead(`${title}`, `“${esc(HOUR_FEEDBACK)}”`, eFace('katrin', 'xl'))}
   ${eShBody('katrin', `${H.calls.map(row).join('')}<p class="e-src">${eByAi(c) ? `${PV.ai} finds the buyer’s first pushback in each call and what was said next. ${PV.rule} compares the calls before and after Katrin.` : `${PV.rule} finds the buyer’s first pushback in each call and what was said next, and compares the calls before and after Katrin.`}</p>`)}`;
}
function eCoachSample(c) {
  const M = T.cohortMedian, q = c.q, co = eCoachOf(c), x = i => 70 + i * 190, y = v => 186 - v * 38, name = esc(eFirst(c));
  const title = { used: 'The advice worked', already: 'Already did this', not_yet: 'Hasn’t used the advice yet' }[co];
  return `${eShHead(title, `“${esc(HOUR_FEEDBACK)}”`, eFace('katrin', 'xl'))}
   ${eShBody('katrin', `<p class="e-lead">A related habit: how many questions ${name} asked before the first pitch.</p>
    <svg class="e-chart" viewBox="0 0 520 226" role="img" aria-label="Questions before the first pitch: ${q.join(', ')}. The middle of the group: ${M.q.join(', ')}">
     ${[0, 1, 2, 3, 4].map(v => `<line x1="34" x2="506" y1="${y(v)}" y2="${y(v)}"/><text x="22" y="${y(v) + 5}" text-anchor="end">${v}</text>`).join('')}
     <path class="adv" d="M${(x(0) + x(1)) / 2} 22V186"/><text class="advt" x="${(x(0) + x(1)) / 2}" y="14" text-anchor="middle">Katrin’s advice</text>
     <polyline class="med" points="${M.q.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/><polyline class="own" points="${q.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>
     ${q.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="7"/><text class="lab" x="${x(i)}" y="214" text-anchor="middle">${['Jonas', 'Aylin', 'Tom'][i]}</text>`).join('')}</svg>
    <p class="e-src">${PV.rule} solid is ${name}, dashed is the middle of the group. <i class="e-smp">sample</i></p>`)}`;
}

/* ---------- the notes of a sample candidate ---------- */
function eNotesSample(c) {
  const W = [['Missing', 'no'], ['Partly', 'mid'], ['In the notes', 'ok']];
  return `${eShHead('Notes against the call', `What ${esc(eFirst(c))} wrote after calling Jonas, next to what Jonas said.`)}
   ${eShBody('notes', `<p class="e-lead">The notes caught ${c.nc.filter(x => x === 2).length} of 6 facts.</p><div class="e-nts">${T.notes.map(([k, l, ref], i) => `<div><b class="e-res ${W[c.nc[i]][1]}">${W[c.nc[i]][0]}</b><div><h4>${esc(l)}</h4>${c.nc[i] === 1 ? `<p>Wrote: ${esc(c.nw[k] || '…')}</p>` : ''}<p class="e-heard">${c.nc[i] === 2 ? '' : 'Heard: '}${esc(ePl(ref))}</p></div></div>`).join('')}</div>
    <p class="e-src">${PV.rule} the notes are compared with a reference the candidate never sees. <i class="e-smp">sample</i></p>`)}`;
}

/* ---------- the simulated market ---------- */
function eMarket(c) {
  if (c.live && c.hour && c.mkStatus === 'idle') setTimeout(() => MAYBE_HOUR.market(), 0);
  const foot = n => `<p class="e-src">${PV.syn} ${PV.ai} of ${n} call${n > 1 ? 's' : ''}. Simulated buyers, not real customers. What really came of the calls is kept apart: ${esc(ePl(c.o))}.${c.live && !c.mkSample ? '' : ' <i class="e-smp">sample</i>'}</p>`;
  if (c.live && c.hour && (c.mkStatus === 'pending' || c.mkStatus === 'idle')) return `${eShHead('Nine simulated buyers are reading the calls', 'They come from Plotline’s market. It takes a few seconds.')}${eShBody('market', `<div class="e-mkwait"><span class="db-dots"><i></i><i></i><i></i></span></div>${foot(c.hour.graded.length)}`)}`;
  const k = c.mk, N = k.c + k.p + k.n, groups = [['c', 'Would take the meeting', k.c], ['p', 'Need more proof', k.p], ['n', 'Not convinced', k.n]];
  let dots = '', idx = 0;
  groups.forEach(([g, , n], gi) => { for (let j = 0; j < n; j++, idx++) { const a = idx * 2.4, r = 14 * Math.sqrt(idx), b = j * 2.4, rr = 13 * Math.sqrt(j); dots += `<i class="d-${g}" style="--bx:${(Math.cos(a) * r).toFixed(1)}px;--by:${(Math.sin(a) * r).toFixed(1)}px;--cl:${(16.6 + gi * 33.3).toFixed(1)}%;--cx:${(Math.cos(b) * rr).toFixed(1)}px;--cy:${(Math.sin(b) * rr).toFixed(1)}px;transition-delay:${idx * 14}ms"></i>`; } });
  return `${eShHead(`${k.c} of ${N} would take the meeting`, `Simulated buyers from Plotline’s market read the calls.${c.live && c.mkSample ? ' This is a sample: the review is not available right now.' : ''}`)}
   ${eShBody('market', `<div class="e-swarm" id="e-swarm" data-phase="3">${dots}</div><div class="e-mkl">${groups.map(([g, l, n]) => `<div><b>${n}</b><span><i class="d-${g}"></i>${l}</span></div>`).join('')}</div>
    <div class="e-two"><section><h3>What worked</h3><ul class="e-ul">${k.worked.map(x => `<li class="ok">${eTy(x)}</li>`).join('')}</ul></section><section><h3>What didn’t</h3><ul class="e-ul">${k.didnt.map(x => `<li class="no">${eTy(x)}</li>`).join('')}</ul></section></div>
    <h3>In their words</h3><ul class="e-says">${k.says.filter(x => x[2]).map(([who, g, x]) => `<li><p>“${eTy(x)}”</p><span><i class="d-${g}"></i>${esc(ePl(who))}, AI</span></li>`).join('')}</ul>
    ${k.quals.length ? `<h3>What the candidate found out</h3><ul class="e-ul">${k.quals.map(q => `<li>${eTy(q)}</li>`).join('')}</ul>` : ''}${foot(c.live && c.hour && !c.mkSample ? c.hour.graded.length : 3)}`)}`;
}

/* ---------- what to coach, what to keep ---------- */
/* paquete 4, 2.2: the two heaviest missed checks and the two heaviest met ones */
function eStepPick(c) {
  const all = c.hour.graded.flatMap(call => call.grade.sections.flatMap(s => s.checks.map(ch => ({ ch, call, w: s.points / s.checks.length }))));
  const seen = new Set(), pick = st => all.filter(x => x.ch.status === st).sort((a, b) => b.w - a.w).filter(x => !seen.has(x.ch.id) && seen.add(x.ch.id)).slice(0, 2);
  const miss = pick('missed'); seen.clear(); miss.forEach(x => seen.add(x.ch.id));   /* never ask to fix and to keep the same thing */
  return { miss, keep: pick('met') };
}
function eStepIn(c) {
  const { miss, keep } = eStepPick(c);
  const item = ({ ch, call }, bad) => `<section class="e-turn"><header><h3>${esc(ch.label)}</h3><span><b class="e-res ${bad ? 'no' : 'ok'}">${bad ? 'Missed' : 'Met'}</b> with ${hFirst(call.prospect)}</span></header>${ch.quote ? `<p class="${ch.speaker === 'prospect' ? 'them' : 'you'}">${eQt(ch.quote)} ${ch.atMs != null ? eMomentBtn(call, ch.atMs) : ''}</p>` : ''}${bad && ch.tip ? `<p>${esc(ch.tip)}</p>` : ''}</section>`;
  return `${eShHead('If you hire them, start here', 'The two checks that weigh most among the missed ones, and two to keep.')}
   ${eShBody('coach', `${miss.map(x => item(x, true)).join('') || '<p class="e-lead">Nothing missed among the checks that weigh most.</p>'}<h3 class="e-keep">Keep this</h3>${keep.map(x => item(x)).join('') || '<p>Nothing met yet.</p>'}<p class="e-src">${PV.rule} picked by weight, from the reviewed calls.</p>`)}`;
}
function eStands(c) {
  return `${eShHead('What stands out', `Three moments from ${esc(eFirst(c))}’s hour.`)}
   ${eShBody('coach', `${c.ev.map(([s, t, m]) => `<section class="e-turn"><header><h3>${esc(s)}</h3>${m ? `<button class="e-link" data-ejump="${m}">${m} into the hour</button>` : ''}</header><p>${eTy(t)}</p></section>`).join('')}<h3 class="e-keep">In short</h3><ul class="e-ul">${c.tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul><p class="e-src">${PV.ai} <i class="e-smp">sample</i></p>`)}`;
}

/* ---------- skills against the group ---------- */
function eSkills(c) {
  const M = T.cohortMedian, LH = c.live && c.hour;
  const nums = LH ? [['Share of the talking', `${c.talk}%`, c.talk <= 60 && c.talk >= 40, '40 to 60%'], ['Longest time without the buyer', c.mono, eSec(c.mono) <= 45, 'under 0:45'], ['Talking speed', c.wpm ? `${c.wpm} words a minute` : '–', null], ['Questions asked', `${c.hour.questions}`, null]] : [['Share of the talking', `${c.talk}%`, c.talk <= 50 && c.talk >= 35, '35 to 50%'], ['Longest time without the buyer', c.mono, eSec(c.mono) <= 45, 'under 0:45'], ['Talking speed', `${c.wpm} words a minute`, c.wpm <= 160, 'under 160'], ['Filler words', `${c.fill} a minute`, c.fill < 2, 'under 2']];
  const shape = (t, a, v, m) => !v ? `<section><h3>${t}</h3><p>Not scored for a live hour. Listening, composure and ownership need a person’s ear: use the calls and the timeline.</p></section>` : `<section><h3>${t}, ${avg(v)}<small> the group ${avg(m)}</small></h3><div class="e-hexbox">${hex(v, a, { size: 320, font: 12.5, compare: m })}</div></section>`;
  return `${eShHead('Skills against the group', 'The dashed shape is the middle of the group.')}
   ${eShBody('skills', `<div class="e-two">${shape('Sales craft', T.hard, c.h, M.h)}${shape('How they work', T.soft, c.so, M.so)}</div>
    <dl class="e-rows">${nums.map(([a, b, ok, r]) => `<div><dt>${a}${r ? `<small>good is ${r}</small>` : ''}</dt><dd>${b}${ok == null ? '' : ` <b class="e-res ${ok ? 'ok' : 'mid'}">${ok ? 'In range' : 'Watch'}</b>`}</dd></div>`).join('')}</dl>
    <p class="e-src">${ePvG(c)} the shapes. ${PV.rule} the talk numbers${LH ? ', approximate, from the transcripts' : ''}. Talk numbers never change the score.${LH ? ' The score is the average of the calls, and each call counts the same.' : ''}${c.live ? '' : ' <i class="e-smp">sample</i>'}</p>`)}`;
}

/* ---------- how the hour was taken: facts about the trial, then the full log ---------- */
function eTaken(c) {
  const m = eMetrics(c), LH = c.live && c.hour;
  const facts = [['First call after', m.dial, c.live ? '' : `the group ${m.medDial}`], ['Read Sam’s notes', /^Yes/.test(m.note) ? m.note.replace('Yes · ', '').replace('opened', 'Opened them') : 'No'], ['Saw the visit to the pricing page', m.visit], ['Asked Katrin for help', m.help ? `${m.help} time${m.help > 1 ? 's' : ''}` : 'No', 'asking shows ownership'], ['Answered Tom’s email in', m.reply, c.live ? '' : `the group ${m.medReply}`], ['Facts caught in the notes', m.notes.replace('/', ' of ')], LH ? ['Calls logged in the CRM', `${c.hour.crmLogged} of ${c.hour.graded.length}`] : ['Logged in the CRM', (n => n ? `${n} time${n === 1 ? '' : 's'}` : 'Never')(c.live ? eEvents(c).filter(e => e.ty === 'call.disposition').length : m.logs)], ['Left the trial tab', m.away === 'None' ? 'Never' : m.away.replace(/^1× · /, 'Once, for ').replace(/× · (.*)/, ' times, $1 in all')], ['Copied or pasted', m.paste ? `${m.paste} time${m.paste > 1 ? 's' : ''}` : 'Never']];
  return `${eShHead('How the hour was taken', c.live ? 'Real events from this browser. The candidate never sees this page.' : `Logged during ${esc(eFirst(c))}’s hour. The candidate never sees this page.`)}
   ${eShBody('taken', `${LH ? eIntegrity(c, m) : ''}<dl class="e-rows">${facts.map(([a, b, n]) => `<div><dt>${a}${n ? `<small>${n}</small>` : ''}</dt><dd>${esc(b === '—' ? '–' : b)}</dd></div>`).join('')}</dl>${eTimeline(c)}
    <p class="e-src">${PV.rule} Candidates are told at the start that the hour is recorded and reviewed. These are questions for the interview, not verdicts: a tab switch can be a doorbell.${c.live ? '' : ' <i class="e-smp">sample</i>'}</p>`)}`;
}
/* paquete 4, 2.3: facts about how the trial was taken. Not a verdict. */
function eIntegrity(c, m) {
  const log = c.log || [], H = c.hour, read = window.TRIAL_LOG ? TRIAL_LOG.read() : [];
  const clock = at => { const t = 9 * 3600 + 30 * 60 + Math.max(0, at || 0); return `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor(t % 3600 / 60)).padStart(2, '0')}`; };
  const consent = read.find(e => e.type === 'doc.consent'), tries = {};
  read.filter(e => e.type === 'call.ended').forEach(e => { tries[e.prospect] = (tries[e.prospect] || 0) + 1; });
  const again = Object.entries(tries).filter(([, n]) => n > 1), versions = [...new Set(H.graded.map(x => x.detail.buyerVersion).filter(Boolean))], full = H.graded.every(x => x.detail.buyerVersion);
  const review = H.graded.filter(x => x.grade.flags.length).length, short = v => String(v).length > 26 ? String(v).slice(0, 26) + '…' : v;
  const rows = [
    [!!consent, consent ? `Told it’s assessed and that the buyers are AI, at ${clock(consent.at)}` : 'The consent step isn’t in this session’s log'],
    [!again.length, again.length ? `Called ${eAnd(again.map(([p, n]) => `${hFirst(p)} ${n} times`))}. The last attempt is the one reviewed` : 'One attempt per call, no restarts'],
    [versions.length === 1 && full, versions.length === 1 && full ? `Same buyer for everyone, version ${short(versions[0])}` : versions.length > 1 ? 'Different buyer versions: compare with care' : 'The buyer version wasn’t recorded for these calls'],
    [!review, review ? `${eCap(eNum(review))} call${review > 1 ? 's need' : ' needs'} your review` : 'No call needs your review'],
  ];
  return `<ul class="e-ul e-int">${rows.map(([ok, t]) => `<li class="${ok ? 'ok' : 'ask'}">${esc(t)}</li>`).join('')}</ul>`;
}
/* every event of the hour, lane by lane: the replay that was here before the redesign */
function eTimeline(c) {
  const ev = eEvents(c), end = Math.max(c.live ? 120 : 3600, ...ev.map(e => e.at + (e.dur || 0) + 20));
  const P = s => Math.min(100, s / end * 100), cur = ecand.pick >= 0 ? ev[ecand.pick] : ev.filter(e => e.at <= ecand.t).pop();
  return `<section class="e-tl" id="e-tl"><h3>Every event</h3>
   <div class="e-lanes">${E_LANES.map(L => `<div class="e-lane"><span>${L}</span><div>${ev.map((e, i) => e.lane !== L ? '' : `<button class="${e.dur && e.dur / end > .008 ? 'e-span' : 'e-pt'} k-${e.k} ${cur === e ? 'on' : ''}" style="left:${P(e.at)}%${e.dur && e.dur / end > .008 ? `;width:${Math.max(.8, P(e.dur))}%` : ''}" data-ept="${i}" aria-label="${eMm(e.at)} ${esc(ePl(e.label))}"></button>`).join('')}</div></div>`).join('')}<div class="e-playhead" style="--x:${P(ecand.t)}"></div></div>
   <div class="e-scrub-row"><button class="e-pplay" data-etplay aria-label="${ecand.playing ? 'Pause the replay' : 'Replay the hour'}">${ic(ecand.playing ? 'pause' : 'play', 18)}</button><input type="range" id="e-scrub" min="0" max="${end}" step="5" value="${ecand.t}" aria-label="Move through the hour"><span class="e-tl-time">${eMm(ecand.t)} of ${eMm(end)}</span></div>
   <p class="e-nowline" aria-live="polite">${cur ? `<b>${eMm(cur.at)}</b> ${esc(ePl(cur.label))}${cur.detail ? `. ${esc(ePl(cur.detail))}` : ''}` : 'Press play to replay the hour, or pick an event.'}</p></section>`;
}

/* ================= BEHAVIOUR ================= */
function eTlPaint() {
  const c = eGet(ecand.id), box = $('#e-tl'); if (!c || !box) return;
  const f = box.contains(document.activeElement) ? document.activeElement : null, back = f && ('etplay' in f.dataset ? '[data-etplay]' : 'ept' in f.dataset ? `[data-ept="${f.dataset.ept}"]` : f.id ? '#' + f.id : '');
  const tmp = document.createElement('div'); tmp.innerHTML = eTimeline(c);
  box.replaceWith(tmp.firstElementChild);
  if (back && $('#e-tl ' + back)) $('#e-tl ' + back).focus({ preventScroll: true });
}
function eTlTick() {
  if (!ecand.playing || !location.hash.startsWith('#candidate') || !$('#e-tl')) { ecand.playing = false; return; }
  const end = +($('#e-scrub') || {}).max || 3600;
  ecand.t = Math.min(end, ecand.t + end / 140); ecand.pick = -1;
  if (ecand.t >= end) ecand.playing = false;
  eTlPaint();
  if (ecand.playing) later(eTlTick, 90);
}
/* the market gathers, talks it through and splits: once, when its sheet opens */
function eMarketRun(still) {
  const sw = $('#e-swarm'); if (!sw) return;
  if (still || eStill()) { sw.dataset.phase = 3; return; }
  sw.dataset.phase = 0; later(() => { sw.dataset.phase = 1; }, 500); later(() => { sw.dataset.phase = 3; }, 1500);
}
/* pick someone in the company's room: they light up and answer */
function ePick(id, talk = true) { emp.who = id; emp.talk = talk ? performance.now() + 1300 : 0; if (eA.el) eA.el.pause(); ePaint(); }
const eStepTo = d => { const L = eLineup(), i = L.findIndex(c => c.id === emp.who); ePick(L[(i + d + L.length) % L.length].id); };
function eOpenSheet(s) {
  ecand.sheet = s.split(':').slice(0, 2).join(':'); if (s.startsWith('call:')) ecand.tab = s.split(':')[2] || 'said';
  if (!s) { ecand.invite = false; ecand.edit = ''; if (eA.el) eA.el.pause(); }
  ePaint();
  const x = $('.e-sh .e-x'); if (s && x) x.focus({ preventScroll: true });
  else if (!s) { const b = $(`.e-mo[data-i="${ecand.mo}"] h3 button`); if (b) b.focus({ preventScroll: true }); }
}
/* scroll inside the sheet only: scrollIntoView would also move the room behind it */
const eShow = (el, flash = true) => { const box = el && [el.closest('.e-sh-b'), el.closest('.e-sh')].find(b => b && b.scrollHeight > b.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(b).overflowY)); if (!el) return; if (box) box.scrollTo({ top: box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - 14, behavior: eStill() ? 'auto' : 'smooth' }); if (!flash) return; el.classList.add('e-flash'); setTimeout(() => el.classList.remove('e-flash'), 2000); };

SCREENS.employer = {
  render: employerScreen, tone: 'night', voice: eVoice,
  island() {
    const L = eLineup(), c = eSel(L), inv = eStat()[c.id] === 'invited', name = esc(eFirst(c));
    if (emp.sheet === 'compare') return ISL.home + ISL.btn('left', 'Back to the room', 'data-esheet=""') + ISL.text('<span class="e-isl-t wide">Everyone, side by side</span>') + ISL.act(c.live ? 'Open this session' : `Open ${name}`, `href="#candidate-${c.id}"`);
    return ISL.home + ISL.btn('left', 'Previous person', 'data-estep="-1"', { cls: 'solid' }) + ISL.btn('right', 'Next person', 'data-estep="1"', { cls: 'solid' }) + ISL.btn('table', 'Compare everyone', 'data-esheet="compare"', { cls: 'solid' })
      + ISL.act(c.live ? 'The whole hour' : `${name}’s whole hour`, `href="#candidate-${c.id}"`, { sec: true }) + (inv ? ISL.act('Invited', 'data-einv="1"', { sec: true, icon: 'check' }) : ISL.act(c.live ? 'Invite' : `Invite ${name}`, 'data-einv="1"', { off: eOpen(c), sec: emp.sheet === 'invite' }));
  },
  click(t, ds) {
    if (location.hash !== '#employer') return false;
    if ('epick' in ds) { if (ds.epick === emp.who) location.hash = 'candidate-' + ds.epick; else ePick(ds.epick); }
    else if ('easkq' in ds) { emp.q = +ds.easkq; ePick(emp.who); }
    else if ('estep' in ds) eStepTo(+ds.estep);
    else if ('ehear' in ds) { const a = eAudio(), [p, from, until] = ds.ehear.split('|'); if (!a.paused) a.pause(); else { const c = eGet('live'), call = c && c.hour && c.hour.graded.find(x => x.prospect === p); emp.talk = 0; if (call) ePlayFrom(call, +from, +until); } }
    else if ('esheet' in ds) { emp.sheet = ds.esheet; ePaint(); const x = $('.e-sh .e-x'); if (x) x.focus({ preventScroll: true }); else { const b = $('.e-p.on'); if (b) b.focus({ preventScroll: true }); } }
    else if ('einv' in ds) { if (ecand.id !== emp.who) Object.assign(ecand, { id: emp.who, sent: '', sheet: '', mo: -1 }); emp.sheet = ds.einv === '1' ? 'invite' : ''; ePaint(); const f = $('#e-invite-form [name=why]'); if (f) f.focus({ preventScroll: true }); }
    else if ('estat' in ds) { eSetStat(emp.who, ds.estat); if (!ds.estat) { ecand.sent = ''; eSetWhy(emp.who, ''); } ePaint(); }
    else if ('esort' in ds) { if (emp.sort === ds.esort) emp.dir *= -1; else { emp.sort = ds.esort; emp.dir = ds.esort === 'flags' ? 1 : -1; } ePaint(); }
    else if ('efilt' in ds) { emp.f.has(ds.efilt) ? emp.f.delete(ds.efilt) : emp.f.add(ds.efilt); ePaint(); }
    else if ('eview' in ds) { emp.view = ds.eview; ePaint(); }
    else if ('esel' in ds) { if (emp.sel.has(ds.esel)) emp.sel.delete(ds.esel); else { if (emp.sel.size >= 3) emp.sel.delete([...emp.sel][0]); emp.sel.add(ds.esel); } ePaint(); }
    else if ('eclear' in ds) { emp.sel.clear(); emp.bulk = false; ePaint(); }
    else if ('ebulk' in ds) { emp.bulk = ds.ebulk === '1'; ePaint(); const f = $('#e-bulk-form [name=why]'); if (f) f.focus({ preventScroll: true }); }
    else if ('egrid' in ds) { const [id, sec] = ds.egrid.split('|'); ecand.focus = sec; location.hash = 'candidate-' + id; }
    else if ('cand' in ds && t.matches('tr')) location.hash = 'candidate-' + ds.cand;
    else return false;
    return true;
  },
  submit(e) {
    if (e.target.id !== 'e-bulk-form') return false;
    e.preventDefault();
    const ids = eAll().filter(c => emp.sel.has(c.id) && !eOpen(c) && eStat()[c.id] !== 'invited').map(c => c.id);
    const why = (e.target.why && e.target.why.value || '').trim();
    ids.forEach(id => { eSetStat(id, 'invited'); eSetWhy(id, why); }); track('employer.invite', { ids, why }); emp.sel.clear(); emp.bulk = false; ePaint(); return true;
  },
};
SCREENS.candidate = {
  render: arg => candidateScreen(arg), tone: 'night', voice: eVoice,
  island(arg) {
    const c = eGet(arg) || T.cands[0], L = eLineup(), i = L.findIndex(x => x.id === c.id), n = L.length, prev = L[(Math.max(i, 0) + n - 1) % n], next = L[(i + 1) % n], inv = eStat()[c.id] === 'invited';
    return ISL.home + ISL.btn('left', `Previous: ${esc(eName(prev))}`, `href="#candidate-${prev.id}"`, { cls: 'solid' }) + (i < 0 ? '' : ISL.text(`<span class="e-isl-t">${i + 1} of ${n}</span>`)) + ISL.btn('right', `Next: ${esc(eName(next))}`, `href="#candidate-${next.id}"`, { cls: 'solid' })
      + (inv ? ISL.act('Invited', 'data-einv="1"', { sec: true, icon: 'check' }) : ISL.act(c.live ? 'Invite' : `Invite ${esc(eFirst(c))}`, 'data-einv="1"', { off: eOpen(c), sec: ecand.sheet === 'invite' }));
  },
  enter(arg) {
    Object.keys(eRec).forEach(k => { if (!eRec[k]) delete eRec[k]; });
    if (arg === 'live' && window.MAYBE_HOUR) { MAYBE_HOUR.refresh(); MAYBE_HOUR.market(); }
    /* arriving from a cell of the grid: that step's checks (live) or the skill shapes (sample) */
    const f = ecand.focus; ecand.focus = ''; ecand.invite = false;
    if (f) {
      const c = eGet(arg), LH = c && c.live && c.hour;
      if (f === 'coach') ecand.sheet = 'katrin';
      else if (f === 'crm') { const bad = LH && (c.hour.graded.find(x => !(x.grade.crm && x.grade.crm.logged && x.grade.crm.matches)) || c.hour.graded[0]); ecand.sheet = LH ? 'call:' + bad.prospect : 'taken'; ecand.tab = 'notes'; }
      else if (LH) { const s = x => (x.grade.sections.find(y => y.id === f) || {}).share, low = c.hour.graded.slice().sort((a, b) => (s(a) ?? 2) - (s(b) ?? 2))[0]; ecand.sheet = 'call:' + low.prospect; ecand.tab = 'checks'; }
      else ecand.sheet = 'skills';
    }
    ePaint(); eGoTo(ecand.mo, { jump: true });
    if (f) later(() => eShow($('#e-sc-' + f)), 320);
  },
  click(t, ds) {
    if (!location.hash.startsWith('#candidate')) return false;
    if ('mo' in ds && !('esheet' in ds)) eGoTo(+ds.mo);
    else if ('esheet' in ds) { if ('mo' in ds) ecand.mo = +ds.mo; eOpenSheet(ds.esheet); }
    else if ('ecall' in ds) { ecand.sheet = 'call:' + ds.ecall; ecand.edit = ''; if (eA.el) eA.el.pause(); ePaint(); }
    else if ('etab' in ds) { ecand.tab = ds.etab; ecand.edit = ''; ePaint(); }
    else if ('echeck' in ds) { ecand.tab = 'checks'; ePaint(); eShow($('#e-ch-' + ds.echeck)); }
    else if ('ept' in ds) { const ev = eEvents(eGet(ecand.id)); ecand.pick = +ds.ept; ecand.t = ev[ecand.pick].at; ecand.playing = false; eTlPaint(); }
    else if ('etplay' in ds) { ecand.playing = !ecand.playing; if (ecand.playing) { const end = +$('#e-scrub').max; if (ecand.t >= end) ecand.t = 0; eTlTick(); } else eTlPaint(); }
    else if ('eaudio' in ds) {
      const [p, ms, until] = ds.eaudio.split('|'), c = eGet('live'), call = c && c.hour && c.hour.graded.find(x => x.prospect === p);
      if (!call) return true;
      /* from the story or another sheet: the words of that call open and the recording starts there */
      const here = ecand.sheet === 'call:' + p; if (!here) { ecand.sheet = 'call:' + p; ecand.tab = 'said'; ePaint(); }
      if (!ePlayFrom(call, +ms, 0)) { ecand.tab = 'said'; ePaint(); const l = [...document.querySelectorAll('.e-talk [data-at]')].filter(n => +n.dataset.at <= +ms + 80).pop(); eShow(l); }
    }
    else if ('ejump' in ds) { const c = eGet(ecand.id), s = eSec(ds.ejump), M = eMoments(c); let k = 0; M.forEach((m, i) => { if (m.at != null && m.at <= s) k = i; }); ecand.mo = k; eOpenSheet(''); eGoTo(k, { focus: true }); }
    else if ('eplay' in ds) { const a = eAudio(); if (a.paused) { eA.until = 0; if (a.currentTime >= (+($('#e-player') || {}).dataset.len || 0) - 0.2) a.currentTime = 0; a.play().catch(() => { }); } else a.pause(); }
    else if ('eseek' in ds) { const a = eAudio(); eA.until = 0; a.currentTime = +ds.eseek / 1000; a.play().catch(() => { }); }
    else if ('eedit' in ds) { ecand.edit = ecand.edit === ds.eedit ? '' : ds.eedit; ePaint(); const f = $('#e-editf [name=to]'); if (f) { eShow($('#e-ch-' + ds.eedit.split('|')[1]), false); f.focus({ preventScroll: true }); } }
    else if ('estat' in ds) { eSetStat(ecand.id, ds.estat); if (!ds.estat) { ecand.sent = ''; eSetWhy(ecand.id, ''); } ePaint(); }
    else if ('einv' in ds) { ecand.invite = ds.einv === '1'; ecand.sheet = ecand.invite ? 'invite' : ''; ePaint(); const f = $('#e-invite-form [name=why]') || $('.e-sh .e-x'); if (f) f.focus({ preventScroll: true }); }
    else return false;
    return true;
  },
  submit(e) {
    if (e.target.id === 'e-editf') {
      e.preventDefault();
      const [p, id] = e.target.dataset.key.split('|'), why = e.target.why.value.trim();
      if (!why) { e.target.why.focus(); return true; }
      const to = e.target.to.value; ecand.edit = '';
      MAYBE_HOUR.override(p, id, to, why); ePaint();
      return true;
    }
    if (e.target.id !== 'e-invite-form') return false;
    e.preventDefault(); ecand.sent = e.target.msg.value.trim(); const why = (e.target.why && e.target.why.value || '').trim(); eSetStat(ecand.id, 'invited'); eSetWhy(ecand.id, why); track('employer.invite', { ids: [ecand.id], why }); ePaint(); return true;
  },
};
document.addEventListener('input', e => {
  if (e.target.id !== 'e-scrub') return;
  ecand.t = +e.target.value; ecand.pick = -1; ecand.playing = false;
  /* light update while dragging: playhead and time; the line below follows a moment later */
  const end = +e.target.max, ph = $('.e-playhead'); if (ph) ph.style.setProperty('--x', ecand.t / end * 100);
  const tm = $('.e-tl-time'); if (tm) tm.textContent = `${eMm(ecand.t)} of ${eMm(end)}`;
  clearTimeout(eTlPaint.d); eTlPaint.d = setTimeout(() => { const f = document.activeElement === e.target; eTlPaint(); if (f) { const s = $('#e-scrub'); if (s) s.focus(); } }, 120);
});
/* like flicking through people: left and right change the person, up and down the buyer or the moment, Escape closes the sheet */
addEventListener('keydown', e => {
  const h = location.hash, emr = h === '#employer', can = h.startsWith('#candidate'), map = $('#map');
  if (!emr && !can || e.ctrlKey || e.metaKey || e.altKey || map && !map.hidden) return;
  const sheet = emr ? emp.sheet : ecand.sheet || ecand.invite;
  if (e.key === 'Escape' && sheet) { e.preventDefault(); if (emr) { emp.sheet = ''; ePaint(); } else eOpenSheet(''); return; }
  if (e.target.matches('input,textarea,select') || emr && sheet || can && ecand.invite) return;
  const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], v = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (d) { e.preventDefault(); if (emr) eStepTo(d); else { const L = eLineup(), i = L.findIndex(x => x.id === ecand.id); location.hash = 'candidate-' + L[(i + d + L.length) % L.length].id; } }
  else if (v && !sheet) { e.preventDefault(); if (emr) { emp.q = ((emp.q || 0) + v + 3) % 3; ePick(emp.who); } else { const n = document.querySelectorAll('.e-mo').length; eGoTo(Math.max(0, Math.min(n - 1, ecand.mo + v)), { focus: true }); } }
});
/* the live hour changed (a review or the market arrived): repaint where you are */
document.addEventListener('hour:update', () => {
  const h = location.hash;
  if (h === '#employer') ePaint();
  else if (h === '#candidate-live') { ePaint(); MAYBE_HOUR.market(); }
});
/* seek by pressing the call's line (a div, so it needs its own listener) */
document.addEventListener('click', e => {
  const w = e.target.closest && e.target.closest('[data-eseekbar]'); if (!w || e.target.closest('.e-pmark')) return;
  const box = $('#e-player'), r = w.getBoundingClientRect(); if (!box) return;
  eA.until = 0; eAudio().currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (+box.dataset.len || 0);
});
/* leaving a page stops the recording; a sheet stays open only from one person to the next */
addEventListener('hashchange', e => { if (eA.el && !eA.el.paused) eA.el.pause(); emp.sheet = ''; if (!/#candidate/.test(e.oldURL || '')) ecand.sheet = ''; });
addEventListener('resize', () => { if (location.hash.startsWith('#candidate')) eHourSync(); });
