// node tools/enemies/measure-courses.mjs > /tmp/enemy-courses.md
// Read the active campaign sources only. No editor saves, archives or bonus rooms.
import { withSkateRuntime } from '../jungle-cup-harness.mjs';

function median(values) {
  if (!values.length) return '—';
  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  const value = values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
  return Number(value.toFixed(3));
}

const levelEntry = { id:'start', name:'Start', data:{ v:1, name:'Start', spawn:[0,.1,3], killY:-12,
  components:[{t:'platform',p:[0,-.5,0],s:[8,1,12]},{t:'gate',p:[0,0,-4]}] } };
const vitePlugins = [{ name:'measure-courses', config:()=>({
  cacheDir:'node_modules/.vite-measure-courses', publicDir:false,
  // Keep the large course files as JSON until runtime.
  json:{stringify:true},
  server:{hmr:false,ws:false}, optimizeDeps:{noDiscovery:true,include:[]},
}) }];

await withSkateRuntime(async ({server}) => {
  const { courses:campaign, coursePlacements } = await server.ssrLoadModule('/src/enemies/coursePlacements.ts');
  const { ENEMY_ROSTER } = await server.ssrLoadModule('/src/enemies/catalog.ts');

  const courses = [], placements = [];
  let grindosauri = 0;
  for (const {levelId, name} of campaign) {
    const components = await coursePlacements(levelId);
    const enemies = components.filter(c => c.t === 'enemy');
    const movingRails = components.filter(c => c.t === 'grindosaurus').length;
    courses.push({levelId, name, count:enemies.length, movingRails});
    grindosauri += movingRails;
    for (const {foe = 'grunt', range, speed, wake} of enemies) {
      const role = ENEMY_ROSTER[foe];
      // Level.enemy collapses a stationary post's patrol even when a range was saved.
      placements.push({levelId, foe, range:role.movement === 'post' ? 0 : range ?? role.range,
        speed:speed ?? role.speed, wake});
    }
  }

  const groups = Object.entries(Object.groupBy(placements, p => p.foe));
  groups.sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'en'));
  const occupied = courses.filter(c => c.count).length;
  console.log(`${placements.length} enemies of ${groups.length} kinds across ${occupied} of ${courses.length} active courses. ${grindosauri} grindosauri counted separately.\n`);
  console.log('Medians include placement defaults. Range is the movement half-span or radius. Wake includes only placements with a wake distance.\n');
  console.log('| Enemy | Placements | Courses | Range (m) | Speed (m/s) | Wake (m) | With wake |');
  console.log('|---|---:|---:|---:|---:|---:|---:|');
  for (const [foe, rows] of groups) {
    const count = new Set(rows.map(p => p.levelId)).size;
    const range = median(rows.map(p => p.range)), speed = median(rows.map(p => p.speed));
    const wakes = rows.map(p => p.wake).filter(Number.isFinite);
    console.log(`| ${foe} | ${rows.length} | ${count} | ${range} | ${speed} | ${median(wakes)} | ${wakes.length} |`);
  }
  console.log('\nThe seven corridor presets use the moving subset, with both range and speed above zero.\n');
  const { corridorLane } = await server.ssrLoadModule('/src/enemies/corridor.ts');
  console.log('| Enemy | Moving | Median range (m) | Median speed (m/s) | New range (m) | New speed (m/s) |');
  console.log('|---|---:|---:|---:|---:|---:|');
  for (const [foe, rows] of groups) {
    const preset = corridorLane(foe), role = ENEMY_ROSTER[foe];
    if (preset.range === role.range && preset.speed === role.speed) continue;
    const moving = rows.filter(p => p.range > 0 && p.speed > 0);
    console.log(`| ${foe} | ${moving.length} | ${median(moving.map(p=>p.range))} | ${median(moving.map(p=>p.speed))} | ${preset.range} | ${preset.speed} |`);
  }
  console.log('\n| Course | Level ID | Enemies | Grindosauri |');
  console.log('|---|---|---:|---:|');
  for (const {name, levelId, count, movingRails} of courses)
    console.log(`| ${name} | \`${levelId}\` | ${count} | ${movingRails} |`);
}, {levelEntry, vitePlugins});
