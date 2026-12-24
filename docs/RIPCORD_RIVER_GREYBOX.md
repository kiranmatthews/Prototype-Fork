# Ripcord River (Grey Box): the layout

A 2.6 km ride in eleven scenes: out of a tunnel, down a dead city and its waterworks, over a waterfall and home into a
forest. Four boulder chases, and between the second and the third the picture swings round to the side for a run through a
water mill that is coming down. Play it at `/?playtest&level=ripcord-river-greybox`.

The data is [`src/levels/ripcord-river-greybox.json`](../src/levels/ripcord-river-greybox.json). Edit that file, by hand or
with the in-game editor. Each scene is an editor group.

An edit of the earlier copy that a browser still keeps moves aside as a level of its own, *Old Ripcord River*. It would hide
this one otherwise. An edit of this layout stays where it is.

## Colours

| Colour | Meaning |
|---|---|
| Sand, pale teal, cream, ivory, pale stone, heartwood, moss | Road |
| Red edge, red bars | Hop it: a gap begins, or something low lies across the way. He lets go of Jump at the last bar. In a pipe the red bars say the same: let go here for the upper row of boxes. Red boards in the mill give way under him |
| White edge | A ledge down. He rides straight off it; there is nothing to press |
| Orange | It throws him: ramps and kickers. An orange line up the wall of a pipe is the way to its boxes |
| Yellow | Chevrons and lines point to the way round. Yellow bars can be ground, yellow boards and buckets carry him |
| Dark stone | In the way. A brush past slides off, a square hit throws him |
| Blue | Water. It costs a life, except in the cistern, where it is shallow |
| Dark ball with a cream band | The boulder. The band shows how fast it rolls |

## Scenes

Distances are along the road from where he starts.

| At | Scene | What happens there |
|---:|---|---|
| 0 m | 1 The throat | A timbered tunnel just wider than he is. Its props go one after another behind him. He leaves through the mouth of a stone face, and two seconds later the boulder comes out through the whole of it |
| 72 m | 2 The broken stair | Terraces a giant could climb, 3 to 5 m a step. Pieces of the face fly over his head and land in his way; a column topples; the road splits round a crevasse with a low wall across both banks. A rail runs down the right-hand wall, over all the stairs |
| 430 m | 3 The keystone hall | The boulder jams in a round gate. First checkpoint |
| 476 m | 4 The cistern | A pipe to learn on, and no boulder: a slab shuts the door behind him. Then its roof breaks and the boulder goes over his head, bay by bay |
| 614 m | 5 The spillway | The dam breaks from the middle outward and the boulder comes over it. A pipe with a pier in it, two rows of baffles, a drop, a second pipe with a fin in it and another behind it, then a banked bend while pipe rings drop over the road |
| 1,104 m | 6 The mill | On foot, seen from the side: see below |
| 1,456 m | 7 The aqueduct | A road in the sky with pieces missing. A span folds up under him, a second boulder comes through the deck ahead of him, the longest span falls and leaves a water pipe to ride. In the bend the half of the road he is on breaks off, and he has to cross over; a watch tower comes down behind him |
| 1,826 m | 8 The sluice house | Three gates come down behind him, one after another, and the last one bulges. Checkpoint and bonus pad |
| 1,888 m | 9 The flood gorge | The wall behind him bursts and the river comes down, wall to wall, with the boulder in it. Banks to carve, two ledges, a drift log and a gap to hop |
| 2,160 m | 10 The brink | A great tree falls across a waterfall between two stone giants and is the way on. The river and the boulder go over the edge behind him, a giant topples, and the trunk goes down piece by piece. The picture comes round behind him |
| 2,312 m | 11 The grove | Home into the forest: under the trees, over a crest, through a hollow giant with the last pipe inside, off a mossy bank over a brook, past a fallen tree, through a split stone. A sleeping stone face, the twin of the first one, holds the gate |

### In the mill

