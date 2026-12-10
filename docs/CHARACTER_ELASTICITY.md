# Character elasticity

Stretch, compression and rebound are a baseline animation principle across the
player, including new work. They are action-specific rather than one perpetual
whole-character wobble.

## Shared, editable layers

`src/animation/elasticity.ts` supplies profiles for all 30 current player clips.
Looping clips get named **Elasticity** procedural drivers, with exact loop seams.
One-shots get scalar keyframes for load, rebound and settle, ending neutral.
Existing authored length keys/drivers keep ownership of their channels, including
the strong Jump/Fall/Land, double-jump, charge and forward-roll deformation.
No existing joint key, speed or user-authored length track is replaced.

| Family | Treatment |
| --- | --- |
| Idle / crouch | Restrained breathing and weight transfer |
| Walk / run / crawl | Step-synchronized compression and extension; no replacement gait rotations |
| Swim | Stroke-sized torso/limb length changes |
| Jump / fall / land | Existing long-rise, apex-catch and cushion/rebound curves |
| Skate / ollie | Contact-owned stance plus the recovered large elastic arc |
| Grind / grab / rope / ledge | Modest elastic load; grip-sensitive arm channels protected |
| Slide / slam / bail / spin | Action-sized compression and release |
| Death / transitions | Finite load and settle, not a continuing bounce after the action ends |

Catalogue 31 adds these layers to saved player clips without overwriting existing
channels. The upgrade is idempotent; later edits or disabled drivers remain saved.
New Animation, initial empty documents and missing-active-clip recovery in the
Studio all use the same factory. Unsupported rigs without the independent length
controls are left alone rather than receiving invalid driver targets.

## Recovered ollie

`src/skateOllieMotion.ts` adapts the independent scalar curves present at repository
snapshot `91cf126` (11 September 2026, before the skating-contact rewrite).
It does not restore that version's on-foot hip/knee keys or overhead arm poses.
The reference includes 1.42× torso and 1.65× shin stretch, followed by apex
compression and a landing rebound. Eased real-control playback reaches roughly
0.73–1.58× shin length. A small delayed spine/arm/wrist follow-through restores
the loose motion, without a body rotation or a change to the physical jump.

Normal skate idle/charge/ollie foot spacing is reduced 25% (1.00 m to 0.75 m in
the default deck). Grinds, grabs, manuals and flips retain their contact-specific
widths. The narrower pose blends into those wider contacts rather than switching
foot targets instantaneously.

The previous shallow charge and proportion-aware knee spring remain. True length
deformation now sits alongside that knee motion; foot IK runs after both. The
bridge composes the elastic multiplier with any authored scalar pose, restores
it before the next frame and does not accumulate transformations.

## Vert air and spine transfer

`src/vertSkateMotion.ts` holds both. They are drawn only: no position, speed,
timer, contact or input window reads them.

**A vert air nobody is steering** (`VertAirMotion`) is not a held pose. Its
phases follow the rider's vertical speed as a share of the speed he left the lip
with, so a small air and a big one go through the same motion at their own pace:

| Phase | What moves |
| --- | --- |
| Rise | Trunk and head hang back down the wall behind the deck (the trail is worst at the lip and gone well before the top), the arms are pulled back off the launch, the hips lag the deck |
| Top | Everything comes level; he folds over his toes and tucks his knees, the arms stand off the body, the head has already found the lip |
| Fall | Trunk and arms trail up the wall, the legs reach for it, the up-wall arm is carried forward |
| Brace | From about half the lip's speed the arms come back down and forward, the elbows fold and the trunk squares up to the wall |

