# Torchlight Trouble

Rocks that float in a night without a floor: `dark`,
[`src/levels/nightworks.ts`](../src/levels/nightworks.ts). Direct link: `?playtest&level=dark`.

The course was laid out anew on 29 December 2026. It keeps what the old one was known for (sliding and rising stones, rocks
that take turns being there, bars of stone, swinging ropes) and puts it in one order, on one clock and under one camera.
Two rules hold it together:

1. **The stones follow the runner.** Everything that moves goes round in the same eight beats, and in a row each stone runs one
   jump behind the one before it. On landing, the next stone is where the last one was at take-off. Whoever keeps running
   goes through a row without waiting, whenever they set out.
2. **The fire follows the runner.** TNT is lit with the feet, burns for three seconds and opens what lies ahead: a line of
   boxes behind the bars, a bridge that five bounces count in, a row of green lamps that goes off alongside.

The last part puts both together in a wheel that can be ridden, with the crystal in its eye.

The course goes about 880 m. A clean run takes the route bot 115 s, one with all 125 boxes and the crystal 206 s, and the
stopwatch reads 92 s for the clean one (gold is 105 s). There are 12 checkpoints and 12 enemies; the bonus room (the Fuse
Store, unchanged) holds 20 more boxes.

## One camera

The old course steered the picture: eleven views turned it by 90 degrees and back, often in the middle of a jump, and the stick
turned with them. Now **the camera looks north from the spawn to the gate**, at one tilt (18 degrees), and the course goes only
two ways under it: north, into the picture, and east, across it. A leg into the picture is followed from 12.5 m, one across it
from 15 m. At a corner nothing changes but the way the runner goes in the picture.

**It is the ground that turns.** Ten corners, and each says it in its own shape:

| Corner | What the ground does |
|---|---|
| The cliff, north to east | a rock face shuts the way ahead, a spit with a fire at its end points right |
| The runway, east to north | the quay ends at the right, and a strip between four low fires leads into the picture |
| The crescent, north to east | a bay; ahead there is only night, its right horn points along the bars |
| The gate stones, east to north | a wall of rock at the right, and a doorway between two posts with fires on them |
| The balcony, north to east | a parapet across the way, a shelf to the right with a robot on it |
| The yard, east to north | the quay opens to a wide yard, and rocks blink at its far side |
| The great wall, north to east | nine metres of rock, a spit to the right |
| The lantern, east to north | the ground ends at the right, and beyond its rim burns the tallest flame so far |
| The plank, north to east | three boulders ahead, a beam to the right |
| The terrace, east to north | a round field, and the avenue of lamps beyond it |

How it is done, for whoever changes it:

- `cameraRig` and each leg's `camnode` have the same tilt and lens. The node is `cameraPresentationOnly`: it moves the picture
  and never the stick, so up is always north and right is always east. There is no camera spine and no view that steers.
  `cameraEaseSteps` keeps the picture calm when hands close on a rope or a bar and set the runner over by up to a metre.
- Two `zone`s lie on a leg across the picture. The one over the gap is `sideOn`, which makes a held stick mean "on" and not
  "lean over". It begins four metres before the brink, because the place where a bar is caught decides for the whole ride.
- From the side nobody can see how deep a rock lies, so an unseen **groove** keeps the feet on the line (`groove`): one
  `wallpath` on either side, whose wide mouth on the first island narrows to the line before the brink. It has `glide`, so it
  turns nobody back and takes no pace from a rider, and it ends a step before the far brink, so that nobody who turns back
  there runs into it. The first island of such a leg is set back (`shore`), with rock behind the line, so the brink is reached
  on a strip hardly wider than the groove. A trace of `ledgeAssist` keeps the hands on that line too in a hang.
- Every distance comes from the rims of the real rocks (`RIM`), not from their boxes. In front of a bar stands a plateau: the
  pointed end of a long island is a rail itself, and Grind takes hold of it first. Where his line still meets a rim at a
  slant (the horn, the quay behind the bars, the stone before the swaying one) the rock has `edgeGrinding: false`.
- The faces of the big rocks lean back under their tops. Where the floor would end before such a face does, another rock
  goes on under it, or whoever runs against the face would drop behind the floor. Between two round stones there is a notch:
  where they shut the way, they overlap and a floor lies under them.
- A rock that shuts a way is 2.3 m high or more and goes far down. On one of less than two metres the runner pulls himself up by
  merely holding the stick, and is over it half a second later. Where he is meant to climb, the steps go down thirty to ninety
  metres: that makes the lip under each rim so thick that nobody gets under it, for from there no jump gets up.

`tools/test-torchlight-trouble.mjs` asserts all of this.

## The score

A **beat** is 28 steps of the simulation (0.467 s), as at [the pier](PIER_PRESSURE.md): 4.2 m at a run. A jump and the run to
the next one take two (8.4 m). Whatever slides, rises or swings has a round of eight, the wheel one of sixteen. A rock that takes
turns is there for four beats and gone for four, a quick one there for three and gone for one.

