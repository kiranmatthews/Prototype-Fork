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
| Tuck / hand-down slide on a [downhill road](LOW_ROAD.md) | Trunk folds short, stretches on the breath before it and rings once as the wheels bite; the arm that works is long; the deck keeps both leg lengths |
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

## Crates on the board

Use the `skate-crate` profile against the actual contact geometry. A slow
steered break keeps the current push or roll. A neutral bump and a faster
smash add knee and torso travel while the arms continue their normal swing.
Adjacent boxes hit in the same compression share its clock.

`src/skateCrateRebound.ts` finds the loaded truck, follows the lid as it
compresses and checks the other wheels against neighbouring boxes. The
hips follow the board with a delay. A second tap starts from the current
load and drives the leading hand and nose higher. Fit the soles after
changing the leg lengths and again on the return to ordinary air.

`src/skateMetalClamber.ts` locates the supporting rim. One glove braces
on the lid as the other scoops the deck around its edge. The leading
shoe takes weight at the top. The hand guides the board under the rising
feet before the wheels settle. An unassisted ollie keeps its own movement.
For an impact, `src/character/crateImpact.ts` shortens the loaded chains,
then passes the speeds of the rebounding limbs to the connected body.

Run `npm run check:crate-types` for the mounted contacts and handovers.
See [Skater motion](SKATER_MOTION.md) for timing and the port checklist.

## Rungs, wall contact and pit falls

On a [one-handed catch](../src/animation/ladderCatch.ts), let the hips swing
past the first glove and drop before the second glove reaches. Limit the dip
when a shoe can push off the floor. On a board, scoop the near rail with
the free hand. Keep the deck rigid through the rebound.

During the [climb](../src/animation/ladderClimb.ts), shift weight through
the planted leg before lifting the other shoe around its rung. Keep a hand
and the opposite shoe on the moving frame. On [ship rigging](../src/animation/ladderRigging.ts),
lead across with the near hand and make room for the foot beside the knot.
Let the chest breathe at rest without sliding the holds.

