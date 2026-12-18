/* MAYBE trial · the call, as a professional video call. Only what the call looks like: js/call.js keeps the dialing, the voice, the
   script, the notes, the log and the call:ended contract, untouched. This file loads after it and replaces its drawing functions,
   keeping every id and data-* attribute that call.js reads or writes (#clst #cltime #clsig #cldot #clorbbox #clnote #clb #clctrls
   #clwf #clwi #clwt2 #cln #clnc #clwt #cltoast, [data-tid] .cl-bt, [data-call], [data-cout], [data-ptthold], form fields). */
const callRoom = { was: '', quietAt: 0 };

/* the controls, named, under the two tiles */
function clControls() {
  const live = call.phase === 'live', up = live || call.phase === 'ringing';
  if (!up) return `<div id="clctrls" hidden></div>`;
  const ptt = isLive() && live;
  return `<div id="clctrls" class="c-ctrls" role="group" aria-label="Call controls">
    ${ptt && call.ptt ? `<button class="p-tool on c-hold" data-ptthold>${ic('mic', 18)}<span>Hold to talk</span></button>` : ISL.tool(call.muted ? 'micoff' : 'mic', call.muted ? 'Unmute' : 'Mute', 'data-call="mute"', { on: call.muted, off: !live })}
    ${ISL.tool(call.held ? 'play' : 'pause', call.held ? 'Resume' : 'Hold', 'data-call="hold"', { on: call.held, off: !live })}
    ${ptt ? ISL.tool('hand', call.ptt ? 'Open microphone' : 'Push to talk', 'data-call="ptt"', { on: call.ptt }) : ''}
    ${ISL.tool('end', live ? 'End call' : 'Cancel', 'data-call="end"', { red: true })}</div>`;
}
/* after the call is logged: the next step of the hour, and the way back to the CRM */
function callNext() {
  const nx = PRO.next();
  return `${nx.href === '#crm' ? '' : '<a class="btn ghost" href="#crm">Back to the CRM</a>'}<a class="btn" href="${nx.href}">${nx.label}</a>`;
}

