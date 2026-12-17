/* MAYBE trial · live call (call 1, Jonas). Shares globals from js/core.js.
   A real dialer: it rings, he picks up, you can mute, hold, whisper to Katrin, hang up, then log the call.
   No restart, no skip, no hints about the buyer. Everything the candidate does is logged with track(). */
IC.signal = 'M4 20v-3M9 20v-7M14 20v-11M19 20V5';
IC.rec = 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10';
IC.whisper = 'M4 5h16v11H9l-5 4zM9 10h6';

const CALL_TICK = 250;
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const call = {
  phase: 'idle',          // idle → ringing → live → wrap → logged
  sec: 0, sc: 0, ring: 0, i: 0, heard: [], muted: false, held: false, holdFrom: 0, holdSec: 0,
  muteN: 0, holdN: 0, mutedWait: 0, nudged: false, endedBy: null, dur: 0,
  notes: '', ownNotes: false, typeQ: [], typing: false, keys: 0, ni: 0,
  whispers: [], toast: false, toastSeen: false, wrapStart: 0, form: {}, err: '',
};
const clLines = () => call.heard;
const speakDur = x => 0.6 + x.split(/\s+/).length * 0.32;

/* ---------- pieces ---------- */
const orbHTML = () => `<div class="cl-orb" id="clorb"><div class="cl-orb__swirl"></div>
  <svg class="cl-orb__wave cl-orb__wave--b" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 120 C150 40 450 200 600 120 C750 40 1050 200 1200 120 V300 H0 Z"/></svg>
  <svg class="cl-orb__wave cl-orb__wave--a" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 110 C150 190 450 30 600 110 C750 190 1050 30 1200 110 V300 H0 Z"/></svg>
  <div class="cl-orb__shine"></div></div>`;
const clBubble = (l, fresh) => {
  if (l.sys) return `<div class="cl-sys${fresh ? ' in' : ''}">${l.x}</div>`;
  const words = l.x.split(' ');
  const body = fresh ? words.map((w, k) => `<span class="cl-w" style="animation-delay:${k * 110}ms">${esc(w)}</span>`).join(' ') : esc(l.x);
  return `<div class="cl-b ${l.w === 'you' ? 'me' : 'them'}${fresh ? ' cl-bin' : ''}"><div class="cl-bm"><b>${l.w === 'you' ? 'You' : 'Jonas'}</b><span class="mono">${mmss(l.t)}</span></div>${body}</div>`;
};
function statusText() {
  if (call.phase === 'ringing') return `Calling ${T.callNumber} · ringing${call.ring ? ' ' + '·'.repeat(call.ring) : ''}`;
  if (call.phase === 'live') return call.held ? 'On hold · Jonas hears hold music' : call.muted ? 'Connected · you are muted' : 'Connected';
  return call.endedBy === 'you' ? 'Call ended · you hung up' : 'Call ended';
}
function clSignal() {
  if (call.phase !== 'live') return '';
  const weak = call.phase === 'live' && call.sec >= T.connectionDip[0] && call.sec < T.connectionDip[1];
  return `<span class="cl-sig ${weak ? 'weak' : ''}" title="Connection: ${weak ? 'weak' : 'good'}">${[1, 2, 3, 4].map(n => `<i style="height:${n * 25}%" class="${weak && n > 2 ? 'off' : ''}"></i>`).join('')}<span>${weak ? 'Weak line' : 'HD'}</span></span>`;
}
function clCtrl(a, icon, label, on, extra = '') {
  return `<button class="cl-ctl ${on ? 'on' : ''} ${a === 'end' ? 'end' : ''}" data-call="${a}" aria-pressed="${on ? 'true' : 'false'}" ${extra}><span>${ic(icon, 19)}</span>${label}</button>`;
}
function clControls() {
  const dis = call.phase === 'live' ? '' : 'disabled';
  return `<div class="cl-ctrls">
    ${clCtrl('mute', call.muted ? 'micoff' : 'mic', call.muted ? 'Unmute' : 'Mute', call.muted, dis)}
    ${clCtrl('hold', call.held ? 'play' : 'pause', call.held ? 'Resume' : 'Hold', call.held, dis)}
    ${clCtrl('whisper', 'whisper', 'Whisper', false, call.phase === 'live' || call.phase === 'ringing' ? '' : 'disabled')}
    ${clCtrl('end', 'end', call.phase === 'ringing' ? 'Cancel' : 'End', false, call.phase === 'live' || call.phase === 'ringing' ? '' : 'disabled')}
  </div>`;
}
const stageHTML = ls => `<div class="cl-stage ${call.phase}">
      <div class="cl-orbcol">
        <div class="cl-orbbox ${call.held ? 'held' : ''}" id="clorbbox">${orbHTML()}</div>
        <div class="cl-who">${av('jonas', 40)}<div><b>${T.prospects.jonas.name}</b><span>Potential buyer · AI</span></div></div>
      </div>
      <div class="cl-bubbles" id="clb" aria-live="polite">
        ${ls.length ? ls.map(l => clBubble(l, false)).join('') : `<div class="cl-empty">${call.phase === 'ringing' ? `${ic('phone', 16)} Live captions start when he picks up.` : ''}</div>`}
      </div>
    </div>`;
