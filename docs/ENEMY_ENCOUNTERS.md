# Enemy encounters

**Pick the decision first.** At the same point on a straight walkway, a walker asks *when do I cross?* A spiked walker asks *can I reach its side?* A guard asks *can I make it face the wrong way?* A shove asks *where will I land?* A change of art or patrol speed alone leaves the answer unchanged.

[Play the wharf](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab) or select **Enemy Lab** from **MENU**. The bottom card follows the current threat and shows which moves work right now. It stays on screen with the debug controls hidden. Press **M** and open **MENU** to jump to an encounter or retry it. You can also bookmark a start such as [the mobile spring](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab&foe=turtle), [the targeted leap](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab&foe=pounce) or [the return shot](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab&foe=disc). **K** and **L** move between checkpoints. The default inputs are **Space** to jump, **F** to spin, **Q** to crouch or slide at speed, **Q** in midair to slam and **E** to grind. All 39 types are present. The moving grind rail is a separate board encounter. There is a continuous way through without defeating any of them.

[Inspect a single type](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=hunter) to move a test player, add cover, watch the moment an attack locks, step a frame and [export the skeleton](../tools/enemies/README.md). The bodies mark contacts and facing. Final skins can change independently of decisions, movement and attack windows.

## What the player reads

The following defaults use metres and seconds. The code key in each row is for level authors. A counter describes the ordinary player without invulnerability. **Open** means the core accepts a spin, a descending stomp, a running slide or a slam. An outstretched fist, projectile or blade is a separate threat. Hitting empty air beside one does not hit the core.

### What counts as a landing

A descending player needs 8 cm of foot overlap on each axis. The mobile spring accepts 2 cm, both as it moves and after it becomes a reusable pad. The game checks both paths together, from 5 cm above the top to 17 cm below. A fast descent can cross the entire band in one tick. The rebound starts just above the surface, with the air jump refreshed. A side hit below the band, an upward pass, spikes and a closed attack window cannot earn this bounce.

Against enemies, the area that can take damage sits 10 cm inside each side of the player and 6 cm inside the top and bottom. Spins and slides still use their full reach and can hit 12 cm beyond an enemy's sides. Only body contact counts against the moving grind rail. Crates, terrain and the jump arc use their existing rules.

### Movement and attack choice

| Type | Motion and commitment | Counter and consequence | First use |
|---|---|---|---|
| Walker · `grunt` | Patrols between fixed endpoints, looks towards an approaching player and keeps its beat. | Open. Stomping gives height and refreshes the air jump. Spinning can send it into a second target. | A clear runway, followed by an optional line of boxes. |
| Walker, spin only · `spiker` | A low, steady patrol with raised spikes. It never ducks to become safe on top. | Spin from the side. A falling spin onto the crown, a slide and a bare landing are dangerous. | Put the approach on the same floor. Give a jumping player room to land beyond it. |
| Walker, stomp only · `stompOnly` | Armour covers the sides. A glancing spin stops the patrol and makes body contact safe for 0.85 s. | Land on the top pad to defeat it. The spin buys position. A slam cannot substitute for the stomp. | Place a visible reward above the bounce. Check that a second approach is possible. |
| Walker, slide only · `slider` | High armour crosses the lane above exposed legs. | A running slide through the feet wins. A spin leaves the armour intact. Jump over the whole body to bypass it. | A flat run-in and an unobstructed slide exit. |
| Mobile spring · `turtle` | Slow patrol. The first successful hit changes the encounter into a stationary spring. | Bounce repeatedly, hold jump for more lift, or spend the spring with a fresh spin or slam. The converting hit cannot also spend it. | Put a high optional pickup within reach and a clear route past it. |
| Aerial crossing · `airlane` | Traverses at constant altitude, normally 3.05 m above its placement surface. | Stay on the ground, jump-spin into its side, or descend onto the top to extend a jump. | Cross a playable lane with visible space below. Test the return pass too. |
| Switching armour · `shutters` | Holds a top pad open for 1.30 s, then exposes the legs for the same time. Both counters work during each 0.30 s transfer. | Jump for the pad, slide for the feet. The plates deflect spins. | A flat stretch with a clear view of the plates during the approach. |
| Slam armour · `press` | Walks with a sprung load plate. A landing compresses the mechanism for 0.50 s. | An ordinary stomp gives height and leaves the plate intact. Slam directly or use the ground shock to break it. | Give the player headroom and a safe spot to rehearse the slam. |
| Two-stage heavy · `heavy` | Tracks for 0.20 s of a 0.80 s lift. The weights hit the two marked spots together. A stomp breaks the top plate in 0.50 s. The core opens and the heavy rests for 1.65 s. | Use a fresh spin on the low core. It stays exposed, but on the next attack the second hand lands 0.30 s after the first. Slams, chain hits and a held spin cannot skip the break. | Leave room for a running stomp and a return to the same spot. Show both circles and keep a path around them. |
| Loop patrol · `orbit` | Follows a 2.5 m radius at 3.6 m/s. Crosses the centre line twice per 4.36 s lap. Plants and turns at a wall, live crate or unsupported edge. | Open. Cut across the inside after the first pass. The level pad sits slightly inside the turn. A late jumper can lead the next crossing. | Keep the centre free. Test both the near and far side of the circuit at running speed. |
| Vaulting patrol · `bounder` | Gathers for 0.45 s on each end, then jumps between fixed points. The high arc clears a standing runner. | Walk beneath the apex, attack the planted body or use the moving top. It never redirects towards the player. | Put the landing mark in view, away from the next forced landing. |
| Fleeing target · `runner` | Looks back for 0.50 s and flees along a supported path at 6.4 m/s. Pauses to catch its breath for 1.25 s. | Harmless on contact. A direct catch scores double. It turns or stops when it runs out of space. | An optional chase beside an equally safe through route. |

