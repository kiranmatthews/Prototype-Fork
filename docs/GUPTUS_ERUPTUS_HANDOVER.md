# Guptus Eruptus (Grey Box): handover, 30 December 2026

The second version is playable from start to gate and published. Work stopped early, in the middle of a review. The [guide](GUPTUS_ERUPTUS_GREYBOX.md) says what the level is and how its tools work; this note says what is unfinished.

## The brief

The first version was thrown out: water that neither kills nor holds, a camera that takes the steering, an unasked "beam" mechanic, an unreadable kite. Wanted: a climb like Pier Pressure and the side labs **without copying their obstacle layouts**, a kite that says plainly what to do, and a high degree of difficulty.

## What is checked, and what is not

- Checked on the final version: the whole scripted ride in Node (2:43, through the gate), and each flight by itself.
- Checked before the last changes only: every box and the crystal in one ride, all restarts, late and early hands, the real page without console errors. **Repeat these**, and look at the flights in the page: slabs 13 (a roof) and 17 (a gate) and the ground seams have never been photographed.
- Never done: a person playing it, the bonus room's way in and out in the page, `--trial` after the last changes.
- Three of six reviewers had reported (owner's eyes, kite, code). The hands, saboteur and rhythm reviews were cut off; their questions are open.

## To do, in this order

1. **Set pieces too close to Pier Pressure.** 04 and the end of 13 are its Shaft (two faces 4.8 m apart), 07 its Three in a Row, 11 its Wall (five ladders, crystal one leap to the left).
   - 04: short pale slabs hanging left, right, left, right in a zigzag, one kick each, instead of two long faces.
   - 07: two unequal craters instead of three equal ones, and another name.
   - 11: another way up, or at least the crystal elsewhere (for example high over the brim of 12, for whoever holds Jump up the wall).
   - 13: no chimney. After its last crater let him land on a high bank, about 5 m over the lip: the highest jump of the climb.
2. **Too easy in the second half.** Hands a quarter of a second off get through nearly everything. The answer is drafted in `tools/guptus-eruptus-greybox/harder.patch` (ridden in Node six steps early and late, 12 and 13 also seen in the page; written against slightly older verses, so read it rather than apply it blindly):
   - **Fires a beat apart.** A tapped hop lasts 24 steps, so with the landing it is one beat (28). Two fires in 12, three in 13: hop, hop, hop, like notes on a staff.
   - Fires that grow along the course, from 2 m to 6 m in the last crater.
   - The rock mill (06) with a round of four beats instead of six: the rocks then alternate like pistons.
3. **The climb is empty.** One enemy in 860 m. Tried by nobody yet: a crab in the dry crater of 02, one on the last floor of 06 that bowls into the boxes, a whirler on the middle stone of 13, a crossing in 10. Vary where the fire lies in the craters.
4. **Small things.** The sail is hidden behind a slab in a quarter of the flight pictures. At the last crater one sees the kite's bar and lines but not the sail. Fruit just picked up flies across him in a swing. The medal times (1:50, 2:15, 2:50) are an estimate from one scripted ride.

## Decisions worth keeping

- One colour, one job: pale carries, glowing orange kills, green throws, the bright yellow edge is where he passes a slab. Lava kills wherever it is drawn, past the ends of the line too.
- The camera never turns during the climb. The faces he kicks end 90 cm in front of him, or they hide him.
- One slab at a time, closed out to the edge of the picture. Nothing else near the flight.
- Under a kite that a course hands him (`kiteRoute.pickup`) a checkpoint counts when he flies past it: `cameBy` in `src/kiteRoute.ts`, used in `src/player.ts`. It has no test of its own yet; `tools/test-kite-pickup.mjs` is the place.
- The first version's cue `by: "checkpoint"`, `burns` and `pulse` are still in the engine, unused by any level. Taking them out would make saved edits of that version invalid.
