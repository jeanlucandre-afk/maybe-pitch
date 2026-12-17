/* MAYBE trial · onboarding screen. Shares globals from js/core.js.
   Day one at Plotline: a short message from Katrin, the one-pager, how today works, Sam's handover, a mic check.
   The candidate sees a normal first morning. What they do here is logged silently with track() for the employer. */
/* ================= ONBOARDING ================= */
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; /* shared: call.js, debrief.js */

const onb = {
  step: 0, seen: 0, t0: Date.now(), stepAt: Date.now(),
  vid: { t: 0, playing: false, started: false, ended: false, cc: true, pauses: 0, watched: 0, logged: false },
  depth: 0, dm: [], dmSeeded: false, quiz: null, quizAt: 0,
  consent: false, open: null, opened: [], mic: 'idle',
};
const ONB_STEPS = ['Welcome', 'One-pager', 'How today works', 'Your accounts', 'Mic check'];

/* Katrin's welcome message: seven recorded lines, audio/katrin-welcome-1..7.mp3, played once, pause and captions only.
   VAUDIO: [seconds of the recording, [second in it, caption, what she shows on screen], ...]. The captions are her exact words. */
const VGAP = .15; /* between two recordings (each already ends with a short silence) */
const VAUDIO = [
  [5.06, [0, 'Hi, I\'m Katrin. I lead sales at Plotline, and from today you\'re on my team.', 0]],
  [7.9, [0, 'We sell to agencies that still plan their people in spreadsheets.', 1], [4.05, 'So they book the same person twice, and find out too late.', 1]],
  [7.07, [0, 'Sam just moved teams, so three of his accounts are yours now: Jonas, Aylin and Tom.', 2]],
  [6.02, [0, 'Your job today isn\'t to close. Find out what double-booking costs them, then book a demo.', 2]],
  [4.04, [0, 'I\'ll listen in, and we\'ll talk for two minutes after your first call.', 3]],
  [4.41, [0, 'Stuck? Message me. Everyone here asks, all the time.', 3]],
  [5.82, [0, 'We record the hour so I can give you proper feedback afterwards. Good luck.', 3]],
];
const VSTART = VAUDIO.map((_, i) => VAUDIO.slice(0, i).reduce((t, a) => t + a[0] + VGAP, 0)); /* when each recording begins */
const VLEN = Math.round(VSTART[VAUDIO.length - 1] + VAUDIO[VAUDIO.length - 1][0]);
const VLINES = VAUDIO.flatMap(([, ...caps], i) => caps.map(([at, x, card]) => [VSTART[i] + at, x, card])); /* [start second, caption, card] */

/* One <audio> for the seven files (phones only let the element you touched play). The recording sets the time; if a file is
   missing or will not play, the clock takes over and the captions go on. i: the recording, at: seconds into it. */
