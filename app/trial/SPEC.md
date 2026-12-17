# MAYBE sales trial: realism spec

The demo is one hour of a real first day as an SDR (sales development rep) at Plotline, a made-up SaaS company. Every screen has to pass one test: **would this exist in a real company on someone's first day?** If not, it goes, or it moves to the employer side.

Decided by Luc on 2026-12-16: make it a realistic world, take ideas from the pitch deck and from Hyperbound, and design it the way a hiring manager would want it. That means hiding what candidates shouldn't see and adding animation and friction on purpose.

## The two audiences

| | Candidate (student) sees | Employer (hiring manager) sees |
|---|---|---|
| During the hour | A normal work environment: onboarding from their manager, a CRM, a dialer, Slack-style chat, an inbox, a calendar. Real pressure: a clock, a manager who listens in, interruptions. | Nothing live. Optionally "watching now" in the cohort view. |
| After the hour | Coaching for growth: what went well, what to improve, their own recordings and transcripts, their skill shapes with provenance. They own this evidence. | Everything: scores against the cohort, the would-hire note, ranking, coachability before and after feedback, and the **hidden activity timeline** (below). |

## Never show the candidate during the hour

- The rubric in detail (the 12 skills with descriptions), or any "counts toward X" label. Say once, in plain words, that the hour is recorded and reviewed and that feedback comes afterwards. EU AI Act and brand honesty: they must know they are assessed and that the people are AI, but not the answer key.
- A prospect's mood, hidden pain, stage labels written for the grader, or "voice samples". The candidate only knows what a real CRM would know: firmographics, activity history, notes left by the previous rep, website visits.
- Chapter cards on the welcome video that let you jump around ("subchapters"). It's a short message from your manager, played once, with pause and captions only.
- Controls that don't exist in real life: **restart call**, skip ahead, "demo: skip to results", replaying the manager's 1:1, choosing the answer from a list in a live conversation.
- Notes that fill themselves. The candidate writes their own call notes (in the demo, show them being typed as if by the candidate). The AI's notes are a hidden reference the employer compares against.
- Scores, progress toward "goals" that reveal grading, or "you did well" mid-hour.
- The presenter bar (top black strip) is for Luc's pitch only. Label it "Presenter controls · candidates don't see this", and keep it collapsible.

## Hidden on purpose (the employer's view)

The candidate's actions are logged silently with `track(type, data)` from `js/core.js` (read with `TRIAL_LOG.read()`). The log stores: seconds since start, route, type and data. Track at least:

- Time spent on the product sheet and the welcome video; seeking or skipping video chapters.
- The quiz answer and how long it took.
- CRM pages opened before the call: did they read Sam's note or see the pricing visit?
- Time to dial after the hour starts; how many times they paused or muted.
- When the curveball (Tom's email) came, and how fast and how they handled it.
- Messages to Katrin: asking for help counts as coachability and ownership, not weakness.
- Leaving the tab, and copy and paste (possible outside help).
- Notes completeness compared with the transcript, and whether a next step was booked and logged.

The employer candidate page turns this into an **activity timeline**: a replay of the hour with markers, like a video scrubber. It also gets a **market review** panel taken from the deck (slide 05c "Agent world": spawn, talk, think, verdict). That panel is a synthetic market of AI buyers judging the call, labelled "Synthetic estimate · AI review", with the deal outcome kept separate.

## Take from the pitch deck (src/Slide05b, 05c, 05e, 05f)

- The live call: Mara-style orb and speech bubbles, "Potential buyer · AI".
- After the call: a market reviews it (agent world), with what worked and what didn't, qualifications found, and "Where the market stands: convinced / needs more proof / not convinced".
- Employer: "A screener reads the CV. You see the work." Compare who did the task, then open the evidence. Every score says where it came from. A person decides; AI lays out the evidence.
- Student: "Try it. Keep the proof. Get seen." Safe to fail.

## Take from Hyperbound (Luc's screenshots, round 2)

- Results page: rep and buyer chips, audio player with waveform, transcript with timestamps, tabs Feedback / Analytics / Leaderboard / Objections.
- Scorecard by call stage (opener, discovery, social proof, takeaway, closing) with points.
- Analytics tiles: talk/listen ratio, filler words, talk speed, longest monologue, each with a "good" range.
- "What went well / What to improve", each line linked to a moment in the call.
- Objections table: objection, response, handled or not, timestamp.

## Design rules (unchanged)

- MAYBE Product design system: shadcn/ui, zinc neutrals, black primary buttons, one violet (#7C3AED) only for progress, selection, waveform and the student's own work. No violet buttons, washes or gradients. Geist and Geist Mono (every number in mono). Tokens are in `trial.css`.
- People are Open Peeps from `img/peeps/<id>.svg`, made by `tools/compose-trial-peeps.py`. Add a character there.
- Every score shows its provenance (Rule-based teal, Synthetic estimate amber, AI review violet). The deal outcome stays separate from the score.
- No invented numbers presented as real. Plotline, its people and the cohort are sample data and say so. AI people say they are AI when asked.
- It must resize: check 1440, 1024, 768 and 375 wide, light and dark.
- Motion with purpose: things arrive (a message slides in, the CRM logs the call, the toast pings). No decoration for its own sake. Respect reduced motion.

## Code layout

```
index.html          shell + script order
trial.css           tokens + shared components (core; change only with care)
js/core.js          helpers, icons, avatars, hex radar, theme, presenter bar, SCREENS, track()
js/router.js        hash router, global events
js/<area>.js        one screen each: onboarding, crm, call, debrief, results, employer
data/<area>.js      sample data, merged into window.TRIAL
```

A screen registers `SCREENS.<route> = { render(arg), enter?(arg), click?(el, dataset), submit?(event) }`. Put new CSS for an area in `css/<area>.css` (already linked). Need a new icon? Add it from your own file: `IC.name = '<path d>'`. Don't edit `trial.css`, `js/core.js`, `js/router.js` or `index.html` without saying so in your report: other sessions share them.

## Improvement loop (each area session)

Repeat at least 4 rounds:

1. Open the area at http://localhost:8765/app/trial/ (run `python3 -m http.server 8765` from the repo root if nothing answers). Screenshot it at 1440 and 375 wide, light and dark, and play every interaction.
2. Critique it against this spec. Ask a fresh subagent to grade it from screenshots and the code, from two angles: (a) a candidate on day one ("does anything feel fake?"), (b) a hiring manager ("what would I want logged, hidden or shown?"). Have it score realism, brand and resizing out of 10.
3. Fix the top issues. Check the console for errors.
4. Write one line per round in `app/trial/LOOP.md` under your area's heading: the round, the scores, what changed.

Stop when two rounds in a row score 9 or more, or after 6 rounds.
