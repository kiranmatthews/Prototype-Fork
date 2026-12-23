# Pier Pressure

One unbroken ride in three movements, all of it to one beat: `pier-pressure`,
[`src/levels/pier-pressure.ts`](../src/levels/pier-pressure.ts). Direct link:
`?playtest&level=pier-pressure`.

It takes what the [Side Pipe Lab](SIDE_ON_PIPES.md) and the [Side Platform Lab](SIDE_PLATFORM_LAB.md) try
out one thing at a time and strings it together. Half pipes and the jump from one to the next are the core.
Nets (the `trampoline`), ropes, ladders, rails and balls are what lies between them, and hardly any of them
is met on its own.

1. **The front**, seen from the side through the labs' long lens. It has one tune, the *refrain*: drop in,
   cross the pipe, jump out of the far lip in the hang. What waits beyond that lip is changed every verse.
   Its last pipe throws the rider at a rail that runs round a bend, into the screen.
2. **The pier**, seen from behind, the beach ahead. Its motif is *left, right*: rails, ropes, nets, balls and
   ladders all change sides. The refrain comes back once, and its rail turns out to the right.
3. **The climb**, seen from the side again and 95 m up by whatever hangs. It is an accelerando, five beats
   to a rope at the bottom and one to a kick at the top; then an encore plays all of it without a stop, and
   the biggest net of the course throws him up the side of the lighthouse.

The course is about 1,150 m long and takes 149 s ridden clean. 174 boxes stand on it, its 18 checkpoints among them, and
21 enemies. 111 of the boxes are broken on that ride; all of them can be had in one run of 208 s.

## The score

A **beat** is 28 steps of the simulation (0.467 s), and everything that keeps time is a multiple of it:

- a running jump and the run to the next one: 2 beats (8.4 m);
- a net's throw to the next net: 2½ beats up the tower, 3 on the zig-zag;
- a kick between two walls: 1 beat;
- what swings goes from side to side in 3, 4 or 5 whole beats;
- slab joints, bollards and rail posts pass one a beat at a board's cruise (5.6 m).

The accents below are what is heard and felt: a landing, a net's throw, hands closing on a rope, a leap off
it, a rail caught and left. The numbers are the beats between them on the bot's ride
(`node tools/pier-pressure-bot.mjs` prints all of them).

