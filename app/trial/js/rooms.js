/* MAYBE trial · rooms. The shell every screen shares: the island (one bar at the bottom, instead of presenter bar, headers and
   sidebars), the map (cover and presenter navigation), the living characters, the dots that carry the voice, and the way one
   room opens into the next. Loaded after js/core.js and js/peep.js, before the screens. How to use it: app/trial/ROOMS.md.

   A screen gives the shell three optional things, next to render / enter / click / submit:
     island(arg)  → HTML for the bar. Build it with ISL. Without it, the bar shows the hour.
     painted()    → runs after the bar was repainted (to fill in a running clock, for example).
     voice()      → { who: 'them' | 'you' | 'think' | 'listen' | 'away', level: 0..1 }, read every frame while the screen is open.
     tone         → 'paper' | 'lav' | 'violet' | 'deep' | 'lilac' | 'lime' | 'night' (or a function): the colour behind the room.
   And in its HTML it writes placeholders; the shell fills them and keeps them alive when the screen repaints:
     <i data-peep="jonas" data-key="call" data-cls="fig" data-role="them"></i>     a character
     <i data-dots="white" data-key="call" data-from=".5,.4" data-you=".92,.92"></i>  the dot grid                               */

/* ---------- icons used by the island ---------- */
Object.assign(IC, {
  people: 'M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1a3 3 0 0 0-2-2.8M17 5.2a3 3 0 0 1 0 5.6',
  desk: 'M3 20V9h18v11M3 14h18M8 9V5h8v4', deals: 'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v5h-4z', x: 'M6 6l12 12M18 6L6 18',
});

/* ---------- the island ---------- */
/* The stops of the hour, in order: route, face (or icon), label. */
const STOPS = [['onboarding', 'katrin', 'Welcome'], ['crm', '', 'Your desk', 'desk'], ['call-jonas', 'jonas', 'Jonas'], ['debrief', 'katrin', 'Katrin’s advice'], ['call-aylin', 'aylin', 'Aylin'], ['call-tom', 'tom', 'Tom'], ['results', '', 'Your review', 'flag']];
const ISL = {
  /* the Y: always first. Opens the map. */
  home: `<button class="isl-home" data-map aria-label="See the whole hour">${logo('currentColor', 20)}</button>`,
  /* a round button. attrs: 'data-call="mute"' or 'href="#crm"'; on = pressed or current; n = a small count */
  btn: (icon, label, attrs = '', { on = false, n = 0, cls = '' } = {}) => `<${/^href/.test(attrs) ? 'a' : 'button'} class="isl-btn ${on ? 'on' : ''} ${cls}" ${attrs} aria-label="${label}">${ic(icon, 20)}${n ? `<em>${n}</em>` : ''}<span class="isl-tip">${label}</span></${/^href/.test(attrs) ? 'a' : 'button'}>`,
  /* the tool you are in: white pill with its name */
  here: (icon, label, attrs = '', { n = 0 } = {}) => `<button class="isl-here" ${attrs} aria-current="page" aria-label="${label}${n ? `, ${n} new` : ''}">${ic(icon, 20)}<span>${label}</span>${n ? `<em>${n}</em>` : ''}</button>`,
  /* the one action of this moment: lime. sec = the quieter second one; red = hang up */
  act: (label, attrs = '', { icon = '', sec = false, red = false, off = false } = {}) => `<${/^href/.test(attrs) ? 'a' : 'button'} class="isl-act ${sec ? 'sec' : ''} ${red ? 'red' : ''}" ${attrs} ${off ? 'disabled' : ''} aria-label="${label}">${icon ? ic(icon, 20) : ''}<span>${label}</span></${/^href/.test(attrs) ? 'a' : 'button'}>`,
  text: (html, id = '') => `<span class="isl-text" ${id ? `id="${id}"` : ''}>${html}</span>`,
  sep: '<span class="isl-sep"></span>',
  /* the people of the hour; cur = route of the stop you are at; action = ISL.act(...) */
  hour(cur, action = '') {
    const at = STOPS.findIndex(s => s[0] === cur);
    return ISL.home + STOPS.map(([r, p, l, i], k) => `<a class="isl-stop ${k === at ? 'on' : ''} ${k < at ? 'done' : ''}" href="#${r}" aria-label="${l}" ${k === at ? 'aria-current="step"' : ''}><span class="isl-face ${p ? 'pic' : ''}">${p ? `<img src="img/peeps/${p}.svg" alt="">` : ic(i, 20)}</span>${k === at ? `<span>${l}</span>` : ''}<span class="isl-tip">${l}</span></a>`).join('') + (action ? ISL.sep + action : '');
  },
};

