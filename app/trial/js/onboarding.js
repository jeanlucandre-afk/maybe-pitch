/* MAYBE trial · the welcome, as a room. Shares globals from js/core.js and js/rooms.js.
   Katrin stands in front of you and talks; what she names turns up beside her. Then three things to do before the first call,
   each on a sheet over the room: the one-pager, the three accounts, the recording notice and the microphone.
   The candidate sees a normal first morning. What they do here is logged silently with track() for the employer. */
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; /* shared: call.js, debrief.js */

/* step: 0 her message, 1 the one-pager, 2 the recording notice, 3 the accounts, 4 the microphone. hub: the list of three things.
   done: steps that were opened and closed. vid: her message (i = line, at = seconds into it, t = seconds in all). */
const onb = {
  step: 0, hub: false, done: [], begun: false, t0: Date.now(), stepAt: Date.now(),
  vid: { t: 0, i: 0, at: 0, playing: false, started: false, ended: false, cc: true, pauses: 0, watched: 0, logged: false },
  depth: 0, dm: [], draft: '', typing: false, quiz: null, quizAt: 0,
  consent: false, open: null, opened: [], mic: 'idle', micLvl: 0,
};
const ONB_STEPS = ['Welcome', 'One-pager', 'How today works', 'Your accounts', 'Mic check']; /* names in the log */

/* ---------- Katrin's message: seven recorded lines (audio/katrin-welcome-1..7.mp3) ----------
   d = seconds of the recording. say = its phrases, timed on the pauses in the recording [from, to, words]: the subtitles, and
   the mouth when there is no sound. show = what she is talking about; data-cue = the second she says it. */
const VGAP = .45; /* breath between two lines */
const onbFace = id => `<span class="onb-face"><img src="img/peeps/${id}.svg" alt=""></span>`;
const ONB_PLAN = [['Ana', [[0, 40], [45, 30]]], ['Ben', [[0, 62], [44, 40]]], ['Cleo', [[10, 50]]], ['Dev', [[30, 45]]]];
const VLINES = [
  { d: 5.06, say: [[0, .39, 'Hi,'], [.55, 1.22, 'I\'m Katrin.'], [1.64, 3.02, 'I lead sales at Plotline,'], [3.36, 3.97, 'and from today'], [4.07, 4.89, 'you\'re on my team.']], show: '' },
  { d: 7.9, say: [[0, 3.71, 'We sell to agencies that still plan their people in spreadsheets.'], [4.14, 6.14, 'So they book the same person twice,'], [6.5, 7.1, 'and find out'], [7.21, 7.74, 'too late.']],
    show: `<div class="onb-prop r onb-plan cue" data-cue=".5"><h2>Know who is free when</h2>${ONB_PLAN.map(([n, b]) => `<div class="onb-row"><span>${n}</span><u>${b.map(([l, w], k) => n === 'Ben' && k ? `<s class="twice cue" data-cue="4.3" style="left:${l}%;width:${w}%"></s>` : `<s style="left:${l}%;width:${w}%"></s>`).join('')}</u></div>`).join('')}<p class="cue" data-cue="5.2">Ben is booked twice. In a sheet, nobody sees it.</p></div>` },
  { d: 7.07, say: [[0, .59, 'Sam just'], [.7, 1.92, 'moved teams,'], [2.3, 4.3, 'so three of his accounts are yours now:'], [4.7, 5.32, 'Jonas,'], [5.69, 6.11, 'Aylin'], [6.39, 6.91, 'and Tom.']],
    show: `<div class="onb-prop l onb-trio">${[['jonas', 4.6], ['aylin', 5.55], ['tom', 6.25]].map(([id, at]) => { const p = T.prospects[id]; return `<div class="cue" data-cue="${at}">${onbFace(id)}<span><b>${p.name}</b>${p.role}, ${p.co}</span></div>`; }).join('')}</div>` },
  { d: 6.02, say: [[0, 1.21, 'Your job today'], [1.32, 2.34, 'isn\'t to close.'], [2.75, 4.5, 'Find out what double-booking costs them,'], [4.92, 5.85, 'then book a demo.']],
    show: '<div class="onb-prop r onb-todo" data-quiet><p class="cue" data-cue="2.7">Find out what it <mark>costs them</mark>.</p><p class="cue" data-cue="4.8">Then book a demo.</p></div>' },
  { d: 4.04, say: [[0, .89, 'I\'ll listen in,'], [1.27, 3.89, 'and we\'ll talk for two minutes after your first call.']],
    show: `<ol class="onb-prop l onb-path cue" data-quiet data-cue=".2"><li>${onbFace('jonas')}You call Jonas</li><li class="me cue" data-cue="1.2">${onbFace('katrin')}Two minutes with me</li><li>${onbFace('aylin')}You call Aylin</li><li>${onbFace('tom')}You call Tom</li></ol>` },
  { d: 4.41, chat: .9, say: [[0, .52, 'Stuck?'], [.97, 1.6, 'Message me.'], [2.05, 3.15, 'Everyone here asks,'], [3.47, 4.24, 'all the time.']], show: '' },
  { d: 5.82, say: [[0, 1.49, 'We record the hour'], [1.74, 4.63, 'so I can give you proper feedback afterwards.'], [5.07, 5.67, 'Good luck.']],
    show: '<div class="onb-prop r onb-rec" data-quiet><p class="cue" data-cue=".2"><i></i>The hour is recorded</p><p class="cue" data-cue="3.2">Feedback comes after it, in writing. Not during.</p></div>' },
];
/* when each word is said; a line of two sentences that is too long for one subtitle becomes two */
VLINES.reduce((t, L, i) => {
  L.t = t;
  const long = L.say.reduce((n, p) => n + p[2].split(' ').length, 0) > 16; let page = 0;
  L.words = L.say.flatMap(([a, b, x]) => {
    const len = x.length; let k = 0;
    const out = x.split(' ').map(y => { const o = { x: y, t: a + (b - a) * k / len, p: page }; k += y.length + 1; return o; });
    if (long && /[.?!]$/.test(x)) page++;
    return out;
  });
  return t + L.d + (i < VLINES.length - 1 ? VGAP : 0);
}, 0);
const VLEN = Math.round(VLINES[VLINES.length - 1].t + VLINES[VLINES.length - 1].d);

