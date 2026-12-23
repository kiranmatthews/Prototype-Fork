// Banana Bay (Grey Box), start to gate. Every place is a file in `places/`: its name, its piece of the spine and its parts. The whole spine is laid
// first, so a place stands where it belongs even when it is built alone; then each place puts its parts on it, `a` and `b` being where it begins and ends.
import { readdirSync, statSync } from 'node:fs';
import { Coast, levelOf, line } from './coast.mjs';
const DIR = new URL('./places/', import.meta.url);

/** Small still shapes of one colour that lie near each other in one place (foam, bones, flags) become one part: a third fewer things to draw and to scroll past. */
function fuse(list, reach = 45) {
  const open = new Map(), out = [];
  for (const c of list) {
    if (c.t !== 'mesh' || c.solid !== false || c.materialStyle || c.swimDepth || c.invisible || (c.opacity ?? 1) < 1 && c.nm !== 'foam') { out.push(c); continue; }
    const { p, vertices, indices, colors, ...rest } = c, key = JSON.stringify([rest, !!colors]), mates = open.get(key) ?? [], mate = mates.find(q => Math.hypot(q.p[0] - p[0], q.p[2] - p[2]) < reach && q.vertices.length < 9000);
    if (!mate) { const own = { ...c, vertices: [...vertices], indices: [...indices], ...(colors ? { colors: [...colors] } : {}) }; mates.push(own); open.set(key, mates); out.push(own); continue; }
    const n = mate.vertices.length / 3; for (let i = 0; i < vertices.length; i++) mate.vertices.push(Math.round((vertices[i] + p[i % 3] - mate.p[i % 3]) * 1000) / 1000); for (const i of indices) mate.indices.push(i + n); if (colors) mate.colors.push(...colors);
  }
  return out;
}

/** Builds the level: all of it, or only the places numbered in `only` (those in `after` are there to be looked at: nobody plays them, and one that does not build is left out). */
export async function buildLayout({ only, after = [], say = console.warn } = {}) {
  const k = new Coast(), places = [], now = n => !only || only.includes(n) || after.includes(n);
  for (const f of readdirSync(DIR).filter(f => /^\d+-.*\.mjs$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b))) places.push({ n: parseInt(f), f, ...(await import(`${new URL(f, DIR).href}?v=${statSync(new URL(f, DIR)).mtimeMs}`)).default });
  for (const q of places) {
    let open = false; q.from = k.S;
    for (const [len, turn, door] of q.spine) { // (a piece of the spine with a name is a door between two places: a section of its own)
      if (door) { k.section(`${q.id}-door${k.sections.length}`, door); open = false; } else if (!open) { k.section(k.sections.some(v => v.id === q.id) ? `${q.id}-${k.sections.length}` : q.id, q.name); q.group ??= k.group; open = true; }
      k.go(len, turn);
    }
    q.group ??= k.group; q.to = k.S;
  }
  for (const q of places) {
    if (!now(q.n)) continue;
    const mark = ['components', 'lane', 'route', 'sides'].map(v => [v, k[v].length]); k.group = q.group; k.seed = q.n * 1000 + 1;
    try { q.parts(k, q.from, q.to); q.route?.(k, q.from, q.to); if (after.includes(q.n)) k.route.length = mark[2][1], k.sides.length = mark[3][1]; }
    catch (e) { if (!after.includes(q.n)) throw e; say(`(${q.f} does not build just now: ${e.message})`); for (const [v, n] of mark) k[v].length = n; }
  }
  { k.group = 97; k.groups.push({ id: 97, nm: 'The land behind the cliffs', editorOnly: true }); const at = i => places.flatMap(q => [[q.from + 14, (q.land ?? [46, 12])[i]], [q.to - 14, (q.land ?? [46, 12])[i]]]); k.mainland({ out: at(0), high: at(1) }); } // (`land`: how far off and how high it is beside a place)
  const mine = places.filter(q => !only || only.includes(q.n)), first = mine[0].from, last = mine.at(-1).to, Y = line([...k.lane].sort((a, b) => a[0] - b[0]));
  if (!k.components.some(c => c.t === 'gate')) k.add({ t: 'gate', p: k.p(last - 2, 0, Y(last - 2)), yaw: k.yaw(last - 2), nm: 'trial gate' });
  k.components = fuse(k.components); const level = levelOf(k, { spawn: first ? k.p(first + 1, 0, Y(first + 1) + .6) : k.start ?? k.p(2, 0, Y(2) + .6) });
  return { level, kit: k, places, from: first, to: last, course: { nodes: k.nodes, S: k.S, lane: k.lane, route: k.route, sections: k.sections, sides: k.sides } };
}
