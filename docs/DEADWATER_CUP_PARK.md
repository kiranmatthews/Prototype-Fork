# Deadwater Cup (Grey Box): the park

A pleasure pier that burnt years ago, and what its skaters have made of it. It has the scale and the toon light of the
[Motu Beach park](MOTU_BEACH_PARK.md), and everything on it is drawn for Deadwater. Open it with GREY BOX beside PLAY on the Island
Map, in the MENU's level picker, or at `/?playtest&level=deadwater-cup-greybox`.

It is a free-skate development park: no competition event, no campaign progress, no bonus room. The published park
([Deadwater Cup](DEADWATER_CUP.md)) is untouched. *Deadwater Park (Grey Box)*, which stands near it in the picker, is another level: the
[downhill run](DEADWATER_PARK_GREYBOX.md).

The park is code, not a JSON file: [`src/levels/deadwater-cup-park/`](../src/levels/deadwater-cup-park/park.ts), one file for each
district, drawn with the [park kit](PARK_KIT.md). Its output is ordinary level data, so the level editor opens it.

## The place

The two references are the derelict pier in *Lords of Dogtown* (Pacific Ocean Park, Santa Monica) and the island park of the
first *Scooby-Doo* film. One is black timber over grey water with kids surfing between the piles; the other is a haunted funfair painted
like a sweet shop. Deadwater is the place where both are true.

It was built between 1926 and 1958, closed, and burnt. **The fire was long ago.** Nothing burns, smokes or glows: what it left is cold,
char gone silver in salt and sun. Since then it has belonged to gulls, weeds, a few of the dead, and whoever brought a board and plywood.

So there are three layers, and everything belongs to one of them:

- **What the park built**: sea-green and white timber, a kraken of plaster, a purple castle. Flaked, crooked, a piece missing.
- **What the fire took**: the seaward half. Ribs, gaps, ragged ends, things that lean and things that lie where they fell.
- **What the skaters built**: fresh plywood, brass pipe, bed sheets with lettering, a string of bulbs. It is the only clean thing, and it is
  always a way to go.

Everything is a joke somebody made: the park's owners, the skaters, or the dead.

## The figure

**A kraken lies in the pier with an arm round every ride, and the old coaster runs round it like the rim round a coin.**

That sentence is the plan. The kraken's head is the pool under the first hill; seven of its arms are gullies that lead to the rides. It
has eight arms. From the start one counts nine. The ninth stands out of the sea behind the burnt ballroom, and it moves.

| Level | Height | What is there |
|---|---:|---|
| Crest | 24 m | The start, in the mouth of the sea serpent |
| Finals platform | 10.5 m | On the crown of the Serpent's first hump |
| Castle walls | 8.4 m | The walk round the castle |
| Pier, promenade | 0 m | |
| Bed of the kraken | −3 to −4.8 m | |
| The pier's head | −4.3 to −0.5 m | It has gone down on its piles and leans towards the shore, like a stage. The bowl under its dance floor: −7.6 m |
| Landing stage | −9.1 m | |
| The road below | −7.4 to −9.1 m | From the Well down to the landing stage |
| Sea | −10.4 m | |

X is east and north is −Z. The origin lies at the root of the kraken's two longest arms.

**It gets worse towards the sea.** South of z = 0 it is only old, but for a singed carousel. North of it things are singed, then charred, and beyond the gap
where the pier broke in two nothing is sound but the ply. (Loose boards and things that fall there are everywhere: the first barricade to burst stands some six seconds after the start.)

## The districts

| District | File | What stands there |
|---|---|---|
| **The hill** | `hill.ts`, `serpents-head.ts` | The crest with the start in the serpent's mouth, its tongue the first hill (13 m wide, 40°, TOO LATE painted on it). The crutch that props the serpent up, and comes down beside whoever passes. The lift hill on the serpent's back behind a barricade that says OUT OF ORDER. The Exit, two flights of stairs with one handrail of 72 m, and COME AGAIN for whoever is too fast for its bend. The promenade with the skaters' camp. And one of the three rides that still turn (the others are the carousel and Mrs Squid): a wheel of eight tubs that lifts a rider from the promenade back up to the crest in 14 seconds |
| **The kraken** | `kraken.ts` | The pool: 912 m of lip, walls of 3 to 4.8 m, eyes that follow whoever rides by, a smirk with a gold tooth. Between the arms islands of deck: a giant's chess, a graveyard of boards, a scoreboard (BITE 41, US 9), a jump over the Bite |
| **Low tide** | `below.ts` | The beach under the pier, the kraken's red belly overhead like a ship's hull. The sea wall as a quarter 6.6 m high, the road below, a banana train ground from its driver to its last car, a storm drain with cave paintings (NOTHING IN HERE), a bowl dug into the sand, half a ship, the landing stage with its blowhole. The Low Walk along the tide, whose four spans fall behind the rider. A grand piano on a rope over the road, which comes down in front of him and is a ramp. UP, with an arrow to the nearest stairs, is sprayed on the sea wall where one lands |
| **The Sea Circus** | `circus.ts`, `circus-cast.ts` | The finals: platform, roll-in, kicker, through a swinging hoop between two plaster dolphins, over a shark, on to a wall of 9.2 m under the judges' chairs. Stands with a painted audience, a gallery whose burnt half falls away behind the rider, the carousel |
| **The Sea Serpent** | `serpent.ts` | The old coaster, 6 m wide with guard boards to grind: out over the sea across six rotten spans, through KEEP OUT into the ballroom, and home past the castle. Under the rotten spans the low road, ply on oil drums, for whoever went through them. The last train, still hanging on a burnt hill. The Skyway, one wire of 233 m from the start to the ship |
| **The midway** | `midway.ts` | A leaning street of games in which the rider is the ball. A duck shoot to grind, a bridge over the kraken's arm, a street that sags, a house front that comes down across it when somebody rides down the Exit, over whoever stands before it, except on the painted cross. Behind it the Well, seven metres down, with a target to ride |
| **The Castle of Fear** | `castle.ts` | In over the tongue, past teeth that bite, into a round blue hall: up the Winding to the walls, through the red door, down a trapdoor marked SAFE, or down stairs that turn into a slide. The witch's tower that comes down across the street and is a way up from then on |
| **The Bite** | `bite.ts` | Where the fire broke the pier in two: 28 m of water and five ways over it. The burnt wheel that falls across it and is a ring road from then on, the leap, the chute and the slab, rafts, a rope bridge that does not hold. Mrs Squid, who still turns |
| **The pier's head** | `pierhead.ts` | The burnt ballroom: black ribs, half a plaster clam, a dance floor that gives way over a bowl of ply. The ninth arm comes down every fifteen seconds and is a road to the Flying Dutchman while it lies: half a pipe down her deck, through the sea, and up her bow. The Twin, a wheel that fell years ago and is a ring road. The Circuit, which the skaters race on: out of the hall, round the Twin, behind the clam, round the mast and in again |
| **The town** | `town.ts`, `props/town.ts` | The road behind the promenade, the coast on both sides, the horizon. It is only looked at; its ground takes whoever steps on it back |

