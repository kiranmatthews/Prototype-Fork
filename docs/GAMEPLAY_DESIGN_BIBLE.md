# Gameplay Design Bible

Read the passages and review checks for the feature in the brief. **Read, cite or apply gap-design principles only when the user explicitly requests a new section or level from scratch.** Skip those principles during edits, fixes and reviews of existing layouts.

This bible tells the people and agents iterating on the levels what the design intends. It does not describe the levels as they stand, because they are still being designed. Keep notes on current levels, their crate totals, audit findings and records of completed work out of this file and its footnotes. Record completed work in the [iteration log](LEVEL_ITERATIONS.md).

| To work on | Start here |
|---|---|
| The design rules | [Part 0](#part-0--the-laws) |
| Crates, rewards and checkpoints | [Crate vocabulary](#part-ii--crate-vocabulary) · [Placement](#part-iv--placement-logic) · [Pacing and checkpoints](#part-vi--pacing-and-structure) |
| Explosives, grind rails and riding lines | [Explosives and switches](#part-v--explosives-switches-and-special-crates) · [Fast lines](#part-viii--fast-lines) · [Explosive rail puzzles](#xvi10-explosive-rail-puzzles) |
| Footing, hazards, enemies and camera | [Footing](#part-ix--platforms-and-footing) · [Hazards](#part-xii--obstacles-and-hazards) · [Enemies](#part-xiii--enemies) · [Camera and flow](#part-xiv--section-beats-camera-and-level-flow) |
| Component behaviour, dimensions and timings | [Part XV](#part-xv--movement-and-geometry-in-this-game) |
| Skate patterns, examples and review | [Skate and crates](#part-xvi--skate--crate-patterns) · [Skate and hazards](#part-xvii--skate--ground-hazard-and-enemy-patterns) · [Authoring recipes](#part-xix--authoring-recipes) · [Review checklist](#part-xx--review-checklist) |
| Gaps for a requested new build | [Part X](#part-x--gaps) |

## Part 0 — The laws

### Crates and the all-box layer

1. **Crates are a second game laid over the route.** Design a satisfying run to the exit and a distinct route for breaking every box. Give the all-box player reasons to explore, plan and return. → VI.4
2. **Cluster, don't sprinkle.** A player approaching a group should be able to see a choice about how to collect it, in what order or at what risk. → III.1
3. **Give each cluster one job.** Use it to teach, test, reward a risk, supply a tool, frame a route, mark a landing or invite a count mistake. Remove clusters that serve none of these purposes. → IV
4. **Introduce a new crate behaviour where failure is cheap.** Show the crate on its own before asking the player to combine it with other crates or hazards under pressure. → VI.2
5. **Order is the puzzle.** A support must last until its target is reached. An arrow or switch must be available when the player needs it. Play the tempting wrong order and check its consequence. → VII
6. **Give explosives a job.** TNT can clear, launch, bridge, trigger or time an action. Nitro can shape a lane, block a rail or frame a reward. Place the counter where the player can act on it. → V.1–V.2
7. **Price rewards by risk.** Let players take an optional risk for an extra life. → IV.8
8. **Place checkpoints around level sections and challenging stretches of platforming.** Choose a safe restart that lets the player retry the challenge or bank a hard section they have cleared. Short, easy stretches can share a checkpoint. Keep the spawn on stable ground. → VI.1
9. **On fast and forced lines a crate's lane is a steering command.** Thin out crates as speed rises and keep boost gates clear. Explosives on grind rails are a core design element. Give the rider a visible, playable solution at approach speed. They can jump and re-grind, switch rails mid-grind, or solve a puzzle that clears the line. → VIII.1, XVI.10
10. **Put hard recombinations on optional routes.** Bonus rooms, secrets and gem paths can carry the most demanding all-box puzzles. By default the all-box goal can be completed independently of a no-death run. → VI.4
11. **Place count traps where attention or momentum can carry the player past.** Examples include the back of a landing, the space behind the start, the return leg of a switch puzzle and a reward below a visible ledge. → IV.7

### Ground, hazards and enemies

12. **Escalate one variable at a time, then hold.** Change the footing, patrol axis or timing window so the player can feel which demand changed. Give the player time at that difficulty before increasing it again. → IX.3, XII.2, XIII.3
13. **Lethal timers need a visible warning.** Show the crusher rising, the phase pad's outline gathering (and the ghost due next filling in), the slot step starting into its wall, the crossbow drawing or the landing shadow moving while the player can still act. → XII.3
14. **Footing or a pursuer can keep the player moving.** Sinking ground, a crumbling platform or a chase can deny a stop. Give timed crossings a fast line and reserve a simultaneous stop-or-go decision for a deliberate peak. → XI.3
15. **Channel the route and spend width on purpose.** Narrow lanes can enforce a challenge. Wider ground suits an arena, a route choice or room to rest. → IX.5, XIV.5
16. **Place enemies for their position, and use them as tools.** A patrol can guard a take-off, threaten a landing, serve as a springboard or become a projectile. → XIII.1, XIII.5
17. **Convert decision time into distance using approach speed.** A two-second read takes 18 m at a 9 m/s run or 24 m at a 12 m/s cruise. Phase repeated hazards for the speed the section supports. → XI.4, XV.12, XVII.3
18. **Change camera mode at a one-way transition.** Show the axis the player needs to judge. → IX.6, XIV.3
19. **A movement change can alter how an existing layout plays.** After a movement change, playtest the obstacles that depend on it. → XV

### Gap design for new sections and levels

Read this group only when the user explicitly requests a new section or level from scratch.

20. **Couple, don't widen.** A landing enemy, a cycle, a footing timer, a pursuer or an explosive at take-off can give a short gap its challenge. → X.2–X.3, XV.9
21. **Rest after 3–5 coupled jumps.** Use a stable floor for a rest. Break a long climb into groups with a stable tier every 2–3 jumps. → XI.1
22. **Landing size and occupancy are difficulty dials.** Keep the take-off generous. Change the landing depth, motion or occupant to change the test. → IX.2, X.4

## Part I — Reference notes

The companion file contains the underlying maps, comparisons and measurement sources. Each note corresponds to the part number used here. [Evidence and footnotes](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md)

## Part II — Crate vocabulary

| Component | What it gives a level author |
|---|---|
| `wood` | Breakable supports, stepping stones and rewards. Put the target where the player can see why preserving or breaking its support matters. |
| `multihit` | A repeatable payout and a support with a finite number of uses. Pair it with a target at a height the remaining support can reach. |
| `bouncy`, `metalbounce` | A breakable or permanent launcher. Holding Jump at contact gives more height. Check the target against head reach and feet reach separately (XV.2). |
| `metal` | Permanent, uncounted footing. Landing on an arrowless metal lid stops the fall, including when holding Jump. This applies to placed crates, revealed metal outlines and both spent `!` switches. A stomp on a live switch gives its one-time activation rebound. |
| `life` | Reward an optional risk. Play mode determines how life pickups affect the counter. |
| `checkpoint` | A restart for the section the player is about to retry. Place on stable ground (VI.1). |
| `tnt`, `nitro` | Timed and contact explosives. They can remove crates, chain into other explosives or shape a rail puzzle (V, XV.7, XVI.10). |
| `bang`, `outline: true`, `grp` | A switch materialises the outlines in its group. Give the player a way to see or rediscover what changed. |
| `nitrobang` | Clears Nitro remotely. Place it where it can pay out the all-box route or where a specific puzzle needs the rail cleared. |

The crate grid, board-contact rules, blast reach and supported component fields are in XV and XIX.1. [Footnote II](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-ii)

## Part III — Cluster grammar

### III.1 Size and shape

Choose the shape for its job. A pair can mark a line, a stack can test order or height, a wall can conceal a reward, and a row can become footing or a grind. Reserve a single crate for a distinct job such as a landing marker, steering target or hidden pickup.

### III.2 Order inside a structure

Place the payout above the support the player will want to break. A striped crate under a floating lid makes every bounce spend some of the remaining height. Steel can hold part of the structure after the surrounding boxes fall. Check what a stomp, spin, blast and fast board hit each remove.

### III.3 Patterns by mode

On foot, the player can stop, inspect a stack and return. On a fast line, lay groups along the direction of travel and use the change of lane as the decision. For an optional collection route, make the detour and rejoin legible. [Footnote III](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-iii)

## Part IV — Placement logic

| Section | Placement decision |
|---|---|
| IV.1 Route | Build a clear main line. Put a payout where the player can see why a detour or a return trip is worth taking. |
| IV.2 Floors and ledges | A crate can mark where to land, reveal another floor, or supply temporary footing. Check that the player can recover after consuming it. |
| IV.3 Enemies | A box near a patrol can bait a spin, change the safe attack or give the player a way to hit a target with the defeated enemy. |
| IV.4 Timed hazards | Leave a timing corridor clear, or fit a pickup inside one readable safe window. Price the pickup in the time it costs to collect. |
| IV.5 Camera | Signpost a reward hidden by the foreground, a camera turn or an object the player just passed. Show a promise before asking for a return trip. |
| IV.6 Checkpoints and bonuses | Once a section needs a checkpoint, place it where the retry works. On a ride a group can lead into it. A bonus pad can share the safe floor when it serves the same section. |
| IV.7 Count traps | Use natural distractions, one-way exits and overshoots. Give an attentive player a clue before their last chance to collect. |
| IV.8 Rewards | Place lives on optional risks. |

[Placement examples and sources are in footnote IV.](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-iv)

## Part V — Explosives, switches and special crates

### V.1 TNT

Use TNT to clear a group, spring off a lid, provide temporary stepping stones, open a structure, activate a switch, start a timed escape or frame a precise pickup. Specify what the blast must reach and where the player can escape. Test the trigger used on the actual approach. A fast board hit and a stomp have different consequences.

A box a TNT or Nitro blast breaks counts toward the box total, but whatever was in it is lost: no fruit or life. A reward inside a blast is the player's only if they break it before the explosive goes off, so a blast never pays a prize.

### V.2 Nitro

Use Nitro to shape a lane, frame a reward or block a rail with a solvable obstacle. Show the approach and the safe continuation. The all-box route needs a way to clear counted Nitro. A reachable detonator can be part of the rail solution (XVI.10).

### V.3 Switches and outlines

Show an outline before the switch if the player should remember it. A remote switch needs a route back. Build a bridge in view when the player needs immediate confirmation. Check group membership, blast activation, and what a death restores.

### V.4 Reinforced structures

Use the actual crate types in Part II. A multi-hit support or steel and a switch can supply a durable structure. Test the available attacks before making one move the only solution.

### V.5 Finite tools and timed rewards

An arrow needs a reachable target. Check whether a floor jump, head-bonk, nearby crate or alternate attack bypasses its job. A multi-hit crate can support a target or pay out while the player manages the remaining bounces. Put timed rewards where the player has time to read them. [Footnote V](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-v)

## Part VI — Pacing and structure

### VI.1 Sections and checkpoints

Choose what a death asks the player to repeat. Place a checkpoint on stable ground at a meaningful section boundary, before a demanding stretch of platforming, or on its safe landing to bank the accomplishment. A crate-free challenge can earn one. Several easy stretches, a mode switch or a bonus entrance can share a restart.

Miss late in the challenge and play again from the checkpoint. Leave enough room to set up the next attempt. For an irreversible crate puzzle, check which tools respawn and what an already-banked tool means for the all-box route. [Checkpoint observations](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-vi)

### VI.2 Ordering crate behaviours

Introduce the crate vocabulary a section needs, then combine it into an order puzzle or a hazard. Tools and explosives should be familiar before an irreversible use. Save more involved switches and return trips for later in the route.

### VI.3 Lives

Put a life where collecting it asks for some extra risk. The player's mode controls what that pickup awards.

In Classic the counter shows reserve lives. **Zero lives is a playable final attempt.** Dying at 1 spends the last reserve and respawns the player at 0. They can still finish the level or earn another life. Game Over occurs only when a death would consume a reserve and the player already has 0. Bonus attempts are free. In Modern, a life pickup removes one recorded death, down to zero. See [Play modes](PLAY_MODES.md).

### VI.4 Clearing the level and breaking every box

Design both routes. Bonus rooms can hold dense vertical and return-trip puzzles. At a fork, signal the dead end before a one-way drop. Decide which boxes or remote switches affect the all-box goal, whether a vehicle destroys a way back, and what happens after a failed optional attempt. Keep the no-death and all-box goals independent by default.

## Part VII — Puzzle archetypes

| Family | Ways to build the decision |
|---|---|
| VII.A Support and order | **A1** Harvest the target before dismantling its support. **A2** Ride a collapsing stack. **A3** Clear the base under a dangerous top. **A4** Preserve a launcher until its last use. **A5** Cross footing consumed by each use. |
| VII.B Explosives | **B1** Peel a pile to expose a hazard. **B2** Move the hazard within a familiar silhouette. **B3** Light it and retreat. **B4** Time the fuse to a patrol. **B5** Bounce from TNT. **B6** Trigger a chain. **B7** Drop a block onto TNT. **B8** Frame a reward with Nitro. **B9** Let a moving hazard clear the obstacle where the engine supports it. |
| VII.C Switches | Build a way across (**C1**), pay off an earlier outline (**C2**), hide a discoverable switch (**C3**), reward delaying it (**C4**), or chain switches in order (**C5**). A timed or persistent promise needs matching component support. |
| VII.D Route-scale puzzles | Use a reverse sweep, remote Nitro credit, a return to a previously seen outline, a one-way fork or a vehicle that consumes the footing for another route. |
| VII.E Enemies and timing | A stomp can supply a springboard. An enemy, blast or hazard can open a pickup window. Ensure the tool survives or can be recovered until the required action is complete. |
| VII.F Goal structure | Give the clear, all-box and time-trial routes distinct decisions. Show the player when a one-way choice commits them to one of those routes. |

The component examples in XIX.1 show these patterns at playable dimensions. [Footnote VII](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-vii)

## Part VIII — Fast lines

### VIII.1 Riding lines and rail explosives

Crates on a riding line tell the player where to steer. Use a row to hold a lane, an alternating group to cue a slalom, and a single crate to mark a landing. Keep boost gates clear. Give the player more distance between decisions as approach speed rises.

**Explosives belong on grind rails.** Show the obstacle and its solution before the rider must commit. Leave time to jump it and re-grind, to transfer to a reachable parallel rail, or to clear the explosive through a puzzle action before riding through. Test the intended line at the speeds the section supports, including the landing or rejoin. [Rail puzzle recipes](#xvi10-explosive-rail-puzzles)

### VIII.2–VIII.5 Chases, rides, vehicles and rails

Give a chase hazards the player can clear while moving. On a forced ride, arrange pickups along the reachable carve. In water or on a vehicle, mark the correct launch approach before steering commits the player. On rails, a pickup can be above, beside or beneath the line. Test that the intended jump, transfer or hang actually reaches it. Choose any checkpoint by the retry it serves (VI.1). [Footnote VIII](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-viii)

## Part IX — Platforms and footing

| Section | Authoring decision |
|---|---|
| IX.1 Rest floors | Give a restart a stable floor with room to stand clear of hazards. An ordinary rest pad can divide a sequence without creating another checkpoint. |
| IX.2 Landings | On an explicitly requested new build, choose the landing size, movement and occupancy for the intended jump. See X.4 and XV.9. |
| IX.3 Timed footing | Change one property at a time when developing a sequence. Moving, sinking, crumbling, phase and slot platforms ask for different timing. Make the needed movement and the warning legible. A slot step asks for depth as well as timing: the sliver by the wall is the forgiving line. |
| IX.4 Surface behaviour | Let the material, shape and motion tell the player what a surface does. A slippery floor still follows the normal rules for grindable edges. |
| IX.5 Lanes and edges | Spend width on rest, an arena or a route choice. Bring boundaries close together when the player needs to commit to a line. Ordinary side edges that follow local travel grind in either direction. |
| IX.6 Camera | Show the axis that controls the move. A side view reads height and timing, and a chase view reads lateral lane changes. |
| IX.7 Footing as a tool | Moving decks, consumable rows, one-way drops and walls can open routes or enforce their order. Give a player who misses a required tool a viable retry. |

See XV.11 for component fields and timings. [Footnote IX](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-ix)

## Part X — Gaps

Study this chapter only when the user explicitly requests a new section or level from scratch.

- **X.1–X.2 Approach and width.** Measure edge to edge along travel, using the actual take-off and landing heights. Pick the intended input and entry speed first. XV.9 gives the working width bands.
- **X.3–X.4 Take-off and landing.** Use space to set up a committed move. A landing occupant, a cycle, moving footing or a small landing can give a short gap its difficulty. Show the demand before the player leaves the ground.
- **X.5 Height.** A landing above take-off shortens the available range. A descending route needs room to regain control. Play the crossing at the slowest intended entry.
- **X.6 Teaching patterns.** An optional variation is to put the move beside a safe route, then bring it onto the main line. The four-beat example is RG1 in Part XIX.
- **X.7 Consequence.** Decide whether a miss causes death, a lower route, a bonus exit or a delay. An intentionally dropped-through opening needs a readable destination. [Footnote X](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-x)

## Part XI — Jumps, sequences and rhythm

The jump-design passages here follow the same new-build scope as Part X.

- **XI.1–XI.2 Runs and rhythm.** In a new sequence, give a 3–5 jump run a stable rest about one beat long. Mix isolated moves, repeated beats, alternating lanes and sustained climbs according to what the player has to do.
- **XI.3 Forced movement.** Use footing or a pursuer to keep the player moving. Leave a fast line through timed sequences. A simultaneous demand to move and wait needs a deliberate solution.
- **XI.4 Cadence.** Multiply intended seconds between decisions by approach speed. One beat of 1.5–2 s is 13.5–18 m on foot at 9 m/s and 18–24 m at 12 m/s on the board. For riding decisions with a 2–3 s read, allow 24–36 m at cruise. XV.12 lists the corresponding charge distances.
- **XI.5–XI.7 Difficulty.** Put the hardest run where the retry in VI.1 makes sense. Vary the demand, hold it for a stretch, and give the player room to recover. [Footnote XI](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-xi)

## Part XII — Obstacles and hazards

- **XII.1–XII.2 Hazard families.** Pick the hazard family for the section. A repeat can remove a pause, invert the safe action or add a second clock.
- **XII.3 Telegraphs.** Put the warning in view from the actual approach or waiting position. Check its contrast against the character and floor. A crumble warning needs at least 0.5 s.
- **XII.4 Placement.** For a timing window, allow the time to cross the footprint plus 0.3 s. Phase successive hazards for the player's approach speed. Check the real component's phase units (XV.11).
- **XII.5 Explosives.** An explosive can make a lane, mark a hurdle, act as a key or block a rail. The intended escape or clearing action must work from the approach available to the player.
- **XII.6–XII.7 Rewards and pursuit.** A pickup inside a timed hazard must fit a safe window. A chase shelter should let the player recover before the next demand. Play the slowest required action against the pursuer. [Footnote XII](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-xii)

## Part XIII — Enemies

- **XIII.1–XIII.2 Position and first encounters.** Choose what the enemy asks the player to do in this encounter. Its movement, vulnerable state and intended counter must be visible at approach speed.
- **XIII.3–XIII.4 Escalation and groups.** Move a patrol across the line, along it or onto a landing to change the decision. In a group, check that the required attacks or timing windows are compatible.
- **XIII.5 Tools.** A turtle shell can launch the player. A spun enemy can break a crate. Keep a required tool on its strip and test what happens if the player loses it.
- **XIII.6–XIII.7 Riding lines and density.** A live enemy hit on the board costs a hit. Give the rider a readable counter and room to perform it. Place enemies for the decisions they add. XV.10 lists the roster, counters, timing and collision sizes. [Footnote XIII](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-xiii)

## Part XIV — Section beats, camera and level flow

- **XIV.1–XIV.2 Section shape.** Plan the opening, main challenge and exit. A section can be sketched as 6–12 decisions, often about nine. Check how it plays between its actual restart points (VI.1).
- **XIV.3 Camera.** Change modes at one-way transitions. Show height and timing from the side, or show lateral choices from behind. Side-scroll stretches read left to right in this game. Use eastward travel (`+X`) and a camera on the south side. Frame a westward return into the screen.
- **XIV.4–XIV.5 Route order.** Keep the immediate goal visible. Use a court, drop, wall or switch to explain the next move. Put difficult optional routes beside the main line and show how they rejoin. Use ordered `camnode` or travel `zone` components where a route turns or crosses itself. [Footnote XIV](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-xiv)

## Part XV — Movement and geometry in this game

Dimensions and timings here apply to this game's player, board and components. [Footnote XV](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-xv)

### XV.1 The unit

- **One crate = 1.152 m** (`0.96 × CRATE_SCALE 1.2`, `src/crateDimensions.ts`). Level data still
  places crates on the legacy **0.96 m grid**; at build time each touching formation is enlarged ×1.2
  about its own centre, so crates authored 0.96 apart end up touching at 1.152. **Author in grid
  units**: a row is `x0 + i·0.96`, a stack is `y0 + j·0.96`.
- Stack tops above the floor: 1 → 1.15 m, 2 → 2.30, 3 → 3.46, 4 → 4.61, 5 → 5.76, 6 → 6.91.
- Floating crates stay where authored. A crate whose support is destroyed settles onto whatever is
  under its column; Nitro never falls. **Crate tops are not ledge-grabbable**; only platforms and
  walls are.

### XV.2 Vertical reach (feet apex)

| Launch | Apex above its take-off surface | Highest stack top you can land on from the floor |
|---|---|---|
| Tap jump (X for 1–2 frames; re-measured November 2026) | **2.1 m**, rising with the hold: 2.3 m at 8 frames, 2.5 m at 14, 2.7 m at 20 | 1 crate with room to spare; a step up to 1.6 m |
| Full jump | **2.85 m** | **2 crates** (2.30 m) |
| Full jump + double jump at the apex | **4.59 m** | **3 crates**; 4 (4.61 m) is out of reach |
| Stomp a wood crate (Jump held or not) | 2.87 m above its lid | from a 1-high crate: 4.0 m → 3 crates |
| Crate stomp + double jump | **4.61 m** above its lid | from a 1-high crate: 5.8 m → **5 crates** |
| Wooden or steel arrow | 3.77 m above its lid | floor arrow: 4.9 m → **4 crates** |
| Arrow + double jump | **5.51 m** above its lid | floor arrow: 6.7 m → **5 crates** |
| Arrow with Jump held at contact | 5.92 m above its lid | floor arrow: 7.1 m → **6 crates** |
| Held arrow + double jump | **7.65 m** above its lid | floor arrow: 8.8 m → **7 crates** |
| Board ollie, full charge | ≈ 1.7 m | 1 crate — the board cannot ollie onto a 2-stack |
| Board ollie, tap | ≈ 0.56 m | cannot clear a crate |
| Board full ollie + board double jump at the apex (measured December 2026) | **2.84 m** | **2 crates** (2.30 m): only the double jump puts the board on a 2-stack |
| Board tap ollie + board double jump at the apex | 1.76 m | 1 crate |
| Grind jump (pop 12.5 m/s) | ≈ 2.4 m above the rail | a row one crate higher |
| Ledge grab out of a jump (lip ≤ 2.4 m above the feet) | platform lips to ≈ 5.2 m (full jump) / ≈ 7.0 m (double) | never crate tops; never from the ground (XV.3) |
| Board clamber or board ledge grab (XV.3) | from the ground, a top up to 1.25 m over the wheels; out of an ollie, a lip up to 2.65 m over the wheels as he meets its face | never crate tops; the board ledge grab never from the ground |

The double jump fires after *any* launch (floor, crate bounce, arrow) and adds ≈ 1.74 m; all values
in the table assume the listed input. The board has its own (one tap of X in an ollie's air, once per
air, 8.5 m/s): it adds ≈ 1.06 m to a full ollie, keeps him on the board and keeps all his speed.

**Head reach (breaking a floating crate from below)** is the feet apex + ≈ 0.92 m (the player box is
0.92 m tall, `CONST.playerHalf.y = 0.46`). Above the floor: full jump ≈ 3.8 m; double jump ≈ 5.5 m;
floor-crate stomp + double ≈ 6.7 m; arrow ≈ 5.8 m; arrow + double ≈ 7.6 m; held arrow ≈ 8.0 m; held
arrow + double ≈ 9.7 m. The engine's default "arrow + floating fruit crate" partner (bottom 3.2 m above
the arrow's lid, ≈ 4.35 m above the floor) is therefore a reward pairing, not a gate.

**Enemy bounces.** Stomping a crab (`grunt`) bounces 2.67 m above its
back, 3.77 m above the floor. Stomping a live turtle, or landing on the shell it leaves (belly 1.40 m),
bounces 5.17 m above the floor; with Jump held 7.32 m; with a double jump 6.91 m, or 9.05 m held. Each
enemy bounce re-arms the double jump, so an enemy is a launcher exactly like a crate (XVII.7).

**Height-gate consequences.**

1. A three-crate stack is inside double-jump reach. A tool gate needs a landing target above ≈ 4.6 m, or a floating target whose underside is
   above ≈ 5.5 m — and **every crate is a launcher**: a stomp plus double jump head-reaches ≈ 6.7 m,
   so keep plain crates out of stomping range of a gated target.
2. Floating-target windows above the floor: **arrow gate** underside 5.6–7.4 m (arrow + double jump
   reaches, floor double jump does not); **held-arrow gate** 8.1–9.5 m (held bounce + double jump
   only). Landing-target windows: arrow gate 4.7–6.6 m; held-arrow gate 6.8–8.7 m.
3. "Harvest before dismantling" (A1) needs the overhead target beyond double-jump reach from the
   floor *and* within reach from the support's lid or bounce.
4. Cap double jumps with ceilings or overhangs, honestly visible; never rely on players not
   knowing the double jump exists.

### XV.3 Horizontal reach (measured)

Distances run from take-off to touchdown on level ground. Jump is
release-to-jump: a *tap* is the shortest press, a *full* jump holds ≈ 0.4 s.

| Move | Distance | In crates | Apex | Notes |
|---|---|---|---|---|
| Running tap jump (9 m/s) | **4.95 m** | 4.3 | 2.11 m | the shortest real press while running; the standing tap peaks lower (1.1–1.3 m, XV.2) |
| Running full jump | **5.85 m** | 5.1 | 2.85 m | |
| Running full jump + double jump at the apex | **9.15 m** | 7.9 | 4.59 m | the double jump keeps the horizontal speed |
| Board tap ollie at cruise (12 m/s) | 4.66 m | 4.0 | 0.66 m | cannot clear a crate |
| Board full ollie from cruise | **9.36 m** | 8.1 | 1.78 m | holding Jump to charge also accelerates: 12 → 15.6 m/s at take-off |
| Board full ollie from 18 m/s | 12.55 m | 10.9 | 1.78 m | take-off 20.9 m/s |
| Board full ollie at charge maximum (23 m/s) | **13.83 m** | 12.0 | 1.78 m | |
| Board full ollie from cruise + board double jump | **14.8 m** tapped at the apex; **17.2 m** tapped just before touchdown | 12.9 / 14.9 | 2.84 m / 1.78 m | measured December 2026 with the stick held forward, in a run whose plain ollie carried 9.62 m; the double jump keeps all the horizontal speed |
| Board full ollie at charge maximum + board double jump | **21.9 m** at the apex; **25.4 m** just before touchdown | 19.0 / 22.0 | 2.84 m / 1.78 m | the same run's plain ollie carried 14.22 m. A crossing the board must not skip has to be wider than this |

Holding Jump accelerates the board during the charge. Use the speed at take-off when sizing a required crossing.

**Run-up.** On foot the run builds from rest to 9 m/s in 0.75 s (`walkRampTime`), about 3.4 m of
floor. A gap that needs the full running distance needs that much flat run-up in front of it;
standing jumps were not measured and travel less.

**Forgiveness the level can count on** (all from `src/tuning.ts`, and the board's ledge moves from `BOARD_LEDGE` in `src/player.ts`; do not retune them for a level):

| Rule | Value | What it means for layout |
|---|---|---|
| Coyote time | 0.28 s after leaving an edge (`coyoteTime`) | ≈ 2.5 m of travel at run speed, ≈ 3.4 m at cruise: a late press still jumps, so a take-off edge is not a precision test |
| Edge catch | rolling or skating off a lethal edge slower than 6 m/s teeters at the brink (`teeterCatchSpeed`) | slow players are protected at every lethal edge; fast ones are not |
| Ledge grab, and ledges on the board | **The hang**, on foot, or in a board air where neither board move takes the lip (the board is put away for it): in the air, lips up to 2.4 m above the feet, held up to 6 s (`ledgeReach`, `ledgeGrabTime`), and only where there is room to hang: no ground to stand on within the skater's standing reach (2.55 m, feet to raised fingertips) under the lip. From the ground: only a lip above that reach, which the default reach never is. **On the board** a ledge is gone up with the board instead, and he is skating before, during and after it (`BOARD_LEDGE` in `src/player.ts`): the board clamber for a top 0.27–1.25 m over his wheels, from the ground or in a board air; the board ledge grab for a lip over 1.25 m and up to 0.25 m past the catch reach (2.65 m by default), in a board air only. What the top must be, and where neither move happens: [LEVEL_FILE_FORMAT.md](LEVEL_FILE_FORMAT.md#authored-values) ("A ledge met on the board…") | On foot, a jump that falls short of a platform *top* still catches its lip when the drop under it is more than 2.55 m; a lower lip is never hung from (he would be standing on the floor), so a step is jumped clean or bumped. A tap jump rises 2.1 m and a held one 2.7 m: a wall of 2.1–2.55 m takes the held jump. On the board a step is not only jumped clean or bumped: a 0.27–1.25 m top ridden into within about 53° of square, at 2.5 m/s or more into its face, is clambered; an ollie that comes up short of a step is clambered or caught with the board ledge grab; either way he rides on along the top. A slower roll or a glancing line meets the face as it always did, and from the ground a face over 1.25 m is a wall that needs an ollie first. Platforms and walls only, never crate tops; on foot a vert's lip is caught at any height (XV.16), but no vert is gone up with the board |
| Edge grinding | edges along local travel grind by default in either direction, excluding those within 15° of perpendicular in XZ. Rail snap radius is 2.1 m (`railSnapDistance`) | an exposed side lip along the landing can save a short jump |

### XV.4 Riding into a crate

Any registered movement direction on a mounted board breaks ordinary wooden crates on side contact, even while creeping. This includes life, multi-hit and wooden arrow crates. The same contact banks a checkpoint. It works in platforming courses and skate parks.

When a board breaks a crate, play the full smash animation with pieces of its painted shell and impact dust. This also applies to grinds and to checkpoint crates banked by a board impact.

| Side contact | Result |
|---|---|
| Ordinary wood, wooden arrow or checkpoint, stick neutral | Below `smashSpeed` (8.5 m/s), a head-on coast rocks the rider back and turns the board away. At or above smash speed the board breaks the wood or banks the checkpoint. |
| Wood stack | A board can clear several boxes in the same contact. One fixed-step side smash takes 8% of board speed, shared across the overlapping ordinary boxes. |
| Raised box | On foot, a side impact with the skull causes a bail and leaves the box intact. On a board, a wooden face follows the same smash and rebound rules at head height. A stomp, headbutt from beneath, spin, grind, slide or slam keeps its usual effect. |
| Metal | From `crateTripSpeed` (6 m/s), rolling squarely into a low metal crate trips the rider. A short jump lets the rider step onto the lid with the board in hand. A higher stack or a low ceiling blocks the step and causes a wall impact. |
| TNT | A slow board bump above 1.5 m/s lights the fuse. A side hit or grind at `tntSmashSpeed` (12.5 m/s) detonates it. |
| Nitro, steel, switches | Nitro detonates on contact. Steel remains solid. Switches keep their own activation rules. |

A landing from a board air uses the crate's lid behavior. An ordinary stomp bounces the rider. A wooden arrow launches them higher, with extra height when Jump is held.

### XV.5 Crate rows are rails (measured)

Any run of ≥ 2 crates touching side by side, with equal top heights and nothing stacked on them,
grows a grind line along each exposed long edge (explosives, steel and `!` count as part of the
ledge; see "CRATE RUNS ARE RAILS" in `src/level.ts`).

| Situation | Result |
|---|---|
| Plain crates in the row | every crate ridden over breaks and pays out, the last at the dismount; crates behind the catch point survive |
| Row floating over a pit | a **one-way bridge**, consumed behind the rider |
| `!` in the row | flipped by the grind-through; the switch stays |
| Steel in the row | ridden over intact, no bail; survives as a permanent piece |
| TNT or Nitro in the row | detonates the instant the rider reaches it: **≤ 5.5 m/s grind speed kills, 6 m/s bails, ≥ 6.5–7 m/s outruns the blast**, which then clears the rest of the row |

Grind speed is the entry speed, so a cruising entry clears an explosive row easily; only slow,
deliberate catches die. **An explosive in a row is a minimum-speed check, not a wall.** A gap in
the row (or a crate stacked on it) ends the rail.

### XV.6 Crates on an authored rail line

| Crate obstructing the grind | Result |
|---|---|
| Ordinary wood, including a wooden arrow | Grinding through it breaks it at any speed. |
| TNT | A slow hit knocks the rider off. A fast hit detonates it. |
| Steel | Knocks the rider off unless protected. |
| `!` | The grind triggers the switch and continues. |

### XV.7 Explosions

TNT and Nitro share radius **2.75 m**, growing over 0.35 s (front ≈ 7.9 m/s). The rider dies within
radius + 0.5 m while it grows; crates within ≈ 3.35 m of the centre break (arrow crates are immune,
steel survives, switches flip, other explosives chain). A box it breaks counts and pays nothing: no fruit or life. TNT fuse 3 s. Because the front is slower
than cruise, **anything the rider lights while rolling away at ≥ 8 m/s is safe; anything they ride
through is not.** A blast covers about two crates on each side of the explosive.

### XV.8 Crate and rail mechanics

| Intended move | Authoring consequence |
|---|---|
| Height gate | A three-high stack is within double-jump reach. Check the floor, nearby bounce supports and any ceiling when a tool should be necessary (XV.2). |
| Lid-to-lid chain | Space single crates about five crate widths apart on foot or six on the board at cruise. |
| Smash or rebound | Any held direction breaks ordinary crates on a board. A neutral coast breaks them at 8.5 m/s. At speed a board can clear a whole two- or three-high stack. A floating target can demand an ollie or grind-jump. |
| TNT approach | A stomp starts the fuse. A fast board hit can detonate TNT immediately. Check the entry and blast escape. |
| Consumable bridge | A row of crate lids is a one-way grind as the crates break. Test the exit and the retry. |
| Explosive on a rail | Ride the jump and re-grind, the rail switch, or the puzzle that clears the threat (XVI.10). |

### XV.9 Gap-width bands for this game

For a requested new section or level, these bands describe moves available to this hero. The hero
jumps 5.1 crates flat on foot and 7.9 with the double jump. Widths are edge to
edge along travel, with ≈ 1 m of margin left inside each measured range.

| Band | On foot | On the board | Use |
| --- | --- | --- | --- |
| Step gap | ≤ 2.5 m (≤ 2 u) | ≤ 3.5 m | rhythm and teaching; no real risk |
| Plain jump | 2.5–4 m (2–3.5 u) | 3.5–8 m (full ollie at cruise) | the default lethal gap |
| Committed jump | 4–4.8 m (3.5–4 u) | 8–12 m (needs charge or a run-in) | a test; needs ≥ 3.5 m of flat run-up on foot |
| Double-jump or full-charge gap | 5–8 m with the double jump (4.5–7 u) | 12–13 m at charge maximum | late, after the double jump (or the charge) has been taught alone |
| Tool gap | > 8 m on foot | > 13 m | bounce (crate, arrow, `trampoline`, turtle shell), `ropeswing`, `mover`, grind line |

Two consequences follow from the measured forgiveness:

1. **The running tap already covers 4.95 m.** With 0.28 s of coyote time and a ledge grab, the landing, cycle or approach often matters more than width.

2. **On the board, width is a speed check.** A full ollie covers 9.4 m from cruise and 13.8 m at the
   charge maximum. Put the charge run-up in view before a 9.5–13 m board gap.

### XV.10 Enemy vocabulary (from `src/level.ts` and `src/enemies/`)

Choose a counter in the [encounter guide](ENEMY_ENCOUNTERS.md), then place an
`{t:'enemy', foe, p, range, speed}` component. [The roster](../src/enemies/catalog.ts)
supplies defaults for each kind. A patrol uses `range` either side of `p` on X,
or Z with `yaw` 90 or 270. A terrain patrol turns back at an unsupported end
when `terrainSupports` is true. A hunter or pouncer uses `range` as a radius and
checks the floor before moving. Hushwing flies within its radius. Ripplefin's
figure eight uses `range` along its axis and 0.43 × `range` across it. Fixed posts
have no patrol.

Sizes below give the landing core in metres, width × height. The harmful
body is slightly inset. The attackable silhouette, extended weapons, discs
and waves have their own [contact tests](../src/enemies/combat.ts). A downward
crossing of a stompable back earns a bounce. A rising pass cannot earn one.

| Engine kind (skin) | Behaviour and timing | Defeated by | What fails | Leaves | Box |
| --- | --- | --- | --- | --- | --- |
| `grunt` (Coral Crab) | 1-D patrol at `speed` | spin, stomp, slide or slam | — | a stomped carcass you can spin into crates as a projectile; the stomp bounces 2.7 m above its back (3.8 m above the floor) | 1.3 × 1.1 m |
| `spiker` (Bristleback) | 1-D patrol | spin, slide, or a slam that lands beside it | **stomp** (the spikes hurt), a slam on top of it | — | 1.3 × 1.1 m |
| `turtle` (Mossback) | patrol at 0.7 × `speed` | any attack | — | a **shell trampoline** with a 1.40 m belly: stomping the live turtle or landing on the shell bounces to 5.2 m above the floor (7.3 m with Jump held; 6.9 / 9.1 m with a double jump); a spin flings it | 1.3 × 0.9 m |
| `charger` (Russet Bull) | patrols at 0.25 × `speed`; when you are within 3.6 m of its lane and 2.5–26 m along it, it plants for a **0.70 s windup**, dashes at 3.4 × `speed` for up to 1.3 s or to its patrol end, then recovers for **1.1 s** including a safe 0.24 s skid. Cover and a missing floor stop a charge | anything during the windup, patrol or dizzy spell | anything during the dash (untouchable, lethal) | — | 2.6 × 2.0 m (bull ×1.8) |
| `hopper` (Spring Frog) | crouches 0.45 s, then leaps (8.6 m/s up: ≈ 1.5 m high, ≈ 0.7 s in the air) moving forward at `speed` | stomp **only while grounded**, spin | stomp in the air (your feet pass under it) | — | 1.3 × 1.1 m |
| `floater` (Violet Watcher) | hovers at 1.65 m, banks for 0.42 s, then sweeps to 0.35 m during a 0.8 s pass. An explicit phase or cycle keeps the authored cadence | jump-spin or strike low | stomp | — | 1.3 × 1.1 m |
| `sentry` (Ember Sentry) | rooted, tracks ≥ 1.3 s, charges for 0.55 s and locks after 0.32 s. Fires at 10.5 m/s up to 32 m with a clear line. The shot lasts up to 3.4 s | any hit to the body, or use solid cover to block the shot | staying in the shot line | — | 1.05 × 1.15 m |
| `spinner` (Brass Whirler) | 2.2 s open, 1.35 s closed. Its dangerous disc grows with the blades to a 1.88 m radius | hit the folded hub | attacking open blades | — | 2.1 or 0.8 × 1.1 m |
| `moa` | patrols and idles; within 3.8 m (and 1.8 m of its height) for ≥ 0.8 s it winds up 0.62 s (aim locks after 0.32 s), pecks 0.36 s (beak live 0.08–0.25 s), then **recovers 0.9 s** with a harmless body | spin, stomp or any ordinary attack | the peck | a harmless roast | 1.65 × 2.95 m |
| `carrier` (Cargo Bot) | patrols at `speed`, turning on the spot in 0.47 s, with a **real level box** held out in front of it (`carry`: any box but `!` and Nitro; default wood), 1.16 m ahead and 0.34 m up. Without it, 1.35 × `speed`. Its TNT lit, it comes after you at 2.4 × until that goes off | from behind, from above, or while it turns: any attack. From the front the Spin that breaks its box shoves it back (harmless for 0.7 s) and a second one a beat later beats it. Shoved over the end of its floor, it falls | the front of the bot or of its box, while it holds one | its box, where it was held (a TNT it drops is burning) | 1.0 × 1.5 m, its box beside it |
| `leaper` (Harbour Marlin) | leaps out of water every `cycle` (default 1.87 s = four beats of 28 steps): **0.47 s of spout** where it will come, then **1 s in the air** from one end of `range` to the other, the next time back again. `p` is its middle at the top, `amp` how high that is over the water | a Spin at any moment (three rounds later another one comes up in its time). Landing on its back once it is all but at the top throws you like a stomp and only sends it home for a round | its side, its bill on the way up | — | 2.3 m long, 0.85 m thick, along its path |
| `grunt` with `tex: 'tribal-weave'` (Tribal Guardian) | biped with a 0.38 s planted turn and a finite fall | spin, stomp or slide | body contact | — | 1.15 × 2.43 m |
| `snapper` (Reef Snapper) | claws rise for 0.72 s, lock after 0.35 s, snap for 0.32 s, then rest for 1.15 s | stomp, flank or punish the recovery | spinning the guard from the front | — | 1.66 × 1.45 m |
| `ironback` (Ironback) | walks at 0.72 × speed. A blocked spin makes it tuck for 0.85 s | stomp | spin or slide alone | shell trampoline | 1.52 × 1.35 m |
| `burrower` (Sandspine) | trembles for 0.65 s, erupts for 0.36 s, exposes its side for 1.15 s, then sinks | slide while exposed | spin, stomp or early slide | — | 1.38 × 1.68 m exposed |
| `hunter` (Trail Hunter) | notices for 0.36 s and pursues inside its radius. Keeps a sighting for 0.65 s. Plants for 0.52 s before a committed swipe, then rests for 0.92 s | spin, stomp or slide. Break sight to escape | remaining in reach of its hand | — | 1.16 × 2.38 m |
| `mortar` (Cinder Mortar) | predicts a point on the floor 3–22 m away. Locks after 0.35 s of a 0.82 s charge. The splash reaches 1.55 m | leave the mark or attack the gun | relying on low cover | — | 1.42 × 1.62 m |
| `diver` (Plummet) | marks its dive for 0.68 s, drops for 0.37 s, stays down for 0.91 s and lifts over 0.76 s | sidestep and strike it on the floor | attacking during the drop | — | 1.42 × 1.45 m |
| `sweeper` (Razor Reel) | 5.2 s cycle of low pass, rise, high pass, lower. Each transfer folds the blades | attack while folded, jump low or duck high | walking into an extended blade | — | 1.28 × 1.36 m |
| `pouncer` (Thunder Toad) | marks a landing for 0.75 s and leaps for 0.70 s. A low shock ring travels 3.85 m over 0.68 s | jump the ring, spin in flight or stomp at rest | standing on the moving front | — | 1.65 × 1.80 m |
| `skimmer` (Ripplefin) | swims a figure eight, fans out its sail for 0.71 s, rushes to the mark for 0.60 s, then recovers and swims back | jump out and spin, stomp outside a rush | swimming into its head or stomping the rush | — | 0.98 × 0.88 m |
| `shade` (Hushwing) | freezes in the player's gaze, stirs for 0.54 s and pursues when unseen. Loses sight behind cover | face it, then spin or stomp the frozen machine | turning away and letting it catch up | — | 1.36 × 1.30 m |
| `keeper` (Ember Idol) | tracks within 17 m, locks 0.52 s into a 0.88 s windup and spits one ringed shot. The return opens it for 2.65 s | spin the ember back and use a fresh attack during the stun | attacking the lit stone or letting the shot hit cover | — | 1.91 × 2.06 m |

**When its round begins.** Every enemy starts its patrol or its cycle when the level does, and again after each death. Four optional fields put it in
time with the player: `wake` (metres: it waits at its post, asleep, until the player is that near), `phase` (seconds of its round that are then
already gone), `cycle` (the round for a whirler, reel, sentry, watcher or marlin, or the nominal firing interval for a mortar), and `aloft: true` (it stays at its authored height
instead of being seated on the nearest floor). A sentry with a clear shot and a `cycle` fires at the end of each round, the first one too: `cycle` less `phase` after it wakes. A one-way course meets an enemy with `wake` in the same moment on every run; without it, only
from the checkpoint before it. A patrol keeps time if `range` = `speed` × (2N − 1) / 240 for N steps of 1/60 s from turn to turn.

Check the counter first in **Enemy Lab**. On a straight line, a spun body, shell or flattened crab can defeat one more vulnerable target in the first 0.2 s of flight. A wall, shield or other solid cover stops that follow-up. The body still follows its ordinary crate-breaking arc.

### XV.11 Hazard vocabulary and timing (component contract in `src/level.ts`)

| Component | Behaviour and authored fields (defaults) | Timing inside one cycle |
| --- | --- | --- |
| `crumble` | breakaway pad; `shake` warning (0.85 s), `speed` fall acceleration (30 m/s²); returns 10 s after dropping | shakes on contact, then falls |
| `phasepad` | flips between solid and a ghost of itself. Pads **take turns on one clock**: `cycle` (4 s) is cut into `beats` equal turns (2) and the pad is solid for turn `beat` (0); `phase` **as a fraction of the cycle** shifts the whole clock. `amp` (an on-share other than one turn, 0.1–0.9) only for a pad that never hands over | solid for one turn (`cycle / beats`); pads on one clock hand over **in the same frame**, one appearing as the other vanishes. Over the last 0.9 s the going pad's outline gathers and the ghost due next fills in (smooth ramps, never a strobe). While off it is a ghost (translucent fill and outline) and not ground |
| `slotstep` | a step that **slides into a slot in the wall behind it** (its −Z side before `yaw`) instead of vanishing: `s = [w, thickness, depth out of the wall]`, turns as on a `phasepad` (`cycle`, `beats`, `beat`, `phase`), `slide` seconds each way (half a turn) | out for its turn; at its end it slides in as the next turn's step slides out, the two depths out always adding up to one step. What is still out is the floor, so a walker by the wall keeps the last sliver (on a 6 m step with a 1.2 s slide: 0.3 s more by the wall than on the centre line) and lands on the first sliver of the one coming; a body standing on it is never carried. Its edges are ledges: a hang rides the step, and the wall at the slot knocks it off as the step goes in (a hang on the centre line of a 6 m step lasts 0.57 s of a 1.2 s slide). Solid sides; no edge grinds |
| `mover` | platform on an axis: `amp` travel each way (4 m), `speed` in **radians per second** (0.6), `phase` in radians; optional `orbit`, `spin` (degrees per second), `bounce` | sinusoidal: period = 2π / `speed` (10.5 s at the default), peak deck speed = `amp × speed` (2.4 m/s) |
| `crusher` | stomping block over a deck: `cycle` (3.2 s), `phase` in seconds | hangs 38 % (1.2 s) → **slams 8 %** (0.26 s, lethal) → rests 24 % (0.77 s, a solid block) → rises 30 % (0.96 s) |
| `pendulum` | swinging bob: `len` (5 m), `amp` radians (1), `speed` radians per second (1.6), `phase` | period 2π / `speed` (3.9 s); the bob crosses the centre line every half period (2.0 s) |
| `stone` | rolling boulder patrolling along Z, or along X with `axis: 'x'`: `range` half-travel (20 m), `speed` (6 m/s), `radius` (0.9 m); it needs flat ground under all of its run | constant speed, turns at each end |
| `firetiki` | turning carved head sweeping fire: `amp` sweep (28°, ≤ 60), `range` reach (7.1 m, 1–16), `cycle` (7.8 s, 4–30), `phase` in seconds | turns while cool 54 % (4.2 s) → **warning 16 %** (1.25 s, still) → **fires 23 %** (1.8 s, sweeping ±65 % of `amp`) → cool 7 % |
| `ropeswing` | grab rope swinging in a plane: `len` (6 m), `amp` radians (0.85), `speed` (0 = natural pendulum), `phase`; `range` + `cycle` make the anchor travel | — |
| `spinbridge` | timber the player spins open: `cycle` opening seconds; `hold` folds it after that long, otherwise it latches. A body on the ground behind its hinge is held at the brink until the leaf has landed (a jump with the spin in it goes on over) | a timed leaf is sprung: drawn down for the last 0.16 s of its hold, then let go, and it **throws** whatever is on it or in the air over it up and back over the hinge, a tumbling wipeout that crashes and bounces on the bank |
| `trampoline` | Set `bounce` to the upward launch speed in m/s (default 22). Holding Jump on contact multiplies it by `amp` (default 1.25). Older static pads can still use `speed`. | Every launch uses the Carlisle rise, float and landing gather. A `mover` with `bounce` uses the same launch and a 1.25 held multiplier. Its `speed` and `amp` still set platform motion. |
| `speedpad` | board boost deck: `speed` target speed, `cycle` hold seconds. Its green chevrons run along its own −Z: turn it with `yaw` so they point down the line (it boosts a rider whichever way he crosses it). A runner feels nothing of it, unless it has `boards: true`: then it puts him on his board and sends him off too, and it sends everybody the way its chevrons point (back down out of a loop he had not the speed for, he is turned round). Give it that where the way on can only be ridden, and `boards: true` as well to the `checkpoint` before it: he comes back to that one on his board | — |
| travelling `rail` | `amp`/`speed`/`axis` move the whole line on a cycle | sinusoidal like a mover |
| `rope` | sagging grindable rope: `amp` sag (1.2 m); **snaps** after `shake` seconds of grinding (3 s) | — |
| `pit` (+ `thorn` visual) | death volume; pair a `thorn` cluster with a slightly smaller pit for a readable spike pit | — |
| `grindosaurus` | Lethal shell with a moving grindable spine. `range` (4), `speed` (1.5), `coverage` (0.65) gives the fraction to ride before exiting off an end. | 0.46 s stationary turn |
| `angryball` | A rolling skull chases across a matching halfpipe. `range` (12), `speed` (7), `radius` (0.8). Spin, slide or stomp it. | 0.38 s wake, 0.18 s brake |
| `trickgate` / `trickrail` | circular lock or rail that opens only for its required deck trick | — |

**Level-data systems** (keys on the level object, not components):

- `boulderChase` — a pursuit boulder on one camera/floor `path` with optional `forks`, `shelters`
  (entry/exit pairs that end one run and start the next), `speed`, per-run `paces`, `headStart`,
  `openingDrop` and a `tunnel` camera mode. This is the engine's version of Crash Dash and Boulders.
- `minefields` — pressure fields (`p`, `s`, `spots`, `rectangles`); a rail with `minefieldTrap` set
  detonates one on contact.

**Units differ between primitives.** `phase` is seconds on a `crusher` and a `firetiki`, radians on a
`mover`, `pendulum` and `ropeswing`, and a *fraction of the cycle* on a `phasepad` and a `slotstep`.
`speed` is m/s on a `stone` and an enemy but radians per second on a `mover` and a `pendulum`. To
stagger two hazards by half a cycle: crusher `phase = cycle / 2`; mover `phase = π`. Timed steps do not
stagger by phase: two that alternate share one clock (`cycle`, `phase`) and take turns `beat: 0` and
`beat: 1`; three that chase each other take `beats: 3` and turns 0, 1, 2. A step dropped beside another
in the editor takes the next turn of its clock.

**Placement and clearance**

| Component or surface | What to allow for |
|---|---|
| Moving decks | Overlap the landing floor by a few centimetres. Below 6 m/s, a walker can stop at the brink of a lethal drop even when only 10 cm separates the surfaces. Fill a lift shaft to its edges. |
| Orbiting deck | With `orbit` on `axis: 'z'`, it travels west over the top and east underneath. |
| Swing ropes | A 6 m rope hung 8 m high and 5 m past the brink can be caught on its near swing. At `amp: 0.6` the whole near half is within reach. At 0.85 the tip rises out of reach near the swing limit. A travelling rope can be caught 1–3 m from the brink. |
| Rope chains | Allow for about 6.8 m of carry from a 6 m rope. Its half-second recatch lock also covers another rope within 1.7 m. |
| Pendulums | `yaw: 0` shows the whole swing along a side-scrolling route. At 90° the swing crosses the route and reads as high and low. Leave clearance for its posts, 7.2 m to either side in the standard setup. |
| Climbable ball chain | Provide at least 4.7 m of chain and a raised approach. The hold extends from 1 m below the post to 3.3 m above the ball. Climb speed is 2.4 m/s. A 2.4 m ledge ending 3.2 m short of the post gives a running tap a catch. At `yaw: 100` the near post leaves the climber visible from the side. |
| Sentry and overhead cover | A sentry sees 32 m forward and backward and shoots 0.7 m above the floor. A rear wall above its muzzle or a 1.6 m dip can provide cover on one line. Leave at least 2.6 m under a roof for a walking route. |
| Portals and checkpoints | Sink a grounded portal 0.3 m to meet the walker's feet. Any movement input on a board banks a checkpoint on contact. A neutral 12 m/s coast rebounds. A fast coast, spin, slide or stomp also banks it. |
| Rope and spin bridges (`bridgeSpan`, `spinbridge`) | Allow sag on a rope span. On a 22 m span the centre can drop 1.4 m on a landing. For a folding `spinbridge`, allow 7 m of floor behind the hinge and 8 m overhead. A rider thrown by the leaf loses the board and gets up on the bank. |
| Boardwalk supports (`woodpath`) | Use `baySpacing` near 4.5 m. Over water or pits, set `supportBaseY` just under the surface for level pile feet. The deck and the end columns supply collision. Keep 2.3 m of under-deck clearance for a walking route. |
| Sticky ground and ice | Goo uses `tex: 'goo'`, a white tint and `groundSpeedLimit` (1.4 m/s for a trudge). It slows walking, crawling and the board. Time overlying hazards for that speed. A pendulum at `speed: 0.9` allows a 3.5 s half swing. Give ice a run-out for the player's coast. |
| Trampoline net | A walking or riding approach differs from a landing. A board can trip on entry. Leave space below the net, such as a 0.9 m recess, for its deformation. |
| Side loop (`loopSide`) | On a side-scrolling line, turn the loop so its way round runs along the line (yaw −90 entered going east) and its `loopOffset` across it, more than its width (1.6× keeps each quarter clear of the other lane: a 2 m ribbon 3.2 m apart), with its middle on the line. The game holds the rider in the entry lane short of the feet and the exit lane past them, out to radius + 1 m, then eases him back to the line over 8 m: gap the play plane's walls a metre beyond that. It is ridden from either foot. Entry speed is about 15.2 × √radius unassisted or 9.8 × √radius with Jump held; the accelerator's 23 m/s covers up to 5 m. A stall rolls back below the upright and falls above it. On foot it is a vert with no ledge, so it makes a board station. An ollie at it from short of a foot comes down on its quarter, judged as any landing: it cannot be jumped past or under. Leave about 25 m of flat after each foot for the exit ollie. |

### XV.12 Rhythm in metres

Choose the time the player needs between decisions, then allow enough distance for that approach speed.

| Situation | Speed | One beat at 1.5 s | One beat at 2 s | One beat at 3 s |
|---|---|---|---|---|
| On foot, full run | 9 m/s | 13.5 m | 18 m | 27 m |
| Board at cruise | 12 m/s | 18 m | 24 m | 36 m |
| Board charging | 18 m/s | 27 m | 36 m | 54 m |
| Board at charge maximum | 23 m/s | 35 m | 46 m | 69 m |

A 2–3 s riding decision needs **≈ 24–36 m between decisions at cruise** and
proportionally more on a fast line. Closer spacing turns the stream into a wall of simultaneous
demands; much wider spacing turns it into an empty road. On foot, timed footing at one step per
1.5–2 s spaces its cycles 13–18 m apart along the route. Hazard cycles should match the beat they
sit in: a `crusher` or `phasepad` whose window recurs every 3.2–4 s fits one decision per beat at a
walk, but a skater at cruise covers 38–48 m per cycle and needs the window aligned with the approach
(XVII).

### XV.13 Geometry and encounter examples

For a requested new build, use XV.9 to select the jump band. A coupled landing can be 2.5–4.5 m deep and a teaching or checkpoint floor at least 6 m deep. Give teaching jumps about 5–7 m of flat floor between them on foot. On the board, space them by time at the riding speed (XV.12).

For a sustained movement challenge, `crumble`, `phasepad`, a sinking `mover` and `boulderChase` can remove the option to stop. A turtle shell, a stomped grunt and a Grindosaurus spine can each supply a different route or counter.

### XV.14 Side-on pipes (measured)

A `vertramp` with `sideOn: true` is a vert the course CROSSES, ridden across its section: a halfpipe on a
side-scrolling path, or the same pipe met head-on with the camera behind (test courses `side-pipe-lab`
and `side-pipe-lab-forward`, which are one component list seen two ways). A walker who reaches the coping
is put on his board there and waits; Jump, or the stick pressed on again, drops him in, and Jump in the
hang with the stick held out over a lip (the spine transfer's input) pops the air out across it, landing
on the board like any other air ([SIDE_ON_PIPES.md](SIDE_ON_PIPES.md)). The stick alone never leaves a
pipe. The table gives the layout consequences for each approach.

| Pipe or approach | What to build for the rider |
|---|---|
| A lip reached on foot | the deck is ≥ 3 m and the rider chooses when to drop in. Keep the entry visible from the lip. If the pipe starts a challenging section, the deck offers a safe restart |
| Equal 3.5 m walls | exit deck plus the floor behind it ≥ 7 m; braked, that floor is on-foot platforming 0.6 s and 1.7 m later |
| 2.5 m wall against a 7 m wall | a far wall ≥ 2.5 × the entry wall asks for a second swing; pumping is the shortcut, never the only way |
| Spine into a second pipe (5 m wall, 3.5 m decked far wall) | the far deck is the spine's landing; the transfer keeps the board, the pop-out ends it |
| Spine into a 5 m ramp with an open far side | only for a skated stretch: a smash lane and 40 m of run-out that ends in a gate or another pipe, never a step |
| Hang over the entry lip on the swing back | a crate floated ≥ 5.6 m over a lip is hang-only (a double jump heads 5.5 m), and the first swing back reaches it |
| Rail caught from a hang | run exit rails downhill, steepest first |
| Grind button held up the wall | a rail over a lip starts ≥ 3 m above it, so it reads as "press in the air", and nothing behind a bare wall is the stall's fault |
| A mounted rider's crate-contact box | a rider holding a direction breaks floor wood and banks a checkpoint, even on a slow run-out. A slow neutral coast rebounds. Overhead rows start 3.4 m up |
| Deep pipe: 8.5 m entry wall, 3.5 m decked far wall | the severe way down: a plunge by board; hang a reward for the *ridden* air 1.2 m inside the lip, clear of the popped one |
| Valley: 7 m drop into a 28 m flat | a held direction or a fast coast smashes the stack, an enemy beyond it a spin at twice walking speed |
| Spine cascade: each floor 7 m under the ridge before it | chained spines are a staircase down; no pump is needed after the first. A first ridge 2 m over the entry wall is a short window from a standing drop-in, and a miss costs one swing (the next hang is 5.8 m over it) |
| Short rail (2.6 m down in 3 m, then 1.8 m in 9 m) | the rail's debut; it can end 1.3 m over the flat of the next pipe (8 m flat, 1 m near wall) |
| Long rail (52 m falling 16 m) | a sustained balance challenge. Choose its restart as part of the surrounding section (VI.1) |
| The air off a rail on a side-on line | a balanced grind can be followed by "right" without a sideways landing |

Popping out of a pipe lands on the board at about 4.5 m/s, like any other air. He gets off it there as he
does anywhere, by braking or by rolling to a stop (the brake has him on his feet 0.6 s and 1.7 m after
the touchdown), so the stretch after a pipe can still be plain platforming: steps of 1.6 m or less
(a tap jump rises 2.1 m), gaps, boxes to spin. On foot nothing there is climbed by the hands: a lip lower
than the skater's standing reach above the floor under it (2.55 m) is a bump from the ground and is not
hung from out of a jump either (XV.3). A rider who stays on the board goes up such a step with the board
instead (XV.3) and rides on along the top, meeting what stands on it as any mounted rider does (the
crate-contact row above). Ollied into, a 1.6 m step is clambered where his wheels are within 1.25 m of
its top as he meets the face, with his left hand on the top and the deck in his right, and caught with
the board ledge grab where they are lower; an ollie that clears it lands on it, as before. Ridden into
from the ground it is still a wall: the board clamber takes tops up to 1.25 m over his wheels. To play
the stretch on foot he brakes or rolls to a stop first.

**Approach and recovery.** A jump leaves the ground when Jump is *let go*: a tap carries 5.25 m, a 14-frame hold 5.3 m (5.85 m
to a landing 1.5 m lower) after 2.1 m of run. A full stop from a run takes 1.9 m, so a waiting place is
≥ 4 m of fixed floor. The Side Pipe Lab `trampoline` at `bounce` 19.56 launches 5.64 m, or
11.13 m with Jump held through the landing and rise (`amp` 1.4). Allow for a ledge grab
within 2.4 m above the plain apex. A `mover` coming down on a
walker collects them unhurt. A Watcher hovering at 1.65 m is out of a grounded spin's reach and is
walked under between swoops; a jump-spin takes it. A Mossback's shell bounce heads a row 5.7 m up; a
double jump (5.5 m) does not. A stack's cap drops into the lane when its base is spun: keep stacks
≥ 9 m back from a brink or a timed footing, and Watchers ≥ 10 m.

**The same pipe met head-on** (a forward stretch, the camera behind; `side-pipe-lab-forward` is the
side-scrolling course seen that way, part for part). Mark each vert `sideOn`: without a side-on zone
round it that is what says the course crosses it. Every move is then the same, read against the camera:
forward to the near coping puts him on his board there, Jump or forward again drops him in, Jump in the
far hang with the stick forward pops him out, and back at a lip he is waiting on takes him off it. Left
and right, which lean a rail, carve him along the pipe as he crosses it: up to 6.5 m/s to the side, in the
crossing's own time. Three things change for the designer:

- **The camera.** A rig trailing low behind the rider loses him behind the near deck on the way down and
  out of the top of the frame in a hang. Give the level a higher, steeper `cameraRig` (the forward lab:
  6.5 m back, 7.5 m up, 34° down) and `cameraAirLift: 1`, so the picture rises with a hang.
- **The line.** The swing across a pipe is locked to its cross axis, and left and right carve him along it
  beside that: up to 6.5 m/s on the surface and 5 m/s kept up in a hang, about 4.5 m to either hand by the
  next hang, with no change to the crossing's time. Whatever a hang has to reach (a rail over the lip, a box
  over the coping) hangs within that of where the approach lines him up; dead ahead if it is to be caught by
  a player who only holds forward. Things set to one side of a pipe's flat are a choice of line.
- **A stretch played back toward the camera** needs a view of its own (a heading-only `cameraView` over
  it, yaw toward its travel). The rig takes about a second to come round, so leave ≥ 10 m of plain floor
  between where the turn begins and the first thing it faces. A direction held through the turn keeps its
  meaning, and the next fresh press is read against the picture as it then is.

### XV.15 Wall kick and wallplant (measured)

Jump into a wall and press Jump as you meet it. The press counts from 0.2 s before the wall
(`wallPlantBuffer`) to 0.2 s after first touching it (`wallPlantWindow`). On foot it is a **Wall Kick**
(60 points); on the board it is a **Wallplant** (150 points) that turns the rider around. The WALL PLANT tuning controls these values.

**On foot.** The rider holds on the face for 0.08 s (`wallPlantStick`) before the kick fires. The kick
leaves the wall at 9.5 m/s out and 12.5 m/s up, and keeps whatever the approach was carrying along the
wall.

**The climb between two facing walls**, with nothing held but the timing of Jump, once it has found its
beat:

| Between the walls | Kick on foot | Wallplant on the board | From one to the next |
| --- | --- | --- | --- |
| 3.5 m | +2.1 m | +2.1 m | 0.33 s, 20 steps |
| 4 m | +2.2 m | +2.2 m | 0.38 s, 23 steps |
| 4.8 m | +2.2 m | +2.3 m | 0.47 s, 28 steps |
| 5.5 m | +1.5 m | +2.1 m | 0.55 s, 33 steps |

Build kick shafts **3–5 m wide**; 4 m is the sweet spot and 6 m is the limit on foot. A corridor wider than
6.5 m cannot be climbed that way. The board still gains 1.8 m a plant at 6 m and 0.7 m at 7 m. A rider who
enters faster than the kick's own 9.5 m/s crosses sooner, so his first plants gain less (1.7 m in 0.25 s
from 24 m/s in a 4.8 m shaft), and each plant brings him nearer to the beat above.

**A late press costs time, not height.** On foot the far wall of a 4.8 m shaft is met at the top of the arc,
and in the eight steps a thumb is late by the rider falls 1.2 m down it. The push makes up for that slide.
From one wall to the next, a kick 8 steps late is worth 100 % of one in time, 10 steps late 97 %, and 12 steps
late, where the window ends, 90 %. On the board it is 99 % or more throughout. Each step late still moves the
beat by a step. The push never carries more than twice as far up as a kick in time (17.7 m/s), so a long fall
past a wall is not thrown back whole. Give the first wall a rider meets in the air at least 1.5 m of face below
that point, or 2.5 m to cover the whole window: once he has slid past its lower edge there is nothing to kick.

**What a kick is not.**

- **One wall is one kick.** The face last kicked takes no second kick until the rider lands, grinds, hangs
  or bounces, so a single wall cannot be climbed. A kick peaks about 2.3 m above the plant, some 2 m out
  from the face. Steering straight back, the rider is far below the kick before reaching the wall again;
  spending a double jump at the apex gets back to it about 0.8 m above the kick, which is less than the
  double jump alone gives (1.74 m). A right-angle corner gives at most two kicks, one off each face,
  before the rider is flying out of it: about 6.5 m above the floor from a full jump on a diagonal
  approach, so a corner of tall walls reaches roughly 2 m higher than the double jump does.
- **A wall you can still get on top of is climbed, not kicked** (`wallPlantLedgeYield`, on by default). If
  the lip is within the jump you are in, an unspent double jump and the 2.4 m ledge grab, Jump there keeps
  its old meaning. A kick shaft therefore has to be taller than the reach in XV.2 (lips above ≈ 7 m from
  the floor), or have faces with no walkable top: a plain box `wall` offers no ledge, a `platform` side
  does. Near the top of a block shaft the lip comes into reach, the last press
  becomes the double jump, and the ledge grab finishes the climb.
- **Not a kick off nothing.** Walls authored `invisible`, containment barriers and the coast boundary give
  no kick.
  A course can opt out entirely with `wallPlants: false` in its level data.
- **It does not refresh the double jump**, and it does not spend it.

**On the board.** The plant must be pressed *before* a wall the rider would otherwise wipe out on (a hit
nearly square on at more than about 21 m/s; a face whose top is a ledge he goes up with the board,
XV.3, is gone up instead unless the plant was pressed first); below that speed the 0.2 s after the touch
counts too. A square hit turns him away from the wall, and in the lane of a side view that is straight back
off it. For a late press the wall is still his for as far as that has carried him, and the hold brings him in
again. The hold is the same 0.08 s. It returns 90 % of the speed carried into the wall (never less than
9.5 m/s) and pops at 12.5 m/s, the kick's own push. A single plant goes 2.3 m up and 0.82 s through the air,
and comes down riding:

| Into the wall at | Out at | Apex above the floor | Down through 1 m | Touchdown |
| --- | --- | --- | --- | --- |
| 8 m/s | 9.5 m/s | 3.7 m | 7.2 m back | 7.7 m back |
| 12 m/s | 11.0 m/s | 3.85 m | 8.4 m back | 9.0 m back |
| 18 m/s | 16.4 m/s | 3.85 m | 12.3 m back | 13.1 m back |
| 24 m/s | 21.6 m/s | 3.85 m | 16.0 m back | 17.1 m back |

A deck mid-flip is caught by the plant and the air after it is a fresh one for tricks, so
`Kickflip + Wallplant + Kickflip` or `Wallplant + 50-50` is one combo. A rail on the return line belongs
7–30 m back from the face, within the 2.1 m snap radius of the approach line.

**How it looks.** On foot and on the board there are five shapes on the wall and five leaps
(`src/wallPlantShapes.ts`). What is happening picks them: how he arrives, the side he leads with, and which
ones the climb has used. The same shape never comes twice running, and every leap ends as the reach for
the next wall. In a climb he stays on a wall he has met for as long as a late press counts, and slides down it
on his hands and feet: while he does, the kick is still there to be had. On the board, a turn of the stick
shows only while no wall is ahead, because the next plant ends it. A side view shows them best: stand the
camera beside the shaft, not behind it. The drawing decides nothing. Position, reach and the box that takes
fruit and breaks crates are those of the ordinary jump all the way up, so place fruit in a shaft by his flight
and not by his pose.

### XV.16 A vert met on foot (measured)

A walker who runs up a `vertramp` runs out of slope where the wall passes 60°. What he does there is
decided by **the lip's height above that point** (`rise / 2 + lipRise` for a quarter or half of radius
`rise`).

| Lip above the 60° point | The walker | Use it as |
|---|---|---|
| ≤ 3.0 m (any plain quarter up to 6 m radius; a 2.5 m curve with ≤ 1.75 m of straight wall above it) | climbs out in 0.5–0.9 s and runs on along the deck at 4.4 m/s | the step itself on an uphill stretch: it costs half a second and no input |
| 3.1–3.9 m | leaps, catches the lip and hangs (0.4–0.7 s), then the ordinary clamber | a ledge: the hang is the game's own, with its grip timer and its drop |
| ≥ 4.0 m | leaps, comes up short, slides down the face and is rolled over backwards onto his feet: 2.1 s, ending about 4 m back from the face | a wall that turns a walker back and says so. Give it ≥ 3 m of flat in front and make it plainly taller than the last wall he got up |
| any height over 1.5 m, with **no ledge** at the top (two verts back to back, a face that goes on up, a deck under 0.9 m deep or with a box on its first metre) | comes up short on it the same way | a spine is a board line: on foot it is a wall. Do not put the only way on over one |

It needs a direction held and a run of ≥ 4 m/s up the wall: a walker who lets go of the stick before the
wall simply stops on it. A ledgeless top no higher than his hips (≤ 1.5 m) is left alone. Keep the first
metre of a deck clear and keep boxes out of the run-up lane (one stops the run). These are the rules of
every vert, whatever part drew it and wherever it stands, the inside of a side-on pipe included: reaching
a pipe's lip along its deck still puts a walker on his board (on the coping, waiting to be told to go), but
down in one on foot he is on his feet.

On foot **in the air**, a vert's lip is an ordinary ledge: jumped to or fallen past, it is caught, hung
from and climbed out of like a platform's edge (the body lies along the curve under it). A walker who meets
a vert's steep face in the air any other way is never left stood on it: a lip at his feet puts him on the
deck, one in reach is caught, and anything else is the come-up-short, entered where he is (a slide down a
straight face and the roll back, or the roll alone off a transition). Let go of, a hang hops off the wall
and drops facing it; under a vert's lip that drop meets the transition and is rolled back onto the flat.

**On the board, the lip of a side-on vert reached along its deck is three things, by speed** (measured as
the last of the deck begins; the board's own cruise is 12 m/s, a push-off is 5). On foot it is always the
first of them: a walker or a runner is slowed over the last 2 m of the deck and is on his board at the
coping, waiting, and there the stick pressed back steps him off it onto his feet:

| Speed at the lip | The rider | Design consequence |
|---|---|---|
| under 8 m/s (just mounted, or within about 4 m of his push-off) | is brought to the coping, sets his tail on it and **waits**. Jump or the stick pressed on drops him in (4 m/s into the wall); the stick pressed back rolls him off the lip | the top of a drop is a place to stop and look. Put what he should read from there in view of the lip, and give the deck ≥ 3 m so the choice is his |
| 8 m/s and up (a cruise, a charge along one deck, the foot of any wall) | **rolls off the edge with a little air**: the board tips over it, a metre clear of the curve, 0.2 s off a 2.5 m wall, 0.23 s off 3.5 m, 0.3 s off 5 m. What he falls goes into his roll as he lands | he lands low on the curve or just past its foot: 2.8 m out from a 3.5 m lip at 12 m/s, 5.4 m from a 5 m one at 20 m/s. A staircase of verts is a row of airs. Leave ≥ 8 m of clear landing past the foot of each wall after the first, and keep hazards off that landing: he cannot shorten the air |

Out of a pipe's air onto a deck (the pop-out) he lands on the board, whatever the stick is doing: nothing
dismounts him but the brake or running out of speed. Board Abandon is open in that air and in a spine
transfer's.

## Part XVI — Skate × crate patterns

One crate width is 1.152 m. Author on the 0.96 m grid. Ride each approach at its intended speed and check where the player regains control. [Footnote XVI](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-xvi)

### XVI.1 Smash lane

Put a short line of wooden crates on a readable straight or descent. Ride it slowly with a direction held and confirm the boxes break. Coast into the same line at cruise speed to check the rebound, then try a fast coast and an on-foot spin. Use the spacing to shape steering and recovery time.

### XVI.2 Board stomp chain
- **Engine**: a board landing on a lid is a stomp (2.87 m bounce, speed kept).
- **Recipe**: single crates (or 2-wide pairs) at equal height ≈ 6 u apart for cruise; the first
  reachable by a full ollie (1 crate high). End on a wooden arrow whose launch reaches a high reward.
- **Wrong approach**: charging smashes the first crate and breaks the chain; tap ollies fall short.

### XVI.3 One-way grind bridge
- **Engine**: rows ≥ 2 touching, equal tops, open lids grow edge rails; every crate ridden breaks.
- **Recipe**: a straight row of 4–8 crates floating at deck height across a pit; decks at both ends;
  entry by ollie catch or a snap from the deck edge (snap radius 2.1 m). Put the box value in the row.
  If the route returns, author the return (a far-end `!` that materialises a steel bridge, a portal,
  a separate rail).
- **Wrong approach**: on foot, walking the lids keeps the bridge (allowed); stomping them breaks the
  footing under you.
- **Verify**: grind at cruise and at 6 m/s; fall mid-way and confirm the checkpoint restores the row.

### XVI.4 Grind staircase
- **Engine**: grind-jump pop ≈ 2.4 m above the rail reaches a row one crate higher.
- **Recipe**: rows of ≥ 3 crates, each +1 u higher, offset so a plain grind-jump off one row's end
  lands on the next row's start; final row ends at a deck holding the reward. One-way by construction.

### XVI.5 Peel layers — a permanent rail under a consumable one
- **Engine**: only open lids form rails; breaking the top layer exposes the row beneath.
- **Recipe**: a steel row with a wood row stacked on it. First pass grinds the wood (pays crates);
  afterwards the steel row is a reusable rail one crate lower. (Alternating wood/steel in one row
  does **not** persist — the steel singles stop touching.)

### XVI.6 Switch grind
- **Engine**: a `!` inside a crate row is flipped by the grind-through and survives.
- **Recipe**: a row ending with a `!`; its outline group forms the next row or platform ahead, visible
  from the row. The line continues only if the rider grinds through the switch.

### XVI.7 Detonator row
- **Engine**: an explosive in a row detonates when reached; ≥ 6.5–7 m/s survives; blasts break
  crates within ≈ 3.35 m and kill enemies within ≈ 3.5 m.
- **Recipe**: 4–6 crates with a TNT second from the end; the target (a guarded crate cluster, an
  enemy on a ledge) within 3 m of the TNT, not on the row.

### XVI.8 Wood on a rail

Grinding through ordinary wood breaks it at any speed, even with a neutral stick. A grind-jump or a parallel rail gives the rider another way past. Use an avoidable explosive when the obstacle needs the player to solve a rail hazard.

### XVI.9 Rail pickups above and beside
- **Engine**: above — floating crates within grind-jump apex (≈ 2.4 m over the rail) break on contact
  or stomp; beside — a parallel crate row is itself a grind line, collected by a rail transfer. Under-rail
  hangs have been removed from the game, so do not place rail pickups that require hanging underneath a bar.
- **Recipe**: the first crate of each rail move sits where dodging the obstacle puts the rider; the
  test version sits just past the obstacle in the opposite posture.

### XVI.10 Explosive rail puzzles

- **Jump and re-grind.** Put TNT or Nitro on the rail. Show it before the take-off and leave enough
  rail beyond it to catch the grind again clear of the crate and any active blast.
- **Switch rails.** Give the rider room to transfer before contact. Make the second rail visible on
  approach and ride it through to the rejoin or exit.
- **Clear the line.** For example, place a reachable detonator before a Nitro-blocked rail and let the
  rider see what it clears. Test the sequence from the section's normal entry and after a retry.
- **Play the solution.** At the intended approach speeds, a rider must be able to see the
  cue, act in time and continue safely.

### XVI.11 Fuse kick
- **Engine**: a 3–12 m/s bump lights a 3 s fuse; the blast front (≈ 7.9 m/s) is slower than cruise.
- **Recipe**: TNT where approach speed is naturally low (after a turn, top of a climb) beside the
  thing it should clear; the exit line leads away from it.

### XVI.12 The tool speed destroys
- A side hit while steering, or a neutral coast at ≥ 8.5 m/s, smashes a wooden arrow. Landing on its lid from an ollie launches the rider
  3.77 m (5.92 m held).
- **Recipe**: wooden arrow on a fast line; reward crate whose lid is 4.7–4.9 m above the arrow's
  floor (5–7 m for the held launch) and beyond double-jump reach. Charging into it destroys the tool.

### XVI.13 Return-trip economy
- Consumable structures (XVI.3–XVI.5) remove the way back; if a room needs a return sweep, author the
  return explicitly and test it from the far end.

### XVI.14 Board or boots
- **Recipe**: rooms where the board solution (grind, smash) is fast and the on-foot solution (stomp
  chain, careful order) preserves tools or routes. The two costs must differ visibly.

## Part XVII — Skate × ground, hazard and enemy patterns

The recipes give the approach, the player's available action and how to verify it. Use gap recipes only for an explicitly requested new section or level built from scratch. [Footnote XVII](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-xvii)

Three engine facts drive every pattern here:

- **Contact with a live enemy on the board is a hit.** Only a stomp, a spin, a slide or timed
  invincibility defeats an enemy. Riding into one costs a life at any speed.
  Enemies on a skate line are therefore hazards with a counter, not obstacles to plough through.
- **The spin works on the ground, in the air, on a grind, on a rope and while hanging** (not while
  bailing). A skater can spin an enemy off a rail without leaving it.
- **A spun enemy is a projectile**: it is flung at 42 m/s and smashes any crate it hits. A stomped
  `grunt` leaves a carcass that a later spin flings the same way; a defeated ordinary `turtle`
  leaves a shell trampoline.

### XVII.1 Charge gap — "did you charge?"

- **Engine.** A full ollie covers 9.36 m from cruise (holding Jump accelerates 12 → 15.6 m/s),
  12.55 m from 18 m/s and 13.83 m at the 23 m/s charge maximum. Charging builds 9 m/s²: cruise to
  18 m/s takes ≈ 0.7 s and ≈ 10 m, cruise to 23 m/s ≈ 1.2 s and ≈ 21 m.
- **Recipe.** Gap 10.5–12 m edge to edge (9–10.5 u), level take-off and landing. A straight,
  empty run-up of ≥ 30 m in clear view, with nothing else to do on it. Landing ≥ 6 m deep and
  ≥ 5 m wide. Leave a grindable side lip along the direction of travel (XVII.2). Play the retry from the section checkpoint to check that the rider can set up the charge again (VI.1).
- **Wrong.** Under 9.5 m the gap is not a check; over 13.5 m it is impossible. A hazard on the
  run-up makes two demands at once. A run-up that turns hides the gap until it is too late to charge.
- **Verify.** In the browser, ride the gap at cruise without charging: it must fail (or catch the
  lip). Charge from the run-up start: it must clear with ≥ 1 m to spare.

### XVII.2 Edge save — a side lip along the landing

- **Engine.** Compare each ordinary platform or road edge with the local level spine or travel zone in the horizontal plane. Edges along travel grind in either direction. Exclude edges within 15° of perpendicular. The grind snap radius is 2.1 m. A player jumping on foot can grab a lip up to 2.4 m above their feet.
- **Recipe.** Give the landing an exposed side lip at least 6 m long along travel. Put it within snap range of a slightly short approach and keep it clear of crates and walls. An explicitly placed rail can author a crosswise grind. Use `edgeGrinding: false` for a deliberate whole-surface exception. Slippery traction does not change eligibility.
- **Wrong.** A landing flush with a wall, or an edge cluttered with decor, removes the save. A
  landing lip lower than the take-off by more than ≈ 2 m makes the save invisible.
- **Verify.** Jump the gap 1–2 m short on purpose and press Grind: the rider must catch the lip
  and ride it out onto the landing.

### XVII.3 Green wave — timed hazards phased for the approach speed

- **Engine.** A `crusher` (cycle 3.2 s by default) slams for 0.26 s, rests as a solid block for
  0.77 s and leaves ≈ 2.2 s of passable hang-and-rise. A `firetiki` warns for 1.25 s, then fires for
  1.8 s of its 7.8 s cycle. A `phasepad` is solid for one turn, `cycle / beats`. A rider at speed `v` reaches the
  `i`-th hazard of a row spaced `D` apart `i·D/v` seconds after the first.
- **Recipe.** For hazards whose `phase` is in seconds (crusher, firetiki), set
  `phase_i = phase_0 − i·D/v` (modulo the cycle) so each one is open as the rider arrives at the
  design speed: 12 m/s for a board at cruise, 9 m/s on foot. Example: three crushers 12 m apart for a
  cruising board, `cycle 3.2`, phases 0, −1.0, −2.0 (that is 0, 2.2, 1.2). Space them at least one
  beat apart (XV.12) so each one reads. Then break the wave once, at the test: the last hazard is
  phased half a cycle off, so a rider who learned "hold cruise" must brake or charge.
- **Wrong.** Random phases make a row unreadable at speed. A window shorter than the time needed
  to cross the hazard's footprint (`footprint / v` plus ≈ 0.3 s) cannot be passed. A wave tuned for
  cruise that starts after a forced speed change (a downhill, a speed pad) is out of phase.
- **Verify.** Ride the row at the design speed without braking: every hazard must be open. Ride it
  at charge maximum and at a walk: at least one must close, and the stopping floor before it must
  be visible.

### XVII.4 Bull alley — a telegraphed charge with a dodge pocket

- **Engine.** A `charger` notices you within 3.6 m of its lane and 2.5–26 m along it, plants for
  0.70 s, then dashes at 3.4 × its speed (10.2 m/s at the default 3 m/s) for up to 1.3 s or to its
  patrol end, untouchable and lethal, then stays dizzy and harmless for 1.1 s. The bull's body is
  ≈ 2.6 m wide.
- **Recipe.** Debut: a 10–12 m wide floor, the bull patrolling across it, a ledge or crate stack
  the player can stand on to watch one charge. Test: a lane 6–8 m wide with dodge pockets 3 m deep
  every 12–15 m (one dash length) along the bull's patrol. Reward: a crate cluster at the bull's
  patrol end, reached during the dizzy spell. On the board the skater can outrun a dash moving away
  at cruise (12 > 10.2 m/s) but not one coming toward them.
- **Wrong.** A bull on a narrow ledge over a pit makes the dash an unavoidable death. A bull whose
  patrol crosses a board line gives a rider at cruise 0.7 s of windup (about 8 m of travel), then a
  dash that closes at about 22 m/s: too little to read.
- **Verify.** Approach at a walk and at cruise from both directions; at each speed the windup must
  be visible before the dash can reach the player.

### XVII.5 Drone over the rail — spin from the grind

- **Engine.** A `floater` hovers 1.65 m above its base and swoops every 2.6 s when the player is
  within 12 m along and 6 m across, dipping to 0.35 m for 0.8 s. Stomping fails; any spin works,
  and the spin is available while grinding.
- **Recipe.** A straight rail 18–30 m long with a floater patrolling parallel to it at rail height,
  its patrol centred on the rail's middle. Teach it first over a floor beside the rail, then over
  the rail above a safe drop, then over a lethal gap. A crate the flung drone can hit (beside the
  rail's end) makes the spin pay.
- **Wrong.** A floater over a jump where the only counter is a jump-spin costs the jump. On a rail
  ridden faster than 18 m/s, the 2.6 s swoop cycle stretches over 47 m and the drone may never
  swoop in reach: either an empty encounter or a surprise.
- **Verify.** Grind the rail at cruise: the swoop must arrive while the rider is on it, and a spin
  must defeat the drone without unseating the rider.

### XVII.6 Cover crates — the sentry shoots only what it can see

- **Engine.** A `sentry` tracks for ≥ 1.3 s, charges for 0.55 s and fires a 10.5 m/s orb (range
  32 m) about every 2.7 s, but only along a clear line: walls, live crates and ground block both the
  aim and the shot.
- **Recipe.** Put a row of 2–3 crates (1 high on foot, 2 high on the board) between the sentry and
  the approach, 4–8 m in front of it. A spin, a steered board or a fast coast breaks the wooden cover, pays out and exposes the player. A steel crate is permanent cover. A route that
  breaks cover just after a shot (the 2.7 s cycle) reaches the sentry safely.
- **Wrong.** Cover the player cannot see from the approach is not a decision. A sentry facing a
  rail with no cover turns the rail into a shooting gallery.
- **Verify.** Stand behind the cover and confirm the sentry does not fire; break it and confirm it
  does.

### XVII.7 Shell spring — the turtle as a tool gap

- **Engine.** Defeating an ordinary `turtle` (Mossback)
  by spin or stomp leaves a shell whose belly is 1.40 m high. Landing on it bounces like an arrow
  crate: 3.77 m above the belly, **5.17 m above the floor**; with Jump held 7.32 m; with a double jump
  at the apex 6.91 m, or 9.05 m held. Stomping the live turtle already launches from the shell to the
  same 5.17 m. A later spin flings the shell away. Ghost skins recoil spins and leave no shell. For
  comparison, stomping a `grunt` bounces 2.67 m above its back (3.77 m above the floor).
- **Recipe.** As a height tool: a floating target whose underside is 5.6–7.4 m up beside the turtle's
  patrol (out of the floor double jump's 5.5 m head reach, inside the shell + double jump's 7.8 m);
  or a landing 7–8.5 m up reached only by a held shell bounce plus double jump (feet 9.05 m). As a
  gap tool: the turtle on the take-off side of a gap wider than 8 m, its shell bounce the only way
  across. Teach the shell bounce first on safe floor.
- **Wrong.** A turtle that can walk off its strip or into the gap removes the tool and soft-locks the
  route; give it terrain support or a short `range`. A height target low enough for a plain double
  jump makes the turtle decoration.
- **Verify.** Defeat the turtle with a spin and with a stomp; in both cases the shell must remain
  and the bounce must reach the target, and the target must be out of reach without it.

### XVII.8 Crumble run on the board — speed makes it easy, stopping kills

- **Engine.** A `crumble` pad shakes for 0.85 s after contact, then falls; it returns 10 s later.
  At cruise a skater covers 10 m during the shake.
- **Recipe.** A line of 3–6 crumble pads 3–5 m deep with 1–2.5 m gaps on foot, or one long
  crumble strip on the board. Fixed floors at both ends; the far one is a rest. On the board, add
  a single slow element (a turn, a crate to smash) only after the run has been ridden once clean.
- **Wrong.** A crumble pad as a teaching landing (the lesson and the clock arrive together). A
  crumble run ending in a gap that needs a charge: the run-up is collapsing.
- **Verify.** Walk it and ride it; a deliberate one-second stop anywhere must fall.

### XVII.9 Shelter chase — the boulder run in short legs

- **Engine.** `boulderChase` takes a `path`, `shelters` (entry/exit pairs), `speed`, per-leg
  `paces`, `headStart` and `openingDrop`, and can fork. On foot the hero runs 9 m/s; on the board
  cruise is 12 m/s and charge 23.
- **Recipe.** Legs of 10–20 s. Lane 1.3–1.5 × the boulder's diameter, so it can never be passed.
  Hazards that ask for a lateral move or a jump, never a stop (partial holes, half-width fences,
  full-width pits on the last leg). A shelter can bank a demanding leg (VI.1). Set the pace from the slowest
  required move: a leg with an on-foot jump sequence should be beatable at 8 m/s.
- **Wrong.** A boulder faster than the slowest required action is a coin toss. A hazard that needs
  a stop (a timing gate) inside a chase cannot be solved.
- **Verify.** Run every leg at the slowest legitimate speed with one mistake; the boulder must
  still not catch up before the shelter.

### XVII.10 Ferry and transfer — a mover under a grind line

- **Engine.** A `mover` is sinusoidal: period 2π / `speed` (10.5 s by default), peak deck speed
  `amp × speed`. A travelling `rail` moves the same way. A `ropeswing` anchor can travel.
- **Recipe.** A long gap crossed by a mover whose deck carries a short rail or a crate row; the
  skater grinds aboard, rides across and ollies off at the far end of the travel. Keep the deck's
  peak speed below ≈ 3 m/s for on-foot boarding; align the far end of travel with the landing.
- **Wrong.** A mover whose far end does not meet the landing turns the crossing into a blind jump.
  A deck that moves faster than walking speed throws a walking player off its edge.
- **Verify.** Board the mover at its slowest and fastest points of travel; both must be safe.

### XVII.11 Hurdle enemy — the frog and the low swing

- **Engine.** A `hopper` crouches 0.45 s and leaps ≈ 1.5 m high for ≈ 0.7 s; it can be stomped only
  on the ground. A `spinner` is out 2.2 s and in 1.35 s, up to 3.76 m across with open blades. A board ollie at
  cruise peaks at 1.78 m and covers 9.4 m.
- **Recipe.** A hopper on a board line is a timed hurdle: ollie over it while it crouches, or spin
  it in the air. A spinner on a 6–8 m wide lane is a gate: pass beside it while it is in, or spin
  it during the 1.35 s window.
- **Wrong.** A hopper whose leap carries it into the landing zone of a required jump turns two
  readable things into one unreadable one.
- **Verify.** Pass the hurdle at cruise ten times with only its telegraph to go on.

### XVII.12 Pinball line — enemies as projectiles into crates

- **Engine.** A spun enemy flies at 42 m/s and smashes crates it hits; a stomped `grunt` leaves a
  carcass a later spin flings the same way.
- **Recipe.** A `grunt` patrolling 3–6 m in front of a crate cluster the player cannot otherwise
  reach (behind a gap, on a ledge). Spinning the grunt toward the cluster breaks it from a distance;
  stomping first and flinging the carcass is the careful version. Use it for optional crates only.
- **Wrong.** Making the fling the only way to finish the all-box route: aiming is hard to read.
- **Verify.** From the patrol's near end, a spin toward the cluster must break at least one crate.

## Part XVIII — Reviewing a layout

Play the clear route and the all-box route. Look for strings of single pickups with no steering or timing decision, arrows with nothing to reach, accidental crate rails, and rewards that a fast line makes unreachable. Fix the named problem in the section. A crate count cannot tell you where a player should restart.

For a new section or level commissioned from scratch, also ride or run any required crossing at its intended entry speed. Check the far landing, the next action and the retry. For a change to an existing layout, use the specific checks for the requested work.

## Part XIX — Authoring recipes

[Footnote XIX](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-xix)

Component format (see `CustomComponent` in `src/level.ts`): a crate is
`{t:'crate', kind, p:[x, bottomY, z]}` with `kind` one of `wood, life, multihit,
bouncy, metalbounce, metal, tnt, nitro, bang, nitrobang`; `outline:true` makes it a ghost until a
`bang` with the same `grp` is hit; `nm` names it for the editor. Positions are on the **0.96 grid**
and touching formations are enlarged ×1.2 about their own centre at build time — so an authored row
of six (5.76 m) builds 6.91 m long, and pits sized for a bridge must use the enlarged length.
Corridors run toward −Z; the floor top is `y = 0` in these snippets. Every recipe ends with the
check it must pass; no recipe is finished until that check has been run in the full game at MAX/native.

### XIX.1 Crate recipes

**R1 · Sandwich (A1, III.2).** Two multi-hit crates, the upper floating; each stomp and each
head-bonk pays. Two variants, because the double jump changes what strands the lid:
```js
// Payout sandwich: lid underside 3.15 m — a plain jump from the base bonks it.
{t:'crate', kind:'multihit', p:[0, 0,    -20], nm:'Sandwich base'},
{t:'crate', kind:'multihit', p:[0, 3.15, -20], nm:'Sandwich lid'},
// "Lower last" sandwich: lid underside 6.0 m — reachable only by bounce + double jump from the
// base (head ≈ 6.7 m); with the base gone the floor double jump (head ≈ 5.5 m) falls short.
{t:'crate', kind:'multihit', p:[8, 0,   -20], nm:'Base: break it last'},
{t:'crate', kind:'multihit', p:[8, 6.0, -20], nm:'Lid: stranded if the base goes first'},
```
Check: the payout loop works by plain jumps (variant 1) or double jumps (variant 2); in variant 2,
breaking the base first leaves the lid unreachable.

**R2 · Arrow tool gate (A4, XV.2).** The floating reward needs the arrow; no plain crate within
stomping range (a stomp + double jump head-reaches ≈ 6.7 m).
```js
{t:'crate', kind:'bouncy', p:[0, 0,   -40], nm:'Arrow: the tool'},
{t:'crate', kind:'life',   p:[0, 6.5, -40], nm:'Reward: arrow + double jump (head ≈ 7.6 m)'},
// Held-arrow variant: underside 8.5 m (held bounce + double jump ≈ 9.7 m; plain arrow + double ≈ 7.6 m)
```
Check: floor double jump fails; a plain arrow bounce alone fails (head ≈ 5.8 m); arrow + double jump
succeeds; breaking the arrow first loses the life. Data-built levels do not get the engine's automatic
partner crate above an arrow — place it explicitly.

**R3 · One-shot height budget (A1, VII.A).** Every stomp breaks the crate under it and lowers the
stack, so a wood stack is a height budget spent from the top. The target needs the *first* stomp on
the intact stack plus a double jump.
```js
{t:'crate', kind:'wood',    p:[0, 0,    -60]},
{t:'crate', kind:'wood',    p:[0, 0.96, -60]},
{t:'crate', kind:'wood',    p:[0, 1.92, -60], nm:'Top: stomp this once, then double jump'},
{t:'crate', kind:'wood', p:[0, 8.4,  -60], nm:'Target: head reach 9.0 m from the intact top'},
// Forgiving variant: make the top crate multihit (five stomps from the same 3.46 m lid).
```
Check: stomp + double jump from the intact top (lid 3.46 m, head ≈ 9.0 m) breaks the target; any earlier
spin (the column settles to a 2.30 m lid, head ≈ 7.8 m) or a stomp without the double jump loses it.
After each stomp the remaining support is lower. Test whether the overhead target is still reachable after a premature spin.

**R4 · TNT clearer with a reward to take first (V.1, B3).** Put a life crate within range of a TNT stack that clears a guard.
The player must collect the life before the blast.
```js
{t:'crate', kind:'tnt',  p:[0,    0,    -80]},
{t:'crate', kind:'tnt',  p:[0,    0.96, -80], nm:'Lit by stomping from the enemy bounce'},
{t:'crate', kind:'life', p:[1.92, 0,    -80], nm:'Inside the 3.35 m blast: take it before the TNT goes off'},
// enemy patrol 2-3 m in front; refuge platform >= 3.5 m from the TNT centre
```
Light the fuse and retreat. Check that the blast clears the enemy and counts the life crate without awarding a life.
Try again and collect the life first. Make sure the player can reach it without touching the TNT.

**R5 · Nitro frame (IV.8, B8).** A single reward approachable only from the open side.
```js
{t:'crate', kind:'wood', p:[0,     0, -100]},
{t:'crate', kind:'nitro',   p:[-1.92, 0, -100]},
{t:'crate', kind:'nitro',   p:[ 1.92, 0, -100]},
{t:'crate', kind:'nitro',   p:[0,     0, -101.92]},
```
Check that a front spin breaks the wood without touching Nitro. A slam or a sideways spin kills. Place
the level's `nitrobang` near the gate so these three Nitro are credited at the end.

**R6 · Switch-built crate bridge (C1, XVI.6).** A switch at the near edge materialises a crate row over
a pit; the row is footing on foot and a consumable grind line on the board.
```js
{t:'crate', kind:'bang', p:[0, 0, -118], grp:41, nm:'Bridge switch'},
...[0,1,2,3,4,5].map(i => ({t:'crate', kind:'wood', outline:true, grp:41,
     p:[0, -0.2, -121 - i*0.96], nm:`Bridge ${i + 1}`})),
{t:'pit', p:[0, -2, -123.5], s:[3, 1, 8.5]},   // sized for the enlarged row (≈ 6.9 m)
```
Check: before the switch the pit is impassable; after it the row is real; grinding it consumes it,
so if the route returns, author the return.

**R7 · One-way grind bridge (XVI.3).** A row floating over a pit at ollie-catch height between decks.
```js
{t:'platform', p:[0, -0.5, -134], s:[6, 1, 6]},                    // near deck, top y = 0
...[0,1,2,3,4,5,6].map(i => ({t:'crate', kind:'wood', p:[0, 0, -138.5 - i*0.96]})),
{t:'platform', p:[0, -0.5, -150], s:[6, 1, 6]},                    // far deck
{t:'pit', p:[0, -3, -142], s:[6, 1, 9]},
```
Check: a cruise-speed ollie catch grinds the whole row (all crates counted); a 6 m/s catch still
completes it; falling mid-way and respawning restores it; on foot the lids can be walked.

**R8 · Smash lane on a descent (XVI.1).**
```js
// on a >= 10 % descent after a straight where charge reaches >= 18 m/s
{t:'crate', kind:'wood',    p:[0,   ySlope(0),  -200]},
{t:'crate', kind:'wood', p:[0.8, ySlope(6),  -206]},
{t:'crate', kind:'wood',    p:[0,   ySlope(12), -212]},
```
Check the first crate with a slow steered board, a neutral cruise and a fast coast. Hold a direction to smash the whole line. On foot, spin the crates.

**R9 · Detonator row (XVI.7).**
```js
...['wood','wood','wood','tnt','wood'].map((kind, i) => ({t:'crate', kind, p:[0, 0, -230 - i*0.96]})),
{t:'crate', kind:'life', p:[2.5, 1.0, -233.8], nm:'Guarded target within 3 m of the TNT: take it first'},
```
Check: a cruise grind survives, and the blast breaks the target, which counts but loses its life: the
life is the player's only if they take it before grinding the row. A 5 m/s catch dies; a spin from the
deck fires the TNT early (decide whether the target should survive that).

**R10 · A crate group around an existing section checkpoint (VI.1, IV.6).**
```js
{t:'crate', kind:'wood', p:[-1.2, 0, -300]},
{t:'checkpoint',         p:[ 0,   0, -306]},
{t:'crate', kind:'wood', p:[ 1.2, 0, -312]},
```
Check: the line that collects both crates also breaks the checkpoint; no checkpoint on a rail.

**R11 · Count trap at an attractor (IV.7).**
```js
{t:'checkpoint',            p:[0,   0, -400]},
{t:'crate', kind:'wood', p:[2.5, 0, -397], nm:'Behind the checkpoint, toward the camera'},
```
Check: visible when the player turns; not visible in the default forward framing; counted.

### XIX.2 Geometry, hazard and enemy recipes

Use the gap examples only for an explicit new-section or new-level brief. Other examples demonstrate one possible encounter.

The snippets below use two helpers so that gaps and floors stay aligned. Corridors run toward −Z,
the floor top is `y = 0`, a `platform`'s `p` is its centre, a `pit` is the death volume under a gap,
and an enemy patrols across the lane (X) unless `yaw: 90` turns it along the lane (Z).

```js
// zNear = the edge you arrive at; len/width are measured along travel (toward -Z).
const floor = (zNear, len, w = 10, x = 0, top = 0) =>
  ({t:'platform', p:[x, top - 0.5, zNear - len / 2], s:[w, 1, len]});
const pitGap = (zNear, width, w = 10, x = 0) =>
  ({t:'pit', p:[x, -4, zNear - width / 2], s:[w, 1, width]});
```

**RG1 · Optional gap ladder (X.6).** A four-beat example for a new section built from scratch.
```js
floor(0, 20),                                   // safe start
{t:'platform', p:[0, -1.1, -21], s:[10, 1, 2]}, // 1 · a 0.6 m trench that cannot kill
floor(-22, 12),
pitGap(-34, 3, 5, -2.5), floor(-34, 3, 5, 2.5), // 2 · a hole on the left half; the right half stays floor
floor(-37, 12),                                 // practice runway, 12 m
pitGap(-49, 3.5), floor(-52.5, 12),             // 3 · full-width plain gap, 3.5 m (3 u)
pitGap(-64.5, 3.5), floor(-68, 5),              // 4 · the same gap onto a 5 m landing…
{t:'enemy', foe:'grunt', p:[0, 0, -70.5], range:3, speed:2.5, nm:'…with a crab on it'},
floor(-73, 14),                                 // rest, then the checkpoint
{t:'checkpoint', p:[0, 0, -80]},
```
Check: beats 1–2 cannot kill a player who stays on the line; beat 3 kills only a player who stops
at the edge; beat 4 punishes landing on the crab without a spin. Width never rises above the plain
band (XV.9); only the coupling changes.

**RG2 · Hazard debut, then the green wave (XII.2, XVII.3).** A crusher first over solid floor with a
watching spot, then a phased pair, then combined with a gap on its far bank.
```js
floor(-90, 60),                                                         // no pit under any of the first three
{t:'crusher', p:[0, 0, -103], s:[4, 3, 3], cycle:3.2, phase:0,    nm:'Debut: watched from the 11 m of floor in front'},
{t:'crusher', p:[0, 0, -121], s:[4, 3, 3], cycle:3.2, phase:0,    nm:'Pair 1'},
{t:'crusher', p:[0, 0, -133], s:[4, 3, 3], cycle:3.2, phase:1.87, nm:'Pair 2: 12 m later = 1.33 s at 9 m/s'},
pitGap(-150, 3), floor(-153, 10),
{t:'crusher', p:[0, 0, -156], s:[4, 3, 3], cycle:3.2, phase:0,    nm:'Far bank: start when it rises'},
```
Check: at 9 m/s the pair is open for a player who goes as pair 1 opens; standing on the 8 m floor
shows a full cycle before the first crusher; the far-bank crusher is the first one with a gap in front
of it, after three without.

**RG3 · Enemy debut ladder (XIII.2–XIII.3).** One kind, four placements.
```js
floor(-170, 14),
{t:'enemy', foe:'spiker', p:[0, 0, -177], range:4, speed:2.5, nm:'1 · Alone on a 14 m floor'},
floor(-184, 10),
{t:'enemy', foe:'spiker', p:[0, 0, -191], range:4, speed:3, nm:'2 · Patrols across the take-off'},
pitGap(-194, 3.5), floor(-197.5, 4),
{t:'enemy', foe:'spiker', p:[0, 0, -199.5], range:1.5, speed:2, nm:'3 · Occupied 4 m landing: spin before landing'},
floor(-201.5, 16),
{t:'enemy', foe:'spiker', p:[-2, 0, -208], range:3, speed:3, nm:'4 · Mixed counters…'},
{t:'enemy', foe:'grunt',  p:[ 2, 0, -212], range:3, speed:3, nm:'…stompable beside unstompable'},
```
Check: beat 1 can be passed or spun; beat 3 punishes a stomp; beat 4 punishes a player who stomps
everything. Do not put beat 3 within one beat (XV.12) of a new hazard.

**RG4 · Timed stepping stones with a skill bypass (IX.3, XI.3).** Three phase pads taking turns up
the line, one every 1.33 s; the double jump can skip the middle pad.
```js
floor(-230, 10),
{t:'phasepad', p:[0, 0, -241.5], s:[3, 0.6, 3], cycle:4, beats:3,         nm:'Pad 1'},
{t:'phasepad', p:[0, 0, -246.5], s:[3, 0.6, 3], cycle:4, beats:3, beat:1, nm:'Pad 2 (as pad 1 goes)'},
{t:'phasepad', p:[0, 0, -251.5], s:[3, 0.6, 3], cycle:4, beats:3, beat:2, nm:'Pad 3 (as pad 2 goes)'},
pitGap(-240, 13), floor(-253, 10),
```
Pads on one clock hand over in the same frame, so each hop is thrown just before a swap and lands
just after it. Check: hopping pad to pad across each swap works; skipping pad 2 is a 7 m double-jump
gap (XV.9 double band) from pad 1's turn to pad 3's; every pad's outline gathers for 0.9 s before it
goes, and the ghost due next fills in over the same 0.9 s.

**RG5 · Section beat template (XIV.1).** One possible section, with distances for this hero.

| Beat | Content | Length at 9 m/s on foot | At 12 m/s on the board |
|---|---|---|---|
| Open | safe floor, one teaching crate cluster | ≥ 18 m (2 s) | ≥ 24 m |
| Teach | the section's new element alone, a place to watch it | 15–25 m | 25–35 m |
| Practice | the element plus a plain gap or a familiar enemy | 25–40 m | 35–50 m |
| Rest | fixed floor, nothing timed, often a reward | ≥ 13 m (1.5 s) | ≥ 18 m |
| Test | the element coupled to the hardest gap or enemy, 3–5 jumps | 30–50 m | 40–70 m |
| Section restart, when warranted (VI.1) | stable floor ≥ 6 m deep | — | — |

Give the section one principal new demand.

**RG6 · Shelter chase leg (XVII.9).** A boulder pursuit cut into legs by shelters.
```js
// level data, not a component
boulderChase: {
  path: [[0, 0, -300], [0, 0, -420], [0, 0, -560]], // one camera/floor spine
  radius: 2.6, speed: 8, paces: [8, 8.5], headStart: 10,
  shelters: [{entry: [0, 0, -410], exit: [0, 0, -432]}], // a checkpoint lives inside
},
```
The engine rejects the whole level if the chase breaks its limits (`validBoulderChase` in
`src/boulderChase.ts`): radius 1–12 m, speed and every pace 2–35 m/s, one pace per leg
(`shelters + 1`), `headStart` from 2 × radius + 4 m to 100 m, a path longer than twice the head
start, and each shelter 18–480 m long along the path, starting ≥ 3 × radius + 30 m after the previous
shelter (or the path start) and ending ≥ 3 × radius + 20 m before the path's end, or before the
`brink`. A long shelter holds a whole scene without a boulder. How each boulder arrives (`releases`),
how its pace changes on the way (`paceKeys`), the camera (`shots`) and what comes down on the way
(`cue`) are level data too: see `docs/LEVEL_FILE_FORMAT.md`.
Lane 7–8 m wide (1.3–1.5 × the 5.2 m diameter), hazards that ask for a lateral step or a jump and
never a stop. Check: run each leg at 8 m/s with one mistake; the boulder must not reach the
shelter first. On the board use paces above cruise. Paces of 23–30 m/s require the rider to charge.

**RG7 · Board slalom lane (VIII, XV.12).** Decisions spaced one beat apart at cruise.
```js
floor(-600, 112, 12),                                                     // 12 m lane
{t:'crate', kind:'nitro', p:[-2.88, 0, -620]}, {t:'crate', kind:'nitro', p:[-3.84, 0, -620]}, // wall left: go right
{t:'speedpad', p:[3, 0, -646], s:[3, 0.2, 4]},                            // reward on the right, 26 m later
{t:'enemy', foe:'hopper', p:[0, 0, -672], range:3, speed:3, nm:'Timed hurdle 26 m later'},
pitGap(-712, 10.5, 12), floor(-722.5, 30, 12),                            // charge gap (XVII.1) after a 40 m empty straight
```
Check: at cruise each decision is visible for ≥ 1.5 s before it arrives; the charge gap fails at
cruise and clears charged; nothing sits on the 40 m run-up.

**RG8 · Vertical climb finale (XI.1).** 12–20 jumps on ≈ 2.3 m tiers with a stable
tier every 2–3 jumps.
```js
for (let i = 0; i < 12; i++) {
  const stable = i % 3 === 2;
  add(stable ? floor(-760 - i * 4, 4, 8, 0, 2.3 * (i + 1))   // stable tier: 4 m deep, 8 m wide
             : {t:'crumble', p:[0, 2.3 * (i + 1), -762 - i * 4], s:[3, 0.5, 3]}); // 2.3 m up each time
}
```
A 2.3 m rise is a full jump on foot (apex 2.85 m) with margin; do not exceed 2.6 m per tier.
Check: the climb can stop on every third tier; a player who waits on a crumble tier falls one tier,
never to the bottom (put fixed floor under the lower half).

## Part XX — Review checklist

Use the checks that apply to the requested work. Read or apply gap-design checks only when the
user explicitly asks for a new section or level from scratch. This includes gap items in mixed
geometry checks below.

**Per cluster**
- [ ] It has one named job (Part 0, law 3) and the job is legible from where the player first sees it.
- [ ] Its shape matches the job (III.1); it is not a lone crate unless the job is a steering target,
  landing marker or hidden pickup.
- [ ] Heights are re-measured (XV.2): no "gate" that a double jump or head-bonk defeats.
- [ ] If order matters, the tempting wrong order was played and costs what the design intends.
- [ ] Explosives have a job (V.1–V.2) and a refuge outside 3.25 m of every blast centre.
- [ ] Any crate row is an intended grind line or deliberately broken up (XV.5).
- [ ] Each crate on a fast board line or grind rail has an intended effect at approach speed
  (XV.4, XV.6). For explosive rail puzzles, ride the intended solution through to recovery (XVI.10).

**Per section (checkpoint to checkpoint)**
- [ ] Each checkpoint marks a meaningful section boundary or a challenging stretch of platforming.
  Miss near the end of the stretch and retry from its checkpoint to check the amount of replay (VI.1).
- [ ] For a new crate behaviour, review its introduction and later combinations (VI.2).
- [ ] Lives reward an optional risk (IV.8).
- [ ] Timing corridors carry no crates or one per safe window (IV.4).

**Per level**
- [ ] The clear route and the all-box route are both designed; their difference is visible (VI.4).
- [ ] Teaching order follows VI.2: vocabulary first, tools and explosives in the first third, tests
  and count traps mid-route, switch structures in the second half, green `!` last.
- [ ] Optional routes hold the hard recombinations; whether the all-box goal needs the no-death route
  is a stated decision (default: it does not).
- [ ] Every arrow has a target; every multi-hit crate supports something; every switch's outlines are
  visible (or deliberately hidden with a signpost).
- [ ] Count traps sit at attractors (IV.7), not in arbitrary corners.
- [ ] Fast lines have clear boost gates. For any on-rail explosive, a rider can see and
  complete a jump and re-grind, a mid-grind rail switch, or a puzzle that clears the line (VIII.1).
- [ ] `node tools/crate-placement-report.mjs --levels <id> --json <scratch>/crates.json --md <scratch>/crates.md`
  (without `--json` and `--md` it overwrites the committed audit) shows mean cluster size ≥ 2.5, single
  crates ≤ 20 % of counted crates, and a reachable target for each arrow.
- [ ] `npm run check:levels`, `npm run build`, and a full-render browser pass at MAX/native with
  no console errors; checkpoint restore tested after every irreversible crate puzzle.

**Per gap · only for a new section or level built from scratch at the user's request**
- [ ] Its width sits in the band for its intended move (XV.9), measured edge to edge at the real take-off
  and landing heights; a gap that needs a specific move was crossed in the browser at the slowest
  legitimate speed.
- [ ] Its difficulty is named: the coupling (landing occupant, cycle, footing timer, pursuer, low ceiling,
  speed demand), or why it is a step or plain gap (law 20).
- [ ] Landing depth fits the role: coupled 2.5–4.5 m, teaching ≥ 6 m, checkpoint floor ≥ 6 m; a planned grind save has a clear side lip along travel (XVII.2).
- [ ] Committed jumps have run-up: ≥ 3.5 m of flat floor on foot; ≥ 30 m of clear straight before a board
  charge gap (XVII.1).
- [ ] Failure costs what is intended (death, lower route, bonus exit, delay), and respawn returns the player
  before the gap.

**Per hazard**
- [ ] Its telegraph is visible on approach and has contrast against the hero and the ground.
- [ ] Its window is passable: footprint ÷ speed + 0.3 s fits inside the window at every speed the line
  allows; a row is phased for the approach speed (XVII.3) with the right `phase` unit (XV.11).
- [ ] Crumble warnings are ≥ 0.5 s; no lethal hazard sits within one beat after a new enemy or explosive
  lesson.
- [ ] "Keep moving" and "wait" do not share a stretch, except at a deliberate peak beat.
- [ ] A deck that is stepped onto reaches the floor's edge (a walker under 6 m/s is held at a lethal brink),
  and nothing a walker passes under is lower than 2.6 m (XV.11).

**Per enemy**
- [ ] Its placement climbs one rung per appearance (XIII.3), and its role is named.
- [ ] Its counter is readable at the approach speed: a charger's windup is visible before the dash can
  arrive; a floater swoops while the rider is on its rail (XVII.4–XVII.5).
- [ ] On a board line it is a hazard with a counter (contact is a hit), never a surprise at cruise.
- [ ] A `sentry` cannot see a checkpoint: it sees 32 m in front of it AND behind (a wall at its back; a
  hole 1.6 m deep is cover on one line: XV.11).
- [ ] A tool enemy (turtle shell, crab carcass, enemy step) cannot walk off its strip, and losing it never
  soft-locks the route.

**Per section (geometry)**
- [ ] One new element and about 9 beats (6–12); no main-line stretch longer than one beat (13.5–18 m on foot,
  24–36 m at cruise) without a beat, unless it is a declared breather.
- [ ] Jump runs of 3–5 with a rest one beat long; no-stop runs only from footing or a pursuer; every timed
  run has a fast line.
- [ ] Fail late in the hardest stretch and check what the player has to repeat (VI.1).
- [ ] Any camera-mode change happens at a one-way transition, and the camera shows the
  axis being tested.
- [ ] A side-on pipe that must be read at a glance is about 12 m lip to lip (in frame from its near lip)
  and is left by a pop-out onto a deck (which lands on the board at about 4.5 m/s, with ≥ 7 m of deck
  and floor to brake or roll on) or by a transfer into another pipe; an exit
  that arrives fast (a rail, an open ramp) lands in another pipe or on a clear floor that ends in a
  gate or a pipe, never a step (XV.14).
- [ ] A long balance rail has a readable approach. Play its retry when choosing the section's
  checkpoint (VI.1, XV.14).
- [ ] On a one-line stretch a stack of boxes stands ≥ 9 m back from a brink or a timed footing, a
  hovering enemy ≥ 10 m, and every place to wait has ≥ 4 m of fixed floor (XV.14).
- [ ] No step on an on-foot route is taller than 1.6 m unless it is meant to be caught out of a jump, and
  a lip meant to be caught has more than the skater's reach (2.55 m) of drop under it: on foot nothing
  lower is hung from, from the ground or in the air (XV.3). A rider who arrives on the board goes up such
  a step with the board where it is within the board-ledge envelope (XV.3).
- [ ] Every side-scroll stretch reads left to right (owner's rule, November 2026): its travel zone heads
  east (`dir: 'E'`), any fixed side view over it looks from the south, and bonus rounds run toward +X. A
  route that doubles back plays the westward leg into the screen, never side-on.
  `node tools/test-side-scroll-direction.mjs` (in `check:levels`) checks every built-in level.

**Per level (geometry)**
- [ ] One hazard family (two at most) climbs debut → repeat → invert → combine; each enemy kind climbs its
  placement ladder.
- [ ] The main line is channelled; width serves arenas and optional routes; chokes sit before mode changes
  and in the finale.
- [ ] `node tools/level-geometry-report.mjs --levels <id> --json <scratch>/geo.json --md <scratch>/geo.md` (without
  `--json` and `--md` it overwrites the committed audit) reports crumble warnings of at least 0.5 s.
  On a requested new build, also review required crossings against the measured reach and available aids.
