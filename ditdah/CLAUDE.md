# Ditdah — notes for whoever works on this next

A Morse code trainer built around a live binary tree. One HTML file, no build
step, no dependencies, no server. If you are an agent picking this up cold,
read this file first — several of the rules below were learned by breaking
them.

## Hard constraints

- **Everything lives in `index.html`.** CSS, markup and JS in one file, in that
  order. This is deliberate: the owner wants to open one file and understand
  the whole toy. Do not split it, do not add a bundler, do not add npm deps.
- **It must run from `file://`.** No fetch, no modules, no server assumptions.
  `localStorage` is wrapped in try/catch because it throws in some contexts.
- **The only network request is Google Fonts.** Everything else is inline. If
  you add a library, inline it or drop the idea.
- **Deploys to Vercel as a static site**, root directory `ditdah`. No config
  file needed.

## Layout of index.html

The script is split into numbered sections; search for `=====` to jump.

| Section | What lives there |
|---|---|
| 1. I18N | `LANGS`, the `I18N` dictionary, `t()` |
| 2. Code table + state | `CODE`, `FROM`, `ALT`, `LEVELS`, `S`, save/load |
| 3. Applying a language | `applyLang()`, `mtagHTML()` |
| 4. Audio | Web Audio: live keying tone, `playCode`, `playText` |
| 5. The tree | radial layout, `buildTree`, `lightPath`, `setGhost` |
| 6. Readout | `paint()` — the glyph, the dot/dash strip, the tape |
| 7. Key engine | press/release timing, `commitChar`, the rAF `loop` |
| 8. Fist analysis | `analyze()`, `renderRhythm()` |
| 9. Input wiring | pointer, keyboard, the plate and paddles |
| 10. Chrome | tabs, theme, language, settings popover, modals |
| 11. Questions | `pending` / `judgeFn` / `submit` — shared by 12 and 13 |
| 12. Academy | levels, study, lessons |
| 13. Drills | ear rush, send rush |
| 14. Send | encode/decode, playback, the secret link |
| 15. Coach | the first-run walkthrough |
| 16. Boot | wiring it all up, plus `window.ditdah` |

## The rules that matter

**Morse timing.** A dit is one unit, a dah is three, the gap inside a character
is one, between characters three, between words seven. `unit()` is the
character speed (`1200/wpm` ms). `gapUnit()` is the *spacing* speed
(Farnsworth). Element length is judged with `unit()`; the pauses that commit a
character or add a space use `gapUnit()`. That split is what lets a beginner
key at a real rhythm without being rushed between letters — do not collapse it
back into one speed.

**Fist analysis measures proportion, not speed.** dah:dit against 3.0, gaps
against 1.0, and the variance of like elements. Absolute tempo only carries
weight when a character has a single element (E, T) and there is nothing else
to compare. Keep it that way: scoring absolute speed would punish people for
using the speed slider.

**Tree geometry.** All coordinates are viewBox units on a 0–1000 square, centre
at (500,500). A node's angular sector is the root's 360° halved at every step —
a dit takes the first half, a dah the second (`angleOf`). Rings live at `RAD`.
The `viewBox` is *cropped* to the rings on show (`RINGS`), which is what makes
"A–Z" mode render large. If you add a ring, add its radius, its label offset,
its font size, and a crop.

**Colour tokens.** Light is defined on bare `:root`. Dark is defined **twice** —
inside `@media (prefers-color-scheme: dark)` guarded by
`:root:not([data-theme="light"])`, and again on `:root[data-theme="dark"]` —
so the toggle wins in both directions and viewers who never touch it still get
their system theme. Never declare a colour outside those three blocks; a colour
that only exists inside the media query renders one theme's text on the other
theme's background.

**i18n.** Every string the user can see comes from the dictionary. Markup uses
`data-i18n` (textContent), `-html` (innerHTML), `-ph` (placeholder), `-aria`
(aria-label), `-dataph` (the tape's `data-ph`). JS uses `t("key", {vars})`.
`applyLang()` re-renders the dynamic panels, so anything it does not touch must
be static markup with a `data-i18n` hook.

### Adding a language

1. Copy the whole `en` block in `I18N`, rename it (`fr:` …), translate values.
2. Add the code to `LANGS`. The header button cycles through that array.
3. Run `node test/smoke.mjs` — it fails if any language is missing a key or has
   one the others do not.

Nothing else needs touching. `boot()` picks the starting language from
`navigator.language`, falling back to English.

**Saved state** is one `localStorage` key, `ditdah.v1`, holding the fields
listed in `SAVED` plus `done`. Add a field to `SAVED` or it will not persist.
If you change the shape incompatibly, bump the key name.

## Testing

```sh
node test/smoke.mjs                     # drives ./index.html
node test/smoke.mjs http://localhost:3000
```

It launches real headless Chrome over the DevTools protocol, keys actual Morse
through `Input.dispatchKeyEvent`, and asserts on the results — decoding, both
languages, both themes, the ring toggle, the fist score, the drills, the
academy, the secret link and the coach. No npm install. Exits non-zero on
failure. **Add an assertion whenever you fix a bug here**; every check in that
file exists because something was once broken.

`window.ditdah` exposes `{t, I18N, LANGS, S, CODE, setLang, setTab, coachStart,
playText, buildTree}` purely for that harness. The page never reads it.

## Traps, all of them hit at least once

- A class that sets `display` **beats the `hidden` attribute**. `.pop` and
  `.pane` carry explicit `[hidden]{display:none}` guards. Copy that pattern for
  anything you toggle with `hidden`.
- Scope descendant selectors tightly. `.rhythm b` once matched a caption `<b>`
  and painted a 700px bar down the page; it is `.rhythm .track b` now.
- `stopAll()` clears the shared `timers` array. Anything that must survive the
  next playback (like `flashNode` clearing its own highlight) uses a plain
  `setTimeout`, not `later()`.
- `playText()` begins with `stopAll()`, which clears the lit path. Do not light
  a path and then call it — use `playCode()`, which traces as it sounds.
- The key rail is `position:fixed` and *will* cover content. The tree is sized
  `clamp(280px, calc(100vh - 316px), 800px)` so the tree, the tape and the key
  all fit without scrolling. Change the rail's height and you must change that
  316.
- Changing only the hash does not reload the page, so the secret-link handler
  is wired to both `boot()` and `hashchange`.
- Headless Chrome reports `prefers-color-scheme: dark`. Screenshots come out
  dark unless you stamp `data-theme="light"` yourself.

## If ads ever go in

Under the last card in `aside` on desktop, which lands below the key on mobile.
Never inside `.rail` — a mis-tap there ruins a transmission.
