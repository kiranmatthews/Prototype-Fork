// Authoring only. The game consumes the packed texture directly.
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

// Separable squared Euclidean distance. Find the lower envelope of the
// parabolas (x - i)^2 + cost[i], first on rows and then on columns.
function distances(alpha, width, height, toInk) {
  const cost = Float32Array.from(alpha, a => (a >= 128) === toInk ? 0 : 1e9);
  const size = Math.max(width, height);
  const f = new Float64Array(size), sites = new Int32Array(size), edges = new Float64Array(size + 1);
  function pass(lines, length, step, stride) {
    for (let i = 0; i < lines; i++) {
      const start = i * step;
      for (let x = 0; x < length; x++) f[x] = cost[start + stride * x];
      let k = 0;
      sites[0] = 0; edges[0] = -Infinity; edges[1] = Infinity;
      for (let x = 1; x < length; x++) {
        let s;
        for (;;) {
          const y = sites[k];
          s = (f[x] - f[y]) / (2 * (x - y)) + (x + y) / 2;
          if (s > edges[k]) break;
          k--;
        }
        sites[++k] = x; edges[k] = s; edges[k + 1] = Infinity;
      }
      k = 0;
      for (let x = 0; x < length; x++) {
        while (edges[k + 1] < x) k++;
        const y = sites[k];
        cost[start + stride * x] = (x - y) ** 2 + f[y];
      }
    }
  }
  pass(height, width, width, 1);
  pass(width, height, 1, width);
  return cost;
}

const input = process.argv[2] ? PNG.sync.read(await readFile(process.argv[2])) : await currentMark();
let left = input.width, right = -1, top = input.height, bottom = -1;
for (let y = 0; y < input.height; y++) for (let x = 0; x < input.width; x++) {
  if (input.data[4 * (x + y * input.width) + 3] < 128) continue;
  left = Math.min(left, x); right = Math.max(right, x);
  top = Math.min(top, y); bottom = Math.max(bottom, y);
}
if (right < left) throw new Error('No opaque logo pixels');
const inkHeight = bottom - top + 1, inkWidth = right - left + 1;
const pad = Math.ceil(inkHeight / 4), width = inkWidth + 2 * pad, height = inkHeight + 2 * pad;
if (Math.max(width, height) > 4096) throw new Error('Keep the mark including its quarter-height border within 4096 px');
const packed = new PNG({ width, height });
PNG.bitblt(input, packed, left, top, inkWidth, inkHeight, pad, pad);
const coverage = Uint8Array.from({length:width * height}, (_, i) => packed.data[4 * i + 3]);
const ink = distances(coverage, width, height, true);
const air = distances(coverage, width, height, false);
for (let i = 0; i < coverage.length; i++) {
  const a = coverage[i];
  const d = a > 0 && a < 255 ? a / 255 - .5 :
    a === 255 ? Math.sqrt(air[i]) - .5 : .5 - Math.sqrt(ink[i]);
  // RGB is the original painted face. A is signed distance in image heights.
  packed.data[i * 4 + 3] = Math.max(0, Math.min(255, Math.round((.5 + d * 3 / height) * 255)));
}
const file = process.argv[3] ?? 'src/title/boneman-distance.png';
await writeFile(file, PNG.sync.write(packed));
console.log(`${file}   ${width} × ${height}   face ${inkWidth} × ${inkHeight}`);
