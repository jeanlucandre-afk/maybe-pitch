/* MAYBE trial · shared helpers, theme, presenter bar. Classic script: top-level names are shared with the screen files. */
const T = window.TRIAL;
/* Each screen file registers SCREENS.<route> = { render(arg), enter?(arg), click?(el, dataset) -> handled, submit?(event) -> handled }.
   Route "#name-arg" renders SCREENS.name with arg (e.g. #candidate-yusuf). */
const SCREENS = {};
const esc = v => String(v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
/* Hidden instrumentation: everything the candidate does is logged with the trial clock.
   Candidates never see this log; only the employer views read it (TRIAL_LOG / readLog()). */
const LOG_KEY = 'maybe-trial-log';
const trialStart = (() => { try { const v = +sessionStorage.getItem('maybe-trial-start'); if (v) return v; const n = Date.now(); sessionStorage.setItem('maybe-trial-start', n); return n; } catch { return Date.now(); } })();
function readLog() { try { return JSON.parse(sessionStorage.getItem(LOG_KEY) || '[]'); } catch { return []; } }
function track(type, data = {}) {
  const e = { at: Math.round((Date.now() - trialStart) / 1000), route: (location.hash.slice(1) || 'onboarding'), type, ...data };
  try { const l = readLog(); l.push(e); sessionStorage.setItem(LOG_KEY, JSON.stringify(l.slice(-500))); } catch { }
  return e;
}
window.TRIAL_LOG = { read: readLog, track, clear() { try { sessionStorage.removeItem(LOG_KEY); sessionStorage.removeItem('maybe-trial-start'); } catch { } } };
const $ = s => document.querySelector(s);
const app = $('#app');
const PEEPS = '../img/';
let timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

/* ---------- helpers ---------- */
const IC = {home:'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',inbox:'M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z',pipe:'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v5h-4z',users:'M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1a3 3 0 0 0-2-2.8M17 5.2a3 3 0 0 1 0 5.6',bld:'M4 21V5l8-2v18M12 21h8V9l-8-2M8 8v.01M8 12v.01M8 16v.01M16 12v.01M16 16v.01',phone:'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',check:'M4 12l5 5L20 6',task:'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',mail:'M4 5h16v14H4zM4 6l8 7 8-7',seq:'M5 12h14M13 6l6 6-6 6',chart:'M4 20V10M10 20V4M16 20v-7M22 20H2',search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M21 21l-4.3-4.3',mic:'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3M19 11a7 7 0 0 1-14 0M12 18v3',micoff:'M3 3l18 18M9 9v3a3 3 0 0 0 5 2M15 10V6a3 3 0 0 0-6-.5M19 11a7 7 0 0 1-1.5 4.4M5 11a7 7 0 0 0 10.5 6M12 18v3',end:'M3 15c5-5 13-5 18 0l-2 3-4-1.5v-3a9 9 0 0 0-6 0v3L5 18z',pause:'M8 5v14M16 5v14',note:'M6 3h9l4 4v14H6zM9 12h6M9 16h6',play:'M7 4l13 8-13 8z',chat:'M4 5h16v11H9l-5 4z',bolt:'M13 2L4 14h7l-1 8 9-12h-7z',clock:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2',ear:'M8 9a4 4 0 1 1 8 0c0 3-3 4-3 7a2 2 0 0 1-4 0M10 9a2 2 0 0 1 4 0',hand:'M8 13V5a1.5 1.5 0 0 1 3 0v6M11 10V4a1.5 1.5 0 0 1 3 0v6M14 10V5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7 6 6 0 0 1-5-3l-2.5-4.5a1.5 1.5 0 0 1 2.6-1.5L8 13',cal:'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',star:'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',video:'M3 6h12v12H3zM15 10l6-3v10l-6-3',flag:'M5 21V4h11l-2 4 2 4H5',sun:'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',moon:'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',left:'M15 18l-6-6 6-6',right:'M9 18l6-6-6-6',reset:'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',send:'M22 2L11 13M22 2l-7 20-4-9-9-4z'};
const ic = (n, s = 18, st = '') => `<svg class="ico" style="width:${s}px;height:${s}px;${st}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
const PV = { ai: '<span class="pv ai">AI review</span>', rule: '<span class="pv rule">Rule-based</span>', syn: '<span class="pv syn">Synthetic estimate</span>' };
const AI = '<span class="ai-tag">AI</span>';
const eur = n => '€' + n.toLocaleString('en-US');
const avg = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
const logo = (c = 'currentColor', s = 15) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 4.5 L10.5 13 L10.5 20 M20.5 3.5 L11 14.5" fill="none" stroke="${c}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const plot = () => `<span class="row" style="gap:.4em;font-weight:600;letter-spacing:-.02em"><svg width="1.1em" height="1.1em" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="11" height="4" rx="2" style="fill:var(--ink)"/><rect x="7" y="10" width="14" height="4" rx="2" fill="#8b5cf6"/><rect x="3" y="16" width="8" height="4" rx="2" style="fill:var(--ink)" opacity=".45"/></svg>Plotline</span>`;
const people = () => Object.assign({ katrin: T.manager, you: T.you }, T.prospects, Object.fromEntries(T.cands.map(c => [c.id, c])));
/* avatar: Open Peeps (CC0, Pablo Stanley), recombined per character in img/peeps/ */
const av = (id, s = 36, ring = '') => { const p = people()[id] || {}; return `<span class="av peep${!s || s >= 64 ? ' full' : ''}" style="width:${s}px;height:${s}px;${ring}"><img src="img/peeps/${id}.svg" alt="${p.name || p.n || ''}"></span>`; };
const wave = (n = 30, h = 34, w = 3, cls = '') => `<div class="wave ${cls}" style="height:${h}px;color:var(--accent-strong)">${Array.from({ length: n }, (_, i) => `<i style="width:${w}px;height:${30 + ((i * 37) % 70)}%;animation-delay:${(i * 83 % 900) / 1000}s"></i>`).join('')}</div>`;

/* hexagon radar */
function hex(vals, axes, { size = 260, labels = true, compare = null, font = 12, num = true } = {}) {
  const c = size / 2, R = size / 2 - (labels ? 52 : 6), pt = (i, r) => { const a = -Math.PI / 2 + i * Math.PI / 3; return [c + r * Math.cos(a), c + r * Math.sin(a)]; };
  const ring = k => axes.map((_, i) => pt(i, R * k).join(',')).join(' ');
  const poly = v => v.map((x, i) => pt(i, R * x / 100).join(',')).join(' ');
  let s = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="overflow:visible;display:block;max-width:100%" role="img" aria-label="${axes.map((a, i) => a + ' ' + (vals ? vals[i] : '')).join(', ')}">`;
  [.25, .5, .75, 1].forEach(k => s += `<polygon points="${ring(k)}" style="fill:none;stroke:var(--hex-grid)"/>`);
  axes.forEach((_, i) => { const [x, y] = pt(i, R); s += `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" style="stroke:var(--hex-grid)"/>`; });
  if (compare) s += `<polygon class="hexfill" points="${poly(compare)}" style="fill:none;stroke:var(--mut)" stroke-dasharray="4 4" opacity=".8"/>`;
  if (vals) {
    s += `<polygon class="hexfill" points="${poly(vals)}" style="fill:var(--hex-fill);stroke:var(--accent-strong)" stroke-width="2" stroke-linejoin="round"/>`;
    vals.forEach((v, i) => { const [x, y] = pt(i, R * v / 100); s += `<circle class="hexfill" cx="${x}" cy="${y}" r="3.5" style="fill:var(--accent-strong)"/>`; });
  }
  if (labels) axes.forEach((l, i) => { const [x, y] = pt(i, R + 24); s += `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="${font}" style="fill:var(--mut);font-family:var(--font)">${l}${vals && num ? `<tspan x="${x}" dy="${font + 3}" style="fill:var(--accent-ink);font-weight:600">${vals[i]}</tspan>` : ''}</text>`; });
  return s + '</svg>';
}
const mgrMsg = (t, time, cls = '') => `<div class="msg ${cls}">${av('katrin', 30)}<div style="flex:1"><div style="font-size:12.5px"><b>Katrin</b> ${AI} <span class="mono dim" style="font-size:11px">${time}</span></div><div style="font-size:14px;line-height:1.45;margin-top:3px;color:var(--ink2)">${t}</div></div></div>`;

