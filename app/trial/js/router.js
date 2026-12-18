/* MAYBE trial · router and events. Loaded last. Screens register themselves in SCREENS (js/core.js). */
const parseRoute = () => { const h = location.hash.replace('#', '') || 'onboarding'; const i = h.indexOf('-'); return i < 0 ? [h, ''] : [h.slice(0, i), h.slice(i + 1)]; };
function render() {
  const [name, arg] = parseRoute();
  const s = SCREENS[name] || SCREENS.onboarding;
  app.innerHTML = s.render(arg);
  ROOM.sync(); ROOM.island();
}
/* ROOM.open paints the next room inside a transition (or at once, where there is none) */
function route() {
  ROOM.open(() => {
    clearTimers();
    const [name, arg] = parseRoute();
    track('route', { to: name + (arg ? '-' + arg : '') });
    render(); scrollTo(0, 0);
    const s = SCREENS[name]; if (s && s.enter) s.enter(arg);
  });
}
addEventListener('hashchange', () => { firstScreen(); route(); });
document.addEventListener('click', e => {
  const t = e.target.closest('button,a,[data-cand],[data-view]');
  if (!t) return;
  const [name] = parseRoute(), ds = t.dataset;
  const order = [SCREENS[name], ...Object.values(SCREENS).filter(s => s !== SCREENS[name])];
  for (const s of order) if (s && s.click && s.click(t, ds)) return;
});
document.addEventListener('submit', e => { for (const s of Object.values(SCREENS)) if (s.submit && s.submit(e)) return; });
document.addEventListener('copy', () => track('clipboard.copy'));
document.addEventListener('visibilitychange', () => track(document.hidden ? 'tab.hidden' : 'tab.visible'));
/* [ and ] walk through the whole demo (presenter) */
const WALK = [...STOPS.map(s => s[0]), 'employer', 'candidate-live'];
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,select')) return;
  const h = location.hash.slice(1), i = WALK.findIndex(r => r === h || r.split('-')[0] === h.split('-')[0] && (h === 'call' || !h.startsWith('call')));
  if (e.key === ']') location.hash = WALK[Math.min(i + 1, WALK.length - 1)];
  if (e.key === '[' && i > 0) location.hash = WALK[i - 1];
});
applyTheme();
/* no cover page: the demo opens on the onboarding, as in Luc's design */
const firstScreen = () => { if (!location.hash || location.hash === '#start') history.replaceState(null, '', location.pathname + location.search + '#onboarding'); };
firstScreen();
route();
