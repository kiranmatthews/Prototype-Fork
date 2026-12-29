# Six-island campaign

Five main islands and one secret island share **37 map slots**. Of these, **32 are playable, three are inactive and two are planned**. The roster in `src/campaign.ts` preserves the original slot numbers, saved progress keys and map coordinates.

The playable courses offer 32 clears, 26 clear gems, 22 crystals, 26 time-trial medals, two cups and one coloured gem. These totals exclude all inactive and planned slots.

## Island roster

Inactive slots keep their grey pads, landmarks and place on each island’s route. Travel follows the same path and passes over an inactive pad without stopping. The planned slots still use Coming Soon.

| Island | Menu name | Course / authoring ID or status |
| --- | --- | --- |
| Motu Motu | Treehouse Trail | Treehouse Trail · `treehouse-trail` |
| | Banana Bay | Beachside Run · `beachfront` |
| | Ripcord River | Rumblewater Run · `rumblewater-run` |
| | Jungle Ruins | Jungle Ruins · `jungle` |
| | Beach Street | Coastal Street Run · `coastal-street-run` |
| | Motu Beach Invitational — boss competition | Jungle Cup · `jungle-cup` |
| The Uga Isles | Sunset Safari | Custard Creek · `custard-creek` |
| | Tribal Run | `tribal-run` |
| | Waterfall Climb | `waterfall-climb` |
| | Uga Ambush | Former Carlisle Coast · `test` |
| | The Merchant Wreck | The Drowned Crown · `drowned-crown` |
| | Monkey Luke — boss | `caldera-vert` · A giant ape rocks, tilts and tosses a temple halfpipe above a tropical lagoon. Survive three rounds and waves of imps, then send his rocks back at him. The slot keeps its saved progress key `crab-chief`. |
| Spooky Shores | Deadwater Park | Deadwater Park · `waterpark` |
| | Haunted Hassle | Haunted Hassle · `codex-lab` |
| | Rusty Rails — boss | Rusty Rails · `rusty-rails` (a chase down a ruined sea viaduct, seen from behind the rider, after the gorgon Madame Petra Fye and her vanity wagon; only grinding hurts her, over three rounds with snake broods between them and a finale fought through her mirror; the slot keeps its saved progress key `ghost-train`) |
| | Tunnelbore Tracks | Hollowwake Descent · `hollowwake-descent` |
| | Slipstream | The Slipstream · `slipstream-descent` (a forest dirt road with a tunnel under the ribbon loop, a high grind over the river for the crystal, a clear gem and a time trial) |
| | Deadwater Cup — boss competition | Deadwater Cup · `waterpark-cup` |
| Maynard Quay | Carlisle Coast | `carlisle-coast` |
| | Country Club Circuit | Inactive |
| | Hogsworth Harbour | Rooftop Relay · `rooftop-relay` |
| | The Last Straw — boss | The Last Straw · `the-last-straw` (a kite fight over the wheat at Mayfield: the scarecrow Hank Haywire has hung himself from a kite by his own baling wire, and Bone Man meets him in the air, over three rounds and a finale in which Hank is the kite; the slot keeps its saved progress key `maynard-course-4`) |
| | Cinder Sanctum | Cinder Sanctum · `cinder-sanctum` (the switchback temple, formerly a Temple of Embers rebuild) |
| | Powderkeg Peak | Powderkeg Peak · `powderkeg-peak` (in the slot once reserved for a Maynard Quay boss: an ordinary course, so clearing it opens Quagmire Caverns) |
| Quagmire Caverns | Dusty Road | Dusty Road · `bryce-canyon` |
| | Nightmare Grove | Nightmare Grove · `jungle-minefield` |
| | Guptus Eruptus | Nightworks: After Hours · `nightworks-after-hours` |
| | Torchlight Trouble | The Nightworks · `dark` |
| | Spaghetti Rails | Inactive |
| | The Utu Boys — boss | The Utu Boys · `utu-boys` (three biker koalas tow a broken slab of skatepark down a desert road and play a chain along it: a side-on fight of jumps, crouches, crawls and spins over three rounds and a finale; the slot keeps its saved progress key `quagmire-boss`) |

Factory Fuss (`warehouse`), which opened Quagmire Caverns, was deleted with its slot on 17 December 2026 (see below).