### Position, pursuit and melee

| Type | Trigger and commitment | Counter and consequence | First use |
|---|---|---|---|
| Directional guard · `guard` | Tracks a visible approach. Of a 0.80 s brace, only the first 0.18 s can turn. Both hands thrust along that bearing. | The front rejects spin, slide and slam. Stomp, move behind the front arc after lock, or punish the 1.22 s recovery. | A post with room on each flank. A head-on test should show the shield deflecting before the thrust. |
| Shove · `shover` | Uses a 0.80 s brace with 0.18 s of turning. Two short hand contacts share one push. | Interrupt, sidestep, or let it displace you. The push consumes no life or protection and grants no damage immunity. The landing still obeys normal floor and hazard rules. | Start with safe ground behind the player. Later use it to displace the player from a preferred lane. |
| Reach patrol · `striker` | Stops its patrol to throw a high punch. Tracks for 0.16 s of a 0.48 s windup. Its torso does no contact damage. | Duck, back away from the fist or interrupt the open body. It takes 0.84 s to recover. | Put it alongside a straight run. Test crouching at the fist before adding an overhead obstacle. |
| Pursue and strike · `hunter` | Notices a nearby player up to 9 m away, or up to 11 m on a fast approach. Turns for 0.30 s and gives chase for up to 4.2 s, checking support ahead. It remembers a lost sighting for 0.65 s. It commits to a low swing at least 38 ticks before lunging. | Break sight, leave the home area, interrupt or jump the club’s path. After a miss it recovers for 0.92 s, then returns. | Give it a wide floor and one object to break sight. Verify that it stops at the edge and does not follow around a blind corner indefinitely. |
| Rear pursuit · `pursuer` | A forward crossing within 3.5 m of the centre trips a 0.90 s warning. The pursuer accelerates to 12 m/s along a fixed 22 m strip. It brakes for cover and missing floor. | Keep running or step aside. Only the leading edge hurts. Stomp the roof, or turn back once it brakes to hit the open body. Reversing over the start cannot trigger it. | Aim into the course, leaving a visible lane beside the arrows. Put the next forced stop beyond the end of the chase. |
| Crate carrier · `carrier` | The carried box is a real crate. It covers the forward arc as the carrier turns and falls free when the carrier is beaten. | Hit the exposed back or land on top. Break a wood shield and follow up after recoil. Ride a spring crate. A lit TNT crate makes the carrier pursue while the fuse burns. | Begin with wood. Reuse the route with different cargo only when the box properties have already been taught. |
| Armoured rush · `ram` | Tracks for 0.25 s, commits for 0.55 s, then rushes up to 7 m at 10 m/s. | Attack before launch or sidestep. The rush is protected. A miss gives 0.65 s of recovery and an impact gives 1.25 s. | Put cover just off the direct path and leave room to step clear. |
| Lane interceptor · `intercept` | Mirrors the player with a delay, sets its feet for 0.30 s, cuts across for 0.40 s and holds for 0.65 s. | Show one lane and take the other. The cut and block have contact. Sliding and stomping work through the stance. | A broad lane where changing direction remains possible. |
| Targeted leap · `pounce` | Predicts a landing during the first 0.25 s of a 0.60 s gather. The ring stops moving before takeoff. | Attack during the crouch or move away from the ring. Only the flight is dangerous. Catch the landing or harmless walk home. | Contrast with a fixed vault, using an open stretch with two ways out. |
| Diving flier · `swoop` | Marks a strip for 0.50 s, descends over 0.45 s and makes a low pass before banking away. | Step off the strip, jump-spin or stomp. Only the low pass hurts. | Leave an escape to either side with a clear view of the strip. |
| Spin counter · `duelist` | A spin into the guard draws a fixed reply after a 0.80 s brace. The glove is live from tick 52 through tick 60. | Evade the reply and use a fresh spin, slide through the legs or land on top. | Leave room to turn a blocked spin into a sidestep. |

