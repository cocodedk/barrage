# Party mode: implementation plan

**Spec:** `docs/superpowers/specs/2026-12-25-party-mode-design.md`; read it first, its contract is binding.

**How to work:** one slice is one issue, one branch and one pull request. Write the listed tests first and see
them fail. The turn game must behave the same after every slice: the 176 tests that pass today keep passing
unchanged, except where a slice names a file. House rules in `CLAUDE.md` hold (files under 200 lines, pure
`src/core` and `src/fx`, randomness and time passed in).

## Order

```
 core      1 credit ─ 2 real-time step ─ 3 lives ─ then 4 tide and wind, 5 crates, 6 callouts, in any order
 network   7 file server ─ 8 relay;  9 phone controls;  then 10 phone joins
 screen    11 many soldiers drawn ─ 12 big screen ─ 13 drama ─ 14 match ─ 15 TV and tuning
```

The core, network and drawing lanes share no files and run side by side. **First playable: slice 12**, which needs
1, 2, 3 and 7 to 11. Play it with real people there, before building the drama on top.

## Slices

### 1. Every shot knows who fired it

- **Change:** `weapons.js` and `projectiles.js` put `by` on projectiles, bomblets included. `explode.js` passes
  it to `hurt` and to the push, which set `unit.lastHitBy`. `deathEvent` carries `by`. A death blast counts for
  whoever killed the soldier that exploded.
- **Tests:** all six weapons credit the shooter; so do bomblets, a fall and a drowning after a push; a chain
  of deaths credits the first shooter.

### 2. Everyone acts at once

- **Change:** new `src/core/live/hands.js` (weapon, aim, fire, lock) and `src/core/live/live.js`
  (`createLive`, `stepLive`, `locked`). They call `stepUnit`, `fireWeapon`, `stepProjectiles` and
  `resolveDeaths` as they are; `turns.js` is not touched.
- **Tests:** two soldiers move and fire in the same tick; aim, weapon and fire are ignored while locked, walking
  and jumping are not; the lock lasts through bomblets, missiles and fuse, and at least 1 s for the shotgun; a
  shell that leaves the world unlocks; bad input (NaN, unknown weapon) changes nothing.

### 3. Lives and parachutes

- **Change:** new `src/core/live/lives.js` (shared lives, 3 s wait, winner) and `drop.js` (falling, steering,
  landing). `hurt` ignores a soldier under a parachute. `deathEvent.decisive` is false while his team has lives.
- **Tests:** a landing costs no HP; drops pick dry ground while there is any; the last life ends the round; both
  teams gone in one tick is a draw; uneven teams get equal lives; a late joiner enters by the next drop.

### 4. The tide and the wind

