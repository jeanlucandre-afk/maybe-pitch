/* MAYBE trial · two minutes with Katrin after call 1, as a room: the lime one. Shares globals from js/core.js and js/rooms.js.
   She stands in front of you and talks; when she gives her one piece of advice she steps aside and it stays, as large as it is
   important, with the moment of the call it comes from. Katrin talks, asks open questions, you answer in your own words (typed or spoken).
   No options to pick, no replay, no skipping her. She gives ONE piece of feedback; it is logged so the
   employer can check whether call 2 used it (coachability). */
IC.cam = 'M3 7h12v10H3zM15 10l6-3v10l-6-3';
IC.camoff = 'M3 3l18 18M15 10l6-3v10l-6-3M13 17H3V7h2';
IC.cc = 'M3 5h18v14H3zM10 10a2 2 0 1 0 0 4M17 10a2 2 0 1 0 0 4';

const deb = { phase: 'idle', step: 0, start: 0, mic: true, cam: true, cc: true, talking: false, thinking: false, line: '', who: 'k', waiting: null, followed: {}, answers: {}, noteTyped: '', fbGiven: false, ai: {}, lastAsk: '', lineAt: 0, moment: null };

/* ---------- live 1:1 (chat B): Katrin reads the real grade of call 1 and answers with AI ----------
   Her one piece of feedback and the CRM check come from the grade (code); the AI only writes her replies
   to the student's answers (api/katrin.js). Without a grade or the AI she says her scripted lines. */
