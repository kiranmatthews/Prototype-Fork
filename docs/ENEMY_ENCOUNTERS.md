# Enemy encounters

**Pick the decision first.** At the same point on a straight walkway, a walker asks *when do I cross?* A spiked walker asks *can I reach its side?* A guard asks *can I make it face the wrong way?* A shove asks *where will I land?* A change of art or patrol speed alone leaves the answer unchanged.

[Play the wharf](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab) or select **Enemy Lab** from **MENU**. Press **M** for debug controls and the live counter card. **K** and **L** move between checkpoints. The default inputs are **Space** to jump, **F** to spin, **Q** to crouch or slide at speed and **E** to grind. All 21 types are present. The moving grind rail is a separate board encounter. There is a continuous way through without defeating any of them.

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
| Aerial crossing · `airlane` | Traverses at constant altitude, normally 1.55 m above its placement surface. | Stay on the ground, jump-spin into its side, or descend onto the top to extend a jump. | Cross a playable lane with visible space below. Test the return pass too. |

### Position, pursuit and melee

| Type | Trigger and commitment | Counter and consequence | First use |
|---|---|---|---|
| Directional guard · `guard` | Tracks a visible approach. Of a 0.68 s brace, only the first 0.32 s can turn. Both hands thrust along that bearing. | The front rejects spin, slide and slam. Stomp, move behind the front arc after lock, or punish the 1.22 s recovery. | A post with room on each flank. A head-on test should show the shield deflecting before the thrust. |
| Shove · `shover` | Uses a 0.60 s brace with 0.28 s of turning. Two short hand contacts share one push. | Interrupt, sidestep, or let it displace you. The push consumes no life or protection and grants no damage immunity. The landing still obeys normal floor and hazard rules. | Start with safe ground behind the player. Later use it to displace the player from a preferred lane. |
| Reach patrol · `striker` | Stops its patrol to throw a high punch. Tracks for 0.16 s of a 0.48 s windup. Its torso does no contact damage. | Duck, back away from the fist or interrupt the open body. It takes 0.84 s to recover. | Put it alongside a straight run. Test crouching at the fist before adding an overhead obstacle. |
| Pursue and strike · `hunter` | Notices within 9 m, turns for 0.36 s, accelerates towards the observed path and checks support ahead. It remembers a lost sighting for 0.65 s. The 0.52 s gather commits the lunge. | Break sight, leave the home area, interrupt or sidestep the committed fist. After a miss it recovers for 0.92 s, then returns. The chase itself expires after 4.2 s. | Give it a wide floor and one object to break sight. Verify that it stops at the edge and does not follow around a blind corner indefinitely. |
| Crate carrier · `carrier` | The carried box is a real crate. It covers the forward arc as the carrier turns and falls free when the carrier is beaten. | Hit the exposed back or land on top. Break a wood shield and follow up after recoil. Ride a spring crate. A lit TNT crate makes the carrier pursue while the fuse burns. | Begin with wood. Reuse the route with different cargo only when the box properties have already been taught. |

A runner moving at 9 m/s covers 5.4 m during the default shove windup. A post that waits for the player to enter arm’s reach would always swing late. The melee trigger projects the approach briefly, caps the lead and still requires sight. A parallel pass outside the lane should not trigger the same response. Once the turn locks, a reversal or sidestep **must** make the attack miss. The hands can connect from 0.055 through 0.26 s into the strike. Each hand is checked against cover.

### Space and timing

