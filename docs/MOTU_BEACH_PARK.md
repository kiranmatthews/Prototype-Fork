# Motu Beach Invitational (Grey Box): the park

The waterfront of an island town, dressed for a skate competition. It has the scale and the toon light of the archived Shopify
Beach and Atlantis parks, and everything on it is drawn for Motu Beach. Open it with GREY BOX beside PLAY on the Island Map, in
the MENU's level picker, or at `/?playtest&level=motu-beach-invitational-greybox`.

It is a free-skate development park: no competition event, no campaign progress, no bonus room. The published park
([Jungle Cup](JUNGLE_CUP.md)) is untouched.

The park is code, not a JSON file: [`src/levels/motu-beach-park/`](../src/levels/motu-beach-park/park.ts), one file for each
district, drawn with the [park kit](PARK_KIT.md). Its output is ordinary level data, so the level editor opens it.

## The place

A town of middling size, well off, and at ease with it. When it rebuilt its waterfront (the storm channel down from the reservoir
on the hill, the old tidal baths, a forum, a promenade) its architects drew it together with the people who skate there. For most
of the year it is a public park. For one week each summer the baths are drained and the Motu Beach Invitational is held in them.

So there are two layers, and everything belongs to one of them:

- **What the town built** is made to stay: white concrete, limestone, granite, timber boardwalk, white pavilions with thin roofs,
  steel copings, lawns, hedges and palms. It has no signs of the event on it.
- **What the contest brought** leaves again: gantries, stands, barriers, tents, flags in one colour, the score board, the
  finals' timber platform.

It is not a theme park. Nothing is dressed up as something else, and there are no murals, stickers, patterns or mascots. The
turtle is a bowl in the shape of a turtle, and nothing else says so.

## The figure

**Water comes down from the hill, runs through the baths round the turtle and round the forum, and meets the sea at a breakwater
drawn like a wave.**

That sentence is the plan. The start is on the lookout in the south, 22 m up. The baths' bowls and vert walls make a figure of
eight through the park.

**Water cuts, hands build.** What lies under the street follows the water and has no straight line in it. What stands on the
street is built: straight edges, slabs, stairs, terraces, all square to one of a few great directions.

| Level | Height | What is there |
|---|---:|---|
| Lookout | 22.4 m | The start, beside the reservoir |
| West landing | 19.2 m | Where the storm channel begins and the high road ends |
| First terrace | 16 m | |
| Second terrace, viaduct, finals platform | 9.6 m | |
| Forum | 6.4 m | The court at the head of the civic steps |
| East street, lower court, finals deck, pier | 3.2 m | |
| West plaza | 0 m | |
| Bed of the baths | −3.2 m | |
| Sea | −4.4 m | |

X is east and north is −Z. The origin lies between the turtle and the arena.

## The ways down

| Way | Where | Speed at its foot |
|---|---|---:|
| **Left**: the storm channel | A hundred metres of gully from the west landing, round the Round Pool, into the baths | 30 m/s |
| **Ahead**: the spillway | Straight over the brink, 22 m down into the baths, the turtle in front | 30 m/s |
| **Right**: the flume | The reservoir's overflow, a banked left-hander to the first terrace, then the Big One: terrace, terrace, roll-in, street, arena | 27 m/s |
| **The Parade** | A paved way that runs dead straight from the lookout over three terraces, a bridge and a court to the forum. Every flight on it has stairs, hubbas and a rail in the middle, and a bank to the right | |

## The districts