/* One <audio> for the seven files (phones only let the element you touched play). A file that is missing or will not play is
   replaced by the clock: same subtitles, simulated mouth. */
const kv = { el: null, level: null, src: [], gone: [], line: -1, stuck: 0, seen: 0, at: 0 };
function kvLoad() {
  if (kv.src.length) return;
  VLINES.forEach((L, i) => {
    kv.src[i] = `audio/katrin-welcome-${i + 1}.mp3`;
    fetch(kv.src[i]).then(r => r.ok ? r.blob() : Promise.reject()).then(b => { kv.src[i] = URL.createObjectURL(b); }).catch(() => { kv.gone[i] = true; });
  });
}
function kvPlay() {
  const v = onb.vid, i = v.i; if (kv.gone[i]) return;
  if (!kv.el) { kv.el = new Audio(); kv.level = ROOM.listen(kv.el); kv.el.addEventListener('error', () => { if (kv.line >= 0) kv.gone[kv.line] = true; }); }
  if (kv.line !== i) { kv.line = i; kv.el.src = kv.src[i]; kv.seen = 0; }
  kv.stuck = 0;
  if (v.at >= VLINES[i].d) return; // in the breath after the line
  if (Math.abs(kv.el.currentTime - v.at) > .3) kv.el.currentTime = v.at;
  kv.el.play().catch(e => { if (e.name !== 'AbortError') kv.gone[i] = true; });
}
const kvStop = () => { if (kv.el && !kv.el.paused) kv.el.pause(); };
const kvOn = () => kv.el && kv.line === onb.vid.i && !kv.gone[onb.vid.i];

/* Sam's handover: only what a real CRM handoff would hold. */
const ONB_HANDOFF = {
  jonas: { last: 'Call attempt, no answer', when: 'Dec 9', status: 'Discovery', src: 'Webinar sign-up', note: 'Came in through our webinar on planning bigger teams. In November he told me they\'re fine with sheets and to try again after their busy season. That\'s over now.' },
  aylin: { last: 'Email opened', when: 'Dec 11', status: 'Contacted', src: 'Outbound list', note: 'COO, very busy, picks up before 10 if at all. They run a lot of events at once with freelancers. I never got past her assistant.' },
  tom: { last: 'Newsletter sign-up', when: 'Nov 28', status: 'Lead', src: 'Architecture meetup', note: 'Founder of a small studio, does the planning himself. Friendly at the meetup. Not contacted yet.' },
};
const onbClock = () => { const m = 30 + Math.floor((Date.now() - onb.t0) / 60000); return `09:${String(Math.min(m, 59)).padStart(2, '0')}`; };
const onbSince = t => Math.round((Date.now() - t) / 1000);
const onbMode = () => onb.hub ? 'hub' : onb.step ? 'sheet' : onb.vid.started ? 'play' : 'cover';

