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

The course is about 1,015 m long and takes 139 s ridden clean.

## The score

A **beat** is 28 steps of the simulation (0.467 s), and everything that keeps time is a multiple of it:

- a running jump and the run to the next one: 2 beats (8.4 m);
- a net's throw to the next net: 2 beats straight up the tower, 2½ on the zig-zag;
- a kick between two walls: 1 beat;
- what swings goes from side to side in 3, 4 or 5 whole beats;
- slab joints, bollards and rail posts pass one a beat at a board's cruise (5.6 m).

The accents below are what is heard and felt: a landing, a net's throw, hands closing on a rope, a leap off
it, a rail caught and left. The numbers are the beats between them on the bot's ride
(`node tools/pier-pressure-bot.mjs` prints all of them).

| # | Phrase | What is strung together | Beats |
|---|---|---|---|
| 1 | Count-in | four pads, a gap between each | a landing every 2 |
| 2 | The refrain | one pipe, and out over its far lip | 2½ across, 2 in the air |
| 3 | Three in a row | three pipes that share two ridges, boxes in the middle one | a lip every 4 |
| 4 | Pipe, net, pipe | the net between them catches the pop | 2¼ to the net, 2¾ to the next floor |
| 5 | Pipe, ladder, pipe | a swinging rope ladder in the net's place; the board stays under him | caught at 1½, left ½ later, down in 2 |
| 6 | Pipe, rail, pipe | out of the hang onto a falling rail over a low deck | 1¾ to the rail, 2 on it |
| 7 | The long chain | pipe, net, ladder, net, pipe, each link higher | 2¼, 1½, ½, 2, 3 |
| 8 | The bend | a rail from the last lip out across the view and round into the screen | 7 on the rail |
| 9 | Slalom | four rails that change sides | 2 from the bend to the first, then 1 on, 1 off |
| 10 | Thrown at a rope | a pipe throws him at two ropes, a net under each | 2 in the air, 2 on a rope, 1 across, 2 on the next |
| 11 | Zig-zag | four nets, left and right, each 1.5 m up | a throw every 2½ |
| 12 | The wave | the count-in's hops again, a ball swinging into every gap | a landing every 2 |
| 13 | The wall | five swinging ladders up a harbour wall, left, right | 1 on a ladder, 1 to the next |
| 14 | The turn | pipe, net, pipe, and a rail back out to the right | 7 on the rail |
| 15 | Into the net | a speed pad, a loop, a kicker, a cargo net to climb across, three still ladders | 1 in the air, ½ on a ladder |
| 16 | Rope, net, rope | up a rope while it swings, off at the end of the swing, across a net, up another rope | 5½ from hold to hold |
| 17 | Uphill | the refrain, each pipe higher than the one before, a ladder out of each | 1½ to a ladder |
| 18 | Ride the balls | up the chain of one ball and across to the next | 2 a ball |
| 19 | The tower | four nets, right and left up a chimney | a throw every 2 |
| 20 | The shaft | two bare walls | a kick every beat |
| 21 | Encore | pipe, ladder, net, ball; then net, rope, rail, pipe | all of the above |
| 22 | The last bounce | the last pipe throws him onto the biggest net, and that up to the lighthouse | 2½ down, 3 up |

**The fruit is the metronome.** The game has no level music, so the course's own sounds are its music. A
fruit is heard about one beat after it is touched (it flies to the counter first), and each of the 231 hangs
where a clean ride touches it on a half beat, counted from a take-off. Ridden well, a jump ticks evenly from
the lip to the landing and a rail ticks all the way round the bend. On the bot's ride they are 0.4 steps
(6.5 ms) off on the average and 4 steps (67 ms) at the most. The eight boxes are the drum: three times on the
front, two or three of them stand on the riding line. The stopwatch of the time trial stands behind the
start, so that it does not take a fruit's place on the way.

## What a mistake costs

- A fall costs two phrases at most. There are 16 checkpoints, and they leave out the places where one
  phrase is meant to run into the next: the count-in into the refrain, the slalom into the ropes, the wave
  into the wall, the encore into the last bounce.
- The bends and the slalom have a slow way round under their rails, and the harbour wall drops him back on
  its quay.
- **Late hands get through.** Every button can come 8 steps late, an eighth of a second, from the spawn to
  the gate, and he still has all of the fruit (`--late=8`). A ladder or a rope is in reach then at any point
  of its swing, and the rails of the slalom run on past the place to hop off them.
- **Nobody has to wait.** The bot starts each phrase from eight points of the swings' round (`--rounds`)
  and gets through all of them. Only the wave has a cue: go as the first ball leaves. Of its eight-beat
  round, four and a half beats are a way through. And what swings is started so that a clean ride meets it
  on its way in: from the spawn to the gate he is never still for a whole beat.
- Under both ropes on the pier lie nets as wide as the pipe before them. Whoever misses the ropes, or rides
  wide of them, bounces across.

**The crystal** stands on the left shoulder of the harbour wall, in sight all along the wave. Where the
ladders turn back to the right for the second time, one long leap to the *left* reaches a ladder on that
shoulder, as long as it is on its way back. Short of it is the quay, and the wall again.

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
node tools/pier-pressure-bot.mjs --fruit          where the fruit has to hang now (the table RIDE)
npm run check:pier-pressure
```

`npm run check:pier-pressure` ([`tools/test-pier-pressure.mjs`](../tools/test-pier-pressure.mjs)) rides the
course with the real player: the data, the whole ride in one go, the beats above, the fruit on its half
beats, the whole ride again with late hands, the swinging phrases again later by the clock, the crystal,
and that the hazards are hazards. It takes about 80 seconds.

A change that makes the ride longer or shorter also changes when he gets to whatever swings after it. The
phases that are set for a clean ride are those of the two ropes and the balls on the pier, of the climb's
ropes (`soon`) and of the encore's net and rope.

What the game does that is easy to trip over when a part is moved:

- A rail's first metre has to be in reach of the hang it is caught from. A landing on top of a rail without
  Grind is a fall.
- A box or a checkpoint landed on from above throws him back up. Stand it past where he comes down.
- The boardwalks under the turn have `edgeGrinding: false`, or he would find their edges before the rail.
- The two bare walls of the shaft must be too high to reach the top of, or he climbs them instead of
  kicking. The terrace at the top starts half a metre behind the far one for the same reason.
- A side view's volume has to be deeper across the line than it is feathered along it.
- In a pipe that runs across his way he can be carved left and right as he crosses it (up to 6.5 m/s, from
  one end to the other in a crossing or two), but in the air on a board the stick only spins it. So what a
  pipe throws him at from behind hangs dead ahead, and is wide enough to be reached from wherever in the
  pipe he left it. A pipe across the pier is wider than the deck before it, so that whoever steers off the
  deck's edge line still comes down inside.
- A ladder out of a hang has to be near enough to the lip to be caught at the far end of its swing as well.
