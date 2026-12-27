# BONEMAN menu design

Only explicit debug actions, such as skipping a checkpoint with **K / L**, may
show a centre-screen or full-screen announcement plate. **M / Show Debug Menus**
must also be on. Hiding debug controls immediately clears the plate in both the
DOM and pre-CRT HUD and discards any saved copy.

Keep the playfield clear during ordinary gameplay, even with debug controls
visible. An out-of-bounds return in a skate competition silently moves the
skater back to safe ground. Competition countdowns use the corner
clock HUD. Use the existing HUD or world feedback for other gameplay events.
Pause, Options and results are dedicated menu screens.

**Options → Language** is available from the title screen, island map and pause menu. Each choice uses its native name. The game remembers the selection across save slots. First launch uses the first supported browser language, with English as the fallback.

The language selector applies to production game UI and subtitles. Debug menus, editor and tuner panels, comparison tools, browser startup and recovery, and developer actions embedded in player menus always use English. Use authored English level names in debug selectors.

Paint each new Boneman glyph individually with ImageGen at the original master resolution of 1,254 × 1,254 or larger. For accented capitals, match the existing Roman parent. For Japanese and Simplified Chinese, use the appropriate Black-weight regional outline, give exposed terminals a slight point and let long exterior strokes bow. Keep dots, counters, hooks and radical placement legible at menu size. Art direction, the six painted states and console export are documented with the [individual glyph masters](../art/roo-locale-font/individual/README.md).

Menu and HUD messages live in `src/i18n/messages/`. Use a named placeholder for changing values and keep input tokens such as `{jump}` in the translation. A timed subtitle stores its English text, optional translations and a single pair of timecodes in the dialogue or sequence asset. All languages use the same voice track.

Loops are riding geometry. Players can finish a course with zero completed
loops. Completing one can count toward a trick and never changes the exit or
shows an announcement. Discard legacy `loopRequired` flags when loading saved
levels or importing files. The editor has no loop requirement control.

Modern mode's gameplay life readout is one Roo PNG line (`3 DEATHS`) centred
below the portrait/SPECIAL ring. It uses the shared menu action size and the
same 0.882 cap-height conversion as menu PNG lettering, in both direct DOM
and native pre-CRT rendering. Classic shows a large reserve count beside the
portrait. Keep **0** visible for the final playable attempt. Game Over follows
a death at 0. Competition's avatar-only and Bonus visibility rules are unchanged.

Player-facing menus are game screens, composed for a TV frame. They must not behave like scrolling web pages.

- Divide the viewport into fixed regions. Keep the island/title area and control hints visible. Pause and Level Select fill the screen inside TV-safe margins.
- Fit lists in their assigned region. Paginate read-only content so a controller can reach every line. Action lists may scroll within their bounded region when controller focus reveals the selected row. Never scroll the entire menu. Keep exit/confirm actions outside that region.
- Use the existing input prompt kit with the silver comic `Staging Secondary` treatment. Reflect the current controller family and real input bindings. Give controller selection a visible highlight without moving the hit target.
- Show ownership through objects: an empty recessed silhouette for missing collectibles, the actual rotating game model for earned collectibles. Use numerical counts and times where meaningful; do not substitute paragraphs explaining missing rewards.
- Level Select has an unboxed island heading and navigation pips, a real level preview above its list, rewards/records on the right, and unboxed controls below. Do not add a redundant “Level Select” heading.
- Touch Level Select uses 48px minimum rows in a bounded, swipeable list. In portrait the list spans both columns below the preview and rewards. The hidden controller footer yields its space to the list; island arrows and the safe-area close action retain separate 48px targets. Verify with `tools/test-level-select-mobile.mjs` in real touch contexts, including the pre-CRT scroll clip and actual entry/cancel actions.
- All game-owned artwork, prompts and collectible models belong beneath CRT. The semantic DOM retains accessibility and interaction. Bounded scroll clipping must match in the Canvas mirror.
- Check 16:9 at 1280×720 and 1920×1080, 4:3, and compact portrait/landscape. No controls or essential text may escape the screen. Respect reduced motion.