| # | Phrase | What is strung together | Beats |
|---|---|---|---|
| 1 | Count-in | three stacks of boxes and a crab to bowl with; then four pads, a marlin in each of the two deep gaps, and a spring where a fifth hop comes down | a box every 1, a landing every 2, off the spring 1¾ |
| 2 | The refrain | one pipe, and out over its far lip, a box at the top | 2½ across, 2 in the air |
| 3 | Three in a row | three pipes that share two ridges, a box over each lip and in the middle pipe | a lip every 4 |
| 4 | Pipe, net, pipe | the net between them catches the pop; beside the top of its throw a watcher | 2 to the net, 3 to the next floor |
| 5 | Pipe, ladder, pipe | a swinging rope ladder in the net's place, a marlin under it; the board stays under him | caught at 1¼, left ½ later, down in 2 |
| 6 | Pipe, rail, pipe | out of the hang onto a falling rail over a low deck, and on along two lines of boxes | 1½ to the rail, 2 on it, then a line every 1½ |
| 7 | The long chain | pipe, net, ladder, net, pipe, each link higher; a watcher over the second net | 2, 1½, ½, 2, 3 |
| 8 | The bend | a rail from the last lip out across the view and round into the screen, a `!` on it that fills in the rest | 8 on the rail: the `!` after 3, then a box every 1 |
| 9 | Slalom | four rails that change sides, the third of them a line of boxes; under the first two a pit with a bull | a hop every 2: 1 on, 1 off |
| 10 | Thrown at a rope | a pipe throws him at two ropes, a net under each; a box hangs low beside the one, beside the other a watcher with a box behind it | 2 in the air, 2½ on a rope, 1 across, 2 on the next |
| 11 | Zig-zag | an alley with a crab in it and six boxes at its end; then four nets, left and right, each 1.5 m up; at the top of the throws a box, a box and a TNT | the crab on 2½, the first net on 5¾, then a throw every 3 |
| 12 | The wave | the count-in's hops again, a ball swinging into every gap, the last pad a bed of arrows; then three whirlers on a plank, a fuse of Nitros beside it | a landing every 2, then a whirler every 1 |
| 13 | The wall | five swinging ladders up a harbour wall, left, right; a sentry shoots at where he was | 1 on a ladder, 1 to the next |
| 14 | The turn | pipe, net, pipe, and a rail back out to the right, steel across it to be hopped, wood on it and beside it; three boxes to carve across the first pipe | 8 on the rail: the hop on 2, wood on 4, 5, 6 and 7 |
| 15 | Into the net | a speed pad (it puts a runner on his board), a loop, two towers of boxes he goes through, a kicker, a cargo net to climb across, three still ladders; before the net a steel arrow for whoever comes too slowly | 1 from tower to tower, ½ in the air, 4 on the net, ½ on a ladder |
| 16 | Rope, net, rope | a robot that comes to meet him with a crate; up a rope while it swings, a Spin at the box behind the end of the swing and off, across a net, up another rope; down on a steel arrow, and with Jump held up to one more box | 1 from blow to blow, 4 to 4½ on a hold, 1 from the arrow to the box |
| 17 | Uphill | the refrain, each pipe higher than the one before, its top note over the first lip, a frog in the first, a ladder out of each | 1½ to a ladder, the frog 2½ a hop |
| 18 | Ride the balls | along a row of boxes that reaches out over the edge, up the chain of one ball and across to the next, off the last on to a steel arrow that throws him up a step six metres high; to the left of the way a balcony, where a robot's arrow throws him at three boxes | 2 a ball, 1½ from the arrow to the top; on the robot's arrow ¾ up, ¾ down |
| 19 | The tower | a box of TNT, carried to meet him, throws him at the first of four nets, right and left up a chimney | a throw every 2½ |
| 20 | The shaft | over a wall that walks, past a gunner, through a door with a canopy, then two bare walls | a kick every 1 |
| 21 | Encore | pipe, ladder, net, a watcher over it, ball; then two steel arrows that throw him up at a cargo net, rope, a rail that is too short, five boxes where it should have gone on, pipe | all of the above |
| 22 | The last bounce | the last pipe throws him onto the biggest net, and that up to the lighthouse, past three boxes and a bell | 2¼ down, 3 up |

**The fruit is the metronome.** The game has no level music, so the course's own sounds are its music. A
fruit is heard about one beat after it is touched (it flies to the counter first), and each of the 288 hangs
where a clean ride touches it on a half beat, counted from a take-off. Ridden well, a jump ticks evenly from
the lip to the landing and a rail ticks all the way round the bend. On the bot's ride they are 0.3 steps
(5 ms) off on the average and 4 steps (67 ms) at the most. A box and an enemy are the drum: they stand where
a beat falls on that ride.

## Who stands in the way

Everybody here asks for a move he is making anyway, or for one Spin on a beat. An enemy's round begins when
he comes near (`wake`), so it is the same for everyone and can be learnt. In time he gets past nearly all of
them without a Spin; the exceptions are named below.

### The front

- **The count-in counts.** Three stacks of boxes, one, two and three high, stand a beat apart; a breath, and
  on the fifth beat a crab. Spun, it is a ball, and beside the lane on the next two pads stand its pins, three
  and two; the one on the last pad is his own. Stepped on, it throws him over the first gap and leaves them all
  to him. In the two deep gaps marlins leap in one round that his own running sets going: he clears the foam of
  the first and the splash of the second. Whoever stops can read it, a beat of foam and two of leap. No jump
  reaches the life over the second one. The fish does. (Spun, it is gone for three rounds, and then another one
  leaps in its time.) Where a fifth hop would come down stands a spring: three arrows that throw him higher than he
  can jump, without a button. Over it hangs a box of five hits, and for whoever lets go of the stick the spring
  plays it, one hit a beat.
- **The refrain has one box**, at the top of its hang, and three in a row repeats it over every lip, a little
  higher each time. Two more hang over the first ridge for whoever stays in the middle pipe for one swing more.
- **Beside the top of the net's throw hangs a watcher**, an arm's length out of the way. One Spin there and it
  is the second ball of the course, its pin the box over the next pipe. With Jump held on the net he goes over
  it, through a box at the very top; with a Spin on the way up he gets all three, and pays with a flat landing
  and one more swing. That box is above the picture until he is up there; two fruit over the top of the plain throw
  point to it.
