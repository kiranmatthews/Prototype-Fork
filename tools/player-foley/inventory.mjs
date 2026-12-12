// Inspect source-owned component data without building levels or mutating editor state.
import { createServer } from 'vite';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window = { location: { search: '' }, addEventListener() {} };
const server = await createServer({
  configFile: false,
  logLevel: 'silent',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
});
try {
  const { BUILTIN_LEVELS } = await server.ssrLoadModule('/src/builtinLevels.ts');
  if (!BUILTIN_LEVELS.length) throw Error('Missing level catalogue');
  const types = new Map(),
    textures = new Map(),
    flags = new Map(),
    labels = new Map();
  const count = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
  const surfaces = new Set([
    'platform',
    'ramp',
    'terrain',
    'mesh',
    'vertramp',
    'wall',
    'mover',
    'trampoline',
    'road',
    'bridge',
    'rail',
    'crumble',
    'halfpipe',
    'spinbridge',
    'coastwall',
    'woodpath',
    'wallpath',
    'bonusplatform',
    'speedpad',
    'slotstep',
    'phasepad',
    'rock',
    'stone',
    'metal',
    'crate',
    'trickrail',
  ]);
  const generated = [];
  let authored = 0;
  for (const level of BUILTIN_LEVELS) {
    const data = level.data;
    if (!data) {
      generated.push(level.id);
      continue;
    }
    authored++;
    for (const c of data.components) {
      count(types, c.t);
      for (const f of [
        'cloudRoad',
        'beachSand',
        'slip',
        'sticky',
        'swimDepth',
        'trampolineBounce',
        'groundSpeedLimit',
      ])
        if (c[f]) count(flags, f);
      if (c.materialStyle === 'water' || c.materialStyle === 'jungle-stream') count(flags, c.materialStyle);
      if (c.solid === false || !surfaces.has(c.t)) continue;
      const key = c.tex ?? '(untagged)';
      count(textures, key);
      if (!labels.has(key)) labels.set(key, new Set());
      const owners = labels.get(key);
      if (owners.size < 3) owners.add(level.id + ' / ' + (c.nm || c.t));
    }
  }
  const sorted = (m) => Object.fromEntries([...m].sort((a, b) => b[1] - a[1]));
  console.log(
    JSON.stringify(
      {
        registered: BUILTIN_LEVELS.length,
        authored,
        generated,
        types: sorted(types),
        flags: sorted(flags),
        textures: sorted(textures),
        examples: Object.fromEntries([...labels].map(([k, v]) => [k, [...v]])),
      },
      null,
      2,
    ),
  );
} finally {
  await server.close();
}