const kv = { el: null, src: [], gone: [], i: 0, at: 0, loaded: -1, stuck: 0, last: 0 };
function kvLoad() {
  if (kv.src.length) return;
  VAUDIO.forEach((_, i) => {
    kv.src[i] = `audio/katrin-welcome-${i + 1}.mp3`;
    fetch(kv.src[i]).then(r => r.ok ? r.blob() : Promise.reject()).then(b => { kv.src[i] = URL.createObjectURL(b); }).catch(() => { kv.gone[i] = true; });
  });
}
function kvPlay() {
  const i = kv.i; kv.last = performance.now(); kv.stuck = 0;
  if (kv.gone[i] || kv.at >= VAUDIO[i][0]) return;
  if (!kv.el) { kv.el = new Audio(); kv.el.addEventListener('error', () => { if (kv.loaded >= 0) kv.gone[kv.loaded] = true; }); }
  if (kv.loaded !== i) { kv.loaded = i; kv.el.src = kv.src[i] || `audio/katrin-welcome-${i + 1}.mp3`; }
  if (Math.abs(kv.el.currentTime - kv.at) > .3) kv.el.currentTime = kv.at;
  kv.el.play().catch(e => { if (e.name !== 'AbortError') kv.gone[i] = true; });
}
const kvStop = () => { if (kv.el && !kv.el.paused) kv.el.pause(); };
/* moves her message on and returns true when it is over */
function kvStep() {
  const now = performance.now(), dt = Math.min(1.2, (now - kv.last) / 1000), d = VAUDIO[kv.i][0]; kv.last = now;
  if (kv.loaded === kv.i && !kv.gone[kv.i] && kv.at < d) {
    const t = kv.el.ended ? d : kv.el.currentTime;
    if (t > kv.at) { kv.at = t; kv.stuck = 0; } else if ((kv.stuck += dt) > 2) { kv.gone[kv.i] = true; kvStop(); }
  } else kv.at += dt;
  onb.vid.watched = onb.vid.t = Math.min(VLEN, VSTART[kv.i] + Math.min(kv.at, d)); // no seeking: where she is, is what was watched
  if (kv.at < d + VGAP) return false;
  if (kv.i === VAUDIO.length - 1) { onb.vid.watched = onb.vid.t = VLEN; kvStop(); return true; }
  kv.i++; kv.at = 0; kvPlay(); return false;
}
const VCARDS = [
  `<div class="onb-vc-k">Plotline</div><div class="onb-vc-h">Know who is free when.</div><div class="mut">Capacity planning for agencies. Berlin, 40 people.</div>`,
  `<div class="onb-vc-k">Who we sell to</div><div class="onb-vc-h">Agencies, 8 to 80 people, planning in sheets</div>${['Design studios', 'Event agencies', 'Architecture firms'].map(x => `<div class="row onb-vc-li">${ic('check', 15)}${x}</div>`).join('')}`,
  `<div class="onb-vc-k">Your morning</div><div class="onb-vc-h">Three accounts. Find the pain, book the demo.</div>${['Kranich Studio', 'Brightside Events', 'Nordlicht Architects'].map(x => `<div class="row onb-vc-li">${ic('bld', 15)}${x}</div>`).join('')}`,
  `<div class="onb-vc-k">How we'll work</div><div class="onb-vc-h">I listen. Then one thing to change.</div><div class="mut">Two minutes after call 1. #sales-floor any time.</div>`,
];

/* Today's calendar (company time). */
const ONB_AGENDA = [
  ['09:30', 'Onboarding', 'Katrin\'s message, one-pager, accounts', 'now'],
  ['09:45', 'Call block', 'Kranich Studio, Brightside Events, Nordlicht Architects'],
  ['~09:55', '1:1 with Katrin', '2 minutes, right after call 1'],
  ['10:30', 'Wrap up', 'Every call logged in the CRM'],
];
const ONB_TOOLS = [['bld', 'Plotline CRM', 'Accounts, notes, deal stages'], ['phone', 'Dialer', 'Built into the CRM'], ['chat', '#sales-floor', 'You and Katrin'], ['inbox', 'Inbox', 'Prospect replies land here']];

/* Sam's handover: only what a real CRM handoff would hold. */
const ONB_SAM = { name: 'Sam Becker', role: 'Account Executive · was SDR until Friday' };
const ONB_HANDOFF = {
  jonas: { last: 'Call attempt, no answer', when: 'Dec 9', status: 'Discovery', src: 'Webinar sign-up', note: 'Came in through our webinar on planning bigger teams. In November he told me they\'re fine with sheets and to try again after their busy season. That\'s over now.' },
  aylin: { last: 'Email opened', when: 'Dec 11', status: 'Contacted', src: 'Outbound list', note: 'COO, very busy, picks up before 10 if at all. They run a lot of events at once with freelancers. I never got past her assistant.' },
  tom: { last: 'Newsletter sign-up', when: 'Nov 28', status: 'Lead', src: 'Architecture meetup', note: 'Founder of a small studio, does the planning himself. Friendly at the meetup. Not contacted yet.' },
};

const onbClock = () => { const m = 30 + Math.floor((Date.now() - onb.t0) / 60000); return `09:${String(Math.min(m, 59)).padStart(2, '0')}`; };
const onbSince = t => Math.round((Date.now() - t) / 1000);

