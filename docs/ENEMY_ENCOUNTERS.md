# Enemy encounters

Open **M → MENU → Enemy Lab** for the training wharf. There are 19 selectable enemy types and a Tribal Guardian variant. K and L move between checkpoints. With debug controls visible, the lower-left card shows the next enemy, its current state and the counter. M hides both the card and the debug tabs. The wharf is a practice level outside the campaign. You can finish it with every enemy still alive.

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

## Placing and testing one encounter

Use `t: 'enemy'` with a `foe` from [the roster](../src/enemies/catalog.ts). The editor uses the same defaults as the level loader. A lane uses `range` on either side of the post. A 90° yaw puts it along Z. For Hunter and Thunder Toad, `range` is the radius around the original post. The editor preserves this post on export even after a pursuit or jump. Stationary attacks use their own sight and reach.

1. Place one actor with a visible approach and a safe way to practise the response. For a board line, test it at actual riding speed. Check the first sightline again after a checkpoint restart.
2. Establish the tell, the commitment and the recovery. Step across a marked line late. The attack should finish where it committed. Break sight before a chase and during one. Try fleeing beyond the leash.
3. In the motion studio, select a state, turn on bounds and scrub from front, side and quarter views. Gold shows the landing core, cyan the area a player can attack, red body contact and pink active weapons. The swept ring and rotor use radial tests inside their enclosing boxes. Verify the visible edge in play.
4. In the full game, try a rising graze, a falling stomp, a slide and a spin. A player-launched enemy has one follow-up hit in its first 0.2 s. Cover, a blocked counter or a hit ends that opportunity. Its ordinary crate interaction continues. Environmental throws give no bowling reward.
5. Reset while a warning, shell, projectile or defeat is active. Confirm a clean restart. Check that losing a useful shell or skipping a fight cannot lock the exit.

## Implementation map

- [Tactics](../src/enemies/tactics.ts) owns perception, lead estimates, committed targets and the new state machines. [Level](../src/level.ts) advances them on the simulation clock and owns world collisions and rewards.
- [Combat](../src/enemies/combat.ts) separates harmful contact, the stomp surface, the attackable silhouette and active weapons. The hand, paired claws, bill and lowered bull muzzle follow the posed joints. [Player](../src/player.ts) decides the counter and gives priority to a genuine downward landing.
- [Signals](../src/enemies/signals.ts) draws the warning and impact at the simulation target. Changing radius, breaks in the ring, pose and sound carry timing in addition to colour.
- [Runtime](../src/enemies/runtime.ts), [attack poses](../src/enemies/attacks.ts) and [elasticity](../src/enemies/elasticity.ts) adapt the original full-detail Meshy and Tripo assets. Each instance owns its skeleton, poses and materials. [Variant colours](../src/enemies/livery.ts) preserve the painted values and texture detail. The variants reuse provider models and require no extra model downloads for the same source file.
- [Sound cues](../src/enemies/sounds.ts) follow simulated state changes and foot plants. The 17 original [Sound effects](../public/sfx/enemies/actions) are mono PCM at 24 kHz, trimmed and mixed for the specific gestures. The sound loader requests only the additional clips used on the course. The marlin’s bubbling warning lasts 28 frames. The mortar blast is heard from the landing point.
- [Enemy Lab](../src/levels/enemy-lab.ts) is the playable fixture. `npm run check:enemies` covers the asset catalogue, actual rigs, timing, attacks, counterplay, equipment, rewards and resets. The [gameplay harness](../tools/enemies/gameplay-review.html) runs on the local QA origin at port 5291.
