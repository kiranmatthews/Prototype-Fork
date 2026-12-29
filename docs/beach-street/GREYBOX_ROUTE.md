# Beach Street (Grey Box): route, set pieces and dressing

Open it with `?playtest&level=beach-street-greybox`. Data: `src/levels/beach-street-greybox.json`. Check: `node tools/test-beach-greybox-route.mjs` (or one group at a time: `data`, `checkpoints`, `sand`, `flight`, `dismount`, `leftwall`, `crystal`).

The course is 4.58 km along its path; the old street was 3.02 km. `K` and `L` step through its checkpoints.

## The ride

| Distance (m) | Stretch | What happens |
|---|---|---|
| 0–300 | Headland | Through the gateway past the lighthouse. The ravine bridge drops away and he jumps the gap. |
| 300–800 | Coast road | First weaves, a hop, the sea-wall rail, two presses. Beach on the right. |
| 878–1319 | Market street | Fronts on the left, open quay on the right. The scaffold falls and becomes the ramp to the roofs. |
| 1397–2017 | Rooftops | Five roofs and four gaps. The avenue is crossed on the cable (left) or the fallen water tower (right). |
| 2096–2796 | Harbour flight | Off the crane jib. He swings under the kite, touches down on a ship halfway, then flies again. |
| 2874–3533 | Pier and coaster | Missing planks, then two humps of coaster track with bays dropping away beside him. |
| 3611–4391 | Promenade | The big wheel tears loose and rolls down the beach alongside. |
| 4391–4576 | On foot | The kite throws him off the ramp and lets go. Steps, bonus stone, a moving gondola, the gate. The crystal is up the gondolas on the left. |

Keep the fronts within half a metre of the riding edge on his left. A wider slot swallows him out of the camera's sight.

Each way of dying has a performance of its own (`src/kiteWreck.ts`): wall, trip, scrape, crush, sand, fall, balance and hit. Close calls and the flight body are in `src/kiteStage.ts`. Both are drawing only and never change the ride. `node tools/test-kite-drama.mjs` checks them on a bench of its own.

In the air, left and right lean the swing, and holding Jump lifts him about 3.4 m. A side knock is kicked off; a head-on hit is fatal.

Sand (`beachSand` ground) swallows the wheels: 0.85 s on it ends the run, and steering straight back saves it. Road edges beside a beach do not grind, so the rails are the only line there.

## Composition

Open water stays on his right and tall scenery encloses his left, all the way round. The route winds clockwise round the inner harbour for the street, roofs and flight, so the water is that harbour. After the ship it turns the other way round a port island, which keeps the wall on the left again. Put anything tall on the left. On the right keep to low boats, sand, far islands and passing set pieces.

## Colour key

| Colour | Meaning |
|---|---|
| Grey | Road and scenery |
| Tan | Roof you ride on |
| Wood brown | Pier and terrace |
| Coral | Hits you |
| Amber | Launches you, or a warning on the ground |
| Teal | Moving set piece, or part of one |
| Sand | Soft: keep off |

## Dressing it

Pieces to replace are named `SLOT <kind>`. Pieces with the same kind have the same size and can share one model:

- `facade-<length>x<height>`: 24, 32 and 40 m fronts, 16 to 18 m deep. `facade-filler` closes what is left of a row.
- `roof-<length> · <name>`: the riding surface is the top face. Keep it flat and keep its edges.
- `barrier-long` (8.6 × 3.1 × 2.2 m), `hurdle-14` (14 × 0.9 × 1.6 m), `roof-unit`, `hanging container`, `mast`, `press`: obstacles. Their boxes are the collision, so a model should fill the box.
- `port stack-<length>x<height>`, `city tower-<height>`: the tall wall on the left where there is no street front.
- `city block-<height>`, `fair booth-<height>`, `moored ship`, `small boat`, `harbour crane`, `sea stack`: scenery, never touched.

Colliders stay as they are when a model goes over them. Use `artProxy` to hide a box and keep its collision.

## Set pieces

Each entry in `kiteRoute.setPieces` is a pivot and a list of timed poses. Everything in its editor group (`grp`) hangs from the pivot.

```json
{ "id": "water tower", "grp": 32, "pivot": [x, y, z], "trigger": 1610,
  "keys": [{ "t": 2.9, "r": [-1.5, 0, 0], "ease": "in", "hit": 1.3 }],
  "asset": "beach-street/water-tower.glb" }
```

