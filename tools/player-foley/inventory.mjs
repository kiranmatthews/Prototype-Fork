// Inspect source-owned component data without building levels or mutating editor state.
import { createServer } from 'vite';
import { writeFileSync, readFileSync } from 'node:fs';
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
  const { contactMaterial } = await server.ssrLoadModule('/src/playerSound.ts');
  const sources = [];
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
    const features = new Set();
    const tags = new Set();
    for (const c of data.components) {
      count(types, c.t);
      if (c.bridgeSpan) features.add('hanging bridge');
      if (c.t === 'enemy') features.add('enemy');
      if (c.t === 'decor' && c.dkind === 'trashcan') features.add('trash can');
      if (c.breakable) features.add(c.breakable);
      if (c.swimDepth) features.add('swim');
      if (c.materialStyle === 'water' || c.materialStyle === 'jungle-stream') features.add('water');
      if (c.t === 'crate')
        features.add(['tnt', 'nitro', 'bang', 'nitrobang'].includes(c.kind) ? 'fuse/switch' : 'box');
      if (
        ![
          'camnode',
          'platform',
          'mesh',
          'decor',
          'wall',
          'wallpath',
          'crate',
          'enemy',
          'zone',
          'ramp',
          'coastwall',
          'wumpa',
        ].includes(c.t)
      )
        features.add(c.t);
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
      tags.add(key);
      if (!labels.has(key)) labels.set(key, new Set());
      const owners = labels.get(key);
      if (owners.size < 3) owners.add(level.id + ' / ' + (c.nm || c.t));
    }
    sources.push([
      level.id,
      data.components.length,
      tags.size,
      [...features].sort().join(', ') || 'Basic contacts',
    ]);
  }
  const sorted = (m) => Object.fromEntries([...m].sort((a, b) => b[1] - a[1]));
  if (process.argv.includes('--write') || process.argv.includes('--check')) {
    const lines = [
      '# Surface and level inventory',
      '',
      'Generated from the game catalogue with ' +
        '`node tools/player-foley/inventory.mjs --write`' +
        '. See the [listening guide](PLAYER_FOLEY.md) and [trigger map](PLAYER_SOUND_MAP.md).',
      '',
      BUILTIN_LEVELS.length +
        ' registered levels, ' +
        authored +
        ' with source component lists. These generated levels require live inspection instead of a static component scan — ' +
        generated.join(', ') +
        '.',
      '',
      '## Surface tags',
      '',
      'This column runs the material resolver with the texture name alone. A tag marked “support” defers to collision metadata and eventually concrete. Wet contact, bridge boards, cloud roads, crates, sticky surfaces, beach sand, ice, rims and nets can override a texture. Counts include authored pieces, not square metres or playback events.',
      '',
      '| Texture | Pieces | Texture alone | Example level and part |',
      '| --- | ---: | --- | --- |',
    ];
    const cell = (value) => String(value).replaceAll('|', ' / ').replace(/\s+/g, ' ');
    for (const [tag, n] of Object.entries(sorted(textures))) {
      const sample = (surface) => contactMaterial({ name: tag, surface });
      const resolved = sample('stone') === sample('wood') ? sample('generic') : 'support';
      lines.push('| ' + [tag, n, resolved, [...labels.get(tag)][0]].map(cell).join(' | ') + ' |');
    }
    lines.push('', '## Authored flags and water styles', '', '| Flag | Pieces |', '| --- | ---: |');
    for (const [flag, n] of Object.entries(sorted(flags))) lines.push('| ' + flag + ' | ' + n + ' |');
    lines.push(
      '',
      '## Places to investigate',
      '',
      'This table identifies candidate fixtures by their source components. Some cues depend on flags, actor state or a particular mode. The live inspector identifies the output for a specific contact. Normal floors, walls, ramps, camera nodes and decorative geometry are omitted from the feature lists.',
      '',
      '| Level ID | Pieces | Surface tags | Fixtures |',
      '| --- | ---: | ---: | --- |',
    );
    for (const entry of sources) lines.push('| ' + entry.map(cell).join(' | ') + ' |');
    const path = 'docs/SOUND_SURFACES.md',
      output = lines.join('\n') + '\n';
    if (process.argv.includes('--write')) writeFileSync(path, output);
    else if (readFileSync(path, 'utf8') !== output)
      throw Error('Surface catalogue changed. Review the new levels and refresh the inventory.');
    console.log({
      registered: BUILTIN_LEVELS.length,
      authored,
      generated,
      textures: textures.size,
      flags: flags.size,
    });
  } else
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
