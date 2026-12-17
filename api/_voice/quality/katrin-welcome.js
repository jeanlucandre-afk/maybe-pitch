// Katrin's welcome lines for the trial (18 Dec): seven short audios, generated once with OpenAI's text-to-speech.
// Model gpt-4o-mini-tts (the /v1/audio/speech model with style instructions; developers.openai.com/api/docs/guides/text-to-speech,
// read 17 Dec: deprecated from 6 Jan 2027, which does not matter for files made once). Voice: VOICE below, the same in all seven,
// so Katrin can speak again later with it. Not the buyers' voices (cedar, marin, ash).
// Each file: WAV from OpenAI -> silence trimmed -> loudness normalized (EBU R128, two passes, -16 LUFS) -> 0.05 s before and
// 0.15 s after -> mp3, mono, 44.1 kHz, 128 kbps. The raw WAVs are kept in --raw so a rerun pays nothing.
// Run (spends a cent or so): node api/_voice/quality/katrin-welcome.js [--out DIR] [--raw DIR] [--voice coral] [--check]
//   --check: only measure the files in --out (duration, silences, loudness), no OpenAI.
// The key comes from .env.local / .env like the dev server; it is never printed.

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync, spawnSync } = require('node:child_process');
const { loadEnv } = require('../dev-server');

const LINES = [
  "Hi, I'm Katrin. I lead sales at Plotline, and from today you're on my team.",
  'We sell to agencies that still plan their people in spreadsheets. So they book the same person twice, and find out too late.',
  'Sam just moved teams, so three of his accounts are yours now: Jonas, Aylin and Tom.',
  "Your job today isn't to close. Find out what double-booking costs them, then book a demo.",
  "I'll listen in, and we'll talk for two minutes after your first call.",
  'Stuck? Message me. Everyone here asks, all the time.',
  'We record the hour so I can give you proper feedback afterwards. Good luck.',
];
const MODEL = 'gpt-4o-mini-tts';
const INSTRUCTIONS = [
  'Voice: Katrin, head of sales at a software company, in her forties, welcoming a new rep on their first day.',
  'Tone: warm, direct and confident; friendly but never salesy or bubbly.',
  'Pace: natural and unhurried, with a short pause between sentences. Do not rush the names.',
  'Pronunciation: Plotline as "PLOT-line"; Aylin as "EYE-lin"; Jonas as "YO-nas".',
  'Say exactly the text, word for word, nothing added.',
].join('\n');
// MAX_PAUSE_S: a pause between sentences longer than this is shortened to it (line 2 had 0.87 s and ran 8.35 s, over the 8 s asked)
const LUFS = -16, TRUE_PEAK = -2, LEAD_S = 0.05, TAIL_S = 0.15, MAX_PAUSE_S = 0.45;

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback; };
const OUT = arg('out', 'C:\\dev\\maybe-rediseno\\app\\trial\\audio');
const RAW = arg('raw', path.join(os.tmpdir(), 'katrin-welcome-raw'));
const VOICE = arg('voice', 'coral');

const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
// ffmpeg writes its measurements to stderr; with -f null they come back here
const measure = (file, filter) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', filter, '-f', 'null', '-'], { encoding: 'utf8' }); return r.stderr || ''; };

