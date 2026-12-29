# King Tide

A boss on foot, from platform to platform. [Play it](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=king-tide). It is a greybox: every body and prop is a finished rig in plain grey, ready to be [skinned](KING_TIDE_SKINNING.md). It has no campaign slot yet.

**The rule, from end to end: he comes down on a stool, so be on the one next door.** Seven cut logs stand on a sandbar like stools round a fire. A sea ogre two and a third times Bone Man's height is chief of whatever the tide leaves behind, and believes the sea comes in because he drums on his belly. It does. The same seven stools stand planted, then float, then run past in rows, and three more are his throne.

## What happens

| Part | What he does | What gets at him |
| --- | --- | --- |
| Opening | Sleeps under a junk heap until a grom bounces on him. He yawns, drums and stands up | |
| Round one, low tide | Slams his staff on a marked stool, and it sticks. Sends a ring over the sand. Swings the staff round over the stools, and back again. Loses it, and comes down himself | Spin his belly while he tugs at the staff, twice. Then be next door when he lands: that stool throws you over his head, and his crown is open |
| The tide comes in | Three slaps, and the sea is a step higher at each. Be on a stool | |
| Round two, the flood | The same over deep water. He slaps his belly once for every leap to come: two, three, then four. Between them his groms have a turn, and swells run over the stools. A stool he has been beaten on goes to pieces under him | His crown, three times |
| Round three, the race | The stools run past in two rows, opposite ways. He sits on the last three and throws coconuts | Cross both rows and spin the lowest stool out from under him, three times. Each time the drop throws you back to where you set out, and the next crossing is harder |
| Finale | On his back in the water, stuck | Bounce on his belly. It drives him under: follow the bubbles to where he comes up, and bounce twice more. Each boom beats the sea back out, and the last one takes him with it |
| Ending | The sharks turn out to be the size of a shoe. He slaps his belly on a far sandbank and nothing happens. A grom inherits the crown | |

His crown is nine pieces of beach junk, and one flies off with every hit, so his head is a second health bar. Health is 10, and the last point goes in thirds.

**Minions.** A *grom* hops from stool to stool at the rider and lunges, its eyes lit orange first. Spin it or jump on it. An *urchin* wears spines and can only be spun; another grom jumps on the first one and shows why. There are never more than three. Those that have been beaten stay beaten after a death.

## What it says without words

- **Orange hurts**, for as long as it is orange and no longer. A disc closes on its middle as a blow comes due.
- **Cyan is your chance.** A cyan rim is a stool that will throw you. What is open on him glows cyan.
- **Arcs** round a thing: spin it. **Ripples** on it: jump on it. **White rim**: be on one of these.
- **The ring under a thrown rider** lies straight below him at the height of what he should land on, and turns cyan over it. From above, height reads as distance, and without the ring people miss.
- Nothing hurts that is not marked. A blow is settled by where the rider is as it lands.
- Whoever is thrown gets the whole throw: a tap of Jump in the moment of it does not spoil it. Unless something is open for him to land on, it takes him to a stool, and the stick chooses which.

A death goes back to the start of the round, with the minions already beaten left out. `K` and `L` step through the four starts.

## Where things are

| File | What it owns |
| --- | --- |
| `src/levels/king-tide.ts` | The arena and its measurements (`KING`) |
| `src/boss/tideEncounter.ts` | What he does and when. The timings are the constants at its top |
| `src/boss/tideStage.ts`, `tideBody.ts` | The fixed step, and everything the rider meets |
| `src/boss/tideStools.ts`, `tideWater.ts` | How stools float, sink, drift and break; the sea and its rings |
| `src/boss/tideGroms.ts`, `tideGromMoves.ts` | What the minions decide, and their moves |
| `src/boss/tideTypes.ts` | The contract: one `TideScene` a step, which everything below only reads |
| `src/boss/tideKing*.ts`, `tideActs*.ts`, `tideActing.ts`, `tideRegalia.ts` | His rig, his acts, his crown and staff |
| `src/boss/tideGromRig.ts`, `tideGromView.ts`, `tideProp*.ts` | Groms, stools, throne, coconuts, rock |
| `src/boss/tideSea.ts`, `tideMarks.ts`, `tideFx.ts`, `tideMood.ts` | Sea, signals, splashes, light |
| `src/boss/tideShot.ts` | The camera |
| `src/boss/tideVoice.ts`, `tideVoiceKit.ts` | Sound, all of it synthesised |
| `src/boss/tideSkin.ts`, `tideProxy.ts`, `tideBones.ts` | What hangs a skin on a rig, the grey bodies, the bones |

The fight never asks a visual where anything is. A body can be posed again or skinned without moving a hit.

## Checks

- `npm run check:king-tide`: the stage and its rules, the four starts, a win by input alone, riders who are late, on eight-way keys or clumsy and still win, riders who leave out a verb and cannot, the same input twice, every throw, and a fair window for every jump and spin. `node tools/test-king-tide.mjs crowd` plays two simulated people through a dozen fights each.
- `npm run check:tide-rigs`: every rig's bind pose, weights, names, budget, export and fitting.
- `node tools/king-tide/check-king.mjs`, `check-groms.mjs`, `check-small.mjs`, `check-sea.mjs`: the motion of each part, with every act cut into every other.
- `node tools/king-tide/hear.mjs`: every sound rendered to a file and measured.
- `node tools/king-tide/portraits.mjs`: photographs his health-bar faces again, from the grey rig or from his skin once he has one.