/* ---------- messages with Katrin: the line at her side. She writes in black, you in lime, like the subtitles ---------- */
const onbWhere = () => onb.hub ? 'hub' : onb.step;
const dmItem = (m, cls = '') => `<div class="onb-msg ${m.me ? 'me' : ''} ${cls}" data-mid="${m.id}"><span class="onb-sr">${m.me ? 'You' : 'Katrin'}: </span>${m.x}</div>`;
const DM_DOTS = '<div class="onb-msg onb-typing" aria-label="Katrin is typing"><i></i><i></i><i></i></div>';
const onbAsking = () => onb.step === 1 && onb.quizAt && onb.quiz === null;
function onbChat() {
  return `<section class="onb-chat" aria-label="Messages with Katrin"><div id="onb-dm" aria-live="polite">${onb.dm.filter(m => m.s === onbWhere()).map(m => dmItem(m)).join('')}</div>
   <form id="onb-dmf" autocomplete="off"><input id="onb-dmi" aria-label="Message Katrin" placeholder="${onbAsking() ? 'Your answer, one sentence' : 'Message Katrin'}" value="${esc(onb.draft)}"><button aria-label="Send">${ic('send', 18)}</button></form></section>`;
}
/* Katrin's messages arrive after a typing indicator. A message is stored at once, so a repaint never loses it. */
let dmSeq = 0;
function dmPush(m, delay = 0) {
  m.id = ++dmSeq; m.s = onbWhere();
  const show = () => {
    if (!m.me) onb.typing = false;
    const list = $('#onb-dm'); if (!list || m.s !== onbWhere() || list.querySelector(`[data-mid="${m.id}"]`)) return;
    if (!m.me) list.querySelectorAll('.onb-typing').forEach(x => x.remove());
    list.insertAdjacentHTML('beforeend', dmItem(m, 'rm-arrive')); list.scrollTop = 1e6;
  };
  if (m.me) { onb.dm.push(m); show(); return; }
  later(() => {
    onb.dm.push(m); onb.typing = true;
    const list = $('#onb-dm'); if (list) { list.insertAdjacentHTML('beforeend', DM_DOTS); list.scrollTop = 1e6; }
    later(show, 1100 + Math.min(m.x.length * 12, 1400));
  }, delay);
}
const KATRIN_REPLY = 'Good question. Short answer: check Sam\'s notes in the CRM first, they\'ll tell you more than I can. Bring the rest to our 1:1.';