A runner moving at 9 m/s covers 7.2 m during the default shove windup. A post that waits for the player to enter arm’s reach would always swing late. The melee trigger projects the approach briefly, caps the lead and still requires sight. A parallel pass outside the lane should not trigger the same response. Once the turn locks, a reversal or sidestep **must** make the attack miss. The hands can connect from 0.055 through 0.26 s into the strike. Each hand is checked against cover.

### Space and timing

| Type | Trigger and commitment | Counter and consequence | First use |
|---|---|---|---|
| Ground ambush · `burrower` | A fixed spot trembles for 0.65 s. The body rises over 0.36 s and remains exposed for 1.15 s. | Wait outside the mark, then slide through the exposed base. The buried body has no target. The emerging crown becomes dangerous before the slide opening. | A visible patch ahead of a long, flat approach. |
| Vertical trap · `dropper` | Approaching its footprint triggers a 0.70 s warning, a 0.30 m lift from rest at 3.45 m and a 0.30 s fall. The footprint stays put. | Reverse or move sideways. The falling block hurts. Its grounded core opens for 1.20 s before it retracts. | Give the player a clear view of the floor mark even with the block above the camera. |
| Timed denial · `spinner` | Four spokes rotate for 2.20 s, then fold for 1.35 s. A broken rim warns of reopening for 0.36 s. | Wait for retraction and hit the hub. Each blade sweeps its own arc at 0.34 m above the floor. Jump the 1.70 m reach or use the gap. | Let the player watch one complete cycle from a safe spot. |
| Alternating sweep · `sweeper` | Crosses low, folds and rises 1.06 m, crosses high, then folds and lowers. The default period is 5.2 s. | Jump the low pass. Crouch under the raised pass. The hub opens during transfer. | Place the transfer in view. Leave space for the player to stop between passes. |
| Ground wave · `pulse` | Detects a player within 6.5 m or closing to that range within 0.8 s. Compresses for 0.80 s and sends a low ring from 0.94 m to 4.54 m over 0.75 s. | Hit during the compression or jump the front and land in the cleared centre. The core reopens after the wave. Walls, crates and breaks in the floor interrupt the ring. | A flat area where the radius, safe centre and takeoff point are easy to see. |
| High tripwire · `cable` | A line 1.30 m above the floor telegraphs for 0.90 s, stays live for 1.35 s and rests for 1.35 s. Cover shortens it immediately. | Slide, crawl, jump or strike the harmless post. Once shortened, it stays short until the next warning. | Place it beside a high route, with the alternate upright approach in view. |
| Closing gate · `clamps` | Two jaws 2.6 m ahead of the post give 0.55 s of warning and close over 0.45 s. Each jaw stops at cover. | Run through the gap, jump both jaws or take the outside line and break the controller. | Mark a flank outside the full travel of the jaws. |
| Proximity fuse · `fuse` | Within 3.75 m the patrol stops. Its indicator contracts over 0.90 s. The 3 m blast hits once, then fades harmlessly. | Spin it away, jump over the blast, leave the circle or take cover. Self-detonation earns no points. | Keep an exit open throughout the countdown. |

### Line of fire

