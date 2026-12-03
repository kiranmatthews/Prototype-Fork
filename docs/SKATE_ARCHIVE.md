# Shopify BFCM Skate test page

Play: <https://kiranmatthews.github.io/Prototype-Fork/skate/?webgl=true>

Start directly in Atlantis:
<https://kiranmatthews.github.io/Prototype-Fork/skate/?webgl=true&level=atlantis>
This optional test link loads Atlantis and uses its original spawn. It does not
complete quests or modify saved unlocks. The regular link still starts at the
beach with normal progression, and Atlantis's return portal remains available.

The preserved client lives in `public/skate/`. Vite copies this directory into
`dist/skate/`, and the existing Pages workflow publishes it alongside BONEMAN.
The BONEMAN entry page, gameplay code and deployment workflow are unchanged.

## Playing

Finish the character selector if it appears. Use WASD or the arrow keys to move
and Space to jump; the game also includes touch controls. Escape opens the menu.
The menu stays inside `/Prototype-Fork/skate/` and uses `?menu=1`, so returning to
play never navigates to BONEMAN.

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
