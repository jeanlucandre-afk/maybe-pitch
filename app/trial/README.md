# MAYBE sales trial (demo app)

A clickable mock of one trial hour: a student's first day as a sales rep (SDR) at **Plotline**, a made-up SaaS company. Everything is scripted sample data: no backend, no API keys, no voice yet.

Open it: serve the repo root (`npx serve .` or `python3 -m http.server 8000`) and go to `/app/trial/`.

| Route | Screen |
|---|---|
| `#onboarding` | Katrin's welcome video, one-pager, consent, account handover, real mic check |
| `#crm` | The CRM workspace: inbox, chat, calendar, deals, calls, tasks, sequences, reports |
| `#call` | Live call with Jonas (AI buyer), Katrin listening, after-call logging |
| `#debrief` | 1:1 video call with Katrin (AI manager) |
| `#results` | What the student sees afterwards: coaching only |
| `#employer`, `#candidate-<id>` | What the hiring team sees: cohort ranking, hidden activity timeline, market review, invite to next round |

- **Rules:** `SPEC.md` (what candidates must never see, what employers get, brand rules).
- **Change log:** `LOOP.md`.
- **Code layout:** one file per screen in `js/`, `css/` and `data/`; shared helpers in `js/core.js`.

## For the voice work later

- Every candidate action is logged in the browser with `track(type, data)` in `js/core.js`. Read it with `TRIAL_LOG.read()`.
- The call is scripted in `data/call.js` (`T.script`), and `js/call.js` plays it.
- A real voice agent would replace that playback. Katrin's whisper replies and her 1:1 are also scripted (`js/debrief.js`).
