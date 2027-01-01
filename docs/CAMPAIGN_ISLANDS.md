# Six-island campaign

Five main islands and one secret island share **38 map slots**. Of these, **35 are playable, one is inactive and two are planned**. The order in [`src/campaign.ts`](../src/campaign.ts) drives the map, Level Select and unlocks.

The playable courses offer 35 clears, 27 clear gems, 23 crystals, 27 time-trial medals, two cups and three coloured gems. Shore Thing counts as a clear and has no collectible goals. Winning each competition unlocks the next course. Beating the final boss on each main island opens the way to the next island. Secret Island also requires a reward threshold.

## Current courses and bonuses

The Island Map, Level Select, results and numbered debug rows use the same
course IDs. [Course versions](../src/courseVersions.ts) lists the promoted
layouts and their medal targets. The `-greybox` suffix is part of an editor ID.
The game shows the current course name and loads its bonus with the course.

- Tunnelbore Tracks on Motu Motu opens Willowmill Cache (`bonus-tunnelbore-tracks-greybox`). Ripcord River on Spooky Shores opens Sluicekeeper’s Cache (`bonus-ripcord-river-greybox`).
- Current Affair uses `sunset-safari-greybox`. Slimewire Stream uses `waterfall-climb-greybox`.
- Uga Ambush uses the rebuilt depot and docks course (`test`) with the newer Quayside Cargo room (`bonus-uga-ambush-greybox`).
- Nightmare Grove uses `jungle-minefield` with Tripwire Crossing (`bonus-jungle-minefield`).
- Jungle's Edge uses `powderkeg-peak-greybox` with Cold Storage. The original Powderkeg Peak remains in the debug picker.
- Rolling Bones uses `rolling-bones-greybox` with Moonbone Vault.

The [debug picker](debug-level-menu/README.md) keeps previous layouts and
their bonuses together at the bottom with the suffix `-old version`. Those
entries have no campaign rewards or map destinations.

## Island roster

Spaghetti Rails keeps its grey pad. The route passes over it without stopping. The planned slots on Secret Island still show Coming Soon.

| Island | Menu name | Course / authoring ID or status |
| --- | --- | --- |
| Motu Motu | Shore Thing | Tutorial · `shore-thing` |
| | Treehouse Trail | `treehouse-trail-greybox` |
| | Banana Bay | `banana-bay-greybox` |
| | Tunnelbore Tracks | `tunnelbore-tracks-greybox` |
| | Motu Beach Invitational — competition | `motu-beach-invitational-greybox` |
| | Jungle Ruins | `jungle-ruins-greybox` |
| | Beach Street | `beach-street-greybox` |
| | Monkey Luke — boss | `caldera-vert` · A giant ape rocks, tilts and tosses a temple halfpipe above a tropical lagoon. Survive three rounds and waves of imps, then send his rocks back at him. The slot keeps its saved progress key `crab-chief`. |
| The Uga Isles | Current Affair | `sunset-safari-greybox` |
| | Tribal Run | `tribal-run-greybox` |
| | Slimewire Stream | `waterfall-climb-greybox` |
| | Uga Ambush | `test` |
| | The Merchant Wreck | `merchant-wreck-greybox` |
| | King Tide — boss | `king-tide` · Bounce from log to log and land on the sea ogre’s crown. |
| Spooky Shores | Deadwater Park | `deadwater-park-greybox` |
| | Haunted Hassle | `haunted-hassle-greybox` |
| | Deadwater Cup — competition | `deadwater-cup-greybox` |
| | Ripcord River | `ripcord-river-greybox` |
| | Slipstream | The Slipstream · `slipstream-descent` (a forest dirt road with a tunnel under the ribbon loop, a high grind over the river for the crystal, a clear gem and a time trial) |
| | Petra Fye — boss | `rusty-rails` · Grind along the ruined viaduct to catch Madame Petra Fye and her vanity wagon. |
| Maynard Quay | Carlisle Coast | `carlisle-coast-greybox` |
| | Pier Pressure | `pier-pressure` |
| | Hogsworth Harbour | `hogsworth-harbour-greybox` |
| | Cinder Sanctum | `cinder-sanctum-greybox` |
| | Jungle's Edge | `powderkeg-peak-greybox` |
| | The Last Straw — boss | `the-last-straw` · Fight Hank Haywire in the air over Mayfield. |
| Quagmire Caverns | Dusty Road | Dusty Road · `bryce-canyon` |
| | Nightmare Grove | Nightmare Grove · `jungle-minefield` |
| | Guptus Eruptus | `guptus-eruptus-greybox` |
| | Torchlight Trouble | The Nightworks · `dark` |
| | Spaghetti Rails | Inactive |
| | The Utu Boys — boss | The Utu Boys · `utu-boys` (three biker koalas tow a broken slab of skatepark down a desert road and play a chain along it: a side-on fight of jumps, crouches, crawls and spins over three rounds and a finale; the slot keeps its saved progress key `quagmire-boss`) |

