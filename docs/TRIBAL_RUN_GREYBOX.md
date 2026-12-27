# Tribal Run (Grey Box)

**The Drumline** is a 2.62 km board ride around a river gorge. Grind the rim of a drum, let its end
drop you onto the skin, and catch the next rim in the air. Look up on the first rebound. The bridge
over your head is the way home.

[Play the grey box](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=tribal-run-greybox)
or pick **Tribal Run (Grey Box)** in MENU. The campaign's Tribal Run is a separate course.
The grey box keeps the existing [Resonance Vault](../src/levels/tribal-run-greybox-bonus.json)
behind the pad on the right of the first wide court. Its run, collectibles and times stay outside
campaign progress. An editor save from the original monochrome layout moves to its own entry, Old
Tribal Run. Edits of this layout stay in place.

## Riding the course

You start on the board. Hold Up or W along the river. In the side view hold Right or D. The two
camera changes happen while a long rail is carrying you. While grinding, centre the stick, then
tap against the balance needle. The board can stay under you all the way to the finish.

| Look for | Move |
| --- | --- |
| Red bars ending in a thick red stripe | Hold Jump (Space) on approach and release at the stripe. On a rail this is a pop over a box or a change of line. |
| White lip | Ride straight off. An early jump can overshoot the drum. |
| Gold chevrons and a gold rim | Line up and hold Grind (E). Aim for the next gold bar on the way down. |
| Round orange skin | Let the drum do the work. Hold Jump **at contact** for the higher arc. |
| Pale blue chute | Start the next turn early. The wet bank carries speed. |
| Dark posts and spiked walkers | Steer round the stone. Spin (F) into the walkers from the side. |
| Red keys in the side view | They fall after contact. Keep moving to the firm lip. |
| Teal lane underneath a rail | A miss can still rejoin the route. Blue water below costs the attempt. |

## The ride

Distances follow the centre line from spawn. The numbers match the groups in the editor.
The last column is a second route for the player going after every box.

| m | Group | Ride to the gate | Box line |
| ---: | --- | --- | --- |
| 0 | 01 First echo | Spin the walker into the stack. Ollie the small cut. Follow the first curved rim over a shallow catch lane. | Steer right off the rebound to take five boxes and cut back for the checkpoint. |
| 163 | 02 Call and response | A second ollie, then the same drum over open water. Grind again on the way down. | Grind through the switch. Six outlines fill in ahead of the board. |
| 316 | 03 Rainwash | Carve right, left, right through the three broken banks. | Cut hard left across the last bend. Pass outside two Nitros for the life. There is room to double back for the bonus pad. |
| 538 | 04 Fire mouths | Pass the two fire heads on opposite banks, then catch the rail into the gallery. | Break the two cool-side stacks, spin the walker and hold the grind through two groups on the turn. |
| 732 | 05 Broken keys | Three jumps to the right. The middle landing gives way. Roll off the white edge onto the drum. | Stay on the board through the stack after the scooped landing. |
| 898 | 06 Resonators | In the hang over the first right lip, press Jump with Right held. At the second, press Grind in the air for the falling bar, or pop out again onto the low deck. | From the bar, hold Jump as the skin throws you. Take the high row and its life crate. This is the first half of the crystal move. |
| 1059 | 07 The anvils | Pop over steel and catch the rail again. Repeat over Nitro. The practice bar has a floor under it. | The first wood on each recatch tells you where to come down. |
| 1199 | 08 Inside the bass drum | Stay low across the pad and ride the hoop. Catch the curving bar back into the chase view. | Two stacks at the loop exit, then a switch and two rows on the bend. |
| 1414 | 09 Crosscurrent | Pick either rail around the rock. Both converge over a travelling drum. | The right rail has a switch and five outlines. |
| 1519 | 10 Canopy weave | Cut left and then right around the trunks. Line up the pad before the uphill grind. | Take the inside stacks. Pop into the three boxes above the rising rail and catch it again. This is the other half of the crystal move. |
| 1742 | 11 The water stair | Ride off the white ledge. Each drum swings a hoop upright. Catch the short rail through the first and the long rail through the second. | Both catches pay out on the rail. |
| 1945 | 12 The sounding bridge | The eight keys fold down in front of you. Charge across the long run-up beyond them for the 11 m leap. | Spin through the guard into the bridge's opening stack. |
| 2087 | 13 The twin falls | Climb through the fire heads, this time right then left. | Take the outer stacks. Leave the green pairs for the final switch. |
| 2199 | 14 Echo switch | Let the first rail run out onto a lower road or transfer. | Charge straight. Tap Right just before you release Jump at the red band, then grind the second rail through the row. |
| 2310 | 15 Last chorus | Chase the last bends uphill, left then right. | Spin at each blind side of the stone to clear the stack behind it. |
| 2444 | 16 Crown of the great drum | Drop onto the last skin, catch the lower rail and cross the first drum from above. | Both lines pass the green switch. It clears the Nitro you left behind. |