`src/game-menu-layout.css` owns the shared sizing policy; it is inserted after the legacy artwork styles. `src/menuPresentation.ts` reuses the game collectible factories and renderer. It does not create another WebGL context or load gameplay levels while browsing. Preview JPEGs in `public/level-previews` are captured from actual game geometry, except Treehouse Trail which uses its user-supplied concept artwork; the local authoring helper is `tools/capture-level-previews.ts`.

- Map Level Stats retains level selection and entry. Gameplay pause keeps the Level Select name and requires confirmation before abandoning the current run; cancel preserves it.
- Map progression uses Left for previous and Right for next, including the first/last hub's links to adjacent islands. Camera rotation never remaps these directions. Reserve Up/Down for an authored fork with an obvious vertical relationship. Keyboard, stick, hints and empty-space taps share these slots; direct hub selection still follows the connected route.
- Each unlocked island has exactly one visible skater. The active rider owns the current island during both idle and coast travel; other islands have one resident waiting at the entry or exit facing campaign progress. Both islands stay occupied during a pan, with an exact-position handoff and no duplicate on either coast. Coastal routes wind screen-right for forward progression. Resident skaters share the authored surfaces and textures with independent bone poses, remain beneath CRT, and release their own resources when leaving the map.
- Level Select and Level Stats hide locked levels and undiscovered islands. On a discovered island, inactive slots retain their original number and name in grey. They cannot receive focus or launch a level, even in debug or local `playtest`. They never reveal an island on their own. Map travel passes over the grey pads without stopping.
- Unlocked planned slots show Coming Soon. The menu and host independently enforce campaign gates, including the all-bosses gate to Secret Island. Completed playable courses stay available to older saves. Loading another save immediately updates availability. See [the campaign roster](CAMPAIGN_ISLANDS.md).
- Short level lists start at the top of their assigned region with normal row heights; do not stretch a single unlocked row to fill the list. Keep the 44px desktop / 48px touch minimum and bounded scrolling for longer lists.
- Pause and Options use actions/options on the left and the overall collectibles sheet on the right. No progress bar or separate map Progress submenu.
- Submenu hints are Select and clickable Back; paginated guides also show Left/Right Page. Never show Up/Down Choose. Touch has no menu hints and uses a corner close action instead. Back is never a menu-list row.
- Text appearance and shimmer are authoring controls in the M-dismissible Text Tuning panel, never gameplay options. Menu PNG text uses the HUD atlas painter at the render target's full resolution, including physical pixels on the direct path.
- Home, Island Map and gameplay Options share their audio, prompt-style and Trick Guide controls, plus the collectibles sheet. Home and map also allow changing play mode; active courses keep their existing rules. The Trick Guide uses `src/skateTrickGuide.ts` in both Options and competition, with Basics, Flips, Grabs, Grinds, Special and Keep It Fresh sections. Left/right pages, Select activates the visible arrows, and Back returns through the originating Options menu without resuming the run. Guide text and prompt artwork stay beneath CRT, with fixed header/footer and page content that fits without scrolling. `src/trickGuidePagination.ts` fits whole rows and paragraphs to the available region, repeats category/table headings, and preserves the current entry when viewport, fonts or prompt family change.
- SFX and Music use native snapping volume sliders from 0 (muted) to 10, with ten filled segments, a thumb and the existing PNG labels beneath CRT. Pointer/touch adjusts the track; keyboard or controller left/right changes one step and up/down changes rows. Apply and save each change immediately. Existing On/Off preferences migrate to 10/0 without changing the authored sound mix.

- PNG menu focus uses the existing orange neutral image unchanged for its normal phase. White flashes and inactive desaturation are display-time CSS/Canvas colour filters. The reference default is one white frame followed by three orange frames at 30 fps (7.5 Hz, 25% white). Keep only lettering as the focus cue; no selection arrows, row highlights or outlines. Rate, white duration/brightness/desaturation, and inactive saturation/brightness sliders belong in M → Text Tuning. Reduced motion and a zero flash rate hold the normal PNG.

