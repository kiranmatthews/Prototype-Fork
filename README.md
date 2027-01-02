# Board Platformer Prototype — Codex/sol Fork

This is the Codex/sol fork of
[`kiranmatthews/Game-prototype`](https://github.com/kiranmatthews/Game-prototype).

Prototype and playtest **level designs, gameplay and UI** here before porting
the chosen designs to the separate C++ Unreal repository. After gold master
(GM) the team plans to package the **level editor** for community modders.
Keep custom levels editable across versions and protect saves during import,
export and migration.

- [Play the Codex/sol fork](https://kiranmatthews.github.io/Prototype-Fork/)
- [All labs, tuning panels & tools](https://kiranmatthews.github.io/Prototype-Fork/labs/)
- [Original level-authoring experiment (archived)](docs/CODEX_LEVEL_EXPERIMENT.md)
- [Iteration log](docs/LEVEL_ITERATIONS.md)
- [Unreal handover for ladders, rigging and vert](docs/UNREAL_LADDER_HANDOVER.md) includes 14 reproducible climbs, contact measurements and two flat landings.
- [Skater motion and interaction reference](docs/SKATER_MOTION.md) lists playable examples, contact rules and the source for each transition.
- [Gameplay design bible](docs/GAMEPLAY_DESIGN_BIBLE.md) covers level-authoring decisions, component measurements and playable recipes. Agents consult its gap-design guidance only for an explicit request to create a new section or level from scratch. [Evidence and footnotes](docs/GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md)
- [BONE MAN crystal placement rules](docs/CRYSTAL_DESIGN_BIBLE.md) cover the landmark, approach, camera, retries and pickup.
- [Unity-backport level primitives](docs/UNITY_BACKPORT_PRIMITIVES.md)
- [Level-editor round-trip contract](docs/EDITOR_ROUNDTRIP.md)
- [Editing while playing with a controller and the Skydive browser API](docs/EDITOR_PLAYTEST.md)
- [Park kit](docs/PARK_KIT.md): sculpted skateparks from code, in a toon look of their own. The grey boxes of the [Motu Beach Invitational](docs/MOTU_BEACH_PARK.md) and of the [Deadwater Cup](docs/DEADWATER_CUP_PARK.md) are built with it.
- [Universal ground-query acceleration](docs/GROUND_QUERY_ACCELERATION.md)
- [Unity Surf Cruiser skateboard + shape lab port](docs/UNITY_SKATEBOARD_WEB_PORT.md)
- [Unity spin effects + orbital-ring lab port](docs/UNITY_SPIN_EFFECTS_WEB_PORT.md)
- [Unity combo HUD math and text parity](docs/UNITY_COMBO_HUD_PARITY.md)
- [Archived Jungle Cliff layout research](docs/JUNGLE_CLIFF_PORT.md)
- [Character asset pipeline for Tripo and Meshy](docs/CHARACTER_ASSET_PIPELINE.md)

A greybox feel prototype for a PS1/PS2-style fake-physics board platformer —
Crash Bandicoot 2 corridor structure meets Tony Hawk's Pro Skater 2 momentum.
No physics engine: all movement is authored numbers (see `src/tuning.ts`,
live-editable in the in-game panel).

## Run

```
npm ci
npm run dev
```

## Test the change

For example, after editing Flats & Pipes run `npm run check:levels -- flats`.
Supply multiple IDs separated by spaces for a batch. This checks the live
source data for those levels and opens greybox data through the editor's
validator. Code-built layouts need a playtest. With no IDs, the command checks
the built-in registry's names and IDs.

Play the changed path at MAX/native, check the console and use a focused test
for the behaviour at risk. For a routine TypeScript edit, `npx tsc --noEmit`
checks the code locally and Pages builds the release on push. Use a local
`npm run build` instead when changing imports, entry points, packaged assets
or the build pipeline, or to test the production output.

For saved levels, see the [editor contract](docs/EDITOR_ROUNDTRIP.md).
See [AGENTS.md](AGENTS.md#choosing-checks) for how to choose checks.

A normal push to `main` runs `npm ci`, `npm run build` (including type checking),
`npm run check:release` for the hosting limit and the Pages deployment.
The Labs directory reads local review page metadata during the build. **No
test is run per local review.** Use `npm run check:greyboxes` for a full
greybox import audit or `npm run check:level-audits` for broader terrain, art
and map checks. The [workflow](.github/workflows/deploy.yml) runs
`npm run check:all` only on an explicit manual request.

Character assets use Tripo or Meshy as directed by the brief or available for the task. Keep provider credentials and private working exports outside the published browser bundle.

## Labs, tuning and configuration

To [edit during a playtest](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=wallplant-lab&tool=editor&section=playtest),
open the **Level editor** with the pencil. Use **Player camera** beside
**X**, **Y**, **Z** and **3D** to follow the rider. Press it again to return
to your work view. The controller stays live in every view. Click a piece,
press **R3** to pick or use **Add object** to place one near the rider or at
the pointer. **M** hides the tools. Skydive should always start with the
[in-page editor API](docs/EDITOR_PLAYTEST.md#skydive), even with the tools hidden.
Use [Skydive's platform controls](docs/EDITOR_PLAYTEST.md#platform-controls-for-skydive)
to change routes, convert blocks and sequence steps in the running game.
See [Climbing, surfaces and skate lines](docs/EDITOR_PLAYTEST.md#climbing-surfaces-and-skate-lines)
for ladders, rigging, ropes, suspension bridges, water, sticky floors, loops and pipes.
The ADD palette, **Add object** and the Skydive API share these presets.
To reveal a bridge on impact, pair a yellow **!** crate with a
[switch platform](docs/EDITOR_PLAYTEST.md#switches-and-outline-platforms).
Select the switch to see which pieces it controls.
Search ADD for **Board pickup**, [Mined ground](docs/EDITOR_PLAYTEST.md#mined-ground),
[Vertical wrap](docs/EDITOR_PLAYTEST.md#repeating-a-course-vertically),
[Kite tow](docs/EDITOR_PLAYTEST.md#kite-tow), **Boulder chase**,
[Rail forks](docs/EDITOR_PLAYTEST.md#rail-forks) or
[Downhill road](docs/EDITOR_PLAYTEST.md#downhill-roads-and-traffic).
Under **PROJECT → Traversal, hazards & environment**, use **Jump to section**
to find those controls, [exit goals](docs/EDITOR_PLAYTEST.md#exit-goals-and-beginner-rules)
and [camera settings](docs/EDITOR_PLAYTEST.md#follow-camera).

To [build a moving or timed section](docs/EDITOR_PLAYTEST.md#designing-moving-and-timed-obstacles),
choose **Add object** or select an existing block and use **Convert to**.
Double-click a moving platform in a work view and drag the cyan travel handles.
Shift-select vanishing pads or retracting steps in order and choose **Take turns**.

Press **M** to show or hide the debug tabs, including during startup and level
transitions. Open **MENU** to pick a level. If you select several destinations
while the game is loading, the last selection opens when the current load ends.
An early M press takes effect as soon as the controls are ready.

Pick [**Enemy Lab**](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab)
for the practice wharf. The bottom card shows the current enemy, its next move and
your counters. Press **M** and open **MENU** to jump straight to an encounter or
retry it. **K** and **L** move between checkpoints. The [encounter guide](docs/ENEMY_ENCOUNTERS.md)
covers 38 enemy types, the moving grind rail and 42 practice starts. Try the
[board blocker](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab&foe=roadblock),
[shoulder check](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab&foe=sideswipe)
and [rail rider](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab&foe=railRider)
to practise carving, braking and defending a grind. These starts put you on the board.

In the [movement lab](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=shover)
you can move a test player, add cover, step through an attack, inspect the
skeleton and combat volumes, or [export one bind pose or all 39 rigs for skinning](tools/enemies/README.md).

Bookmark **[the full tools directory](https://kiranmatthews.github.io/Prototype-Fork/labs/)**
(`labs/` on the development server). It lists every project-owned HTML review,
embedded studio, graphics/configuration panel, movement-tuning section, editor
workspace, playable lab and diagnostic launch. Search matches names, controls
and source filenames. Category and availability filters are bookmarkable.
The developer MENU also links to the directory.

Published tools open immediately. The **Local dev** entries retain their authoring
fixtures and run against the development-server URL configured in the directory
(default `http://localhost:5173/`). Run `npm run dev` in this checkout first.
Historical font and art proofs can require their original generated working assets.

Embedded bookmarks use `?playtest&level=codex-lab&tool=tuning&section=grinds`,
with the appropriate level/tool/section substituted. Studio hash bookmarks such
as `#characterlab` and `#fieldstudio` remain supported. Opening a tool waits for
startup, exposes its controls, and ignores a remembered editor reopening without
changing the saved debug-menu preference.

`tools/tool-directory.mjs` discovers browser pages at each build;
`tools/site-entries.mjs` owns published HTML entries;
`src/toolDirectoryEntries.ts` describes embedded destinations, deriving all
movement sections from `TUNING_SECTIONS`. Add a new embedded UI there and a
handler in `src/toolRoutes.ts` / `src/main.ts`. Validate with
`node tools/test-tool-directory.mjs` after building, and use
`tools/test-tool-directory-browser.mjs` for real-browser link and panel checks.

## Controls

| Action | PS4 controller | Keyboard |
| --- | --- | --- |
| Forward / back up | Left stick or d-pad up/down | Up/Down (W/S) |
| On-foot sidestep (ground / air) | Left stick left/right | Left/Right (A/D) |
| Jump / vert transfer / board abandon | X (Cross) | Space |
| Board double jump (one tap in an ollie's air) | X (Cross) | Space |
| Abandon Ship (rapid double tap in an ollie's air) | X (Cross) twice | Space twice |
| Wall plant (in the air, as you meet a wall) | X (Cross) | Space |
| Grind (hold near/over a rail) | Triangle | E |
| Spin attack / trick | Square | F |
| Air grab (speed boost on landing) | Circle | Q |
| Revert / lip exit | R2 | T |
| Restart | Share / Create | R |
| Pause | Options | P / Escape |

In a board air, Square / F selects a deck trick from the held direction:
neutral = Kickflip, left-only = Heelflip, right-only = Pop Shove-It, forward =
Impossible, and back = Varial Flip. Forward/back takes priority over sideways
input. Trick gates display both the required move and its input recipe on the
lock.

On a rail, hold a direction before releasing Jump to hop toward that side.
Release Jump from neutral to keep the rail's launch line. After takeoff, hold
Up or Down to spin in side view, or Left or Right in other views. Press
Grind again in the air and hold it to catch the same rail on descent or a
neighbouring rail during a transfer. You need a fresh press to avoid bailing.
To spin after a directional hop, release the direction you used to launch
and press it again.
Jump charge and stick deflection control transfer distance; R2 and grabs do
not change the flight path.

Jump into a wall and press Jump as you meet it to plant and spring back off it.
The press counts from 0.2 s before the wall to 0.2 s after first touching it. A
late press costs time but no height: you push off harder to make up for the
slide down the wall. On foot it is a Wall Kick: two facing walls up to about
6 m apart can be climbed kick by kick, and one wall takes a single kick until
you land. A wall whose top you can still reach (the jump you are in, an unspent
double jump, the ledge grab) is climbed instead, and Jump there keeps its usual
meaning. On the board it is a Wallplant: it must be pressed just before a wall
you would otherwise wipe out on, it sends you back out with 90% of your speed
and about 2.3 m up, and it scores as a trick that keeps the combo alive. The
board climbs two facing walls as well as you do on foot: the same height for
each plant, at the same beat. In a climb, each plant and each leap takes a
different shape from the one before. `Wall Plant Lab` is the practice course,
and the WALL PLANT tuning section holds every number.

During an ordinary board ollie, tap Jump a second time for the board's double
jump: the deck pops again and stays under you, once per air, inside the same
window the on-foot double jump has. Tap Jump twice in quick succession (two
presses within 0.3 s) to perform the risky emergency eject, Abandon Ship; holding
the second press charges it. A press held longer than a tap still loads the
landing's ollie, and a press a wall has claimed is still its Wallplant. A mounted
trampoline flight has no double jump: one tap there does nothing, and the double
tap abandons the board.

Open **Options → Play mode** on the title screen or Island World Map to
switch between [Classic and Modern](docs/PLAY_MODES.md). Classic gives you a
final attempt at **0 lives**. Dying with no reserves left ends the game.
Modern counts deaths and lets you keep playing.

During mounted vert air, the next fresh Jump press/release attempts one spine
transfer; one further fresh press/release abandons the board. Landing resets the
sequence, and X must come back up after an unfinished air press before another
ground charge can begin.

Death respawns automatically. Plug in a controller and press any button on it —
the detected name shows in the debug panel.

## The courses

See the [island roster](docs/CAMPAIGN_ISLANDS.md) for the current order, names
and playtest IDs. The map and Level Select open the same layouts as the
numbered entries in the [debug picker](docs/debug-level-menu/README.md).
Previous versions and their bonus rooms appear at the bottom of that picker.

`Shore Thing` is the first level anybody should play: a beach, then a jungle shore seen
from the side. A friend sits beside you and talks you through it, by voice and in
captions with your own controller's buttons: moving, spinning, jumping, the double
jump, the body slam, getting on and off the board, grinding and the spine transfer.
He speaks as you get to each place, answers each mistake with what to change, and
offers a hand where it stays hard. Nothing in it can kill, and its gate leads to the
island map. The first New Game opens here. Finishing the course unlocks
Treehouse Trail, the second stop on Motu Motu. Direct link:
`?playtest&level=shore-thing`. See [docs/SHORE_THING.md](docs/SHORE_THING.md);
`npm run check:shore-thing` plays it with the real player and the real friend.

`Side Pipe Lab` is a side-scrolling test course whose path runs through
halfpipes seen across their section: walking up to a coping puts you on the
board at the lip, Jump (or the stick pressed on again) drops you in, and Jump
in the hang with the stick held out over a lip pops you out across it, still
on the board. It is 830 m long, its height is
the other subject, and it has twelve pipes (a pump and a spine, an 8.5 m plunge, a 28 m
valley, a `!` headed out of a hang, a three-pipe spine cascade, a rail from
one pipe into the next and a 52 m rail down to the gate) joined by on-foot
climbs and descents with falling stairs, a trampoline, lifts, a ferry, timed
pads, crushers and six kinds of enemy. It is framed through a long lens, so
it reads flat.
Direct link: `?playtest&level=side-pipe-lab`. See
[docs/SIDE_ON_PIPES.md](docs/SIDE_ON_PIPES.md); `npm run check:side-pipe`
plays it with the real player.

`Side Pipe Lab (Forward)` is the same course, part for part, met head-on:
the camera follows from behind and forward on the stick is down the course
(the wall yard behind the start turns the view round to face its walls). It
is built from the side-scrolling lab's own component list, so the two stay
the same. Direct link: `?playtest&level=side-pipe-lab-forward`.

`Side Platform Lab` is the second side-scrolling test course: one station for
each platforming object the pipe lab does not carry. Thirty of them over
1,977 m, each opening on a checkpoint (`K` and `L` warp between them): ramps,
rolling ground, a timber road, rocks, ice, a sticky floor, water to swim and water
that kills, arrow crates and steel, explosives, spin bridges, rope bridges, rope
trampolines, rope swings, a wheel of decks, a springboard, a turntable and a lift,
pendulums (and a chain to climb), rolling stones, fire heads and lava, thorns, the
bull, the turret and the bird;
then a board line (ropes to grind, a speed pad, two loops, a ferrying rail, a trick
gate and a trick rail, a spine to ride, a ball in a pipe, glass and the plane that
takes the board away) and a finale of portals, a cloud with a gem, the bonus
stone, the crystal and the gate.
Direct link: `?playtest&level=side-platform-lab`. See
[docs/SIDE_PLATFORM_LAB.md](docs/SIDE_PLATFORM_LAB.md); `npm run
check:side-platform` plays every station and the whole course with the real
player.

`Pier Pressure` follows Carlisle Coast on Maynard Quay. It strings what the two
labs teach into one ride, all of it to one beat, dressed as the Shopify Beach. A side-scrolling front of halfpipes, where
each jump out of a pipe is caught by something else (a net, a rope ladder, a
rail, then three of them in a row), runs round a bend on a rail into a pier
ridden with the camera behind. A second rail turns it side-on again for a climb
of 95 m by whatever hangs: cargo nets, rope swings, swinging ladders, the chains
of the pendulums, a tower of nets and a shaft to kick up. The fruit hangs where
a clean ride takes it on the half beat. Boxes and enemies stand where a beat
falls: a crab to bowl with, a robot that carries TNT to meet him, lines of boxes
that go on where a rail ends. 63 of its 174 boxes are off that ride. Direct link:
`?playtest&level=pier-pressure`. See
[docs/PIER_PRESSURE.md](docs/PIER_PRESSURE.md); `npm run check:pier-pressure`
rides it with the real player and measures its rhythm.

[King Tide](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=king-tide)
is the final boss of The Uga Isles. Fight him on foot. When the sea ogre lands on a log, stand on the one
next door. It throws you straight up. Steer the yellow X onto his crown.
As the tide rises the logs float away, and fishing nets between them give
you a higher bounce. Finish with a body slam on his belly.
The [fight guide](docs/KING_TIDE.md) explains the colours and controls.
The greybox characters are ready for [skinning](docs/KING_TIDE_SKINNING.md).
`npm run check:king-tide` plays the fight with the real player.

`Torchlight Trouble` is rocks that float in a night without a floor. Everything that
moves goes round in the same eight beats, and in a row each stone runs one jump behind
the one before it, so a runner finds the next one where it is needed. What burns opens
the way: TNT to step on, a bridge that five bounces count in, a row of green lamps that
goes off alongside, a robot to throw at the last fuse. The crystal stands in the eye of
a wheel. The camera looks the same way from the start to the gate, and at each of the ten
corners the ground says whether to run into the picture or across it. The torches burn
the gas flame of the Fire Lab. Direct link: `?playtest&level=dark`. See
[docs/TORCHLIGHT_TROUBLE.md](docs/TORCHLIGHT_TROUBLE.md); `npm run check:torchlight`
rides it with the real player.

`Low Road` is an experiment in riding downhill at speed, on three roads: Coast,
Canyon and Forest. Hold the stick forward to fold into a tuck, hold a brake to
throw the board across the road with one glove on the asphalt, and stay on: past
the edge the wheels catch, and over a drop that costs an attempt. The roads are
those of another maker's game, so these levels stay out of the campaign and must
be replaced before anything like them ships. Direct links:
`?playtest&level=low-road-coast`, `low-road-canyon` and `low-road-forest`. See
[docs/LOW_ROAD.md](docs/LOW_ROAD.md); `npm run check:low-road` rides all three
with the real player.

Start pad → downhill ramp (speed boost) → jump a death pit → landing deck →
grind rail over a big pit (hold Triangle near/over the rail — landing on it
without Triangle won't grind, THPS2 rules) → spin the enemy and crates →
kicker ramp with a gap (carry speed!) → finish gate.

## Files

- `src/main.ts` — renderer, corridor camera, fixed-step loop
- `src/input.ts` — Gamepad API (DualShock 4 mapping) + keyboard
- `src/player.ts` — authored movement: heading/speed/fake gravity/spin
- `src/rails.ts` — polyline grind rails; the rail owns the player
- `src/level.ts` — the level registry, plus the toolkit every level is built from
- `src/builtinLevels.ts` — every built-in level, with the sources it imports;
  the main game loads it, a page that needs only the toolkit does not
- `src/groundAcceleration.ts` — per-geometry BVHs for universal ground queries
- `src/tuning.ts` — every feel number in the game
- `src/ui.ts` — debug stats + live tuning sliders

## Archived pictures

Review plates, storyboards, captures and retired font atlases that nothing in
the project reads were moved out of the working tree on 17 November 2026
(commit `bc41b016`). They remain in git history. List them with
`git show --name-only --diff-filter=D bc41b016` and restore a folder with
`git checkout bc41b016^ -- docs/<folder>`. Keep new review captures outside the
repository unless a page or tool needs them.

## Copyright & License

Copyright (c) 2026-2027 Kiran Matthews. **All Rights Reserved.**
See [LICENSE](LICENSE) for terms and [CREDITS.md](CREDITS.md) for third-party asset attributions.