- **Under the rope ladder a marlin snaps at his heels** and cannot reach him where he is caught. The two boxes
  in the gap stand in the way of the leap from the last rungs only: let it snap, climb down, and be gone before
  it is back.
- **Where the rail over the low deck ends, the ride does not.** Two lines of boxes go on with it, and one Grind,
  held from the hang to the wall, takes all three. Under the rail a cargo bot holds a box out to whoever comes
  down there instead, and the same held Grind lifts him from it onto the rail's end: nobody who holds on has
  missed anything. The wall after it takes the speed of the drop: for whoever has lost that on the low deck there
  is a pad at its foot, and who has kept it flies over.
- **Over the second net of the long chain hovers a watcher.** A Spin as the net throws him, and it is gone; this
  one hits whoever does nothing. From the ladder, the one place where he can look before he leaps, there is
  another answer: the `!` behind it fills in a line over the watcher's head, and a leap with Grind held rides
  across.
- **The bend teaches the `!`.** Its rail is two bars long. The first is for looking: near its end a `!` stands on the
  rail, still in the side view, and beyond it the outlines of four boxes. It goes off by itself as he rides into it,
  and the second bar is a box a beat, round into the screen. The encore asks for it again, where it matters.

### The pier

It is seen from behind him, where depth is hard to judge. So what he has to answer stands on a deck or right
beside his line, and he sees it two beats before it matters.

- **The bull in the slalom's pit** is there for whoever goes straight on: a Spin while it is dizzy sends it into a
  pyramid of boxes, and a ramp leads back up to the third rail.
- **Beside the second rope hangs a watcher, and behind it what it watches**: at the very end of the swing one Spin has
  both.
- **The crab in the alley is the question of the pier.** He has seen it from the second rope: a crab, and six boxes
  behind it before the first net. Spun from straight behind, it takes all six, and he runs on through where they
  stood. Stepped on, it throws him past them; jumped over, it leaves them to him; and there is room to go round it. A
  Spin a metre too early has run out when he gets there.
- **The last pad of the wave is a bed of arrows**: hop, hop, hop, and fly, over the last ball and not past it. With
  Jump held the throw is one hop long; without, it is a metre and a half shorter, and the deck comes that much to meet
  him.
- **The three whirlers after the wave** start when he comes, and each is shut as he gets there; or he jumps on the
  TNT at the corner of the deck, and six and a half beats later the Nitros beside the plank take them away.
  Whoever stops before the plank has a second cue: go as the first whirler shuts, and Spin once a beat.
- **The sentry before the wall** aims at where he is, and its ball takes two beats to get there. It wakes as he comes up
  to the first ladder, charges while he leaps to the second and fires at him there, and again five beats and a half later,
  when he is on the last. In time he hangs one further on each time it bursts on the stone. It makes no difference whether he
  comes running or from a standstill, or has to take hold of a ladder twice: it is there for whoever stops. Out on the deck
  before the wall he can stand and look as long as he likes.
- **On the turn's rail, where a thing is says what to do with it**: steel across the rail is hopped, wood on it is
  ridden through, wood beside it wants a Spin. The steel only throws him down to the landing, and the way round below
  costs him about three seconds and the four boxes.

### The climb

It is a building site. Its freight stands at the foot, and further up robots (`carrier`, the Cargo Bot) carry it
about.

- **Two towers of boxes** stand in the way of the speed the last rail has given him, a beat apart, the second on
  the very end of the kicker: out of its splinters he flies into the net. They take a sixth of his speed and
  never the net: the kicker is as much higher.
- **A robot comes to meet him, its crate held out in front.** One Spin breaks the crate and shoves the robot,
  dizzy, to the edge; the next, a beat later, sends it flying through a row of five beyond the first rope.
- **A box hangs behind the far end of every hold of *Rope, net, rope*.** It shows where to let go: one Spin from there, and
  off. A leap without a Spin goes past in front of it.
- **Beyond the second rope he comes down on a steel arrow.** With Jump held it throws him six metres high, to one more box;
  without, four, and the box stays.
- **In the first pipe of *Uphill* a frog hops on the spot**: in as it lands, and he rides under it.
- **Before the chains a row of five reaches out over the edge.** Ridden with Grind held it takes him to the first chain, and
  whoever forgets to leap has the chain all the same.
