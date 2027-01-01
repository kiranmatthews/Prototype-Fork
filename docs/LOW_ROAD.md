# Low Road

Three downhill roads ridden at 40 to 140 km/h: `low-road-coast`, `low-road-canyon` and `low-road-forest`.
Direct links: `?playtest&level=low-road-coast` and the same for the other two.

**This is an experiment and must not ship as it is.** It joins BONE MAN's rider, controls and rules to the roads and
the feel of *Low Sun*, a browser game by another maker, to find out whether downhill riding could be a slice of this
game. The three roads are theirs. If the slice is kept, draw new roads from scratch first
([what has to go](#before-any-of-this-ships)). Until then the levels stay out of the campaign: no progress, no
totals, no menu artwork. The crystal on each of them is there to be tried for and is not counted.

## The Slipstream

The campaign's [Slipstream](../src/levels/slipstream.ts) uses the downhill controls and encounters on
[its original three-act route](../src/levels/slipstream-route.ts). The dirt road descends 259 m in 3.05 km.
The opening ribbon curls back under itself in a rock tunnel. The reservoir keeps its high fork and short
slalom. A second tunnel follows the bend into the Chimeworks straight. Ride under the stone arch to finish.

The river changes banks twice. Watch for rocks breaking loose on the uphill side and follow the fruit
through the open lane. Moving carts can still be dodged or spun away. The shoulders are bare.

Three optional fields on `downhill` distinguish this ride from the three experiments.

| Field | What it does |
|---|---|
| `surface: 'dirt'` | The wheels stir up earth and the board rolls over gravel without the knocks of pavement joints. |
| `manuals: true` | Flick forward then back for a manual, or back then forward for a nose manual. Correct the balance with forward and back. Holding forward still tucks, and a brake still powerslides. |
| `fatalEdges: true` | Rolling off either edge, even slowly, ends in a tumble and a pit death. An ollie can land back on the road. Both dirt edges are grindable. A fall past the line cannot earn a finish. |

The short right-hand log teaches the reservoir grind. After the high-route checkpoint, follow the fruit to
the left-hand log, ollie onto it and balance through the crystal. The log sets the board down in the left lane.
The clear gem appears on the right of the finish once all 52 boxes, including the checkpoints, are broken.
Run `npm run check:slipstream` to compare the riding line with the original 450 points and check the trial,
collection route, both tunnels, manuals and edge deaths.

## Dusty Road and The Skystream

[Dusty Road](../src/levels/desert-canyon.ts) opens with seven climbing halfpipes.
Hold Right down the first wall. The double chevrons mark a shared lip. Tap Jump
as the board rises above it to transfer into the next pipe. At the dry wash,
hold Grind after the transfer to take the five boxes on the rail, or follow the
fruit through the trough. In the final three pipes, ride the returning swing
for height if the first pass falls short of the next lip.

Bank the summit checkpoint, hold Grind and balance through both turns of the
spiral. Ride off the end holding Right or Up. Roll the stick to Up as the
camera swings behind the board to tuck into the descent. The steeper shoulders
throw the rider, while a shallow bank can leave him free to get up and walk back.
Brake to a stop to visit the supply stacks or Cactus Cache. The west shoulder still
leads around the finish to the yellow gem.

[The Skystream](../src/levels/skystream.ts) has the same tuck, slide and manuals.
Coasting off the edge of the cloud road costs an attempt. An ollie or a jump out of a
grind can still take the trail of fruit to a lower road. On Seraph Coil, slide right
on touchdown to hold the new line. Heavenfall and the three rings carry the speed
earned on the approach into the dive. The road controls resume before Last Flight.

Both descents use the width of the road at the rider's wheels. Checkpoints on
the road restart him on the board at 14 m/s. A deep tumble fades once and costs
one attempt, with the last Classic attempt still playable at zero reserves.

Run `node tools/desert-canyon/validate.mjs` for both entries to the canyon,
the full descent and the shoulder falls. For the cloud road, run
`node tools/test-skystream.mjs` for the full route, `node tools/test-skystream-falls.mjs`
for deaths and restarts, and `node tools/test-skystream-shortcuts.mjs` and
`node tools/test-skystream-drop-camera.mjs` for the optional landings.

## Jungle's Edge (Grey Box)

[The Grey Box](../src/levels/powderkeg-peak-greybox.json) keeps its original
`?playtest&level=powderkeg-peak-greybox` link. First Tracks and Powderkeg Run
have their own downhill stretches on one camera lane. Follow the red flags.
Tuck on the straights, come up before a bend and tap the brake while steering
to tighten the turn. The first bends give the rider more grip. On the summit
run, start the slide early and let the fast boulder pass before lining up
with the left-hand crate bridge.

The gully, tarn, mill, summit bonus and works yard use the walking and
free-board controls. The four checkpoints on the slopes put the rider back
on the board. The other eight restart on foot. The gate in the yard is a warp
pad, so the rider can stop for the green switch before finishing.

Run `node tools/powderkeg-greybox/play.mjs tour` for the direct route. Use
`boxes` for all the main-course crates, `bridges` for both edges of each
crossing and `restarts` for the checkpoint returns.

## Riding it

Every control keeps the meaning it has in the rest of the game. Only what it does at speed is new.

| Control | On this road |
|---|---|
| Stick forward | He folds into **the tuck**: hardly any wind, hardly any hold. The fastest way down, and the wheels let go in a hard bend |
| Stick left and right | Leans the board. He follows the road by himself as far as standing up will carry him |
| Circle, L2, or the stick pulled back | At speed any brake is **the slide**: the board thrown across the road with one glove on the asphalt. A tap tightens the line and costs next to nothing, holding on takes the speed off and brings him to a stand. The hand goes down on the side he steers to. Held on with Circle, he steps off the board once he stands |
| The same below 8.5 m/s | The ordinary brake |
| Circle, or the stick to one side, within a third of a second of landing | The brake, and the steering, he lands with. There is no time left for a grab or a spin |
| Circle, held for a third of a second at a stand | Steps off the board, as ever. L2 and the stick only brake |
| X | Pushes, and ollies, as ever |
| Triangle | Grinds the guardrails and the broken edge of the asphalt, as ever |
| Square | The spin. Timed right it bats an oncoming cart off the road |

The wheels shake before they let go, and that is the only warning. It starts at least half a second before he is over
the edge, so there is time to do something. In an open bend standing up is enough. A hairpin wants a slide, and has
SLOW painted on the asphalt before it. That is all the teaching there is: whoever brakes for it finds out what a brake
does here.

Turned round to ride up the hill he is on the ordinary board: the road's own rules work downhill only.

**The edge.** Past the asphalt the wheels catch, and he goes over them and on down whatever is there. Beside the road
or up the bank it is an ordinary wipeout: he tumbles, stops and gets up on his own feet, and X with the stick puts him
back on the board, as anywhere else in the game. Where the ground falls away nobody climbs back: from 5.5 m down, or
2.2 m on a steep bank. The camera stays on the road and watches him go, the picture fades, and it has cost one
attempt, as a pit does. He is put back at the last checkpoint already rolling down the road.

A guardrail turns whoever leans on it. Carried into it at more than 6 m/s across the road he goes over it. Rolling
slowly off the asphalt is no fall. The dirt out there takes his speed, so it is no short cut. The finish counts out
there too, up to 20 m from the asphalt, and a checkpoint he went by out there counts as soon as he is back on the road.
Whoever wanders a long way down the bank, or round the barrier behind the start, is fetched back at the cost of one
attempt.

**HUD and rewards.** Riding downhill leaves the score and trick plates hidden. Tucking and sliding change the
ride without starting or extending a combo. Pickups, checkpoints, the clock and balance indicators still work.
Score challenges and competitions keep their usual displays.

On ordinary terrain the [free board can tuck and powerslide at speed](SKATE_PARK_TUNING.md#tucks-and-powerslides-at-speed).
That includes both descents in the separate campaign course, Powderkeg Peak.

**The others.** Golf carts come up the road and potter down it. A close pass has a rush of air. A spin can bat a cart
off the road. Neither pays a bonus. Hitting a cart throws the rider and carries him with it. Behind a slower one he
drops to its pace, and leaned on from the side it lets him roll on. On foot, standing on the board or lying in the road
he cannot be run over: a cart stops for him until he is past it, and he cannot walk through it. The one that struck him
waits until he is on his feet and out of its way, one that comes by later waits for whoever lies beside the road, and
one he has overtaken keeps its distance. They keep two metres apart from one another and go round what stands in the
road: roadworks, crates, the fallen rib and the fallen limb, stones that have come down. Where only one of them can get by, the
one that would have to cross over waits for the other. Stones come off the bank and have stopped rolling before he gets
there. One more than 60 cm across throws him, smaller ones cost a little speed, and so does a cone. On Coast and Canyon
roadworks close one lane. There is always a way through: the other lane, the middle between two carts, the far side of
the stones.

**The crystal** hangs higher than an ollie off the road reaches, by something he can grind. On Coast and in Forest it
is past the end of a fallen rib or limb and wants the grind and an ollie off the end, or a well-timed double jump. In
Canyon it is over the guardrail, some way before that ends: an ollie out of the grind takes it.

**The line.** The clock stops as he crosses it. Then, whatever is held, he throws the board across the road and slides
to a stand up to 30 m on, or some 70 after the longest jump over the line, the farther the faster he came. Only when he
stands does the game take him away. Nothing behind the line can cost him the run: a jump over it lands first, a grind
hops off, a fall gets up, and one that ends down a drop brings him back to the road. The carts there drive on, or wait
for him.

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
| Slide and near-miss bonuses | The combo and its multiplier | Sound and wheel feedback only |
| A rival to race | The trial clock, relics and medals | The clock at the top of each road |
| Hands folded behind the back, a glove on the road | Stretch and squash on every move | Both, on the shared elasticity profiles |

## The roads

| | Length | Falls | What was known |
|---|---|---|---|
| **Coast** | 1.1 km | 187 m | The whole road: bends, grades, how the hill and the ledge beside it rise and fall, and where the traffic meets him |
| **Canyon** | 1.4 km | 235 m | Bends and grades only, worked out from the slanted drawing of it on that game's start screen |
| **Forest** | 1.6 km | 234 m | The same |

The ground, the scenery and the traffic of Canyon and Forest are ours. So is everything standing on Coast. It is all
built from existing kits and simple shapes made in code, under the game's own painted sky.

**Their width is ours too.** The originals are 7.5 m wide for a rider of 1.8 m. BONE MAN is 2.6 m tall with his spikes on
and looked like a giant on them. The roads are 10.5 m wide here, along the same line, so he has the same share of his lane
as the rider there. That is one number, `ROAD_HALF` in [`low-road-kit.ts`](../src/levels/low-road-kit.ts): the ground
beside the road, the signs and rails, the paint, the good line with its fruit, the crates and the lanes of the carts all
follow it. Two things keep their own distance from the middle, because it is he who has to fit: the pairs of carts that
meet him side by side (2.1 m each) and the long side of roadworks (.75 m). Speeds, bends and times are what they were. A
bend forgives a little more, and a close shave has to be sought.

## How it is built

A road is a list of pieces, `[length, bend, fall]`, laid end to end by
[`DownhillCourse`](../src/downhill/course.ts). [`RoadKit`](../src/levels/low-road-kit.ts) turns it into ordinary level
data: one smooth riding surface, the ground swept along both sides of it, the land beyond, paint, and one camera node
every 6 m. At play time [`DownhillRoad`](../src/downhill/road.ts) reads the road back from those camera nodes, so a
course moved in the editor is ridden where it now lies.

| File | What it owns |
|---|---|
| [`ride.ts`](../src/downhill/ride.ts) | Tuck, slide, hold, wind and the shake. All the numbers of the feel are at its top |
| [`run.ts`](../src/downhill/run.ts) | One rider on one road. What the pose, the camera, the effects and the sound know of the ride they read here |
| [`fall.ts`](../src/downhill/fall.ts) | Leaving the edge: the launch, and when there is no coming back |
| [`camera.ts`](../src/downhill/camera.ts) | Low behind him, near enough to see what his hands do and far enough back to show the road on both sides, turned toward the bend. It keeps a cart coming in his lane in the picture beside him, steps aside for the carts and cones he has passed, stands a step farther back while he grinds, goes up and down with him in a high jump so that his head stays in the frame, and watches a fall from the road |
| [`pose.ts`](../src/downhill/pose.ts) | The tuck, the slide on either hand, and what lies between |
| [`effects.ts`](../src/downhill/effects.ts), [`skid.ts`](../src/downhill/skid.ts), [`sound.ts`](../src/downhill/sound.ts) | Smoke, marks on the asphalt, the glove's sparks, wind, wheels and the slide's hiss |
| [`traffic.ts`](../src/downhill/traffic.ts), [`trafficView.ts`](../src/downhill/trafficView.ts) | Carts, stones and cones: their rules, and how they are drawn |

A level opts in with one field:

```ts
downhill: {
  halfWidth: 5.25,          // metres from the middle to where the asphalt ends
  forgiving: [150, 420],    // a tuck held through a bend is forgiven up to the first metre, less and less to the second
  traffic: [                // each by the metre where he meets it
    { kind: 'cart', at: 204, way: 'up', speed: 14 },
    { kind: 'cones', at: 296, side: 1, length: 42 },
    { kind: 'stones', at: 812, from: 1 },
  ],
  earth: '#a07c5c',         // what the ground here is made of: the stones that come down it, and its dust
}
```

It needs ordered `camnode`s along the middle of the road. Without the field nothing here runs, and the shared tuning in
`src/tuning.ts` is not touched.

Canyon and Forest also set how high the haze over the horizon stands (`atmosphere.hazeElevation`), so that the far
ground fades into the painted sky without drowning a sun that hangs just above it.

## Before any of this ships

- Draw new roads. The bends and grades of all three are Low Sun's, and so are Coast's hill and ledge and the places
  where its traffic meets him.
- Choose new names and new places. A coast, a canyon and a forest above a low sun are theirs as a set.
- Write the ride anew. The formulas and many of the numbers in `ride.ts` follow theirs (how fast a tuck is, how long a
  slide holds, how the road steers him), and so does the way `course.ts` lays a road out of pieces. The code is ours,
  the design is not, and turning the numbers a little does not make it so.
- Two rules of this repository need the owner's yes. At speed these roads do not use the shared board physics that
  every level is meant to use. And the skull rock, the ribs, the arch and the old trees are shapes made in code, where
  complex pieces are meant to be generated models.
- The remaining work includes campaign wiring, previews, a local equivalent of SLOW on the road in other
  languages and a listen to every sound.

## Checks

`npm run check:low-road` proves the rules on their own, then rides each road with the real player: a careful run from
the top and a fast one from 60 m down it, both through the traffic to the gate, every checkpoint, the finish line
(rolling, turned, in the air, in a grind, tumbling and over the drop), a grind along the broken edge from one piece of
the road to the next, and a fall off either side every 95 m (each has to end back at a checkpoint or on his feet beside
the road). The game's own camera films both runs, and on Coast the ollies off the guardrail as well: it must never be
inside a cart or have a cone between it and him, and his head must stay in the picture. The carts are driven past
riders at 8 to 36 m/s, and past two dozen who stop, stand about and fall. None may drive through another, through a
crate, the end of a rail, a cone or a stone, or into him.

On Coast the test also checks that tucks, slides and near misses carry no bonus, the guardrail from both sides of its limit, an ollie off it, a
cart struck, a cart batted away, one walked into, rolled up to, leaned on and jumped on, a walk down the road after a
fall and a fall in front of one. And it guards what testing turned up: a checkpoint passed on the far side of the road
counts, the dirt is no short cut, riding back up the hill neither throws him nor steers the wrong way, the stick held
back at a stand does not carry him off, and Circle or the stick pressed just before he lands is the brake or the
steering and no failed trick.

The [pose test](../tools/test-low-road-pose.mjs) checks the rider with either
foot forward. It checks the animated arms and gloves against each other and
the body, including the thumbs during a half tuck. It checks clearance
between the knees and shirt, shoes and shorts, and shorts and deck. It also
checks how far the palms turn in a frame, where the soles meet the board
and when the glove touches the road. The effects test covers smoke, skid
marks and sound.
