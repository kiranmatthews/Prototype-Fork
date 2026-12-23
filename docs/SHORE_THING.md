# Shore Thing

The first level anybody should play: `shore-thing`. Direct link: `?playtest&level=shore-thing`.

There are no waves today, so a friend takes you to skate an empty swimming pool in the jungle. Everything the
game needs you to know lies on the way there. The friend sits next to you and tells you what to press as you get
to each place, cheers when it works, and tells you what to change when it does not. On the far side of the hill
there have been waves all along.

The course is about 2,000 m long and takes three to four minutes. He climbs on his feet and comes down on his wheels.
Nothing in it can kill. Whatever is missed is missed onto lower ground that goes on, and never back.

| Source | What it holds |
| --- | --- |
| [`src/levels/shore-thing-course.ts`](../src/levels/shore-thing-course.ts) | The ground, and every distance the friend needs to know |
| [`src/levels/shore-thing-scenery.ts`](../src/levels/shore-thing-scenery.ts), `-land.ts`, `-kit.ts` | What is seen: it is drawn on the ground and never stood on |
| [`src/coach/shore-thing.ts`](../src/coach/shore-thing.ts), `-garden.ts` | What is taught where, and how one mistake is told from another |
| [`src/coach/shore-thing-moves.ts`](../src/coach/shore-thing-moves.ts) | The lessons that come back: a jump, a double jump, a slam, getting on, cruising, a grind, a transfer |
| [`src/coach/shore-thing-lines.ts`](../src/coach/shore-thing-lines.ts) | Every line he says, and how it is performed |
| [`src/coach/captions/shore-thing/`](../src/coach/captions/shore-thing) | The captions in the seven other languages |
| [`src/coach/brain.ts`](../src/coach/brain.ts) | When he talks, when he is quiet, when he offers to help |

## The way

It is played three ways. First it runs up the beach on foot, with the camera behind. Then it turns a corner and is seen
from the side. At the top of the hill it turns again, and leads down through a garden to another beach, on the board and
into the screen.

**Up the beach**

| Where | What it asks for | How the ground helps |
| --- | --- | --- |
| Two rocks | Move, and steer | One from either side, with a slanting face: whoever only pushes on slides past. The fruit goes round them first |
| Boxes between two rocks | Spin | They fill the only gap. More boxes follow on the way the fruit goes |
| A crab | Spin works on enemies | It is alone in a gap. It knocks him back and does no other harm. Whoever jumps on it or gets past it is right as well |
| Two logs | Jump | Half a metre: too high to walk over, and any jump clears it. The second is eleven metres on, for the rhythm of it |
| A ledge | Jump up, or climb | Two metres: he catches the edge by himself |
| The first checkpoint box | What a checkpoint is | It stands in the only gap |
| Three steps | Whatever the ledge taught | He says a word only to somebody who stands before one |

**Along the shore, seen from the side**

| Where | What it asks for | How the ground helps |
| --- | --- | --- |
| The corner | Go right | The bend brings him onto the line whatever is held |
| A garden wall | Double jump | Three metres: one jump cannot do it, and it can be tried again on the spot |
| A box on a rock in a pool | The same two jumps, as a bet | Falling in is no loss: he wades on, climbs the rock and gets out on the right |
| A lid of strapped boxes over a cave | Body slam | Nothing else breaks them, and solid rock stands behind. His board can be seen in the light below |
| The cave | Get on the board | Boxes stand in its mouth: they stop a runner and not a rider |
| Along the water | Let go of Jump and cruise | A hundred metres with nothing to hit. Drifted sand takes the speed out of whoever still holds it |
| Loose sand | Get off the board | It slows the board to a crawl. The step behind it is for feet only |
| A trampoline | Body slam again, the other way up, and steer in the air | Nobody walks up there: it takes a slam, or a jump off the canvas for those who find that first. Whoever goes straight up comes straight down on it, and can try again |
| A beam, then a long tree trunk | Grind, and balance | Moss before each of them brings everybody to 12 m/s, however long Jump was held. Who holds Grind and rolls off the edge drops onto it |
| Two pools that share a ridge | Drop in, spine transfer, and out | The first wall is a metre higher, so that he hangs over the ridge with time to think |
| A long hill with a kick at the end | Hold Jump for speed, and let go | Rolling off it is fine as well: then he goes through the boxes below |
| The old wall | Tap Jump three times and jump off the board in mid-air | Three metres. Whoever has got off, or stands before it, can climb it with two jumps |

**Down through the garden, into the screen**

| Where | What it asks for | How the ground helps |
| --- | --- | --- |
| The second corner | Push up | Both fences lead round it |
| The top of the garden | Get on, cruise, and steer | The first time on the board that left and right mean something, with fruit to swing after |
| Three ramps | A jump, a flip, a grab | At each he is asked for the first of these that he has not done yet. The fruit hangs where a held jump flies. Rolling over a ramp is fine |
| Steps with three handrails | Grind, straight on | A rail is caught from anywhere across the way |
| Two pools, one behind the other | The transfer again, with the stick up | The same tap at the same moment |
| A last ramp | The trick he likes best | Before it he hears that the stick changes the trick |
| The beach | The waves, and the gate | Both sides close in on it: it cannot be missed |

## The friend

His voice is ElevenLabs' "Jerry B - California Surfer Dude", the one Storm has. It is a summer's day in the year
2000 and life is good. He plays it straight: he means every word, there is no irony, no aside and no joke about
the game or the player, and it is always "you", never "he". Keep it that way in every language.

How he behaves (`brain.ts`):