Load the [jump](../src/animation/ladderCharge.ts) against planted hands and
feet. Carry that compression through the first push. On a [leap](../src/animation/ladderLaunch.ts)
toward a reachable neighbour, keep the chest facing the climbing surface until
the new hold takes the weight. At a [platform](../src/animation/ladderLandings.ts),
push through the last planted foot as the hands release in sequence.
See [climbing contacts](SKATER_MOTION.md#climbing-contacts-for-the-port)
for the timing and order of the solves.

On a [wallride](../src/skateWallrideMotion.ts), the wheels take the load.
The waist follows, with the forearms 35 ms behind it. Ease through a
single rebound, retaining the air pose for an early jump off.

The [pit fall](../src/animation/pitFall.ts) keeps the heading at the fatal
tick. The feet run in place for three kicks, pause in a split and fold
under the pelvis. The shins stretch first during the drop and the hands
trail overhead. See [Skater motion](SKATER_MOTION.md#timing-for-the-port)
for the timing of the plunge and return to play.

## Vert air and spine transfer

`src/vertSkateMotion.ts` holds both. They are drawn only: no position, speed,
timer, contact or input window reads them.

The street and vert poses use the same timing cues. In the motion study,
`OLLIE_LOW_A` raises the front knee first. In `OLLIE_HIGH_A` the trailing
knee then catches up as the board levels and the chest folds over the knees.
The street overlay in `src/skateReferenceLab/airMotion.ts` keeps the low
ollie's leading foot slide and adds that gather before the landing extension.
On a neutral vert air, draw the high knee up first and bring the deck
in toward the hips. Vary how far each shoulder opens and let the other
elbow fold for balance. Keep the soles on the banked board. The eyes
lead its return to the coping. In a half turn the shoulders carry both
arms through the change of stance.

On a [transfer to flat ground](../src/flatTransferMotion.ts), begin extending
the legs as the board crests. A low hop needs this earlier than a high exit.
On contact, follow the loaded knees with the chest and finally the wrists.
The recovery uses the same spine-transfer elasticity controls. Hold the
soles against the deck through the small rebound and leave the wheel path
and landing judgement unchanged.

During a deck trick the shoulders ease out of that pose while the flick
and wrap follow the moving deck from the first tick. The arms open from
the shoulders. Upper-arm and forearm reach peak at 1.16× and 1.22× on the
scoop flips, and 1.20× and 1.26× during the Impossible. Indy and Mute bring
the toe edge closer with bent knees and let the eyes lift ahead of release.

The final leg solve in `PlayableSkateMotion.blendTrick` keeps the controller's
shoe targets through the upper-body blend. For Backflip and Tornado Twist,
the shoes ride the board through the whole turn. `tools/test-skate-air-motion.mjs`
checks the displayed shoes against both faces of the moving deck in both
stances across all eight flips and both specials.

In Tornado Twist the shoulder and knee bend bring the grip within reach.
The leading upper arm and forearm peak at 1.88× and 1.98× rest length.
Reach full length at 88% of the grab and close the palm at 95%. Swing the
elbow outside the thigh on approach and release. Fit the head offset after
the final gaze rotation so the neck gap stays constant in the saved pose.
This last pass moves only the head mount and leaves the limb lengths alone.

**A vert air nobody is steering** (`VertAirMotion`) is not a held pose. Its
phases follow the rider's vertical speed as a share of the speed he left the lip
with, so a small air and a big one go through the same motion at their own pace:

| Phase | What moves |
| --- | --- |
| Rise | Trunk and head hang back down the wall behind the deck (the trail is worst at the lip and gone well before the top), the arms are pulled back off the launch, the hips lag the deck |
| Top | The high knee leads the tuck. The rider folds over the deck, keeps a free arm open and looks into the return. The bank continues a little past the apex. |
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

- **The turn** (`spineTransferTurn`) builds speed over its first fifth, coasts
  and eases onto the receiving wall over its last fifth. Speed and acceleration
  both start and finish at zero. The board passes wheels-down even on exactly
  opposed walls. Shopify Beach uses the same curve with a fresh landing
  estimate as it flies, adjusting only the turn still to go.
- **The crossing** keeps the camera and rider together. A paired halfpipe
  or shared mesh coping mirrors the collision point immediately. The renderer
  carries that distance across the ridge in up to 0.30 seconds, including
  between simulation steps. The Beach already flies across the gap.
- **The crouch** comes in over the first sixth of a second and is his to the
  landing: knees bent over the board, arms out and forward, folded a little at
  the waist. He is never handed back stood straight.
- **The grab** is taken at once and let go a third of a second before the wall
  (sooner in a hop). In it he is a ball: hips down on the deck, knees folded
  past two radians, the board brought up to him. The grabs are the four of his
  that fold up small (Indy, Mute, Nose, Tail), a take's first the Indy and
  never the same twice running. A hop of under half a second gets part of a
  grab; under a fifth, the crouch alone.
- **Arrival** opens the knees toward the trucks as the legs extend. The
  rider comes in low with about 1.45 radians of knee flex. On contact the
  knees compress a little further and rebound over 0.22 seconds as the
  ordinary riding stance takes over. The `spine-transfer` profile follows
  the tuck and rebound.

The grab is drawn only. The rig is given its own drawn kind
(`Player.grabDrawnKind`); the trick system's grab is never set, no grab phase
is entered, nothing is named, scored or judged at the landing, and the tuner's
release slider (the bail window of a grab that was taken) does not slow it. A
player flip temporarily takes over the stance. If the player chooses another
grab, blend the outgoing wrist and elbow into that reach. For a matching
grip keep the hand on the board.

Paired halfpipes, mesh ridges and projected park crossings share the same
handover. The head leads the fold while the shoulders retain the swing of
the hang. The knees gather over 0.16 seconds or the first quarter of the
flight, whichever is shorter. The arm eases into the solved grip as a
chain so the elbow keeps its bend. The reach takes up to 0.18 seconds and
the release up to 0.20 seconds. Both shorten with the flight. The cosmetic
grab clip takes over at 60% reach, then gives way to the same air on
release. A grab the player commands keeps its usual timing.

**One transfer in three goes over forwards as well** (`spineTransferFlips`),
given 0.62 s or more of flight to the far wall: of the transfers with that
flight, the first of a take, then its fifth and its eighth, one of every
three, chosen by the transfer's number among them so that a replay draws the
same one (a take starts at a level load or a restart, and its count starts
again with it: `TAKE_START_FIELDS` in `src/player.ts`). A hop too short for it is not counted (`Player.spineFlipsFor`).
Timed to the real touchdown, Side Pipe Lab's cascade hop has just enough
flight when it is made at the lip, so a take's first transfer there
goes over; made late, by hand, it has not and never does.
The transfer is already half a turn forwards about its own axis; the flip is
whole turns more in the same sense (one in most flights, two from about a
second and a half, never more than three and never faster than he can turn),
gathering speed and settling over the first and last 15% of the turn
(`spineTransferFlipTurn`). It turns board and rider together about his posed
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
2. **The hang blends into the crouch.** The upper body keeps the hang's
   momentum while the knees gather. The last of that swing fades over at
   most 0.176 seconds. The shoulders turn with the chest through a spin.

`npm run check:vert-air` (`tools/test-vert-air-motion.mjs`) pins the curves,
then the real rig in real pipes: head 0.36 m under the hips' line going up and
0.19 m over it coming down, the up-wall arm lower on the rise than on the fall,
neither arm ever held (the old pose froze for its last 14 frames), soles within 3 mm, one instant drawn five
times giving one pose, no part's pace changing by more than 0.02 rad from one
frame to the next in a hang. The cascade's transfers stay on the eased turn
all the way to the far wall. At eight samples per frame both soles must stay
within 3 mm of the deck and neither may turn against it by more than 0.02 rad
between samples. The authored animation runtime checks the soles again and
tests the camera and the rider at the start, middle and end of the first
rendered step across each ridge. `tools/test-authored-lip-contact.mjs`
also checks the diagonal mesh crossing. `npm run check:shopify-beach`
rides a projected transfer at the plaza pool and a late one at the spiral
bowl. Both must ride away with only the transfer points.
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

On the **low clamber** he winds down over the board, steps onto the left foot and drives the right
knee past his bracing hand. His trailing heel stays out through the first stretch. He looks down the
nose as both legs tuck, then opens the front leg and throws the free arm behind him. An ollie that
comes up short joins at the scoop. He reaches for the lip throughout the approach.

On the **high catch** his left glove hooks the edge at 17% of the climb. He swings from that arm,
sets his feet on the wall in succession and compresses at 38%. The board trails low while he gathers.
He kicks off the left foot, brings his chest over the lip at 62% and presses through the open palm.
At 82% his hips are over the top and the right hand has sent the board ahead of the knees.
When riding switch, the catching shoulder starts at the back. It turns square in 0.085 s and the
glove hooks the top 8 cm from the edge to take the load on time.

`BOARD_LEDGE_SWEEP` keys the nose angle and the forward and vertical travel of the right-hand grip
for each climb. The deck moves clear of his feet and turns onto its rail over 0.145 s. The return
begins 0.19 s before the end, with the deck flat under his feet by the last 0.02 s. The lift, roll and
sideways sweep each ease once on their own interval. The fingers close as the rail reaches the glove
and open as the wheels turn down. The hips shift across the support hand and back into skate stance.

After touchdown, `BOARD_LEDGE_AFTER` carries the first compression to 0.105 s, the rebound to 0.235 s
and a small second dip to 0.335 s. The arms follow the shoulders 0.04 s later. The motion settles by
0.46 s with both soles on the deck.

| Profile | Torso, upper arm, forearm, thigh, shin | Where it squashes and stretches |
|---|---|---|
| `board-clamber` | .165 .09 .13 .10 .13 | Compress on the roll in, take weight at close to normal leg length, stretch through the drive, tuck over the glove and extend to catch the board. `skateBoardClamberElasticity` samples the same curve on approach. |
| `board-ledge-grab` | .18 .12 .16 .12 .15 | Stretch at the hang and again on the kick. Fold at the wall and over the lip. |
| `board-ledge-board` | .145 .09 .14 0 0 | Compress the torso to about 0.86 of its length, rebound to 1.13 and settle. Keep leg lengths fixed for the sole contacts. |

Two things about these lengths are not what they look like. A limb that holds something is keyed short only
where it has room to be: his pelvis is where its path has it, so a planted leg keyed short under it is a
straighter leg, and one keyed long is a more bent one. That is why the clamber is nearly at his own length as
the foot is loaded, and its knee is what gives. And the board air's own lengths (`SKATE_OLLIE_LENGTH_KEYS`: its
tuck, and its landing's catch) are not these moves': rolling in he is on the deck, not in the air, and that
tuck is not applied (it cut his legs by a fifth, and lifted his feet off the deck); the landing on the top is
keyed by `board-ledge-board` alone (with the air's catch over it his trunk was squashed to two thirds of its
length).

After setting segment lengths, the contact solver places the supporting hand, the planted foot and
the right glove on the rail. It also keeps the soles, heels, toes, knees and deck clear of the lip.
A foot or hand can swing at up to 15 m/s relative to the ground or the rider. The trailing glove can
reach 18 m/s during the switch catch. A knee turns out of the ledge over three frames and eases back
over another three. The stepping foot reaches for the ground from the moment it leaves the board.
The knee bends as the hips descend over that foot.

An ollie popped right at the wall takes the deck up with its nose already in the face: the ride draws it there
as he rolls in. It is not thrown up the face for that. The lift it was owed as it was last drawn is given as it
goes out from under his feet (the first half of its 0.145 s to his hand), and by then its nose has been popped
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
- `npm run check:board-ledge` runs 39 rule checks on fourteen fixture ledges, then measures seven
  climbs on the real rig. It covers rolling in, a short ollie, an interrupted flip and both normal
  and late high catches in each stance. It checks planted contacts, clearance, the path of the pelvis,
  and the stretch on the drive and rebound. The deck must turn less than 30° per 60 Hz frame and
  its centre must move at less than 22 m/s relative to the skater.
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