Dusty Road now opens Quagmire Caverns: clearing Powderkeg Peak opens it, and it opens Nightmare Grove. Its Cactus Cache bonus has a high crate shelf, a switch-revealed bridge and a finite-bounce stack; the entrance is beside the desert-basin trail. The stable `bryce-canyon` ID preserves existing saves and links. Its map stop is appended to serialized point arrays, preserving every older hub index and position. The diorama reuses the canyon’s full-detail procedural hoodoos and Tripo cactus meshes.

## Map geography and scenery

The five main islands form a winding archipelago. Secret Island floats at Y=125 above its centre. The camera orbits offshore and faces island centre; keyboard, controller and touch directions follow the resulting screen view.

All **32 playable courses** have authored scenery at their entrances. The Utu Boys' roadside camp of tall hoodoos and The Last Straw's harvest field (a bare tree standing in the wheat with its arms out, the mill house, stacked bales) are placed from the existing kits. All seven secret entrances retain sanctuary scenery; unbuilt main-game slots retain reserved entrances. Each hub sits within its scene, with different footprints, foreground planting and inland landmarks. The original hand-built miniature props have been removed. Assignments, stable save IDs and unlock rules remain intact.

`src/mapLandmarkLayouts.json` owns placements. `src/mapDioramas.ts` loads the full-detail geometry with no distance-based mesh replacement. The runtime manifest records 83 assets, including seven new Meshy landmarks. Original LOD0 triangles, UVs and full-resolution colour, normal and material atlases are preserved. Only redundant lower-detail versions and unused animation channels are omitted from static map copies. The source GLBs remain unchanged. Normalized source kits use their authored proportions at placement.

New landmarks cost **105 credits of the authorized 500**. Exact prompts and the job ledger are in `tools/map-landmarks/`. The sky sanctuary combines the new temple and spirit totems with existing cliffs and palms, plus 24 independently drifting photorealistic cloud billboards. Untouched previous map captures migrate to the sky location; custom coordinates remain intact. See [MAP_SCENERY.md](MAP_SCENERY.md).

## Secret Island

The first four rows are playable. The fifth is inactive and has no unlock condition. The final two are planned. Reaching Secret Island requires **every main boss victory and at least one satisfied secret-course condition**. Each competition requires an overall win. The Quagmire boss was a planned slot until 22 December 2026, which kept every normal save out of the island; beating The Utu Boys now counts as that victory. The Last Straw has been one of the victories asked for since 29 December 2026, so a save that had already opened the island must beat Hank Haywire to go back to it.

| Row | Save key | Menu name | Requirement |
| --- | --- | --- | --- |
| 1 | `secret-1` | Sky Bridge | At least 5 time-trial medals |
| 2 | `secret-3` | The Ancient Gates | At least 10 time-trial medals |
| 3 | `secret-4` | Rolling Bones | At least 15 all-boxes clear gems |
| 4 | `secret-5` | The Skystream | At least 20 time-trial medals |
| 5 | `secret-6` | Coconut Cart Rally | Inactive |
| 6 | `secret-7` | All Clear Gems | Every main clear gem and the clear gems from the four playable secret courses |
| 7 | `secret-8` | All Gems & Medals | Every main and earlier secret clear gem and medal, plus every authored coloured gem |

Temple of Embers (`secret-2`, at least 5 clear gems) was deleted with its slot on 17 December 2026. It was the only five-gem opening, so the island is now harder to reach on gems alone: five time-trial medals (Sky Bridge) or fifteen clear gems (Rolling Bones) open it. A secret course that a save has already cleared still keeps the island open; a Temple of Embers clear no longer does, because the course is gone.

Secret Island courses award **gems and medals only**. Crystals are suppressed even in older saved/editor level data, and old secret-course crystal ownership is removed from active progress and completion totals. Bonus rooms remain available. A normal clear unlocks time trials without requiring a crystal. The map card and Level Select show only the gem and medal sockets. Main-course crystal rules remain in effect.

Each course contributes one medal regardless of tier; a bronze-to-gold upgrade does not count twice. Legacy relic ownership counts as gold. Crystal and retired combo-gem awards do not count as clear or coloured gems. Dusty Road’s yellow gem is the first authored coloured challenge. Its existing discovery ledger banks the pickup immediately, including standalone runs, and supplies ownership to the map board, level stats, completion totals and final campaign requirement. Explicit coloured-gem ownership in a campaign save is also accepted. Pause and Options show five separate coloured-gem sockets; the four future colours do not add completion requirements until their challenges are authored. Gameplay inventory only carries a gem found during the current visit; exiting or restarting clears that display without losing ownership.

