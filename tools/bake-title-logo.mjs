// Authoring only. The game consumes a straight-alpha PNG.
// No argument assembles the existing BONEMAN lockup at the 512 px master size.
// A transparent replacement PNG takes exactly the same route through the baker.
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { PNG } from 'pngjs';

async function currentMark() {
  const server = await createServer({ configFile: false, logLevel: 'silent', appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false } });
  try {
    const { ROO_ATLAS_METRICS: { counter: atlas } } = await server.ssrLoadModule('/src/roo-type/atlas-metrics.ts');
    const { ROO_APPEARANCE_DEFAULTS: defaults } = await server.ssrLoadModule('/src/roo-type/settings.ts');
    const { layoutRooAtlas, rooAtlasGlyphRect } = await server.ssrLoadModule('/src/roo-type/atlasLayout.ts');
    const art = PNG.sync.read(await readFile(`public/fonts/roo-counter-v${atlas.version}.png`));
    const layout = layoutRooAtlas(atlas, 'BONEMAN', defaults.tracking, defaults.pairSpacing);
    const cap = atlas.capPixels;
    const image = new PNG({ width: Math.ceil((layout.width + 1) * cap), height: 2 * cap });
    for (const entry of layout.glyphs) {
      const rect = rooAtlasGlyphRect(atlas, entry), g = entry.glyph;
      PNG.bitblt(art, image, g.x, g.y, g.width, g.height,
        Math.round((rect.x - layout.min + .5) * cap), Math.round((rect.y + .5) * cap));
    }
    return image;
  } finally { await server.close(); }
}

const input = process.argv[2] ? PNG.sync.read(await readFile(process.argv[2])) : await currentMark();
let left = input.width, right = -1, top = input.height, bottom = -1;
for (let y = 0; y < input.height; y++) for (let x = 0; x < input.width; x++) {
  if (input.data[4 * (x + y * input.width) + 3] === 0) continue;
  left = Math.min(left, x); right = Math.max(right, x);
  top = Math.min(top, y); bottom = Math.max(bottom, y);
}
if (right < left) throw new Error('No visible logo pixels');
const width = right - left + 1, height = bottom - top + 1;
if (Math.max(width, height) > 4096) throw new Error('Keep the trimmed logo within 4096 px');
const mark = new PNG({ width, height });
PNG.bitblt(input, mark, left, top, width, height, 0, 0);

// Filtering straight RGBA against transparent black would print a dark fringe
// at small sizes. Extend colour under fully transparent texels only. Keep every
// coverage value and every visible pixel byte for byte, including antialiasing.
const { data } = mark;
const seen = Uint8Array.from({length: width * height}, (_, i) => data[4 * i + 3] > 0);
const queue = new Int32Array(seen.length);
let end = 0;
function spread(from, to) {
  if (seen[to]) return;
  for (let c = 0; c < 3; c++) data[4 * to + c] = data[4 * from + c];
  seen[to] = 1;
  queue[end++] = to;
}
for (let i = 0; i < seen.length; i++) if (seen[i]) queue[end++] = i;
let start = 0;
for (let step = 0; step < Math.ceil(height / 24); step++) {
  const stop = end;
  for (; start < stop; start++) {
    const i = queue[start];
    if (i % width) spread(i, i - 1);
    if ((i + 1) % width) spread(i, i + 1);
    if (i >= width) spread(i, i - width);
    if (i + width < seen.length) spread(i, i + width);
  }
}
const file = process.argv[3] ?? 'src/title/boneman.png';
await writeFile(file, PNG.sync.write(mark));
console.log(`${file}   ${width} × ${height}   RGBA`);