Every part follows its target on a spring of its own (`AIR_SPRINGS`: the trunk
firm, the head firmer, the arms loose and unlike each other), stepped exactly so
the motion does not depend on the frame rate. Loose springs swing past and come
back: that is the rebound. On top of the springs the arms and the deck keep
working for balance on two beats that never line up, seeded per air, so no
quarter second is a held pose and no two airs are the same; nothing uses a random
number. Amounts are in `VERT_AIR`. The `vert-air` profile shortens the trunk into
the tuck, lengthens it into the reach, and lengthens each arm as it is thrown;
deck contact owns the feet, so the legs keep their lengths. A grab, a flip, a lip
trick or a bail fades the idle out by its own weight; it is over within a second
of the air ending and the next one starts from rest.

**A spine transfer** (`sampleSpineTransfer`) is drawn the way the Shopify
skater makes his: crouched from the lip, folded small in a grab, let go for
the far wall. It is timed to the wall he actually meets (a hand's width inside
the far lip, where the wall is all but upright, so a metre or more below it),
not to the lip.

- **The turn** (`spineTransferTurn`) goes from one wall's normal to the other's
  at very nearly one pace, half linear and half eased, so he is turning as he
  leaves and as he arrives. It never winds up and never runs past the far
  wall. The simulation's own lie (`spineTransferNormal`, which eases
  `alignNormal` and which a skate camera reads) is the same turn: the drawn
  body is on it at every frame.
- **The crouch** comes in over the first sixth of a second and is his to the
  landing: knees bent over the board, arms out and forward, folded a little at
  the waist. He is never handed back stood straight.
- **The grab** is taken at once and let go a third of a second before the wall
  (sooner in a hop). In it he is a ball: hips down on the deck, knees folded
  past two radians, the board brought up to him. The grabs are the four of his
  that fold up small (Indy, Mute, Nose, Tail), a session's first the Indy and
  never the same twice running. A hop of under half a second gets part of a
  grab; under a fifth, the crouch alone.
- **For the wall**: letting go of the board he opens out of the ball only as
  far as that crouch, so he comes to the wall low over bent knees (about 1.3
  radians, where his ride stands at 0.65), as the Shopify skater does, and
  not stood up into the hang he left in (the `spine-transfer` profile reads
  the tuck and the rebound out of it). On the wall his knees take the landing
  up and come back out of it while the stance fades.

The grab is drawn only. The rig is given its own drawn kind
(`Player.grabDrawnKind`); the trick system's grab is never set, no grab phase
is entered, nothing is named, scored or judged at the landing, and the tuner's
release slider (the bail window of a grab that was taken) does not slow it. A
grab or a board flip the player takes part-way through is theirs: a flip takes
the stance away and it is eased back after; a grab in another style is reached
for once the drawn one has been let go.

The fold into the grab and out of it is the game's own grab transition (nine
frames each way, with the hang's leg stretch given up as the grab clip comes
in), so it is as quick as his other grabs and no quicker.

**One transfer in three goes over forwards as well** (`spineTransferFlips`),
given 0.62 s or more of flight to the far wall: of the transfers with that
flight, the first of a session, then its fifth and its eighth, one of every
three, chosen by the transfer's number among them so that a replay draws the
same one. A hop too short for it is not counted (`Player.spineFlipsFor`).
Timed to the real touchdown, Side Pipe Lab's cascade hop has just enough
flight when it is made at the lip, so a fresh session's first transfer there
goes over; made late, by hand, it has not and never does.
The transfer is already half a turn forwards about its own axis; the flip is
whole turns more in the same sense (one in most flights, two from about a
second and a half, never more than three and never faster than he can turn),
at one steady pace from the lip to the landing (`spineTransferFlipTurn`), as
the Shopify skater's is. It turns board and rider together about his posed
hips, so the hips stay over the board's place and the soles stay on the grip.
He goes round in the transfer's own grab, folded small, and lets go for the
wall as a plain transfer does. Cut short by an early landing it finishes the
nearer way in about a tenth of a second; a bail drops it at once.
It is drawn only: no grab taken, no trick, no points beyond the transfer's,
and the simulation's lie and a camera's up know nothing of it. It is the same
in a side-on pipe pair (Side Pipe Lab) and in a 360 park (the Beach spines),
where the park's own landing prediction re-times it as he flies.

