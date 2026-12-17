# Trial calls with live voice: developer handoff

In the trial hour the student calls three AI buyers from the CRM: **Jonas Weber** (Kranich Studio), **Aylin Demir** (Brightside Events) and **Tom Fischer** (Nordlicht Architects). With a key on the server they talk through the microphone over the OpenAI Realtime API. Without one, or without a microphone or network, the same screen plays the scripted call and says so in one grey line.

| What | Where |
|---|---|
| The buyers' instructions, voices and words (facts from Luc's brief, sections 05-07 and 09; shape from research package 2) | `api/_voice/buyers.js` |
| Short-lived Realtime key, per buyer: `POST /api/realtime-session?prospect=jonas\|aylin\|tom` (no parameter: Mara, for the deck) | `api/realtime-session.js` |
| Katrin's whispers: `POST /api/katrin-whisper` → `{ reply }`, one line of text | `api/katrin-whisper.js` |
| The voice engine in the browser, OpenAI Realtime (Mara's, without the slide) | `assets/voice/buyer-call.js` (loaded by `js/call.js`) |
| The voice engine in the browser, GPT-Live (`gpt-live-1.1`, full duplex; voice v2b, 17 Dec), same interface; picks the engine with `?engine=live\|realtime` | `assets/voice/buyer-live.js` (loaded by `js/call.js` after `buyer-call.js`) |
| GPT-Live session, made on the server (no short-lived keys for GPT-Live over WebRTC): `POST /api/live-session?prospect=…` with `{ sdp }` → `{ sdp, buyerVersion }` | `api/live-session.js` |
| The call screen: `#call`, `#call-jonas`, `#call-aylin`, `#call-tom` | `js/call.js`, `css/call.css` |
| Fallback scripts for the three calls | `data/call.js` (`T.calls`) |
| Dialing from the CRM, the call on the deal, calendar, tasks | `js/crm.js` |
| Tests: fake Realtime, microphone, network and clock; no credits | `node --test api/_voice/buyers.test.js` |
| Tests of the GPT-Live engine and its endpoint; no credits | `node --test api/_voice/live.test.js` |
| The quality bench: a TTS student calls the buyers through this screen (spends credits; see `CALIDAD-VOZ.md`, `CALIDAD-VOZ-v2.md`) | `api/_voice/quality/` |
| Local server with the endpoints (this computer only) | `node api/_voice/dev-server.js` → http://localhost:3010/app/trial/ |
| Simulated rep, in text, against each buyer's prompt (spends credits) | `node api/_voice/simulate-buyers.js [runs]` |

Environment variables, by name: `OPENAI_API_KEY` (required, the same one Mara uses). Optional: `OPENAI_REALTIME_MODEL` (keep it fixed for a whole cohort: it is part of `buyerVersion`), `OPENAI_TRANSCRIBE_MODEL`, `OPENAI_WHISPER_MODEL` (Katrin; defaults to `OPENAI_REVIEW_MODEL`, then `gpt-6.1-terra`), `OPENAI_WHISPER_EFFORT`, `BUYER_EXTRAS=off` (drops what we added beyond Luc's brief, below). Locally they go in `.env.local` (ignored by git); on Vercel in Settings → Environment Variables.

## How a call goes

1. The CRM offers **Dial** for the next call in the queue only: Jonas, then Aylin once Jonas is logged, then Tom. The link is `#call-<id>`. While a call rings, is live or is not logged yet, the CRM shows **Back to call** / **Log the call** instead.
2. The phone rings. Meanwhile the page asks for the key and the microphone, and opens WebRTC. The ringing lasts at least about 4 seconds; then the buyer is asked for the opening line, and the phone keeps ringing until that line actually sounds. That first sound is the pick-up: the call's clock starts there.
3. The buyer speaks first, with the opening line from the brief. The microphone opens when that line is over.
4. The student talks; both sides appear as bubbles while they are said. The student's microphone is closed while the buyer speaks (no echo loops), so the student cannot interrupt by voice. With `?ptt=1` in the URL, holding **T** talks over them (push to talk); without it the T key does nothing, so a stray key cannot change the call.
5. The call ends when the buyer hangs up (`end_call`, or a line ending in goodbye), when the student presses **End**, or at the time limit.
6. After-call work: outcome, next step, date, time, who attends, deal stage. **Log call** writes it to the deal, the calendar and the tasks, and fires `call:ended`.

Mute, Hold and Whisper work in both modes. Hold mutes both directions; after 8 seconds or more the buyer is told and may comment.

| Buyer | Voice | Long monologue | Wrap-up asked at | Line closes at |
|---|---|---|---|---|
| Jonas | `cedar` | 40 s → cuts in, carries on | 5:30 | 6:30 |
| Aylin | `marin` | 40 s → "Send me something short." and hangs up | 4:30 | 5:30 |
| Tom | `ash` | 50 s → "Sorry, can I jump in?", carries on | 5:30 | 6:30 |

Model `gpt-realtime-2.1`, reasoning `low`, transcription `gpt-4o-transcribe` with a word list as prompt, turn-taking `server_vad` (threshold 0.6, 650 ms of silence). All chosen from the real test calls in `CALIDAD-VOZ.md`. Changeable on the server without a code change: `OPENAI_BUYER_MODEL`, `OPENAI_BUYER_EFFORT`, `OPENAI_BUYER_TRANSCRIBE_MODEL`, `OPENAI_BUYER_VAD=semantic` (each buyer's `eagerness`), `OPENAI_BUYER_SILENCE_MS`, `OPENAI_VOICE_JONAS|AYLIN|TOM`. All of them change `buyerVersion`.

Guards the real calls asked for: a local stall guard closes a turn when the microphone has carried no voice for 3 s and the server still waits; a buyer that calls `end_call` without a word is made to say its goodbye (no tools) and the line closes after it; a turn the server closes while the microphone is shut, with no start of speech, is dropped and its reply cancelled (the transcription had invented a rep line from it).

Silence: 8 seconds after the last words the buyer asks if the student is still there; about 20 seconds in all, the buyer says the ending sentence and hangs up (brief: "20 s of silence"). The cut-in and the silence are done by the code with system messages, as in package 2, section 2.5; a cut-in cancelled before it made a sound is sent once more.

## The buyers' instructions

Each prompt has Mara's shape with the sections of research package 2: Role, Personality and mood, What you know and only say if asked (the reveal ladder), Your objection, Push-back, The decision (numbered conditions and the literal yes sentence), Ending (the literal ending sentence), then the shared Today (Wednesday 16 December, so "Thursday" and "Friday at 2" mean something), Never help the rep, Plotline, How you speak, Unclear audio, Tools and Honesty.

| | Opening (brief) | Yes sentence | Ending sentence |
|---|---|---|---|
| Jonas | "Kranich Studio, Jonas speaking." | "Thursday at 10 works. Send the invite to both of us, me and Mara." (or the student's own weekday slot) | "I need to get back to it. Send me an email." |
| Aylin | "Demir." … "Yes?" | "Tuesday, 8:30, before my day starts. Twenty minutes. Send the invite." · or "Three lines. I'll read it." for an email | "Send me something short." |
| Tom | "Tom here! Oh, Plotline, you got my email?" | "Friday at 2 would be lovely. Fifteen minutes." | "Let me think about it. Send me something." |

The call screen recognises the yes sentences (`T.calls.<id>.live.agreed` in `data/call.js`) to report `endReason`; a test checks they match the prompts.

**Added by us, not in Luc's brief** (each buyer's `extras` in `api/_voice/buyers.js`; delete them or set `BUYER_EXTRAS=off`): Jonas names Mara if asked who decides; Aylin says early that she has about four minutes and that staffing twelve events is a lot of phone calls; a **second objection** that only comes after the first was handled well (Jonas "And who would keep it updated this time?", Aylin "What does it cost for sixty people?", Tom "And if only 4 of us use it, do I pay for 9?"). Also ours, in the main text: the world's date, the ending sentences without a deal, and Jonas accepting the student's own slot. The openings stayed as in the brief (package 2 proposed others). Open question for Luc: the brief does not say whether a 9-person studio could pay for only the 4 people who plan; Tom asks, and reacts neutrally to any answer.

## When the script plays instead

Before the buyer's opening line sounds, any problem means the scripted call, with a grey line saying why (e.g. "Microphone blocked · playing the demo call"):

| Cause | Line |
|---|---|
| No key on the server (503 `not_configured`) | Live voice is not set up here |
| A static server with no `api/` (404) | Live voice needs the app server |
| Microphone blocked, missing or busy | Microphone blocked / No microphone found / Microphone in use by another app |
| No network, OpenAI refusing, no credits | No connection to the voice service / The voice service could not connect / is out of credits |
| The opening line never comes (12 s), or fails twice | The voice service did not answer |
| Still not connected after about 27 seconds of ringing (e.g. the microphone prompt never answered) | Live voice did not start in time |
| `?voice=off` in the URL | (no line: the presenter asked for it) |

A reload straight onto `#call` waits up to 5 seconds for the voice engine to load before deciding. After the pick-up a dropped line reconnects once by itself with the conversation so far. If it stays down, the notice offers **Try again** and **Demo call now**, and after 12 s the same call goes on as the scripted demo by itself (the live part is kept in `droppedLive` in `call:ended`; the call is reported as `scripted`). Ending a call on a dropped line reports `endedBy: 'error'`.

**Push to talk** (noisy rooms): a button in the call controls. While it is on, the buyer hears the student only while **Hold to talk** (or T) is held.

With no key the server is asked once per visit, so the console shows one `503` line and no more.

## The `call:ended` event (contract with the grading, chat B)

Fires on `document` once per call, when the student logs it (or, if they close the tab first, at `pagehide` with `disposition: null`). Also stored with `track('call.ended', detail)`, in `T.callsEnded[prospect]` and in `sessionStorage['maybe-trial-calls-ended']`.

```js
document.addEventListener('call:ended', ({ detail }) => {
  detail.prospect;    // 'jonas' | 'aylin' | 'tom'
  detail.mode;        // 'live' | 'scripted'
  detail.startedAt;   // ISO time the buyer picked up
  detail.durationMs;  // from pick-up to the end
  detail.endedBy;     // 'candidate' | 'prospect' | 'timeout' | 'error'
  detail.turns;       // [{ id, speaker: 'candidate' | 'prospect', text, atMs }], atMs from pick-up, never goes down
  detail.whispers;    // [{ text, reply, atMs }]  reply is null if Katrin had not answered yet
  detail.notes;       // what the student typed in "Your notes"
  detail.disposition; // { outcome, next, date, time, who, stage } as logged in the CRM, or null
});
```

Added on 17 Dec, nothing above changed:

```js
  detail.buyerVersion; // live: '2026-12-17-1a2b3c4d' (date + hash of the prompt, voice, eagerness and model); scripted: 'script-<hash>'
  detail.endReason;    // 'agreed' | 'email' | 'monologue' | 'silence' | 'time_up' | 'rep_hung_up' | 'declined' | 'error'
  detail.recording;    // { id, mimeType, durationMs } or null (scripted, no MediaRecorder, or it failed)
  detail.turns[i].endMs;     // when that line finished (live: end of the voice; scripted: estimated from the words)
  detail.turns[i].latencyMs; // buyer lines answering the student: from the student stopping to the buyer's first sound; else null
```

The console shows `[voice] reply latency p50 … ms · p90 … ms` at the end of each live call.

In scripted mode `turns` come from the script lines that were played (the scripted rep's lines count as `candidate`). Live turns leave out lines the buyer never said out loud and noise the buyer ignored. The last words are transcribed for up to 3 seconds after the end, so the event can come a moment after **Log call**.

Unchanged for the other screens: `T.call1` and `sessionStorage['maybe-trial-call1']` are still Jonas's logged call (the 1:1 reads them). Aylin's and Tom's are `T.callRecs.<id>` and `sessionStorage['maybe-trial-call-<id>']`. The existing `track()` events (`call.dial`, `call.connected`, `call.summary`, `call.disposition`, `crm.log`, `call.whisper`…) now carry `to` or `prospect`. New ones: `call.voice` (`mode`, `reason`), `call.voice_drop`, `call.whisper_reply` (`source: 'ai' | 'scripted'`).

## The recording

Each live call records both voices, mixed (the student's microphone and the buyer), with `MediaRecorder`, from pick-up to the end. It is stored only in this browser, in IndexedDB (`maybe-trial-audio`), and never uploaded. If the browser cannot record, the call goes on and `recording` is `null`. Muting mutes the recording too.

```js
const src = await TRIAL_AUDIO.url(detail.recording.id); // an object URL for <audio>, or null
await TRIAL_AUDIO.get(id);   // { id, prospect, startedAt, mimeType, durationMs, blob } or null
await TRIAL_AUDIO.list();    // the same without the blob, for every recording in this browser
await TRIAL_AUDIO.clear();
```

`TRIAL_AUDIO` is defined by `js/call.js`, so it exists on every screen. So that one student's voice does not stay on a shared laptop, recordings from another trial session (another tab, or after `TRIAL_LOG.clear()`) are deleted an hour after they were made (`TRIAL_AUDIO.prune()`, run at load). Chrome writes WebM without a duration: an `<audio>` shows `Infinity` until played to the end, so show `recording.durationMs` instead.

## Katrin's whispers

The student types; Katrin answers in one line of text, never to the buyer. She is told only what the student's CRM shows and what was said in the call so far, so she cannot leak a buyer's hidden pain. No scores or verdicts. If the endpoint fails or there is no key, the scripted lines from `data/call.js` answer instead. After 8 whispers in one call she answers from the script ("Trust your notes. We'll talk after.").

## URL switches (for rehearsals)

| Switch | What it does |
|---|---|
| `?voice=off` | The scripted calls, no microphone |
| `?ptt=1` | Start in push to talk (hold T) |
| `?vad=server` | Volume-based turn detection instead of semantic |
| `?noise=near` / `far` / `off` | Noise reduction for a headset / a laptop mic / none |
| `?voicedebug` | Log every Realtime event in the console (Verbose level); the call's state in `window.__voiceCall` |
| `?engine=live` / `?engine=realtime` | GPT-Live or OpenAI Realtime for the buyers (the default is `ENGINE_DEFAULT` in `assets/voice/buyer-live.js`). If GPT-Live cannot start, the dial goes on with Realtime by itself |
| `?duplex=1` | GPT-Live only: always send the microphone, even when this call has speaker echo (by default, with echo, it is sent while the buyer talks only for a clear interruption) |
| `?barge=0` | Realtime only: the student cannot interrupt the buyer (the microphone stays shut while the buyer speaks) |
| `?endms=1000` | Realtime only: the silence that ends the student's turn (default 0.8 s, growing to 1.7 s for a student who pauses mid-thought) |

Put them before the hash: `http://localhost:3010/app/trial/?ptt=1#crm`.

## Not verified yet

- Both engines have run against the real OpenAI API with a simulated student (`CALIDAD-VOZ.md`, `CALIDAD-VOZ-v2.md`), not yet with a human voice and a real microphone. Choose the voices by ear before the demo (Realtime: `cedar`, `marin`, `ash`; GPT-Live: `cinder`, `marin`, `meridian`, set with `OPENAI_LIVE_VOICE_JONAS|AYLIN|TOM`).
- GPT-Live: whether `session.instructions.append` makes the buyer speak when the line is silent is not in the docs (measured in `CALIDAD-VOZ-v2.md`); if it does not, the page hangs up after the silence by itself.
- How well each model follows its reveal ladder and its "says yes when" rules: only real calls will tell. The instructions are in `api/_voice/buyers.js`.
- The cut-in after 40 seconds commits the student's audio while voice detection is on; the docs do not say how that combines with semantic detection.