- New Game, Load Game and Save/Load use four fixed save bays in a 2×2 grid at every aspect ratio. Directional navigation follows the rows/columns, skips empty load slots, and keeps the selected slot when cancelling a confirmation. Save/Load's separate **Save Slot N** action writes the active game; selecting a stored bay loads through the existing confirmation. Each occupied bay shows its last finished level's existing preview JPEG, name, completion percentage and saved date. Empty bays have an empty preview frame. Images and text share the pre-CRT pass.
- Saves retain V1 compatibility and add optional `lastFinishedLevel`, recording normal finishes (including repeats), valid completed time trials (including non-record attempts), and final competition results. Browsing hubs and unfinished attempts do not change it. Pre-change saves use completed map progression as a stable fallback until their next finish records exact history; a new adventure previews Treehouse Trail. Preview changes follow the durable snapshot, so unsaved/failed writes do not alter the displayed save bay.


## Large menu scale and shared Jungle Cup treatment

The September 2026 scale pass uses [Kara Zisa's N. Sane Trilogy pause screens](https://karazisa.com/Crash-Bandicoot/Pause-Menu) and a [Crash 4 Game Progress pause screenshot](https://pbs.twimg.com/media/Emad7dMW4AA20Tl?format=jpg&name=4096x4096) as visual proportion references. N. Sane's short action list and Crash 4's full-screen action/progress split guide the hierarchy; the existing BONEMAN type and focus artwork remain the game's own style.

At 1280×720, the shared CSS scale is approximately 56 px for titles, 42 px for actions, 36 px for option controls, 29 px for section headings, 22 px for body copy and 19 px for captions. It scales with viewport height on TVs and viewport width in portrait, with a separate short-landscape scale. Increase available row space before reducing type. Long guides add pages instead of shrinking the TV type or relying on vertical scrolling; headings, page controls and Back stay fixed.

`src/menuTheme.ts` owns the deep teal panel palette, brass edges and backdrop used by both Canvas painters. Its exported CSS variables keep native DOM fallback artwork in step with the pre-CRT pass. Unboxed Level Select, Progress and Trick Guide screens use an opaque dark backdrop. `src/game-menu-layout.css` owns the common type scale; `src/competition/menu.css` consumes it. Jungle Cup uses the same Roo headings, action lettering, orange/white PNG focus, secondary body text and input hints. Final standings place the podium alongside all six skaters on landscape screens. The competition guide returns through a footer Back action or a touch close button.

Home opens on black. The original one-line Bone Man logo catches sweeping blue
light and its black backing breaks away over the live Motu Motu flight.
As the logo settles into its heading, the launch actions and input hints
appear automatically below it. A tap or menu input can skip the opening.
Preserve the painted silhouette without an outer stroke. Draw the actions
directly over the unshaded scenery without text shadows or a dark plate.
Fade the list and footer together below CRT. The
[title screen guide](TITLE_SCREEN.md) covers the replacement logo and Unreal export.
Home subpages and loading retain their existing vortex.

Home actions form one vertical column at every aspect ratio, including short
touch landscape. Overflow stays inside the bounded action list. Home has no
Save Offline action or offline-save status copy. Update Game appears only when
an actual new release is available.

For local visual review, open `menu-review.html?playtest` at MAX/native. The catalogue exposes 27 screens, including home/map Options, the language picker, every confirmation, both result types, the competition introduction, guide, judges, standings, win and loss. Save previews and competition results are memory-only fixtures. The review entry is excluded from the production build. Audit layout checks viewport bounds, clipped controls, touch targets, save slot contents, page width, table cells, Cup introduction visibility and the full standings table. It does not replace visual inspection of text or actual gameplay navigation.

The Jungle Cup running clock uses the teal/blue Roo PNG atlas (`bonus` palette), through the shared DOM decorator and pre-CRT competition painter. Its live time remains semantic text; the run label keeps the existing secondary type.


Cup gameplay clocks sit at the upper left as unboxed text. Landscape screens at
least 1000×600 use a viewport-scaled time (54px at 720p, 81px at 1080p, capped at
120px), with proportionate run and final-combo labels, including large touch
displays. Smaller layouts retain 28px time, or 24px on touch/narrow screens.
Touch placement clears the 48px Pause button and safe-area inset in both orientations.
The DOM and pre-CRT painter have no clock panel, border or rectangular shadow;
text shadows retain contrast. Final-combo and urgent states keep the same responsive
footprint. `tools/test-competition-clock-mobile.mjs` reviews both Cups in phone
portrait/landscape, lite/full rendering and desktop, including actual Pause taps.

## Compact menus and presentation readiness

Touch sizing also applies when a connected keyboard/controller owns the prompt
family. All menu actions, island arrows, guide arrows and close actions retain
48px targets. Headers, corner close actions and final result/Cup actions stay
fixed; only assigned content regions scroll. Pause, Options and short-screen
Home actions use bounded lists, and keyboard/controller focus reveals its action
without scrolling the whole menu. Portrait Options stack labels and choices.
Compact guides use fixed table columns; Canvas text bounds include cell padding.
Recipe cells retain table layout and readable text, and mirrored prompt glyphs
and words follow the same page clipping as the DOM; all guide entries fit inside that clip.
Short Cup standings retain all six skaters in intrinsically sized content with
bounded scrolling when necessary. Save bays remain a 2×2 grid.

`src/roo-type/menuAssets.ts` requests both font faces and decoded PNG atlases before
menu ink is published. A missing shimmer image reuses the neutral PNG; a missing
neutral resolution tries the other shipped sizes, and reconnecting retries a
degraded atlas. The existing PNG geometry, painter and focus phases are retained.

Startup keeps the original loading vortex and input lock until the actual
title or direct-playtest frame is ready. The large gold `LOADING` title reuses
the Roo PNG atlas, with a gentle staggered squash, hop and settle. Its seven
quads share one texture/material and the vortex scene; only 28 vertices change
per frame. It stays beneath CRT and only appears during loading, including the
main-renderer fallback. Reduced motion holds the neutral pose. Its decoded image
and GPU resources are released with the loading presentation. Loading uses a
temporary OffscreenCanvas worker when supported. It runs
the same authored Gouraud field and configured CRT/output passes at the selected
physical resolution, independently of main-thread construction and asset parsing.
The main renderer stops drawing hidden loading frames and prepares the destination
behind this surface. The worker remains animated through final post/HUD requests
and GPU completion, then fades away. Its canvas, worker, context and GPU resources
are released after each load; hidden pages pause it, and reduced motion paints
only on initialization/resize. Title, menus and gameplay retain their shared
renderer. Unsupported/failed worker startup uses the existing main-renderer
vortex and captured final loading frame; a later worker failure retains opaque
coverage until readiness. Shared
prompt/map/touch ink is suppressed during loading, including cached Canvas ink.

Cold worker downloads and GPU initialization have separate bounded deadlines.
The worker paints its field before the optional title image finishes downloading;
late lettering triggers a paint even with reduced motion. Title fetches have high
priority and a bounded cancellation window. Temporary startup timeouts retry on
the next load instead of permanently disabling independent animation. Missing
graphics support and runtime context failures retain the compatibility fallback.

`tools/test-loading-motion-browser.mjs` blocks the game thread for 1.5 seconds
and verifies independent animation, live final preparation, absence of duplicate
main-renderer work, resize, native/CRT rendering, reduced motion, fallback and
resource release. `tools/test-loading-vortex-lifecycle.mjs` checks cancellation,
late messages, failure coverage, timeout and repeated cleanup. These are focused
checks, outside the Pages publishing path.

`tools/test-menus-responsive-browser.mjs` covers all 27 catalogue screens, all adaptive
guide pages, real touch actions, bounded swipes/focus, PNG labels and table cells.
It supports `MENU_BROWSER=webkit`, `MENU_PROFILE=320x568,568x320,390x844`,
`MENU_TOUCH=false` and `MENU_CUP=waterpark-cup` for additional compact/Cup checks.
Use `MENU_LANGUAGES=all` or a list such as `MENU_LANGUAGES=fr,ko,pt-BR` to repeat
the selected screens’ layout audits in those languages.
`tools/test-level-stats-touch.mjs` exercises actual map entry and course launch with
touch, keyboard and PlayStation prompts. `tools/test-menu-loading-browser.mjs`
delays fonts, assets, warmup and final preparation and checks retained loading
pixels, prompt suppression, startup readiness and failed shimmer images
in lite/full rendering. `tools/test-roo-atlas-readiness.mjs` covers decode,
alternate resolutions and reconnect recovery. `PLAYWRIGHT_MODULE` may point to a
local Playwright runtime; keep separate output directories for each engine.

Phone screenshots are stronger evidence than viewport-bounds assertions. Level
Select uses three direct grid children (bounded preview frame, rewards, list),
with an absolutely fitted image; never size a replaced preview image directly
against percentage grid tracks or flatten its parent with `display:contents`.
The Canvas preview uses the frame bounds, clips, and paints before rows.
`src/presentationCssViewport.ts` supplies the actual displayed canvas bounds to
menu, prompt, reward and Cup painters. iOS home-screen canvas height can exceed
`innerHeight`; stretching semantic menu coordinates to that height misaligns
visible labels and touch targets. Try Island 2, rotate the same open menu, swipe
to the last row and tap its visible lettering. Inspect settled previews and
actual pixels; synthetic taps on invisible DOM targets do not prove usability.

## Desktop/TV and hybrid touch layout

Level Select keeps its section-sized lettering in rows at least 44px / 6vh high.
The level list alone scrolls when an island has more entries than fit beneath the
preview. Controller/keyboard selection reveals the chosen row; mouse wheel and
click/double-click retain selection and confirmation behavior. The island pips
are centered beneath the heading. The general action font must not override the
level row font or squeeze rows to fit an entire island.

Landscape viewports at least 1000×600 use the TV action scale even with touch
hardware or controller prompts. Pause, Options, confirmations, save actions,
results and Cup actions retain that scale. Touch close actions remain fixed
48px squares, and safe areas and bounded swipe regions remain active. Compact
phone and portrait layouts keep their existing sizing and two-column save bays.

Pause includes **Show Debug Menus / Hide Debug Menus**. It shares the M shortcut's
persisted `solProtoDebugChrome` state, debug shortcut gating and modal-focus rules.
It keeps the run paused, updates the current action in place, and can be operated
with touch, mouse, keyboard or controller. M also updates its label while Pause
is open; dismissing a focused debug panel returns focus to the menu.

The catalogue audit checks PNG ink inside each hit target, as viewport bounds
alone cannot detect overlapping lettering. `MENU_TOUCH=true` allows large-touch
runs, and `MENU_PROMPTS=ps5` exercises hybrid touch/controller layouts.
`tools/test-menu-desktop-inputs.mjs` exercises actual browser D-pad/stick edges,
held Confirm, keyboard/mouse, the last scrollable level, confirmation cancellation,
2×2 save navigation and debug persistence in lite/full rendering.

## Shared debug tabs

The top of MENU includes **Unlock all levels: On / Off**. This device preference
opens every built course and island in Level Select and map travel, including
secret destinations. It survives reloads without granting collectibles or
changing save-slot progress. Turning it off restores earned access; planned
slots remain Coming Soon. Press M or use Pause → Show Debug Menus to reach it.

MENU stays at the left edge. TUNER, TEXT, CRT, RENDER, BOARD, SPIN and LOOK share
one matching tab group at the right edge. Selecting a tab opens its drawer and
closes the previous right-hand panel; selecting it again collapses the drawer.
The former floating launchers are hidden in the main game. Full authoring studios
remain reachable through TUNER's presentation tools, and retain their own layouts.

The selected tab and open state persist per edge. Native close buttons, F10 for
CRT, tool bookmarks and M for debug visibility use the same drawer state. Escape
closes a focused drawer and returns focus to its tab; Up/Down/Home/End move
between tabs. Pointer closes release focus back to the game; hidden controls are
inert. M retains the selected panel and returns
focus to the selected game-menu action when dismissing debug controls over Pause.

Panel bodies scroll within the available screen height. Touch has 48px tab
targets; short screens use horizontal tab lettering in a scrollable edge rail.
`tools/test-debug-tabs-browser.mjs` checks switching, native close actions,
keyboard shortcuts, live settings, reload persistence, pause focus and viewport
bounds in desktop lite/full and touch portrait/landscape rendering. It accepts
`PLAYWRIGHT_MODULE`, `DEBUG_TABS_OUTPUT` and optional `DEBUG_TABS_CASES` overrides.

## Painted stone and brass finish

The October 2026 pass uses five [ImageGen menu studies](../art/menu-polish/README.md)
to refine Pause and the four map submenus. Existing compositions and Roo PNG
lettering remain authoritative. The runtime adds painted midnight-blue panels,
small brass corner caps, cyan bevels, engraved dividers, recessed sockets and
soft reward wells. Pause uses the common title size. Level Stats keeps its
unboxed heading, preview/list and rewards/records split; Save / Load retains
its four fixed bays. Home keeps its unboxed actions over the island.

`menuTheme.ts` loads two shared WebP material assets through presentation
readiness. Its nine-slice panel painter keeps corner details square across
aspect ratios; the semantic DOM uses matching border images. Both pre-CRT
painters reuse the existing Canvas/WebGL resources. Failed artwork falls back
to the dark panel palette. Decorative rules and wells follow bounded clipping
and remain independent of focus. Actual earned collectible models and their
animation are unchanged. The PNG atlases, glyph measurements and focus profile
are also unchanged; reference-frame verification remains the font acceptance
check. See the study folder for the prompts, production captures and validation.

`tools/test-trick-guide-controller.mjs` visits the actual Options and Cup guide through browser gamepad input. It checks every trick and rule without scrolling at TV, 4:3 and compact sizes, held-input edges, forward/backward wrapping, rotation, keyboard, touch/pointer and return to the originating menu in lite/full rendering. It also runs against production previews and Pages.

## Before graphics startup

`index.html` contains a small, asset-free status and a native reload link so the
page stays understandable before any game code arrives. `bootstrap.ts` gives that
status a paint before importing the heavy game graph. This is plain startup
status, not game artwork or substitute title lettering. The first successfully
rendered vortex frame hides it; normal readiness removes it. All game loading
art, menus, prompts and lettering keep their existing pre-CRT presentation and
font gates. Reduced motion disables the status spinner.

A failed module/stylesheet, unavailable renderer, rejected startup preparation,
or ordinary fatal startup frame exposes a focused reload action. The failure
stays visible and stops the startup frame loop. Reload uses a fresh navigation,
preserves the URL and saved data, and also works as a native link when the
bootstrap cannot load. The startup surface is exempt from menu modal inerting;
on failure it owns focus and prevents partially initialized game controls from
handling its keys. After readiness, normal graphics recovery remains the owner.
Optional artwork failures retain their existing fallbacks.

Build and serve the production preview, then run
`node tools/test-startup-browser.mjs http://127.0.0.1:5348/` with an installed
Playwright runtime (`PLAYWRIGHT_MODULE` may point to it). The browser regression
covers delayed/missing initial scripts, missing game code/CSS, no JavaScript,
strict desktop CSP, keyboard/native reload preservation, renderer/preparation/
frame faults, phone reduced motion, 4:3 and lite/full handoffs, and optional-art
fallback. `STARTUP_CASES` selects comma-separated case names; `STARTUP_OUTPUT`
chooses the local evidence directory. No browser download is required.