const cFacts = rows => `<dl class="p-facts">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
const cClean = s => esc(String(s).replace(/ · /g, ', ').replace(/"([^"]*)"/g, '“$1”'));
function cAccount() {
  const p = PR(), d = T.workspace.deals[CD().deal] || {};
  return `<section class="p-card c-acc"><header><h2>${esc(p.co)}</h2><span class="p-mut">${esc(d.stage || p.stage)}</span></header>${cFacts([['Contact', `${esc(p.name)}, ${esc(p.role)}`], ['Company', `${esc(d.industry || 'Company')}, ${p.size} people, ${esc(p.city)}`], ['Works with', esc(d.uses || 'Unknown')], ...(CL_CRM[call.pid] || []).map(([a, b]) => [cClean(a), cClean(b)])])}
    <details><summary>Product sheet</summary><ul>${['Capacity view: who is free when', T.company.price, T.company.trial, 'Imports a spreadsheet in five minutes', 'No time tracking, invoicing or task lists'].map(x => `<li>${esc(x)}</li>`).join('')}</ul></details></section>`;
}
function cNotes() {
  return `<section class="p-card c-notes"><header><h2>Your notes</h2><span class="p-mut" id="clnc">${call.notes.trim() ? call.notes.trim().split(/\s+/).length + ' words' : 'only you write these'}</span></header>
    <textarea id="cln" spellcheck="false" aria-label="Your notes" placeholder="Their tool, the problem, who decides, the next step">${esc(call.notes)}</textarea></section>`;
}
/* Katrin, privately */
function cKatrin() {
  return `<section class="p-card c-kat"><header>${av('katrin', 28)}<h2>Katrin Vogel</h2><span class="rm-ai">AI manager</span></header>
    <div id="clwt2" aria-live="polite">${call.whispers.map(w => w.me ? `<div class="bubble-me">${esc(w.x)}</div>` : `<div class="cl-kw"><b>Katrin</b> ${esc(w.x)}</div>`).join('')}${call.wPending ? '<div class="cl-kw cl-dots" id="cldots"><b>Katrin</b> <i></i><i></i><i></i></div>' : ''}</div>
    <form id="clwf" autocomplete="off"><input id="clwi" aria-label="Ask Katrin privately" maxlength="400" placeholder="Ask privately, ${esc(first())} can’t hear"><button aria-label="Send">${ic('send', 16)}</button></form></section>`;
}
const cTile = (who, id, name, sub, tag = '') => `<div class="p-tile ${who}">${av(id, who === 'them' ? 148 : 104)}<canvas data-wave="${who}" aria-hidden="true"></canvas>
    <footer role="none"><span><b>${esc(name)}</b>${tag}${sub ? `<small>${sub}</small>` : ''}</span><em data-state="${who}"></em></footer></div>`;

/* ---------- before the call. Opening this screen does not dial by itself: a call starts when you press Call, here or in the CRM
   (any button or link with data-dial). So looking around the top bar, or stepping through with [ and ], never starts one. ---------- */
const lobby = { go: '' };
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dial]'); if (b) lobby.go = b.dataset.dial; }, true);
const inLobby = () => call.phase === 'idle' && lobby.go !== call.pid;
function lobbyScreen() {
  const p = PR(), sample = !!document.body.dataset.sample;
  return `<div class="screen pro call lobby">${PRO.head(sample ? 'Live call' : `Live call ${CD().order} of 3: ${esc(p.name)}`, sample ? 'The three calls of the sample hour are done. This is where a candidate talks to an AI buyer, out loud.' : `${esc(p.role)} at ${esc(p.co)}. Nothing starts until you press Call.`)}
    <div class="c-lobby"><section class="p-card c-ready"><div class="c-who">${av(call.pid, 96)}<div><h2>${esc(p.name)} <span class="rm-ai">AI buyer</span></h2><p class="p-mut">${esc(p.role)}, ${esc(p.co)}. ${esc(CD().number)}</p></div></div>
      ${sample ? `<p class="c-say">A sample hour is loaded: its three calls are already finished and reviewed. To make a call yourself, start over first.</p>`
      : `<ul class="c-pre"><li>${ic('mic', 16)}Uses your microphone. Speak as you would on a real call.</li><li>${ic('rec', 16)}Recorded, with a transcript. Katrin, your AI manager, listens in.</li><li>${ic('phone', 16)}Each call can be made once.</li><li>${PRO.mark('lock')}No score after the call: your review comes after the hour.</li></ul>`}
      <footer>${sample ? `<button class="btn" data-mapdo="reset">Start over</button><a class="btn ghost" href="#results">Open the results</a>` : `<button class="btn" data-dial="${call.pid}">${ic('phone', 16)}Call ${esc(first())}</button><a class="btn ghost" href="#crm">Read the account in the CRM first</a>`}</footer></section>${cAccount()}</div></div>`;
}

function callScreen(arg) {
  clPick(arg);
  if (inLobby()) return lobbyScreen();
  const p = PR(), ph = call.phase, ended = ph === 'wrap' || ph === 'logged';
  if (ended) return wrapScreen();
  const head = PRO.head(`Live call ${CD().order} of 3: ${esc(p.name)}`, `${esc(p.role)} at ${esc(p.co)}. Talk as you would on a real call: the account, your notes and Katrin are on the right.`, `<ul class="p-status"><li><i id="cldot"></i><span id="clst">${statusText()}</span></li><li id="clsig">${ph === 'live' ? clSignal() : ''}</li><li>${ic('rec', 14)}Recorded</li><li>${av('katrin', 22)}Katrin is listening</li></ul>`);
  return `<div class="screen pro call cl-col ${ph}">${head}
    <div class="c-grid2"><div class="c-main">
      <div class="p-tiles">${cTile('them', call.pid, p.name, '', '<span class="rm-ai">AI buyer</span>')}${cTile('you', 'you', 'You', 'SDR, first day')}</div>
      <div class="c-bar"><span class="c-clock">Call time <b id="cltime">${ph === 'live' ? mmss(call.sec) : '0:00'}</b></span>${clControls()}</div>
      <section class="p-card c-talk"><header><h2>Live transcript</h2></header>
        <div class="cl-bubbles" id="clb" aria-live="polite" tabindex="0">${clLines().map(l => clBubble(l, false)).join('') || `<div class="cl-empty">${ph === 'ringing' || ph === 'idle' ? `Calling ${esc(first())} on ${esc(CD().number)}` : ''}</div>`}</div></section></div>
     <aside class="c-side">${cAccount()}${cNotes()}${cKatrin()}</aside></div>
    <div id="clorbbox" class="cl-orbbox" hidden></div>${noteHTML()}${call.toast && ph === 'live' ? toastHTML() : ''}</div>`;
}

/* ---------- after the call: the log on the left, what was said on the right ---------- */
function wrapScreen() {
  const f = call.form, p = PR(), stage0 = (T.workspace.deals[CD().deal] || {}).stage || 'Discovery', logged = call.phase === 'logged';
  const sel = (id, opts, v, ph) => `<select id="${id}"><option value="">${ph}</option>${opts.map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
  const blocked = call.blockedFor && T.prospects[call.blockedFor] ? `<p class="c-err">Log this call before you dial ${T.prospects[call.blockedFor].name.split(' ')[0]}.</p>` : '';
  const when = [f.date, f.time].filter(Boolean).map(esc).join(', ');
  const left = logged ? `<section class="p-card c-log" id="clwrap"><header><h2>Saved to ${esc(p.co)}</h2><span class="p-mut">${mmss(call.dur)} call</span></header>${cFacts([['Outcome', esc(f.outcome || 'None')], ['Next step', f.next && f.next !== 'None' ? `${esc(f.next)}${when ? `, ${when}` : ''}` : 'None'], ...(f.who ? [['Who joins', esc(f.who)]] : []), ['Deal stage', esc(f.stage || stage0)], ['Notes', esc(call.notes || 'None').replace(/\n/g, '<br>')]])}</section>`
    : `<section class="p-card c-log" id="clwrap"><header><h2>Log the call</h2><span class="p-mut">Saved to ${esc(p.co)}</span></header>${blocked}
      <fieldset><legend>What came out of it?</legend><div class="c-outs" role="radiogroup">${T.outcomes.map(o => `<button type="button" role="radio" aria-checked="${f.outcome === o}" class="${f.outcome === o ? 'on' : ''}" data-cout="${esc(o)}">${o}</button>`).join('')}</div></fieldset>
      <div class="c-form"><label><span>Next step</span>${sel('clnext', T.nextTypes, f.next, 'Choose')}</label><label><span>Date</span><input id="cldate" type="text" placeholder="Day, date" value="${esc(f.date || '')}"></label><label><span>Time</span><input id="cltimei" type="text" placeholder="hh:mm" value="${esc(f.time || '')}"></label>
       <label><span>Who joins</span><input id="clwho" type="text" placeholder="Names" value="${esc(f.who || '')}"></label><label class="w2"><span>Deal stage</span>${sel('clstage', T.stages, f.stage, `Unchanged (${stage0})`)}</label></div>
      <label class="c-nl"><span>Your notes</span><textarea id="cln" spellcheck="false">${esc(call.notes)}</textarea></label>${call.err ? `<p class="c-err" role="alert">${call.err}</p>` : ''}<span hidden id="clwt"></span>
      <footer class="c-logf"><button class="btn" data-call="log">Log call</button><span class="p-mut">Saves to ${esc(p.co)} in the CRM</span></footer></section>`;
  const k = CD().order, n = clNext(), last = logged && !n;
  const line = !logged ? 'The call has ended. Write it down now, while you remember it.' : call.pid === 'jonas' && !PRO.hour().met ? 'Katrin has asked for two minutes before your next call.' : n ? `Next in your queue: ${T.prospects[n].name}, ${T.prospects[n].co}.` : 'All three calls are logged.';
  const facts = PRO.facts([['done', `Call ${k} of 3 ${logged ? 'done' : 'ended'}, ${mmss(call.dur)}`], [logged ? 'done' : 'now', logged ? 'Logged in the CRM' : 'Log it in the CRM, below'], last ? ['done', 'Your review is ready'] : ['lock', 'Your review comes after the hour']], logged ? callNext() : '');
  return `<div class="screen pro call cl-col ended">${PRO.head(`Live call ${k} of 3: ${esc(p.name)}`, line + (last ? '' : ' There is no score now, on purpose: you get your review once the hour is over.'), `<ul class="p-status"><li><span id="clst">${statusText().replace(' · ', ', ')}</span></li><li>${ic('rec', 14)}Recording saved</li></ul>`)}
    ${facts}<div class="c-grid2 even">${left}<section class="p-card c-talk"><header><h2>Transcript</h2><span class="p-mut">${mmss(call.dur)}</span></header><div class="cl-bubbles" tabindex="0">${clLines().map(l => clBubble(l, false)).join('')}</div></section></div></div>`;
}

