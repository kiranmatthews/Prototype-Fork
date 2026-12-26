# Enemy encounters

Open **M → MENU → Enemy Lab** for the training wharf. The editor offers 25 opponents. There are 22 enemy types, the Tribal Guardian variant and two skating encounters. K and L move between checkpoints. With debug controls visible, the lower-left card shows the next enemy, its current state and the counter. M hides both the card and the debug tabs. The wharf is a practice level outside the campaign. You can finish it with every enemy still alive.

The default controls are **Space** to jump, **F** to spin, **Q** to crouch or slide while running, and **E** to grind. Hit a checkpoint box to activate it. A crate can break an enemy’s line of sight. Moving behind a crate after a mortar locks its target will still leave you in the blast if you stay inside its ring.

## What a player learns

| From spawn | Read the action | Try it on the wharf |
| --- | --- | --- |
| 0 m | A moving target, a dangerous back and a useful back | Spin the Coral Crab into the box or flatten it first. Approach Bristleback at ground level. Overturn Mossback, then hold Jump as you land on the shell. |
| 61 m | A rejected attack can create an opening | Spin Ironback to halt its patrol, then stomp. Bait Reef Snapper into closing its claws and slip behind it. Wait out Sandspine’s eruption and slide through the exposed body. |
| 125 m | Distinguish a turn, a peck, a chase and a rush | Watch the Tribal Guardian look into the turn. Leave the Moa’s line after its neck draws back. Lose Trail Hunter behind the boxes or sidestep its windup. Pass the Russet Bull during its skid. |
| 222 m | Read a landing before jumping | Spring Frog keeps its line. Thunder Toad chooses a landing and sends a low ring across the floor. Move off Plummet’s mark. Catch the Violet Watcher at the bottom of its banking dive. |
| 306 m | Read weapon height and extension separately | Wait for Brass Whirler to fold. Jump Razor Reel’s low pass, crouch on its high pass, or spin the folded hub between passes. |
| 353 m | Use cover and anticipate where a shot will land | Line up the two left-hand crabs and spin the nearer one. Keep a box between you and Ember Sentry. Leave Cinder Mortar’s marked circle even if a box is in the way. |
| 426 m | Watch what the enemy is carrying and what it will leave behind | Break Cargo Bot’s box and attack again, or approach from the flank. Read Harbour Marlin’s spout, then use the back near the apex. |
| 472 m | Treat the body and its moving rail differently | Jump from the raised planks and hold Grind over the spine. Stay on to the end. Spin Angry Ball, land on its crown or dodge when it brakes. |
| 543 m | Read a swimming attack from above the waterline | Watch Ripplefin from either dry walkway. When the sail stands up, leave the broken ring or jump out of the water and spin. |
| 590 m | Use facing, then turn a shot against the shooter | Face Hushwing to stop it. Turn away to draw it closer. Spin the idol’s ringed ember back, then hit the dark-eyed idol with a fresh attack. |

