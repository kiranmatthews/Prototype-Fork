# Bone Man title screen

The title camera flies around Motu Motu, the opening campaign island. The
world map supplies the models, terrain, sand shelf, materials and wind. The
title owns its camera, transforms, sun and shadows. Map routes, riders and
markers stay out of frame. Campaign time stays paused.

## Opening

The first visit plays this sequence after the loading screen has cleared.

| Seconds | What the player sees |
| --- | --- |
| 0–0.22 | Black across the entire screen, including the footer |
| 0.22–0.61 | A stripe of backlight opens into rays through the gaps in the lettering |
| 0.61–1.47 | Light travels across the painted face. The title starts to rise at 1.18 |
| 1.58–2.92 | The sky, sea and island appear together as the camera approaches |
| 2.26–2.92 | The real menu and its button hints fade in below the settled mark |

The first reflection starts at 1.64 seconds. The bright pass lasts 1.92
seconds. A softer reflection travels back over the original painted highlights
for the rest of the 6.6 second cycle.

The island clock waits for the scenery to load. On a slow connection the
title and menu still appear on black. During the opening a tap or menu
input brings up the choices without activating one. Returning to Home skips
the opening. Options and Load Game pause the camera while they cover it.
Reduced motion holds a lit logo and still scene. Continue requires a saved
game. Update Game requires a newer release.

## Replace the logo

Supply a transparent PNG of the painted logo. Include only the lettering
and details you want to see in the finished image. The material uses the
alpha directly and adds light. There is no generated outline, extrusion
or drop shadow.

From the repository root after `npm ci`, run

```sh
node tools/bake-title-logo.mjs /path/to/transparent-logo.png
```

The tool trims empty rows and columns and writes `src/title/boneman.png`.
Keep the cropped width and height within 4096 pixels. To prevent dark
mipmap fringes it extends colour into transparent pixels. All visible
pixels and alpha values are preserved. A second path writes a proof.
Omit both paths to restore the original BONEMAN mark from the game's
painted Roo atlas. Rebuild to publish the new texture.

In `src/title/sequence.json`, position the four glints on bright details.
The origin is the centre of the trimmed image. X increases to the right
in image widths and Y increases upward in image heights. The top left
corner is `[-0.5, 0.5]`. Set an unused point to `[2, 2]`.
The heading reserves space for the final logo. Animation leaves the
button hit areas fixed. Check both a fresh profile and a saved game.

## Unreal handoff

Generate the version 2 reference package for a chosen viewport with

```sh
node tools/export-title-screen.mjs ../BoneMan-Title 1920 1080
```

The package contains the active RGBA texture, timings, camera and logo curves,
a Material Editor Custom expression, and the browser shaders for reference.
Replace the earlier distance texture and material together. Version 2 uses
ordinary alpha coverage and a different pin layout.

### Camera and playback

Import the four CSVs as **Curve Tables** with linear interpolation. The
column headings are seconds. Each row is a scalar curve. Play each entry
table once, then sample the corresponding loop table from time zero. Pause
both clocks while a submenu covers the shot.

| Clock | Entry | Loop | Start |
| --- | --- | --- | --- |
| Title | LogoEntry | LogoLoop | The first visible frame after loading |
| Scenery | CameraEntry | CameraLoop | Title time reaches camera.revealStart and the island is ready |

Place a Cine Camera or Camera Actor relative to the island centre. Positions
convert metres to Unreal centimetres as `(-Z, X, Y) × 100`. Yaw and Pitch are
Unreal degrees. Use zero roll. Set the evaluated rotation directly so the
unwrapped yaw completes a full turn. HorizontalFOV uses the exported aspect
ratio. Re-export for a different aspect. The browser's continuous camera path
and portrait framing are in `sequence.ts`.

Render the island with the game environment, including sky and water. A
streamed sublevel or data layer can provide the scenery without enabling
map gameplay. The full-screen material below fades that whole scene from
black. Hold WorldReveal at zero until the scenery clock starts. Use
`coast.glsl` as a visual reference for shallows and surf. Reconstruct world
position with Unreal's depth functions and convert centimetres to metres.

### Material Editor and UMG

Import `boneman.png` as UI2D (RGBA), sRGB on, alpha retained, mipmaps enabled
and addressing clamped. Use a full-screen unlit material with the rendered
scene colour in linear light. Paste `BoneManTitle.hlsl` into a Custom
expression with a Float3 output. It shares the browser's lighting and
compositing functions. Use these input names exactly.

| Input | Type | Connection |
| --- | --- | --- |
| `Mark` | Texture Object | Imported logo. Unreal generates MarkSampler |
| `Background` | Float3 | Rendered sky, island and water before the UI |
| `ScreenUV` | Float2 | Top-left viewport UV from (0, 0) to (1, 1) |
| `ViewSize` | Float2 | Viewport width and height in pixels |
| `LogoBox` | Float4 | Heading centre X, centre Y, width and height in viewport UV |
| `ActionBox` | Float4 | Visible list region in the same units, including the scroll clip |
| `Pose` | Float2 | Scale, Rise from the logo table |
| `Lighting` | Float4 | Face, Beam, Sweep, SweepStrength from the logo table |
| `WorldReveal` | Float | WorldReveal from the camera table |
| `TitleTime` | Float | Elapsed title seconds, paused in submenus |

At 16∶9 with four actions, start with LogoBox `(0.5, 0.26, 0.579, 0.26)`
and ActionBox `(0.5, 0.606, 0.4275, 0.38)`. Bind both to the actual UMG
rectangles in the final layout. The shader handles the UV conversion and
fits the PNG proportionally. Use the original image font. Drive the
actions and input hints together with MenuOpacity on their UMG parent.
Place them above the material and below the final CRT pass. Consume the
first menu input while MenuOpacity is below 0.25 to skip the intro.

Multiply SweepStrength by the player shimmer setting. For reduced motion
use `stillCamera` from the exported JSON, hold Pose at `(1, 1)` and Lighting
at `(1, 0, 0, 0)`, and set MenuOpacity to one. Stop the water, camera and
foliage clocks. Show the scene at full strength once the island is ready.

## Verification

Run `node tools/test-title-screen.mjs` for the artwork, sequence and exported
tables. Set `DXC` to the DirectX Shader Compiler executable to compile the
Custom expression in a test pixel shader. This check runs outside Unreal.
Verify the texture import, exposure and UMG layout in the target project
during the port.

Run `node tools/test-title-screen-browser.mjs http://127.0.0.1:5173/` against
the running game. Use a local Playwright installation or set
`PLAYWRIGHT_MODULE` to its entry point. `TITLE_OUTPUT` optionally names a
capture directory outside the checkout.