/* ---------- Katrin DM (persists across steps) ---------- */
const dmItem = m => `<div data-mid="${m.id}">${m.me ? `<div class="bubble-me in">${m.x}</div>` : mgrMsg(m.x, m.t, 'in')}</div>`;
function dmPanel(placeholder = 'Reply to Katrin…') {
  return `<div class="panel onb-dm"><div class="row onb-dm-h">${av('katrin', 26)}<b>Katrin Vogel</b>${AI}<span class="dot" style="background:var(--live);margin-left:auto"></span><span class="mut" style="font-size:12px">online</span></div>
   <div id="onb-dm" class="onb-dm-list" aria-live="polite">${onb.dm.map(dmItem).join('')}</div>
   <form id="onb-dmf" autocomplete="off" class="row onb-dm-f"><input id="onb-dmi" aria-label="Message Katrin" placeholder="${placeholder}"><button class="btn" aria-label="Send">${ic('send', 15)}</button></form></div>`;
}
/* Katrin's messages arrive after a typing indicator. A message is stored at once, so a re-render never loses it. */
let dmSeq = 0;
function dmPush(m, delay = 0) {
  m.id = ++dmSeq;
  const show = () => { const list = $('#onb-dm'); if (!list || list.querySelector(`[data-mid="${m.id}"]`)) return; list.querySelectorAll('.onb-typing').forEach(x => x.remove()); list.insertAdjacentHTML('beforeend', dmItem(m)); list.scrollTop = 1e6; };
  if (m.me) { onb.dm.push(m); show(); return; }
  later(() => {
    onb.dm.push(m);
    const list = $('#onb-dm'); if (!list) return;
    list.insertAdjacentHTML('beforeend', `<div class="msg onb-typing in">${av('katrin', 30)}<div class="onb-dots" aria-label="Katrin is typing"><i></i><i></i><i></i></div></div>`); list.scrollTop = 1e6;
    later(() => { show(); dmToast(m); }, 1100 + Math.min(m.x.length * 12, 1400));
  }, delay);
}
/* Slack-style ping when Katrin writes and the thread is off screen (narrow layouts, long doc). */
function dmToast(m) {
  const list = $('#onb-dm'); if (!list) return; const r = list.getBoundingClientRect();
  if (r.top < innerHeight - 40 && r.bottom > 60 || document.activeElement === $("#onb-dmi")) return;
  const old = $('#onb-toast'); if (old) old.remove();
  document.body.insertAdjacentHTML('beforeend', `<button id="onb-toast" class="toast onb-toast panel">${av('katrin', 28)}<span><b>Katrin</b> <span class="mut">${m.x.length > 64 ? m.x.slice(0, 62) + '…' : m.x}</span></span></button>`);
  track('manager.toast', { offscreen: true });
}
const KATRIN_REPLY = 'Good question. Short answer: check Sam\'s notes in the CRM first, they\'ll tell you more than I can. Bring the rest to our 1:1.';

/* ---------- steps ---------- */
function onbHead() {
  const s = onb.step;
  return `<div class="onb-head"><div class="row" style="gap:8px;flex-wrap:wrap">${logo()}<b>MAYBE</b><span class="dim">/</span><span style="font-size:16px">${plot()}</span><span class="mut onb-sub">Day 1 · onboarding</span></div>
   <nav class="onb-steps" aria-label="Onboarding steps">${ONB_STEPS.map((x, i) => `<button class="chip ${i === s ? 'on' : ''} ${i < s ? 'done' : ''}" data-step="${i}" ${i > onb.seen ? 'disabled' : ''} ${i === s ? 'aria-current="step"' : ''}>${i < s ? ic('check', 13) : `<span class="mono">${i + 1}</span>`}<span class="lbl">${x}</span></button>`).join('')}</nav>
   <span class="mono mut onb-clock" title="Plotline office time">${ic('clock', 13)} Tue 16 Dec · <span id="onb-clock">${onbClock()}</span></span></div>`;
}

