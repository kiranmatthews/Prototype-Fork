// Review the diff after --write. A regenerated table cannot approve audio.
// originals.json is a separate, pinned receipt for the pre-replacement tree.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { build } from 'esbuild';
import ts from 'typescript';

const read = (name) => readFileSync(name, 'utf8');
const filesUnder = (dir) =>
  readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? filesUnder(dir + '/' + entry.name) : [dir + '/' + entry.name]))
    .sort();
const snapshot = JSON.parse(read('tools/player-foley/originals.json'));
const original = {};
const archive = [];
const root = 'public/sfx/';
for (const [path, { id, sha256 }] of Object.entries(snapshot.files)) {
  assert.equal(
    createHash('sha256')
      .update(readFileSync(root + path))
      .digest('hex'),
    sha256,
    'changed original ' + path,
  );
  if (id) original[id] = path;
  else archive.push(path);
}
for (const [path, hash] of Object.entries(snapshot.otherMedia))
  assert.equal(
    createHash('sha256').update(readFileSync(path)).digest('hex'),
    hash,
    'changed external audio ' + path,
  );
assert.deepEqual(
  filesUnder('public/sfx').map((path) => path.slice(root.length)),
  Object.keys(snapshot.files).sort(),
  'unexpected asset in the baseline library',
);

if (process.argv.includes('--release')) {
  const bundled = filesUnder('dist/sfx');
  assert.ok(!bundled.some((p) => p.startsWith('dist/sfx/player/')), 'retired banks in release');
  for (const [name, { id, sha256 }] of Object.entries(snapshot.files)) {
    if (id)
      assert.equal(
        createHash('sha256')
          .update(readFileSync('dist/sfx/' + name))
          .digest('hex'),
        sha256,
        'built recording differs from the baseline ' + name,
      );
  }
}

const result = await build({
  stdin: {
    contents:
      "export * from './src/audio'; export * from './src/soundRoutes'; export * from './src/levels/sound-check';",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  write: false,
  define: { 'import.meta.env': '{}' },
});
globalThis.window = { addEventListener() {} };
const { FILES, MATERIALS, cues, soundRoutes, resolveSound, SOUND_BAYS, SOUND_STOPS, SOUND_CHECK_LEVEL } =
  await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));
// Registered after the baseline, so not original assignments: IDs that play
// another owner's recording, pinned above under otherMedia, from public/sfx.
const borrowed = { hedgeRustle: '../skate/assets/hedge-SWLp1Qh9.m4a' };
for (const [id, path] of Object.entries(borrowed))
  assert.ok(Object.hasOwn(snapshot.otherMedia, posix.join(root, path)), 'unpinned recording for ' + id);
assert.deepEqual(FILES, { ...original, ...borrowed }, 'original logical name or path changed');
assert.equal(cues.size, 0, 'unapproved sample regions');
assert.deepEqual(
  SOUND_BAYS.map((b) => b.material),
  [...MATERIALS],
);
for (const [key, id] of soundRoutes) {
  assert.equal(resolveSound(key), id);
  assert.ok(id === null || Object.hasOwn(FILES, id), 'missing alias target ' + key);
}
for (const material of MATERIALS) {
  for (const gait of ['run', 'walk'])
    for (let i = 0; i < 3; i++) assert.equal(resolveSound(material + '.' + gait + i), 'footstep' + (i + 1));
  for (const [suffix, channel, expected] of [
    ['roll', 'skate', 'skateLoop'],
    ['roll', 'wallride', 'wallrideLoop'],
    ['scrape', 'grind', 'grindLoop'],
    ['scrape', 'body-drag', null],
    ['scrape', 'mud-rev', null],
  ])
    assert.equal(resolveSound(material + '.' + suffix, channel), expected);
}

