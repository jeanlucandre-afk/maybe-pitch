/* MAYBE trial · manager 1:1 after call 1. Shares globals from js/core.js.
   A real video call: Katrin talks, asks open questions, you answer in your own words (typed or spoken).
   No options to pick, no replay, no skipping her. She gives ONE piece of feedback; it is logged so the
   employer can check whether call 2 used it (coachability). */
IC.cam = 'M3 7h12v10H3zM15 10l6-3v10l-6-3';
IC.camoff = 'M3 3l18 18M15 10l6-3v10l-6-3M13 17H3V7h2';
IC.cc = 'M3 5h18v14H3zM10 10a2 2 0 1 0 0 4M17 10a2 2 0 1 0 0 4';

const deb = { phase: 'idle', step: 0, start: 0, mic: true, cam: true, cc: true, talking: false, line: '', who: 'k', waiting: null, followed: {}, answers: {}, noteTyped: '', fbGiven: false };
const dmm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const DB_SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let dbRec = null;

function dbCapHTML() {
  if (!deb.cc || !deb.line) return '';
  const words = deb.line.split(' ');
  const body = deb.who === 'k' ? words.map((w, k) => `<span class="db-w" style="animation-delay:${k * 260}ms">${esc(w)}</span>`).join(' ') : esc(deb.line);
  return `<span class="cap"><b>${deb.who === 'k' ? 'Katrin' : 'You'}:</b> ${body}</span>`;
}
function dbComposer() {
  const w = deb.waiting;
  if (deb.phase === 'ended') return `<div class="db-done in">${ic('check', 16, 'color:var(--ok)')}<span>Meeting ended. Katrin's note is in your 1:1 notes. <b>Aylin Demir</b> is next on your call list.</span><a class="btn" href="#crm">Back to the CRM</a></div>`;
  if (deb.phase !== 'live') return `<div class="db-wait">${ic('video', 16)} Joining…</div>`;
  if (!w) return `<div class="db-wait">${deb.talking ? `${wave(5, 14, 2)} Katrin is talking` : 'Listening…'}</div>`;
  return `<form id="dbf" class="db-form in" autocomplete="off">
    <div class="db-q">${ic('chat', 14)} Answer in your own words. Type, or speak if your browser allows it.</div>
    <textarea id="dbt" rows="3" placeholder="${w.optional ? 'Ask her anything, or say you are good to go' : 'Your answer…'}" ${deb.mic ? '' : 'disabled'}>${esc(w.draft || '')}</textarea>
    <div class="row" style="gap:8px;flex-wrap:wrap">
      ${DB_SR ? `<button type="button" class="btn ghost" data-deb="speak" ${deb.mic ? '' : 'disabled'}>${ic(w.listening ? 'micoff' : 'mic', 15)} ${w.listening ? 'Stop' : 'Speak'}</button>` : ''}
      <span class="dim" style="font-size:12px">${deb.mic ? 'Enter to send · Shift+Enter for a new line' : 'You are muted. Unmute to answer.'}</span>
      <button class="btn" style="margin-left:auto" ${deb.mic ? '' : 'disabled'}>${ic('send', 14)} Send</button>
    </div></form>`;
}
function dbNotesDoc() {
  const fb = T.managerFeedback;
  return `<section class="db-doc">
    <div class="row" style="gap:8px">${ic('note', 16)}<b style="font-size:14px">1:1 notes</b><span class="dim" style="margin-left:auto;font-size:12px">Katrin + you</span></div>
    <ol class="db-agenda">
      <li class="${deb.step >= 2 ? 'done' : ''}">How call 1 went</li>
      <li class="${deb.fbGiven ? 'done' : ''}">One thing for call 2
        ${deb.noteTyped ? `<div class="db-fb"><span class="db-by">${av('katrin', 18)} Katrin</span><span id="dbfb">${esc(deb.noteTyped)}</span></div>` : ''}</li>
      <li class="${deb.phase === 'ended' ? 'done' : ''}">Your questions</li>
    </ol>
    ${deb.phase === 'ended' ? `<div class="db-keep in">For ${esc(fb.checkIn)}: <b>${esc(fb.text)}</b></div>` : ''}
  </section>`;
}
function debriefScreen() {
  const el = deb.start ? (Date.now() - deb.start) / 1000 : 0;
  return `<div class="screen db"><div class="db-wrap">
   <main class="db-main">
    <div class="db-head">${logo()}<b>MAYBE</b><span class="dim">/</span><span style="font-size:15px">${plot()}</span><span class="db-title">1:1 · Katrin / You</span><span class="mut hide-xs" style="font-size:13px">10:05–10:10</span>
     <span class="db-hgap"></span><span class="cl-rec db-rec" title="Transcribed for your review after the hour">${ic('rec', 12)} Transcribed</span><span class="mono db-time" id="dbtime">${dmm(el)}</span></div>
    <div class="db-stage ${deb.phase}">
     <div class="db-tile db-k ${deb.talking ? 'talk' : ''}" id="dbk">
      <div class="db-peep">${av('katrin', 0, 'width:100%;height:100%;border-radius:0')}</div>
      <span class="db-name">Katrin Vogel · Sales lead ${AI}</span>
      <span class="db-spk" id="dbspk">${wave(5, 16, 3, deb.talking ? '' : 'still')}</span>
      ${deb.phase === 'joining' ? `<div class="db-join">${ic('video', 18)} Joining the meeting…</div>` : ''}
      ${deb.phase === 'ended' ? `<div class="db-join">Katrin left the meeting</div>` : ''}
     </div>
     <div class="db-tile db-me ${deb.cam ? '' : 'off'}">
      ${deb.cam ? av('you', 0, 'width:100%;height:100%;border-radius:0') : `<div class="db-off">${av('you', 44)}<span>Camera off</span></div>`}
      <span class="db-name">You ${deb.mic ? '' : ic('micoff', 12)}</span>
     </div>
     <div class="db-caps" id="dbcap" aria-live="polite">${dbCapHTML()}</div>
    </div>
    <div id="dbans">${dbComposer()}</div>
    <div class="db-ctrls">
     <button class="db-ctl ${deb.mic ? '' : 'on'}" data-deb="mic" aria-pressed="${!deb.mic}" ${deb.phase === 'ended' ? 'disabled' : ''}><span>${ic(deb.mic ? 'mic' : 'micoff', 18)}</span>${deb.mic ? 'Mute' : 'Unmute'}</button>
     <button class="db-ctl ${deb.cam ? '' : 'on'}" data-deb="cam" aria-pressed="${!deb.cam}" ${deb.phase === 'ended' ? 'disabled' : ''}><span>${ic(deb.cam ? 'cam' : 'camoff', 18)}</span>Camera</button>
     <button class="db-ctl ${deb.cc ? '' : 'on'}" data-deb="cc" aria-pressed="${!deb.cc}" ${deb.phase === 'ended' ? 'disabled' : ''}><span>${ic('cc', 18)}</span>Captions</button>
     <button class="db-ctl end" data-deb="leave" ${deb.phase === 'ended' ? 'disabled' : ''}><span>${ic('end', 18)}</span>Leave</button>
    </div>
   </main>
   <aside class="db-aside">
    ${dbNotesDoc()}
    <section class="db-next"><div class="label" style="margin-bottom:8px">Next on your list</div><div class="row">${av('aylin', 36)}<div><div style="font-size:14px">Aylin Demir · COO ${AI}</div><div class="mut" style="font-size:12px">Brightside Events · 60 people · Cologne</div></div></div></section>
    <div class="db-foot">No scores during the hour. You get your full review, recordings and transcripts when it ends.</div>
   </aside></div></div>`;
}

