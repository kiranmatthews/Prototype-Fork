# Haunted junk and boiler — original Meshy assets

Ghost Train and its castle kit were deleted on 17 December 2026. Only these
two models remain, because Factory Fuss still loads them through
`src/warehouseArt.ts` (`warehousejunk` and `warehouseboiler`):

- `haunted-junk-v3.glb`
- `haunted-boiler-v3.glb`

They are original Meshy T2 Smart Topology generations requested by the project
owner. They use low polygon geometry with compact embedded base-color textures.
Hashes and measured bounds are recorded in the adjacent provenance JSON files;
the generation prompts and task records were in `tools/ghost-train-assets-v3/`
and remain in the repository history. Remove this directory together with
Factory Fuss.

**Models created with [Meshy](https://www.meshy.ai/) —
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).**

This conservative attribution is retained because account subscription
ownership was not separately inspected during the task. It can be updated
if the owner later records paid/private ownership provenance.

Coordinates: Y-up, +Z-forward, ground Y=0, centered X/Z, maximum dimension 1.
Runtime collision stays in the authored level components; no provider
credential or remote dependency is present in these files.
