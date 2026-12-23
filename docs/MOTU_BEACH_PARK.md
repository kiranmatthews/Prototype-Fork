# Motu Beach Invitational (Grey Box): the park

The waterfront of an island town, dressed for a skate competition. It has the scale and the toon light of the archived Shopify
Beach and Atlantis parks, and everything on it is drawn for Motu Beach. Open it with GREY BOX beside PLAY on the Island Map, in
the MENU's level picker, or at `/?playtest&level=motu-beach-invitational-greybox`.

It is a free-skate development park: no competition event, no campaign progress, no bonus room. The published park
([Jungle Cup](JUNGLE_CUP.md)) is untouched.

The first version of this park, a painted volcano with its fire running down to the sea, is kept as a level of its own, so that
things can be picked out of it: `/?playtest&level=motu-beach-volcano-greybox`, or right below this one in the picker. The editor
changes nothing in it. Parts copied there can be pasted into this park; where it does not have their paint, they show as plain
stone until another is chosen. [`src/levels/motu-beach-volcano/`](../src/levels/motu-beach-volcano/index.ts) holds its data, frozen, and
the drawing code only it needs; its first lines say what to delete when nothing more is wanted of it.

The park is code, not a JSON file: [`src/levels/motu-beach-park/`](../src/levels/motu-beach-park/park.ts), one file for each
district, drawn with the [park kit](PARK_KIT.md). Its output is ordinary level data, so the level editor opens it.

## The place

A town of middling size, well off, and at ease with it. When it rebuilt its waterfront (the storm channel down from the reservoir
on the hill, the old tidal baths, a forum, a promenade) its architects drew it together with the people who skate there. For most
of the year it is a public park. For one week each summer the baths are drained and the Motu Beach Invitational is held in them.

So there are two layers, and everything belongs to one of them:

- **What the town built** is made to stay: white concrete, limestone, granite, timber boardwalk, white pavilions with thin roofs,
  steel copings, lawns, hedges and palms, and the arena's stone stands. It has no signs of the event on it, but for the board on the
  score tower and the word over the road through the stands.
- **What the contest brought** leaves again: gantries, barriers, tents, flags in one colour, the media tower, light masts, a
  screen that says when the finals are, the finals' timber platform.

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
| **Left**: the storm channel | Ninety metres of gully from the west landing, round the Round Pool, into the baths | 30 m/s |
| **Ahead**: the spillway | Straight over the brink, 22 m down into the baths, the turtle in front | 30 m/s |
| **Right**: the flume | The reservoir's overflow, a banked left-hander to the first terrace, then the Big One: terrace, terrace, roll-in, street, arena | 27 m/s |
| **The Parade** | A paved way that runs dead straight from the lookout over three terraces, a bridge and a court to the forum. Every flight on it has stairs, hubbas and a rail in the middle, and a bank to the right | |

## The districts

| District | File | What stands there |
|---|---|---|
| **The lookout** | `lookout.ts`, `channels.ts`, `hill.ts` | The start gantry, seven metres past the brink, so that one drops in through it with the town under its beam. The reservoir, a round pond in a banked horseshoe, and behind its lip the Upper Walk with palms, seats and a café. West of the start the belvedere, where the riders are called. The spillway, the storm channel and the flume. The high road on its arches, a high wall on the outside of its bend, a row of Norfolk pines beside it. On the shore the band shell to ride round, and the fins, slabs of concrete that hold the hill. Villas in their gardens along its brow |
| **The terraces** | `terraces.ts` | Three walls. On the first ledge the garden terrace, slabs of stone among planting, with the Diving Stone that stands out over the wall; on the second the Spring, an old swimming pool. Three flights of stairs with handrails, hubbas and gap walls, and from the balcony down to the water one row of palms beside them. In the great wall under the second terrace the Gallery, three glazed bays; on that terrace a small square with trees. The Sea Loop, a road on arches over the surf |
| **The turtle** | `turtle.ts` | Fifty metres long, asleep in the baths. Its shore is a coping, its flippers are kickers, its shell is a dome to roll over |
| **The baths** | `baths.ts` | The outer bank, whose lip runs 680 m from the storm channel's mouth round the breakwater and the arena and back, 230 m of it in one piece; the Long Boat, a spine of timber in the shape of a boat; and the breakwater, a white shell that stands up into a wave with a barrel. On its sea side the Sun Steps go down to the water. Ladders, a lifeguard's chair and a sluice say what the place is for the rest of the year |
| **The street** | `street.ts` | The market, a stone platform under a folded canopy, with fruit on its tables. The footbridge on its two arched girders. The Long Grind from the terrace over the bridge to the forum's court. The undercroft with a walled quarter that nobody sees from the street, and the Loose End, 52 m of rail from the second terrace to the arena |
| **The forum** | `forum.ts` | The civic steps, two tiers of cut stone on two axes, seats, banks and quarters all round. The judges' pavilion over the arena, its seats empty. For the week: a stage of plywood and a screen |
| **The arena** | `arena.ts` | The finals. In the middle of its long wall the Crown, nine metres over the bed. A road goes on over it, through the grandstand and up to the viaduct. Stands with a hedge along their backs, the score tower with the town's clock, the podium, the Overpass (49 m of rail) |
| **The viaduct** | `viaduct.ts` | A road on arches behind the stands, whose parapet is one grind of 155 m, to the finals platform, plywood on scaffolding. Under it the beach and the shore break, and in three of its arches a café, boats for hire and a workshop for surfboards. Out in the sea the Rip, a ring of rail through the sea arch |
| **The west** | `west.ts` | A boardwalk from the high road to the pier, past the lifeguards' club, which stands on a timber porch over the beach with a terrace behind it. One rides through between the posts below, down the Slip to the sand, or off the Noserider, a springing deck fifteen metres long. A shade tree in a stone ring with the Lei (one coral rail) round it, a long seat, the west beach with its loungers and the lifeguards' tower |
| **The pier** | `pier.ts` | A timber pier on piles with a swell along its sea side. At its head lies the Floating Bowl, a white hull moored between four piles and ridden inside. One line, the String, runs 122 m from the beach steps over the swell's lip and a mooring rope to the hull's rail. An upturned boat to bank and grind on, a plank out over the water, the town's lamps along the side to the baths |

