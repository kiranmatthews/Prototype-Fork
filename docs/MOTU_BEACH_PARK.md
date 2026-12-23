# Motu Beach Invitational (Grey Box): the park

A whole competition park on a volcanic island, in the scale and the toon light of the archived Shopify Beach and Atlantis
parks, with everything on it drawn for Motu Beach. Open it with GREY BOX beside PLAY on the Island Map, in the MENU's level
picker, or at `/?playtest&level=motu-beach-invitational-greybox`.

It is a free-skate development park: no competition event, no campaign progress, no bonus room. The published park
([Jungle Cup](JUNGLE_CUP.md)) is untouched.

The park is code, not a JSON file: [`src/levels/motu-beach-park/`](../src/levels/motu-beach-park/park.ts), one file for each
district, drawn with the [park kit](PARK_KIT.md). Its output is ordinary level data, so the level editor opens it.

## The figure

**Fire comes down the mountain, runs as a river round the turtle and round the temple, and leaves the island as a wave.**

That sentence is the plan. The start is on the crater's rim in the south, 22 m up. A river bed of bowls and vert walls makes a
figure of eight through the island. In the north it goes out under a breaking wave.

**Water cuts, hands build.** What lies under the street is cut by water and has no straight line in it. What stands on the
street is built: straight edges, slabs, stairs, terraces, all square to one of a few great directions.

| Level | Height | What is there |
|---|---:|---|
| Rim | 22.4 m | The start, on the island's emblem |
| West landing | 19.2 m | Where the lava snake begins and the high road ends |
| First terrace | 16 m | |
| Second terrace, gallery, finals platform | 9.6 m | |
| Temple | 6.4 m | The top of the marae |
| East street, high court, finals deck, pier | 3.2 m | |
| West plaza, lower court | 0 m | |
| River bed | −3.2 m | |
| Sea | −4.4 m | |

X is east and north is −Z. The origin lies between the lagoon and the arena.

## Three streams

He stands on the emblem and three painted streams begin under his feet.

| Stream | Where | Speed at its foot |
|---|---|---:|
| **Fire, left**: the snake | A hundred metres of lava gully from the west landing, round the Kettle, into the lagoon | 30 m/s |
| **Fire, ahead**: the tongue | Straight over the brink, 22 m down into the lagoon, the turtle in front of him | 30 m/s |
| **Water, right**: the flume | A banked left-hander to the first terrace, then the Big One: terrace, terrace, roll-in, street, arena | 27 m/s |

The paint goes where the rider goes. The fire runs down both gullies in arms that part and meet, and out in round lobes over the
lagoon's bed. The warm water crosses the terraces and the street to the arena. In the north-east what falls from the finals'
platform washes out over the river's bed.

The fourth way is **the Procession**: a band of dark basalt that runs dead straight from the rim over three terraces, a bridge
and a court to the temple. Every flight on it has stairs, hubbas and a rail in the middle, and a bank to the right.

## The districts

| District | File | What stands there |
|---|---|---|
| **The rim** | `rim.ts`, `fire.ts`, `lava.ts`, `volcano.ts` | The mountain with its eyes and three runs of lava. In the broken crater the Ring of Fire, a banked horseshoe round a lake of lava. The start gate, the fire watcher, the High road on its arches with the High Wall on the outside of its bend, and the Channel that throws one from the road into the snake. At the snake's bend the Hearth: a clam to ride round and the Organ, a wall of basalt columns |
| **The terraces** | `terraces.ts` | Three walls, painted as lava, sun and coral. The Fire Garden, the Diving Stone over the wall, the Hot Spring to ride round. Three flights of stairs with handrails, hubbas and gap walls. The Sea Loop, a road on arches over the surf |
| **The great turtle** | `honu.ts` | The Great Honu, fifty metres long, asleep in the lagoon. Its shore is a coping, its flippers are kickers, its shell is a dome to roll over |
| **The river** | `river.ts` | The river's outer bank, a 230 m lip from the snake's mouth to the wave and back, and the Break: the wave that its northern bank stands up into, with a barrel |
| **The street** | `street.ts` | The Prow, a planted wedge. The Market under its folded canopy. The Long Grind from the terrace over the bridge to the temple's court. The Keyhole, a pool block, and the Undercroft beneath it all |
| **The temple** | `marae.ts` | A stepped marae: the Double (two flights in one line), seats and a stage for the giant, the judges' house with its three empty seats, banks and quarters all round |
| **The arena** | `arena.ts` | The finals. The river has thrown up the Crown, nine metres over its bed; the Royal Road goes on over it, through the grandstand and up to the gallery. Stands for the crowd, the score tower, the podium, the Long Ledge |
| **The gallery** | `gallery.ts` | An aqueduct behind the stands that swells like a set of waves and breaks as a timber wave round the finals platform. Its parapet is one grind of 155 m. Under it the beach, and the Shore Break: the last wave of the set |
| **The west** | `west.ts` | The surf club on stilts. The porch ends in the Noserider, a board fifteen metres long, with a dune to land on. The Slip, the lifeguard's lookout, a banyan, a long seat |
| **The pier** | `pier.ts` | A stem, a quay and a ship that hangs in sheerlegs and is ridden inside. One coral line, the String, runs 143 m from the beach steps round the ship's rail |

There is nobody in the park yet: the stands, the judges' seats and the podium are empty on purpose.

## The look

The toon light, its ink lines and its shadows are the renderer that draws the archived Shopify parks. Nothing else of theirs is
used: no texture, no model, no sign, no pattern, no colour scheme, no piece of their maps. Every paint, picture, plant and cloud
here is drawn by code, and `npm run check:motu-greybox` fails when a file of the park names an asset file.

| What | Where |
|---|---|
| Paints, cloths, sky, sea, palms | `src/motuBeachLook.ts` |
| Signs, murals, marks on the ground | `src/motuBeachPictures.ts` |
| Patterns | `src/toonPatterns.ts` |

**Colour says where he is.** Fire is basalt, ember and lava in facets. The river and its shores are lagoon blue with fish scales,
under a row of shark's teeth. The hands' work is pale stone and cream boards. The sun's side has coral, yellow and half suns,
the wave's side teal and foam.

**One low sun, from the south-south-west.** It stands behind the mountain's shoulder, so the start looks down on a lit island
and long shadows of palms and arches lie across the streets.

## The lines

[`tools/motu-beach-lines.mjs`](../tools/motu-beach-lines.mjs) holds the ten lines through the whole park,
[`tools/motu-beach-district-lines.mjs`](../tools/motu-beach-district-lines.mjs) those of the districts. A bot rides them on the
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

The check also swims ashore from several sides, falls into the fire, goes under the land, and measures the ground: cracks, holes,
traps, trip wires, surfaces that flicker or are seen from behind.

## Good to know

- An edit made in the browser before this park existed hides it no longer: the game keeps that edit as a level of its own,
  *Old Motu Beach Invitational*. If the new park is edited in the browser and should come back as published, use *restore
  original* in the PROJECT panel.
- Its data is close to what a browser can store for an edited copy (4.5 million characters is the limit the check enforces).
  Whoever adds much takes something away.
- Whoever falls into the fire or gets under the land is put back where he last stood. In the sea he swims; beaches, steps and
  slips lead out of it on every side.
