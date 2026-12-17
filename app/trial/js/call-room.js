/* MAYBE trial · the call as a room. Only what the call looks like: js/call.js keeps the dialing, the voice, the script, the notes,
   the log and the call:ended contract, untouched. This file loads after it and replaces its drawing functions, keeping every id
   and data-* attribute that call.js reads or writes (#clst #cltime #clsig #cldot #clorbbox #clnote #clb #clctrls #clwf #clwi
   #clwt2 #cln #clnc #clwt #cltoast, [data-tid] .cl-bt, [data-call], [data-cout], [data-ptthold], form fields). */
const callRoom = { pad: null, tab: 'notes', was: '', quietAt: 0 };
const CALL_TONE = { jonas: 'violet', aylin: 'deep', tom: 'lilac' };
const padOpen = () => callRoom.pad === null ? innerWidth > 1100 : callRoom.pad;

/* the controls of the call live in the island */
function clControls() {
  const live = call.phase === 'live', up = live || call.phase === 'ringing';
  if (!up) return `<div id="clctrls" class="c-ctrls">${callRoomNext()}</div>`;
  const b = (a, icon, label, on, off) => ISL.btn(icon, label, `data-call="${a}" aria-pressed="${!!on}" ${off ? 'disabled' : ''}`, { on, cls: 'solid' });
  return `<div id="clctrls" class="c-ctrls">
    ${isLive() && live && call.ptt ? `<button class="isl-act c-hold" data-ptthold>${ic('mic', 20)}<span>Hold to talk</span></button>` : b('mute', call.muted ? 'micoff' : 'mic', call.muted ? 'Unmute' : 'Mute', call.muted, !live)}
    ${isLive() && live ? b('ptt', 'hand', call.ptt ? 'Back to an open microphone' : 'Noisy room? Push to talk', call.ptt) : ''}
    ${ISL.btn(call.held ? 'play' : 'pause', call.held ? 'Resume' : 'Hold', `data-call="hold" aria-pressed="${!!call.held}" ${live ? '' : 'disabled'}`, { on: call.held, cls: call.held ? 'solid' : 'solid more' })}
    ${b('whisper', 'whisper', 'Whisper to Katrin', call.wOpen)}
    ${ISL.btn('note', 'Your notes', `data-pad aria-pressed="${padOpen()}"`, { on: padOpen(), cls: 'solid' })}
    ${ISL.act(live ? 'End' : 'Cancel', 'data-call="end"', { icon: 'end', red: true })}</div>`;
}
/* after the call: log it, then where to go next */
function callRoomNext() {
  if (call.phase === 'wrap') return ISL.text('Write it down while it’s fresh', 'c-hint') + ISL.act('Log call', 'data-call="log"', { icon: 'check' });
  const n = clNext();
  if (call.pid === 'jonas') return ISL.act('Your desk', 'href="#crm"', { sec: true }) + ISL.act('Join Katrin', 'href="#debrief"', { icon: 'video' });
  if (!n) return ISL.act('Your desk', 'href="#crm"', { sec: true }) + ISL.act('See your review', 'href="#results"');
  return ISL.act(`Get ready for ${T.prospects[n].name.split(' ')[0]}`, 'href="#crm"');
}

