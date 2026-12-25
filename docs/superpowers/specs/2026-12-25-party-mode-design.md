# Party mode: design

Date: 2026-12-25. Status: draft, waiting for the three answers under "Waiting for Babak".

## Goal

Barrage in real time for a room full of people. One big screen shows the battle. Everyone joins with a phone's
browser, picks a team and controls one soldier. Nobody waits for a turn. The mode should produce shouting.

Success: 2 to 8 people scan a QR code and are fighting within a minute, everyone can always find their own
soldier on the screen, and a match ends with a story worth retelling.

## Decided by Babak (2026-12-25)

- Players join in teams, by mobile phone, and the controls are on the phone.
- Real time, no turns.
- The only wait: a player's last shot must end before he can adjust his aim, change weapon or shoot again.
- It needs drama.

## Waiting for Babak

These rules decide what a player can reach, so they are his. The plan is written for the proposed answer; the
slice that depends on each one does not start before he has answered.

1. **Death.** Proposed: a dead soldier parachutes back in after 3 s for as long as his team has shared lives
   left. When they run out, death is final. Nobody sits out for long, and the end is still brutal. (Slice 3)
2. **Airstrike and dynamite.** Proposed: they come only from crates that parachute in, one use each; the other
   four weapons are unlimited. In real time an airstrike is over in 1.1 s, so unlimited airstrikes would beat
   everything else. (Slice 5)
3. **Levels.** Proposed: every round is on a random level out of all 15, whatever the campaign has unlocked.
   (Slice 13)

## Rules

- Two teams, Blue and Red, 1 to 4 players each. One phone is one soldier with 100 HP.
- All soldiers act at once. Walking and jumping are always free, also while a shot is in the air: Babak's rule
  names aim, weapon and shooting, and running from what you have just started is half the fun (my reading).
- **The lock.** From firing until the shot has ended, that player's aim, weapon and trigger are locked. A shot
  has ended when nothing it put into the world is left: a cluster bomb's bomblets, all five airstrike missiles
  and a dynamite's fuse all count. Dying does not end the shot.
- **Shortest lock: 1 s.** A shotgun blast ends at once, so without this it could fire as fast as a thumb taps.
- Friendly fire and self-damage stay on, as in the turn game. Weapon numbers stay the same.
- Lives: each team starts with 3 × the size of the larger team, so 1 against 3 is fair. The drop at the start
  of the round costs one life per soldier.
- Under a parachute a soldier can steer, cannot be hurt and cannot shoot.
- Wind changes every 20 s, announced 2 s ahead.
- **The tide.** At 2:00 the liquid (water or lava) starts to rise by 10 px/s and does not stop. It ends every
  round.
- A round is won when the other team has no soldier and no lives left. Both gone in the same tick is a draw.
- A match is best of three rounds, each on a different level. A drawn round is played again on a new level.

### Why rounds are about three minutes

The ground does not survive longer. Simulated with 8 players each firing one r 40 shell every 4 s, averaged
over the 15 levels, the share of dry ground left was about 97% after 1 minute, 75% after 2, 41% after 3 and
18% after 4. The tide starts while there is still something to stand on.

How long a shot locks its player, measured in the current core:

| Shot | Green Meadow | Moon |
|---|---|---|
| Bazooka, 45°, half power | 0.9 s | 3.0 s |
| Bazooka, nearly straight up, full power | 3.0 s | 11.3 s |
| Grenade | 3.0 s | 3.0 s |
| Cluster bomb | 4.1 s | 3.0 s |
| Dynamite | 4.0 s | 4.0 s |
| Airstrike | 1.1 s | 1.6 s |
| Shotgun | 0 s, so 1 s | 0 s, so 1 s |

So the rule balances itself: the patient shot costs time, the quick one needs courage.

## Drama

One number drives most of it: **tension**, 0 to 1, a pure function of lives left, soldiers standing and the
tide. Everything below uses it or a core event, so all of it can be tested without a screen.

| Moment | On the big screen | On the phones |
|---|---|---|
| Round start | 3-2-1, then both teams fall from the sky together | A buzz on landing, and your colour fills the phone |
| A kill | "SARA BLEW UP ALI", in the killer's colour | Killer: short double buzz. Victim: one long buzz, red screen |
| A special kill | FIRST BLOOD, DOUBLE KILL, REVENGE, OWN GOAL, SWIMMING LESSON (knocked into the liquid) | as a kill |
| A crate drops | Whistle, a light beam and a name tag on the crate | Everybody buzzes |
| Last soldier, no lives | LAST STAND: edges darken, drums double | That phone beats like a heart until the end |
| 2:00 | THE TIDE IS RISING, siren, sky darkens | Everybody buzzes |
| The deciding kill | Slow motion, and the camera closes in on it | Silence, then all phones at once |
| Match end | Podium and three awards: most kills, longest shot, own worst enemy | Your own numbers |

