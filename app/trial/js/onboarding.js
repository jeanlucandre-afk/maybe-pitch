/* MAYBE trial · Onboarding (design 4). Shares globals from js/core.js, js/rooms.js and js/nav-pro.js.
   The first screen anyone sees. One centred column: Katrin's recorded message as a sober player (her tile, what she shows,
   the subtitle, the controls), and below it, quieter, the four points to go through before the hour starts (product page,
   how today works with the recording notice, the three accounts, the microphone). A point opens where the player was.
   What the candidate does here is logged silently with track() for the employer. */
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; /* shared: call.js, debrief.js */

/* step: 0 her message, 1 the product page, 2 how today works, 3 the accounts, 4 the microphone.
   done: steps that were opened and left. vid: her message (i = recording, at = seconds into it, t = seconds in all). */
const onb = {
  step: 0, seen: 0, done: [], begun: false, t0: Date.now(), stepAt: Date.now(),
  vid: { t: 0, i: 0, at: 0, playing: false, started: false, ended: false, cc: true, pauses: 0, watched: 0, logged: false },
  depth: 0, dm: [], draft: '', typing: false, quiz: null, quizAt: 0,
  consent: false, open: null, opened: [], mic: 'idle', micLvl: 0, chat: false, script: false,
};
const ONB_STEPS = ['Welcome', 'One-pager', 'How today works', 'Your accounts', 'Mic check']; /* names in the log: do not rename */
const ONB_ROWS = [null, ['Product page', 'About three minutes'], ['How today works', 'Recording notice'], ['Your three accounts', 'With Sam\'s notes'], ['Microphone check', 'Say one sentence']];

/* ---------- Katrin's message: seven recorded lines (audio/katrin-welcome-1..7.mp3) ----------
   d = seconds of the recording. x = her exact words (the subtitles). say = when she is actually speaking in it [from, to],
   for the level when there is no sound. show = what she has on her screen while she says it. */
const VGAP = .15; /* between two recordings (each already ends with a short silence) */
const onbPerson = id => { const p = T.prospects[id]; return `<li>${av(id, 36)}<span><b>${p.name}</b><small>${p.role}, ${p.co}</small></span></li>`; };
const onbPlan = rows => `<div class="o-plan">${rows.map(([n, b]) => `<div><span>${n}</span><u>${b.map(([l, w], k) => `<s class="${n === 'Ben' && k ? 'twice' : ''}" style="left:${l}%;width:${w}%"></s>`).join('')}</u></div>`).join('')}</div>`;
const ONB_SHOW = {
  hello: '<h2>In this message</h2><ul class="o-list"><li>What Plotline sells, and to whom</li><li>Your three accounts</li><li>Your job for today</li><li>How the hour works</li></ul>',
  plan: `<h2>Plotline: who is free when</h2>${onbPlan([['Ana', [[0, 40], [45, 30]]], ['Ben', [[0, 62], [44, 40]]], ['Cleo', [[10, 50]]], ['Dev', [[30, 45]]]])}<p>Ben is booked twice. In a spreadsheet nobody sees it until it is too late.</p>`,
  trio: () => `<h2>Your accounts, from Sam</h2><ul class="o-people">${['jonas', 'aylin', 'tom'].map(onbPerson).join('')}</ul>`,
  todo: '<h2>Your job today</h2><ol class="o-list n"><li>Find out what double-booking costs them</li><li>Book a demo</li></ol><p>Not to close.</p>',
  path: '<h2>The hour</h2><ol class="o-list n"><li>Call 1, Jonas</li><li class="on">1:1 with Katrin, two minutes</li><li>Call 2, Aylin</li><li>Call 3, Tom</li></ol>',
  chat: '<h2>If you are stuck</h2><p>Message Katrin at any time, here and during the hour. Asking is normal.</p>',
  rec: '<h2>Recorded and reviewed</h2><p>The hour is recorded. Feedback comes after it, in writing. Not during.</p>',
};
const VLINES = [
  { d: 5.06, show: 'hello', x: 'Hi, I\'m Katrin. I lead sales at Plotline, and from today you\'re on my team.', say: [[0, .39], [.55, 1.22], [1.64, 3.02], [3.36, 3.97], [4.07, 4.89]] },
  { d: 7.9, show: 'plan', x: 'We sell to agencies that still plan their people in spreadsheets. So they book the same person twice, and find out too late.', say: [[0, 3.71], [4.14, 6.14], [6.5, 7.1], [7.21, 7.74]] },
  { d: 7.07, show: 'trio', x: 'Sam just moved teams, so three of his accounts are yours now: Jonas, Aylin and Tom.', say: [[0, .59], [.7, 1.92], [2.3, 4.3], [4.7, 5.32], [5.69, 6.11], [6.39, 6.91]] },
  { d: 6.02, show: 'todo', x: 'Your job today isn\'t to close. Find out what double-booking costs them, then book a demo.', say: [[0, 1.21], [1.32, 2.34], [2.75, 4.5], [4.92, 5.85]] },
  { d: 4.04, show: 'path', x: 'I\'ll listen in, and we\'ll talk for two minutes after your first call.', say: [[0, .89], [1.27, 3.89]] },
  { d: 4.41, show: 'chat', x: 'Stuck? Message me. Everyone here asks, all the time.', say: [[0, .52], [.97, 1.6], [2.05, 3.15], [3.47, 4.24]] },
  { d: 5.82, show: 'rec', x: 'We record the hour so I can give you proper feedback afterwards. Good luck.', say: [[0, 1.49], [1.74, 4.63], [5.07, 5.67]] },
];
VLINES.reduce((t, L, i) => { L.t = t; return t + L.d + (i < VLINES.length - 1 ? VGAP : 0); }, 0); /* when each recording begins */
const VLEN = Math.round(VLINES[VLINES.length - 1].t + VLINES[VLINES.length - 1].d);

