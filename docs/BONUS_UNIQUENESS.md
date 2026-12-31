# Bonus room design review · 25-room batch

## Third pass · Powderkeg Peak opening

The published [Powderkeg Peak](../src/levels/powderkeg-peak-greybox-bonus.json)
at `538eb483f` and [Rolling Bones](../src/levels/rolling-bones-greybox-bonus.json)
at `955d2142e` share a longer sequence. Stomp the floor TNT, let a buried
switch raise a steel spring, climb to an upper switch, load a second shot
and use a saved wooden arrow for three high prizes. The second shots
already differ. Rolling times a moving ball over pins. Powderkeg has to
lower a stack by one crate.

**Powderkeg Peak only.** Keep the crouch-spin, raised charge, exposed
magazine, stamp press and icy route. Can the opening teach cutting a low
support and getting a load into place without the starter TNT → hidden
switch → steel spring → high dispatch switch sequence? A small practice
load under a low lip, followed by the live stack already in place, would
let the stamped plate decide the shot. An equivalent change to the
required order is fine. Please check a high misfire, full clear, low exit
and retry. Rolling Bones keeps the two-shot bowling lesson.

## Second pass · Uga Ambush ferry route

Comparing the two published routes exposed a new match. In
[Quayside Cargo](../src/levels/uga-ambush-greybox-bonus.json) at `44beb712e`
and [The Hidden Spillway](../src/levels/waterfall-climb-greybox-bonus.json)
at `c0dc2d6de`, the all-crate route rides a ferry east and back, launches
from the west bank and crosses east a third time above the same water.
Both switch orders work and an extra ferry trip recovers a miss. The
different lids and cargo do give the two rooms different local actions.

**Uga Ambush only.** Can the wharf keep the paired loads, high grind and
low exit while changing the trip itself? One option is to pack a spring
on the east bank, ride the timber ferry out once, slam the cargo there
and grind back west to a payout over the starting wharf. Drop back to
the ferry for the exit. An alternative that changes the required sequence
and removes the shared west-bank relaunch works too. Test a rail-first
attempt and recovery after a missed load. Keep the normal level untouched.
Limewire keeps its moving leaf, hanging switch and balcony crossing.

## First pass · recheck

- **Sunset Safari and Deadwater Park** now have separate solutions.
  `54285e368` reverses direction between wheels with no TNT.
  `0adab45bc` keeps a spare floating charge and needs two bounces.
- **Carlisle Coast and Nightmare Grove** demand opposite inputs.
  Carlisle (`b1e81f5e2`) stays on through the green switch. Grove
  (`936bd02e2`) has to jump off before Nitro and land on silver.
  Riding straight through kills the Grove run at 21.
- **Uga** removed the TNT relay. **The Skystream** is testing an
  airborne descent. The complete batch comparison is still open.

The questions below record the first pass, before those revisions.
The usual per-room release process continues. All listed copies are
Grey Box bonuses except Sky Bridge and The Skystream.

## Where the same solution may work twice

| Room to revisit | Keep this reference | Question for the next playtest |
| --- | --- | --- |
| **The Skystream** | Sky Bridge | Both preserve a strapped floor, switch on a catch below it and slam through to reach a high reward. The foundry already teaches this in Sky Bridge. Can the six cloud islands instead use an airborne shortcut with two landings, one to activate the falling line and the next to collect it? Keep the lower foot exit and 25 counted crates. Try missing the shortcut. |
| **Sunset Safari** | Deadwater Park | Both time burning TNT against rising water so the blast reaches a switch. Deadwater has a tank and a spare charge. Can the tide deliver the player to Willowmill instead, with the crate order decided by transfers between the two opposed wheels? Test a missed transfer and the short exit. |
| **Uga Ambush** | Tribal Run | Both fill a broken powder line with a switch, then ignite the chain to trip the high switch for a spring. Torchlight Trouble also repairs a fuse. Can the wharf instead require a low sweep under the rail before riding the high line, with the timber ferry providing a second chance? Keep the sandstone banks and escape route. Test both orders. |
| **Nightmare Grove** | Carlisle Coast | Check whether the upper grind, green detonator and remote switch give both rooms the same solution. If so, retain the mounted run and let the field clues decide where to leave and rejoin the crate row. Keep the lower rail. Test the full line on the board, an incorrect read and a retry. |

## What would settle each question

Compare the [all-crate route and the quick exit](GAMEPLAY_DESIGN_BIBLE.md#part-xviii--reviewing-a-layout)
and try the tempting wrong order. A changed crate colour, count or scenery
alone leaves a transferable solution intact. A different necessary action,
timing decision or recovery route can make the same tools play differently.

For a revision, a short note in the room's usual iteration entry with the
new order, missed step, board use and test result will let the next pass
check it against the other 24 rooms. If a newer layout already separates
the pair, the tested difference is enough. Preserve the parent and its
other bonus copy. Cinder Sanctum and Nightmare Grove are strong candidates
for continuous board play against largely on-foot parents.