The [design bible](GAMEPLAY_DESIGN_BIBLE.md#xv10-enemy-vocabulary-from-srclevelts-and-srcenemies) lists engine names, timings and contact sizes. Counter hints also appear beside the enemy selector in the editor and in the [motion studio](../tools/enemies/motion-review.html).

## What informed the roster

The reference set is the project’s [developer evidence](crate-bible/DEVELOPER_EVIDENCE.md#4-enemies), [enemy placement notes](GAMEPLAY_DESIGN_BIBLE_FOOTNOTES.md#note-xiii) and [level observations](crate-bible/data). The 36 Crash 2–4 stage files contain 416 `enemiesDetailed` entries, including groups and environmental threats. The counts are 176 in 15 Crash 2 stages, 162 in 12 Crash 3 stages and 78 in nine Crash 4 stages. These are observations with individual confidence ratings. Timings, distances and counters in this game are local design choices.

| Reference | Decision worth preserving | Application here |
| --- | --- | --- |
| Crash 1, [Andy Gavin on the early levels](https://all-things-andy-gavin.com/2011/02/05/making-crash-bandicoot-part-4/) | A back-and-forth patrol asks for an immediate jump or hit. A fixed striker can be teased into committing. | The three small walkers keep their authored beat even when they notice you. The Moa and Snapper turn early, commit to a direction and leave a recovery window. |
| Crash 2, [Turtle Woods](crate-bible/data/c2-01-turtle-woods.json) and [Snow Biz](crate-bible/data/c2-06-snow-biz.json) | An enemy can become a springboard or a projectile. Facing and spacing reward a deliberate approach. | Shells remain useful after defeat. A thrown body can catch the next vulnerable enemy on its line. |
| Crash 2, [Diggin’ It](crate-bible/data/c2-17-diggin-it.json) | A pursuer, a low counter and a shot over cover ask for different decisions. | Hunter remembers its last sighting, Sandspine exposes a slide window and the mortar predicts a landing point. |
| Crash 3, [Tomb Wader](crate-bible/data/c3-20-tomb-wader.json) and [Future Frenzy](crate-bible/data/c3-19-future-frenzy.json) | Shields limit attack direction. An active machine can temporarily deny a lane. | Cargo Bot’s shield is the crate it carries. Snapper guards its front with both claws. Both whirling machines physically retract their blades. |
| Crash 4, [Rude Awakening](crate-bible/data/c4-1-1-rude-awakening.json) and [Snow Way Out](crate-bible/data/c4-6-1-snow-way-out.json) | Lined-up enemies, timed drops, guarded tops and crossing fire change where a player wants to stand. | The wharf offers an optional bowling line. Plummet marks a drop, Ironback invites a stomp and Sentry aims through a clear lane. |
| Crash 4, [Draggin’ On](crate-bible/data/c4-4-2-draggin-on.json) and [Paul Yan on converting hazards](https://press-start.com.au/features/2020/06/23/crash-4-interview-retro-mode-doctor-neo-cortex-quantum-masks/) | A propagating wave asks for timing, while a converted enemy can open a route. | The toad’s ring has a safe wake after the front passes. A defeated shell can be kept for height or spent as a projectile. |
| Crash 2, [The Eel Deal](crate-bible/data/c2-10-the-eel-deal.json) and Crash 3, [Makin’ Waves](crate-bible/data/c3-05-makin-waves.json) | A looping hazard crosses the line at a different angle on each pass. Water limits the moves that can answer it. | Ripplefin traces a figure eight. The sail and mark give a swimmer time to jump. An air spin can turn that escape into a takedown. |
| Crash 4, [Crash Compactor](crate-bible/data/c4-2-2-crash-compactor.json) and [Jetboard Jetty](crate-bible/data/c4-3-3-jetboard-jetty.json) | A helmet changes the safe side of an attack. A large enemy can turn the surrounding threats into part of its counter. | Bristleback punishes a stomp, Ironback rewards it. The idol’s own shot opens its armour. One return and a second, deliberate hit finish the encounter. |

The [archetype tally](crate-bible/GEOMETRY_STATS.md#archetype) gives useful coverage targets. The number in parentheses counts observations in that sample. Use the table to pick a different decision for the next encounter.

| Design question | Observed categories | First options to try |
| --- | --- | --- |
| Where will the lane be open? | Static (88), one-axis patrol (83), loop (7) | Moa, Coral Crab, Ripplefin |
| Which side or moment is safe? | Shielded or armoured (66), ambusher (34) | Cargo Bot, Reef Snapper, Ironback, Sandspine |
| Do I go high, low or around? | Flier (61), hopper (12), swimmer (5) | Violet Watcher, Plummet, Razor Reel, Spring Frog, Harbour Marlin |
| Can I shake it or bait a miss? | Chaser (16), pursuer (5), charger (3) | Trail Hunter, Hushwing, Angry Ball, Russet Bull |
| Can I use cover or return an attack? | Projectile (34), mini-boss (2) | Ember Sentry, Cinder Mortar, Ember Idol |

Other platformers offer useful checks on how those choices feel. Super Mario’s shell interactions reward lining up the next target. Its gaze-sensitive pursuers put the player’s facing under direct control of the encounter. Donkey Kong Country’s timed patrols show why a short, repeatable route is useful on a fast approach. Sonic’s mechanical enemies show the value of an obvious exposed side at speed. Here the turn, guard, open blade, raised sail and dark eye sockets carry information even with audio muted.

## Defeats and fatal hits

Try the [bull’s horn toss](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=charger&state=player-hit&view=quarter) in the motion studio. Select **Defeat** to see the bull buckle instead. With a single opponent selected, the **Player death** options show what happens to the rider. Compare the two cuts on Razor Reel or the difference between walking into the Moa and getting pecked. Pause and use the left and right arrows for single frames at 60 Hz. **Mirror the hit** changes the side the blow comes from. The scrubber is silent.

| Opponent | Enemy defeat | Rider on contact | Rider on a special attack |
| --- | --- | --- | --- |
| Coral Crab | Pincers up | Pinched ankle | — |
| Bristleback | Quill recoil | Quill hop | — |
| Mossback | Belly spring | Shell trip | — |
| Russet Bull | Knees buckle | Horn toss | — |
| Spring Frog | Splayed landing | Frog kick | — |
| Violet Watcher | Corkscrew stall | Rotor gust | — |
| Ember Sentry | Misfire | Hot barrel | Hot shot |
| Brass Whirler | Jammed rotor | Whirlwind | — |
| Moa | Steaming roast | Neck check | Peck on the head |
| Cargo Bot | Spring collapse | Dropped load | — |
| Harbour Marlin | Belly flop | Bill launch | — |
| Reef Snapper | Crossed claws | Claw block | Pincer squeeze |
| Ironback | Armour rattle | Shin check | — |
| Sandspine | Back underground | Prickle feet | Up through the sand |
| Trail Hunter | Missed catch | Shoulder barge | Hook to the chin |
| Cinder Mortar | Pressure release | Barrel bump | Mortar blast |
| Plummet | Nose plant | Downstroke | — |
| Razor Reel | Blade wobble | Low sweep | High sweep |
| Thunder Toad | Last little hop | Heavy landing | Shockwave |
| Ripplefin | Tail slap | Undertow | — |
| Hushwing | Lights out | Cold shiver | — |
| Ember Idol | Falling idol | Stone stare | Ring of fire |
| Tribal Guardian | Shoulder fall | Hip check | — |
| Grindosaurus | Spine release | Spine spill | — |
| Angry Ball | Last ricochet | Rolling strike | — |

The collision decides the performance. A closing claw and the body of a Reef Snapper cause different hits. The rider remembers which weapon struck even after the projectile disappears. Defeating a sentry clears its remaining shots. The rider turns and recoils from the point of contact, loses the board on a mounted hit and sinks after the struggle in water. A direct overhead landing can crush the rider. Spring Frog leaves a tight heap, Thunder Toad scatters the parts outwards and Plummet sweeps them sideways with its rotor. The studio isolates the body motion from water, scenery and loose equipment.

An ordinary knockout ends body damage immediately. Look for the second bounce of Thunder Toad, the final missed grab of Trail Hunter and the lights dying on Hushwing. A spin can send the defeated enemy tumbling along a playable line. A stomped crab, an overturned turtle and a roast have their own follow-up rules. Sandspine twists underground, leaving a closing hole and a shower of sand. Launching it into the air skips the burrow. The Moa recoils from its current peck, call or stride and folds its knees before the roast drops through the smoke. The studio holds the last pose for inspection after the game would have retired a short-lived actor.

For an enemy death, the curtain and the rider share the same clock. The first 1.5 seconds stay visible. The fade takes the next 0.4 seconds. Pausing or a slow frame cannot skip the end of the performance. Respawning restores the usual checkpoint reveal.

Select **Compare both defeats** for [two views on the same clock](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=charger&state=compare&view=quarter). Both poses start at the instant of contact. Drag to orbit both views or check **Show skeleton** to compare where the joints are on a particular frame. Jump between the views without losing the frame. To compare the other attack, choose its **Compare** entry in the animation list. On phones the rider appears below the enemy.

**Play motion sounds** follows the rider in a comparison. Listen for the rush of air as the bull throws the rider and the footfall as they land. The two brushes of the ground in a shockwave hit are distinct. Falling off a platform removes the landing cue. In the water, the second stroke makes bubbles. Scrubbing, mirroring and stepping by hand are silent.

For a repeatable shot, append `&paused=1&frame=18&side=right` to the studio link. Use `state=player-hit` for the special attack where available, `player-contact` for its direct contact counterpart and `defeat` for the enemy. Use `compare` and `compare-contact` for the paired versions. The turtles use `shell`, the Moa uses `roast` and Coral Crab also offers `crab-carcass`. Compare `flung`, `shell-flung` and `crab-carcass-flung` for launched enemies.

## Placing and testing one encounter

Use `t: 'enemy'` with a `foe` from [the roster](../src/enemies/catalog.ts). The editor uses the same defaults as the level loader. A lane uses `range` on either side of the post. A 90° yaw puts it along Z. For Trail Hunter, Hushwing and Thunder Toad, `range` is the radius around the original post. Place Ripplefin at the waterline with space for a loop of radius `range` along the patrol axis and 43% of that radius crosswise. The editor preserves this post on export even after a pursuit or jump. Stationary attacks use their own sight and reach.

The two board opponents have their own component types. Give `grindosaurus` a straight approach to its moving rail and an exit past both patrol extremes. Match `angryball` to a halfpipe with the same width, rise, floor and orientation. Its `amp` sets its starting offset along that curved surface. Both have their own buttons under FOES.

1. Place one actor with a visible approach and a safe way to practise the response. For a board line, test it at actual riding speed. Check the first sightline again after a checkpoint restart.
2. Establish the tell, the commitment and the recovery. Step across a marked line late. The attack should finish where it committed. Break sight before a chase and during one. Try fleeing beyond the leash.
3. In the motion studio, select a state, turn on bounds and scrub from front, side and quarter views. Gold shows the landing core, cyan the area a player can attack, red body contact and pink active weapons. The swept ring and rotor use radial tests inside their enclosing boxes. Verify the visible edge in play.
4. In the full game, try a rising graze, a falling stomp, a slide and a spin. A player-launched enemy has one follow-up hit in its first 0.2 s. Cover, a blocked counter or a hit ends that opportunity. Its ordinary crate interaction continues. Environmental throws give no bowling reward.
5. Reset while a warning, shell, projectile or defeat is active. Confirm a clean restart. Check that losing a useful shell or skipping a fight cannot lock the exit.

## Implementation map

- [Tactics](../src/enemies/tactics.ts) owns perception, lead estimates, committed targets and the new state machines. [Pool, pursuit and return-fire behaviours](../src/enemies/specialists.ts) and [board opponents](../src/enemies/board.ts) handle their special movement. [Level](../src/level.ts) advances them on the simulation clock and owns world collisions and rewards.
- [Combat](../src/enemies/combat.ts) separates harmful contact, the stomp surface, the attackable silhouette and active weapons. The hand, paired claws, bill and lowered bull muzzle follow the posed joints. [Player](../src/player.ts) decides the counter and gives priority to a genuine downward landing.
- [Signals](../src/enemies/signals.ts) draws the warning and impact at the simulation target. Changing radius, breaks in the ring, pose and sound carry timing in addition to colour.
- [Runtime](../src/enemies/runtime.ts), [attack poses](../src/enemies/attacks.ts) and [elasticity](../src/enemies/elasticity.ts) adapt the original full-detail Meshy and Tripo assets. Skinned actors have independent skeletons and poses. Each variant has its own materials. [Variant colours](../src/enemies/livery.ts) preserve the painted values and texture detail. The stone and rolling skull use existing scenery meshes. Ripplefin shares the complete Harbour Marlin rig. Shared downloads are cached.
- [Death catalogue](../src/enemies/deaths.ts) maps contact and weapon hits to unique performances, flight windows and impact cues. [Defeat motion](../src/enemies/defeatMotion.ts) poses the enemy rigs. [Rider motion](../src/animation/enemyDeath.ts) drives the segmented character. [Death checks](../tools/test-enemy-deaths.mjs) exercise both sides of the impact, the supporting plane and the final hold.
- [Sound cues](../src/enemies/sounds.ts) follow simulated state changes and foot plants. The 17 original [Sound effects](../public/sfx/enemies/actions) are mono PCM at 24 kHz, trimmed and mixed for the specific gestures. The sound loader requests only the additional clips used on the course. The marlin’s bubbling warning lasts 28 frames. The mortar blast is heard from the landing point.
- [Enemy Lab](../src/levels/enemy-lab.ts) is the playable fixture. `npm run check:enemies` covers the asset catalogue, actual rigs, timing, attacks, counterplay, equipment, rewards and resets. The [gameplay harness](../tools/enemies/gameplay-review.html) runs on the local QA origin at port 5291. It stages the same 25 choices on a supported approach. The [wharf run](../tools/test-enemy-wharf.mjs) uses real player inputs to check all nine stations, six launch timings for the moving spine, three swimming responses, the gaze and return-fire counters and an exit without any takedowns. Run it with `node tools/test-enemy-wharf.mjs`.