> The tide was removed again on 2026-12-25 (issue #41): the liquid never rises. The wind lives in `src/core/live/wind.js`.

- **Change:** new `src/core/live/tide.js`: raises `world.liquidY` from 2:00 and rolls the wind every 20 s.
  `react.js` reads `world.liquidY` instead of the level's.
- **Tests:** a round where nobody shoots ends by itself; a soldier standing on the ground drowns when the
  surface reaches him; wind is announced 2 s before it changes; a seed gives the same winds.

### 5. Crates

- **Change:** new `src/core/live/crates.js`: every 20 s one crate falls on dry ground with an airstrike, a
  dynamite or 50 HP. Touching it takes it.
- **Tests:** stock goes up on pickup and down on fire, and an empty weapon cannot be picked; two soldiers
  touching in one tick give it to one; a crate in the liquid is lost; HP stays at 100 or below.

### 6. Callouts and tension

- **Change:** new `src/core/live/callouts.js` (reads `death` events, emits `callout`) and `tension.js`.
- **Tests:** one per callout, plus: an own goal is never a kill, revenge counts once, and tension never leaves
  0..1 and never falls during the tide.

### 7. The file server

- **Change:** `server/index.js` (allow-listed files and the QR code), `server/lan.js` and `server/package.json`,
  adapted from `party-games/server/`. CI installs `server/` and runs its tests. `CLAUDE.md`: the game stays free
  of dependencies; only `server/` has them, and only the party pages use the network, to their own server.
- **Tests:** the pages and `src/` are served; `/.git/config`, `/server/index.js` and `../` give 404; the QR code
  holds the home-network address.

### 8. The relay

- **Change:** `server/relay.js`: one screen, up to 8 phones, a token per phone, and the game master.
- **Tests** (over real sockets): a phone's message reaches the screen with its id; a phone cannot send as
  another or as the screen; the same token gets the same soldier; the ninth phone and the second screen are
  refused; an oversized or broken message is dropped; the next phone becomes game master when the first leaves.

### 9. The phone's controls

- **Change:** `pad.html` and `src/ui/pad/`: walk, jump, slingshot, weapon row, health, and the lock and dead
  states, built to the "Phone" section of the spec. It runs without a server, so it can be tried alone. The
  slingshot is a pure module: touch points in, `{a, p}` out.
- **Tests:** pull direction and length, dead zone cancels, full pull clamps at 1, walk and slingshot work with
  two pointers at once, a cancelled touch never fires.
- **Proof:** on the Galaxy A52s: no scrolling or zooming, vibration works. Then Babak tries it on his own phone and
  approves how it looks and feels, before slice 12 uses it.

### 10. The phone joins

- **Change:** the join screen, sending and receiving messages, game master buttons, rejoin. WebMCP tools
  `describe`, `join`, `move`, `choose_weapon`, `fire` and `run_game` use the same code as the buttons.
- **Tests:** tapping a team joins; at most 30 aim messages a second; a dropped phone comes back with its token.
- **Proof:** on the Galaxy A52s it rejoins after the screen locks.

### 11. Drawing many soldiers

- **Change:** `units-view.js` draws an aim line for a list of soldiers instead of the one active soldier;
  `view.js` takes the HUD as an option; `liquid.js` draws at `world.liquidY`. Party soldiers get their own shade
  of the team colour, a large name tag, a parachute, and a ring for 2 s when they drop in.
- **Tests:** the list holds only the active soldier in a turn game, and every living, unlocked soldier in party
  mode; eight players get eight different shades.

### 12. The big screen: first playable

- **Change:** `party.html` and `src/ui/party/`: lobby with QR code and team lists, `match.js` (inputs in,
  `stepLive`, `you` messages out), HUD with lives and clock. WebMCP tools `describe` and `get_state`.
- **Tests:** untrusted messages are clamped; a phone that leaves stops walking; `you` is sent only on change.
- **Proof:** an end-to-end run with one screen and two phones, driven only through the WebMCP tools: join, start,
  fire, see the lock, see damage. Then 8 scripted phones firing on the Pi 4, with the frame rate written down.
- **Then stop and play it** with real people. Adjust the numbers in the spec before going on.

### 13. Drama on the screen and in the hand

- **Change:** `src/fx/announcer.js` (one callout at a time, the biggest first), drums and siren in the audio
  files, dark edges driven by `tension`, slow motion with zoom on the deciding kill, buzz patterns, heartbeat.
- **Tests:** five callouts at once show the biggest first and drop stale ones; slow motion happens once a round;
  every buzz goes only to the phones it is meant for.

### 14. The match

- **Change:** best of three on different levels, countdown, pause, podium, three awards, play again.
- **Tests:** two wins end the match; a draw is replayed; no level repeats within a match; awards follow the
  stats, ties included; pause freezes lock, tide and waits.

### 15. On the TV, and tuned

- **Change:** `pi/play.sh`, adapted from `party-games`, puts the party on the TV Pi and puts the kiosk back
  after. Performance fixes only where slice 12's numbers call for them. `README.md`, `llms.txt` and the level
  and player counts in the page metadata are brought up to date.
- **Proof:** a full match on the TV with real phones at a steady 60 fps, or the measured number and its cause.

## Watch for in review

1. A lock that never ends: every way a projectile disappears must release its shooter.
2. A round that never ends: no dry ground, everybody waiting, nobody connected.
3. Slow motion or the end of a round caused by a death that was not decisive.
4. A phone that acts for another player, or a message that puts NaN into the physics.
5. Any change in the turn game.