const references = [
  [/^bridge/, '15 left · hanging deck, distinct steps and touchdown'],
  [/^footstep/, '01–14 · shoe contact, jump fallback, vault and clamber'],
  [/^ledgeGrab/, '16–17 · jump from the stripe, catch rope, chain or ledge'],
  [/^board(Push|Down|Scuff)/, 'Park mode · push, put down, pivot on griptape'],
  [/^(grindLoop|railLand)/, '01–14 left, 18 · lock on, grind, brake, balance or vault'],
  [/^skateLoop/, '01–14 middle · hold board and cross a seam'],
  [/^wallrideLoop/, '19 left · ride the long wall'],
  [/^(skateTransition|skateHalt|ollie|specialTrick)/, '01–14 right, 19, 27 · launch, halt, land and trick'],
  [/^(slide|spin|woosh)/, '01 middle, 15–19, 26–28 · action, traversal and mechanisms'],
  [/^(crunch|takeDamage|death)/, '20, 24, 28 · impact, damage and fatal fall'],
  [/^(bouncyBounce|crateBounce|crateBreak)/, '13, 21, 25 · net, boxes, board and scenery'],
  [
    /^uberMusic$/,
    'Timed invincibility. No pickup currently starts it',
  ],
  [
    /^(wumpa|lifeGet|crystalGet|fruitSpun)/,
    '22 · collect or spin away. Checkpoint and tally reuse rewards',
  ],
  [/^tnt/, '23 · fuse alternation and detonation, also minefields'],
  [/^trashcan/, '25 left · hit the can, watch the body and lid separately'],
  [/^enemy(Bull|Drone|Frog|Sentry)/, '30 · approach, let the attack finish, retreat and return'],
  [/^enemy/, '29–30 · patrol, attack and defeat. Alternate variants use the enemy table'],
  [/^moa/, '31 · wait for the two beak beats'],
  [/^boulderCamera/, 'Rolling Bones · let the chase reach the camera'],
  [/^carlisle/, 'Carlisle shipyard · change height over water'],
  [/^rooftop/, 'Rooftop Relay · wait for a storm and pause during thunder'],
  [/^hedge/, 'Shopify Beach · brush through a hedge slow and fast, turn inside it, then stop'],
  [/^utu/, 'The Utu Boys · the three engines and the drag of the slab, through every round and the last stop'],
];
const rows = [],
  line = (text) => rows.push(text ?? '');
const q = (text) => '`' + String(text).replaceAll('`', '′').replaceAll('|', '\\|') + '`';
const table = (columns) => {
  line('| ' + columns.join(' | ') + ' |');
  line('| ' + columns.map(() => '---').join(' | ') + ' |');
};
const row = (...cells) => line('| ' + cells.join(' | ') + ' |');
const gap = 'Planned, silent';
const count = Object.keys(FILES).length;
const silent = [...soundRoutes.values()].filter((id) => id === null).length;
const course = SOUND_CHECK_LEVEL.components;
line('# Sound Check reference');
line();
line(
  'Generated by ' +
    q('node tools/player-foley/coverage.mjs --write') +
    '. See the [listening plan](PLAYER_FOLEY.md) for controls, recording decisions and tests.',
);
line();
line('## Stations');
line();
table(['Stop', 'Fixture', 'Left lane', 'Right lane']);
for (const [i, station] of SOUND_STOPS.entries()) {
  assert.ok(
    course.some((c) => c.grp === i + 1),
    station.label,
  );
  row(i + 1, station.label, station.left ?? 'Grind rail, outer trip bar', station.right ?? 'Kicker and pad');
}
line();
line('## Component coverage');
line();
line(
  'Every authored component type has a test location or an explicit decision to stay quiet. Component presence alone does not verify its audio.',
);
line();
const plans = [
  [
    'platform ramp vertramp wall rail',
    'Material contacts, transition, wheel, coping, lock and bail. Check both landing heights.',
  ],
  [
    'wallpath coastwall',
    'Curved and boundary collisions share wall logic. Check the native park and coastline.',
  ],
  ['pipe outline', 'Legacy input. Verify migration to the modern transition or ghost box. No independent cue.'],
  [
    'crumble phasepad slotstep mover',
    'Time a collapse or handover. Listen for the warning, drop and return separately. A mover has no dedicated motor.',
  ],
  [
    'conveyor',
    'Side Pipe Lab start belt. Walk, ride and land on its metal top while it carries boxes. No belt motor.',
  ],
  ['pit tumblezone', 'Death and ejection. Compare 20, 24 and 28 with a forced trip in its own course.'],
  [
    'crate metal checkpoint',
    'Wood, steel, multiple hits, switches, countdown, reward and bank. Debug navigation is quiet.',
  ],
  [
    'rock terrain woodpath',
    'Use normal shoe or wheel contacts. Test on real slopes and timber paths in Treehouse.',
  ],
  ['camnode zone', 'Camera or control metadata. No sound on a change of view alone.'],
  ['bonusplatform worldmap', 'Campaign transfer, map traversal and return. Check the owning bonus and hub.'],
  [
    'mesh decor',
    'Surface flags, shallows, glass, sign, cans and solid props. Leave visual-only pieces silent.',
  ],
  [
    'enemy',
    'Nine base kinds in 29–31. Test the guardian substitution in its original level.',
  ],
  [
    'crusher stone firetiki thorn torch',
    'Crusher contact, rolling hazards and fire damage. No separate automatic flame or thorn bed.',
  ],
  [
    'spinbridge',
    'Spin at the hinge and retry on reset. The separately pinned swinging deck uses platform, rope and decor.',
  ],
  ['pendulum ropeswing rope', 'Compare fly-by, chain and rope catch, climbing, balance, slide and snap.'],
  [
    'ladder',
    'Side Pipe Lab, left of the start. Take the steel frame from the floor, out of a jump and on the board: the chain catch, louder and lower on a late save. Spin, leap off, step out onto the deck. Its rungs ask for the chain grip, planned and silent.',
  ],
  [
    'ropeladder rigging',
    'Same bay, further left. The rope catch in place of the chain, and a silent rope grip on every rung and every column across the net. No creak from the swing.',
  ],
  [
    'gate clock comboorb colouredgem wumpa crystal',
    'Compare finish, trial, combo, special gem and ordinary rewards. Keep campaign conditions.',
  ],
  ['speedpad trampoline', 'Vary speed and jump hold. Check net and rigid rim independently.'],
  [
    'trickgate trickrail',
    'Correct and missed tricks. Check locked rails in Side Platform Lab. No unique unlock recording.',
  ],
  ['returnportal', 'Cross the ring. Check the teleport and verify only one portal request.'],
  [
    'angryball grindosaurus',
    'Use Side Platform Lab for moving hazards and spine rail contacts. No dedicated creature voice.',
  ],
];
const typeSource = ts.createSourceFile('level.ts', read('src/level.ts'), ts.ScriptTarget.Latest, true);
const component = typeSource.statements.find(
  (n) => ts.isInterfaceDeclaration(n) && n.name.text === 'CustomComponent',
);
const members = component.members
  .find((n) => n.name?.getText(typeSource) === 't')
  .type.types.map((t) => t.literal.text);
