# Shopify BFCM Skate test page

Play: <https://kiranmatthews.github.io/Prototype-Fork/skate/?webgl=true>

Start directly in Atlantis:
<https://kiranmatthews.github.io/Prototype-Fork/skate/?webgl=true&level=atlantis>
This optional test link loads Atlantis and uses its original spawn. It does not
complete quests or modify saved unlocks. The regular link still starts at the
beach with normal progression, and Atlantis's return portal remains available.

The preserved client lives in `public/skate/`. Vite copies this directory into
`dist/skate/`, and the existing Pages workflow publishes it alongside BONEMAN.
The BONEMAN entry page and deployment workflow remain separate. An optional
adapter now reuses BONEMAN's player, rig, animations and fixed-step physics in
the Shopify scene.

## Playing

Finish the character selector if it appears. Use WASD or the arrow keys to move
and Space to jump; the game also includes touch controls. Escape opens the menu.
The menu stays inside `/Prototype-Fork/skate/` and uses `?menu=1`, so returning to
play never navigates to BONEMAN.

Choose **Use BoneMan** in the bottom-left panel, press **B**, or press a connected
controller's **touchpad** to switch skaters. The choice is saved separately as
`solProtoShopifyBoneMan`. Direct test links:

- Beach: <https://kiranmatthews.github.io/Prototype-Fork/skate/?webgl=true&player=boneman>
- Atlantis: <https://kiranmatthews.github.io/Prototype-Fork/skate/?webgl=true&level=atlantis&player=boneman>

DualShock 4 uses the browser's standard Gamepad mapping. Move a stick or press
a button to claim the controller; USB/Bluetooth exposure depends on the browser.

| Input | Action |
| --- | --- |
| Left stick / D-pad | Move |
| Right stick | Look around with the selected skater's camera |
| Cross / Space | Hold to charge, release to jump; fresh tap in foot air double-jumps |
| Circle / Q | On foot: crouch / slide / airborne slam. On board: brake and dismount / airborne grab |
| L2 / I | On board: smooth brake to a stop while staying mounted on the board |
| Square / F | BoneMan flip / spin; press or hold in foot air for mid-air Spin Glide |
| Triangle / E | Grind, stall square-on at a lip, or catch a wallride while facing the wall in the air |
| R2 / T | BoneMan transfer / revert; exit a lip onto its deck |
| Share / R | BoneMan respawn (Share also resets the original skater) |
| Options / P / Escape | Pause; Options or Cross resumes from the menu |
| Touchpad / B | Switch skater |
| F8 | Save BoneMan's replay (also **Save replay** in the panel) |

The table is BoneMan's layout. While Shopify's own skater plays, the page keeps
the original game's gameplay and camera exactly, for comparison: its first
connected pad, Jump on every face and shoulder button but Triangle, Triangle for
interactions, push and brake past half the stick, and its own deadzone, camera
arm and tuning. The page adds only controller menus, pause, respawn and the
skater switch, which the original lacks
(`src/shopifySkate/main.ts`, `checkShopifyOwnDefaults`).

