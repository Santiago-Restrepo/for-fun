# Ditdah

A pocket Morse code trainer built around a live binary tree — the same idea as
those machined keychain lookup cards, except the tree lights up while you key.

One static HTML file. No build step, no dependencies, no server.
English and Spanish, light and dark.

## What's in it

- **Play** — hold the space bar (or the on-screen key). A short press is a dit,
  a long one a dah, and the tree ghost-previews the letter you'd land on while
  you're still holding it. Release, pause, and it commits. Paddle mode (← dit,
  → dah) emits perfectly timed elements instead.
- **Your fist** — after every character it compares your dah:dit ratio, your
  gaps and your evenness against textbook timing and scores them. The rhythm
  strip draws what you sent directly above what you should have sent.
- **Learn** — 18 levels, two characters each, in Koch order. Twelve questions
  per level, half by ear and half by sending; ten right unlocks the next.
- **Drill** — sixty-second Ear Rush and Send Rush with streak multipliers and
  saved high scores.
- **Send** — text ⇄ morse, plays it aloud, and hides a message inside a
  shareable link (`#tx=…`, base64 in the URL — nothing is stored server-side).
  Whoever opens that link gets a transmission to decode.
- A **first-run walkthrough** that teaches E, T and I by having you key them.

Progress, settings, theme and language live in `localStorage`.

## Run it

    open index.html          # or: python3 -m http.server

## Test it

    node test/smoke.mjs

Drives real headless Chrome over the DevTools protocol and keys actual Morse at
the page: 37 assertions covering decoding, timing, both languages, both themes,
the drills, the academy and the secret link. Needs `google-chrome-stable` and
node ≥ 22. No npm install.

## Deploy to Vercel

No build, no framework. From this folder:

    npx vercel            # preview
    npx vercel --prod     # production

Or point a Vercel project at the repo and set **Root Directory** to `ditdah`,
framework preset **Other**. The whole site is `index.html`.

## Notes

- Timing follows the standard: dah = 3 dits, intra-character gap = 1, letter
  gap = 3, word gap = 7. Element length is judged at the character speed while
  the *gaps* follow the slower Farnsworth speed, so beginners get thinking room
  without learning the wrong rhythm.
- The tree shows A–Z by default and grows to fill the space; the toggle adds
  the digits and punctuation on the fifth ring. Unassigned slots stay as faint
  dots, and the four non-English letters that live there (Ä, Ö, Ü, CH) are
  labelled.
- Audio is Web Audio, started on first interaction, so it satisfies autoplay
  policies without a splash screen.

See [CLAUDE.md](CLAUDE.md) if you're going to change it.
