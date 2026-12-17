/* The talking character. Takes an Open Peeps drawing (img/peeps/<id>.svg), keeps every ink line of it, and gives it
   separate eyes, brows and mouth so it can blink, look around, listen and talk.
     const p = await Peep.mount(el, 'jonas');  p.level(0..1);  p.state('listen' | 'talk' | 'think' | 'away');
   Or let it read what the call screen already publishes (no change to the voice code):
     p.follow(box)  →  reads --lvl and the classes them / you / held / idle on that box, every frame. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a = {}, kids = []) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); kids.forEach(c => n.append(c)); return n; };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  /* Every drawing uses one of four Open Peeps faces; the first subpaths are always brow, brow, eye, eye, nose, then the mouth. */
  const OPEN_EYES = ['M0 0C-9 1 -13 11 -11 22C-9 33 -2 38 5 33C11 28 10 15 7 5C6 1 3 0 0 0Z', 'M0 0C-8 2 -11 12 -10 21C-9 29 -3 34 4 31C11 27 12 15 8 6C6 1 3 -1 0 0Z'];
  const FACES = {
    a: { mouth: [108, 172], eyes: null },
    b: { mouth: [103, 167], eyes: [[35, 52], [168, 46]] },
    c: { mouth: [98, 166], eyes: [[38, 46], [162, 38]] },
    d: { mouth: [92, 178], eyes: null },
  };
  const KIND = { jonas: 'a', katrin: 'a', you: 'a', mia: 'a', jonah: 'a', aylin: 'b', tom: 'c', lena: 'c', noah: 'c', yusuf: 'd' };
  const cache = {};
  const load = (id, base) => cache[id] || (cache[id] = fetch(`${base}${id}.svg`).then(r => r.text()));
  let seq = 0;

  /* mouth shape: o = how open (0..1), w = how wide (-1..1), s = smile (0..1). Closed is the original Open Peeps crescent. */
  function mouthPath(o, w, s) {
    const hw = 33 + w * 7 - o * 5, cy = -6 * s * (1 - o), up = 10 * s * (1 - o) - 7 * o, lo = 12 + 14 * s * (1 - o) + 56 * o;
    return `M${-hw} ${cy}C${-hw * .55} ${cy + up} ${hw * .55} ${cy + up} ${hw} ${cy - 5 * s * (1 - o)}C${hw * .95} ${cy + lo * .62} ${hw * .5} ${cy + lo} 0 ${cy + lo}C${-hw * .5} ${cy + lo} ${-hw * .95} ${cy + lo * .62} ${-hw} ${cy}Z`;
  }

  async function mount(host, id, { base = '/app/trial/img/peeps/', smile = .9, flip = false } = {}) {
    const doc = new DOMParser().parseFromString(await load(id, base), 'image/svg+xml');
    const src = doc.documentElement, uid = 'pp' + (++seq);
    const [bodySrc, headSrc] = src.firstElementChild.children;
    const svg = el('svg', { viewBox: '-80 -60 1010 1260', class: 'peep-svg', 'aria-hidden': 'true' });
    const root = el('g', flip ? { transform: 'translate(850 0) scale(-1 1)' } : {});
    const body = document.importNode(bodySrc, true), headIn = document.importNode(headSrc, true);
    const bodyG = el('g', { class: 'pp-body' }, [body]), headG = el('g', { class: 'pp-head' }, [headIn]);
    root.append(bodyG, headG); svg.append(root);
    const kind = FACES[KIND[id] || 'a'];
    const faceG = headIn.children[1], facePath = faceG.querySelector('path');
    const parts = facePath.getAttribute('d').split(/(?=M)/).filter(Boolean), t = facePath.getAttribute('transform');
    const piece = d => { const p = el('path', { d, fill: 'currentColor' }); return p; };
    const g = (cls, ...kids) => el('g', { class: cls }, kids);
    const browL = g('pp-brow', piece(parts[0])), browR = g('pp-brow', piece(parts[1]));
    const eyes = kind.eyes ? kind.eyes.map(([x, y], i) => g('pp-eye', el('path', { d: OPEN_EYES[i], fill: 'currentColor', transform: `translate(${x} ${y})` }))) : [g('pp-eye', piece(parts[2])), g('pp-eye', piece(parts[3]))];
    const gaze = g('pp-gaze', ...eyes);
    const clip = el('clipPath', { id: uid }), clipP = el('path'); clip.append(clipP);
    const lips = el('path', { fill: 'currentColor', stroke: 'currentColor', 'stroke-width': 7, 'stroke-linejoin': 'round' });
    const teeth = el('rect', { x: -26, width: 52, height: 11, rx: 4, fill: '#fff' });
    const tongue = el('ellipse', { rx: 20, ry: 14, fill: '#a78bfa' });
    const mouth = el('g', { class: 'pp-mouth', transform: `translate(${kind.mouth[0]} ${kind.mouth[1]})` }, [clip, lips, el('g', { 'clip-path': `url(#${uid})` }, [tongue, teeth])]);
    const face = el('g', { transform: t }, [browL, browR, gaze, g('pp-nose', piece(parts[4])), mouth]);
    facePath.replaceWith(face);
    host.replaceChildren(svg);

    const S = { target: 0, lvl: 0, state: 'listen', wide: 0, wideT: 0, nextWide: 0, gx: 0, gy: 0, tx: 0, ty: 0, nextGaze: 0, blink: -1, nextBlink: 1200 + Math.random() * 2500, brow: 0, nod: 0, nodV: 0, nextNod: 2500, box: null, dead: false, t0: performance.now() + Math.random() * 4000 };
    const draw = (o, w, s) => { const d = mouthPath(o, w, s); lips.setAttribute('d', d); clipP.setAttribute('d', d); teeth.setAttribute('y', -8 * o - 6); teeth.setAttribute('opacity', o > .26 ? 1 : 0); tongue.setAttribute('cy', 10 + 52 * o); tongue.setAttribute('opacity', o > .3 ? 1 : 0); };
    draw(0, 0, smile);
    function frame(now) {
      if (S.dead || !svg.isConnected) return;
      requestAnimationFrame(frame);
      if (S.box) {
        const c = S.box.classList; S.state = c.contains('held') ? 'away' : c.contains('them') ? 'talk' : c.contains('think') ? 'think' : 'listen';
        S.target = S.state === 'talk' ? Math.min(1, (parseFloat(S.box.style.getPropertyValue('--lvl')) || 0) * 1.6) : 0;
      }
      const talking = S.state === 'talk', tgt = talking ? S.target : 0, sec = (now - S.t0) / 1000;
      S.lvl += (tgt - S.lvl) * (tgt > S.lvl ? .55 : .28);
      if (now > S.nextWide) { S.wideT = talking ? Math.random() * 2 - 1 : 0; S.nextWide = now + 90 + Math.random() * 110; }
      S.wide += (S.wideT - S.wide) * .35;
      draw(S.lvl, S.wide * S.lvl, smile * (S.state === 'think' ? .35 : 1));
      if (reduced.matches) return;
      /* eyes: look at you while listening, up and away while thinking */
      if (now > S.nextGaze) { const think = S.state === 'think'; S.tx = think ? -7 : (Math.random() < .7 ? 0 : (Math.random() * 10 - 5)); S.ty = think ? -8 : (Math.random() < .8 ? 0 : (Math.random() * 6 - 3)); S.nextGaze = now + 900 + Math.random() * 2400; }
      S.gx += (S.tx - S.gx) * .25; S.gy += (S.ty - S.gy) * .25;
      gaze.setAttribute('transform', `translate(${S.gx.toFixed(2)} ${S.gy.toFixed(2)})`);
      if (S.blink < 0 && now > S.nextBlink) S.blink = now;
      let open = 1; if (S.blink > 0) { const k = (now - S.blink) / 150; if (k >= 1) { S.blink = -1; S.nextBlink = now + 2200 + Math.random() * 3600; } else open = Math.max(.08, Math.abs(k * 2 - 1)); }
      eyes.forEach(e => { e.style.transform = `scaleY(${open.toFixed(2)})`; });
      S.brow += ((talking ? Math.min(1, S.lvl * 1.5) : S.state === 'think' ? .7 : 0) - S.brow) * .12;
      browL.setAttribute('transform', `translate(0 ${(-7 * S.brow).toFixed(2)})`); browR.setAttribute('transform', `translate(0 ${(-7 * S.brow).toFixed(2)})`);
      /* a small nod now and then while listening: a person who hears you, not a picture */
      if (S.state === 'listen' && now > S.nextNod) { S.nodV = 1.5; S.nextNod = now + 2600 + Math.random() * 4200; }
      S.nodV += -S.nod * .06; S.nodV *= .86; S.nod += S.nodV;
      const rot = Math.sin(sec * .7) * .9 + Math.sin(sec * 1.9) * .35 + (talking ? Math.sin(sec * 3.1) * 1.3 * Math.min(1, S.lvl * 2) : 0) + (S.state === 'think' ? -2 : 0);
      headG.setAttribute('transform', `translate(0 ${(-6 * S.lvl + S.nod * 1.4).toFixed(2)}) rotate(${rot.toFixed(3)} 400 500)`);
      bodyG.setAttribute('transform', `translate(0 ${(Math.sin(sec * 1.5) * 2.2 - 1.5 * S.lvl).toFixed(2)})`);
    }
    requestAnimationFrame(frame);
    return { svg, level: x => { S.target = Math.max(0, Math.min(1, x)); }, state: s => { S.state = s; S.nextGaze = 0; if (s !== 'talk') S.target = 0; }, follow: box => { S.box = box; }, get lvl() { return S.lvl; }, stop: () => { S.dead = true; } };
  }

  /* The room's dot grid (the MAYBE panel pattern) carries the voice: each dot swells as the sound passes it, travelling out from
     whoever speaks. White = the other person, lime = you. */
  function dots(canvas, { color = '255,255,255', you = '212,245,60', gap = 24, from = () => [.5, .42], fromYou = () => [.5, 1.02], base = .2, quiet = [] } = {}) {
    const c = canvas.getContext('2d'), N = 150, hist = [new Float32Array(N), new Float32Array(N)]; let W, H, head = 0, a = 0, b = 0, dead = false, idle = 0, Z = [];
    /* text sitting on the grid stays readable: dots near it keep still and faint */
    const zones = () => { const o = canvas.getBoundingClientRect(); Z = quiet.filter(q => q && q.isConnected).map(q => { const r = q.getBoundingClientRect(); return [r.left - o.left - 16, r.top - o.top - 12, r.right - o.left + 16, r.bottom - o.top + 12]; }); };
    const size = () => { const r = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; canvas.width = W * k; canvas.height = H * k; c.setTransform(k, 0, 0, k, 0, 0); idle = 0; zones(); };
    const ro = new ResizeObserver(size); ro.observe(canvas); size();
    const paint = () => {
      c.clearRect(0, 0, W, H); const [x1, y1] = from(), [x2, y2] = fromYou(), P = [[x1 * W, y1 * H, color], [x2 * W, y2 * H, you]];
      for (let y = gap / 2; y < H; y += gap) for (let x = gap / 2; x < W; x += gap) {
        if (Z.some(z => x > z[0] && x < z[2] && y > z[1] && y < z[3])) continue;
        let best = 0, col = color;
        for (let k = 0; k < 2; k++) { const d = Math.hypot(x - P[k][0], y - P[k][1]), i = Math.floor(d / 10); if (i < N) { const v = hist[k][(head - i + N * 2) % N] * Math.max(0, 1 - d / 1300); if (v > best) { best = v; col = P[k][2]; } } }
        c.fillStyle = `rgba(${best > .03 ? col : color},${(base + best * .75).toFixed(3)})`; c.beginPath(); c.arc(x, y, 1.15 + best * 5.4, 0, 6.283); c.fill();
      }
    };
    const loop = () => { if (dead || !canvas.isConnected) { ro.disconnect(); return; } requestAnimationFrame(loop); head = (head + 1) % N; if (head % 50 === 0) zones(); hist[0][head] = a; hist[1][head] = b; idle = a + b > .01 ? 0 : idle + 1; if (idle < N + 2 && !reduced.matches || idle === 1) paint(); };
    paint(); requestAnimationFrame(loop);
    return { them: x => { a = x; }, you: x => { b = x; }, stop: () => { dead = true; } };
  }
  window.Peep = { mount, dots };
})();