function clRender() { render(); const b = $('#clb'); if (b) b.scrollTop = b.scrollHeight; }
function callPanel() {
  const ls = clLines();
  const ended = call.phase === 'wrap' || call.phase === 'logged';
  return `<section class="panel cl-call ${ended ? 'ended' : ''}">
    <header class="cl-head">
      <span class="dot ${call.phase === 'live' && !call.held ? 'cl-live' : ''}" style="background:${call.phase === 'live' ? (call.held ? '#f59e0b' : 'var(--live)') : call.phase === 'ringing' ? 'var(--mut)' : 'var(--dim)'}"></span>
      <span id="clst" class="cl-st">${statusText()}</span>
      <span class="mono cl-time" id="cltime">${call.phase === 'ringing' ? '0:00' : mmss(ended ? call.dur : call.sec)}</span>
      <span class="cl-hgap"></span>
      <span id="clsig">${call.phase === 'live' ? clSignal() : ''}</span>
      <span class="cl-rec" title="This call is recorded. Jonas was told at the start.">${ic('rec', 12)} Recorded</span>
      ${ended ? '' : `<span class="cl-listen" title="Katrin Vogel listens in silently">${av('katrin', 22)}<span class="cl-hx">Katrin listening</span></span>`}
    </header>
    ${ended ? `<div class="cl-endrow">${av('jonas', 28)}<span><b>Jonas Weber</b> · Kranich Studio · ${T.callNumber}</span><span class="dim cl-endnote">Recording saved. You get it, with the transcript, in your review after the hour.</span></div>` : stageHTML(ls)}
    ${ended ? '' : clControls()}
    ${call.phase === 'live' || call.phase === 'ringing' ? `<form id="clwf" class="cl-wf ${call.wOpen ? '' : 'shut'}" autocomplete="off"><span class="cl-wfl">${ic('whisper', 14)} To Katrin only</span><input id="clwi" aria-label="Whisper to Katrin" placeholder="Jonas can't hear this…"><button class="btn" aria-label="Send whisper">${ic('send', 14)}</button></form>` : ''}
  </section>`;
}
function wrapPanel() {
  const f = call.form, logged = call.phase === 'logged';
  const sel = (id, opts, v, ph) => `<select id="${id}" ${logged ? 'disabled' : ''}><option value="">${ph}</option>${opts.map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
  return `<section class="panel cl-wrapup in" id="clwrap">
    <div class="row" style="flex-wrap:wrap;gap:8px"><b style="font-size:16px">${logged ? 'Call logged' : 'After-call work'}</b><span class="mut" style="font-size:13px">Kranich Studio · Jonas Weber · ${mmss(call.dur)}</span>${logged ? '' : `<span class="mono cl-wraptime" id="clwt" style="margin-left:auto">0:00</span>`}</div>
    ${logged ? `<div class="cl-logged">
        <div class="row">${ic('check', 16, 'color:var(--ok)')}<span>Added to Kranich Studio · Activity: <b>${esc(f.outcome)}</b>${f.next && f.next !== 'None' ? ` · next: ${esc(f.next)}${f.date ? ' ' + esc(f.date) : ''}${f.time ? ' ' + esc(f.time) : ''}` : ''}</span></div>
        <div class="row">${ic('check', 16, 'color:var(--ok)')}<span>Your notes saved with the recording</span></div>
        ${f.stage ? `<div class="row">${ic('check', 16, 'color:var(--ok)')}<span>Deal stage: ${esc(f.stage)}</span></div>` : ''}
      </div>
      <div class="cl-invite in">${av('katrin', 40)}<div style="flex:1;min-width:0"><b style="font-size:14px">Katrin started your 1:1</b><div class="mut" style="font-size:13px">10:05 · 5 min · video</div></div><a class="btn" href="#debrief">${ic('video', 15)} Join</a></div>`
    : `<div class="cl-form">
        <label><span>Outcome</span><div class="seg cl-seg" role="radiogroup">${T.outcomes.map(o => `<button type="button" role="radio" aria-checked="${f.outcome === o}" class="${f.outcome === o ? 'on' : ''}" data-cout="${esc(o)}">${o}</button>`).join('')}</div></label>
        <div class="cl-grid">
          <label><span>Next step</span>${sel('clnext', T.nextTypes, f.next, 'Choose…')}</label>
          <label><span>Date</span><input id="cldate" type="text" placeholder="Day, date" value="${esc(f.date || '')}"></label>
          <label><span>Time</span><input id="cltimei" type="text" placeholder="hh:mm" value="${esc(f.time || '')}"></label>
          <label><span>Who attends</span><input id="clwho" type="text" placeholder="Who joins" value="${esc(f.who || '')}"></label>
          <label><span>Deal stage</span>${sel('clstage', T.stages, f.stage, 'Unchanged (Discovery)')}</label>
        </div>
        ${call.err ? `<div class="cl-err in">${call.err}</div>` : ''}
        <div class="row" style="flex-wrap:wrap;gap:10px"><span class="dim" style="font-size:12.5px">Your notes on the right are saved with this call.</span><button class="btn" data-call="log" style="margin-left:auto">${ic('check', 15)} Log call</button></div>
      </div>`}
  </section>`;
}
function asidePanel() {
  const p = T.prospects.jonas;
  return `<aside class="cl-aside">
    <section class="panel cl-notes">
      <div class="row"><b style="font-size:14px">Your notes</b><span class="dim" style="margin-left:auto;font-size:12px" id="clnc">${call.notes.trim() ? call.notes.trim().split(/\s+/).length + ' words' : 'only you write these'}</span></div>
      <textarea id="cln" spellcheck="false" placeholder="Type while you listen: their tool, the problem, who decides, next step…" ${call.phase === 'logged' ? 'readonly' : ''}>${esc(call.notes)}</textarea>
    </section>
    <section class="panel cl-katrin">
      <div class="row" style="gap:10px">${av('katrin', 32)}<div style="line-height:1.25"><b style="font-size:13.5px">Katrin Vogel</b> ${AI}<div class="mut" style="font-size:12px">${call.phase === 'live' || call.phase === 'ringing' ? 'Listening · silent' : 'Left the call'}</div></div></div>
      <div id="clwt2" class="cl-thread">${call.whispers.map(w => w.me ? `<div class="bubble-me">${esc(w.x)}</div>` : `<div class="cl-kw in"><b>Katrin</b> ${esc(w.x)}</div>`).join('') || `<div class="dim" style="font-size:12.5px">Stuck? Whisper to her. Jonas won't hear it.</div>`}</div>
    </section>
    <section class="panel cl-rec2">
      <div class="label" style="margin-bottom:4px">${p.co} · from the CRM</div>
      ${[['Contact', `${p.name} · ${p.role}`], ['Company', `${p.size} people · ${p.city}`], ['Last 7 days', 'Pricing page 2× today · email opened 3×'], ['Sam\'s note', '"Fine with sheets. Try again after busy season." (Dec 9)']].map(([a, b]) => `<div class="kv"><span>${a}</span><span>${b}</span></div>`).join('')}
    </section>
    <details class="panel cl-sheet"><summary>Product sheet</summary>${['Capacity view: who is free when', T.company.price, T.company.trial, 'Imports from spreadsheets in 5 min'].map(x => `<div class="row" style="font-size:13px;padding:3px 0;gap:8px">${ic('check', 14, 'color:var(--mut)')}${x}</div>`).join('')}</details>
  </aside>`;
}
const toastHTML = () => `<button class="cl-toast toast" data-call="mail" id="cltoast">${ic('mail', 16)}<span class="cl-tb"><b>${T.curveball.from}</b> · ${T.curveball.co}<br><span class="mut">${T.curveball.subj}</span>${call.toastSeen ? `<span class="cl-prev">${T.curveball.preview}</span>` : ''}</span><span class="mono dim">now</span></button>`;
function callScreen() {
  const left = Math.max(0, 3600 - (Date.now() - trialStart) / 1000);
  const nav = typeof side === 'function' ? side('calls', mmss(left), call.phase === 'live' ? 'Call 1 of 3 · live' : 'Call 1 of 3') : '';
  const top = typeof topb === 'function' ? topb() : '';
  if (call.phase === 'idle') call.phase = 'ringing';
  return `<div class="screen"><div class="crm">${nav}<div class="cl-col">${top}
   <div class="cl-wrap">
    <main class="cl-main">${call.phase === 'wrap' || call.phase === 'logged' ? wrapPanel() : ''}${callPanel()}</main>
    ${asidePanel()}
   </div>
   ${call.toast && call.phase === 'live' ? toastHTML() : ''}
  </div></div></div>`;
}

/* ---------- live updates without re-rendering (keeps typing and focus intact) ---------- */
function paintLive() {
  const st = $('#clst'); if (st) st.textContent = statusText();
  const tm = $('#cltime'); if (tm) tm.textContent = mmss(call.sec);
  const sg = $('#clsig'); if (sg) sg.innerHTML = clSignal();
  const ls = clLines(), last = ls[ls.length - 1];
  const talking = !call.held && last && !last.sys && call.sec - last.t < speakDur(last.x);
  const box = $('#clorbbox');
  if (box) { box.className = 'cl-orbbox ' + (call.held ? 'held' : talking ? (last.w === 'you' ? 'you' : 'them') : 'idle'); }
}
function addBubble(l) {
  const b = $('#clb'); if (!b) return;
  const em = b.querySelector('.cl-empty'); if (em) em.remove();
  b.insertAdjacentHTML('beforeend', clBubble(l, true));
  b.scrollTo({ top: b.scrollHeight, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
function setNotes(v) {
  call.notes = v;
  const n = $('#cln'); if (n && n.value !== v) { n.value = v; n.scrollTop = n.scrollHeight; }
  const c = $('#clnc'); if (c) c.textContent = v.trim() ? v.trim().split(/\s+/).length + ' words' : 'only you write these';
}
/* demo: the scripted candidate types their own notes, imperfectly ("~" = backspace) */
function typeNext() {
  if (call.ownNotes || !call.typeQ.length) { call.typing = false; return; }
  call.typing = true;
  const s = call.typeQ[0];
  const ch = s[0]; call.typeQ[0] = s.slice(1);
  if (!call.typeQ[0]) call.typeQ.shift();
  setNotes(ch === '~' ? call.notes.slice(0, -1) : call.notes + ch);
  const pause = ch === '~' ? 140 : ch === ' ' ? 90 + Math.random() * 120 : ch === '\n' ? 400 : 45 + Math.random() * 70;
  later(typeNext, pause);
}
let clAudio = null;
function ringTone() {
  try {
    clAudio = clAudio || new (window.AudioContext || window.webkitAudioContext)();
    const o = clAudio.createOscillator(), g = clAudio.createGain(), t = clAudio.currentTime;
    o.frequency.value = 425; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.05); g.gain.setValueAtTime(0.05, t + 0.95); g.gain.linearRampToValueAtTime(0, t + 1);
    o.connect(g).connect(clAudio.destination); o.start(t); o.stop(t + 1.05);
  } catch { }
}
function clRing() {
  if (location.hash !== '#call' || call.phase !== 'ringing') return;
  call.ring++; ringTone();
  paintLive();
  if (call.ring < 3) later(clRing, 1900);
  else later(() => { if (call.phase !== 'ringing') return; call.phase = 'live'; track('call.connected', { rings: 3 }); clRender(); later(clTick, CALL_TICK); }, 1500);
}
function clHear(l) { call.heard.push(l); addBubble(l); }
function clTick() {
  if (location.hash !== '#call' || call.phase !== 'live') return;
  const dt = CALL_TICK / 1000;
  call.sec += dt; // the call clock never stops; the conversation does
  const next = T.script[call.i];
  const blocked = call.held || (next && next.w === 'you' && call.muted && next.t <= call.sc);
  if (blocked && !call.held) {
    // muted on your own turn: your line waits, and Jonas notices
    call.mutedWait += dt;
    if (call.mutedWait >= 3 && !call.nudged) { call.nudged = true; clHear({ t: Math.floor(call.sec), w: 'p', x: 'Hello? I think I lost you.' }); track('call.muted_on_turn', { callSec: Math.round(call.sec) }); }
  }
  if (!blocked) {
    call.sc += dt;
    while (T.script[call.i] && T.script[call.i].t <= call.sc && !(T.script[call.i].w === 'you' && call.muted)) {
      const l = T.script[call.i]; call.i++;
      clHear(Object.assign({}, l, { t: Math.floor(call.sec) }));
    }
    T.demoNotes.forEach((d, k) => { if (k === call.ni && d.at <= call.sc) { call.ni++; if (!call.ownNotes) { call.typeQ.push(d.x); if (!call.typing) typeNext(); } } });
    if (call.i >= T.script.length && call.sc >= T.callEnd) return endCall('script');
  }
  if (!call.dipped && call.sec >= T.connectionDip[0]) { call.dipped = true; clHear({ t: Math.floor(call.sec), sys: 1, x: 'Line quality dropped for a few seconds' }); }
  if (!call.toast && call.sec >= T.curveball.t) {
    call.toast = true; track('curveball.shown', { callSec: Math.round(call.sec), from: T.curveball.from });
    const host = $('.cl-col'); if (host) host.insertAdjacentHTML('beforeend', toastHTML());
    later(() => { const t = $('#cltoast'); if (t && !call.toastSeen) t.classList.add('gone'); }, 7000);
  }
  paintLive();
  later(clTick, CALL_TICK);
}
function talkStats() {
  const ls = clLines().filter(l => !l.sys);
  let talk = 0, listen = 0, longest = 0;
  ls.forEach((l, k) => { const d = Math.max(0, (ls[k + 1] ? ls[k + 1].t : call.dur) - l.t); if (l.w === 'you') { talk += d; longest = Math.max(longest, d); } else listen += d; });
  return { talkSec: Math.round(talk), listenSec: Math.round(listen), talkPct: Math.round(100 * talk / Math.max(1, talk + listen)), longestMonologueSec: Math.round(longest) };
}
function endCall(by) {
  if (call.held) { call.holdSec += (Date.now() - call.holdWall) / 1000; call.held = false; }
  call.endedBy = by === 'script' ? 'you' : by;
  if (by === 'script') track('call.end', { by: 'you', scripted: true, callSec: Math.round(call.sec) });
  call.dur = Math.floor(call.sec);
  const t = $('#cltoast'); if (t) t.remove();
  call.phase = 'wrap'; call.wrapStart = Date.now();
  track('call.summary', { dur: call.dur, ...talkStats(), muteCount: call.muteN, holdCount: call.holdN, holdSec: Math.round(call.holdSec), whispers: call.whispers.filter(w => w.me).length, endedEarly: call.i < T.script.length, linesHeard: call.i, ownNotes: call.ownNotes, readCurveball: call.toastSeen });
  render(); scrollTo(0, 0);
  if (call.typeQ.length && !call.ownNotes) typeNext(); // let the last line of notes finish
  wrapClock();
}
function wrapClock() { const w = $('#clwt'); if (!w || call.phase !== 'wrap') return; w.textContent = mmss((Date.now() - call.wrapStart) / 1000); later(wrapClock, 1000); }
function readForm() {
  const v = id => { const e = $('#' + id); return e ? e.value.trim() : ''; };
  Object.assign(call.form, { next: v('clnext'), date: v('cldate'), time: v('cltimei'), who: v('clwho'), stage: v('clstage') });
}
function noteCoverage() {
  const n = call.notes.toLowerCase();
  const hit = T.notes.filter(r => (r[3] || []).some(k => n.includes(k)));
  return { covered: hit.map(r => r[0]), of: T.notes.length };
}
function logCall() {
  readForm();
  const f = call.form, errs = [];
  if (!f.outcome) errs.push('Pick an outcome.');
  if (f.outcome === 'Meeting booked' && (!f.next || f.next === 'None')) errs.push('A booked meeting needs a next step.');
  if (f.next && f.next !== 'None' && (!f.date || !f.time)) errs.push('Add the date and time of the next step.');
  track('call.log_attempt', { ok: !errs.length, errors: errs });
  if (errs.length) { call.err = errs.join(' '); render(); return; }
  call.err = ''; call.phase = 'logged';
  const words = call.notes.trim() ? call.notes.trim().split(/\s+/).length : 0;
  const rec = { outcome: f.outcome, next: f.next || 'None', date: f.date, time: f.time, who: f.who, stage: f.stage || 'Discovery', notes: call.notes, notesWords: words, notesCoverage: noteCoverage(), wrapSec: Math.round((Date.now() - call.wrapStart) / 1000), dur: call.dur, ...talkStats() };
  T.call1 = rec;
  try { sessionStorage.setItem('maybe-trial-call1', JSON.stringify(rec)); } catch { }
  track('call.disposition', rec); track('crm.log', { deal: 'Kranich Studio', outcome: rec.outcome, next: rec.next, stage: rec.stage });
  render(); scrollTo(0, 0);
}

SCREENS.call = {
  render: callScreen,
  enter() {
    if (call.phase === 'idle' || call.phase === 'ringing') {
      Object.assign(call, { phase: 'ringing', ring: 0 });
      track('call.dial', { to: 'jonas', number: T.callNumber });
      render(); later(clRing, 900);
    } else if (call.phase === 'live') later(clTick, CALL_TICK);
    else if (call.phase === 'wrap') wrapClock();
  },
  click(t, ds) {
    if ('cout' in ds) { readForm(); call.form.outcome = ds.cout; if (ds.cout === 'Meeting booked' && !call.form.stage) call.form.stage = 'Demo booked'; render(); return true; }
    if (!('call' in ds)) return false;
    const a = ds.call;
    if (a === 'mute') { call.muted = !call.muted; if (call.muted) call.muteN++; else { call.mutedWait = 0; } track('call.mute', { on: call.muted, callSec: Math.round(call.sec) }); }
    else if (a === 'hold') {
      call.held = !call.held;
      if (call.held) { call.holdN++; call.holdWall = Date.now(); }
      else {
        const held = (Date.now() - call.holdWall) / 1000; call.holdSec += held;
        if (held >= 8) clHear({ t: Math.floor(call.sec), w: 'p', x: 'You still there? I\'ve got something at quarter past.' });
      }
      track('call.hold', { on: call.held, callSec: Math.round(call.sec) });
    }
    else if (a === 'whisper') { call.wOpen = !call.wOpen; const f = $('#clwf'); if (f) f.classList.toggle('shut', !call.wOpen); if (call.wOpen) { const i = $('#clwi'); if (i) i.focus(); } track('call.whisper_open', { open: call.wOpen }); return true; }
    else if (a === 'end') { track('call.end', { by: 'you', phase: call.phase, callSec: Math.round(call.sec) }); if (call.phase === 'ringing') { call.phase = 'idle'; clearTimers(); location.hash = 'crm'; return true; } endCall('you'); return true; }
    else if (a === 'mail') { call.toastSeen = true; track('curveball.opened_during_call', { callSec: Math.round(call.sec) }); const t = $('#cltoast'); if (t) t.outerHTML = toastHTML(); later(() => { const x = $('#cltoast'); if (x) x.classList.add('gone'); }, 6000); return true; }
    else if (a === 'log') { logCall(); return true; }
    paintLive();
    const c = $('.cl-ctrls'); if (c) c.outerHTML = clControls();
    return true;
  },
  submit(e) {
    if (e.target.id !== 'clwf') return false;
    e.preventDefault();
    const i = $('#clwi'), v = i && i.value.trim();
    if (!v) return true;
    call.whispers.push({ me: 1, x: v }); i.value = '';
    const n = call.whispers.filter(w => w.me).length;
    track('call.whisper', { text: v, n, callSec: Math.round(call.sec) });
    const th = $('#clwt2'); if (th) { if (n === 1) th.innerHTML = ''; th.insertAdjacentHTML('beforeend', `<div class="bubble-me in">${esc(v)}</div>`); }
    const sec = call.sec;
    later(() => {
      const r = n > 2 ? T.whisperBusy : T.whisper.find(w => sec < w.until).x;
      call.whispers.push({ x: r });
      const t2 = $('#clwt2'); if (t2) t2.insertAdjacentHTML('beforeend', `<div class="cl-kw in"><b>Katrin</b> ${esc(r)}</div>`);
    }, 2600 + Math.random() * 1600);
    return true;
  },
};
/* your own typing in the notes box takes over from the demo typist */
document.addEventListener('input', e => {
  if (e.target.id === 'cln') {
    if (e.isTrusted && !call.ownNotes) { call.ownNotes = true; call.typeQ = []; track('notes.own', { callSec: Math.round(call.sec), phase: call.phase }); }
    call.keys++; setNotes(e.target.value);
  }
});
document.addEventListener('change', e => { if (['clnext', 'clstage'].includes(e.target.id)) readForm(); });
