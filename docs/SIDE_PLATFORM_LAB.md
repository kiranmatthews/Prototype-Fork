# Side Platform Lab

The second side-scrolling test course: **Side Platform Lab** (`side-platform-lab`,
`src/levels/side-platform-lab.ts`). [Side Pipe Lab](SIDE_ON_PIPES.md) is about halfpipes seen across
their section and carries the platforming objects that fitted between them. This one carries **every
other platforming object the game has**, one station each, so that each can be played on its own.

Direct link: `?playtest&level=side-platform-lab`. In the menu it is `Side Platform Lab`.

It is 1,943 m long and is laid out like the other lab: one east travel zone on a single plane (z = 0,
held by two unseen walls), seen from the south through the same long lens, so it reads left to right and
flat. There are **30 stations**. Each opens on a checkpoint (38 in all: `K` and `L` warp between them),
shows its object once where a mistake is cheap, and then once more with something at stake. Stations 1
to 21 are walked; 22 to 29 are a board line; the last is the prizes.

Everything below was measured with the real player in this engine. `npm run check:side-platform`
(`tools/test-side-platform-lab.mjs`) plays every station and the whole course, and
`tools/side-platform-lab-bot.mjs` is the scripted player it uses.

## The stations

Distances are from each station's start; heights are over its floor.

