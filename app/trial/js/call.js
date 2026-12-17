/* MAYBE trial · live calls (#call, #call-jonas, #call-aylin, #call-tom). Shares globals from js/core.js.
   A real dialer: it rings, the buyer picks up, you can mute, hold, whisper to Katrin, hang up, then log the call.
   With voice (assets/voice/buyer-call.js + /api/realtime-session) the student talks to the AI buyer through the microphone.
   Without a key, a microphone or the network, the same screen plays the scripted call from data/call.js, and says so.
   No restart, no skip, no hints about the buyer. Everything the candidate does is logged with track().
   Every call ends in one call:ended on document once it is logged (see app/trial/VOICE.md for the contract). */
IC.signal = 'M4 20v-3M9 20v-7M14 20v-11M19 20V5';
IC.rec = 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10';
IC.whisper = 'M4 5h16v11H9l-5 4zM9 10h6';

/* The voice engine lives with the other voice code; it is loaded here so index.html stays as it is. */
/* A reload straight onto #call dials before it has arrived, so dialing waits for it (clVoiceReady), up to 5 s. */
/* Two engines: buyer-call.js (OpenAI Realtime) and buyer-live.js (GPT-Live), which picks one with ?engine=live|realtime. */
const clVoiceReady = new Promise(ok => {
  if (window.MAYBE_VOICE && window.MAYBE_VOICE_LIVE) { ok(); return; }
  const load = (src, next) => {
    const s = document.createElement('script');
    s.src = src; // absolute: the trial may be served as /app/trial or /app/trial/
    s.dataset.voice = '';
    s.onload = s.onerror = () => next();
    document.head.appendChild(s);
  };
  setTimeout(ok, 6000); // two small files, one after the other
  load('/assets/voice/buyer-call.js?v=1217d', () => load('/assets/voice/buyer-live.js?v=1217d', ok));
});

const CALL_TICK = 250;
const CL_DROP_SECS = 12; // a dropped line that does not come back: the call goes on with the script
const clNoServer = { voice: null, katrin: false }; // what this server can't do (no key, no api/), learnt once per visit
const CL_PIDS = () => T.callOrder || ['jonas', 'aylin', 'tom'];
const clVoiceWanted = () => { try { return new URLSearchParams(location.search).get('voice') !== 'off'; } catch { return true; } };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* What the call screen's CRM card shows for each account: only what a real CRM would know. */
const CL_CRM = {
  jonas: [['Last 7 days', 'Pricing page 2× today · email opened 3×'], ['Sam\'s note', '"Fine with sheets. Try again after busy season." (Dec 9)']],
  aylin: [['Last reply', '"Call me in December, not before." (yesterday)'], ['Sam\'s note', '"Send me something short." Hung up after 40 s. (Nov 12)']],
  tom: [['Last 7 days', 'Follow-up email opened 2×'], ['Email today', '"What would Plotline cost for the 9 of us?"']],
};

/* ---------- one state per prospect; `call` is the one on screen ---------- */
const clCalls = {};
function clFresh(pid) {
  return {
    pid, phase: 'idle',      // idle → ringing → live → wrap → logged
    mode: 'pending',         // pending (voice connecting) | live | scripted
    fallback: null, session: null, orb: 'idle', notice: null, pickedAt: 0, startedAtIso: null,
    sec: 0, sc: 0, ring: 0, i: 0, heard: [], muted: false, held: false, holdWall: 0, holdSec: 0,
    muteN: 0, holdN: 0, mutedWait: 0, nudged: false, endedBy: null, dur: 0, durationMs: 0, dipped: false,
    notes: '', ownNotes: false, typeQ: [], typing: false, keys: 0, ni: 0,
    whispers: [], whisperLog: [], wOpen: false, toast: false, toastSeen: false, wrapStart: 0, form: {}, err: '',
    finalTurns: null, turnsWait: null, reported: false, blockedFor: null, buyerVersion: null, cues: null, recorder: null, recDone: null,
  };
}
function clRecKey(pid) { return pid === 'jonas' ? 'maybe-trial-call1' : `maybe-trial-call-${pid}`; }
function clRec(pid) {
  if (pid === 'jonas' && T.call1) return T.call1;
  if (T.callRecs && T.callRecs[pid]) return T.callRecs[pid];
  try { return JSON.parse(sessionStorage.getItem(clRecKey(pid)) || 'null'); } catch { return null; }
}
function clState(pid) {
  if (!clCalls[pid]) {
    const s = clFresh(pid), r = clRec(pid);
    if (r) Object.assign(s, { phase: 'logged', mode: r.mode || 'scripted', dur: r.dur || 0, notes: r.notes || '', form: { outcome: r.outcome, next: r.next, date: r.date, time: r.time, who: r.who, stage: r.stage }, reported: true });
    clCalls[pid] = s;
  }
  return clCalls[pid];
}
let call = clState('jonas');
const clNext = () => CL_PIDS().find(p => clState(p).phase !== 'logged') || null;
/* Which call the screen shows: an open call always wins (you can't dial twice), then a call not logged yet. */
function clPick(arg) {
  const all = CL_PIDS().map(clState);
  const open = all.find(s => s.phase === 'ringing' || s.phase === 'live') || all.find(s => s.phase === 'wrap');
  const want = T.calls[arg] ? arg : null;
  if (open) { open.blockedFor = want && want !== open.pid ? want : null; call = open; return call; }
  call = clState(want || clNext() || CL_PIDS()[CL_PIDS().length - 1]);
  call.blockedFor = null;
  return call;
}
/* read by js/crm.js */
window.TRIAL_CALLS = {
  order: CL_PIDS, rec: clRec, next: clNext,
  phase: pid => (clRec(pid) ? 'logged' : clState(pid).phase),
  dur: pid => { const r = clRec(pid); return r ? r.dur : clState(pid).dur; },
  busy: () => CL_PIDS().some(p => ['ringing', 'live', 'wrap'].includes(clState(p).phase)),
};

const CD = () => T.calls[call.pid];
const PR = () => T.prospects[call.pid];
const first = () => PR().name.split(' ')[0];
const clLines = () => call.heard;
const speakDur = x => 0.6 + x.split(/\s+/).length * 0.32;
const isLive = () => call.mode === 'live';

/* ---------- pieces ---------- */
const orbHTML = () => `<div class="cl-orb" id="clorb"><div class="cl-orb__swirl"></div>
  <svg class="cl-orb__wave cl-orb__wave--b" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 120 C150 40 450 200 600 120 C750 40 1050 200 1200 120 V300 H0 Z"/></svg>
  <svg class="cl-orb__wave cl-orb__wave--a" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 110 C150 190 450 30 600 110 C750 190 1050 30 1200 110 V300 H0 Z"/></svg>
  <div class="cl-orb__shine"></div></div>`;
