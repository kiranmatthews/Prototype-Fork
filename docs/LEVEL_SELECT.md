# Level Select

Each row opens the same [current course and bonus](CAMPAIGN_ISLANDS.md) as
its map pad. The first page starts with Shore Thing and Treehouse Trail.
Previous versions are available in the [debug picker](debug-level-menu/README.md).

Level Select is available in the in-game pause menu and alongside the Island Map utilities. On the map, pressing the PS4/PS5 Touchpad opens it directly; pressing it again or pressing Circle closes it. Other standard controllers can use View/Share, and keyboard players can use Tab. Existing Options/P pause and map utilities keep their bindings.

The left column lists the current island's campaign levels. A screenshot of the highlighted level sits above the list. The right column shows crystal, clear gem and time medal ownership as empty recessed sockets or the actual rotating game models, followed by the three best trial times. Motu Beach Invitational and Deadwater Cup display their unique cups and competition format instead of ordinary collectibles/trials. Missing records are shown as missing, without inventing milk percentages or other unsaved statistics.

Up/down selects a row; left/right or the header arrows page through all six island rosters. Each island remembers its last selected row while browsing. Locked and planned rows can be inspected, but cannot launch. Planned slots show Coming Soon, an island placeholder image and their unlock requirement. Boss encounters and free-skate parks omit unsupported reward/trial displays. Selection opens on the current level or the map's selected hub. Browsing does not change campaign progress or map focus.

Cross/Enter or Play Level starts an available level. Mouse selects a row for inspection; double-click also plays. Touch taps launch available courses directly and inspect locked/planned rows, because the controller footer is hidden on touch. Back returns to the pause menu when opened from gameplay, or resumes the map when opened there. The normal loading transition and release guard prevent held confirm from launching repeatedly or charging a jump in the destination. The host checks unlock eligibility again before switching, preserves earned inventory, discards an unfinished bonus purse in favor of its suspended parent inventory, and restores committed collectible ownership. Starting a level updates the remembered map hub so returning to the map selects the correct destination.

The semantic DOM controls and cached `GameFlowSurface` Canvas mirror share layout and selection state. The menu uses the same pre-CRT insertion point as other game menus; no duplicate DOM artwork remains above CRT when composited. Island changes use a short horizontal entrance, disabled under reduced motion. The header and prompt-kit/comic control hints are unboxed, with no redundant Level Select title. The full-screen composition uses fixed regions at TV and compact aspect ratios. The entire menu never scrolls. See `docs/MENU_DESIGN.md` for the shared policy.

## Focused verification

`npm run check:level-select` covers pause/map access, fresh-save locks, all six island pages, remembered row selection, saved statistics, held confirm, PS4/PS5 Touchpad and View prompts, map-only input/release guards, host-side entry guards and confirmed course switching. Existing prompt, debug-shortcut, GameFlow interaction and Canvas surface checks cover surrounding behavior. The full suite remains opt-in.

`/level-select-review.html?playtest&level=jungle-ruins-greybox` provides local-only slot-0 fixtures, a simulated standard PlayStation controller, held-confirm controls and compositor diagnostics. It never writes a real campaign save slot and is excluded from the production build.

`tools/test-six-island-campaign.mjs` validates the exact roster, old save/editor identities, boss victories, placeholders and secret unlocks. `tools/test-six-island-browser.mjs <dev-url>` checks all six actual island meshes, 38 supported map hubs, every reciprocal route, real keyboard traversal, locked-entry guards and fixed menu regions at phone, landscape, 4:3 and full-render TV sizes. Set `PLAYWRIGHT_MODULE` for an existing local runtime and `ISLAND_REVIEW_DIR` for local screenshots. It uses isolated ephemeral progress.
