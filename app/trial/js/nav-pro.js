/* MAYBE trial · navigation (18 Dec, after Boris tried it live). One fixed bar at the top, the same on every screen: the logo, the
   candidate's five sections with their state, the company's two, and a small Presenter button. There is no cover page: the
   demo is the software, and it opens on the onboarding, as in Luc's design. The section names
   are the ones of Luc's design. A screen's own buttons live inside the screen, next to what they act on (js/rooms.js paints
   island() into the screen's <div data-acts></div>). Also here: where the hour stands (PRO.hour), the next step (PRO.next), the
   header every screen starts with (PRO.head) and the row of facts shown when something is finished (PRO.facts).
   Loaded after js/pro.js. Styles: css/nav-pro.css. */
IC.padlock = 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3';
IC.down = 'M6 9l6 6 6-6';
ISL.home = ''; ISL.hour = (cur, action = '') => action; // the hour is in the top bar now: what is left of a screen's bar is its actions

/* ---------- where the hour stands. Read only: the calls, the log, the clock ---------- */
PRO.hour = () => {
  const TC = window.TRIAL_CALLS, pids = TC ? TC.order() : ['jonas', 'aylin', 'tom'], phase = p => TC ? TC.phase(p) : 'idle';
  const open = pids.find(p => ['ringing', 'live', 'wrap'].includes(phase(p))) || null, next = pids.find(p => phase(p) !== 'logged') || null;
  const log = readLog(), has = t => log.some(e => e.type === t);
  let advice = false; try { advice = !!sessionStorage.getItem('maybe-trial-feedback'); } catch { }
  const done = Math.max(pids.filter(p => phase(p) === 'logged').length, window.MAYBE_HOUR ? MAYBE_HOUR.calls().length : 0), over = Date.now() - trialStart >= 3600e3;
  const joined = has('debrief.join'), inMeeting = location.hash === '#debrief' && !(has('debrief.end') || has('debrief.left_early')); // the 1:1 counts as done once it is over (or, in a sample hour, once its advice exists), not while you sit in it
  return { pids, phase, open, next, done, total: pids.length, left: Math.max(0, pids.length - done), begun: has('hour.start') || done > 0 || !!open, joined, met: !inMeeting && (joined || advice), unlocked: done >= pids.length || (over && done > 0) };
};
/* the next thing to do in the hour */
PRO.next = () => {
  const H = PRO.hour(), first = p => T.prospects[p].name.split(' ')[0];
  if (!H.begun) return { label: 'Start with the onboarding', href: '#onboarding' };
  if (H.open) return { label: H.phase(H.open) === 'wrap' ? `Log your call with ${first(H.open)}` : `Back to your call with ${first(H.open)}`, href: `#call-${H.open}` };
  if (H.unlocked || !H.next) return { label: 'Open your results', href: '#results' };
  if (H.pids.indexOf(H.next) === 1 && !H.met) return { label: 'Join Katrin for your 1:1', href: '#debrief' };
  return { label: `Prepare call ${H.pids.indexOf(H.next) + 1} with ${first(H.next)}`, href: '#crm' };
};
/* the header every screen starts with: its name (as in the top bar), and in one line what it is and what you can do here */
PRO.head = (title, line, right = '') => `<header class="p-head"><div><h1>${title}</h1><p>${line}</p></div>${right}</header>`;
/* a row of facts with their state: PRO.facts([['done', 'Call 1 of 3 done'], ['lock', 'Your review comes after the hour']], buttons) */
PRO.mark = st => `<i class="p-mark ${st}">${st === 'done' ? ic('check', 11) : st === 'lock' ? ic('padlock', 13) : ''}</i>`;
PRO.facts = (rows, acts = '') => `<section class="p-card p-done"><ul>${rows.map(([st, x]) => `<li class="${st}">${PRO.mark(st)}${x}</li>`).join('')}</ul>${acts ? `<div class="p-acts">${acts}</div>` : ''}</section>`;

/* ---------- the top bar ---------- */
const TOP = (() => {
  const el = $('#top'); let now = '';
  const sample = () => { try { return sessionStorage.getItem('maybe-sample'); } catch { return null; } };
  const SAY = { done: 'done', todo: 'not done yet', lock: 'locked' };
  function html() {
    const h = location.hash.slice(1) || 'onboarding', r = h.split('-')[0], H = PRO.hour();
    const item = (k, href, label, st = '', more = '') => `<li class="${st} ${r === k ? 'on' : ''}"><a href="#${href}" ${r === k ? 'aria-current="page"' : ''}>${st ? PRO.mark(st) : ''}<span>${label}</span>${more ? `<small>${more}</small>` : ''}${st ? `<span class="sr">, ${SAY[st]}</span>` : ''}</a></li>`;
    const callTo = r === 'call' && h !== 'call' ? h : 'call-' + (H.open || H.next || H.pids[H.pids.length - 1]);
    let cand = T.cands[0].id; try { cand = r === 'candidate' ? h.slice(10) || cand : eSel(eLineup()).id; } catch { }
    return `<a class="top-logo" href="#onboarding" aria-label="MAYBE"><span class="map-word">MAYBE<i></i></span></a>
      <nav class="top-tabs" aria-label="Sections">
        <div class="top-g" role="group" aria-labelledby="top-c"><span class="top-l" id="top-c">Candidate</span><ol class="steps">
          ${item('onboarding', 'onboarding', 'Onboarding', H.begun ? 'done' : 'todo')}${item('crm', 'crm', 'CRM', H.done || H.open ? 'done' : 'todo')}${item('call', callTo, 'Live call', H.done >= H.total ? 'done' : 'todo', `${H.done} of ${H.total}`)}
          ${item('debrief', 'debrief', '1:1', H.met ? 'done' : 'todo')}${item('results', 'results', 'Results', H.unlocked ? 'todo' : 'lock', H.unlocked ? '' : `after your ${H.total} calls`)}</ol></div>
        <div class="top-g" role="group" aria-labelledby="top-e"><span class="top-l" id="top-e">Company</span><ol>${item('employer', 'employer', 'Cohort')}${item('candidate', 'candidate-' + cand, 'Candidate')}</ol></div></nav>
      <div class="top-r">${sample() ? '<span class="top-s">Sample hour</span>' : ''}<button class="top-p" data-map aria-haspopup="dialog" aria-expanded="${!$('#map').hidden}">Presenter${ic('down', 14)}</button></div>`;
  }
  function paint() {
    const h = html(); if (h === now) return; now = h;
    const f = el.contains(document.activeElement) ? document.activeElement.getAttribute('href') || 'P' : null, old = el.querySelector('.top-tabs'), x = old ? old.scrollLeft : 0;
    el.innerHTML = h;
    const box = el.querySelector('.top-tabs'), cur = box.querySelector('[aria-current]'); box.scrollLeft = x;
    if (cur && box.scrollWidth > box.clientWidth) { const a = cur.getBoundingClientRect(), b = box.getBoundingClientRect(); if (a.left < b.left + 12 || a.right > b.right - 28) box.scrollLeft += a.left - b.left - (b.width - a.width) / 2; }
    if (f) { const t = f === 'P' ? el.querySelector('.top-p') : el.querySelector(`a[href="${f}"]`); if (t) t.focus({ preventScroll: true }); }
  }
  document.addEventListener('call:ended', () => setTimeout(paint, 0)); setInterval(paint, 3000);
  return { paint };
})();