The last two conditions count rewards from playable main courses and earlier playable secret courses. Locked destinations never require their own rewards.

## Menu and save behaviour

- On localhost, `?playtest&level=warproom` reveals all six islands in an ephemeral session with no saved progress. Add `lockedProgression` to check normal discovery rules. Published hosts never receive this override.
- Level Stats and Level Select hide locked levels and undiscovered islands. Once an island is discovered, its inactive rows show the original number and name in grey. These rows cannot receive focus or launch a course, even in debug or local inspection. An inactive row alone never reveals an island.
- Planned slots remain inspectable when unlocked. The menu, host transition and map entry independently block unavailable gameplay. An unbuilt boss still gates progression.
- Ghost Train and Mayfield Mall were deleted on 17 December 2026. Both slots keep their pad, legacy map point and save key, and each now holds a boss. Saves keep the gems, medals and times banked there, but those rewards no longer count toward totals or secret-course thresholds. A secret course that a save has already cleared stays open and playable even if its gem or medal count is no longer met; the two all-rewards finales keep their full rule.
- Rusty Rails took the Ghost Train slot on 22 December 2026. Clearing Haunted Hassle opens the boss, and beating her opens Tunnelbore Tracks; a save that has already cleared Tunnelbore Tracks keeps everything it had opened. A boss win records which boss it was (`beaten`), so a clear of the deleted Ghost Train course banked under the same key does not count as beating her. The gem, medal and times banked with it stay in the save. Her level id is new, so a saved copy of Ghost Train never opens in her place.
- The Last Straw took the Mayfield Mall slot on 29 December 2026, under the same rule (`BOSSES_IN_COURSE_SLOTS` in `src/campaign.ts`): an old clear of the mall is not a win over Hank Haywire, and the crystal banked with it goes. Clearing Hogsworth Harbour opens the boss, and beating him opens Cinder Sanctum. A save that had cleared Hogsworth Harbour but not Cinder Sanctum finds Cinder Sanctum locked until he is beaten; one that had cleared Cinder Sanctum keeps it and everything after it. Secret Island asks for every boss, so a save that had opened it finds it shut, with all its records kept, until Hank is beaten too. The clears to be had go from 31 to 32, and a finished save reads 99% until then.
- Factory Fuss (`warehouse`) and Temple of Embers (`secret-2`, level `jungle-terraces`, with its Ember Reliquary bonus room `bonus-jungle-terraces`) were deleted with their slots on 17 December 2026. Neither has a pad, landmark, map route, Level Select row or debug-menu entry. Clearing Powderkeg Peak opens Dusty Road, and the Secret Island trail runs from Sky Bridge straight to The Ancient Gates. `CAMPAIGN_ISLAND_SLOTS` in `src/campaign.ts` freezes each island's slot list, so every other pad, route bend and island landform keeps its position. Both map point identities stay reserved in `CAMPAIGN_MAP_HUBS` (indices 37 and 42) as inactive stubs, so editor map captures keep their indices. Saves keep the records banked under `warehouse`, `secret-2` and `jungle-terraces` separately and unmerged, but those records count toward nothing. A saved map focus or last finish on `warehouse` moves to Dusty Road; one on `secret-2` or `jungle-terraces` moves to The Ancient Gates. Saved or editor copies under the deleted IDs, and the older `jungle-skyline` alias, cannot restore them.
- The three inactive slots grant no rewards and impose no prerequisites. Clearing Carlisle Coast leads directly to Hogsworth Harbour, and Torchlight Trouble to the final boss, The Utu Boys. Secret Island travel skips the inactive Coconut Cart Rally slot.
- Slipstream is an ordinary course again (16 December 2026), four days after its race was retired. Clearing Tunnelbore Tracks opens it, and clearing it opens Deadwater Cup. Awards banked under the `slipstream` key count again. Its level id is new, so a saved copy of a retired Slipstream (`slip`, `slipstream-2`, `astra-chimeworks`, `slipstream-continuous`, `slipstream-race`) never opens in its place.
- Saves preserve old records under their original keys. An inactive entry cannot contribute to progress, unlocks or completion totals. Old map focus and save thumbnails fall back to active destinations.
- Motu Motu places Ripcord River third and Jungle Ruins fourth. Existing medals, records and remembered completed courses retain their stable level keys; untouched older map captures adopt the new positions.
- Unassigned and retired keys remain in the durable ledger, preserving their earned data. Editor map point indices are append-only; untouched old captures adopt the new layout while custom point coordinates remain untouched.
- Planned cards use the shared Coming Soon illustration. Five newly assigned courses have compact previews captured from their real game geometry. Game-owned menu artwork remains in the existing pre-CRT pass.

