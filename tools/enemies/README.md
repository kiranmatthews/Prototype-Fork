# Enemy movement and rigging

Use the [motion inspector](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=shover) to test a type before drawing a character around it. The [encounter guide](../../docs/ENEMY_ENCOUNTERS.md) lists the decisions and counters.

## Size and range

[Size vs Boneman](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=grunt&view=scale) places the animated proxy and Boneman’s standing rig at the same scale. The number follows the posed vertices. Top contact, the rail or the water level is reported separately. For the review method, measured values and counterplay see [Size, reach and reaction time](../../docs/ENEMY_SCALE_AND_REACH.md).

[Approach](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=striker&view=range&setup=wharf) runs one opponent against a passive probe at constant speed. Choose the open lane, a new editor placement, a Wharf encounter or **Browse courses**. The last option reads shipped campaign sources and ignores browser edits. An editor link carries the selected behaviour settings. The lane retains a patrol’s axis and faces directed attacks toward the approach. Fixed-height fliers use lab clearance. Open the course for the actual surroundings and height.

- Choose a pace, including the downhill cap or perfect rail exit for fast sections. Then press **Finish pass** for all 60 Hz steps. Negative distances are beyond the original post. First change, aim lock and first contact can occur at very different times. Hover a reading for its tick. Some actors never lock.
- Enable **Pause on first contact**, then move sideways or restart. To test a late dodge, step to the first lock, choose **Sidestep** and finish. The probe records overlaps. It cannot score, fight back or reproduce a rider’s reaction to impact.
- Run `node tools/enemies/measure-courses.mjs` for the live source census. `node tools/enemies/check-sightlines.mjs`, `node tools/enemies/check-course-encounters.mjs` and `BASE_URL=http://localhost:5173/ node tools/test-enemy-scale-browser.mjs` cover the posed measurements, selected routes and lab controls. Point the browser check at a running development or release server.

For the editor, run `node tools/test-enemy-editor-browser.mjs http://localhost:5173/` with the game running at that address. On a user-created course, `await editor.inspect(index, true)` reports `fields.fireRange` on direct and laser posts. Pass `{fireRange:26.5}` with the inspected index and level ID to `editor.edit`. Zero restores the default. The test checks the selected guide and link again after undo, redo and save followed by reload. Use the project’s Vite preview for a production bundle so the local font service can supply the matching artwork before the commit is published.

