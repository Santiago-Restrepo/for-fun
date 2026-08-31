# for-fun

Small, self-contained web toys. Each one lives in its own folder and is meant
to be playable in a browser with no setup.

## Conventions

- **One project per folder**, with its own `README.md` and, where the project
  is big enough to need it, its own `CLAUDE.md`. Read that file before changing
  anything inside the folder — it carries the project's specific rules.
- **Static and dependency-free by default.** These deploy to Vercel as static
  sites (project root directory = the project folder). Prefer a single
  `index.html` over a framework; reach for a build step only if a toy genuinely
  cannot work without one, and say why in that project's CLAUDE.md.
- **Everything must run from `file://`** so a project can be opened and played
  without a server.

## Projects

| Folder | What it is |
|---|---|
| [`ditdah/`](ditdah/) | Morse code trainer built on a live binary tree. English + Spanish, light + dark. |