There is nobody in the park yet: the stands, the judges' seats and the podium are empty on purpose.

## The town

The park lies on a point in the middle of a bay, between two green capes, and the town runs round it from cape to cape. It is
drawn to be looked at from the park. Only the ends of its promenades, the beach and the yard by the quay touch ridden ground.

| Part | File | What stands there |
|---|---|---|
| **The ground** | `coast.ts` | The bay with its long beach and sea wall in the west, the quay and the mole in the east, 0.9 km of street round it, promenades, the ridge with its woods, the two capes. Everything else stands along its lines (`BEACH_WALL`, `QUAY`, `STREET`); `beside(...)` gives a place so many metres along one and so many off it |
| **The west town** | `westside.ts` | The promenade under Norfolk pines and palms, the hotel in the middle of a front of flats, loungers in rows, bathing cabins, the lighthouse on the cape. At its near end the visitors' entrance, and on a groyne in the bay the town's name |
| **The harbour** | `harbour.ts` | The marina behind its mole, a restaurant on piles, the harbour office, the ferry outside. Over the quay a row of old houses with one lane between them, two more streets of them above, the market hall, flats round the bend. At the quay's near end the contest's yard: white vans with tall aerials behind a fence |
| **The middle** | `centre.ts` | The town hall and its clock tower, a library, the street round the hill, houses up the valley |
| **The horizon** | `horizon.ts` | Other islands, yachts |

**Everything people use is 1.6 times its size in the world**, for the rider is 2.72 m tall: a storey is 4.4 to 4.8 m high, a door
3.4 m, a railing 1.65 m, a street lamp 8.6 m, a car 6.9 m long. Ledges, rails and stairs that are ridden keep the sizes the board
likes.

**What stands in many places is built once.** `props/stock.ts` holds the houses, flats, lamps, seats and parked cars of the
whole town. A district says where one stands (`site.town.stand('long villa', [x, y, z, faces])`), and each kind is built at the end
with all its places. The kits they come from are `props/street.ts` (what stands on a pavement), `props/houses.ts`,
`props/harbour.ts` (boats, cars, the sea front) and `props/contest.ts` (what comes on lorries for the week). What stands once has
its kits too: `props/buildings.ts` (the stands, the judges' pavilion, the score tower, the podium, the surf club), `props/beach.ts`
(rock, beds, the great tree, the lifeguards' tower), `props/green.ts` (the woods) and `props/town.ts` (the gantries, a flag, a barrier).

**Nobody gets lost in it.** The town's ground is marked `ward`: whoever comes down on it is taken back to where he last stood.

## The look

The toon light, its ink lines and its shadows are the renderer that draws the archived Shopify parks. Nothing else of theirs is
used: no texture, no model, no sign, no pattern, no colour scheme, no piece of their maps. `npm run check:motu-greybox` fails when
a file of the park names an asset file.

All its paints are in `src/motuBeachLook.ts`. **Every paint is one colour.** The only thing drawn on one is how it was made: the
joints of paving, the courses of cut stone, the boards of a deck, and on the baths' white walls the joints between two pours, which
run down from the lip every 4.8 metres: they show how a wall bends, and how fast one goes. There is no code for murals or
patterns in this park, on purpose. Painted steel, cloth and boards are smooth, without grain: so what the contest brought stands
apart from the concrete.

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
(`src/parkKit/letters.ts`): MOTU BEACH INVITATIONAL over the start, FINALS, the surf club's name. The boards say why nobody else
is here yet: OPEN PRACTICE, FINALS SAT 10:00.

**One sun, in the south-west, half way up the sky.** It stands behind the hill's shoulder, so the start looks down on a lit park, and
the shadows of palms and arches lie across the streets.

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
- Where a body is hollow and a rider could get in (a parapet, the foot of the portal, the kiosk's store), an unseen floor in it takes
  him back. Someone who moves such a body should move that floor with it.