const clBubble = (l, fresh) => {
  if (l.sys) return `<div class="cl-sys${fresh ? ' in' : ''}">${esc(l.x)}</div>`;
  const words = l.x.split(' ');
  const body = fresh && !l.id ? words.map((w, k) => `<span class="cl-w" style="animation-delay:${k * 110}ms">${esc(w)}</span>`).join(' ') : esc(l.x);
  return `<div class="cl-b ${l.w === 'you' ? 'me' : 'them'}${fresh ? ' cl-bin' : ''}"${l.id ? ` data-tid="${esc(l.id)}"` : ''}><div class="cl-bm"><b>${l.w === 'you' ? 'You' : esc(first())}</b><span class="mono">${mmss(l.t)}</span></div><span class="cl-bt">${body}</span></div>`;
};
function statusText() {
  if (call.phase === 'ringing') return `Calling ${CD().number} · ringing${call.ring ? ' ' + '·'.repeat(Math.min(call.ring, 6)) : ''}`;
  if (call.phase === 'live') {
    if (call.linePhase === 'failed') return 'Line dropped';
    if (call.linePhase === 'reconnecting' || call.linePhase === 'connecting') return 'Reconnecting…';
    return call.held ? `On hold · ${first()} hears hold music` : call.muted ? 'Connected · you are muted' : 'Connected';
  }
  return { candidate: 'Call ended · you hung up', prospect: `Call ended · ${first()} hung up`, timeout: 'Call ended · time', error: 'Call ended · line dropped' }[call.endedBy] || 'Call ended';
}
const lineDown = () => isLive() && call.linePhase && call.linePhase !== 'live';
const dotLive = () => call.phase === 'live' && !call.held && !lineDown();
const dotColor = () => call.phase === 'live' ? (call.held || lineDown() ? '#f59e0b' : 'var(--live)') : call.phase === 'ringing' ? 'var(--mut)' : 'var(--dim)';
function clSignal() {
  if (call.phase !== 'live') return '';
  const dip = CD().dip || [0, 0];
  const weak = !isLive() ? call.sec >= dip[0] && call.sec < dip[1] : call.linePhase && call.linePhase !== 'live';
  return `<span class="cl-sig ${weak ? 'weak' : ''}" title="Connection: ${weak ? 'weak' : 'good'}">${[1, 2, 3, 4].map(n => `<i style="height:${n * 25}%" class="${weak && n > 2 ? 'off' : ''}"></i>`).join('')}<span>${weak ? 'Weak line' : 'HD'}</span></span>`;
}
function clCtrl(a, icon, label, on, extra = '') {
  return `<button class="cl-ctl ${on ? 'on' : ''} ${a === 'end' ? 'end' : ''}" data-call="${a}" aria-pressed="${on ? 'true' : 'false'}" ${extra}><span>${ic(icon, 19)}</span>${label}</button>`;
}
function clControls() {
  const dis = call.phase === 'live' ? '' : 'disabled';
  return `<div id="clctrls"><div class="cl-ctrls">
    ${clCtrl('mute', call.muted ? 'micoff' : 'mic', call.muted ? 'Unmute' : 'Mute', call.muted, dis)}
    ${clCtrl('hold', call.held ? 'play' : 'pause', call.held ? 'Resume' : 'Hold', call.held, dis)}
    ${clCtrl('whisper', 'whisper', 'Whisper', false, call.phase === 'live' || call.phase === 'ringing' ? '' : 'disabled')}
    ${isLive() && call.phase === 'live' ? clCtrl('ptt', 'hand', call.ptt ? 'Auto mic' : 'Push to talk', !!call.ptt, 'title="For a noisy room: the buyer only hears you while you hold the Talk button"') : ''}
    ${clCtrl('end', 'end', call.phase === 'ringing' ? 'Cancel' : 'End', false, call.phase === 'live' || call.phase === 'ringing' ? '' : 'disabled')}
  </div>${isLive() && call.phase === 'live' && call.ptt ? `<div class="cl-pttrow"><button class="cl-ptthold" data-ptthold aria-label="Hold to talk">${ic('mic', 22)}<span>Hold to talk</span></button></div>` : ''}</div>`;
}
const noteHTML = () => {
  const n = call.notice;
  const demo = n && n.kind === 'failed' && call.mode === 'live' ? `<button class="btn ghost" data-call="todemo">Demo call now</button><span class="cl-notesub">The demo call starts by itself in ${CL_DROP_SECS} s if the line does not come back.</span>` : '';
  return `<div class="cl-note ${n ? '' : 'hide'}" id="clnote" role="status">${n ? `<span>${esc(n.text)}</span>${n.action ? `<button class="btn" data-call="notice">${esc(n.action)}</button>` : ''}${demo}` : ''}</div>`;
};
const stageHTML = ls => `<div class="cl-stage ${call.phase}">
      <div class="cl-orbcol">
        <div class="cl-orbbox ${call.held ? 'held' : ''}" id="clorbbox">${orbHTML()}</div>
        <div class="cl-who">${av(call.pid, 40)}<div><b>${PR().name}</b><span>Potential buyer · AI</span></div></div>
        ${noteHTML()}
      </div>
      <div class="cl-bubbles" id="clb" aria-live="polite">
        ${ls.length ? ls.map(l => clBubble(l, false)).join('') : `<div class="cl-empty">${call.phase === 'ringing' ? `${ic('phone', 16)} Live captions start when ${esc(first())} picks up.` : ''}</div>`}
      </div>
    </div>`;