| # | Phrase | What is strung together | Beats |
|---|---|---|---|
| 1 | The snake (N) | the drum: left and right of the start two rocks take turns, a box over one, a life over the other; stacks of one, two, three, a fire across from each; four stones that slide across the way, all alike, so that running straight on is enough, a box over the places where two of them turn back; the crab that is a ball, a wall of six, and four more boxes up on the cliff | a Spin every 1, a landing every 2 |
| 2 | The swell (E) | five lifts, each higher than the last, and a wave runs through them at a runner's pace; a life over the third, which swings the farthest; a thorn on the quay, and the first TNT in a heap left of the way | a landing every 2 |
| 3 | The zipper (N) | three pairs of rocks that take turns and share nearly four metres in the middle: straight on is right whatever they do, and so is aiming at the one that is there; a stone that stays, with a box of five hits to watch them by; then a single one, there for six beats and gone for two | a landing every 2 |
| 4 | The drawbridge (E) | TNT on the brink is the step up to three bars; it goes off during the ride, and the outlines behind the last bar become a line of five boxes: Grind, held on, takes them all. Between the posts of the doorway hangs a lintel of five more, whose `!` stands on the right one | 3 a bar |
| 5 | The crossing (N) | out between the gate stones over two sliding stones and a bar that sways with them; three boxes right across the way for the board to burst, a step up in the rock, and behind it the checkpoint | 2, 2, 3½ on the bar |
| 6 | Count five (N) | left: a match to jump on and a striped box where it throws the jumper; five bounces last as long as the fuse, and on the fifth the bridge is there. Right: two broad, slow lifts | 1½ a bounce, or 2 a stone |
| 7 | Three ropes (E) | a robot, one Spin for the box in its arms and a beat later one for itself: it goes through the five behind the brink; then three ropes, and behind the far end of each swing something says when to let go: a box, a box, a hoverer. In the yard a tower to be eaten from the top | 1 from Spin to Spin, 2½ to 4 a rope |
| 8 | The nave (N) | a quick rock, a stone, a quick rock, a stone, beside a row of fourteen green lamps that curves in from the TNT at its head in the yard; the fuse runs ahead and alongside, out of reach, and on the stone at the end a gate of four stands ready; two lifts | a landing every 2 |
| 9 | The scales (E) | beside the way a ring of fire with four boxes inside; then three stones half a round and a jump apart: the next is just at its lowest on landing. Stand and ride, five metres on each, and Spin at one, two, three boxes behind the back on the way up | 4 to 4½ up, 1½ across |
| 10 | The wheel (E) | four stones on a ring, on at the left, over the top, off at the right; in its eye a rock that takes turns, two boxes and **the crystal**. Then two whirlers on the way north | 4 to a stone, 8 to the next one that finds the eye there |
| 11 | The long note (N) | one bar of 28 m that does not move, and a Spin on every beat: the `!`, then one, two, three boxes, the stacks of the beginning, and the buffer at the end | a Spin every 1 |
| 12 | The encore (E) | the crab on a beam, where there is hardly a way round it; then lift, lift, quick rock, stone, bar, a stone with a step up, and the last rope, without a checkpoint in between | a landing every 2 |
| 13 | The last fuse (N) | a robot with a life in its arms, in one line with the avenue behind it. The second Spin sends it over the gap: it lights the TNT there, or the lamps beside it, and ten of them go off all the way to the stairs. The green `!`, the gate | 1 from Spin to Spin |

**A question at a time.** The zipper's single rock, the nave's two and the encore's one ask the same: when do I go? Each stands
alone between stones that stay, because from a rock that goes nobody has the time to look at the next one. They are there for
three quarters of their round, and whoever goes when the ghost fills in is right every time. What changes is the speed: a round
of eight beats first, then of four, then of four seen from a lift.

**The clocks are set for whoever comes.** A clean ride falls into step with the clock where it has to wait, at the first rope at
the latest, and from there on every ride reaches a passage at the same beat. `LATE` in the level holds one number per passage,
the beats it runs behind the level's clock, so that the rope is in reach, the quick rock there and the wheel's stone on its way
up when a clean ride arrives. Change the length of the way before one of them and its number has to be found again:
`node tools/torchlight-trouble-bot.mjs --clocks` prints the beat at which rides reach each checkpoint and where they wait.

**The fruit is the metronome**, as at the pier: over a gap between stones hang two, one touched at the take-off and one half a
beat later. No stretch in a clean ride is without a take-off, a landing, a Spin or a grip for longer than five beats.

## The crate puzzles

- **What moves follows, what burns opens.** The first TNT (the runway) is an offer: 2.3 m left of the way, out of reach of a
  Spin in passing. The second is a step on the way and fills in what is about to be ridden. The third counts. The fourth runs
  alongside. The last is lit from far away, by a robot.
