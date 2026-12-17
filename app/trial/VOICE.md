# Trial calls with live voice: developer handoff

In the trial hour the student calls three AI buyers from the CRM: **Jonas Weber** (Kranich Studio), **Aylin Demir** (Brightside Events) and **Tom Fischer** (Nordlicht Architects). With a key on the server they talk through the microphone over the OpenAI Realtime API. Without one, or without a microphone or network, the same screen plays the scripted call and says so in one grey line.

| What | Where |
|---|---|
| The buyers' instructions, voices and words (from Luc's brief, sections 05-07 and 09) | `api/_voice/buyers.js` |
| Short-lived Realtime key, per buyer: `POST /api/realtime-session?prospect=jonas\|aylin\|tom` (no parameter: Mara, for the deck) | `api/realtime-session.js` |
| Katrin's whispers: `POST /api/katrin-whisper` → `{ reply }`, one line of text | `api/katrin-whisper.js` |
| The voice engine in the browser (Mara's, without the slide) | `assets/voice/buyer-call.js` (loaded by `js/call.js`) |
| The call screen: `#call`, `#call-jonas`, `#call-aylin`, `#call-tom` | `js/call.js`, `css/call.css` |
| Fallback scripts for the three calls | `data/call.js` (`T.calls`) |
| Dialing from the CRM, the call on the deal, calendar, tasks | `js/crm.js` |
| Tests: fake Realtime, microphone, network and clock; no credits | `node --test api/_voice/buyers.test.js` |
| Local server with the endpoints | `node api/_voice/dev-server.js` → http://localhost:3010/app/trial/ |

Environment variables, by name: `OPENAI_API_KEY` (required, the same one Mara uses). Optional: `OPENAI_REALTIME_MODEL`, `OPENAI_TRANSCRIBE_MODEL`, `OPENAI_WHISPER_MODEL` (Katrin; defaults to `OPENAI_REVIEW_MODEL`, then `gpt-6.1-terra`), `OPENAI_WHISPER_EFFORT`. Locally they go in `.env.local` (ignored by git); on Vercel in Settings → Environment Variables.

## How a call goes

1. The CRM offers **Dial** for the next call in the queue only: Jonas, then Aylin once Jonas is logged, then Tom. The link is `#call-<id>`.
2. The phone rings. Meanwhile the page asks for the key and the microphone, and opens WebRTC. The ringing lasts at least about 4 seconds.
3. The buyer picks up and speaks first, with the opening line from the brief. The microphone opens when that line is over.
4. The student talks; both sides appear as bubbles while they are said. The buyer's microphone is closed while the buyer speaks (no echo loops), so the student cannot interrupt by voice. Holding **T** talks over them (push to talk).
5. The call ends when the buyer hangs up (`end_call`, or a line ending in goodbye), when the student presses **End**, or at the time limit.
6. After-call work: outcome, next step, date, time, who attends, deal stage. **Log call** writes it to the deal, the calendar and the tasks, and fires `call:ended`.

Mute, Hold and Whisper work in both modes. Hold mutes both directions; after 8 seconds or more the buyer is told and may comment.

| Buyer | Voice | Wrap-up asked at | Line closes at |
|---|---|---|---|
| Jonas | `cedar` | 5:30 | 6:30 |
| Aylin | `coral` | 4:30 | 5:30 |
| Tom | `verse` | 5:30 | 6:30 |

Silence: after about 11 seconds of nobody talking the buyer checks in ("Hello?"); after another 11 they say goodbye and hang up. A student talking for 40 seconds without a break is cut in on (Aylin then ends the call, as the brief says).

## When the script plays instead

Before the buyer picks up, any problem means the scripted call, with a grey line saying why (e.g. "Microphone blocked · playing the demo call"):

| Cause | Line |
|---|---|
| No key on the server (503 `not_configured`) | Live voice is not set up here |
| A static server with no `api/` (404) | Live voice needs the app server |
| Microphone blocked, missing or busy | Microphone blocked / No microphone found / Microphone in use by another app |
| No network, OpenAI refusing, no credits | No connection to the voice service / The voice service could not connect / is out of credits |
| Still not connected after about 27 seconds of ringing (e.g. the microphone prompt never answered) | Live voice did not start in time |
| `?voice=off` in the URL | (no line: the presenter asked for it) |

After the pick-up the call never switches to the script: a dropped line reconnects once by itself with the conversation so far, then shows **Try again**. Ending a call on a dropped line reports `endedBy: 'error'`. With no key the server is asked once per visit, so the console shows one `503` line and no more.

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

In scripted mode `turns` come from the script lines that were played (the scripted rep's lines count as `candidate`). Live turns leave out lines the buyer never said out loud and noise the buyer ignored. The last words are transcribed for up to 3 seconds after the end, so the event can come a moment after **Log call**.

Unchanged for the other screens: `T.call1` and `sessionStorage['maybe-trial-call1']` are still Jonas's logged call (the 1:1 reads them). Aylin's and Tom's are `T.callRecs.<id>` and `sessionStorage['maybe-trial-call-<id>']`. The existing `track()` events (`call.dial`, `call.connected`, `call.summary`, `call.disposition`, `crm.log`, `call.whisper`…) now carry `to` or `prospect`. New ones: `call.voice` (`mode`, `reason`), `call.voice_drop`, `call.whisper_reply` (`source: 'ai' | 'scripted'`).

## Katrin's whispers

The student types; Katrin answers in one line of text, never to the buyer. She is told only what the student's CRM shows and what was said in the call so far, so she cannot leak a buyer's hidden pain. No scores or verdicts. If the endpoint fails or there is no key, the scripted lines from `data/call.js` answer instead. After 8 whispers in one call she answers from the script ("Trust your notes. We'll talk after.").

## URL switches (for rehearsals)

| Switch | What it does |
|---|---|
| `?voice=off` | The scripted calls, no microphone |
| `?ptt=1` | Start in push to talk (hold T) |
| `?vad=server` | Volume-based turn detection instead of semantic |
| `?noise=near` / `far` / `off` | Noise reduction for a headset / a laptop mic / none |
| `?voicedebug` | Log every Realtime event in the console (Verbose level) |

Put them before the hash: `http://localhost:3010/app/trial/?ptt=1#crm`.

## Not verified yet

- **Nothing here has run against the real OpenAI API.** The settings are Mara's (checked against the docs on 2026-11-02); the voices `cedar`, `coral`, `verse` are from the Realtime docs. If OpenAI refuses a buyer's voice, the server retries once with `marin`.
- How well each model follows its reveal ladder and its "says yes when" rules: only real calls will tell. The instructions are in `api/_voice/buyers.js`.
- The cut-in after 40 seconds commits the student's audio while voice detection is on; the docs do not say how that combines with semantic detection.
