# Gameplay Design Bible footnotes

The numbered notes correspond to parts of the [Gameplay Design Bible](GAMEPLAY_DESIGN_BIBLE.md). They record observations from the reference games, the campaign audit at the time it was run, and the conditions of engine measurements. The main guide holds the current authoring decisions. Consult gap research only for an explicit request to create a section or level from scratch.

| Reference | Notes |
|---|---|
| Sources, counts and limits | [I](#note-i) · [Level map index](#level-map-index) · [Design-function tags](#design-function-tags) |
| Crates, rewards, checkpoints and riding lines | [II](#note-ii) · [III](#note-iii) · [IV](#note-iv) · [V](#note-v) · [VI](#note-vi) · [VII](#note-vii) · [VIII](#note-viii) |
| Footing, gaps, hazards, enemies and section flow | [IX](#note-ix) · [X](#note-x) · [XI](#note-xi) · [XII](#note-xii) · [XIII](#note-xiii) · [XIV](#note-xiv) |
| Movement measurements, skate examples and campaign audit | [XV](#note-xv) · [XVI](#note-xvi) · [XVII](#note-xvii) · [XVIII](#note-xviii) · [XIX](#note-xix) |

## Note I

**Sources, counts and limits**

### I.1 What was studied

36 levels were mapped crate by crate — every cluster, gap, enemy, checkpoint, bonus round and
secret/gem/death route — with a citation per cluster and a design rationale for each:

| Game | Levels mapped | Primary sources |
|---|---|---|
| Crash Bandicoot 2 (1997) | 15: Turtle Woods, Snow Go, Hang Eight, Crash Dash, Snow Biz, Air Crash, Bear It, The Eel Deal, Bear Down, Road to Ruin, Hangin' Out, Diggin' It, Cold Hard Crash, Ruination, Piston It Away | Famitsu *Exciting Perfect Guide* (isometric maps drawing every box, stage box counts, perfect-gem pages); Dimension Publishing official guide (numbered screenshot walkthrough) |
| Crash Bandicoot 3 (1998) | 12: Toad Village, Orient Express, Bone Yard, Makin' Waves, Gee Wiz, Hang 'em High, Tomb Time, Dino Might!, Sphynxinator, Future Frenzy, Tomb Wader, Gone Tomorrow | Famitsu tour guide (route maps, cumulative box counts at every checkpoint, time-trial route pages); Prima official guide |
| Crash Bandicoot 4 (2020) | 9: Rude Awakening, A Real Grind, Crash Compactor, Jetboard Jetty, Draggin' On, Off-Balance, Snow Way Out, Bears Repeating, Stowing Away | Gameranx per-level crate guides (running tallies at every checkpoint) and frames from a completionist longplay hosted on archive.org |

Each map lives in [`docs/crate-bible/levels/`](crate-bible/levels/) with a machine-readable twin in
[the archived data directory](https://github.com/kiranmatthews/Prototype-Fork/tree/9df65927eeac4909995c30e2f587e4a136577ecb/docs/crate-bible/data); the folder [README](crate-bible/README.md) gives the
schema and citation codes. Cross-level numbers in the notes come from
[`STATS.md`](crate-bible/STATS.md) (`node tools/crate-bible-stats.mjs`). Game-wide Crash 2 totals
come from all 27 stage headers ([`c2-stage-counts.json`](https://github.com/kiranmatthews/Prototype-Fork/blob/9df65927eeac4909995c30e2f587e4a136577ecb/docs/crate-bible/data/c2-stage-counts.json)).
Engine facts come from the real Player/Level ([`skate-crate-probe.json`](https://github.com/kiranmatthews/Prototype-Fork/blob/9df65927eeac4909995c30e2f587e4a136577ecb/docs/crate-bible/data/skate-crate-probe.json),
`node tools/probe-crate-skate-rules.mjs`). The current game was audited level by level
([`CURRENT_GAME_AUDIT.md`](crate-bible/CURRENT_GAME_AUDIT.md), `node tools/crate-placement-report.mjs`).

### I.2 Method and limits

- No commercial game was played. Maps were transcribed from period guides and a public longplay in
  our own words; no scans or frames are stored in the repository.
- Every cluster records what was **observed** (with a confidence) separately from **why** it is
  there (design inference). The why is ours, not the developers'.
- Totals reconcile with the guides' own counts in most levels; where they do not (Bear It 45/48,
  Snow Biz, Cold Hard Crash, Hangin' Out, Diggin' It, Snow Go's wall), the level file says exactly
  where the gap is instead of forcing it. Crash 4 crate *types* are sometimes unreadable at 480p and
  recorded as `unknown`; their positions and counts are still tallied.
- Positions are relative (route order, lane, above/below, crate widths). Crash's own metres were
  never measured; Part XV re-derives every distance in this engine instead.
- The earlier [platformer puzzle dossier](PLATFORMER_PUZZLE_RESEARCH.md) (11 case studies, other
  platformers) remains valid; this bible supersedes it for Crash crate placement.

### I.3 Game-wide numbers

| Measure | Crash 2 (27 stages, guide headers) | Mapped Crash 2 / 3 / 4 levels |
|---|---|---|
| Boxes per stage | mean 70 (39–155) | 42–196 per level |
| Off the normal course (bonus, secret, gem, death routes) | **37 %** (703 of 1,878) | often 30–70 % per level |
| Boxes per checkpoint (whole stage) | ≈ 20 | — |
| Main-route crates between checkpoints (median) | — | **10 / 12 / 11** |
| Mean crates per cluster | — | **3.0 / 2.5 / 3.2** |
| Single crates: share of clusters / share of crates | — | 34 / 39 / 46 % of clusters, **12 / 16 / 17 % of crates** |
| Clusters containing TNT or Nitro | — | 23 / 16 / 19 % (43–45 % of them also hold rewards) |
| Nitro as share of crates (known types) | — | 17 / 9 / 17 % (they count toward the gem) |
| Life crates | 41 in 27 stages; more than half off the normal course | — |
| Aku crates | 37 in 27 stages; none on the bear/jetpack vehicle stages | — |

Crash 3's own stage table adds: bonus rounds exist on 15 of 32 stages and on none of its vehicle
stages; death routes (skull platforms, no-death runs only) on three; colored-gem secret routes on
seven.

### I.4 The geometry pass and the developers' own words

A second pass re-read the same sources for every level's ground and threats and extended each level
map with a "Geometry, obstacles and enemies" block and matching JSON records (schema in the folder
[README](crate-bible/README.md)): **1,035 platforms, 571 gaps, 296 jump sequences, 401 obstacles
and 416 enemy records in 254 sections**, each with an observation, a reason and a citation. They are
aggregated in [`GEOMETRY_STATS.md`](crate-bible/GEOMETRY_STATS.md) (`node tools/crate-bible-geometry-stats.mjs`).

- Sizes and widths are estimated in crates against crates visible in the same drawing or screenshot
  (Famitsu maps are stylised, so numbers come from screenshots and topology from maps). Treat every width
  as a range; the files give a confidence for each.
- Cycles are given in seconds only where a guide's on-screen timer or timestamped longplay frames measure
  them; most timing is qualitative (slow, medium, fast; "one beat per jump").
- The statistics fold free-text records into classes with patterns in the script; about 1 % stays
  unclassified. Percentages are a guide to proportions, not measurements.
- The pass corrected a few first-wave readings without rewriting the crate content: Turtle Woods has three
  rat pits with 2 + 4 + 4 moles; Snow Go's outline staircase floats over floor, not spikes; Bears
  Repeating's S3 discs are spinning lifts; Hangin' Out's S4 is a walking catwalk; several Crash 3 robot
  labels were wrong (each file lists its corrections under its open questions).

[`DEVELOPER_EVIDENCE.md`](crate-bible/DEVELOPER_EVIDENCE.md) collects 114 public statements by Naughty Dog,
Mark Cerny, Vicarious Visions and Toys for Bob on level structure, gaps, hazards, enemies, camera,
checkpoints, crates and testing, labelled by how direct they are. This bible cites its principles where
they support or qualify a finding and keeps them apart from what the maps measure: almost nothing
first-hand survives about Crash 2 or 3 level design, and no developer published gap spacings.

The current game's ground was audited too: [`CURRENT_GAME_GEOMETRY_AUDIT.md`](crate-bible/CURRENT_GAME_GEOMETRY_AUDIT.md)
(`node tools/level-geometry-report.mjs`) walks every campaign course along its route and records gaps,
landings, hazards, enemies and beats (Part XVIII).

## Note II

**Crate types and their observed use**

A crate type is a *verb* the player must choose. The series adds types slowly and gives each a
small, stable set of jobs. Shares are of mapped crates whose type was read (Crash 2 / 3); Crash 4
figures are shares of its known types (its 480p frames leave some crates `unknown`).

| Crash type | Behaviour | Jobs it does in the maps | Share C2 / C3 | This game's kind |
|---|---|---|---|---|
| Wood | breaks to any attack or stomp; 1–8 fruit | rhythm on the line, walls to break through, stepping stones, supports under targets | 33 % / 36 % | `wood` (63 % of this game's solid crates) |
| `?` | fruit or a life; repeated deaths can turn fruit-`?` into life-`?` (C3) | the "surprise" behind a wall, step-up crates, rewards after hazards | 22 % / 26 % | `mystery` (9 %) |
| Striped / bounce | each stomp or head-bonk pays fruit (C2: up to 10; C3: 2 per bounce, breaks after 5); side-breaking pays nothing (C2) | sandwich payouts, finite height supports, footing that must outlive a target, bridges | 6 % / 4.5 % | `multihit` (1 %) |
| Wooden arrow | high bounce, higher with Jump held; breakable ("don't break it carelessly") | the height tool under a floating target; a tool that must survive | small | `bouncy` |
| Steel arrow | same bounce, unbreakable, uncounted | permanent launcher, relay chains, bonus exits | small | `metalbounce` |
| Steel block | unbreakable, uncounted | footing over gaps, the permanent part of a structure, caps that block the easy approach | uncounted | `metal` (12 %) |
| Life | extra life ("often hidden in hard-to-find places") | risk prices: over Nitro, between mines, on enemy springboards, inside TNT rings | 1 % / 2 % | `life` |
| Aku Aku | protective mask; three in a row = invincibility (C3) | placed one or two clusters **before** the hardest hazard | 2 % / 1 % | `mask` |
| Checkpoint | respawn point; counts as a box | observed at section boundaries, including docks and bonus pads | 5 % / 4 % | checkpoint crate |
| TNT | stomp → 3-count; side hit → instant blast; clears boxes and enemies | tool, springboard, bridge, key, timer, chain trigger, frame | 6 % / 5 % (C4 11 %) | `tnt` (1 %) |
| Nitro | explodes on any touch; some hop; destroyed only by the green `!` (or blasts) | lane geometry, frames around a single reward, walls, lids, fields; **counted** | 17 % / 9 % (C4 17 %) | `nitro` (3 %) |
| `!` switch | stomp/spin/blast turns its outline crates real; in Crash 3 Egypt it also moves platforms | builds bridges, stairs and reward rows; forces looking around and backtracking | uncounted | `bang` |
| Green `!` | detonates every Nitro in the stage | the last object of the level, "essential for a perfect"; can clear Nitro the player never visited | uncounted | `nitrobang` |
| Outline | pass-through ghost until its `!` is hit | promises visible before the switch, bridges, stairs, Nitro lids over rewards | 3 % / 5 % | `outline: true` + `grp` |
| Iron-bound / reinforced | breaks only to a body slam (or Aku invincibility, C3) | teaches the slam alone, then locks: reinforced over TNT, cubes, column puzzles | 3 % / 4 % | **none** (gap: approximate with `multihit` or steel + switch) |
| Slot crate | cycles icons; turns to steel if not broken quickly | timed reward placed where players pause (after a checkpoint, before the gate) | 1.3 % (C3) | none |
| Time crate | time-trial only; freezes the clock 1/2/3 s | the speed line: stack tops, roofs, ramp flight paths | time-trial | none |
| Crash 4 additions | timed red-`!` outlines, lids that turn to iron on a timer, phase (mask) crates, slow-motion Nitro, Nitro detonator at the exit, bounce-wumpa crates, crates on rails | races against a timer, mask-specific access rules, bulk Nitro credit, rail pickups | — | none of the timed/phase types |

**Observed constraints on the vocabulary**

- *Few types per level, staged across the game.* Crash 4's first level has no Nitro, no `!` and no
  reinforced crate ([Rude Awakening](crate-bible/levels/c4-1-1-rude-awakening.md)). A theme's first
  stage may confine explosives to the bonus ([Bone Yard](crate-bible/levels/c3-04-bone-yard.md)).
- *Nitro counts.* Every game counts Nitro toward the box total and gives one late switch that
  clears them, so the all-box goal never requires touching a Nitro (Crash 4 even pays leftover
  Nitro at the exit detonator).
- *Uncounted metal is grammar, not reward.* Steel blocks, steel arrows and switches never count;
  they are the permanent skeleton of a structure, the parts that survive the player.
- *This game's mix is inverted*: 63 % wood, 9 % `?`, 1 % TNT, 3 % Nitro, 1 % multi-hit and no
  reinforced type, against Crash's 33–41 % wood, 13–26 % `?`, 5–11 % TNT, 9–17 % Nitro and ≈ 5 % striped.
  Plain wood carries no decision; the other types do.

## Note III

**Crate group shapes**

### III.1 Size and shape

| Shape (canonical) | Share of clusters C2 / C3 / C4 | What it asks of the player | Typical precedent |
|---|---|---|---|
| Single | 34 / 39 / 46 % | a steering target, a landing marker, a hidden pickup | [Bear It](crate-bible/levels/c2-08-bear-it.md) landing markers on the far bank of jumps |
| Stack (2–5 high) | 16 / 15 / 12 % | an order: what is on top, what is underneath, what falls when the base goes | [Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) S1-d: spin only the middle box so the striped top lands intact |
| Pair | 10 / 13 / 9 % | a beat (one each side, one each lane) | [Bears Repeating](crate-bible/levels/c4-6-3-bears-repeating.md) S7-c |
| Row | 9 / 6 / 5 % | a line to follow, a lane to hold, a wall to break | [Bear Down](crate-bible/levels/c2-13-bear-down.md) S2-c two-line field |
| Floating line | 6 / 7 / 6 % | a jump arc to trace, a hover path, a ramp flight | [Jetboard Jetty](crate-bible/levels/c4-3-3-jetboard-jetty.md): 8 floating crates on every boost line |
| Grid / block / mountain | 4 / 7 / 2 % | peel order, buried hazards, slam cubes | [Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) H-a: crate mountain with one buried TNT |
| Sandwich | 4 / 3 / 2 % | repeated bounces between two crates; the lower must outlive the upper | [Toad Village](crate-bible/levels/c3-01-toad-village.md) S1-c: striped over striped, 20 fruit |
| Wall (blocks the path) | 3 / 2 / 1 % | break to pass — or, under a no-break rule, vault it | [Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) S2-c (blue gem forbids breaking it) |
| Pyramid | 2 / 2 / 1 % | a high crate above a support structure | [A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) S5 pyramid with a high crate |
| Stepping stones | 3 / 2 / 2 % | crates as the only footing over a hazard; they break as used | [Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) S2-a/S3-d over no-spin mud |
| Bridge | 1 / 1 / 1 % | crates span a gap; the act of crossing consumes them | [Hang Eight](crate-bible/levels/c2-03-hang-eight.md) G-c floating boxes that break on landing |
| Column (bounce up) | 2 / 1 / 0 % | climb a structure by bouncing | [Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) bonus relay |

- **Mean cluster size is 3.0 / 2.5 / 3.2 crates** (median 2). Single crates are a third to a
  half of clusters but only **12–17 % of all crates**: most crates live in structures.
- **This game at the November 2026 audit: mean 1.56, 84 % singles, ≈ 58 % of counted crates
  standing alone, tallest collectible stack 4.** Part XVIII shows where, and which run that was.

### III.2 What goes where inside a structure

- **Top of a stack = the target or the tool; base = the support.** Striped crates on top so a
  careful break drops them intact ([Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) S1-d,
  [Toad Village](crate-bible/levels/c3-01-toad-village.md) S2-e: slide, don't spin, so the striped
  crate falls unbroken).
- **Where the explosive sits defines the safe approach** ([Future Frenzy](crate-bible/levels/c3-19-future-frenzy.md)
  S1-e vs S4-a): TNT on top — stomp it and leave; Nitro at the base — break from above or in the
  air only; a ring of Nitro — approach from the open side; Nitro switched on over rewards — sealed
  until a TNT key ([Tomb Wader](crate-bible/levels/c3-20-tomb-wader.md) bonus).
- **Heavy crate on TNT** is Crash 4's standard lock: jump-attack the heavy top so the TNT burns its
  fuse instead of detonating on contact ([Snow Way Out](crate-bible/levels/c4-6-1-snow-way-out.md)
  S8-a, [Stowing Away](crate-bible/levels/c4-8-2-stowing-away.md) S2-c/S5-b). **TNT on a breakable
  crate** drops to your level when its support goes ([Crash Compactor](crate-bible/levels/c4-2-2-crash-compactor.md) S1-h).
- **A column cleared from the bottom**: Nitro / wood / slot, slide the base out
  ([Hang 'em High](crate-bible/levels/c3-07-hang-em-high.md) S4-a).
- **A buried hazard in a generous pile** punishes spin-spam: the most generous-looking pile is the
  only one that can kill ([Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) H-a, body slam
  forbidden).
- **Walls carry one special crate** — a `?` behind or inside a wood wall, a striped crate in the top
  row as the no-break foothold, a `?` in the centre of the temple's only exit
  ([Rude Awakening](crate-bible/levels/c4-1-1-rude-awakening.md) S2-h: every player sees
  unsupported crates drop).
- **Explosive walls chain**: knock out one bottom crate of a TNT wall and the chain clears all of it
  ([Hangin' Out](crate-bible/levels/c2-16-hangin-out.md) S2-c; [Future Frenzy](crate-bible/levels/c3-19-future-frenzy.md)
  S3-f six-TNT wall: vault it to finish, light one for all boxes).

### III.3 Grammar by mode

The mapped levels use different crate patterns for each mode
([Air Crash](crate-bible/levels/c2-07-air-crash.md), [Crash Dash](crate-bible/levels/c2-05-crash-dash.md)):

| Mode | Grammar |
|---|---|
| On foot, free movement | stacks, blocks, walls, sandwiches, switch rooms, explosive puzzles |
| Forced ride (bear, tiger, chase) | singles, pairs and loose fields on lanes, stacks on jump lips, explosives beside the lane in the mapped rides |
| Vehicle on water (jet board/ski) | steering targets each paired with a hazard; height only through ramps; boost gates kept clear |
| Rail (Crash 4) | crates above, beside and below the rail, with restart points near entry and dismount in A Real Grind |
| Side-scroll | pockets into the screen, crates hidden by foreground scenery or under ledges |
| Bonus round | one dense puzzle box: vertical stacks, switch relays, return sweeps, the life crate |

## Note IV

**Crate placement in the mapped stages**

Every placement in the maps can be read as an answer to "what does this crate make the player
do *here*?". The recurring answers:

### IV.1 Relative to the route

- **On the line (rhythm).** About a third of clusters are collected by simply following the route
  (`ON-PATH` is the most frequent tag in all three games). They pace the route and confirm the
  line; they are *not* the all-box challenge.
- **On the far side.** Crates sit where you land after a jump, a log or a drop
  ([Bone Yard](crate-bible/levels/c3-04-bone-yard.md) S1-c, S4-d; [Bear It](crate-bible/levels/c2-08-bear-it.md)
  S1-c, S2-b, S4-d) — they reward committing to the jump and tell you where to aim.
- **Just beside the line.** One step off the racing line, so collecting costs a small, visible
  deviation ([Makin' Waves](crate-bible/levels/c3-05-makin-waves.md) S1-b, a 1-second crate the
  time-trial page says to skip).
- **Behind or under.** Behind a low wall you just jumped ([Rude Awakening](crate-bible/levels/c4-1-1-rude-awakening.md)
  S1-f, the level's first count trap), under ledges in side-scroll ([Future Frenzy](crate-bible/levels/c3-19-future-frenzy.md):
  six crates under ledges), in a pocket into the screen ([Snow Biz](crate-bible/levels/c2-06-snow-biz.md) S2-b).
- **Backtrack.** Behind the start, behind a checkpoint's arrival point toward the camera
  ([Snow Go](crate-bible/levels/c2-02-snow-go.md) S4-b: the green `!`), or made real only after a
  switch further on.
- **High and low.** High crates are guarded by one-use tools — an arrow under a bounce crate, a
  `?` springboard, a TNT launch ([A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) S3-c,
  [Off-Balance](crate-bible/levels/c4-4-3-off-balance.md) S10-b). Low crates sit in mud, swamps and
  pits, reachable by a body slam from inside ([Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) S3-d).

### IV.2 Relative to gaps, platforms and floors

- **Rest stops after "don't stop" runs.** Crates sit on the solid platform *after* crumbling tiles
  or a fire lane, never on the hazard itself ([Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md)
  S2-a, S3-b, S4-a).
- **Safe islands.** Masks and lives on steel islands in a flooding channel
  ([Tomb Wader](crate-bible/levels/c3-20-tomb-wader.md) S2-a, S2-f); crate stacks in the safe
  pockets between blinking laser gates ([Stowing Away](crate-bible/levels/c4-8-2-stowing-away.md) S1-b).
- **Crates as the footing.** Stepping stones across no-spin mud, a bridge of floating crates that
  break on landing, striped crates as the only footing over a gap under six floating `?`
  ([Crash Dash](crate-bible/levels/c2-05-crash-dash.md) B-d) — the crate is both a count item and
  the route, and breaking order decides which you keep.
- **Mode changes and dead ends.** Crate piles mark the drop hole at an apparent dead end
  ([Hangin' Out](crate-bible/levels/c2-16-hangin-out.md) S1-b, S4-a); a 2×2 block marks the bear's
  mount point ([Bear Down](crate-bible/levels/c2-13-bear-down.md) S1-a); the start trio triggers
  the chase ([Bone Yard](crate-bible/levels/c3-04-bone-yard.md) S1-b).
- **Last chance before one-way.** A big hazard-free crate wall right before a one-way drop
  ([The Eel Deal](crate-bible/levels/c2-10-the-eel-deal.md) S3-e) — the all-box run must be
  completed before the point of no return.

### IV.3 Relative to enemies

- **Enemy as step.** A crate floats out of reach above a spiked turtle; only a stomped, flipped
  turtle gives the height ([Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) S3-b). A rat
  is the springboard onto a walled platform and onto a TNT stack
  ([Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) S1-b, S1-d).
- **Enemy as projectile.** Every frog pond borders a crate group; a spun frog flies into the
  crates ([Toad Village](crate-bible/levels/c3-01-toad-village.md) S2-b, S2-e, S3-a).
- **Crate as shield.** A crate in front of an enemy forces you to jump the crate (killing the
  enemy) before collecting it (Road to Ruin S1-c).
- **Explosive kills the guard.** A TNT whose blast clears the lizard you would otherwise have to
  slide-kill (Road to Ruin S1-d, S4-b).
- **Enemy you must keep alive.** The only way up to a death route's green `!` is a robot left alive
  on the outward run ([Piston It Away](crate-bible/levels/c2-21-piston-it-away.md) P3). Every enemy
  in the puzzle-dense levels is paired with a crate or explosive: projectile, weapon, step, or
  survivor ([Cold Hard Crash](crate-bible/levels/c2-18-cold-hard-crash.md), [Ruination](crate-bible/levels/c2-19-ruination.md)).

### IV.4 Relative to timed hazards

- **Pure timing corridors carry no crates**; the rooms between them are dense. Smasher, fire-statue,
  piston and beam corridors are crate-free in the puzzle-dense Crash 2 levels
  ([Piston It Away](crate-bible/levels/c2-21-piston-it-away.md), [Cold Hard Crash](crate-bible/levels/c2-18-cold-hard-crash.md)),
  so the player never has to choose between a timing and a pickup they cannot see coming.
- **Where they do mix, one crate (or one small group) per safe window.** Crates hanging off a ceiling mesh are spaced
  one per floating-mine patrol window ([Hangin' Out](crate-bible/levels/c2-16-hangin-out.md) S2-a,
  S3-a); crates in water never more than two at a time, one per low-water window
  ([Tomb Wader](crate-bible/levels/c3-20-tomb-wader.md)); a crate on a table swept by flame jets
  ([Crash Compactor](crate-bible/levels/c4-2-2-crash-compactor.md) S1-b).
- **Inside the hazard lane.** A 2-stack inside a fire statue's lane: collecting costs part of a
  cycle ([Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) S2-a).
- **Two clocks at once.** TNT stepping stones in a flooding channel: the fuse and the water
  ([Tomb Wader](crate-bible/levels/c3-20-tomb-wader.md) S1-d).

### IV.5 Relative to the camera

- **Toward the camera** is where crates hide in corridor levels: behind the checkpoint arrival
  point, on floes reached by riding toward the camera ([Snow Way Out](crate-bible/levels/c4-6-1-snow-way-out.md)
  S6-a, S9-b), behind waterfalls, right after cutscenes.
- **Foreground occlusion** in side-scroll: crates behind foreground rock
  ([Snow Biz](crate-bible/levels/c2-06-snow-biz.md) S3-a) or behind low walls on the isometric map.
- **Signposting** when the hidden crate matters: blue neon arrows point at hidden crates and rail
  inputs ([Crash Compactor](crate-bible/levels/c4-2-2-crash-compactor.md) S4-a); empty outline
  crates visible from the spawn advertise a route that does not exist yet
  ([Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) HO-a).
- **Announce once, then repeat quietly**: a hidden `?` above a jump carpet is pointed out the first
  time and only hinted the second ([Hang 'em High](crate-bible/levels/c3-07-hang-em-high.md) S2-b → S4-c).

### IV.6 Relative to checkpoints and the bonus

These are placements observed in the mapped games. Choose restart points for this game using VI.1.

- Checkpoints sit **inside** crate groups on forced rides so the same carve collects them
  ([Orient Express](crate-bible/levels/c3-03-orient-express.md): C1 between two crates, C2 the first
  of a five-crate slalom) — a missed checkpoint on a forced ride cannot be fetched.
- The checkpoint stands **beside the bonus pad**, and the bonus adds into the main counter on exit
  ([Jetboard Jetty](crate-bible/levels/c4-3-3-jetboard-jetty.md), [Off-Balance](crate-bible/levels/c4-4-3-off-balance.md),
  [Draggin' On](crate-bible/levels/c4-4-2-draggin-on.md)) — the bonus doubles as a save point.
- **Shelters**: each boulder chase ends in a roofed room with a checkpoint and 2–3 crates where the
  boulder stops ([Crash Dash](crate-bible/levels/c2-05-crash-dash.md) S1-b, S2-a, S4-a).

### IV.7 Count traps — where the all-box run is lost

Count traps (crates easy to miss for the gem) are not random; they cluster at **attractors**,
places where players' attention is elsewhere:

| Attractor | Examples |
|---|---|
| Right after a checkpoint (players glance back, then run on) | slot crate after C1 ([Toad Village](crate-bible/levels/c3-01-toad-village.md) S2-a); crate right of the second checkpoint ([Off-Balance](crate-bible/levels/c4-4-3-off-balance.md)) |
| Right before the exit (players relax) | slot crate before the gate (Toad Village S3-d); `?` + TNT at the last bend ([Tomb Wader](crate-bible/levels/c3-20-tomb-wader.md) S4-i); the green `!` below the final platform ([Future Frenzy](crate-bible/levels/c3-19-future-frenzy.md) S4-e) |
| The far side of an obstacle you just cleared | crate behind a low wall ([Rude Awakening](crate-bible/levels/c4-1-1-rude-awakening.md) S1-f); crate behind a ramp lip — launching skips it ([Makin' Waves](crate-bible/levels/c3-05-makin-waves.md) S2-f) |
| Beside the bonus pad | two crates beside the pad (Rude Awakening S5-d); crates in the tyres either side ([A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) T-a/T-b) |
| Above the line | floating lives above the road ([Orient Express](crate-bible/levels/c3-03-orient-express.md) S1-f, S2-d); a crate out of camera view above a TNT ([Off-Balance](crate-bible/levels/c4-4-3-off-balance.md) 139/187) |
| Tools that must survive | an arrow that is not broken by bouncing, so it is easily left behind ([Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) X-g) |
| Direction and momentum | crates behind the start ([Sphynxinator](crate-bible/levels/c3-16-sphynxinator.md) S0-a); two floating `?` over a tar slide that momentum carries you past, with crusher blocks as the steps back up ([Tomb Time](crate-bible/levels/c3-09-tomb-time.md) S4-a/b); one-way rejoins that demand a reverse run (Sphynxinator P1) |
| The switches themselves | hidden behind scenery ([Cold Hard Crash](crate-bible/levels/c2-18-cold-hard-crash.md) S4-a: four `!` behind ice pillars), making the room worse ([Ruination](crate-bible/levels/c2-19-ruination.md) S2-d: outlines become Nitro), or at the far end so collecting needs a reverse trip ([Piston It Away](crate-bible/levels/c2-21-piston-it-away.md) bonus) |

The median first count trap appears 14–42 % of the way into the route; the final one is usually
the green `!` itself (VI.2).

### IV.8 Pricing rewards by risk

- **Lives are never on the safe line**: over a Nitro floor ([Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md)
  X-e), between two mines ([Hang Eight](crate-bible/levels/c2-03-hang-eight.md) W1-b), ringed by four
  TNT ([Air Crash](crate-bible/levels/c2-07-air-crash.md) S3-d), in a TNT/1UP/TNT column
  ([Crash Dash](crate-bible/levels/c2-05-crash-dash.md) B-c), next to TNT in a row
  ([Snow Biz](crate-bible/levels/c2-06-snow-biz.md) S1-b), at the bottom of a steel-hemmed column
  reachable only by body slam ([The Eel Deal](crate-bible/levels/c2-10-the-eel-deal.md) B-b).
- **A single `?` framed by Nitro** with an Aku crate just before it (The Eel Deal S2-a/S2-b;
  [Future Frenzy](crate-bible/levels/c3-19-future-frenzy.md) S1-h, a `?` ringed by three Nitro just
  past a beam fence, so you arrive fast and must stop short).
- **Masks before hazards**: the first explosive or hanging test of a level comes one or two
  clusters after an Aku crate ([Bone Yard](crate-bible/levels/c3-04-bone-yard.md) S3-a,
  [Gee Wiz](crate-bible/levels/c3-06-gee-wiz.md) S1-d/S3-d, [Hang 'em High](crate-bible/levels/c3-07-hang-em-high.md)
  S1-d); a mask crate sits in the TNT's blast so the explosion pays it out
  ([Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) S1-d). In this game a blast counts a box and
  loses what was in it (V.1), so there the mask is taken before the TNT is lit.

## Note V

**Explosives, switches and special crates**

### V.1 TNT: seven jobs

| Job | How it is built | Precedents |
|---|---|---|
| **Clearer** | lit beside a wall, a guard or a cluster; the blast breaks crates (still counted) and kills enemies | Road to Ruin S1-d (rat → TNT → kills the lizard, pays out the mask); [Hangin' Out](crate-bible/levels/c2-16-hangin-out.md) S2-c TNT wall chain |
| **Springboard** | stomp it (the stomp bounces you) to reach floating or off-camera crates before the fuse ends | [Draggin' On](crate-bible/levels/c4-4-2-draggin-on.md) S2-a; [Off-Balance](crate-bible/levels/c4-4-3-off-balance.md) S10-b/S10-c |
| **Bridge / footing** | a row of TNT with steel as the only safe footing; TNT stepping stones in water | Off-Balance bonus B-a/B-c; [Tomb Wader](crate-bible/levels/c3-20-tomb-wader.md) S1-d |
| **Key** | reinforced crate on TNT: the blast is the only way to open the structure; a W/TNT stack on a steel step unlocks crates beneath | Off-Balance S3-a; [Gone Tomorrow](crate-bible/levels/c3-21-gone-tomorrow.md) S3-c |
| **Switch presser** | a TNT whose blast presses the `!` below or beside it | Gone Tomorrow B-a; [Hang 'em High](crate-bible/levels/c3-07-hang-em-high.md) bonus B-f; [Jetboard Jetty](crate-bible/levels/c4-3-3-jetboard-jetty.md) TNT on a `!` |
| **Timer / gate** | pre-lit TNT on a forced ride counts itself down as you approach | [Bear It](crate-bible/levels/c2-08-bear-it.md): all six TNT are pre-lit timed gates |
| **Frame** | TNT heading a line forces left-first order; TNT next to a life makes precision pay | [Bear Down](crate-bible/levels/c2-13-bear-down.md) S2-c/d; [Snow Biz](crate-bible/levels/c2-06-snow-biz.md) S1-b |

- **Teach → test**: a TNT single, then a TNT stack ([Bone Yard](crate-bible/levels/c3-04-bone-yard.md)
  S3-b → S3-c); a TNT stack with a mask reward in the blast, then the same layout without it
  ([Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) S1-d → S4-b); an on-screen prompt beside
  one TNT, then a wood–TNT–wood triangle ([Rude Awakening](crate-bible/levels/c4-1-1-rude-awakening.md) S1-j → S1-k).
- TNT almost never sits loose inside a big collectible pile — and when it does, the pile is the
  puzzle ("peel from the outside", Road to Ruin H-a).

### V.2 Nitro: geometry, frames and deferred credit

- **Lane geometry.** Four Nitro along one edge force the other lane at sprint speed
  ([Crash Dash](crate-bible/levels/c2-05-crash-dash.md) S3-a); Nitro framing a centre lane on ice
  ([Bear It](crate-bible/levels/c2-08-bear-it.md) S3-b); a wood–Nitro–Nitro–wood weave
  ([Bears Repeating](crate-bible/levels/c4-6-3-bears-repeating.md) S8-b).
- **Frames and lids.** A single reward framed by Nitro; a 7-Nitro row laid like a lid over the row
  that holds the switch ([Snow Way Out](crate-bible/levels/c4-6-1-snow-way-out.md) B-a); a column of
  three `?` at the end of a Nitro row (Snow Way Out B-h).
- **Walls behind their switch.** The green `!` stands in front of the Nitro wall it clears
  ([Hangin' Out](crate-bible/levels/c2-16-hangin-out.md) S5-c/S5-d); a 2×3 Nitro gate at the goal
  behind the green `!` ([Gee Wiz](crate-bible/levels/c3-06-gee-wiz.md) S4-f).
- **Tempo in the mapped stages.** Bone Yard uses Nitro beside the chase lane. Gee Wiz mixes it
  into groups the player can stop to inspect.
  [Bone Yard](crate-bible/levels/c3-04-bone-yard.md) · [Gee Wiz](crate-bible/levels/c3-06-gee-wiz.md)
- **Deferred credit.** Nitro count toward the total, and the green `!` sits where reaching it costs
  nothing: the end of the level (median position 0.73–1.0 along the main route), after the boss, at
  the end of the bonus. It can clear Nitro the player never visits — death-route and secret-route
  Nitro ([Tomb Wader](crate-bible/levels/c3-20-tomb-wader.md), [The Eel Deal](crate-bible/levels/c2-10-the-eel-deal.md)
  X-a) — so optional hard routes never tax the all-box goal. Crash 4 pays leftover Nitro at an exit
  detonator: 32 of 187 crates in Off-Balance, 13 + a 36-crate slow-motion block in Bears Repeating.
  Nitro masses are bulk credit, not danger to be collected.
- **Rare inversion**: Road to Ruin puts four Nitro at the very start of a perfect run and credits
  them only from the green `!` near the goal — the run is "closed" at the far end.

### V.3 Switches and outlines

| Pattern | Effect on the player | Precedents |
|---|---|---|
| **Outline promise** | outlines visible before (sometimes long before) the switch exists | [Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) HO-a (filled from another level) |
| **Switch after its outlines** | forces a backtrack | [Gone Tomorrow](crate-bible/levels/c3-21-gone-tomorrow.md) S2-b; [Snow Biz](crate-bible/levels/c2-06-snow-biz.md) B-c |
| **Switch out of view** | rewards looking around | [Snow Go](crate-bible/levels/c2-02-snow-go.md) S4-f (`!` hidden off-screen above a steel arrow) |
| **Delayed switch** | outlines solidify two docks later | [Jetboard Jetty](crate-bible/levels/c4-3-3-jetboard-jetty.md) S7-e → S8-d |
| **Switch relay** | four switches in forced order across crumbling floors | Road to Ruin bonus B-a |
| **Switch builds the route** | a steel bridge with wood crates in it leads onto the next rail; an outline staircase over spikes, broken from below | [A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) S6; [Snow Go](crate-bible/levels/c2-02-snow-go.md) S3-c |
| **Switch turns hazards on** | outlines become Nitro on top of the reward crates; a TNT chain later releases them | [Tomb Wader](crate-bible/levels/c3-20-tomb-wader.md) B-e → B-h |
| **Switch moves the level** | Egypt `!` blocks move platforms as well as materialising outlines | [Tomb Time](crate-bible/levels/c3-09-tomb-time.md) |
| **Timed outlines (C4)** | red-`!` crates exist for a few seconds; often the stairs to a permanent crate; lids that turn to iron when a timer ends | [Snow Way Out](crate-bible/levels/c4-6-1-snow-way-out.md) S1-b/e/f, S7-a/b; [Bears Repeating](crate-bible/levels/c4-6-3-bears-repeating.md) B-c; [Stowing Away](crate-bible/levels/c4-8-2-stowing-away.md) bonus |

Median switch position is the second half of the route in Crash 2/3 (0.46–0.71); Crash 4 brings
switches earlier (0.24) and makes them timed.

### V.4 Iron-bound / reinforced crates

Taught alone first — an 8-crate iron cube with nothing dangerous nearby
([Gee Wiz](crate-bible/levels/c3-06-gee-wiz.md) S1-c), a lone reinforced crate
([A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) S5) — then combined: a life on three iron
crates beside a Nitro (Gee Wiz S2-a), wood–reinforced–TNT–reinforced pyramids under a high crate
(A Real Grind S5), reinforced over TNT as a key ([Off-Balance](crate-bible/levels/c4-4-3-off-balance.md) S3-a),
an iron-bound crate on a switch that builds a three-crate stair when slammed
([Air Crash](crate-bible/levels/c2-07-air-crash.md) B-b–B-d). **This game has no reinforced kind**
(see XVIII.3, item 8).

### V.5 Striped, arrow, slot and time crates

- **Striped crates pay per hit and must often outlive their job**: sandwich payouts, the lower crate
  of a sandwich strands the upper if broken first ([Toad Village](crate-bible/levels/c3-01-toad-village.md) S1-c),
  striped crates as the only footing across a gap ([Crash Dash](crate-bible/levels/c2-05-crash-dash.md) B-d),
  ramming a striped crate on a vehicle pays all ten fruit at once ([Hang Eight](crate-bible/levels/c2-03-hang-eight.md) W1-a).
- **Arrows are tools that must survive**: an arrow under a floating striped crate
  ([Snow Go](crate-bible/levels/c2-02-snow-go.md) S1-b); an arrow box that must survive until a
  later route creates the crate above it ([Gone Tomorrow](crate-bible/levels/c3-21-gone-tomorrow.md) R-a/R-b);
  a bounce crate on a wooden arrow under a high crate — spin the stack and the high crate is lost
  ([A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) S3-c); an arrow on top of a 5-stack
  ([Bone Yard](crate-bible/levels/c3-04-bone-yard.md) B-c); an arrow whose bounce drops you into a
  hole at the mesh end ([Hang 'em High](crate-bible/levels/c3-07-hang-em-high.md) S3-g).
- **Slot crates go where players pause**: right after a checkpoint and right before the gate
  ([Toad Village](crate-bible/levels/c3-01-toad-village.md) S2-a, S3-d); one ahead of a life on a
  timer ([Gee Wiz](crate-bible/levels/c3-06-gee-wiz.md) S2-b).
- **Time crates follow a different line from the all-box run**: on stack tops, roofs, ramp flight
  paths and behind the hard decisions ([Orient Express](crate-bible/levels/c3-03-orient-express.md):
  22 time crates worth 29 s against a 16.9 s record). The tiger dips before jumping and landing, so
  a time crate on the second tier only breaks if you land just before the stack — the designers put
  the 1-second crates on the stack tops. Time trials also turn three Aku crates into timed
  invincibility through the hardest stretch ([Gee Wiz](crate-bible/levels/c3-06-gee-wiz.md)).

## Note VI

**Checkpoints, teaching order and optional routes**

### VI.1 Sections and checkpoints

- **Reference observations.** The mapped stages had medians of 10, 12 and 11 main-route crates
  between checkpoints in Crash 2, 3 and 4. Examples of restart locations include the rail dismount in
  [A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) and the chase shelters in
  [Crash Dash](crate-bible/levels/c2-05-crash-dash.md).

### VI.2 Teaching order inside a level

Median position (0 = first section, 1 = last) where each function first appears on the main route:

| Function | Crash 2 | Crash 3 | Crash 4 |
|---|---|---|---|
| TEACH, ON-PATH rhythm, first CHECKPOINT | 0 | 0 | 0 |
| ENEMY-LINK, AKU | 0 | 0.17 / 0 | 0 / 0.55 |
| SUPPORT-ORDER (first order puzzle) | 0 | 0.13 | 0.14 |
| TOOL (arrow, striped, TNT used as a tool) | 0.10 | 0.33 | 0.17 |
| EXPLOSIVE-MIX | 0.23 | 0.42 | 0 |
| TEST (recombination under pressure) | 0.25 | 0.50 | 0.07 |
| HIGH | 0.25 | 0.33 | 0.13 |
| EDGE-BAIT, TIMED, HIDDEN | 0.33 | 0.13–0.33 | 0–0.50 |
| COUNT-TRAP | 0.42 | 0.33 | 0.14 |
| SWITCH | 0.46 | 0.67 | 0.24 |
| OUTLINE | 0.63 | 0.71 | 0.24 |
| NITRO-SWITCH (green `!`) | 0.73 | 1.00 | 1.00 |

Read as a recipe: open with the level's vocabulary alone and safe; bring tools and explosives in
the first third; test and hide in the middle; save switch structures for the second half; close
with the green `!`. Crash 4 compresses the curve (earlier tests, earlier switches) because its
players already know the vocabulary.

- **Teach → test pairs inside one level** are the norm: iron cube → iron column; a carpet crate
  announced → repeated silently; TNT single → TNT stack; a striped-crate payout pair on safe ground
  → striped crates under lives over a Nitro floor ([Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md)).
- **New crate behaviours first appear alone on safe ground** (A1's rule): the first striped pair, the
  first ice pair, the first slam cube, the first TNT next to a single wood crate with an on-screen
  prompt. **The hard recombinations go into optional routes.**
- **"Dodge = collect", then decouple** ([A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md)):
  the first crate of each new move sits exactly where dodging the obstacle puts you; the test puts
  the crate just past the obstacle in the *opposite* posture.

### VI.3 Masks, lives and difficulty assistance

Aku crates come one or two clusters before the first explosive or hazard test and immediately
before the hardest stretch; lives are priced by risk (IV.8). Vehicle stages carry no Aku crates in
Crash 2. Crash 3 time trials convert three Aku crates into timed invincibility.

### VI.4 The two goals: clear vs all-box

- **Optional routes hold a large share of the boxes**: 37 % of all Crash 2 boxes; Turtle Woods 32/62,
  Hang Eight 51/74, Road to Ruin 58/88, Snow Biz 79/124. Crash 4 bonuses are 12–22 % of each level.
- **The bonus round is a puzzle box, the main route a rhythm track.** Bonuses are single
  side-view rooms whose geometry changes after a switch and forces a return sweep
  ([Stowing Away](crate-bible/levels/c4-8-2-stowing-away.md) B-a…f; [Crash Compactor](crate-bible/levels/c4-2-2-crash-compactor.md):
  floating crates are your footing home); they hold the dense vertical puzzles and usually the life crate.
- **Couple or decouple the no-death and all-box goals on purpose.** Road to Ruin's death route holds
  0 boxes (the perfect run never needs it); Diggin' It's holds 12 and bypasses half the normal
  course, so a perfect run sweeps that half *backwards*, with checkpoints placed for the loop
  ([Diggin' It](crate-bible/levels/c2-17-diggin-it.md)); Cold Hard Crash's death route holds ≈ 21 and Piston
  It Away's holds the only green `!`, so both demand a deathless run for the gem. Secret routes may hold no crates at all
  ([Bone Yard](crate-bible/levels/c3-04-bone-yard.md) red-gem course) or only Nitro credited
  remotely ([The Eel Deal](crate-bible/levels/c2-10-the-eel-deal.md)).
- **Three ways to tie a colored-gem route to the all-box goal** ([Tomb Time](crate-bible/levels/c3-09-tomb-time.md),
  [Dino Might](crate-bible/levels/c3-11-dino-might.md), [Sphynxinator](crate-bible/levels/c3-16-sphynxinator.md)):
  the route holds boxes (Tomb Time, 25); it holds the green `!` that clears main-path Nitro
  (Dino Might); it holds nothing and is a pure skill route for its own gem (Sphynxinator).
- **Cross-level promises.** Outline crates in Road to Ruin are filled from a hidden entrance in
  Diggin' It; Air Crash's only green `!` sits behind Bear Down's secret warp — the box gem is
  impossible on the first visit, by design.
- **Fork order and last chances.** Each fork's dead end must come first; a large crate wall waits
  before the one-way drop ([The Eel Deal](crate-bible/levels/c2-10-the-eel-deal.md)). The all-box
  difficulty is sequencing and commitment, not concealment.
- **Vehicles can destroy a route.** Air Crash's stepping crates are easy board targets, but on foot
  they are the only bridge to a secret warp — boarding through them first closes that route
  ([Air Crash](crate-bible/levels/c2-07-air-crash.md) S2-a). This is the closest Crash precedent for
  this game's consumable grind rows.

## Note VII

**Mapped puzzle examples**

A crate puzzle exists only if there is a **correct order** and a **tempting wrong order that costs
something** (a crate, a route, a life). Each archetype below lists real instances; open the level
map for the exact layout. "Loss" says what the wrong order costs: *all-box* (the gem), *route*,
or *life*.

### VII.A Support and order

**A1 · Harvest before dismantling.** A target sits on or above a breakable support; take the target
first, then the support. Instances: striped over striped — breaking the lower first strands the
upper ([Toad Village](crate-bible/levels/c3-01-toad-village.md) S1-c); a 3-stack wood/wood/striped
where only the middle box is spun so the striped crate drops onto the base
([Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) S1-d); use a 2×2 iron block as a step to a
floating `?` *before* slamming it ([Dino Might](crate-bible/levels/c3-11-dino-might.md) P5); take the
life off the top of a TNT stack before anything else (Dino Might P2). Loss: all-box.

**A2 · Ride the collapse.** Breaking the base of a stack lowers the rest; ride the falling stack as
an elevator. Spin the bottom two of a 4-stack with a TNT inside, ride the drop and jump from the
top crate to a ledge holding a life before the TNT blows ([Tomb Time](crate-bible/levels/c3-09-tomb-time.md)
P1). Loss: life + all-box.

**A3 · Clear from the bottom.** A column whose top is dangerous to touch: slide the
base crates out one by one ([Hang 'em High](crate-bible/levels/c3-07-hang-em-high.md) S4-a:
Nitro/wood/slot); break the wood notch first, then slam down the middle of an iron-bound wall
([Ruination](crate-bible/levels/c2-19-ruination.md) P5); slide the side columns of a 4×4 cube
with a TNT core ([Sphynxinator](crate-bible/levels/c3-16-sphynxinator.md) P5). Loss: life or all-box.

**A4 · Preserve the tool.** A launcher must survive until it has done its job: an arrow that must
survive until a later route creates the crate above it ([Gone Tomorrow](crate-bible/levels/c3-21-gone-tomorrow.md)
R-a/R-b); a bounce crate on a wooden arrow under a high crate ([A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md)
S3-c); a bounce crate that reaches an off-camera crate ([Jetboard Jetty](crate-bible/levels/c4-3-3-jetboard-jetty.md)
S7-c/d); striped steps that must survive the outward trip of a bonus so you can return
([Piston It Away](crate-bible/levels/c2-21-piston-it-away.md) P2); an arrow left unbroken because
bouncing does not break it ([Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) X-g). Loss: all-box.

**A5 · Crates as consumable footing.** Crates are the only route and are destroyed by using them:
striped crates as the only footing under six floating `?` ([Crash Dash](crate-bible/levels/c2-05-crash-dash.md)
B-d); floating boxes that break on landing ([Hang Eight](crate-bible/levels/c2-03-hang-eight.md) G-c);
a bridge of striped crates at the end of a bonus ([Hangin' Out](crate-bible/levels/c2-16-hangin-out.md)
B-h/B-i). Loss: route (fall) or all-box.

### VII.B Explosives

**B1 · Peel the pile.** A generous pile hides an explosive: peel from the outside, expose it, light
it and step away ([Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) H-a, body slam forbidden);
a 2×2 wood pile with a Nitro hidden behind — spin from the front, never slam or angle in
([Ruination](crate-bible/levels/c2-19-ruination.md) P1); a 1UP behind a Nitro in a wall hollow —
step in and jump-break, don't spin ([Cold Hard Crash](crate-bible/levels/c2-18-cold-hard-crash.md) P3).
Loss: life.

**B2 · Same silhouette, new hazard.** Repeat one pile shape with the explosive moved: three identical
2×3 piles with TNT in no row, the middle row, then the bottom row
([Sphynxinator](crate-bible/levels/c3-16-sphynxinator.md) P4); the same 3-stack with TNT on top
(stomp and leave) and Nitro at the base (top-down only) ([Future Frenzy](crate-bible/levels/c3-19-future-frenzy.md)
S1-e vs S4-a). Loss: life. The player learns to *read* a structure before acting.

**B3 · Light, retreat, let it work.** Stomp the penguin, stomp the `?`, light a TNT in a 2×2
TNT/`?` pile and retreat ([Cold Hard Crash](crate-bible/levels/c2-18-cold-hard-crash.md) P4); bounce
off a rat onto a TNT stack whose blast pays out the mask ([Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md)
S1-d; in this game the blast counts the mask crate and loses the mask, V.1); light a heavy-capped TNT by
jump-attacking its top (Crash 4 lock, III.2). Loss: life.

**B4 · Time the fuse to a patrol.** A lizard paces between two TNT; light the near TNT as it
reaches the far end ([Ruination](crate-bible/levels/c2-19-ruination.md) P4). Loss: life / enemy survives.

**B5 · TNT as launcher.** Stomp a TNT to bounce into floating crates before it blows
([Draggin' On](crate-bible/levels/c4-4-2-draggin-on.md) S2-a; [Cold Hard Crash](crate-bible/levels/c2-18-cold-hard-crash.md)
bonus P6; climb lit TNT steps quickly in [Sphynxinator](crate-bible/levels/c3-16-sphynxinator.md) P6).
Loss: life.

**B6 · Explosive wall chain.** One knocked-out crate drops a TNT and the chain clears the wall
([Hangin' Out](crate-bible/levels/c2-16-hangin-out.md) S2-c); vault the wall to finish or light one
to count all six ([Future Frenzy](crate-bible/levels/c3-19-future-frenzy.md) S3-f). Loss: all-box
if you vault.

**B7 · Drop the heavy onto the TNT.** Spin the two `?` under an iron crate so it falls onto a TNT,
then slam ([Sphynxinator](crate-bible/levels/c3-16-sphynxinator.md) P6; Crash 3: dropping a box or
block onto TNT starts its fuse). Loss: all-box.

**B8 · Nitro lid / frame.** A Nitro row laid over the row holding the switch
([Snow Way Out](crate-bible/levels/c4-6-1-snow-way-out.md) B-a); a single `?` framed by Nitro with an
Aku just before ([The Eel Deal](crate-bible/levels/c2-10-the-eel-deal.md) S2-a/b); hidden Nitro
directly behind a staggered stack punish overshoot ([Piston It Away](crate-bible/levels/c2-21-piston-it-away.md)).
Loss: life.

**B9 · Let the hazard clear it.** Stone pillars crush two Nitro on greasy tar if the player waits at
the edge ([Sphynxinator](crate-bible/levels/c3-16-sphynxinator.md) P3). Loss: life (if you hurry).

### VII.C Switches

**C1 · The switch builds the way.** A `!` creates a steel bridge with crates in it leading onto the
next rail ([A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) S6); a `!` materialises a 2×3
outline bridge ([Tomb Time](crate-bible/levels/c3-09-tomb-time.md) P2); a steel arrow under a floating
3-crate column capped by a `!` that builds a steel bar over two Nitro to a floating `?`
([Dino Might](crate-bible/levels/c3-11-dino-might.md) P3). Loss: all-box.

**C2 · Switch, then return.** An outline life at the death-route start fills only from the
route-end `!` ([Cold Hard Crash](crate-bible/levels/c2-18-cold-hard-crash.md) P5); a switch placed after
its outlines ([Gone Tomorrow](crate-bible/levels/c3-21-gone-tomorrow.md) S2-b); both bonus lives are
outlines filled from the far end of the bonus ([Piston It Away](crate-bible/levels/c2-21-piston-it-away.md)).
Loss: all-box.

**C3 · Find the switch.** Four `!` blocks hidden behind two ice pillars fill an outline row; the
route clears without them ([Cold Hard Crash](crate-bible/levels/c2-18-cold-hard-crash.md) P2); a `!`
hidden off-screen above an arrow ([Snow Go](crate-bible/levels/c2-02-snow-go.md) S4-f). Loss: all-box.

**C4 · Do not press yet.** A `!` turns six outlines into Nitro: press it only on the perfect run and
leave cleanly, then detonate them with the green `!` after C4 ([Ruination](crate-bible/levels/c2-19-ruination.md)
P2); a second `!` turns outlines into Nitro *on top of* the reward crates
([Tomb Wader](crate-bible/levels/c3-20-tomb-wader.md) B-e → B-h). Loss: life.

**C5 · Relay.** Four switches in forced order across crumbling floors
([Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) B-a). Loss: route (fall).

**C6 · Race the timer.** Red-`!` crates exist for seconds; a timed staircase leads to a permanent
crate ([Snow Way Out](crate-bible/levels/c4-6-1-snow-way-out.md) S7-a/b); blow a framed TNT before
its frame turns to iron ([Stowing Away](crate-bible/levels/c4-8-2-stowing-away.md) bonus). Loss: all-box.

**C7 · An enemy or a blast presses it.** Slide-kick a porcupine into the `!` behind him
([Cold Hard Crash](crate-bible/levels/c2-18-cold-hard-crash.md) P1); a TNT blast presses the `!`
below it ([Gone Tomorrow](crate-bible/levels/c3-21-gone-tomorrow.md) B-a); bounce off a circling rat
to reach a green `!` floating out of jump reach ([Ruination](crate-bible/levels/c2-19-ruination.md) P3).
Loss: all-box.

### VII.D Route-scale puzzles

**D1 · Reverse sweep.** An optional route skips part of the main course, so the perfect run comes
back for it: Diggin' It's death route (12 boxes) skips half the course
([Diggin' It](crate-bible/levels/c2-17-diggin-it.md) P1); the perfect route runs the right course
backwards after the purple course ([Tomb Time](crate-bible/levels/c3-09-tomb-time.md) P4); a fork
whose left branch rejoins by a one-way drop — all-box = left, reverse right, forward
([Sphynxinator](crate-bible/levels/c3-16-sphynxinator.md) P1); the only green `!` at the end of the
death route forces a deathless reverse run ([Piston It Away](crate-bible/levels/c2-21-piston-it-away.md) P3).

**D2 · Remote credit.** The green `!` at the end of a gem course clears Nitro on the main path
([Dino Might](crate-bible/levels/c3-11-dino-might.md) P1); the secret course holds only Nitro, cleared
from the main route ([The Eel Deal](crate-bible/levels/c2-10-the-eel-deal.md)).

**D3 · Cross-level promise.** Outlines in one level, their switch in a hidden entrance reached from
another ([Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) ← [Diggin' It](crate-bible/levels/c2-17-diggin-it.md);
[Air Crash](crate-bible/levels/c2-07-air-crash.md) ← Bear Down).

**D4 · Fork order and last chances** ([The Eel Deal](crate-bible/levels/c2-10-the-eel-deal.md));
**crates behind the start** ([Sphynxinator](crate-bible/levels/c3-16-sphynxinator.md) P2).

**D5 · The vehicle closes the route** ([Air Crash](crate-bible/levels/c2-07-air-crash.md) S2-a).

### VII.E Enemies and timing

**E1 · Enemy as step** ([Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) S3-b;
[Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) S1-b; Ruination P3). **E2 · Enemy as
projectile** ([Toad Village](crate-bible/levels/c3-01-toad-village.md) frogs; Cold Hard Crash P1).
**E3 · One crate per window** ([Hangin' Out](crate-bible/levels/c2-16-hangin-out.md) mesh crates;
[Tomb Wader](crate-bible/levels/c3-20-tomb-wader.md) water). **E4 · The chaser breaks crates and
they still count** — so crates can line a chase without making the gem deadly
([Dino Might](crate-bible/levels/c3-11-dino-might.md) P6).

### VII.F Goal-structure puzzles

**F1 · Same object, opposite instructions.** The all-box run must break the crate wall; the blue-gem
(no-break) run must vault it, using the striped crate in its top row once without breaking it
([Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) S2-c). **F2 · Same prop, different
answers.** Three towers, each with a worker holding a springboard: ignore it (crates in the tunnel),
bounce (crates on the roof), jump over it and the hole (crates under the tower); loose lives on the
roofs are decoys ([Orient Express](crate-bible/levels/c3-03-orient-express.md) S2-a, S3-b, S4-c).

## Note VIII

**Chases, rides, vehicles and rails**

These levels are the closest analogues to skating: the player moves fast, often cannot stop, and
steers more than they platform. They share one grammar, and it differs sharply from on-foot rooms.

### VIII.1 The fast-line rules

1. **The crate's lane is the steering command.** Groups run along a lane so holding it collects
   them; slaloms alternate lanes deliberately (left–right–left before the obstacle that demands
   that tempo); single crates mark where to land ([Bear It](crate-bible/levels/c2-08-bear-it.md),
   [Bear Down](crate-bible/levels/c2-13-bear-down.md), [Orient Express](crate-bible/levels/c3-03-orient-express.md)
   S1-a → S1-c).
2. **Every crate is paired with a hazard** — beside the mine line it marks the safe lane, between
   two mines it is the life, in the cannon lane it is the dare ([Hang Eight](crate-bible/levels/c2-03-hang-eight.md)
   W1-b/W1-c, [Makin' Waves](crate-bible/levels/c3-05-makin-waves.md) S1-f, S2-g).
3. **Boost gates and launch lines stay clear of crates**; crates sit just before or after them
   (Hang Eight W2-a). Ramps *deliver* crates: on the flight path, on roofs, under landings, behind
   lips (Makin' Waves S2-e, S2-f, S3-e).

5. **Density falls as speed rises**, and difficulty comes from hazards and commitment, not hiding.

7. **The time-trial line is a different line**: stack tops, roofs, ramp arcs, the hard decision.

### VIII.2 Chases (boulder, dinosaur)

- The first chases of a level carry **no crates on the run**; each chase ends in a shelter — a
  roofed room with a checkpoint and 2–3 crates where the pursuer stops ([Crash Dash](crate-bible/levels/c2-05-crash-dash.md)
  S1-b, S2-a, S4-a).
- The final chase finally puts crates in the danger lane, **on the hazard side** (pit lip, electric
  fences): run past and spin back, paid for by the lead earned on speed pads (Crash Dash S4-b–S4-e;
  F2: missing one pad makes the box gem near impossible).
- Explosives in chases are edge geometry only; the green `!` may be the chase's last object, so the
  gem needs a lead ([Bone Yard](crate-bible/levels/c3-04-bone-yard.md) S5-c/d). Bone Yard's first
  chase carries 17 crates with no explosives; its free section carries every TNT, the only mask, the
  switch and the bonus; its final chase 4 crates + 3 Nitro.
- When the chaser breaks crates the player missed and they still count, crates may line the chase
  ([Dino Might](crate-bible/levels/c3-11-dino-might.md) P6).

### VIII.3 Rides (polar bear, tiger)

- **Mount and dismount are marked**: a 2×2 block to ram through at the mount
  ([Bear Down](crate-bible/levels/c2-13-bear-down.md) S1-a); the green `!` taken on foot after the
  ride ([Bear It](crate-bible/levels/c2-08-bear-it.md) P5).
- **Lane beats**: one crate each side ([Bears Repeating](crate-bible/levels/c4-6-3-bears-repeating.md)
  S7-c), a 2-stack on a jump lip (S7-d), a pocket against a wall (S7-n), a full-width wall of six
  iron arrow crates as a launch gate (S7-h), a wood–Nitro–Nitro–wood weave (S8-b).
- **Pre-alignment before ice**: boxes, then Nitro framing a centre lane, teach lining up before a
  slide you cannot steer (Bear It S1-d, S3-b); ice pairs return harder later in the level
  (Bear Down S2-a → S4-b).
- **Line choice**: a big landing into a two-line 10-box field with a TNT heading the right line
  forces left-first (Bear Down S2-c/d); the reward line starts on the safe exit of an 8-Nitro field
  (Bear It S4-a → S4-b).
- **Structure**: a dense, all-or-nothing first half ending at a mid-ride checkpoint; a lighter,
  Nitro-seeded second half whose Nitro is paid at the exit (Bears Repeating).
- **Ride height vs stacks**: the tiger dips before jumping and on landing, so the second tier of a
  stack only breaks if you land just before it ([Orient Express](crate-bible/levels/c3-03-orient-express.md)
  time-trial page). Stack height is a skill check *only* when the mount's body height varies.
- **Same prop, different answers**: three tower props with three different crate solutions
  (Orient Express, VII F2). Floating life crates over the road reward looking up.

### VIII.4 Water vehicles (jet board, jet ski)

- Right after boarding, a forgiving stagger of crates teaches that riding into a crate breaks it
  ([Hang Eight](crate-bible/levels/c2-03-hang-eight.md) W1-a: five boxes in a 2-1-2 stagger; ramming a
  striped crate pays all ten fruit at once).
- The mapped Jetboard Jetty runs open with a checkpoint and a floating crate line visible from far away
  ([Jetboard Jetty](crate-bible/levels/c4-3-3-jetboard-jetty.md): eight floating crates per run);
  the later run threads the same line between mines — "the crate line is the safe line until it is not".
- Height only through ramps: a `?` above a ramp arc reachable only with a boost, a moving mine just
  beyond (Hang Eight W2-b); an in-line pair on a ramp's flight path that needs a flip; a rising line
  of three whose third is too high for a plain jump ([Makin' Waves](crate-bible/levels/c3-05-makin-waves.md)
  S2-e, S3-e).
- Crates on moving rafts with iron or Nitro stacked on top (Jetboard Jetty S4-c, S4-f).
- The main route stays light because the time trial shares it; the dense content lives in the gem
  course and bonus (Hang Eight: 15 of its 23 main boxes on the board legs, 51 of 74 off-course).

### VIII.5 Rails (Crash 4)

[A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) is the only rail level in the set
([Draggin' On](crate-bible/levels/c4-4-2-draggin-on.md) has no rails despite its name; its hover
arcs follow the same "crates on the movement path" rule).

- **Three heights relative to the rail**: above it (jump from the rail), on or beside it (contact),
  below it at hanging height (hang under the rail).
- **Dodge = collect**: the first crate of each new rail move sits exactly where dodging the obstacle
  puts you — a row of three under a spiked board, beside the safe rail of a twin pair, hanging under
  a tower barrier (R1-b, R2-b, R2-g). The test version puts the crate just past the obstacle in the
  opposite posture (R1-f, R1-g).
- One crate sits on the rail line itself (R2-d); a `?` on a car bonnet marks the second rail's
  entrance (R2-a).
- A Real Grind uses obstacles for its lethal rail beats and places checkpoints on the entry ledge
  and dismount.
- Density: 26 crates across two rails, about one every 2 seconds; [Crash Compactor](crate-bible/levels/c4-2-2-crash-compactor.md)'s
  rail holds only four, placed at neon cues.

## Note IX

**Platforms and footing in the reference maps**

The level maps record every platform the route stands on, with its shape, size in crates (u), edges,
behaviour and role ([`GEOMETRY_STATS.md`](crate-bible/GEOMETRY_STATS.md) aggregates them). Sizes are
estimates read against crates in guide screenshots: treat them as ranges. This part says what
platforms are *for*. Part XV converts the sizes into this game's metres.

### IX.1 Footing is mostly static, and small where it matters

About three quarters of all recorded platforms are static. Moving, riding, phase, crumbling,
rotating, sinking and bouncy footing together make up the remaining quarter, and they are spent
where the level wants a clock (IX.3). Shapes split evenly between broad floors (rooms, decks,
corridors) and small footing (pads, tiles, stepping stones, pillars, planks). The size of a
platform follows from its role, not from the jump in front of it:

| Role | What it is for | Typical size (smaller × larger side) |
|---|---|---|
| `STEPPING` | a stone in a jump run | ≈ 2 × 2.5 u (smaller side 1.5–2.5 u) |
| `TIMING-STEP` | a step that moves, sinks, flips or is crossed by a hazard | ≈ 2 × 2.5 u |
| `LANDING` | where a committed jump ends | ≈ 2.5 × 3 u |
| `PERCH` | a stable spot to watch a hazard or line up a jump | ≈ 2.5 × 3 u |
| `SAFE-ISLAND` | a pocket of safety inside a hazard field | ≈ 2.5 × 3 u |
| `BONUS-PAD` | a crate deck or bonus entrance | ≈ 2.5 × 3 u |
| `CHOKE` | a narrow lane that forces one line | ≈ 3 u wide (2–3.5) |
| `REST` | a fixed floor between tests | ≈ 3.5 × 4 u |
| `CHECKPOINT-PAD` | the floor a checkpoint stands on | ≈ 4 × 4 u |
| `ARENA` | a room for enemies or a crate puzzle | ≈ 4 × 5 u, often much larger |

Three rules fall out of the table and recur in almost every level file:

1. **Checkpoints and rests stand on the widest fixed floors.** Crash 4's Rude Awakening brackets every
   challenge with a rest floor (courtyard, chamber, decks, cave floor, wall base, summit) and lets
   no two hazard groups touch. Snow Way Out puts every checkpoint on a 3 × 3 to 6 × 3 u pad. Crash
   2's Hang Eight puts all three checkpoints on docks, never on timed footing or the board. No level
   puts a checkpoint on a narrow ledge, a mud crossing, a moving platform or inside a pit.
2. **Crates live on decks, not on stepping stones.** Bears Repeating never puts a crate on its
   1.5–2 u pads; every crate group stands on a deck of 3 × 3 u or more. Road to Ruin keeps crates on
   rest platforms, never on crumbling or hazard tiles. Snow Way Out's 1–1.5 u wall-top carries
   crates in single file and nothing else. Collecting and precise footing are separate beats.
3. **The smallest footing is short and placed just before a change.** Crash Compactor and A Real
   Grind put their 1 u lanes immediately before a mode change (a rail, a bridge the player built);
   Ruination narrows to one tile wherever an enemy patrols, forcing a single counter. A choke is a
   few seconds long and ends in a wider floor.

### IX.2 Landing size is the difficulty dial

Gap width barely moves inside a level (X.2). What moves is the landing:

- **Shrink it.** Off-Balance's landings go 3 → 2 → 1.5 → 1 u and end on a 1 u plank under dragons.
  Crash Compactor's round footing goes from 4 u cog discs to 1.5 u posts to 1 u steel boxes. Snow
  Way Out's falling-ice crossings go from 2 × 2 slabs with a static pillar halfway, to pillars
  6–8 u apart, to 1 × 1 falling cubes on a 1.2 u path with no rest.
- **Occupy it.** An enemy waiting on a 2–4 u landing is the defining side-scroll coupling of Crash 2
  (Snow Go's seal on a ≈ 2 u pillar, Turtle Woods' enemy-on-landing pit, Snow Biz's hedgehog on a
  landing pillar). Crash 4 does the same with spiders over pillar landings (Rude Awakening) and
  enemies waiting where each new move lands (Off-Balance).
- **Make it move.** Air Crash escalates moving footing by axis: a lateral shuttle, static floating
  discs that need air steering, a hippo that sinks when stood on, a bobbing pillar, a pair of
  submerging pillars, then appearing pillars on the death route.
- **Keep the take-off generous.** Coupled landings are small (2–4 u), while teaching landings are
  wide; the take-off side is a floor or a perch. Turtle Woods gives a ? / ? perch over the Nitro
  floor and a rock before the last mud box, exactly where a one-shot jump needs a stable take-off.

### IX.3 Footing that keeps time, in escalation order

Timed footing is how Crash makes a short gap hard and how it forbids stopping (XI.3). The levels
introduce each kind in a mild form, then double or combine it:

| Footing | Mild form first | Escalated form | Examples |
|---|---|---|---|
| Moving (lateral, vertical, orbit) | a slow shuttle between fixed floors | a chain of movers, or a mover carrying a threat | Air Crash discs; Bears Repeating hung pads → lift discs; Crash Compactor's disc carrying explosives round a still player |
| Sinking / bobbing | one pillar, skippable by a fast jump | pairs, offset; enemies as sinking footing | Hang Eight pillar ×1 → ×2, hippos; Air Crash submerging pillars |
| Crumbling | a single tile beside the line, or a code shown once | runs with no rest, with fire or enemies | Road to Ruin: patterned tiles hold, plain tiles crumble; Bears Repeating's crumbling ice under slow-mo; Rude Awakening's skulls for the finale |
| Phase / switch-made | appears per switch on safe ground | half the squares solid under a toggle; outlines that close into iron | A Real Grind's phase bridge and half-solid field; Bears Repeating's closing lid |
| Rotating / tilting | one revolving pad by a wall | a ring of pads, enemies riding it | Ruination's ring of four hex pads, rats circling a floating green `!` |
| Falling (as you approach) | a stump that falls and recovers | a five-smasher colonnade where stopping kills | Cold Hard Crash's stumps relent at the end; Snow Way Out's falling cubes |

Two placement rules apply to all of them. **Timed footing follows a static teaching stretch**:
Rude Awakening gives about 2.5 minutes of static ground before its sinking blocks. And **a timed
crossing ends on a checkpoint floor or a wide rest**, never on another timed platform.

### IX.4 Surfaces are a code, previewed once in isolation

Ice, mud, electric strips, red-hot floors and coloured tiles change what a floor means. Crash shows
each code once where it cannot kill, then uses it:

- Snow Go's ice escalates in four steps: a walled field with one TNT where nothing can fall, a field
  with Nitro pairs, narrow icy bonus ledges, ice in front of an enemy. Snow Biz introduces ice on
  its widest pit-free floor, makes it a run-up that seals can steal, a downhill that carries you
  past crates, and finally a bounded patch whose step stops any slide.
- Snow Way Out previews its three floe types (frosted rests, clear slides, cracked breaks) on a single
  floe between two piers before the full field.
- Bear Down uses ice three times: with crates on it, empty, then stricter.
- Road to Ruin codes footing by texture: patterned tiles hold and plain tiles crumble.
- Stowing Away's electric strips run on both floor and ceiling with 2–3 u safe pads; the gravity
  mask makes the "gap" a choice of surface.

Ice never borders a lethal edge until momentum is the point of the beat (Snow Biz, XII.2).

### IX.5 Lane width and edges

Width is a dial the levels turn on purpose:

- **Walled corridors remove side falls from the main course.** Turtle Woods' ≈ 5–8 u walled lane
  leaves room to steer around enemies, which is why its early enemies are optional. Stowing Away's
  tubes are 4–5 u wide and walled, and the floor is continuous: the difficulty is across-path hazards.
- **Lethal space lies beside the line, not in it** (Draggin' On, Off-Balance): water or void runs
  alongside the walkway, so a lateral mistake kills while the forward line stays readable.
- **Roads narrow for finales and careful moves.** Diggin' It and Bear Down narrow from 5–7 u to 2–3 u;
  Crash Dash's lengthwise trench leaves ≈ 1.5–2 u late in the level; Bear It's ≈ 6–7 u road keeps a
  ≈ 2.5–3 u centre lane between TNT gates and Nitro pairs.
- **Vehicle lanes are slaloms.** Hang Eight's board legs run in a ≈ 6–8 u channel; Jetboard Jetty
  narrows from 8–12 u open water to 2–4 u channels between mines to a 2–3 u gate between whirlpools;
  Bears Repeating's bear valley is 10–14 u wide with 5–6 u tunnels, and each hazard takes one lane.
- **Railed edges mark depth-reading hazards.** Bears Repeating's toward-camera rope bridge (2.5 u)
  has railed sides and posts every 6–8 u as rests because depth is read late.

### IX.6 Platform grammar follows the camera

Each camera mode has its own platform grammar (XIV.3 gives the camera side):

| Camera | Typical footing | Typical gap | Examples |
|---|---|---|---|
| Into the screen | wide walled floors, ice fields, corridors 4–8 u | across-path pits 1.5–3 u, holes beside the line | Snow Go's into-screen sections; Stowing Away's tubes |
| Side-scroll | separate ledges 2–12 u, pillars, stepping stones | ≈ 2 u gaps, crushers on far banks, enemies on landings | Snow Go, Turtle Woods' secret, Rude Awakening's bonus |
| Toward the camera (chase) | one ≈ 5 u lane, slab islands | partial holes, fences, full-width pits late | Crash Dash; Bears Repeating's bridge |
| Vehicle | a channel or valley with lanes | few jumps, prompted, often with a crate on the lip | Hang Eight, Jetboard Jetty, Bear It |
| Side view, vertical | ≈ 2 u tiers, a stable tier every 2–3 | climbs of 12–20 jumps | Rude Awakening's climb; Crash Compactor's phase climb |

### IX.7 Platforms as tools and as route control

- **Unjumpable gaps, closed courts and one-way transitions remove alternatives.** Turtle Woods' rat
  pits (≈ 5–6 u, too wide to jump) force a descent and lock it until every mole is dead; its closed
  court makes a 2 × 5 crate wall unavoidable. Snow Go's free-fall shaft makes S4 a no-return
  section, so its only backward content sits directly behind the arrival point. The Eel Deal pairs
  each dead end with a through route and ends the second fork in a one-way hole.
- **Waiting spots are built into the geometry**: Hangin' Out's zig-zag ceiling meshes leave notches
  to wait in; Cold Hard Crash's disc channels have a 1 u curb; Piston It Away offers a raised piston
  to watch from.
- **Walls appear around checkpoints** (Ruination): rest is visible from the geometry alone.
- **Secrets hang off dangerous space**: behind a lion, a drop into the void, an iron block beside the
  raft (Draggin' On, Jetboard Jetty).

## Note X

**Gap observations in the reference maps**

Every level map lists its gaps with kind, width in crates, height difference, landing, lethality,
run-up, the move it needs, what it is coupled to and what failure costs. The figures below are
aggregated in [`GEOMETRY_STATS.md`](crate-bible/GEOMETRY_STATS.md).

### X.1 What a gap is made of

Bottomless pits and lethal water make up a little under half of all recorded gaps; the rest are
hurdles and barriers that act like gaps (Nitro lanes, fallen totems, low walls), floor holes,
drop-downs, stepping-stone runs, moving-platform crossings, lava patches, bounce chasms, safe water or
mud, crumble runs, launches, height gates, swings and a few lethal floors (red-hot, shark sand).
Nearly three quarters are lethal. The remainder fail softly: the
player falls out of a bonus, drops to a lower route and loses its crates, is trapped until a pit's
enemies are dead, or is slowed by mud. **Soft failures are concentrated where a lesson is new**
(Turtle Woods: two mud swamps and three rat pits turn failure into delay; Snow Biz: missed float-line
crates cost a climb, not a life) **and where precision is the point** (Cold Hard Crash's post field,
Piston It Away's crate stair). Bonus rooms hold the widest gaps and the smallest tops because a fall there
costs nothing (Rude Awakening, Snow Biz).

### X.2 Widths stay short

Recorded gap widths have a median of **2.5 u** (quartiles 1.8–3 u; 90th percentile 5 u), and the
lethal main-route gaps crossed on foot have the same median. The width barely changes within a level:
Rude Awakening keeps 1.5–3 u from start to finish, Cold Hard Crash, Ruination and Piston It Away
stay at about 1–3 u (median 1.5–2), and Snow Way Out keeps its static gaps at 1–4 u.

Width depends only a little on the move the gap asks for. Every jump type has a median between 2 and
4 u; only device crossings go further:

| Required move | Median width | Quartiles | Reading |
|---|---|---|---|
| plain jump | 2 u | 1.5–2.5 | the default lethal gap |
| running jump | 2.5 u | 2.4–3.5 | announced by a ramp or run-up |
| slide-jump | 2.8 u | 2.5–3.1 | a technique gate more than a distance |
| crate bounce | 2.8 u | 2.5–5.6 | tool gaps; widest 8.5 u |
| spin-extended jump (Crash 3/4) | 3 u | 2–5 | widest 6 u |
| double jump (Crash 4) | 3 u | 2.4–4 | the double jump buys height and margin more than length |
| held / high jump | 3.8 u | 1.8–4.5 | late, often with air steering |
| wall-run, swing | 5–6.5 u | 3–7 | device crossings |
| ride (vehicle, raft, disc) | 3 u | 2.5–4 | the vehicle sets the speed |

Long crossings use a device rather than a longer jump. Off-Balance keeps plain jumps at 1–4 u and
crosses wider gaps by swing, raft, lift or mask hover (5–6 u); every long crossing in Snow Way Out is
a moving platform tied to the mask or a vehicle. Running or maximum-distance jumps are rare on the
main route and live on optional routes (Snow Biz's gem course "maximum jump", Diggin' It's secrets).
Bear Down states it outright: a normal jump from the very edge clears the "big" ponds, so the speed
burst only buys take-off margin.

### X.3 The difficulty is in the coupling

About **three quarters of all gaps are coupled** to something else: an enemy on the landing, a hazard
cycle, a pursuer, an explosive on the take-off, a footing timer, a speed demand, a low ceiling. The
level files describe the same move in every game: keep the gap short and put the problem on its edges.

| Coupling | What it does | Examples |
|---|---|---|
| Enemy on the landing | the jump becomes jump-plus-attack; spin in the air before landing | Snow Go G-S3-c (seal on a ≈ 2 u pillar); Turtle Woods G-S1-d; Rude Awakening's spider over the pillar landing |
| Enemy at the take-off | the run-up must be cleared first | Snow Biz's hedgehog at a take-off edge; Bear It's seals |
| Hazard cycle on the far bank | wait on the near side, go when it rises | Snow Biz G-S2-d (crusher), Snow Go's drop-pillars, Road to Ruin's fire statues after a perch |
| Explosive on the take-off or landing | punishes a careless approach or landing | Snow Biz G-S1-a (TNT row on the take-off ledge); A Real Grind's Nitro mesas |
| Footing timer | the landing sinks, crumbles or moves | Hang Eight's sinking pillar, piranha in the gap, hippos; Road to Ruin's crumbling hex member |
| Pursuer | no time to line up | Crash Dash: the next hazard decides where you land |
| Low ceiling | the strongest jump is wrong | The Eel Deal's last gate: a regular jump passes, a dash-jump kills |
| Lane choice | a two-phase gate | Bear It's orca holes: the first leap shows the safe half, and the crate beyond is often on the other half |

Because of this, **a gap's danger rises in a level while its width stays flat**. The Eel Deal re-dresses
one timed pool five times: wide walkways to wait on, sinking pads that forbid waiting, a mid-pool
platform where waiting is sanctioned, no footing and three floating Nitro, then five floating platforms
with dash-jumps. Same clock, new footing each time.

### X.4 Landings and take-offs

- **Landings are designed, not leftover**: a crate on the landing to aim at, a targeted island, a walled
  crate platform (Diggin' It, Bear It). Crate markers on landings tell the player where to land on
  forced lines (VIII).
- **Coupled landings are small (2–4 u); teaching landings are wide** (Turtle Woods, Snow Go). The
  first-wave crate maps already showed single crates marking landings; the geometry maps show the
  landing itself shrinking as the level goes on (IX.2).
- **Run-up is given where a jump is committed**: Turtle Woods gives ≥ 4 u of run-up to each of its three
  lethal pits; Snow Biz's only running jumps on the main route are announced by an ice ramp.
- **Speed sections end on guaranteed landings**: both of A Real Grind's rails end in an automatic launch
  onto a checkpoint pad; Crash Dash's chases end in shelters.

### X.5 Height differences

Just over half of all gaps are level, a fifth rise and about a tenth drop. Height is rarely gained by
jumping up a gap: it comes from tools and rides (Snow Biz: steel arrow, elevator, crate staircases, gem
platform, return elevator), and each ride is a camera change with a checkpoint. Crash 4 climbs use
≈ 2 u risers marked by fruit columns (Bears Repeating) and vertical finales of 12–20 jumps with a
stable tier every 2–3 (A Real Grind, Crash Compactor). Drops are one-way doors: a free-fall shaft
(Snow Go) or a one-way hole (The Eel Deal) enforces route order and protects a payout.

### X.6 Teaching order for a gap type

The mapped stages show one way to introduce a jump:

1. **The move without a pit.** Rude Awakening teaches JUMP on a 0.5–1 u railed step, DOUBLE JUMP up a
   2–3 u dead-end wall and CRAWL under a hut, each with a prompt and nothing lethal; its first forced
   lethal gap arrives ≈ 80 s in.
2. **The pit beside the path.** Turtle Woods' hole beside the path with a box at its lip; Rude Awakening's
   floor hole beside the line.
3. **The full-width pit after a practice runway.** Turtle Woods G-S1-c.
4. **The coupled pit.** An enemy on the landing (Turtle Woods G-S1-d), a crusher on the far bank (Snow Go).
5. **The recombined pit under pressure**, usually at a section's end or on an optional route.

Turtle Woods also uses a harmless hurdle, then mud that slows the player.

### X.7 Gaps that are not jumps

- **Enforced descents and locks**: Turtle Woods' rat pits are walled squares too wide to jump; the
  trampoline exit appears only when every mole is dead.
- **Bonus entrances**: Snow Go's one gap meant to be fallen into is marked by a floating `?` and guarded
  by a Nitro on its take-off edge.
- **Lane narrowers**: Crash Dash's lengthwise trench narrows the lane instead of being jumped.
- **Surface gaps**: Stowing Away crosses its electrified floor by flipping gravity, not by jumping;
  A Real Grind's phase mask makes and removes footing.
- **Height gates**: a vertical "gap" reached with an arrow, a stack or an enemy bounce (Cold Hard Crash,
  Piston It Away's ISGN that must be left alive as the step back).

## Note XI

**Jump runs and cadence**

A *jump sequence* is a run of consecutive jumps with no rest between them. The maps record each one
with its length, moves, rhythm, widest gap, where the rest is and whether stopping is possible.

### XI.1 Runs are short and end on a rest

Across the maps the median run is **3 jumps** (Crash 4: 4.5), the widest gap inside a run has a median
of 2.5 u, and the longest ordinary runs reach 9–12 jumps. Vertical finales are the exception: Crash 4
builds 12–20-jump climbs on ≈ 2 u tiers with a stable tier every 2–3 jumps (A Real Grind, Crash
Compactor). The level files agree on the spacing of rests:

- a rest after **3–5 coupled jumps** (Turtle Woods, Snow Go, Hang Eight);
- runs of **2–5 jumps ending on a rest or a checkpoint** (Snow Biz, Air Crash, Bear It, The Eel Deal);
- Crash 4's **no-stop runs of 3–6 jumps split by a static rest** (Snow Way Out puts a solid pier, deck,
  pillar or boat every 2–5 jumps; Bears Repeating a railed scaffold or deck every 3–4);
- the **first lethal runs are 2–3 standing jumps where you can stop** (Rude Awakening).

Teaching stretches use isolated jumps with ≥ 4–6 u of flat floor between them (Turtle Woods). Runs
lengthen and rests shorten as a level goes on (Bear It: S1 separates its jumps with crate beats, S3 ends
with three holes in a row, S4 holds a no-stop triple).

### XI.2 Rhythm types

| Rhythm | Share of runs | What it is | Examples |
|---|---|---|---|
| Even | ≈ 40 % | equal gaps, equal beats; the default for teaching and for stepping stones | Snow Biz J-S1-a (three short level pits); Crash Dash's slab islands, one jump per slab |
| Syncopated | ≈ 30 % | uneven beats, set by something moving: wait for a pillar and a piranha, a log passes, two jumps, wait | Hang Eight; Piston It Away; Road to Ruin's rolling logs |
| Accelerating | ≈ 10 % | beats get closer; used to close a section | Snow Biz J-S2-a (two hops past hedgehogs, then the ramp-fed dash-jump) |
| Stop-and-go, isolated | the rest | jump, stop, jump; one jump per screen | Bear Down; the first lessons in every level |

Guides name the rhythm for the player: "count to two", "one-two", "jump, jump, dash, dash"
(Crash 2's Famitsu POINT boxes), *renzoku janpu* (consecutive jumps) and *pyon ×3*. A rhythm that can
be spoken can be learned, which is why Crash Dash alternates its holes and fences left–right–left: the
player reads a cadence instead of individual hazards.

### XI.3 No-stop comes from footing or a pursuer, never from width

About two in five recorded runs forbid stopping, and in every case the reason is the floor or a
chaser, not the size of the gaps: sinking blocks and shark sand (Rude Awakening, A Real Grind),
crumbling ice (Bears Repeating), falling cubes (Snow Way Out), sinking pads in an eel pool (The Eel
Deal), recovering stumps and lit TNT steps (Cold Hard Crash, Ruination), a boulder (Crash Dash), a
rope swing carrying a lit TNT (Snow Way Out's finale). Two corollaries:

- **"Keep moving" and "wait" never share a wall.** Draggin' On's wall shelves either crumble (keep
  moving) or are swept by dragons (wait), never both. Ruination fuses them only once, at its peak beat
  (fire statues say wait, crumbling floors say go), and Piston It Away's peak beats do the same.
- **Every timed crossing has a slow safe line and a fast line.** Hang Eight's guide dash-jumps the pillar
  gap without waiting; its time-trial advice is not to wait for footholds. Snow Go's twin log smashers
  leave a pocket, so one dash or two half-dashes both work. The fast line is a skill bypass, not a
  requirement.

### XI.4 Cadence in seconds

Where a guide's on-screen timer allows it, the maps measure the beat:

- **On a vehicle, one decision every ≈ 2–3 s** (Hang Eight: whirlpools 0:23, mine line 0:21, ramp 1 0:18,
  field 0:16).
- **On timed footing, one step every ≈ 1.5–2 s** (Hang Eight's hippos).
- **On rails, obstacle spacing tightens from ≈ 9.5 s to ≈ 2.5 s**, and rail switches come about once a
  second (A Real Grind); an oncoming cart is visible ≈ 1.5 s ahead.
- **Hazard cycles of ≈ 2–3 s can be watched once from a safe ledge**, so climbs run on wait-and-go
  (Draggin' On). Crash Compactor's fire cycles *lengthen* from ≈ 2–3 s to ≈ 4–4.5 s as more threats stack
  up: the window grows with the number of simultaneous problems.

Part XV.12 converts these beats into metres for this hero.

### XI.5 Where the hardest run goes

The hardest run in a section is placed where a retry is cheap: right after a checkpoint in Crash 4
(Draggin' On, Off-Balance; unstompable enemies first appear on narrow lanes right after a checkpoint in
Crash Compactor) and closing the section into the next checkpoint in Crash 2 (accelerating runs end
sections; checkpoints follow the hardest chains in Diggin' It and Bear Down). Timing gets more
forgiving before the last checkpoint of a level (Piston It Away). Finales recombine every earlier
answer: Bear Down's last strip asks for four different answers in a row.

### XI.6 Light jumps and late skills

- **A short or light jump is an advanced move.** Bear Down tests short jumps deliberately; The Eel Deal's
  low ceiling makes the strongest jump the wrong one.
- **Held jumps and air steering arrive late.** Bear It's orca hole 4 is a held jump from an ice edge with
  air steering, after three plain holes; its pond with totems on the landing asks for a move left in
  the air.
- **Crash 4's double jump is assumed, so its height gates stay modest** (Snow Way Out); its mask moves
  are taught alone first (Off-Balance: wall-run with a prompt over water, then the hover, then the phase,
  each recombined in later sections).
- **Forced rides put optional crate hops on a fixed beat** (Rude Awakening's vine, Bears Repeating's bear):
  the jump is a choice on the beat, not a survival test.

### XI.7 Rhythm and difficulty

Developers name monotonic escalation as a mistake: Crash 1's designer said every jump was slightly
harder than the one before, and Stormy Ascent was cut and Future Tense toned down for the same reason
([DEVELOPER_EVIDENCE.md](crate-bible/DEVELOPER_EVIDENCE.md), principle 3). The maps show the
alternative: a run, a rest, a harder run, a breather room (Stowing Away's shifting-wall room has no
hazard and no crate), then a test. Toys for Bob describes the target as a stream "almost rhythmic in
nature" that becomes flow once mastered (principle 6).

## Note XII

**Hazard patterns and telegraphs**

An obstacle is anything that threatens the player without being an enemy: crushers, fire, electricity,
falling and rolling objects, blades, spikes, mines, explosive crates used as geometry, collapsing
scenery, slippery or hot surfaces, closing doors and pursuers. The maps record each with its placement,
timing and telegraph, counter, what it is combined with and its role.

### XII.1 The hazard palette

Explosive crates used as geometry (≈ 23 % of obstacle records) and static blockers (walls, fences,
totems, trees; ≈ 21 %) are the most common, followed by crushers and pistons (≈ 11 %), fire (≈ 11 %),
mines, falling objects and electricity or lasers (≈ 7 % each), and water hazards, rolling objects,
spikes and slippery surfaces (≈ 5–6 % each), with floor holes, collapsing scenery, blades, turrets,
closing doors, sweeping fliers, pendulums, conveyors and wind making up the tail. About four in five are
lethal on contact.

Placement is mostly **across the path** (over half), then **on the flank** and **on a platform** (about a
fifth each) and **overhead** (about an eighth); pursuers are rare and concentrated in chase levels.
Counters split into **wait-and-go** (over a third), **jump over** (≈ 30 %) and **go around / steer**
(about a quarter), with destroy, outrun and slide under making up the rest. Roles: `TEST` and
`TIMING-GATE` (about a third each), then `AREA-DENIAL`, `TEACH`, `LANE-BLOCK` and `RHYTHM`.

### XII.2 Debut, repeat, invert, combine

These examples show how the mapped levels vary a hazard across repeated encounters:

1. **An encounter with room to watch.** Snow Biz's wooden pillar has a waiting bank, its first
   icicles a flat floor where the guide says "stop and wait", its first disc a waiting spot in front.
   Cold Hard Crash's disc channels have a 1 u curb to wait on; Piston It Away offers a raised piston.
   Crash 4 does the same: every hazard in Draggin' On and Off-Balance appears alone on safe ground before
   it is paired.
2. **Repeat without the pause.** Snow Biz's reprises remove the waiting spot: icicles → pit → smasher,
   smasher with icicles right behind, twin discs, faster smashers on the gem course.
3. **Invert the counter on a later instance.** Snow Biz's first icicles say stop and let them fall; the
   second set must be slid through immediately. Cold Hard Crash's smashers go from "wait" (a pair, a pair,
   three on ice) to a five-smasher colonnade where stopping kills.
4. **Combine one complication at a time.** Crash Compactor's fire goes from one sweeping jet with a crate
   on its table, to two alternating turrets, to two alternating hatches with a 4.5 s period and 2 s
   offset, to canisters at both ends of a bridge with a mutant on it, to a flamethrower on the climb.
   Diggin' It's electric fences add one complication per instance and end in a pit hidden behind the
   current that needs a slide-jump. Piston It Away's ≈ 20 pistons go single → a wave of four → a slow
   pair to shelter under → an in-phase pair → synced with an enemy's arms → behind a shield → sequenced
   on the death route.

**Signature hazards can debut as harmless scenery.** Draggin' On flies a spectral dragon over the opening
about a minute and a half before dragons sweep the first wall the player must climb.

### XII.3 Telegraphs are part of the geometry

Every lethal timing hazard in the maps announces its next window, and most announcements are physical:

| Telegraph | Examples |
|---|---|
| The hazard's own motion | a crusher's slow rise; a disc's position in its trough; pistons at full extension; barrels high on a pipe wall (The Eel Deal, Hangin' Out) |
| Colour and light | flashing water when the eel is live (The Eel Deal); red-hot undersides on presses (Stowing Away); strobing phase objects |
| Marks on the floor | green puddles where spiders drop (Rude Awakening); red target rings under a bomber's strikes (A Real Grind); the boss's ≈ 2 s strips before a slam (Jetboard Jetty); shadows |
| Visible approach | rolling wheels seen on a curved causeway (Rude Awakening); a cart visible ≈ 1.5 s ahead on a rail (A Real Grind) |
| Wind-up | a drawn crossbow, harpoons already stuck in the boards (Snow Way Out); a TNT counting |
| Prompts and signs | HANG, SWITCH and SWING prompts ≈ 2–3 s ahead (A Real Grind); neon signs where the camera cannot help (Crash Compactor) |

Developers say the same: Vicarious Visions added tells to spikes that fired without warning when testers
stalled; Toys for Bob's rule was difficulty "fair and not cheap", with precision in how things are
telegraphed; Naughty Dog dropped a lava level because orange Crash would not read against it
([DEVELOPER_EVIDENCE.md](crate-bible/DEVELOPER_EVIDENCE.md), principle 5). **A telegraph needs contrast as
well as timing.**

### XII.4 Placement patterns

- **A hazard on the landing chooses the landing side** (Crash Dash: two quick pits then a fence, so land
  left; a pit with a fence on the landing's left, so jump on the right).
- **Gates accept two strategies** (Snow Go's twin smashers leave a pocket: one dash or two half-dashes).
- **The same object can make opposite demands** (Hang Eight: ramp 1 rewards maximum boost, ramp 2 punishes
  it, 2–3 s apart; Diggin' It's speed pads point straight at the next hazard).
- **Proximity and pressure triggers make stopping the danger** (Cold Hard Crash's icicles fall when you
  approach; Piston It Away's floor plates fire a beam from behind, and a `?` on a pedestal beside one
  tempts the stop).
- **Machine and enemy can share one cycle**, so one input clears both (Piston It Away).
- **Non-lethal hazards cost distance or time** where a pursuer makes time the currency (Crash Dash's mines
  launch and slow rather than kill).
- **Knockback first comes where a wall catches you, later over voids** (Off-Balance, Draggin' On).
- **Hazards recur across modes**: on foot, on the raft and on the vehicle (Jetboard Jetty).

### XII.5 Explosives as architecture

Explosive crates are the most common obstacle in the maps, and their job is geometry:

- **Nitro builds lanes, hurdles and edge walls.** The Eel Deal's Nitro room
  builds a 1 u lane (a `?` between two Nitro), a 2-high hurdle and the cover for a secret door; Bear It's
  Nitro pairs fix a ≈ 2.5–3 u centre lane; floating Nitro replace stepping stones in an eel pool.
- **TNT is terrain**: a step, a bridge, a springboard, an ambush (Off-Balance: a strong crate on a TNT is a
  +3 u wall step; Ruination's TNT stacks fill a ledge so they must be landed on as timed steps).
- **Explosions are moving hazards beside the route** (Bears Repeating's giant Nitro block sits beside a row
  of 2–3 u steel blocks: trigger it, then outrun it).
- **In early stages, explosive floors and rows appear only on optional routes** (Turtle Woods, Snow Go,
  Hang Eight).
- **A timed hazard never shares space with a new explosive lesson** (Rude Awakening places its only timed
  hazard between its two TNT lessons).

### XII.6 Hazard stretches, rewards and timers

- **Hazard-only stretches have no enemies** (Stowing Away's engine room is a gallery of timing gates with
  no enemy; Snow Way Out; Crash Compactor's crate-free junk arena tests timing before the bonus).
- **Two clocks on one footing appear only in finales** (Snow Way Out's rope swings each carry a lit TNT).
- **Hazards double as rewards** (inferno crates, Nitro lids, a 36-crate Nitro block).
- **Closing geometry is a timer** (Bears Repeating's crate slot under a lid that turns to iron; Stowing
  Away's invisible frames that turn to iron).
- **Optional routes remix the hazards on worse footing** (Piston It Away's death route; Snow Biz's gem
  course; Road to Ruin's death route swaps static timing for moving platforms and rolling logs).
- **An enemy can weaken a hazard** (The Eel Deal: knocking a scrubber into a fan breaks a blade).

### XII.7 Pursuers

Chases are a separate grammar (VIII.2 for crates):

- **The pursuer nearly fills the lane** (Crash Dash: a ≈ 4 u boulder on a ≈ 5 u lane), so the only exit is
  forward.
- **Chase hazards ask for a lateral move or a jump, never a stop**: partial holes, full-width pits,
  half-width fences, mines that cost distance.
- **Shelters split the run into short chases**, each holding a checkpoint and releasing a fresh pursuer.
- **Chase endings are geometric**: a bridge destroyed behind the player, a bridge that drops the boulder.
- **Bees and chasing enemies punish stopping beside crates** (Diggin' It).

## Note XIII

**Enemy positions and counters**

The maps record each enemy (or enemy group) with its archetype, behaviour, counter and what fails,
placement, role and whether it first appears alone on safe ground.

### XIII.1 The roster is simple; placement does the work

Archetypes split roughly into fifths: static or rooted enemies, 1-D patrollers, shielded or armoured
enemies that need a specific counter, and fliers plus projectile throwers, with burrowers and
ambushers, chasers, hoppers, loop patrollers, swimmers and a few chargers and mini-bosses making up the
rest. **Spin** defeats three enemies in five; **avoid** is the answer for a third (vehicles,
indestructible mines, pursuers); **stomp** works on a quarter and **slide** on a fifth; body slam,
shooting (Crash 3's bazooka), explosives and flinging cover the rest. What fails is most often **the
wrong phase** (attacking while blades are out, during a dash or a discharge), then **contact from the
front** (shields) and **spinning** an enemy that punishes spins (spiked rats, flame helmets).

The geometry pass says the same thing in every game: **an enemy's placement matters more than its
behaviour.** Snow Biz makes its hedgehog harder four times without changing it: first on a long flat
after C1 with an Aku Aku crate between it and the next one, then on a take-off edge, then on a landing
pillar, then just beyond a sprint where you must stop. Snow Way Out's crossbow snipers matter because
they sit above posts 1–1.5 u wide. Ruination narrows the lane to one tile wherever an enemy patrols.

| Placement | Share of records | What it asks |
|---|---|---|
| On the line | ≈ 30 % | engage or pass; the default and the teaching position |
| On the landing | ≈ 15 % | attack while landing (spin in the air), the side-scroll signature |
| Between hazards | ≈ 9 % | one input must clear both, or the waiting spot is taken |
| Flank | ≈ 9 % | lateral pressure on a narrow line |
| In the pit or water | ≈ 6 % | a timed gap (piranhas, eels, sharks, orcas) |
| Above | ≈ 6 % | a sniper, a dropper or a hovering drone |
| Guarding a crate | ≈ 5 % | the deck guard occupies the only standing space beside the crate |
| Take-off edge | ≈ 4 % | the run-up must be cleared first |

Roles are spread evenly: `HURDLE`, `TEST`, `TIMING-GATE` and `GUARD` each cover about a fifth of enemies,
`GATEKEEPER` and `TEACH` an eighth each, and `TOOL/STEP`, `PROJECTILE` and `AMBUSH` the rest.

### XIII.2 First encounters in the mapped levels

Most level files describe a new enemy kind's first appearance as forgiving. The strict test, alone on
safe ground, holds for about a third of recorded debuts overall: a fifth in Crash 2, a third in Crash 4
and half in Crash 3. The usual forms are:

- **alone on a wide floor**: Turtle Woods' turtle after C1; Draggin' On's first gong monk with a wall
  behind it; Jetboard Jetty's lone pirate on a wide dock; Rude Awakening's hub crab;
- **with an opt-out**: Turtle Woods' ≈ 5–8 u lane lets the player steer around its early enemies, which its
  guide says need not be killed; Diggin' It introduces its plant alone and its guide says it can simply be
  ignored;
- **with a mask at hand**: Snow Biz puts an Aku Aku crate between its first hedgehog and the next; Diggin'
  It's first mines come right after a mask crate, so the first mistake is forgiven;
- **right after the counter is given**: Crash 4 introduces mask-gated enemies immediately after their mask
  (Stowing Away's shielded lab assistants follow the whirlwind pickup; Off-Balance's mask enemies follow
  each mask), so the enemy and its answer are taught together;
- **in a harmless form first**: spider puddles before the spider and an out-of-reach thrower before the
  village throwers (Rude Awakening); a sniper first shown from a safe pad below it (Snow Way Out);
- **on a checkpoint pad**: Snow Way Out's helmeted stomp-only blocker first appears on the C4 pad itself,
  and Crash Compactor's unstompable enemies appear alone on narrow lanes right after a checkpoint, so a
  mistake costs nothing.

Exceptions are deliberate. Ambushers sit on landings from the start (Snow Biz, Crash Compactor), the
secret course breaks the rule (Turtle Woods), and Crash 2 often debuts an enemy on roomy ground next to
a crate rather than alone (Cold Hard Crash, Ruination, Piston It Away).

### XIII.3 Escalation ladders

Each enemy kind climbs a ladder of placements, usually one rung per appearance:

- **Patrol axis**: across the path, so it can be timed past → along the path, so it must be engaged → waiting
  on a landing (Turtle Woods).
- **Context**: alone with a wall behind it → over a 1-deep walkway → a gallery of 3–4 → paired bells where
  you wait for both strikes (Draggin' On's gong monks).
- **Geometry around one counter**: open floor → across a raft gap → drones hovering inside the gaps between
  pads → hurdles on a narrow toward-camera bridge; the counter (hit the owner) never changes (Bears
  Repeating's drone owner).
- **Footing**: from solid tiles to crumbling ones (Road to Ruin).
- **Numbers**: Penky groups of 4 → 4 → about 8, ending in an arena at the gate (Sphynxinator); mole pits
  2 → 4 → 4 (Turtle Woods).
- **Hazard pairing**: a shield researcher alone → beyond a hole → beside Nitro (Tomb Wader); knock-back
  enemies are paired with holes or Nitro once known (Future Frenzy, Gone Tomorrow).
- **Two-state gates**: Bear Down's worker slab (lowered: jump; raised: ride under) appears seven times,
  each adding one complication, ending in a double gate with a fake-out hold.

### XIII.4 Groups and mixed counters

- **One move can solve a group**: sliding penguins come down lanes in file, and spinning the leader
  bowls the rest (Snow Biz); seals die together when the first is hit (Snow Go). Groups that unlock or
  die together make one decision out of several enemies.
- **Mixed counters test switching**: The Eel Deal's scrubbers want a spin or slide while its spiky rats
  forbid the spin, and its guide then sends them "one after another". Diggin' It gives each enemy its
  own counter (slide-only lizard, slam-only plant, stomp-only rats).
- **An explosive beside an enemy changes the counter**: stomp instead of spin, so the blast does not
  catch you (Piston It Away); Crash 4 places fodder next to TNT so the blast can take them (Crash
  Compactor).
- **The floor decides the counter**: a belt carrying you away from an MTAT gives time to shoot it, a belt
  carrying you toward it means spin (Gone Tomorrow).

### XIII.5 Enemies as tools, bait and signposts

About one enemy in twelve is recorded as a tool or step, and the level files return to the idea
constantly:

- **Steps and springboards**: Turtle Woods' turtle under a floating box above jump height and the
  ostriches' backs in the secret; Air Crash's hippo; Ruination's rats on a rotating ring as the only way
  up to a floating green `!`; Piston It Away's robot below the turret ledge, which must be left alive as
  the step back on the box-gem return, and its bounce chains on the death route.
- **Projectiles**: The Eel Deal's scrubber knocked into a fan breaks a blade; Crash enemies flung into
  crates and switches.
- **Bait**: Jetboard Jetty's pirates walk into a lit TNT; chasers are lured into mines and under the
  boss's slams.
- **Signposts**: Draggin' On's lion stepping out of an archway marks the secret walkway.
- **Rhythm setters rather than blockers**: throwers, bombers and sand sharks deny areas and set the beat
  (A Real Grind, Rude Awakening); Hang Eight's flytraps are planted and its piranhas pulse in gaps.

### XIII.6 Enemies on fast lines, ice and vehicles

- **Enemies attack momentum, not health**, on ice and slopes: Snow Biz's seals on the ice patch matter
  because being turned or stopped loses the run-up for the closing jump.
- **On rides that cannot attack, enemies are hurdles and timing gates**: Bear It has no spin on the bear,
  so seals and orcas are pure avoidance; Bears Repeating's skiers take one lane at a time.
- **Vehicle enemies are moving lane blockers**: one on a wide slope first, then two side by side in a
  tunnel (Bears Repeating).
- **In into-screen downhill stretches enemies arrive as projectiles; in side-scroll strips they guard
  landings** (Cold Hard Crash, Ruination, Piston It Away).
- **Indestructible threats become wait-then-outpace gates** (The Eel Deal's mines under the hanging mesh).

### XIII.7 Density and biome

The median section holds about 2 enemies (Crash 2: 4, Crash 3: 3, Crash 4: 1). Crash 4 runs one enemy
type per biome (Rude Awakening's crabs on the beach, spiders in the temple, throwers in the village,
plants on the wall) and keeps hazard-only stretches free of enemies (XII.6). Naughty Dog's account of
why crates exist is the reverse view of the same budget: with only two or three enemies on screen, the
next challenge had to be a pit or far away, and crates filled the gap
([DEVELOPER_EVIDENCE.md](crate-bible/DEVELOPER_EVIDENCE.md), principle 11).

**Telegraphs** are facing direction and visible cycles: quills, arms, shields, crouches, a planted
wind-up (Piston It Away; Crash 3's enemies all run on cycles, none chases).

## Note XIV

**Section structure and camera framing**

Each level map lists the ordered beats of every section (gap, enemy, hazard, crates, rest, checkpoint)
with counts. This part reads those sequences as a whole: how dense a section is, how it opens and
closes, how the camera changes the grammar and where the level spends its rests.

### XIV.1 Density per section

| Game | Median gaps per section | Enemies | Hazards | Beats |
|---|---|---|---|---|
| Crash 2 | 3 | 4 | 3 | 10 |
| Crash 3 | 2 | 3 | 2 | 12 |
| Crash 4 | 2 | 1 | 1 | 6 |
| All | 3 | 2 | 2 | 9 |

A Crash section between checkpoints holds about nine beats (six in Crash 4, ten to twelve in Crash 2
and 3), and roughly one new element (VI.2 for crates). Crash 4's sections are shorter and sparser per section but more numerous: its checkpoints
are closer together (Snow Way Out's late checkpoints come close because the falling-ice stretches kill
most).

Three sample sequences show the shape (abridged from the level files):

- **Ruination S2** (Crash 2): pad with a lizard (jump past) → TNT ledge with two lit stacks and a monkey →
  crumbling ledge with two Nitro → arrow pad (a TNT; a loose mask above) → `!` room → one-tile walkway with
  a monkey walking away → C2 and a gem pad. *Three gaps, three enemies, three hazards; the walkway choke
  closes the section.*
- **Tomb Wader S1** (Crash 3): scarab gauge (the water clock) → handle and door → channel 1 with a disc and
  two wet crates → stairs → dry path with crates → spiked mummy, alone → `?` + Nitro → door → channel 2 with
  TNT stepping stones → stairs → shield researcher, alone, dry → C1 at the bonus pad. *Every new enemy
  appears alone on dry ground between two water crossings.*
- **Snow Way Out S5** (Crash 4): side view, the falling-slab gorge in two halves with a pillar rest → a house
  balcony landing with a crate → a dock with a single floe (the surface preview) → an inferno-crate pyramid
  and a tape. *Two gaps, two hazards, no enemy: a hazard section with a built-in preview of the next one.*

### XIV.2 How a section opens and closes

- **Open safe, close hard.** Sections start on a rest floor or checkpoint pad with a teaching beat
  (Rude Awakening brackets every challenge with a rest floor) and end with the hardest run before the
  next checkpoint, or put the hardest run right after a checkpoint so retries are cheap (XI.5).
- **One element per section.** Each section adds one family (a hazard, an enemy, a footing) and recombines
  it with what came before; Rude Awakening never times a hazard and handles a new explosive at once.
- **The previewed element.** A section often ends with a harmless preview of the next section's idea
  (Snow Way Out's single floe before the floe field; Draggin' On's harmless dragon fly-over).
- **Rests are visible.** Walls appear around checkpoints (Ruination); a secure pad is named as a breather
  in the guides (Road to Ruin's gem path); Stowing Away's shifting-wall room has no hazard and no crate.

### XIV.3 Camera modes carry grammars

Sections are into-screen about half the time, side-scroll about a third, and vehicle or
toward-camera chases about a sixth. The level files agree that each camera has its own grammar (IX.6 for
footing):

| Camera | What it is used for | Typical beats |
|---|---|---|
| Into the screen | depth, arenas, lateral choice | wide floors, across-path hazards, holes beside the line, enemies to engage; may have no forced gap (Future Frenzy's into-screen half) |
| Side-scroll | timing and height | separate ledges, ≈ 2 u gaps, crushers on far banks, enemies on landings |
| Side view, vertical | climbs | ≈ 2 u tiers, a stable tier every 2–3, prompts for new verbs |
| Toward the camera | chases and count traps | lateral moves only, alternating hazards; railed sides where depth is read late (Bears Repeating's bridge) |
| Vehicle or ride | slalom and speed | lanes, boost gates, few prompted jumps with a crate on the lip |

**Change modes at a one-way transition**, such as a lift top, free-fall shaft, dock or automatic
rail launch onto a pad (Snow Go, Hang Eight, A Real Grind). The camera
always shows the axis being tested (A Real Grind: rail 1 tests vertical dodges in a side view, rail 2
lateral switches in a chase view). Where the camera cannot help, signs do (Crash Compactor's neon signs
cue rail inputs and hidden ledges). Snow Go even uses the vertical framing limit as a design tool, hiding
a switch above the camera frame.

### XIV.4 When each element first appears

Along the main route (0 = first section, 1 = last), median over the levels that use it:

- **Enemies**: patrollers, throwers and fliers debut in the first section (0); shielded enemies early
  (0.1); static enemies, swimmers and chargers around 0.3; burrowers and ambushers, loop patrollers and
  hoppers mid-level (0.5); chasers 0.6; mini-bosses late (0.8).
- **Obstacles**: pendulums, closing doors, leaping creatures and sweeping fliers are first-section ideas
  when a level is built around them; slippery surfaces 0.2; turrets, fire, crushers, explosive crates,
  spikes, water and static blockers around 0.3; collapsing scenery 0.4; falling objects, mines, low
  barriers and tilting footing mid-level (0.5); blades and wind 0.6; rolling objects, electricity and
  hidden holes late (0.7); sliding walls 0.8.
- **Gaps**: pits, lethal and timed water, lava, mud and lethal floors at once (0); swings, floor holes and
  stepping stones early (0.1–0.2); hurdles and drop-downs 0.3; moving-platform crossings, crumble runs and
  launches 0.4; height gates mid-level (0.5); bounce chasms and timed hazard crossings late (0.7).

The order follows the teaching rule: the plain version of an idea first, the coupled and hidden
versions later. Rolling objects, electricity, hidden holes, chasers and bounce chasms come late because
they combine a clock or a tool with something the player has already learned.

### XIV.5 Route shape and enforcement

- **Channel the route.** Naughty Dog cut its first two Crash 1 levels because open space let Crash walk
  around the enemies, and Toys for Bob returned to "linear hallway" levels
  ([DEVELOPER_EVIDENCE.md](crate-bible/DEVELOPER_EVIDENCE.md), principle 1). Every map shows a single readable
  main line with side content hung off it (Snow Way Out never doubles back; its search content is lateral
  or behind waterfalls next to rests).
- **Enforce order with geometry, not text**: unjumpable gaps, closed courts, one-way drops, a hole in front
  of the last payout (IX.7).
- **Loops and hubs are rare and deliberate** (Gone Tomorrow's hub makes the route a loop; Air Crash's board
  course loops so a missed ramp crate costs a lap, not a life).
- **The skill ceiling sits beside the critical path**: gem routes, death routes, bonus rooms and time-trial
  lines hold the hardest recombinations (VI.4; Future Tense's rework kept the critical path smooth and the
  skill ceiling in the death route and time trials).

## Note XV

**Engine measurements, probe conditions and reference comparisons**

The measurements below come from this game's Player and Level ([`skate-crate-probe.json`](https://github.com/kiranmatthews/Prototype-Fork/blob/9df65927eeac4909995c30e2f587e4a136577ecb/docs/crate-bible/data/skate-crate-probe.json),
`node tools/probe-crate-skate-rules.mjs`; jump peaks from [JUMP_MOTION_STUDY.md](JUMP_MOTION_STUDY.md));
enemy and hazard timings were read from the code named in each table.

The earlier computed estimate for a full ollie at cruise (≈ 6.6 m) was wrong by almost 3 m because
it ignored the charge acceleration. **Measure the move a gap depends on; do not compute it.**
Transfer notes in the level files written before this measurement quote ≈ 5.6 m for the running jump;
the values in this table supersede them.

The following comparisons and pipe measurements accompanied the original authoring tables.

### XV.8 Crate and rail mechanics

| Crash relationship | In this engine |
|---|---|
| A 3-high stack needs a tool | needs ≥ 5 crates (or a ceiling) to defeat the double jump |
| Bounce chain lid to lid | single crates ≈ 5 crates apart on foot, ≈ 6 on the board at cruise |
| Ride crates break on contact | a held movement direction breaks ordinary wood at any board speed. The 12.5 m/s smash threshold applies to a neutral coast |
| TNT stomp = 3-count, spin = instant | same on foot; on the board a slow bump lights it, a fast hit kills |
| Crates as stepping stones that break as used | crate rows as grind bridges that break as ridden (one-way) |
| Ride stack only breaks low tier if you dip | a fast board clears whole 2–3 stacks: stacks are *not* a height check on the board; use floating crates above the line instead (ollie apex 1.7 m, grind-jump 2.4 m) |
| Explosives shape the riding line | TNT and Nitro can sit directly on a grind rail. Verify a jump and re-grind, a rail switch, or a puzzle solution at riding speed (XVI.10). |
| Restarts at section boundaries | Place a checkpoint where a retry should start or a demanding stretch has been cleared (VI.1). |

### XV.13 Geometry and encounter examples

| Crash relationship (measured in the maps) | In this engine |
|---|---|
| Plain lethal pit ≈ 2 u (two in five gaps) | plain band 2.5–4 m on foot, 3.5–8 m on the board; difficulty from coupling, not width |
| Held, spin-extended or double-jump gaps: medians 3–4 u, widest 6–8 u | committed band 4–4.8 m on foot, or a double-jump gap 5–8 m once taught |
| Gaps crossed by a crate or enemy bounce: median ≈ 3 u, widest 8.5 u | tool gaps > 8 m on foot: a crate or arrow bounce, a turtle shell or `trampoline` |
| Teaching jumps isolated, ≥ 4–6 u of flat floor between | ≥ 5–7 m of flat floor between teaching jumps; more on the board (one beat, XV.12) |
| Coupled landings small (2–4 u), teaching landings wide | landing pads 2.5–4.5 m deep when coupled; ≥ 6 m deep when a lesson is new (coyote and edge catch forgive the take-off, nothing forgives a short landing on the board) |
| Rest after 3–5 coupled jumps | same count; a rest is a fixed floor at least one beat long with nothing timed on it |
| No-stop runs come from footing that disappears or a pursuer, never from width | `crumble`, `phasepad`, sinking `mover`, `boulderChase` |
| Enemies as steps or springs (turtle, hippo, frog) | `turtle` shell, a stomped `grunt` carcass as a projectile, `grindosaurus` spine |

| Band | On foot | On the board | Crash relationship it replaces | Use |
|---|---|---|---|---|
| Step gap | ≤ 2.5 m (≤ 2 u) | ≤ 3.5 m | puddles, mud, cracks, hurdles | rhythm and teaching; no real risk |
| Plain jump | 2.5–4 m (2–3.5 u) | 3.5–8 m (full ollie at cruise) | the plain 1.5–3 u pit (two in five Crash gaps) | the default lethal gap |
| Committed jump | 4–4.8 m (3.5–4 u) | 8–12 m (needs charge or a run-in) | Crash's running or held jump | a test; needs ≥ 3.5 m of flat run-up on foot |
| Double-jump or full-charge gap | 5–8 m with the double jump (4.5–7 u) | 12–13 m at charge maximum | Crash 4's double jump; Crash's longest held jumps | late, after the double jump (or the charge) has been taught alone |
| Tool gap | > 8 m on foot | > 13 m | crate bounce, arrow, enemy bounce, ride, swing, vine | bounce (crate, arrow, `trampoline`, turtle shell), `ropeswing`, `mover`, grind line |

| Engine kind (skin) | Behaviour and timing | Defeated by | What fails | Leaves | Box | Crash archetypes it can stand in for |
|---|---|---|---|---|---|---|
| `grunt` (Coral Crab) | 1-D patrol at `speed` | spin, stomp, slide or slam | — | a stomped carcass you can spin into crates as a projectile; the stomp bounces 2.7 m above its back (3.8 m above the floor) | 1.3 × 1.1 m | rats, armadillos, seals, penguins, lab workers, hedgehogs (rolled-up phase excepted) |
| `spiker` (Bristleback) | 1-D patrol | spin, slide or slam | **stomp** (the spikes hurt) | — | 1.3 × 1.1 m | porcupines (spiked phase), spiked shells, anything Crash teaches "don't jump on" |
| `turtle` (Mossback) | patrol at 0.7 × `speed` | stomp, spin (ghost skins recoil spins) | spinning a ghost skin | a **shell trampoline** with a 1.40 m belly: stomping the live turtle or landing on the shell bounces to 5.2 m above the floor (7.3 m with Jump held; 6.9 / 9.1 m with a double jump); a spin flings it | 1.3 × 0.9 m | Turtle Woods' flip-and-step turtles; enemy-bounce steps |
| `charger` (Russet Bull) | patrols at 0.25 × `speed`; when you are within 3.6 m of its lane and 2.5–26 m along it, it plants for a **0.70 s windup** (0.55 s for ghost skins), dashes at 3.4 × `speed` for up to 1.3 s or to its patrol end, then is **dizzy for 1.1 s** | anything during the windup, patrol or dizzy spell | anything during the dash (untouchable, lethal) | — | 2.6 × 2.0 m (bull ×1.8) | rhinos, bulls, ramming lab robots, any telegraphed charge |
| `hopper` (Spring Frog) | crouches 0.45 s, then leaps (8.6 m/s up: ≈ 1.5 m high, ≈ 0.7 s in the air) moving forward at `speed` | stomp **only while grounded**, spin | stomp in the air (your feet pass under it) | — | 1.3 × 1.1 m | Toad Village frogs, leaping fish, bouncing enemies |
| `floater` (Violet Watcher) | hovers 1.65 m up; if you are within 12 m along and 6 m across, swoops every 2.6 s, dipping to 0.35 m over 0.8 s | spin (a jump-spin while it hovers, or any spin during the swoop) | **stomp** | — | 1.3 × 1.1 m | bees, bats, vultures, pterodactyls, drones |
| `sentry` (Ember Sentry) | rooted; tracks ≥ 1.3 s, charges 0.55 s, fires a 10.5 m/s orb (range 32 m, life 3.4 s), cools 0.85 s: one shot per ≈ 2.7 s. **Fires only with a clear line**: walls, live crates and ground block it | any hit to the body | standing in the shot line | — | 1.05 × 1.15 m | turrets, lab gunners, throwing enemies, fire-breathing statues that aim |
| `spinner` (Brass Whirler) | blades **out 2.2 s** (lethal, untouchable, 2.1 m wide), **in 1.35 s** (harmless, open, 0.8 m wide) | any hit while retracted | any contact while extended | — | 2.1 or 0.8 × 1.1 m | spinning blade robots, flame-holding guards, any timed-threat enemy |
| `moa` | patrols and idles; within 3.8 m (and 1.8 m of its height) for ≥ 0.8 s it winds up 0.62 s (aim locks after 0.32 s), pecks 0.36 s (beak live 0.08–0.25 s), then **recovers 0.9 s** with a harmless body | spin, stomp or any ordinary attack | the peck | a harmless roast | 1.65 × 2.95 m | ostriches, big birds, tall telegraphing melee enemies |

Missing archetypes compared with Crash: burrowers that pop out of holes, swimmers (eels, orcas,
piranhas), shielded fronts that must be attacked from behind, free pursuers and mini-bosses.
Approximate them with the vocabulary above and the hazards in XV.11 (a `spinner` on a short range for
a flame guard, a `hopper` on a zero-length patrol beside a pit for a leaping piranha, a `stone` or the
level's `boulderChase` for a pursuer) rather than inventing behaviour in level data.

| Component | Behaviour and authored fields (defaults) | Timing inside one cycle | Crash analogues |
|---|---|---|---|
| `crumble` | breakaway pad; `shake` warning (0.85 s), `speed` fall acceleration (30 m/s²); returns 10 s after dropping | shakes on contact, then falls | crumbling ruin tiles, collapsing bridges, sinking logs (one-shot) |
| `phasepad` | flips between solid + burning and ghost + dark; `cycle` (4 s), `amp` on-share (0.5, range 0.1–0.9), `phase` **as a fraction of the cycle** | solid for `amp × cycle`, strobing for the last 0.9 s; while dark it is not ground | timed platforms, Crash 4 phase objects |
| `mover` | platform on an axis: `amp` travel each way (4 m), `speed` in **radians per second** (0.6), `phase` in radians; optional `orbit`, `spin` (degrees per second), `bounce` | sinusoidal: period = 2π / `speed` (10.5 s at the default), peak deck speed = `amp × speed` (2.4 m/s) | moving platforms, rafts, lifts, floating logs |
| `crusher` | stomping block over a deck: `cycle` (3.2 s), `phase` in seconds | hangs 38 % (1.2 s) → **slams 8 %** (0.26 s, lethal) → rests 24 % (0.77 s, a solid block) → rises 30 % (0.96 s) | pistons, smashers, drop pillars, falling slabs |
| `pendulum` | swinging bob: `len` (5 m), `amp` radians (1), `speed` radians per second (1.6), `phase` | period 2π / `speed` (3.9 s); the bob crosses the centre line every half period (2.0 s) | swinging logs, axes and blades |
| `stone` | rolling boulder patrolling along Z, or along X with `axis: 'x'`: `range` half-travel (20 m), `speed` (6 m/s), `radius` (0.9 m); it needs flat ground under all of its run | constant speed, turns at each end | rolling logs, barrels, patrolling boulders |
| `firetiki` | turning carved head sweeping fire: `amp` sweep (28°, ≤ 60), `range` reach (7.1 m, 1–16), `cycle` (7.8 s, 4–30), `phase` in seconds | turns while cool 54 % (4.2 s) → **warning 16 %** (1.25 s, still) → **fires 23 %** (1.8 s, sweeping ±65 % of `amp`) → cool 7 % | fire statues, flamethrowers, steam vents |
| `ropeswing` | grab rope swinging in a plane: `len` (6 m), `amp` radians (0.85), `speed` (0 = natural pendulum), `phase`; `range` + `cycle` make the anchor travel | — | vines, swing ropes, hanging hooks |
| `spinbridge` | timber the player spins open: `cycle` opening seconds; `hold` folds it after that long, otherwise it latches. A body on the ground behind its hinge is held at the brink until the leaf has landed (a jump with the spin in it goes on over) | a timed leaf is sprung: drawn down for the last 0.16 s of its hold, then let go, and it **throws** whatever is on it or in the air over it up and back over the hinge, a tumbling wipeout that crashes and bounces on the bank | Great Gate plank, drawbridges |
| `trampoline` | Set `bounce` to the upward launch speed in m/s (default 22). Holding Jump on contact multiplies it by `amp` (default 1.25). Older static pads can still use `speed`. | Every launch uses the Carlisle rise, float and landing gather. A `mover` with `bounce` uses the same launch and a 1.25 held multiplier. Its `speed` and `amp` still set platform motion. |
| `speedpad` | board boost deck: `speed` target speed, `cycle` hold seconds. Its green chevrons run along its own −Z: turn it with `yaw` so they point down the line (it boosts a rider whichever way he crosses it) | — | speed pads (Diggin' It, Crash Dash) |
| travelling `rail` | `amp`/`speed`/`axis` move the whole line on a cycle | sinusoidal like a mover | Crash 4 moving rails |
| `rope` | sagging grindable rope: `amp` sag (1.2 m); **snaps** after `shake` seconds of grinding (3 s) | — | breaking ropes and vines |
| `pit` (+ `thorn` visual) | death volume; pair a `thorn` cluster with a slightly smaller pit for a readable spike pit | — | bottomless pits, spike pits, lethal water |
| `grindosaurus` | patrolling lethal body with a moving grindable spine: `range` (4), `speed` (1.5), `coverage` = fraction you must ride | — | a ridable creature or moving rail with a lethal body |
| `angryball` | proximity-activated ball that chases across its own halfpipe profile: `range` (12), `speed` (7), `radius` (0.8) | — | rolling pursuers in a trough |
| `trickgate` / `trickrail` | circular lock or rail that opens only for its required deck trick | — | Crash 4 mask-gated paths (skill locks) |

### XV.14 Side-on pipes (measured)

A `vertramp` with `sideOn: true` is a vert the course CROSSES, ridden across its section: a halfpipe on a
side-scrolling path, or the same pipe met head-on with the camera behind (test courses `side-pipe-lab`
and `side-pipe-lab-forward`, which are one component list seen two ways). A walker who reaches the coping
is put on his board there and waits; Jump, or the stick pressed on again, drops him in, and Jump in the
hang with the stick held out over a lip (the spine transfer's input) pops the air out across it, landing
on the board like any other air ([SIDE_ON_PIPES.md](SIDE_ON_PIPES.md)). The stick alone never leaves a
pipe. Measured from a wait at each lip (4 m/s onto the wall) with the stick held toward the exit
(`tools/side-pipe-probe.mjs`, `tools/test-side-pipe-lab.mjs`):

| Fact | Value | What it means for layout |
|---|---|---|
| A lip reached on foot | a run is slowed over the last 2 m of the deck; at the coping he is on his board, tail set on it, and waits. Jump or the stick pressed on afresh drops in at 4 m/s; the stick pressed back steps him off | the deck is ≥ 3 m and the rider chooses when to drop in. Keep the entry visible from the lip. If the pipe starts a challenging section, the deck offers a safe restart |
| Equal 3.5 m walls | 20 m/s across the flat; first far-lip launch 16.5 m/s, a hang 3.5 m over the lip; popped out, it lands 3.9 m past the lip, on the board at 4.5 m/s | exit deck plus the floor behind it ≥ 7 m; braked, that floor is on-foot platforming 0.6 s and 1.7 m later |
| 2.5 m wall against a 7 m wall | the first swing climbs 3.8 m; the second clears it by 1.8 m (0.85 s in the air); X held on the walls, or a charged approach, clears it at once | a far wall ≥ 2.5 × the entry wall asks for a second swing; pumping is the shortcut, never the only way |
| Spine into a second pipe (5 m wall, 3.5 m decked far wall) | lands on its near wall at 12.5 m/s, launches off the far lip at 21.7 m/s; popped out, lands 5.3 m past it | the far deck is the spine's landing; the transfer keeps the board, the pop-out ends it |
| Spine into a 5 m ramp with an open far side | rolls out at 23–30 m/s, still on the board | only for a skated stretch: a smash lane and 40 m of run-out that ends in a gate or another pipe, never a step |
| Hang over the entry lip on the swing back | feet 6 m over it between equal 3.5 m walls, 5 m over a 2.5 m wall facing a 7 m one | a crate floated ≥ 5.6 m over a lip is hang-only (a double jump heads 5.5 m), and the first swing back reaches it |
| Rail caught from a hang | the grind starts at 3.5 m/s | run exit rails downhill, steepest first |
| Grind button held up the wall | a lip stall on the coping, not a hang; it settles back into the pipe | a rail over a lip starts ≥ 3 m above it, so it reads as "press in the air", and nothing behind a bare wall is the stall's fault |
| A mounted rider's crate-contact box | about 3.7 m tall, 0.85 m to each side | where a rider arrives still on the board (a rail's landing, an open ramp's run-out) a floor crate or a checkpoint trips him under 12.5 m/s; overhead rows start 3.4 m up |
| Deep pipe: 8.5 m entry wall, 3.5 m decked far wall | 29 m/s on the flat; the air off the far lip has 10.1 m in it (5.1 m more than the brink) and hangs 1.7 s; popped out at once it still lands 6.5 m past the lip | the severe way down: a plunge by board; hang a reward for the *ridden* air 1.2 m inside the lip, clear of the popped one |
| Valley: 7 m drop into a 28 m flat | 27 m/s along the flat | a stack on the line is a smash (≥ 12.5 m/s), an enemy beyond it a spin at twice walking speed |
| Spine cascade: each floor 7 m under the ridge before it | the first ridge (3.5 m wall into a 5.5 m one) is cleared by 1 m on the first swing, 0.8 s in the air; the hang over the second tops out 6.8 m above it, 1.6 s after the first | chained spines are a staircase down; no pump is needed after the first. A first ridge 2 m over the entry wall is a short window from a standing drop-in, and a miss costs one swing (the next hang is 5.8 m over it) |
| Short rail (2.6 m down in 3 m, then 1.8 m in 9 m) | 0.93 s, leaves at 20 m/s, needs no balance | the rail's debut; it can end 1.3 m over the flat of the next pipe (8 m flat, 1 m near wall) |
| Long rail (52 m falling 16 m) | 2.4 s balanced, leaves at 30.5 m/s; on the held travel stick the grind is lost 1.2 s in | a sustained balance challenge. Choose its restart as part of the surrounding section (VI.1) |
| The air off a rail on a side-on line | the stick toward travel never spins the board | a balanced grind can be followed by "right" without a sideways landing |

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

Additional measurements and reproductions are recorded in [Side Platform Lab](SIDE_PLATFORM_LAB.md), [Side-on Pipes](SIDE_ON_PIPES.md) and [Vert Run-up](VERT_RUN_UP.md). The wall kick and Wallplant measurements come from `tools/test-wall-plant.mjs`.

### Side Platform Lab station measurements

**Each of these, played.** `side-platform-lab` is a side-scrolling bench with one station for every
platforming object `side-pipe-lab` does not carry ([SIDE_PLATFORM_LAB.md](SIDE_PLATFORM_LAB.md)). What it
measured, and a layout has to allow for:

- **A deck to be stepped onto reaches the floor.** A walker under 6 m/s is held at the brink of a drop
  that would kill him, so a `mover` that stops even 10 cm short of the floor's edge cannot be walked onto.
  Lap the edge by a few centimetres, and let a lift fill its shaft: a gap beside a deck is somewhere to
  fall into.
- **A `mover` with `orbit` on `axis: 'z'` turns one way only:** over the top going west, under going east.
- **A `ropeswing`** 6 m long, hung 8 m over the floor and 5 m out from the brink, is caught by a tap jump
  whenever it is on the near side of straight down when he reaches it (jump as it swings toward you). At
  `amp` 0.6 that is all of the near half; at 0.85 its end lifts out of reach at the near end of the swing.
  Let go, he carries 6.8 m. A travelling one is caught 1 to 3 m out from the brink.
- **A `pendulum`** at `yaw` 90 swings across a side-scrolling line (seen only as high and low), and its
  gallows stands 7.2 m either side of it; at `yaw` 0 it swings along the line and is seen whole.
- **A swinging ball's chain is a rope to climb** where there is 4.7 m of it or more: held from 1 m below
  the post down to 3.3 m over the ball's centre (a body hung there is clear of the ball at every angle),
  climbed at 2.4 m/s, left with Jump. Its lowest hold is 4.3 m over the floor under a ball that swings
  1 m clear of it, and the chain is within reach of the line only while the ball is on it: do not ask for
  it from the floor. Give it a ledge 2.4 m up whose end is 3.2 m short of the post (a running tap off its
  last 1.3 m catches the chain at any point of the swing), and hang the reward over the top of the chain.
  On a side-scrolling line turn the pendulum 10 degrees from square (`yaw` 100): square, its near post
  hides the chain and the climber. An axe on a shaft has nothing to hold.
- **Ropes in a row**: a rope will not catch the body that has just left it for half a second, and nor will
  one within 1.7 m of it; any other rope takes him as soon as he reaches it. A leap is a plain jump under
  60% of a charge and a backflip from there: space the next rope for the jump (6.8 m of carry off a 6 m
  rope), not for a flip.
- **A `sentry`** sees 32 m, in front of it and behind, and fires 0.7 m over the floor. On one line, cover
  along the way is a hole 1.6 m deep; put a wall taller than its muzzle at its back.
- **A roof over a walker** is at least 2.6 m up (lower, the ground under it misreads or a jump ends in the
  slab), and a jump under 2.6 m rises 1.16 m.
- **A portal on the ground is sunk 0.3 m** into it: it tests the point at a walker's feet.
- **A checkpoint on a board line** is banked by a spin, a stomp or 12.5 m/s; at the board's 12 m/s cruise
  a rider trips over it and does not bank it.
- **A rope bridge** (`bridgeSpan`) 22 m long gives 0.5 m under a runner, 0.8 m under a body stood at its
  middle and 1.4 m when jumped on.
- **A `spinbridge` with `hold` throws back, as a wipeout.** Whoever is on the leaf, or in the air over it,
  when it is let go is thrown limp up and back over the hinge, turning head over heels (one turn from the
  middle of a 10 m leaf, two from its far end), crashes on the bank 3 m behind the hinge within a second,
  bounces (up to 2 m from the far end), and gets up 5 to 6.5 m behind the hinge after 2 to 3.5 s. No mask
  and no life; a rider loses his deck. Give the bank it is spun from 7 m of floor behind the hinge and
  nothing overhead for 8 m. A body that arrives while it folds is stopped at the hinge.
- **A `woodpath` stands on carpentry**: stringers on a cap on two posts at every bent (`baySpacing`, 4.5 m;
  keep it near that: a bay has no truss), braced by height (stubs under 1.2 m, knee braces to 1.9 m, then
  3 m panels), with posts 0.19 to 0.28 m in radius by the deck's width. A post stands on a sleeper where
  its support probe finds ground, and the lowest 2.3 m over ground carry posts only, so a boardwalk can be
  walked under. Over water or a pit give the path `supportBaseY` just under the surface, so its piles
  stand in it at one level; `supportDepth` follows the deck and leaves their feet at different heights
  under a hump. A bent has two posts however wide the deck. None of it is collision: that is still the
  deck and a plumb column under each end of every bent.
- **A sticky floor** is slow ground painted as goo: `tex: 'goo'` with a `groundSpeedLimit` (1.4 m/s is a
  trudge). It holds a walker, a crawl and a board to that pace alike; a board is not thrown off it (its
  wheels spin in it and fling it). Give it the tint `#ffffff`: the goo carries its own colour. Deep sand is
  the same limit without the paint. A hazard timed for a run is not timed for a trudge: a pendulum across
  the line over goo wants half rounds of 3.5 s (`speed` 0.9) to leave a second in hand.
- **Sloped ice under a board** needs no allowance: the deck lies on it. On foot, ice is a stride while the
  stick is held and a braced coast when it is let go; neither stops quickly, so a brink after ice wants a
  run-out (10 m here).
- **A `trampoline` is a rope net.** It is walked on as a floor and gives under a walker (0.4 m on a 5 m
  pad) where there is room under it; set in a solid floor it does not sag, so give one a bed 0.9 m down or
  stand it on piles. Only a landing is thrown, and a board that rolls onto one trips.
- **A loop on one line is a side loop**: a loop `mesh` (`createLoopMeshData`, `loopRadius`) with
  `loopSide: true`, turned a quarter turn (yaw −90 for one entered going east) so its way round runs along
  the line and its `loopOffset` across it, and placed half its offset behind the line so its middle is on
  it. Its way in is a lane behind the line and its way out a lane in front; the offset must be more than
  the ribbon's width (its two feet stand side by side), and 1.6 times it keeps every quarter clear of the
  other lane at any height (here a 2 m ribbon, 3.2 m apart). The game keeps him in its lanes within its
  radius and a metre of its feet, and draws him back to the line over 8 m more each side: gap the play
  plane's unseen walls a metre beyond that, and keep that stretch clear of anything else across the line.
  Its ribbon is a floor. It is ridden from either foot (backwards from the way out), and wants at its foot
  15.2 × √radius m/s with nothing held or 9.8 × √radius with Jump held into it and round it (4 m: 30.4
  and 19.7; 5 m: 34.1 and 22.1; 6 m: 37.5 and 24.3), either way round. The accelerator alone gives
  23 m/s: a loop of up to 5 m can be fed by a run on the accelerator (36 m of flat from a standstill) or by
  a pad, and anything bigger wants a way down or a pad as well (a way down of 4 m in 14 and 9 m more with
  Jump held, from a standstill 36 m before it: 27 m/s at the foot). A speed pad gives its speed whichever way
  he is going. The backwards way wants the same as the forward one, from the far side; a way down there
  bleeds its speed again over a long flat, so keep it near the foot, and leave the forward way's run-out
  room for the ollie a rider lets go of Jump into as he comes off (about 25 m on the flat at 37 m/s). Short
  of the upright a stall rolls back out of the foot it came in at; past it, he falls
  inside the ring (a fall, not a death). On foot it is a vert with no ledge: he comes up short on it from
  either side, and cannot pass it, so a station with one is a board station. He comes off it faster if he
  pumped: give each foot a run-out. Under a side view the picture is held on the loop, whose top is twice
  its radius over the floor.

### Wall-kick shaft trials

| Shaft width, face to face | Height gained per kick | Time between kicks |
|---|---|---|
| 2 m | 1.2 m | 0.18 s |
| 3 m | 1.9 m | 0.28 s |
| **4 m** | **2.2 m** | 0.38 s |
| 5 m | 1.9 m | 0.52 s |
| 6 m | 0.75 m | 0.60 s |
| 6.5 m | loses 0.35 m per kick | 0.65 s |
| 7 m or more | the far wall is out of reach | |

## Note XVI

**Crate and grind precedents**

### XVI.1 Smash lane

- **Precedent**: ride crates break on contact; the first crates after mounting teach it
  ([Hang Eight](crate-bible/levels/c2-03-hang-eight.md) W1-a, [Orient Express](crate-bible/levels/c3-03-orient-express.md) S1-a).

### XVI.2 Board stomp chain

- **Precedent**: Crash's crate-to-crate bounce chains; Turtle Woods' chained enemy bounces.

### XVI.3 One-way grind bridge

- **Precedent**: crates as consumable footing (VII A5); the vehicle that closes a route
  ([Air Crash](crate-bible/levels/c2-07-air-crash.md) S2-a); floating boxes that break on landing
  ([Hang Eight](crate-bible/levels/c2-03-hang-eight.md) G-c).

### XVI.4 Grind staircase

- **Precedent**: outline staircases over spikes ([Snow Go](crate-bible/levels/c2-02-snow-go.md) S3-c);
  timed staircases to a permanent crate ([Snow Way Out](crate-bible/levels/c4-6-1-snow-way-out.md) S7-a/b).

### XVI.5 Peel layers — a permanent rail under a consumable one

- **Precedent**: peel the pile (VII B1); the permanent steel skeleton of Crash structures.

### XVI.6 Switch grind

- **Precedent**: the switch builds the way, leading straight onto the next rail
  ([A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) S6).

### XVI.7 Detonator row

- **Precedent**: TNT as clearer and switch-presser (V.1); the TNT bridge with steel footing
  ([Off-Balance](crate-bible/levels/c4-4-3-off-balance.md) bonus).

### XVI.8 Wood on a rail

- **Precedent**: a crate on the rail line ([A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) R2-d).

### XVI.9 Three-height rail pickups

- **Precedent**: Crash 4 puts rail crates above (jump), beside (contact) and below (hang) the rail,
  with "dodge = collect" placement (VIII.5).

### XVI.11 Fuse kick

- **Precedent**: TNT as clearer and as pre-lit gate ([Bear It](crate-bible/levels/c2-08-bear-it.md)).

### XVI.12 The tool speed destroys

- **Precedent**: preserve the tool (VII A4).

### XVI.13 Return-trip economy

- **Precedent**: reverse sweeps and bonus returns (VII D1, [Piston It Away](crate-bible/levels/c2-21-piston-it-away.md) P2,
  [Stowing Away](crate-bible/levels/c4-8-2-stowing-away.md) bonus).

### XVI.14 Board or boots

- **Precedent**: Air Crash takes 30 crates on the board and 29 on foot, each mode with its own grammar.

## Note XVII

**Terrain, hazard and enemy precedents**

### XVII.1 Charge gap — "did you charge?"

- **Precedent.** Hang Eight's first ramp rewards full boost and its second punishes it; Jetboard
  Jetty's lanes narrow only after the open runs. Crash asks for speed with the vehicle, never with
  the jump length alone.

### XVII.2 Edge save — a side lip along the landing

- **Precedent.** Crash's generosity is in the failure, not the layout: Turtle Woods punishes its
  first gaps with time, not lives; Crash 4's landing shadow makes landings readable. Snow Go and
  Hang Eight put checkpoints on wide fixed floors, never on timed footing.

### XVII.3 Green wave — timed hazards phased for the approach speed

- **Precedent.** Snow Go follows every crusher at once with a demand, so the reward for timing is
  flow. Off-Balance uses its flame totem as a metronome; Stowing Away puts crates in the gaps
  between laser gates, so the hazard rhythm sets the crate rhythm.

### XVII.4 Bull alley — a telegraphed charge with a dodge pocket

- **Precedent.** Crash 4 teaches heavy enemies at the ends of transitions (Draggin' On's lions) and
  armoured blockers on checkpoint pads (Snow Way Out); the boulder chases put the pursuer in a lane
  it nearly fills, so the only exit is forward.

### XVII.5 Drone over the rail — spin from the grind

- **Precedent.** Turtle Woods gives its vulture a ≈ 10 u runway for reaction distance; Bears
  Repeating teaches its drones over open floor, then across a raft gap, then hovering inside gaps,
  keeping one counter while the geometry changes.

### XVII.6 Cover crates — the sentry shoots only what it can see

- **Precedent.** Snow Way Out first shows its crossbow snipers from a safe pad below them; Crash 4
  uses hazards and crates that double as rewards.

### XVII.7 Shell spring — the turtle as a tool gap

- **Precedent.** Turtle Woods teaches the turtle in four steps and ends with a turtle patrolling
  under a floating box that is above jump height (E-S3-b): the enemy is the step.

### XVII.8 Crumble run on the board — speed makes it easy, stopping kills

- **Precedent.** Bears Repeating's crumbling ice slabs (first slow-mo use); Snow Way Out's falling
  cubes; in every level, no-stop runs come from footing that disappears, never from gap width.

### XVII.9 Shelter chase — the boulder run in short legs

- **Precedent.** Crash Dash splits its pursuit into four short chases: every roofed room stops the
  boulder, holds the checkpoint and releases a fresh boulder when the player leaves. The boulder
  nearly fills its lane, so the only escape is forward; mines cost distance rather than lives.

### XVII.10 Ferry and transfer — a mover under a grind line

- **Precedent.** Air Crash escalates its moving footing by axis; Crash 4 crosses long gaps only with
  moving footing tied to a vehicle or mask; Jetboard Jetty's raft sets a beat that cannot pause.

### XVII.11 Hurdle enemy — the frog and the low swing

- **Precedent.** Crash Dash's fences and Jetboard Jetty's raft boom are hurdles on a forced line;
  Crash's light enemies are hurdles on the line while heavy ones guard transitions (Draggin' On).

### XVII.12 Pinball line — enemies as projectiles into crates

- **Precedent.** The Eel Deal: an enemy knocked into a fan breaks a blade; Jetboard Jetty lures
  pirates into a lit TNT; Crash enemies turn into tools.

## Note XVIII

**Campaign and puzzle-course audits**

XVIII.1–XVIII.3 cover crates; XVIII.4–XVIII.6 cover ground, gaps, hazards and enemies.

**Which run these figures come from.** Every current-game figure in this note is from the audit runs
of 9 November 2026 ([crate audit as stored then](https://github.com/kiranmatthews/Prototype-Fork/blob/12652980ed12cef094168b985f4afe9d16b70f05/docs/crate-bible/CURRENT_GAME_AUDIT.md),
[geometry audit as stored then](https://github.com/kiranmatthews/Prototype-Fork/blob/12652980ed12cef094168b985f4afe9d16b70f05/docs/crate-bible/CURRENT_GAME_GEOMETRY_AUDIT.md)).
Those runs covered 27 campaign courses and restored the frozen editor snapshot `public/levels.json`
before building, so four courses (`custard-creek`, `drowned-crown`, `rooftop-relay`, `sky`) were
measured from snapshot copies instead of their published sources. Since 16 December 2026 both audits
build every course from its published source. The audits linked below were regenerated that day and
cover 29 campaign courses: mean cluster size 3.38 (1.56 here) and 13 % single clusters (84 % here).
Read the linked audits for today's values. The tables and lists below stay as the record of what the
November audit found.

From the [current-game audit](crate-bible/CURRENT_GAME_AUDIT.md): 27 campaign courses (57.6 km of
route between spawn and gate) and the three puzzle-trilogy levels, built through the real `Level`.
Bonus rooms and free-skate parks were outside the audit.

### XVIII.1 The numbers side by side

| Measure | Crash (2 / 3 / 4 maps) | This game: campaign | This game: puzzle trilogy |
|---|---|---|---|
| Mean crates per cluster | 3.0 / 2.5 / 3.2 | **1.56** | ≈ 1.3 |
| Single clusters (share of clusters) | 34 / 39 / 46 % | **84 %** | 83 % |
| Crates that stand alone (share of crates) | 12 / 16 / 17 % | **≈ 58 %** (730 of 1,255 counted) | ≈ 63 % |
| Main-route crates between checkpoints (median) | 10 / 12 / 11 | **2** (mean 4.4); **82 of 286 sections have none** | 7 |
| Checkpoint spacing | measured in boxes, with no comparable metre measurement | median **139 m** | 56 m |
| Clusters holding TNT or Nitro | 23 / 16 / 19 % | ≈ 4 % (38 of ≈ 945) | 17 % |
| …of which also hold rewards | 43–45 % | 13 % (5 of 38) | 2 of 10 |
| Wood share of solid crates | 33–41 % | **63 %** | — |
| `?` share | 13–26 % | 9 % | — |
| TNT / Nitro share | 5–11 % / 9–17 % | 1 % / 3 % | — |
| Striped / multi-hit share | 5 % | 1 % (15 crates) | 5 crates |
| Reinforced (slam-only) crates | 3–5 % | **no such kind** | none |
| Arrow crates with something to reach above | the tool is always for something | 14 of 26 (**12 have nothing above**) | 9 of 11 |
| Green `!` | the level's last object, after its Nitro | 8 of 9 Nitro courses: within 40 m of the gate, after all Nitro ✔ | before each Nitro field ✘ |
| Off the main line | 37 % of Crash 2 boxes in optional routes | 5 % of counted crates > 8 m from the camera lane (bonus rooms not counted) | 0 |
| Crates per 100 m of route | (not measured in metres) | median **1.76** (0.22–7.8) | 11.2 |

The campaign's routes are long and fast, so crates per metre exaggerates the gap; time on route was
not measured on either side. The measured differences are **structural**: the crates exist, but they
often stand alone (58 % of counted crates in the campaign, 12–17 % in the reference maps).
This measures how boxes are grouped. Assess checkpoint placement by playing the retry (VI.1).

### XVIII.2 Anti-patterns found (with locations)

1. **Fruit on a string.** Evenly spaced single crates along the route: Sunset Safari (`custard-creek`)
   has 16 such runs, the longest 20 crates one every 12 m with 99 % of its clusters single; 22 runs in
   3 courses. Crash never does this on foot; on rides it uses lane beats, landing markers and
   paired hazards instead (VIII).
2. **Crate-free stretches.** The audit counted 82 checkpoint sections without boxes. Dusty Road,
   Guptus Eruptus and Torchlight Trouble had none. A platforming stretch can stand on its own.
3. **Tools for nothing.** 12 of 26 arrow crates have nothing above them to reach; 6 sit at a drop
   edge or over a void. In Crash an arrow is always the answer to a visible question (V.5).
4. **No order puzzles.** Tallest collectible stack is 4; only 57 stacks in the campaign; multi-hit
   crates mostly stand alone (11 of 15). Nothing asks the player to choose an order (VII.A).
5. **Explosives without jobs.** 17 TNT in 27 courses; TNT next to reward crates 7 times, usually
   without a readable method. Crash gives every TNT one of seven jobs (V.1) and teaches it alone first.
6. **Structural crates mistaken for crate design.** One switch in the Codex lab builds 400 steel
   outline crates into 13-high towers — useful level geometry, but none of it is a crate decision.
7. **Accidental grind lines.** 170 derived crate rails, 71 % only two crates long, 79 % hanging over
   gaps (mostly Carlisle). Some are good one-way bridges (Carlisle's 21-crate "Crown cargo causeway"
   is exactly XVI.3); many are unintended 2.3 m rails. Every crate row is a rail — decide it.
8. **Accidental speed checks.** 78 counted crates sit on ≥ 10 % descents (41 of Skystream's 60), where
   a fast board smashes them — or a slow one trips. Make these deliberate smash lanes (XVI.1) or move them.
9. **Crates on rail lines by accident.** 5 crates within 1 m of an authored rail line (e.g. a life
   crate on a Rolling Bones rail): each is a speed gate (XV.6) whether intended or not.
10. **Stray placements.** Two reused 5-crate stacks float unreachable in Mayfield Mall (filed as a
    separate task); a green `!` with no Nitro to clear (Ripcord River); a green `!` 886 m before the
    gate with Nitro before it (Sunset Safari).
11. **The puzzle trilogy inverts the green `!` rule**, placing it ahead of each Nitro field; Crash
    places it after the Nitro it clears, as the final object.

What already matches Crash: green `!` placement in the campaign; Temple of Embers' switch that
reveals earlier balcony rewards (switch-then-return, VII C2); Carlisle's floating cargo reached by
trampolines and crate chains (vertical access); the puzzle trilogy's density (11 per 100 m, 7 per
section) and its use of order puzzles.

### XVIII.4 Geometry, hazards and enemies: the numbers side by side

From the [geometry audit](crate-bible/CURRENT_GAME_GEOMETRY_AUDIT.md) (`node tools/level-geometry-report.mjs`):
the same 27 campaign courses and 3 puzzle-trilogy levels, built through the real `Level` and walked
along the route line in 0.25 m steps, with reach judged against the measured ranges (XV.3). Crash
figures are from the 36 level maps (IX–XIV; widths in crates converted at 1.152 m).

| Measure | Crash (2–4 maps) | This game: campaign | This game: puzzle trilogy |
|---|---|---|---|
| Gap width, median | 2.5 u ≈ 2.9 m | **6 m** (quartiles 3–12.5 m) | 5.25 m |
| Plain-jump gap against the hero's running jump | ≈ 2 u of a ≈ 4–5 u Crash jump: about half | **half of all gaps exceed the 5.85 m foot jump**; 37 % exceed the double jump | half exceed the foot jump |
| Gaps coupled to an enemy, hazard, cycle or pursuer | ≈ 3 in 4 | **rare**: 4 danger hazards and 4 enemies at landings; 22 enemies at take-offs | timed pads and switches at every gap |
| Landing after a gap, depth | 2–4 u ≈ 2.3–4.6 m when coupled; ≈ 4 u checkpoint pads | **median 28 m deep, 7.3 m wide**; 2 landings under 2 m | mostly 16–32 m |
| Narrow footing (chokes) | ≈ 15 % of platforms are chokes; lanes narrow for finales | **1 % of the walk is narrower than 2 m** | 0 % |
| Gaps per section | median 3 | **103 of 286 sections have no gap**; 0.81 gaps per 100 m | 3.25 per 100 m |
| Enemies per section | median 2 (Crash 2: 4) | **185 of 286 sections have no enemy**; 10 courses have none on the route | 2.51 per 100 m |
| Enemy placement | on the line ≈ 25 %, landing ≈ 20 %; ladders across → along → landing | patrols **across the route 129, along it 17**; 48 % within 2 m of a lethal drop | along 13, static 4 |
| First appearance of an enemy kind | varied settings (XIII.2) | 29 of 64 alone on safe ground, 25 near a lethal edge | 9 of 13 alone on safe ground |
| Danger hazards on the route | ≈ 2 per section | **74 in 11 courses; 16 courses have none** | none |
| Footing timers | moving, sinking, crumbling, phase: about a quarter of platforms | movers 134, crumbles 119, phase pads 26 | spin bridges, crumbles, phase pads |
| Crumble warning | readable (texture code, a shake) | **0.04–2.25 s** (median 0.7 s) | 0.85–1.1 s |
| Beat spacing | one decision per 1.5–3 s (24–36 m at board cruise) | 3.84 beats per 100 m (one per 26 m), but **the median course has a 130 m stretch with no beat** (max 2,748 m) | 13.2 beats per 100 m |

The campaign's *average* beat spacing is close to a Crash stream at board cruise. What differs is the
structure. Width carries the difficulty instead of coupling: half the gaps are at or beyond the jump,
and almost none have something waiting on the landing. Landings are huge, so the landing dial is
never turned. Enemies stand on the first rung of every ladder (patrolling across the lane), often at
lethal edges from their first appearance. Long empty stretches break the rhythm that the averages
hide.

### XVIII.5 Geometry anti-patterns found (with locations)

1. **Width as the only dial.** 228 of 457 campaign gaps exceed a foot jump and 120 exceed even the
   23 m/s ollie; 62 can be crossed only by a board at full charge (for example `rolling-bones`' 13.9 m
   water gap). Crash keeps gaps at about half its jump and couples them (X.2–X.3). A board-only gap is
   a fine speed check (XVII.1) when the run-up and the charge are visible; most are not built as one.
2. **Gaps beyond every measured move with no aid.** 19 campaign gaps (for example a 55.9 m pit in
   `carlisle-coast`). Either a launch the audit does not model, or a place where the route line leaves
   the walkable path: check each one in the browser.
3. **Uncoupled landings.** Only 4 of 74 danger hazards and 4 of 180 on-route enemies are at a landing;
   Crash's defining coupling (an enemy waiting on a 2–4 u landing) is almost absent. `drowned-crown` is
   the exception that shows the opposite error: 12 of its 13 enemies stand at gap edges, 11 at take-offs.
4. **Landings too large to matter.** A 28 m deep, 7.3 m wide median landing means a jump never asks
   for precision. Keep big floors for rests and checkpoints; shrink landings at test gaps (IX.2).
5. **No chokes.** 1 % of the walk is narrower than 2 m. Crash narrows lanes deliberately before mode
   changes, where enemies patrol and in finales (IX.5).
6. **Empty sections and dead stretches.** 59 of 286 sections have no gap, enemy or danger hazard;
   `bryce-canyon` runs 4,760 m without a gap and 2,748 m without any beat.
7. **Enemies stuck on the first rung.** Patrols run across the route (129 of 165 moving patrols); few
   run along it, few wait on landings or between hazards. The placement ladder of XIII.3 is unused.
8. **Enemies at lethal edges.** 25 of 64 first appearances stand within 2 m of a lethal drop,
   as do 48 % of all on-route enemies. At such placements, check whether the player can read the counter.
9. **Hazards confined to a few courses.** 41 % of all danger hazards sit in three courses; 16 courses have
   none. Crash 4 gives each level one hazard family and escalates it (XII.2); Crash 2 and 3 do the same
   per section.
10. **Warnings that cannot be read.** A crumble pad in `rumblewater-run` shakes for 0.04 s before it drops;
    campaign crumble warnings range from 0.04 to 2.25 s. A lethal timer needs a readable telegraph (law 13).
11. **A crusher on a landing.** In `drowned-crown` a crusher stands 2.4 m from the landing edge of a
    4 m gap. Check whether its movement is visible before take-off.

What already matches Crash: the puzzle trilogy's density (3.25 gaps, 2.51 enemies and 13.2 beats per
100 m) and its gaps bridged by spin bridges, outline surfaces and crates; 9 of its 13 first appearances
are alone on safe ground; `sky`'s first section reads like a Crash stream (`CRGHERGGHGCRGHCG`); the
campaign's crusher cycles (median 3.5 s) and phase-pad cycles (4.4 s) sit in Crash's watchable 2–4.5 s
range.

## Note XIX

**Sources for the component examples**

Note the inversion of Crash's Turtle Woods trick: there, spinning the middle box saved the striped top;
here any spin lowers the budget.

Medians across the Crash maps (XIV.1) put about 3 gaps, 2 enemies and 2 hazards in one section.

## Level map index

Totals are the guide/HUD totals; "mapped" sums the clusters located in the map (gaps are explained in each file). Generated from `docs/crate-bible/data/`.

| Game | Level | Total | Mapped | Routes | Clusters | Puzzles |
|---|---|---|---|---|---|---|
| Crash 2 | [Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) | 62 | 62 | main 30 · secret 27 · bonus 5 | 28 | 6 |
| Crash 2 | [Snow Go](crate-bible/levels/c2-02-snow-go.md) | 74 | 74 | main 64 · bonus 10 · red-gem course 0 | 23 | 6 |
| Crash 2 | [Hang Eight](crate-bible/levels/c2-03-hang-eight.md) | 74 | 74 | main 23 · bonus 11 · gem 40 | 23 | 6 |
| Crash 2 | [Crash Dash](crate-bible/levels/c2-05-crash-dash.md) | 44 | 44 | main 27 · bonus 17 | 15 | 4 |
| Crash 2 | [Snow Biz](crate-bible/levels/c2-06-snow-biz.md) | 124 | 102 | main 37 · bonus 18 · gem 47 | 37 | 6 |
| Crash 2 | [Air Crash](crate-bible/levels/c2-07-air-crash.md) | 102 | 91 | main 59 · bonus 8 · secret 35 · death 0 | 32 | 7 |
| Crash 2 | [Bear It](crate-bible/levels/c2-08-bear-it.md) | 48 | 45 | main 48 | 22 | 5 |
| Crash 2 | [The Eel Deal](crate-bible/levels/c2-10-the-eel-deal.md) | 79 | 79 | main 62 · bonus 14 · secret 3 | 24 | 6 |
| Crash 2 | [Bear Down](crate-bible/levels/c2-13-bear-down.md) | 42 | 42 | main 42 | 22 | 5 |
| Crash 2 | [Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) | 88 | 88 | main 33 · bonus 13 · secret 42 · death 0 | 23 | 6 |
| Crash 2 | [Hangin' Out](crate-bible/levels/c2-16-hangin-out.md) | 93 | 89 | main 56 · bonus 37 · secret 0 | 24 | 4 |
| Crash 2 | [Diggin' It](crate-bible/levels/c2-17-diggin-it.md) | 95 | 84 | main 55 · bonus 28 · death 12 | 31 | 6 |
| Crash 2 | [Cold Hard Crash](crate-bible/levels/c2-18-cold-hard-crash.md) | 155 | 125 | main 103 · bonus 31 · death 21 | 40 | 6 |
| Crash 2 | [Ruination](crate-bible/levels/c2-19-ruination.md) | 84 | 84 | main 35 · bonus 49 · gem 0 | 21 | 5 |
| Crash 2 | [Piston It Away](crate-bible/levels/c2-21-piston-it-away.md) | 69 | 67 | main 33 · bonus 26 · death 10 | 28 | 3 |
| Crash 3 | [Toad Village](crate-bible/levels/c3-01-toad-village.md) | 42 | 42 | main 35 · bonus 7 | 24 | 5 |
| Crash 3 | [Orient Express](crate-bible/levels/c3-03-orient-express.md) | 51 | 51 | main 51 | 24 | 5 |
| Crash 3 | [Bone Yard](crate-bible/levels/c3-04-bone-yard.md) | 66 | 66 | main 52 · bonus 14 · gem 0 · death 0 | 30 | 4 |
| Crash 3 | [Makin' Waves](crate-bible/levels/c3-05-makin-waves.md) | 37 | 37 | main 37 | 24 | 4 |
| Crash 3 | [Gee Wiz](crate-bible/levels/c3-06-gee-wiz.md) | 100 | 100 | main 82 · bonus 18 | 34 | 5 |
| Crash 3 | [Hang 'em High](crate-bible/levels/c3-07-hang-em-high.md) | 95 | 95 | main 58 · bonus 20 · secret 17 | 33 | 5 |
| Crash 3 | [Tomb Time](crate-bible/levels/c3-09-tomb-time.md) | 98 | 98 | main 54 · bonus 19 · gem-purple 25 · death 0 | 41 | 4 |
| Crash 3 | [Dino Might!](crate-bible/levels/c3-11-dino-might.md) | 112 | 112 | main 61 · bonus 25 · gem-yellow 26 · death 0 | 44 | 6 |
| Crash 3 | [Sphynxinator](crate-bible/levels/c3-16-sphynxinator.md) | 107 | 107 | main 79 · left-branch 5 · right-branch 11 · bonus 28 · gem-blue 0 · death 0 | 37 | 6 |
| Crash 3 | [Future Frenzy](crate-bible/levels/c3-19-future-frenzy.md) | 87 | 87 | main 68 · bonus 19 | 37 | 7 |
| Crash 3 | [Tomb Wader](crate-bible/levels/c3-20-tomb-wader.md) | 88 | 88 | main 53 · bonus 25 · death 10 | 43 | 6 |
| Crash 3 | [Gone Tomorrow](crate-bible/levels/c3-21-gone-tomorrow.md) | 87 | 87 | main 49 · bonus 17 · gem-path 12 · gem-return 9 | 37 | 7 |
| Crash 4 | [Rude Awakening](crate-bible/levels/c4-1-1-rude-awakening.md) | 104 | 104 | main 96 · bonus 8 | 45 | 4 |
| Crash 4 | [A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) | 153 | 153 | main 123 · optional 8 · bonus 22 | 79 | 9 |
| Crash 4 | [Crash Compactor](crate-bible/levels/c4-2-2-crash-compactor.md) | 136 | 136 | main 88 · gem-path 24 · bonus 24 | 49 | 6 |
| Crash 4 | [Jetboard Jetty](crate-bible/levels/c4-3-3-jetboard-jetty.md) | 196 | 196 | main 145 · bonus 29 · gem-green 22 | 37 | 4 |
| Crash 4 | [Draggin' On](crate-bible/levels/c4-4-2-draggin-on.md) | 139 | 139 | main 117 · bonus 22 | 32 | 4 |
| Crash 4 | [Off-Balance](crate-bible/levels/c4-4-3-off-balance.md) | 187 | 187 | main 160 · bonus 27 | 39 | 4 |
| Crash 4 | [Snow Way Out](crate-bible/levels/c4-6-1-snow-way-out.md) | 153 | 153 | main 120 · bonus 33 | 59 | 6 |
| Crash 4 | [Bears Repeating](crate-bible/levels/c4-6-3-bears-repeating.md) | 227 | 227 | main 200 · bonus 27 · gem 0 | 71 | 6 |
| Crash 4 | [Stowing Away](crate-bible/levels/c4-8-2-stowing-away.md) | 152 | 152 | main 118 · bonus 34 | 38 | 5 |
| **All** | **36 levels** | **3650** | **3567** | | **1250** | **193** |

Geometry records per level (Part I.4; the "Geometry, obstacles and enemies" block of each file):

| Game | Level | Platforms | Gaps | Jump runs | Obstacles | Enemy records | Sections |
|---|---|---|---|---|---|---|---|
| Crash 2 | [Turtle Woods](crate-bible/levels/c2-01-turtle-woods.md) | 19 | 16 | 7 | 4 | 14 | 5 |
| Crash 2 | [Snow Go](crate-bible/levels/c2-02-snow-go.md) | 22 | 12 | 5 | 6 | 12 | 5 |
| Crash 2 | [Hang Eight](crate-bible/levels/c2-03-hang-eight.md) | 21 | 12 | 6 | 9 | 9 | 6 |
| Crash 2 | [Crash Dash](crate-bible/levels/c2-05-crash-dash.md) | 16 | 11 | 5 | 10 | 1 | 5 |
| Crash 2 | [Snow Biz](crate-bible/levels/c2-06-snow-biz.md) | 38 | 25 | 9 | 14 | 16 | 6 |
| Crash 2 | [Air Crash](crate-bible/levels/c2-07-air-crash.md) | 25 | 15 | 8 | 14 | 6 | 7 |
| Crash 2 | [Bear It](crate-bible/levels/c2-08-bear-it.md) | 14 | 16 | 6 | 7 | 3 | 4 |
| Crash 2 | [The Eel Deal](crate-bible/levels/c2-10-the-eel-deal.md) | 26 | 12 | 7 | 9 | 8 | 6 |
| Crash 2 | [Bear Down](crate-bible/levels/c2-13-bear-down.md) | 15 | 21 | 12 | 8 | 12 | 4 |
| Crash 2 | [Road to Ruin](crate-bible/levels/c2-14-road-to-ruin.md) | 32 | 18 | 10 | 10 | 8 | 7 |
| Crash 2 | [Hangin' Out](crate-bible/levels/c2-16-hangin-out.md) | 23 | 10 | 7 | 8 | 10 | 7 |
| Crash 2 | [Diggin' It](crate-bible/levels/c2-17-diggin-it.md) | 23 | 18 | 6 | 6 | 11 | 7 |
| Crash 2 | [Cold Hard Crash](crate-bible/levels/c2-18-cold-hard-crash.md) | 57 | 34 | 10 | 21 | 23 | 8 |
| Crash 2 | [Ruination](crate-bible/levels/c2-19-ruination.md) | 39 | 19 | 13 | 17 | 13 | 7 |
| Crash 2 | [Piston It Away](crate-bible/levels/c2-21-piston-it-away.md) | 40 | 19 | 9 | 25 | 30 | 6 |
| Crash 3 | [Toad Village](crate-bible/levels/c3-01-toad-village.md) | 18 | 14 | 5 | 4 | 10 | 4 |
| Crash 3 | [Orient Express](crate-bible/levels/c3-03-orient-express.md) | 15 | 9 | 5 | 6 | 17 | 4 |
| Crash 3 | [Bone Yard](crate-bible/levels/c3-04-bone-yard.md) | 23 | 21 | 7 | 7 | 10 | 7 |
| Crash 3 | [Makin' Waves](crate-bible/levels/c3-05-makin-waves.md) | 11 | 10 | 4 | 5 | 4 | 3 |
| Crash 3 | [Gee Wiz](crate-bible/levels/c3-06-gee-wiz.md) | 24 | 15 | 5 | 9 | 19 | 5 |
| Crash 3 | [Hang 'em High](crate-bible/levels/c3-07-hang-em-high.md) | 29 | 16 | 7 | 5 | 13 | 6 |
| Crash 3 | [Tomb Time](crate-bible/levels/c3-09-tomb-time.md) | 34 | 16 | 15 | 14 | 9 | 7 |
| Crash 3 | [Dino Might!](crate-bible/levels/c3-11-dino-might.md) | 20 | 12 | 8 | 13 | 14 | 6 |
| Crash 3 | [Sphynxinator](crate-bible/levels/c3-16-sphynxinator.md) | 25 | 20 | 9 | 12 | 17 | 9 |
| Crash 3 | [Future Frenzy](crate-bible/levels/c3-19-future-frenzy.md) | 27 | 8 | 9 | 8 | 17 | 5 |
| Crash 3 | [Tomb Wader](crate-bible/levels/c3-20-tomb-wader.md) | 26 | 16 | 9 | 8 | 14 | 6 |
| Crash 3 | [Gone Tomorrow](crate-bible/levels/c3-21-gone-tomorrow.md) | 27 | 9 | 11 | 4 | 18 | 7 |
| Crash 4 | [Rude Awakening](crate-bible/levels/c4-1-1-rude-awakening.md) | 25 | 12 | 7 | 3 | 7 | 9 |
| Crash 4 | [A Real Grind](crate-bible/levels/c4-2-1-a-real-grind.md) | 33 | 21 | 9 | 9 | 9 | 12 |
| Crash 4 | [Crash Compactor](crate-bible/levels/c4-2-2-crash-compactor.md) | 39 | 17 | 9 | 19 | 7 | 11 |
| Crash 4 | [Jetboard Jetty](crate-bible/levels/c4-3-3-jetboard-jetty.md) | 32 | 13 | 7 | 20 | 9 | 12 |
| Crash 4 | [Draggin' On](crate-bible/levels/c4-4-2-draggin-on.md) | 33 | 14 | 7 | 17 | 8 | 8 |
| Crash 4 | [Off-Balance](crate-bible/levels/c4-4-3-off-balance.md) | 48 | 19 | 10 | 21 | 12 | 13 |
| Crash 4 | [Snow Way Out](crate-bible/levels/c4-6-1-snow-way-out.md) | 58 | 22 | 15 | 14 | 10 | 11 |
| Crash 4 | [Bears Repeating](crate-bible/levels/c4-6-3-bears-repeating.md) | 45 | 22 | 12 | 20 | 11 | 10 |
| Crash 4 | [Stowing Away](crate-bible/levels/c4-8-2-stowing-away.md) | 33 | 7 | 6 | 15 | 5 | 9 |
| **All** | **36 levels** | **1035** | **571** | **296** | **401** | **416** | **254** |

## Design-function tags

The level maps tag every cluster; the same vocabulary is used in these notes and in
[`STATS.md`](crate-bible/STATS.md).

| Group | Tags |
|---|---|
| Route relation | `ON-PATH` collected by following the route · `EDGE-BAIT` on a ledge or pit edge · `DETOUR` small off-route trip · `BACKTRACK` behind the start or the camera · `HIDDEN` concealed by camera, scenery or darkness · `HIGH` above normal reach (needs a tool) · `LOW` below the path (pit, swamp, water) |
| Structure | `SINGLE` · `PAIR` · `ROW` · `STACK` · `PYRAMID` · `WALL` · `GRID` · `FLOAT-LINE` · `BRIDGE` · `STEPPING` · `SANDWICH` · `COLUMN-BOUNCE` |
| Function | `TEACH` · `TEST` · `REWARD` · `TOOL` · `SUPPORT-ORDER` · `EXPLOSIVE-MIX` · `CHAIN` · `SWITCH` · `OUTLINE` · `NITRO-SWITCH` · `REINFORCED` · `TIMED` · `ENEMY-LINK` · `CHECKPOINT` · `AKU` · `LIFE` · `SPEED-LINE` · `CHASE` · `ROUTE-SPLIT` · `BONUS` · `COUNT-TRAP` · `BLUE-GEM` · `TIME-TRIAL` |

The geometry records (Part I.4) use a second vocabulary. Ids are `P-` platforms, `G-` gaps, `J-` jump
sequences, `O-` obstacles and `E-` enemies, followed by the section id (`P-S1-a`, `G-X-c`).

| Group | Terms |
|---|---|
| Platform roles | `REST` fixed floor between tests · `STEPPING` a stone in a jump run · `LANDING` where a committed jump ends · `SAFE-ISLAND` safety inside a hazard field · `PERCH` a stable spot to watch or line up · `CHECKPOINT-PAD` · `BONUS-PAD` · `ARENA` · `CHOKE` a narrow lane forcing one line · `TIMING-STEP` a step that moves, sinks, flips or is crossed by a hazard |
| Platform shapes | wide floor · corridor · narrow ledge · square pad · round/hex pillar · stepping stones · bridge/plank · log · moving platform · rotating/tilting · sinking/floating · crumbling · phase/timed · bouncy · ice · tar/slow · conveyor · rail · vehicle lane |
| Gap kinds | bottomless pit · lethal water · safe water/mud · lava · spikes · crumble run · floor hole · moving-platform crossing · swing/vine · chasm with bounce · drop-down (plus hurdles, lethal floors and height gates recorded as gaps) |
| Required moves | `plain` · `running` · `held/high` · `spin-extended` · `double` (Crash 4) · `slide-jump` · `crate-bounce` · `enemy-bounce` · `arrow` · `ride` · `swing` · `body-slam drop` (plus mask moves, wall-run and climbs) |
| Jump rhythm | `even` · `syncopated` · `accelerating` · stop-and-go · isolated; `noStop` when stopping is impossible |
| Obstacle placement | `across path` · `flank` · `overhead` · `on platform` · `pursuer` |
| Obstacle counters | `wait-and-go` · `jump over` · `slide under` · `go around` · `destroy` · `outrun` |
| Obstacle roles | `TIMING-GATE` · `LANE-BLOCK` · `PURSUIT` · `AREA-DENIAL` · `RHYTHM` · `TEACH` · `TEST` |
| Enemy archetypes | `static` · `patrol-1D` · `patrol-loop` · `chaser` · `hopper` · `flier` · `projectile` · `shielded/armored` · `burrower/ambusher` · `swimmer` · `pursuer` · `mini-boss` |
| Enemy counters | `spin` · `stomp` · `slide` · `body slam` · `flip-then-spin` · `avoid` · `TNT/blast` · `fling into` |
| Enemy placement | `on line` · `flank` · `take-off edge` · `landing platform` · `moving platform` · `between hazards` · `guarding crate` · `above` · `in pit` |
| Enemy roles | `TEACH` · `TEST` · `GUARD` · `TOOL/STEP` · `PROJECTILE` · `BAIT` · `TIMING-GATE` · `HURDLE` · `AMBUSH` · `PURSUER` · `GATEKEEPER` |
| Camera per section | `into-screen` · `side-scroll` · `toward-camera chase` · `vehicle` · `top-down/aerial` |