function stepWelcome() {
  const v = onb.vid, li = VLINES.findLastIndex(l => v.t >= l[0]), line = VLINES[Math.max(li, 0)];
  return `<div class="split onb-body" style="--cols:minmax(0,1fr) 360px">
   <main class="onb-col">
    <div class="row onb-from">${av('katrin', 40)}<div><h1 class="h1">Welcome to Plotline</h1><div class="mut" style="font-size:13px">Video message from <b style="color:var(--ink);font-weight:500">${T.manager.name}</b>, ${T.manager.role.split(' · ')[0]} · sent 08:58</div></div></div>
    <div class="video onb-video ${v.playing ? 'playing' : ''}" id="vid">
     <div class="onb-cam">${av('katrin', 0, 'width:100%;height:100%;border-radius:0')}</div>
     <div class="${v.started ? '' : 'in'}" id="vcard">${VCARDS[line[2]]}</div>
     <span class="chip onb-ai">${ic('video', 13)} AI-generated · Katrin is an AI manager</span>
     <div class="onb-capwrap" ${v.cc && v.started ? '' : 'hidden'}><span class="cap" id="cap">${line[1]}</span></div>
     ${!v.started ? `<button class="onb-bigplay" id="vstart" aria-label="Play Katrin's message">${ic('play', 26)}<span>Play message · <span class="mono">${fmt(VLEN)}</span></span></button>` : ''}
     ${v.ended ? `<div class="onb-ended in"><div class="row" style="gap:10px">${ic('check', 16)} You watched Katrin's message</div><div class="mut" style="font-size:13px">Next up: the one-pager she mentioned.</div></div>` : ''}
     <div class="onb-ctrl">
      <button id="vplay" aria-label="${v.playing ? 'Pause' : 'Play'}" ${v.ended ? 'disabled' : ''}>${ic(v.playing ? 'pause' : 'play', 16)}</button>
      <span class="mono" id="vtime">${fmt(v.t)} / ${fmt(VLEN)}</span>
      <div class="prog onb-prog" aria-hidden="true"><i id="vbar" style="width:${v.t / VLEN * 100}%"></i></div>
      <button id="vcc" class="onb-cc ${v.cc ? 'on' : ''}" aria-pressed="${v.cc}" aria-label="Captions">CC</button></div>
    </div>
    <div class="onb-transcriptnote mut">${ic('note', 14)} Captions are on by default. This message plays once; you can pause it.</div>
   </main>
   <aside class="onb-col">
    ${dmPanel()}
    <div class="panel onb-pad"><div class="row" style="margin-bottom:8px"><span class="label">Today</span><span class="mono dim" style="margin-left:auto;font-size:12px">Tue 16 Dec</span></div>
     ${ONB_AGENDA.map(([tm, a, b, now]) => `<div class="onb-ag ${now ? 'now' : ''}"><span class="mono">${tm || '·'}</span><div><div style="font-weight:500">${a}${now ? ' <span class="onb-now">now</span>' : ''}</div><div class="mut" style="font-size:12.5px">${b}</div></div></div>`).join('')}</div>
    <div class="row onb-actions" style="margin-top:0"><button class="btn" style="flex:1" data-next ${v.ended ? '' : 'disabled'}>${v.ended ? 'Next: one-pager' : 'Watch Katrin\'s message to continue'}</button></div>
   </aside></div>`;
}

function stepOnePager() {
  const pains = [['The pain', 'Agencies double-book people and find out too late: a missed deadline, a lost weekend, a freelancer paid twice.'], ['What Plotline does', 'One capacity view: who is free when, across every project. Imports a spreadsheet in about five minutes.'], ['Who buys', 'Head of Ops or COO, often with the founder. 8 to 80 people.'], ['Price', `${T.company.price}. ${T.company.trial}, no card needed.`], ['What we don\'t do', 'No time tracking, no invoicing. If they need that, say so. Don\'t stretch it.']];
  return `<div class="split onb-body onb-doccols" style="--cols:minmax(0,820px) 360px">
   <main class="onb-col">
    <article class="panel onb-doc" id="onb-doc">
     <div class="row onb-doc-bar">${ic('note', 15)}<span class="mut">Sales › Enablement ›</span><b>One-pager</b><span class="pv" style="margin-left:auto">Made-up company for this trial</span></div>
     <div class="onb-doc-in">
      <h1 class="h1">Plotline in one page</h1>
      <div class="row mut onb-meta">${av('katrin', 20)}<span>Last edited by Katrin Vogel · Dec 12 · <span class="mono">3</span> min read</span></div>
      <figure class="onb-shot"><div class="row" style="justify-content:space-between;font-size:13px;margin-bottom:10px">${plot()}<span class="mut">Capacity · week 51</span></div>
       ${[['Ana', 0, [[0, 40], [45, 30]]], ['Ben', 1, [[0, 80], [60, 35]]], ['Cleo', 0, [[10, 50]]], ['Dev', 0, [[30, 45]]], ['Eli', 0, [[0, 25], [55, 40]]]].map(([n, bad, b], r) => `<div class="row onb-cap-row"><span>${n}</span><div>${b.map(([l, w], k) => `<i class="${bad ? 'bad' : ''}" style="left:${l}%;width:${w}%;animation-delay:${200 + r * 70 + k * 40}ms"></i>`).join('')}</div></div>`).join('')}
       <figcaption>Ben is double-booked Tuesday to Wednesday. In a spreadsheet nobody sees it until Tuesday.</figcaption></figure>
      ${pains.map(([a, b]) => `<section class="onb-sec"><h2>${a}</h2><p>${b}</p></section>`).join('')}
      <section class="onb-sec"><h2>What you'll hear</h2><ul><li>"We're fine with spreadsheets."</li><li>"We tried a tool once. Nobody updated it."</li><li>"Send me an email."</li></ul><p class="mut">Don't argue. Ask what happened last time.</p></section>
     </div></article>
   </main>
   <aside class="onb-col">${dmPanel()}
    <div class="row onb-actions"><button class="btn ghost" data-prev>Back</button><button class="btn" style="flex:1" data-next>Next: how today works</button></div></aside></div>`;
}

function stepToday() {
  return `<div class="onb-body onb-narrow">
   <div><div class="label">Before you start</div><h1 class="h1">How today works</h1></div>
   <div class="onb-grid2">
    <div class="panel onb-pad"><div class="label" style="margin-bottom:8px">What a good first hour looks like</div>
     ${[['Find the pain before you pitch', 'Ask how they plan today and what it cost them last time.'], ['End every call with a next step', 'A time, a date, and who joins.'], ['Write it down', 'Notes and stage in the CRM after each call, in your own words.']].map(([a, b], i) => `<div class="onb-li in" style="animation-delay:${i * 90}ms"><span class="mono acc">${i + 1}</span><div><div style="font-weight:500">${a}</div><div class="mut" style="font-size:13.5px">${b}</div></div></div>`).join('')}
     <div class="mut" style="font-size:13px;margin-top:10px">Katrin: "Nobody books two demos on day one. I care more about how you get there."</div></div>
    <div class="panel onb-pad"><div class="label" style="margin-bottom:8px">Tools you'll use</div>
     ${ONB_TOOLS.map(([i, a, b]) => `<div class="onb-tool">${ic(i, 17)}<div><div style="font-weight:500">${a}</div><div class="mut" style="font-size:13px">${b}</div></div></div>`).join('')}</div>
   </div>
   <div class="panel onb-pad onb-consent">
    <div class="row" style="gap:10px;align-items:flex-start">${ic('mic', 18)}<div style="flex:1"><div style="font-weight:600">This hour is recorded and reviewed</div>
     <p class="mut">Your calls, notes and messages are recorded. People at Plotline review them, with help from AI, and you get written feedback afterwards. Not during. Katrin and the prospects are AI and will say so if you ask. Never evaluated: accent, voice, looks, personality type.</p></div></div>
    <button class="onb-check ${onb.consent ? 'on' : ''}" role="checkbox" aria-checked="${onb.consent}" id="onb-consent"><span class="box">${onb.consent ? ic('check', 13) : ''}</span>I understand the hour is recorded and reviewed</button>
   </div>
   <div class="row onb-actions"><button class="btn ghost" data-prev>Back</button><button class="btn" style="margin-left:auto" data-next ${onb.consent ? '' : 'disabled'}>Next: your accounts</button></div></div>`;
}

function stepAccounts() {
  const rows = Object.values(T.prospects).map((p, i) => {
    const h = ONB_HANDOFF[p.id] || {}, open = onb.open === p.id;
    return `<div class="onb-acct ${onb.opened.length ? '' : 'in'} ${open ? 'open' : ''}" style="animation-delay:${i * 80}ms">
     <button class="onb-acct-row" data-acct="${p.id}" aria-expanded="${open}">
      ${av(p.id, 36)}<div class="onb-acct-who"><div><b>${p.co}</b></div><div class="mut">${p.name} ${AI} · ${p.role}</div></div>
      <div class="onb-acct-f mut"><span>${p.city}</span><span class="mono">${p.size} people</span></div>
      <div class="onb-acct-f"><span class="chip">${h.status || p.stage}</span><span class="mut" style="font-size:12.5px">${h.last} · ${h.when}</span></div>
      ${ic('right', 16, `transform:rotate(${open ? 90 : 0}deg);transition:transform .2s;color:var(--dim)`)}</button>
     ${open ? `<div class="onb-acct-more"><div class="onb-note"><div class="row" style="gap:8px;font-size:12.5px"><span class="onb-ini">SB</span><b>Sam's note</b><span class="mut">· handed over Friday</span></div><p>"${h.note}"</p></div>
      ${[['Source', h.src], ['Phone', `<span class="mono">${p.phone}</span>`], ['Email', p.email]].map(([a, b]) => `<div class="kv"><span>${a}</span>${b}</div>`).join('')}
      <div class="mut" style="font-size:12.5px;margin-top:8px">Full history, emails and website visits are in the CRM.</div></div>` : ''}
    </div>`;
  }).join('');
  return `<div class="onb-body onb-narrow">
   <div><div class="label">Handover</div><h1 class="h1">Your accounts for today</h1></div>
   <div class="panel onb-pad onb-sam"><div class="row" style="gap:10px;align-items:flex-start"><span class="onb-ini lg">SB</span><div><div style="font-size:13px"><b>${ONB_SAM.name}</b> <span class="mut">· ${ONB_SAM.role}</span></div>
    <p style="margin:4px 0 0">Hi! These three are yours now. My notes are below and in the CRM. Kranich looked warm last week, the others less so. Shout if anything's unclear, I'm two desks over.</p></div></div></div>
   <div class="panel onb-accts"><div class="onb-acct-hd mut"><span></span><span>Account · contact</span><span>Location</span><span>Status · last activity</span><span></span></div>${rows}</div>
   <div class="row onb-actions"><span class="mut" style="font-size:13px">Owner changed to you in the CRM.</span><button class="btn ghost" style="margin-left:auto" data-prev>Back</button><button class="btn" data-next>Next: mic check</button></div></div>`;
}

function stepMic() {
  const m = onb.mic;
  const msg = { idle: 'Click test, then say "Hi Katrin, I\'m ready".', asking: 'Allow microphone access in your browser.', testing: 'Listening… say "Hi Katrin, I\'m ready".', quiet: 'We couldn\'t hear you. Check your input device and try again.', denied: 'Microphone access is blocked. Allow it in your browser\'s site settings, then try again.', none: 'No microphone found. Plug in a headset and try again.', ok: 'Level good. You\'re ready.' }[m] || '';
  return `<div class="onb-body onb-micwrap">
   <div class="panel onb-mic">
    <div class="label">Last thing</div><h1 class="h1">Check your headset</h1>
    <p class="mut" style="margin:0">Your calls go through the dialer in the CRM. We only check the level here; nothing is recorded yet.</p>
    <div class="onb-lvl ${m}" id="onb-lvl" aria-hidden="true">${Array.from({ length: 28 }, () => '<i></i>').join('')}</div>
    <div class="row" style="gap:8px;flex-wrap:wrap;justify-content:center"><span class="chip">${ic('mic', 13)} <span id="onb-micname">${onb.micName ? esc(onb.micName) : 'Default microphone'}</span></span>
     ${m === 'ok' ? `<span class="chip in" style="color:var(--ok);border-color:currentColor">${ic('check', 13)} Level good</span>` : ''}</div>
    <div class="mut" style="font-size:13px" role="status">${msg}</div>
    ${m !== 'ok' ? `<button class="btn ghost" id="onb-mictest" ${m === 'testing' || m === 'asking' ? 'disabled' : ''}>${ic('mic', 15)} ${m === 'testing' ? 'Listening…' : m === 'idle' || m === 'asking' ? 'Test microphone' : 'Try again'}</button>` : ''}
    <div class="row onb-actions" style="width:100%"><button class="btn ghost" data-prev>Back</button><button class="btn" style="flex:1" id="onb-start" ${m === 'ok' ? '' : 'disabled'}>Start the hour · <span class="mono">60:00</span></button></div>
    <div class="dim" style="font-size:12px">The clock starts when you click. Katrin will message you in #sales-floor.</div>
   </div></div>`;
}
/* real microphone level check: needs ~1 s of speech above the noise floor within 8 s */
function onbMicStop() { const k = onb.micKit; if (!k) return; cancelAnimationFrame(k.raf); clearTimeout(k.to); k.stream.getTracks().forEach(t => t.stop()); k.ctx.close().catch(() => { }); onb.micKit = null; }
async function onbMicTest() {
  onbMicStop();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { onb.mic = 'none'; track('mic.test', { result: 'unsupported' }); render(); return; }
  onb.mic = 'asking'; render();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { onb.mic = e && e.name === 'NotFoundError' ? 'none' : 'denied'; track('mic.test', { result: onb.mic }); render(); return; }
  const tr = stream.getAudioTracks()[0]; onb.micName = (tr && tr.label) || 'Default microphone';
  const ctx = new (window.AudioContext || window.webkitAudioContext)(); const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize), t0 = performance.now();
  let voiced = 0, last = t0, peak = 0;
  onb.mic = 'testing'; render();
  const kit = onb.micKit = { stream, ctx, raf: 0, to: 0 };
  const finish = ok => { const secs = Math.round((performance.now() - t0) / 100) / 10; onbMicStop(); onb.mic = ok ? 'ok' : 'quiet'; track('mic.test', { result: onb.mic, device: onb.micName, secs, peak: Math.round(peak * 100) / 100 }); render(); };
  kit.to = setTimeout(() => finish(false), 8000);
  const loop = now => {
    an.getByteTimeDomainData(buf); let sum = 0; for (const b of buf) { const x = (b - 128) / 128; sum += x * x; }
    const rms = Math.sqrt(sum / buf.length), lvl = Math.min(1, rms * 6); peak = Math.max(peak, lvl);
    if (lvl > .12) voiced += now - last; last = now;
    const bars = document.querySelectorAll('#onb-lvl i');
    bars.forEach((el, i) => { const c = Math.abs(i - (bars.length - 1) / 2) / (bars.length / 2); el.style.transform = `scaleY(${Math.max(.08, lvl * (1 - c * .7) * (0.75 + Math.random() * .5))})`; });
    if (voiced > 1000) return finish(true);
    kit.raf = requestAnimationFrame(loop);
  };
  kit.raf = requestAnimationFrame(loop);
}

function onboarding() {
  const body = [stepWelcome, stepOnePager, stepToday, stepAccounts, stepMic][onb.step]();
  return `<div class="screen onb">${onbHead()}${body}</div>`;
}

/* ---------- video: plays once, no seeking ---------- */
function vidLog() {
  const v = onb.vid; if (v.logged) return;
  v.logged = true; track('video.watch', { watched: Math.round(v.watched), of: VLEN, pauses: v.pauses, cc: v.cc, finished: v.ended });
}
function onbVideoTick() {
  if (parseRoute()[0] !== 'onboarding' || onb.step !== 0) return;
  const v = onb.vid;
  if (v.playing) {
    if (kvStep()) { v.playing = false; v.ended = true; track('video.end', { pauses: v.pauses }); vidLog(); render(); return; }
  }
  const bar = $('#vbar'), tm = $('#vtime'); if (bar) bar.style.width = (v.t / VLEN * 100) + '%'; if (tm) tm.textContent = `${fmt(v.t)} / ${fmt(VLEN)}`;
  const li = VLINES.findLastIndex(l => v.t >= l[0]), cap = $('#cap'), card = $('#vcard');
  if (cap && cap.textContent !== VLINES[li][1]) { cap.textContent = VLINES[li][1]; cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in'); }
  if (card && card.dataset.i !== String(VLINES[li][2])) { card.dataset.i = VLINES[li][2]; card.innerHTML = VCARDS[VLINES[li][2]]; card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); }
  later(onbVideoTick, 100);
}

/* ---------- step lifecycle ---------- */
function onbLeaveStep() { onbMicStop();
  const secs = onbSince(onb.stepAt), s = onb.step;
  track('doc.step', { step: ONB_STEPS[s], secs });
  if (s === 0) { if (onb.vid.playing) { onb.vid.playing = false; kvStop(); } if (!onb.vid.ended) track('video.skip', { at: Math.round(onb.vid.t), of: VLEN }); vidLog(); }
  if (s === 1) { track('doc.read', { secs, depth: onb.depth }); if (onb.quizAt && onb.quiz === null) track('quiz.skipped', { secs: onbSince(onb.quizAt) }); }
  if (s === 3) track('doc.handoff.read', { opened: onb.opened.slice(), secs });
}
function onbGoStep(n) {
  if (n === onb.step || n < 0 || n >= ONB_STEPS.length) return;
  const tt = $('#onb-toast'); if (tt) tt.remove();
  onbLeaveStep(); onb.step = n; onb.seen = Math.max(onb.seen, n); onb.stepAt = Date.now(); route();
}
function onbClockTick() {
  if (parseRoute()[0] !== 'onboarding') return;
  const c = $('#onb-clock'); if (c) c.textContent = onbClock();
  later(onbClockTick, 15000);
}

SCREENS.onboarding = {
  render: onboarding,
  enter() {
    onb.stepAt = Date.now(); later(onbClockTick, 15000);
    if (onb.step === 0) {
      kvLoad(); if (onb.vid.playing) kvPlay();
      later(onbVideoTick, 100);
      if (!onb.dmSeeded) { onb.dmSeeded = true; dmPush({ x: 'Welcome! Glad you\'re here. Watch my message first, it\'s about a minute.', t: '09:30' }, 900); }
    }
    if (onb.step === 1 && onb.quizAt === 0) {
      later(() => { onb.quizAt = Date.now(); track('quiz.shown'); dmPush({ x: 'Quick one while you read: an agency owner says "we already use a task tool". In one sentence, what does Plotline do that a task tool doesn\'t?', t: onbClock() }); $('#onb-dmi') && ($('#onb-dmi').placeholder = 'Your answer, one sentence…'); }, 7000);
    }
  },
  click(t, ds) {
    if ('step' in ds) { if (+ds.step > 0 && !onb.vid.ended) return true; onbGoStep(+ds.step); }
    else if ('next' in ds) { if (onb.step === 0 && !onb.vid.ended) return true; onbGoStep(onb.step + 1); }
    else if ('prev' in ds) onbGoStep(onb.step - 1);
    else if (t.id === 'onb-toast') { t.remove(); track('manager.toast.open'); const f = $('#onb-dmf'); if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); later(() => $('#onb-dmi') && $('#onb-dmi').focus({ preventScroll: true }), 500); } }
    else if (t.id === 'vstart') { const v = onb.vid; v.started = true; v.playing = true; kvPlay(); track('video.play', { at: 0, afterSecs: onbSince(onb.stepAt) }); render(); }
    else if (t.id === 'vplay') { const v = onb.vid; if (v.ended) return true; v.playing = !v.playing; if (!v.started) v.started = true; else if (!v.playing) v.pauses++; if (v.playing) kvPlay(); else kvStop(); track(v.playing ? 'video.play' : 'video.pause', { at: Math.round(v.t) }); render(); }
    else if (t.id === 'vcc') { onb.vid.cc = !onb.vid.cc; track('video.cc', { on: onb.vid.cc }); render(); }
    else if (t.id === 'onb-consent') { onb.consent = !onb.consent; track('doc.consent', { on: onb.consent, secs: onbSince(onb.stepAt) }); render(); }
    else if ('acct' in ds) { const id = ds.acct; onb.open = onb.open === id ? null : id; if (onb.open && !onb.opened.includes(id)) onb.opened.push(id); if (onb.open) track('doc.handoff.open', { account: id }); render(); }
    else if (t.id === 'onb-mictest') { onbMicTest(); }
    else if (t.id === 'onb-start') { onbMicStop(); onbLeaveStep(); track('hour.start', { onboardingSecs: onbSince(onb.t0), accountsOpened: onb.opened.length, quiz: onb.quiz !== null, video: Math.round(onb.vid.watched) }); location.hash = 'crm'; }
    else return false;
    return true;
  },
  submit(e) {
    if (e.target.id !== 'onb-dmf') return false;
    e.preventDefault();
    const inp = $('#onb-dmi'), v = (inp.value || '').trim(); if (!v) return true;
    inp.value = '';
    dmPush({ me: 1, x: esc(v) });
    if (onb.step === 1 && onb.quizAt && onb.quiz === null) {
      onb.quiz = v; track('quiz.answer', { text: v, chars: v.length, secs: onbSince(onb.quizAt) });
      inp.placeholder = 'Reply to Katrin…';
      dmPush({ x: 'Thanks. Keep that sentence handy, you\'ll want it with Jonas.', t: onbClock() }, 300);
    } else {
      track('manager.message', { text: v, where: 'onboarding-' + ONB_STEPS[onb.step] });
      dmPush({ x: KATRIN_REPLY, t: onbClock() }, 300);
    }
    return true;
  },
};
/* paste into onboarding fields can mean outside help: log it quietly */
/* how far down the one-pager they actually read (0 to 100) */
addEventListener('scroll', () => {
  if (parseRoute()[0] !== 'onboarding' || onb.step !== 1) return;
  const d = $('#onb-doc'); if (!d) return; const r = d.getBoundingClientRect();
  onb.depth = Math.max(onb.depth, Math.min(100, Math.round((innerHeight - r.top) / r.height * 100)));
}, { passive: true });
document.addEventListener('paste', e => { if (e.target.closest && e.target.closest('.onb')) track('clipboard.paste', { where: 'onboarding', chars: (e.clipboardData && e.clipboardData.getData('text') || '').length }); });
addEventListener('hashchange', () => { const tt = document.getElementById('onb-toast'); if (tt && parseRoute()[0] !== 'onboarding') tt.remove(); });
addEventListener('hashchange', () => { if (!location.hash.startsWith('#onboarding')) { onbMicStop(); kvStop(); } });