const planned = new Map(plans.flatMap(([keys, plan]) => keys.split(' ').map((key) => [key, plan])));
assert.deepEqual(
  [...planned.keys()].sort(),
  [...members].sort(),
  'review the new level component and its audio',
);
table(['Component', 'Sound Check stops', 'Test or decision']);
for (const t of members) {
  const stops = [
    ...new Set(
      course
        .filter((c) => c.t === t)
        .map((c) => c.grp ?? (t === 'clock' ? 1 : t === 'camnode' ? 'start and end' : 'finish')),
    ),
  ];
  const ranges = [];
  for (let i = 0; i < stops.length; i++) {
    const start = stops[i];
    while (Number.isInteger(stops[i]) && stops[i + 1] === stops[i] + 1) i++;
    ranges.push(start === stops[i] ? start : start + '–' + stops[i]);
  }
  row(q(t), ranges.join(', ') || 'Other context', planned.get(t));
}
line();
line('## Original library');
line();
line(
  count +
    ' registered IDs. The [receipt](../tools/player-foley/originals.json) pins all ' +
    Object.keys(snapshot.files).length +
    ' files and original assignments at ' +
    q(snapshot.base) +
    '. A suggested test is not a listening approval.',
);
line();
table(['ID', 'File under public/sfx', 'Test']);
for (const id of Object.keys(FILES).sort()) {
  const test = references.find(([regex]) => regex.test(id));
  assert.ok(test, 'provide a listening test for ' + id);
  row(q(id), q(FILES[id]), test[1]);
}
line();
line('Retained outside the mixer registry. These have no active game route in this snapshot.');
line();
for (const name of archive) line('- ' + q(name) + (/\.wav$/.test(name) ? ' — archived take' : ' — metadata'));
line();
line('## Separate media owners');
line();
line(
  'These original media files are also pinned. Native park audio uses its own assets and mute control. Reference jumps require explicit selection. Cutscene dialogue follows its sequence. None is a substitute for a missing effect.',
);
line();
table(['Path', 'Owner']);
for (const path of Object.keys(snapshot.otherMedia))
  row(
    q(path),
    path.startsWith('public/skate/')
      ? 'Embedded park'
      : path.startsWith('public/characters/')
        ? 'Storm dialogue'
        : 'Optional jump study',
  );
line();
line('## Logical requests');
line();
line(
  soundRoutes.size +
    ' aliases, including ' +
    silent +
    ' deliberately silent entries. Direct IDs use the library above. Channel overrides below take precedence.',
);
line();
table(['Request', 'Default output']);
for (const key of [...soundRoutes.keys()].sort()) row(q(key), resolveSound(key) ? q(resolveSound(key)) : gap);
line();
table(['Channel', 'Example request', 'Effective output']);
for (const [channel, request] of [
  ['skate', 'wood.roll'],
  ['grind', 'truckGrind'],
  ['grind', 'ropeSlide'],
  ['grind', 'stone.scrape'],
  ['tail-scrape', 'wood.scrape'],
  ['kite-scrape', 'metal.scrape'],
  ['body-drag', 'wood.scrape'],
  ['wallride', 'wood.roll'],
  ['swim', 'swimWake'],
  ['air-rush', 'windRush'],
  ['mud-rev', 'mud.scrape'],
]) {
  const target = resolveSound(request, channel);
  row(q(channel), q(request), target ? q(target) : gap);
}