function clOnScreen() { return location.hash === '#call' || location.hash.startsWith('#call-'); }
function clRender() { if (!clOnScreen()) return; render(); const b = $('#clb'); if (b) b.scrollTop = b.scrollHeight; }
function callPanel() {
  const ls = clLines();
  const ended = call.phase === 'wrap' || call.phase === 'logged';
  return `<section class="panel cl-call ${ended ? 'ended' : ''}">
    <header class="cl-head">
      <span class="dot ${dotLive() ? 'cl-live' : ''}" id="cldot" style="background:${dotColor()}"></span>
      <span id="clst" class="cl-st">${statusText()}</span>
      <span class="mono cl-time" id="cltime">${call.phase === 'ringing' ? '0:00' : mmss(ended ? call.dur : call.sec)}</span>
      <span class="cl-hgap"></span>
      <span id="clsig">${call.phase === 'live' ? clSignal() : ''}</span>
      <span class="cl-rec" title="This call is recorded. ${esc(first())} was told at the start.">${ic('rec', 12)} Recorded</span>
      ${ended ? '' : `<span class="cl-listen" title="Katrin Vogel listens in silently">${av('katrin', 22)}<span class="cl-hx">Katrin listening</span></span>`}
    </header>
    ${ended ? `<div class="cl-endrow">${av(call.pid, 28)}<span><b>${PR().name}</b> · ${PR().co} · ${CD().number}</span><span class="dim cl-endnote">Recording saved. You get it, with the transcript, in your review after the hour.</span></div>` : stageHTML(ls)}
    ${ended ? '' : clControls()}
    ${call.phase === 'live' || call.phase === 'ringing' ? `<form id="clwf" class="cl-wf ${call.wOpen ? '' : 'shut'}" autocomplete="off"><span class="cl-wfl">${ic('whisper', 14)} To Katrin only</span><input id="clwi" aria-label="Whisper to Katrin" maxlength="400" placeholder="${esc(first())} can't hear this…"><button class="btn" aria-label="Send whisper">${ic('send', 14)}</button></form>` : ''}
  </section>`;
}
function nextUp() {
  if (call.pid === 'jonas') return `<div class="cl-invite in">${av('katrin', 40)}<div style="flex:1;min-width:0"><b style="font-size:14px">Katrin started your 1:1</b><div class="mut" style="font-size:13px">10:05 · 5 min · video</div></div><a class="btn" href="#debrief">${ic('video', 15)} Join</a></div>`;
  const n = clNext();
  if (!n) return `<div class="cl-invite in">${ic('check', 18, 'color:var(--ok)')}<div style="flex:1;min-width:0"><b style="font-size:14px">All three calls are logged</b><div class="mut" style="font-size:13px">Your review comes after the hour.</div></div><a class="btn ghost" href="#crm">Back to the CRM</a></div>`;
  const p = T.prospects[n];
  return `<div class="cl-invite in">${av(n, 40)}<div style="flex:1;min-width:0"><b style="font-size:14px">Next in your queue: ${p.name}</b><div class="mut" style="font-size:13px">${p.co} · ${T.calls[n].number}</div></div><a class="btn ghost" href="#crm">Back to the CRM</a></div>`;
}
function wrapPanel() {
  const f = call.form, logged = call.phase === 'logged';
  const stage0 = (T.workspace.deals[CD().deal] || {}).stage || 'Discovery';
  const sel = (id, opts, v, ph) => `<select id="${id}" ${logged ? 'disabled' : ''}><option value="">${ph}</option>${opts.map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
  const blocked = call.blockedFor && T.prospects[call.blockedFor] ? `<div class="cl-err in">Log this call before you dial ${T.prospects[call.blockedFor].name.split(' ')[0]}.</div>` : '';
  return `<section class="panel cl-wrapup in" id="clwrap">
    ${blocked}
    <div class="row" style="flex-wrap:wrap;gap:8px"><b style="font-size:16px">${logged ? 'Call logged' : 'After-call work'}</b><span class="mut" style="font-size:13px">${PR().co} · ${PR().name} · ${mmss(call.dur)}</span>${logged ? '' : `<span class="mono cl-wraptime" id="clwt" style="margin-left:auto">0:00</span>`}</div>
    ${logged ? `<div class="cl-logged">
        <div class="row">${ic('check', 16, 'color:var(--ok)')}<span>Added to ${PR().co} · Activity: <b>${esc(f.outcome || '')}</b>${f.next && f.next !== 'None' ? ` · next: ${esc(f.next)}${f.date ? ' ' + esc(f.date) : ''}${f.time ? ' ' + esc(f.time) : ''}` : ''}</span></div>
        <div class="row">${ic('check', 16, 'color:var(--ok)')}<span>Your notes saved with the recording</span></div>
        ${f.stage ? `<div class="row">${ic('check', 16, 'color:var(--ok)')}<span>Deal stage: ${esc(f.stage)}</span></div>` : ''}
      </div>
      ${nextUp()}`
    : `<div class="cl-form">
        <label><span>Outcome</span><div class="seg cl-seg" role="radiogroup">${T.outcomes.map(o => `<button type="button" role="radio" aria-checked="${f.outcome === o}" class="${f.outcome === o ? 'on' : ''}" data-cout="${esc(o)}">${o}</button>`).join('')}</div></label>
        <div class="cl-grid">
          <label><span>Next step</span>${sel('clnext', T.nextTypes, f.next, 'Choose…')}</label>
          <label><span>Date</span><input id="cldate" type="text" placeholder="Day, date" value="${esc(f.date || '')}"></label>
          <label><span>Time</span><input id="cltimei" type="text" placeholder="hh:mm" value="${esc(f.time || '')}"></label>
          <label><span>Who attends</span><input id="clwho" type="text" placeholder="Who joins" value="${esc(f.who || '')}"></label>
          <label><span>Deal stage</span>${sel('clstage', T.stages, f.stage, `Unchanged (${stage0})`)}</label>
        </div>
        ${call.err ? `<div class="cl-err in">${call.err}</div>` : ''}
        <div class="row" style="flex-wrap:wrap;gap:10px"><span class="dim" style="font-size:12.5px">Your notes on the right are saved with this call.</span><button class="btn" data-call="log" style="margin-left:auto">${ic('check', 15)} Log call</button></div>
      </div>`}
  </section>`;
}
function asidePanel() {
  const p = PR();
  const live = call.phase === 'live' || call.phase === 'ringing';
  return `<aside class="cl-aside">
    <section class="panel cl-notes">
      <div class="row"><b style="font-size:14px">Your notes</b><span class="dim" style="margin-left:auto;font-size:12px" id="clnc">${call.notes.trim() ? call.notes.trim().split(/\s+/).length + ' words' : 'only you write these'}</span></div>
      <textarea id="cln" spellcheck="false" placeholder="Type while you listen: their tool, the problem, who decides, next step…" ${call.phase === 'logged' ? 'readonly' : ''}>${esc(call.notes)}</textarea>
    </section>
    <section class="panel cl-katrin">
      <div class="row" style="gap:10px">${av('katrin', 32)}<div style="line-height:1.25"><b style="font-size:13.5px">Katrin Vogel</b> ${AI}<div class="mut" style="font-size:12px">${live ? 'Listening · silent' : 'Left the call'}</div></div></div>
      <div id="clwt2" class="cl-thread">${call.whispers.map(w => w.me ? `<div class="bubble-me">${esc(w.x)}</div>` : `<div class="cl-kw in"><b>Katrin</b> ${esc(w.x)}</div>`).join('') || `<div class="dim" style="font-size:12.5px">Stuck? Whisper to her. ${esc(first())} won't hear it.</div>`}${call.wPending ? '<div class="cl-kw cl-dots" id="cldots"><b>Katrin</b> <i></i><i></i><i></i></div>' : ''}</div>
    </section>
    <section class="panel cl-rec2">
      <div class="label" style="margin-bottom:4px">${p.co} · from the CRM</div>
      ${[['Contact', `${p.name} · ${p.role}`], ['Company', `${p.size} people · ${p.city}`], ...(CL_CRM[call.pid] || [])].map(([a, b]) => `<div class="kv"><span>${a}</span><span>${esc(b)}</span></div>`).join('')}
    </section>
    <details class="panel cl-sheet"><summary>Product sheet</summary>${['Capacity view: who is free when', T.company.price, T.company.trial, 'Imports from spreadsheets in 5 min', 'No time tracking, invoicing or task lists'].map(x => `<div class="row" style="font-size:13px;padding:3px 0;gap:8px">${ic('check', 14, 'color:var(--mut)')}${x}</div>`).join('')}</details>
  </aside>`;
}
const toastHTML = () => `<button class="cl-toast toast" data-call="mail" id="cltoast">${ic('mail', 16)}<span class="cl-tb"><b>${T.curveball.from}</b> · ${T.curveball.co}<br><span class="mut">${T.curveball.subj}</span>${call.toastSeen ? `<span class="cl-prev">${T.curveball.preview}</span>` : ''}</span><span class="mono dim">now</span></button>`;
function callScreen(arg) {
  clPick(arg);
  const left = Math.max(0, 3600 - (Date.now() - trialStart) / 1000);
  const n = CD().order;
  const nav = typeof side === 'function' ? side('calls', mmss(left), call.phase === 'live' ? `Call ${n} of 3 · live` : `Call ${n} of 3`) : '';
  const top = typeof topb === 'function' ? topb() : '';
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
  if (!clOnScreen()) return;
  const st = $('#clst'); if (st) st.textContent = statusText();
  const tm = $('#cltime'); if (tm && call.phase !== 'ringing') tm.textContent = mmss(call.sec);
  const sg = $('#clsig'); if (sg) sg.innerHTML = clSignal();
  const dot = $('#cldot'); if (dot) { dot.style.background = dotColor(); dot.classList.toggle('cl-live', dotLive()); }
  const box = $('#clorbbox');
  if (!box) return;
  let orb = 'idle';
  if (call.held) orb = 'held';
  else if (isLive()) orb = call.orb === 'agent' ? 'them' : call.orb === 'you' ? 'you' : 'idle';
  else { const ls = clLines(), last = ls[ls.length - 1]; if (last && !last.sys && call.sec - last.t < speakDur(last.x)) orb = last.w === 'you' ? 'you' : 'them'; }
  box.className = 'cl-orbbox ' + orb;
}
function paintNotice() {
  const n = $('#clnote'); if (n) n.outerHTML = noteHTML();
}
function addBubble(l) {
  if (!clOnScreen()) return;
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
    if (clAudio.state === 'suspended') clAudio.resume().catch(() => { });
    const o = clAudio.createOscillator(), g = clAudio.createGain(), t = clAudio.currentTime;
    o.frequency.value = 425; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.05); g.gain.setValueAtTime(0.05, t + 0.95); g.gain.linearRampToValueAtTime(0, t + 1);
    o.connect(g).connect(clAudio.destination); o.start(t); o.stop(t + 1.05);
  } catch { }
}

/* ---------- dialing: live voice first, the script when there is none ---------- */
function clDial() {
  Object.assign(call, { phase: 'ringing', ring: 0, mode: 'pending', fallback: null, notice: null });
  track('call.dial', { to: call.pid, number: CD().number });
  const s = call;
  const go = () => {
    if (clCalls[s.pid] !== s || s.phase !== 'ringing' || s.mode !== 'pending' || s.session) return;
    const V = window.MAYBE_VOICE;
    if (!clVoiceWanted()) clFallback(s, 'off');
    else if (clNoServer.voice) clFallback(s, clNoServer.voice); // asked once this visit: no key, no need to ask again
    else if (!V) clFallback(s, 'engine');
    else if (!V.supported()) clFallback(s, 'unsupported');
    else clStartVoice(s);
  };
  if ((window.MAYBE_VOICE && window.MAYBE_VOICE.liveWrapped) || !clVoiceWanted()) go(); else clVoiceReady.then(go); // both engines loaded
  clRender(); later(clRing, 900);
}
function clRing() {
  if (!clOnScreen() || call.phase !== 'ringing') return;
  call.ring++; ringTone();
  paintLive();
  if (call.mode === 'scripted' && call.ring >= 3) { later(() => clConnectScripted(call), 1500); return; }
  // nobody picks up a phone that rings forever (e.g. the microphone prompt was never answered): play the script
  if (call.mode === 'pending' && call.ring >= 14) { if (call.session) call.session.cancel(); clFallback(call, 'slow'); }
  later(clRing, 1900);
}
const FALLBACK_LINE = {
  notConfigured: 'Live voice is not set up here', noServer: 'Live voice needs the app server',
  micDenied: 'Microphone blocked: allow it in the address bar, then dial again to talk live', micMissing: 'No microphone found: plug in a headset, then dial again to talk live',
  micBusy: 'The microphone is in use by another app: close it, then dial again to talk live', micLost: 'The microphone stopped: check it, then dial again to talk live', insecure: 'Microphone needs HTTPS', unsupported: 'This browser has no live voice', network: 'No connection to the voice service', credits: 'The voice service is out of credits',
  busy: 'The voice service is busy', origin: 'Live voice is not allowed on this address', noAnswer: 'The voice service did not answer', server: 'The voice service could not connect', off: 'Live voice is off', engine: 'Live voice did not load', slow: 'Live voice did not start in time',
};
function clFallback(s, reason) {
  s.mode = 'scripted'; s.fallback = reason; s.session = null; s.notice = null;
  track('call.voice', { to: s.pid, mode: 'scripted', reason });
  if (reason !== 'off') console.info('[call] scripted call:', reason);
}
function clStartVoice(s) {
  const opts = CD().live || {};
  const mine = () => clCalls[s.pid] === s && !s.switching;
  s.session = window.MAYBE_VOICE.start({
    prospect: s.pid, wrapMs: opts.wrapMs, maxMs: opts.maxMs, monologueMs: opts.monologueMs, monologueEnds: !!opts.monologueEnds, muted: s.muted,
    deal: [opts.agreed, opts.email].filter(Boolean), // GPT-Live: after these words, silence asks only for a goodbye
    on: {
      pickup: ({ startedAt, buyerVersion }) => { if (!mine() || s.phase !== 'ringing') return; s.mode = 'live'; s.startedAtIso = startedAt; s.buyerVersion = buyerVersion || null; s.linePhase = 'live'; track('call.voice', { to: s.pid, mode: 'live', buyerVersion: s.buyerVersion }); clConnect(s); },
      media: streams => { if (!mine() || s.phase !== 'live') return; if (!s.recorder && !s.recDone) s.recorder = clRecorder(s); if (s.recorder) s.recorder.add(streams); },
      turn: t => { if (mine()) clLiveTurn(s, t); },
      drop: id => { if (!mine()) return; s.heard = s.heard.filter(l => l.id !== id); if (s === call && clOnScreen()) { const el = document.querySelector(`[data-tid="${CSS.escape(id)}"]`); if (el) el.remove(); } },
      mode: m => { s.orb = m; if (s === call) paintLive(); },
      level: x => { if (s !== call || !clOnScreen()) return; const b = $('#clorbbox'); if (b) b.style.setProperty('--lvl', x.toFixed(3)); },
      notice: n => { s.notice = n; if (s === call && clOnScreen()) paintNotice(); },
      phase: (p, info) => {
        if (!mine()) return;
        if (p === 'ending') { clEndCall(s, (info && info.endedBy) || 'candidate'); return; }
        s.linePhase = p;
        clearTimeout(s.dropTimer);
        if (p === 'failed') {
          track('call.voice_drop', { to: s.pid, problem: info && info.problem, callSec: Math.round(s.sec) });
          s.dropTimer = setTimeout(() => { if (clCalls[s.pid] === s && s.phase === 'live' && s.linePhase === 'failed') clToScript(s, 'dropped'); }, CL_DROP_SECS * 1000);
        }
        if (s === call) paintLive();
      },
      unavailable: reason => {
        if (!mine() || reason === 'cancelled') return;
        if (reason === 'notConfigured' || reason === 'noServer') clNoServer.voice = reason;
        clFallback(s, reason);
        if (s.phase === 'ringing' && s === call && clOnScreen()) paintNotice();
      },
      ended: d => {
        if (!mine()) return;
        s.finalTurns = d.turns; s.durationMs = d.durationMs; s.cues = d.cues || null;
        if (d.buyerVersion) s.buyerVersion = d.buyerVersion;
        if (s.phase === 'live') clEndCall(s, d.endedBy || 'error');
        if (s.turnsWait) { s.turnsWait(); s.turnsWait = null; }
      },
    },
  });
}
function clConnect(s) {
  s.phase = 'live'; s.pickedAt = Date.now(); s.notice = s.mode === 'live' ? s.notice : null;
  if (!s.startedAtIso) s.startedAtIso = new Date().toISOString();
  track('call.connected', { to: s.pid, rings: s.ring, mode: s.mode });
  if (s.mode === 'scripted' && s.fallback && s.fallback !== 'off') s.heard.push({ t: 0, sys: 1, x: `${FALLBACK_LINE[s.fallback] || 'Live voice unavailable'} · playing the demo call` });
  if (s === call) { clRender(); later(clTick, CALL_TICK); }
}
/* The live line is gone for good: the same call goes on with the scripted demo, so the screen never breaks.
   What was said live is kept in the report (droppedLive); the call itself is reported as scripted. */
function clToScript(s, reason) {
  if (s.phase !== 'live' || s.mode !== 'live') return;
  clearTimeout(s.dropTimer);
  const liveTurns = s.session ? s.session.transcript() : [];
  s.switching = true;
  if (s.recorder) { s.recorder.stop(); s.recorder = null; }
  if (s.session) { const sess = s.session; s.session = null; sess.hangUp(); }
  s.droppedLive = { turns: liveTurns, durationMs: Math.round((Date.now() - s.pickedAt) / 1000) * 1000 };
  Object.assign(s, { mode: 'scripted', fallback: reason, notice: null, linePhase: null, ptt: false, i: 0, sc: 0, ni: 0, dipped: true, finalTurns: null, heard: [{ t: Math.floor(s.sec), sys: 1, x: 'The line dropped · continuing with the demo call' }] });
  track('call.voice', { to: s.pid, mode: 'scripted', reason, afterSec: Math.round(s.sec) });
  if (s === call && clOnScreen()) { render(); later(clTick, CALL_TICK); }
}
function clConnectScripted(s) { if (s.phase !== 'ringing' || s.mode !== 'scripted') return; clConnect(s); }

/* a line of the live call: new bubble, or the words so far of the current one */
function clLiveTurn(s, t) {
  const sec = t.atMs / 1000;
  let l = s.heard.find(x => x.id === t.id);
  if (!l) {
    l = { id: t.id, t: sec, w: t.speaker === 'candidate' ? 'you' : 'p', x: t.text };
    // keep the conversation order: a line that started earlier goes before later ones
    const at = s.heard.findIndex(x => !x.sys && x.t > sec);
    if (at < 0) s.heard.push(l); else s.heard.splice(at, 0, l);
    if (s !== call || !clOnScreen()) return;
    const b = $('#clb'); if (!b) return;
    const em = b.querySelector('.cl-empty'); if (em) em.remove();
    const next = at < 0 ? null : s.heard[at + 1] && s.heard[at + 1].id && b.querySelector(`[data-tid="${CSS.escape(s.heard[at + 1].id)}"]`);
    if (next) next.insertAdjacentHTML('beforebegin', clBubble(l, true)); else b.insertAdjacentHTML('beforeend', clBubble(l, true));
    b.scrollTo({ top: b.scrollHeight, behavior: 'auto' });
    return;
  }
  l.x = t.text;
  if (s !== call || !clOnScreen()) return;
  const el = document.querySelector(`[data-tid="${CSS.escape(t.id)}"] .cl-bt`);
  if (el) { el.textContent = t.text; const b = $('#clb'); if (b && b.scrollHeight - b.scrollTop - b.clientHeight < 120) b.scrollTop = b.scrollHeight; }
}

function clHear(l) { call.heard.push(l); addBubble(l); }
function clTick() {
  if (!clOnScreen() || call.phase !== 'live') return;
  const dt = CALL_TICK / 1000;
  if (isLive()) {
    call.sec = (Date.now() - call.pickedAt) / 1000;
    paintLive();
    later(clTick, CALL_TICK);
    return;
  }
  call.sec += dt; // the call clock never stops; the conversation does
  const S = CD().script;
  const next = S[call.i];
  const blocked = call.held || (next && next.w === 'you' && call.muted && next.t <= call.sc);
  if (blocked && !call.held) {
    // muted on your own turn: your line waits, and the buyer notices
    call.mutedWait += dt;
    if (call.mutedWait >= 3 && !call.nudged) { call.nudged = true; clHear({ t: Math.floor(call.sec), w: 'p', x: 'Hello? I think I lost you.' }); track('call.muted_on_turn', { to: call.pid, callSec: Math.round(call.sec) }); }
  }
  if (!blocked) {
    call.sc += dt;
    while (S[call.i] && S[call.i].t <= call.sc && !(S[call.i].w === 'you' && call.muted)) {
      const l = S[call.i]; call.i++;
      clHear(Object.assign({}, l, { t: Math.floor(call.sec) }));
    }
    (CD().demoNotes || []).forEach((d, k) => { if (k === call.ni && d.at <= call.sc) { call.ni++; if (!call.ownNotes) { call.typeQ.push(d.x); if (!call.typing) typeNext(); } } });
    if (call.i >= S.length && call.sc >= CD().callEnd) return clEndCall(call, 'script');
  }
  const dip = CD().dip;
  if (dip && !call.dipped && call.sec >= dip[0]) { call.dipped = true; clHear({ t: Math.floor(call.sec), sys: 1, x: 'Line quality dropped for a few seconds' }); }
  if (CD().curveball && !call.toast && call.sec >= T.curveball.t) {
    call.toast = true; track('curveball.shown', { callSec: Math.round(call.sec), from: T.curveball.from });
    const host = $('.cl-col'); if (host) host.insertAdjacentHTML('beforeend', toastHTML());
    later(() => { const t = $('#cltoast'); if (t && !call.toastSeen) t.classList.add('gone'); }, 7000);
  }
  paintLive();
  later(clTick, CALL_TICK);
}
/* Tom's email reaches the inbox during the first call, live or scripted */
setInterval(() => {
  const s = clCalls.jonas;
  if (!s || s.phase !== 'live' || s.mode !== 'live' || s.toast || !T.curveball) return;
  const sec = (Date.now() - s.pickedAt) / 1000;
  if (sec < T.curveball.t) return;
  s.toast = true; track('curveball.shown', { callSec: Math.round(sec), from: T.curveball.from });
  if (s === call && clOnScreen()) { const host = $('.cl-col'); if (host) host.insertAdjacentHTML('beforeend', toastHTML()); setTimeout(() => { const t = $('#cltoast'); if (t && !s.toastSeen) t.classList.add('gone'); }, 7000); }
}, 1000);

function talkStats(s = call) {
  const ls = s.heard.filter(l => !l.sys).slice().sort((a, b) => a.t - b.t);
  let talk = 0, listen = 0, longest = 0;
  ls.forEach((l, k) => { const d = Math.max(0, (ls[k + 1] ? ls[k + 1].t : s.dur) - l.t); if (l.w === 'you') { talk += d; longest = Math.max(longest, d); } else listen += d; });
  return { talkSec: Math.round(talk), listenSec: Math.round(listen), talkPct: Math.round(100 * talk / Math.max(1, talk + listen)), longestMonologueSec: Math.round(longest) };
}
/* The call is over: the card collapses to one line and after-call work starts. by: candidate | prospect | timeout | error | script */
function clEndCall(s, by) {
  if (s.phase !== 'live') return;
  const D = T.calls[s.pid];
  if (s.held) { s.holdSec += (Date.now() - s.holdWall) / 1000; s.held = false; }
  if (by === 'candidate' && s.mode === 'live' && s.linePhase && s.linePhase !== 'live') by = 'error'; // hung up on a dropped line
  s.endedBy = by === 'script' ? 'candidate' : by;
  if (by === 'script') track('call.end', { to: s.pid, by: 'you', scripted: true, callSec: Math.round(s.sec) });
  else if (by !== 'candidate') track('call.end', { to: s.pid, by: by === 'prospect' ? s.pid : by, mode: s.mode, callSec: Math.round(s.sec) });
  if (s.mode === 'live') s.sec = (Date.now() - s.pickedAt) / 1000;
  s.dur = Math.floor(s.sec);
  s.notice = null;
  if (s === call && clOnScreen()) { const t = $('#cltoast'); if (t) t.remove(); }
  s.phase = 'wrap'; s.wrapStart = Date.now();
  if (s.recorder) { s.recDone = s.recorder.stop(); s.recorder = null; } // before the engine lets go of the microphone
  if (s.session && s.session.live) s.session.hangUp(); // after the phase changes: the engine's own "ending" comes straight back here
  track('call.summary', { to: s.pid, mode: s.mode, endedBy: s.endedBy, dur: s.dur, ...talkStats(s), muteCount: s.muteN, holdCount: s.holdN, holdSec: Math.round(s.holdSec), whispers: s.whispers.filter(w => w.me).length, endedEarly: s.mode === 'scripted' ? s.i < D.script.length : undefined, linesHeard: s.mode === 'scripted' ? s.i : s.heard.filter(l => !l.sys).length, ownNotes: s.ownNotes, readCurveball: s.toastSeen });
  if (s === call && clOnScreen()) {
    render(); scrollTo(0, 0);
    if (s.typeQ.length && !s.ownNotes) typeNext(); // let the last line of notes finish
    wrapClock();
  }
}
function wrapClock() { const w = $('#clwt'); if (!w || call.phase !== 'wrap') return; w.textContent = mmss((Date.now() - call.wrapStart) / 1000); later(wrapClock, 1000); }
function readForm() {
  const v = id => { const e = $('#' + id); return e ? e.value.trim() : ''; };
  Object.assign(call.form, { next: v('clnext'), date: v('cldate'), time: v('cltimei'), who: v('clwho'), stage: v('clstage') });
}
function noteCoverage(s = call) {
  const n = s.notes.toLowerCase(), refs = T.calls[s.pid].notes || [];
  const hit = refs.filter(r => (r[3] || []).some(k => n.includes(k)));
  return { covered: hit.map(r => r[0]), of: refs.length };
}

/* ---------- the recording: both voices mixed, kept in this browser only (IndexedDB), never uploaded ---------- */
const AUDIO_DB = 'maybe-trial-audio', AUDIO_STORE = 'recordings';
function audioDb() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(AUDIO_DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(AUDIO_STORE)) r.result.createObjectStore(AUDIO_STORE, { keyPath: 'id' }); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function audioTx(mode, fn) {
  const db = await audioDb();
  try {
    return await new Promise((ok, no) => {
      const tx = db.transaction(AUDIO_STORE, mode), store = tx.objectStore(AUDIO_STORE);
      const req = fn(store);
      tx.oncomplete = () => ok(req && 'result' in req ? req.result : undefined);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { db.close(); }
}
const audioUrls = new Map();
/* For the results and employer screens: const src = await TRIAL_AUDIO.url(detail.recording.id); audio.src = src; */
window.TRIAL_AUDIO = {
  async url(id) {
    if (!id) return null;
    if (audioUrls.has(id)) return audioUrls.get(id);
    try { const r = await audioTx('readonly', st => st.get(id)); if (!r || !r.blob) return null; const u = URL.createObjectURL(r.blob); audioUrls.set(id, u); return u; } catch { return null; }
  },
  async get(id) { try { return (await audioTx('readonly', st => st.get(id))) || null; } catch { return null; } },
  async list() { try { return ((await audioTx('readonly', st => st.getAll())) || []).map(({ blob, ...meta }) => meta); } catch { return []; } },
  async clear() { audioUrls.forEach(u => URL.revokeObjectURL(u)); audioUrls.clear(); try { await audioTx('readwrite', st => st.clear()); } catch { } },
  /* Another student's voice does not stay on a shared laptop: recordings from another trial session go after an hour. */
  async prune(maxAgeMs = 3600000) {
    try {
      const old = ((await audioTx('readonly', st => st.getAll())) || []).filter(r => r.session !== String(trialStart) && Date.now() - (r.savedAt || 0) > maxAgeMs).map(r => r.id);
      if (old.length) await audioTx('readwrite', st => { old.forEach(id => st.delete(id)); return null; });
      return old.length;
    } catch { return 0; }
  },
};
if (window.indexedDB) setTimeout(() => TRIAL_AUDIO.prune(), 1500);
/* A recorder per live call: the student's microphone and the buyer's voice, mixed. If anything is missing, no recording. */
function clRecorder(s) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!window.MediaRecorder || !AC || !window.indexedDB) return null;
    const ctx = new AC(), dest = ctx.createMediaStreamDestination();
    const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const mr = new MediaRecorder(dest.stream, mimeType ? { mimeType, audioBitsPerSecond: 48000 } : undefined);
    const chunks = [];
    let t0 = 0, failed = false;
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onerror = () => { failed = true; };
    const close = () => { try { ctx.close(); } catch { } };
    return {
      add(streams) {
        [streams && streams.mic, streams && streams.remote].forEach(st => {
          if (!st || !st.getAudioTracks || !st.getAudioTracks().length) return;
          try { ctx.createMediaStreamSource(st).connect(dest); } catch { }
        });
        if (mr.state === 'inactive' && !failed) {
          try { if (ctx.state === 'suspended') ctx.resume().catch(() => { }); mr.start(1000); t0 = performance.now(); } catch { failed = true; }
        }
      },
      stop() {
        return new Promise(ok => {
          if (mr.state === 'inactive') { close(); ok(null); return; }
          const durationMs = Math.round(performance.now() - t0);
          const done = async () => {
            close();
            if (failed || !chunks.length) { ok(null); return; }
            const type = mr.mimeType || mimeType || chunks[0].type || 'audio/webm';
            const rec = { id: `${s.pid}-${Date.now().toString(36)}`, prospect: s.pid, session: String(trialStart), savedAt: Date.now(), startedAt: s.startedAtIso, mimeType: type, durationMs, blob: new Blob(chunks, { type }) };
            try { await audioTx('readwrite', st => st.put(rec)); track('call.recording', { to: s.pid, id: rec.id, bytes: rec.blob.size, durationMs }); ok({ id: rec.id, mimeType: type, durationMs }); }
            catch (e) { console.warn('[call] recording not saved', e && e.name); ok(null); }
          };
          mr.onstop = done;
          try { mr.stop(); } catch { done(); }
        });
      },
    };
  } catch (e) { console.warn('[call] no recording', e && e.name); return null; }
}

/* ---------- the call:ended contract (read by the grading in js/results.js and js/employer.js) ---------- */
function clTurns(s) {
  if (s.mode === 'live' && s.finalTurns) return s.finalTurns;
  let last = 0;
  const said = s.heard.filter(l => !l.sys && /[\p{L}\p{N}]/u.test(l.x));
  return said.map((l, k) => {
    last = Math.max(last, Math.round(l.t * 1000));
    // the script has no audio: a line lasts as long as it takes to say, and never past the next one
    const next = said[k + 1] ? Math.round(said[k + 1].t * 1000) : Math.round(s.dur * 1000);
    const endMs = Math.max(last, Math.min(last + Math.round(speakDur(l.x) * 1000), Math.max(next, last + 300)));
    return { id: l.id || `${s.pid}-s${k + 1}`, speaker: l.w === 'you' ? 'candidate' : 'prospect', text: l.x.trim(), atMs: last, endMs, latencyMs: null };
  });
}
/* A short fixed name for the buyer the student talked to: the server's for a live call, the script's otherwise. */
function clScriptVersion(pid) {
  let h = 2166136261;
  for (const ch of JSON.stringify(T.calls[pid].script)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return 'script-' + (h >>> 0).toString(16).padStart(8, '0');
}
/* Why the call ended, in more detail than endedBy (research package 2, section 2.5):
   agreed | email | monologue | silence | time_up | rep_hung_up | declined | error */
function clEndReason(s, turns) {
  const L = T.calls[s.pid].live || {}, by = s.endedBy, cues = s.cues || {};
  if (by === 'error') return 'error';
  const theirs = turns.filter(t => t.speaker === 'prospect').map(t => t.text);
  if (L.agreed && theirs.some(x => L.agreed.test(x))) return 'agreed';
  if (L.email && theirs.some(x => L.email.test(x))) return 'email';
  if (by === 'candidate') return s.mode === 'scripted' && s.i >= T.calls[s.pid].script.length ? 'agreed' : 'rep_hung_up';
  if (by === 'timeout') return 'time_up';
  if (cues.monologue) return 'monologue';
  if (cues.silence) return 'silence';
  if (cues.wrapAsked) return 'time_up';
  return 'declined';
}
function clDetail(s, disposition, recording = null) {
  const turns = clTurns(s);
  return {
    prospect: s.pid,
    mode: s.mode === 'live' ? 'live' : 'scripted',
    startedAt: s.startedAtIso || new Date(s.pickedAt || Date.now()).toISOString(),
    durationMs: s.mode === 'live' && s.durationMs ? s.durationMs : Math.round(s.dur * 1000),
    endedBy: ['candidate', 'prospect', 'timeout', 'error'].includes(s.endedBy) ? s.endedBy : 'candidate',
    turns,
    whispers: s.whisperLog.map(w => ({ text: w.text, reply: w.reply, atMs: w.atMs })),
    notes: s.notes,
    disposition,
    // added after the first contract (17 Dec): nothing above changed
    buyerVersion: s.mode === 'live' ? s.buyerVersion || null : clScriptVersion(s.pid),
    endReason: clEndReason(s, turns),
    recording,
    ...(s.droppedLive ? { droppedLive: s.droppedLive } : {}), // the live part of a call that went on as the demo after the line dropped
  };
}
const CALLS_ENDED_KEY = 'maybe-trial-calls-ended';
T.callsEnded = (() => { try { return JSON.parse(sessionStorage.getItem(CALLS_ENDED_KEY) || '{}') || {}; } catch { return {}; } })();
/* The one place a call is reported: stored, tracked and announced, once. */
function clEmit(s, detail) {
  if (s.reported) return;
  s.reported = true;
  T.callsEnded = Object.assign(T.callsEnded || {}, { [s.pid]: detail });
  try { sessionStorage.setItem(CALLS_ENDED_KEY, JSON.stringify(T.callsEnded)); } catch { }
  track('call.ended', detail);
  document.dispatchEvent(new CustomEvent('call:ended', { detail }));
}
async function clReport(s, disposition) {
  if (s.reported || s.reporting) return;
  s.reporting = { disposition };
  // the last words of a live call are still being transcribed for up to 3 s after it ends
  if (s.mode === 'live' && !s.finalTurns) await new Promise(ok => { s.turnsWait = ok; setTimeout(ok, 3500); });
  const recording = s.recDone ? await Promise.race([s.recDone, new Promise(ok => setTimeout(() => ok(null), 4000))]).catch(() => null) : null;
  clEmit(s, clDetail(s, disposition, recording)); // nothing happens if the page closed meanwhile and pagehide reported it
}
/* closing the tab before logging (or while the report waits for the last words) still reports what happened */
addEventListener('pagehide', () => CL_PIDS().forEach(p => {
  const s = clCalls[p];
  if (!s || s.reported) return;
  if (s.phase === 'live') { if (s.session) s.session.hangUp(); s.dur = Math.floor(s.mode === 'live' ? (Date.now() - s.pickedAt) / 1000 : s.sec); s.endedBy = s.endedBy || 'candidate'; }
  else if (s.phase !== 'wrap' && !s.reporting) return;
  if (s.mode === 'live' && !s.finalTurns && s.session) s.finalTurns = s.session.transcript();
  clEmit(s, clDetail(s, s.reporting ? s.reporting.disposition : null, null));
}));

function logCall() {
  readForm();
  const f = call.form, errs = [];
  if (!f.outcome) errs.push('Pick an outcome.');
  if (f.outcome === 'Meeting booked' && (!f.next || f.next === 'None')) errs.push('A booked meeting needs a next step.');
  if (f.next && f.next !== 'None' && (!f.date || !f.time)) errs.push('Add the date and time of the next step.');
  track('call.log_attempt', { to: call.pid, ok: !errs.length, errors: errs });
  if (errs.length) { call.err = errs.join(' '); render(); return; }
  call.err = ''; call.phase = 'logged'; call.blockedFor = null;
  const s = call, words = s.notes.trim() ? s.notes.trim().split(/\s+/).length : 0;
  const stage0 = (T.workspace.deals[CD().deal] || {}).stage || 'Discovery';
  const rec = { prospect: s.pid, mode: s.mode === 'live' ? 'live' : 'scripted', outcome: f.outcome, next: f.next || 'None', date: f.date, time: f.time, who: f.who, stage: f.stage || stage0, notes: s.notes, notesWords: words, notesCoverage: noteCoverage(s), wrapSec: Math.round((Date.now() - s.wrapStart) / 1000), dur: s.dur, ...talkStats(s) };
  T.callRecs = Object.assign(T.callRecs || {}, { [s.pid]: rec });
  if (s.pid === 'jonas') T.call1 = rec;
  try { sessionStorage.setItem(clRecKey(s.pid), JSON.stringify(rec)); } catch { }
  const deal = (T.workspace.deals[CD().deal] || {}).name || PR().co;
  track('call.disposition', rec); track('crm.log', { deal, prospect: s.pid, outcome: rec.outcome, next: rec.next, stage: rec.stage });
  clReport(s, { outcome: rec.outcome, next: rec.next, date: rec.date || '', time: rec.time || '', who: rec.who || '', stage: rec.stage });
  render(); scrollTo(0, 0);
}

/* ---------- whispers: Katrin answers with AI in one line; the script answers when she can't ---------- */
const WHISPER_MS = 12000, WHISPER_AI_MAX = 8; // measured 3-4 s a reply, about 6 s the first time
async function katrinLine(s, text) {
  const n = s.whispers.filter(w => w.me).length;
  const scripted = () => n > 4 ? CD().whisperBusy : (CD().whisper.find(w => s.sec < w.until) || CD().whisper[CD().whisper.length - 1]).x;
  if (n > WHISPER_AI_MAX) return { reply: CD().whisperBusy, source: 'scripted' };
  if (clNoServer.katrin) return { reply: scripted(), source: 'scripted', why: 'not_configured' };
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), WHISPER_MS);
  try {
    const r = await fetch('/api/katrin-whisper', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ prospect: s.pid, text, callSec: Math.round(s.sec), transcript: clTurns(s).slice(-40).map(t => ({ speaker: t.speaker, text: t.text })), whispers: s.whisperLog.slice(0, -1).slice(-6) }),
    });
    const body = await r.json().catch(() => ({}));
    if (r.ok && typeof body.reply === 'string' && body.reply.trim()) return { reply: body.reply.trim(), source: 'ai' };
    if (r.status === 404 || body.code === 'not_configured') clNoServer.katrin = true;
    return { reply: scripted(), source: 'scripted', why: body.code || r.status };
  } catch (e) {
    return { reply: scripted(), source: 'scripted', why: e.name };
  } finally { clearTimeout(timer); }
}
async function clWhisper(text) {
  const s = call;
  s.whispers.push({ me: 1, x: text });
  const n = s.whispers.filter(w => w.me).length;
  const entry = { text, reply: null, atMs: Math.max(0, Math.round((s.phase === 'live' ? s.sec : 0) * 1000)) };
  s.whisperLog.push(entry);
  track('call.whisper', { to: s.pid, text, n, callSec: Math.round(s.sec) });
  const th = $('#clwt2'); if (th) { if (n === 1) th.innerHTML = ''; th.insertAdjacentHTML('beforeend', `<div class="bubble-me in">${esc(text)}</div>`); }
  const t0 = Date.now();
  s.wPending = (s.wPending || 0) + 1;
  later(() => { if (s.wPending && !$('#cldots')) { const t = $('#clwt2'); if (t) t.insertAdjacentHTML('beforeend', '<div class="cl-kw cl-dots" id="cldots"><b>Katrin</b> <i></i><i></i><i></i></div>'); } }, 700);
  const { reply, source, why } = await katrinLine(s, text);
  const wait = Math.max(0, 1600 - (Date.now() - t0)); // she types, even when the answer is quick
  setTimeout(() => {
    s.wPending = Math.max(0, s.wPending - 1);
    entry.reply = reply;
    s.whispers.push({ x: reply });
    track('call.whisper_reply', { to: s.pid, n, source, why, callSec: Math.round(s.sec) });
    if (s !== call || !clOnScreen()) return;
    const d = $('#cldots'); if (d && !s.wPending) d.remove();
    const t2 = $('#clwt2'); if (t2) { t2.insertAdjacentHTML('beforeend', `<div class="cl-kw in"><b>Katrin</b> ${esc(reply)}</div>`); const dd = $('#cldots'); if (dd) t2.appendChild(dd); }
  }, wait);
}

SCREENS.call = {
  render: callScreen,
  enter(arg) {
    clPick(arg);
    if (call.phase === 'idle') clDial();
    else if (call.phase === 'ringing') later(clRing, 900);
    else if (call.phase === 'live') later(clTick, CALL_TICK);
    else if (call.phase === 'wrap') wrapClock();
  },
  click(t, ds) {
    if (!clOnScreen()) return false;
    if ('cout' in ds) { readForm(); call.form.outcome = ds.cout; if (ds.cout === 'Meeting booked' && !call.form.stage) call.form.stage = 'Demo booked'; render(); return true; }
    if (!('call' in ds)) return false;
    const a = ds.call, s = call;
    if (a === 'mute') { s.muted = !s.muted; if (s.muted) s.muteN++; else { s.mutedWait = 0; } if (s.session) s.session.setMuted(s.muted); track('call.mute', { to: s.pid, on: s.muted, callSec: Math.round(s.sec) }); }
    else if (a === 'hold') {
      s.held = !s.held;
      if (s.held) { s.holdN++; s.holdWall = Date.now(); }
      else {
        const held = (Date.now() - s.holdWall) / 1000; s.holdSec += held;
        if (held >= 8 && !isLive()) clHear({ t: Math.floor(s.sec), w: 'p', x: 'You still there? I\'ve got something at quarter past.' });
      }
      if (s.session) s.session.setHeld(s.held);
      track('call.hold', { to: s.pid, on: s.held, callSec: Math.round(s.sec) });
    }
    else if (a === 'whisper') { s.wOpen = !s.wOpen; const f = $('#clwf'); if (f) f.classList.toggle('shut', !s.wOpen); if (s.wOpen) { const i = $('#clwi'); if (i) i.focus(); } track('call.whisper_open', { to: s.pid, open: s.wOpen }); return true; }
    else if (a === 'end') {
      track('call.end', { to: s.pid, by: 'you', phase: s.phase, mode: s.mode, callSec: Math.round(s.sec) });
      if (s.phase === 'ringing') { if (s.session) s.session.cancel(); clCalls[s.pid] = clFresh(s.pid); clearTimers(); location.hash = 'crm'; return true; }
      clEndCall(s, 'candidate'); return true;
    }
    else if (a === 'notice') { const n = s.notice; if (n && s.session) { if (n.kind === 'failed') s.session.retry(); else if (n.kind === 'sound') s.session.unlockAudio(); } return true; }
    else if (a === 'todemo') { track('call.to_demo', { to: s.pid, callSec: Math.round(s.sec) }); clToScript(s, 'dropped'); return true; }
    else if (a === 'ptt') {
      s.ptt = !s.ptt;
      if (s.session) s.session.setPushToTalk(s.ptt);
      track('call.push_to_talk', { to: s.pid, on: s.ptt, callSec: Math.round(s.sec) });
    }
    else if (a === 'mail') { s.toastSeen = true; track('curveball.opened_during_call', { callSec: Math.round(s.sec) }); const t = $('#cltoast'); if (t) t.outerHTML = toastHTML(); later(() => { const x = $('#cltoast'); if (x) x.classList.add('gone'); }, 6000); return true; }
    else if (a === 'log') { logCall(); return true; }
    paintLive();
    const c = $('#clctrls'); if (c) c.outerHTML = clControls();
    return true;
  },
  submit(e) {
    if (e.target.id !== 'clwf') return false;
    e.preventDefault();
    const i = $('#clwi'), v = i && i.value.trim();
    if (!v) return true;
    i.value = '';
    clWhisper(v.slice(0, 400));
    return true;
  },
};
/* push to talk: the buyer hears you only while the button is held (mouse, touch or pen) */
const clTalk = down => { if (call.session && call.ptt) { call.session.talk(down); const b = $('[data-ptthold]'); if (b) b.classList.toggle('on', !!down); } };
document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('[data-ptthold]')) { e.preventDefault(); clTalk(true); } });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { if (call.ptt) clTalk(false); }));
/* your own typing in the notes box takes over from the demo typist */
document.addEventListener('input', e => {
  if (e.target.id === 'cln') {
    if (e.isTrusted && !call.ownNotes) { call.ownNotes = true; call.typeQ = []; track('notes.own', { to: call.pid, callSec: Math.round(call.sec), phase: call.phase }); }
    call.keys++; setNotes(e.target.value);
  }
});
document.addEventListener('change', e => { if (['clnext', 'clstage'].includes(e.target.id)) readForm(); });
