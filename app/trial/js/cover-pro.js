/* MAYBE trial · the cover (#start, the first screen). For the company that hires: what MAYBE is, the product itself, how it works in
   three steps, and the hour as a compact timeline. Every preview is the demo's own component with the demo's own sample data, around
   one single moment (Jonas: "we tried a tool, nobody updated it"), so the three steps tell one story. No drawing larger than a
   portrait. The menu behind MAYBE (js/rooms.js) is the presenter's way around. */
const CV_LINES = [6, 7, 8, 9]; /* the lines of call 1 shown in the previews */
const cv = { at: -1, who: 'listen' };
const CV_HOUR = [
  ['onboarding', 'katrin', '', 'Welcome', 'Katrin, the AI manager, sets the task'],
  ['crm', '', 'note', 'Accounts', 'Notes on three buyers'],
  ['call-jonas', 'jonas', '', 'Call 1, Jonas', 'Head of Ops, sceptical'],
  ['debrief', 'katrin', '', 'Feedback', 'One piece of advice'],
  ['call-aylin', 'aylin', '', 'Call 2, Aylin', 'A COO with four minutes'],
  ['call-tom', 'tom', '', 'Call 3, Tom', 'Founder, unsure about price'],
  ['results', '', 'task', 'Review', 'The candidate sees what to improve'],
  ['employer', '', 'rows', 'Your decision', 'Compare everyone and invite'],
];
const cvStep = (n, title, text, shot) => `<li><header><i>${n}</i><h3>${title}</h3></header><p>${text}</p><div class="cv-shot" aria-hidden="true" inert>${shot}</div></li>`;

/* the product at a glance: one pushback, what each candidate answered */
function cvCompare() {
  const L = T.cands.slice().sort((a, b) => eHourScore(b) - eHourScore(a)), P = T.prospects.jonas;
  return `<a class="p-card cv-main" href="#employer" aria-label="Open the company’s view: what each candidate answered to the same pushback">
    <header>${av('jonas', 40)}<div><h2>${eQt(eAsked(0))}</h2><p>${esc(P.name)}, ${esc(P.role)} at ${esc(P.co)} <span class="rm-ai">AI buyer</span></p></div><span class="cv-sample">Sample data</span></header>
    <table class="cp-list"><thead><tr><th>Candidate</th><th>What they answered</th><th>Result</th><th>Score</th></tr></thead><tbody>${L.map((c, k) => { const a = eAnswer(c, 0), s = eHourScore(c); return `<tr class="${k ? '' : 'on'}"><td><span class="cp-who">${av(c.id, 32)}<span><b>${esc(c.n)}</b><small>${esc(ePl(c.s))}</small></span></span></td><td class="cp-a"><p>${eNb(a.did)}</p></td><td>${eRes(a.res)}</td><td><span class="cp-v">${s}</span>${PRO.bar(s)}</td></tr>`; }).join('')}</tbody></table>
    <footer>${PV.ai} reads every call against the same checks, with a quote for each.</footer></a>`;
}
/* step 1: the call, as the candidate sees it */
function cvCall() {
  return `<div class="cv-tiles"><div class="p-tile them">${av('jonas', 60)}<canvas data-wave="them"></canvas><footer><span><b>Jonas Weber</b></span><em data-state="them"></em></footer></div><div class="p-tile you">${av('you', 60)}<canvas data-wave="you"></canvas><footer><span><b>Candidate</b></span><em data-state="you"></em></footer></div></div>
    <ol class="rp-lines">${CV_LINES.map(i => { const l = T.script[i]; return `<li data-cv="${i}" class="${l.w === 'you' ? 'you' : ''}"><time>${mmss(l.t)}</time><b>${l.w === 'you' ? 'You' : 'Jonas'}</b><p>${rsCurly(l.x)}</p></li>`; }).join('')}</ol>`;
}
/* step 2: the same moment as evidence */
function cvEvidence() {
  const C = T.results.calls['Call 1 · Jonas'], Ts = rsTurns(C), k = Ts.findIndex(t => t.you && /owned/.test(t.text)), len = rClip(C);
  return `<div class="cv-ev">${PRO.lanes(Ts, len, { focus: [Ts[k - 1].from, Ts[k].to], buyer: 'Jonas' })}</div>
    <ol class="rp-lines">${[k - 1, k].map(i => `<li class="key ${Ts[i].you ? 'you' : ''}"><time>${mmss(Ts[i].from)}</time><b>${Ts[i].you ? 'You' : 'Jonas'}</b><p>${rsCurly(Ts[i].text)}</p></li>`).join('')}</ol>
    <dl class="cv-check"><div><dt>${ic('check', 15)}Asked before answering</dt><dd>${PV.ai}</dd></div><div><dt>${ic('check', 15)}Meeting booked, Thursday at 10</dt><dd>${PV.rule}</dd></div></dl>`;
}
/* step 3: one candidate, and the decision that stays with a person */
function cvDecide() {
  const c = eGet('lena'), v = eStages(c);
  return `<header class="cv-who">${av('lena', 40)}<div><b>${esc(c.n)}</b><small>${esc(ePl(c.s))}</small></div><strong>${eHourScore(c)}<small>score</small></strong></header>
    <table class="cp-steps"><tbody>${E_SECS.map(([, l], i) => `<tr><th>${l}</th><td>${PRO.bar(v[i])}</td><td>${v[i]}%</td></tr>`).join('')}</tbody></table>
    <p class="cv-ask"><b>Ask in the interview</b>Talks a little fast when a buyer cuts in.</p>
    <div class="cv-btns"><span class="btn">Invite to interview</span><span class="btn ghost">Shortlist</span></div>`;
}