/* who is talking, and how loud: read from what call.js already publishes on #clorbbox */
function callVoice() {
  const box = $('#clorbbox');
  if (call.phase !== 'live' || !box) return { who: call.phase === 'ringing' ? 'ring' : 'listen', level: 0 };
  const c = box.classList; if (c.contains('held')) return { who: 'away', level: 0 };
  const on = c.contains('them') ? 'them' : c.contains('you') ? 'you' : '';
  if (on) callRoom.was = on, callRoom.quietAt = performance.now();
  else return { who: callRoom.was === 'you' && performance.now() - callRoom.quietAt < 6000 ? 'think' : 'listen', level: 0 };
  return { who: on, level: isLive() ? Math.min(1, (parseFloat(box.style.getPropertyValue('--lvl')) || 0) * 1.5) : ROOM.fake(performance.now() / 1000) };
}

const clEnter0 = SCREENS.call.enter, clClick0 = SCREENS.call.click;
Object.assign(SCREENS.call, {
  render: callScreen, tone: 'paper', voice: callVoice,
  island: () => '',
  enter(arg) { clPick(arg); if (inLobby()) return; lobby.go = ''; clEnter0(arg); },
  click(t, ds) { if ('dial' in ds && t.closest('.lobby') && call.phase === 'idle') { route(); return true; } return clClick0(t, ds); },
});