/* ---------- presenter bar + theme ---------- */
const ROUTES = [['onboarding', 'Onboarding', 'Student'], ['crm', 'CRM', 'Student'], ['call', 'Live call', 'Student'], ['debrief', '1:1', 'Student'], ['results', 'Results', 'Student'], ['employer', 'Cohort', 'Employer'], ['candidate-yusuf', 'Candidate', 'Employer']];
const getTheme = () => { try { return localStorage.getItem('maybe-trial-theme'); } catch { return null; } };
function applyTheme(t) {
  const theme = t || 'light'; /* light first (redesign 17-dic): dark only when chosen */
  document.documentElement.dataset.theme = theme;
  const b = $('#tgl'); if (b) b.innerHTML = theme === 'dark' ? `${ic('sun', 14)} Light` : `${ic('moon', 14)} Dark`;
}
function bar(route) {
  let g = '';
  return `${ROUTES.map(([r, l, grp]) => { const head = grp !== g ? `<span class="grp">${grp}</span>` : ''; g = grp; return head + `<a href="#${r}" class="${route.split('-')[0] === r.split('-')[0] ? 'on' : ''}">${l}</a>`; }).join('')}`;
}


/* ---------- v2 (17-dic): folded sections that remember being open across repaints ---------- */
const FOLD_OPEN = {};
function fold(key, icon, title, hint, right, body, openByDefault = false) {
  const open = key in FOLD_OPEN ? FOLD_OPEN[key] : openByDefault;
  return `<details class="fold" data-fold="${key}" ${open ? 'open' : ''}><summary><span class="fold-ic">${ic(icon, 18)}</span><span class="fold-t"><b>${title}</b>${hint ? `<span>${hint}</span>` : ''}</span><span class="fold-r">${right || ''}<span class="fold-chev">${ic('right', 18)}</span></span></summary><div class="fold-body">${body}</div></details>`;
}
document.addEventListener('toggle', e => { const d = e.target; if (d && d.dataset && d.dataset.fold) { FOLD_OPEN[d.dataset.fold] = d.open; document.dispatchEvent(new CustomEvent('fold:toggle', { detail: { key: d.dataset.fold, open: d.open } })); } }, true);
/* open the folded section around an element (before scrolling to it) */
const openFold = el => { const d = el && el.closest && el.closest('details.fold'); if (d && !d.open) d.open = true; return el; };
