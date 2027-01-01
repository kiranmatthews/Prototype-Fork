# Enemy size, reach and reaction time

[Compare sizes](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=grunt&view=scale) · [Measure a pass](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=striker&view=range&setup=wharf) · [Browse courses](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?view=range&browse&course=jungle-ruins-greybox) · [Play the Wharf](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab) · [All counters](ENEMY_ENCOUNTERS.md)

A default **Boneman stands 2.72 m tall**. A first walker now comes to his waist, a mobile spring sits lower, and a patrol's upright pose reaches about three quarters of his height. That gives the player a way to read what can be jumped or bounced on before seeing the attack. The scales come from the actual animated geometry. The board, charged posture, ledge clearance and collision rules each have their own measurements.

For a new placement, pick **the approach speed and the intended move** first. At a run the player travels 5.4 m during a 0.6 s warning. At full base charge the same warning uses 13.8 m. A wider movement lane won't fix a gun that starts too late. Let the attacker see the approach, show the commitment, and leave a supported way through.

## What the references establish

We reviewed developer accounts, the project's stage records and existing movement references. The metre values and the timings used here are measurements of this game. The stage records describe encounters and approximate layouts. They do not provide rig dimensions or authoritative trigger radii.

| Evidence | Decision in this project |
|---|---|
| [Crash 1 developer accounts](crate-bible/DEVELOPER_EVIDENCE.md), especially L4, E2–E5 and C1–C4, distinguish a regular crossing from a planted reactive attacker. A very wide floor let players walk around every challenge. | Give each walker an intentional line to contest and a reason to take that line. Keep the reward and the safe outer path in view. Treat historical limits on simultaneous characters as hardware history. |
| [Hang Eight](crate-bible/data/c2-03-hang-eight.json) E-F1-b and E-F2-a introduce a short lunge before combining two. [Bone Yard](crate-bible/data/c3-04-bone-yard.json) E-S2-a describes a head-height sweep across the lane. | Start a patrol alone. In the group, one commits while the others flank. Measure wing clearance at the height of Boneman’s head and budget time to pass below. |
| [Crash Compactor](crate-bible/data/c4-2-2-crash-compactor.json) E-S1-a puts a dangerous crown on a narrow route. [Snow Way Out](crate-bible/data/c4-6-1-snow-way-out.json) E-S2-a and E-S9-b give different approaches to a distant shot. [Draggin’ On](crate-bible/data/c4-4-2-draggin-on.json) E-S3-a has a long planted tell. | Keep a recognizable crown for the spin-only walker. Show fire from the safety of cover first. Let a fast line get inside the muzzle or step out of a locked attack. |
| [Crash 4 level designer Ray West](https://www.zanzibardesign.com/crash-4) describes the contrast between the first gravity room and the later timed shooters in *Out for Launch*. He also describes players overshooting moving targets in *The Crate Escape* after takeoff changed relative speed. | Introduce the required move with time to watch. Only then layer a gun onto a timed crossing. On a moving spring, test actual closing speed at the lip, including a takeoff away from the pad. |
| [Naughty Dog’s Jak and Daxter postmortem](https://www.gamedeveloper.com/design/postmortem-naughty-dog-s-i-jak-and-daxter-the-precursor-legacy-i-) describes designing the default camera to show necessary action without requiring player correction. Creatures could contribute to framing. | Check attack visibility from the normal rider camera. A player who can see a gun while standing may lose the shot behind Boneman at speed. Test the warning from both sides of his head, including when a wall interrupts it. |
| [OpenGOAL beach patrol](https://github.com/open-goal/jak-project/blob/b6c8430c/goal_src/jak1/levels/beach/lurkercrab.gc#L174-L301), [aerial pursuit](https://github.com/open-goal/jak-project/blob/b6c8430c/goal_src/jak1/levels/swamp/swamp-bat.gc#L180-L250), [jungle strike](https://github.com/open-goal/jak-project/blob/b6c8430c/goal_src/jak1/levels/jungle/junglesnake.gc#L211-L284) and the [project audit](https://github.com/kiranmatthews/Prototype-Fork/blob/06efc4192abf3e88b28c12f04134b5a46a610d28/docs/OPENGOAL_ENEMY_AUDIT.md). | Separate noticing a player, pursuing, choosing a strike and giving up. Require valid vertical separation as well as horizontal proximity before an actor can reserve the next punch. |
| [SuperTux walking enemy](https://github.com/SuperTux/supertux/blob/master/src/badguy/walking_badguy.cpp#L96-L116) tests for the next supporting edge. | A nominated patrol span is a ceiling. The usable lane can be shorter when a ledge, wall, crate or abrupt grade interrupts it. |

### Camera matters

The [stage notes](crate-bible/README.md) contain **416 encounter records**, including groups, across 15 Crash 2 stages, 12 Crash 3 stages and nine Crash 4 stages. We joined each `enemiesDetailed.section` to a unique `cameraSections.section` within its stage. For this comparison we kept the exact modes `into-screen`, `side-scroll` and `side view`. The other 108 entries had a different or ambiguous view. Counts describe this sample. A record can describe several enemies and can contribute to both a placement and a type count.

| Record starts with | Forward · 224 | Side · 84 |
|---|---:|---:|
| Placement “on line” | 80 (36%) | 16 (19%) |
| Placement “landing” | 29 (13%) | 18 (21%) |
| Archetype “patrol-1D” | 59 (26%) | 10 (12%) |
| Archetype “shield” or “flier” | 49 (22%) | 38 (45%) |
| Archetype “projectile” | 19 (8%) | 9 (11%) |

This is why the checks include height, cover and the landing line in side view. A sideways camera can hide most of the run-up. A forward camera can hide a low projectile behind Boneman himself.

## The scale reference

**Size vs Boneman** also measures [rolling](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=railRider&view=scale&reference=ride) and [tucked](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=roadblock&view=scale&reference=charge) poses. These single frames include the board from wheels to crown, 2.79 m and 2.20 m respectively. The same 0.88 m blocker rises from 32% to 40% of that silhouette. The live rider measurements below use the character alone.

We sampled the default sculpt and its animation at 60 Hz. The lab loads a detached Boneman, applies the first idle key from scheme D and places his soles on the ruler. It uses his live materials, hand pose and vertical scale. The posed skin is measured before rendering, after updating the rig and bind matrices. The camera is orthographic. It follows the enemy without stretching the rig or zooming to each breath. The 2.18 m design measurement precedes vertical scaling and the final pose. The movement hull is much shorter.

| Reference | Height | Width | Use |
|---|---:|---:|---|
| Standing reference, first idle frame | 2.723 m | 0.999 m | Fixed ruler |
| Settled idle, 150 ticks | 2.722 m sole to crown, median | 0.976 m | Typical silhouette |
| Full run, 70 ticks | 2.759 m median, 2.573–2.877 m from floor | 1.205 m | Foreground occlusion |
| Cruising, 70 ticks | 2.599 m median | 0.991 m | Rider sight line |
| Holding charge at speed | 1.916 m | 0.948 m | Tucked silhouette |
| Movement hull | 0.936 m | 1.00 m | Floor, platform and movement |
| Ordinary enemy damage | 0.060–0.876 m from feet | 0.80 m | Forgiving contact core |
| Ordinary spin | 0–0.92 m from feet | 2.60 m | The target has a further 0.12 m of lateral tolerance |

Raised weapons can test shoulders at roughly 2.23 m on foot or 1.98 m on the board. Crouching and sliding remove that extra height. The landing test keeps 0.42 m of sole reach beyond a normal lid and 0.48 m on a moving spring, plus the existing 0.17 m late catch. A spike crown remains dangerous. A fish checks the swimmer at the current immersion depth, including the shoulders. The lab's fast swim uses a 1.53 m stroke depth and its stationary probe uses 1.65 m.

### What Boneman can clear

These are controller samples on clear, level ground. Jump takes off on release. Inputs during a landing, carried speed, slopes, sustained charge or a second jump can change the result.

| Action | Hold in ticks | Apex above takeoff | Air ticks | Release to landing |
|---|---:|---:|---:|---:|
| Running tap | 2 | 2.142 m | 34 | 5.10 m |
| Charged foot jump | 24 | 2.854 m | 39 | 5.85 m |
| Ollie from cruise | 2 | 0.696 m | 24 | 4.92 m |
| Ollie from cruise | 12 | 1.125 m | 29 | 6.67 m |
| Ollie from cruise | 24 | 1.779 m | 36 | 9.36 m |

A running tap first clears 1.0, 1.5, 1.8 and 2.0 m after 6, 10, 13 and 17 ticks. An ordinary walker should leave more than a single peak frame for the jump. On a board a long hold already covers 5.75 m before launch. Keep the board blocker's low bar independent of the height of its body.

## First posed frame of every rig

The table compares a matched initial game pose before and after this pass. The percentage is the new visible height divided by 2.7229 m. Width is the horizontal span in that pose, so a walker viewed end-on is narrower than one turned sideways. The last column is the gameplay top at that instant, measured from the floor unless otherwise marked. A top measurement alone grants no stomp. Check the [live counters](ENEMY_ENCOUNTERS.md) for each state. The viewer updates through jumps, turns and recovery. Cargo, prediction marks and projectiles are separate. The carrier retains its existing model and movement.

| Behaviour | Before (m) | Now (m) | Boneman | Width (m) | Top or rail (m) |
|---|---:|---:|---:|---:|---:|
| [Walker](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=grunt&view=scale) | 1.10 | 1.40 | 51% | 0.97 | 1.40 |
| [Walker · spin only](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=spiker&view=scale) | 1.12 | 1.32 | 48% | 1.40 | 1.32 |
| [Walker · stomp only](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=stompOnly&view=scale) | 1.18 | 1.36 | 50% | 1.74 | 1.36 |
| [Walker · slide only](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=slider&view=scale) | 1.80 | 1.80 | 66% | 1.10 | 1.80 |
| [Mobile spring](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=turtle&view=scale) | 0.90 | 1.06 | 39% | 1.74 | 1.06 |
| [Aerial crossing](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=airlane&view=scale) | 0.40 | 0.40 | 15% | 1.42 | 3.45 |
| [Directional guard](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=guard&view=scale) | 1.57 | 1.85 | 68% | 1.55 | 1.85 |
| [Shove · no damage](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=shover&view=scale) | 1.67 | 1.87 | 69% | 1.81 | 1.87 |
| [Patrol](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=striker&view=scale) | 2.03 | 2.03 | 75% | 0.99 | 2.03 |
| [Vertical trap](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=dropper&view=scale) | 1.35 | 1.35 | 50% | 1.44 | 4.80 |
| [Direct fire](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=sentry&view=scale) | 1.22 | 1.64 | 60% | 1.26 | 1.64 |
| [Laser beam](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=burst&view=scale) | 1.36 | 1.76 | 65% | 1.34 | 1.76 |
| [Indirect fire](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=mortar&view=scale) | 1.52 | 1.84 | 68% | 1.46 | 1.84 |
| [Ground wave](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=pulse&view=scale) | 1.21 | 1.39 | 51% | 1.36 | 1.39 |
| [Timed denial](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=spinner&view=scale) | 1.16 | 1.16 | 43% | 3.34 | 1.16 |
| [Alternating sweep](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=sweeper&view=scale) | 0.96 | 0.96 | 35% | 0.92 | 0.96 |
| [Crate carrier](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=carrier&view=scale) | 1.94 | 1.94 | 71% | 1.77 | 1.48 |
| [Surface intercept](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=skimmer&view=scale) | 0.89 | 0.89 | 33% | 1.65 | 0.32 above water |
| [Switching armour](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=shutters&view=scale) | 1.60 | 1.60 | 59% | 1.03 | 1.60 |
| [Vaulting patrol](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=bounder&view=scale) | 1.37 | 1.50 | 55% | 1.15 | 1.50 |
| [Slam armour](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=press&view=scale) | 1.02 | 1.16 | 43% | 1.79 | 1.16 |
| [Fleeing target](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=runner&view=scale) | 1.46 | 1.62 | 60% | 1.21 | 1.62 |
| [Diving flier](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=swoop&view=scale) | 0.80 | 0.80 | 29% | 2.63 | 3.96 |
| [Lane interceptor](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=intercept&view=scale) | 1.82 | 1.82 | 67% | 1.59 | 1.82 |
| [Targeted leap](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=pounce&view=scale) | 1.23 | 1.40 | 51% | 1.18 | 1.40 |
| [Return shot](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=disc&view=scale) | 1.42 | 1.66 | 61% | 1.40 | 1.66 |
| [Guided shot](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=seeker&view=scale) | 1.43 | 1.66 | 61% | 1.30 | 1.66 |
| [High tripwire](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=cable&view=scale) | 1.48 | 1.48 | 54% | 1.04 | 1.48 |
| [Drone launcher](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=nest&view=scale) | 1.32 | 1.58 | 58% | 1.32 | 1.58 |
| [Proximity fuse](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=fuse&view=scale) | 1.05 | 1.20 | 44% | 1.37 | 1.20 |
| [Spin counter](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=duelist&view=scale) | 1.80 | 1.80 | 66% | 1.62 | 1.80 |
| [Loop patrol](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=orbit&view=scale) | 1.10 | 1.24 | 46% | 1.77 | 1.24 |
| [Unbreakable crossing](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=crossing&view=scale) | 1.04 | 1.04 | 38% | 2.62 | 1.04 |
| [Sweeping jet](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=jet&view=scale) | 1.46 | 1.46 | 54% | 1.30 | 1.46 |
| [Jump interceptor](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=antiAir&view=scale) | 0.64 | 0.64 | 24% | 1.34 | 3.74 |
| [Board blocker](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=roadblock&view=scale) | 0.88 | 0.88 | 32% | 1.12 | 0.88 |
| [Shoulder check](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=sideswipe&view=scale) | 1.35 | 1.59 | 58% | 1.29 | 1.59 |
| [Rail rider](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=railRider&view=scale) | 1.01 | 1.01 | 37% | 1.00 | 0.86 above rail |
| [Moving grind rail](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=grindosaurus&view=scale) | 2.28 | 2.28 | 84% | 4.21 | 2.15 rail |

The most visible changes are the first walker (40% to 51%), the mobile spring (33% to 39%) and the gun (45% to 60%). The patrol already had the necessary stature. Its improvement comes from when it sees and commits. The spring still reads as a low landing. A standard aerial crossing has a thin 0.40 m body 3.05 m off the deck. A fixed-height placement uses its own elevation and a 0.68 m body. A launcher and its drone share one skin, so measure the body separately once the drone launches.

## Where the campaign actually puts them

The January 1 census used the active Level Select revisions after the course promotion. It includes **273 enemy placements of 21 kinds in 21 of 35 active courses**, plus two moving grind rails on Current Affair. A separate runtime audit found the same 273 actors. The earlier layouts contain another 146, bonus rooms 17, and other fixtures 27. Counting those as campaign placements would overstate the live roster. The archive and Wharf are excluded.

Walkers (102), spin-only walkers (44) and mobile springs (28) account for **174 of 273**. Of 15 aerial crossings, eight have zero speed. Keeping those air targets in a movement average would suggest a flight lane close to zero. Seven new editor presets therefore use the median of placements with positive speed and positive range, rounded for editing. Existing placements with missing fields still use their original defaults. A stationary blocker can use its bar without moving. A fixed gun can fire without patrol range.

| Enemy | Moving | Median range (m) | Median speed (m/s) | New range (m) | New speed (m/s) |
|---|---:|---:|---:|---:|---:|
| Walker | 101 | 2 | 1.76 | 2 | 1.8 |
| Walker · spin only | 43 | 1.4 | 1.85 | 1.4 | 1.85 |
| Mobile spring | 27 | 1.8 | 1.8 | 1.8 | 1.8 |
| Aerial crossing | 7 | 2.25 | 2.3 | 2.25 | 2.3 |
| Patrol | 14 | 2.45 | 2 | 2.5 | 2 |
| Crate carrier | 11 | 2.513 | 1.8 | 2.5 | 1.8 |
| Shoulder check | 10 | 3.45 | 10.5 | 3.5 | 10.5 |

### Reading a placement

The numbers answer different questions. The editor shows the first two as local limits, while the approach test records a live pass at the selected pace.

1. **Travel** uses the cyan path. A half-span of 2 m covers 4 m end to end. The facing sets the patrol axis, firing direction or opening spoke. A chase radius is measured from the home post. A rail rider follows its bound rail.
2. **Wake** uses the optional lilac ring. This one-time distance from the home position starts the actor’s clock. The phase can put a sleeper partway through a walk. The campaign has 162 explicit wake distances. A wake of 18 m gives 2.00 s to the post at a run, 1.50 s at cruise, 0.78 s charged and 0.59 s downhill on a straight, level route. A turn or vertical separation changes that estimate.
3. **Notice** uses amber. The actor still needs a suitable height, approach and line of sight. A punch, leap or shove can anticipate motion. A stationary obstacle may have no notice state.
4. **Commitment** is the instant a locked action stops following the player. A red line or arc in the editor marks a nominal strike, beam or area limit at the post. The in-game tell follows the actual attack. An unmarked sweep or walking body can have contact without a lock.
5. **Contact** uses the live body, glove, projectile, blade, bar, cable or disk. In the lab, positive readings are metres before the starting post. Negative readings mean that the player has gone past. The shoulder check deliberately hits downstream.

The course picker shows source order, coordinates, yaw and timing. Selecting a post loads its movement and timing on the flat approach deck. The lab preserves its axis, turns weapons to face the test and puts elevated crossings at a common reference height. Open the course to check real sight lines, grades, forced turns and overlapping attacks. **Editor settings** can include unsaved values. The link only includes behaviour fields. **Browse courses** reads the shipped files.

### Starting distances for playtests

| Role | What limits the threat | Try this line |
|---|---|---|
| Guard | 18 m sight. The default ±2.35 m lane and 6.5 m/s sideways speed limit its block. | Walk into it or spin to verify a harmless shove. Slide or land on the top to beat it. Leave a recovery surface behind the player. |
| Shove | Looks to 18 m, can begin bracing inside 12 m, projects two moving palms to 1.43 m. | Pass just outside the hands, cut back after the turn freezes or spin before impact. The faster rider needs an earlier brace. |
| Patrol | 10 m base sight. Observed approach speed adds up to 2.85 m. Chase travel can be only a couple of metres. The forward glove reaches 1.75 m. | Try a standstill restart, running entry, crouch, late turn and charged ride. In a pack check who can actually plant and strike. |
| Lane interceptor | Sees up to 12.2 m in front with 1.3 m margin beside the cut. | Check the first opening from rest and both locked dodge directions. On the Wharf, ±5 m passed unseen, ±4.6 m escaped the cut and ±3.8 m could get caught. |
| Targeted leap and diving flier | A leap needs 1.65 m and can use at most 0.95 times the assigned speed in metres. A dive needs 2.68 m of radius. | Dodge across the marked landing. A short lane or low speed can deliberately leave the actor waiting or hovering. |
| Jump interceptor and fish | A rise within 6 m can draw a cut. A closing board extends sight according to speed and time to mid-lane. At 3.2 m half-span the perch centres are ±2.58 m. A fish can acquire at 1.25–7.5 m and rush up to 6.2 m within its pool. | Run under the cut, then try jump-spin. Swim fast across the marked rush, spin in the water or descend onto the fish after a water jump. |
| Direct fire and laser | Defaults 18 and 20 m, adjustable from 8 to 32 m. Both measure from the pivot to the aim point, with an inner 5.8 m cancellation zone. 360° aim is optional. | Compare a fresh clock, a phased post, a crate and an open approach. At the Wharf, rear fire stops 12 m behind each full-circle post. |
| Return shot, guided shot, mortar, drone | Aim bands of 6–16, 6–14, 3–22 and 3–18 m respectively. A mortar blast reaches 1.55 m. | Move at lock, return a disc, clear the guided shot, and compare a drone with its launcher. Preserve a way around the landing area. |
| Ground wave, fuse and spinner | The wave senses at 6.5 m and fills the disk out to 4.54 m. Fuse triggers at 3.75 m with a 3 m blast. Extended spin radius is 1.70 m. | Verify the centre, rim and a point just outside. Moving inside the wave’s rim is dangerous until the live phase ends. |
| Jet and tripwire | A 5.8 m angular sweep and a 5.6 m wire at 1.30 m ask different questions. | Check the high jump and low route separately. Place a wall to test the visible endpoint. |
| Board blocker | Can track a board up to 40 m away within a 6 m lateral band and shift at most 2.3 m from home. Bar span is at most 3.52 m. | Check both ends against the rideable floor. In a narrow lane, give an ollie or spin instead. On foot the bar cannot make a board hit. |
| Shoulder check | Looks up to 36 m along the entry line. Needs a mounted approach, room to pace and at least 3 m/s of assigned speed. | Roll beside it, brake, steer after commitment or spin. Check the ending line well beyond its starting post. |
| Rail rider | Reads speed and distance along the same rail, watches up to 32 m, and travels up to 3.4 m. Ends, corners and obstructions can shorten travel. | Spin to stay attached or hop and catch the rail again. Check the neighbouring rail separately. |

### First-pass timings

Single passive passes at 60 Hz in the **Wharf settings** test, starting at each lesson’s authored distance. Foot speed was 9 m/s, board cruise 12 m/s. These are observations of one route and phase. The test samples player contact before advancing the enemy, like the game. **First change** is a change of state, which can occur after the clock starts. **Lock to touch** is the total warning after the lock. A dodge needs part of that time for its own movement.

| Approach | First change (m) | Lock (m) | Contact (m) | Lock to touch |
|---|---:|---:|---:|---:|
| Shove | 9.3 | 7.7 | 1.2 | 43 ticks · 0.72 s |
| Patrol | 9.8 | 8.0 | 1.7 | 42 ticks · 0.70 s |
| Diving flier | 14.4 | 14.4 | 4.2 | 68 ticks · 1.13 s |
| Direct fire | 14.6 | 11.6 | 5.7 | 39 ticks · 0.65 s |
| Laser | 15.8 | 12.8 | 7.2 | 37 ticks · 0.62 s |
| Targeted leap | 15.8 | 13.6 | 4.4 | 61 ticks · 1.02 s |
| Return shot | 15.8 | 12.2 | 5.0 | 48 ticks · 0.80 s |
| Guided shot | 13.7 | 9.6 | 3.8 | 39 ticks · 0.65 s |
| Board blocker | 21.8 | 12.4 | 0.8 | 58 ticks · 0.97 s |
| Shoulder check | 3.2 | −1.6 | −10.8 | 46 ticks · 0.77 s |
| Rail rider | 12.2 | 12.2 | 2.8 | 47 ticks · 0.78 s |

The direct-fire post holds aim for 14 ticks after committing. Flight time makes up the rest of the warning. At the moment a ready gun starts its 34-tick charge it needs about 10.9 m to shoot at a runner and 18.83 m at 23 m/s, including the 5.8 m cancellation radius. The 56-tick laser needs about 14.2 m and 27.27 m respectively. Those are straight-line estimates, before extra tracking time, pitch and occlusion. A player who gets inside the weapon can earn a clean pass. The longer reach in the side-view cover exercise is explicit.

## Contact, visibility and course checks

### Follow-up controller trials

The [Crash 4 hands-on](https://blog.playstation.com/?p=334717) describes a landing shadow for mid-jump correction. Here the X follows the pad directly beneath the feet. The extra edge allowance stays available without painting empty space as a target. [Reynolds on steering](https://www.red3d.com/cwr/steer/gdc99/) describes predicting an intercept from relative motion. We lead a moving approach before commitment and keep the line fixed once the tell locks. [Dawe on coordinated attacks](https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter28_Beyond_the_Kung-Fu_Circle_A_Flexible_System_for_Managing_NPC_Attacks.pdf) separates room to manoeuvre from permission to attack. Patrols check both before spending a turn.

| Trial | Result and design implication |
|---|---|
| Posed damage boundary | Across 18 roles, 72 bearings and four heights, 229,279 sampled body contacts had no separating gap against the clipped skin’s convex outline and the movement square. The earlier sweep found 6,053 gaps over 8 cm in 225,288 samples without the jump interceptor. Samples change when attacks start or stop. This checks the outer boundary only. Use the landing and weapon checks separately. |
| Patrols | At 14 course posts, 13 straight approaches drew a hit, up from seven. The close start slipped by. Duck, spin and sidestep each worked at all 14. No two attackers locked together in 210 group trials. |
| Guard | Both Merchant Wreck guards could push from either side. Contact cost no life or bail in 296 approaches. A player can still be pushed into a hazard. Allow for 1.35 m of travel over nine ticks. |
| Fish | At 6.2 m/s, 10 of 42 timed water jumps produced stomps, up from three. Across 304 locked rushes, the tip stayed within its warning stripe. On the Wharf a straight swim can miss the rush entirely. The default flat swim made contact 43 ticks after lock. |
| Gun and beam | Both default posts used to cancel on a straight running approach. They now fire with time to sidestep or break sight. A very fast board can still cross the inner limit before release. The gun checks the swept radius of the orb against cover. |
| Flight | A diving flier met a 23 m/s approach from 32 m after 66 locked ticks. Starting at 19 m can beat the dive. The high interceptor keeps a 19-tick harmless draw and leaves the ground lane open. |
| Board blocker | 23 of 24 seeded approaches at eight posts met the bar, up from 16. The short downhill entry at The Ancient Gates left too little time to warn. Spin and ollie each worked at all eight posts at 23 m/s. |
| Shoulder check | On 138 matched supported entries the number of contacts rose from 32 to 44, including nine oblique approaches. All ten posts were reachable in the expanded test. Commit to a crossing point so braking remains a real answer. |
| Rail rider | On eight authored rails, all 56 forward approaches met the buffer. A last-tick spin and an ollie each worked in 12 seeded fast trials. Check reverse sight lines separately. |

The course sweep matched 275 opponents to 200 distinct starts, including 49 mounted starts. It checked grounding, 36 ticks at rest, respawn and restart. It does not play through the whole distance from every checkpoint. Reproduce with `node --expose-gc tools/enemies/check-practice-starts.mjs` and `node tools/enemies/measure-contact.mjs`.

### Earlier placement checks

- **Body, weapon and top.** The walker, slide-only walker, switching armour and counter fighter now use rounded body contacts. The shield checks the guard’s body and its two live plates separately. In a sweep of 37 poses and 72 bearings, contact with over 8 cm of separation fell from 168 to zero for the walker, 166 to zero for the guard and 140 to zero for open switching armour. These tests compare the 1 m movement square to a horizontal projection of the posed enemy skin. They do not guarantee that every moving finger or skate touches.
- **Spin counter.** Its back sits 15 cm closer to the hip. The shoulders taper 10 cm over the upper 40 cm. On a rising jump 16 cm below the crown the largest measured separation fell from 12.85 to 3.10 cm. Across 192 running jumps, deaths with more than 8 cm of clearance fell from 11 to zero. All 64 close jumps still hit and all 32 approaches from 4.65 m still stomped. The glove’s centre reaches 1.68 m and its rim 1.96 m.
- **Mobile spring.** Sixteen running tap starts from 3.60 through 5.85 m bounced in the flat fixture. The fast edge case uses a 23 m/s board, a 2.4 m/s moving pad and a falling sole already 15 cm below the new lid at the start of the decisive tick. The toe closes the last 5 mm of clearance in time. A larger miss still bails. The spring and a neighbouring spiker were tested in both actor orders.
- **Visibility.** At a forward run a 1.10 m upright projected to about 40 pixels at 16 m in a 720-pixel high picture. On the Wharf it occupied 29 pixels, and about 16 on a 390 × 844 touch view. On the ordinary side camera the touch view can show only 2.15 m of ground ahead. In the rear-shot test the gun itself was off camera. Short directional marks near the player remained visible for all 71 warning frames. A separate 252-case sweep checked that walls, crates and platforms remove and restore forecasts as cover changes. These marks are world effects with no collision and do not change the camera.
- **Groups.** An actor stuck at a fixed post or above the player can no longer hold a teammate’s turn. Five pairings were tested in both placement orders, in addition to rotating group attacks. Fifteen selected checkpoint restarts in seven courses stayed safe for six seconds with no input. The five near Jungle Ruins patrols could trigger notice without a committed hit.
- **Starting from rest.** An interceptor accounts for one step of acceleration while reading a runner. Across 12 restart phases the shortest lock-to-hit interval increased from 23 to 29 ticks. The previously tightest phase now gives 35 ticks. The minimum time available to start a right dodge increased from 8 to 16 ticks and a left dodge from 14 to 19. All 252 sustained-speed comparison cases kept their outcomes and timing.
- **Slopes.** Seventeen placements on the current Banana Bay, Treehouse Trail and Jungle Ruins layouts gained local floor following. The earlier layouts were checked separately. On the older Jungle Ruins terrain, a sample of five actors over 600 ticks each showed a reduction in mean planted sole error from 8.40 to 0.61 cm. Moving the final spring’s turn points 40 cm inward on both sides kept its centre and speed. The maximum sole error on that turn fell from 10.3 to 3.0 cm. All 600 frames kept at least two supporting feet. The right lane, spin and stomp each passed at ten different arrival times. Bank correction uses the support face already sampled by the controller, limited to a 1 in 5 cross-slope to keep the knees within reach.
- **Skating.** Only one of ten shoulder-check placements initially connected in the tested straight approaches. After the facing and local speed changes, all ten connected on at least one tested controller entry. The diagonal through Hogsworth Market can still escape. At The Ancient Gates a mounted hit slows a 12 m/s approach to 4.32 m/s. The same line can be spun or jumped. Spinning on the adjacent rail preserved the grind at 23.1 m/s.
- **Other routes.** The checks included Pier Pressure’s wall, shaft and cover, Treehouse Trail and Sky Bridge approaches and a continuous Wharf run with zero takedowns. This is targeted route and contact testing. The campaign census covers every active course, while the controller trials concentrate on changed placements and high-risk restarts.

## Repeat the checks

Run `node tools/enemies/measure-courses.mjs` to print current source counts and placement medians. It uses the same migrated campaign data as the picker. Local editor saves and the old public snapshot are excluded.

For the mechanics, see [sight lines and animation](../tools/enemies/check-sightlines.mjs), [mixed contacts](../tools/enemies/check-mixed-contacts.mjs), [group attacks](../tools/enemies/check-striker.mjs), [lane interception](../tools/enemies/check-intercept.mjs), [authored encounters](../tools/enemies/check-course-encounters.mjs) and [editor settings](../tools/enemies/check-authoring.mjs). The [browser check](../tools/test-enemy-scale-browser.mjs) uses the public lab controls. The [editor check](../tools/test-enemy-editor-browser.mjs) edits a user course and compares its guide with its saved settings through undo, redo and reload. The [rig guide](../tools/enemies/README.md) explains the bind-pose and motion checks.

For design and implementation see [movement tuning](SKATE_PARK_TUNING.md), [level design](GAMEPLAY_DESIGN_BIBLE.md), [the roster](../src/enemies/catalog.ts), [combat](../src/enemies/combat.ts), [weapon ranges](../src/enemies/ranges.ts) and [the pose measurement](../src/enemies/reviewScale.ts).
