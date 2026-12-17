# Concrete and plywood surface maps

Motu Beach Invitational's concrete and plywood surfaces use two
[Poly Haven CC0](https://polyhaven.com/license) scans, loaded at runtime through
`src/warehouseMaterials.ts`:

- [Concrete Floor Worn 001](https://polyhaven.com/a/concrete_floor_worn_001)
- [Plywood](https://polyhaven.com/a/plywood)

They were first downloaded for Factory Fuss (the "Warehouse / Five Lines" skate
park), which was deleted with its campaign slot on 17 December 2026. Its Meshy
models, ImageGen references and prompts, graffiti atlas, contact baker and the
rust, steel and grime maps went with it; they remain in the repository history.

Source URLs, licenses and hashes are retained in
`public/warehouse/materials/provenance.json`. Colour maps keep 2K resolution and
data maps 512 pixels. Processing is limited to resizing, encoding and GPU mip
generation; no new surface tiles are painted.

`compress_gpu.py` uses the project's Khronos pipeline: high-quality ETC1S for
colour and data maps, UASTC for normal maps, with complete mip chains and
lower-left orientation. The original maps stay in the ignored authoring cache.
Runtime files need the shared KTX2 decoder (`src/warehouseTextureLoader.ts`).

## Reproduction

```sh
python3 tools/warehouse-assets/fetch_materials.py
python3 tools/warehouse-assets/compress_gpu.py
```

`WAREHOUSE_TOKTX` may select the installed Khronos `toktx` binary.