/* ---------- partial paints (never wipe the answer box while typing) ---------- */
function dbPaintCap() { const c = $('#dbcap'); if (c) c.innerHTML = dbCapHTML(); }
function dbPaintTalk() { const k = $('#dbk'); if (k) k.classList.toggle('talk', deb.talking); const s = $('#dbspk'); if (s) s.innerHTML = wave(5, 16, 3, deb.talking ? '' : 'still'); }
function dbPaintAns() { const a = $('#dbans'); if (a) a.innerHTML = dbComposer(); const t = $('#dbt'); if (t && deb.waiting && !deb.waiting.touched) t.focus({ preventScroll: true }); }
function dbPaintDoc() { const d = $('.db-doc'); if (d) d.outerHTML = dbNotesDoc(); }
function debClock() { if (location.hash !== '#debrief' || deb.phase !== 'live') return; const t = $('#dbtime'); if (t) t.textContent = dmm((Date.now() - deb.start) / 1000); later(debClock, 1000); }

function dbSay(x, done) {
  deb.who = 'k'; deb.line = x; deb.talking = true; dbPaintCap(); dbPaintTalk();
  if (!deb.waiting) dbPaintAns();
  const ms = 700 + x.split(' ').length * 260 + 900;
  later(() => { deb.talking = false; dbPaintTalk(); if (!deb.waiting) dbPaintAns(); later(done, 500); }, ms);
}
function dbTypeNote(x) {
  let k = 0;
  const go = () => { if (location.hash !== '#debrief') return; deb.noteTyped = x.slice(0, ++k); const s = $('#dbfb'); if (s) s.textContent = deb.noteTyped; else dbPaintDoc(); if (k < x.length) later(go, 35 + Math.random() * 40); };
  go();
}
function dbStep() {
  if (location.hash !== '#debrief' || deb.phase !== 'live') return;
  const s = T.debrief[deb.step];
  if (!s) return;
  const next = () => { deb.step++; dbStep(); };
  if (s.k === 'say') {
    if (s.fb) {
      const fb = T.managerFeedback;
      deb.fbGiven = true; T.feedbackGiven = fb;
      track('manager.feedback', { id: fb.id, text: fb.text, evidence: fb.evidence, checkIn: fb.checkIn, lookFor: fb.lookFor, call: 1 });
      try { sessionStorage.setItem('maybe-trial-feedback', JSON.stringify(fb)); } catch { }
      later(() => dbTypeNote(fb.text), 1800);
    }
    return dbSay(s.x, next);
  }
  if (s.k === 'ask') return dbSay(s.x, () => { deb.waiting = { id: s.id, q: s.x, more: s.more, optional: s.optional, at: Date.now(), first: 0, method: 'typed', voice: false, draft: '' }; dbPaintAns(); });
  if (s.k === 'crm') {
    const c = T.call1, d = T.debriefCrm;
    const line = c ? d.logged.replace('{outcome}', `"${c.outcome}"`).replace('{next}', c.next && c.next !== 'None' ? `, next step ${c.next}${c.date ? ' ' + c.date : ''}${c.time ? ' at ' + c.time : ''}` : ', no next step') : d.notLogged;
    track('manager.crm_check', { logged: !!c });
    return dbSay(line, next);
  }
  if (s.k === 'reply') { const a = (deb.answers.q3 || {}).text || ''; const r = a.trim() ? T.debriefReplies.find(([re]) => re.test(a)) : [0, 'Okay.']; return dbSay(r ? r[1] : T.debriefReplies[T.debriefReplies.length - 1][1], next); }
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
  deb.who = 'me'; deb.line = text || '(nothing for now)'; dbPaintCap();
  deb.waiting = null; dbPaintAns();
  const tooShort = !w.optional && words < 6 && w.more && !deb.followed[w.id];
  later(() => {
    if (tooShort) { deb.followed[w.id] = 1; track('debrief.probe', { id: w.id }); dbSay(w.more, () => { deb.waiting = { id: w.id, q: w.more, at: Date.now(), first: 0, method: 'typed', draft: '' }; dbPaintAns(); }); }
    else { deb.step++; if (w.id === 'q1') dbPaintDoc(); dbStep(); }
  }, 1400);
}