- **Outlines are in the picture before their `!` is**, and the `!` stands beside the way, never on it: it turns to steel and
  stays. The first one is the exception: by the time the ride brings the place into the picture, the fuse has made it boxes.
- **Nothing is owed.** Every phrase can be passed without its puzzle: the bars without the TNT, the lifts beside the bridge that
  counts, the nave without its fuse, the scales without a Spin, the avenue on foot.
- **Five hits last as long as a fuse** (195 steps against 180, and an outline is solid 15 after that). In a time trial a five-hit
  box breaks at the first hit; there the lifts beside it are the way, and the quicker one anyway.
- **The crab is a ball twice**: before a wall of six, where there is room to go round it and half a metre off still takes most
  of them, and on the beam, where there is not.
- **The lintel is a bridge.** Its `!` stands on the right post, a jump and a second one from the ground or one bounce off the
  turtle at the left one. Whoever is up there walks out over the five boxes, from lid to lid; from below a jump takes them
  that begins with a Spin. It hangs level with the posts and before their middle: lower down, or right between them, it
  hid the runner and the first stone of the crossing at the jump.
- **No box hangs at the height of a head.** One whose underside is about one to one and three quarter metres above the ground
  knocks over whoever meets it without a Spin. So what hangs free hangs lower, higher, or an arm's length beside the line.
- **A board stops at a step.** Behind a bar it rolls on, driven or not, and a box costs it no more than a twelfth of its pace: it
  went through two rows of them and over the far brink. So behind both bars that end before another brink the rock goes up a
  step. On foot that is a hop. Nobody rolls over it, however long the stick is held.
- **Behind a step there is room to land.** A hop up it with the stick held comes down up to five metres behind its edge and takes
  two more to stop, so the ground up there is eight metres deep and more. What has a lid stands beside that spot or beyond it: off
  the lid of a box he would fly on over the brink.
- **A thrown enemy flies from the runner through the enemy**, at 42 m/s and up to a man's height, and breaks what lies within a
  metre and a half of its path. So the robots stand where there is room for a second Spin before the brink, the last one in line
  with its checkpoint, and the avenue lies 90 cm higher than the terrace, just where the robot flies by then.
- **Lamps.** A Nitro takes the next one with it within 3.35 m, and a runner within 3.25 m. In the nave
  they stand 2.5 m apart and, in the row, 5.75 m from the middle of the way: the rocks beside them are 2.5 m wide to either side, so nobody
  on a rock is in reach. The TNT stands deep in the yard and the first lamps swing out to the right, because it throws the
  runner six metres on, wherever the stick points: at the brink, in a straight row, that was on to the second lamp. In the avenue
  whoever does not want the fire goes over the TNT and two boxes, lid to lid, and is down 1.9 s after lighting it.
- **The crystal** stands in the eye of the wheel, on a rock that is there for four beats and gone for four. The wheel brings a
  stone every four, so every second one is the right one. Eye and stones are in the picture from the hearth: the choice is made
  before getting on, not on the way.
- **Within reach of the line.** What is to be spun on a leg seen from the side hangs at most a metre and a half behind the line,
  for nobody can see there how far to step back. The scales lie nearer to the lens than the line for that.
- **On a rope** the stick slides down and climbs. The boxes hang where a Spin finds them from its lower half.

## The fire

The torches burn the gas flame of the [Fire Lab](fire-sprite-lab/README.md) (`gasTorches` in the level data,
[`src/torchFire.ts`](../src/torchFire.ts)): five simulated plumes for the whole course, drawn instanced, with no smoke. A flame
leans back from the way its stone moves, so it says where a stone is going before it gets there. The colours are the lab's. Only
the blend is another: here a flame covers what lies behind it, far ones first, where the lab adds the two up, which turned it
pink before a bright blue ghost. This is the first level to use them; a level without the flag keeps its torches as they were.

On a leg seen from the side every post stands behind the line, on most islands with one low brazier in front of it. Over the gaps the fires
stand on crags beside the way. A rock that takes turns has its fire beside it and not on it, so that the rock that is there is
never the darkest thing next to its shining ghost.

## Checking it

- `node tools/torchlight-trouble-bot.mjs` rides the course with the real player and prints the beats between its accents;
  `--all` takes every box. `node tools/torchlight-trouble-bot.mjs zipper --rounds` plays a phrase from eight points of the
  clock, and `--late=4` presses every button a fifteenth of a second late.
- `npm run check:torchlight` asserts the camera, the data, the clean ride and the stopwatch, the ride with every box (with the
  body of the drawn figure, as the game has it), late hands, a stick that is never let go, a board left to itself, the faces of
  the rocks, and every phrase from eight points of the clock.
- `npm run check:nightworks` probes the rocks: every rim is one to hang from or to step over, and what is seen is what is stood on.
