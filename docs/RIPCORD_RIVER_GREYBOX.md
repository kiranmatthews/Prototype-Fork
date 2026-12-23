# Ripcord River (Grey Box): the layout

A 2.5 km boulder chase in eleven scenes: out of a tunnel, down a dead city and its waterworks, over a waterfall and home
into a forest. Four chases, and between the second and the third the picture swings round to the side for a walk through a
water mill that is coming down. Play it at `/?playtest&level=ripcord-river-greybox`.

The data is [`src/levels/ripcord-river-greybox.json`](../src/levels/ripcord-river-greybox.json). Edit that file, by hand or
with the in-game editor. Each scene is an editor group.

## Colours

| Colour | Meaning |
|---|---|
| Sand, pale teal, cream, lilac | Road. Each scene has its own |
| Orange line or orange lip | Go here: a take-off, or the way up a pipe wall to the boxes |
| Yellow chevrons and yellow boards | The safe side; a rail to grind |
| Red edge | A gap begins |
| Darker blocks in the road's colour | In the way. A brush past slides off, a square hit throws him |
| Blue | Water: costs a life (in the cistern it is too shallow to matter) |
| Black ball with a cream band | The boulder. The band shows how fast it rolls |

## Scenes

Distances are along the road from where he starts.

| At | Scene | What happens there |
|---:|---|---|
| 0 m | 1 The throat | A timbered tunnel just wider than he is. Behind him the roof starts to come in. He leaves through the mouth of a stone face, and three seconds later the boulder comes out through the whole of it |
| 72 m | 2 The broken stair | Terraces a giant could climb, 3 to 5 m a step. Pieces of the face fly over his head and land in his way; a column topples; the road splits round a crevasse; two lintels drop |
| 430 m | 3 The keystone hall | The boulder jams in a round gate. First checkpoint |
| 476 m | 4 The cistern | A quiet pipe to learn on, with no boulder: an orange line climbs the wall under a row of hanging boxes |
| 614 m | 5 The spillway | The boulder comes over the dam. A pipe, a run of baffles, a second pipe on the other side, then a long bend under arches that fall behind him |
| 1,104 m | 6 The mill | On foot, seen from the side: see below |
| 1,456 m | 7 The aqueduct | A white road in the sky with pieces missing. A second boulder drops through it ahead of him, spans fall behind, a watch tower comes down across the road |
| 1,826 m | 8 The sluice house | Three gates drop behind him, one after another. A checkpoint and the bonus pad |
| 1,888 m | 9 The flood gorge | The sluice house bursts and the river follows the boulder down. Banks to carve, a drift log to hop, a great tree that falls across just over his head |
| 2,160 m | 10 The brink | Two stone giants over a waterfall. A fallen tree carries him across, and goes down behind him piece by piece. The boulder does not follow |
| 2,312 m | 11 The grove | The log runs into the forest and the picture comes round behind him. A sleeping stone face, the twin of the first one, holds the gate |

### In the mill

| At | What happens |
|---:|---|
| 0 m | A colonnade goes over like dominoes, and its last column falls across the gap he has to cross |
| 125 m | The boulder rolls along the gallery over his head |
| 165 m | He goes down with a floor that gives way; the undercroft has three stamps on one shaft, and planks that crumble |
| 228 m | A water wheel lifts him 12 m. The crystal hangs off it, for whoever stays aboard past the top |
| 265 m | The floors drop under him one by one; at the end the back wall falls outward and shows the valley |

## The chases

The lens flies ahead of him and looks back, so he always runs toward it with **Down**. It is one continuous camera: the shots
are keyframes on the road (`boulderChase.shots`), and it never cuts.

| Chase | Boulder | Starts behind him | What it asks |
|---|---:|---:|---|
| Broken stair | 22.4 m/s | 46 m | Drop, weave, bound |
| Spillway | 25 m/s | 46 m | Carve; the pipes are for the boxes |
| Aqueduct | 23.9 m/s | 56 m | Leap |
| Flood gorge | 24.3 m/s | 52 m | Carve and hop |

A board at full speed does 23 to 25 m/s on the flat and up to 29 downhill. The boulder keeps one pace through a chase, never waits
and never hurries.

## Rules the layout keeps

- **Close the road, then show the place.** Tunnel, then the whole valley. Hall, then the dam. Mill, then the sky road.
- **Each scene has one verb**, its own colour and its own way of coming down.
- **One mistake is not the end.** A full stop costs about 36 m of the lead and a fall about 40 m, so every chase starts with more
  than that. It is the end just before a gap, where he has no speed for it, or when a second one follows soon.
- **Nothing in the way without a second's warning**, never more than 3 m to steer for it, 6 m of straight road before a
  take-off and 14 m of empty road after it.
- **A pipe exists for its boxes.** The orange line on the ground says where to ride up; the boxes hang where only a hang on the
  coping reaches. The clean road past them is as quick.
- **The camera never goes through anything**, and nothing solid stands between it and him for more than a moment.
- **It comes down behind him.** What he set off stays fallen after a death; what the boulder broke is whole again from where it
  waits.

## Set pieces are data

Nothing here is scripted in code. `cue`, `turning`, `boulderChase.releases`, `shots` and the rest are fields any level can use:
see [LEVEL_FILE_FORMAT.md](LEVEL_FILE_FORMAT.md#set-pieces-and-directed-chases).

## Tools

```bash
node tools/ripcord-river-greybox/bot.mjs
```

A scripted rider rides the whole course with the real `Player` and `Level`, by input alone. `--pipes` takes the box lines,
`--from=1956` starts at a station, `--stop=1600` brings him to a dead stop there, `--kill=300,900` ends his life at those stations to
test the restarts. It follows the line and the jumps noted in the sections, so it stops matching once the JSON is edited by hand.
Stations are metres along the road; he starts at 62.

`build.mjs` wrote the first version of the JSON from `sections/`. It refuses to overwrite a file edited since then.