/* ---------- the sheets ---------- */
const onbFacts = (rows, cls = '') => `<dl class="onb-facts ${cls}">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
function stepOnePager() {
  const week = [['Ana', [[0, 40], [45, 30]]], ['Ben', [[0, 80], [60, 35]]], ['Cleo', [[10, 50]]], ['Dev', [[30, 45]]], ['Eli', [[0, 25], [55, 40]]]];
  return `<h1 id="onb-h">Plotline in one page</h1><p class="onb-soft">About three minutes. Plotline is a made-up company for this trial.</p>
    <figure class="onb-week"><figcaption>Who is free when, week 51</figcaption>
     ${week.map(([n, b]) => `<div class="onb-row"><span>${n}</span><u>${b.map(([l, w], k) => `<s class="${n === 'Ben' && k ? 'twice' : ''}" style="left:${l}%;width:${w}%"></s>`).join('')}</u></div>`).join('')}
     <p>Ben is double-booked Tuesday to Wednesday. In a spreadsheet nobody sees it until Tuesday.</p></figure>
    ${onbFacts([['The pain', 'Agencies double-book people and find out too late: a missed deadline, a lost weekend, a freelancer paid twice.'], ['What Plotline does', 'One capacity view: who is free when, across every project. Imports a spreadsheet in about five minutes.'], ['Who buys', 'Head of Ops or COO, often with the founder. 8 to 80 people.'], ['Price', `${T.company.price}. ${T.company.trial}, no card needed.`], ['What we don\'t do', 'No time tracking, no invoicing. If they need that, say so. Don\'t stretch it.']])}
    <h2>What you'll hear</h2>
    <div class="onb-hear">${['We\'re fine with spreadsheets.', 'We tried a tool once. Nobody updated it.', 'Send me an email.'].map(x => `<p><span>${x}</span></p>`).join('')}</div>
    <p>Don't argue. Ask what happened last time.</p>
    <h2>A good first hour</h2>
    ${onbFacts([['Find the pain before you pitch', 'Ask how they plan today and what it cost them last time.'], ['End every call with a next step', 'A time, a date, and who joins.'], ['Write it down', 'Notes and stage in the CRM after each call, in your own words.']])}
    <blockquote>“Nobody books two demos on day one. I care more about how you get there.”<footer>Katrin</footer></blockquote>`;
}
function stepToday() {
  return `<h1 id="onb-h">This hour is recorded and&nbsp;reviewed</h1>
    ${onbFacts([['Recorded', 'Your calls, notes and messages.'], ['Reviewed by', 'People at Plotline, with help from AI. You get written feedback afterwards. Not during.'], ['Who is AI', 'Katrin and the prospects. They will say so if you ask.'], ['Never evaluated', 'Accent, voice, looks, personality type.']], 'big')}
    <button class="onb-check ${onb.consent ? 'on' : ''}" role="checkbox" aria-checked="${onb.consent}" id="onb-consent"><span class="box">${onb.consent ? ic('check', 18) : ''}</span>I understand the hour is recorded and reviewed</button>`;
}
function stepAccounts() {
  const p = T.prospects[onb.open], h = ONB_HANDOFF[onb.open];
  return `<h1 id="onb-h">Three people, yours now</h1>
    <div class="onb-three">${Object.values(T.prospects).map(x => `<button data-acct="${x.id}" aria-expanded="${onb.open === x.id}" class="${onb.open === x.id ? 'on' : ''}"><i data-peep="${x.id}" data-key="meet" data-smile="${x.id === 'tom' ? .95 : .5}" data-cls="onb-bust ${onb.open && onb.open !== x.id ? 'tint' : ''}"></i><span>${x.name.split(' ')[0]}</span></button>`).join('')}</div>
    ${p ? `<h2>${p.name}</h2><p class="onb-role">${p.role} at ${p.co}, ${p.size} people in ${p.city} <span class="rm-ai">AI buyer</span></p>
      <blockquote>“${h.note}”<footer>Sam's note, handed over on Friday</footer></blockquote>
      ${onbFacts([['Stage', h.status], ['Last activity', `${h.last}, ${h.when}`], ['Came from', h.src], ['Phone', p.phone], ['Email', p.email]])}<p class="onb-soft">Full history, emails and website visits are in the CRM.</p>`
    : `<blockquote>“Hi! These three are yours now. My notes are with each of them and in the CRM. Kranich looked warm last week, the others less so. Shout if anything's unclear, I'm two desks over.”<footer>Sam Becker, Account Executive. He had your job until Friday.</footer></blockquote><p class="onb-soft">Pick a person to read what Sam knows about them.</p>`}`;
}
const ONB_MIC = { idle: 'Press “Test microphone”, then say it out loud.', asking: 'Allow microphone access in your browser.', testing: 'Listening…', quiet: 'We couldn\'t hear you. Check your input device and try again.', denied: 'Microphone access is blocked. Allow it in your browser\'s site settings, then try again.', none: 'No microphone found. Plug in a headset and try again.', ok: 'Level good. You\'re ready.' };
function stepMic() {
  const m = onb.mic;
  return `<h1 id="onb-h">Say “Hi&nbsp;Katrin, I'm&nbsp;ready”</h1>
    <div class="onb-lvl ${m}" id="onb-lvl" aria-hidden="true">${'<i></i>'.repeat(36)}</div>
    <p class="onb-state ${m}" role="status">${m === 'ok' ? ic('check', 24) : ''}${ONB_MIC[m] || ''}</p>
    <p>Your calls go through the dialer in the CRM. We only check the level here; nothing is recorded yet.</p>
    <p class="onb-soft">Using <span id="onb-micname">${onb.micName ? esc(onb.micName) : 'your default microphone'}</span>. <button class="onb-link" data-prev>What is recorded, and who reviews it</button></p>`;
}

/* ---------- the room ---------- */
/* the three things: [step it opens, what, why, icon, done?, what the island says] */
const onbJobs = () => [
  [1, 'Read what Plotline does', 'One page, about three minutes', 'note', onb.done.includes(1), 'Read the page'],
  [3, 'Meet your three accounts', 'Jonas, Aylin and Tom, with Sam\'s notes', 'people', onb.done.includes(3), 'Meet the three'],
  [onb.consent ? 4 : 2, 'Say hi to test your microphone', 'Calls are recorded and reviewed afterwards', 'mic', onb.consent && onb.mic === 'ok', 'Test your mic'],
];
const onbReady = () => onbJobs().every(j => j[4]);
const onbHubHTML = () => `<section class="onb-hub">${onbChat()}<h1 class="rm-big">${onbReady() ? 'That\'s all. Jonas is&nbsp;first' : 'Three things before you&nbsp;call'}</h1>
    <ul>${onbJobs().map(([n, a, b, i, ok]) => `<li><button class="onb-job ${ok ? 'ok' : ''}" data-step="${n}"><span class="n">${ic(ok ? 'check' : i, 20)}</span><span><b>${a}</b><span>${b}</span></span>${ok ? '<span class="onb-sr">Done</span>' : ''}${ic('right', 20)}</button></li>`).join('')}</ul></section>`;
const onbSheet = () => [null, stepOnePager, stepToday, stepAccounts, stepMic][onb.step]();
function onboarding() {
  const m = onbMode(), side = m === 'hub' || m === 'sheet', v = onb.vid, x = side ? '.23' : '.5';
  return `<div class="screen room lav onb ${m}" data-at="${m + onb.step}">
    <i data-dots="violet" data-key="welcome" data-you-color="91,33,182" data-from="${x},.42" data-from-s=".5,${m === 'play' ? '.56' : '.28'}" data-you="${x},.5" data-you-s=".5,.2"></i>
    <div class="rm-top"><span data-quiet>Your first day at Plotline</span><span class="rm-ai" data-quiet>Katrin is an AI manager</span></div>
    ${side ? '' : '<div class="onb-type" aria-hidden="true"><span>Day</span><span>one</span></div>'}
    <i data-peep="katrin" data-key="welcome" data-role="them" data-cls="fig onb-k ${side ? 'aside' : m === 'play' ? 'near' : ''} ${m}"></i>
    ${m === 'cover' ? '<div class="onb-who" data-quiet><h1>Hi, I\'m Katrin. I lead sales here.</h1><p>You work with me for the next hour. Three buyers to call, and I\'m listening in.</p></div>' : ''}
    ${m === 'play' ? `<div id="vcard"></div>${v.i > 5 || v.i === 5 && v.at > VLINES[5].chat ? onbChat() : ''}<div class="rm-subs" aria-live="polite" ${v.cc ? '' : 'hidden'}><p class="rm-sub"><span id="cap"></span></p></div>` : ''}
    ${m === 'hub' ? onbHubHTML() : ''}
    ${m === 'sheet' ? `<section class="onb-sheet rm-sheet" role="dialog" aria-labelledby="onb-h" tabindex="-1"><button class="onb-x" data-close aria-label="Back to the three things">${ic('x', 20)}</button><div class="onb-in s${onb.step}" id="onb-doc" tabindex="0" role="region" aria-labelledby="onb-h">${onbSheet()}</div></section>${onb.step === 1 ? onbChat() : ''}` : ''}
  </div>`;
}
/* Repaint only what is inside the open sheet: it does not arrive twice, and keeps its scroll and your place on the keyboard. */
function onbPaint() {
  const doc = $('#onb-doc'), root = $('.onb');
  if (!doc || !root || root.dataset.at !== onbMode() + onb.step) { if (parseRoute()[0] === 'onboarding') render(); return; }
  const a = document.activeElement, key = doc.contains(a) ? a.id ? '#' + a.id : a.dataset.acct ? `[data-acct="${a.dataset.acct}"]` : '' : '', y = doc.scrollTop;
  doc.innerHTML = onbSheet(); doc.scrollTop = y; ROOM.island();
  const b = key && doc.querySelector(key); if (b) b.focus({ preventScroll: true });
}

/* ---------- her message: plays once, no seeking ---------- */
function vidLog() {
  const v = onb.vid; if (v.logged) return;
  v.logged = true; track('video.watch', { watched: Math.round(v.watched), of: VLEN, pauses: v.pauses, cc: v.cc, finished: v.ended });
}
/* subtitles, what she shows and the clock, for the second she is at */
function onbVideoPaint() {
  const v = onb.vid, L = VLINES[v.i], cap = $('#cap'), card = $('#vcard'); if (!cap || !card) return;
  const said = L.words.filter(w => w.t <= v.at + .06), page = said.length ? said[said.length - 1].p : 0, key = v.i + '.' + page;
  if (cap.dataset.k !== key) { cap.dataset.k = key; cap.innerHTML = L.words.filter(w => w.p === page).map(w => `<i data-t="${w.t.toFixed(2)}">${esc(w.x)}</i>`).join(' '); }
  cap.querySelectorAll('i:not(.on)').forEach(w => { if (+w.dataset.t <= v.at + .06) w.classList.add('on'); });
  if (card.dataset.i !== String(v.i)) { card.dataset.i = v.i; card.innerHTML = L.show; }
  card.querySelectorAll('.cue:not(.in)').forEach(c => { if (+c.dataset.cue <= v.at) c.classList.add('in'); });
  if (v.i === 5 && v.at > L.chat && !$('.onb-chat')) { card.insertAdjacentHTML('afterend', onbChat()); $('.onb-chat').classList.add('rm-arrive', 'new'); }
  const tm = $('#vtime'); if (tm) tm.textContent = fmt(v.t);
}
function onbVideoTick() {
  if (parseRoute()[0] !== 'onboarding' || onb.step !== 0 || onb.hub) return;
  const v = onb.vid, L = VLINES[v.i], now = performance.now(), dt = Math.min(1.2, (now - (kv.at || now)) / 1000); kv.at = now;
  if (!$('#map').hidden) kvStop(); // the presenter opened the map: she waits
  else if (v.playing) {
    if (kvOn() && v.at < L.d) {
      if (kv.el.paused && !kv.el.ended && kv.el.readyState > 2) kvPlay();
      const c = kv.el.ended ? L.d : kv.el.currentTime;
      if (c > kv.seen) { kv.seen = c; kv.stuck = 0; v.at = c; } else if ((kv.stuck += dt) > 2) { kv.gone[v.i] = true; kvStop(); }
    } else v.at += dt;
    v.watched += dt; v.t = Math.min(VLEN, L.t + Math.min(v.at, L.d));
    const last = v.i === VLINES.length - 1;
    if (v.at >= L.d + (last ? .2 : VGAP)) {
      if (last) { v.playing = false; v.ended = true; v.t = VLEN; kvStop(); track('video.end', { pauses: v.pauses }); vidLog(); onbVideoPaint(); ROOM.island(); later(onbHub, 900); return; }
      v.i++; v.at = 0; kvPlay();
    }
  }
  onbVideoPaint();
  later(onbVideoTick, 60);
}
const onbPlay = on => { onb.vid.playing = on; kv.at = performance.now(); if (on) kvPlay(); else kvStop(); };

/* real microphone level check: needs ~1 s of speech above the noise floor within 8 s */
function onbMicStop() { const k = onb.micKit; if (!k) return; cancelAnimationFrame(k.raf); clearTimeout(k.to); k.stream.getTracks().forEach(t => t.stop()); k.ctx.close().catch(() => { }); onb.micKit = null; onb.micLvl = 0; if (onb.mic === 'testing') onb.mic = 'idle'; }
async function onbMicTest() {
  onbMicStop();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { onb.mic = 'none'; track('mic.test', { result: 'unsupported' }); onbPaint(); return; }
  onb.mic = 'asking'; onbPaint();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { onb.mic = e && e.name === 'NotFoundError' ? 'none' : 'denied'; track('mic.test', { result: onb.mic }); onbPaint(); return; }
  if (onb.step !== 4 || parseRoute()[0] !== 'onboarding') { stream.getTracks().forEach(t => t.stop()); onb.mic = 'idle'; return; } // left while the browser was asking
  const tr = stream.getAudioTracks()[0]; onb.micName = (tr && tr.label) || 'Default microphone';
  const ctx = new (window.AudioContext || window.webkitAudioContext)(); const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize), t0 = performance.now();
  let voiced = 0, last = t0, peak = 0;
  onb.mic = 'testing'; onbPaint();
  const kit = onb.micKit = { stream, ctx, raf: 0, to: 0 };
  const finish = ok => { const secs = Math.round((performance.now() - t0) / 100) / 10; onbMicStop(); onb.mic = ok ? 'ok' : 'quiet'; track('mic.test', { result: onb.mic, device: onb.micName, secs, peak: Math.round(peak * 100) / 100 }); onbPaint(); };
  kit.to = setTimeout(() => finish(false), 8000);
  const loop = now => {
    an.getByteTimeDomainData(buf); let sum = 0; for (const b of buf) { const x = (b - 128) / 128; sum += x * x; }
    const rms = Math.sqrt(sum / buf.length), lvl = onb.micLvl = Math.min(1, rms * 6); peak = Math.max(peak, lvl);
    if (lvl > .12) voiced += now - last; last = now;
    const bars = document.querySelectorAll('#onb-lvl i');
    bars.forEach((el, i) => { const c = Math.abs(i - (bars.length - 1) / 2) / (bars.length / 2); el.style.transform = `scaleY(${Math.max(.08, lvl * (1 - c * .7) * (0.75 + Math.random() * .5))})`; });
    if (voiced > 1000) return finish(true);
    kit.raf = requestAnimationFrame(loop);
  };
  kit.raf = requestAnimationFrame(loop);
}

/* ---------- moving inside the room ---------- */
function onbLeaveStep() {
  onbMicStop();
  const secs = onbSince(onb.stepAt), s = onb.step;
  track('doc.step', { step: ONB_STEPS[s], secs });
  if (s === 0) { if (onb.vid.playing) onbPlay(false); if (!onb.vid.ended) track('video.skip', { at: Math.round(onb.vid.t), of: VLEN }); vidLog(); }
  if (s === 1) { track('doc.read', { secs, depth: onb.depth }); if (onb.quizAt && onb.quiz === null) track('quiz.skipped', { secs: onbSince(onb.quizAt) }); }
  if (s === 3) track('doc.handoff.read', { opened: onb.opened.slice(), secs });
  if (s && !onb.done.includes(s)) onb.done.push(s);
}
/* the same room with something else in it: no room change, so no opening circle */
function onbShow(focus) {
  const i = $('#onb-dmi'); onb.draft = i ? i.value : ''; onb.typing = false;
  clearTimers(); track('route', { to: 'onboarding' }); render(); SCREENS.onboarding.enter();
  const f = focus && $(focus); if (f) f.focus({ preventScroll: true });
}
function onbHub() {
  if (onb.hub || !onb.vid.ended) return;
  const from = onb.step; onbLeaveStep();
  onb.hub = true; onb.step = 0; onbShow(from ? `.onb-hub li:nth-child(${from === 1 ? 1 : from === 3 ? 2 : 3}) button` : '');
}
function onbGoStep(n) {
  if (n < 1 || n >= ONB_STEPS.length || n === onb.step || !onb.vid.ended) return;
  if (!onb.hub) onbLeaveStep();
  onb.hub = false; onb.step = n; onbShow('.onb-sheet');
}
const onbDepth = () => { const d = $('#onb-doc'); if (d && onb.step === 1) onb.depth = Math.max(onb.depth, Math.min(100, Math.round((d.scrollTop + d.clientHeight) / d.scrollHeight * 100))); };

/* the one thing to do now, in the island */
function onbAct() {
  const m = onbMode(), v = onb.vid, next = onbJobs().find(j => !j[4]), on = v.playing || v.ended;
  const start = () => onb.begun ? ISL.act('Your desk', 'href="#crm"', { icon: 'desk' }) : ISL.act('Start the hour', 'id="onb-start"', { icon: 'phone' });
  if (m === 'cover') return ISL.act('Play message', 'id="vstart"', { icon: 'play' });
  if (m === 'play') return ISL.text(`<span><span id="vtime"></span><span class="of"> / ${fmt(VLEN)}</span></span>`, 'onb-time') + ISL.btn('cc', v.cc ? 'Subtitles off' : 'Subtitles on', `id="vcc" aria-pressed="${v.cc}"`, { on: v.cc }) + ISL.act(on ? 'Pause' : 'Play', 'id="vplay"', { icon: on ? 'pause' : 'play', sec: on, off: v.ended });
  if (m === 'hub') return next ? ISL.act(next[5], `data-step="${next[0]}"`, { icon: next[3] }) : start();
  if (onb.step === 1) return ISL.act('Done reading', 'data-next', { icon: 'check' });
  if (onb.step === 2) return ISL.act('Continue', 'data-next', { icon: 'right', off: !onb.consent });
  if (onb.step === 3) return ISL.act('Got it', 'data-next', { icon: 'check' });
  if (onb.mic === 'ok') return onbReady() ? start() : ISL.act('Done', 'data-next', { icon: 'check' });
  const busy = onb.mic === 'testing' || onb.mic === 'asking';
  return ISL.act(onb.mic === 'testing' ? 'Listening…' : busy ? 'Waiting…' : onb.mic === 'idle' ? 'Test microphone' : 'Try again', 'id="onb-mictest"', { icon: 'mic', off: busy });
}

SCREENS.onboarding = {
  render: onboarding,
  tone: 'lav',
  island: () => ISL.hour('onboarding', onbAct()),
  painted: () => { if (onbMode() === 'play') onbVideoPaint(); },
  voice() {
    const v = onb.vid;
    if (onb.mic === 'testing') return { who: 'you', level: onb.micLvl };
    if (onb.typing) return { who: 'think', level: 0 };
    if (!v.playing || onb.step || onb.hub || !$('#map').hidden) return { who: 'listen', level: 0 };
    if (kvOn()) return { who: 'them', level: kv.level() };
    return { who: 'them', level: VLINES[v.i].say.some(([a, b]) => v.at >= a && v.at <= b) ? ROOM.fake(v.at + v.i * 7) : 0 };
  },
  enter() {
    onb.stepAt = Date.now(); kvLoad(); kv.at = performance.now();
    if (onb.step === 0 && !onb.hub) { if (onb.vid.ended) { later(onbHub, 300); return; } if (onb.vid.playing) kvPlay(); if (onb.vid.started) onbVideoTick(); }
    if (onb.step === 1) onbDepth();
    if (onb.step === 1 && onb.quizAt === 0) {
      later(() => {
        onb.quizAt = Date.now(); track('quiz.shown');
        dmPush({ x: 'Quick one while you read: an agency owner says "we already use a task tool". In one sentence, what does Plotline do that a task tool doesn\'t?', t: onbClock() });
        const i = $('#onb-dmi'); if (i) i.placeholder = 'Your answer, one sentence';
      }, 7000);
    }
  },
  click(t, ds) {
    if (parseRoute()[0] !== 'onboarding' || !t.closest('.onb,#island')) return false;
    const v = onb.vid;
    if ('step' in ds) onbGoStep(+ds.step);
    else if ('next' in ds) { if (onb.step !== 2) onbHub(); else if (onb.consent) onbGoStep(4); }
    else if ('prev' in ds) { if (onb.step === 4) onbGoStep(2); else onbHub(); }
    else if ('close' in ds) onbHub();
    else if (t.id === 'vstart') { v.started = true; onbPlay(true); track('video.play', { at: 0, afterSecs: onbSince(onb.stepAt) }); render(); $('#vplay').focus({ preventScroll: true }); onbVideoTick(); }
    else if (t.id === 'vplay') { if (v.ended) return true; onbPlay(!v.playing); if (!v.playing) v.pauses++; track(v.playing ? 'video.play' : 'video.pause', { at: Math.round(v.t) }); ROOM.island(); $('#vplay').focus({ preventScroll: true }); }
    else if (t.id === 'vcc') { v.cc = !v.cc; track('video.cc', { on: v.cc }); const s = $('.onb .rm-subs'); if (s) s.hidden = !v.cc; ROOM.island(); $('#vcc').focus({ preventScroll: true }); }
    else if (t.id === 'onb-consent') { onb.consent = !onb.consent; track('doc.consent', { on: onb.consent, secs: onbSince(onb.stepAt) }); onbPaint(); }
    else if ('acct' in ds) { const id = ds.acct; onb.open = onb.open === id ? null : id; if (onb.open && !onb.opened.includes(id)) onb.opened.push(id); if (onb.open) track('doc.handoff.open', { account: id }); onbPaint(); }
    else if (t.id === 'onb-mictest') onbMicTest();
    else if (t.id === 'onb-start') {
      onbMicStop(); if (!onb.hub) { onbLeaveStep(); onb.hub = true; onb.step = 0; } onb.begun = true;
      track('hour.start', { onboardingSecs: onbSince(onb.t0), accountsOpened: onb.opened.length, quiz: onb.quiz !== null, video: Math.round(onb.vid.watched) }); location.hash = 'crm';
    }
    else return false;
    return true;
  },
  submit(e) {
    if (e.target.id !== 'onb-dmf') return false;
    e.preventDefault();
    const inp = $('#onb-dmi'), v = (inp.value || '').trim(); if (!v) return true;
    inp.value = '';
    dmPush({ me: 1, x: esc(v) });
    if (onbAsking()) {
      onb.quiz = v; track('quiz.answer', { text: v, chars: v.length, secs: onbSince(onb.quizAt) });
      inp.placeholder = 'Message Katrin';
      dmPush({ x: 'Thanks. Keep that sentence handy, you\'ll want it with Jonas.', t: onbClock() }, 300);
    } else {
      track('manager.message', { text: v, where: 'onboarding-' + ONB_STEPS[onb.step] });
      dmPush({ x: KATRIN_REPLY, t: onbClock() }, 300);
    }
    return true;
  },
};
/* how far down the one-pager they actually read (0 to 100). The sheet scrolls, not the window */
document.addEventListener('scroll', e => { if (e.target.id === 'onb-doc' && parseRoute()[0] === 'onboarding') onbDepth(); }, { passive: true, capture: true });
addEventListener('keydown', e => { if (e.key === 'Escape' && parseRoute()[0] === 'onboarding' && onbMode() === 'sheet' && $('#map').hidden) onbHub(); });
/* paste into onboarding fields can mean outside help: log it quietly */
document.addEventListener('paste', e => { if (e.target.closest && e.target.closest('.onb')) track('clipboard.paste', { where: 'onboarding', chars: (e.clipboardData && e.clipboardData.getData('text') || '').length }); });
addEventListener('hashchange', () => { if (!location.hash.startsWith('#onboarding')) { onbMicStop(); kvStop(); } });