| Type | Trigger and commitment | Counter and consequence | First use |
|---|---|---|---|
| Direct fire · `sentry` | Tracks out to 32 m with a clear line from its muzzle. Rushing inside 5.8 m interrupts the shot. Tracks for the first 20 ticks of a 34-tick charge. Shoots once at 10.5 m/s. | Move across the line after lock, take cover, or reach the core during the 0.70 s cooldown. Destroying the source clears its shots. | A long view with a crate off the direct line. Break that crate and test the changed sightline. |
| Burst fire · `burst` | Commits to the same line for three shots, spaced 15 ticks (0.25 s) apart. Each live shot empties a chamber. Cover cancels a shot without delaying later ones. | Stay off the line through the third shot, then use the longer 74-tick cooldown. | Make the safe side wide enough to wait. Crossing back immediately after shot one is the deliberate mistake. |
| Indirect fire · `mortar` | Within 3–22 m it leads the player by 0.35 s and marks supported ground. The mark freezes 21 ticks into a 50-tick charge. The lob takes 0.84–1.36 s. | Leave the mark, change direction after lock or close inside the minimum range before release. The blast reaches 1.55 m over five ticks and clears at tick 14. Low cover may protect against a direct shot while leaving the floor exposed. | Show the first mark on an open floor. Keep at least one way out visible. |
| Return shot · `disc` | Tracks for 0.40 s, holds the line for 0.30 s and sends a solid disc along it at 7 m/s. | Spin the disc back at 14 m/s to take out the post, or get close enough to hit the post directly. Cover can stop either leg. | Give the return path a clear side beside the cover. |
| Guided shot · `seeker` | Fires a hollow ring with limited steering. It commits to a straight run for the last 4 m or more on a fast approach. | Dodge late or spin the ring away. Strike the exposed launcher. Breaking a ring earns no points. | Leave a lateral escape and a short route to the open post. |
| Drone launcher · `nest` | Deploys a single pursuing drone. The drone circles for 0.65 s, locks for 0.37 s and dives in 0.40 s. The post can launch again after a recovery. | Clear the drone with a spin or dodge the dive. Break the grounded source to stop future launches. | Give the player a readable approach to the source. |

### Water and board movement

| Type | Trigger and commitment | Counter and consequence | First use |
|---|---|---|---|
| Timed breach · `leaper` | A spout gives 28/60 s warning. A one-second arc crosses the path and alternates direction. The body pitches through the arc. The landing surface follows the dorsal pad. Wide crossings clear the edge of the deck before accelerating. | Spin in flight or use the back as the arc turns over. A stomp and a spin suppress later passes for different lengths of time. Only the first successful encounter pays. | Keep both launch points visible above the water, off the dry route. |
| Surface intercept · `skimmer` | Swims a figure eight. The first 0.20 s of its 0.75 s rise lead a visible target. It rushes down the fixed line for 0.60 s, recovers for 0.80 s and returns to the departure point. | Swim aside, jump clear or jump-spin to defeat it. Shoulder contact matters at the surface. Recovery and return are harmless. Banks clip the rush. | A pool with an exit on either side of the attack line. Test a head-on swim, an evasive jump and a jump-spin. |
| Moving grind rail · `grindosaurus` | A separate board component with an oriented body below a moving rail. The body turns beneath the rail at each end. | Grind the required fraction of the rail in either direction. A body collision below the rail is dangerous. | Check takeoff and exit at both extremes of the patrol and during a turn. |

## How to combine them

1. **Teach the landing, then change the approach.** Start with a walker on open ground. Follow with a stomp-only pad under a pickup. Put a spin-only walker beyond the landing area so the next choice changes from height to approach angle. Test a held spin on the descent.
2. **Separate timing from damage.** Teach the shove on a wide floor first. Let it push the player out of a line of rewards later. Add a guard only if the player can sidestep a shove without being forced into an active thrust.
3. **Give cover a cost.** Block one direct shot with a destructible crate. Put a second target on a line that rewards breaking that crate with a spin. On a later pass, place a mortar where its mark makes staying behind cover a temporary choice.
4. **Give pursuit a boundary.** Put a pursuer beyond a bend, show its notice, then give the player a way to break sight. Compare sprinting, doubling back and approaching slowly. Reject a placement if the pursuer can strike from behind a wall or walk off its floor.
5. **Preserve a low route.** A fixed-height aerial crossing and a high sweep both invite staying low. A low sweep reverses that decision. Offset their timing so the first jump has a safe landing. Check both approach directions and repeat after a checkpoint restart.