/* one sheet of paper: your notes, what the CRM knows, the product */
const padBody = {
  notes: () => `<textarea id="cln" spellcheck="false" aria-label="Your notes" placeholder="Type while you listen: their tool, the problem, who decides, the next step" ${call.phase === 'logged' ? 'readonly' : ''}>${esc(call.notes)}</textarea><span class="c-count" id="clnc">${call.notes.trim() ? call.notes.trim().split(/\s+/).length + ' words' : 'only you write these'}</span>`,
  account: () => { const p = PR(); return `<dl>${[['Contact', `${p.name}, ${p.role}`], ['Company', `${p.co}, ${p.size} people, ${p.city}`], ...(CL_CRM[call.pid] || [])].map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b).replace(/ · /g, ', ')}</dd></div>`).join('')}</dl>`; },
  product: () => `<ul>${['Capacity view: who is free when', T.company.price, T.company.trial, 'Imports from spreadsheets in 5 min', 'No time tracking, invoicing or task lists'].map(x => `<li>${x}</li>`).join('')}</ul>`,
};
/* the notes stay in the page when another tab is open, so the typing (yours or the demo's) never loses its box */
function callPad() {
  const t = callRoom.tab;
  return `<aside class="c-pad rm-sheet ${padOpen() ? '' : 'shut'}" id="c-pad" aria-label="Notes, account and product"><div class="rm-tabs">${[['notes', 'Notes'], ['account', 'Account'], ['product', 'Product']].map(([k, l]) => `<button class="${k === t ? 'on' : ''}" data-padtab="${k}" aria-pressed="${k === t}">${l}</button>`).join('')}</div>
    ${Object.keys(padBody).map(k => `<div class="c-tab c-${k}" data-tab="${k}" ${k === t ? '' : 'hidden'}>${padBody[k]()}</div>`).join('')}</aside>`;
}
/* Katrin, listening: her face top right, what you whisper and what she answers next to it */
function callEar() {
  return `<div class="c-ear" data-quiet><div class="c-eartext"><span>Katrin is listening<br><span class="c-rec">Call recorded</span></span>
    <div class="c-wh"><div id="clwt2">${call.whispers.map(w => w.me ? `<div class="bubble-me">${esc(w.x)}</div>` : `<div class="cl-kw"><b>Katrin</b> ${esc(w.x)}</div>`).join('')}${call.wPending ? '<div class="cl-kw cl-dots" id="cldots"><b>Katrin</b> <i></i><i></i><i></i></div>' : ''}</div>
    <form id="clwf" class="cl-wf ${call.wOpen ? '' : 'shut'}" autocomplete="off"><input id="clwi" aria-label="Whisper to Katrin" maxlength="400" placeholder="Ask Katrin. ${esc(first())} can’t hear it"><button aria-label="Send">${ic('send', 18)}</button></form></div></div>
    <div class="c-face"><i data-peep="katrin" data-key="call" data-cls="c-kat" data-role="ear"></i></div></div>`;
}
function wrapPanel() {
  const f = call.form, stage0 = (T.workspace.deals[CD().deal] || {}).stage || 'Discovery';
  const sel = (id, opts, v, ph) => `<select id="${id}"><option value="">${ph}</option>${opts.map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
  const blocked = call.blockedFor && T.prospects[call.blockedFor] ? `<p class="c-err">Log this call before you dial ${T.prospects[call.blockedFor].name.split(' ')[0]}.</p>` : '';
  if (call.phase === 'logged') {
    const n = clNext(), head = call.pid === 'jonas' ? 'Logged. Katrin wants two minutes.' : n ? `Logged. ${T.prospects[n].name.split(' ')[0]} is next.` : 'That’s your hour. All three calls are logged.';
    const when = [f.date, f.time].filter(Boolean).map(esc).join(', ');
    return `<section class="c-done rm-arrive" id="clwrap" data-quiet><h1 class="rm-big">${head}</h1><ul><li>${esc(f.outcome || 'No outcome')}${f.next && f.next !== 'None' ? `, then: ${esc(f.next.toLowerCase())}${when ? ` on ${when}` : ''}` : ''}</li>${f.stage ? `<li>Deal moved to ${esc(f.stage)}</li>` : ''}<li>Your notes are saved with the recording</li></ul></section>`;
  }
  return `<section class="c-wrap rm-sheet rm-arrive" id="clwrap">${blocked}
    <h1>What came out of it?</h1>
    <div class="c-outs" role="radiogroup" aria-label="Outcome">${T.outcomes.map(o => `<button type="button" role="radio" aria-checked="${f.outcome === o}" class="${f.outcome === o ? 'on' : ''}" data-cout="${esc(o)}">${o}</button>`).join('')}</div>
    <div class="c-grid">
      <label><span>Next step</span>${sel('clnext', T.nextTypes, f.next, 'Choose')}</label>
      <label><span>Date</span><input id="cldate" type="text" placeholder="Day, date" value="${esc(f.date || '')}"></label>
      <label><span>Time</span><input id="cltimei" type="text" placeholder="hh:mm" value="${esc(f.time || '')}"></label>
      <label><span>Who joins</span><input id="clwho" type="text" placeholder="Names" value="${esc(f.who || '')}"></label>
      <label><span>Deal stage</span>${sel('clstage', T.stages, f.stage, `Unchanged (${stage0})`)}</label>
    </div>
    <label class="c-notes2"><span>Your notes, saved with this call</span><textarea id="cln" spellcheck="false">${esc(call.notes)}</textarea></label>
    ${call.err ? `<p class="c-err" role="alert">${call.err}</p>` : ''}
    <span hidden id="clwt"></span></section>`;
}
function callScreen(arg) {
  clPick(arg);
  const p = PR(), ph = call.phase, ended = ph === 'wrap' || ph === 'logged', tone = CALL_TONE[call.pid] || 'violet';
  const wave = `<i data-dots="${tone === 'lilac' ? 'deep' : 'white'}" data-key="call" data-from=".5,.4" data-from-s=".5,.42" data-you=".92,.92" data-you-s=".86,.2"></i>`;
  /* ringing: a shape in the dark. They pick up: the light goes on. The call ends: it goes off, and they step aside. */
  const fig = `<i data-peep="${call.pid}" data-key="call" data-role="them" data-smile="${call.pid === 'tom' ? .95 : .5}" data-cls="fig c-fig ${ph === 'live' ? '' : 'shade'} ${ended ? 'aside' : ''}"></i>`;
  const who = `<div class="c-who" data-quiet><h1>${p.name}</h1><p>${p.role}, ${p.co}<span class="rm-ai">AI buyer</span></p><p class="c-st"><span id="clst">${statusText()}</span><span id="clsig">${ph === 'live' ? clSignal() : ''}</span></p></div>`;
  if (ended) return `<div class="screen room call cl-col ${tone} ended">${wave}${fig}<div class="rm-top">${who}</div>${wrapPanel()}</div>`;
  return `<div class="screen room call cl-col ${tone} ${ph}">${wave}${fig}<div class="rm-top">${who}${callEar()}</div>
    ${callPad()}<div id="clorbbox" class="cl-orbbox"></div><div class="c-self"><i data-peep="you" data-key="call" data-role="you" data-cls="c-you"></i></div>
    ${noteHTML()}
    <div class="cl-bubbles" id="clb" aria-live="polite">${clLines().slice(-2).map(l => clBubble(l, false)).join('') || `<div class="cl-empty">${ph === 'ringing' || ph === 'idle' ? `Calling ${esc(first())}…` : ''}</div>`}</div>
    ${call.toast && ph === 'live' ? toastHTML() : ''}</div>`;
}