| At | What happens |
|---:|---|
| 0 m | The gate shuts behind him, and a colonnade falls, always the next column ahead of him. A beam comes down through the loft, and a loading bridge drops from its hoist and is the way up |
| 85 m | The gallery, with a checkpoint. A stone breaks a hole into it. A giant column falls across the gap of 22 m behind it and is the bridge; one drum of it is missing. The second boulder passes on the aqueduct behind |
| 162 m | The floor breaks and he goes down with it. The undercroft has three stamps on one shaft |
| 228 m | A water wheel 25 m across lifts him in its yellow buckets, a turn in 15 s. The crystal lies on a stone above the wheel |
| 259 m | Red floors drop under him one by one. The back wall falls outward and shows the valley, and a loose wheel rolls through the hall and tears out the end wall |

**The crystal:** in the last second before the top, jump back off the bucket (twice) onto the small hanging stone, then across to
the big one. A step off its far end comes down on the gallery. Whoever stays aboard past the top walks on along the gallery without it.

The eight buckets (`speed` −0.42) and the wheel (`turning.speed` −24.06°/s) belong together: a new pace has to be set for all nine.

## The chases

The lens flies ahead of him and looks back, so he always runs toward it with **Down**. It is one continuous camera: the shots
are keyframes on the road (`boulderChase.shots`), and it never cuts.

| Chase | Boulder | Behind him, ridden without a mistake | What it asks |
|---|---:|---:|---|
| Broken stair | 18 to 23 m/s | 46 m, then up to 94 m | Drop and weave |
| Spillway | 22 to 29 m/s | 48 m, then about 100 m | Carve; the pipes are for the boxes |
| Aqueduct | 18 to 25 m/s | 53 m, then 65 to 77 m | Leap |
| Flood gorge | 24.3 m/s | 72 to 84 m | Carve and hop |

A board at full speed does 23 to 25 m/s on the flat and up to 30 downhill (32 in a pipe). The boulder never waits for him: its pace is
written along the road (`boulderChase.paceKeys`), slower where the road asks for most and quicker where he is fast. It is close behind
him when he comes out into the open, and then far enough back that one fall can be ridden out.

At the doors of the keystone hall and of the mill the sill always takes the board from under him. That is meant: behind it he is safe.

## Rules the layout keeps

- **Close the road, then show the place.** Tunnel, then the whole valley. Hall, then the dam. Mill, then the sky road.
- **Each scene has one verb** and its own way of coming down.
- **One mistake is not the end.** A fall costs 45 to 75 m of the lead, less for a player who hammers Jump to get up. It is the end just
  before a gap, where he has no speed for it, or when a second one follows soon.
- **What needs a press is marked at least 20 m before it**: a red edge, bars or chevrons.
- **A pipe exists for its boxes.** The orange line on the ground says where to ride up; the boxes draw the arc of a hang on the
  coping, and only a hang reaches them. Whoever keeps Jump held gets the lower row, whoever lets go at the red bars gets the upper one.
  The clean road past them is as quick.
- **Walls stand along the drops.** Each terrace begins a little wider than the one above it ends, so that whoever leaves one along
  its wall lands inside the next.
- **He falls only where he sees the hole.** An unseen line (*Course boundary*, a `wallpath` with `containment`) runs down both sides of
  every chase, just outside the wall or the edge, and into the faces of the doors. A rider who hops at a wall, or is thrown at it,
  slides along that line and comes down on the road, in the middle of a fall too. It is left out where he is meant to fall: over the
  gaps, and on the aqueduct wherever a parapet is missing. If you move a wall, move the line with it. The mill has the same
  (*Mill line*), close on both sides of him, and box walls inside it that stop him from climbing sideways along a ledge.
- **No slot a rider fits into but not out of.** What stands beside the road touches the wall behind it, or the line runs in front of it.
- **It comes down behind him.** What he set off stays fallen after a death; what the boulder broke is whole again from where it
  waits.

### Edges

The edges of a road that follow the way can be ground. Where a road ends at a wall, a parapet or an unseen barrier its edge lies hidden
in the corner, and a grind on it would run along inside the wall and out at its end, so those surfaces have `edgeGrinding: false`. The
low walls beside the stairs can be ground on their inner edge only: their outer edge is listed in two triangles, and the game takes as
an edge only what belongs to one.

Nothing in the mill can be ground. Seen from the side a floor's front edge lies two metres off his line: whoever holds Grind would be
pulled out to it, past the unseen wall, and stand on nothing where the floor ends.

### Steep ground

Banks, kickers, the ends of the pipes and the great tree have `sweptLanding: true`. At this speed he would otherwise be through a steep
face before the landing check sees it.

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
