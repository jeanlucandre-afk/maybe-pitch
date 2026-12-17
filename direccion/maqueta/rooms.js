/* Direction E mock-up. Rooms: #welcome, #welcome-play, #welcome-ready, #call, #review, #company, and the strip (#map).
   Content is the demo's own sample data (data/*.js). Sound is simulated here; in the app the level comes from the voice engine. */
const T = window.TRIAL, $ = s => document.querySelector(s), IMG = '/app/trial/img/peeps/';
const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const I = { play: 'M7 4l13 8-13 8z', desk: 'M3 20V9h18v11M3 14h18M8 9V5h8v4', flag: 'M5 21V4h11l-2 4 2 4H5', mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3M19 11a7 7 0 0 1-14 0M12 18v3', hold: 'M8 5v14M16 5v14', ear: 'M4 5h16v11H9l-5 4z', note: 'M6 3h9l4 4v14H6zM9 12h6M9 16h6', people: 'M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1a3 3 0 0 0-2-2.8M17 5.2a3 3 0 0 1 0 5.6', inbox: 'M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z', cal: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4', deals: 'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v5h-4z', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M21 21l-4.3-4.3', end: 'M3 15c5-5 13-5 18 0l-2 3-4-1.5v-3a9 9 0 0 0-6 0v3L5 18z', check: 'M4 12l5 5L20 6', right: 'M9 18l6-6-6-6', left: 'M15 18l-6-6 6-6', phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2' };
const ic = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const Y = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 4.5 10.5 13v7M20.5 3.5 11 14.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const word = '<span class="word" aria-label="MAYBE">MAYBE<i></i></span>';
let run = 0, live = [], stepper = () => { };
const stopAll = () => { run++; live.forEach(x => x.stop && x.stop()); live = []; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const keep = x => (live.push(x), x);
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ---------- the island ---------- */
const STOPS = [['welcome', 'katrin', 'Welcome'], ['desk', null, 'Your desk', 'desk'], ['call', 'jonas', 'Jonas'], ['debrief', 'katrin', 'Katrin’s advice'], ['aylin', 'aylin', 'Aylin'], ['tom', 'tom', 'Tom'], ['review', null, 'Your review', 'flag']];
function dock(html, cls = '') { const d = $('#dock'); d.className = 'dock in ' + cls; d.innerHTML = html; }
const home = `<button class="d-home" data-map aria-label="See the whole hour">${Y}</button>`;
function dockHour(cur, action) {
  const at = STOPS.findIndex(s => s[0] === cur);
  dock(home + STOPS.map(([r, p, l, i], k) => `<button class="d-stop ${k === at ? 'on' : ''} ${k < at ? 'done' : ''}" data-go="${r}" aria-label="${l}" ${k === at ? 'aria-current="step"' : ''}><span class="face ${p ? 'pic' : ''}">${p ? `<img src="${IMG}${p}.svg" alt="">` : ic(i)}</span>${k === at ? `<span>${l}</span>` : ''}<span class="tip">${l}</span></button>`).join('') + `<span class="d-sep"></span>${action}`);
}
function dockCall(sec, next) {
  dock(`${home}<span class="d-time"><i></i><span id="clk">${fmt(sec)}</span></span><button class="d-ctl" aria-label="Mute">${ic('mic')}</button><button class="d-ctl" aria-label="Hold">${ic('hold')}</button><button class="d-ctl" aria-label="Whisper to Katrin">${ic('ear')}</button><button class="d-ctl" data-notes aria-label="Notes">${ic('note')}</button><button class="d-end" data-go="${next}" aria-label="End call">${ic('end')}<span>End</span></button>`, 'incall');
}

/* ---------- talk: words light up as they are said; the mouth and the dots follow the same level ---------- */
const level = t => Math.max(0, .3 + .42 * Math.abs(Math.sin(t * 11.3)) + .3 * Math.sin(t * 5.1 + 1) * Math.sin(t * 17));
async function say(me, box, text, { who = '', onLevel }) {
  const words = text.split(' '), dur = .5 + words.length * .3;
  const d = document.createElement('div'); d.className = 'sub ' + who; d.innerHTML = words.map(w => `<span>${esc(w)}</span>`).join(' ');
  while (box.children.length > 1) box.firstElementChild.remove();
  if (box.lastElementChild) box.lastElementChild.classList.add('prev');
  box.append(d); const rg = document.createRange(); rg.selectNodeContents(d); d.style.width = Math.ceil(rg.getBoundingClientRect().width) + (innerWidth < 760 ? 46 : 46) + 'px'; const sp = [...d.querySelectorAll('span')], t0 = performance.now();
  while (me === run) {
    const t = (performance.now() - t0) / 1000; if (t >= dur) break;
    sp.forEach((s, i) => s.classList.toggle('said', i / words.length <= t / dur));
    const gap = /[.,?:]$/.test(words[Math.floor(t / dur * words.length)] || '') ? .35 : 1;
    onLevel(level(t) * gap); await wait(33);
  }
  sp.forEach(s => s.classList.add('said')); onLevel(0);
}

/* ---------- rooms ---------- */
const ROOMS = {
  async welcome(el, me, mode) {
    el.className = 'room welcome ' + (mode === 'play' ? 'playing' : mode === 'ready' ? 'ready playing' : '');
    const jobs = [['Read what Plotline does', 'One page, about three minutes', 1], ['Meet your three accounts', 'Jonas, Aylin and Tom, with Sam’s notes', 1], ['Say hi to test your microphone', 'Calls are recorded and reviewed afterwards', 0]];
    el.innerHTML = `<canvas class="dots"></canvas><div class="top"><span>Your first day at Plotline</span><span class="ai">Katrin is an AI manager</span></div>
      <div class="w-type" aria-hidden="true"><span>Day</span><span>one</span></div><div class="fig" id="fig"></div>
      ${mode === 'ready' ? `<div class="w-ready"><h1>Three things before you call</h1>${jobs.map(([a, b, ok]) => `<button class="job ${ok ? 'ok' : ''}"><span class="n">${ic(ok ? 'check' : 'mic')}</span><span><b>${a}</b><span>${b}</span></span><span class="go">${ic('right')}</span></button>`).join('')}</div>`
      : mode === 'play' ? '<div id="props"></div><div class="subs" id="subs" aria-live="polite"></div>'
      : '<div class="w-who"><b>Hi, I’m Katrin. I lead sales here.</b><p>You work with me for the next hour. Three buyers to call, and I’m listening in.</p></div>'}`;
    dockHour('welcome', mode === 'ready' ? `<button class="d-act" data-go="desk">${ic('phone')}Start the hour</button>` : mode === 'play' ? `<span class="d-time"><span id="clk">0:00</span></span><button class="d-act sec" data-go="welcome">${ic('hold')}Pause</button>` : `<button class="d-act" data-go="welcome-play">${ic('play')}Play message</button>`);
    const p = keep(await Peep.mount(el.querySelector('#fig'), 'katrin')), dots = keep(Peep.dots(el.querySelector('.dots'), { color: '124,58,237', base: .13, quiet: [...el.querySelectorAll('.top>*')] }));
    if (mode !== 'play') return;
    const L = x => { p.level(x); p.state(x > 0 ? 'talk' : 'listen'); dots.them(x); };
    const team = [['Ana', 0, [[0, 40], [45, 30]]], ['Ben', 1, [[0, 62], [44, 40]]], ['Cleo', 0, [[10, 50]]], ['Dev', 0, [[30, 45]]]];
    const props = [
      ['Hi, I’m Katrin. I lead sales at Plotline, and from today you’re on my team.', ''],
      ['We sell to agencies who still plan their people in spreadsheets.', `<div class="prop r sheet"><h3>Know who is free when</h3><div class="cap">${team.map(([n, b, r]) => `<div class="${b ? 'bad' : ''}">${n}<u>${r.map(([l, w]) => `<s style="left:${l}%;width:${w}%"></s>`).join('')}</u></div>`).join('')}</div><p>Ben is booked twice. In a sheet, nobody sees it.</p></div>`],
      ['Sam just moved teams, so you take over three of his accounts this morning.', `<div class="prop l trio">${Object.values(T.prospects).map(x => `<div><span class="bust"><img src="${IMG}${x.id}.svg" alt=""></span><span><b>${x.name}</b><span>${x.role}, ${x.co}</span></span></div>`).join('')}</div>`],
      ['Your job today isn’t to close. Find out what double-booking costs them, then book a demo.', '<div class="prop r todo">Find out what it <mark>costs them</mark>. Then book a demo.</div>'],
    ];
    let t = 0;
    for (let i = +(new URLSearchParams(location.search).get('at') || 0); i < props.length && me === run; i++) {
      $('#props').innerHTML = props[i][1]; await say(me, $('#subs'), props[i][0], { onLevel: L }); if (me !== run) return;
      t += 8; const c = $('#clk'); if (c) c.textContent = fmt(t); await wait(900);
    }
    if (me === run) go('welcome-ready');
  },

  async desk(el) {
    const K = {
      jonas: ['He came in through our webinar. In November he told me they’re fine with sheets and to try again after their busy season. That’s over now.', [['Looked at your pricing page, twice', 'this morning'], ['Opened Sam’s email three times', 'today'], ['Plans in Sheets and Slack', '']]],
      aylin: ['Very busy, picks up before 10 if at all. They run a lot of events at once with freelancers. I never got past her assistant.', [['Replied to Sam: “Call me in December”', 'yesterday'], ['Opened the last email', 'Dec 11'], ['Plans in Excel and Asana', '']]],
      tom: ['Founder of a small studio, does the planning himself. Friendly at the meetup. Not contacted yet.', [['Signed up for the newsletter', 'Nov 28'], ['Nobody has called him yet', '']]],
    };
    let order = ['jonas', 'aylin', 'tom']; el.className = 'room desk-r';
    el.innerHTML = `<div class="q">${order.map(id => `<button class="qp" data-p="${id}" aria-label="${T.prospects[id].name}" ><span class="fg2"></span><span class="nm">${T.prospects[id].name.split(' ')[0]}</span></button>`).join('')}</div><section class="know" id="know"></section>`;
    const paint = () => {
      const p = T.prospects[order[0]], [note, sig] = K[p.id];
      el.querySelectorAll('.qp').forEach(b => { b.className = 'qp p' + order.indexOf(b.dataset.p); });
      $('#know').innerHTML = `<h1>${p.name}</h1><p class="co">${p.role} at ${p.co}, ${p.size} people in ${p.city}. ${p.id === 'jonas' ? 'First call of the day.' : 'Waiting for your call.'}</p><blockquote class="sam" style="margin:0">“${note}”<span>Sam’s handover note</span></blockquote><div class="sig">${sig.map(([a, b]) => `<div>${a}<span>${b}</span></div>`).join('')}</div>`;
      dock(`${home}${[['people', 'People'], ['inbox', 'Inbox', 1], ['ear', 'Team chat', 1], ['cal', 'Calendar'], ['deals', 'Deals'], ['search', 'Search everything']].map(([i, l, n], k) => `<button class="d-tool ${k ? '' : 'on'}" aria-label="${l}">${ic(i)}${k ? '' : `<span>${l}</span>`}${n ? `<em>${n}</em>` : ''}${k ? `<span class="tip">${l}</span>` : ''}</button>`).join('')}<span class="d-sep"></span><button class="d-act" data-go="call">${ic('phone')}Call ${p.name.split(' ')[0]}</button>`);
    };
    el.onclick = e => { const b = e.target.closest('[data-p]'); if (b && b.dataset.p !== order[0]) { order = [b.dataset.p, ...order.filter(x => x !== b.dataset.p)]; paint(); } };
    paint(); for (const b of el.querySelectorAll('.qp')) keep(await Peep.mount(b.firstElementChild, b.dataset.p, { smile: .5 }));
  },

  async call(el, me, pid) {
    pid = T.prospects[pid] ? pid : 'jonas';
    const q = new URLSearchParams(location.search), from = +(q.get('at') || 0), ring = !q.has('at'), j = T.prospects[pid], first = j.name.split(' ')[0], K = T.calls[pid], next = { jonas: 'debrief', aylin: 'tom', tom: 'review' }[pid];
    el.className = 'room call c-' + pid;
    el.innerHTML = `<canvas class="dots"></canvas><div class="top"><div class="who"><h1>${j.name}</h1><p>${j.role}, ${j.co}<span class="ai">AI buyer</span></p></div><div class="ear"><span>Katrin is listening<br>Call recorded</span><div class="p"><div id="kat"></div></div></div></div>
      <div class="fig ${ring ? 'dark' : ''}" id="fig"></div>
      <aside class="pad" id="pad"><div class="tabs"><button class="on">Notes</button><button>Account</button><button>Product</button></div><div class="txt ph" id="notes">Type while you listen. Only you write here.</div></aside>
      <div class="self" id="self"><div id="you"></div></div><div class="calling" id="calling" ${ring ? '' : 'hidden'}>Calling ${first}…</div><div class="subs" id="subs" aria-live="polite"></div>`;
    dockCall(0, next);
    const [p, y] = (await Promise.all([Peep.mount(el.querySelector('#fig'), pid, { smile: pid === 'tom' ? .95 : .5 }), Peep.mount(el.querySelector('#you'), 'you'), Peep.mount(el.querySelector('#kat'), 'katrin')])).map(keep);
    const phone = () => innerWidth < 760, dots = keep(Peep.dots(el.querySelector('.dots'), { color: pid === 'tom' ? '76,29,149' : '255,255,255', quiet: [el.querySelector('.who'), el.querySelector('.ear')], from: () => [.5, phone() ? .42 : .4], fromYou: () => phone() ? [.88, .15] : [1 - 120 / innerWidth, .92] }));
    if (me !== run) return;
    if (ring) {
      for (let n = 0; n < 2 && me === run; n++) { for (let i = 0; i < 16; i++) { dots.them(i < 9 ? .5 : 0); await wait(60); } await wait(500); }
      if (me !== run) return; $('#calling').hidden = true; $('#fig').classList.remove('dark'); await wait(450);
    }
    const S = K.script, pad = $('#notes'); let notes = K.demoNotes.filter(d => d.at < from).map(d => d.x.replace(/.~/g, '')).join('');
    const put = () => { if (notes) { pad.classList.remove('ph'); pad.textContent = notes; } }; put();
    for (let i = S.findIndex(l => l.t >= from); i < S.length && me === run; i++) {
      const l = S[i], them = l.w === 'p';
      if (them && i) { p.state('think'); await wait(420); }
      if (me !== run) return;
      p.state(them ? 'talk' : 'listen'); $('#self').classList.toggle('on', !them); y.state(them ? 'listen' : 'talk');
      const c = $('#clk'); if (c) c.textContent = fmt(l.t);
      await say(me, $('#subs'), l.x, { who: them ? '' : 'you', onLevel: x => { if (them) { p.level(x); dots.them(x); } else { y.level(x); dots.you(x * .9); } } });
      if (me !== run) return;
      $('#self').classList.remove('on'); p.state('listen'); y.state('listen');
      const n = K.demoNotes.find(d => d.at >= l.t && d.at < (S[i + 1] || { t: 999 }).t); if (n) { notes += n.x.replace(/.~/g, ''); put(); }
      await wait(260);
    }
  },

  async debrief(el, me) {
    el.className = 'room advice';
    el.innerHTML = `<canvas class="dots"></canvas><div class="top"><span>Two minutes with Katrin, after your first call</span><span class="ai">Katrin is an AI manager</span></div><div class="fig" id="fig"></div>
      <section class="one"><p>One thing for your next call</p><h1>When a buyer pushes back, ask one question before you answer it.</h1><div class="ev">Jonas said he never wanted the last tool. You went straight to the demo.<span>0:43 in your call</span></div></section><div class="subs" id="subs"></div>`;
    dock(`${home}<button class="d-ctl" aria-label="Answer with your voice">${ic('mic')}</button><button class="d-ctl" aria-label="Type your answer">${ic('ear')}</button><button class="d-act" data-go="aylin">${ic('phone')}Try it on Aylin</button>`);
    const p = keep(await Peep.mount(el.querySelector('#fig'), 'katrin')), d = keep(Peep.dots(el.querySelector('.dots'), { color: '63,74,18', base: .12, quiet: [...el.querySelectorAll('.top>*,.one')], from: () => innerWidth < 760 ? [.5, .25] : [.25, .42] }));
    await wait(700);
    for (const x of ['What I liked: you picked up his word “mostly” and asked about it.', 'Next time someone pushes back, ask one question first. Aylin will push back.']) { if (me !== run) return; p.state('talk'); await say(me, $('#subs'), x, { onLevel: v => { p.level(v); d.them(v); } }); if (me !== run) return; p.state('listen'); await wait(900); }
  },

  async review(el) {
    el.className = 'room review';
    el.innerHTML = `<canvas class="dots"></canvas><div class="r-bars"><i class="f"></i><i></i><i></i><i></i><i></i></div><div class="r-h"><h1>One question got<br>Jonas talking</h1><p>From your call with Jonas. Picked by AI review.</p></div>
      <div class="fig a" id="fa"></div><div class="fig b" id="fb"></div>
      <div class="say y">“Mostly”. When did it last not work?<small>You, 20 seconds in</small></div><div class="say j">Last month we double-booked two designers on a pitch. Cost us a weekend.<small>He had not told Sam this</small></div>`;
    dock(`${home}<button class="d-ctl" aria-label="Back">${ic('left')}</button><span class="d-pos">1 of 5</span><button class="d-ctl" aria-label="Next">${ic('right')}</button><button class="d-act">${ic('play')}Hear this moment</button>`);
    keep(await Peep.mount(el.querySelector('#fa'), 'you')); keep(await Peep.mount(el.querySelector('#fb'), 'jonas', { flip: true, smile: .6 }));
    keep(Peep.dots(el.querySelector('.dots'), { color: '124,58,237', you: '124,58,237', base: .13 }));
  },

  async company(el) {
    const ROWS = { lena: [84, 2], you: [90, 3], yusuf: [77, 2], mia: [71, 1], jonah: [66, 1], noah: [57, 0] }, order = ['noah', 'mia', 'yusuf', 'you', 'lena', 'jonah'];
    const YOU = { n: 'You, this session', obj: [['', 'Asked who owned keeping it up to date', 'Handled', '0:40'], ['', 'Asked what would make the call worth it for her', 'Handled', '0:05'], ['', 'Gave the price, no question back', 'Partly', '0:28']] };
    const C = id => id === 'you' ? YOU : T.cands.find(c => c.id === id);
    const Q = [['jonas', 'We tried a tool. Nobody updated it.'], ['aylin', 'You have four minutes.'], ['tom', '9 seats is a lot for us.']];
    let sel = 'yusuf', q = 0; el.className = 'room company';
    el.innerHTML = `<canvas class="dots"></canvas><div class="c-q"><div class="c-nav">${Q.map(([p], i) => `<button data-q="${i}">${T.prospects[p].name.split(' ')[0]}</button>`).join('')}</div><p id="cp"></p><h1 id="ch"></h1></div>
      <div class="line">${order.map((id, i) => `<button class="cand" data-c="${id}" style="left:${.5 + i * 16.5}%"><span class="fg" id="c-${id}"></span><span class="tag"><b>${C(id).n}</b>${ROWS[id][1] ? ROWS[id][1] + (ROWS[id][1] > 1 ? ' meetings' : ' meeting') : 'No meeting'}, score ${ROWS[id][0]}</span></button>`).join('')}</div><div id="ansbox"></div><p class="side a">Sales trial at Plotline. Five sample people and this session, live.</p><p class="side b">Score: rule-based checks. Meetings are counted apart and never change it.</p>`;
    const paint = () => {
      const o = C(sel).obj[q], i = order.indexOf(sel), n = C(sel).n.split(/[ ,]/)[0];
      $('#cp').textContent = `${T.prospects[Q[q][0]].name} said this to all six of them`; $('#ch').textContent = `“${Q[q][1]}”`;
      el.querySelectorAll('.cand').forEach(b => b.classList.toggle('on', b.dataset.c === sel)); el.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', +b.dataset.q === q));
      const side = i < 3 ? `left:${.5 + (i + 1) * 16.5 + 2.6}%` : `right:${99.5 - i * 16.5 + 2.6}%`;
      $('#ansbox').innerHTML = `<div class="ans" style="${side}">${o[1]}<small><b class="${o[2][0] === 'H' ? '' : o[2][0].toLowerCase()}">${o[2]}</b> ${o[3]}, AI review</small></div>`;
      dock(`${home}<button class="d-ctl" data-step="-1" aria-label="Previous person">${ic('left')}</button><button class="d-ctl" data-step="1" aria-label="Next person">${ic('right')}</button><button class="d-act sec">${sel === 'you' ? 'Open the whole hour' : n + '’s whole hour'}</button><button class="d-act">Invite${sel === 'you' ? '' : ' ' + n}</button>`);
    };
    el.onclick = e => { const b = e.target.closest('[data-c],[data-q]'); if (!b) return; if (b.dataset.c) sel = b.dataset.c; else q = +b.dataset.q; paint(); };
    stepper = d => { sel = order[(order.indexOf(sel) + d + 6) % 6]; paint(); }; paint();
    keep(Peep.dots(el.querySelector('.dots'), { base: .12 })); for (const id of order) keep(await Peep.mount(el.querySelector('#c-' + id), id));
  },
};

/* ---------- the strip ---------- */
const DOORS = [['l', 'katrin', 'Katrin welcomes you', 'welcome'], ['w', null, 'Look into your accounts', 'desk'], ['v', 'jonas', 'Call Jonas', 'call'], ['g', 'katrin', 'Get one piece of advice', 'debrief'], ['v2', 'aylin', 'Use it on Aylin', 'aylin'], ['p', 'tom', 'Call Tom', 'tom'], ['l', 'you', 'See what you did well', 'review'], ['v3', '*', 'Decide who to meet', 'company']];
function map(open) {
  const m = $('#map'); m.hidden = !open; $('#dock').style.display = open ? 'none' : '';
  if (!open) return; const cur = parse()[0];
  m.innerHTML = `<header class="m-head"><div>${word}<h1>One hour of a real sales&nbsp;job</h1></div><p>A student works it with AI buyers and an AI manager. Then the company sees the work, not the CV.</p></header>
   <div class="strip">${DOORS.map(([c, p, t, r]) => `<button class="door ${c} ${r === cur ? 'cur' : ''}" data-go="${r}"><b>${t}</b>${p === '*' ? `<span class="row3"><img src="${IMG}lena.svg" alt=""><img src="${IMG}noah.svg" alt=""><img src="${IMG}yusuf.svg" alt=""></span>` : p ? `<span class="alive" data-peep="${p}"></span>` : '<span class="desk"><i></i><i></i><i></i><i></i></span>'}${r === cur ? '<span class="now">You are here</span>' : ''}</button>`).join('')}</div>
   <div class="sides"><div><b>The student</b> lives the hour</div><div><b>The company</b> sees the evidence</div></div>
   <footer class="m-foot"><span>Presenter view. Candidates only see their own hour. Plotline, its people and all numbers are made up. People drawn with Open Peeps.</span><button data-close>${cur === 'map' ? 'Start with the student' : 'Back to the demo'}</button></footer>`;
  m.querySelectorAll('[data-peep]').forEach(x => Peep.mount(x, x.dataset.peep, { smile: /jonas|aylin/.test(x.dataset.peep) ? .4 : .9 }));
}

/* ---------- moving between rooms: the next room opens from the button you pressed ---------- */
const parse = () => { const h = location.hash.slice(1) || 'map', i = h.indexOf('-'); return i < 0 ? [h, ''] : [h.slice(0, i), h.slice(i + 1)]; };
function go(r) { location.hash = r; }
async function route() {
  const [name, arg] = parse();
  if (name === 'map') { if (!$('#room').innerHTML) await show('welcome', ''); map(true); return; }
  map(false);
  const real = ROOMS[name] ? name : { aylin: 'call', tom: 'call' }[name] || 'welcome';
  await show(real, real === 'call' ? name : arg, name);
}
async function show(name, arg, as = name) {
  stopAll(); const me = run, old = $('#room'), el = document.createElement('main');
  el.id = 'room'; el.dataset.n = as; old.id = ''; old.classList.add('old'); old.querySelectorAll('[id]').forEach(x => { if (!x.closest('clipPath')) x.removeAttribute('id'); });
  old.after(el); const pr = ROOMS[name](el, me, arg), same = old.dataset.n === as || !old.innerHTML;
  if (!same) el.classList.add('enter');
  setTimeout(() => old.remove(), same ? 60 : 640); await Promise.race([pr, wait(50)]);
}
addEventListener('hashchange', route);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go],[data-map],[data-close],[data-notes],[data-step]'); if (!b) return;
  const r = b.getBoundingClientRect(); document.documentElement.style.setProperty('--ox', (r.left + r.width / 2) + 'px');
  if ('map' in b.dataset) map(true);
  else if ('close' in b.dataset) { if (parse()[0] === 'map') go('welcome'); else map(false); }
  else if ('notes' in b.dataset) $('#pad').classList.toggle('open');
  else if (b.dataset.step) stepper(+b.dataset.step);
  else if (b.dataset.go === location.hash.slice(1)) map(false);
  else go(b.dataset.go);
});
addEventListener('keydown', e => {
  if (parse()[0] === 'company' && /Arrow(Left|Right)/.test(e.key)) stepper(e.key === 'ArrowLeft' ? -1 : 1);
  if (e.key === 'Escape') map($('#map').hidden);
});
route();