Factory Fuss (`warehouse`), which opened Quagmire Caverns, was deleted with its slot on 17 December 2026 (see below).

Beating The Last Straw opens Dusty Road, the first stop on Quagmire Caverns. Clearing Dusty Road opens Nightmare Grove. Its Cactus Cache bonus has a high crate shelf, a switch-revealed bridge and a finite-bounce stack; the entrance is beside the desert-basin trail. The stable `bryce-canyon` ID preserves existing saves and links. Its map stop is appended to serialized point arrays, preserving every older hub index and position. The diorama reuses the canyon’s full-detail procedural hoodoos and Tripo cactus meshes.

## Map geography and scenery

The five main islands form a winding archipelago. Secret Island floats at Y=125 above its centre. The camera orbits offshore and faces island centre; keyboard, controller and touch directions follow the resulting screen view.

All **35 playable courses** have authored scenery at their entrances. The Utu Boys' roadside camp of tall hoodoos and The Last Straw's harvest field (a bare tree standing in the wheat with its arms out, the mill house, stacked bales) are placed from the existing kits. The six secret entrances retain sanctuary scenery. Each hub sits within its scene, with different footprints, foreground planting and inland landmarks. The original hand-built miniature props have been removed.

`src/mapLandmarkLayouts.json` owns placements. `src/mapDioramas.ts` loads the full-detail geometry with no distance-based mesh replacement. The runtime manifest records 83 assets, including seven new Meshy landmarks. Original LOD0 triangles, UVs and full-resolution colour, normal and material atlases are preserved. Only redundant lower-detail versions and unused animation channels are omitted from static map copies. The source GLBs remain unchanged. Normalized source kits use their authored proportions at placement.

New landmarks cost **105 credits of the authorized 500**. Exact prompts and the job ledger are in `tools/map-landmarks/`. The sky sanctuary combines the new temple and spirit totems with existing cliffs and palms, plus 24 independently drifting photorealistic cloud billboards. Untouched previous map captures migrate to the sky location; custom coordinates remain intact. See [MAP_SCENERY.md](MAP_SCENERY.md).

## Secret Island

The first four rows are playable. The final two are planned. Reaching Secret Island requires **every main boss victory and at least one satisfied secret-course condition**. The five bosses are Monkey Luke, King Tide, Petra Fye, The Last Straw and The Utu Boys.

| Row | Save key | Menu name | Requirement |
| --- | --- | --- | --- |
| 1 | `secret-1` | Sky Bridge | At least 5 time-trial medals |
| 2 | `secret-3` | The Ancient Gates | At least 10 time-trial medals |
| 3 | `secret-4` | Rolling Bones | At least 15 all-boxes clear gems |
| 4 | `secret-5` | The Skystream | At least 20 time-trial medals |
| 5 | `secret-7` | All Clear Gems | Every main clear gem and the clear gems from the four playable secret courses |
| 6 | `secret-8` | All Gems & Medals | Every main and earlier secret clear gem and medal, plus every authored coloured gem |

Temple of Embers (`secret-2`, at least 5 clear gems) was deleted with its slot on 17 December 2026. It was the only five-gem opening, so the island is now harder to reach on gems alone: five time-trial medals (Sky Bridge) or fifteen clear gems (Rolling Bones) open it. A secret course that a save has already cleared still keeps the island open; a Temple of Embers clear no longer does, because the course is gone.

Secret Island courses award **gems and medals only**. Crystals are suppressed even in older saved/editor level data, and old secret-course crystal ownership is removed from active progress and completion totals. Bonus rooms remain available. A normal clear unlocks time trials without requiring a crystal. The map card and Level Select show only the gem and medal sockets. Main-course crystal rules remain in effect.

Each course contributes one medal regardless of tier. Legacy relic ownership counts as gold. Crystals and retired combo-gem awards do not count as clear or coloured gems.

The coloured gems are green in Jungle Ruins, blue in Jungle's Edge and yellow in Dusty Road. Discoveries bank on contact and count toward the final requirement. The map and Level Select show each course's gem. Pause and Options show five sockets, with red and purple reserved for future challenges. The inventory shows only gems found on the current visit.

The last two conditions count rewards from playable main courses and earlier playable secret courses. Locked destinations never require their own rewards.

## Menu and save behaviour

