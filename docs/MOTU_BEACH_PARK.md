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

The fourth way is **the Procession**: a band of dark basalt that runs dead straight from the rim over three terraces, a bridge
and a court to the temple. Every flight on it has stairs, hubbas and a rail in the middle, and a bank to the right.

## The lines

[`tools/motu-beach-lines.mjs`](../tools/motu-beach-lines.mjs) holds the named lines. A bot rides them on the real player and the
real level:

```bash
npm run check:motu-greybox
```

```bash
node tools/test-motu-beach-greybox.mjs --lines "big one"
```

`--film out.json 1` writes the chase camera's view of the ridden lines, one every second.

