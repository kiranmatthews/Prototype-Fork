# Bone Man title screen

The title uses the opening campaign island, Motu Motu. The world map owns the
original models, terrain, sand shelf, materials and plant animation. The title
has its own camera, transforms, sun and shadows. Map routes, markers, locked
islands and riders stay out of frame. No game time or campaign input advances.

On a fresh visit the panorama, water and controls are usable while the island
streams in. Its approach starts once the visible models are ready. The logo
reveal runs independently. Returning from a submenu resumes both clocks.
Reduced motion holds a lit mark, a still camera and still water. Continue
appears only with a durable save, and Update Game only with a newer release.

## Replace the mark

From the repository root after `npm ci`, run

```sh
node tools/bake-title-logo.mjs /path/to/transparent-logo.png
```

Supply the painted front face on transparency. Leave the outer black shell,
extrusion, rays and glints to the material. The baker crops the ink, adds a
quarter-height margin on every side and writes `src/title/boneman-distance.png`.
Keep the padded dimensions within 4096 × 4096. Running the command without a
source restores the current BONEMAN lockup from the game's painted atlas.
An optional second path writes a proof without replacing the active texture.
Rebuild to publish the new texture and its content hash.

In `src/title/sequence.json`, the shell, depth and bevel are fractions of the
cropped lettering height before padding. Glints are
three points relative to the centre of the cropped art. X increases to the
right in ink widths, Y up in ink heights. Set an unused point to `[2, 2]`.
The visible heading reserves layout space. Its animation never moves any
button. Check the result on a fresh profile and again with Continue visible.

## Unreal handoff

Generate the reference package for a chosen aspect ratio with

```sh
node tools/export-title-screen.mjs ../BoneMan-Title 1920 1080
```

The four CSVs are **Curve Tables**. Import with linear interpolation. The
column headings are seconds. Each row is a scalar curve. Sample at game time
between keys. Use the two independent clocks below. Pause them while a
submenu covers the shot.

| Clock | Play once | Then repeat | Start |
| --- | --- | --- | --- |
| Scenery | CameraEntry | CameraLoop | Island ready |
| Mark | LogoEntry | LogoLoop | Title visible |

Use a Cine Camera or Camera Actor relative to the island centre. The export
converts the game's metres to Unreal centimetres as `(-Z, X, Y) × 100`.
Yaw and Pitch are Unreal degrees. Keep roll at zero. HorizontalFOV is the
horizontal field of view for the exported aspect. Yaw travels one full turn
without wrapping inside the loop. Set the evaluated rotation directly.
IslandOpacity fades the shot from open water. A streamed sublevel or data
layer can select the same scenery without enabling map gameplay.

### Material Editor

The PNG contains the painted RGB and a **linear signed distance** in alpha.
Import as UI2D (RGBA), sRGB on for the colour channels, alpha retained, mipmaps
enabled and addressing clamped. Use a full-screen unlit material behind the
menu. Pass the scene colour in linear light. Keep the buttons and focus
artwork on their own UMG layer over the material.

Paste `BoneManTitle.hlsl` into a Custom expression with a Float3 output.
The exporter takes the shell, lighting, shafts and compositing functions
from the same shader as the game. Set these input names exactly.

| Input | Type | Connection |
| --- | --- | --- |
| `Mark` | Texture Object | Imported logo. Unreal generates MarkSampler for this input. |
| `Background` | Float3 | Rendered island and water before the UI |
| `ScreenUV` | Float2 | Top-left viewport UV, from (0, 0) to (1, 1) |
| `ViewSize` | Float2 | Viewport width and height in pixels |
| `LogoBox` | Float4 | Heading region as centre X, centre Y, width, height in viewport UV |
| `ActionBox` | Float4 | Visible list region in the same units, including any scroll clip |
| `Pose` | Float4 | Scale, Yaw, Tilt, Lift from the active logo table |
| `Lighting` | Float4 | Face, Beam, Sweep, SweepOn from that table |
| `TitleTime` | Float | Seconds since the title became visible, paused in submenus |

For a 16∶9 starting point try LogoBox `(0.5, 0.25, 0.6525, 0.28)` and
ActionBox `(0.5, 0.62, 0.4275, 0.38)`. Bind both to the actual UMG regions
for the final layout. For reduced motion hold the camera at the start of
CameraLoop, use Pose `(1, 0, -8, 0)` and Lighting `(1, 0, 0, 0)`, and stop
the water and foliage clocks. Multiply SweepOn by the user shimmer strength
for adjustable glints.

### Porting details

The GLSL files supply the browser reference, including its water and sky.
The HLSL node accepts your rendered background. It only owns the treatment
above that background.

1. Use lower-left screen UVs for the reference math. Flip V when sampling the
   PNG through Unreal's top-left texture coordinates. The mark extent in ink
   heights is `1.5 × (texture width / texture height, 1)`.
2. Apply Scale and Lift to the reserved logo rectangle. Lift is in ink heights.
   Logo Yaw and Tilt are local Y-up angles in degrees. Inverse-rotate the eye
   and ray as in `mark.glsl`. The foreground plane is nine ink heights away.
3. Decode `d = (alpha - 0.5) × 0.5` with positive distances inside. Use the
   maximum along the extrusion ray for the shell. Use the front sample for
   paint, bevel normals and the warm highlight. Keep the outline dark during
   the reveal. Face exposes the paint, Beam scales the shafts behind it, Sweep
   drives the glint and SweepOn gates its strength. Blend in linear light.
4. Use the real scene depth for shallows and surf. `coast.glsl` reconstructs
   metres above sea level from the browser depth buffer. In Unreal, obtain
   world position using the engine's depth functions and convert centimetres
   back to metres. Put the UMG actions under the mark, then apply any CRT pass.

Re-export for a different aspect. `sequence.ts` contains the continuous
portrait framing, periodic Hermite interpolation and reduced-motion pose.
The export includes the active art, timings and material references. The
campaign map itself remains in the game asset library. No Unreal project
or compiled shader is required to run the browser prototype.

## Verification

Run `node tools/test-title-screen.mjs` to exercise the logo baker, camera
loop and exported tables. Set `DXC` to the DirectX Shader Compiler executable
to compile the Custom node in a pixel shader with the inputs above. This
check runs outside the editor. Verify the texture import, exposure and
UMG layout in the target Unreal project during the port.

Run `node tools/test-title-screen-browser.mjs http://127.0.0.1:5173/` against
the running game. Use a local Playwright installation or set
`PLAYWRIGHT_MODULE` to its entry point. `TITLE_OUTPUT` optionally names a
capture directory outside the checkout.
