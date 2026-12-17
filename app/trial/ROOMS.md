# Rooms: how to build a screen on the new base

The demo is one hour with people. Every moment is a **room**: one full screen, one large person, one thing to do. The look to
match is the mock-up (`direccion/maqueta/`, captures in `direccion/capturas/`) and the call, which is finished
(`js/call-room.js`, `css/call-room.css`): read it first, it uses everything below.

## What the base gives you

| Piece | Where | How |
|---|---|---|
| Room | `css/rooms.css` | `<div class="screen room lav">…</div>`. Tones: `paper` `lav` `violet` `deep` `lilac` `lime` `night`. It fills the window and does not scroll |
| Character | `js/peep.js` | `<i data-peep="katrin" data-key="welcome" data-cls="fig" data-role="them" data-smile=".9"></i>` |
| Voice dots | `js/peep.js` | `<i data-dots="violet" data-key="welcome" data-from=".5,.4" data-from-s=".5,.4"></i>` (`-s` = phone). Colours: `white` `violet` `deep` `ink` |
| Island | `js/rooms.js` | `SCREENS.x.island = arg => ISL.hour('crm', ISL.act('Call Jonas', 'href="#call-jonas"', { icon: 'phone' }))` |
| Room colour | `js/rooms.js` | `SCREENS.x.tone = 'lav'` (or a function). Same name as the room's class |
| Voice | `js/rooms.js` | `SCREENS.x.voice = () => ({ who: 'them', level })`, read every frame |
| Opening a room | `js/rooms.js` | Nothing to do: change `location.hash` and the next room opens from the button that was pressed |

**Characters survive repaints.** You write the placeholder in your HTML; the shell puts the living character in it, the same one
every time the `data-peep` + `data-key` pair repeats. Repaint as often as you like. `data-cls` is the class of the character's
box: change it between repaints and the change animates (`fig` → `fig aside`). Same `data-key` = same character; use your screen's
name. `data-role`: `them` (talks when `who` is `them`), `you`, `ear` (Katrin listening), or nothing (just lives).
`data-flip` makes them look left.

**Ready-made states for characters** (add to `data-cls`): `shade` in the dark, `tint` waiting (light rooms), `dusk` waiting (night room).
Overlapping people that can be pressed: put the character inside a `<button class="rm-press">`, so only the drawing catches the click.

**Voice.** `who`: `them` `you` `think` `listen` `away`. `level`: 0 to 1.
- A recorded voice: `const lvl = ROOM.listen(audioElement)`, then `voice: () => ({ who: audio.paused ? 'listen' : 'them', level: lvl() })`.
- No sound (captions, script): `level: ROOM.fake(performance.now() / 1000)`.

**Island.** `ISL.home` always goes first. `ISL.hour(route, action)` shows the people of the hour; `ISL.btn` a round button,
`ISL.here` the tool you are in, `ISL.act` the one lime action (`{ sec: true }` for a quieter second one). Attributes are yours, so your
existing `data-*` and ids work from the island: the router listens to the whole document. It repaints by itself when its HTML changes;
keep running clocks out of that HTML and fill them in `painted()`. On a phone only the current stop and the action fit; give a button
`{ cls: 'more' }` to drop it there.

**Text on the dots.** Add `data-quiet` to a block that sits directly on the dots; they keep clear of it.

**Shared pieces** (`css/rooms.css`): `rm-top` (line at the top), `rm-ai` (AI tag), `rm-sheet` (white sheet), `rm-tabs`, `rm-big` (giant type),
`rm-arrive` (a thing arrives), `rm-subs` with `rm-sub` / `you` / `prev` (subtitles: `<div class="rm-sub"><span>text</span></div>`), `rm-press`.

## Rules

1. **Looks only.** No change to `api/`, `assets/voice/`, data, `track()`, `MAYBE_HOUR`, `TRIAL_AUDIO`, `call:ended`, or what a click does.
   Keep every id and `data-*` your JS reads. `node --test …` (404 tests) stays green.
2. **Only your files.** These belong to chat E: `index.html`, `trial.css`, `js/core.js`, `js/router.js`, `js/rooms.js`, `js/peep.js`,
   `js/call-room.js`, `css/rooms.css`, `css/call-room.css`. Nobody edits `js/call.js` (the voice chat does). Need something there? Ask chat E.
3. **SPEC.md still rules the content:** the student never sees a score, a flag or a hint; every score says where it comes from; the outcome
   stays apart from the score; sample data says so; AI people say they are AI.
4. **MAYBE style.** Violet leads; lime marks one thing per room (the action, your own voice, the advice). Geist, very large and tight for
   the one thing to read. No rows of equal cards, no small label above a heading, no strings joined with " · " in new copy, no dark mode.
5. **Motion means something:** speech, the light going on, a thing Katrin names. Nothing slides in just because you scrolled.
   `prefers-reduced-motion` leaves everything still.
6. **Both sizes:** 1440×900 and 375×812, and check 1024. Nothing under the island, no sideways scroll, no console errors.

Run it: `$env:PORT=30xx; node api/_voice/dev-server.js` → `http://localhost:30xx/app/trial/`. Fill the hour from the map
("Load a sample hour") or `MAYBE_HOUR.simulate('good', { audio: true })`. `?voice=off` plays the calls from the script.
