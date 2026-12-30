// The real game in Node: its Level and Player, bundled once and kept in the
// system's temp folder until a file under src/ changes. Opening it this way takes
// about a second; through Vite's SSR loader (tools/jungle-cup-harness.mjs) it is
// twenty. The code that runs is the same.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';
import ts from 'typescript';

const HOME = fileURLToPath(new URL('../../', import.meta.url));
/** The checkout whose game is played: GUPTUS_ROOT=<path> plays the src/ of another worktree. Packages and art still come from this one. */
export const ROOT = path.resolve(process.env.GUPTUS_ROOT ?? HOME);
export const LEVEL_ID = 'guptus-eruptus-greybox';

const modules = {
  level: 'level', player: 'player', tuning: 'tuning', replay: 'replay', cameraViews: 'cameraViews', kiteRoute: 'kiteRoute',
  scheme: 'gameplayAnimationScheme', runtime: 'characterAnimationRuntime', animation: 'animation/index', sources: 'levelSources',
};
// In Node the toolkit pulls in every campaign course as it loads, and building those is what takes the time. A grey box asks
// them for one thing only: how many boxes its bonus room holds.
const uncounted = ['metal', 'metalbounce', 'bang', 'nitrobang'];
let room;
const countRoom = () => room?.components.filter(c => c.t === 'outline' || c.t === 'crate' && !uncounted.includes(c.kind ?? 'wood')).length ?? 0;

/** The room behind the course's bonus pad, a file of its own: its boxes count toward the level's total. */
export const bonusRoom = () => JSON.parse(readFileSync(path.join(ROOT, `src/levels/${LEVEL_ID}-bonus.json`), 'utf8'));

/** Changes whenever a source file does: names, sizes and times are enough. */
function sourceKey() {
  const hash = createHash('sha256').update(ROOT).update(readFileSync(fileURLToPath(import.meta.url)));
  const walk = dir => { for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file); else if (!/-greybox.*\.json$/.test(entry.name)) { const s = statSync(file); hash.update(file + s.size + ':' + s.mtimeMs); }
  } };
  walk(path.join(ROOT, 'src'));
  return hash.digest('hex').slice(0, 16);
}

