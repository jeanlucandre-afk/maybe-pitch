/* MAYBE trial · the CRM (#crm), design 4: a conventional sales CRM inside the frame every screen shares (app/trial/PRO.md).
   A row of tabs, always in view: Accounts (the three buyers you call today, as a table, and what the CRM knows about the one
   you pick), Inbox, Team chat, Calendar, Deals and Search (contacts, calls, tasks). The file of a deal opens as a page.
   The candidate sees only what a real SDR sees on day one, and never the result of a call: that comes after the hour.
   Everything they do is logged silently with track(). Wrapped in an IIFE so helper names never collide with other screen
   files; crm, side, topb and salesFloor are exported. */
(() => {
  const W = T.workspace;
  IC.bell = 'M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0';
  IC.hash = 'M4 9h16M4 15h16M10 3L8 21M16 3l-2 18';
  IC.lock = 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4';
  IC.down = 'M6 9l6 6 6-6';
  IC.globe = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18';
  IC.eye = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6';

  /* ---------- state (persisted per browser session) ---------- */
  const SKEY = 'maybe-crm-state';
  const base = { view: 'home', front: null, tab: 'Activity', deal: 'kranich', mail: null, folder: 'inbox', chan: 'dm-katrin', dmode: 'board', dall: 1,
    drafts: {}, typed: {}, auto: {}, open: {}, composer: null, compose: null, notifOpen: false,
    msgs: {}, unread: {}, typing: null, notifs: [], fired: {}, tom: null, thread: {}, read: {}, sent: [], act: {}, moved: {}, tasksDone: {}, extraTasks: [],
    research: { views: [] }, dialAt: null, doneAt: null, tomReplyAt: null };
  let saved = {};
  try { if (readLog().length) saved = JSON.parse(sessionStorage.getItem(SKEY) || '{}'); else sessionStorage.removeItem(SKEY); } catch { }
  const crm = Object.assign({}, base, saved, { notifOpen: false, typing: null, composer: null });
  window.crm = crm;
  const save = () => { try { const { notifOpen, typing, composer, ...keep } = crm; sessionStorage.setItem(SKEY, JSON.stringify(keep)); } catch { } };

  /* ---------- time: the hour runs from trialStart (same clock as the call screen) ---------- */
  const elapsed = () => Math.max(0, (Date.now() - trialStart) / 1000);
  const leftS = () => Math.max(0, 3600 - elapsed());
  const two = n => String(n).padStart(2, '0');
  const mmss2 = s => `${two(Math.floor(s / 60))}:${two(Math.floor(s % 60))}`;
  const wmin = () => W.start[0] * 60 + W.start[1] + Math.min(59, Math.floor(elapsed() / 60));
  const wnow = () => `${two(Math.floor(wmin() / 60))}:${two(wmin() % 60)}`;
  const hhmm = h => `${two(Math.floor(h))}:${two(Math.round(h % 1 * 60))}`;
  const onCrm = () => location.hash === '#crm';

  /* ---------- the calls (owned by js/call.js, read through window.TRIAL_CALLS) ---------- */
  const TC = () => window.TRIAL_CALLS;
  const call1 = () => { if (T.call1) return T.call1; try { return JSON.parse(sessionStorage.getItem('maybe-trial-call1') || 'null'); } catch { return null; } };
  const PID_OF = { kranich: 'jonas', brightside: 'aylin', nordlicht: 'tom' };
  const DEAL_OF = { jonas: 'kranich', aylin: 'brightside', tom: 'nordlicht' };
  const QUEUE = [['jonas', 'kranich', '10:30'], ['aylin', 'brightside', '10:50'], ['tom', 'nordlicht', '11:10']];
  const PIDS = QUEUE.map(q => q[0]);
  const dueOf = pid => QUEUE.find(q => q[0] === pid)[2];
  const recOf = pid => TC() ? TC().rec(pid) : pid === 'jonas' ? call1() : null;
  const phaseOf = pid => TC() ? TC().phase(pid) : pid === 'jonas' && call1() ? 'logged' : 'idle';
  const doneOf = pid => ['wrap', 'logged'].includes(phaseOf(pid));
  const durOf = pid => { const d = (TC() ? TC().dur(pid) : (recOf(pid) || {}).dur) || 0; return `${Math.floor(d / 60)}:${two(d % 60)}`; };
  const atOf = pid => (crm.callAt || {})[pid] || (pid === 'jonas' && crm.doneAt) || '';
  /* the hour as the frame sees it (js/nav-pro.js). With a sample hour loaded the calls are done although nobody dialled here:
     those accounts read as done, and the next step is the results, not a call. Read once per repaint. */
  let hourAt = 0, hourNow = null;
  const hour = () => { if (Date.now() - hourAt > 200) { hourNow = typeof PRO !== 'undefined' && PRO.hour ? PRO.hour() : null; hourAt = Date.now(); } return hourNow; };
  const sampleDone = pid => { const H = hour(); return !!H && phaseOf(pid) === 'idle' && PIDS.indexOf(pid) < H.done; };
  const nextCall = () => PIDS.find(p => phaseOf(p) !== 'logged' && !sampleDone(p)) || null;
  const canDial = pid => nextCall() === pid && !(TC() && TC().busy());
  const callPhase = () => phaseOf('jonas');
  const callDone = () => doneOf('jonas');
  /* the stage of a deal: moved by hand, or by the call you logged, whichever came last */
  const stageOf = id => { const r = PID_OF[id] && recOf(PID_OF[id]), m = crm.moved[id]; return m && (m.after || !(r && r.stage)) ? m.stage : r && r.stage ? r.stage : W.deals[id].stage; };
  /* Katrin asked for two minutes after the first call: until you joined her, that comes before Aylin */
  const katrinWaits = () => nextCall() === 'aylin' && phaseOf('jonas') === 'logged' && !(crm.met || (crm.met = (hour() || {}).met || readLog().some(e => e.type === 'debrief.join')));

  /* ---------- people ---------- */
  const PEEP = { katrin: T.manager.name, you: 'You', jonas: T.prospects.jonas.name, aylin: T.prospects.aylin.name, tom: T.prospects.tom.name };
  const pname = id => PEEP[id] || (W.team[id] || {}).name || (id === 'plotline' ? 'Plotline Marketing' : id);
  const fname = id => pname(id).split(' ')[0];
  const inits = n => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  /* people without a drawing: their initials, in one of the house violets */
  const TINTS = ['#5b21b6', '#7c3aed', '#8b6fd6', '#2e1065', '#6d5aa8'];
  const iniAv = (name, s = 30) => `<span class="cx-ini" style="width:${s}px;height:${s}px;font-size:${Math.round(s * .38)}px;background:${TINTS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 5]}" aria-hidden="true">${inits(name)}</span>`;
  const pav = (id, s = 30) => PEEP[id] ? av(id, s) : id === 'plotline' ? `<span class="cx-ini cx-plot" style="width:${s}px;height:${s}px">${plot().replace('Plotline', '')}</span>` : iniAv(pname(id), s);
  const isAI = id => !!(PEEP[id] || W.team[id]) && id !== 'you';
  const dealVal = d => d.seats * 29 * 12;
  const dealContact = d => d.pid ? [pname(d.pid), T.prospects[d.pid].role] : d.contact;
  /* the sample data joins facts with dots and straight quotes; on screen they read as a sentence */
  const nice = s => String(s).replace(/ · /g, ', ').replace(/"([^"<>]*)"/g, '“$1”').replace(/(\w)'(\w)/g, '$1’$2');

  /* ---------- notifications + toasts ---------- */
  function toastBox() { let b = document.getElementById('cx-toasts'); if (!b) { b = document.createElement('div'); b.id = 'cx-toasts'; b.setAttribute('aria-live', 'polite'); document.body.appendChild(b); } return b; }
  function notify(n, toast = true) {
    n.t = wnow(); n.unread = 1; crm.notifs.unshift(n); save();
    if (!toast || !onCrm()) return;
    const el = document.createElement('button');
    el.className = 'cx-toast'; el.dataset.view = n.go.view; Object.entries(n.go).forEach(([k, v]) => { if (k !== 'view') el.dataset[k] = v; });
    el.innerHTML = `${pav(n.who, 44)}<span><b>${n.title}</b><span>${n.body}</span></span>`;
    toastBox().appendChild(el);
    setTimeout(() => { el.classList.add('gone'); setTimeout(() => el.remove(), 400); }, 7000);
  }

  /* ---------- re-render without losing focus, drafts or the place you scrolled to ---------- */
    const sig = el => el.tagName + el.id + (el.getAttribute('href') || '') + JSON.stringify(el.dataset);
  function after() {
    document.querySelectorAll('.cx-log').forEach(n => n.scrollTop = n.scrollHeight);
    const q = $('#crmq'); if (q && q.value) search(q.value);
    const cur = $('.cx-steps .cur'); if (cur) cur.parentNode.scrollLeft = cur.offsetLeft - cur.parentNode.offsetLeft - 60;
    tick(); startAutotype();
  }
  function paint() {
    if (!onCrm()) return;
    const a = document.activeElement, mine = a && a !== document.body && app.contains(a), was = mine && sig(a), ss = mine && a.selectionStart;
    const at = {}; app.querySelectorAll('[data-scroll]').forEach(n => { at[n.dataset.scroll] = [n.scrollTop, n.scrollLeft]; });
    render();
    app.querySelectorAll('[data-scroll]').forEach(n => { const p = at[n.dataset.scroll]; if (p) { n.scrollTop = p[0]; n.scrollLeft = p[1]; } });
    after();
    if (mine) { const n = [...app.querySelectorAll(a.tagName)].find(x => sig(x) === was); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(ss, ss); } catch { } } }
  }
  const go = (v, extra = {}) => { Object.assign(crm, { view: v, notifOpen: false }, extra); };

  /* demo autotype: in the pitch the candidate's own writing appears as if typed by them; stops the moment a real key is pressed */
  const AUTOTEXT = {
    'reply-tom': 'Hi Tom,\n\nthanks for asking. Plotline is €29 per person a month, and you can try it free for 14 days.\n\nBefore you decide: how many of the 9 plan projects, and how do you do it today? Happy to show you in 15 minutes this week.\n\nBest,',
  };
  function startAutotype() {
    document.querySelectorAll('[data-autotype]').forEach(el => {
      const k = el.dataset.draft; if (!AUTOTEXT[k] || crm.auto[k] || crm.typed[k] || (crm.drafts[k] || '').length) return;
      crm.auto[k] = 1;
      later(function step(i = 0) {
        if (crm.typed[k]) return;
        const full = AUTOTEXT[k]; if (i > full.length) { save(); return; }
        crm.drafts[k] = full.slice(0, i); const n = document.querySelector(`[data-draft="${k}"]`); if (n) { n.value = crm.drafts[k]; n.scrollTop = n.scrollHeight; n.classList.toggle('cx-typing', i < full.length); }
        later(() => step(i + 1), full[i] === '\n' ? 180 : 22 + Math.random() * 40);
      }, 2600);
    });
  }

  /* ---------- data views ---------- */
  function mails() {
    const l = W.mail.slice();
    if (crm.tom) l.unshift(Object.assign({}, W.tomMail, { s: T.curveball ? T.curveball.subj : W.tomMail.s, t: crm.tom.t }));
    return l;
  }
  function tasks() {
    const logTask = (p, id) => doneOf(p) ? [{ id, t: 'Log call outcome and next step', c: `${W.deals[DEAL_OF[p]].name}, created by the dialer`, due: 'next call', deal: DEAL_OF[p], today: 1 }] : [];
    return [
      { id: 'jonas', t: 'Call Jonas Weber', c: 'Kranich Studio', due: '10:30', deal: 'kranich', today: 1 },
      ...logTask('jonas', 'log'),
      { id: 'aylin', t: 'Call Aylin Demir', c: 'Brightside Events', due: '10:50', deal: 'brightside', today: 1 },
      ...logTask('aylin', 'log-aylin'),
      { id: 'tomcall', t: 'Call Tom Fischer', c: 'Nordlicht Architects', due: '11:10', deal: 'nordlicht', today: 1 },
      ...logTask('tom', 'log-tom'),
      { id: 'vm', t: 'Record your voicemail greeting', c: 'Dialer settings', due: 'Today', today: 1 },
      ...crm.extraTasks,
      { id: 'sec', t: 'Security training', c: 'IT, Felix Wagner', due: 'Fri' },
    ];
  }
  const AUTO = { log: 'jonas', 'log-aylin': 'aylin', 'log-tom': 'tom', jonas: 'jonas', aylin: 'aylin', tomcall: 'tom' };
  const autoDone = id => !!AUTO[id] && (phaseOf(AUTO[id]) === 'logged' || sampleDone(AUTO[id]));
  const taskDone = t => !!(crm.tasksDone[t.id] || autoDone(t.id));
  const isNewMail = m => !crm.read[m.id] && !!(m.unread || m.id === 'tom');
  const unreadMail = () => mails().filter(isNewMail).length;
  const unreadChat = () => Object.values(crm.unread).reduce((a, b) => a + b, 0);

  /* ---------- the next step and the time left: in the header of the page, on every tab ---------- */
  function nextAct() {
    const btn = (label, attrs, icon, ghost) => `<a class="btn ${ghost ? 'ghost' : ''}" ${attrs}>${ic(icon, 17)}${label}</a>`;
    const open = PIDS.find(p => ['ringing', 'live', 'wrap'].includes(phaseOf(p)));
    if (open) return btn(phaseOf(open) === 'wrap' ? `Log your call with ${fname(open)}` : `Back to your call with ${fname(open)}`, `href="#call-${open}"`, 'phone');
    const nx = nextCall(); if (!nx || (hour() || {}).unlocked) return btn('Open your results', 'href="#results"', 'flag');
    const dial = ghost => btn(`Call ${fname(nx)}`, `href="#call-${nx}" data-dial="${nx}"`, 'phone', ghost);
    return katrinWaits() ? dial(true) + btn('Join Katrin for your 1:1', 'href="#debrief"', 'video') : dial(false);
  }
  /* running clocks stay out of the repaint: they are filled in every second */
  function tick() {
    document.querySelectorAll('[data-clock]').forEach(n => n.textContent = mmss2(leftS()));
    document.querySelectorAll('[data-wclock]').forEach(n => n.textContent = wnow());
  }

  /* ---------- the tabs: every tool of the CRM, always in view ---------- */
  const BACK = { home: 'Accounts', pipeline: 'Deals', contacts: 'Search', calls: 'Search', tasks: 'Search', inbox: 'Inbox' };
  const tabOf = () => { const v = view(); return v === 'deal' ? (['calls', 'tasks'].includes(crm.from) ? 'contacts' : BACK[crm.from] && crm.from !== 'inbox' ? crm.from : 'home') : ['calls', 'tasks'].includes(v) ? 'contacts' : v; };
  function notifPanel(n) {
    const at = g => Object.entries(g).map(([k, v]) => `data-${k}="${v}"`).join(' ');
    return `<div class="cx-notif p-card" role="dialog" aria-label="Notifications"><header><h2>Notifications</h2>${n ? '<button class="p-link" data-notifread>Mark all read</button>' : ''}</header>${crm.notifs.length ? crm.notifs.slice(0, 6).map(x => `<button class="${x.unread ? 'un' : ''}" ${at(x.go)}>${pav(x.who, 32)}<span><b>${x.title}</b><span>${x.body}</span></span><span class="cx-when">${x.t}</span></button>`).join('') : '<p class="cx-none">Nothing yet. Emails and messages show up here.</p>'}</div>`;
  }
  function tabBar() {
    const cur = tabOf(), n = crm.notifs.filter(x => x.unread).length;
    const tab = ([v, l, c]) => `<button class="${v === cur ? 'on' : ''}" data-view="${v}" ${v === cur ? 'aria-current="page"' : ''}>${l}${c ? `<em>${c}<span class="sr"> new</span></em>` : ''}</button>`;
    return `<div class="cx-bar"><nav class="cx-tabs" aria-label="CRM">${[['home', 'Accounts'], ['inbox', 'Inbox', unreadMail()], ['chat', 'Team chat', unreadChat()], ['cal', 'Calendar'], ['pipeline', 'Deals'], ['contacts', 'Search']].map(tab).join('')}</nav>
     <div class="cx-world"><span class="cx-sim">${plot()}<span>${W.day}, <span data-wclock>${wnow()}</span></span><span>MAYBE simulation. Everyone you talk to is AI.</span></span>
      <button class="cx-bell" data-notif aria-expanded="${!!crm.notifOpen}" aria-label="Notifications${n ? `, ${n} new` : ''}">${ic('bell', 18)}${n ? `<em>${n}</em>` : ''}</button>${crm.notifOpen ? notifPanel(n) : ''}</div></div>`;
  }

  /* ---------- accounts: the three buyers you call today, and what the CRM knows about the one you pick ---------- */
  const frontOf = () => crm.front || nextCall() || 'tom';
  const actKey = (id, x) => { const i = (W.activity[id] || []).indexOf(x); return `${id}-${x.kind}-${i < 0 ? 'own' + (crm.act[id] || []).indexOf(x) : i}`; };
  const more = (key, kind, open, closed, label) => `<button class="cx-more" data-expand="${key}" data-kind="${kind}" aria-expanded="${!!crm.open[key]}">${crm.open[key] ? open : closed}${label ? `<span class="sr"> ${label}</span>` : ''}${ic('down', 15)}</button>`;
  const pagesOf = x => `<ul class="cx-pages">${x.pages.map(([p, t]) => `<li><span>plotline.example${p}</span><span>${t}</span></li>`).join('')}</ul>`;
  /* the email of the sequence that this person opened */
  const SEQ_MAIL = W.sequences[0].steps[1];
  const seqMail = pid => `<div class="cx-quote"><b>${SEQ_MAIL[3]}</b><p>${SEQ_MAIL[4].replace('{first}', fname(pid))}</p></div>`;
  /* Sam never called Tom, so there is no note on him: this line is in the handover email */
  const HANDOVER = (l => l[0].toUpperCase() + l.slice(1))(W.mail.find(m => m.id === 'sam').body.find(l => l.startsWith('Nordlicht')).replace(/^Nordlicht: /, ''));
  const when = t => t.replace(/^Today, /, 'Today, ');
  /* where a call stands, in the words of the list: never its result, that comes after the hour */
  function callState(pid) {
    const ph = phaseOf(pid), n = PIDS.indexOf(pid) + 1;
    if (ph === 'logged' || sampleDone(pid)) return ['done', `Call ${n} done, logged`];
    if (ph === 'wrap') return ['now', 'Call ended, not logged yet'];
    if (ph === 'ringing' || ph === 'live') return ['now', 'On the call now'];
    return nextCall() === pid ? ['now', 'Next'] : ['todo', 'Later'];
  }
  const state = pid => { const [st, x] = callState(pid); return `<span class="cx-st">${PRO.mark(st)}${x}</span>`; };
  function accountCard(pid) {
    const p = T.prospects[pid], id = DEAL_OF[pid], d = W.deals[id], acts = W.activity[id], note = acts.find(x => x.kind === 'note'), ph = phaseOf(pid), done = callState(pid)[0] === 'done';
    const sig = (x, extra = '') => `<li><div><span>${x[0]}</span><span class="cx-when">${x[1]}</span></div>${extra}</li>`;
    const sigs = acts.filter(x => ['web', 'open', 'reply', 'form', 'email'].includes(x.kind)).slice(0, 3).map(x => {
      const k = actKey(id, x);
      if (x.pages) return sig([nice(x.a), when(x.t)], more(k, 'web', 'Hide the pages', 'See which pages') + (crm.open[k] ? pagesOf(x) : ''));
      if (x.kind === 'open') return sig([nice(x.a), when(x.t)], more('seq-q4-1', 'seq', 'Hide the email', 'Read the email') + (crm.open['seq-q4-1'] ? seqMail(pid) : ''));
      if (x.kind === 'reply') return sig(['Answered Sam: ' + nice(x.b.split(' · ')[0]), when(x.t)]);
      return sig([nice(x.a), when(x.t)]);
    });
    if (pid === 'tom' && crm.tom) sigs.unshift(sig([`Emailed you: “${esc(T.curveball ? T.curveball.subj : W.tomMail.s)}”`, `Today, ${crm.tom.t}`], `<button class="cx-more" data-view="inbox" data-mail="tom">${(crm.thread.tom || []).length ? 'Open the thread' : crm.read.tom ? 'Answer him' : 'Open his email'}${ic('right', 15)}</button>`));
    const k = note && actKey(id, note);
    const call = done ? `<span class="cx-st">${PRO.mark(nextCall() ? 'lock' : 'done')}${nextCall() ? 'Your review comes after the hour' : 'Your results are open'}</span>`
      : ['ringing', 'live', 'wrap'].includes(ph) ? `<a class="btn ghost" href="#call-${pid}">${ic('phone', 17)}${ph === 'wrap' ? 'Log this call' : 'Back to the call'}</a>`
      : canDial(pid) ? `<a class="btn ghost" href="#call-${pid}" data-dial="${pid}">${ic('phone', 17)}Call ${fname(pid)}</a>` : `<span class="cx-st">${PRO.mark('todo')}Call ${PIDS.indexOf(pid) + 1}, after ${fname(nextCall() || pid)}</span>`;
    return `<aside class="p-card cx-d" aria-label="${p.name}"><header>${av(pid, 52)}<div><h2>${p.name} <span class="rm-ai">AI buyer</span></h2><p>${p.role} at ${p.co}, ${p.size} people in ${p.city}</p></div></header>
      <div class="cx-stat">${state(pid)}<span class="cx-when">${done ? (atOf(pid) ? `Called at ${atOf(pid)}` : 'Called today') : `Call due ${dueOf(pid)}`}</span></div>
      ${pid === 'aylin' && katrinWaits() ? '<p class="cx-hint">Katrin wants two minutes with you before this call.</p>' : ''}
      <section><h3>${note ? 'Note from Sam Becker' : 'From Sam’s handover email'}</h3><blockquote>“${note ? esc(nice(crm.open[k] ? note.full : note.b)) : HANDOVER}”</blockquote>
       <div class="cx-by"><span class="cx-when">Sam Becker, ${note ? note.t : 'Dec 14'}</span>${note ? more(k, 'note', 'Show less', 'Read the whole note') : `<button class="cx-more" data-view="inbox" data-mail="sam">Read the handover${ic('right', 15)}</button>`}</div></section>
      <section><h3>Recent activity</h3><ul class="cx-sig">${sigs.join('')}</ul></section>
      <section><dl class="p-facts"><div><dt>Works with</dt><dd>${d.uses === 'Unknown' ? 'Not known yet' : d.uses}</dd></div><div><dt>Deal stage</dt><dd>${stageOf(id)}</dd></div><div><dt>Phone</dt><dd>${p.phone}</dd></div>${d.others.map(o => `<div><dt>Also there</dt><dd>${o[0]}, ${nice(o[1])}</dd></div>`).join('')}</dl></section>
      <footer><button class="btn ghost" data-view="deal" data-deal="${id}">Open the whole file</button>${call}</footer></aside>`;
  }
  /* under the queue: the rest of your day, one click from its tab */
  function todayCard() {
    const ev = events().filter(e => e.d === 2).sort((a, b) => a.h - b.h), m = wmin() / 60;
    return `<section class="p-card cx-mini"><header><h2>Today</h2><button class="p-link" data-view="cal">Open the calendar</button></header><ul>${ev.map(e => { const now = m >= e.h && m < e.h + e.len; return `<li class="${e.done || m >= e.h + e.len ? 'past' : ''}"><span class="cx-when">${hhmm(e.h)}</span><span>${esc(nice(e.t))}</span>${now ? '<small class="cx-new">Now</small>' : ''}</li>`; }).join('')}</ul></section>`;
  }
  function tasksCard() {
    const open = tasks().filter(t => t.today && !taskDone(t));
    return `<section class="p-card cx-mini"><header><h2>Your tasks today</h2><button class="p-link" data-view="tasks">All tasks</button></header>${open.length ? open.slice(0, 5).map(t => taskRow(t)).join('') : '<p class="cx-none">All done for today.</p>'}</section>`;
  }
  function accountsView() {
    const sel = frontOf(), done = PIDS.filter(p => callState(p)[0] === 'done').length, open = PIDS.find(p => phaseOf(p) === 'wrap');
    /* after a call the candidate could expect a result here: say plainly that it comes later */
    const facts = done || open ? PRO.facts([...(done ? [['done', `Call ${done} of ${PIDS.length} done`], ['done', 'Logged in the CRM']] : []), ...(open ? [['now', `Your call with ${fname(open)} is not logged yet`]] : []), done === PIDS.length ? ['done', 'Your results are open'] : ['lock', 'Your review comes after the hour']]) : '';
    return `${facts}<div class="cx-split"><section class="p-card cx-acc"><header><h2>Your call queue today</h2><span class="p-mut">In this order</span></header>
      <table class="cx-tbl" aria-label="Your call queue"><thead><tr><th>Account</th><th>Deal stage</th><th>Call due</th><th>Status</th></tr></thead><tbody>${PIDS.map(pid => {
        const p = T.prospects[pid], mail = pid === 'tom' && crm.tom && !crm.read.tom;
        return `<tr class="${pid === sel ? 'on' : ''}" data-front="${pid}"><td><button class="cx-who" data-front="${pid}" aria-pressed="${pid === sel}">${av(pid, 36)}<span><b>${p.name}</b> <span class="rm-ai">AI buyer</span><small>${p.role}, ${p.co}</small></span></button></td><td>${stageOf(DEAL_OF[pid])}</td><td>${dueOf(pid)}</td><td>${state(pid)}${mail ? '<small class="cx-new">New email</small>' : ''}</td></tr>`;
      }).join('')}</tbody></table>
      <p class="p-note">Calls go in this order. Every buyer is played by AI. What you see here is what a new rep finds in the CRM on day one: the last rep’s notes, website visits and emails.</p></section>${accountCard(sel)}
      <div class="cx-day2">${todayCard()}${tasksCard()}</div></div>`;
  }

  /* ---------- the other tools: each one a page (a card) under the tabs ---------- */
  const sheet = (name, label, inner, cls = '') => `<section class="p-card cx-page cx-s-${name} ${cls}" aria-label="${label}">${inner}</section>`;
  const head = (t, sub = '', right = '') => `<header class="cx-h"><div><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${right ? `<div class="cx-hr">${right}</div>` : ''}</header>`;
  const tabs = (l, cur, attr) => `<div class="rm-tabs">${l.map(([k, t, cls = '']) => `<button class="${k === cur ? 'on' : ''} ${cls}" ${attr}="${k}" aria-pressed="${k === cur}">${t}</button>`).join('')}</div>`;
  const back = l => `<button class="cx-back" data-back>${ic('left', 18)}${l}</button>`;
  const lines = s => esc(s).split('\n').map(l => `<p>${l || '&nbsp;'}</p>`).join('');

  /* inbox: the list, and the email you are reading */
  function inboxView() {
    const list = crm.folder === 'sent' ? crm.sent.map((s, i) => ({ id: 'sent' + i, name: 'To ' + s.toName, s: s.subj, t: s.t, sent: s })) : mails();
    const sel = crm.compose ? null : list.find(m => m.id === crm.mail), fresh = mails().filter(isNewMail);
    const blank = fresh.length ? `<h3>${fresh.length} unread, the latest from ${pname(fresh[0].from)}</h3><p>${fresh[0].t}, “${esc(fresh[0].s)}”</p><button class="btn ghost" data-view="inbox" data-mail="${fresh[0].id}">Read it</button>` : '<h3>No unread email</h3><p>Pick one on the left to read it again.</p>';
    return sheet('inbox', 'Inbox', `<div class="cx-list" data-scroll="mails-${crm.folder}"><div class="cx-tools">${tabs([['inbox', 'Received'], ['sent', 'Sent']], crm.folder, 'data-folder')}<button class="cx-pill" data-newmail="">${ic('note', 18)}Write</button></div>
      ${list.length ? list.map(m => `<button class="cx-mrow ${m.id === crm.mail && !crm.compose ? 'on' : ''} ${isNewMail(m) && !m.sent ? 'un' : ''}" data-view="inbox" data-mail="${m.id}">${m.sent ? av('you', 36) : pav(m.from, 36)}<span class="cx-mt"><span><b>${esc(m.name)}</b><span>${m.t}</span></span><span class="cx-clip">${esc(nice(m.s))}</span></span></button>`).join('') : '<p class="cx-none">You haven’t sent anything yet.</p>'}</div>
     <div class="cx-pane" data-scroll="mail-${crm.compose ? 'new' : crm.mail}">${crm.compose ? newMail() : sel ? (sel.sent ? sentMail(sel.sent) : mailDetail(sel)) : `<div class="cx-blank">${blank}</div>`}</div>`, `cx-two ${sel || crm.compose ? 'has' : ''}`);
  }
  function mailDetail(m) {
    const k = 'reply-' + m.id, th = crm.thread[m.id] || [];
    return `<div class="cx-read">${back('Inbox')}<h2 class="cx-subj">${esc(nice(m.s))}</h2>
     <div class="cx-from">${pav(m.from, 40)}<div><b>${esc(m.name)}</b>${isAI(m.from) ? AI : ''}<span>${m.from === 'tom' ? 'tom@nordlicht.example, ' : ''}to you, ${m.t}</span></div></div>
     <div class="cx-body">${m.body.map(p => `<p>${esc(nice(p))}</p>`).join('')}</div>
     ${th.map(x => `<div class="cx-turn ${x.me ? 'mine' : ''}"><div class="cx-from">${x.me ? av('you', 28) : pav(m.from, 28)}<div><b>${x.me ? 'You' : esc(m.name)}</b><span>${x.t}</span></div></div><div class="cx-body">${lines(x.x)}</div></div>`).join('')}
     ${m.from !== 'plotline' ? `<form class="cx-compose" id="mailf" data-mail="${m.id}" autocomplete="off">
      <textarea id="ta-${k}" data-draft="${k}" ${m.id === 'tom' && !th.some(x => x.me) ? 'data-autotype' : ''} placeholder="Answer ${esc(m.name.split(' ')[0])}…" aria-label="Reply to ${esc(m.name)}">${esc(crm.drafts[k] || '')}</textarea>
      <div class="cx-send"><label class="cx-snip"><span class="sr">Insert a snippet</span><select data-snip="${k}" id="snip-${m.id}"><option value="">Insert a snippet…</option>${W.snippets.map(([n], i) => `<option value="${i}">${n}</option>`).join('')}</select></label><button class="btn">${ic('send', 17)}Send</button></div></form>` : ''}
    </div>`;
  }
  const sentMail = s => `<div class="cx-read">${back('Sent')}<h2 class="cx-subj">${esc(s.subj)}</h2><div class="cx-from">${av('you', 40)}<div><b>You</b><span>to ${esc(s.toName)}, ${s.t}</span></div></div><div class="cx-body">${lines(s.body)}</div></div>`;
  function newMail() {
    const to = crm.drafts['nm-to'] || crm.compose.to;
    return `<form class="cx-read" id="mailf" data-mail="" autocomplete="off">${back('Inbox')}<h2 class="cx-subj">New email</h2>
     <label class="cx-fl"><span>To</span><select id="nm-to" data-draft="nm-to">${['', ...PIDS].map(p => `<option value="${p}" ${to === p ? 'selected' : ''}>${p ? `${pname(p)}, ${T.prospects[p].email}` : 'Choose a contact'}</option>`).join('')}</select></label>
     <label class="cx-fl"><span>Subject</span><input id="nm-subj" data-draft="nm-subj" value="${esc(crm.drafts['nm-subj'] || '')}"></label>
     <div class="cx-compose"><textarea id="nm-body" data-draft="nm-body" placeholder="Write your email…" aria-label="Email text">${esc(crm.drafts['nm-body'] || '')}</textarea>
      <div class="cx-send"><button type="button" class="cx-pill" data-cancelmail>Discard</button><button class="btn">${ic('send', 17)}Send</button></div></div></form>`;
  }

  /* team chat */
  const DMS = ['katrin', 'sam', 'ole', 'priya'];
  const KATRIN0 = [['katrin', '09:30', 'Morning! Your hour starts now. Start with Kranich Studio, everything you need is in the CRM.'], ['katrin', '09:31', 'One rule on calls: no pitch before you know what the problem costs them. Your call, go.']];
  const thread = c => [...(c === 'dm-katrin' ? KATRIN0 : c === 'dm-sam' ? [['sam', 'Dec 14', 'Handed my SDR accounts over to you. Notes are on the deals. Good luck!']] : c.startsWith('dm-') ? [] : W.channels[c].msgs), ...(crm.msgs[c] || [])];
  const statusOf = id => id === 'katrin' ? 'Listening in on calls today' : nice((W.team[id] || {}).status);
  function chatLog(c) {
    const t = thread(c), dm = c.startsWith('dm-') ? c.slice(3) : null;
    return `<div class="cx-log">${t.length ? '' : `<p class="cx-none">This is the start of your conversation with ${pname(dm)}.</p>`}
     ${t.map(([by, tm, x, sys], i) => {
      if (sys) return `<p class="cx-sys">${esc(x)}</p>`;
      const me = by === 'you', same = t[i - 1] && t[i - 1][0] === by && !t[i - 1][3]; // the face and the name only once per turn
      return `<div class="cx-cm ${me ? 'mine' : ''}">${me ? '' : same ? '<i class="cx-gap"></i>' : pav(by, 32)}<div>${same ? '' : `<span class="cx-said">${me ? '' : `<b>${dm ? fname(by) : pname(by)}</b>`}${tm}</span>`}<p>${me ? esc(x) : x}</p></div></div>`;
    }).join('')}
     ${crm.typing === c ? `<p class="cx-sys cx-dots">${fname(dm || 'ole')} is typing<i></i><i></i><i></i></p>` : ''}</div>
     <form id="chatf" data-chan="${c}" class="cx-cin" autocomplete="off"><input id="chati-${c}" data-draft="chat-${c}" value="${esc(crm.drafts['chat-' + c] || '')}" aria-label="Message" placeholder="Message ${dm ? fname(dm) : W.channels[c].name}"><button aria-label="Send">${ic('send', 18)}</button></form>`;
  }
  function chatView() {
    const c = crm.chan, dm = c.startsWith('dm-') ? c.slice(3) : null;
    const item = (id, label, icon) => { const u = crm.unread[id] || 0; return `<button class="cx-chan ${c === id ? 'on' : ''} ${u ? 'un' : ''}" data-view="chat" data-chan="${id}">${icon}<span class="cx-clip">${label}</span>${u ? `<em>${u}</em>` : ''}</button>`; };
    return sheet('chat', 'Team chat', `<div class="cx-list" data-scroll="chans"><h3>Direct messages</h3>${DMS.map(p => item('dm-' + p, pname(p), pav(p, 28))).join('')}
      <h3>Channels</h3>${Object.keys(W.channels).map(id => item(id, id, `<span class="cx-hash">${ic('hash', 16)}</span>`)).join('')}</div>
     <div class="cx-pane cx-chat"><div class="cx-chh">${back('Chats')}${dm ? pav(dm, 36) : ''}<div><b>${dm ? pname(dm) : W.channels[c].name}</b>${dm ? AI : ''}<span>${dm ? statusOf(dm) : c === 'sales-floor' ? 'Katrin, Ole, Priya, Sam and you' : 'Everyone at Plotline'}</span></div></div>${chatLog(c)}</div>`, `cx-two ${crm.chanPicked ? 'has' : ''}`);
  }

  /* calendar: the week, and a list on small screens */
  function events() {
    const l = W.cal.slice();
    QUEUE.forEach(([p, deal]) => {
      const r = recOf(p);
      if (!r || !r.date || !r.time || r.next === 'None') return;
      const day = (r.date.match(/\b(\d{1,2})\b/) || [])[1];
      if (day && (+day < 16 || +day > 18)) return; // another week: not on this week's grid
      const dd = /thu|17/i.test(r.date) ? 3 : /fri|18/i.test(r.date) ? 4 : /wed|16|today/i.test(r.date) ? 2 : -1; // nothing is booked in the past
      const hm = (r.time.match(/(\d{1,2})[:.]?(\d{2})?/) || []);
      let h = +hm[1] + (+(hm[2] || 0)) / 60;
      if (h > 0 && h < 7) h += 12; // "2" or "2:00" means 14:00 in an office calendar
      if (dd >= 0 && hm[1] && h >= 8 && h < 18) l.push({ d: dd, h, len: .5, t: `${r.next}, ${W.deals[deal].name}`, who: r.who || pname(p), mine: 1 });
    });
    return l;
  }
  function calView() {
    const days = [['Mon', 14], ['Tue', 15], ['Wed', 16], ['Thu', 17], ['Fri', 18]], H0 = 8, H1 = 18, ev = events(), pct = h => (h / (H1 - H0) * 100).toFixed(2) + '%';
    const block = e => `<div class="cx-ev ${e.mine ? 'mine' : ''} ${e.done ? 'done' : ''} ${e.len < .6 ? 'short' : ''}" style="top:${pct(e.h - H0)};height:calc(${pct(e.len)} - 3px)" title="${esc(nice(e.t))}"><b>${esc(nice(e.t))}</b><span>${hhmm(e.h)}, ${esc(e.who)}</span></div>`;
    return sheet('cal', 'Calendar', `${head('This week', 'December, Berlin time')}
     <div class="cx-week"><div class="cx-wh"><span></span>${days.map(([d, n], i) => `<span class="${i === 2 ? 'today' : ''}">${d} <b>${n}</b></span>`).join('')}</div>
      <div class="cx-wg"><div class="cx-hrs">${Array.from({ length: H1 - H0 }, (_, i) => `<span style="top:${pct(i)}">${H0 + i}:00</span>`).join('')}</div>
       ${days.map((_, d) => `<div class="cx-day ${d === 2 ? 'today' : ''}">${ev.filter(e => e.d === d).map(block).join('')}${d === 2 ? `<i class="cx-now" style="top:${pct(wmin() / 60 - H0)}"><span data-wclock>${wnow()}</span></i>` : ''}</div>`).join('')}
      </div></div>
     <div class="cx-agenda" data-scroll="agenda">${[[2, 'Today'], [3, 'Tomorrow'], [4, 'Friday']].map(([d, l]) => `<section><h3>${l}, Dec ${days[d][1]}</h3>${ev.filter(e => e.d === d).sort((a, b) => a.h - b.h).map(e => `<div class="cx-ag ${e.mine ? 'mine' : ''} ${e.done ? 'done' : ''}"><span>${hhmm(e.h)}</span><div><b>${esc(nice(e.t))}</b><span>${esc(e.who)}</span></div></div>`).join('')}</section>`).join('')}</div>`);
  }

  /* deals: the pipeline of the team, yours first */
  const STAGES = ['Lead', 'Contacted', 'Discovery', 'Demo booked', 'Trial'];
  function dealsView() {
    const ids = Object.keys(W.deals).filter(id => crm.dall || W.deals[id].owner === 'you').sort((a, b) => (W.deals[b].owner === 'you') - (W.deals[a].owner === 'you'));
    const card = id => {
      const d = W.deals[id], mine = d.owner === 'you', pid = PID_OF[id];
      return `<button class="cx-deal ${mine ? 'mine' : ''}" data-view="deal" data-deal="${id}"><b>${d.name}</b><span>${eur(dealVal(d))} a year</span><span class="cx-own">${mine ? av(pid, 22) + pname(pid) : pav(d.owner, 22) + pname(d.owner)}</span></button>`;
    };
    const cols = [...STAGES, ...new Set(ids.map(stageOf).filter(s => !STAGES.includes(s)))]; // a call can end in a stage of its own: Nurture, Lost
    const total = eur(ids.reduce((n, id) => n + dealVal(W.deals[id]), 0));
    return sheet('deals', 'Deals', `${head('Deals', `${ids.length} open, ${total} a year`, tabs([['board', 'Board'], ['table', 'Table']], crm.dmode, 'data-dmode') + tabs([[0, 'Mine'], [1, 'Whole team']], crm.dall, 'data-dall'))}
     ${crm.dmode === 'board' ? `<div class="cx-kan" style="--n:${cols.length}" data-scroll="kan">${cols.map(s => { const l = ids.filter(id => stageOf(id) === s); return `<div class="cx-col"><h3>${s}<span>${l.length || ''}</span></h3>${l.map(card).join('')}</div>`; }).join('')}</div>`
      : `<div class="cx-rows" data-scroll="deals"><div class="cx-tr th"><span>Deal</span><span>Stage</span><span>Value a year</span><span>Owner</span><span>Close</span></div>${ids.map(id => { const d = W.deals[id], c = dealContact(d); return `<button class="cx-tr" data-view="deal" data-deal="${id}"><span class="cx-who">${d.pid ? av(d.pid, 32) : iniAv(c[0], 32)}<span><b>${d.name}</b>${c[0]}</span></span><span>${stageOf(id)}</span><span>${eur(dealVal(d))}</span><span>${pname(d.owner)}</span><span>${d.close}</span></button>`; }).join('')}</div>`}`);
  }

  /* the file of a deal: what happened, and the facts next to it */
  const KIND = { web: 'globe', open: 'eye', note: 'note', call: 'phone', form: 'inbox', owner: 'users', email: 'mail', reply: 'mail', task: 'task', log: 'phone', stage: 'deals' };
  function activity(id) {
    const p = PID_OF[id], r = p && recOf(p), out = [];
    if (p && doneOf(p)) out.push(r
      ? { kind: 'log', t: `Today, ${atOf(p)}`, a: `You called ${fname(p)}, ${durOf(p)}`, b: `${esc(r.outcome)}. Stage: ${esc(r.stage || stageOf(id))}. ${r.next && r.next !== 'None' ? `Next: ${esc([r.next.toLowerCase(), r.date, r.time].filter(Boolean).join(' '))}${r.who ? ' with ' + esc(r.who) : ''}.` : 'No next step.'}`, full: r.notes ? esc(r.notes) : '', mine: 1, openAlways: 1 }
      : { kind: 'call', t: `Today, ${atOf(p)}`, a: `You called ${fname(p)}, ${durOf(p)}`, b: 'The outcome isn’t logged yet.', cta: p });
    return [...(crm.act[id] || []).slice().reverse(), ...out, ...(W.activity[id] || [])];
  }
  function actItem(x, id) {
    const key = actKey(id, x), open = crm.open[key] || x.openAlways, seq = x.kind === 'open';
    return `<li class="${x.mine ? 'mine' : ''}"><span class="cx-k">${ic(KIND[x.kind] || 'note', 16)}</span><div><div class="cx-l"><b>${nice(x.a)}</b><span class="cx-when">${x.t}</span></div>
     ${x.kind === 'note' && !x.mine ? `<p>“${esc(nice(open ? x.full : x.b))}”</p>` : x.b ? `<p>${nice(x.b)}</p>` : ''}
     ${open && x.pages ? pagesOf(x) : ''}${seq && crm.open['seq-q4-1'] ? seqMail(PID_OF[id]) : ''}${open && x.full && x.mine ? `<div class="cx-quote">${x.full.split('\n').map(l => `<p>${l}</p>`).join('')}</div>` : ''}
     ${seq ? more('seq-q4-1', 'seq', 'Hide the email', 'Read the email') : (x.full || x.pages) && !x.openAlways ? more(key, x.kind, 'Show less', x.pages ? 'See which pages' : x.kind === 'note' ? 'Read the whole note' : 'Read the email') : ''}
     ${x.cta ? `<a class="btn" href="#call-${x.cta}" data-finishlog>${ic('phone', 17)}Finish logging the call</a>` : ''}</div></li>`;
  }
  function composer() {
    const c = crm.composer, d = c.deal, k = `${c.mode}-${d || 'x'}`, task = c.mode === 'task';
    return `<form class="cx-compose" id="cpf" data-mode="${c.mode}" data-deal="${d}" autocomplete="off">
     ${task ? `<div class="cx-taskin"><input id="cp-${k}" data-draft="${k}" value="${esc(crm.drafts[k] || '')}" placeholder="What needs to happen?" aria-label="Task"><label><span class="sr">Due</span><select id="cpd-${k}" data-draft="${k}-due">${['Today', 'Tomorrow', 'Fri'].map(o => `<option ${crm.drafts[k + '-due'] === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label></div>`
      : `<textarea id="cp-${k}" data-draft="${k}" placeholder="Write a note for this deal…" aria-label="Note">${esc(crm.drafts[k] || '')}</textarea>`}
     <div class="cx-send"><button type="button" class="cx-pill" data-cancel>Cancel</button><button class="btn">Save ${task ? 'task' : 'note'}</button></div></form>`;
  }
  function taskRow(t, link) {
    const done = taskDone(t), late = !done && AUTO[t.id] && !/^log/.test(t.id) && nextCall() === AUTO[t.id];
    return `<div class="cx-task ${done ? 'done' : ''}"><label><input type="checkbox" data-task="${t.id}" ${done ? 'checked' : ''}><span><b>${esc(t.t)}</b>${link ? esc(t.c) : ''}</span></label>${t.deal && link ? `<button class="cx-more" data-view="deal" data-deal="${t.deal}">Open<span class="sr"> ${esc(t.c)}</span>${ic('right', 16)}</button>` : ''}<span class="cx-when ${late ? 'late' : ''}">${esc(t.due)}</span></div>`;
  }
  function callBtn(pid) {
    const ph = phaseOf(pid);
    if (['ringing', 'live', 'wrap'].includes(ph)) return `<a class="btn ghost" href="#call-${pid}">${ic('phone', 17)}${ph === 'wrap' ? 'Log this call' : 'Back to the call'}</a>`;
    return canDial(pid) ? `<a class="btn ghost" href="#call-${pid}" data-dial="${pid}">${ic('phone', 17)}Call ${fname(pid)}</a>` : state(pid);
  }
  function dealView() {
    const id = W.deals[crm.deal] ? crm.deal : 'kranich', d = W.deals[id], mine = d.owner === 'you', c = dealContact(d), p = d.pid && T.prospects[d.pid], pid = PID_OF[id];
    const now = stageOf(id), steps = [...STAGES, 'Won', ...([...STAGES, 'Won'].includes(now) ? [] : [now])], si = steps.indexOf(now), all = activity(id), mineTasks = tasks().filter(t => t.deal === id), at = i => i < si && si < 6 ? 'past' : i === si ? 'cur' : '';
    const tab = { Activity: all, Emails: all.filter(x => ['email', 'open', 'reply'].includes(x.kind)), Calls: all.filter(x => ['call', 'log'].includes(x.kind)), Notes: all.filter(x => x.kind === 'note' || x.kind === 'log'), Tasks: null }[crm.tab];
    const fact = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
    const from = BACK[crm.from] ? crm.from : 'home';
    return `<nav class="cx-crumb" aria-label="Where you are"><button class="p-link" data-view="${from}">${BACK[from]}</button><span>/</span><span>${d.name}</span></nav><div class="cx-filed"><section class="p-card cx-main" aria-label="${d.name}">
      <header class="cx-h"><div><h2>${d.name}</h2><p>${d.industry} in ${d.city}, ${d.seats} people</p></div>${mine && p ? `<div class="cx-hr">${state(pid)}</div>` : ''}</header>
      ${mine ? '' : `<p class="cx-hint">${ic('lock', 16)}${pname(d.owner)} owns this deal. You can look, not edit.</p>`}
      <div class="cx-steps" role="group" aria-label="Stage of the deal">${steps.map((x, i) => mine ? `<button class="${at(i)}" data-stage="${x}" ${i === si ? 'aria-current="step"' : `title="Move to ${x}"`}>${x}</button>` : `<span class="${at(i)}">${x}</span>`).join('')}</div>
      <div class="cx-bar">${tabs(['Activity', 'Emails', 'Calls', 'Notes', 'Tasks'].map(x => [x, x]), crm.tab, 'data-dtab')}${mine ? `<div class="cx-hr"><button class="cx-pill" data-compose="note" data-deal="${id}">${ic('note', 18)}Note</button><button class="cx-pill" data-compose="task" data-deal="${id}">${ic('task', 18)}Task</button>${p ? `<button class="cx-pill" data-newmail="${d.pid}">${ic('mail', 18)}Email</button>` : ''}</div>` : ''}</div>
      ${crm.composer && crm.composer.deal === id ? composer() : ''}
      ${tab ? (tab.length ? `<ol class="cx-tl">${tab.map(x => actItem(x, id)).join('')}</ol>` : '<p class="cx-none">Nothing here yet.</p>') : mineTasks.length ? mineTasks.map(t => taskRow(t)).join('') : '<p class="cx-none">No open tasks.</p>'}</section>
     <aside class="p-card cx-facts" aria-label="Contact and deal"><header>${p ? av(d.pid, 44) : iniAv(c[0], 44)}<div><h2>${c[0]} ${p ? '<span class="rm-ai">AI buyer</span>' : ''}</h2><p>${c[1]}</p></div></header>
      <dl class="p-facts">${p ? fact('Phone', p.phone) + fact('Email', p.email) : ''}${fact('Uses today', d.uses)}${d.others.map(o => fact('Also there', `${o[0]}, ${nice(o[1])}`)).join('')}${fact('Came from', nice(d.source))}${fact('Worth', `${eur(dealVal(d))} a year<span>${d.seats} seats at €29 a month</span>`)}${fact('Expected close', d.close)}${fact('Lead score', `${d.score}, ${d.score >= 70 ? 'warm' : d.score >= 45 ? 'engaged' : 'cold'}<span>${PV.rule}</span>`)}${mine ? '' : fact('Owner', pname(d.owner))}</dl></aside></div>`;
  }

  /* search everything: one box over contacts, calls and tasks */
  function findView(body) {
    const open = tasks().filter(t => t.today && !taskDone(t)).length;
    return sheet('find', 'Search everything', `<form class="cx-ask" id="qf" role="search" autocomplete="off">${ic('search', 18)}<input id="crmq" data-draft="q" value="${esc(crm.drafts.q || '')}" placeholder="Search deals, contacts and email" aria-label="Search deals, contacts and email"><kbd>Ctrl K</kbd></form>
     <div id="qres" class="cx-rows" hidden></div>
     <div id="cx-browse"><div class="cx-bar">${tabs([['contacts', 'Contacts'], ['calls', 'Calls'], ['tasks', open ? `Tasks, ${open} open` : 'Tasks'], ], crm.view, 'data-view')}${crm.view === 'tasks' ? `<button class="cx-pill" data-compose="task" data-deal="">${ic('task', 18)}New task</button>` : ''}</div>${body}</div>`);
  }
  function contactsView() {
    const rows = Object.entries(W.deals).flatMap(([id, d]) => {
      const c = dealContact(d), same = { id, co: d.name, own: d.owner };
      return [{ ...same, pid: d.pid, n: c[0], r: c[1], last: (activity(id)[0] || {}).t || '', st: stageOf(id) }, ...d.others.map(o => ({ ...same, n: o[0], r: nice(o[1]), last: 'Oct, newsletter', st: '' }))];
    });
    return findView(`<div class="cx-rows" data-scroll="contacts"><div class="cx-tr th"><span>Contact</span><span>Company</span><span>Owner</span><span>Last activity</span><span>Deal</span></div>${rows.map(x => `<button class="cx-tr" data-view="deal" data-deal="${x.id}"><span class="cx-who">${x.pid ? av(x.pid, 32) : iniAv(x.n, 32)}<span><b>${x.n}</b>${x.r}</span></span><span>${x.co}</span><span>${pname(x.own)}</span><span>${x.last}</span><span>${x.st}</span></button>`).join('')}</div>`);
  }
  function callsView() {
    const hist = [...PIDS.slice().reverse().filter(doneOf).map(p => ['you', pname(p), W.deals[DEAL_OF[p]].name, `Today ${atOf(p)}`, durOf(p), recOf(p) ? 'Logged' : 'Not logged yet', 1]),
      ['ole', 'Lea Hartmann', 'Pixelhof', 'Dec 15', '4:12', 'Call back in January'], ['priya', 'Sophie Wolff', 'Formfabrik', 'Dec 14', '6:30', 'Meeting booked'], ['ole', 'Finn Petersen', 'Kollektiv Nord', 'Dec 14', '2:05', 'Follow-up'], ['sam', 'Jonas Weber', 'Kranich Studio', 'Dec 9', '0:00', 'No answer']];
    return findView(`<div class="cx-rows" data-scroll="calls"><h3>Your queue today</h3>${QUEUE.map(([pid, d]) => `<div class="cx-tr q"><span class="cx-who">${av(pid, 32)}<span><b>${pname(pid)}</b>${W.deals[d].name}<span class="cx-tel">, ${T.prospects[pid].phone}</span></span></span>${callBtn(pid)}</div>`).join('')}
      <h3>The team’s last calls</h3>${hist.map(([rep, n, co, t, dur, o, me]) => `<div class="cx-tr"><span class="cx-who">${pav(rep, 32)}<span><b>${pname(rep)}</b>called ${n}, ${co}</span></span><span>${esc(o)}</span><span>${t}</span><span>${dur}</span><span>${me ? 'Recording after the hour' : dur === '0:00' ? '' : 'Recording, rep only'}</span></div>`).join('')}</div>`);
  }
  function tasksView() {
    const all = tasks(), open = all.filter(t => !taskDone(t)), part = (t, l) => l.length ? `<h3>${t}</h3>${l.map(x => taskRow(x, true)).join('')}` : '';
    return findView(`${crm.composer && crm.composer.mode === 'task' ? composer() : ''}<div class="cx-rows" data-scroll="tasks">${part('Today', open.filter(t => t.today)) || '<p class="cx-none">All done for today.</p>'}${part('Later', open.filter(t => !t.today))}${part('Done', all.filter(taskDone))}</div>`);
  }
  function search(q) {
    const box = $('#qres'), rest = $('#cx-browse'); if (!box) return;
    q = q.trim().toLowerCase(); const on = q.length >= 2; box.hidden = !on; rest.hidden = on; if (!on) return;
    const hits = [];
    Object.entries(W.deals).forEach(([id, d]) => { const c = dealContact(d); if ([d.name, c[0], d.city, ...d.others.map(o => o[0])].join(' ').toLowerCase().includes(q)) hits.push([d.pid ? av(d.pid, 32) : iniAv(c[0], 32), d.name, `${c[0]}, ${stageOf(id)}`, `data-view="deal" data-deal="${id}"`]); });
    mails().forEach(m => { if ((m.name + ' ' + m.s).toLowerCase().includes(q)) hits.push([pav(m.from, 32), nice(m.s), `Email from ${m.name}, ${m.t}`, `data-view="inbox" data-mail="${m.id}"`]); });
    box.innerHTML = hits.length ? hits.slice(0, 8).map(([face, a, b, at]) => `<button class="cx-tr q" ${at}><span class="cx-who">${face}<span><b>${esc(a)}</b>${esc(b)}</span></span>${ic('right', 18)}</button>`).join('') : `<p class="cx-none">Nothing with “${esc(q)}”.</p>`;
  }

  /* ---------- screen ---------- */
  const V = { home: accountsView, inbox: inboxView, chat: chatView, cal: calView, pipeline: dealsView, deal: dealView, contacts: contactsView, calls: callsView, tasks: tasksView };
  const view = () => V[crm.view] ? crm.view : 'home';
  const crmScreen = () => `<div class="screen pro crm cx-v-${view()}">${PRO.head('CRM', 'Your accounts at Plotline. Read up on a buyer, then call. Inbox, team chat, calendar and deals are one tab away.', `<div class="cx-next"><span class="cx-left"><b data-clock>${mmss2(leftS())}</b> left in your hour</span>${nextAct()}</div>`)}${tabBar()}${V[view()]()}</div>`;

  /* ---------- world events (run every second while the CRM is open) ---------- */
  const fire = (k, cond, fn) => { if (!crm.fired[k] && cond) { crm.fired[k] = 1; fn(); save(); } };
  function chatIn(c, by, x, toast) {
    (crm.msgs[c] = crm.msgs[c] || []).push([by, wnow(), x]);
    const reading = onCrm() && crm.view === 'chat' && crm.chan === c;
    if (!reading) crm.unread[c] = (crm.unread[c] || 0) + 1;
    notify({ who: by, title: pname(by) + (c.startsWith('dm-') ? '' : ' in ' + W.channels[c].name), body: x, go: { view: 'chat', chan: c } }, toast && !reading);
    if (reading) crm.notifs[0].unread = 0;
    save(); paint();
  }
  function tomArrive(via) {
    crm.tom = { at: Math.round(elapsed()), t: wnow(), via };
    track('curveball.arrived', { via, world: crm.tom.t });
    notify({ who: 'tom', title: 'Tom Fischer', body: T.curveball ? T.curveball.subj : W.tomMail.s, go: { view: 'inbox', mail: 'tom' } }, via !== 'call');
    save(); paint();
  }
  function worldTick() {
    tick();
    const h = location.hash;
    if (h.startsWith('#call') && !crm.tom && typeof call !== 'undefined' && call.pid === 'jonas' && call.toast) tomArrive('call');
    QUEUE.forEach(([p]) => { if (doneOf(p) && !(crm.callAt || {})[p]) { crm.callAt = Object.assign(crm.callAt || {}, { [p]: wnow() }); save(); } });
    if (h !== '#crm') return;
    const e = elapsed();
    if (callDone() && !crm.doneAt) { crm.doneAt = wnow(); crm.doneSec = Math.round(e); save(); }
    fire('ole', e >= 25 && crm.view !== 'chat', () => chatIn('sales-floor', 'ole', 'Anyone else getting an echo on the dialer? Headset fixed it for me.', false));
    fire('tom', e >= 240 || callDone(), () => tomArrive(callDone() ? 'after-call' : 'crm'));
    fire('nudge', e >= 180 && !crm.dialAt && !callDone() && !sampleDone('jonas'), () => { track('manager.nudge', { reason: 'not dialed yet', secs: Math.round(e) }); chatIn('dm-katrin', 'katrin', 'All good? Jonas is usually easiest to reach before 10.', true); });
    fire('logask', callPhase() === 'wrap' && crm.doneSec && e - crm.doneSec >= 40, () => { track('manager.nudge', { reason: 'call not logged' }); chatIn('dm-katrin', 'katrin', 'Saw you finished with Jonas. Log it before our 1:1, please.', true); });
    fire('remind', wmin() >= 10 * 60 + 15, () => notify({ who: 'katrin', title: 'In 15 min: 1:1 Katrin / You', body: '10:30, room “Elbe”', go: { view: 'cal' } }));
  }
  setInterval(worldTick, 1000);
  /* the hour moved on somewhere else (a call was graded, a sample hour was loaded): repaint if that changes what this page says */
  let hourSig = '';
  document.addEventListener('hour:update', () => { hourAt = 0; const H = hour() || {}, sig = [H.done, H.unlocked, H.met].join(); if (sig !== hourSig) { hourSig = sig; paint(); } });
  /* candidate-side toasts never follow you off the CRM (results, employer pages), and you always come back to Accounts, on the next buyer */
  addEventListener('hashchange', () => { if (!onCrm()) { const b = document.getElementById('cx-toasts'); if (b) b.innerHTML = ''; Object.assign(crm, { view: 'home', front: null, notifOpen: false }); save(); } });

  /* Katrin's replies: short, a real manager who wants you to own it */
  function katrinSays(x) {
    const s = x.toLowerCase();
    if (/price|cost|€|eur|discount|cheap/.test(s)) return 'List price is on the product sheet: €29 a seat a month, 14-day trial. Don\'t lead with it.';
    if (/tom|nordlicht/.test(s)) return 'Your call how you answer Tom. Just don\'t leave him waiting till tomorrow.';
    if (/mara/.test(s)) return 'Mara is the MD. Jonas reports to her.';
    if (/jonas|kranich|sam|note|history/.test(s)) return 'Sam left notes on the deal. Read them, then decide.';
    if (/aylin|brightside/.test(s)) return 'Aylin is after our 1:1. Focus on Jonas first.';
    if (/log|crm|stage/.test(s)) return 'Log what you heard in their words, and the next step with a date.';
    if (/help|stuck|unsure|not sure|don't know|\?/.test(s)) return 'What would you do? Tell me your plan and I\'ll say if I\'d change anything.';
    return ['Got it.', 'Okay. Your call.', 'Sounds good. Keep going.'][(crm.msgs['dm-katrin'] || []).length % 3];
  }
  const REPLY = { sam: null, ole: 'Ha, welcome! Katrin knows those accounts better than me, ask her.', priya: 'Hi! Prepping a demo, talk at lunch?' };
  function sendChat(c, x) {
    (crm.msgs[c] = crm.msgs[c] || []).push(['you', wnow(), x]); crm.drafts['chat-' + c] = '';
    const meta = { chan: c, text: x, chars: x.length, view: crm.view, beforeDial: !crm.dialAt && !callDone(), afterCall: callDone() };
    if (c === 'dm-katrin') track('manager.message', meta); else track('chat.message', meta);
    save(); paint();
    const who = c.startsWith('dm-') ? c.slice(3) : (crm.msgs[c].filter(m => m[0] === 'you').length === 1 ? 'ole' : null);
    if (who === 'sam') { setTimeout(() => { (crm.msgs[c]).push(['sam', wnow(), 'Sam is in customer meetings until 14:00. Notifications are paused.', 1]); save(); paint(); }, 900); return; }
    const reply = who === 'katrin' ? katrinSays(x) : c.startsWith('dm-') ? (crm.fired['r-' + who] ? null : REPLY[who]) : 'Welcome aboard!';
    if (!reply) return; crm.fired['r-' + who] = 1;
    setTimeout(() => { crm.typing = c; paint(); }, 900);
    setTimeout(() => { crm.typing = null; chatIn(c, who, reply, true); }, who === 'katrin' ? 2600 + Math.min(2000, reply.length * 25) : 3500);
  }

  function sendMail(id, body) {
    const m = mails().find(x => x.id === id);
    const to = id ? m.from : crm.drafts['nm-to'] || (crm.compose && crm.compose.to) || '';
    const subj = id ? 'Re: ' + m.s : (crm.drafts['nm-subj'] || '(no subject)');
    crm.sent.push({ to, toName: pname(to), subj, body, t: wnow() });
    if (id) { (crm.thread[id] = crm.thread[id] || []).push({ me: 1, t: wnow(), x: body }); crm.drafts['reply-' + id] = ''; }
    else { crm.drafts['nm-body'] = ''; crm.drafts['nm-subj'] = ''; crm.drafts['nm-to'] = ''; crm.compose = null; crm.folder = 'sent'; crm.mail = 'sent' + (crm.sent.length - 1); }
    const dealId = { jonas: 'kranich', aylin: 'brightside', tom: 'nordlicht' }[to];
    if (dealId) (crm.act[dealId] = crm.act[dealId] || []).push({ kind: 'email', t: 'Today, ' + wnow(), a: `Email sent: "${esc(subj)}"`, b: 'You', full: esc(body), mine: 1 });
    if (id === 'tom') {
      const q = /\?/.test(body), price = /€|eur|29|261|price|cost/i.test(body);
      track('curveball.replied', { secsAfterArrival: crm.tom ? Math.round(elapsed()) - crm.tom.at : null, chars: body.length, askedQuestion: q, quotedPrice: price, mentionsTrial: /trial/i.test(body), offeredCall: /call|minutes|meet|demo/i.test(body), usedSnippet: !!crm.snipUsed, demoTyped: !!crm.auto['reply-tom'] && !crm.typed['reply-tom'], beforeCall: !callDone() });
      setTimeout(() => {
        (crm.thread.tom = crm.thread.tom || []).push({ t: wnow(), x: q ? 'Good question. 4 of us plan projects, the others just need to see the plan. Does that change anything?\n\nTom' : 'Thanks. I\'ll think about it.\n\nTom' });
        crm.read.tom = false; crm.tomReplyAt = wnow(); track('curveball.prospect_replied', { engaged: q });
        notify({ who: 'tom', title: 'Tom Fischer', body: q ? 'Good question. 4 of us plan projects…' : 'Thanks. I\'ll think about it.', go: { view: 'inbox', mail: 'tom' } });
        save(); paint();
      }, 30000);
    } else track('email.sent', { to, subject: subj, chars: body.length, reply: !!id });
    save(); paint();
  }

  /* ---------- events ---------- */
  document.addEventListener('input', e => {
    const k = e.target.dataset && e.target.dataset.draft; if (!k) return;
    crm.drafts[k] = e.target.value;
    if (e.isTrusted && !crm.typed[k]) { crm.typed[k] = 1; e.target.classList.remove('cx-typing'); if (k === 'reply-tom') track('curveball.reply_started', { secsAfterArrival: crm.tom ? Math.round(elapsed()) - crm.tom.at : null }); }
    if (k === 'q') search(e.target.value);
    save();
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.snip !== undefined && t.value !== '') {
      const k = t.dataset.snip, [n, txt] = W.snippets[+t.value], first = k === 'reply-tom' ? 'Tom' : 'there';
      crm.drafts[k] = txt.replace('{first}', first) + (crm.drafts[k] ? '\n\n' + crm.drafts[k] : ''); crm.typed[k] = 1; crm.snipUsed = n;
      track(k === 'reply-tom' ? 'curveball.snippet' : 'email.snippet', { snippet: n }); save(); paint();
    } else if (t.dataset && t.dataset.task) {
      crm.tasksDone[t.dataset.task] = t.checked; track('crm.task', { task: t.dataset.task, done: t.checked }); save(); paint();
    }
  });
  document.addEventListener('paste', e => { if (!onCrm()) return; const k = e.target.dataset && e.target.dataset.draft; track('clipboard.paste', { field: k || e.target.id || 'page', chars: ((e.clipboardData && e.clipboardData.getData('text')) || '').length }); });
  /* Ctrl K finds anything from anywhere in the CRM; Esc closes the notifications */
  addEventListener('keydown', e => {
    if (!onCrm() || !$('#map').hidden) return;
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); if (!$('#crmq')) { openView({ view: 'contacts' }); paint(); } $('#crmq').focus(); }
    else if (e.key === 'Escape' && crm.notifOpen) { crm.notifOpen = false; paint(); }
  }, true);
  /* the whole row of an account selects it, not only its name */
  document.addEventListener('click', e => { const row = onCrm() && e.target.closest && e.target.closest('tr[data-front]'); if (row && !e.target.closest('button,a')) pick(row.dataset.front); });

  function openView(ds) {
    const v = ds.view;
    const extra = {};
    if (ds.deal) { extra.deal = ds.deal; extra.tab = 'Activity'; }
    if (ds.mail) { extra.mail = ds.mail; extra.compose = null; if (!ds.mail.startsWith('sent')) extra.folder = 'inbox'; }
    if (ds.chan) { extra.chan = ds.chan; extra.chanPicked = 1; crm.unread[ds.chan] = 0; }
    if (v === 'chat' && !ds.chan) extra.chanPicked = 0;
    if (v === 'inbox' && !ds.mail) { extra.mail = null; }
    if (v === 'deal' && crm.composer && crm.composer.deal !== (ds.deal || crm.deal)) extra.composer = null;
    if (v === 'deal' && crm.view !== 'deal') extra.from = crm.view; // the way back from a file
    go(v, extra);
    if (ds.mail && !crm.read[ds.mail]) { crm.read[ds.mail] = true; track(ds.mail === 'tom' ? 'curveball.opened' : 'email.opened', { mail: ds.mail, secsAfterArrival: ds.mail === 'tom' && crm.tom ? Math.round(elapsed()) - crm.tom.at : undefined, beforeCall: !callDone() }); }
    if (ds.mail === 'sam' || ds.mail === 'katrin') crm.research[ds.mail === 'sam' ? 'handover' : 'brief'] = 1;
    const label = v + (ds.deal ? ':' + ds.deal : ds.chan ? ':' + ds.chan : ds.mail ? ':' + ds.mail : '');
    if (!crm.dialAt) crm.research.views.push(label);
    track('crm.view', { view: label });
    crm.notifs.forEach(n => { if (n.go.view === v && (!n.go.mail || n.go.mail === ds.mail) && (!n.go.chan || n.go.chan === ds.chan)) n.unread = 0; });
    const q = $('#crmq'); if (q && q.value) { crm.drafts.q = ''; }
    save();
  }

  function pick(pid) {
    if (pid === frontOf()) return true;
    crm.front = pid; if (!crm.dialAt) crm.research.views.push('desk:' + DEAL_OF[pid]); track('crm.view', { view: 'desk:' + DEAL_OF[pid] });
    save(); paint(); return true;
  }
  SCREENS.crm = {
    tone: 'paper',
    render: crmScreen,
    island: () => '', // the buttons are inside the page: the next step in its header, the rest next to what they act on
    enter() { after(); worldTick(); if (!crm.fired.enter) { crm.fired.enter = 1; track('crm.view', { view: crm.view + ':first' }); save(); } },
    click(t, ds) {
      if ('dial' in ds) {
        if (!crm.dialAt) { crm.dialAt = Math.round(elapsed()); const R = crm.research; track('crm.dial', { to: ds.dial, secsSinceStart: crm.dialAt, readSamNote: !!R.note, sawPricingVisit: !!R.pricing, readSequenceEmail: !!R.seq, readHandoverEmail: !!R.handover, openedDeal: R.views.some(v => v === 'deal:kranich'), viewsBefore: R.views.slice(0, 40), askedKatrin: (crm.msgs['dm-katrin'] || []).some(m => m[0] === 'you') }); save(); }
        else track('crm.dial', { to: ds.dial, secsSinceStart: Math.round(elapsed()), openedDeal: crm.view === 'deal' && crm.deal === DEAL_OF[ds.dial] });
        return true; /* the anchor's href="#call-<id>" does the navigation */
      }
      if ('finishlog' in ds) { track('crm.log', { action: 'open-dialer-wrap' }); return true; }
      if ('notif' in ds) { crm.notifOpen = !crm.notifOpen; if (crm.notifOpen) track('crm.notifications', { unread: crm.notifs.filter(n => n.unread).length }); paint(); return true; }
      if ('notifread' in ds) { crm.notifs.forEach(n => n.unread = 0); save(); paint(); return true; }
      if ('view' in ds && t.closest('.cx-toast')) t.closest('.cx-toast').remove();
      if ('view' in ds) {
        if (!onCrm()) { location.hash = 'crm'; openView(ds); return true; }
        const was = view(); openView(ds); paint();
        if (view() !== was) { scrollTo(0, 0); if (view() === 'contacts' && matchMedia('(hover:hover)').matches && !t.closest('.rm-tabs')) $('#crmq').focus({ preventScroll: true }); }
        return true;
      }
      if (!onCrm()) return false;
      if ('front' in ds) return pick(ds.front);
      if ('stage' in ds) {
        const id = crm.deal, from = stageOf(id), to = ds.stage; if (from === to) return true;
        crm.moved[id] = { stage: to, after: !!recOf(PID_OF[id]) };
        (crm.act[id] = crm.act[id] || []).push({ kind: 'stage', t: 'Today, ' + wnow(), a: `Moved to ${to}`, b: `You, it was in ${from}`, mine: 1 });
        track('crm.stage', { deal: id, from, stage: to, afterCall: doneOf(PID_OF[id]) });
      }
      else if ('dtab' in ds) { crm.tab = ds.dtab; track('crm.view', { view: `deal:${crm.deal}:${ds.dtab.toLowerCase()}` }); }
      else if ('expand' in ds) {
        const k = ds.expand; crm.open[k] = !crm.open[k];
        if (crm.open[k]) {
          if (ds.kind === 'note') { if (k.startsWith('kranich')) crm.research.note = 1; track('crm.view', { view: `deal:${k.split('-')[0]}:sam-note`, beforeDial: !crm.dialAt }); }
          if (ds.kind === 'web') { crm.research.pricing = 1; track('crm.view', { view: `deal:${k.split('-')[0]}:pricing-visit`, beforeDial: !crm.dialAt }); }
          if (ds.kind === 'seq') { if (k === 'seq-q4-1') crm.research.seq = 1; track('crm.view', { view: 'seq:' + k, beforeDial: !crm.dialAt }); }
        }
      }
      else if ('compose' in ds) { crm.composer = { mode: ds.compose, deal: ds.deal || '' }; if (crm.tab === 'Tasks' && ds.compose === 'note') crm.tab = 'Notes'; }
      else if ('cancel' in ds) crm.composer = null;
      else if ('newmail' in ds) { go('inbox', { compose: { to: ds.newmail }, mail: null, folder: 'inbox' }); crm.drafts['nm-to'] = ds.newmail; track('email.compose', { to: ds.newmail }); }
      else if ('cancelmail' in ds) crm.compose = null;
      else if ('back' in ds) { crm.mail = null; crm.compose = null; crm.chanPicked = 0; }
      else if ('folder' in ds) { crm.folder = ds.folder; crm.mail = null; crm.compose = null; }
      else if ('dmode' in ds) crm.dmode = ds.dmode;
      else if ('dall' in ds) crm.dall = +ds.dall;
      else return false;
      save(); paint(); return true;
    },
    submit(e) {
      const f = e.target; if (!onCrm() || !['chatf', 'mailf', 'cpf', 'qf'].includes(f.id)) return false;
      e.preventDefault();
      if (f.id === 'qf') { const b = $('#qres:not([hidden]) button'); if (b) b.click(); return true; }
      if (f.id === 'chatf') { const c = f.dataset.chan, x = (crm.drafts['chat-' + c] || '').trim(); if (x) sendChat(c, x); return true; }
      if (f.id === 'mailf') { const id = f.dataset.mail, body = (crm.drafts[id ? 'reply-' + id : 'nm-body'] || '').trim(); if (!body || (!id && !(crm.drafts['nm-to'] || (crm.compose && crm.compose.to)))) return true; sendMail(id, body); return true; }
      if (f.id === 'cpf') {
        const { mode, deal } = f.dataset, k = `${mode}-${deal || 'x'}`, x = (crm.drafts[k] || '').trim(); if (!x) return true;
        if (mode === 'note') { (crm.act[deal] = crm.act[deal] || []).push({ kind: 'note', t: 'Today, ' + wnow(), a: 'Your note', b: '', full: esc(x), mine: 1, openAlways: 1 }); track('notes.saved', { deal, chars: x.length, words: x.split(/\s+/).length, afterCall: callDone() }); }
        else { crm.extraTasks.push({ id: 'x' + crm.extraTasks.length, t: x, c: deal ? W.deals[deal].name : 'No deal', due: crm.drafts[k + '-due'] || 'Today', deal, today: (crm.drafts[k + '-due'] || 'Today') === 'Today' }); track('crm.task_created', { deal, text: x }); }
        crm.drafts[k] = ''; crm.composer = null; save(); paint(); return true;
      }
      return true;
    },
  };
  /* js/call.js asks for the old sidebar and top bar in its own drawing, which js/call-room.js replaces: nothing to show */
  Object.assign(window, { side: () => '', topb: () => '', salesFloor: () => '' });
})();
