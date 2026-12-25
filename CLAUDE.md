# Artillery — working notes

A Worms-lite artillery game in the browser: two teams of three soldiers on destructible 2D terrain,
fifteen levels that each look different, a campaign against the computer and a two-player duel. The
design is `docs/superpowers/specs/2026-10-16-artillery-design.md` and the build plan is
`docs/superpowers/plans/2026-10-16-artillery.md`; the spec is the authority.

## Commands

| What | Command |
|---|---|
| All tests | `node --test` (once per clone first: `npm ci --prefix server`; the commit hook does it too) |
| Play locally | `python3 -m http.server 8000`, then open http://localhost:8000/ |
| Start the party server | `npm start --prefix server`, then open the printed address on the big screen (port 8090, or `PORT`) |
| Install git hooks (once per clone) | `./scripts/install-hooks.sh` |
| Re-render `og.png` | serve the repo, screenshot `og.html` at a 1200 x 630 viewport |

## Layout

| Path | Contents | DOM? |
|---|---|---|
| `src/core/` | Rules and simulation: rng, terrain mask and generator, levels data, physics, soldiers, weapons, turns, AI. Pure, stepped by `dt`, randomness passed in. | no |
| `src/fx/` | Effect state: particles, shockwaves, flashes, shake, floating text, camera. Pure. | no |
| `src/ui/` | Canvas drawing, screens, input, audio, storage. | yes |
| `server/` | The party server: allow-listed files, the join QR code and the phone relay. Its own `package.json`. Tests in `server/test/`. | no |
| `src/main.js` | Boot, game loop (fixed-step logic, rAF render), screen routing. | yes |
| `test/` | `node:test` suites, named `*.test.js`, mirroring `src/core` and `src/fx`. | no |
| `index.html` | One full-window canvas that loads `src/main.js`. SEO tags in `<head>`; plain-HTML page text (150-300 words, styled by `src/ui/css/about.css`) below the first screenful. | — |
| `pad.html`, `src/ui/pad/` | Party mode: the phone's controls. `createPad(root, send)` returns `{ update(you) }`; without a server the page runs its try-out. | yes |
| `party.html`, `src/ui/party/` | Party mode: the big screen, served by `server/`. `match.js` (no DOM) runs the round and tells the phones; `main.js` shows it. WebMCP tools `describe` and `get_state` (`tools.js`). | yes |
| `server/e2e/` | One screen and two phones in a real Chrome, driven through their WebMCP tools: `npm run e2e` in `server/`. Not part of `node --test`. | - |
| `CNAME`, `.nojekyll`, `robots.txt`, `sitemap.xml`, `favicon.svg`, `og.png`, `og.html`, `llms.txt` | GitHub Pages from the `main` root at https://barrage.cocode.dk. | — |
| `.githooks/`, `.github/` | Hooks (tests, Conventional Commits, owner-locked push) and CI (`node --test`, 200-line check). | — |

## House rules

- Plain HTML, CSS and JavaScript ES modules. The game has no npm dependencies, no bundler, no build
  step and no network at runtime; every URL is relative. Only `server/` has dependencies, and only
  the party pages use the network, to their own server.
- Every code file stays under 200 lines (JS, HTML, CSS). Split by responsibility when near it.
- `src/core/` and `src/fx/` never touch `window`, `document`, canvas, `Math.random` or `Date.now`.
  Randomness comes from a seeded `rng` passed in, time from `dt`.
- World is 1920 x 1080, y down. Logic steps at a fixed 1/60 s.
- `localStorage` access is wrapped in try/catch; the game works without it.
- Performance target is 60 fps on a Raspberry Pi 4: no per-frame `shadowBlur`; glow comes from
  cached radial sprites drawn with `'lighter'`; at most 600 particles.
- Every behaviour has a test. Pixels are not tested; the state that drives them is.
- Commits are Conventional Commits.