/* One <audio> for the seven files (phones only let the element you touched play). A file that is missing or will not play is
   replaced by the clock: same subtitles, simulated level. */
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

/* ---------- messages with Katrin (persist across steps) ----------
   Out of the first view: they open under the four points when she writes, or from "Ask Katrin". */
const dmItem = m => `<div class="${m.me ? 'bubble-me' : 'cl-kw'}" data-mid="${m.id}">${m.me ? '' : '<b>Katrin</b> '}${m.x}</div>`;
const onbAsking = () => onb.step === 1 && onb.quizAt && onb.quiz === null;
function dmPanel() {
  return `<section class="p-card c-kat o-kat"><header>${av('katrin', 28)}<h2>Katrin Vogel</h2><span class="rm-ai">AI manager</span></header>
   <div id="onb-dm" role="log" aria-label="Messages with Katrin" tabindex="0">${onb.dm.map(dmItem).join('') || '<p class="p-mut o-nomsg">Questions before you start? Ask her here.</p>'}</div>
   <form id="onb-dmf" autocomplete="off"><input id="onb-dmi" aria-label="Message Katrin" placeholder="${onbAsking() ? 'Your answer, one sentence' : 'Message Katrin'}" value="${esc(onb.draft)}"><button aria-label="Send">${ic('send', 16)}</button></form></section>`;
}
function onbChatShow() {
  onb.chat = true; const c = $('#onb-chat'); if (c && !c.firstElementChild) c.innerHTML = dmPanel();
  const b = $('#onb-ask'); if (b) b.setAttribute('aria-expanded', 'true');
}
/* Katrin's messages arrive after a typing indicator. A message is stored at once, so a repaint never loses it. */
let dmSeq = 0;
function dmPush(m, delay = 0) {
  m.id = ++dmSeq;
  const show = () => {
    if (!m.me) onb.typing = false;
    const list = $('#onb-dm'); if (!list || list.querySelector(`[data-mid="${m.id}"]`)) return;
    list.querySelectorAll('.cl-dots,.o-nomsg').forEach(x => x.remove()); list.insertAdjacentHTML('beforeend', dmItem(m)); list.scrollTop = 1e6;
  };
  if (m.me) { onb.dm.push(m); show(); return; }
  later(() => {
    onbChatShow(); onb.dm.push(m); onb.typing = true;
    const list = $('#onb-dm'); if (!list) return;
    list.querySelectorAll('.o-nomsg').forEach(x => x.remove());
    list.insertAdjacentHTML('beforeend', '<div class="cl-kw cl-dots" aria-label="Katrin is typing"><b>Katrin</b> <i></i><i></i><i></i></div>'); list.scrollTop = 1e6;
    later(() => { show(); dmToast(m); }, 1100 + Math.min(m.x.length * 12, 1400));
  }, delay);
}
/* a small notice when Katrin writes and her messages are off screen (phones, a long page) */
function dmToast(m) {
  const list = $('#onb-dm'); if (!list) return; const r = list.getBoundingClientRect();
  if (r.top < innerHeight - 40 && r.bottom > 60 || document.activeElement === $('#onb-dmi')) return;
  const old = $('#onb-toast'); if (old) old.remove();
  app.querySelector('.onb').insertAdjacentHTML('beforeend', `<button id="onb-toast" class="o-toast">${av('katrin', 28)}<span><b>Katrin</b> ${m.x.length > 64 ? m.x.slice(0, 62) + '…' : m.x}</span></button>`);
  track('manager.toast', { offscreen: true });
}
const KATRIN_REPLY = 'Good question. Short answer: check Sam\'s notes in the CRM first, they\'ll tell you more than I can. Bring the rest to our 1:1.';