## The crystal

Start at the last checkpoint. From the lead-in rail look for the high rim between the two discs.
Ride off the end. Hold Jump before the board meets the orange skin, then hold Grind on the descent.
The higher throw puts you on the upper rail. Release Jump at the red band for a straight pop through
the crystal. Hold Grind again to take the falling rim to the bridge.

An ordinary rebound reaches the lower rail. Staying on the high rail without popping also takes
you home. The switch and gate work from either route. A miss into the water gives you the approach
again from the final checkpoint.

## Playtest routes

There are **144 boxes** on the main course, including 17 checkpoint boxes. The vault accounts for another
52. One ride through the main course can take all 144 and the crystal. A death between switches
restores their unbanked boxes. You can retry from the checkpoint. For the trial, steer left into
the clock at the start. The local gold, silver and bronze times are 1:38, 2:05 and 2:45.

These checks drive the game’s Player on the checked-in JSON. Use `--keys` to steer with digital
directions and `--late=6` to delay jumps, grinds, spins and rail transfers by a tenth of a second.
The driver uses the game's stick limits and rounding. It knows the turns of this version and
will need new marks after a layout edit.

```sh
node tools/tribal-run-greybox/bot.mjs
node tools/tribal-run-greybox/bot.mjs --all
node tools/tribal-run-greybox/bot.mjs --trial --keys --late=6
node tools/tribal-run-greybox/bot.mjs --from=2041 --pit
node tools/tribal-run-greybox/bot.mjs --from=2444 --miss-finish
node tools/tribal-run-greybox/bot.mjs --from=2444 --all --skip-pop
```

For a checkpoint test, add `--from=2444 --all --retry=2550`. The driver forces a death just after
the pickup, checks the crystal on respawn, then rides the lower rail to the gate.

## Editing

The [course JSON](../src/levels/tribal-run-greybox.json) is the editable source. Each component
occupies one line. Units are metres, Y is up, and the route runs north (−Z), east (+X), south (+Z)
and west (−X). The side gallery is the eastbound stretch. Keep the camera nodes ordered through
the overpass. The loop and the return bridge share an X coordinate but sit in different corridors.

The [construction sketch](../tools/tribal-run-greybox/layout.mjs) uses the geometry helpers in
`tools/ripcord-river-greybox/kit.mjs`. It reads neither campaign course. The game loads only the
JSON. Edit it directly or replace it with an export. The builder checks its last output before
writing and will stop at a hand edit. For experiments write to a separate file.

```sh
node tools/tribal-run-greybox/build.mjs /tmp/drumline.json
```

The [gameplay guide](GAMEPLAY_DESIGN_BIBLE.md) covers the box layer, board contacts, side pipes,
encounters and pacing. The [crystal guide](CRYSTAL_DESIGN_BIBLE.md) covers the approach, sighting
and recovery. A reviewer can use K and L to move between checkpoints in a normal playtest.
