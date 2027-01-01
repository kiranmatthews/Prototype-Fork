# Bonus room cross-check

## Result

This review covers the 25 redesigned bonus rooms through
[bf5a35ca1](https://github.com/kiranmatthews/Prototype-Fork/tree/bf5a35ca13a8b9b18c8842e21cb7c67dddee4807).
Six overlaps prompted changes in five rooms. Uga’s first revision introduced a new
match with Slimewire Stream, which led to a second revision. All six now require different
decisions on the all-crate route.

The [iteration log](LEVEL_ITERATIONS.md) records the clears, shortcuts and failed attempts. The original requests are in the [first review](https://github.com/kiranmatthews/Prototype-Fork/blob/8e8da9c43b823cc60b0b8d23902a3b8f78e9d841/docs/BONUS_UNIQUENESS.md), [ferry review](https://github.com/kiranmatthews/Prototype-Fork/blob/3626948a0fa690f65e87e353c62531ae533f5f4e/docs/BONUS_UNIQUENESS.md) and [two-shot review](https://github.com/kiranmatthews/Prototype-Fork/blob/0226a92d9aa97c762b70c0ef4778f63d93d4596a/docs/BONUS_UNIQUENESS.md).

## Rechecked changes

### Powderkeg Peak and Rolling Bones

Powderkeg at 538eb483f and Rolling at 955d2142e both started with floor TNT, a
buried switch, a steel spring to a loft and an upper switch loading a second shot.
Both still save a wooden arrow for three high prizes.

Powderkeg at bf5a35ca1 removes the starter blast, steel spring and loft switch.
Crawl under the weigh station, cut the support, hit the dropped switch, back out and
bounce up two steps. Repeat the cut under the live charge. Rolling at 5d8ab115d
still times a moving ball over ten pins. Powderkeg cleared 31/31, with nine below
and 28 after losing the arrow. A high shot missed the magazine. Rolling cleared
34/34 or 14 on a late shot. A slam can clear pins but cannot extend the fingers.
Keep the shared final arrow in view on future edits.

### Uga Ambush and Slimewire Stream

The first published Uga at 44beb712e and Slimewire Stream at c0dc2d6de both took players
east and back on a ferry, then launched from the west to cross east overhead. Either
switch order and a spare trip worked in both.

Uga’s revision at 886c5ec78 launches on the east bank, grinds west to a life over
the starting market, brakes and drops to the ferry for the exit. Slimewire Stream still uses
the moving leaf to lower a switch and cross the lowered pier from above. Uga cleared
36/36 after either missed load. The later deck fix at 0010f8bc6 still leaves five
crates beyond the market. Slimewire Stream cleared 46/46 in both orders and after a missed
leaf. The high crossings go in opposite directions.

### Nightmare Grove and Carlisle Coast

The early upper routes both used a green switch to clear Nitro and fire another
switch. Carlisle still requires grinding through green to trip the blast bell above
its cable.

Grove’s field clues point to an ollie off four steel lids. Jump over Nitro, land on
silver at X 84–86.3 and rebound onto the row. The green switch at X 108.5 cleans up
afterward and cannot build either row. Carlisle cleared 21/21 at five timings. In
Grove, holding the same line ended the run at 21. Jumping gave 37/37 without
dismounting. Both have tested lower escapes.

### The Skystream and Sky Bridge

Both early routes required crossing an intact lid, switching on a landing beneath it
and slamming through for a high reward. Sky Bridge keeps the five-lid crossing,
return slam and bell.

The Skystream at 98f22c70b has no lid or spring bed. In a single flight, land on the
switch and then on the life it creates. Wait for the bounce before pressing Jump and
Spin together to cross the descending row. Sky Bridge cleared 22/22. An early slam
caused a fall, and breaking the striped piers early left 19. The Skystream cleared
25/25. Spinning away the life left 17. The two wrong moves now have different
consequences.

### Sunset Safari and Deadwater Park

Both drafts required a floating charge to reach a switch as its fuse expired.
Deadwater keeps the elevated valve, two independent charges and a second chance at
the crest.

Sunset’s current carries the player between counter-rotating wheels. A far switch
creates a spring on the near wheel. Spin twice on the way back and reverse off that
spring to unlock the last cargo. Sunset has no TNT. Sunset cleared 27/27 even after
a missed transfer. Using just one early spin left 26. Deadwater cleared 32/32 with a
spare charge after a late shot. The two timings no longer transfer.

### Uga Ambush and Tribal Run

The two drafts completed a broken powder line and used the last blast to trip a
switch for the upper route. Tribal keeps two drum strikes, a five-charge ascent and
a green switch.

Uga replaced the entire TNT line with two freight switches. Both the first published
wharf at 44beb712e and the revised westbound version at 886c5ec78 use a slam and a
grind to deliver the cargo. Both wharves cleared 36/36 without the fuse. Tribal’s
low exit gave 18/52 and its full drum route gave 52/52. A second comparison with
Slimewire Stream changed the direction of the grind.

## Board routes

Carlisle Coast keeps its high and low net launches. Cinder Sanctum feeds a second
grind and a lower conveyor. Nightmare Grove uses picture clues to mark the jump over
live Nitro. All three start mounted and have full clears without dismounting against
largely on-foot parents. The Ancient Gates also has a full mounted run, matching its
parent’s halfpipes. The other 21 start on foot, with some switching to a board for
part of the route.

## Room register

Names link to the bonus sources. All are Grey Box copies except Dusty Road,
Torchlight Trouble, Sky Bridge, The Ancient Gates and The Skystream. In particular,
Slimewire Stream uses the Waterfall Climb file. The two Willowmill Cache titles belong
to separate rooms.

| Bonus | Last level edit | Crates | Focus | Defining decision |
| --- | --- | ---: | --- | --- |
| [Treehouse Trail](../src/levels/treehouse-trail-greybox-bonus.json) | `8245f0dc5` | 28 | Foot | Lower two different tools in succession. Even cutting away every wooden support is safe. |
| [Banana Bay](../src/levels/banana-bay-greybox-bonus.json) | `386f5a25d` | 45 | Foot | Protect a life by clearing TNT before materialising the prize. A late blast can still give full crate credit. |
| [Ripcord River](../src/levels/ripcord-river-greybox-bonus.json) | `92865e590` | 42 | Foot | The wheel carries you to the fuse and away from the blast. The explosions lower two actual bridges. |
| [Jungle Ruins](../src/levels/jungle-ruins-greybox-bonus.json) | `001fae0da` | 49 | Mixed | The upward and downward passes have opposite jobs. The last rail shows which of the three bells you rang. |
| [Beach Street](../src/levels/beach-street-greybox-bonus.json) | `ce57328c8` | 37 | Foot | Change from the rim to the centre, then collect under the axle. Ripcord uses the crest. |
| [Sunset Safari](../src/levels/sunset-safari-greybox-bonus.json) | `5ee6f798e` | 27 | Foot | Two changes of direction on turning paddles replace the floating fuse entirely. |
| [Tribal Run](../src/levels/tribal-run-greybox-bonus.json) | `3baf60514` | 52 | Foot | Strike two overhead targets from different drums, then escape a fuse travelling up the pipes. |
| [Slimewire Stream](../src/levels/waterfall-climb-greybox-bonus.json) | `c46634b20` | 46 | Foot / optional board | Work underneath the pier until its cargo settles level with two high shelves. Pick up six crates from above on the next pass. |
| [Uga Ambush](../src/levels/uga-ambush-greybox-bonus.json) | `0010f8bc6` | 36 | Mixed | The high rail brings you back to the starting market. Braking over the wharf puts you in position for the last crossing. |
| [The Merchant Wreck](../src/levels/merchant-wreck-greybox-bonus.json) | `68bff56b0` | 48 | Foot | The slam position determines whether one blow releases both prizes. The life itself bounces. |
| [Deadwater Park](../src/levels/deadwater-park-greybox-bonus.json) | `6ece28a23` | 32 | Foot | Time ignition against rising water, with a spare for a miss. The spring must last beyond the bell. |
| [Haunted Hassle](../src/levels/haunted-hassle-greybox-bonus.json) | `0acbaad91` | 29 | Foot | The bell puts prizes into the rebound arc. A missed ticket can be recovered from the track, and the last steel base offers a second jump to the jackpot. |
| [Tunnelbore Tracks](../src/levels/tunnelbore-tracks-greybox-bonus.json) | `e80ea6f0f` | 37 | Foot | Spend the height of the hoist, then reuse the same spring from below. A separate roof stack needs saving. |
| [Carlisle Coast](../src/levels/carlisle-coast-greybox-bonus.json) | `7f1f42d2d` | 21 | Board | Stay on until the explosion clears the cable. The two nets demand opposite Jump inputs. |
| [Hogsworth Harbour](../src/levels/hogsworth-harbour-greybox-bonus.json) | `42d82b30e` | 40 | Mixed | Time two launches from circulating springs. The first hits the stationary fuse and the second lands on its payoff. |
| [Cinder Sanctum](../src/levels/cinder-sanctum-greybox-bonus.json) | `e34c3caff` | 27 | Board | A grind consumes one row while building the next. The last switch sends the prize down instead of up. |
| [Powderkeg Peak](../src/levels/powderkeg-peak-greybox-bonus.json) | `bf5a35ca1` | 31 | Foot | The harmless first cut teaches the live cut. The magazine is complete, but its charge must drop exactly one crate to fire it. |
| [Dusty Road](../src/levels/dusty-road-bonus.ts) | `c35419523` | 18 | Mixed | The breakable stair has a durable second solution before a downhill rail delivery. |
| [Nightmare Grove](../src/levels/nightmare-grove-greybox-bonus.json) | `6d822fe9f` | 37 | Board | Read the departure and land on a switch. The green detonator comes after the new row and cannot create it. |
| [Guptus Eruptus](../src/levels/guptus-eruptus-greybox-bonus.json) | `4ea71c81b` | 25 | Mixed | Clear above one arrow and preserve below the other. Only the high move arms the charge behind you. |
| [Torchlight Trouble](../src/levels/nightworks-bonus.ts) | `a1e45cdfb` | 20 | Foot | The fuse changes the switch height. The saved striped stack supplies the remaining reach. |
| [Sky Bridge](../src/levels/sky-bridge-bonus.ts) | `283985ec2` | 22 | Foot | Delay the move the first hatch taught you to use immediately. A second order decision awaits on the bridge. |
| [The Ancient Gates](../src/levels/ancient-gates-bonus.ts) | `312cf1e2e` | 52 | Board | Commit to a second return up the same wall before transferring. The shortcut rail skips the payoff even after opening the lock. |
| [Rolling Bones](../src/levels/rolling-bones-greybox-bonus.json) | `5d8ab115d` | 34 | Foot | Choose where to start the fuse on a circulating ball. Clearing pins alone may not score a strike. |
| [The Skystream](../src/levels/skystream-bonus.ts) | `98f22c70b` | 25 | Foot | Use a newly revealed life as the second landing in a single flight. Spinning it away removes the height needed for the line. |

## Other close calls

**Treehouse Trail and Powderkeg Peak.** Both start by dropping a switch and revisit
the idea of cutting underneath a second tool. Treehouse lets the player clear seven
boxes in the open, then drop the newly built spring for a vertical jump. Powderkeg
makes the player crawl, back out, take two steps and lower an existing live charge
to the plate. A high misfire cannot be corrected by dropping the stack later.

**Jungle Ruins and Dusty Road.** Both preserve an arrow to make steps on the way to
a grind. Jungle needs three bells and a finite stair to fill three rail pairs.
Dusty’s steel steps work with or without the caps. Its freight is loaded by the
rider on the rail itself.

**Sunset Safari and Slimewire Stream.** Both bring the player back to a newly revealed
spring. Sunset has a forced far-to-near wheel transfer and reversal. Slimewire Stream allows
either switch order, and the player has to drop the bell from a moving leaf before
crossing its steel pier overhead.

**Tribal Run and Hogsworth Harbour.** Tribal makes a five-charge staircase by
ringing the drum bell. Hogsworth has three stationary fuse targets and loads the
moving springs instead. The final green switches clear hazards in both, but the
player is solving different timing problems.

**Tribal Run and Torchlight Trouble.** Tribal’s first bell builds the fuse. Its last
blast fires the next switch directly. Torchlight’s fuse now exists at spawn, and the
blast drops a still-unused switch. The player has to keep the striped support and
strike the lowered switch in person. Removing that support gave 17/20.

**Deadwater Park and Rolling Bones.** Both use a practice shot and a timed charge.
Deadwater uses water height and gives a spare, then demands two bounces on its bell
spring. Rolling uses horizontal travel over the rack, can wait a full lap and
distinguishes a partial hit from opening the fingers.

**Haunted Hassle and Powderkeg Peak.** Both enter low to operate a switch, then use
height before igniting a second section. Haunted reveals a spring for the bell and
puts prizes in the blast jump. Powderkeg has no opening spring. It uses the crawl to
teach a cut and raises two steps for the approach to the lowered shot.

**Haunted Hassle and Dusty Road.** Both climbs leave steel after the caps break.
Haunted’s TNT rebound raises the cars. The last steel base gives a missed jumper
another shot at the jackpot. Dusty needs an intact arrow to build a stair with two
equally viable approaches to a freight grind.

**Cinder Sanctum and Nightmare Grove.** Cinder asks the rider to stay on through
each switch. Grove punishes that choice at 21 crates. Its clue prompts an ollie over
live Nitro to land on a raised switch and rebound onto fresh lids. The green switch
only clears the field afterward.

## Scope of the check

The comparison covered all 300 pairs. It considered layout, ordered moves, switch
targets, direction and the consequences of skipping a step. A repeated solution
warranted a revision. Sharing a crate type alone was fine. Revisit the closest pairs
if the opening or return path changes.

All 25 bonus IDs passed the level validator. The rooms have 860 counted crates in
total. All 331 crate outlines have a matching switch. The loaded data for all 25
parents matched the pre-redesign baseline at `60361e667`. Only the five named
campaign bonuses changed among the campaign rooms. Browser and linked retry results
are from the individual room tests. The batch check does not certify all possible
shortcuts or collision states.