async function speak(text, file) {
  if (fs.existsSync(file)) return false;
  const r = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, voice: VOICE, input: text, instructions: INSTRUCTIONS, response_format: 'wav' }),
  });
  if (!r.ok) throw new Error(`OpenAI answered ${r.status}: ${(await r.text()).replace(/sk-[\w*-]+/g, '[key]').slice(0, 200)}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  return true;
}

function render(raw, out) {
  // 1. long pauses inside shortened (the middle of each cut out, in 10 ms steps), then the silence at both ends trimmed
  //    (the end by reversing), mono. silenceremove's own stop_* options left the 0.87 s pause as it was (ffmpeg N-127043).
  const trimmed = raw.replace(/\.wav$/, '.trim.wav');
  const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', raw], { encoding: 'utf8' }));
  const sd = measure(raw, `silencedetect=noise=-40dB:d=${MAX_PAUSE_S}`);
  const starts = [...sd.matchAll(/silence_start: ([\d.]+)/g)].map((x) => Number(x[1]));
  const ends = [...sd.matchAll(/silence_end: ([\d.]+)/g)].map((x) => Number(x[1]));
  const cuts = starts.map((a, k) => [a, ends[k]]).filter(([a, b]) => b != null && a > 0.05 && b < duration - 0.05) // inside the line only
    .map(([a, b]) => [a + MAX_PAUSE_S / 2, b - MAX_PAUSE_S / 2]);
  const pauses = cuts.length ? `asetnsamples=n=240,aselect='not(${cuts.map(([a, b]) => `between(t,${a.toFixed(3)},${b.toFixed(3)})`).join('+')})',asetpts=N/SR/TB,` : '';
  const trim = `${pauses}silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02,areverse`;
  ff(['-y', '-i', raw, '-ac', '1', '-af', trim, trimmed]);
  // 2. loudness, first pass: measure
  const m = measure(trimmed, `loudnorm=I=${LUFS}:TP=${TRUE_PEAK}:LRA=11:print_format=json`);
  const json = JSON.parse(m.slice(m.lastIndexOf('{'), m.lastIndexOf('}') + 1));
  // 3. second pass: apply (linear), pad, encode
  const norm = `loudnorm=I=${LUFS}:TP=${TRUE_PEAK}:LRA=11:measured_I=${json.input_i}:measured_TP=${json.input_tp}:measured_LRA=${json.input_lra}:measured_thresh=${json.input_thresh}:offset=${json.target_offset}:linear=true`;
  ff(['-y', '-i', trimmed, '-af', `${norm},aresample=44100,adelay=${Math.round(LEAD_S * 1000)}:all=1,apad=pad_dur=${TAIL_S}`, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', out]);
}

function check(file) {
  const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,bit_rate:stream=channels,sample_rate,codec_name', '-of', 'json', file], { encoding: 'utf8' }));
  const s = probe.streams[0], f = probe.format;
  const duration = Number(f.duration);
  // silence at the ends: the first and last moment above -45 dB
  const sd = measure(file, 'silencedetect=noise=-45dB:d=0.02');
  const starts = [...sd.matchAll(/silence_start: ([\d.]+)/g)].map((x) => Number(x[1]));
  const ends = [...sd.matchAll(/silence_end: ([\d.]+)/g)].map((x) => Number(x[1]));
  const lead = starts.length && starts[0] < 0.01 && ends.length ? ends[0] : 0;
  const lastStart = starts.length ? starts[starts.length - 1] : null;
  const tail = lastStart != null && (ends.length < starts.length || ends[ends.length - 1] >= duration - 0.01) ? duration - lastStart : 0;
  const eb = measure(file, 'ebur128=peak=true');
  const lufs = Number((eb.match(/I:\s+(-?[\d.]+) LUFS/g) || []).pop()?.match(/-?[\d.]+/)[0]);
  const peak = Number((eb.match(/Peak:\s+(-?[\d.]+) dBFS/g) || []).pop()?.match(/-?[\d.]+/)[0]);
  return { file: path.basename(file), codec: s.codec_name, channels: s.channels, rate: Number(s.sample_rate), kbps: Math.round(Number(f.bit_rate) / 1000), seconds: Math.round(duration * 100) / 100, leadSilence: Math.round(lead * 100) / 100, tailSilence: Math.round(tail * 100) / 100, lufs, truePeak: peak };
}

async function main() {
  const files = LINES.map((_, k) => path.join(OUT, `katrin-welcome-${k + 1}.mp3`));
  if (!process.argv.includes('--check')) {
    loadEnv('.env.local');
    loadEnv('.env');
    if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not set');
    fs.mkdirSync(RAW, { recursive: true });
    fs.mkdirSync(OUT, { recursive: true });
    for (const [k, text] of LINES.entries()) {
      const raw = path.join(RAW, `katrin-welcome-${k + 1}-${VOICE}.wav`);
      const paid = await speak(text, raw);
      render(raw, files[k]);
      console.log(`${path.basename(files[k])}  ${paid ? 'generated' : 'from the raw cache'}`);
    }
  }
  const rows = files.filter((f) => fs.existsSync(f)).map(check);
  console.table(rows);
  console.log(`voice ${VOICE} · model ${MODEL} · total ${Math.round(rows.reduce((a, r) => a + r.seconds, 0) * 10) / 10} s`);
}

main().catch((error) => { console.error(error.message); process.exit(1); });

module.exports = { LINES, INSTRUCTIONS, MODEL };