/* a long line keeps its last words in view while it is being said */
new MutationObserver(() => { document.querySelectorAll('#clb .cl-b:nth-last-child(-n+2)').forEach(b => { b.scrollTop = b.scrollHeight; }); }).observe(app, { childList: true, subtree: true, characterData: true });

/* who is talking, and how loud: read from what call.js already publishes on #clorbbox */
function callVoice() {
  if (call.phase === 'ringing') { const t = (performance.now() / 1000) % 1.9; return { who: 'listen', level: 0, pulse: t < .55 ? .5 : 0 }; } // dots beat with the ring tone
  const box = $('#clorbbox');
  if (call.phase !== 'live' || !box) return { who: 'away', level: 0 };
  const c = box.classList, ear = call.wPending ? 'think' : 'listen';
  if (c.contains('held')) return { who: 'away', level: 0, ear };
  const on = c.contains('them') ? 'them' : c.contains('you') ? 'you' : '';
  if (on) callRoom.was = on, callRoom.quietAt = performance.now();
  // you have just finished and the answer is on its way: they think about it
  else return { who: callRoom.was === 'you' && performance.now() - callRoom.quietAt < 6000 ? 'think' : 'listen', level: 0, ear };
  return { who: on, level: isLive() ? Math.min(1, (parseFloat(box.style.getPropertyValue('--lvl')) || 0) * 1.5) : ROOM.fake(performance.now() / 1000), ear };
}

Object.assign(SCREENS.call, {
  render: callScreen,
  tone: () => CALL_TONE[call.pid] || 'violet',
  voice: callVoice,
  island() {
    const up = call.phase === 'live' || call.phase === 'ringing';
    return ISL.home + (up ? ISL.text('<i id="cldot" class="c-dot"></i><span id="cltime">0:00</span>') : '') + clControls();
  },
  painted: () => { if (call.phase === 'live' || call.phase === 'ringing') paintLive(); },
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-pad],[data-padtab]'); if (!b) return;
  if ('padtab' in b.dataset) callRoom.tab = b.dataset.padtab; else callRoom.pad = !padOpen();
  const pad = $('#c-pad'); if (!pad) return;
  pad.classList.toggle('shut', !padOpen());
  pad.querySelectorAll('[data-padtab]').forEach(x => { const on = x.dataset.padtab === callRoom.tab; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
  pad.querySelectorAll('[data-tab]').forEach(x => { x.hidden = x.dataset.tab !== callRoom.tab; });
  ROOM.island();
});
