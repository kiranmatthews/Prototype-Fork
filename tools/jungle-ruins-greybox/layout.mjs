// Jungle Ruins (Grey Box): the whole course, place by place. Each file in places/ builds one place between its two agreed
// ends (`PLACES`), so a place can be reworked without moving its neighbours.
import { readdirSync } from 'node:fs';
import { Course } from './kit.mjs';
import { scenery } from './scenery.mjs';
import { closeCoveredEdges } from './audit.mjs';
/** Where every place starts and ends: [x, floor y, z] and heading. The end of one is the start of the next. */
export const PLACES = [
  { id: 'tide-gate', name: 'Tide Gate', from: [0, 2, 6], heading: 'N' },
  { id: 'pillar-ravine', name: 'Pillar Ravine', from: [-37, 4, -189], heading: 'N' },
  { id: 'gate-shrine', name: 'Gate Shrine', from: [8, 9, -360], heading: 'N' },
  { id: 'ruined-streets', name: 'Ruined Streets', from: [70, 8, -535], heading: 'E' },
  { id: 'net-wall', name: 'Net Wall', from: [50, 8, -655], heading: 'N' },
  { id: 'rampart', name: 'Rampart', from: [72, 36, -710], heading: 'E' },
  { id: 'serpent-rails', name: 'Serpent Rails', from: [148, 34, -880], heading: 'N' },
  { id: 'sunken-plaza', name: 'Sunken Plaza', from: [-24, 0, -930], heading: 'S' },
  { id: 'temple-face', name: 'Great Temple: stair and face', from: [60, 0, -790], heading: 'N' },
  { id: 'temple-crown', name: 'Great Temple: heart, back and crown', from: [60, 38, -853], heading: 'N' },
  { id: 'sun-rail', name: 'Sun Rail', from: [60, 84, -872], heading: 'S' },
  { id: 'high-causeway', name: 'High Causeway', from: [205, 30, -500], heading: 'S' },
  { id: 'sea-wall', name: 'Sea Wall and Home Gate', from: [112, 13, -20], heading: 'S' },
];
export const META = {
  v: 1, name: 'Jungle Ruins (Grey Box)', spawn: [0, 2.02, 6], startWarpPad: false, killY: -40, sky: 'day', jungleDepthFade: false, jungleStyle: 'greybox', batchedBlocks: true, keepPlayFog: true,
  cameraRig: { camDist: 9.6, camHeight: 5.3, camPitch: 15.5, camFov: 59 }, cameraLookAhead: 8, cameraAirLift: .5, fallRecoveryDrop: 22, relicTime: 480, crateLayoutRevision: 1,
  atmosphere: { backdrop: 'fog', fallbackRidges: false, fallbackTop: '#bcd2e2', fallbackBottom: '#e3eaee', fallbackFog: '#d3dde4', fogEnabled: true, fogNear: 260, fogFar: 1700, fogColor: '#d3dde4',
    ambientSky: '#e2ebf0', ambientGround: '#8d8578', ambientIntensity: 1.25, sunDirection: [.42, .82, .3], sunColor: '#fff6e6', sunIntensity: 2, fillColor: '#d9dde3', fillIntensity: .42, shadowStrength: .85, drawDistance: 1700 },
};
/** The game gives fruit its six shapes in turn, in the order of the list, and draws those of one shape in one 16 x 12 x 16 m cell together.
 * Here the fruit swap places in the list until neighbours share a shape: the same course for far fewer draws. */
function dealFruit(components, shapes = 6) {
  const slots = components.flatMap((c, i) => c.t === 'wumpa' ? [i] : []), cells = new Map(), hands = Array.from({ length: shapes }, () => []);
  for (const i of slots) { const c = components[i], key = [16, 12, 16].map((w, axis) => Math.floor(c.p[axis] / w)).join(); cells.set(key, [...cells.get(key) ?? [], c]); }
  const room = hand => Math.ceil((slots.length - hands.indexOf(hand)) / shapes) - hand.length;
  for (const cell of cells.values()) while (cell.length) { const hand = hands.reduce((a, b) => room(b) > room(a) ? b : a); hand.push(...cell.splice(0, room(hand))); }
  slots.forEach((i, k) => { components[i] = hands[k % shapes][Math.floor(k / shapes)]; });
}
/** Builds the course, or only the places named in `only` (then each missing neighbour is a plain pad to stand on). loose: a place that fails to build is left out. */
export async function buildLayout({ only = null, loose = false } = {}) {
  const course = new Course(), have = new Set(readdirSync(new URL('./places/', import.meta.url)).filter(f => f.endsWith('.mjs')).map(f => f.slice(0, -4)));
  for (const [i, place] of PLACES.entries()) {
    course.section(place.id, place.name); const s = course.sections.at(-1); Object.assign(s, { start: place.from, heading: { N: [0, 0, -1], E: [1, 0, 0], S: [0, 0, 1], W: [-1, 0, 0] }[place.heading] });
    const leg = course.leg(...place.from, place.heading), wanted = !only || only.includes(place.id);
    if (wanted && have.has(place.id)) {
      const n = course.components.length, k = course.lane.length, m = course.route.length;
      try { const mod = await import(`./places/${place.id}.mjs`); mod.build(course, leg, PLACES[i + 1] ?? null); }
      catch (e) { if (!loose || only?.includes(place.id)) throw e; course.components.length = n; course.lane.length = k; course.route.length = m; course.side = null; console.error(`left out ${place.id}: ${e.message}`); leg.floor(0, 14, 10, 0, { nm: 'stand-in' }); leg.cam(0); leg.cam(12); }
    }
    else { if (!only || only.includes(PLACES[i - 1]?.id)) leg.floor(0, 14, 10, 0, { nm: 'stand-in' }); leg.cam(0); leg.cam(12); }
  }
  if (!course.components.some(c => c.t === 'gate')) { const e = course.lane.at(-1).p; course.add({ t: 'gate', p: [e[0], e[1], e[2]] }); }
  if (!only || have.has('sea')) if (have.has('sea')) { course.grp = 98; course.groups.push({ id: 98, nm: 'Sea, island and green gem', editorOnly: true }); course.sections.push({ id: 'sea', name: 'Sea' }); (await import('./places/sea.mjs')).build(course); }
  if (!only) { course.grp = 97; course.groups.push({ id: 97, nm: 'Jungle between the places', editorOnly: true }); course.sections.push({ id: 'jungle', name: 'Jungle' }); scenery(course); }
  closeCoveredEdges(course.components, course.lane);
  dealFruit(course.components);
  course.groups.push({ id: 99, nm: 'Camera lane', editorOnly: true });
  const start = only ? course.sections.find(s => s.id === only[0])?.start : null;
  const data = { ...META, ...(start && only[0] !== 'tide-gate' ? { spawn: [start[0], start[1] + .02, start[2]] } : {}), groups: course.groups, components: [...course.components, ...course.lane.map(({ radius, ...c }) => radius ? { ...c, radius } : c)] };
  return { data, course };
}