Two rules that both layers depend on:

1. **Turn a joint in its parent, never through a world quaternion.** Under the
   rider's cartoon proportions (1.18 × 1.36 × 1.18) a bone's world matrix is
   sheared, and a sheared matrix has no single rotation to give back: the answer
   depends on which branch of the decomposition is taken. A side-on hang (a
   quarter turn, then a quarter turn) sits exactly on the branch point, so
   reading a world quaternion there pops a joint by up to 0.28 rad from one
   frame to the next. Neither the skate pose nor the shared two-bone IK reads
   one for a joint below the body. There are three cases, and a tool for each:
   - *a turn about a world axis* (the trunk, head and arms of a hang, the
     spine's lean on a rail): `turnJoint` in `src/skateAnimation.ts` carries the
     axis into the joint's parent with the parent's inverse matrix and turns the
     joint there;
   - *an aim* (a thigh pointed at where its knee must be): `solveTwoBoneIk` in
     `src/animation/ik.ts` carries both directions into the parent the same way
     and takes the shortest turn between them. Every caller gets this;
     `accountForParentScale` is kept for them and no longer changes anything;
   - *a whole attitude* (a sole on the deck, a palm on a rail): the joint is set
     against the rotation its own joints give it, every turn from the root down
     multiplied out (`rotationOf` in `src/skateAnimation.ts`). Where nothing is
     sheared that is exactly what the world matrix holds.

   The branch points are not only in a pipe: a rider turning on the flat crosses
   them too. Reading rotations back out of sheared matrices, one settled pose
   drawn facing other ways moved a leg joint by up to 14 mm in his own frame and
   turned a sole by up to 0.18 rad (a grabbing wrist by 0.31) against the deck.
   On Side Pipe Lab's course a sole jumped by more than 0.05 rad against the
   deck between two frames on 76 of 2,187 frames on the board, and where the two
   attitudes would not settle the leg was left unsolved: a sole 13 mm off the
   deck for one frame of the cascade's first transfer, 10 and 11 mm for one
   frame of two hangs. A pose no longer depends on which way he faces, no joint
   changes hemisphere from one frame of a hang to the next, and on that course
   the soles sit flatter on the deck (0.6° out of its plane at the median, from
   1.8°) and square across it.
2. **Nothing is switched.** The idle's weight follows how much "up the wall"
   still means as the body comes upright, and a transfer takes the upper body
   off the idle over its first quarter; the way his chest faces is a direction
   that goes round with him in a spin, not a sign.

`npm run check:vert-air` (`tools/test-vert-air-motion.mjs`) pins the curves,
then the real rig in real pipes: head 0.36 m under the hips' line going up and
0.19 m over it coming down, the up-wall arm lower on the rise than on the fall,
neither arm ever held (the old pose froze for its last 14 frames), soles within 3 mm, one instant drawn five
times giving one pose, no part's pace changing by more than 0.02 rad from one
frame to the next in a hang, and in a transfer the drawn body behind the even
turn, then ahead of it, then 0.20 rad past the far wall and on it at the end.
The cascade's transfers are drawn once more at eight instants a frame: both
soles within 3 mm of the deck at all 720, and neither turning against it by
more than 0.02 rad between two of them (0.002 measured; 0.11 before). They are
then drawn the way the game draws them, through its authored animation
runtime, where the centimetre was: within 3 mm on all 90 frames (1.00 mm
measured; 13.13 mm on frame 22 of the first before).
A test steps the Player with `step()` alone: the step draws the pose itself,
and a second `syncVisual` runs every spring at twice its speed.

## Garment and contact ownership

Shorts now have two garment-only length bones underneath the real upper-leg
joints. These extend the existing three-bone skin with each elongated thigh, so
the lower legs remain inserted. During compression knees nest inside the original
hem, avoiding a pinched crotch from shrinking only the leg-weighted vertices.
The waist follows the pelvis. Actual leg joints remain unscaled, source geometry,
UVs and weights are unchanged, and Shorts Width/Height/Depth remain independent
Character Lab settings. Bone knobs, gloves, shoes and the head do not inherit
whole-rig scale.

Order: legacy pose → authored keys/procedural drivers → independent elasticity →
character proportions/garment response → final foot/palm contacts → render
interpolation. Gameplay movement and normalized collision stature are unchanged.

## Vert run-up

`player.vert-climb`, `player.vert-leap` and `player.vert-miss` (`src/animation/vertRunUp.ts`; the rule and
the plan they are scrubbed by are in `docs/VERT_RUN_UP.md`) each have a profile of their own, keyed to the
clip's own beats so the deformation lands with the pose and not near it.

| Clip | Profile (torso, upper arm, forearm, thigh, shin) | Where it squashes and stretches |
|---|---|---|
| `vert-climb` | .12 .06 .09 .10 .13 | squash into the wall step, stretch up the wall reaching, squash folded over the coping, stretch through between the arms, squash onto the leading foot, stretch in the first stride |
| `vert-leap` | .15 .09 .14 .14 .18 | a gather, the full squash of the load, full stretch off the toes, and full stretch again as his hands take the lip, let out to neutral as his weight comes onto his arms (the hang's own profile takes it from there) |
| `vert-miss` | .15 .09 .14 .12 .16 | the same leap; full stretch at the top with the lip still above his fingers; a squash as the transition takes his knees; the hardest squash where his seat hits; packed tight going over his shoulder and his hands; a stretch as he pushes off them and his legs come down; a squash as his feet take him; a last stretch standing up, let out to neutral |

The hands and feet these clips hold (coping, wall, ground) are solved after the segment lengths, so a
stretched arm still has its palm on the coping. The pelvis is placed by gameplay and is not scaled.

## Rail clamber

Going over a bar that lies across his way (`RAIL_BAR` and `RAIL_VAULT` in `src/player.ts`; the rule is in
`docs/LEVEL_FILE_FORMAT.md`) is one move, on foot and on the board: a side vault off one hand, `player.rail-vault`
(`src/animation/railVault.ts`). It is given the time a move with weight in it needs, 0.92 s in four parts:

| Part | Seconds | What he does |
|---|---|---|
| gather | 0.18 | the take-off foot goes down and holds; he folds over that bent leg, the hand goes out for the bar and the other arm back; lowest at 0.14 s |
| up | 0.22 | off the foot long, the free arm thrown through; onto the hand and onto his side; over the bar on a straight arm with both legs level beside it |
| down | 0.20 | the arm gives and pushes; the far leg reaches for the ground; he is upright again as it comes down |
| land | 0.32 | the landing leg gives, lower than the gather (0.1 s); he comes back up past his height (0.22 s) and settles into the stride |

Gameplay owns the clock, his pace across the bar and his pelvis; the clip is the pose. His pelvis sinks 0.24 m
in the gather, passes 0.58 m over the bar's top, sinks 0.28 m as the landing gives and comes back 0.05 m past
standing. Nothing in it is done by both sides at once: the hand leads the chest, one leg the other, the free arm
is carried round by the turn of his body and comes down behind him, and the arms change over as he comes up.

| Profile | Torso, upper arm, forearm, thigh, shin | Where it squashes and stretches |
|---|---|---|
| `rail-vault` | .14 .08 .12 .12 .15 | keyed to the clip's own beats (`RAIL_VAULT_ELASTIC_BEATS`): the full squash at the bottom of the gather; a stretch off the foot; a little length over the bar; the full stretch reaching down; the full squash as the landing gives; half a stretch at the top of the rebound and a small squash as it is spent |
| `rail-vault-board` | .12 .08 .12 0 0 | on the board, outside the clip (`skateRailVaultElasticity`, the same curve): the sink on the deck before he steps off it, and the give and the rebound as he comes down on it. The deck owns both feet then, so the legs keep their lengths |

The squash shortens his legs, so the gather and the give are deep enough that his knee bends as well.

His take-off foot is held where it was planted until that leg is at its length, his landing foot where it comes
down, and his hand at one place on the bar while it bears on it; each is solved after the segment lengths and
only as far as the limb goes. No foot crosses the bar lower than 0.1 m over its top.

On the board he sinks on the deck, steps off it onto his take-off foot with the deck coming up in his other
hand, and goes over as on foot with the deck carried beside his hip (its nose up as it comes to the bar, level
over it, its tail up as that follows). Once the whole of the deck is past the bar it goes back under his folded
legs in the air, he comes down on it with them opening, and the landing's give and rebound are in his knees, his
back and his arms on the deck. He is skating throughout, and has the speed he came with as he lands.

## Board clamber and board ledge grab

A ledge met on the board that is too high to roll onto, and within reach, is gone up with the board
(`BOARD_LEDGE` in `src/player.ts`; the rule is in `docs/LEVEL_FILE_FORMAT.md`). There are two moves, and he is
skating before, during and after both: `player.board-clamber` and `player.board-ledge-grab`
(`src/animation/boardLedge.ts`). Gameplay owns the clock, his way up the face and over the lip, and his pelvis;
the clips are the pose, scrubbed by that clock. Each is as long as its ledge asks: the clamber 0.36 s and 0.1 s
for each metre it rises (0.46 s onto a 1 m top); the grab 0.5 s and 0.12 s for each metre over 1.25 m.

The clamber, as shares of its length:

| Part | Share | What he does |
|---|---|---|
| roll in | 0–0.12 | from the ground only: still on the deck and sinking on it, the right hand going down for the deck's edge and the left out for the top |
| step off | 0.12–0.27 | the left foot goes straight down to the ground beside the deck, toes first, and takes his weight, and the deck's nose comes up into his right hand; he is lowest as the foot is loaded, 0.3 m under where he rode, and its knee gives (about 30°) and straightens again as he goes up off it |
| up and over | 0.27–0.64 | up off that foot with his hand on the top; the right knee leads the left over the lip; his hips pass 0.62 m over the top on that arm, the deck on its edge at his right hip with its wheels out |
| put | 0.64–1 | the arm pushes him on and trails; his legs open down and the deck goes level under them; he is let go just over the top |

Met in the air (an ollie that came up short) there is no roll in and no foot on the ground: the deck is in his
hand from the first frame, his pelvis is held no more than 0.33 m over the top while his hand bears on it, and
he goes over as he does from the ground. Come to it higher than his arm reaches down, he folds over the lip and
the hand goes with him without bearing.

The ledge grab, for a lip over his chest that an ollie has brought within reach:

| Part | Share | What he does |
|---|---|---|
| off | 0–0.07 | in the air over the deck with the left arm thrown up for the lip; the deck is taken in his right hand |
| catch | 0.07–0.17 | his fingers are over the lip and he is at his full length under it (his pelvis no more than 1.05 m under the top), his legs still trailing the way he came |
| gather | 0.17–0.38 | his weight comes onto the arm and his legs swing in to the face, the left foot first; gathered against it with his knees up |
| drive | 0.38–0.62 | the left leg throws him up the face and the right knee comes up for the top; the pull turns into a press with his chest at the lip |
| over | 0.62–0.82 | hips over the lip on a straight arm, knees under his chest, the deck level at his hip |
| put | 0.82–1 | the arm pushes and trails; his legs open down for the deck going under them |

Both end the same way. He comes down onto the top as off a kerb, and gameplay keys the landing on the deck
(`BOARD_LEDGE_AFTER`, 0.36 s): he is let go folded over the deck, his pelvis 0.23 m under his riding height;
it gives to 0.31 m under it by 0.12 s, is back up at it by 0.24 s and settles. That is as deep as an ordinary
ollie's landing and twice as quick.

| Profile | Torso, upper arm, forearm, thigh, shin | Where it squashes and stretches |
|---|---|---|
| `board-clamber` | .12 .07 .11 .10 .13 | keyed to the clip's own beats (`BOARD_CLAMBER_ELASTIC_BEATS`): a squash building as he sinks on the deck, fullest as he steps off it; all but his own length again as the foot is loaded; a stretch going up off it onto his arm, fullest as the foot leaves the ground; a squash folded over his hand at the lip; a stretch as his legs open down for the deck, and his own length again as it is under his feet. Gameplay keys the same lengths while he is still rolling in (`skateBoardClamberElasticity`), so the sink is one curve across the frame the clip becomes his pose |
| `board-ledge-grab` | .13 .11 .15 .11 .14 | keyed to `BOARD_LEDGE_GRAB_ELASTIC_BEATS`: a little length as the deck is taken; the full stretch at the catch, his whole weight on one arm; the full squash gathered against the face; long again up it; a squash over his hand at the lip; a stretch opening down for the deck, and his own length again as it is under his feet |
| `board-ledge-board` | .12 .08 .12 0 0 | back on the deck after either (`skateBoardLedgeElasticity`): the give and the rebound as he lands on the top, his trunk to 0.88 of its length by 0.12 s and 1.06 by 0.24 s. The squash comes on from his own length, where the clip leaves him (each clip's lengths end as they begin, at 1), and is whole as the landing has given. The deck owns both feet then, so the legs keep their lengths |

Two things about these lengths are not what they look like. A limb that holds something is keyed short only
where it has room to be: his pelvis is where its path has it, so a planted leg keyed short under it is a
straighter leg, and one keyed long is a more bent one. That is why the clamber is nearly at his own length as
the foot is loaded, and its knee is what gives. And the board air's own lengths (`SKATE_OLLIE_LENGTH_KEYS`: its
tuck, and its landing's catch) are not these moves': rolling in he is on the deck, not in the air, and that
tuck is not applied (it cut his legs by a fifth, and lifted his feet off the deck); the landing on the top is
keyed by `board-ledge-board` alone (with the air's catch over it his trunk was squashed to two thirds of its
length).

What is held is solved after the segment lengths and only as far as the limb goes: his left hand at one place
on the top while it bears on it, the foot he stepped off onto where it came down, each foot where it is set on
the face in the grab, and his right hand under the deck's rail while it carries it. Nothing of him or of the
deck is in the ledge or the ground on the way: his soles, heels and toes, his knees and his palm are kept out
of both, his feet are level on what they are on, and the deck's nose, tail and wheels clear the lip and the
ground. Nothing is somewhere else from one frame to the next either: a foot or a hand goes no further in a
frame than a limb swings (15 m/s), no foot is tipped faster than a foot turns, a knee is turned out of the
ledge over three frames and let back over as many, and his pelvis is on one path from the frame the move
begins. The foot he steps off onto reaches for its place at the leg's full length from the frame it leaves the
deck (his pelvis is still too high for it to be down), and what keeps a foot out of the ground or the ledge
moves it there in a line: a leg solved part of the way to a place swings its knee part of the way round, and
slid the planted foot.

An ollie popped right at the wall takes the deck up with its nose already in the face: the ride draws it there
as he rolls in. It is not thrown up the face for that. The lift it was owed as it was last drawn is given as it
goes out from under his feet (the first half of its 0.12 s to his hand), and by then its nose has been popped
up out of the face, two or three frames. Given at once, that lift put the deck up the face for one frame and
brought it back down: 0.6 m with the board at full size. The deck's reach is the board's own
(`skateboardSettings`), so at 0.74 of that size its nose is less far into the face and the throw is smaller;
the check holds the deck's middle to coming back down no more than 0.03 m over the move's first six frames, and
reads 0.08 m without this.

Popped there he is hardly off the ground either. Met in the air he is off the deck from the move's first frame,
his legs hanging as long as they are, so the ground he left is kept under his feet from that frame. (From the
ground it is kept under them once he has stepped off the deck: until then they are on it.) With the board at
0.74 the deck rides lower, and without this his toes were 0.13 m under the ground for that frame.

Met in the middle of a trick, the move has all of him from its first frame. A deck mid-flip is caught in his
hand, and the spin a flip is begun with (or one he was in on the ground) ends there: left running, it turned
him a whole turn round through the clamber with his hand 1.2 m off the top. The playable-motion overlay comes
to the move out of the pose he was last drawn in, over its own 0.07 s, whatever hand-over the trick was still
in (a trick's goes on standing his feet on a deck that is in his hand now). No trick of the air before it is
landed through it: a grab let go in time pays no burst on the top, and his pace off it is the move's own. A
grab he has not finished letting go of (its 0.15 s release is its bail window) keeps its own ending, the
wall's or the hang's.

## Focused verification

- `npm run check:animation`: core suite/migrations, IK, runtime routing, fixed-length
  leg solve, arm clearance, charged ollies and all-clip elasticity coverage. The
  IK test turns a leg under a (1.18, 1.36, 1.18) body as one piece through the
  side-on hang (3,603 orientations, a thousandth of a radian apart): the solved
  hip and knee do not change and the foot turns with the rig, to 1e-6 rad.
- `npm run check:vert-air`: the vert-air idle and the spine transfer, as curves
  and on the real rig in Side Pipe Lab's pipes (see above: the body on the
  eased turn, the clock on the real touchdown, the grab drawn and never taken,
  hand on the board, hips on the deck, knees never straight, the wall taking
  them up), and the transfer that goes over forwards
  (`tools/test-spine-transfer-flip.mjs`): which transfers do, the turn's
  curve, and on the rig a whole turn more than the lie about his hips, in the
  grab, no grab taken or trick called, the plain transfer's score.
- `npm run check:vert-run-up`: the three vert run-up clips on the real rig on
  eleven fixture walls: hands on the coping, pelvis on its path, nothing popping.
- `npm run check:board-ledge` (`tools/test-board-ledge.mjs`): the board clamber
  and the board ledge grab on fourteen fixture ledges. 38 rule checks (which
  tops are gone up from the ground and from a board air, at what pace, what
  is left alone, and what a flip, a spin or a grab he was in comes to), then
  five performances on the real rig (the clamber from the ground, from a board
  air and out of a flip, the ledge grab, and the ledge grab from an ollie popped
  right at the wall): on the board before and after, nothing in the ledge or the
  ground, the left hand on its hold and the deck in the right, feet on the deck
  rolling in and the planted foot still, the sink, the crest and the landing's
  give and rebound, its squash the move's own, and no part of him further in a
  frame than a body moves. The deck's measures are read from the board's
  settings, at whatever size it is; popped at the wall, the deck is not thrown
  up the face and brought back down.
- `tools/test-skate-contacts.mjs`: 13,382 contact/trick frames; 1.99 mm maximum
  sole and 1.00 mm palm error in the fixture. 552 of them are settled poses
  (air, ride, charge, manual and every grab, in both stances) turned on the
  spot through 24 headings and drawn again: leg joints within 0.2 mm of where
  they were in his own frame and soles within 0.001 rad of how they sat on the
  deck (0.02 mm and 0 measured), a grabbing palm and wrist likewise.
- `tools/test-skate-charge-ollie.mjs`: 1,344 campaign/park tap/full ollie frames in
  both stances; exact controller position/speed/state parity, roughly 1.48 mm
  maximum sole error, no deep two-legged squat.
- Shorts geometry/rig, on-foot idle/charge recovery and recorded world-map
  locomotion checks pass. The map remains free of gameplay skid poses.
- Local review entries: `skate-charge-review.html` (including phase pauses and
  slow motion) and `idle-review.html` (real idle/walk/run/crouch/crawl inputs).
  Keep `nocrt` during review. These do not save settings or animation drafts.

Numerical checks cover the fixture, not arbitrary extreme character proportions.
Future clips still need motion review for their actual poses and contact needs.