const DB_FB = 'When a buyer pushes back, ask one question before you answer it.';
const DB_WAIT_MS = 7000;
const dbGrade = () => { const c = window.MAYBE_HOUR && MAYBE_HOUR.state.calls.jonas; return c && c.grade ? c.grade : null; };
const dbGrading = () => { const c = window.MAYBE_HOUR && MAYBE_HOUR.state.calls.jonas; return !!(c && c.status === 'grading'); };
const dbShort = (q, n = 14) => { const w = String(q || '').split(/\s+/); return w.length > n ? w.slice(0, n).join(' ') + '…' : String(q || ''); };
function dbLogged() { if (T.call1) return T.call1; try { return JSON.parse(sessionStorage.getItem('maybe-trial-call1') || 'null'); } catch { return null; } }
function dbCrmLine(g) {
  const c = dbLogged(), d = T.debriefCrm;
  if (!c) return d.notLogged;
  if (!g) return d.logged.replace('{outcome}', `"${c.outcome}"`).replace('{next}', c.next && c.next !== 'None' ? `, next step ${c.next}${c.date ? ' ' + c.date : ''}${c.time ? ' at ' + c.time : ''}` : ', no next step');
  const booked = g.outcome.label === 'booked', f = g.facts || {};
  let line;
  if (c.outcome === 'Meeting booked' && !booked) line = `You logged "Meeting booked", but I didn't hear Jonas agree a day and a time. Log what actually happened.`;
  else if (c.outcome !== 'Meeting booked' && booked) line = `You logged "${c.outcome}", but Jonas agreed ${f.day} at ${f.time}. Change it to "Meeting booked".`;
  else line = `I saw the call in the CRM: "${c.outcome}"${c.next && c.next !== 'None' ? `, ${c.next.toLowerCase()}${c.date ? ' ' + c.date : ''}${c.time ? ' at ' + c.time : ''}` : ''}. That matches what I heard.`;
  const n = g.notes;
  if (n && n.of) {
    const miss = n.items.find(i => i.inCall && i.inNotes !== 'captured');
    line += !n.written ? ' I don\'t see any notes yet, though.' : miss ? ` Your notes don't say much about the ${miss.label.toLowerCase()}.` : ' Your notes cover what he told you.';
  }
  return line;
}
function dbLikedLine(g) {
  const w = g && g.wentWell && g.wentWell[0];
  if (!w) return g ? 'What I liked: you stayed in the conversation all the way to the end.' : null;
  return `What I liked: ${w.did || 'that moment'}, when you said "${dbShort(w.quote, 12)}".`;
}
function dbFeedback(g) {
  const fb = T.managerFeedback;
  if (!g) return { line: null, evidence: fb.evidence };
  const c = g.coach || {};
  if ((c.status === 'missed' || c.status === 'partial') && c.buyerQuote) return {
    line: `One thing for your next call. At ${hMs(c.buyerAtMs)} Jonas said "${dbShort(c.buyerQuote)}", and you went straight to your answer. Next time someone pushes back, ask one question before you answer it.`,
    evidence: `At ${hMs(c.buyerAtMs)} Jonas pushed back: "${c.buyerQuote}".${c.quote ? ` At ${hMs(c.atMs)} the reply was "${c.quote}", with no question first.` : ''}`,
  };
  if (c.status === 'met') return {
    line: `One thing for your next call. At ${hMs(c.atMs)}, when Jonas pushed back, you asked "${dbShort(c.quote, 10)}" before answering. Keep that every time: when a buyer pushes back, ask one question before you answer it.`,
    evidence: `At ${hMs(c.atMs)} the candidate already asked "${c.quote}" after Jonas pushed back${c.buyerQuote ? ` ("${c.buyerQuote}")` : ''}.`,
  };
  return { line: 'One thing for your next call. Jonas didn\'t push back much, but Aylin will. When a buyer pushes back, ask one question before you answer it.', evidence: 'Jonas raised no clear pushback on call 1.' };
}
function dbCallFacts(g) {
  if (!g) return null;
  const c = g.coach || {};
  return { outcome: g.outcome.text, wentWell: (g.wentWell || []).map(w => ({ text: `You ${w.did}.`, quote: w.quote })), toImprove: g.toImprove, pushback: c.buyerQuote || '', reply: c.status !== 'met' ? c.quote || '' : '', crm: dbCrmLine(g) };
}
/* asks Katrin's AI reply as soon as the student answers, so it is ready when she speaks */
function dbAsk(stage, question, answer) {
  const p = fetch('/api/katrin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stage, question, answer, call: dbCallFacts(dbGrade()) }) })
    .then(r => r.ok ? r.json() : null).then(j => j && j.reply ? j.reply : null).catch(() => null);
  deb.ai[stage] = p;
  return p;
}
/* waits for something (the grade, an AI line) while Katrin "thinks", but never longer than DB_WAIT_MS */
function dbThink(promise, done) {
  let over = false;
  const finish = v => { if (over) return; over = true; deb.thinking = false; if (location.hash === '#debrief') dbPaintAns(); done(v); };
  deb.thinking = true; dbPaintAns();
  later(() => finish(null), DB_WAIT_MS);
  Promise.resolve(promise).then(finish, () => finish(null));
}
function dbWaitGrade() {
  if (!dbGrading()) return Promise.resolve(dbGrade());
  return new Promise(res => { const on = () => { if (!dbGrading()) { document.removeEventListener('hour:update', on); res(dbGrade()); } }; document.addEventListener('hour:update', on); });
}
/* the 1:1 transcript, for the student's results page */
function dbRecord(who, text) {
  try { const l = JSON.parse(sessionStorage.getItem('maybe-hour-1on1') || '[]'); l.push({ who, text, atMs: deb.start ? Date.now() - deb.start : 0 }); sessionStorage.setItem('maybe-hour-1on1', JSON.stringify(l.slice(-60))); } catch { }
}
const dmm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const DB_SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let dbRec = null;

/* ---------- what is on screen ---------- */
const DB_WORD = 260; /* ms per word: the pace dbSay() waits for */
/* A long line is shown a sentence or two at a time, as she gets to it: [[first word, text], ...] */
function dbParts(line) {
  const out = []; let n = 0;
  for (const s of String(line).match(/[^.?!]+[.?!]+["”]?(?=\s|$)|\S[^.?!]*$/g) || [line]) {
    const x = s.trim(), w = x.split(/\s+/).length, last = out[out.length - 1];
    if (last && last[1].split(/\s+/).length + w <= 15) last[1] += ' ' + x; else out.push([n, x]);
    n += w;
  }
  return out;
}
const dbSaid = () => performance.now() - deb.lineAt; /* ms since she started this line */
function dbCapHTML() {
  if (deb.phase === 'joining') return '<p class="db-joining">Katrin is joining</p>';
  if (deb.phase !== 'live' || deb.waiting) return '';
  const dots = deb.thinking ? '<p class="rm-sub"><span><span class="db-dots" role="status" aria-label="Katrin is thinking"><i></i><i></i><i></i></span></span></p>' : '';
  if (!deb.cc || !deb.line) return dots;
  if (deb.who !== 'k') return `<p class="rm-sub you ${dots ? 'prev' : ''}"><span>${esc(dbShort(deb.line, 26))}</span></p>${dots}`;
  if (dots) return dots;
  const ms = dbSaid(), part = dbParts(deb.line).filter(([n]) => n * DB_WORD <= ms + 20).pop() || [0, deb.line];
  return `<p class="rm-sub"><span>${part[1].split(/\s+/).map((w, k) => `<i class="db-w" style="animation-delay:${Math.round((part[0] + k) * DB_WORD - ms)}ms">${esc(w)}</i>`).join(' ')}</span></p>`;
}
/* your answer: her question, and a place to type or speak */
function dbComposer() {
  const w = deb.waiting; if (deb.phase !== 'live' || !w) return '';
  const first = !w.shown; w.shown = true;
  return `<form id="dbf" class="db-form rm-sheet ${first ? 'rm-arrive' : ''} ${w.listening ? 'on' : ''}" autocomplete="off">
    <label for="dbt">${esc(w.q)}</label>
    <textarea id="dbt" rows="2" placeholder="${deb.mic ? w.optional ? 'Ask her anything, or say you are good to go' : 'In your own words' : 'You are muted. Unmute to answer'}" ${deb.mic ? '' : 'disabled'}>${esc(w.draft || '')}</textarea>
    <div class="db-send">${DB_SR ? `<button type="button" class="db-speak ${w.listening ? 'on' : ''}" data-deb="speak" aria-pressed="${!!w.listening}" ${deb.mic ? '' : 'disabled'}>${ic(w.listening ? 'micoff' : 'mic', 20)}<span>${w.listening ? 'Stop' : 'Say it out loud'}</span></button>` : ''}<span class="db-hint">Enter sends it</span><button class="db-go" ${deb.mic ? '' : 'disabled'}><span>Send</span>${ic('send', 18)}</button></div></form>`;
}
/* the moment of call 1 the advice comes from: what Jonas said, what you did, when */
function dbMoment(g) {
  if (!g) return { said: 'Mara wanted it. I didn\'t.', you: 'You went straight to the demo.', at: '0:43' }; // the scripted call, as in T.managerFeedback.evidence
  const c = g.coach || {};
  if (!c.buyerQuote) return { you: 'Jonas didn\'t push back much. Aylin will.' };
  return { said: dbShort(c.buyerQuote, 18), you: c.status === 'met' ? `You asked first: “${dbShort(c.quote, 14)}”. Keep that.` : c.quote ? `You answered straight away: “${dbShort(c.quote, 14)}”` : 'You went straight to your answer.', at: hMs(c.buyerAtMs != null ? c.buyerAtMs : c.atMs) };
}
function dbNotesDoc() {
  if (!deb.fbGiven) return deb.phase === 'ended' ? '<section class="db-one" id="dbdoc" data-quiet><h1 class="rm-big">You left before her advice. Aylin is&nbsp;next</h1></section>' : '<section class="db-one" id="dbdoc" hidden></section>';
  const text = (T.feedbackGiven || T.managerFeedback).text, n = deb.noteTyped ? deb.noteTyped.split(' ').length : 0, all = text.split(' '), m = deb.moment;
  return `<section class="db-one" id="dbdoc" data-quiet><p>One thing for your next call</p>
    <h1 class="rm-big" id="dbfb">${all.map((w, k) => `<i class="${k < n ? 'on' : ''}">${esc(w)}</i>`).join(' ')}</h1>
    ${m ? `<div class="db-ev ${n >= all.length ? 'in' : ''}"><span class="db-face"><img src="img/peeps/jonas.svg" alt=""></span><div>${m.said ? `<b>“${esc(m.said)}”</b>` : ''}<p>${esc(m.you)}</p>${m.at ? `<small>${esc(m.at)} in your call with Jonas</small>` : ''}</div></div>` : ''}</section>`;
}
const dbSelf = () => `<div class="db-self ${deb.cam ? '' : 'off'} ${deb.waiting && deb.waiting.listening ? 'on' : ''}" id="dbme">${deb.cam ? '<i data-peep="you" data-key="debrief" data-role="you" data-cls="db-you"></i>' : '<span>Camera off</span>'}${deb.mic ? '' : `<b aria-label="You are muted">${ic('micoff', 16)}</b>`}</div>`;
function debriefScreen() {
  const told = deb.fbGiven || deb.phase === 'ended', x = told ? '.23' : '.5';
  return `<div class="screen room lime db ${deb.phase} ${told ? 'told' : ''} ${deb.waiting ? 'ask' : ''}" id="dbk">
    <i data-dots="ink" data-key="debrief" data-you-color="11,11,15" data-from="${x},.42" data-from-s=".5,${told ? '.2' : '.36'}" data-you=".92,.92" data-you-s=".86,.18"></i>
    <div class="rm-top"><span class="db-title" data-quiet>Two minutes with Katrin<small>Transcribed for your review</small></span><span class="rm-ai" data-quiet>Katrin is an AI manager</span></div>
    <i data-peep="katrin" data-key="debrief" data-role="them" data-cls="fig db-fig ${deb.phase === 'live' ? '' : 'db-dark'} ${told ? 'aside' : ''}"></i>
    <div class="db-col"><div class="rm-subs" id="dbcap" aria-live="polite">${dbCapHTML()}</div>${dbNotesDoc()}<div id="dbans">${dbComposer()}</div></div>
    ${deb.phase === 'ended' ? '' : dbSelf()}
  </div>`;
}

/* ---------- partial paints (never wipe the answer box while typing) ---------- */
function dbPaintCap() { const c = $('#dbcap'); if (c) c.innerHTML = dbCapHTML(); }
function dbPaintAns() {
  const a = $('#dbans'); if (a) a.innerHTML = dbComposer();
  const k = $('#dbk'); if (k) k.classList.toggle('ask', !!deb.waiting);
  dbPaintCap();
  const t = $('#dbt'); if (t && deb.waiting && !deb.waiting.touched && matchMedia('(pointer:fine)').matches) t.focus({ preventScroll: true }); // not on phones: the keyboard would cover her
}
function dbPaintDoc() { const d = $('#dbdoc'); if (d) d.outerHTML = dbNotesDoc(); }
function dbPaintMe() { const m = $('#dbme'); if (m) m.outerHTML = dbSelf(); }
function debClock() { if (location.hash !== '#debrief' || deb.phase !== 'live') return; const t = $('#dbtime'); if (t) t.textContent = dmm((Date.now() - deb.start) / 1000); later(debClock, 1000); }

function dbSay(x, done) {
  dbRecord('katrin', x);
  deb.who = 'k'; deb.line = x; deb.lineAt = performance.now(); deb.talking = true; dbPaintCap();
  dbParts(x).slice(1).forEach(([n]) => later(dbPaintCap, n * DB_WORD));
  if (!deb.waiting) dbPaintAns();
  const ms = 700 + x.split(' ').length * 260 + 900;
  later(() => { deb.talking = false; if (!deb.waiting) dbPaintAns(); later(done, 500); }, ms);
}
/* her advice is written down word by word while she says it, then the moment it comes from */
function dbTypeNote(x) {
  const all = x.split(' '); let k = 0;
  const go = () => {
    if (location.hash !== '#debrief') return;
    deb.noteTyped = all.slice(0, ++k).join(' ');
    const w = document.querySelectorAll('#dbfb i')[k - 1]; if (w) w.classList.add('on');
    if (k < all.length) later(go, 170 + Math.random() * 120); else later(() => { const e = $('.db-ev'); if (e) e.classList.add('in'); }, 700);
  };
  go();
}
function dbStep() {
  if (location.hash !== '#debrief' || deb.phase !== 'live') return;
  const s = T.debrief[deb.step];
  if (!s) return;
  const next = () => { deb.step++; dbStep(); };
  const prev = T.debrief[deb.step - 1] || {};
  if (s.k === 'say') {
    if (s.fb) {
      const g = dbGrade(), live = dbFeedback(g);
      const fb = { ...T.managerFeedback, text: DB_FB, evidence: live.evidence, live: !!g };
      deb.fbGiven = true; T.feedbackGiven = fb; deb.moment = dbMoment(g); deb.line = ''; render(); // she steps aside, the advice takes the room
      track('manager.feedback', { id: fb.id, text: fb.text, evidence: fb.evidence, checkIn: fb.checkIn, lookFor: fb.lookFor, call: 1, live: !!g });
      try { sessionStorage.setItem('maybe-trial-feedback', JSON.stringify(fb)); } catch { }
      later(() => dbTypeNote(fb.text), 1800);
      return dbSay(live.line || s.x, next);
    }
    if (/^What I liked/.test(s.x)) return dbSay(dbLikedLine(dbGrade()) || s.x, next);
    /* her reaction to an answer: the AI line asked when the student answered, or her scripted one */
    if (prev.k === 'ask' && deb.ai[prev.id]) return dbThink(deb.ai[prev.id], r => dbSay(r || s.x, next));
    return dbSay(s.x, next);
  }
  if (s.k === 'ask') return dbSay(s.x, () => { deb.lastAsk = s.x; deb.waiting = { id: s.id, q: s.x, more: s.more, optional: s.optional, at: Date.now(), first: 0, method: 'typed', voice: false, draft: '' }; dbPaintAns(); });
  if (s.k === 'crm') {
    const go = g => { track('manager.crm_check', { logged: !!dbLogged(), live: !!g, matches: g ? !/^You logged/.test(dbCrmLine(g)) : null }); dbSay(dbCrmLine(g), next); };
    /* a review still running (first one, or again with the notes just logged) is worth a few seconds' wait */
    return !dbGrading() ? go(dbGrade()) : dbSay('Give me a second, I\'m pulling up your call.', () => dbThink(dbWaitGrade(), () => go(dbGrade())));
  }
  if (s.k === 'reply') {
    const a = (deb.answers.q3 || {}).text || '';
    const scripted = a.trim() ? (T.debriefReplies.find(([re]) => re.test(a)) || T.debriefReplies[T.debriefReplies.length - 1])[1] : 'Okay.';
    if (a.trim() && deb.ai.q3) return dbThink(deb.ai.q3, r => dbSay(r || scripted, next));
    return dbSay(scripted, next);
  }
  if (s.k === 'end') return dbSay(s.x, () => { deb.phase = 'ended'; deb.line = ''; track('debrief.end', { dur: Math.round((Date.now() - deb.start) / 1000), answers: Object.keys(deb.answers).length }); render(); });
}
function dbAnswer() {
  const w = deb.waiting, t = $('#dbt');
  const text = (t ? t.value : '').trim();
  const words = text ? text.split(/\s+/).length : 0;
  if (!text && !w.optional) { if (t) { t.classList.add('db-shake'); later(() => t.classList.remove('db-shake'), 500); } return; }
  if (dbRec) { try { dbRec.stop(); } catch { } dbRec = null; }
  const secs = Math.round((Date.now() - w.at) / 1000), firstKey = w.first ? Math.round((w.first - w.at) / 1000) : null;
  const method = w.voice && w.typedAfterVoice ? 'mixed' : w.voice ? 'voice' : 'typed';
  const prev = deb.answers[w.id];
  deb.answers[w.id] = { q: w.q, text: prev ? prev.text + ' / ' + text : text, words: (prev ? prev.words : 0) + words, secs: (prev ? prev.secs : 0) + secs, firstKeySecs: prev ? prev.firstKeySecs : firstKey, method, followUp: !!prev };
  track('debrief.answer', { id: w.id, q: w.q, text, words, secs, firstKeySecs: firstKey, method, followUp: !!prev });
  if (text) dbRecord('you', text);
  const final = w.optional || words >= 6 || !w.more || deb.followed[w.id];
  if (final && text) dbAsk(w.id, deb.answers[w.id].q, deb.answers[w.id].text);
  deb.who = 'me'; deb.line = text || '(nothing for now)'; dbPaintCap();
  deb.waiting = null; dbPaintAns();
  const tooShort = !w.optional && words < 6 && w.more && !deb.followed[w.id];
  later(() => {
    if (tooShort) { deb.followed[w.id] = 1; track('debrief.probe', { id: w.id }); dbSay(w.more, () => { deb.waiting = { id: w.id, q: w.more, at: Date.now(), first: 0, method: 'typed', draft: '' }; dbPaintAns(); }); }
    else { deb.step++; dbStep(); }
  }, 1400);
}

SCREENS.debrief = {
  render: debriefScreen,
  tone: 'lime',
  island() {
    if (deb.phase === 'ended') return ISL.hour('debrief', ISL.act('Your desk', 'href="#crm"', { icon: 'desk', sec: true }) + ISL.act(deb.fbGiven ? 'Try it on Aylin' : 'Call Aylin', 'href="#call-aylin"', { icon: 'phone' }));
    const b = (a, icon, label, on, cls = 'solid') => ISL.btn(icon, label, `data-deb="${a}" aria-pressed="${on}"`, { on, cls });
    return ISL.home + ISL.text('<span id="dbtime">0:00</span>') + b('mic', deb.mic ? 'mic' : 'micoff', deb.mic ? 'Mute' : 'Unmute', !deb.mic) + b('cam', deb.cam ? 'cam' : 'camoff', deb.cam ? 'Camera off' : 'Camera on', !deb.cam)
      + b('cc', 'cc', deb.cc ? 'Subtitles off' : 'Subtitles on', !deb.cc) + ISL.act('Leave', 'data-deb="leave" aria-label="Leave"', { icon: 'end', red: true });
  },
  painted() { const t = $('#dbtime'); if (t && deb.start) t.textContent = dmm((Date.now() - deb.start) / 1000); },
  voice() {
    if (deb.phase !== 'live') return { who: 'away', level: 0 };
    const w = deb.waiting;
    if (w && w.listening) return { who: 'you', level: performance.now() - (w.heard || 0) < 500 ? ROOM.fake(performance.now() / 1000) : .06 };
    if (deb.talking) { const ms = dbSaid(), all = deb.line.split(/\s+/), k = Math.floor(ms / DB_WORD); return { who: 'them', level: k >= all.length ? 0 : ROOM.fake(ms / 1000) * (/[.?!,:]$/.test(all[k]) && ms % DB_WORD > 150 ? .15 : 1) }; }
    return { who: deb.thinking ? 'think' : 'listen', level: 0 };
  },
  enter() {
    if (deb.phase === 'ended') return;
    if (deb.phase === 'live') { debClock(); if (!deb.waiting) dbStep(); return; }
    deb.phase = 'joining'; render();
    if (window.MAYBE_HOUR) MAYBE_HOUR.refresh();
    try { sessionStorage.removeItem('maybe-hour-1on1'); } catch { }
    track('debrief.join', { afterCall: !!T.call1, graded: !!dbGrade() });
    later(() => { deb.phase = 'live'; deb.start = Date.now(); render(); debClock(); later(dbStep, 900); }, 1600);
  },
  click(t, ds) {
    if (!('deb' in ds)) return false;
    const a = ds.deb;
    if (a === 'leave') { track('debrief.left_early', { step: deb.step, secs: deb.start ? Math.round((Date.now() - deb.start) / 1000) : 0 }); deb.phase = 'ended'; deb.line = ''; location.hash = 'crm'; return true; }
    if (a === 'mic') { deb.mic = !deb.mic; track('debrief.mic', { on: deb.mic }); if (!deb.mic && dbRec) { try { dbRec.stop(); } catch { } } }
    if (a === 'cam') { deb.cam = !deb.cam; track('debrief.camera', { on: deb.cam }); }
    if (a === 'cc') { deb.cc = !deb.cc; track('debrief.captions', { on: deb.cc }); }
    if (a === 'speak' && deb.waiting && DB_SR) {
      const w = deb.waiting;
      if (w.listening) { w.listening = false; if (dbRec) try { dbRec.stop(); } catch { } }
      else {
        dbRec = new DB_SR(); dbRec.lang = 'en-US'; dbRec.interimResults = true; dbRec.continuous = true;
        const base = ($('#dbt') || {}).value || '';
        dbRec.onresult = e => { const txt = Array.from(e.results).map(r => r[0].transcript).join(' '); const ta = $('#dbt'); if (ta) { ta.value = (base ? base + ' ' : '') + txt; w.draft = ta.value; } if (!w.first) w.first = Date.now(); w.voice = true; w.heard = performance.now(); };
        dbRec.onend = () => { w.listening = false; dbRec = null; if (deb.waiting === w) { w.draft = ($('#dbt') || {}).value || w.draft; dbPaintAns(); dbPaintMe(); } };
        try { dbRec.start(); w.listening = true; track('debrief.speak', { id: w.id }); } catch { w.listening = false; }
      }
      w.draft = ($('#dbt') || {}).value || w.draft; w.touched = true; dbPaintAns(); dbPaintMe(); const s = $('[data-deb=speak]'); if (s) s.focus({ preventScroll: true });
      return true;
    }
    // keep the draft through a re-render
    if (deb.waiting) deb.waiting.draft = ($('#dbt') || {}).value || deb.waiting.draft;
    dbPaintAns(); dbPaintMe(); ROOM.island();
    const b = $(`#island [data-deb="${a}"]`); if (b) b.focus({ preventScroll: true });
    return true;
  },
  submit(e) { if (e.target.id !== 'dbf') return false; e.preventDefault(); if (deb.waiting) dbAnswer(); return true; },
};
document.addEventListener('input', e => {
  if (e.target.id !== 'dbt' || !deb.waiting) return;
  const w = deb.waiting; w.draft = e.target.value; w.touched = true;
  if (!w.first) w.first = Date.now();
  if (w.voice) w.typedAfterVoice = true;
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'dbt' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (deb.waiting) dbAnswer(); }
});
document.addEventListener('paste', e => { if (e.target.id === 'dbt' || e.target.id === 'cln') track('paste', { into: e.target.id }); });