`props/` holds what stands in many places; each kind is built once at the end with all its places (`site.props.stand(LAMP, [x, y, z, faces, size])`).
`works.ts` holds what several districts are made of: arms of plaster, the coaster's track on its trestle, broken edges. **`lines.ts` holds every curve on
which two districts meet.** Whoever moves one moves both sides.

## What gives way, moves and hurts

The rules are in [PARK_KIT.md](PARK_KIT.md#what-gives-way-moves-and-hurts). In this park they follow one law: **read it before, be thrilled during, use
it after.** Almost everything that falls is a line from then on. Whatever drops him drops him on to one; only under the rope bridge over the Bite there is nothing but the sea.

- **Pale, crooked single boards will not hold.** Every third of them drops out ahead of him. With X, or a hop at their edge, he is over the rest; slowly he goes through.
- **What is going to come down leans, creaks or trembles first.** Six large things do: the crutch under the serpent at the start, the house front, the witch's tower, the wheel over the Bite, the piano, and the last train.
- **Hazards have a rhythm one can learn**: the castle's jaw (4.5 s), the ninth arm (15 s), the chandelier, the hoop, the diving bell, the blowholes.
- Nobody dies of any of it. He is knocked off his board, thrown or dropped, and gets up where he can ride again.
- All of it comes back by itself, in ghost green, when he is some way off. A new start puts everything back at once.

## The look

The toon light, its ink lines and its shadows are the same renderer as Motu Beach's. All paints are in `src/deadwaterLook.ts`. Nothing is a picture: no
texture, no model, no sign from anywhere else. The check fails when a file of the park names an asset file.

**What burnt is told by a map, not by its paint.** `BURNS` (lines.ts) says how badly each place burnt, and whatever stands there is singed, charred or
coal, in whatever paint. What is newer than the fire says so in the look (`since(...)`): plywood, sheets, loose boards, weed.

Each colour has one use, which is how the park is read at speed:

| Colour | Means |
|---|---|
| Fresh plywood | A line. Follow it |
| Brass yellow | Ground on |
| Pale crooked boards | Loose |
| Raspberry | The kraken, and only the kraken |
| Purple | The castle, and only the castle |
| Sea-green and white | What the park built |
| Black and silver | Burnt long ago |
| Ghost green | The dead put it there |
| Warm yellow light | Somebody is home: a bulb of the skaters', a lamp, a lit eye |

**One sun, low in the west.** It is late afternoon for ever. Shadows run across the pier, and the light comes in under it.

## The lines

[`tools/deadwater-cup-lines/main.mjs`](../tools/deadwater-cup-lines/main.mjs) holds the lines through the whole park, the files beside it those of each
district. A bot rides them on the real player and the real level:

```bash
npm run check:deadwater-cup-greybox
```

```bash
node tools/test-deadwater-cup-greybox.mjs --lines "ninth arm"
```

```bash
node tools/test-deadwater-cup-greybox.mjs --district bite
```

```bash
node tools/test-deadwater-cup-greybox.mjs --breaks
```

`--district all` rides every one of them. `--breaks` puts a rider on everything he can stand on that gives way or moves and sees that he gets away from it,
sends him into everything that bursts and sees that it does, and names what it could not try (eyes, mostly). `--film out.json 1` writes the chase camera's view of the ridden lines,
one every second.

The check also measures the ground (holes, traps, trip wires, surfaces that flicker or are seen from behind), swims out of the sea at the beach and
at the ruin, and fails when anything in the look is named after fire. What it finds and is meant stands in its lists `MEANT`, `HANGS` and `TURNED`, with the reason.

## Good to know

- The way back up is the wheel on the promenade, behind the start: ride or walk in under a tub, and it takes him up. The lift hill works too, by pushing alone.
- Whoever falls into the sea swims. The beach, slips of ply on both sides of the landing stage, two planks up to the pier's head, the float and the ship's break lead out of it.
- An edited copy is kept packed in the browser: this park's data is five million characters, and takes about a seventh of that.
- The ninth arm, the jaw and the blowholes run by the level's clock, which begins at the start. A rider who drops in at once finds the arm lying when he gets there.