| District | File | What stands there |
|---|---|---|
| **The lookout** | `lookout.ts`, `channels.ts`, `hill.ts` | The start gantry on a paved court. The reservoir, a round pond in a banked horseshoe. The spillway, the storm channel and the flume. The high road on its arches, with a high wall on the outside of its bend. At the channel's bend the band shell to ride round, and the fins, a wall of concrete blades. Behind it all the hill and its houses |
| **The terraces** | `terraces.ts` | Three walls, planters, a pool block to ride round. Three flights of stairs with handrails, hubbas and gap walls. The Loose End, 52 m of rail from the second terrace to the arena. The Sea Loop, a road on arches over the surf |
| **The turtle** | `turtle.ts` | Fifty metres long, asleep in the baths. Its shore is a coping, its flippers are kickers, its shell is a dome to roll over |
| **The baths** | `baths.ts` | The outer bank, one lip of 230 m from the storm channel's mouth to the breakwater and back; and the breakwater, a white shell that stands up into a wave with a barrel |
| **The street** | `street.ts` | Market street under a folded canopy, planters, the long grind from the terrace over the bridge to the forum's court. A pool block, and the undercroft beneath it all |
| **The forum** | `forum.ts` | The civic steps, seats and a stage, banks and quarters all round. The judges' pavilion over the arena, its seats empty |
| **The arena** | `arena.ts` | The finals. In the middle of its long wall the Crown, nine metres over the bed. A road goes on over it, through the grandstand and up to the viaduct. Stands, the score tower with the town's clock, the podium, the Overpass (49 m of rail) |
| **The viaduct** | `viaduct.ts` | A road on arches behind the stands, whose parapet is one grind of 155 m, to the finals platform in timber. Under it the beach and the shore break. Out in the sea the Rip, a ring of rail through the sea arch |
| **The west** | `west.ts` | The surf club on its porch, which ends in the Noserider, a springing deck fifteen metres long, with a dune to land on. The slip, the lifeguard's tower, the great tree with the Lei round it, a long seat |
| **The pier** | `pier.ts` | A stem, a quay and a wooden ship on the slip, ridden inside. One line, the String, runs 143 m from the beach steps round the ship's rail |

There is nobody in the park yet: the stands, the judges' seats and the podium are empty on purpose.

## The look

The toon light, its ink lines and its shadows are the renderer that draws the archived Shopify parks. Nothing else of theirs is
used: no texture, no model, no sign, no pattern, no colour scheme, no piece of their maps. `npm run check:motu-greybox` fails when
a file of the park names an asset file.

All its paints are in `src/motuBeachLook.ts`. **Every paint is one colour.** The only thing drawn on one is how it was made: the
joints of paving, the courses of cut stone, the boards of a deck. There is no code for murals or patterns in this park, on
purpose.

Each material has one use, which is how the ground is read at speed:

| Material | Where |
|---|---|
| Warm limestone in large slabs | Where people stand and walk: squares, terraces, roads |
| Smooth white concrete | Where the ground curves up and is ridden: banks, bowls, channels |
| Sea-glass green | Where the baths' water lay. One line of blue tiles runs under each coping |
| Granite | The Parade, the one great way |
| Timber | Boardwalk, pier, seats, the finals platform |
| White, glass | Pavilions, gantries, roofs |
| Coral | Bars to grind, and little else |

**Lettering is built, not painted.** A sign is a row of plain letters that stand out of what carries them
(`src/parkKit/letters.ts`): MOTU BEACH INVITATIONAL over the start, FINALS, the score board, the surf club's name.

**One low sun, from the south-south-west.** It stands behind the hill's shoulder, so the start looks down on a lit park, and long
shadows of palms and arches lie across the streets.

## The lines

[`tools/motu-beach-lines.mjs`](../tools/motu-beach-lines.mjs) holds the ten lines through the whole park,
[`tools/motu-beach-district-lines.mjs`](../tools/motu-beach-district-lines.mjs) the 98 of the districts. A bot rides them on the
real player and the real level:

```bash
npm run check:motu-greybox
```

```bash
node tools/test-motu-beach-greybox.mjs --lines "big one"
```

```bash
node tools/test-motu-beach-greybox.mjs --district pier
```

`--film out.json 1` writes the chase camera's view of the ridden lines, one every second.

The check also swims ashore from several sides, falls into the reservoir, goes under the land, and measures the ground: cracks,
holes, traps, trip wires, surfaces that flicker or are seen from behind.

## Good to know

- An edit made in the browser before this park existed hides it no longer: the game keeps that edit as a level of its own,
  *Old Motu Beach Invitational*. If the new park is edited in the browser and should come back as published, use *restore
  original* in the PROJECT panel.
- Its data has to fit what a browser can store for an edited copy: 4.5 million characters is the limit the check enforces.
- Whoever falls into the reservoir or gets under the land is put back where he last stood. In the sea he swims; beaches, steps and
  slips lead out of it on every side.
- An earlier version of this park was a painted volcano with murals and lava. It is commit `f00fee0c`, kept in the history for the
  theme park that is to come.