/* ---------- the shell ---------- */
const ROOM = (() => {
  const isl = $('#island'), mapEl = $('#map');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const hash = () => location.hash.slice(1) || 'start', name = () => hash().split('-')[0], arg = () => hash().slice(name().length + 1);
  const val = (v, ...a) => typeof v === 'function' ? v(...a) : v;

  /* Island: repainted only when its HTML changes, so nothing flickers while a screen repaints itself. */
  let islNow = '';
  function island() {
    const s = SCREENS[name()] || {};
    let html = s.island ? s.island(arg()) : null;
    if (html == null) html = name() === 'employer' || name() === 'candidate' ? ISL.home + ISL.text('The company’s view') : ISL.hour(location.hash.slice(1) === 'call' ? 'call-jonas' : location.hash.slice(1));
    if (html === islNow) return;
    const focus = isl.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') || document.activeElement.textContent : null;
    islNow = html; isl.innerHTML = html; if (s.painted) s.painted();
    if (focus) { const b = [...isl.querySelectorAll('button,a')].find(x => (x.getAttribute('aria-label') || x.textContent) === focus); if (b) b.focus({ preventScroll: true }); }
  }

  /* Characters and dots live here, outside the screens' HTML. A repaint throws the placeholder away, not the character:
     the same one moves into the new placeholder, mid-blink, before the browser paints. */
  const kept = new Map();
  const PAL = { white: ['255,255,255', .2], violet: ['124,58,237', .13], deep: ['76,29,149', .2], ink: ['63,74,18', .13] };
  const nums = (v, d) => v ? v.split(',').map(Number) : d;
  function fill(slot) {
    const peep = slot.dataset.peep, key = (peep ? 'p:' + peep : 'd:' + slot.dataset.dots) + ':' + (slot.dataset.key || '');
    let k = kept.get(key);
    if (!k) {
      k = { host: document.createElement(peep ? 'div' : 'canvas'), ctl: null, role: '', slot: null, t: 0 };
      kept.set(key, k);
      if (peep) {
        k.host.className = slot.dataset.cls || '';
        Peep.mount(k.host, peep, { smile: slot.dataset.smile ? +slot.dataset.smile : .9, flip: 'flip' in slot.dataset }).then(c => { k.ctl = c; });
      } else k.host.className = 'rm-dots';
    }
    const moved = slot.firstChild !== k.host; if (moved) slot.replaceChildren(k.host);
    k.slot = slot; k.role = slot.dataset.role || '';
    if (peep) {
      const cls = slot.dataset.cls || '';
      if (k.host.className !== cls) { void k.host.offsetWidth; k.host.className = cls; } // settle first, so the change is a transition
      if (k.ctl) k.ctl.wake();
    } else if (!k.ctl) {
      const [color, base] = PAL[slot.dataset.dots] || PAL.white;
      const phone = () => innerWidth <= 760 || (innerWidth <= 1000 && innerHeight > innerWidth);
      k.ctl = Peep.dots(k.host, {
        color, base, you: slot.dataset.youColor || '212,245,60', quiet: () => app.querySelectorAll('[data-quiet]'),
        from: () => nums(phone() && k.slot.dataset.fromS || k.slot.dataset.from, [.5, .4]), fromYou: () => nums(phone() && k.slot.dataset.youS || k.slot.dataset.you, [.92, .92]),
      });
    } else { k.ctl.wake(); if (moved) k.ctl.refresh(); }
  }
  function sync() { app.querySelectorAll('[data-peep],[data-dots]').forEach(fill); }
  new MutationObserver(() => { sync(); island(); }).observe(app, { childList: true, subtree: true });

  /* One loop reads who is talking and how loud, and gives it to everyone in the room. */
  (function talk() {
    requestAnimationFrame(talk);
    const s = SCREENS[name()]; const v = s && s.voice ? s.voice() : null;
    for (const k of kept.values()) {
      if (!k.ctl || !k.host.isConnected) continue;
      const who = v ? v.who : 'listen', lvl = v ? v.level || 0 : 0;
      if (k.ctl.them) { k.ctl.them(v && v.pulse !== undefined ? v.pulse : who === 'them' ? lvl : 0); k.ctl.you(who === 'you' ? lvl * .9 : 0); continue; }
      if (k.role === 'them') { k.ctl.state(who === 'them' ? 'talk' : who === 'you' ? 'listen' : who); k.ctl.level(who === 'them' ? lvl : 0); }
      else if (k.role === 'you') { k.ctl.state(who === 'you' ? 'talk' : 'listen'); k.ctl.level(who === 'you' ? lvl : 0); }
      else { k.ctl.state(k.role === 'ear' && v && v.ear || 'listen'); k.ctl.level(0); } // nobody keeps their mouth open after losing their part
    }
  })();
  /* A level that looks like speech, for lines without sound (scripts, captions). t = seconds. */
  const fake = t => Math.max(0, .3 + .42 * Math.abs(Math.sin(t * 11.3)) + .3 * Math.sin(t * 5.1 + 1) * Math.sin(t * 17)) * (Math.sin(t * 1.9) > -.86 ? 1 : .1);
  /* The level of an <audio> element while it plays: const lvl = ROOM.listen(audio); lvl() → 0..1. Works once per element. */
  let ac = null; const heard = new WeakMap();
  function listen(audio) {
    if (heard.has(audio)) return heard.get(audio);
    let an = null, buf = null;
    const wire = () => {
      if (an) { if (ac.state === 'suspended') ac.resume().catch(() => { }); return; }
      try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => { }); an = ac.createAnalyser(); an.fftSize = 512; buf = new Float32Array(an.fftSize); const src = ac.createMediaElementSource(audio); src.connect(an); an.connect(ac.destination); }
      catch (e) { an = null; }
    };
    audio.addEventListener('play', wire);
    const get = () => {
      if (audio.paused || audio.ended) return 0;
      if (!an) return fake(audio.currentTime);
      an.getFloatTimeDomainData(buf); let sum = 0; for (const x of buf) sum += x * x;
      return Math.max(0, Math.min(1, (Math.sqrt(sum / buf.length) - .01) * 6));
    };
    heard.set(audio, get); return get;
  }

  /* ---------- the map: what MAYBE is, in one look, and the presenter's way around ---------- */
  const DOORS = [['lav', 'katrin', 'Katrin welcomes you', 'onboarding'], ['white', '', 'Look into your accounts', 'crm'], ['violet', 'jonas', 'Call Jonas', 'call-jonas'], ['lime', 'katrin', 'Get one piece of advice', 'debrief'], ['deep', 'aylin', 'Use it on Aylin', 'call-aylin'], ['lilac', 'tom', 'Call Tom', 'call-tom'], ['lav', 'you', 'See what you did well', 'results'], ['night', 'yusuf', 'Decide who to meet', 'employer']];
  let back = null;
  const sample = () => { try { return sessionStorage.getItem('maybe-sample'); } catch { return null; } };
  addEventListener('load', () => {
    if (!sample()) return; document.body.dataset.sample = 1;
    if (sample() === 'load' && window.MAYBE_HOUR) { sessionStorage.setItem('maybe-sample', '1'); MAYBE_HOUR.simulate('good'); }
  });
  const isOpen = () => !mapEl.hidden;
  function map(open) {
    if (open === isOpen()) return;
    const cover = name() === 'start';
    if (!open) { mapEl.hidden = true; mapEl.innerHTML = ''; isl.hidden = false; app.inert = false; if (back) back.focus({ preventScroll: true }); back = null; return; }
    back = document.activeElement; isl.hidden = true; app.inert = true;
    const h = location.hash.slice(1), cur = h.startsWith('candidate') ? 'employer' : h === 'call' ? 'call-jonas' : h;
    mapEl.innerHTML = `<header class="map-h"><div><span class="map-word" aria-label="MAYBE">MAYBE<i></i></span><h1>One hour of a real sales&nbsp;job</h1></div><p>A student works it with AI buyers and an AI manager. Then the company sees the work, not the CV.</p></header>
     <nav class="map-strip" aria-label="The hour">${DOORS.map(([c, p, t, r]) => `<a class="map-door ${c} ${r === cur ? 'cur' : ''}" href="#${r}" ${r === cur ? 'aria-current="page"' : ''}><b>${t}</b>${r === 'employer' ? '<img class="far" src="img/peeps/lena.svg" alt=""><img class="far b" src="img/peeps/jonah.svg" alt="">' : ''}${p ? `<span class="map-p" data-door="${p}"></span>` : '<span class="map-desk"><i></i><i></i><i></i><i></i></span>'}${r === cur ? '<span class="map-now">You are here</span>' : ''}</a>`).join('')}</nav>
     <div class="map-sides"><div><b>The student</b> lives the hour</div><div><b>The company</b> sees the evidence</div></div>
     <footer class="map-f"><p>Presenter view. Candidates only see their own hour. Plotline, its people and all numbers are made up. People drawn with Open Peeps.</p>
      <div>${sample() ? '<span class="map-q">Sample hour loaded</span>' : '<button class="map-q" data-mapdo="fill">Load a sample hour</button>'}<button class="map-q" data-mapdo="reset">Start over</button><button class="map-go" data-mapdo="close">${cover ? 'Start with the student' : 'Back to the demo'}</button></div></footer>`;
    mapEl.hidden = false;
    mapEl.querySelectorAll('[data-door]').forEach(x => Peep.mount(x, x.dataset.door, { smile: /jonas|aylin/.test(x.dataset.door) ? .4 : .9 }));
    mapEl.tabIndex = -1; mapEl.focus({ preventScroll: true });
  }
  /* Presenter only. "Start over" forgets this browser's hour; "Load a sample hour" replaces it with three good example calls, so
     results and company are full. Both ask once when there is something to lose. A sample hour says so on every room. */
  function mapDo(b) {
    const a = b.dataset.mapdo;
    if (a === 'close') { if (name() === 'start') location.hash = 'onboarding'; else map(false); return; }
    const fills = a === 'fill', real = window.MAYBE_HOUR && MAYBE_HOUR.calls().length;
    if (!b.dataset.sure && (real || !fills)) { b.dataset.sure = 1; b.textContent = fills ? 'Replace this hour?' : 'Forget this hour?'; return; }
    try { sessionStorage.setItem('maybe-reset', fills ? 'fill' : '1'); } catch { } // index.html clears on the next load: leaving the page still saves an open call
    Promise.resolve(window.TRIAL_AUDIO && TRIAL_AUDIO.clear ? TRIAL_AUDIO.clear() : 0).finally(() => { history.replaceState(null, '', location.pathname + location.search); location.reload(); });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button,a'); if (!b) return;
    const r = b.getBoundingClientRect(); // the next room opens from the button that was pressed
    if (r.width) { document.documentElement.style.setProperty('--ox', (r.left + r.width / 2) + 'px'); document.documentElement.style.setProperty('--oy', (r.top + r.height / 2) + 'px'); }
    if ('map' in b.dataset) map(true);
    else if (b.dataset.mapdo) mapDo(b);
    else if (b.closest('#map') && b.hash === location.hash) { e.preventDefault(); map(false); }
  }, true);
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && isOpen() && name() !== 'start') map(false);
    else if (e.key === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.matches('input,textarea,select')) map(!isOpen() || name() === 'start');
  });

  /* ---------- opening the next room ---------- */
  function open(paint) {
    const go = () => { if (isOpen() && name() !== 'start') map(false); paint(); document.body.dataset.tone = val((SCREENS[name()] || {}).tone, arg()) || 'paper'; island(); sync(); };
    if (!document.startViewTransition || still.matches || !app.innerHTML) { go(); return; }
    const t = document.startViewTransition(go); [t.ready, t.finished, t.updateCallbackDone].forEach(p => p.catch(() => { }));
  }
  SCREENS.start = { tone: 'paper', render: () => '<div class="screen"></div>', enter: () => map(true), island: () => ISL.home };

  return { open, island, map, sync, fake, listen, tone: t => { document.body.dataset.tone = t; } };
})();