| Type | Trigger and commitment | Counter and consequence | First use |
|---|---|---|---|
| Ground ambush · `burrower` | A fixed spot trembles for 0.65 s. The body rises over 0.36 s and remains exposed for 1.15 s. | Wait outside the mark, then slide through the exposed base. The buried body has no target. The emerging crown becomes dangerous before the slide opening. | A visible patch ahead of a long, flat approach. |
| Vertical trap · `dropper` | Approaching its footprint triggers a 0.50 s warning and a 0.32 s fall from 3.45 m. The footprint stays put. | Reverse or move sideways. The falling block hurts. Its grounded core opens for 1.18 s before it retracts. | Give the player a clear view of the floor mark even with the block above the camera. |
| Timed denial · `spinner` | A post holds a radial hazard out for 2.20 s and folds for 1.35 s. The last 0.36 s of the folded interval warns of reopening. | Wait for retraction and hit the hub. A player outside the circular reach is safe even inside a corner of its enclosing box. | Let the player watch one complete cycle from a safe spot. |
| Alternating sweep · `sweeper` | Crosses low, folds and rises 1.06 m, crosses high, then folds and lowers. The default period is 5.2 s. | Jump the low pass. Crouch under the raised pass. The hub opens during transfer. | Place the transfer in view. Leave space for the player to stop between passes. |
| Ground wave · `pulse` | Senses within 6.5 m, compresses for 0.78 s and releases a low ring travelling at 6 m/s for 0.84 s. | Jump the front and land in the cleared centre. A lingering disc would punish a correct jump. The core reopens after the wave. | A flat area where the radius, safe centre and takeoff point are easy to see. |

### Line of fire

| Type | Trigger and commitment | Counter and consequence | First use |
|---|---|---|---|
| Direct fire · `sentry` | Requires a clear path from the muzzle within 32 m. Tracks for the first 0.32 s of a 0.55 s charge. Shoots once at 10.5 m/s. | Move across the line after lock, take cover, or reach the core during the 0.70 s cooldown. Destroying the source clears its shots. | A long view with a crate off the direct line. Break that crate and test the changed sightline. |
| Burst fire · `burst` | Commits to the same line for three shots, spaced 0.24 s apart. The barrel recoils on each shot. Cover is checked again. | Stay off the line through the third shot, then use the longer 1.22 s cooldown. | Make the safe side wide enough to wait. Crossing back immediately after shot one is the deliberate mistake. |
| Indirect fire · `mortar` | Within 3–22 m it leads the player by 0.35 s and marks supported ground. The mark freezes 0.35 s into a 0.82 s charge. The lob takes 0.84–1.36 s. | Leave the mark, change direction after lock or close inside the minimum range before it starts. The blast radius is 1.55 m and lasts 0.22 s. Low cover may protect against a direct shot while leaving the floor exposed. | Show the first mark on an open floor. Keep at least one way out visible. |

### Water and board movement

| Type | Trigger and commitment | Counter and consequence | First use |
|---|---|---|---|
| Timed breach · `leaper` | A spout gives 28/60 s warning. A one-second arc crosses the path and alternates direction. The body angle and landing box follow the rise and fall. | Spin in flight or use the back as the arc turns over. A stomp and a spin suppress later passes for different lengths of time. Only the first successful encounter pays. | Keep both launch points visible above the water, off the dry route. |
| Surface intercept · `skimmer` | Swims a figure eight, leading a visible target before a 0.71 s rise. Rushes for 0.60 s along a fixed water path, recovers for 0.73 s and returns to the departure point. | Swim aside, jump clear or jump-spin to defeat it. Shoulder contact matters at the surface. Recovery and return are harmless. Banks clip the rush. | A pool with an exit on either side of the attack line. Test a head-on swim, an evasive jump and a jump-spin. |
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
| 0 m | Spin a walker, approach spikes from the side and convert a moving spring. |
| 61 m | Use the stomp pad, circle the guard and slide into a fully extended ambush. |
| 125 m | Take a harmless push, duck a punch, break pursuit behind the crates and slide under armour. |
| 222 m | Run under a crossing, bait a drop and jump through a wave. |
| 306 m | Enter a folded rotor and compare the two heights of the moving sweep. |
| 353 m | Spin a walker down the line of boxes, use cover and leave the mortar mark. |
| 426 m | Break the carried shield and time a crossing between breaches. |
| 472 m | Grind the moving rail and pass the raised crossing. |
| 543 m | Swim across the rush or turn a water jump into an attack. |
| 590 m | Wait out a burst and pick a side past the guard and reach patrol. The gate is at 645 m. |

## What informed the roster