SCREENS.debrief = {
  render: debriefScreen,
  enter() {
    if (deb.phase === 'ended') return;
    if (deb.phase === 'live') { debClock(); if (!deb.waiting) dbStep(); return; }
    deb.phase = 'joining'; render();
    track('debrief.join', { afterCall: !!T.call1 });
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
        dbRec.onresult = e => { const txt = Array.from(e.results).map(r => r[0].transcript).join(' '); const ta = $('#dbt'); if (ta) { ta.value = (base ? base + ' ' : '') + txt; w.draft = ta.value; } if (!w.first) w.first = Date.now(); w.voice = true; };
        dbRec.onend = () => { w.listening = false; dbRec = null; if (deb.waiting === w) { w.draft = ($('#dbt') || {}).value || w.draft; dbPaintAns(); } };
        try { dbRec.start(); w.listening = true; track('debrief.speak', { id: w.id }); } catch { w.listening = false; }
      }
      w.draft = ($('#dbt') || {}).value || w.draft; w.touched = true; dbPaintAns();
      return true;
    }
    // keep the draft through a re-render
    if (deb.waiting) deb.waiting.draft = ($('#dbt') || {}).value || deb.waiting.draft;
    render(); if (deb.waiting) { const ta = $('#dbt'); if (ta) ta.focus({ preventScroll: true }); }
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
