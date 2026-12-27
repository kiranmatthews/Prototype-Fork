# Bone Man title screen

The title camera flies through the opening campaign island, Motu Motu. The
world map supplies the terrain, shore, models, materials and wind. The title
owns its camera, lighting, transforms and shadows. The shot runs in real
time while the campaign clock stays paused. Loading, options and other
subpages keep their own presentations.

## Opening

Time zero is the first uncovered frame after startup. The authored keys in
`src/title/sequence.json` use seconds. They follow the supplied 59.94 fps
title clip. The artwork and island are Bone Man's.

| Seconds | Picture |
| --- | --- |
| 0–1.827 | Full black, including the footer |
| 1.827–2.36 | The original one-line BONEMAN mark leaps forward, recoils and holds |
| 1.902–5.514 | A blue-white light crosses behind the mark from right to left |
| 5.485–5.905 | The logo lunges through the frame. The black backing breaks apart over the island |
| 5.905–6.82 | The logo rocks back, overshoots and settles in the top part of the frame |
| 6.35–7.24 | The launch actions and footer fade in below the logo automatically |
| 10–31 | The camera passes the treehouse, banks out over the sea at dusk and returns through the palms at dawn |

Each slit projects a fan of light from a pair of points on the lettering.
As the light moves, the fans change width and angle. Fine cyan streaks
separate from the white centres and the tips retract during the lunge.
The original paint defines the full silhouette, with no extra outline.
Perspective and a reflection that travels across the face and back over
7.2 seconds give the lettering depth. The 36-second flight returns to the
opening position at the same velocity.

The scenery clock starts at 5.515 seconds or when Motu Motu finishes
streaming, whichever comes later. On a slow connection the menu still
opens on black and the shot begins once the island is ready. A menu input
or tap during the intro skips to the list and consumes that input.
Continue appears only with an occupied save. New Game, Load Game, Options
and the optional Update Game keep their original layout and actions.
Reduced motion and later visits go straight to the choices. Pause the
clocks while a submenu covers the shot.

## Replace the artwork

Use a transparent PNG containing just the painted face. Keep transparent
holes between strokes. Run from the repository root after `npm ci`.

```sh
node tools/bake-title-logo.mjs /path/to/painted-face.png
```

Omit the argument to rebuild the default one-line composition from the
existing Roo counter glyphs. The baker trims the input, pads each edge by
one sixteenth of its height and writes `src/title/boneman.png`. The padded
image must fit within 4096 pixels per axis. RGB is sRGB paint. Alpha stores
a linear signed distance with the front edge at 0.5. Keep the original
transparent master for future edits. Check both the full-height reveal and
the smaller menu heading after replacing the texture. For a very different
silhouette, retune the `fan`, `gap` and `glint` coordinates in `mark.glsl`.
They use X as a fraction of half the face width and Y in face heights
above centre. The diffuse light follows the replacement alpha.

## Unreal handoff

Export the version 4 package for the target aspect ratio. When upgrading
from version 3, remove the `ActionBox` input from the Custom expression.

```sh
node tools/export-title-screen.mjs ../BoneMan-Title 1920 1080
```

Use the texture, four Curve Tables, pin layout and Custom expression from
the same version. The package also includes the source tracks and browser
shaders for reference. It assumes the campaign island and UI are present
in the Unreal project.

### Camera and clocks

Import the CSVs as **Curve Tables** with linear interpolation. Column
headings give time in seconds. Each row is a scalar curve. Play each entry
once, then restart the matching loop table from zero at its end.

| Clock | Entry | Loop | Start |
| --- | --- | --- | --- |
| Title | LogoEntry | LogoLoop | The first uncovered frame |
| Scenery | CameraEntry | CameraLoop | The island is ready and the title clock has reached camera.revealStart |

Use a Camera Actor relative to the island centre. The exporter converts
metres into centimetres as `(-Z, X, Y) × 100`. Apply Yaw, Pitch and Roll in
Unreal degrees. Evaluate the unwrapped rotation directly. Set HorizontalFOV
from the curve. Re-export for other aspect ratios. The browser's source
path and portrait framing are in `sequence.ts`.

Use the game level's lighting, sky and sea. Dusk, Night and Dawn are weights
in [0, 1]. Blend in that order from the daytime rig. The browser uses a
single cached directional shadow map and changes the sky, ambient colour,
water, stars and title illumination throughout the flight. `coast.glsl`
shows the gradients and depth-based waterline. Use the target engine's
scene depth and convert centimetres to metres for the shallows.

### Material Editor and UMG

Import `boneman.png` as UI2D (RGBA) with sRGB on, alpha retained, mipmaps
enabled and addressing clamped. Use an unlit full-screen material with
linear scene colour. Paste `BoneManTitle.hlsl` into a Custom expression
with a Float3 output. The exporter generates the lighting, projection
and reveal from the same functions the browser runs.

| Input | Type | Connection |
| --- | --- | --- |
| `Mark` | Texture Object | Packed logo. Unreal generates MarkSampler |
| `Background` | Float3 | Rendered sky, island and water before UI |
| `ScreenUV` | Float2 | Top-left viewport UV from (0, 0) to (1, 1) |
| `ViewSize` | Float2 | Viewport width and height in pixels |
| `LogoBox` | Float4 | Menu heading centre X, centre Y, width and height in viewport UV |
| `Pose` | Float4 | Height, CentreY, Yaw and Roll from the logo table. CentreY is measured up from the bottom |
| `Lighting` | Float4 | Beam, Sweep and Shine from the logo table, then the player’s shimmer strength from zero to one |
| `SkyTime` | Float3 | Dusk, Night and Dawn from the camera table |
| `WorldReveal` | Float | WorldReveal from the camera table. Hold at zero until the scenery clock starts |
| `MenuProgress` | Float | MenuOpacity from the logo table |

Measure LogoBox from the UMG layout. On a 16∶9 display
reserve 66.4% of the viewport width and 26% of its height for the final
heading. Place the real action list beneath it. Leave the background
exposure unchanged and set the UMG text shadow offset to zero. Use MenuOpacity for the
list and footer, and composite both above the material before the final
CRT pass. Block action selection while MenuOpacity is below 0.25. On an
early skip, jump to the end of LogoEntry, set MenuProgress to one and
reveal the scenery as soon as it is ready.

For reduced motion use `stillCamera` from the exported JSON. Hold Pose
at (0.68, 0.62, 0, 0), Lighting at (0, 1, 0, 0), SkyTime at (0, 0, 0) and
MenuProgress at one. Stop the water, camera and foliage clocks. Set
WorldReveal to one when the island is ready.

## Verification

Run `node tools/test-title-screen.mjs` to check the timing, camera joins,
replacement artwork and exported tables. Set `DXC` to the DirectX Shader
Compiler executable to compile the Custom expression in a test pixel shader.
This check runs outside Unreal. Verify texture import, exposure, scene
alignment and UMG layout in the target project during the port.

Run `node tools/test-title-screen-browser.mjs http://127.0.0.1:5173/` against
the running game. Use a local Playwright installation or set
`PLAYWRIGHT_MODULE` to its entry point. `TITLE_OUTPUT` optionally names a
capture directory outside the checkout.
