# Motu Beach sponsor artwork

The supplied logos share one transparent WebP atlas. Motu Beach uses the atlas for sponsor boards and stickers. Artwork rights remain with the respective owners. The hashes in `atlas.json` identify the original PNG files.

Run `node tools/build-rally-sponsors.mjs` with the original PNGs in `tools/rally-sponsors/sources/` and Playwright available. This rebuilds `public/rally/sponsors-v3.webp`, `src/rallySponsors.ts` and `tools/rally-sponsors/atlas.json`. Preserve the row packing and logo coordinates when updating the atlas.