## Practice route

| Distance along the wharf | What to try |
|---|---|
| 0 m | Spin a walker, approach spikes from the side and convert a moving spring. Hold jump on a repeat bounce for the high fruit, or spin the pad into the wooden box. |
| 61 m | Use the stomp pad, circle the guard and slide into a fully extended ambush. |
| 125 m | Take a harmless push, duck a punch, break pursuit behind the crates and slide under armour. |
| 222 m | Run under a crossing, bait a drop and jump through a wave. |
| 306 m | Enter a folded rotor and compare the two heights of the moving sweep. |
| 353 m | Spin a walker down the line of boxes, use cover and leave the mortar mark. |
| 426 m | Break the carried shield and time a crossing between breaches. |
| 472 m | Grind the moving rail and pass the raised crossing. |
| 543 m | Swim across the rush or turn a water jump into an attack. |
| 590 m | Wait out a burst and pick a side past the guard and reach patrol. |
| 647 m | Read the armour change, try a regular bounce before a slam, then provoke a counter. |
| 718 m | Draw a rush into crates, feint past an interceptor and catch the retreating target. |
| 805 m | Compare a repeating vault, a targeted leap and a low diving pass. |
| 890 m | Return a solid disc, then dodge or break a guided ring and attack the opening. |
| 956 m | Duck a wire, wait for a gap or take the outside lane around the closing jaws. |
| 1014 m | Clear a drone, stop its launcher and escape the fuse. Choose a lane between two patrols. |
| 1093 m | [Cross the loop](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab&foe=orbit) and [outrun a rear pursuit](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab&foe=pursuer) along the fruit line. |
| 1160 m | [Break the heavy’s armour](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab&foe=heavy) and spin the core. Rejoin the centre for the gate at 1187 m. |

## What informed the roster

