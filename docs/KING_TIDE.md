# King Tide

A boss on foot, from platform to platform. [Play it](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=king-tide). It is a greybox: every body and prop stands in plain grey, ready to be [skinned](KING_TIDE_SKINNING.md), and whatever moves is a finished rig. It has no campaign slot yet.

**The rule, from end to end: he comes down on a stool, with his staff or with all of himself, so be on the one next door: that one throws you.** Seven cut logs stand on a sandbar like stools round a fire. A sea ogre two and a third times Bone Man's height is chief of whatever the tide leaves behind, and believes the sea comes in because he drums on his belly. It does. The same seven stools stand planted, then float, then run past in rows, and three more are his throne.

## What happens

| Part | What he does | What gets at him |
| --- | --- | --- |
| Opening | Sleeps under a junk heap until a grom bounces on him. He yawns, drums and stands up | |
| Round one, low tide | Slams his staff on a marked stool, and the stools next door throw whoever is on them. It sticks: the first time after one blow, the second time after two. In between he slaps out a ring that runs over the sand and up over the stools, and swings the staff right round, and later there and back: jump both. Then he loses the staff, and comes down himself | Spin his belly while he tugs at the staff, twice. Then be next door when he lands: that stool throws you over his head, and his crown is open |
| The tide comes in | Three slaps, and the sea is a step higher at each. Be on a stool | |
| Round two, the flood | The same over deep water. He slaps his belly once for every leap to come: two, three, then four. Between them his groms have a turn, and the same ring runs over the water. A stool he has been beaten on goes to pieces under him. Surf lies on his rock, and throws back whoever tries it | His crown, three times |
| Round three, the race | The stools run past in two rows, opposite ways. He sits on the last three and throws coconuts, in the end one with each hand. Each takes the whole top of a log | Cross both rows and spin the lowest stool out from under him, three times. Each time the drop throws you back to where you set out, and the next crossing is harder |
| Finale | On his back in the water, stuck | Bounce on his belly, five times. The first bounce drives him under: follow the bubbles to where he comes up. The next sends him off along the lane, and he can be had again in the same breath; that one drives him under the other way. Each boom beats the sea back out, and the last one takes him with it |
| Ending | The sharks turn out to be all fin. He slaps his belly on a far sandbank and nothing happens. A grom inherits the crown | |

His crown is nine pieces of beach junk, and one flies off with every hit, so his head is a second health bar. Health is 14: those nine hits and the five bounces, each worth the same piece of the bar.

**Minions.** A *grom* hops from stool to stool at the rider and lunges, its eyes lit orange first. Spin it, slide through it or jump on it. An *urchin* wears spines and cannot be jumped on; another grom jumps on the first one and shows why. There are never more than three. Those that have been beaten stay beaten after a death.

## What it says without words

- **Orange hurts**, for as long as it is orange and no longer. A disc closes on its middle as a blow comes due.
- **Cyan is your chance.** A cyan rim is a stool that will throw you. What is open on him glows cyan. Without that he is not open, stands there like it, and a spin at him gives a dull thump.
- **Arcs** round a thing: spin it. **Ripples** on it: jump on it. **White** harms nobody: a white rim says *be on one of these*.
- **His staff** glows orange. It is drawn back on the side he carries it on and sets out away from the rider, who sees it come all the way round. When it is to come back, it stops at his side first and hangs there.
- **Nothing white runs ahead of anything orange.** A white flash is a blow of the rider's.
- **Whoever is behind him is seen through him**, with the stool that rider stands on.
- **Bubbles** round a log: it is about to go under, because you have stood on it too long, because its row ends there, or because the race has no room for it.
- **The ring under a thrown rider** lies straight below him at the height of what he should land on, and turns cyan over it. From above, height reads as distance, and without the ring people miss.
- Nothing hurts that is not marked. A blow is settled by where the rider is as it lands.
- Whoever is thrown gets the whole throw: a tap of Jump in the moment of it does not spoil it. It takes him to what is open, if he makes for that, and otherwise to a stool: the stick chooses which. It may choose late, or let go again: whoever is thrown in the middle of a chain comes down on the next stool if there is still time to reach it, or else on his own, and never between the two.

A death goes back to the start of the round, with the minions already beaten left out, and the logs already knocked out from under his throne stay out. `K` and `L` step through the four starts.

The stools can be moved in the level editor, and the fight follows them. What the fight places itself (throne, rock, sandbar, the edges of the picture) is locked there.

## Where things are

| File | What it owns |
| --- | --- |
| `src/levels/king-tide.ts` | The arena and its measurements (`KING`) |
| `src/boss/tideEncounter.ts` | What he does and when. Warnings, waits and distances are the constants at its top |
| `src/boss/tideTimes.ts` | The one list of his acts: what each is and how long it lasts, and the few numbers that several files share |
| `src/boss/tideStage.ts`, `tideBody.ts` | The fixed step, and everything the rider meets |
| `src/boss/tideStools.ts`, `tideWater.ts` | How stools float, sink, drift and break; the sea and its rings |
| `src/boss/tideGroms.ts`, `tideGromMoves.ts` | What the minions decide, and their moves |
| `src/boss/tideTypes.ts` | The contract: one `TideScene` a step, which everything below only reads |
| `src/boss/tideKing*.ts`, `tideActs*.ts`, `tideActing.ts`, `tideRegalia.ts` | His rig, his acts, his crown and staff |
| `src/boss/tideGromRig.ts`, `tideGromView.ts`, `tideProps.ts`, `tidePropRigs.ts` | Groms, stools, throne, coconuts |
| `src/boss/tideSet.ts`, `tidePropRock.ts` | The rock and all that lies on the beach: grey bodies without bones, the table for models, and what a model has to keep to |
| `src/boss/tideSea.ts`, `tideMarks.ts`, `tideFx.ts`, `tideMood.ts` | Sea, signals, splashes, light |
| `src/boss/tideShot.ts` | The camera |
| `src/boss/tideVoice.ts`, `tideVoiceKit.ts` | Sound, all of it synthesised |
| `src/boss/tideSkin.ts`, `tideProxy.ts`, `tideBones.ts` | What hangs a skin on a rig, the grey bodies, the bones |
| `tools/king-tide/rig-review.html` with `src/boss/tideReview*.ts`, `tideFit.ts`, `tideSurface.ts`, `tideStrain.ts`, `tideStance.ts`, `tideHandoff.ts`, `tideRigNotes.ts`, `tideSetNotes.ts`, `tidePortraits.ts` | The skinning page. None of it is in the game |

The fight never asks a visual where anything is. A body can be posed again or skinned without moving a hit.

## Checks

- `npm run check:king-tide`: the stage and its rules, his waking, the four starts, a win by input alone, riders who are late, on eight-way keys or clumsy and still win, riders who leave out a verb and cannot, the same input twice, every throw, and a fair window for every jump and spin. `node tools/test-king-tide.mjs crowd` plays two simulated people through a dozen fights each.
- `npm run check:tide-rigs`: every rig's bind pose, weights, names, budget, export and fitting.
- `npm run check:tide-parts`: the motion of each part, with every act cut into all that can follow it (`tools/king-tide/check-king.mjs`, `check-groms.mjs`, `check-small.mjs`, `check-sea.mjs`), and the pieces of the beach with their files (`tools/test-tide-set.mjs`). They print what a step costs and fail on it only with `--cost`.
- `node tools/king-tide/hear.mjs`: every sound rendered to a file and measured.
- `node tools/king-tide/portraits.mjs`: photographs his health-bar faces again, from the grey rig or from his skin once he has one.