## Removed and supporting courses

The Descent is deleted from the source catalogue, its native builder, and review launchers. Saved/editor archives with its former ID cannot restore it as a menu entry. Its source history remains recoverable in Git.

Ghost Train (`ghost-train`) and Mayfield Mall (`mayfield-mall`, with its bonus room `bonus-mayfield-mall`) were deleted on 17 December 2026 with their level sources, castle and mall engine code, models, textures and review tools. Two bosses now fill their slots: Rusty Rails has Ghost Train's, and The Last Straw has Mayfield Mall's. Saved/editor copies under those IDs cannot restore them. An older editor copy that used their props, rides, enemy skins or textures still imports: castle and mall surfaces become plain `solid`, castle scenery is removed, and a ghost cart, axe or enemy skin falls back to the stock mover, pendulum or enemy. Its last two Haunted Train models, `haunted-junk-v3.glb` and `haunted-boiler-v3.glb`, went with Factory Fuss, the course that still used them.

Factory Fuss and Temple of Embers were deleted on 17 December 2026 with their level sources, the warehouse art, contact and wall-section modules, the temple sequel, night-route, crate and polish modules, their models, textures, previews, map landmarks and review tools. The shared modules other courses still use stay: `warehouse-geometry.ts`, `warehouseMaterials.ts` (now concrete and plywood only), `warehouseTextureLoader.ts`, the skate collectathon, `temple-night-atmosphere.ts` and `templeFlame.ts`. An older editor copy that used Factory Fuss props still imports without them, and its retired `warehouseArt` flag is dropped.

Sky Bridge (`sky`) and The Ancient Gates (`jungle-gate-run`) occupy the first two secret rows. Their editor IDs remain stable. Older progress from `sky-bridge` and `jungle-gate` merges into the corresponding secret slots with rewards, strongest medals and best times retained. This does not bypass secret-island discovery. Existing bonus rooms and preview images remain attached to their courses.

All remaining proper courses are now assigned. Bonus rooms remain attached to their parents. Flats & Pipes and Bone Yard / Wipeout Playground are test or study entries. Inside Your Room, the supporting bedroom scene, was removed on 24 November 2026. Island World Map is the menu scene.

## Local verification and delivery

The offline integration has joined `main`. Completed changes now use the default `origin/main` and GitHub Pages delivery workflow; preserve unrelated work in the shared checkout.

- `npm run check:levels` and the production TypeScript/Vite build.
- `npm run check:campaign` and `npm run check:level-select`, including exact assignments, save/editor migration, boss gates, threshold boundaries and independent secret unlocks.
- `tools/test-map-archipelago.mjs`: geography, source asset coverage, budget and map migration.
- `tools/test-map-scenery-browser.mjs <url>`: native 2× full-render captures at every stop, every route in both directions, 777 terrain/reciprocity samples, moving clouds and portrait framing. It disables fixed pre-CRT resolution and asserts a 3840×2160 drawing buffer before capture.
- `tools/test-six-island-browser.mjs <dev-url>`: six actual island meshes, every supported hub, 407 reciprocal finite route samples, real keyboard travel through every destination, placeholder entry guards and a real touch course launch.
- `tools/test-six-island-production.mjs <preview-url>`: the production build in lite/full rendering, fresh-save concealment, progression-based reveals, all six unlocked pages, actual Uga Ambush and Monkey Luke entry, and the renamed boss health HUD.
- Browser menu review at 390×844, 844×390, 1024×768 and full-render 1280×720. Fixed screen regions, bounded list scrolling, pre-CRT rendering and touch targets are checked; screenshots are visually reviewed. Browser console errors: zero.

Set `PLAYWRIGHT_MODULE` to an existing local Playwright module and `ISLAND_REVIEW_DIR` for local evidence. Browser fixtures use isolated ephemeral progress, including simulated future boss wins solely to inspect the complete map. The full `check:all` suite is not part of this task.