The original skater retains Shopify's automatic tricks/grinds and interactions.
BoneMan uses his normal balance rules, with a visible horizontal or vertical
balance meter. BoneMan starts on foot, with his main-game running, charged and
double jumps, mid-air Spin Glide (press or hold Square in foot air, including
after Abandon Ship, to slow descent and steer freely), crouch, slide/jump, spin,
slam, ledge grab/climb, wall moves, and skinny-rail tightrope walking. Jumping
and landing on foot atop a freestanding rail starts a 1–3 second tightrope walk
(forward or backward) before he loses balance and slips off; jumping off and
catching the rail with Triangle enters a grind, while jumping and re-landing on
foot wrecks him off the bar. Hold Cross plus a direction to mount the board;
hold L2 (or I) to brake smoothly to a stop while staying mounted on the board,
or hold Circle to brake and dismount. A tap of Cross during an ordinary ollie
pops the board again and keeps it (the board's double jump, once per air); a
rapid double tap performs Abandon Ship. A vert launch counts as the first release.
As in the Side Pipe Lab, a second fresh release with the stick over the lip, or
straight up, crosses a spine or clears the lip onto what lies beyond it; nothing
crosses by itself, and BoneMan's board and body pitch smoothly into the landing
surface from live trajectory projection. A neutral second release keeps the vert
arc, and a third fresh release abandons the board. Automatic grabs are removed;
user-initiated grabs remain available during airtime. On foot, push into a block,
box or platform too high to step onto and he clambers up it: in one long step
of his run for a top up to about 0.9 m (`player.run`), with `player.box-clamber`
from there to 1.12 m and with `player.vert-climb` for taller ledges up to
1.9 m. A step under 0.53 m he runs up with no clamber.
On a wallride, a quick Cross release gives the standard wallie. Holding Cross
before release adds lift while carrying speed along the wall. Cross just before
or after an airborne impact plants the board or kicks off on foot. Alternate
faces to chain kicks. A reachable top gives the runner a ledge catch. Move
sideways to shimmy, into the wall to mantle or away to drop.

Touch keeps Shopify's left movement gesture and uses BoneMan's circular right
diamond: Triangle above, Square left, Circle right and Cross below. R2 sits above
the diamond. Buttons light amber when held. Quick taps survive between frames;
multiple fingers can share a held action. Roll one thumb from Cross to Square
to release the ollie and flip. The direction at the Square press selects one
of eight deck tricks. Circle latches the grab direction on entry. A fresh
Square press can release the grab into a buffered flip, and a Circle press
near the catch can queue the next grab. **Movement controls** lists the flip,
grab, grind and SPECIAL recipes from the player's own catalogue.

Saved to an iPhone's Home Screen, the page draws behind the status bar and
camera. iOS can still tell such an app about a viewport that stops short of
the screen's far edge, and it paints nothing in the strip beyond. The main game
meets this at the bottom of an upright phone; the skate page met it on the
right of an iPhone Duo held on its side. `public/skate/screen-fill.js` compares
the viewport with the screen and sizes the game past the viewport to the
screen's edge, on either axis, when the gap is no deeper than the safe areas on
that axis. A page the system keeps clear of the status bar has the same gap
with no safe area beside it, and keeps its size. The HUD, the controls panel
and the diamond stay inside the reported viewport, clear of a status rail on
either side. Add `&screeninfo` to the address to print what the device reports
about its viewport, screen and safe areas.

The diamond measures its buttons again each time a finger lands, and whenever
it or the safe areas move under a held thumb, so the buttons answer where they
are drawn after the phone is turned, unfolded or flipped end for end. The safe
areas reach the page a moment after the resize event, and a rail that changes
sides fires none.

Approach a bowl from the deck on foot or at a slow roll to set the tail on
the coping. Centre the stick, then press into the bowl or tap Cross to tip
in. Press away to back out. At medium speed the rider checks his speed and
rolls straight into the wall. At 17 m/s of his own or faster, about 10.6 m/s
across the park, he can fly off the lip.
Approaching from inside the bowl, Triangle held square to the wall starts a
balanced lip stall. Use Cross to drop back in or R2 to exit over the back.

The linked URL selects WebGL, the renderer used for browser verification. The
plain `/Prototype-Fork/skate/` URL retains the captured client's automatic
renderer selection. Hardware WebGPU/HDR and a complete quest playthrough have
not been verified. Saves remain in this browser under the game's `skate.*` keys,
separate from BONEMAN's `solProto*` keys. Localhost progress does not automatically
transfer to GitHub Pages; `skate/save-data.html` provides save export/import.

## The two parks in BONEMAN

Choose either park in **MENU** or use a direct playtest link. Both start on the board and use the beach's
painted sky, clouds, lighting, fog and chase camera. Neither runs the archived game.

- [Shopify Beach](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=shopify-beach) starts on
  the receipt above the plaza. Ride into the sea to swim back up the beach.
- [Shopify Atlantis](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=shopify-atlantis) starts
  facing west across the bowls. The sand around the park is dry, rideable ground. The park keeps the ship,
  rope, ruins and rock quarters. It omits the return portal, seaweed, coral, fish and underwater effects.

### How the parks load

- **Ground and rails.** The archive builds its colliders, rails and copings at run time from its level
  model. `tools/extract-shopify-park.mjs` reads them once from the running page, exactly as the adapter
  reads them each visit, and packs each park into `public/shopify-park/<map>.park.gz`. The archive loads
  both maps when it starts in Atlantis. The extractor isolates Atlantis and removes the 2 km offset from
  its colliders, rail and coping points and spawn. `src/shopifyAtlantis.ts` filters the same pieces for
  collision, shadows and rendering.
  `src/shopifyParkCollision.ts` hands that pack to the level through the same measuring and adoption the
  adapter uses (`src/shopifySkate/parkAdoption.ts`), so BoneMan rides the same park in both. Run the tool
  again when the archive under `public/skate` or the Atlantis filter changes.

  ```sh
  node tools/extract-shopify-park.mjs http://127.0.0.1:4173/Prototype-Fork/ beach
  node tools/extract-shopify-park.mjs http://127.0.0.1:4173/Prototype-Fork/ atlantis
  ```

- **Picture.** `src/shopifyParkVisual.ts` draws the archive's own level model from `public/skate/assets`
  (the merged surface, decal, glass and plant meshes), and `src/shopifyParkShaders.ts` writes the
  archive's surface looks again for the main game's renderer from the tables that model carries. The
  frame itself is the archive's too (below). Both parks share the daylight settings in
  `src/levels/shopify-park.ts`. Only Beach loads the sea and beach scenery.
- **Sessions.** The level sources set the spawn and initial facing. Both parks have no gates, warp pads
  or checkpoints. End a session from the pause menu.
- **Rules.** The level plays under the board rules of every level plus the ones only a Shopify park's
  meshes need (`docs/SKATE_PARK_TUNING.md`), and is filmed by the park camera.

`npm run check:shopify-beach` checks the start, roll-in, swim back, rail grind and former exit.
`npm run check:shopify-atlantis` checks the drawing against the collision surfaces, dry ground, start,
roll-in, rail grind, vert returns, restart and fall recovery.

### How the archive draws a frame, and what the beach level takes from it

Read from the archive's shipped scripts (`public/skate/assets`, its WebGL path) and counted at its WebGL
calls. Nothing here is a camera-distance swap or a thinner model: every authored triangle is drawn at
every distance.

| What the archive does | In the main game's beach level |
| --- | --- |
| **A pixel budget and no multisampling.** Its canvas has no multisampling and no depth buffer of its own. It draws at most 2 pixels to a screen point (1.75 on a touch device) and never more than 8,294,400 pixels (3840×2160) in all. | `src/shopifyToon.ts` draws the world into images of its own with no multisampling, sized by the same two limits. The game's canvas, HUD and screen effects keep their own size; a picture over the budget is spread over them by the last pass. Below 4K at a desk nothing is scaled. |
| **One pass over the world, three images.** Beside the lit colour it writes a flat colour that names each surface and a few line flags, with depth. Surface colours come from a table in the level file (`bfcm_ids`), painted into the merged mesh's vertices. | The same: a park's materials write all three; the rider's lit materials are given the outputs for as long as the park is the level; the sky and effects write colour only. |
| **Ink where surfaces meet.** One screen pass draws a line where neighbouring pixels name different surfaces, or depth steps or creases. A summary of every 4×4 pixels says which tiles hold one flat surface, and the pass leaves those at once. Widths are given for a picture 1,800 pixels tall and scale down below it. | Ported line for line (`src/shopifyToonShaders.ts`), tiles included. Its distances (where a line thins, fades, wobbles and creases) stay the archive's metres: the level is 1.6 times the archive's size, and the pass divides that out. |
| **Bloom from a quarter-size copy**, seven halvings (three on a touch device), added in the pass that lays the ink. | The same sizes and counts. |
| **SMAA in place of multisampling**: three screen passes over the finished 8-bit picture. | The game's own SMAA passes (`src/unitySmaa.ts`), run on the same finished picture. |
| **A light with two tones.** Lit where the surface faces the sun past 0.18 and the shadow map agrees; elsewhere its own colour under a lilac shade (`#9ba8d8`). No highlight, no environment map, no loop over lights. | `src/shopifyParkShaders.ts` for the park; the same light written into the rider's materials. A face turned from the sun never reads the shadow map. |
| **Few draws.** The level file holds the park merged for drawing: every surface in one mesh (346,561 triangles, two draws), the decals in one, the glass in one, the plants in one and the palms as instances. A surface's look is read from a small table by a number in its vertices, so hundreds of materials are one shader. | The same meshes and tables. |
| **Small shadow maps, few casters.** A 512² map over 20 m either side of the rider, stepped a whole texel at a time so shadows do not crawl, and a 768² map for the rider alone. What casts is the plain pieces the park was modelled as, and only those that reach into the light's box. Palms and plants cast nothing. A shadow fades out at the box's edge. | One map, half the game's own size (2048², 1024² on a touch device), over the same box (32 m of the level's), stepped the same way. The 1,053 modelled pieces cast from two batches (`THREE.BatchedMesh`, one for each way a piece faces): the renderer leaves out every piece outside the box and draws the rest in one call a batch. The merged mesh and the plants cast nothing; shadows fade at the box's edge. |
| **Nothing moves on the CPU.** Palms sway in the vertex shader, the sea is a fragment shader, and the park's pieces are placed once. | The same. |
| **Haze** from the eye out to 620 m. | The same distance (992 m of the level's), in the colour of the game's sky at the horizon. |
| **Hints for the device in hand.** Its painted keyboard hints are shown at a desk and its touch hints on a touch screen; the other set's faces are closed up in the merged decal mesh. | The same, by the game's own touch test. |

Every program the frame needs is compiled behind the loading curtain. Leaving the park for another level
lets go of the images and gives the game back its own drawing, shadow box and shadow map. `?notoon` on
the game's address draws the park with the game's own frame, for comparison. The editor's view, the
`lite` renderer and a browser that cannot draw into half-float images use the game's own frame too.

The rider's own materials are never changed. The game draws his small rigid pieces as one mesh for each
material they share, for as long as that material is exactly as it was made
(`src/character/rigidMeshBatch.ts`). Each of his pieces is drawn in a copy of its material that follows
the original, and only the copies carry the archive's light. Pieces that share a copy are each told
their own surface as they are drawn, and only while their program is the one already in use: the
renderer is left to turn to a program itself, because that is when it sends it the frame's camera and
lights.

Counted at the start, 1440×900 at one pixel a point:

| | Draws | Triangles | Shadow pass | World pass |
| --- | ---: | ---: | --- | --- |
| Beach, the game's own frame (before) | 158 | 1,084,934 | 39 draws, 534,054 triangles into 4096² | 119 draws, 550,880 triangles into the multisampled screen (its exit pad included) |
| Beach, the archive's frame (now) | 143 | 647,843 | 17 draws, 117,254 triangles into 2048² | 107 draws, 530,570 triangles into one 1440×900 set of images, then 19 one-triangle screen passes |
| The archive's own page, same spot | 217 | 943,418 | 51 draws, 85,081 triangles (park) and 5 draws, 34,517 triangles (rider) | 142 draws, 823,801 triangles, then 19 one-triangle screen passes |

These are counts, not frame times: the build machine has no graphics card, and its software renderer
(713 and 739 ms a frame in two runs now, 855 ms before, 743 ms for the archive's page) says little
about a real one.

Not taken: the archive's second, rider-only shadow map (his shadow comes from the one map, 3.1 cm a
texel); its painted sky, gulls and sailboats; the ivy and hedges it grows at run time; the globe's
picture, the screens' text and the banners' patterns; and its moving of the touch hints into a phone's
view at the start.

`npm run check:shopify-toon -- <address of a served copy>` checks the frame in a browser: the archive's
frame in the park with its shadow box, casters, haze and hints, that every piece lit the archive's way
is drawn with the frame's own camera and sun while the camera turns, the pixel budget, a touch screen's
smaller picture, and the game's own drawing after leaving, with the rider's batches whole throughout.

## Source and changes

Captured from <https://bfcm.shopify.com/skate> on 2026-12-02 UTC. This is the
shipped browser client and its assets, not the original development repository.
Original code, artwork, music and branding retain their owners' attribution.
Related implementation commentary is by <https://x.com/pushmatrix>.

The playable copy disables multiplayer, analytics startup and commerce-data
playback. A local-asset network guard and Content Security Policy restrict
requests to the captured files. Asset URLs and history navigation are relative
to this game's directory. WebGL uses the client's existing warmup-disabled path
to prevent the rider and board from remaining hidden during shader warmup.

The original capture, study notes, tweet index and capture tools remain in the
separate preservation archive. Only the playable client is deployed here.

## Validation

Run `npm ci`, `npm run build` and `npm run check:release` for the combined site.
Serve `dist/` over HTTP and check the game beneath `/Prototype-Fork/skate/`:
character selection, visible rider and board, advancing simulation, movement,
Escape/menu/Play navigation, local assets and an error-free browser console.
Check the root BONEMAN page independently at MAX/native resolution and confirm
its `Codex/sol fork` build stamp. Review captures are kept outside the repository.

## Current-source audit — 2026-12-03

Re-fetched the original page and all 182 previously captured assets. Every asset
was byte-identical; the HTML differed only in its anonymous CSRF metadata. A
syntax-tree scan of module imports and asset strings, plus HTML/CSS references
and all 43 GLBs, found one omitted resource: `social-share-BTyKkrTx.mp4`, the
16.73-second video referenced by the page's social-sharing metadata. The video
is now included. It is not an in-game cutscene or a gameplay dependency.

All 50 captured audio/video containers passed media validation. The GLBs have
no uncaptured external buffers or images. `threejs-timeline.json` is the optional
Three.js inspector's export filename, not a missing downloaded resource.

The preserved set now contains 183 source assets. The playable copy continues
to exclude only the separately identified analytics/bootstrap and commerce-replay
files (`Dux`, `gameAnalytics`, and `peak-frames`), with networking disabled as
described above. The combined release, including the video, is 990,672,600 bytes
within the existing 1,000,000,000-byte Pages budget.

## BoneMan replays

BoneMan records his input as he skates, as the main game does. Press **F8**, or
choose **Save replay** in the bottom-left panel, to download the take as
`replay-ShopifySkate-<map>-<date>.json`. Drop that file into the chat to report
a run. A take starts each time BoneMan enters the park: when he is chosen, when
the map changes, and when a replay hands control back. To start a fresh one
just before a moment you want to report, press **B** twice. A take keeps its
first 20 minutes.

**Load replay** in the panel, or a replay file dropped on the page, plays a take
back from its start. A take recorded on the other map reopens the page there
and then plays. Playback replaces the live controls. It ends at the last
recorded frame, or when you choose **Stop replay**. He then carries on where the
take left him, in a fresh take. A main-game take is refused with the name of its
level.

The file is the main game's replay format (`src/replay.ts`, version 2). It holds
every fixed step's stick, buttons and camera yaw, and the tuning with its
mid-take changes. Its `level` reads `shopify-skate:<map>`. A `shopify` block
(`src/shopifySkate/replay.ts`) adds what the park supplies:

- where he entered, with his facing, checkpoint, score and picked fruit;
- every Shopify placement mid-take, by frame (checkpoints and portals);
- the direction each flip or grab press brought;
- the ticks before the camera had drawn him after a placement, when his stick
  is not read against the screen;
- his position after every 30th frame, which playback checks itself against.

The live run consumes the stick, those directions and the camera yaw at the
stored precision, so playback feeds back exactly what the run used. On foot
his stick is read against that stored yaw, not the live camera. The vert half
turn, the line-up through board airs, the clamber and the spine crossing let
go of whatever of the last run they carry over wherever he enters, so
playback starts them from the same state. Moving colliders, stepping rails and
ropes run on Shopify's own clock, which a take cannot rewind; the file counts
them in `shopify.moving`. If a take passes near one, playback can part from the
run there. The panel then shows when it left, and the playback report gives the
frame.

To study a take, serve `dist/` at `/Prototype-Fork/` and run:

```bash
node tools/shopify-replay.mjs replay-ShopifySkate-beach-….json [site] --shots 600,1200
```

It opens the take's map, plays the file in real time on the park's clock, and
writes a report with a sample every 30 frames, each state change (grounded,
board, lip, bail, vert air) and each respawn or placement. It also says whether
playback kept to the trail. Each picture asked for with `--shots` holds
BoneMan's playback at that frame until it is taken. The `replay` case of
`tools/test-shopify-browser.mjs` records a varied run on the Beach and saves it
with F8. It loads the file with **Load replay** and requires playback to retrace
every fixed step. The run is one he stays up through, its grab let go in time
to land: playback of a take with a wipeout in it can part from the run, which
is a fault outside this case.

## BoneMan integration

The adapter loads after Shopify startup; BoneMan's larger runtime and motion
banks load when selected. When the visit asks for BoneMan, by `?player=boneman`
or the saved choice, `boneman-loader.js` does that work while Shopify is still
starting. It fetches the chunks the build lists in
`skate/assets/boneman-preload.json`. It imports the ones the list names as
safe to run early, which are the main game's chunks: building the main game's
levels as its level module loads is most of the wait. It downloads the two
recorded-motion files, which `src/shopifySkate/motionData.ts` takes over. The
list sits under `skate/assets/` because the page's network guard rejects a
fetch from anywhere else in `skate/`. The adapter and its native runtime are
fetched early and run only when the loader starts the adapter, after Shopify's
first 120 steps as before. A visit that did not ask for BoneMan fetches none
of it. The two Three.js versions keep separate render objects
and GPU caches. A render proxy shares the complete authored vertex arrays and
copies animated rig/bone transforms into Shopify's Three classes. It uses
Shopify's outfit/toon material, sun lighting, outline output and clothing-wind
vertex node. Camera framing accommodates BoneMan's taller authored model.
BoneMan's authored albedo is baked once into linear vertex colours when each
source image loads. The rendered character uses colour attributes with no
colour-map sampling. Source textures still load for that CPU conversion;
native-game assets are unchanged. Geometry, skinning and morphs are retained,
including duplicated seam references where material colours differ. Character
meshes explicitly write Shopify's surface-ID and ink buffers for outlines.
BoneMan is drawn at the stock rider's 1.70 m. His authored rig stands 2.72 m,
and his speeds, jumps, gravity and reach are written at that size. Shrinking
the model alone left him moving 1.6 times too fast and too far for the figure
on screen. He now moves in rider space: the park enlarged 1.6 times about the
world's origin (`src/shopifySkate/riderScale.ts`). Colliders, rails, copings,
checkpoints and moving platforms are enlarged on the way in. His position,
velocity and camera are reduced on the way out, and the renderer draws his
whole scene at 0.625 of its size. Every length in his tuning is 0.625 of its
value in park metres, with its timing unchanged. He runs at 5.6 m/s, pushes up
to 14.4 m/s on the flat and rises 1.6 m from a standing jump, in the same 37 frames as
before. Shopify's own values, such as the carve lean and the wheel probes,
still read park metres.

The park's walls are as tall to him as they look. On foot he climbs out over a
lip up to 1.9 m above the point where the wall turns steep, leaps and catches
one up to 2.4 m, and falls back from a higher one. A standing jump reaches a
ledge about 2.3 m up. Atlantis's tallest rock quarter takes his top speed and
about 17 m of floor to air out of.

BoneMan rides under Shopify's own chase shot: its arm, collision clearance,
orbit and lens. On banks and in vert air his native chase camera is blended
over it by the weight the player reports, which brings his pitch swing over a
vert and his landing recovery (`ParkCamera` in `src/shopifySkate/camera.ts`).
While he plays, the arm keeps Shopify's own low angle, 28 degrees over a point
0.4 m above his feet, aimed 1 m up, with its changes for speed and air. It
stands as far from him as his own park camera does, 1.43 times as far out as
it stands for Shopify's skater (`boneManArmFraming`). A small hook in Shopify's
client scales the arm's distance and height cap while that framing is set on
it. While he vaults a rail, and for a moment after, the arm's collision sees
through the rail: its thin tube pulled the arm in against his back for a few
frames as he came down behind it. Shopify's own skater keeps Shopify's shot.
Shopify advances Rapier at 50 Hz
and supplies the fraction of that interval for each draw. BoneMan uses both to
advance his 60 Hz simulation once per tick. The visible rig and follow camera
sample the same interpolated pose on every draw. Camera speed comes from the
distance travelled in one BoneMan tick, including when two ticks fall inside
one Shopify physics update.
The original touch stick and crouch gesture remain held across controller polls;
releases belong to the combined touch/keyboard/pad input, with neutral guards
after menus, focus changes and disconnects.

The stick is read against the camera on the screen. On the board it steers in
BoneMan's own damped travel frame, the frame his camera keeps in the main game.
On foot, Shopify's arm swings behind him within a second. The engine holds a
pressed stick in the frame it was pressed in, so a stick held left ran him
straight up the screen once the arm had come round. A walker's stick now takes
the screen's frame when it is pressed, and again by as much as it moves
(`WalkFrame` in `src/shopifySkate/walkFrame.ts`). Held to one side, its frame
follows the screen as the camera comes round, no faster than the same stick
turns his standing board, so he keeps running to that side and circles. Held
forward or back it keeps his line while the camera comes round. Ledges, lips,
transfers and walls still read the stick against the screen.

On the board, Cross plants him on a wall from an ollie, as it does on foot. The
engine claims a press for the wall only within a fifth of a second of travel,
and earlier a tap in an ollie's air is the board's double jump (it was once the
emergency eject), so a press in a board air claims any wall he would plant on
along the next 0.6 s of his arc (`src/shopifySkate/boardPlant.ts`). The wall of
a hall met from inside it counts. The park's surface index reads the inner side
of a shell as a wall, and leaves out only the far side of a solid he is sunk in,
one whose own deck is close over his chest (`sunk` in
`src/parkSurfaceIndex.ts`). A bump on the board glances him
off along the wall, on the ground and in the air, as Shopify's skater does; only
a near head-on smack at 13.5 m/s or more still wipes him out
(`src/shopifySkate/parkImpacts.ts`).

The vert release over a lip is the Side Pipe Lab's: a fresh Cross press and
release in a vert hang, with the stick over the lip as it lies on the screen
or straight up, made from 0.5 m under the coping up. One made lower on the
way up waits until he is that high. In Shopify's parks the engine reached
neither of the lab's outcomes. Every hang there is locked to a coping that
re-seats him 0.12 m inside it each step. The engine's probe for a pipe behind
looks 1.2 of his metres past the coping: at the plaza pool's spine, copings
1.02 m apart, it found the spine's flat top, and its mirror at the spiral
bowl's 0.54 m spines moved him a few centimetres onto that top. Its exit
landed only on a deck at the coping's height within 0.75 m. A spine is now
found as Shopify's skater finds one: a second coping 0.25 m to 1.5 m behind
the lip, facing the other way. He flies across it for real, the coping's hold
let go: an arc eased in and out, or at one steady speed when released late,
that clears the spine and brings him down past the far coping onto the far
wall. His drift along the coping goes on from what it was and is let out by
the time he is across, all of it still covered, so he lands riding down the
far wall. The engine's own drawing turns his board from the near wall through
wheels-down to the far one, finishing as he lands, and its transfer scores
it; the vert camera keeps the wall he left until he lands. The stick that
aimed the release, often sideways on screen, spins nothing until it is let
go, as the engine's own stick aiming an exit out of a side-on pipe does. With no spine
behind the lip he flies out over it onto what lies beyond, as the engine's
side-on carry does: a deck at the coping's height, or lower ground up to 6 m
out and out of the sea. With nowhere to go the release is spent and he comes
back down the wall (`src/shopifySkate/spineTransfer.ts`). A grab or a spin
held into a board landing is a wipeout, as in the main game: the landing
assist that let go of both in the last quarter second of an air was taken out
on 9 December 2026 (`4fe4d6e8`). The parks have no fall bail on foot or on
the board. A grind that runs out of speed up a rail slides back down it, riding
backwards; flat rail keeps the engine's grind floor
(`src/shopifySkate/grindSlideBack.ts`).

In a vert air Shopify's skater keeps its board on the wall and turns its
heading half round about the wall's normal, at one steady rate worked out
from the time it will land, done 0.15 s before it does, so it comes back
down facing down the wall. BoneMan's engine faced him up the wall through the
apex, brought him down backwards and relabelled the landing a fakie, swinging
the deck end for end in one tick. His drawn heading now turns the same way at
Shopify's rate, the shorter way round, to face down the wall; once he faces
more down than up, his travel heading turns with him, so the landing is read
as forward. The landing judge and the score never read the drawn heading: a
grab held through it is untouched. Shopify aims the turn at the surface it
will land on, so a crossing or an exit brings his heading round to the way he
lands riding, down the far wall or out over the lip, at the same steady rate
(half as fast again for a release made too late for that), done before the
far wall or the ground by their landing times, and holds it there until he
lands, whether or not he had begun to turn; what is not round by touchdown
goes on round on the ground at that rate rather than swung round at the
engine's. A wall ride or a wall plant out of an exit hands him back to the
engine. A spin of his own is drawn on top of the heading and lands on the
half turn it snaps to, so through it the turn makes for facing down the wall
less those half turns, up the wall under a half turn of his and down it under
none or a whole one, and the two together land him facing down it; the spin
is his alone, scored and judged as it always was. A special grab or a flip
takes the turn back out to facing up the wall where that fits before the
landing, and later in the air finishes it. Through the turn the drawn heading
is the turn's alone: the engine turns it toward his travel over the last
tick (the coping re-seating him on the first ticks of the hang, the flight
over a crossing), and just before it does that travel is pointed along the
turn's heading, as long as it was, so the rig, the board and the skull are
drawn on it; it is put back after the step. Airs too short to finish it and
airs drifting along the coping are left as they were
(`src/shopifySkate/airTurn.ts`). In a board air off anything else Shopify
plots its landing every 0.06 s, pitches the board with its flight (a share of
the flight path's angle, at most 30 degrees), lines it up with the landing
surface from 60% of the way, and turns it flush with that surface over the
last 0.6 s. BoneMan's engine stood him upright in every such air. His landing
is now plotted the same way with his own gravity, the engine's lie of the rig
follows Shopify's board, and at touchdown the engine eases on from the board
flush with the ground (`src/shopifySkate/airAttitude.ts`). Grabs are the
player's own: nothing grabs by itself.

A vert air that will not come back down its own wall is levelled the same
way. Its landing is plotted from the take-off, while he still hangs on the
wall's plane; where that landing lies more than 35 degrees off his wall (the
flat past the end of the coping he drifted along, a deck, another ramp) his
board is turned from the wall's lie onto it in one eased turn fitted to the
flight that is left, begun on the wall and unbroken where the hang lets go of
him, level before his wheels meet the ground. Before, the engine held him
flat to the wall until it let go, dropped him 26 degrees in two ticks and ran
the rest out at one rate. His heading comes round over the same
flight: the turn back to his travel is paced on that plotted landing instead
of hurried round at 540 degrees a second and held.

He is drawn across as Shopify's skater is: crouched from the lip, folded
small in a grab with the board brought up to him, let go for the far wall
with his legs still bent, and the wall taking his knees up. The grab is drawn
and never taken (see `docs/CHARACTER_ELASTICITY.md`).

A crossing with the flight for it (0.62 s to the far wall or more) may go
over forwards as well: of the crossings with that flight, the first of a
take (the count starts again with each one), then its fifth and its eighth, one of every three, by the crossing's
number among them, as Shopify's skater throws a front flip on one spine
crossing in three. A crossing too short for it is not counted, so it cannot
use up the turn of one that would have gone over. It is the transfer's own
half turn with a whole one more in the same sense at one steady pace, board
and rider about his hips, in that same grab and let go for the far wall
(`spineTransferFlips` in `src/vertSkateMotion.ts`). It is drawn only: it is
not a trick, no grab is taken and it scores nothing beyond the transfer's
own 250.

On foot, a face more than a quarter of his metre over his feet stopped him
dead: every Shopify collider has solid sides, and a ledge catch needs a lip at
his raised fingertips with room to hang under it. Pushing into a block, box or
platform whose top is 0.25 to 1.9 of his metres up, at least shoulder-wide
along the face, with nothing standing over its edge (a railing, a fence, a
wall or a solid stacked on it), a standable top at least 1.05 m deep and room
over the edge and where he stands up (nothing rising more than a quarter of
his metre over the top within half a metre of where the climb stands him, or
the walls would put him back as he stood), he now clambers up it square to the
face with the engine's own climb out over a lip, the move he makes running up
a transition: the pelvis's path planned, hands set on the edge and feet on
the face, its own clip, beats and settle. The face is checked all the way up
for an overhang, and he climbs once the walls hold him to it. The stick is
read in the frame the walk itself reads it in. A jump, a charge, a landing
jump asked for in the air, a slide and its end, a spin or a rail vault of his
own near a box stays his own. Let go of the stick on the way up and he
stops on the top; held on, he runs on (`src/shopifySkate/boxClamber.ts`).
Since 9 December 2026 (`4fe4d6e8`) the clamber starts at 0.53 m and takes tops
down to 0.42 m deep. A lower step is run up with no clamber, a riser up to
0.56 m no longer stopping him on foot, and a top up to about 0.9 m is one long
step in his run cycle; the clamber's own clip is kept for tops from there to
1.12 m. L2
brakes the board as Circle does, and steps him off at a stop; the engine's
grab is held off in the step it brakes, so rolling off an edge or a seam with
L2 and the stick held starts no grab.

A climb too slow for its wall slows to a stop on the transition and rolls
back down it riding backwards, as Shopify's skater does. The engine keeps
board speed along the heading and never below zero, so below 2 m/s of his own
it swung him down the fall line at 1.5 m/s and turned him round, a kick turn
at the top of every wall. While he climbs slower than that, the engine is
handed its turning speed for its step and his own speed is kept and travelled
at; when it runs out the stance turns fakie with the facing kept, as the
engine does for a fakie drop in. A stick held up the wall through the stop is
left out until it is let go or moved: read through a camera still coming round,
it braked him on the wall and then carved him back up it
(`src/shopifySkate/wallRollBack.ts`).

Shopify's freestanding rails are bars, as the main game's drawn rails are. Run
at one or hop into one below its top on foot and he vaults it with a hand on
it. Roll into one on the board and he takes the deck up in his other hand,
goes over, and comes down on it at speed. An ollie that meets a freestanding
rail keeps the older rules, so a board air never bails on one. A rail
with a ledge, seat, box or wall top within 0.25 m of its line is a grind edge
and keeps the older rules too. Shopify built its handrails for its own rider:
eight of the Beach's 22 freestanding rails stand 1.35 m to 1.8 m over the
ground beside them for BoneMan, at his chest. The engine
goes over a bar up to 1.15 m over his feet, and looks for a rail in his way
only up to its hitbox and 0.3 m over it, 1.24 m; anything higher is a rail
overhead to walk under, so he ran straight through them. Within 4 m of a
freestanding rail he goes over one up to 1.9 m, and the engine looks for one
that high; falls keep the engine's own heights. Shopify's collider for a
freestanding rail, its tube and posts, lets him through while he vaults that
rail. On the board the ground probe found the top of the tube part way over
and stood him on it, 1.7 m up (`src/shopifySkate/railBars.ts`).

Collision comes from Shopify's live Rapier shapes. The archive bakes each
placed instance into its collider, and a mirrored instance keeps the index
order of its unmirrored source, so its faces arrive inside out. Rapier does
not mind. BoneMan's foot ray read such a floor as a ceiling and he dropped
through it: most of the mall floor, the server roof hip and three kickers
among eleven Beach colliders. The archive marks a mirrored collider and the
import turns its faces outwards (`src/shopifySkate/parkColliders.ts`).
Convex colliders carry corners and no faces, and are imported as their hull.

An imported collider is one mesh. BoneMan stands on a mesh's faces and is
stopped by the ones that are upright in the mesh's own frame, so a wall that
leaned, an overhang and the underside of a deck stopped nothing, and a step
down a ledge inside one collider was followed as a seam. `sortParkFaces`
sorts the faces of every fixed collider by what they are to a body. Leaning
walls go to the side sweep, in meshes turned until they stand upright.
Undersides, and leaning shapes too broken up to be a wall, go to the scenery
sweep. Decks of one collider with a ledge between them become separate
meshes. Faces within a body's reach of a transition's slope keep the contact
they were imported with, so a wall at the foot of a rock that is itself a
transition is still not solid, and neither is a thin sheet met from below.
The engine offers every ground ray to every ground mesh of the park, and
sorting leaves more than twice as many small ones. Each mesh therefore tests
a ray against the box of its own triangles before it is asked about it
(`boundParkRaycast`).

Rails and copings come from
its authored paths, with the simulation's Z-axis conversion applied once. The
board uses Shopify's centre and four wheel probes to find the slope under it.
This matters at a plaza wall where the normal interpolated across the mesh
leans about 47° away from the floor. The centre contact still determines the
board's height and whether it has gone over an edge. If the probes pick up a
different centre surface, the board uses the face it actually touched. The
adapter also identifies continuous rising transitions by measuring their
collision triangles across material boundaries. A lip needs a board-width
run-in and a real upper edge. The resulting wall and rim supply the native
vert, stall and walk-up rules on bowls, quarterpipes, spines and rock faces.
On a transition the wheels follow its next face and nothing else, so what
counts as one is kept narrow (`mapPark` in `src/shopifySkate/parkGeometry.ts`).
A wall belongs to a transition only where a board can roll up onto it from a
face below: the plain walls a named bowl is drawn with each offered a drop-in
and a ride down through whatever stood against them. Which of two triangles
in one flat wall is the lower is read from the edge they share: the archive
cuts the front of a ramp as a fan, and a sliver left out of the wall it lies
in turned him aside as he dropped in. Gentle ground belongs to
one within 4 m of its slopes, and where a transition comes through it or lies
just under it: the Atlantis seabed was measured as one transition, and the
rocks standing in it were ridden through.
Ordinary walls use their swept triangle normal for wallrides and timed plants.
Switching skaters preserves Shopify's current checkpoint, including when the
switch happens in midair; Share/R can return BoneMan to that supported spawn.

The Shopify adapter supplies local cross-sections of the park's static coping
paths to the shared Side Pipe Lab controller. The deck, both wall faces and
their elevations come from collision triangles. The same probes distinguish a
deck exit from a spine with a receiving transition, and sample moving landing
platforms at their current position. This lets the player keep the original
arrival speeds, tail-set and tip timing, held-stick latches, airborne carry and
transfer pose on curved bowls. The skater can still carve across the full bowl.

The BoneMan HUD uses the main game's Roo lettering, life portrait, SPECIAL
ring, balance meters, trick names, score tally and combo cash-in. Local fruit
trails follow supported ground near the two map entrances. Pickups fly to the
fruit counter, and every hundred buys a reserve life. The zero-life attempt,
game over and retry follow the main game's rules.

The main game asks for its balance meter's art beside its own page. The park's
page is a folder below the site, where that art is not, so the park's HUD
fetches the same cels and gloved pointer from the site and draws the meter
itself, in the main game's places: a grind's lies across above the rider and a
manual's stands beside him (`src/shopifySkate/balanceMeters.ts`). The curve,
the pointer and the timing still come from the main game's module.

Shopify sounds its board from its controller, which BoneMan drives on foot as
well as on the board. While no board is under him its sound system hears a
board at rest, and a jump on foot counts as neither a pop nor a landing
(`src/shopifySkate/boardSound.ts`). A landing on the board passes on how hard
it was, in the park's metres a second. The controller hears once a step, and a
step can hold two of BoneMan's ticks, so a touchdown from a single tick off the
ground at a seam is neither heard nor reported. His own sounds, his footsteps among
them, play through the main game's mixer, which follows the park's sound switch
and the silence the park keeps while paused or hidden
(`src/shopifySkate/ownSound.ts`).

The network guard additionally permits the project's same-origin static model,
texture, motion and sound directories. Multiplayer, telemetry and commerce endpoints
remain disabled. The build shares BONEMAN's existing chunks and includes a small
portrait alias required by the shared crate-art module's preload.

Focused checks: `node tools/test-shopify-controls.mjs`,
`node tools/test-shopify-collision.mjs`,
`node tools/test-shopify-vertex-colours.mjs`,
`node tools/test-shopify-movement.mjs`,
`node tools/test-authored-lip-contact.mjs`,
`node tools/test-balance-dynamics.mjs`, and
`node tools/test-world-surface-binding.mjs`. Browser validation must use the
packaged page at native resolution, exercise both skaters and their menu flow,
and check actual map rail/vert/lip contacts. Gamepad API simulation verifies
mapping and transitions; it does not substitute for a physical controller test.

`node tools/test-shopify-browser.mjs <site-root-url>` checks the packaged
controller flow, actual beach rail/vert/lip contacts, Atlantis, touch buttons and
the separate main-game entry. Supply `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH`
when Playwright/Chromium are installed outside this project. `SHOPIFY_CASE`
selects one case (`controller`, `rolling`, `tricks`, `sound`, `meters`, `stick`, `framing`, `walls`, `spine`, `airturn`, `attitude`, `landings`, `slideback`, `defaults`, `brake`, `clamber`, `railhop`, `rollback`,
`rider-beach`, `park-beach`, `touch-vert-beach`, `rider-atlantis`, `park-atlantis`, `touch-vert-atlantis`, `atlantis`, `mobile`, or `root`). The stick case holds the stick
left and then up, and pulls it back, on foot on the Beach, and measures where he
runs against the camera on the screen. The framing case measures the arm's
angle over BoneMan, standing and running, against its angle over Shopify's own
skater on the same spot, and how much further out it stands. The walls case plants him on the Beach logistics
roof wall from a real ollie and bumps him into it on the ground and in the air.
The spine case leaves a vert air at the Beach plaza pool's spine alone and
releases at it with the stick at rest, and neither crosses. It then makes the
release with the stick over the lip on screen or up, early, at the top and
late, across the plaza spine and the spiral bowl's short one; he lands past
the far coping and rides away, no step moving him a fifth of a metre, his
heading and board tilt come round smoothly via live landing projection to meet
the far wall and his stance kept. At
a lip with a deck behind it, at the top and late, and one with the sand 10.7 m
below, the release takes him out over the lip, facing out and lining up with
the landing surface. Every crossing is drawn folded in its grab (knees past
two radians, the drawn grab full) and let go by the landing with his knees
still bent; none takes a grab, calls a trick or scores more than the
transfer's 250. Crossings numbered to go over forwards do, a whole turn
more than the lie beneath them; one with no room for it stays plain and is not counted towards the next. The airturn case airs out of the dock corner
quarter plain (verifying zero automatic grabs), with a user-initiated grab, spinning early and spinning late, and up the
plaza pool wall 15 degrees off its fall line (smoothly aligning along the curved-wall landing parabola). The attitude case ollies on the plaza and throws
him up off it and from 12.5 m over it, and rides him up the short spine ramp near one end of its coping with a drift
that carries him past that end: he comes down on the flat beside it, levelled in one turn that never goes back, with
his heading round just before he lands. The brake case tests analog and full L2 plus keyboard `I`,
rolls on the plaza with L2 held (stopping smoothly while staying mounted on the board) vs Circle (dismounting),
ollies and rolls off an edge with L2 and the stick held without starting any grab, and records/replays an L2 brake
run deterministically through `ParkTakes`. The clamber case runs up a pink grind box's 0.46 m step with no clamber,
and pushes into a lifeguard hut 0.52 m high and a pink grind box 0.87 m high (one long step in his run,
`player.run`), a platform 1.05 m high (`player.box-clamber`), and a
mall bench 1.26 m high and a ledge 1.77 m high (`player.vert-climb`), letting go on the way up, holding on at
one, and refusing a tall unbroken wall (>1.9 m). The landings case holds a grab and a spin
into a vert landing and drops him 18 m on foot. The slideback case grinds him
up the Beach crane boom until he stalls and slides back. The defaults case reads
the pad as Shopify's skater plays and as BoneMan plays. The railhop case runs at
and hops into the Beach globe plaza rail on foot and rolls into it on the board,
then runs and rolls at the handrail beside the plaza's ramp, at his chest.
The rollback case rolls up the Beach dock corner quarter at 7 m/s and 10 m/s, and
at 8 m/s with the stick held up it.
The sound case runs, jumps
and mounts on the Beach and reads what Shopify's sound system is told and what
both mixers start. The meters case checks that a grind and a manual each report
a meter and that the HUD paints it from the site's art. The mobile case ends by turning the phone,
moving a status rail from one side to the other and reporting a viewport
narrower than the screen, tapping every button where it is drawn. The park cases exercise camera swing and
landing, wallride charging and facing, early and late wall plants, on-foot
vert outcomes, ledge traversal and the fruit and lives HUD.
The tricks case rides a real Beach vert for every directional flip, grab
handoffs and a SPECIAL, walks and rolls onto the plaza coping, and checks both
neutral and aimed vert releases. The authored-lip test also rides two rotated
mesh quarterpipes sharing a ridge and checks the receiving wall on landing.
The rolling case compares both riders on the same beach plaza, checks camera
alignment at four frame schedules, and crosses the wall-side triangle seam.
Check fixtures are park coordinates. `diagnostics.riderScale` converts between
them and BoneMan's rider space, and `diagnostics.position` and `speed` report
park metres.
Captures default to the system temporary directory. Shader startup on software
WebGL can be slow.