The project’s [developer evidence](crate-bible/DEVELOPER_EVIDENCE.md#4-enemies), [placement notes](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-xiii) and [stage observations](crate-bible/data) cover the original corridor games and later sequels. The [archetype sample](crate-bible/GEOMETRY_STATS.md#archetype) counts 416 observations across 36 Crash 2–4 stages, including groups and environmental threats. Fixed posts (88), one-axis patrols (83), armour (66), aerial threats (61), ambushes (34) and projectiles (34) are common. Counters overlap. Spin appears 248 times, avoidance 147, stomp 103 and slide 79. These counts explain why several simple walkers can earn separate places. The times and distances above are local tuning choices.

| Reference | Design lesson used here |
|---|---|
| Crash 1 · [early level design](https://all-things-andy-gavin.com/2011/02/05/making-crash-bandicoot-part-4/) | A predictable crossing can demand an immediate choice. A stationary striker rewards deliberately drawing a miss. |
| Crash 2 · [Turtle Woods](crate-bible/data/c2-01-turtle-woods.json), [Snow Biz](crate-bible/data/c2-06-snow-biz.json), [Diggin’ It](crate-bible/data/c2-17-diggin-it.json) | Use enemies as springboards or projectiles. A low counter, pursuit and fire over cover ask for different approaches even on the same strip of ground. |
| Crash 3 · [Tomb Wader](crate-bible/data/c3-20-tomb-wader.json), [Future Frenzy](crate-bible/data/c3-19-future-frenzy.json), [Makin’ Waves](crate-bible/data/c3-05-makin-waves.json) | Distinguish a defended direction from a timed opening. Give a crossing hazard a repeatable route when the player is committed to a vehicle. |
| Crash 4 · [Rude Awakening](crate-bible/data/c4-1-1-rude-awakening.json), [Crash Compactor](crate-bible/data/c4-2-2-crash-compactor.json), [Snow Way Out](crate-bible/data/c4-6-1-snow-way-out.json) | Top and side protection change the useful attack. A marked drop and crossing fire alter where it is safe to stand. |
| Crash 4 · [Draggin’ On](crate-bible/data/c4-4-2-draggin-on.json), [Jetboard Jetty](crate-bible/data/c4-3-3-jetboard-jetty.json), [Paul Yan on hazard interactions](https://press-start.com.au/features/2020/06/23/crash-4-interview-retro-mode-doctor-neo-cortex-quantum-masks/) | Moving fronts need an escape through the space they have cleared. An encounter can also provide transportation or height. |

Other useful conventions include the chain reactions of Super Mario shell play, the repeatable patrol timing of Donkey Kong Country and the exposed mechanical weak points that remain readable at speed in Sonic. Here the equivalent tests are whether a player can line up a second hit, predict the next crossing and recognise the open side with the sound off.

## Authoring and verification

Choose a `foe` from the [catalogue](../src/enemies/catalog.ts). For example, `{t:'enemy', foe:'shover', p:[0,0,-20], windup:.75, recovery:1.3}` makes a slow, interruptible push. The timing fields apply to the guard, shove, reach patrol and pursuit. The editor accepts 0.25–5 s for windup and 0.25–8 s for recovery. Enter zero to restore the default. A lane uses `range` on either side of `p`. A yaw of 90° runs along Z. The pursuer uses that range as a radius. `wake` defers movement, `phase` advances a cycle, `cycle` overrides the period on timed types and `aloft` preserves an authored height. Use `carry` for a carrier’s crate and `amp` for breach height.

The [combat implementation](../src/enemies/combat.ts) separates a generous attack target, a smaller dangerous core and active weapons. Stomps compare both previous and current top surfaces while the player descends. The same spin cannot break a guard and then score when it turns. A spun body can strike one vulnerable enemy on its initial flight. Defeat clears target, contact, hands, signals and owned projectiles. The spring and timed breach have explicit gameplay states after a hit. Ordinary defeat has no bespoke death sequence.

Run `npm run check:enemies` for fixed-step decisions, rig contacts, player counters, persistence and cargo. Run `node tools/test-enemy-wharf.mjs` for the continuous route, water outcomes and six rail start phases. The [rig guide](../tools/enemies/README.md) covers browser inspection and bind export.