- `trigger` is the route distance that starts it. `t` is seconds after that. `p` is metres and `r` degrees from the resting pose. `hit` adds dust, a thud and a camera knock.
- To dress one, export a model with its origin on the pivot, in the pose it has when `p` and `r` are zero, and name it in `asset` (a path under `public/`). It takes over the motion and the greybox meshes hide. If it fails to load, the greybox stays.
- Set pieces are picture only. What he rides on afterwards is an ordinary component that is there from the start, so a respawn, a slow rider and a new model all meet the same collision.
- Restarting past a trigger shows the piece finished.

## Adding to the route

`kiteRoute.path` is the centreline he rides, and in a flight the bottom of the swing. Keep it on the ground surface; `fall` is how far below it counts as lost. Every distance (`flights`, `shots`, `speeds`, `release`, triggers) is measured along it, so changing its length moves everything after the change.

## A kite that waits partway

Beach Street tows him from the start. A course can also hand him the kite on the way: add `pickup`, a distance along the path (0 or more, and less than `release`), and the kite hangs there with its bar in reach until he comes.

```json
"kiteTow": true,
"kiteRoute": { "path": [[0, 40, -100], [0, 40, -400]], "pickup": 2, "release": 280, "wind": 0,
  "flights": [{ "at": [0, 240] }, { "at": [262, 290] }] }
```

- **Before the pickup and after the release the course is any other:** on foot and on the board, ladders, rails, ledges, zones, the finish, and the course's own camera. The path need only cover the stretch between. The rest of the course may pass beside, under or over it.
- **He takes the bar without a press** when his feet come from 1.5 m short of the pickup to 1.2 m past it, up to 2.5 m to either side, and from 2 m below the path to 5 m above it (`KITE_PICKUP` in `src/kiteRoute.ts`). A run, a jump, a double jump, a roll, an ollie or a rail will do. He keeps his place, pace and climb. He cannot take it while he tumbles, swims, or hangs from a rope, a ladder or a ledge.
- **Lift him at once:** begin the path and the first flight 1.5 m or more before the pickup. The path's height is where his feet hang: keep it level with the ledge he comes from, or a little above, until past the lip. However he has jumped for the bar, he does not sink below it.
- **What waits:** the bar hangs 1.3 m over the path and half a metre past the pickup. The canopy, 28 m wide, flies 25 m up and 104 m straight ahead along the path's heading there (farther on a screen narrower than 16:10). Leave that air free, or nobody sees it.
- **The release** in a flight throws him up and over as it does here. He comes down running with nothing held, and may take his board again 0.6 s after letting go. The kite flies off and is back at its mooring ten seconds later, so falling back below the pickup is never a dead end.
- **Restarts:** a checkpoint on the stretch puts him under tow, waiting for a press. On the stretch means between the pickup and the release, within 7 m to the side of the path and from 2 m below to 3 m above it (`KITE_STRETCH`). Every other checkpoint puts him on foot, with the kite at its mooring. Keep one checkpoint on the stretch, so that `K` and `L` can tell what lies past it.
- **Set pieces** wait until he has the kite, run with him, and have all happened once he has let go.
- **The camera** looks down the path while he has the kite. Lanes and travel zones of the course below him do not turn it. `shots` take over in a second and give the view back in another.
- **Gusts** are the same on every try from the same place.
- **A start on the beat:** `"pulse": [3.2, 0]` lets the kite pull off only when the level's clock is 0 s into a period of 3.2 s. Until then he hangs from the bar over the mooring, free to swing and to lift. With `"wind": 0` he then passes every metre of the stretch at the same moment of that clock, to about 0.03 s, however he took the bar, so pendulums, presses and movers beside the path can be phased to him. A restart waits in the same way and is let go at the moment that puts him back in step. The pickup has to lie in the first flight. The brake, and Jump held on a deck between flights, still put him out of step.
- **`canopy`** on a flight, `[36, 44]`: metres ahead and up at which the sail flies in it, instead of 88 and 34. For a flight inside a crater, where rock stands ahead.
- **In a flight** nothing can hold him in mid-air. Steel and switch crates, movers, slot steps and meshes with `solidSides` end the run head-on; he kicks off the side of all but the crates. A bend needs a point no more often than every 4 to 8 m.

Check: `node tools/test-kite-pickup.mjs`.