- On localhost, `?playtest&level=warproom` reveals all six islands in an ephemeral session with no saved progress. Add `lockedProgression` to check normal discovery rules. Published hosts never receive this override.
- Level Stats and Level Select hide locked levels and undiscovered islands. Once an island is discovered, its inactive rows show the original number and name in grey. These rows cannot receive focus or launch a course, even in debug or local inspection. An inactive row alone never reveals an island.
- Planned slots remain inspectable when unlocked. The menu, host transition and map entry independently block unavailable gameplay. An unbuilt boss still gates progression.
- A fresh campaign begins with Shore Thing. Its first clear opens Treehouse Trail and selects it on the map. See [Shore Thing](SHORE_THING.md).
- Motu Beach Invitational and Deadwater Cup each award a cup for an overall win. The following courses are Jungle Ruins and Ripcord River respectively. A Ripcord River clear from Motu Motu retains its rewards and allows a replay. Slipstream requires the Deadwater Cup win as well as the Ripcord clear.
- Campaign progress keys can differ from the backing level IDs. In particular, `crab-chief` opens Monkey Luke, `ghost-train` opens Petra Fye, `country-club` opens Pier Pressure and `maynard-course-4` opens The Last Straw. Only the active roster contributes to progress.
- Planned cards use the shared Coming Soon illustration. Shore Thing, Pier Pressure and King Tide each use a preview captured from the course.

## Removed and supporting courses

The Descent is deleted from the source catalogue, its native builder, and review launchers. Saved/editor archives with its former ID cannot restore it as a menu entry. Its source history remains recoverable in Git.

Ghost Train (`ghost-train`) and Mayfield Mall (`mayfield-mall`, with its bonus room `bonus-mayfield-mall`) were deleted on 17 December 2026 with their level sources, castle and mall engine code, models, textures and review tools. Two bosses now fill their slots: Petra Fye has Ghost Train's, and The Last Straw has Mayfield Mall's. Saved/editor copies under those IDs cannot restore them. An older editor copy that used their props, rides, enemy skins or textures still imports: castle and mall surfaces become plain `solid`, castle scenery is removed, and a ghost cart, axe or enemy skin falls back to the stock mover, pendulum or enemy. Its last two Haunted Train models, `haunted-junk-v3.glb` and `haunted-boiler-v3.glb`, went with Factory Fuss, the course that still used them.

Factory Fuss and Temple of Embers were deleted on 17 December 2026 with their level sources, the warehouse art, contact and wall-section modules, the temple sequel, night-route, crate and polish modules, their models, textures, previews, map landmarks and review tools. The shared modules other courses still use stay: `warehouse-geometry.ts`, `warehouseMaterials.ts` (now concrete and plywood only), `warehouseTextureLoader.ts`, the skate collectathon, `temple-night-atmosphere.ts` and `templeFlame.ts`. An older editor copy that used Factory Fuss props still imports without them, and its retired `warehouseArt` flag is dropped.

Sky Bridge (`sky`) and The Ancient Gates (`jungle-gate-run`) occupy the first two secret rows. Their editor IDs remain stable. Older progress from `sky-bridge` and `jungle-gate` merges into the corresponding secret slots with rewards, strongest medals and best times retained. This does not bypass secret-island discovery. Existing bonus rooms and preview images remain attached to their courses.

Bonus rooms remain attached to their parents. Flats & Pipes is a practice course. Island World Map is the menu scene. Use the [debug picker](debug-level-menu/README.md) for development levels and old versions.

## Focused map checks

Choose the check that exercises the changed map behaviour. The larger browser reviews below are optional. See [the project guidance](../AGENTS.md#choosing-checks) for routine publishing.

- `npm run check:campaign` and `npm run check:level-select`, including exact assignments, save/editor migration, boss gates, threshold boundaries and independent secret unlocks.
- `tools/test-map-archipelago.mjs`: geography, source asset coverage, budget and map migration.
- `tools/test-map-scenery-browser.mjs <url>`: native 2× full-render captures at every stop, every route in both directions, 777 terrain/reciprocity samples, moving clouds and portrait framing. It disables fixed pre-CRT resolution and asserts a 3840×2160 drawing buffer before capture.
- `tools/test-six-island-browser.mjs <dev-url>`: six actual island meshes, every supported hub, 407 reciprocal finite route samples, real keyboard travel through every destination, placeholder entry guards and a real touch course launch.
- `tools/test-six-island-production.mjs <preview-url>`: the production build in lite/full rendering, fresh-save concealment, progression-based reveals, all six unlocked pages, actual Uga Ambush and Monkey Luke entry, and the renamed boss health HUD.
- Browser menu review at 390×844, 844×390, 1024×768 and full-render 1280×720. Fixed screen regions, bounded list scrolling, pre-CRT rendering and touch targets are checked; screenshots are visually reviewed. Browser console errors: zero.

Set `PLAYWRIGHT_MODULE` to an existing local Playwright module and `ISLAND_REVIEW_DIR` for local evidence. Browser fixtures use isolated ephemeral progress, including simulated future boss wins solely to inspect the complete map.
