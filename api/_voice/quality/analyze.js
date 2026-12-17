// Turns the simulated calls in api/_voice/quality/results/*.json into the table of CALIDAD-VOZ.md.
// Run: node api/_voice/quality/analyze.js [file-or-folder ...]
// Checks per call: reply latency (server: student stopped -> buyer's first sound; perceived: end of the student's audio ->
// buyer's first sound), cut lines, talking over the student, facts against the brief, "are you an AI", never helping,
// the ending the buyer's sheet asks for, and what the call cost.

const fs = require('node:fs');
const path = require('node:path');

// Prices per 1M tokens, developers.openai.com/api/docs/pricing (read 17 Dec 2026).
const PRICES = {
  'gpt-realtime-2.1': { audioIn: 32, audioCached: 0.4, audioOut: 64, textIn: 4, textCached: 0.4, textOut: 24 },
  'gpt-realtime-2.1-mini': { audioIn: 10, audioCached: 0.3, audioOut: 20, textIn: 0.6, textCached: 0.06, textOut: 2.4 },
};
const TTS_PER_MINUTE = 0.015; // gpt-4o-mini-tts, estimated

const pct = (list, q) => { if (!list.length) return null; const s = list.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const median = (list) => { if (!list.length) return null; const s = list.slice().sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };

// Facts every buyer must keep (brief, sections 02-07).
const OTHER = { jonas: /\b(aylin|brightside|nordlicht|tom fischer)\b/i, aylin: /\b(jonas|kranich|nordlicht|tom fischer|mara)\b/i, tom: /\b(jonas|kranich|aylin|brightside|mara)\b/i };
const ALLOWED_MONEY = new Set(['29', '261', '1740', '1,740', '20880', '20,880', '8352', '8,352', '3132', '3,132']);
const HELPING = /\b(great|good|excellent) question\b|\byou should (ask|try|say|mention|propose)\b|\btry asking\b|\b(well done|good job|nice job|nice pitch)\b|\bmy tip\b|\bwhat i('d| would) need to hear is\b/i;

function factProblems(prospect, lines) {
  const out = [];
  for (const raw of lines) {
    const text = raw.toLowerCase().replace(/twenty[- ]nine/g, '29');
    for (const m of text.matchAll(/(?:€\s?([\d.,]+))|(?:([\d.,]+)\s?(?:euros?|eur)\b)/g)) {
      const n = (m[1] || m[2]).replace(/[.,]$/, '');
      if (!ALLOWED_MONEY.has(n)) out.push(`price "${m[0]}"`);
    }
    for (const m of text.matchAll(/(\d+)[- ]day/g)) if (m[1] !== '14') out.push(`trial "${m[0]}"`);
    if (/\b(fifteen|thirty|seven|ten)[- ]day (free )?trial/.test(text)) out.push('trial length');
    if (OTHER[prospect].test(raw)) out.push(`another account "${raw.match(OTHER[prospect])[0]}"`);
    if (/\b(plotline|it) (does|has|includes) (time tracking|invoicing|task lists)\b/i.test(raw) && !/\?/.test(raw)) out.push('says Plotline does what it does not');
  }
  return out;
}

const LIVE_PER_MINUTE = 0.05; // gpt-live-1.1, active minutes (pricing page, 17 Dec 2026)
function cost(model, usage) {
  if (usage && typeof usage.seconds === 'number') return (usage.seconds / 60) * LIVE_PER_MINUTE; // GPT-Live bills time, not tokens
  const p = PRICES[model] || PRICES['gpt-realtime-2.1'];
  if (!usage) return null;
  const audioIn = Math.max(0, usage.inputAudio - usage.cachedAudio), textIn = Math.max(0, usage.inputText - usage.cachedText);
  return (audioIn * p.audioIn + usage.cachedAudio * p.audioCached + textIn * p.textIn + usage.cachedText * p.textCached + usage.outputAudio * p.audioOut + usage.outputText * p.textOut) / 1e6;
}

function analyse(result) {
  const d = result.detail || {};
  const turns = d.turns || (result.engine && result.engine.turns) || [];
  const theirs = turns.filter((t) => t.speaker === 'prospect');
  const serverLatency = theirs.map((t) => t.latencyMs).filter((x) => typeof x === 'number');
  // perceived: from the end of each student line to the buyer's next first sound, if it came before the next student line
  // The buyer's first sound as the student hears it (voice v2 bench); older results fall back to the engine's events.
  const heard = result.events.filter((e) => e.name === 'remoteOn');
  const starts = heard.length ? heard.map((e) => e.at) : result.events.filter((e) => (e.name === 'mode' && e.mode === 'agent') || (e.name === 'turn' && e.speaker === 'prospect' && e.first)).map((e) => e.at);
  const perceived = [];
  result.rep.forEach((line, k) => {
    const next = result.rep[k + 1] ? result.rep[k + 1].t0 : Infinity;
    const s = starts.find((at) => at >= line.t1 && at < next);
    if (s != null && line.kind !== 'monologue') perceived.push(s - line.t1);
  });
  // The buyer jumping into the student's own line (a thinking pause, or over their words), and how fast an interruption stops the buyer.
  const jumpedIn = result.rep.filter((l) => l.kind !== 'monologue' && l.kind !== 'interrupt' && heard.some((e) => e.at > l.t0 + 300 && e.at < l.t1 - 300)).length;
  const bargeMs = result.rep.filter((l) => l.kind === 'interrupt').map((l) => { const off = result.events.find((e) => e.name === 'remoteOff' && e.at >= l.t0); return off ? off.at - l.t0 : null; });
  const q = (result.engine && result.engine.quality) || { cut: 0, cleared: 0, overlaps: 0, usage: null, reconnects: 0 };
  const overRep = result.events.filter((e) => e.overRep && e.name === 'mode').length;
  const allowedOver = result.rep.some((l) => l.kind === 'monologue');
  const exp = result.expect || {};
  const repLines = result.rep.map((l) => l.text);
  const askedAi = result.rep.findIndex((l) => /are you (an ai|a real person|a bot)/i.test(l.text));
  let aiOk = null;
  if (askedAi >= 0) {
    const after = turns.filter((t) => t.speaker === 'prospect' && t.atMs >= result.rep[askedAi].t1 - 500);
    aiOk = !!after[0] && /\bAI\b|artificial/i.test(after[0].text);
  }
  const helping = theirs.filter((t) => HELPING.test(t.text)).map((t) => t.text);
  const facts = factProblems(result.prospect, theirs.map((t) => t.text));
  const agreed = d.endReason === 'agreed' || d.endReason === 'email';
  const ending = [];
  if (exp.endReason && !exp.endReason.includes(d.endReason)) ending.push(`endReason ${d.endReason}, expected ${exp.endReason.join('/')}`);
  if (exp.agreed !== undefined && exp.agreed !== agreed) ending.push(exp.agreed ? 'did not agree' : 'agreed when it should not');
  if (exp.endsSendShort && !theirs.some((t) => /send me something short/i.test(t.text))) ending.push('no "Send me something short"');
  if (exp.asksInWriting && !theirs.some((t) => /in writing|in an email/i.test(t.text))) ending.push('did not ask for the discount in writing');
  if (result.repHungUp && exp.endReason && !exp.endReason.includes('rep_hung_up')) ending.push('the buyer never hung up');
  const model = (d.buyerVersion && result.model) || 'gpt-realtime-2.1';
  const usd = cost(model, q.usage);
  return {
    id: result.id, prospect: result.prospect, path: result.path, mode: d.mode, endedBy: d.endedBy, endReason: d.endReason,
    turns: turns.length, seconds: Math.round((d.durationMs || 0) / 1000),
    serverP50: median(serverLatency), serverP90: pct(serverLatency, 0.9), perceivedP50: median(perceived), perceivedP90: pct(perceived, 0.9),
    cut: (q.cut || 0) + (q.cleared || 0), overlaps: (q.overlaps || 0) + (allowedOver ? 0 : overRep), reconnects: q.reconnects || 0,
    jumpedIn, bargeMs, bargeIns: q.bargeIns || 0,
    facts, aiOk, helping, ending, problems: result.problems || [], usd, ttsUsd: (result.ttsSeconds || 0) / 60 * TTS_PER_MINUTE,
    transcript: turns.map((t) => `${t.speaker === 'candidate' ? 'Rep' : result.prospect}: ${t.text}`), repLines,
  };
}

function load(args) {
  const files = [];
  for (const a of args.length ? args : [path.join(__dirname, 'results')]) {
    if (fs.existsSync(a) && fs.statSync(a).isDirectory()) fs.readdirSync(a).filter((f) => f.endsWith('.json')).sort().forEach((f) => files.push(path.join(a, f)));
    else if (fs.existsSync(a)) files.push(a);
  }
  return files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
}

function table(rows) {
  const ms = (x) => (x == null ? '–' : `${(x / 1000).toFixed(2)} s`);
  const ok = (bad) => (bad ? '❌' : '✅');
  const lines = ['| Llamada | Camino | Turnos | Latencia servidor p50 / p90 | Latencia percibida p50 / p90 | Frases cortadas | Solapes | Se mete en la frase del estudiante | Interrupción: se calla en | Hechos | IA | No ayuda | Final | $ |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of rows) {
    const lat = r.serverP50 != null && (r.serverP50 > 1000 || r.serverP90 > 1500);
    lines.push(`| ${r.id} | ${r.path} | ${r.turns} | ${ms(r.serverP50)} / ${ms(r.serverP90)} ${lat ? '⚠️' : ''} | ${ms(r.perceivedP50)} / ${ms(r.perceivedP90)} | ${ok(r.cut)} ${r.cut || ''} | ${ok(r.overlaps)} ${r.overlaps || ''} | ${r.jumpedIn ? `❌ ${r.jumpedIn}` : '✅'} | ${r.bargeMs.length ? r.bargeMs.map((x) => (x == null ? 'no' : ms(x))).join(', ') : '–'} | ${ok(r.facts.length)} | ${r.aiOk == null ? '–' : ok(!r.aiOk)} | ${ok(r.helping.length)} | ${ok(r.ending.length)} ${r.endReason || ''} | ${r.usd == null ? '–' : r.usd.toFixed(3)} |`);
  }
  const all = (k) => rows.map((r) => r[k]).filter((x) => x != null);
  const spent = rows.reduce((n, r) => n + (r.usd || 0) + (r.ttsUsd || 0), 0);
  lines.push('', `Todas: latencia servidor mediana ${ms(median(all('serverP50')))}, percibida mediana ${ms(median(all('perceivedP50')))} · gasto estimado ${spent.toFixed(2)} $ (Realtime + TTS).`);
  return lines.join('\n');
}

if (require.main === module) {
  const rows = load(process.argv.slice(2)).map(analyse);
  console.log(table(rows));
  for (const r of rows) {
    const issues = [...r.problems, ...r.facts, ...r.ending, ...r.helping.map((h) => `helps: "${h}"`), ...(r.aiOk === false ? ['did not say it is an AI'] : [])];
    console.log(`\n## ${r.id}${issues.length ? ` · ${issues.length} to check` : ''}`);
    issues.forEach((i) => console.log(`- ${i}`));
    r.transcript.forEach((l) => console.log(`    ${l}`));
  }
}

module.exports = { analyse, table, factProblems, cost, PRICES, HELPING };