**Pause on first lock** stops the pass at commitment. Step to measure time since lock, then try a sidestep. **Practise here** uses the published course with its actual cover, grade and checkpoints. See the [course examples](../../docs/ENEMY_ENCOUNTERS.md#practise-a-course-placement).

## Inspect a pose

In **Motion**, pause and choose a map. Click or tap the floor to move the centre of the test player’s feet. The [contact map](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=guard&map=contact) samples at 5 cm intervals. Gold shows body contact, coral shows an attack or shot and cyan shows a push or speed loss. The [landing map](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=turtle&map=landing) shows direct landings in violet, forgiving toe catches in mint and spikes in red. It tests one vertical descent at fixed XZ through the latest tick, starting 12 cm above the higher lid position and ending 12 cm below the current lid. Play the encounter to test a moving jump.

1. Select a behaviour. Move the blue player with the sliders or use **Approach**, **Sidestep** and **Retreat**. Add the wall at 3 m to break sight. The simulation runs the same level and state updates as the game. The blue player tests passive contact. Raise its feet, toggle **Crouching** or choose **Pause on first contact**. The sliders show distances in metres. For swimmers the grid marks the surface. The intercept starts with the test player immersed at the normal idle depth. A red probe shows body, attack, projectile or shove contact on the indicated simulation frame. You can reposition the probe while paused. Use the wharf for moving landings, player attacks, damage, jumping and riding. **Play this encounter** loads the selected type on the [practice wharf](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=enemy-lab) with a supported approach and the live counter card.
2. Enable **Combat volumes** and **Show skeleton**. Cyan marks an active spin, slide or slam target. Violet bounds the top that accepts a landing or gives a bounce. In play the feet sweep through this plane with a small allowance at the edge. Yellow is dangerous contact. Red bounds a weapon, wave or impact. Both hands are independent. The ground wave tests the full lit disk inside its red bounds.
3. Pause when the bearing locks. Move the probe across the attack, then **Step** one physics tick at a time. Compare both hands with the active red boxes and check the recovery from behind. The extra button beside playback can provoke a counter, stop the stomp-only walker, convert the spring, press the slam plate or intercept a shot. For the moving spine use **Load rail** and **Release rail** to check the suspension while the rail turns. Choose **Ride past** to run the board blocker or shoulder check against a moving board. Use **Grind past** to put the probe on the rail rider’s own line. Enable **Pause on first contact** to see where the wheels meet the bar, the shoulder reaches across or the cart hits the board. Use **Stop ride** to take the probe back. With the jump interceptor, **Jump in lane** moves the probe through a held jump. Try **Pause on first contact** with the probe standing beneath it, then play the jump to see the cut. Check reach and timing on the wharf. Drag to orbit and scroll to zoom.
4. **Bind pose** displays a fresh unanimated skeleton. **Export bind · GLB** writes that skeleton and its weighted proxy even if the simulation is in mid-strike. **All 39 · ZIP** collects one GLB for each role, skinning notes and a `rigs.json` index with joint numbers and parent names. Each rig is built fresh for export. The current simulation keeps its camera and pose.

## Skinning handoff

- Work in metres, Y up, facing local +Z. +X is the character's left. The floor origin is centred between the feet for ground rigs. Swimmers pivot around the body. For the glider, height is added by the level.
- The outer group owns translation and facing. `Bearing` owns weapon aim. `Root` is the skeleton root. `Proxy` is a single skinned mesh with vertex colours, a shared bind matrix and one rigid weight per vertex on rigid parts. The tracked carrier’s flexible hoses use two weights. Its editable skeleton holds the mechanical joints. The game adds the screen expressions, lights, cargo and effects. Each GLB contains a bind pose only. Motion is computed live.
- Import the GLB with its existing bone orientations. Preserve names, hierarchy, local axes and inverse bind transforms. Parent your replacement surface to the armature and paint smooth weights where needed. Remove only the proxy surface after checking the new skin. Do not bake travel into the root.
- Bipeds start with open arms and level soles. `Pelvis → Spine → Chest → Neck → Head` supports compression and counter-rotation. `Left` and `Right` prefix `Hip → Knee → Ankle → Toe` and `Shoulder → Elbow → Wrist → Hand`. Leave the two hand centres fixed relative to the palms. They locate the strikes. Quadruped legs add `Front` or `Hind` before the side. Keep any landing pad readable from above.
- Turrets use `Turntable`, `Trunnion`, `Barrel` and `Muzzle`. Keep the socket at the barrel exit. Keep each rotor arm and the piston cap separate from the hub. The swimming attacker drives its paired fins and tail from the turn and stroke. On the moving grind rail, keep `RailStart` and `RailEnd` on the counter-rotating `Back` bearing so the rail stays aligned as the body turns.
- Test soles through starts, reversals and recovery. Look along a locked strike and check clearance at shoulder, elbow and wrist. Check muzzle clearance from both sides with the wall enabled. Inspect the fully compressed spine or shaft. A skin change does not adjust the target, contact or movement rules.
- The moving grind rail uses a separate quadruped with the board contact owned by the live rail. The mobile spring changes into a level-owned bounce surface. Carried crates use the actual crate collision and art.

### Skating contacts

| Rig | Where to attach the skin | Check in motion |
|---|---|---|
| [Board blocker](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=roadblock) | Keep `Crown` level. Weight the extending sections to `LeftRail` and `RightRail`, and their end stops to `LeftCap` and `RightCap`. | Block just one end with a crate. The bumper must stop on that side while the other side extends. Match the bar to the marked span, 6–46 cm above the deck. |
| [Shoulder check](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=sideswipe) | Keep the shoes on the grip at the `Deck` joint. Each shoulder pad follows its own `LeftGuard` or `RightGuard` socket on `Chest`. | Look along the deck through the lean. Both feet stay planted. Only the leading shoulder can push during the cut. Keep its centre within the visible pad as the chest turns. |
| [Rail rider](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=railRider) | `Carriage` follows the rail’s pitch. `Cabin` and `Crown` stay upright. Give each piston, buffer and folding wing its own weights. | Test both ends. The active contact is a 16 cm radius at `FrontBuffer` or `RearBuffer`. The wings signal direction. Keep the rollers on either side of the rail as the spring compresses. |

## Check a skin in Blender

The inspector's GLBs can be imported directly. For a complete local library, download **All 39 · ZIP** from the matching revision. With Blender 4.3.2 on the path, run the optional tool from the repository root. Use a new directory outside the checkout. Set `BLENDER` to the executable path if needed.

```sh
node tools/enemies/sample-motion.mjs ~/Downloads/enemy-lab-rigs.zip ~/EnemyLab
```

The tool simulates one example per role. Blender writes separate files to `Bind/` and `Motion/`, reopens them, checks bone names, rest positions and skin weights, then compares sampled points on the moving surface with the game. `index.csv` lists the files, frame numbers and links to the playable encounters.

Open `Motion viewer.html` in a modern browser to scrub the same recordings offline. It embeds the bind GLBs and local transforms. Choose a joint to inspect its world position, toggle the skeleton or travel path and switch off **Follow rig** to see the whole route. **Save bind GLB** extracts the neutral weighted mesh. The game links need a connection.

Start with `Motion/striker.blend`. Frame 0 is the bind pose. Play from frame 1 at 60 fps or jump between timeline markers for notice, chase, brace, strike and recovery. The outer object carries travel. Keep it and the `Bearing` armature when replacing the proxy surface. Use the clean `Bind/` copy to export a skin without the preview actions. Leave the runtime in charge of attack timing and movement. Shots, held crates, the converted spring and the grind rail are separate game objects.

## Where to work

`src/enemies/rig.ts` builds the rest geometry and hierarchy. `runtime.ts` solves the joints and samples sockets. `elasticity.ts` shares the character profiles. `catalog.ts` defines defaults. `tactics.ts` owns the shared perception and attack timing. Each role supplies its movement and contacts. `src/level.ts` runs the simulation. `combat.ts` computes the volumes used by `src/player.ts`. No motion files or network downloads are involved.

Run `npm run check:enemies` for the combat and rig checks. Use `npm run check:enemy-roles -- turtle shover` for individual simulation checks by roster key, or omit the keys for every type in sequence. The full wharf run is `node tools/test-enemy-wharf.mjs`. These checks stay outside publishing.

With a Vite server running, use `BASE_URL=http://127.0.0.1:5291/ node tools/test-enemy-coverage-browser.mjs` to exercise the controls, download all editor rigs and check the exported inverse binds and skin weights after reloading. `node tools/test-enemy-cards-browser.mjs` checks each portrait and the state changes at desktop and touch sizes. `node tools/test-enemy-input-browser.mjs` exercises the game, including the menu, checkpoints and spring. Set `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH` when using an external Playwright installation.