function coverScreen() {
  const sample = (() => { try { return sessionStorage.getItem('maybe-sample'); } catch { return null; } })();
  return `<div class="screen pro cover"><header class="cv-top"><span class="map-word" aria-label="MAYBE">MAYBE<i></i></span><nav aria-label="Product"><a href="#employer">Company view</a><a href="#onboarding">Candidate’s hour</a><button data-map aria-haspopup="dialog">All screens</button></nav></header>
   <section class="cv-hero"><div class="cv-copy"><h1>See the <span class="cv-mark">work</span>, not the CV</h1>
      <p>MAYBE is a one-hour work trial for entry-level sales jobs. Candidates call realistic AI buyers. You compare what each one actually did, with the evidence.</p>
      <div class="cv-cta"><a class="btn" href="#employer">See the company’s view</a><a class="btn ghost" href="#onboarding">Take the candidate’s hour</a></div>
      <ul class="cv-trust"><li>${ic('check', 16)}AI buyers and AI manager, clearly labelled</li><li>${ic('check', 16)}Every score shows its source</li><li>${ic('check', 16)}A person decides who to invite</li></ul></div>
     ${cvCompare()}</section>
   <section class="cv-how" aria-labelledby="cv-how"><h2 id="cv-how">How it works</h2><ol>
     ${cvStep(1, 'The candidate does the job', 'One hour at a made-up software company: prepare the accounts, call three AI buyers, take advice from an AI manager.', cvCall())}
     ${cvStep(2, 'Every call becomes evidence', 'Each check points to the exact moment and the words that were said, and shows whether a rule or an AI made it.', cvEvidence())}
     ${cvStep(3, 'You compare and decide', 'Everyone faces the same buyers, so the answers can be compared. MAYBE never invites or rejects anyone on its own.', cvDecide())}</ol></section>
   <section class="cv-hour" aria-labelledby="cv-hour"><h2 id="cv-hour">The hour, step by step</h2><ol>${CV_HOUR.map(([r, p, i, t, d], k) => `<li class="${k === 7 ? 'co' : ''}"><a href="#${r}"><span class="cv-dot">${p ? av(p, 34) : ic(i, 17)}</span><b>${t}</b><small>${d}</small></a></li>`).join('')}</ol></section>
   <footer class="cv-foot"><p>Product demo. Plotline, its people and all figures are made up. Portraits: Open Peeps.</p><div>${sample ? '<span>Sample hour loaded</span>' : '<button data-mapdo="fill">Load a sample hour</button>'}<button data-mapdo="reset">Start over</button></div></footer></div>`;
}
/* the call preview plays quietly, line by line; it stands still when motion is reduced or you leave */
function cvNext() {
  if (location.hash.slice(1) && location.hash !== '#start') return;
  cv.at = (cv.at + 1) % CV_LINES.length; const l = T.script[CV_LINES[cv.at]]; cv.who = l.w === 'you' ? 'you' : 'them';
  document.querySelectorAll('[data-cv]').forEach(x => x.classList.toggle('key', +x.dataset.cv === CV_LINES[cv.at]));
  later(() => { cv.who = cv.at === CV_LINES.length - 1 ? 'listen' : 'think'; later(cvNext, cv.at === CV_LINES.length - 1 ? 2600 : 600); }, speakDur(l.x) * 900);
}
SCREENS.start = {
  tone: 'paper', render: coverScreen, island: () => '',
  enter() { cv.at = -1; cv.who = 'listen'; if (matchMedia('(prefers-reduced-motion: reduce)').matches) { const x = document.querySelector('[data-cv="9"]'); if (x) x.classList.add('key'); } else later(cvNext, 900); },
  voice: () => ({ who: cv.who === 'think' ? 'listen' : cv.who, level: cv.who === 'them' || cv.who === 'you' ? ROOM.fake(performance.now() / 1000) : 0 }),
};
