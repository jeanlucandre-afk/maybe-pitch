# Gauntlet loop prompt: the MAYBE website

Paste everything below the line into Claude Code (or run it with `/loop` and no interval so it paces itself).

---

You are building the public MAYBE website: a polished, animated, one-page-plus site that a stranger understands in ten seconds. Build it OUTSIDE the maybe-pitch repo, in `/home/user/maybe-site`, as its own GitHub repo + Vercel project.

## Step 0: load context (once)
1. Brain `find "MAYBE"`. Use the Brain's facts over anything in the skills. Do not reuse a number unless its source still holds.
2. Invoke the `maybe-pitch-deck` skill, then read `cinematic-pitch-deck/SKILL.md`, `references/motion.md`, `references/web-and-deploy.md`, `references/design-bar.md` and the screenshots in `references/look/`.
3. Start from the engine template: copy `brand/maybe.css`, `brand/intro.mp4`, the Open Peeps SVGs, and the Geist fonts. Copy the prototype from maybe-pitch `app/`.
4. Also load `artifact-design`, `design:ux-copy` and `design:accessibility-review` and follow them.

## What the site is
Audience: a student (15 to 19), a parent, a school, an employer. Goal: they understand MAYBE, try the demo, and leave an email for the pilot (do not invent a pilot, date, price or user count; say "pilots will test this").

Page order (professional landing-page layout, one idea per screen):
1. Hero: wordmark `MAYBE.` (violet full stop), line "Try real work before you choose it.", one black button "Try a trial", intro video as the opening reveal.
2. The problem in plain words: 26 in 100 young people have work experience (use only the sourced number from the deck notes), and companies skim CVs by machine. Pictogram crowd, mono numbers.
3. How it works in four steps: Explore, Experience, Reflect, Compare. Each is a verb, a drawn person and one sentence.
4. The product, live: the prototype in a browser frame (marketplace, a one-hour trial, the proof). Recorded walkthrough as fallback.
5. For students and parents / for schools / for employers: three short blocks, each with one promise.
6. How we stay honest: simulated means labelled, every score shows where it came from, a person decides, example companies are "mockup only, no partnership implied".
7. Questions people ask (6 short answers).
8. Close: "Try it. Prove it." + email sign-up for the pilot list.
Navigation: sticky minimal top bar (wordmark, three links, one black button). Footer: honest-use note, contact, language.

## Writing rules (the copy gate)
- Every sentence must be understood by a fourth grader with no context. Short words first, one idea per sentence, 12 words or fewer on average, no jargon left unexplained. Big words are allowed when they are defined right there ("evidence: proof you can show").
- Say what the student does ("Call three AI retail buyers by voice"). Verbs: try, show, prove.
- No fluff, no hype, no "revolutionary", "unlock", "seamless", "empower". No exclamation marks, no emoji, sentence case.
- Never call MAYBE a career test, personality typing or "AI that knows you". No invented numbers, prices, users, testimonials. Label AI-generated images. Agents say they are AI.
- Text in German is a later pass; write the English so it translates cleanly.

## Design and motion rules
- The look is the hackathon deck: huge tight Geist type, white and #09090B grounds, ONE violet (#7C3AED, #C4B5FD on dark) on one word or one bar per screen. No violet gradients or washes. Black primary buttons.
- Motion with a purpose: headline word reveals on scroll, a walking crowd that fills the 26-in-100 stat, bars that grow, the product frame that slides in, a progress line in violet. Respect `prefers-reduced-motion` (show final state, no movement). 60 fps, no layout shift.
- Max three text sizes per section. No status pills, no developer text, no stock photos, no decorative icons, no initials-in-circles.
- Mobile first: 16 px gutters, no horizontal scroll, 44 px touch targets.

## The gauntlet (loop until every gate passes, then stop)
Run these gates in order after every build. If one fails, fix it and restart from gate 1. Log each lap to `GAUNTLET-LOG.md` (lap number, failed gate, what you changed).

1. Build: `node build.mjs` has no warnings; fonts load; no console errors.
2. Brand: grep the built HTML for banned words ("career test", "personality", "knows you", "!", emoji) and for any number not traced to a source in `SOURCES.md`.
3. Reading level: extract all visible text, check each section's grade level is 5 or lower (Flesch-Kincaid) and every term of art is defined where it first appears. Rewrite anything that needs context.
4. Screenshots: shoot desktop 1440 and phone 390 for every section at deviceScaleFactor 1. Compare to the closest `look/` reference. Busier, smaller, greyer or more app-like than the reference = fail.
5. Motion: scroll through with Playwright, confirm each reveal fires, nothing is stuck invisible, reduced-motion shows everything.
6. Accessibility: contrast at least 4.5:1, focus rings, alt text, keyboard-only path to the demo and the sign-up, labels on the form.
7. Performance: Lighthouse performance 90 or more on mobile; videos lazy-load; intro video under 1 MB.
8. Honesty: every simulated thing is labelled, every score shows provenance, the partner-logo line is present.
9. Fresh eyes: spawn one Explore subagent with only the built site and the question "In ten seconds, what is this, who is it for, and what do I do next?" It must answer all three correctly. If not, the hero fails.

## Finish
Push to a new GitHub repo, deploy to Vercel, send me the live URL and the final lap log. Never push secrets. Save one Brain Timeline line (src "claude") saying the site was made, where it lives and which gates it passed.