- **On time.** He starts early enough, for the pace the player is going, that the words are over about a second
  before the thumbs are wanted. Where a wall stops the player he may still be talking when it is reached.
- **Hello comes first.** He greets before he says what to do, also when nobody moves. A browser may keep a page silent
  until it is touched: then his first words wait for that touch.
- **He finishes his sentences.** Once a line has begun, nothing cuts it off. What comes next waits its turn, and is
  dropped if it is no longer true by then. Only a word that is needed right now, such as "Let go!", goes to the front.
- **Never in the way.** What the player has just done by himself is not explained to him. On a second visit nothing
  is: he keeps to the story, and to what goes wrong.
- **He says when to let go.** Every request to hold a button is followed by the moment to let go of it, and where the
  speed matters the ground takes it away from whoever has not. Somebody who does all of it to the letter gets there.
- **The buttons are the ones under the hands.** They are named aloud and drawn in the caption and beside the
  rider, for keyboard, Xbox, PlayStation, Switch, Steam Deck and touch. A stick is drawn with the arrow that is meant,
  and a button to let go of is struck through. On touch the real button glows.
- **A mistake gets its own answer.** Each lesson knows what can go wrong: no jump, the second jump too late, too
  long or while standing still, a slide in place of a slam, Grind let go of before the edge, a tap too early at
  the ridge. He names what to change, a breath after it has played out, and does not use the same words twice.
- **Help comes in steps.** After two misses the world slows down where the button is wanted. After three he offers
  to press the buttons for this one; whoever keeps going, or lets go, has said yes, and any button takes it back.
- **Quiet has its place.** Stories and praise wait for a pause that is long enough. When he has been talking a lot
  he keeps them to himself.

The game's own sounds are lowered while he talks. His level follows the effects volume, and with the sound off his
captions stay for as long as it would take to say them.

## Left to be found

He never brings these up: the slide, floating on a held spin, turning round in the air, grinding a plain edge, a manual.
Where one is found by accident he is glad about it. He knows more tricks by name than he asks for. The box behind the start is
for whoever looks.

## Measured

The ground is built from what the player can do, driven through the real movement code:

| On foot | |
| --- | --- |
| Run | 9 m/s after 0.75 s |
| Tapped jump | 2.1 m high, 5.1 m far |
| Held jump | 2.85 m high, 5.85 m far |
| Double jump, two taps | 3.95 m high, 8.6 m far; the second within 0.43 s of the take-off and shorter than 0.2 s |
| Steps | up to 0.2 m walked over, 0.3 to 0.55 m a stop, 0.6 to 1.9 m climbed without a jump, 2 to 3.6 m with one |
| Onto the board | Jump and the stick held for 0.55 s |

| On the board | |
| --- | --- |
| Cruise | 12 m/s, and 18 to 23 m/s with Jump held |
| On moss, or drifted sand (`groundSpeedLimit: 12`) | everybody at 12 m/s after 3 m |
| Off the board | Grab held |
| Rolling off an edge with Grind held | catches a rail 2.3 m out and 0.4 m down |
| Off a ramp of the garden | 0.58 s in the air when it is only rolled over, 1.18 s and 22 m far with Jump held on the way up and let go at the top |
| A flip, a grab | done where there are 0.9 s of air for it |
| Off the board in mid-air | three quick taps of Jump from 1.5 to 9 m before a wall of 3 m go over it |

Three things about the course follow from the engine and are easy to break:

- There is one rise that a board has to take on the side line, the kick at the end of the hill, and it has the whole hill
  behind it. A board that stops on an upward slope there does not get going again by itself.
- Decks are six metres deep, and the beach and the line are walled by containment paths. A plain wall lets a wallride
  through, and it lets go of somebody who is pressed along it past the end of a rock. A narrow deck lets Grind find
  its edge.
- Nothing drawn in front of the line begins sooner than the wall it belongs to, or it hides him where he stands
  before it.

## New Game

The level is made to open a first New Game. That is switched off for now: `OPENS_NEW_GAME` in
[`src/firstSteps.ts`](../src/firstSteps.ts). Switched on, a first New Game on a device opens here, and later ones go
to the map at once (storage key `solProtoFirstStepsV1`). The gate leads straight to the island map either way: no
score sheet, no crystal, gem or time. Leaving through the pause menu goes to the map as well and does not count as done. The
level keeps no progress in the save, apart from the fruit that was picked up.

The rules of the level are fields of its data, `gentle` and `lostBoard` before all, and any level can use them. See
[LEVEL_FILE_FORMAT.md](LEVEL_FILE_FORMAT.md#a-first-steps-course).

## Changing it

**A line.** Change it in `shore-thing-lines.ts` and in the seven caption files. `node tools/coach-voice.mjs` lists
what then has to be recorded. How to record it is in [AUDIO_PRODUCTION.md](AUDIO_PRODUCTION.md). Captions stay
under 60 characters.

**A place.** Move the number in `shore-thing-course.ts`. The friend, the scenery and the test read it from there.

```
npm run check:shore-thing                     all of it
node tools/test-shore-thing.mjs mistakes      one part: run, mistakes, stubborn, newcomers or edges
```

The test plays the level with the real player and the real friend: once without stopping, once as somebody who
comes back another day, once for each of the usual mistakes, once each for a player who only pushes the stick and one who
hammers Jump, and four times as a newcomer who does what he says, a second late and clumsily, two of them to the letter. It
fails if a request ends too late for somebody who never stops, if one line is said into another, if a mistake gets the wrong
answer, if anybody does not reach the gate or loses a life, or if anybody can be squeezed out through the side.
