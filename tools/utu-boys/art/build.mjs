// Puts the gang's drawings together into public/enemies/utu-boys/art.json: the patch (patch.json), the ink of each of the
// three (ink-<name>.json), their leather work (leather.mjs) and the badges on their fronts (badges.mjs).   node tools/utu-boys/art/build.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { badges } from './badges.mjs';
import { GANG, bounds, leather } from './leather.mjs';

const HERE = new URL('./', import.meta.url).pathname, OUT = new URL('../../../public/enemies/utu-boys/art.json', import.meta.url).pathname;
const read = name => existsSync(HERE + name) ? JSON.parse(readFileSync(HERE + name, 'utf8')) : null;
const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { TORCH, LASH, BRUTE } = await server.ssrLoadModule('/src/boss/utuKoala.ts'), { bodyMap, sheetShape } = await server.ssrLoadModule('/src/boss/utuInk.ts');
const patch = read(process.env.PATCH ?? 'patch.json') ?? { view: [1000, 1120], layers: [] };
patch.boxes = Object.fromEntries([...new Set(patch.layers.map(l => l.group))].map(g => [g, bounds(patch.layers.filter(l => l.group === g))]));
const art = { patch, edge: GANG };
for (const b of [TORCH, LASH, BRUTE]) {
  const ink = read(`ink-${b.name.toLowerCase()}.json`) ?? {}, mine = leather(b, bodyMap(b), s => sheetShape(b, s), badges(b));
  art[b.name] = { ...ink, ...mine, ...(ink.chest && mine.chest ? { chest: { view: ink.chest.view, layers: [...mine.chest.layers, ...ink.chest.layers] } } : ink.chest ? { chest: ink.chest } : {}) };
}
writeFileSync(OUT, JSON.stringify(art)); await server.close();
console.log('->', OUT, (JSON.stringify(art).length / 1024).toFixed(0) + ' KB:', [['patch', patch], ...['Torch', 'Lash', 'Brute'].flatMap(n => Object.entries(art[n]).map(([s, d]) => [n + ' ' + s, d]))].map(([n, d]) => `${n} ${d.layers.length}`).join(', '));
