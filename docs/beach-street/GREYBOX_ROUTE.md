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
