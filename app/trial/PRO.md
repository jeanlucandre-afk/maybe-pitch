# Design 4 ("serious"): how every screen is built

Read this before you touch a screen. It replaces `ROOMS.md` (design 3) for the look and the navigation. The logic does not change.

## Why

Boris, 18 Dec, after trying it live:

- Design 3 "looks like a video game; it takes away seriousness and credibility". Large characters make it look "fun, childish, for kids".
- The navigation was "super confusing": a bar at the bottom plus a pop-up menu, and section names that were not Luc's.
- He expected a result after each call and did not understand why it only comes at the end.

The client is the company that hires. The screen must read as a business tool in one or two looks. References: Linear, Ashby, Gong, Stripe Dashboard.

## The look

- Ground: paper (`var(--bg)`). Surfaces: white cards with one hairline (`.p-card`). Text: ink. Violet (`var(--pri)`) only for what is selected or yours to press. Lime only as a small marker on one thing.
- No full-colour rooms. No `data-peep`, no `data-dots`, no mouths, blinks or nods. People are small round portraits: `av(id, 28…56)`. The only larger one is a video tile (up to 148 px, as in the call).
- Motion only where it informs: who is speaking (`canvas[data-wave]`), "Thinking", captions. Nothing decorative. Respect `prefers-reduced-motion`.
- Product density: tables, facts, quotes, times, and the source of every score (`PV.rule`, `PV.ai`, `PV.syn`).
- Type: 15 px body, 24 px page title (`.pro h1`), 16 px card title (`.pro h2`). No giant display type. No text under 12.5 px.
- Works at 1440×900, 1280×720 and 375×812 with no sideways scroll. Visible keyboard focus.

## The frame (do not draw your own)

`index.html` has a fixed top bar (`#top`, painted by `js/nav-pro.js`), the same on every screen:

`MAYBE | Candidate: Onboarding · CRM · Live call · 1:1 · Results | Company: Cohort · Candidate | Presenter`

There is no cover or "Overview" page (Boris, 18 Dec): the demo is the software. `/app/trial/` opens `#onboarding`, as in Luc's design. The product has to look serious by itself, not through a page that presents it.

- These names are Luc's. Use exactly these in titles and buttons: Onboarding, CRM, Live call, 1:1, Results, Cohort, Candidate. Not "Welcome", "Accounts", "Feedback", "Review", "Your desk".
- The bar shows what is done (green check), where you are (violet), what is pending, and Results locked "after your 3 calls".
- Height: `var(--top)` (56 px; 96 px in two rows under 1152 px wide). `#app` already starts below it.
- Presenter tools (load a sample hour, start over, the made-up-data note) live only in the Presenter button. Do not repeat them.
- Do not add a logo, a second navigation, a stepper of the hour, or a bar at the bottom.

## A screen

```js
`<div class="screen pro NAME">
   ${PRO.head('CRM', 'One line: what this is and what you can do here.', rightHtml)}
   …cards…
 </div>`
```

- `PRO.head(title, line, right)`: every screen starts with it. The title is the section name from the bar (it may add a subject: "Live call 1 of 3: Jonas Weber", "Candidate: Lena M."). The line says in plain words what the screen is and what you can do.
- Buttons go inside the screen, next to what they act on. Two ways:
  1. Write them yourself (`<button class="btn">`, `class="btn ghost"`, `class="p-tool"`, `class="p-tool red"`), and return `''` from `island()`.
  2. Put `<div data-acts></div>` where they belong; the shell paints what your `island(arg)` returns there (`ISL.act`, `ISL.btn`, `ISL.text` are drawn as normal buttons), repaints only on change, keeps the focus, and calls `painted()`. `ISL.home` and `ISL.hour(cur, action)` now return nothing and `action`.
  A screen with neither still gets a plain bar at the bottom: that is only a safety net, no screen should ship with it.
- One primary button (violet) per screen: the next step. `PRO.next()` gives `{ label, href }` for the next step of the hour; `PRO.hour()` gives `{ done, total, left, open, next, begun, met, unlocked, phase(pid) }`.
- When something is finished, say it plainly with `PRO.facts([['done', 'Call 1 of 3 done'], ['done', 'Logged in the CRM'], ['lock', 'Your review comes after the hour']], buttonsHtml)`. States: `done`, `now`, `todo`, `lock` (`PRO.mark(state)` draws the dot alone).

Shared pieces (styles in `css/pro.css` and `css/nav-pro.css`): `.p-card` (with `>header`), `.p-head`, `.p-facts` (a `dl` of label and value), `.p-status`, `.p-mut`, `.p-note`, `.p-link`, `.btn`, `.btn.ghost`, `.p-tool`, `.rm-tabs` (segmented tabs), `.rm-ai` (the "AI buyer" / "AI manager" tag), `.p-tiles` + `.p-tile` (video tiles), `PRO.bar(value)`, `PRO.lanes(turns, len, { focus, buyer })`, `canvas[data-wave="them|you"]` and `em[data-state="them|you"]` (drawn from your screen's `voice()`).

Finished examples to copy from: `js/call-pro.js` (Live call), `js/review-pro.js` (Results, also the locked state), `js/company-pro.js` (Cohort).

## Results come after the hour, and the screen says so

On purpose (SPEC): the candidate sees no score, no grade and no "you did well" during the hour. The only feedback mid-hour is Katrin's one piece of advice in the 1:1 after call 1. Never show a result of a call to the candidate before the three calls are done. Where a candidate could expect one (after a call, after the 1:1, in the CRM once a call is logged), say "Your review comes after the hour" and give the next step.

## What does not change

- No logic: `api/`, `assets/voice/`, the `call:ended` contract, `TRIAL_AUDIO`, `track()` and its events, `MAYBE_HOUR`, `TRIAL_CALLS`. Keep every id, class and `data-*` that another script or a test reads.
- The 441 tests stay green: `node --test` on every `api/**/*.test.js`.
- SPEC content rules: AI says it is AI; every score shows its source; meetings stay apart from the score; sample data is marked; no invented figures.
- No push. Small commits. No secrets (the repo is public).