- **The last step of *Ride the balls* is six metres high**, and the steel arrow before it is the way up.
- **The balcony's robot is not to be beaten but ridden**: it carries a steel arrow under three boxes, and the arrow
  drives on while it throws him.
- **Under the tower a robot carries TNT to meet him**; he comes down on its lid and is thrown onto the first net. The
  robot runs after him and stops over a grating. Six and a half beats later the TNT goes off, the `!` under the
  grating with it, and a box stands at the top of every throw. Two are still before him. Whoever wants all four stays
  on the first net until the bang. Whoever comes down late meets the robot instead: beaten, it drops the box burning,
  and the boxes come all the same.
- **Before the shaft a robot walks a box of steel to and fro, and behind it stands a gunner.** He fires four beats after
  he has seen somebody and every four from then on, the way to him is one: come through the doorway spinning, or sliding. Whoever stops has the steel to stand
  behind. The gunner can be jumped as well, but then it is straight up the shaft without a stop: whoever
  falls back lands on him.
- **The encore has a watcher over its first net**, beside the way as in the front.
- **On the perch of the encore two steel arrows are the way itself**: a hop onto them, and they throw him over the hem
  of the cargo net into the middle of it, where a jump of his own only gets him to its near edge. Whoever comes down
  behind them runs off the end of the perch into the same net; whoever holds Jump on them is sent down on it by the
  yard above.
- **Whoever comes short is thrown back up**: by a steel arrow before the cargo net, a net under the second rope, and a net
  under the ladder out of *Uphill*. Whoever is late with the first kick of the shaft slides off the lower edge of its near
  wall on to the canopy over the door, and jumps on from there.

## The boxes

What a box is for depends on where it stands. **On the way** a box is a beat: at the top of a hang, on a rail, at the
end of a rope's swing. **A line of boxes is a rail**: two of them go on where the rail over the low deck ends, the third
rail of the slalom is one, and Grind, still held, takes him over it. **Off the way** stand 63 of the 174, each group in
sight from it and each with a way back into the ride. (What a detour costs is measured on one ride for all of them, 60 s
longer than the clean one. Where he has to wait for something that swings, it can be two or three seconds more or less.)

| Where | What is to be done | Longer by |
|---|---|---|
| Count-in | spin the crab, not step on it, and it bowls over the pins; ride the marlin up to the life; let go of the stick on the spring, which plays the box of five hits | 4.6 s |
| Three in a row | no Jump at the second ridge: one swing more in the middle pipe | 5.6 s |
| Pipe, net, pipe | Jump held on the net, a Spin on the way up | 2.3 s |
| Pipe, ladder, pipe | let the marlin snap, climb down, and off the last rungs | 4.9 s |
| Pipe, rail, pipe | leave the rail out, and Grind held through the robot's box onto its end | 1.8 s |
| The long chain | Spin the `!` from the ladder, and leap with Grind held along the line it makes | - |
| The bend | under the rail, and with a jump and Grind back up to it | - |
| Slalom | straight on, down to the bull | 1.7 s |
| Thrown at a rope | climb down the first rope to the box at the far end of its swing; at the end of the second one Spin for the watcher and the box behind it | 7.9 s |
| Zig-zag | at the top of the third throw come down on the TNT | 0.7 s |
| The wave | the TNT at the corner, and off the deck before the Nitros go | 8.1 s |
| The wall | round to the back of the sentry | 2.5 s |
| The turn | lean to the right from the drop on, Spin held up, along the line across the pipe | - |
| Into the net | let go of the first ladder on the spot, onto the TNT in its nest of wood, and be on the third when it goes off | 1.1 s |
| Rope, net, rope | Spin at the box behind the end of each hold; Jump held on the steel arrow | 1.5 s |
| Uphill | leap from the top rung of the rope ladder | 2.7 s |
| Ride the balls | back along the balcony, and ride the robot's arrow | 9.0 s |
| The tower | stay on the first net until the robot's TNT has set off the `!` | 2.5 s |
| The shaft | a Spin between two kicks, three times; and from the terrace back for a seventh kick | 2.1 s |
| Encore | the box over the ladder's leap and the one at the end of the rope; through the `!` on the rail, and Grind held across the five it makes | 0.4 s |
| The last bounce | a Spin at the top for the bell: the only green `!`, which sets off every Nitro there is; and Jump held on the net for the life at the end of the pole | 0.8 s |

