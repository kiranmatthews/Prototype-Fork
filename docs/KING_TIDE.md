# King Tide

A boss on foot, from platform to platform. [Play it](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=king-tide). The king and his crew are rigged greybox characters, ready to be [skinned](KING_TIDE_SKINNING.md). The fight closes The Uga Isles after The Merchant Wreck. Beat King Tide to reach Deadwater Park on Spooky Shores.

**When King strikes a log, stand on the one next door. It launches you straight up. Steer the bounce yourself.** Seven cut logs stand on a sandbar like stools round a fire. A sea ogre two and a third times Bone Man's height is chief of whatever the tide leaves behind, and believes the sea comes in because he drums on his belly. It does. The logs lift off the sand and eventually form two moving rows with fishing nets between them. Three more logs make up his throne.

## What happens

| Part | What he does | What gets at him |
| --- | --- | --- |
| Opening | Sleeps under a junk heap until a grom bounces on him. He yawns, drums and stands up | |
| Round one, low tide | Slams his staff on a marked stool, and the stools next door throw whoever is on them. It sticks: the first time after one blow, the second time after two. In between he slaps out a ring that runs over the sand and up over the stools, and swings the staff right round, and later there and back: jump both. Then he loses the staff, and comes down himself | Spin his belly twice while he tugs at the staff. When he jumps, stand on a neighbouring stool and steer the bounce onto his crown. |
| The tide comes in | Three slaps, and the sea is a step higher at each. Be on a stool | |
| Round two, the flood | Two leaps, then three, then four. Count the belly slaps to anticipate the chain. After a crown hit the log beneath him breaks apart. The surf bounces you up if you try the rock too early. | Steer onto his exposed crown at the end of each chain. Pick a log to land on after the hit. |
| Round three, the race | Logs and fishing nets move in opposite directions in two rows. King throws coconuts at whole platforms, eventually two at once. | Spin the bottom log out of his throne three times. The thud throws you up. Steer back to the moving rows while the foam clears. |
| Finale | King floats on his back. After the first and third hits, follow his bubbles to where he surfaces. On the second and fourth he slides along the lane. | Bounce on his belly four times, then **body slam** the exposed navel. A normal fifth landing bounces you up to try again. |
| Ending | The sharks turn out to be all fin. He slaps his belly on a far sandbank and nothing happens. A grom inherits the crown | |

His crown is nine pieces of beach junk, and one flies off with every hit, so his head is a second health bar. Health is 14: those nine hits and the five belly hits, each worth the same piece of the bar.

**Minions.** A *grom* hops from stool to stool at the rider and lunges, its eyes lit orange first. Spin it, slide through it or jump on it. An *urchin* wears spines and cannot be jumped on; another grom jumps on the first one and shows why. There are never more than three. Those that have been beaten stay beaten after a death.

## Reading the fight

- **Orange** warns of danger. Get clear before the disc fills. The shrinking circle on a moving platform counts down to a coconut strike.
- **Cyan** marks an opening. A cyan rim means the neighbouring platform will launch you. Spin through circling arcs. Land inside the outward ripple on the crown or belly.
- **White rims** mark safe platforms as the tide comes in. Foam turns orange when it becomes dangerous.
- **His staff** glows orange. It is drawn back on the side he carries it on and sets out away from the rider, who sees it come all the way round. When it is to come back, it stops at his side first and hangs there.
- **Nothing white runs ahead of anything orange.** A white flash is a blow of the rider's.
- **King, his staff and his crown stay solid.** The camera rises to look over his crown when you move behind him on the sand. It keeps facing north.
- **Bubbles** round a log: it is about to go under, because you have stood on it too long, because its row ends there, or because the race has no room for it.
- **The yellow X** shows what is directly under your feet, including the exposed crown or belly. During a high bounce the trampoline camera looks down to help judge depth.
- Nothing hurts that is not marked. A blow is settled by where the rider is as it lands.
- **Steer as you would in a jump.** A launch gives you height. Aim for the platform itself and lead it as it moves. Letting go over water can mean a miss.
- A quick tap of Jump as you rise spends your double jump and can cut the bounce short. If the yellow X is still on your log, land there and jump again while the crown is open.
- **Fishing nets** alternate with solid timber. The near and far rows launch you at 20 and 23 m/s respectively. Both gain 2 m/s for the finale. Hold Jump or slam into a net for the usual 25% boost. The moored log is always solid.
- If King surfaces too late to reach, steer with the moving net and take another bounce.
- With **one hit left**, the tutorial button hint shows the current binding for a body slam. Jump first if standing, then press Grab in the air over the navel. The hint clears when the slam starts and returns if you miss.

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
| `src/boss/tideNets.ts`, `src/carlisleMarineNet.ts` | Floating frames and elastic fishing nets |
| `src/boss/tideShot.ts`, `src/launchCamera.ts` | Arena and trampoline cameras |
| `src/landingIndicator.ts`, `src/coach/screen.ts` | Shared yellow X and device-specific slam hint |
| `src/boss/tideVoice.ts`, `tideVoiceKit.ts` | Sound, all of it synthesised |
| `src/boss/tideSkin.ts`, `tideProxy.ts`, `tideBones.ts` | What hangs a skin on a rig, the grey bodies, the bones |
| `tools/king-tide/rig-review.html` with `src/boss/tideReview*.ts`, `tideFit.ts`, `tideSurface.ts`, `tideStrain.ts`, `tideStance.ts`, `tideHandoff.ts`, `tideRigNotes.ts`, `tideSetNotes.ts`, `tidePortraits.ts` | The skinning page. None of it is in the game |

The fight never asks a visual where anything is. A body can be posed again or skinned without moving a hit.

## Checks

- `npm run check:king-tide` covers the stage, checkpoints, full playthroughs, repeated inputs and attack timing. Run `npm run check:king-tide -- throw` for steering, the yellow X, the camera, net boosts and the slam finish. `node tools/test-king-tide.mjs crowd` plays two simulated people through a dozen fights each.
- `npm run check:tide-rigs`: every rig's bind pose, weights, names, budget, export and fitting.
- `npm run check:tide-parts`: the motion of each part, with every act cut into all that can follow it (`tools/king-tide/check-king.mjs`, `check-groms.mjs`, `check-small.mjs`, `check-sea.mjs`), and the pieces of the beach with their files (`tools/test-tide-set.mjs`). They print what a step costs and fail on it only with `--cost`.
- `node tools/king-tide/hear.mjs`: every sound rendered to a file and measured.
- `node tools/king-tide/portraits.mjs`: photographs his health-bar faces again, from the grey rig or from his skin once he has one.