/* ---------- the points, each as a card in the main column ---------- */
const onbFacts = (rows, cls = '') => `<dl class="p-facts o-facts ${cls}">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
const onbFoot = (next, { off = false, back = true } = {}) => `<footer class="o-foot">${back ? '<button class="btn ghost" data-prev>Back</button>' : ''}${next ? `<button class="btn" data-next ${off ? 'disabled' : ''}>${next}</button>` : ''}</footer>`;
/* her message, as a sober player: her tile and what she shows, the sentence she is saying, the controls under it */
const onbCapRow = L => `<div class="cl-b them"><div class="cl-bm"><b>Katrin</b><span class="mono">${fmt(L.t)}</span></div><span class="cl-bt">${esc(L.x)}</span></div>`;
function onbCap() {
  const v = onb.vid;
  if (!v.cc) return '<span class="o-hint">Subtitles are off.</span>';
  if (!v.started) return `<span class="o-hint">${VLEN} seconds, with subtitles. The message plays once; you can pause it.</span>`;
  return esc(VLINES[v.i].x);
}
const onbShown = () => { const s = ONB_SHOW[onb.vid.started ? VLINES[onb.vid.i].show : 'hello']; return typeof s === 'function' ? s() : s; };
function onbBar() {
  const v = onb.vid, pct = Math.round(v.t / VLEN * 1000) / 10;
  const play = v.ended ? `<span class="o-watched">${PRO.mark('done')}Message watched</span>`
    : !v.started ? `<button class="btn" id="vstart">${ic('play', 16)}Play message</button>`
      : `<button class="p-tool ${v.playing ? '' : 'on'}" id="vplay" aria-pressed="${!v.playing}">${ic(v.playing ? 'pause' : 'play', 18)}<span>${v.playing ? 'Pause' : 'Play'}</span></button>`;
  return `<div class="c-bar o-bar" id="vctl">${play}
    <div class="o-prog" id="vprog" role="progressbar" aria-label="Message progress" aria-valuemin="0" aria-valuemax="${VLEN}" aria-valuenow="${Math.round(v.t)}"><i style="width:${pct}%"></i></div>
    <span class="o-time"><b id="vtime">${fmt(v.t)}</b> of ${fmt(VLEN)}</span>
    <button class="p-tool ${v.cc ? 'on' : ''}" id="vcc" aria-pressed="${v.cc}">${ic('cc', 18)}<span>Subtitles</span></button>
    ${v.ended ? '<button class="btn" data-next>Next: product page</button>' : ''}</div>`;
}
function onbBarPaint(focus) { const b = $('#vctl'); if (!b) return; b.outerHTML = onbBar(); const f = focus && $(focus); if (f) f.focus({ preventScroll: true }); }
function stepWelcome() {
  const v = onb.vid;
  return `<section class="o-player" aria-label="Katrin's message">
     <div class="p-tiles o-tiles"><div class="p-tile them">${av('katrin', 128)}<canvas data-wave="them" aria-hidden="true"></canvas>
       <footer role="none"><span><b>Katrin Vogel</b><span class="rm-ai">AI manager</span><small>Recorded message</small></span><em data-state="them"></em></footer></div>
      <div class="p-tile o-share" id="vcard" data-i="${v.started ? v.i : -1}">${onbShown()}</div></div>
     <p class="o-sub" id="cap" aria-live="polite" data-k="${v.i}.${v.cc}">${onbCap()}</p></section>
    ${onbBar()}
    ${v.started ? `<details class="o-script" id="vscript" ${onb.script ? 'open' : ''}><summary>${v.ended ? 'Transcript' : 'Transcript so far'}</summary><div class="p-card"><div class="cl-bubbles" id="vlines" tabindex="0">${VLINES.slice(0, v.i + 1).map(onbCapRow).join('')}</div></div></details>` : ''}`;
}
function stepOnePager() {
  return `<article class="p-card o-doc" id="onb-doc"><header><h2>Product page</h2><span class="p-mut">Plotline is a made-up company for this trial</span></header><div class="o-in">
    <figure class="o-week"><figcaption>Who is free when, week 51</figcaption>${onbPlan([['Ana', [[0, 40], [45, 30]]], ['Ben', [[0, 80], [60, 35]]], ['Cleo', [[10, 50]]], ['Dev', [[30, 45]]], ['Eli', [[0, 25], [55, 40]]]])}
     <p>Ben is double-booked Tuesday to Wednesday. In a spreadsheet nobody sees it until Tuesday.</p></figure>
    ${onbFacts([['The pain', 'Agencies double-book people and find out too late: a missed deadline, a lost weekend, a freelancer paid twice.'], ['What Plotline does', 'One capacity view: who is free when, across every project. Imports a spreadsheet in about five minutes.'], ['Who buys', 'Head of Ops or COO, often with the founder. 8 to 80 people.'], ['Price', `${T.company.price}. ${T.company.trial}, no card needed.`], ['What we don\'t do', 'No time tracking, no invoicing. If they need that, say so. Don\'t stretch it.']])}
    <h3>What you'll hear</h3><ul class="o-list q"><li>“We're fine with spreadsheets.”</li><li>“We tried a tool once. Nobody updated it.”</li><li>“Send me an email.”</li></ul><p>Don't argue. Ask what happened last time.</p>
    </div>${onbFoot('Next: how today works')}</article>`;
}
function stepToday() {
  return `<article class="p-card o-doc"><header><h2>How today works</h2><span class="p-mut">One hour, three calls</span></header><div class="o-in">
    <h3>A good first hour</h3>
    ${onbFacts([['Find the pain before you pitch', 'Ask how they plan today and what it cost them last time.'], ['End every call with a next step', 'A time, a date, and who joins.'], ['Write it down', 'Notes and stage in the CRM after each call, in your own words.']], 'wide')}
    <p class="o-quote">“Nobody books two demos on day one. I care more about how you get there.” <span class="p-mut">Katrin</span></p>
    <h3>This hour is recorded and reviewed</h3>
    ${onbFacts([['Recorded', 'Your calls, notes and messages.'], ['Reviewed by', 'People at Plotline, with help from AI. You get written feedback afterwards. Not during.'], ['Who is AI', 'Katrin and the prospects. They will say so if you ask.'], ['Never evaluated', 'Accent, voice, looks, personality type.']])}
    <button class="o-check ${onb.consent ? 'on' : ''}" role="checkbox" aria-checked="${onb.consent}" id="onb-consent"><span class="box">${onb.consent ? ic('check', 14) : ''}</span>I understand the hour is recorded and reviewed</button>
    </div>${onbFoot('Next: your accounts', { off: !onb.consent })}</article>`;
}
function stepAccounts() {
  const rows = Object.values(T.prospects).map(p => {
    const h = ONB_HANDOFF[p.id], open = onb.open === p.id;
    return `<li class="${open ? 'open' : ''}"><button class="o-acct" data-acct="${p.id}" aria-expanded="${open}">${av(p.id, 40)}<span class="who"><b>${p.co}</b><small>${p.name}, ${p.role} <span class="rm-ai">AI buyer</span></small></span><span class="f">${p.city}<small>${p.size} people</small></span><span class="f">${h.status}<small>${h.last}, ${h.when}</small></span>${ic('right', 16)}</button>
      ${open ? `<div class="o-more"><blockquote>“${h.note}”<footer>Sam's note, handed over on Friday</footer></blockquote>${onbFacts([['Came from', h.src], ['Phone', p.phone], ['Email', p.email]])}<p class="p-note">Full history, emails and website visits are in the CRM.</p></div>` : ''}</li>`;
  }).join('');
  return `<article class="p-card o-doc"><header><h2>Your three accounts</h2><span class="p-mut">Owner changed to you in the CRM</span></header>
    <div class="o-in"><blockquote>“Hi! These three are yours now. My notes are below and in the CRM. Kranich looked warm last week, the others less so. Shout if anything's unclear, I'm two desks over.”<footer>Sam Becker, Account Executive. He had your job until Friday.</footer></blockquote></div>
    <ul class="o-accts">${rows}</ul>${onbFoot('Next: microphone check')}</article>`;
}
const ONB_MIC = { idle: 'Press “Test microphone”, then say it out loud.', asking: 'Allow microphone access in your browser.', testing: 'Listening…', quiet: 'We couldn\'t hear you. Check your input device and try again.', denied: 'Microphone access is blocked. Allow it in your browser\'s site settings, then try again.', none: 'No microphone found. Plug in a headset and try again.', ok: 'Level good. You\'re ready.' };
function stepMic() {
  const m = onb.mic, busy = m === 'testing' || m === 'asking';
  return `<article class="p-card o-doc"><header><h2>Microphone check</h2><span class="p-mut">Nothing is recorded yet</span></header><div class="o-in o-mic">
    <p class="o-say">Say: “Hi Katrin, I'm ready”</p>
    <div class="onb-lvl ${m}" id="onb-lvl" aria-hidden="true">${'<i></i>'.repeat(40)}</div>
    <p class="o-state ${m}" role="status">${m === 'ok' ? PRO.mark('done') : ''}${ONB_MIC[m] || ''}</p>
    <p class="p-note">Your calls go through the dialer in the CRM. We only check the level here. Using <span id="onb-micname">${onb.micName ? esc(onb.micName) : 'your default microphone'}</span>.</p>
    </div><footer class="o-foot"><button class="btn ghost" data-prev>Back</button>${m === 'ok' ? '' : `<button class="btn" id="onb-mictest" ${busy ? 'disabled' : ''}>${ic('mic', 16)}${m === 'testing' ? 'Listening…' : busy ? 'Waiting…' : m === 'idle' ? 'Test microphone' : 'Try again'}</button>`}</footer></article>`;
}

/* ---------- the screen ---------- */
const onbDone = n => n === 0 ? onb.vid.ended : n === 2 ? onb.consent : n === 4 ? onb.mic === 'ok' : onb.done.includes(n);
const onbReady = () => [0, 1, 2, 3, 4].every(onbDone);
/* the four points, in a quiet row under the message. While she talks nothing competes with her: the row waits. */
function onbSteps() {
  const wait = !onb.vid.ended, done = [1, 2, 3, 4].filter(onbDone).length;
  return `<section class="o-before ${wait ? 'wait' : ''}" aria-labelledby="onb-bh">
    <header><h2 id="onb-bh">Before you start</h2><span class="p-mut">${wait ? 'After Katrin\'s message' : `${done} of 4 done`}</span>
      <span class="o-links">${onb.step ? '<button class="o-link" data-step="0">Katrin\'s message</button>' : ''}<button class="o-link" id="onb-ask" aria-expanded="${!!onb.chat}" aria-controls="onb-chat">Ask Katrin</button></span></header>
    <div class="p-card o-steps"><ol>${[1, 2, 3, 4].map(n => `<li><button class="o-row ${n === onb.step ? 'on' : ''}" data-step="${n}" ${wait ? 'disabled' : ''} ${n === onb.step ? 'aria-current="step"' : ''}>${PRO.mark(onbDone(n) ? 'done' : n === onb.step ? 'now' : 'todo')}<span><b>${ONB_ROWS[n][0]}</b><small>${ONB_ROWS[n][1]}</small></span><span class="o-sr">${onbDone(n) ? ', done' : ''}</span></button></li>`).join('')}</ol>
     <div class="o-go">${onb.begun ? `<a class="btn" href="${PRO.next().href}">${PRO.next().label}</a>` : `<button class="btn" id="onb-start" ${onbReady() ? '' : 'disabled'}>Start the hour</button>`}</div></div>
    <p class="p-note">${onb.begun ? 'The hour has started.' : onbReady() ? 'The clock starts when you press Start the hour: 60 minutes, three calls.' : 'Start the hour opens when the message and the four points are done. Then the clock runs: 60 minutes, three calls.'}</p>
    <div id="onb-chat">${onb.chat ? dmPanel() : ''}</div></section>`;
}
const onbMain = () => [stepWelcome, stepOnePager, stepToday, stepAccounts, stepMic][onb.step]();
function onboarding() {
  return `<div class="screen pro onb s${onb.step}"><div class="o-col">${PRO.head('Onboarding', 'Katrin, your AI manager at Plotline, explains the job. Watch her message, go through the four points below, then start the hour.')}
    <div class="o-main" id="onb-main" tabindex="-1">${onbMain()}</div>${onbSteps()}</div></div>`;
}
/* Repaint without losing your place: the keyboard focus, what you were typing to Katrin, the scroll of her messages. */
function onbPaint() {
  if (parseRoute()[0] !== 'onboarding') return;
  const a = document.activeElement, key = a && app.contains(a) ? a.id ? '#' + a.id : a.dataset.acct ? `[data-acct="${a.dataset.acct}"]` : a.dataset.step ? `[data-step="${a.dataset.step}"]` : 'next' in a.dataset ? '[data-next]' : '' : '';
  const i = $('#onb-dmi'); onb.draft = i ? i.value : onb.draft;
  render();
  const b = key && app.querySelector(key); if (b && !b.disabled) b.focus({ preventScroll: true });
  const l = $('#onb-dm'); if (l) l.scrollTop = 1e6;
  const c = $('#vlines'); if (c) c.scrollTop = 1e6;
}

/* ---------- her message: plays once, no seeking ---------- */
function vidLog() {
  const v = onb.vid; if (v.logged) return;
  v.logged = true; track('video.watch', { watched: Math.round(v.watched), of: VLEN, pauses: v.pauses, cc: v.cc, finished: v.ended });
}
/* the clock, the progress, the subtitle and what she shows, for the second she is at */
function onbVideoPaint() {
  const v = onb.vid, tm = $('#vtime'), cap = $('#cap'), card = $('#vcard'), bar = $('#vprog'); if (!cap || !card) return;
  if (tm) tm.textContent = fmt(v.t);
  if (bar) { bar.firstElementChild.style.width = (v.t / VLEN * 100).toFixed(1) + '%'; bar.setAttribute('aria-valuenow', Math.round(v.t)); }
  if (card.dataset.i !== String(v.i)) { card.dataset.i = v.i; card.innerHTML = onbShown(); }
  if (cap.dataset.k !== v.i + '.' + v.cc) {
    cap.dataset.k = v.i + '.' + v.cc; cap.innerHTML = onbCap();
    const l = $('#vlines'), n = l ? l.children.length : 0;
    if (l && n <= v.i) { l.insertAdjacentHTML('beforeend', VLINES.slice(n, v.i + 1).map(onbCapRow).join('')); l.scrollTop = 1e6; }
  }
}
function onbVideoTick() {
  if (parseRoute()[0] !== 'onboarding' || onb.step !== 0) return;
  const v = onb.vid, L = VLINES[v.i], now = performance.now(), dt = Math.min(1.2, (now - (kv.at || now)) / 1000); kv.at = now;
  if (!$('#map').hidden) kvStop(); // the presenter's menu is open: she waits
  else if (v.playing) {
    if (kvOn() && v.at < L.d) {
      if (kv.el.paused && !kv.el.ended && kv.el.readyState > 2) kvPlay();
      const c = kv.el.ended ? L.d : kv.el.currentTime;
      if (c > kv.seen) { kv.seen = c; kv.stuck = 0; v.at = c; } else if ((kv.stuck += dt) > 2) { kv.gone[v.i] = true; kvStop(); }
    } else v.at += dt;
    v.watched = v.t = Math.min(VLEN, L.t + Math.min(v.at, L.d)); // no seeking: where she is, is what was watched
    const last = v.i === VLINES.length - 1;
    if (v.at >= L.d + (last ? .2 : VGAP)) {
      if (last) { v.playing = false; v.ended = true; v.watched = v.t = VLEN; kvStop(); track('video.end', { pauses: v.pauses }); vidLog(); onbPaint(); return; }
      v.i++; v.at = 0; kvPlay();
    }
  }
  onbVideoPaint();
  later(onbVideoTick, 80);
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

/* ---------- step lifecycle ---------- */
function onbLeaveStep() {
  onbMicStop();
  const secs = onbSince(onb.stepAt), s = onb.step;
  track('doc.step', { step: ONB_STEPS[s], secs });
  if (s === 0) { if (onb.vid.playing) onbPlay(false); if (!onb.vid.ended) track('video.skip', { at: Math.round(onb.vid.t), of: VLEN }); vidLog(); }
  if (s === 1) { track('doc.read', { secs, depth: onb.depth }); if (onb.quizAt && onb.quiz === null) track('quiz.skipped', { secs: onbSince(onb.quizAt) }); }
  if (s === 3) track('doc.handoff.read', { opened: onb.opened.slice(), secs });
  if (!onb.done.includes(s)) onb.done.push(s);
}
/* another point of the same screen: no change of screen, so it does not go through the router's transition */
function onbGoStep(n) {
  if (n === onb.step || n < 0 || n >= ONB_STEPS.length || (n > 0 && !onb.vid.ended)) return;
  const tt = $('#onb-toast'); if (tt) tt.remove();
  const i = $('#onb-dmi'); onb.draft = i ? i.value : ''; onb.typing = false;
  onbLeaveStep(); onb.step = n; onb.seen = Math.max(onb.seen, n); onb.stepAt = Date.now();
  clearTimers(); track('route', { to: 'onboarding' }); render(); scrollTo(0, 0); SCREENS.onboarding.enter();
  $('#onb-main').focus({ preventScroll: true });
}
const onbDepth = () => { const d = $('#onb-doc'); if (!d || onb.step !== 1) return; const r = d.getBoundingClientRect(); onb.depth = Math.max(onb.depth, Math.min(100, Math.round((innerHeight - r.top) / r.height * 100))); };

SCREENS.onboarding = {
  render: onboarding,
  tone: 'paper',
  island: () => '', /* the buttons are in the screen, next to what they act on */
  voice() {
    const v = onb.vid;
    if (onb.typing) return { who: 'think', level: 0 };
    if (!v.playing || onb.step || !$('#map').hidden) return { who: 'listen', level: 0 };
    if (kvOn()) return { who: 'them', level: kv.level() };
    return { who: 'them', level: VLINES[v.i].say.some(([a, b]) => v.at >= a && v.at <= b) ? ROOM.fake(v.at + v.i * 7) : 0 };
  },
  enter() {
    onb.stepAt = Date.now(); kvLoad(); kv.at = performance.now();
    if (onb.step === 0) { if (onb.vid.playing) kvPlay(); if (onb.vid.started && !onb.vid.ended) onbVideoTick(); }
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
    if (parseRoute()[0] !== 'onboarding' || !t.closest('.onb')) return false;
    const v = onb.vid;
    if ('step' in ds) onbGoStep(+ds.step);
    else if ('next' in ds) { if (onb.step === 0 && !v.ended) return true; if (onb.step === 2 && !onb.consent) return true; onbGoStep(onb.step + 1); }
    else if ('prev' in ds) onbGoStep(onb.step - 1);
    else if (t.id === 'onb-toast') { t.remove(); track('manager.toast.open'); const f = $('#onb-dmf'); if (f) { f.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); later(() => $('#onb-dmi') && $('#onb-dmi').focus({ preventScroll: true }), 500); } }
    else if (t.id === 'vstart') { v.started = true; onbPlay(true); track('video.play', { at: 0, afterSecs: onbSince(onb.stepAt) }); onbPaint(); $('#vplay').focus({ preventScroll: true }); onbVideoTick(); }
    else if (t.id === 'vplay') { if (v.ended) return true; onbPlay(!v.playing); if (!v.playing) v.pauses++; track(v.playing ? 'video.play' : 'video.pause', { at: Math.round(v.t) }); onbBarPaint('#vplay'); }
    else if (t.id === 'vcc') { v.cc = !v.cc; track('video.cc', { on: v.cc }); onbBarPaint('#vcc'); const c = $('#cap'); if (c) { c.dataset.k = v.i + '.' + v.cc; c.innerHTML = onbCap(); } }
    else if (t.id === 'onb-ask') { onbChatShow(); const f = $('#onb-dmi'); if (f) { f.scrollIntoView({ block: 'nearest' }); f.focus({ preventScroll: true }); } }
    else if (t.id === 'onb-consent') { onb.consent = !onb.consent; track('doc.consent', { on: onb.consent, secs: onbSince(onb.stepAt) }); onbPaint(); }
    else if ('acct' in ds) { const id = ds.acct; onb.open = onb.open === id ? null : id; if (onb.open && !onb.opened.includes(id)) onb.opened.push(id); if (onb.open) track('doc.handoff.open', { account: id }); onbPaint(); }
    else if (t.id === 'onb-mictest') onbMicTest();
    else if (t.id === 'onb-start') {
      if (!onbReady()) return true;
      onbMicStop(); onbLeaveStep(); onb.begun = true;
      track('hour.start', { onboardingSecs: onbSince(onb.t0), accountsOpened: onb.opened.length, quiz: onb.quiz !== null, video: Math.round(onb.vid.watched) }); location.hash = 'crm';
    }
    else return false;
    return true;
  },
  submit(e) {
    if (e.target.id !== 'onb-dmf') return false;
    e.preventDefault();
    const inp = $('#onb-dmi'), v = (inp.value || '').trim(); if (!v) return true;
    inp.value = ''; onb.draft = '';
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
/* the transcript stays open or closed across repaints */
document.addEventListener('toggle', e => { if (e.target.id === 'vscript') onb.script = e.target.open; }, true);
/* how far down the product page they actually read (0 to 100) */
addEventListener('scroll', () => { if (parseRoute()[0] === 'onboarding') onbDepth(); }, { passive: true });
/* paste into onboarding fields can mean outside help: log it quietly */
document.addEventListener('paste', e => { if (e.target.closest && e.target.closest('.onb')) track('clipboard.paste', { where: 'onboarding', chars: (e.clipboardData && e.clipboardData.getData('text') || '').length }); });
addEventListener('hashchange', () => { if (!location.hash.startsWith('#onboarding')) { onbMicStop(); kvStop(); const tt = document.getElementById('onb-toast'); if (tt) tt.remove(); } });