**The last bounce is a high striker, and he is the puck.** On the way up his body
takes three boxes, on the first, second and third half beat after the throw. Arrows run up the pole from the net to the
bell, which hangs a hand's breadth further back and wants a Spin of its own, begun any time between the second box and
his way down. The bell sets off a string of crackers across the lighthouse, the last one beyond the gate, and with them
whatever is left of the four Nitros down on the pier. With Jump held on
the net he flies past it to a life at the end of the pole. Whoever missed something rolls back over the edge of the
gallery, and the net throws him again.

In a **time trial** every third wooden box is numbered. Those on a clean ride's way stop the clock for 67 of its 149 s: it
reads 82 s at the gate, and 85 s with every button 8 steps late. The medals are 95, 120 and 160 s. The stopwatch stands behind the start with nothing
before it: any box or fruit taken first puts it out for that run.

## What a mistake costs

- A fall costs two phrases at most. There are 18 checkpoints, and they leave out the places where one
  phrase is meant to run into the next: the count-in into the refrain, three in a row into the net, the slalom into
  the ropes, the encore into the last bounce.
- The bends and the slalom have a slow way round under their rails, and the harbour wall drops him back on
  its quay. Whoever comes over the bend's lip without the rail has the boardwalk: three boxes, a jump back up to the
  rail, and a parapet that leads him round the corner, however late he turns.
- Whoever hops over the `!` on the encore's rail loses its five boxes and nothing else: the deck of the last pipe
  reaches back to under the rail's end, he comes down on it where they would have stood, and is on the gallery at
  most a beat and a half later.
- **Late hands get through.** Every button can come 8 steps late, an eighth of a second, from the spawn to
  the gate, and he still has all of the fruit (`--late=8`). A ladder or a rope is in reach then at any point
  of its swing, and the rails of the slalom run on past the place to hop off them. (In a time trial there is no checkpoint
  to slow him before those rails, so they are longer than the ordinary ride asks for.)
- **It does not matter which foot is in front.** A half turn in a hang puts the right one there, and past a rail he then
  reaches .3 m less far to the one side. The boxes beside the turn's rail stand where a Spin has them either way
  (`--foot=1`). The unseen walls that hold the side views to their line are `containment` walls: solid, but with
  Grind held he cannot ride along them, out over the first line of boxes.
- **Nobody has to wait.** The bot starts each phrase from eight points of the swings' round (`--rounds`)
  and gets through all of them. Only the wave has a cue: go as the first ball leaves. Of its six-beat
  round three beats are a way through, and it goes round with the ropes: whoever leaves the second rope at the end of
  its swing comes in time, whenever he set out. And what swings is started so that a clean ride meets it
  on its way in: from the spawn to the gate he is never still for a whole beat, and holds nothing that swings
  for five.
- Under both ropes on the pier lie nets as wide as the pipe before them. Whoever misses the ropes, or rides
  wide of them, bounces across.

**The crystal** stands on the left shoulder of the harbour wall, in sight all along the wave. Where the
ladders turn back to the right for the second time, one long leap to the *left* reaches a ladder on that
shoulder, as long as it is on its way back. Short of it is the quay, and the wall again. He may have to wait
six beats for that ladder, and the sentry has him in its sights. So he goes round and silences it first, and
takes the three boxes at its back.

## The look

The course is dressed as the Shopify Beach: the same toon light and ink, its sky, sea and town beside the
course, and that park's own surfaces on the parts. Two fields of the level data do it, and any level can use
them ([`src/shopifySet.ts`](../src/shopifySet.ts)):

- `shopifySet` on the level: which park stands beside it and where (`park`, `at`), what of its town to leave
  out (`west`), and what is stood about the course (`pieces`, `palms`, `banners`, `beams`, `columns`).
- `paint` on a component: what it is clad in. The names are the keys of `PAINTS` in that file.

| Component | `paint` | Example |
|---|---|---|
| `platform` | top, sides, and `free` for one that needs no trestle under it | `planks\|waves-blue` |
| `vertramp` | riding face, body, decks, edge | `check-coral\|big-waves-blue\|planks\|coral` |
| `ramp` | riding face, sides | `chevrons\|ply` |
| `wall` | faces, trim | `big-waves-plum\|cream` |
| `mesh` | riding face | `check-violet` |

