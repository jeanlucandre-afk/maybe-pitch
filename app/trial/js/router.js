/* MAYBE trial · router and events. Loaded last. Screens register themselves in SCREENS (js/core.js). */
const parseRoute = () => { const h = location.hash.replace('#', '') || 'onboarding'; const i = h.indexOf('-'); return i < 0 ? [h, ''] : [h.slice(0, i), h.slice(i + 1)]; };
function render() {
  if (!$('#nav')) return;
  const [name, arg] = parseRoute();
  $('#nav').innerHTML = bar(location.hash.replace('#', '') || 'onboarding');
  const s = SCREENS[name] || SCREENS.onboarding;
  app.innerHTML = s.render(arg);
}
function route() {
  clearTimers();
  const [name, arg] = parseRoute();
  track('route', { to: name + (arg ? '-' + arg : '') });
  render(); scrollTo(0, 0);
  const s = SCREENS[name]; if (s && s.enter) s.enter(arg);
}
addEventListener('hashchange', route);
document.addEventListener('click', e => {
  const t = e.target.closest('button,a,[data-cand],[data-view]');
  if (!t) return;
  if (t.id === 'tgl') { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('maybe-trial-theme', n); } catch { } applyTheme(n); return; }
  const [name] = parseRoute(), ds = t.dataset;
  const order = [SCREENS[name], ...Object.values(SCREENS).filter(s => s !== SCREENS[name])];
  for (const s of order) if (s && s.click && s.click(t, ds)) return;
});
document.addEventListener('submit', e => { for (const s of Object.values(SCREENS)) if (s.submit && s.submit(e)) return; });
document.addEventListener('copy', () => track('clipboard.copy'));
document.addEventListener('visibilitychange', () => track(document.hidden ? 'tab.hidden' : 'tab.visible'));
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) return;
  const i = ROUTES.findIndex(([r]) => r.split('-')[0] === parseRoute()[0]);
  if (e.key === ']' && i < ROUTES.length - 1) location.hash = ROUTES[i + 1][0];
  if (e.key === '[' && i > 0) location.hash = ROUTES[i - 1][0];
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!getTheme()) applyTheme(); });
applyTheme(getTheme());
route();