| # | Station | x | What is there | What it asks |
|---|---|---|---|---|
| 1 | Ramps | 0–50 | a `ramp` rising east 1.5 m in 6 (yaw −90), a block, a `ramp` falling east (yaw 90); then a 1.3 m kicker to a 4 m gap | walk them; **jump** off the kicker (a walker is not thrown by a ramp: run off it and he falls 0.5 m short) |
| 2 | Rolling ground | 50–98 | a 32 m `terrain` strip, splined through +0.9, −0.4 and +1.1 m and bumped (no kerbs: seen from the side, the near one hides him to the chest) | run it |
| 3 | Timber road | 98–144 | a 30 m `woodpath` on its own timber trestle over a pool, humped 1.4 m | run it; boxes on the hump; see [timber road](#timber-road) |
| 4 | A log | 144–168 | a `log` (1.1 m) | a tap over it |
| 5 | Ice | 168–228 | a 14 m ice sheet (`slip`, `iceGrip` 0.12); an 8 m ice chute down 2 m (`slipGravity`) onto a 10 m run-out and a 3.5 m gap | slide; a tap at the brink; see [ice](#ice) |
| 6 | Sticky floor | 228–268 | 9 m of goo (`tex: 'goo'` with `groundSpeedLimit` 1.4); then 6 m of it with boxes standing in it | trudge: the 40 m take 13 s; see [sticky floor](#sticky-floor) |
| 7 | Water | 268–318 | a pool to swim, 22 m long and 2.65 m deep, a ramp in and a ramp out; then 4 m of water that kills | swim; a tap over the second |
| 8 | Arrows and steel | 318–366 | `empty` boxes, a `multihit` box, a wooden arrow (`bouncy`) at a 4.6 m wall, a deck of three steel crates (`metal`), a steel block (the `metal` part), a steel arrow (`metalbounce`) at a 6 m wall | a hop at each wall comes down on its arrow; **Jump held** onto the steel arrow (20 m/s against 16) |
| 9 | Explosives | 366–426 | a wooden box and a `tnt` between four wooden boxes; a `nitro`; a `nitrobang`; a `nitro` under a 2.6 m roof, a life on the roof | jump onto the TNT and leave (3 s: it takes its four neighbours); jump the nitro; **spin the green `!`**, which clears every nitro, the one under the roof included |
| 10 | Spin bridges | 426–478 | an 8 m `spinbridge` leaf; a 10 m one with `hold` 4 | spin beside each: the first lies down for good, the second for four seconds, and then it is let go; see [spin bridges](#spin-bridges) |
| 11 | Rope bridges | 478–546 | a 22 m suspended deck (`bridgeSpan` boards, hand ropes, bearer ropes); a 20 m one with two rotten boards (`crumble`) | run: the deck gives 0.5 m under a runner, 0.8 m under a body stood at its middle, 1.4 m when jumped on; a rotten board shakes for 1 s and falls |
| 12 | Trampolines | 546–598 | a rope `trampoline` set in the floor; one on four piles over a pit, against a 5 m wall | walk onto the first (it gives 0.4 m under you) and hop on it; jump onto the second with **Jump held at the landing**; see [trampolines](#trampolines) |
| 13 | Rope swings | 598–706 | a `ropeswing` over a trench; two in a row over a drop, half a round apart; one whose anchor ferries 8 m each way | see [rope swings](#rope-swings) |
| 14 | Moving decks | 706–798 | a wheel of two decks (`orbit`); a sliding springboard (`bounce`) under a 3 m shelf; a turntable (`spin`); a lift with a brazier (`lit`) | see [moving decks](#moving-decks) |
| 15 | Pendulums | 798–882 | a ramp up to a ledge; four swinging ACROSS the line (one; two half a beat apart; one over sticky floor, slower), then one swinging ALONG it | a running jump off the ledge catches the first one's **chain**: climb it, take the fruit, leap off. Pass each of the four as its bob leaves the line (high is off the line, low is on it); see [pendulums](#pendulums) |
| 16 | Rolling stones | 882–942 | a `stone` rolling 9 m each way ALONG the line at 5 m/s (`axis` x); one rolling across it at 6 m/s | jump the first as it comes (the top of a tap over it); pass behind the second |
| 17 | Fire | 942–996 | two `torch`es; a `firetiki` head breathing across the line; two more out of step, one turning; 4 m of lava | pass each head as its breath stops (a 5 s round: cool for 2.7 s, a warning for 0.8 s, fire for 1.15 s); a tap over the lava |
| 18 | Thorns | 996–1036 | three `thorn` patches 7 m apart, the last two wide | a tap over each (a landing has 2 m of run before the next) |
| 19 | The bull | 1036–1082 | a wooden box and a `charger` on a 20 m floor of its own | wait off its floor until it has charged; spin it while it stands dizzy (it is harmless then) |
| 20 | The turret | 1082–1132 | a steel crate; two holes 1.6 m deep; a `sentry`; a wall at its back | see [the turret](#the-turret) |
| 21 | The bird | 1132–1166 | a `moa` | spin it |
| 22 | Ropes | 1166–1236 | a 13 m `rope` over a trench; a 21 m one over a drop (it snaps after 3 s of grinding) | jump, **Grind**; you come off its far end on the board |
| 23 | Speed pad | 1236–1340 | a `speedpad` (22 m/s, riders only), its green chevrons running east; a 2×2 wall of boxes; a 3 m ramp down | mounted (Jump held with a direction for 0.55 s), over the pad at 21.9 m/s, through the boxes at 20.9 |
| 24 | Loops | 1340–1536 | two side loops, each open at both ends: a 4 m one with a pad (36 m/s) 8 m before its foot; a 4 m way down to a 5 m one with no pad | the pad carries you round the first with nothing held; **Jump held** from the second's checkpoint, down the way down and all the way round. Both go round backwards too, on the accelerator: the first from its second checkpoint, the second from its run-out. On foot each is a wall you come up short on; see [loops](#loops) |
| 25 | Ferrying rail | 1536–1586 | a 12 m `rail` travelling 4.6 m each way over a 19 m drop | Hold Circle on the run-out from the second loop until the rider steps off. Jump with Grind as the west end nears the brink. Hop off the east end. |
| 26 | Trick gate and trick rail | 1586–1682 | a `trickgate` (kickflip); a `trickrail` (heelflip) | an ollie and **Spin with the stick at rest** in the air that goes through the gate; an ollie, **Spin with the stick right**, and Grind at the rail the flip makes real |
| 27 | The spine | 1682–1726 | a 1.2 m step and a `grindosaurus` walking 3 m each way | Hold Circle to step off the board and jump onto the step. Jump with Grind onto its back as it comes west. Ride off the east end. |
| 28 | The ball | 1726–1757 | a side-on pipe with an `angryball` in it | drop in; spin as the ball comes; pop out east |
| 29 | Glass and the board trip | 1757–1807 | two glass panes and a hung sign (`breakable`); a `tumblezone` with `checkpointTrip` between two posts | ride through all three; the plane takes your board and puts you on your feet |
| 30 | Portals and prizes | 1807–1919 | a `returnportal` over a 32 m chasm; an arrow under a door in the air (`airOnly`) to a `cloudRoad` with the blue `colouredgem` and a portal back; a steel arrow up to the ledge the `bonusplatform` stands on; the `crystal`; the `gate` | see [the finale](#the-finale) |

### Timber road

What stands under a `woodpath` is carpentry (`WOOD_PATH_CARPENTRY`; the rules are in
[UNITY_BACKPORT_PRIMITIVES.md](UNITY_BACKPORT_PRIMITIVES.md#what-stands-under-the-deck)), and this road is
the lab's piece of it.

- **Everything stands on something.** Planks lie on stringers, stringers on a cap beam at each bent, the cap
  on two posts, and a post on a sleeper where there is ground under it or driven as a pile where there is
  not. Nothing ends in the air.
- **How it is braced depends on how tall it is**: stubs under 1.2 m, knee braces up to about 1.9 m (3.8 m
  on ground), and above that panels about 3 m high, the top one crossed and the ones under it a single pole
  over a girt. Over ground the lowest 2.3 m carry posts only, so the way under a boardwalk stays open.
- **Timber is stout and a little crooked**: a post is 0.23 m in radius under a 5 m deck, every joint on a
  post is lashed with rope, and every member runs on past its joints.
- This road's posts are piles: it is given a base in the pool under it (`supportBaseY`), so they all stand
  in the water whatever the deck does over them.
- What a body meets has not changed: the deck, and the same plumb column under each end of every bent.

### Ice

- **On foot both shoes stay on the ice.** Pushing, he strides: each foot in turn slides back and out under
  a low pelvis and slides forward again without leaving the surface. With the stick let go and speed in
  hand he coasts braced, one foot a little ahead, arms wide, correcting. Neither steps. (The walk this
  replaces was never seated on the floor: its soles rode 15 to 29 cm over the ice. Both soles are now
  within a centimetre of it, measured on the drawn shoes.)
- **A board lies on sloped ice.** On the chute (14 degrees) the deck used to stand level, 14 degrees off
  the slope it was rolling down. The whole rig is now laid on slick ground under a rider, as a park's ground
  lays it: the deck is on the slope within a metre of coming onto it.

### Sticky floor

Slow ground painted as goo (`tex: 'goo'` with a `groundSpeedLimit`) is a sticky floor. The pace is the
limit's, as it is in sand; what changes is what it looks like, and it changes for whatever is on it.

- **Crossing the edge.** Sprint in from either side. The shoe nearest the next
  plant catches first and the shoulders pitch forward. That shoe stays down as
  the walk starts. On dry ground the legs pick up the running stride while the
  upper body finishes pulling free. The first push-off gives way to the normal
  flight between running steps. Jumping interrupts either transition immediately.
  Check both lead feet with `npm run check:goo`.
- **On foot** a step is a strain, a pop and a splat. The shoe behind him is stuck and he goes on without
  it: the pelvis is held back and turned toward it, the chest leans into the pull, and the leg goes straight
  and then longer than itself (up to a third). Then the whole sole lets go at once: the leg snaps short, the
  foot is whipped up under him, and everything that was held back goes forward past its place, a moment
  late each (pelvis, chest, head, hands), and comes back. The foot is slapped down ahead, heel first, and he
  sinks onto it, the trunk squashed by the landing. A planted shoe does not slide (the walk is played at the
  pace that holds it where it stuck: 0.1 m/s at the most, measured).
- **It goes round without a hitch.** The first walk hitched twice a cycle: as each shoe came free, the pull
  that drove the chest and the head went from all to nothing in a twentieth of the cycle, and the head
  jumped up to 4 m/s in a single step. Now every part of it is a curve or a spring settled into the cycle,
  each drawn after what it hangs from, and the clip's start is in the quiet of a carry: nothing above the
  legs jolts more than 1.4 m/s in a step, at the pop or at the join.
- **Strands.** Whatever of his leaves the goo draws a strand of it after: the heel and the toe of each
  shoe, and his palms and knees when he crawls. A strand thins as it is drawn out, lets go at 0.46 m and
  springs back into the floor. A jump out of goo takes its strands up with it until they let go.
- **A board** goes through it at the same pace with its wheels spinning in it. They spin and get nowhere
  (he is held back up to 7 cm, the tail slews out, the nose lifts, and he crouches into it with his arms
  up), then they bite and let him go (the tail wags back past straight and his chest is thrown on), every
  0.95 m, the tail going the other way each time. Gobs of goo are flung up and back off the rear wheels,
  60 to 70 a second, in a tail that thickens as they spin up and bursts as they bite, and land as splats
  that sink back into the floor; the front wheels throw a little out to the sides. The wheels are coated
  with it and the coat whirls round with them, fast while they spin in place; it wears off over a couple of
  seconds once he is out. He stays on the board. **A crawl** sticks and slips: every 0.36 m the floor has
  him, draws him back, and lets go.
- 1.4 m/s is a trudge with a step every 0.6 s. Goo at a higher limit is walked with the same walk, faster.

### Spin bridges

A leaf stands upright at a brink and is spun down across the gap. It is a floor only once it lies flat.

- **A body on the ground is held at the hinge while the leaf falls.** The upright leaf's wall retires the
  moment it is spun, and the leaf is a floor only when it has landed, 0.7 s later. A runner or a rider who
  spun it from the bank without slowing used to be off the brink and under it by then. He is now held a
  body's width short of the hinge for the fall: nothing smacks or trips him, he keeps his speed, and he
  goes on as it lands. A body in the air is not held: a jump with the spin in it goes on over the hinge
  and comes down on the leaf.
- **A timed leaf is a sprung one.** In the last sixth of a second of its hold it is drawn down a little,
  and then it is let go: it whips up, nearly half of the way in the first fifth of its fold.
- **It throws what it meets**, standing on it or in the air over it, on foot or on the board, as a
  wipeout: limp, up and back over the hinge, turning head over heels toward the bank, to crash on the bank
  it was spun from 3 m behind the hinge, bounce, lie for a moment and get up. The further out he stood the
  higher and longer the throw. In the lab test with the D rider, distances on the bank are measured back from the hinge and times start at launch.

  | Stood | Up | Turns in the air | First impact | First bounce | Back in control |
  |---|---|---|---|---|---|
  | beside the hinge | 2.8 m | 0.93 | 3.03 m, 0.63 s | 0.43 m | 3.53 m, 2.15 s |
  | middle of the 10 m leaf | 4.8 m | 1.43 | 2.98 m, 0.83 s | 1.46 m | 4.47 m, 2.73 s |
  | far end | 7.0 m | 1.66 | 2.92 m, 1.00 s | 2.12 m | 5.90 m, 3.27 s |

  It costs no life, and he cannot be hurt while he is down. A rider loses his deck, as in any
  board wipeout, and gets up on foot. The first landing gets the full bounce. Each impact leaves the
  body with a third of its speed along the bank. Give the bank 7 m of floor behind the hinge. The leaf comes up behind the body it threw
  and does not stand upright, a wall again, until he is clear of it.
- **Late for it**, a body that reaches the hinge while the leaf is on its way up is stopped there: the
  hinge is shut again the moment it is let go.

### Trampolines

Every `trampoline` is a rope one unless its course gives it a housing of its own: a knotted net lashed
into a timber frame, exactly as big as its pad.

- It is **walked on like a floor**, and the net gives under a walker (0.4 m at the middle of a 5 m one).
  It goes down no further than whatever lies under it: a net laid on a solid floor does not sag.
- **Landing on either net** gives about 6.5 m of lift at a bounce rating of 21. Hold **Jump** through
  contact to boost that to 26.25 and about 10.2 m. At the same landing height those arcs take
  about 1.22 s and 1.52 s. Moving fast enough during the rise adds one turn.
  Steering, the extra jump and the landing roll work as they do on Carlisle Coast.
- The whole of the pad throws, frame and all, as the plain pad did.
- A board that rolls onto one catches in the ropes and trips. Jumped onto, it is thrown like a walker.
- Both bounces clear the 5 m wall beside the second net. Ease off Right as you pass over the shelf.
- The side camera keeps its angle and lens. Bone Man sinks into the net, springs up through the
  frame and falls back past the same scenery. The camera lifts as he approaches the top of the
  picture, holds through the apex and settles back after landing.

### Rope swings

A rope hangs 6 m from an anchor 8 m over the floors, 5 m out from the brink it is jumped from, and
swings 3.4 m each way on a round of 4.6 s.

- **A tap jump off the brink runs into it whenever it is on the near side of straight down when he gets
  there**, three quarters of a second after he sets off. To the eye: jump as it swings toward you. Of 32
  jumps begun at points all round its swing, the 19 begun as it swung toward him caught it, and 12 of the
  13 begun as it swung away missed (the other was begun as it turned at the near end). Begun in the first
  third of its way back from the far end, it can still be on the far side when he arrives.
- A wider swing is harder, not easier: at 0.85 rad the rope's end lifts out of reach at the near end of
  its swing, and the catch is two slices of a third of a second in each round.
- Let go (Jump), a body is thrown up and steers itself 6.8 m on. The pair are 9.3 m apart and half a round
  apart, so the first is at the far end of its swing when the second is at the near end of its own, 2.5 m
  off: let go there and the second is caught in the air.
- **A leap is one action.** A tap, or anything under 60% of a charge, is a plain jump: the body comes away
  from the rope as it was, opens and lands like any jump. From 60% it is a backflip that has come round and
  opened before the ground. It is never part of each. (The old leap blended the two and solved the hands
  to a rope that had gone: a tap turned the elbows 97 to 121 degrees in one frame, a half charge every
  joint by 176, and he landed with his soles 0.4 to 0.8 m over the floor. No joint now turns more than 30
  degrees in a frame, and the soles are within 0.13 m of the floor as he lands.)
- **The next rope takes him at once.** The half second in which a rope will not catch belongs to the rope
  he left (and any within 1.7 m of it), not to every rope: a leap into the second of the pair is caught as
  it reaches it, with his arms out for it first.
- The fourth is a ferry. Its anchor travels 8 m each way on a round of 7.9 s and the rope under it barely
  swings. A tap off the brink meets a rope that is 1 to 3 m out; it turns at the near end 2.2 m out and is
  within reach for about a second as it does. It turns at the far end 4 m short of the floor: let go
  within 5.8 m of the floor.

### Moving decks

- **A walker slower than 6 m/s is held at the brink of a drop that would kill him** (he teeters). A deck he
  is to step onto therefore has to be under his first step: a deck that stops 10 cm short of the floor
  cannot be walked onto, only jumped onto or run onto. Here the wheel's decks lap the floor's edge by
  5 cm at each end of their turn, the turntable's ends lap both brinks when it lies along the line, and
  the lift fills its shaft from wall to wall (a 20 cm gap beside a deck is somewhere to fall into).
- **The wheel** (`orbit: [5, 3.2]`, `axis: 'z'`) turns one way only: a deck comes over the top going west,
  down past the west floor, under, and up past the east floor. It is stepped onto as it comes level with
  the west floor and ridden under, 3.2 m down, for 6.3 s.
- **The springboard** (`bounce: 24`) launches Bone Man about 8.5 m up. It slides 1.3 m each way and
  stays within jumping range of the 3 m shelf. Jump onto the board from the floor 0.8 m below it.
- **The turntable** (`spin: 20`) lies along the line every 9 s and is under both brinks for a second
  either side of that. Across the line it is a 3.6 m island, a tap from either floor.
- **The lift** (`lit`) carries a brazier, which is a light and nothing else.

### Pendulums

- A pendulum at `yaw` 90 swings across the line. From the side its swing cannot be seen, only its height:
  high is off the line, low is on it. Its gallows stands 7.2 m before and behind the line, off any floor
  6 m deep, so each post here has a plinth.
- **The fourth stands over sticky floor**, the same goo as station 6, and swings slower than the others (a
  half round of 3.5 s, against 2.5). At a trudge its ball's way on the line takes nearly 2 s to cross; as
  quick as the others it would leave 2.1 s between its passes, and it leaves 2.9: the second in hand that
  the sand it replaces gave at its own pace. Wait 2 m short of it and go as the ball leaves the line.
- **A swinging ball's chain can be held**, like a rope: caught a metre over the feet, climbed with up and
  down at 2.4 m/s, swung with, and left with Jump. The holds run from 1 m below the post down to 3.3 m over
  the ball's centre (on these 6 m chains: 1.0 to 2.7 m down, which is 6.0 to 4.3 m over the floor). At the
  lowest hold no swing of the chain brings the ball to a body hung from it; he can climb no lower. A ball on
  less than 4.7 m of chain has nothing to hold. The ball is as deadly as it was.
- **It is taken from the ledge.** From the floor the lowest hold is out of a running jump's reach, and a
  double jump's: the chain hangs within reach of the line only while the ball is on the line under it. (The
  one way from the floor is a full jump from a standstill under the post, begun as the ball goes by.) So a
  ramp leads up to a ledge 2.4 m over the floor whose end is 3.2 m short of the post. A running tap off the
  last 1.3 m of it goes over the ball and into the chain wherever the swing is (all 24 of 24 points of its
  round), near its top. Run off the ledge without jumping and he comes down 1.35 m short of the post, a
  stride from where the ball crosses the line (it is on the line within 1.25 m of its post): the place to
  wait is on the ledge.
- **This pendulum is turned 10 degrees from square** (`yaw` 100). Square to the line, a gallows' near post
  stands exactly in front of its chain as the side view sees it, and hides whoever is on it. Turned, the
  post stands 1.25 m east of the chain and the climb can be seen.
- Three fruit hang 8.7 m over the first pendulum and are taken from the chain's upper holds. Leapt off
  east from the top, he comes down 6.6 m on, short of the pair.
- **On a line seen from the side** a chain or a rope within a metre of the line in depth is caught from the
  line, and he stays on the line while he holds it: only the body the eye sees swings with it.
- A pendulum at `yaw` 0 swings along the line, and the side view shows all of it. The fifth is one: 6 m
  long, 1.1 rad each way, on a round of 6.3 s. Its bob is at head height or lower for a second in every
  three, anywhere within 4.7 m of its post, and up out of the way for two: the 9.4 m under it are run
  while it is up, starting half a second before it has risen clear. It hangs 0.9 m behind the line, so
  that its posts stand behind him and not through him.

### The turret

An orb flies 0.7 m over the floor at 10.5 m/s, one every 2.7 s, and the turret sees 32 m. It fires only
at what it can see: shown nothing, it waits.

- On one line, anything that stands between you and it hides you all the way back. Cover along the way is
  therefore a **hole in the floor**: 1.6 m down, against the wall nearest the turret, you are out of its
  sight and the orb in flight passes over your head. (At 1.2 m its muzzle, a metre up, still sees a body
  in the hole.)
- The holes are 7 m apart: out of one as an orb passes over it, and you are in the next before another
  arrives. The last is 3 m short of the turret. Out in the open an orb is jumped: a tap pressed a third of
  a second before it arrives.
- It sees behind itself as well. A 1.5 m wall at its back keeps the next station's checkpoint out of its
  sight; without it, a player warped there is shot in the back.

### Loops

A loop on one line is a **side loop** (`loopSide: true` on the loop `mesh`): from the side a ring standing on
the floor, entered at its foot and left at its foot. Across the line it is open at both ends, as a loop seen
from the front is: its way in is a lane behind the line and its way out a lane in front of it (`loopOffset`
apart, here 3.2 m, a ribbon 2 m wide), so the track never crosses itself. Its ribbon is a floor: its two
lower quarters are ramps, the near one rising from the way in and the far one from the way out.

- **The game keeps the lanes, not the player.** Within the loop's radius and a metre of its feet he is held
  exactly in the way in (short of them) or the way out (past them); over the next 8 m he is drawn back to
  the line, which he joins at the end of that stretch; the play plane's unseen walls stop a metre further
  out. On the loop's own ribbon he is in the lane of the quarter he is on, and in the air he keeps the lane
  he left the ground in. Toward or away from the lens the stick does nothing there. He is never anywhere a
  quarter of the other lane can reach: the ways in and out pass clear of each other at every height.
- **Ridden from either foot.** On the board he goes onto it at the foot of its way in going forward, or at
  the foot of its way out going the other way, and round it backwards; he comes off at the other foot, in
  the other lane, and is drawn back to the line. Jump is the accelerator on the flat and the pump on the way
  up. To go round, he wants at its foot:

  | radius | nothing held | Jump held |
  |---|---|---|
  | 4 m | 30.4 m/s | 19.7 m/s |
  | 5 m | 34.1 m/s | 22.1 m/s |
  | 6 m | 37.5 m/s | 24.3 m/s |

  (15.2 and 9.8 times the root of the radius, either way round. A board cruises at 12 m/s and the
  accelerator alone tops out at 23: a loop of up to 5 m is within its reach on a long flat, a 6 m one wants
  a way down or a pad as well.)
- **A stall rolls back out, as on a vert.** Too slow to reach the upright, he goes up its quarter and rolls
  back out of the foot he came in at, on the board, in the lane he came in on. Past the upright and too slow
  to stay on, he falls inside the ring and gets up: a fall, not a death. A board come down on either lower
  quarter from the air is on the loop there, going whichever way it was.
- **On foot it is a vert with nothing to hold.** Run at it from either side (or jumped at), it is the vert
  run-up's come-up-short: up the quarter, a spring as high as the overhang leaves room for, palms on the
  curve over his head, down the face and over backwards onto his feet. He cannot get past it on foot: this
  station is ridden.
- **It is solid.** Nothing goes through it: not him on either side of it, riding it, rolling back out of it
  or falling inside it, and not the board he loses. If any part of the drawn body would be behind its ribbon
  (a leg swung on as he comes off it past the upright), the body is drawn back inside the ring.
- **It reads from the side.** A shell behind the ribbon, a striped rim down each edge of it, and a frame
  standing behind both lanes (two raking struts, a post outside each flank, a sole plate, ties forward to
  the shell), none of it solid. **The view is held on it** while he goes round: the course's side view stays
  as it is, lifted for a tall loop (1 m for the 4 m one, 3 m for the 5 m one), and goes back to him as he
  leaves.
- **The first loop** (4 m) has a pad of 36 m/s 8 m before its foot: he goes onto it at 33.7 m/s with nothing
  held, 8 m up at its top. Backwards, from the checkpoint after it, 36 m of flat on the accelerator put him
  onto its way out at 23.1 m/s. **The second** (5 m) has no pad: with Jump held from its checkpoint, 36 m of
  flat and a way down of 4 m in 14 put him onto it at 27 m/s, from a standstill as from the first loop, and
  held round it he is 10 m up at its top; it wants the pump (with nothing held it would want 34.1).
  Backwards, Jump held along its 61 m of flat run-out puts him onto its way out at 23.5 m/s, where it wants
  22.1. With nothing held after the first loop he reaches the second at about 25 m/s: past its upright,
  nowhere near round, and he falls inside it and gets up.

### The finale

- A door on the ground is sunk 0.3 m into it: what a portal tests is the point at a walker's feet, and
  that is on the floor.
- A jump over the arrow passes under the door in the air (3.2 m up; a tap's feet rise 2.3). A bounce on
  the arrow goes into it, and comes out on the cloud 14 m up, where the gem is and the portal back.
- The steel arrow stands 3.4 m short of the bonus ledge, so that a jump over it is down again before the
  ledge's underside. The stone on the ledge is 1.05 m high and is entered by a jump onto it.

## What the course found out

Rules that were not written down before this course was built, each measured here.

- **Low roofs.** An underside 1.7 to 2.0 m up makes the ground under it read as there and not there; at
  2.3 m a jump under it ends inside the slab. 2.6 m is clean, and a jump under it rises 1.16 m: a nitro
  (1.15 m) under one cannot be jumped.
- **Boxes over a jump.** A jump that passes within a stride of a floating box is drawn up into it and cut
  short. A row meant to be reached from a bounce hangs 3 m clear of where the next jump begins.
- **An arrow stands against its wall.** A jump at the wall comes down on it and the bounce goes up the
  face.
- **A log is an obstacle only:** it has no top to stand on.
- **Board checkpoints** bank under steering or a neutral coast from 8.5 m/s, including the
  normal 12 m/s cruise. A slower coast rebounds. A spin or stomp also works.
- **In a board's air the stick left or right spins him.** A flip is thrown with the stick at rest or
  pressed for the flip alone; a direction held on into the landing is a landing half turned.
- **A stone needs flat ground under all of its run**: the slab the crossing stone rolls on is 24 m deep.

## What is not here

Five component types are in neither lab: `pipe` and `outline` are old save formats that load as other
parts; `worldmap` is the campaign's map table; `comboorb` starts a run that has to reach the gate in one
combo, which a bench of thirty stops cannot honour; and `rock`, the faceted boulder, was taken out of the
game wherever it wore the brick masonry texture (with the carved block statue, `idol`, and the low wall
that wandered across this line). It forms the sand outcrops in the waterpark. West, north and
south travel zones are camera directions, not objects, and every side-scrolling stretch in this game reads
left to right.

## Changing it

Stations are built in order in the level source, each from where the last ended, so a station can be
lengthened without moving anything by hand. Each exports its span, its checkpoints and its named places
(`STATIONS`), which the test and the scripted player read. After a change:

```bash
npm run check:levels
```

```bash
npm run check:side-platform
```