It is only a picture. What is stood on, hit and listened to is the part as it was built, and until the park
has loaded (or if it cannot be) the course is drawn that way.

## Changing it

Move a part by moving the time it takes. After a change:

```
node tools/pier-pressure-bot.mjs                  the whole ride, as beats between its accents
node tools/pier-pressure-bot.mjs ropes+uphill     two phrases, from the first one's checkpoint
node tools/pier-pressure-bot.mjs balls --rounds   one phrase from eight points of the swings' round
node tools/pier-pressure-bot.mjs --late=8         with every button 8 steps late (or some phrases, or --rounds)
node tools/pier-pressure-bot.mjs --foot=1         with the right foot in front whenever he gets on the board
node tools/pier-pressure-bot.mjs 'balls*'         a phrase with everything off its way (a star; every phrase that has one)
node tools/pier-pressure-bot.mjs --all --left     every box in one ride, and the names of what is left
node tools/pier-pressure-bot.mjs --fruit          where the fruit has to hang now (the table RIDE)
node tools/pier-pressure-bot.mjs --even           how far each phrase's fruit is off its half beats
npm run check:pier-pressure
```

`npm run check:pier-pressure` ([`tools/test-pier-pressure.mjs`](../tools/test-pier-pressure.mjs)) rides the
course with the real player: the data, the whole ride in one go, the beats above, the fruit on its half
beats, every box in one ride with either foot in front, the whole ride again with late hands, the swinging phrases again later by the
clock, the crystal, and that the hazards are hazards. Its four parts run side by side and take about two
minutes.

A change that makes the ride longer or shorter also changes when he gets to whatever swings after it. The
phases that are set for a clean ride are those of the pier (one number, `PIER_LATE`, for its two ropes and the wave's
balls: he is to catch the first rope straight out of the pipe and hold it two beats and a half), of the climb's ropes
(`soon`: a larger number starts them earlier and shortens the hold) and of the encore's ladder, net and rope. Then the fruit has to be read again.

An enemy's round is set by where he is when it wakes, not by the clock. Move it, or what comes before it, and look
again from several starts, with late hands, and with hands that do nothing but run: `wake` is measured from the spot
it is put at, in metres of the straight line to him.

What the game does that is easy to trip over when a part is moved:

- A rail's first metre has to be in reach of the hang it is caught from. A landing on top of a rail without
  Grind is a fall.
- A box or a checkpoint landed on from above throws him back up. Stand it past where he comes down.
- The boardwalks under the bend and the turn have `edgeGrinding: false`, or he would find their edges before the
  rail.
- The two bare walls of the shaft must be too high to reach the top of, or he climbs them instead of
  kicking. The terrace at the top starts half a metre behind the far one for the same reason.
- A side view's volume has to be deeper across the line than it is feathered along it.
- In a pipe that runs across his way he can be carved left and right as he crosses it (up to 6.5 m/s, from
  one end to the other in a crossing or two), but in the air on a board the stick only spins it. So what a
  pipe throws him at from behind hangs dead ahead, and is wide enough to be reached from wherever in the
  pipe he left it. A pipe across the pier is wider than the deck before it, so that whoever steers off the
  deck's edge line still comes down inside.
- A ladder out of a hang has to be near enough to the lip to be caught at the far end of its swing as well.
- Boxes are written 96 cm apart here and spread to 1.152 m when the level is loaded, a row about its own middle.
  The `row` helpers do the sum. A box put beside a row by hand moves with it.
- A rail less than two metres over a deck takes hold of whoever holds Grind beneath it. What stands there has to
  be met a few steps earlier, or he is pulled into it.
- Off a rope ladder a held Grind takes hold of nothing for half a second. A line for that leap begins 3.9 m on,
  its lids at the height of the leap's top.
- A low wall met on a board turns it and does not stop it.
- A steel box in a robot's arms is a wall to a rider.
- The first net of the tower lies where the lid of the TNT throws him, six metres on at the most. From its near
  half he would catch the edge of the second net and climb instead of flying.
- After a hop off a rail, Grind still held catches nothing: it has to be pressed again, or coming down on the rail is
  a fall. A rail that is hopped on has to end before he can come down on it.
- A wall does not stop his head from below, a platform does: the yard over the encore's cargo net is one.
- One beat less on the encore's rope is one less in its `late(...)`.
