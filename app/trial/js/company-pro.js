/* MAYBE trial · the company's view, as a hiring tool: the same pushback, what each candidate answered, and the one you pick in
   detail beside the list. Replaces the drawing of #employer only; data, sorting, sheets, audio and clicks stay in js/employer.js. */
IC.rows = 'M4 6h16M4 12h16M4 18h16';
const cpPct = (v, tone) => `<span class="cp-v">${v == null ? '–' : v}</span>${v == null ? '' : PRO.bar(v, tone)}`;
/* the moment this candidate is judged on, in their own words when there is a transcript */
const cpWords = a => a.none ? `<span class="p-mut">${esc(a.none)}</span>` : a.words ? eQt(eCut(a.words, 26)) : eNb(a.did);

function cpDetail(c) {
  const st = eStat()[c.id], sc = eHourScore(c), open = eOpen(c), v = open || eShort(c) ? null : eStages(c), ask = eAskAbout(c), co = eCoachOf(c), name = c.live ? 'This session' : c.n;
  return `<aside class="p-card cp-d" aria-label="${esc(name)}"><header>${av(c.live ? 'you' : c.id, 52)}<div><h2>${esc(name)}</h2><p>${esc(c.live ? 'Live hour, from this browser' : ePl(c.s))} ${eSampleTag(c)}</p></div>${st ? `<span class="cp-st ${st}">${eStatWord(c.id)}</span>` : ''}</header>
    <dl class="cp-nums"><div><dt>Score</dt><dd>${sc ?? '–'}</dd>${ePvG(c)}</div><div><dt>Meetings</dt><dd>${open ? '–' : eBooked(c)}</dd>${PV.rule}</div><div><dt>Katrin’s advice</dt><dd class="w">${esc(E_COACH_LABEL[co])}</dd>${PV.rule}</div></dl>
    ${v ? `<section><h3>Score by step ${ePvG(c)}</h3><table class="cp-steps"><tbody>${E_SECS.map(([, l], i) => `<tr><th>${l}</th><td>${PRO.bar(v[i])}</td><td>${v[i]}%</td></tr>`).join('')}</tbody></table></section>` : ''}
    <section><h3>How they handled pushback</h3><ul class="cp-three">${E_ASK.map((p, i) => { const a = eAnswer(c, i); return `<li>${av(p, 26)}<button data-easkq="${i}" aria-pressed="${i === (emp.q || 0)}">${hFirst(p)}</button>${a.res ? eRes(a.res) : `<b class="e-res none">${a.tag}</b>`}<span>${a.none ? '' : esc(a.meta)}</span></li>`; }).join('')}</ul></section>
    ${open ? '' : `<section><h3>Ask about in the interview ${PV.rule}</h3><p>${ask.length ? esc(eCap(eAnd(ask))) + '.' : 'Nothing stood out in the activity log.'}</p></section>`}
    <footer><a class="btn ghost" href="#candidate-${c.id}">Open the whole hour</a><button class="btn ghost" data-estat="${st === 'short' ? '' : 'short'}" aria-pressed="${st === 'short'}" ${open ? 'disabled' : ''}>${st === 'short' ? 'Shortlisted' : 'Shortlist'}</button></footer></aside>`;
}
function cpMoment(L, c) {
  const i = emp.q || 0, p = E_ASK[i], P = T.prospects[p], heard = L.filter(x => !eAnswer(x, i).none).length;
  return `<div class="cp-ask"><div class="rm-tabs" role="group" aria-label="Buyer">${E_ASK.map((id, k) => `<button class="${k === i ? 'on' : ''}" data-easkq="${k}" aria-pressed="${k === i}">${av(id, 22)}${hFirst(id)}</button>`).join('')}</div>
      <div><h2>${eQt(eAsked(i))}</h2><p>${esc(P.name)}, ${esc(P.role)} at ${esc(P.co)}, AI buyer. ${heard === L.length ? `All ${eNum(heard)} candidates` : `${eCap(eNum(heard))} of ${eNum(L.length)} candidates`} heard this pushback.</p></div></div>
    <table class="cp-list"><thead><tr><th>Candidate</th><th>What they answered</th><th>Result</th><th>Score</th><th>Meetings</th></tr></thead>
     <tbody>${L.map(k => { const a = eAnswer(k, i), on = k === c, sc = eHourScore(k), st = eStat()[k.id]; return `<tr class="${on ? 'on' : ''}" data-epick="${k.id}"><td><button class="cp-who" data-epick="${k.id}" aria-pressed="${on}">${av(k.live ? 'you' : k.id, 36)}<span><b>${k.live ? 'This session' : esc(k.n)}</b> ${eSampleTag(k)}<small>${st ? eStatWord(k.id) : esc(k.live ? 'Live hour' : ePl(k.s))}</small></span></button></td>
       <td class="cp-a"><p>${cpWords(a)}</p>${a.none ? '' : `<small>${esc(a.meta)} ${a.pv}${a.call ? eHearBtn(a.call, a.from, a.until, 'Listen') : ''}</small>`}</td><td>${a.res ? eRes(a.res) : `<b class="e-res none">${a.tag}</b>`}</td><td>${cpPct(sc)}</td><td>${eOpen(k) ? '–' : eBooked(k)}</td></tr>`; }).join('')}</tbody></table>
    <p class="p-note">Sorted by score. ${PV.ai} reads each call against the same checks, with a quote for every one. ${PV.rule} is counted by fixed rules. Meetings never change the score.${eNoAi(L)}</p>`;
}
employerScreen = function () {
  const L = eLineup(), c = eSel(L); emp.who = c.id;
  const cmp = emp.sheet === 'compare', v = cmp ? emp.view || 'table' : 'moment', invited = Object.values(eStat()).filter(x => x === 'invited').length;
  const tab = (k, l, attrs) => `<button class="${v === k ? 'on' : ''}" ${attrs} aria-pressed="${v === k}">${l}</button>`;
  const body = v === 'moment' ? `<div class="cp-split"><section class="p-card cp-l">${cpMoment(L, c)}</section>${cpDetail(c)}</div>`
    : `<section class="p-card cp-full">${v === 'steps' ? eGrid(L) : v === 'group' ? eGroup(invited) : eTable(L)}</section>`;
  const inv = emp.sheet === 'invite' ? `<div class="cp-veil" data-einv="0"></div>${eSheetBox('invite:' + c.id, `Invite ${eThis(c)}`, 'cp-inv', eInviteSheet(c))}` : (eUi.sheet = '', eUi.fresh = false, '');
  return `<div class="screen pro company"><header class="p-head"><div><h1>SDR trial at Plotline</h1><p>${T.cohortSize} students finished the hour. Shown here: ${eNum(T.cands.length)} sample candidates${L.some(k => k.live) ? ' and this session, live' : ''}.</p></div>
     <div class="rm-tabs cp-tabs" role="group" aria-label="View">${tab('moment', 'Same moment', 'data-esheet=""')}${tab('table', 'All candidates', 'data-cpview="table"')}${tab('steps', 'Step by step', 'data-cpview="steps"')}${tab('group', 'The group', 'data-cpview="group"')}</div></header>${body}${inv}</div>`;
};
const cpClick = SCREENS.employer.click;
Object.assign(SCREENS.employer, {
  render: () => employerScreen(), tone: 'paper',
  island() {
    const L = eLineup(), c = eSel(L), st = eStat()[c.id], name = c.live ? (innerWidth < 860 ? '' : 'this candidate') : esc(eFirst(c));
    return ISL.home + `<span class="isl-text">The company’s view</span>` + ISL.mid(ISL.tool('left', 'Previous', 'data-estep="-1"') + `<span class="isl-n">${L.indexOf(c) + 1} of ${L.length}</span>` + ISL.tool('right', 'Next', 'data-estep="1"'))
      + ISL.end(ISL.act('Open the whole hour', `href="#candidate-${c.id}"`, { sec: true }) + (st === 'invited' ? ISL.act('Invited', 'data-einv="1"', { sec: true, icon: 'check' }) : ISL.act(`Invite ${name}`, 'data-einv="1"', { off: eOpen(c) })));
  },
  click(t, ds) {
    if (location.hash === '#employer' && 'cpview' in ds) { emp.view = ds.cpview; emp.sheet = 'compare'; ePaint(); return true; }
    if (location.hash === '#employer' && 'epick' in ds) { if (ds.epick !== emp.who) ePick(ds.epick, false); return true; } // a click selects; the hour opens from its own button
    return cpClick(t, ds);
  },
});
document.addEventListener('click', e => { // the whole row selects, not only the name
  const r = location.hash === '#employer' && e.target.closest && e.target.closest('tr[data-epick]'); if (r && !e.target.closest('button,a') && r.dataset.epick !== emp.who) ePick(r.dataset.epick, false);
});