// Parse the real calls, including multiline expressions, helper calls, enemy
// event tables and the original procedural/HTML outputs outside the library.
const calls = [];
function scan(path) {
  const source = read(path);
  const before = calls.length;
  if (
    !/sfx\b|playEnemySound|updateEnemySounds|\.setLoop\(|AudioContext|new Audio\(|\.onImpact|\.play\('trashcan|\.impact\(board|ropeBridgeContacts|\.countdownBeep\(/.test(
      source,
    )
  )
    return;
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  const walk = (node, owner) => {
    if (
      (ts.isFunctionDeclaration(node) ||
        ts.isMethodDeclaration(node) ||
        ts.isClassDeclaration(node) ||
        ts.isVariableDeclaration(node) ||
        ts.isPropertyDeclaration(node)) &&
      node.name
    )
      owner = node.name.getText(file);
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const callee = node.expression.getText(file);
      let idx;
      if (/^(sfx|this\.audio)\.(play|playManaged|setLoop|playJump|countdownBeep|waterPlop|synth)$/.test(callee))
        // (a synth voice is named, not a recording, so its name is not looked up)
        idx = /setLoop|playManaged/.test(callee) ? 1 : /\.play$/.test(callee) ? 0 : -1;
      else if (/^(this\.playCrateSound|this\.shot)$/.test(callee)) idx = 1;
      else if (
        callee === 'this.playNearbySound' ||
        (callee === 'this.play' && /\/(audio|trashcan)\.ts$/.test(path)) ||
        (callee === 'sound' && path.endsWith('enemies/sounds.ts'))
      )
        idx = 0;
      else if (
        /^(this\.sound\.(hit|reaction|mix)|this\.footstepAudio\.(palm|play)|bridge\.step|boardTake|updateEnemySounds|playEnemySound|this\.impact|this\.onImpact|voice\.play|Audio|AudioContext|ctx\.createOscillator|this\.ctx\.createOscillator)$/.test(
          callee,
        )
      )
        idx = -1;
      if (idx !== undefined) {
        const arg = node.arguments?.[idx];
        if (arg && ts.isStringLiteralLike(arg)) {
          // (the plop of water is made in code, sfx.waterPlop, and enemies ask for it by that name: there is no file to it)
          const target = arg.text === 'waterPlop' ? null : resolveSound(arg.text);
          assert.ok(
            target === null || Object.hasOwn(FILES, target),
            'unresolved literal ' + arg.text + ' in ' + path,
          );
        }
        const at = file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
        const text = node
          .getText(file)
          .replace(/\s+/g, ' ')
          .replace(/\s*\/\/[^\n]*/g, '');
        calls.push({
          path, at, owner,
          // (a synth voice builds its sound inline: the name is what reads)
          text: callee === 'this.sound.mix' ? 'this.sound.mix(…)' : callee === 'sfx.synth' ? `sfx.synth(${node.arguments[0].getText(file)}, …)` : text,
        });
      }
    }
    ts.forEachChild(node, (child) => walk(child, owner));
  };
  walk(file, 'module');
  // Catch an overlooked overload or receiver before accepting the report.
  const direct = /\bsfx\.(?:play|playJump|setLoop|playManaged|waterPlop|countdownBeep|synth)\s*\(/g;
  assert.equal(
    calls.slice(before).filter((c) => /^sfx\./.test(c.text)).length,
    (source.match(direct) || []).length,
    'incomplete direct call index in ' + path,
  );
}
for (const path of filesUnder('src')) if (path.endsWith('.ts') && !path.endsWith('.d.ts')) scan(path);
assert.ok(calls.length >= 300 && calls.some((r) => r.path === 'src/ropeBridges.ts'));
line();
line('## Source index');
line();
line(
  calls.filter((c) => c.text.startsWith('sfx.')).length +
    ' direct mixer calls among ' +
    calls.length +
    ' call sites and table entries. Counts include stop branches, helper layers and multiple uses of shared recordings. Dynamic expressions show the runtime choices. This is a static index, not a count of unique sounds or successful plays.',
);
let previous;
for (const { path, at, owner, text } of calls) {
  if (previous !== path) {
    line();
    line('### ' + path);
    line();
    table(['Line', 'Owner', 'Call']);
    previous = path;
  }
  row('[' + at + '](../' + path + '#L' + at + ')', q(owner), q(text));
}
const output = rows.join('\n') + '\n',
  dest = 'docs/PLAYER_SOUND_MAP.md';
if (process.argv.includes('--write')) writeFileSync(dest, output);
else assert.ok(read(dest) === output, 'stale sound map, review changes and run coverage.mjs --write');
console.log('PASS', {
  files: Object.keys(snapshot.files).length,
  ids: count,
  requests: soundRoutes.size,
  silent,
  sites: calls.length,
});