async function bundle() {
  const folder = path.join(tmpdir(), 'guptus-game'), file = path.join(folder, sourceKey() + '.mjs');
  if (existsSync(file)) return file;
  mkdirSync(folder, { recursive: true });
  for (const old of readdirSync(folder)) if (Date.now() - statSync(path.join(folder, old)).mtimeMs > 864e5) rmSync(path.join(folder, old));
  const began = performance.now(), draft = file.replace('.mjs', `.${process.pid}.mjs`);
  const found = a => a.path[0] === '.' ? path.resolve(a.resolveDir, a.path.replace(/\?.*$/, '')) : path.join(HOME, 'node_modules', a.path.replace(/\?.*$/, ''));
  await build({
    absWorkingDir: ROOT, nodePaths: [path.join(HOME, 'node_modules')], bundle: true, format: 'esm', platform: 'node', target: 'node22', mainFields: ['module', 'main'], outfile: draft, logLevel: 'error',
    stdin: { resolveDir: ROOT, loader: 'ts', contents: `export * as THREE from 'three';\n` + Object.entries(modules).map(([name, at]) => `export * as ${name} from './src/${at}.ts';`).join('\n') },
    define: { 'import.meta.env': JSON.stringify({ SSR: true, DEV: true, PROD: false, BASE_URL: '/' }), __BUILD_TAG__: '"node"', __BUILD_CHANNEL__: '"node"' },
    plugins: [{ name: 'as Vite serves it', setup(b) {
      b.onResolve({ filter: /^#level-sources$/ }, () => ({ path: path.join(ROOT, 'src/levelSources.ts') }));
      b.onResolve({ filter: /\?(raw|url|inline)$/ }, a => ({ path: found(a), namespace: a.path.replace(/^.*\?/, '') }));
      b.onLoad({ filter: /./, namespace: 'raw' }, a => ({ contents: readFileSync(a.path, 'utf8'), loader: 'text' }));
      b.onLoad({ filter: /./, namespace: 'url' }, a => ({ contents: `export default ${JSON.stringify('/' + path.relative(ROOT, a.path))}` }));
      b.onLoad({ filter: /./, namespace: 'inline' }, () => ({ contents: 'export default ""' }));
      b.onLoad({ filter: /\.css$/ }, () => ({ contents: '' }));
      b.onLoad({ filter: /[\\/]src[\\/].*\.ts$/ }, a => ({ loader: 'ts',
        contents: readFileSync(a.path, 'utf8').replaceAll('import.meta.url', JSON.stringify(pathToFileURL(a.path).href)) }));
    } }],
  });
  renameSync(draft, file);
  console.log(`(bundled the game for Node in ${((performance.now() - began) / 1000).toFixed(1)} s)`);
  return file;
}

/** The headless page the repository's own tests use, taken from where they keep it. */
function page() {
  const fixture = readFileSync(path.join(HOME, 'tools/test-campaign-death-flow.mjs'), 'utf8');
  const ast = ts.createSourceFile('fixture.mjs', fixture, ts.ScriptTarget.Latest, true);
  const dom = ast.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === 'installHeadlessDom');
  new Function('noop', dom.getText(ast) + '; installHeadlessDom();')(() => {});
  const root = globalThis.document?.documentElement;
  if (root) { root.style ??= {}; root.style.setProperty ??= () => {}; }
}

/** No art is fetched here, and the loaders say so once for every crate, some of them after the run is over. */
let hushed = false;
function hush() {
  if (hushed) return;
  hushed = true;
  for (const key of ['warn', 'error']) {
    const log = console[key];
    console[key] = (...items) => { if (!/Failed to parse URL|GLB|fetch|procedural|sculpt could not load|failed/i.test(String(items[0]))) log(...items); };
  }
}

/** What the level check has against a file: each part, and each entry of its head, tried on its own. */
function faults({ normalizeCustomLevelData: check }, data) {
  const base = { v: 1, name: 'x', spawn: [0, 1, 0], killY: -10, components: [{ t: 'platform', p: [0, 0, 0], s: [4, 1, 4] }, { t: 'gate', p: [0, 1, 0] }] }, ok = d => { try { return !!check(structuredClone(d)); } catch { return false; } }, { components, groups, ...head } = data, short = v => JSON.stringify(v).slice(0, 260);
  const out = [...Object.entries(head).filter(([k, v]) => !ok({ ...base, ...(k === 'kiteRoute' ? { kiteTow: true } : {}), [k]: v })).map(([k, v]) => `  ${k}: ${short(v)}`), ...components.filter(c => !ok({ ...base, groups, components: [...base.components, c] })).map(c => `  ${short(c)}`)];
  return out.length ? out : ['  no part of it alone; so it is how they go together: too many of them, two gates, or a group that is missing'];
}

/**
 * Runs `play` with the real game holding one level. `data` is level JSON; `bonus`, when given, is registered as
 * its bonus room first, as the game does, so that boxes count the same.
 */
export async function withGame(data, play, { id = LEVEL_ID, bonus } = {}) {
  page();
  hush();
  const game = await import(pathToFileURL(await bundle()).href), { THREE } = game, waste = [];
  let level;
  try {
    const source = game.level.normalizeCustomLevelData(structuredClone(data));
    if (!source) throw Error(`The level check refuses this file:\n${faults(game.level, data).join('\n')}`);
    room = bonus;
    if (!game.sources.levelSourcesLoaded()) game.sources.attachLevelSources({ BUILTIN_LEVELS: [], PUZZLE_LEVELS: [], RUMBLEWATER_RUN_LEVEL: { name: '' }, bonusCrateCount: countRoom });
    // The rider the game draws: his posed body decides some contacts, so the plain controller is not quite him.
    const [jak, skate] = ['jak', 'skate'].map(name => JSON.parse(gunzipSync(readFileSync(path.join(HOME, `public/motion-study/${name}/motion.json.gz`)))));
    const ink = new THREE.Texture(), scene = new THREE.Scene();
    class Rider extends game.player.Player {
      constructor(scene) {
        super(scene);
        const rig = game.animation.RigBinding.fromSculptRuntime(this.animationRig.root).definition;
        this.animationRuntime = game.runtime.createCharacterAnimationRuntime(this,
          game.scheme.gameplayAnimationDocument(game.animation.createPlayerStarterAnimationSuite(rig), rig, jak));
        waste.push(this.animationRuntime, new game.scheme.GameplayAnimationPresentation(this, scene, { jak, skate, ink }));
      }
    }
    waste.push(ink);
    level = new game.level.Level(scene, { id, name: data.name, data });
    scene.updateMatrixWorld(true);
    const player = new Rider(scene);
    await play({ ...game, game, scene, level, player, CONST: game.tuning.CONST, TUNING: game.tuning.TUNING });
  } finally {
    for (const item of waste.reverse()) item.dispose();
    level?.dispose();
  }
}
