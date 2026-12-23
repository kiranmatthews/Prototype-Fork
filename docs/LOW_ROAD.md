# Low Road

Three downhill roads ridden at 40 to 130 km/h: `low-road-coast`, `low-road-canyon` and `low-road-forest`.
Direct links: `?playtest&level=low-road-coast` and the same for the other two.

**This is an experiment and must not ship as it is.** It joins BONE MAN's rider, controls and rules to the roads and
the feel of *Low Sun*, a browser game by another maker, to find out whether downhill riding could be a slice of this
game. The three roads are theirs. If the slice is kept, draw new roads from scratch first
([what has to go](#before-any-of-this-ships)). Until then the levels stay out of the campaign: no progress, no
crystals, no totals, no menu artwork.

## Riding it

Every control keeps the meaning it has in the rest of the game. Only what it does at speed is new.

| Control | On this road |
|---|---|
| Stick forward | He folds into **the tuck**: hardly any wind, hardly any hold. The fastest way down, and the wheels let go in a hard bend |
| Stick left and right | Leans the board. He follows the road by himself as far as standing up will carry him |
| Circle, L2, or the stick pulled back | At speed any brake is **the slide**: the board thrown across the road with one glove on the asphalt. A tap tightens the line, holding on takes the speed off. The hand goes down on the side he steers to |
| Circle, L2 or stick back below 8.5 m/s | The ordinary brake |
| X | Pushes, and ollies, as ever |
| Triangle | Grinds the guardrails, as ever |
| Square | The spin. Timed right it bats an oncoming cart off the road |

The wheels shake before they let go, and that is the only warning. It starts at least half a second before he is over
the edge, so there is time to stand up or throw a slide.

**The edge.** Past the asphalt the wheels catch, and he goes over them and on down whatever is there. Beside the road
or up the bank it is an ordinary wipeout: he tumbles, stops and gets up on his own feet, and X with the stick puts him
back on the board, as anywhere else in the game. Where the ground falls away nobody climbs back: from 5.5 m down, or
2.2 m on a steep bank. The camera stays on the road and watches him go, the picture fades, and it has cost one
attempt, as a pit does. He is put back on the board at the last checkpoint, facing down the road. Whoever walks or
rolls a long way down the bank by himself is fetched the same way.

**The combo.** A slide is a trick (`Powerslide`) and pays more in a hard bend. What a manual is on the flat, the tuck
is here: while he stays down in it the combo is kept, so slides, rails, ollies and close shaves can be strung together
all the way down. Standing up lets it go after about a second. The score and the names of the tricks are on screen
here as they are in a skate park: what a slide or a close pass is worth is half of why one takes the risk.

**The others.** Golf carts come up the road and potter down it. Passing one closely is a trick (`Close Shave`, or
`Threaded` between two), and so is a spin that knocks one off the road (`Fore!`). Hitting one is a wipeout, not a
death. Stones come off the bank and have stopped rolling before he gets there; on Coast and Canyon roadworks close one
lane. A cone costs a little speed.

**The clock** stands at the top of each road. A clean ride standing up earns silver. Gold takes the tuck:

| | Gold | Silver | Bronze |
|---|---|---|---|
| Coast | 0:45 | 0:50 | 1:00 |
| Canyon | 1:04 | 1:10 | 1:24 |
| Forest | 1:07 | 1:15 | 1:30 |

## Where the two games disagreed

The rule for every choice was that this should sit in BONE MAN as if it had always been there.

| Low Sun | BONE MAN | Here |
|---|---|---|
| Two keys, one for the tuck and one for the slide | A stick and four buttons that already mean something | Forward is faster and brakes brake. No new button, no mode to enter |
| The rider is a point on a line, and steering is done for him at first | A free board on real ground | The free board. Below 6 m/s it is wholly his, above 10 m/s the road's rules steer and pace it, and in the air, on a rail or on foot they let go at once |
| Any fall starts the road again | Lives and checkpoints | A drop costs an attempt and a checkpoint puts him back. Beside the road he gets up |
| A body falling by its own rules | The game's own ragdoll | The game's own ragdoll, launched the way the wheels catch, on a hillside that is really there |
| Cars | No cars, but golf carts with drivers | The golf carts. A spin does to them what it does to anything in his way |
| A chain of close passes, and points for slides | The combo and its multiplier | The combo. The tuck is its connector |
| A rival to race | The trial clock, relics and medals | The clock at the top of each road |
| Hands folded behind the back, a glove on the road | Stretch and squash on every move | Both, on the shared elasticity profiles |

## The roads

| | Length | Falls | What was known |
|---|---|---|---|
| **Coast** | 1.1 km | 180 m | The whole road: bends, grades, and how the hill and the ledge beside it rise and fall |
| **Canyon** | 1.4 km | 227 m | Bends and grades only, worked out from the slanted drawing of it on that game's start screen. *"Three hairpins, then a gorge"* |
| **Forest** | 1.6 km | 225 m | The same. *"Linked bends between old trees"* |

The ground and the scenery of Canyon and Forest are ours. Everything built on the roads is the game's own: existing
kits, simple shapes made in code, and its own painted sky.

## How it is built

A road is a list of pieces, `[length, bend, fall]`, laid end to end by
[`DownhillCourse`](../src/downhill/course.ts). [`RoadKit`](../src/levels/low-road-kit.ts) turns it into ordinary level
data: one smooth riding surface, the ground swept along both sides of it, the land beyond, paint, and one camera node
every 6 m. At play time [`DownhillRoad`](../src/downhill/road.ts) reads the road back from those camera nodes, so a
course moved in the editor is ridden where it now lies.

| File | What it owns |
|---|---|
| [`ride.ts`](../src/downhill/ride.ts) | Tuck, slide, hold, wind and the shake. All the numbers of the feel are at its top |
| [`run.ts`](../src/downhill/run.ts) | One rider on one road. The pose, camera, effects and sound read this and nothing else |
| [`fall.ts`](../src/downhill/fall.ts) | Leaving the edge: the launch, and when there is no coming back |
| [`camera.ts`](../src/downhill/camera.ts) | Low and close behind, turned toward the bend; falls watched from the road |
| [`pose.ts`](../src/downhill/pose.ts) | The tuck, the slide on either hand, and what lies between |
| [`effects.ts`](../src/downhill/effects.ts), [`skid.ts`](../src/downhill/skid.ts), [`sound.ts`](../src/downhill/sound.ts) | Smoke, marks on the asphalt, the glove's sparks, wind, wheels and the slide's hiss |
| [`traffic.ts`](../src/downhill/traffic.ts), [`trafficView.ts`](../src/downhill/trafficView.ts) | Carts, stones and cones: their rules, and how they are drawn |

A level opts in with one field:

```ts
downhill: {
  halfWidth: 3.75,          // metres from the middle to where the asphalt ends
  forgiving: [150, 420],    // a tuck held through a bend is forgiven before the first metre, and not after the second
  traffic: [                // each by the metre where he meets it
    { kind: 'cart', at: 204, way: 'up', speed: 14 },
    { kind: 'stones', at: 716, from: 1 },
    { kind: 'cones', at: 872, side: 1, length: 42 },
  ],
}
```

It needs ordered `camnode`s along the middle of the road. Without the field nothing here runs, and the shared tuning in
`src/tuning.ts` is not touched.

## Before any of this ships

- Draw new roads. The bends and grades of all three are Low Sun's, and so are Coast's hill and ledge.
- Choose new names and new places. A coast, a canyon and a forest above a low sun are theirs as a set.
- The feel of the ride was set out from theirs as well (how fast a tuck is, how long a slide holds). Retune it on the
  new roads.
- Then it needs what every level needs: campaign wiring, a crystal trial, previews, translations of the new trick
  names (`Powerslide`, `Close Shave`, `Threaded`, `Fore!`), and a listen to every sound.

## Checks

`npm run check:low-road` proves the rules on their own, then rides each road from top to bottom with the real player: a
careful run and a fast one through the traffic, every checkpoint, a fall off either side every 95 m (each has to end
back at a checkpoint or on his feet beside the road), a combo carried by a tuck, a cart struck and a cart batted away.
It also measures the tuck and the slide on the drawn rider, and what the smoke, the marks and the sounds do.
