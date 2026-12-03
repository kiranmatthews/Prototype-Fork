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
| Right stick | Shopify camera orbit/look |
| Cross / Space | Hold to charge, release to jump |
| Circle / Q | BoneMan grab / brake |
| Square / F | BoneMan flip / spin |
| Triangle / E | BoneMan grind; approach a coping square-on for a lip stall |
| R2 / T | BoneMan transfer / revert; exit a lip onto its deck |
| Share / R | BoneMan respawn (Share also resets the original skater) |
| Options / P / Escape | Pause; Options or Cross resumes from the menu |
| Touchpad / B | Switch skater |

The original skater retains Shopify's automatic tricks/grinds and interactions.
BoneMan uses his normal balance rules, with a visible horizontal or vertical
balance meter. Touch keeps Shopify's movement/jump gestures and adds BoneMan's
grind, spin, grab and transfer buttons.

The linked URL selects WebGL, the renderer used for browser verification. The
plain `/Prototype-Fork/skate/` URL retains the captured client's automatic
renderer selection. Hardware WebGPU/HDR and a complete quest playthrough have
not been verified. Saves remain in this browser under the game's `skate.*` keys,
separate from BONEMAN's `solProto*` keys. Localhost progress does not automatically
transfer to GitHub Pages; `skate/save-data.html` provides save export/import.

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

## BoneMan integration

The adapter loads after Shopify startup; BoneMan's larger runtime and motion
banks load when selected. The two Three.js versions keep separate render objects
and GPU caches. A render proxy shares the complete authored vertex arrays and
copies animated rig/bone transforms into Shopify's Three classes. It uses
Shopify's outfit/toon material, sun lighting, outline output and clothing-wind
vertex node. Camera framing accommodates BoneMan's taller authored model.
Portrait views use additional follow distance. The adapter commits and
interpolates the same render poses as the main game before copying the rig.
The original touch stick and crouch gesture remain held across controller polls;
releases belong to the combined touch/keyboard/pad input, with neutral guards
after menus, focus changes and disconnects.

Collision comes from Shopify's live Rapier shapes. Rails and copings come from
its authored paths, with the simulation's Z-axis conversion applied once. The
adapter recognizes both the newer `__SURFACE` tags and the older named bowl
assets. Curved copings opt into the shared player's lip contact extension;
existing halfpipes keep their original behavior. No movement tuning or map
geometry is simplified. Only the selected controller advances the rider.
Switching skaters preserves Shopify's current checkpoint, including when the
switch happens in midair; Share/R can return BoneMan to that supported spawn.

The network guard additionally permits the project's same-origin static model,
texture, motion and sound directories. Multiplayer, telemetry and commerce endpoints
remain disabled. The build shares BONEMAN's existing chunks and includes a small
portrait alias required by the shared crate-art module's preload.

Focused checks: `node tools/test-shopify-controls.mjs`,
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
selects one case (`controller`, `atlantis`, `mobile`, or `root`); captures default
to the system temporary directory. Shader startup on software WebGL can be slow.
