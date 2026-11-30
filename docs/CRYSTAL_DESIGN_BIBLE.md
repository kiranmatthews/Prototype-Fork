# BONE MAN crystal placement rules

Use this guide when placing or reviewing a level crystal. In a campaign platforming course that awards one, the crystal is the hardest piece of optional navigation. Give the player a landmark they can recognise, a route they can work out and a reason to look for the crystal before they reach the exit.

## Place it

- Author one `crystal` on or around the level's signature feature. Use a line the player already knows at a different height or from a different approach. A crystal at the end of a rooftop climb can sit directly on the roof. A crystal just beyond a rail end can reward the pop. Both are finished placements.
- Give the route one main idea, such as gaining height, balancing, committing to a drop or opening a path. A single well-authored way up is enough. Add a second approach, expert shortcut or recovery line when it makes this particular landmark more interesting to ride.
- Keep the crystal clear of routine traffic to the gate. Make the optional navigation pay off even when the player can stand still to collect the reward at the end. In eligible campaign courses the engine can supply a fallback near the gate. Place the crystal explicitly for a finished course.
- Follow the course's reward rules. Boss encounters, competitions and Secret Island courses suppress level crystals. Skate races receive no automatic crystal. A custom course can place one explicitly where its mode allows it.

## Show the route

Let the player see the crystal from somewhere other than the collection point. Frame the first sighting with the actual course camera and normal controls. A down-angled camera can hide a high crystal even with a clear line of sight. Try a spawn deck, a bend at the same elevation, an opposing roof or an authored camera angle. Once the crystal leaves the frame, the launcher or next landmark should still tell the player where to aim.

Teach the move that commits the player to this crystal earlier on the course. Use existing fruit, crates or a coloured gem to draw attention to a turn or take-off. Reuse a ramp, rail, roof or wall that already serves the level. If the approach depends on speed, give the player a readable source such as a drop-in, a pumpable transition or a speed pad, and try it from the natural entry to that line.

## Build the challenge

Choose a pattern that fits the terrain. These are options.

| Route | How to build it |
|---|---|
| Vert air or launched crossing | Put the crystal in the natural arc above a transition, or across a gap reached by a kicker. A kicker needs an ollie at the lip. A straight vert air comes back to its take-off. |
| Rail end or high wire | Let a grind deliver the rider to a perch, a rail-end pop or a high crossing. Aim the entry, give the rider a readable dismount and play long rails with balance enabled. |
| Slipstream crossing or carve transfer | Let a sustained grind supply the exit speed, or use the end of a quarter pipe to carve onto an adjacent deck. Check the landing from the direction the player actually arrives. |
| Wall route | Use a wallride into a wallie to gain height. Give a chain a landing or a grind between wallrides so the move can re-arm. Use a supported wall face and test the entry angle. |
| Roof drop or room above the route | Make gaining access to the roof or elevated room the challenge. The crystal can sit on a supported surface or hang in the descent. Give the drop a route onward. |
| Hidden district or visible unlock | Reveal an upper area, open a door or deploy a bridge. Let the player see what their action changed. Put a checkpoint after a consequential resettable unlock, or keep the trigger quick to repeat. |
| Landmark climb | Link a few familiar pieces of the landmark into one ascent. Simpler early routes can use two or three actions. Later routes can sustain a longer chain if the player can read what comes next. |

## Miss, collect and leave

A miss on the approach should return the player to the attempt quickly. After a committed move, a longer recovery or a lethal drop can be part of the route. Place checkpoints around the difficult section and try the actual respawn. After a successful pickup, feed the landing into a playable line toward the exit.

The component is `{ t: 'crystal', p: [x, y, z] }`. The pickup box is 2 m wide, 3.4 m tall and 2 m deep, centred 1.3 m above `p`. The player collects it when their body overlaps that box in ordinary play. A soft death keeps a touched crystal for the current run. Clearing the level at the gate banks it. A full restart restores the previously banked state. A crystal over a lethal drop works if the player can reach the gate from the respawn. [Pickup geometry](../src/level.ts) · [Contact](../src/player.ts) · [Campaign rewards](../src/campaign.ts)

## Review in play

1. Start at the first intended sighting with the normal camera. Find the crystal and the approach without editor or debug views.
2. Ride or walk the route from its normal entry to collection at MAX/native. Check the actual run-up, pickup and landing with normal controls. Try any alternate routes the level deliberately offers.
3. Miss once before the committed move and once after it. For a trigger, see what a checkpoint restores. For a lethal drop, touch the crystal, respawn and take the gate to verify banking.

The optional [research footnotes](CRYSTAL_DESIGN_BIBLE_FOOTNOTES.md) contain the source studies, measurements and historical playthroughs.
