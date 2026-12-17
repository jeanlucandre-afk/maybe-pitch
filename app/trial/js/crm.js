/* MAYBE trial · CRM workspace (#crm). Shares globals from js/core.js.
   A normal first morning in a sales CRM: home, inbox, chat, calendar, deals, contacts, calls, tasks, sequences, reports.
   The candidate sees only what a real SDR sees on day one. Everything they do is logged silently with track().
   Wrapped in an IIFE so helper names never collide with other screen files; side(), topb() and crm are exported. */
(() => {
  const W = T.workspace;
  IC.bell = 'M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0';
  IC.hash = 'M4 9h16M4 15h16M10 3L8 21M16 3l-2 18';
  IC.lock = 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4';
  IC.down = 'M6 9l6 6 6-6';
  IC.globe = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18';
  IC.headset = 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z';
  IC.eye = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6';

  /* ---------- state (persisted per browser session) ---------- */
  const SKEY = 'maybe-crm-state';
  const base = { view: 'home', tab: 'Activity', deal: 'kranich', mail: null, folder: 'inbox', chan: 'dm-katrin', seq: 'q4', dmode: 'board', dall: 1,
    drafts: {}, typed: {}, auto: {}, open: {}, composer: null, compose: null, notifOpen: false,
    msgs: {}, unread: {}, typing: null, notifs: [], fired: {}, tom: null, thread: {}, read: {}, sent: [], act: {}, tasksDone: {}, extraTasks: [],
    research: { views: [] }, dialAt: null, doneAt: null, tomReplyAt: null };
  let saved = {};
  try { if (readLog().length) saved = JSON.parse(sessionStorage.getItem(SKEY) || '{}'); else sessionStorage.removeItem(SKEY); } catch { }
  const crm = Object.assign({}, base, saved, { notifOpen: false, typing: null, composer: null });
  crm.chat = crm.chat || []; /* legacy key */
  window.crm = crm;
  const save = () => { try { const { notifOpen, typing, composer, ...keep } = crm; sessionStorage.setItem(SKEY, JSON.stringify(keep)); } catch { } };

  /* ---------- time: the hour runs from trialStart (same clock as the call screen) ---------- */
  const elapsed = () => Math.max(0, (Date.now() - trialStart) / 1000);
  const leftS = () => Math.max(0, 3600 - elapsed());
  const two = n => String(n).padStart(2, '0');
  const mmss2 = s => `${two(Math.floor(s / 60))}:${two(Math.floor(s % 60))}`;
  const wmin = () => W.start[0] * 60 + W.start[1] + Math.min(59, Math.floor(elapsed() / 60));
  const wnow = () => `${two(Math.floor(wmin() / 60))}:${two(wmin() % 60)}`;
  const onCrm = () => location.hash === '#crm';

  /* ---------- the calls (owned by js/call.js, read through window.TRIAL_CALLS) ---------- */
  const TC = () => window.TRIAL_CALLS;
  const call1 = () => { if (T.call1) return T.call1; try { return JSON.parse(sessionStorage.getItem('maybe-trial-call1') || 'null'); } catch { return null; } };
  const PID_OF = { kranich: 'jonas', brightside: 'aylin', nordlicht: 'tom' };
  const DEAL_OF = { jonas: 'kranich', aylin: 'brightside', tom: 'nordlicht' };
  const QUEUE = [['jonas', 'kranich', '10:30'], ['aylin', 'brightside', '10:50'], ['tom', 'nordlicht', '11:10']];
  const recOf = pid => TC() ? TC().rec(pid) : pid === 'jonas' ? call1() : null;
  const phaseOf = pid => TC() ? TC().phase(pid) : pid === 'jonas' && call1() ? 'logged' : 'idle';
  const doneOf = pid => ['wrap', 'logged'].includes(phaseOf(pid));
  const durOf = pid => { const d = (TC() ? TC().dur(pid) : (recOf(pid) || {}).dur) || 0; return `${Math.floor(d / 60)}:${two(d % 60)}`; };
  const nextCall = () => TC() ? TC().next() : 'jonas';
  const canDial = pid => nextCall() === pid && !(TC() && TC().busy());
  const callPhase = () => phaseOf('jonas');
  const callDone = () => doneOf('jonas');
  const callDur = () => durOf('jonas');
  const stageOf = id => { const r = PID_OF[id] && recOf(PID_OF[id]); return r && r.stage ? r.stage : W.deals[id].stage; };
  const dialBtn = (pid, h = '') => `<a class="btn" href="#call-${pid}" data-dial="${pid}" ${h ? `style="height:${h}px"` : ''}>${ic('phone', h ? 15 : 16)} ${h ? 'Dial' : 'Call ' + pname(pid).split(' ')[0]}</a>`;
  /* the way back to a call that is still open, or still to be logged */
  const openCallBtn = (pid, h = '') => { const ph = phaseOf(pid); if (!['ringing', 'live', 'wrap'].includes(ph)) return ''; return `<a class="btn" href="#call-${pid}" ${h ? `style="height:${h}px"` : ''}>${ic('phone', h ? 15 : 16)} ${ph === 'wrap' ? 'Log the call' : 'Back to call'}</a>`; };

  /* ---------- people ---------- */
  const PEEP = { katrin: T.manager.name, you: 'You', jonas: T.prospects.jonas.name, aylin: T.prospects.aylin.name, tom: T.prospects.tom.name };
  const pname = id => PEEP[id] || (W.team[id] || {}).name || id;
  const inits = n => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const iniAv = (name, s = 30, col = '#71717a') => `<span class="cx-ini" style="width:${s}px;height:${s}px;font-size:${Math.round(s * .38)}px;background:${col}" aria-hidden="true">${inits(name)}</span>`;
  const pav = (id, s = 30) => PEEP[id] ? av(id, s) : id === 'plotline' ? `<span class="cx-ini" style="width:${s}px;height:${s}px;background:var(--panel2);color:var(--ink)">${plot().replace('Plotline', '')}</span>` : iniAv(pname(id), s, (W.team[id] || {}).col);
  const isAI = id => !!PEEP[id] && id !== 'you';
  const dealVal = d => d.seats * 29 * 12;
  const dealContact = d => d.pid ? [pname(d.pid), T.prospects[d.pid].role] : d.contact;
  const dealIdByName = n => Object.keys(W.deals).find(k => W.deals[k].name === n);

  /* ---------- notifications + toasts ---------- */
  function toastBox() { let b = document.getElementById('cx-toasts'); if (!b) { b = document.createElement('div'); b.id = 'cx-toasts'; b.setAttribute('aria-live', 'polite'); document.body.appendChild(b); } return b; }
  function notify(n, toast = true) {
    n.t = wnow(); n.unread = 1; crm.notifs.unshift(n); save();
    if (!toast || !onCrm()) return;
    const el = document.createElement('button');
    el.className = 'cx-toast'; el.dataset.view = n.go.view; Object.entries(n.go).forEach(([k, v]) => { if (k !== 'view') el.dataset[k] = v; });
    el.innerHTML = `${pav(n.who, 32)}<span style="flex:1;text-align:left"><span class="row" style="gap:6px;font-size:13px"><b>${n.title}</b><span class="mono dim" style="margin-left:auto;font-size:11px">now</span></span><span class="mut cx-clip" style="font-size:13px">${n.body}</span></span>`;
    toastBox().appendChild(el);
    setTimeout(() => { el.classList.add('gone'); setTimeout(() => el.remove(), 400); }, 7000);
  }

  /* ---------- re-render without losing focus or drafts ---------- */
  function after() { document.querySelectorAll('.cx-log').forEach(n => n.scrollTop = n.scrollHeight); startAutotype(); }
  function paint() {
    if (!onCrm()) return;
    const a = document.activeElement, id = a && a.id && app.contains(a) ? a.id : null, ss = id && a.selectionStart;
    render(); after();
    if (id) { const n = document.getElementById(id); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(ss, ss); } catch { } } }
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
        crm.drafts[k] = full.slice(0, i); const n = document.querySelector(`[data-draft="${k}"]`); if (n) { n.value = crm.drafts[k]; n.classList.toggle('cx-typing', i < full.length); }
        later(() => step(i + 1), full[i] === '\n' ? 180 : 22 + Math.random() * 40);
      }, 2600);
    });
  }

  /* ---------- shell: sidebar + top bar (also used by js/call.js) ---------- */
  const unreadMail = () => mails().filter(m => !crm.read[m.id] && (m.unread || m.id === 'tom')).length;
  const unreadChat = () => Object.values(crm.unread).reduce((a, b) => a + b, 0);
  const openTasks = () => tasks().filter(t => !crm.tasksDone[t.id] && t.today).length;
  const NAV = () => [['home', 'Home', 'home'], ['inbox', 'Inbox', 'inbox', unreadMail()], ['chat', 'Chat', 'chat', unreadChat()], ['cal', 'Calendar', 'cal'], ['pipe', 'Deals', 'pipeline'], ['users', 'Contacts', 'contacts'], ['phone', 'Calls', 'calls'], ['task', 'Tasks', 'tasks', openTasks()], ['seq', 'Sequences', 'seq'], ['chart', 'Reports', 'reports']];
  function side(on, timer, sub) {
    const live = timer === undefined, cur = on === 'deal' ? 'pipeline' : on;
    const pct = Math.min(100, elapsed() / 36);
    return `<aside class="side">
     <div class="row" style="margin:2px 8px 18px;font-size:16px">${plot()}</div>
     ${NAV().map(([i, l, v, b]) => `<button class="nav ${v === cur ? 'on' : ''}" data-view="${v}" title="${l}" aria-label="${l}${b ? `, ${b} new` : ''}">${ic(i, 17)}<span class="lbl">${l}</span>${b ? `<span class="badge cx-badge" data-badge="${v}">${b}</span>` : ''}</button>`).join('')}
     <div class="hide-s cx-hour">
      <div class="row mut" style="font-size:12px;gap:8px">${ic('clock', 14)}Hour ends in<span class="mono" ${live ? 'data-clock' : ''} style="margin-left:auto;color:var(--ink);font-size:14px">${live ? mmss2(leftS()) : timer}</span></div>
      <div class="cx-bar"><i ${live ? 'data-clockbar' : ''} style="width:${pct}%"></i></div>
      <div class="mut" style="font-size:12px">${sub || 'Next: 1:1 with Katrin · 10:30'}</div></div>
     <div class="row hide-s" style="gap:9px;padding:12px 6px 0">${av('you', 30)}<div style="font-size:13px;line-height:1.2">You<br><span class="dim" style="font-size:11.5px"><span class="cx-dot"></span> SDR · day 1</span></div></div>
    </aside>`;
  }
  function notifPanel() {
    return `<div class="cx-notif panel" role="dialog" aria-label="Notifications"><div class="row" style="padding:10px 14px;border-bottom:1px solid var(--line)"><b style="font-size:14px">Notifications</b><button class="chip" data-notifread style="margin-left:auto">Mark all read</button></div>
     ${crm.notifs.length ? crm.notifs.slice(0, 8).map(n => `<button class="cx-nrow ${n.unread ? 'un' : ''}" data-view="${n.go.view}" ${Object.entries(n.go).filter(([k]) => k !== 'view').map(([k, v]) => `data-${k}="${v}"`).join(' ')}>${pav(n.who, 28)}<span style="flex:1;text-align:left"><b style="font-weight:500">${n.title}</b><br><span class="mut cx-clip">${n.body}</span></span><span class="mono dim" style="font-size:11px">${n.t}</span></button>`).join('') : '<div class="mut" style="padding:16px 14px;font-size:13px">Nothing new.</div>'}</div>`;
  }
  const topb = () => {
    const n = crm.notifs.filter(x => x.unread).length;
    return `<div class="topb">
     <form class="search cx-q" id="qf" role="search" autocomplete="off">${ic('search', 15)}<input id="crmq" data-draft="q" value="${esc(crm.drafts.q || '')}" placeholder="Search deals, contacts, email" aria-label="Search the CRM"><span class="mono dim hide-m" style="font-size:11px">⌘K</span><div id="qres" class="cx-qres panel" hidden></div></form>
     <span class="dim row hide-m" style="margin-left:auto;font-size:12px;gap:6px">${logo('currentColor', 12)} MAYBE simulation · everyone you talk to is AI</span>
     <span class="mono mut hide-s2" style="font-size:12.5px;margin-left:auto" data-wclock>${wnow()}</span>
     <div style="position:relative"><button class="cx-iconbtn" data-notif aria-label="Notifications${n ? `, ${n} new` : ''}">${ic('bell', 17)}${n ? `<span class="cx-pip">${n}</span>` : ''}</button>${crm.notifOpen ? notifPanel() : ''}</div>
    </div>`;
  };
  function search(q) {
    const box = document.getElementById('qres'); if (!box) return;
    q = q.trim().toLowerCase(); if (q.length < 2) { box.hidden = true; return; }
    const hits = [];
    Object.entries(W.deals).forEach(([id, d]) => { const c = dealContact(d); if ((d.name + ' ' + c[0] + ' ' + d.city).toLowerCase().includes(q)) hits.push(['bld', d.name, c[0] + ' · ' + d.stage, `data-view="deal" data-deal="${id}"`]); });
    mails().forEach(m => { if ((m.name + ' ' + m.s).toLowerCase().includes(q)) hits.push(['mail', m.s, m.name, `data-view="inbox" data-mail="${m.id}"`]); });
    box.innerHTML = hits.length ? hits.slice(0, 7).map(([i, a, b, at]) => `<button class="cx-nrow" ${at}>${ic(i, 15)}<span style="flex:1;text-align:left">${esc(a)}<br><span class="mut" style="font-size:12px">${esc(b)}</span></span></button>`).join('') : `<div class="mut" style="padding:12px 14px;font-size:13px">No results for "${esc(q)}"</div>`;
    box.hidden = false;
  }

  /* ---------- data views ---------- */
  function mails() {
    const l = W.mail.slice();
    if (crm.tom) l.unshift(Object.assign({}, W.tomMail, { s: T.curveball ? T.curveball.subj : W.tomMail.s, t: crm.tom.t }));
    return l;
  }
  function tasks() {
    const logTask = (p, id) => doneOf(p) ? [{ id, t: 'Log call outcome and next step', c: `${W.deals[DEAL_OF[p]].name} · created by dialer`, due: 'next call', deal: DEAL_OF[p], today: 1 }] : [];
    return [
      { id: 'jonas', t: 'Call Jonas Weber', c: 'Kranich Studio', due: '10:30', deal: 'kranich', today: 1 },
      ...logTask('jonas', 'log'),
      { id: 'aylin', t: 'Call Aylin Demir', c: 'Brightside Events', due: '10:50', deal: 'brightside', today: 1 },
      ...logTask('aylin', 'log-aylin'),
      { id: 'tomcall', t: 'Call Tom Fischer', c: 'Nordlicht Architects', due: '11:10', deal: 'nordlicht', today: 1 },
      ...logTask('tom', 'log-tom'),
      { id: 'vm', t: 'Record your voicemail greeting', c: 'Dialer settings', due: 'Today', today: 1 },
      ...crm.extraTasks,
      { id: 'sec', t: 'Security training', c: 'IT · Felix Wagner', due: 'Fri' },
    ];
  }
  const AUTO = { log: 'jonas', 'log-aylin': 'aylin', 'log-tom': 'tom', jonas: 'jonas', aylin: 'aylin', tomcall: 'tom' };
  const autoDone = id => !!AUTO[id] && phaseOf(AUTO[id]) === 'logged';

  /* ---------- views ---------- */
  const page = (inner, cls = '') => `<main class="cx-page ${cls}">${inner}</main>`;
  const head = (t, sub = '', right = '') => `<div class="row cx-head"><div><h1 class="h2">${t}</h1>${sub ? `<div class="mut" style="font-size:13px">${sub}</div>` : ''}</div>${right ? `<div class="row" style="margin-left:auto;gap:8px;flex-wrap:wrap">${right}</div>` : ''}</div>`;

  function homeView() {
    const feed = [
      ...(crm.tomReplyAt ? [['tom', `Tom Fischer replied: "${esc(T.curveball ? T.curveball.subj : W.tomMail.s)}"`, crm.tomReplyAt, 'inbox', 'data-mail="tom"']] : []),
      ...(crm.tom ? [['tom', 'Tom Fischer emailed you', crm.tom.t, 'inbox', 'data-mail="tom"']] : []),
      ...['tom', 'aylin', 'jonas'].filter(doneOf).map(p => { const x = recOf(p); return [p, `Call with ${pname(p)} · ${durOf(p)}${x ? ' · ' + esc(x.outcome) : ' · not logged yet'}`, (crm.callAt || {})[p] || (p === 'jonas' && crm.doneAt) || 'Today', 'deal', `data-deal="${DEAL_OF[p]}"`]; }),
      ['jonas', 'Kranich Studio · website session, 4 page views', '08:41', 'deal', 'data-deal="kranich"'],
      ['jonas', 'Jonas Weber opened a sequence email (3×)', '07:58', 'deal', 'data-deal="kranich"'],
      ['aylin', 'Aylin Demir replied to Sam: "Call me in December"', 'Yesterday', 'deal', 'data-deal="brightside"'],
    ];
    const today = W.cal.filter(e => e.d === 2).sort((a, b) => a.h - b.h);
    const ts = tasks().filter(t => t.today);
    /* v2 (17-dic, chat D): the next call is the main thing on the page; the queue, the day and the tasks follow */
    const nx = nextCall(), nd = nx ? DEAL_OF[nx] : null, nq = nx ? QUEUE.find(q => q[0] === nx) : null;
    const nfeed = nx ? feed.filter(f => f[0] === nx).slice(0, 2) : [];
    const heroAct = nx ? `${openCallBtn(nx) ? openCallBtn(nx).replace('class="btn"', 'class="btn limeband"') : canDial(nx) ? dialBtn(nx).replace('class="btn"', 'class="btn limeband"') : ''}<button class="btn ghostband" data-view="deal" data-deal="${nd}">${ic('bld', 15)} Open the deal</button>` : `<button class="btn onband" data-view="tasks">${ic('task', 15)} See your tasks</button>`;
    return page(`<section class="band cx-hero">
       <div class="cx-hero-txt">
        <div class="cx-hero-k">Good morning · ${W.day} · Agencies DACH</div>
        <h1 class="h1">${nx ? `Next call: <span class="mark">${pname(nx)}</span>` : 'All three calls are done'}</h1>
        <div class="cx-hero-sub">${nx ? `${T.prospects[nx].role} · ${W.deals[nd].name} · due ${nq[2]}` : 'Check that each call is logged, then get ready for your 1:1 with Katrin.'}</div>
        ${nfeed.length ? `<ul class="cx-hero-facts">${nfeed.map(([, t, when]) => `<li><span>${t}</span><span class="cx-hero-when">${when}</span></li>`).join('')}</ul>` : ''}
        <div class="cx-hero-act">${heroAct}</div>
       </div>
       ${nx ? `<div class="cx-hero-av">${av(nx, 148)}<span class="ai-tag">AI buyer</span></div>` : ''}
      </section>
      <section class="cx-qsec"><div class="row cx-qhead"><h2 class="h2">Your call queue</h2><span class="mut">today · in this order</span><button class="chip" data-view="calls" style="margin-left:auto">${ic('phone', 13)} Dialer</button></div>
       <div class="cx-queue">${QUEUE.map(([p, d, due], i) => { const done = doneOf(p), isNext = nx === p; return `<button class="cx-qcard ${done ? 'done' : ''} ${isNext ? 'next' : ''}" data-view="deal" data-deal="${d}">
         <span class="row" style="justify-content:space-between;width:100%"><span class="cx-qn">${i + 1}</span><span class="tag ${done ? 'good' : isNext ? 'lime' : ''}">${done ? `${ic('check', 12)} Called · ${durOf(p)}` : isNext ? 'Next' : `Due ${due}`}</span></span>
         <span class="row" style="gap:12px;width:100%">${av(p, 48)}<span style="text-align:left;min-width:0"><b class="cx-qname">${pname(p)}</b> ${AI}<br><span class="mut" style="font-size:13px">${T.prospects[p].role} · ${W.deals[d].name}</span></span></span>
        </button>`; }).join('')}</div></section>
      <div class="cx-g3">
       <section class="panel"><div class="cx-ph row">${ic('cal', 15)} Today<button class="chip" data-view="cal" style="margin-left:auto">Calendar</button></div>
        ${today.map(e => { const st = `${two(Math.floor(e.h))}:${two(Math.round(e.h % 1 * 60))}`, now = wmin() >= e.h * 60 && wmin() < (e.h + e.len) * 60; return `<div class="cx-li ${now ? "cx-isnow" : ""}" style="${e.done ? 'color:var(--mut)' : ''}"><span class="mono" style="font-size:12.5px;width:44px">${st}</span><span class="cx-evbar ${now ? 'now' : ''}"></span><span style="flex:1;font-size:14px">${e.t}<br><span class="mut" style="font-size:12.5px">${e.who}</span></span>${now ? '<span class="tag brand" style="font-size:11px">now</span>' : ''}</div>`; }).join('')}
       </section>
       <section class="panel"><div class="cx-ph row">${ic('task', 15)} Tasks<button class="chip" data-view="tasks" style="margin-left:auto">All tasks</button></div>
        ${ts.map(t => taskRow(t, true)).join('')}
       </section>
       <section class="panel"><div class="cx-ph row">${ic('bolt', 15)} Recent activity on your deals</div>
        ${feed.map(([p, a, t, v, at], i) => `<button class="cx-li in" style="animation-delay:${i * 50}ms" data-view="${v}" ${at}>${av(p, 28)}<span style="flex:1;text-align:left;font-size:13.5px">${a}</span><span class="mono dim" style="font-size:11.5px">${t}</span></button>`).join('')}
       </section>
      </div>`, 'cx-home');
  }

  function taskRow(t, compact) {
    const done = crm.tasksDone[t.id] || autoDone(t.id);
    return `<label class="cx-task ${done ? 'done' : ''}"><input type="checkbox" data-task="${t.id}" ${done ? 'checked' : ''} aria-label="${esc(t.t)}"><span style="flex:1"><span class="cx-tt">${esc(t.t)}</span>${compact ? '' : `<br><span class="mut" style="font-size:12.5px">${esc(t.c)}</span>`}</span>${t.deal && !compact ? `<button class="chip" data-view="deal" data-deal="${t.deal}">Open</button>` : ''}<span class="mono" style="font-size:12px;color:${!done && AUTO[t.id] && !/^log/.test(t.id) && nextCall() === AUTO[t.id] ? 'var(--bad)' : 'var(--mut)'}">${esc(t.due)}</span></label>`;
  }
  function tasksView() {
    const all = tasks(), open = all.filter(t => !(crm.tasksDone[t.id] || autoDone(t.id))), done = all.filter(t => crm.tasksDone[t.id] || autoDone(t.id));
    return page(`${head('Tasks', `${open.length} open · assigned to you`, `<button class="chip" data-compose="task" data-deal="">+ Task</button>`)}
     ${crm.composer && crm.composer.mode === 'task' ? composer() : ''}
     <section class="panel"><div class="cx-ph">Today</div>${open.filter(t => t.today).map(t => taskRow(t)).join('') || '<div class="mut cx-empty">All done for today.</div>'}</section>
     <section class="panel"><div class="cx-ph">Upcoming</div>${open.filter(t => !t.today).map(t => taskRow(t)).join('') || '<div class="mut cx-empty">Nothing scheduled.</div>'}</section>
     ${done.length ? `<section class="panel"><div class="cx-ph">Completed</div>${done.map(t => taskRow(t)).join('')}</section>` : ''}`, 'cx-narrow');
  }

  /* inbox: master-detail */
  function inboxView() {
    const list = crm.folder === 'sent' ? crm.sent.map((s, i) => ({ id: 'sent' + i, name: 'To: ' + s.toName, s: s.subj, t: s.t, sent: s })) : mails();
    const sel = crm.compose ? null : list.find(m => m.id === crm.mail);
    const has = !!(sel || crm.compose);
    return `<main class="cx-md ${has ? 'has' : ''}">
     <div class="cx-mlist">
      <div class="row" style="padding:12px 14px;gap:8px;border-bottom:1px solid var(--line)"><div class="seg">${[['inbox', 'Inbox'], ['sent', 'Sent']].map(([f, l]) => `<button class="${crm.folder === f ? 'on' : ''}" data-folder="${f}">${l}</button>`).join('')}</div><button class="chip" data-newmail="" style="margin-left:auto">New email</button></div>
      ${list.length ? list.map(m => { const un = !crm.read[m.id] && (m.unread || m.id === 'tom'); return `<button class="cx-mrow ${m.id === crm.mail && !crm.compose ? 'on' : ''} ${un ? 'un' : ''} ${m.id === 'tom' && crm.fresh ? 'cx-new' : ''}" data-view="inbox" data-mail="${m.id}">${m.sent ? av('you', 32) : pav(m.from, 32)}<span style="flex:1;text-align:left;min-width:0"><span class="row" style="font-size:14px;gap:6px"><b class="cx-clip" style="font-weight:${un ? 600 : 500}">${esc(m.name)}</b><span class="mono dim" style="margin-left:auto;font-size:11px">${m.t}</span></span><span class="${un ? '' : 'mut'} cx-clip" style="font-size:13px;display:block">${esc(m.s)}</span></span></button>`; }).join('') : '<div class="mut cx-empty">Nothing sent yet.</div>'}
     </div>
     <div class="cx-mdetail">${crm.compose ? newMail() : sel ? (sel.sent ? sentMail(sel.sent) : mailDetail(sel)) : `<div class="cx-blank">${ic('inbox', 28)}<div class="mut">Select an email to read it.</div></div>`}</div>
    </main>`;
  }
  const back = l => `<button class="chip cx-back" data-back>${ic('left', 14)} ${l}</button>`;
  function mailDetail(m) {
    const k = 'reply-' + m.id, th = crm.thread[m.id] || [];
    const canReply = m.from !== 'plotline';
    return `<div class="cx-read">${back('Inbox')}
     <h1 class="h2">${esc(m.s)}</h1>
     <div class="row">${pav(m.from, 40)}<div><b>${esc(m.name)}</b> ${isAI(m.from) || W.team[m.from] ? AI : ''}<div class="mut" style="font-size:13px">to you${m.from === 'tom' ? ' · tom@nordlicht.example' : ''}</div></div><span class="mono dim" style="margin-left:auto;font-size:12px">${m.t}</span></div>
     <div class="cx-body">${m.body.map(p => `<p>${esc(p)}</p>`).join('')}</div>
     ${th.map(x => `<div class="cx-msgbox ${x.me ? 'mine' : ''} in"><div class="row" style="font-size:12.5px">${x.me ? av('you', 22) : pav(m.from, 22)}<b>${x.me ? 'You' : esc(m.name)}</b><span class="mono dim" style="margin-left:auto;font-size:11px">${x.t}</span></div><div class="cx-body" style="margin-top:6px">${esc(x.x).split('\n').map(l => `<p>${l || '&nbsp;'}</p>`).join('')}</div></div>`).join('')}
     ${canReply ? `<form class="panel cx-compose" id="mailf" data-mail="${m.id}" autocomplete="off">
      <div class="row" style="gap:8px;flex-wrap:wrap"><span class="label">Reply to ${esc(m.name.split(' ')[0])}</span><label class="cx-snip"><span class="sr">Insert snippet</span><select data-snip="${k}" id="snip-${m.id}" aria-label="Insert snippet"><option value="">Insert snippet…</option>${W.snippets.map(([n], i) => `<option value="${i}">${n}</option>`).join('')}</select></label></div>
      <textarea id="ta-${k}" data-draft="${k}" ${m.id === 'tom' && !th.some(x => x.me) ? 'data-autotype' : ''} placeholder="Write a reply…" aria-label="Reply">${esc(crm.drafts[k] || '')}</textarea>
      <div class="row"><span class="dim" style="font-size:12px">From you@plotline.example</span><button class="btn" style="margin-left:auto">${ic('send', 15)} Send</button></div></form>` : ''}
    </div>`;
  }
  function sentMail(s) { return `<div class="cx-read">${back('Sent')}<h1 class="h2">${esc(s.subj)}</h1><div class="mut" style="font-size:13px">To ${esc(s.toName)} · ${s.t}</div><div class="cx-body mine">${esc(s.body).split('\n').map(l => `<p>${l || '&nbsp;'}</p>`).join('')}</div></div>`; }
  function newMail() {
    const to = crm.compose.to, nm = to ? pname(to) : '';
    return `<form class="cx-read" id="mailf" data-mail="" autocomplete="off">${back('Inbox')}<h1 class="h2">New email</h1>
     <div class="panel cx-compose"><label class="cx-fl"><span>To</span><select id="nm-to" data-draft="nm-to">${['', 'jonas', 'aylin', 'tom'].map(p => `<option value="${p}" ${(crm.drafts['nm-to'] || to) === p ? 'selected' : ''}>${p ? pname(p) + ' · ' + T.prospects[p].email : 'Choose a contact'}</option>`).join('')}</select></label>
      <label class="cx-fl"><span>Subject</span><input id="nm-subj" data-draft="nm-subj" value="${esc(crm.drafts['nm-subj'] || '')}"></label>
      <textarea id="nm-body" data-draft="nm-body" placeholder="Write your email…" aria-label="Email body">${esc(crm.drafts['nm-body'] || '')}</textarea>
      <div class="row"><button type="button" class="chip" data-cancelmail>Discard</button><button class="btn" style="margin-left:auto">${ic('send', 15)} Send</button></div></div></form>`;
  }

  /* chat: Slack-style */
  const CH = () => [['sales-floor', '#sales-floor'], ['wins', '#wins'], ['general', '#general']];
  const DMS = ['katrin', 'sam', 'ole', 'priya'];
  const KATRIN0 = [['katrin', '09:30', 'Morning! Your hour starts now. Start with Kranich Studio, everything you need is in the CRM.'], ['katrin', '09:31', 'One rule on calls: no pitch before you know what the problem costs them. Your call, go.']];
  const thread = c => [...(c === 'dm-katrin' ? KATRIN0 : c === 'dm-sam' ? [['sam', 'Dec 14', 'Handed my SDR accounts over to you. Notes are on the deals. Good luck!']] : c.startsWith('dm-') ? [] : W.channels[c].msgs), ...(crm.msgs[c] || [])];
  const statusOf = id => id === 'katrin' ? 'Listening in on calls today' : (W.team[id] || {}).status;
  function chatLog(c, compact) {
    const t = thread(c), dm = c.startsWith('dm-') ? c.slice(3) : null;
    return `<div class="cx-log ${compact ? 'compact' : ''}">${t.length ? '' : `<div class="mut cx-empty">This is the start of your conversation with ${pname(dm)}.</div>`}
     ${t.map(([by, tm, x, sys], i) => sys ? `<div class="cx-sys">${esc(x)}</div>` : `<div class="cx-cm ${i >= t.length - (crm.msgs[c] || []).length ? 'in' : ''}">${pav(by, 30)}<div style="flex:1;min-width:0"><div style="font-size:12.5px"><b>${pname(by)}</b> ${by === 'you' ? '' : AI} <span class="mono dim" style="font-size:11px">${tm}</span></div><div class="cx-ct ${by === 'you' ? 'mine' : ''}">${by === 'you' ? esc(x) : x}</div></div></div>`).join('')}
     ${crm.typing === c ? `<div class="cx-sys cx-dots">${pname(dm || 'ole')} is typing<i></i><i></i><i></i></div>` : ''}</div>
     <form id="chatf" data-chan="${c}" class="cx-cin" autocomplete="off"><input id="chati-${c}" data-draft="chat-${c}" value="${esc(crm.drafts['chat-' + c] || '')}" aria-label="Message" placeholder="Message ${dm ? pname(dm).split(' ')[0] : W.channels[c].name}…"><button class="btn" aria-label="Send" style="height:32px;padding:0 10px">${ic('send', 15)}</button></form>`;
  }
  function chatView() {
    const c = crm.chan, dm = c.startsWith('dm-') ? c.slice(3) : null;
    const item = (id, label, icon) => { const u = crm.unread[id] || 0; return `<button class="cx-chan ${crm.chan === id ? 'on' : ''} ${u ? 'un' : ''}" data-view="chat" data-chan="${id}">${icon}<span class="cx-clip" style="flex:1;text-align:left">${label}</span>${u ? `<span class="badge cx-badge">${u}</span>` : ''}</button>`; };
    return `<main class="cx-md has-always ${crm.chanPicked ? 'has' : ''}">
     <div class="cx-mlist cx-chans"><div class="label" style="padding:14px 14px 6px">Channels</div>${CH().map(([id, l]) => item(id, l.slice(1), ic('hash', 15))).join('')}
      <div class="label" style="padding:14px 14px 6px">Direct messages</div>${DMS.map(p => item('dm-' + p, pname(p), pav(p, 22))).join('')}</div>
     <div class="cx-mdetail cx-chat">
      <div class="row cx-chhead">${back('Chat')}${dm ? pav(dm, 32) : ic('hash', 18)}<div style="min-width:0"><b>${dm ? pname(dm) : W.channels[c].name.slice(1)}</b> ${dm ? AI : ''}<div class="mut cx-clip" style="font-size:12px">${dm ? statusOf(dm) : c === 'sales-floor' ? 'Katrin, Ole, Priya, Sam, you' : 'Everyone at Plotline'}</div></div></div>
      ${chatLog(c)}
     </div></main>`;
  }
  function katrinDock() {
    return `<aside class="cx-dock"><div class="row" style="gap:10px">${av('katrin', 34)}<div><b style="font-size:14px">Katrin Vogel</b> ${AI}<div class="mut" style="font-size:12px">${statusOf('katrin')}</div></div><button class="chip" data-view="chat" data-chan="dm-katrin" style="margin-left:auto">Open</button></div>${chatLog('dm-katrin', true)}</aside>`;
  }

  /* calendar: week grid + agenda on small screens */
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
      if (dd >= 0 && hm[1] && h >= 8 && h < 18) l.push({ d: dd, h, len: .5, t: `${r.next} · ${W.deals[deal].name}`, who: r.who || pname(p), mine: 1 });
    });
    return l;
  }
  function calView() {
    const days = ['Mon 14', 'Tue 15', 'Wed 16', 'Thu 17', 'Fri 18'], H0 = 8, H1 = 18, ev = events(), now = (wmin() / 60 - H0) * 60;
    const hh = h => `${two(Math.floor(h))}:${two(Math.round(h % 1 * 60))}`;
    return page(`${head('Calendar', 'Week of Dec 14 · Europe/Berlin', `<div class="seg"><button>Day</button><button class="on">Week</button></div>`)}
     <div class="panel cx-week"><div class="cx-wh"><span></span>${days.map((d, i) => `<span class="${i === 2 ? 'today' : ''}">${d}</span>`).join('')}</div>
      <div class="cx-wg" style="height:${(H1 - H0) * 60}px"><div class="cx-hrs">${Array.from({ length: H1 - H0 }, (_, i) => `<span style="top:${i * 60}px">${two(H0 + i)}:00</span>`).join('')}</div>
       ${days.map((_, d) => `<div class="cx-day ${d === 2 ? 'today' : ''}">${ev.filter(e => e.d === d).map(e => `<div class="cx-ev ${e.mine ? 'mine in' : ''} ${e.done ? 'done' : ''} ${e.len < .6 ? 'short' : ''}" style="top:${(e.h - H0) * 60 + 1}px;height:${Math.max(20, e.len * 60 - 2)}px" title="${esc(e.t)}"><b>${esc(e.t)}</b><span>${hh(e.h)} · ${esc(e.who)}</span></div>`).join('')}${d === 2 ? `<i class="cx-now" style="top:${now}px"></i>` : ''}</div>`).join('')}
      </div></div>
     <div class="cx-agenda">${[2, 3, 4].map(d => `<section class="panel"><div class="cx-ph">${['', '', 'Today', 'Tomorrow', 'Friday'][d]} · ${days[d]}</div>${ev.filter(e => e.d === d).sort((a, b) => a.h - b.h).map(e => `<div class="cx-li ${e.mine ? 'cx-mine' : ''}" style="${e.done ? 'color:var(--mut)' : ''}"><span class="mono" style="font-size:12px;width:44px">${hh(e.h)}</span><span style="flex:1;font-size:13.5px">${esc(e.t)}<br><span class="mut" style="font-size:12px">${esc(e.who)}</span></span></div>`).join('')}</section>`).join('')}</div>`);
  }

  /* deals: board / table */
  function dealsView() {
    const ids = Object.keys(W.deals).filter(id => crm.dall || W.deals[id].owner === 'you');
    const stages = ['Lead', 'Contacted', 'Discovery', 'Demo booked', 'Trial'];
    const total = ids.reduce((n, id) => n + dealVal(W.deals[id]), 0);
    const card = id => { const d = W.deals[id], c = dealContact(d); return `<button class="card" data-view="deal" data-deal="${id}"><div class="row" style="gap:6px"><b style="font-size:14px;font-weight:500">${d.name}</b><span style="margin-left:auto">${pav(d.owner, 20)}</span></div><div class="mono mut" style="font-size:12px;margin:3px 0 8px">${eur(dealVal(d))} / yr</div><div class="row" style="gap:6px">${d.pid ? av(d.pid, 22) : iniAv(c[0], 22)}<span class="cx-clip" style="font-size:12px">${c[0]}</span>${PID_OF[id] && nextCall() === PID_OF[id] ? `<span class="mono" style="margin-left:auto;font-size:11px;color:var(--bad)">task ${QUEUE.find(q => q[1] === id)[2]}</span>` : ''}</div></button>`; };
    return page(`${head('Deals · Agencies DACH', `${ids.length} deals · ${eur(total)} / yr`, `<div class="seg">${[['board', 'Board'], ['table', 'Table']].map(([m, l]) => `<button class="${crm.dmode === m ? 'on' : ''}" data-dmode="${m}">${l}</button>`).join('')}</div><div class="seg">${[[0, 'My deals'], [1, 'All']].map(([m, l]) => `<button class="${crm.dall === m ? 'on' : ''}" data-dall="${m}">${l}</button>`).join('')}</div>`)}
     ${crm.dmode === 'board' ? `<div class="kan">${stages.map(s => { const l = ids.filter(id => stageOf(id) === s); return `<div class="col"><div class="row" style="font-size:13px;padding:2px 4px"><b>${s}</b><span class="mono dim" style="margin-left:auto">${l.length}</span></div>${l.map(card).join('')}</div>`; }).join('')}</div>`
      : `<div class="panel" style="overflow:auto"><table class="tbl"><thead><tr><th>Deal</th><th>Contact</th><th>Stage</th><th>Value / yr</th><th>Owner</th><th>Close</th></tr></thead><tbody>${ids.map(id => { const d = W.deals[id], c = dealContact(d); return `<tr class="click" data-view="deal" data-deal="${id}"><td><b style="font-weight:500">${d.name}</b></td><td>${c[0]}</td><td><span class="chip">${stageOf(id)}</span></td><td class="mono">${eur(dealVal(d))}</td><td><span class="row" style="gap:6px">${pav(d.owner, 22)}${pname(d.owner)}</span></td><td class="mono">${d.close}</td></tr>`; }).join('')}</tbody></table></div>`}`);
  }

  /* deal record */
  const KIND = { web: 'globe', open: 'eye', note: 'note', call: 'phone', form: 'inbox', owner: 'users', email: 'mail', reply: 'mail', task: 'task', log: 'phone' };
  function activity(id) {
    const own = (crm.act[id] || []).slice().reverse();
    const p = PID_OF[id], r = p && recOf(p), out = [], at = (crm.callAt || {})[p] || (p === 'jonas' && crm.doneAt) || '';
    if (p && doneOf(p)) out.push(r
      ? { kind: 'log', t: `Today, ${at}`, a: `Call · ${esc(r.outcome)} · ${durOf(p)}`, b: `You · stage ${esc(r.stage)}${r.next && r.next !== 'None' ? ` · next: ${esc(r.next)} ${esc(r.date || '')} ${esc(r.time || '')}${r.who ? ' with ' + esc(r.who) : ''}` : ' · no next step'}`, full: r.notes ? esc(r.notes) : '', mine: 1, openAlways: 1 }
      : { kind: 'call', t: `Today, ${at}`, a: `Call · connected · ${durOf(p)}`, b: 'You · outcome not logged yet', cta: p });
    return [...own, ...out, ...(W.activity[id] || [])];
  }
  function actItem(x, k, id) {
    const key = `${id}-${k}-${x.kind}`, open = crm.open[key] || x.openAlways;
    const more = x.full || x.pages;
    return `<div class="tl in ${x.mine ? 'cx-mine' : ''}" style="animation-delay:${Math.min(k, 6) * 50}ms"><span class="ic">${ic(KIND[x.kind] || 'note', 16)}</span><div class="bd"><div class="row" style="font-size:14px;align-items:flex-start"><b style="font-weight:500">${x.a}</b><span class="mono dim" style="margin-left:auto;font-size:12px;white-space:nowrap">${x.t}</span></div>
     <div class="mut" style="font-size:13px;margin-top:3px">${x.kind === 'note' && !x.mine ? `"${esc(open ? x.full : x.b)}"` : x.b}</div>
     ${open && x.pages ? `<div class="cx-pages">${x.pages.map(([p, t]) => `<div class="row mono" style="font-size:12.5px"><span>${p}</span><span class="dim" style="margin-left:auto">${t}</span></div>`).join('')}</div>` : ''}
     ${open && x.full && x.mine ? `<div class="cx-body mine" style="margin-top:8px;font-size:13.5px">${x.full.split('\n').map(l => `<p>${l}</p>`).join('')}</div>` : ''}
     ${more && !x.openAlways ? `<button class="cx-more" data-expand="${key}" data-kind="${x.kind}">${open ? 'Show less' : x.pages ? 'Show pages' : 'Show full note'} ${ic('down', 13, open ? 'transform:rotate(180deg)' : '')}</button>` : ''}
     ${x.cta ? `<a class="btn" href="#call-${x.cta}" style="margin-top:8px;height:32px" data-finishlog>${ic('phone', 14)} Finish logging in the dialer</a>` : ''}
    </div></div>`;
  }
  function composer() {
    const c = crm.composer, d = c.deal, k = `${c.mode}-${d || 'x'}`;
    const mode = { note: ['Note', 'Write a note for this deal…'], task: ['Task', 'What needs to happen?'] }[c.mode];
    return `<form class="panel cx-compose in" id="cpf" data-mode="${c.mode}" data-deal="${d}" autocomplete="off"><div class="label">New ${mode[0].toLowerCase()}${d ? ' · ' + W.deals[d].name : ''}</div>
     ${c.mode === 'task' ? `<input id="cp-${k}" data-draft="${k}" value="${esc(crm.drafts[k] || '')}" placeholder="${mode[1]}" aria-label="Task"><label class="cx-fl"><span>Due</span><select id="cpd-${k}" data-draft="${k}-due">${['Today', 'Tomorrow', 'Fri'].map(o => `<option ${crm.drafts[k + '-due'] === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`
      : `<textarea id="cp-${k}" data-draft="${k}" placeholder="${mode[1]}" aria-label="${mode[0]}">${esc(crm.drafts[k] || '')}</textarea>`}
     <div class="row"><button type="button" class="chip" data-cancel>Cancel</button><button class="btn" style="margin-left:auto">Save ${mode[0].toLowerCase()}</button></div></form>`;
  }
  function dealView() {
    const id = W.deals[crm.deal] ? crm.deal : 'kranich', d = W.deals[id], mine = d.owner === 'you', c = dealContact(d), p = d.pid && T.prospects[d.pid];
    const stages = ['Lead', 'Contacted', 'Discovery', 'Demo booked', 'Trial', 'Won'], si = stages.indexOf(stageOf(id));
    const all = activity(id);
    const tab = { Activity: all, Emails: all.filter(x => ['email', 'open', 'reply'].includes(x.kind)), Calls: all.filter(x => ['call', 'log'].includes(x.kind)), Notes: all.filter(x => x.kind === 'note' || x.kind === 'log'), Tasks: null }[crm.tab];
    const dtasks = tasks().filter(t => t.deal === id);
    const pid = PID_OF[id];
    const callBtn = !p || !pid ? '' : openCallBtn(pid) || (doneOf(pid) ? `<span class="chip">${ic('check', 14)} Called · ${durOf(pid)}</span>` : canDial(pid) ? dialBtn(pid) : `<button class="btn" disabled title="Queued in your dialer">${ic('phone', 16)} Queued · ${QUEUE.find(q => q[0] === pid)[2]}</button>`);
    const score = d.score >= 70 ? 'warm' : d.score >= 45 ? 'engaged' : 'cold';
    return `<div class="split" style="--cols:minmax(0,1fr) 320px;flex:1">
     <main class="cx-page">
      <div class="mut" style="font-size:13px"><button data-view="pipeline" class="cx-crumb">Deals</button> › Agencies DACH › <span style="color:var(--ink)">${d.name}</span></div>
      ${mine ? '' : `<div class="cx-banner">${ic('lock', 15)} Owned by ${pname(d.owner)}. You can view this deal, not edit it.</div>`}
      <div class="row" style="gap:14px;flex-wrap:wrap">
       <span class="cx-logo" style="background:${d.tint[0]};color:${d.tint[1]}">${d.letter}</span>
       <div><h1 class="h2">${d.name}</h1><div class="mut" style="font-size:13px">${d.industry} · ${d.city} · ${d.seats} people · ${d.source}</div></div>
       <div class="row" style="margin-left:auto;gap:8px">${mine && p ? `<button class="chip" data-newmail="${d.pid}">${ic('mail', 14)} Email</button>` : ''}${callBtn}</div>
      </div>
      <div class="stagebar">${stages.map((x, i) => `<div class="${i < si ? 'done' : i === si ? 'cur' : ''}">${x}</div>`).join('')}</div>
      <div class="stats" style="--min:150px">${[['Deal value', eur(dealVal(d)) + ' / yr', `<span class="mono dim" style="font-size:11.5px">${d.seats} seats × €29 × 12</span>`], ['Owner', `<span class="row" style="gap:6px">${pav(d.owner, 20)}${pname(d.owner)}</span>`], ['Close date', d.close], ['Lead score', `<span class="mono">${d.score}</span> · ${score}`, PV.rule]].map(([a, b, x]) => `<div class="panel" style="padding:11px 13px"><div class="label">${a}</div><div style="font-size:16px;font-weight:600;margin:3px 0">${b}</div>${x || ''}</div>`).join('')}</div>
      <div class="split" style="--cols:minmax(0,1fr) 280px;gap:14px;flex:1">
       <section class="panel" style="overflow:hidden">
        <div class="tabs" style="padding:0 16px">${['Activity', 'Emails', 'Calls', 'Notes', 'Tasks'].map(x => `<button class="${x === crm.tab ? 'on' : ''}" data-dtab="${x}">${x}</button>`).join('')}</div>
        ${mine ? `<div class="row" style="gap:8px;padding:12px 16px;border-bottom:1px solid var(--line2);flex-wrap:wrap">${[['note', 'note', 'Note'], ['task', 'task', 'Task']].map(([m, i, l]) => `<button class="chip" data-compose="${m}" data-deal="${id}">${ic(i, 14)} ${l}</button>`).join('')}${p ? `<button class="chip" data-newmail="${d.pid}">${ic('mail', 14)} Email</button>` : ''}</div>` : ''}
        <div style="padding:14px 16px;display:flex;flex-direction:column;gap:14px">
         ${crm.composer && crm.composer.deal === id ? composer() : ''}
         ${tab ? (tab.length ? tab.map((x, k) => actItem(x, k, id)).join('') : '<div class="mut cx-empty">Nothing here yet.</div>') : (dtasks.length ? dtasks.map(t => taskRow(t)).join('') : '<div class="mut cx-empty">No open tasks.</div>')}
        </div>
       </section>
       <div class="cx-col">
        <div class="panel" style="padding:14px"><div class="row">${p ? av(d.pid, 44) : iniAv(c[0], 44)}<div><div style="font-size:15px;font-weight:600">${c[0]} ${p ? AI : ''}</div><div class="mut" style="font-size:12.5px">${c[1]}</div></div></div>
         ${p ? `<div style="margin-top:8px">${[['Phone', p.phone], ['Email', p.email], ['Local time', 'CET · ' + wnow()]].map(([a, b]) => `<div class="kv"><span>${a}</span><span class="mono" style="font-size:12.5px">${b}</span></div>`).join('')}</div>` : ''}</div>
        <div class="panel" style="padding:14px"><div class="label" style="margin-bottom:4px">Company</div>${[['Industry', d.industry], ['Team', d.seats + ' people'], ['Uses today', d.uses], ['Other contacts', d.others.length ? d.others.map(o => o[0] + ' · ' + o[1]).join(', ') : '—']].map(([a, b]) => `<div class="kv"><span>${a}</span><span>${b}</span></div>`).join('')}</div>
        ${dtasks.length ? `<div class="panel" style="padding:8px 14px"><div class="label" style="margin:6px 0">Tasks</div>${dtasks.map(t => taskRow(t, true)).join('')}</div>` : ''}
       </div>
      </div>
     </main>${katrinDock()}</div>`;
  }

  function contactsView() {
    const rows = Object.entries(W.deals).map(([id, d]) => { const c = dealContact(d); return { id, pid: d.pid, n: c[0], r: c[1], co: d.name, own: d.owner, last: (activity(id)[0] || {}).t || '—', st: stageOf(id) }; });
    Object.entries(W.deals).forEach(([id, d]) => d.others.forEach(o => rows.push({ id, n: o[0], r: o[1], co: d.name, own: d.owner, last: 'Oct · newsletter', st: '—' })));
    return page(`${head('Contacts', `${rows.length} contacts · Agencies DACH`)}
     <div class="panel" style="overflow:auto"><table class="tbl"><thead><tr><th>Name</th><th>Company</th><th>Role</th><th>Owner</th><th>Last activity</th><th>Deal stage</th></tr></thead><tbody>${rows.map(x => `<tr class="click" data-view="deal" data-deal="${x.id}"><td><span class="row">${x.pid ? av(x.pid, 28) : iniAv(x.n, 28)}${x.n} ${x.pid ? AI : ''}</span></td><td>${x.co}</td><td>${x.r}</td><td>${pname(x.own)}</td><td class="mono" style="font-size:12.5px">${x.last}</td><td>${x.st === '—' ? '<span class="dim">—</span>' : `<span class="chip">${x.st}</span>`}</td></tr>`).join('')}</tbody></table></div>`);
  }

  function callsView() {
    const mine = ['tom', 'aylin', 'jonas'].filter(doneOf).map(p => { const x = recOf(p); return ['you', pname(p), W.deals[DEAL_OF[p]].name, `Today ${(crm.callAt || {})[p] || (p === 'jonas' && crm.doneAt) || ''}`, durOf(p), x ? x.outcome : 'Not logged', 1]; });
    const hist = [...mine, ['ole', 'Lea Hartmann', 'Pixelhof', 'Dec 15', '4:12', 'Call back in January'], ['priya', 'Sophie Wolff', 'Formfabrik', 'Dec 14', '6:30', 'Meeting booked'], ['ole', 'Finn Petersen', 'Kollektiv Nord', 'Dec 14', '2:05', 'Follow-up'], ['sam', 'Jonas Weber', 'Kranich Studio', 'Dec 9', '0:00', 'No answer']];
    return page(`${head('Calls', 'Dialer · caller ID +49 40 555 0100 (Hamburg)', `<span class="chip">${ic('headset', 14)} Laptop mic</span><span class="chip"><span class="cx-dot"></span> Connected</span>`)}
     <section class="panel"><div class="cx-ph">Queue · today</div>
      ${QUEUE.map(([pid, d, due]) => `<div class="cx-li">${av(pid, 34)}<span style="flex:1"><b style="font-weight:500">${pname(pid)}</b> ${AI}<br><span class="mut" style="font-size:12.5px">${W.deals[d].name} · <span class="mono">${T.prospects[pid].phone}</span></span></span>${openCallBtn(pid, 32) || (doneOf(pid) ? `<span class="chip">${ic('check', 14)} ${durOf(pid)}</span>` : canDial(pid) ? dialBtn(pid, 32) : `<span class="mono mut" style="font-size:12px">${due}</span><button class="btn ghost" disabled style="height:32px">Queued</button>`)}</div>`).join('')}
     </section>
     <section class="panel" style="overflow:auto"><div class="cx-ph">Recent calls · team</div><table class="tbl"><thead><tr><th>Rep</th><th>Contact</th><th>When</th><th>Duration</th><th>Outcome</th><th>Recording</th></tr></thead><tbody>${hist.map(([rep, n, co, t, dur, o, me]) => `<tr ${me ? 'class="cx-mine-row"' : ''}><td><span class="row" style="gap:6px">${pav(rep, 22)}${pname(rep)}</span></td><td>${n}<br><span class="mut" style="font-size:12px">${co}</span></td><td class="mono" style="font-size:12.5px">${t}</td><td class="mono">${dur}</td><td>${esc(o)}</td><td class="mut" style="font-size:12.5px">${me ? 'Processing · yours after the hour' : dur === '0:00' ? '—' : `${ic('lock', 13)} Rep only`}</td></tr>`).join('')}</tbody></table></section>`);
  }

  function seqView() {
    const s = W.sequences.find(x => x.id === crm.seq) || W.sequences[0];
    return `<main class="cx-md ${crm.seqPicked ? 'has' : ''}">
     <div class="cx-mlist"><div class="label" style="padding:14px">Sequences · Agencies DACH</div>${W.sequences.map(x => `<button class="cx-mrow ${x.id === s.id ? 'on' : ''}" data-view="seq" data-seq="${x.id}">${ic('seq', 16)}<span style="flex:1;text-align:left"><b style="font-weight:500;font-size:14px">${x.name}</b><br><span class="mut" style="font-size:12.5px">${x.steps.length} steps · ${x.enrolled.length} enrolled · ${pname(x.owner)}</span></span></button>`).join('')}</div>
     <div class="cx-mdetail"><div class="cx-read">${back('Sequences')}
      <div class="row" style="flex-wrap:wrap"><h1 class="h2">${s.name}</h1><span class="chip" style="margin-left:auto">${ic('lock', 13)} View only</span></div>
      <div class="cx-banner">Editing sequences needs the Sequences permission. Ask ${pname(s.owner === 'sam' ? 'katrin' : s.owner).split(' ')[0]} if you need it.</div>
      <section class="panel"><div class="cx-ph">Steps</div>${s.steps.map(([i, day, type, subj, body], k) => { const key = `seq-${s.id}-${k}`; return `<div class="cx-step"><span class="tl"><span class="ic">${ic(i, 15)}</span></span><div style="flex:1;min-width:0"><div class="row" style="gap:8px;font-size:14px"><span class="mono dim" style="font-size:12px;width:46px">${day}</span><b style="font-weight:500">${type}: ${esc(subj)}</b></div>${crm.open[key] ? `<div class="cx-body" style="margin:8px 0 0 54px;font-size:13.5px"><p>${esc(body)}</p></div>` : ''}<button class="cx-more" style="margin-left:54px" data-expand="${key}" data-kind="seq">${crm.open[key] ? 'Hide' : type === 'Call' ? 'Show instructions' : 'Preview email'} ${ic('down', 13)}</button></div></div>`; }).join('')}</section>
      <section class="panel"><div class="cx-ph">Enrolled</div>${s.enrolled.length ? s.enrolled.map(([pid, st]) => `<div class="cx-li">${pid ? av(pid, 28) : iniAv(st.split(' · ')[0], 28)}<span style="flex:1;font-size:13.5px">${pid ? pname(pid) + ' · ' + st : st}</span></div>`).join('') : '<div class="mut cx-empty">No one enrolled.</div>'}</section>
     </div></div></main>`;
  }

  function reportsView() {
    const rows = W.report, max = Math.max(...rows.map(x => x[1]));
    const stages = ['Lead', 'Contacted', 'Discovery', 'Demo booked', 'Trial'], byS = stages.map(s => [s, Object.keys(W.deals).filter(id => stageOf(id) === s).reduce((n, id) => n + dealVal(W.deals[id]), 0)]), maxS = Math.max(...byS.map(x => x[1]));
    return page(`${head('Reports', 'Agencies DACH · this week')}
     <div class="cx-g2">
      <section class="panel"><div class="cx-ph">Team activity · Mon to today</div>
       <div class="cx-leg"><span><i style="background:var(--accent-strong)"></i>Dials</span><span><i style="background:#a78bfa"></i>Connects</span><span><i style="background:var(--good)"></i>Meetings</span></div>
       ${rows.map(([p, a, b, c]) => `<div class="cx-rrow">${pav(p, 24)}<span style="width:92px" class="cx-clip">${p === 'you' ? 'You · today' : pname(p)}</span><div class="cx-bars">${[[a, 'var(--accent-strong)'], [b, '#a78bfa'], [c, 'var(--good)']].map(([v, col]) => `<div class="row" style="gap:6px"><i style="width:${Math.max(1, v / max * 100)}%;background:${p === 'you' && col === 'var(--accent-strong)' ? 'var(--lime-deep)' : col}"></i><span class="mono" style="font-size:11.5px">${v}</span></div>`).join('')}</div></div>`).join('')}
      </section>
      <section class="panel"><div class="cx-ph">Pipeline by stage · value / yr</div>
       ${byS.map(([s, v]) => `<div class="cx-rrow"><span style="width:96px">${s}</span><div class="cx-bars"><div class="row" style="gap:6px"><i style="width:${Math.max(1, v / maxS * 100)}%;background:var(--accent-strong)"></i><span class="mono" style="font-size:11.5px">${eur(v)}</span></div></div></div>`).join('')}
       <div class="dim" style="font-size:12px;padding:10px 16px">Value = seats × €29 × 12. Plotline sample data.</div>
      </section>
     </div>`);
  }

  /* ---------- screen ---------- */
  function crmScreen() {
    const v = crm.view;
    const V = { home: homeView, inbox: inboxView, chat: chatView, cal: calView, pipeline: dealsView, deal: dealView, contacts: contactsView, calls: callsView, tasks: tasksView, seq: seqView, reports: reportsView };
    return `<div class="screen"><div class="crm">${side(v)}<div class="cx-main">${topb()}${(V[v] || homeView)()}</div></div></div>`;
  }

  /* ---------- world events (run every second while the CRM is open) ---------- */
  const fire = (k, cond, fn) => { if (!crm.fired[k] && cond) { crm.fired[k] = 1; fn(); save(); } };
  function chatIn(c, by, x, toast) {
    (crm.msgs[c] = crm.msgs[c] || []).push([by, wnow(), x]);
    if (!(crm.view === 'chat' && crm.chan === c) && !(crm.view === 'deal' && c === 'dm-katrin')) crm.unread[c] = (crm.unread[c] || 0) + 1;
    notify({ who: by, title: pname(by) + (c.startsWith('dm-') ? '' : ' in ' + W.channels[c].name), body: x, go: { view: 'chat', chan: c } }, toast);
    save(); paint();
  }
  function tomArrive(via) {
    crm.tom = { at: Math.round(elapsed()), t: wnow(), via }; crm.fresh = 1;
    track('curveball.arrived', { via, world: crm.tom.t });
    notify({ who: 'tom', title: 'Tom Fischer', body: T.curveball ? T.curveball.subj : W.tomMail.s, go: { view: 'inbox', mail: 'tom' } }, via !== 'call');
    save(); paint();
  }
  function worldTick() {
    document.querySelectorAll('[data-clock]').forEach(n => n.textContent = mmss2(leftS()));
    document.querySelectorAll('[data-clockbar]').forEach(n => n.style.width = Math.min(100, elapsed() / 36) + '%');
    document.querySelectorAll('[data-wclock]').forEach(n => n.textContent = wnow());
    const h = location.hash;
    if (h.startsWith('#call') && !crm.tom && typeof call !== 'undefined' && call.pid === 'jonas' && call.toast) tomArrive('call');
    QUEUE.forEach(([p]) => { if (doneOf(p) && !(crm.callAt || {})[p]) { crm.callAt = Object.assign(crm.callAt || {}, { [p]: wnow() }); save(); } });
    if (h !== '#crm') return;
    const e = elapsed();
    if (callDone() && !crm.doneAt) { crm.doneAt = wnow(); crm.doneSec = Math.round(e); save(); }
    fire('ole', e >= 25 && crm.view !== 'chat', () => chatIn('sales-floor', 'ole', 'Anyone else getting an echo on the dialer? Headset fixed it for me.', false));
    fire('tom', e >= 240 || callDone(), () => tomArrive(callDone() ? 'after-call' : 'crm'));
    fire('nudge', e >= 180 && !crm.dialAt && !callDone(), () => { track('manager.nudge', { reason: 'not dialed yet', secs: Math.round(e) }); chatIn('dm-katrin', 'katrin', 'All good? Jonas is usually easiest to reach before 10.', true); });
    fire('logask', callPhase() === 'wrap' && crm.doneSec && e - crm.doneSec >= 40, () => { track('manager.nudge', { reason: 'call not logged' }); chatIn('dm-katrin', 'katrin', 'Saw you finished with Jonas. Log it before our 1:1, please.', true); });
    fire('remind', wmin() >= 10 * 60 + 15, () => notify({ who: 'katrin', title: 'In 15 min: 1:1 Katrin / You', body: '10:30 · room "Elbe"', go: { view: 'cal' } }));
  }
  setInterval(worldTick, 1000);
  /* candidate-side toasts never follow you off the CRM (results, employer pages) */
  addEventListener('hashchange', () => { if (!onCrm()) { const b = document.getElementById('cx-toasts'); if (b) b.innerHTML = ''; crm.notifOpen = false; } });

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
    setTimeout(() => { crm.typing = null; chatIn(c, who, reply, !(crm.view === 'chat' && crm.chan === c) && !(crm.view === 'deal' && c === 'dm-katrin')); }, who === 'katrin' ? 2600 + Math.min(2000, reply.length * 25) : 3500);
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
  document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 'k' && onCrm()) { e.preventDefault(); const q = $('#crmq'); if (q) q.focus(); } });

  function openView(ds) {
    const v = ds.view;
    const extra = {};
    if (ds.deal) { extra.deal = ds.deal; extra.tab = 'Activity'; }
    if (ds.mail) { extra.mail = ds.mail; extra.compose = null; if (!ds.mail.startsWith('sent')) extra.folder = 'inbox'; }
    if (ds.chan) { extra.chan = ds.chan; extra.chanPicked = 1; crm.unread[ds.chan] = 0; }
    if (ds.seq) { extra.seq = ds.seq; extra.seqPicked = 1; }
    if (v === 'chat' && !ds.chan) extra.chanPicked = 0;
    if (v === 'inbox' && !ds.mail) { extra.mail = null; }
    if (v === 'seq' && !ds.seq) extra.seqPicked = 0;
    if (v === 'deal' && crm.composer && crm.composer.deal !== (ds.deal || crm.deal)) extra.composer = null;
    go(v, extra);
    if (v === 'deal' && crm.deal === 'kranich') crm.unread['dm-katrin'] = 0;
    if (ds.mail && !crm.read[ds.mail]) { crm.read[ds.mail] = true; track(ds.mail === 'tom' ? 'curveball.opened' : 'email.opened', { mail: ds.mail, secsAfterArrival: ds.mail === 'tom' && crm.tom ? Math.round(elapsed()) - crm.tom.at : undefined, beforeCall: !callDone() }); if (ds.mail === 'tom') crm.fresh = 0; }
    if (ds.mail === 'sam' || ds.mail === 'katrin') crm.research[ds.mail === 'sam' ? 'handover' : 'brief'] = 1;
    const label = v + (ds.deal ? ':' + ds.deal : ds.chan ? ':' + ds.chan : ds.mail ? ':' + ds.mail : ds.seq ? ':' + ds.seq : '');
    if (!crm.dialAt) crm.research.views.push(label);
    track('crm.view', { view: label });
    crm.notifs.forEach(n => { if (n.go.view === v && (!n.go.mail || n.go.mail === ds.mail) && (!n.go.chan || n.go.chan === ds.chan)) n.unread = 0; });
    const q = $('#crmq'); if (q && q.value) { crm.drafts.q = ''; }
    save();
  }

  SCREENS.crm = {
    render: crmScreen,
    enter() { after(); worldTick(); if (!crm.fired.enter) { crm.fired.enter = 1; track('crm.view', { view: crm.view + ':first' }); save(); } },
    click(t, ds) {
      if ('dial' in ds) {
        if (!crm.dialAt) { crm.dialAt = Math.round(elapsed()); const R = crm.research; track('crm.dial', { to: ds.dial, secsSinceStart: crm.dialAt, readSamNote: !!R.note, sawPricingVisit: !!R.pricing, readSequenceEmail: !!R.seq, readHandoverEmail: !!R.handover, openedDeal: R.views.some(v => v === 'deal:kranich'), viewsBefore: R.views.slice(0, 40), askedKatrin: (crm.msgs['dm-katrin'] || []).some(m => m[0] === 'you') }); save(); }
        else track('crm.dial', { to: ds.dial, secsSinceStart: Math.round(elapsed()), openedDeal: crm.view === 'deal' && crm.deal === DEAL_OF[ds.dial] });
        return true; /* the anchor's href="#call-<id>" does the navigation */
      }
      if ('finishlog' in ds) { track('crm.log', { action: 'open-dialer-wrap' }); return true; }
      if ('notif' in ds) { crm.notifOpen = !crm.notifOpen; if (crm.notifOpen) track('crm.notifications', { unread: crm.notifs.filter(n => n.unread).length }); if (onCrm()) paint(); else render(); return true; }
      if ('notifread' in ds) { crm.notifs.forEach(n => n.unread = 0); save(); if (onCrm()) paint(); else render(); return true; }
      if ('view' in ds && t.closest('.cx-toast')) t.closest('.cx-toast').remove();
      if ('view' in ds) {
        if (!onCrm()) { openView(ds); location.hash = 'crm'; return true; }
        openView(ds); render(); after(); scrollTo(0, 0); return true;
      }
      if (!onCrm()) return false;
      if ('dtab' in ds) { crm.tab = ds.dtab; track('crm.view', { view: `deal:${crm.deal}:${ds.dtab.toLowerCase()}` }); }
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
      else if ('newmail' in ds) { go('inbox', { compose: { to: ds.newmail }, mail: null, folder: 'inbox' }); crm.drafts['nm-to'] = ds.newmail; track('email.compose', { to: ds.newmail }); scrollTo(0, 0); }
      else if ('cancelmail' in ds) crm.compose = null;
      else if ('back' in ds) { crm.mail = null; crm.compose = null; crm.chanPicked = 0; crm.seqPicked = 0; }
      else if ('folder' in ds) { crm.folder = ds.folder; crm.mail = null; crm.compose = null; }
      else if ('dmode' in ds) crm.dmode = ds.dmode;
      else if ('dall' in ds) crm.dall = +ds.dall;
      else return false;
      save(); paint(); return true;
    },
    submit(e) {
      const f = e.target; if (!onCrm() || !['chatf', 'mailf', 'cpf', 'qf'].includes(f.id)) return false;
      e.preventDefault();
      if (f.id === 'qf') { const b = $('#qres button'); if (b) b.click(); return true; }
      if (f.id === 'chatf') { const c = f.dataset.chan, x = (crm.drafts['chat-' + c] || '').trim(); if (x) sendChat(c, x); return true; }
      if (f.id === 'mailf') { const id = f.dataset.mail, body = (crm.drafts[id ? 'reply-' + id : 'nm-body'] || '').trim(); if (!body || (!id && !(crm.drafts['nm-to'] || (crm.compose && crm.compose.to)))) return true; sendMail(id, body); return true; }
      if (f.id === 'cpf') {
        const { mode, deal } = f.dataset, k = `${mode}-${deal || 'x'}`, x = (crm.drafts[k] || '').trim(); if (!x) return true;
        if (mode === 'note') { (crm.act[deal] = crm.act[deal] || []).push({ kind: 'note', t: 'Today, ' + wnow(), a: 'Note · You', b: '', full: esc(x), mine: 1, openAlways: 1 }); track('notes.saved', { deal, chars: x.length, words: x.split(/\s+/).length, afterCall: callDone() }); }
        else { crm.extraTasks.push({ id: 'x' + crm.extraTasks.length, t: x, c: deal ? W.deals[deal].name : 'No deal', due: crm.drafts[k + '-due'] || 'Today', deal, today: (crm.drafts[k + '-due'] || 'Today') === 'Today' }); track('crm.task_created', { deal, text: x }); }
        crm.drafts[k] = ''; crm.composer = null; save(); paint(); return true;
      }
      return true;
    },
  };
  Object.assign(window, { side, topb, salesFloor: katrinDock });
})();
