/* MAYBE trial · the professional look (18 Dec). Same structure as the rooms (one bar at the bottom, one thing per screen, the map),
   drawn as a business product: paper and white surfaces, small static portraits, data and its source in view, and motion only
   where it informs (who is talking, the voice as a small waveform, "thinking"). Loaded after js/rooms.js. Styles: css/pro.css. */

/* ---------- the bar: where you are, what you can do now, the next step ---------- */
ISL.home = `<button class="isl-home" data-map aria-label="See the whole hour"><span class="map-word">MAYBE<i></i></span></button>`;
/* the hour as steps: real sequence, plain words. Presenter can jump; the candidate reads it as progress. */
const HOUR_STEPS = [['onboarding', 'Welcome'], ['crm', 'Accounts'], ['call-jonas', 'Call 1'], ['debrief', 'Feedback'], ['call-aylin', 'Call 2'], ['call-tom', 'Call 3'], ['results', 'Review']];
ISL.hour = (cur, action = '') => {
  const at = HOUR_STEPS.findIndex(s => s[0] === cur);
  return ISL.home + `<ol class="isl-steps">${HOUR_STEPS.map(([r, l], k) => `<li class="${k === at ? 'on' : ''} ${k < at ? 'done' : ''}"><a href="#${r}" ${k === at ? 'aria-current="step"' : ''}><i>${k < at ? ic('check', 12) : ''}</i>${l}</a></li>`).join('')}</ol>` + action;
};
/* a control with its name: icon and word, no guessing */
ISL.tool = (icon, label, attrs = '', { on = false, off = false, red = false } = {}) => `<button class="isl-tool p-tool ${on ? 'on' : ''} ${red ? 'red' : ''}" ${attrs} aria-pressed="${!!on}" ${off ? 'disabled' : ''}>${ic(icon, 18)}<span>${label}</span></button>`;
ISL.mid = html => `<div class="isl-mid">${html}</div>`;
ISL.end = html => `<div class="isl-end">${html}</div>`;

const PRO = (() => {
  /* ---------- the voice, as a small waveform: the last seconds of each speaker ---------- */
  const N = 120, hist = { them: new Float32Array(N), you: new Float32Array(N) }, peak = { them: 0, you: 0 };
  let head = 0, last = 0, who = '';
  const WORD = { them: 'Speaking', think: 'Thinking', away: 'On hold' };
  function draw(c) {
    const r = c.getBoundingClientRect(); if (!r.width) return;
    const k = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * k), H = Math.round(r.height * k);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d'), h = hist[c.dataset.wave], step = 6 * k, w = 3 * k, n = Math.min(N, Math.floor(W / step));
    g.clearRect(0, 0, W, H); g.fillStyle = getComputedStyle(c).color;
    for (let i = 0; i < n; i++) { const v = h[(head - i + N * 2) % N], bh = Math.max(2 * k, v * H); g.globalAlpha = v > .02 ? 1 - i / n * .65 : .22; g.beginPath(); g.roundRect(W - (i + 1) * step, (H - bh) / 2, w, bh, w / 2); g.fill(); }
  }
  (function loop(now) {
    requestAnimationFrame(loop);
    const cs = document.querySelectorAll('canvas[data-wave]'); if (!cs.length) return;
    const s = SCREENS[(location.hash.slice(1) || 'onboarding').split('-')[0]], v = s && s.voice ? s.voice() : { who: 'listen', level: 0 };
    if (v.who === 'them' || v.who === 'you') peak[v.who] = Math.max(peak[v.who], v.level || 0);
    if (v.who !== who) {
      who = v.who; document.body.dataset.who = who;
    }
    document.querySelectorAll('[data-state]').forEach(e => { const t = e.dataset.state === 'them' ? WORD[who] || '' : who === 'you' ? 'Speaking' : ''; if (e.textContent !== t) e.textContent = t; });
    if (now - last < 55) return; last = now; head = (head + 1) % N;
    for (const k of ['them', 'you']) { hist[k][head] = Math.min(1, peak[k]); peak[k] = 0; }
    cs.forEach(draw);
  })(0);

  /* ---------- a call on one line per speaker: who talked when, and the moment in question ---------- */
  /* turns: [{ you, from, to, mark }] in seconds. focus = [from, to] */
  function lanes(turns, len, { focus = null, buyer = 'Buyer', at = null } = {}) {
    const pc = x => Math.max(0, Math.min(100, x / len * 100)).toFixed(2), lane = you => turns.filter(t => !!t.you === you).map(t => `<i class="${focus && t.to > focus[0] && t.from < focus[1] ? 'on' : ''}" style="left:${pc(t.from)}%;width:${Math.max(.35, pc(t.to) - pc(t.from))}%"></i>`).join('');
    const ticks = []; const st = len > 240 ? 60 : len > 100 ? 30 : 15; for (let s = 0; s <= len; s += st) ticks.push(`<span style="left:${pc(s)}%">${mmss(s)}</span>`);
    return `<figure class="p-lanes" aria-hidden="true"><div class="p-lrow"><span>${esc(buyer)}</span><div class="p-lane them">${lane(false)}</div></div><div class="p-lrow"><span>You</span><div class="p-lane you">${lane(true)}</div></div>
      <div class="p-lrow p-lt"><span></span><div>${ticks.join('')}</div></div>${focus ? `<div class="p-lrow p-focus"><span></span><div><b style="left:${pc(focus[0])}%;width:${Math.max(1, pc(focus[1]) - pc(focus[0]))}%"></b></div></div>` : ''}${at !== null ? `<div class="p-lrow p-focus"><span></span><div><em class="p-ph" style="left:${pc(at)}%"></em></div></div>` : ''}</figure>`;
  }
  const bar = (v, tone = '') => `<span class="p-bar ${tone}"><i style="width:${Math.max(0, Math.min(100, v || 0))}%"></i></span>`;
  return { lanes, bar };
})();