The project’s [developer evidence](crate-bible/DEVELOPER_EVIDENCE.md#4-enemies), [placement notes](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-xiii) and [stage observations](crate-bible/data) cover the original corridor games and later sequels. The [archetype sample](crate-bible/GEOMETRY_STATS.md#archetype) counts 416 observations across 36 Crash 2–4 stages, including groups and environmental threats. Fixed posts (88), one-axis patrols (83), armour (66), aerial threats (61), ambushes (34) and projectiles (34) are common. Counters overlap. Spin appears 248 times, avoidance 147, stomp 103 and slide 79. These counts explain why several simple walkers can earn separate places. The times and distances above are local tuning choices.

| Reference | Design lesson used here |
|---|---|
| Crash 1 · [early level design](https://all-things-andy-gavin.com/2011/02/05/making-crash-bandicoot-part-4/) | A predictable crossing can demand an immediate choice. A stationary striker rewards deliberately drawing a miss. |
| Crash 2 · [Turtle Woods](crate-bible/data/c2-01-turtle-woods.json), [Snow Biz](crate-bible/data/c2-06-snow-biz.json), [Diggin’ It](crate-bible/data/c2-17-diggin-it.json) | Use enemies as springboards or projectiles. A low counter, pursuit and fire over cover ask for different approaches even on the same strip of ground. |
| Crash 2 · [Crash Dash](crate-bible/data/c2-05-crash-dash.json) | A threat from behind changes the cost of stopping. Give each release a clear end. The wharf shows the danger strip ahead of the runner and allows a lateral escape. |
| Crash 3 · [Tomb Wader](crate-bible/data/c3-20-tomb-wader.json), [Future Frenzy](crate-bible/data/c3-19-future-frenzy.json), [Makin’ Waves](crate-bible/data/c3-05-makin-waves.json) | Distinguish a defended direction from a timed opening. Give a crossing hazard a repeatable route when the player is committed to a vehicle. |
| Crash 4 · [Rude Awakening](crate-bible/data/c4-1-1-rude-awakening.json), [Crash Compactor](crate-bible/data/c4-2-2-crash-compactor.json), [Snow Way Out](crate-bible/data/c4-6-1-snow-way-out.json) | Top and side protection change the useful attack. A marked drop and crossing fire alter where it is safe to stand. |
| Crash 4 · [Draggin’ On](crate-bible/data/c4-4-2-draggin-on.json), [Jetboard Jetty](crate-bible/data/c4-3-3-jetboard-jetty.json), [Paul Yan on hazard interactions](https://press-start.com.au/features/2020/06/23/crash-4-interview-retro-mode-doctor-neo-cortex-quantum-masks/) | Moving fronts need an escape through the space they have cleared. An encounter can also provide transportation or height. |
| Crash 2 · [Road to Ruin](crate-bible/data/c2-14-road-to-ruin.json), [Piston It Away](crate-bible/data/c2-21-piston-it-away.json) | A shot can be a tool. A change in the height of a defence can change the right attack in the same lane. |
| Crash 3 · [Gee Wiz](crate-bible/data/c3-06-gee-wiz.json), [Tomb Wader](crate-bible/data/c3-20-tomb-wader.json) | Steering fire and a pursuer cutting off an approach each reward changing course at a different beat. |
| Crash 4 · [Off-Balance](crate-bible/data/c4-4-3-off-balance.json), [Bears Repeating](crate-bible/data/c4-6-3-bears-repeating.json) | Let the player travel under a high arc. A pair of jaws needs two separate contacts so the space between them stays usable. |

Other useful conventions include the chain reactions of Super Mario shell play, the repeatable patrol timing of Donkey Kong Country and the exposed mechanical weak points that remain readable at speed in Sonic. Here the equivalent tests are whether a player can line up a second hit, predict the next crossing and recognise the open side with the sound off.

## Authoring and verification

Choose a `foe` from the [catalogue](../src/enemies/catalog.ts). For example, `{t:'enemy', foe:'shover', p:[0,0,-20], windup:1.0, recovery:1.3}` makes a slow, interruptible push. The timing fields apply to the guard, shove, reach patrol, pursuit, vault, diving flier, runner, lane interceptor, targeted leap, drone, high tripwire, vertical trap, spin counter, rear pursuit and two-stage heavy. Some roles enforce a minimum warning to preserve a dodge. The editor accepts 0.25–5 s for windup and 0.25–8 s for recovery. Enter zero to restore the default. A lane uses `range` on either side of `p`. A yaw of 90° runs along Z. For the hunter it is a leash. For the loop patrol it is the radius, and for rear pursuit it is the one-way chase distance. `wake` defers movement, `phase` advances a cycle, `cycle` overrides the period on timed types and `aloft` preserves an authored height. Use `carry` for a carrier’s crate and `amp` for breach height.

Search **FOES** by display name or code key. Set **Follow slopes** on a supported lane to follow the deck. The offset at `phase` uses the same support checks as live movement. With `wake` set, the patrol waits at that offset until triggered. For a disc, guided ring, lane interceptor or closing gate, **Faces** sets the approach side. In 90° steps starting at 0°, the directions are +Z, +X, −Z and −X. Those are also the starting points around a loop. Rear pursuit runs down −Z, −X, +Z and +X respectively. The wire extends along the lane, so its four bearings are +X, +Z, −X and −Z. Rotating a selection rotates the live attack with it.

The [combat implementation](../src/enemies/combat.ts) separates a generous attack target, a smaller dangerous core and active weapons. Stomps compare both previous and current top surfaces while the player descends. The same spin cannot break a guard and then score when it turns. A spun body can strike one vulnerable enemy in its first 8.4 m and continue through wood. Solid cover stops the flight. Invisible guides that keep the player on a side-view line still allow a throw into the adjacent row of targets. A spin can parry a disc or seeker during a ledge hang, ladder strike or rope swing. Direct fire stays dangerous. Defeat clears target, contact, hands, signals and owned projectiles. The spring and timed breach have explicit gameplay states after a hit. Ordinary defeat has no bespoke death sequence.

Run `npm run check:enemies` for fixed-step decisions, rig contacts, player counters, persistence and cargo. Run `npm run check:enemy-roles` for all the individual checks or select roles by key, for example `npm run check:enemy-roles -- hunter turtle`. Run `npm run check:enemy-interactions` for collisions, grips, wall cover, facing and editor controls. Run `node tools/test-enemy-wharf.mjs` for the continuous route, spring rewards, firing lines, water outcomes, six rail start phases, the loop crossing, rear pursuit and the two-stage heavy. The [rig guide](../tools/enemies/README.md) covers browser inspection and bind export.
