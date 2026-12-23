# Jungle Ruins (Grey Box): the layout

A 3.7 km loop through a jungle valley in 13 places: in from the beach, through a ruined town, up a temple 84 m high and home
again over everything he climbed. The last rail crosses the beach he started from and ends in the forest behind it, at a gate that
frames the temple. It is a level-4 course: easy to read, forgiving, with a few committed moments. Play it at `/?playtest&level=jungle-ruins-greybox`.

The data is [`src/levels/jungle-ruins-greybox.json`](../src/levels/jungle-ruins-greybox.json). Edit that file, by hand or with
the in-game editor. Each place is an editor group.

An edit of the earlier copy that a browser still keeps moves aside as a level of its own, *Old Jungle Ruins*. It would hide this
layout otherwise. An edit of this layout stays where it is.

The level sets `batchedBlocks`, so the game draws its plain blocks by the cell. Two blocks of different colours must not lie in
one plane, or the wrong one may show; `audit.mjs` finds such places. Take a second look where the camera swings through a wall: from
inside he sees the end of the next one.

## Colours

| Colour | Meaning |
|---|---|
| Light sand | Road |
| Golden sand | A block or ledge to climb, or the deck a rail starts from |
| Brown stone | The temple's own mass; he can stand on it |
| Pale blue-green | A way that is not the road: extras and short cuts |
| Yellow | A rail |
| Orange-tan | It moves |
| Red | It crushes |
| Dark brown | The panel behind a climbing net |
| Blue-grey, jungle green | Only stops him |
| Light turquoise | Shallow water, safe |
| Near black | A pit |

## Places

| At | Place | What he does there |
|---:|---|---|
| 0 m | Tide Gate | In between two broken pylons and across a drowned court, where a fall only gets him wet. Then the first deadly holes: a slanted crack, a hole with a post in it, two stones in a bend. |
| 225 m | Pillar Ravine | Low pillars that weave, then a fork over the pools: a high road of long jumps or a low one of steps. The first crab. The first long leap, soft, off a fallen column, and a last one at a climbing net. |
| 410 m | Gate Shrine | Up the front of a gate house in an S: a hop, a tall ledge, a jump across its open door, a net. The temple waits behind the top. Two rails lead down again. |
| 645 m | Ruined Streets | A dead town where every corner is a hole of its own: one to cut across, one to land and turn on, an island at a crossroads, a sunken court. Slow crushers hang in the doorways, a moa walks an upper street, and a second way runs over the roofs. |
| 920 m | Net Wall | 28 m up a wall that is split from top to bottom. Three times he changes sides: hand over hand, by a leap to another net, and at a run over the crack. |
| 1035 m | Rampart | Along the top of the great wall: teeth of four kinds, sliding steps, two leaning walls, broken piers and a bridge that ends in mid-air. |
| 1340 m | Serpent Rails | Down again, 34 m, on five rails round the back of the temple, with a torn net and one gap on foot. The last rail breaks off at its lowest point, and he taps over to the one beside it. |
| 1710 m | Sunken Plaza | Out on the board. Down a grand stair into a well with a black pit in the middle, over three diamonds point to point, up past broken columns and over crates that throw him across a fallen road. Round the last corner the temple stands whole, straight ahead. |
| 2040 m | Temple Face | The great stair with three ways up, a wall whose blocks slide in and out, a crusher on a gallery and a net to the dark mouth. |
| 2120 m | Temple Crown | Up through a cleft, round the temple's back on a broken ledge, over the terraces and up the last net to the sun disc, 84 m up. The crystal is on the way. |
| 2360 m | Sun Rail | Home over everything he climbed: four rails between three broken towers. The last leap goes up to a higher rail. |
| 2790 m | High Causeway | Four broken bridges between three jungle hills, fast on the board or careful on foot. Each asks something else: a fallen beam to hop, a cleft to fly over, two bare edges to grind, tilted slabs, a caved-in bend. The widest gap of the course comes last. |
| 3375 m | Sea Wall and Home Gate | Down to a court by the sea and up a wall in two storeys. From its top he sees the gem's island and the way home. The last rail runs along a broken aqueduct, leaps over the beach he started from, dives into the forest and swings up to the gate. The temple stands far away in its frame. |

## Rules the layout keeps

- **One hole, one demand.** Every pit on the road needs a move of its own, and no two places share one. On foot none can be walked
  round. On the causeway two are there to be steered past at speed.
- **He sees the hole before he reaches it.** The floor behind a hole is level with the one before it or a little higher, so that its
  front shows. Where the road leaps down, a golden step lies about a metre under the lip and takes the rest of the drop.
- **He is in view wherever he stops.** The camera misses the floor close behind a tall block. So no pocket he can fall into lies between
  two such blocks, and a corner the lens swings through in a bend is one solid block.
- **The temple is the landmark.** It is in sight from the start, hidden by the shrine and the town walls, and found again higher
  and closer each time.
- **Rises are hops (2 to 2.6 m) or hauls (3.2 to 3.9 m).** Lower steps climb themselves and ask nothing.
- **A high place has a floor or a quick end under it.** Nobody survives a fall into a place he cannot get back from.
- **Every pit has something solid under its kill zone.** A rider who tumbles off a rail cannot be hurt for a second or so and would drop
  through a bare one. Where no floor is to be seen there is a hidden plate, named `under the pit`. Move the two together.
- **Stone under an overhanging slab is a `wall`, not a `platform`.** A platform has a second edge there, and whoever falls short hangs on it
  and cannot get up.
- **The road needs no double jump, glide or crouch jump.** Those only buy extras.
- **Rails land him on the board.** Every ride ends on a deck with room to stop, and the next rail starts a hand above that deck.
- **On a ride the checkpoints stand in his line,** so that he banks them without thinking.
- **A small vocabulary:** holes, pillars, ledges, nets, rails, sliding steps, crushers and three kinds of enemy (crabs, moas and turtles).
  No crumbling floors, trampolines, swings, ferries, boulders or fire.

## Secrets

- **The green gem** stands on a rock island 124 m out at sea, behind the camera at the start.
- **The crystal** hangs at the end of a broken arm high on the temple's north-east side.
- **The bonus pad** is on the plaza's lowest terrace.

## Tools

[`tools/jungle-ruins-greybox/`](../tools/jungle-ruins-greybox/) drew the course and tests it. The tools read the layout in `layout.mjs` and
`places/`, one file per place, and not the JSON.

- `node tools/jungle-ruins-greybox/play.mjs [place]` plays the course with the game's own player, move by move. A move that fails is told.
  `--check` looks for loose crates, flickering faces and wall tops within reach. `--runs=6 --clumsy=1` plays it with an unsteady hand.
- `node tools/jungle-ruins-greybox/build.mjs` writes the JSON from the layout. It refuses once the JSON has been edited by hand:
  from then on the JSON is the source, and these tools only serve to look things up.