The drum pulse is synthesized like the other sounds and gets denser as tension rises. While the round runs, the
camera shows the whole battlefield, because eight people need to see eight soldiers.

## Phone

Two thumbs, landscape; in portrait the same parts stack. The phone never shows the battlefield.

- **Left thumb:** walk left, walk right, jump.
- **Right thumb:** a slingshot. Drag anywhere in the area: the opposite of the pull is the aim, its length is
  the power, letting go fires. Back to the middle and let go cancels. Aim and power show live on the big
  screen, so everyone sees what is coming.
- **Per weapon:** shotgun and dynamite ignore power (dynamite fires on a tap). For the airstrike the area turns
  into a strip as wide as the world: slide to place the marker, let go to strike.
- **Top strip:** name, HP, team lives, and the weapons with their stock.
- **Locked:** the area shows SHELL IN THE AIR and takes no aim. A thumb already down starts aiming when the
  lock ends.
- **Dead:** the seconds until you drop in, or OUT.

The slingshot replaces the turn game's hold-to-charge because it sends a finished angle and power: Wi-Fi delay
cannot change how hard you shoot.

The first phone to join is game master and also has Start, Pause and Play again. When it leaves, the next one
in join order takes over.

## Architecture

```
 phone (pad.html)  ──input──▶  server/ (Node: files + relay)  ──▶  big screen (party.html)
        ◀── you, buzz ───────                                 ◀──   runs the whole game
```

- **The big screen runs the game**, as in Team Pong (`party-games`), which works at home. The server only
  passes messages on.
- **The server lives in this repo**, in `server/`, adapted from Team Pong's. It has its own `package.json` with
  `ws` and `qrcode`; the game itself keeps zero dependencies and no build step. It serves an allow-list
  (`*.html`, `src/`, `favicon.svg`, `llms.txt`), never the rest of the repo.
- **One server is one party**, so there are no room codes: the QR code is the address. A second big screen is
  refused.
- **Turns stay.** Campaign, versus and the title battle keep `stepWorld`. Party mode gets its own
  `stepLive`, on the same terrain, physics, weapons and explosions.
- `barrage.cocode.dk` is static, so there `party.html` says how to start a server.

### Core contract (additions)

```js
proj.by = unitId                    // whose shot it is; bomblets inherit it
unit.lastHitBy = unitId | null      // who gets the credit, also for a fall or a drowning
unit.chute = bool                   // under a parachute
unit.hands = { weapon, stock, power, lockLeft }   // party mode only

world.live = { phase, time, lives: [n, n], waiting: [{ unit, left }], crates: [crate], stats }
stepLive(world, dt, inputs, rng)    // inputs: Map(unitId -> input), one tick
input = { dir, jump, weapon, aim: { a, p } | { x }, fire }
locked(world, unit) -> bool
tension(world) -> 0..1
```

`world.turn` does not exist in party mode. New events: `drop`, `crate`, `pickup`, `wind`, `tide`, `callout`;
`death` gains `by`.

### Messages

| From | To | Message |
|---|---|---|
| phone | screen | `join {name, team, token}`, `move {dir}`, `jump`, `weapon {id}`, `aim {a, p}` or `{x}` (at most 30/s), `fire {a, p}` or `{x}`, `start`, `pause`, `again` |
| screen | one phone | `you {hp, weapon, stock, locked, state, wait, lives, master}` on change, `buzz {pattern}` |
| server | screen | `joined`, `left` |

The server stamps the sender's id on every message and drops anything over 1 KB. The screen checks every field:
finite numbers, clamped, known weapons. A phone that drops out stops walking at once and gets the same soldier
back through its token.

## Limits

- The big screen needs a current Chromium: a laptop over HDMI, or the TV Pi. The Samsung TV's own browser
  (Chromium 76) is too old for the game's code.
- Phones: Android Chrome. Plain HTTP on the home network rules out the screen wake lock, so a phone may go dark
  while its player is dead; it rejoins by itself when it wakes.
- 60 fps on the Pi 4 with eight players firing is not proven. Slice 11 measures it, and slice 14 tunes it.

## Out of scope

Playing over the internet, computer soldiers, more than two teams or eight players, room codes, saved scores,
spectator phones, kill replays, phones without a big screen.
