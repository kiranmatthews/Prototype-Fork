# Enemy movement and rigging

Use [Enemy Lab](https://kiranmatthews.github.io/Prototype-Fork/tools/enemies/motion-review.html?kind=shover) to test a type before drawing a character around it. The [encounter guide](../../docs/ENEMY_ENCOUNTERS.md) lists the decisions and counters.

## Inspect a pose

1. Select a behaviour. Move the blue player with the sliders or use **Approach**, **Sidestep** and **Retreat**. Add the wall at 3 m to break sight. The simulation runs the same level and state updates as the game. The blue player is a probe. Use the wharf for actual player collision, damage, jumping and riding.
2. Enable **Combat volumes** and **Show skeleton**. Cyan is the target for player attacks. Yellow is dangerous contact. Red bounds a weapon, wave or impact. Both hands are independent. Circular and ring attacks perform a second radial test inside the red bounds.
3. Pause when the bearing locks. Move the probe across the attack, then **Step** one physics tick at a time. Compare both hands with the active red boxes and check the recovery from behind. Drag to orbit and scroll to zoom.
4. **Bind pose** displays a fresh unanimated skeleton. **Export bind pose · GLB** writes that skeleton and its weighted proxy even if the simulation is in mid-strike.

## Skinning handoff

- Work in metres, Y up, facing local +Z. +X is the character's left. The floor origin is centred between the feet for ground rigs. Swimmers pivot around the body. For the glider, height is added by the level.
- The outer group owns translation and facing. `Bearing` owns weapon aim. `Root` is the skeleton root. `Proxy` is a single skinned mesh with vertex colours, a shared bind matrix and one rigid weight per vertex. Each GLB contains a bind pose only. Motion is computed live.
- Import the GLB with its existing bone orientations. Preserve names, hierarchy, local axes and inverse bind transforms. Parent your replacement surface to the armature and paint smooth weights where needed. Remove only the proxy surface after checking the new skin. Do not bake travel into the root.
- Bipeds start with open arms and level soles. `Pelvis → Spine → Chest → Neck → Head` supports compression and counter-rotation. `Left` and `Right` prefix `Hip → Knee → Ankle → Toe` and `Shoulder → Elbow → Wrist → Hand`. Leave the two hand centres fixed relative to the palms. They locate the strikes. Quadruped legs add `Front` or `Hind` before the side. Keep the `Back` surface readable in a top view.
- Turrets use `Turntable`, `Trunnion`, `Barrel` and `Muzzle`. Keep the socket at the barrel exit. The four rotor arms retract independently of the hub. The piston shaft compresses with an inversely compensated cap. The glider and swimmer use paired fins, with two extra tail joints on the swimmer.
- Test soles through starts, reversals and recovery. Look along a locked strike and check clearance at shoulder, elbow and wrist. Check muzzle clearance from both sides with the wall enabled. Inspect the fully compressed spine or shaft. A skin change does not adjust the target, contact or movement rules.
- The moving grind rail uses a separate quadruped with the board contact owned by the live rail. The mobile spring changes into a level-owned bounce surface. Carried crates use the actual crate collision and art.

## Where to work

`src/enemies/rig.ts` builds the rest geometry and hierarchy. `runtime.ts` solves the joints and samples sockets. `elasticity.ts` shares the character profiles. `catalog.ts` defines defaults. `tactics.ts`, `specialists.ts` and `src/level.ts` own state and motion. `combat.ts` computes the volumes used by `src/player.ts`. No motion files or network downloads are involved.

Run `npm run check:enemies` for the combat and rig checks. With a Vite server running, use `BASE_URL=http://127.0.0.1:5291/ node tools/test-enemy-coverage-browser.mjs` to exercise the controls, download all editor rigs and reload the exported skeletons. Set `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH` when using an external Playwright installation.
