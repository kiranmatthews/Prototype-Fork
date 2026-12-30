// Puts a course together from its sections. Runs in Node and in the page.
//
// A course is a folder: settings.mjs, and one module per section named NN-name.mjs. A section module exports
//   lay(line)      its stretch of the middle line: line.go(…).arc(…).step(…).mark('lip')
//   draw(site)     everything that stands there, in its own editor group (default export works too)
//   legs           its pilot legs, or they stand beside it in NN-name.pilot.mjs
//   title          what the editor calls its group
import { Course } from '../ripcord-river-greybox/kit.mjs';
import { Line, Site, Pulse, COLOURS, clamp, n2, range, slim } from './kit.mjs';

/**
 * The line of the whole course, and where each section begins on it. With `anchor: { section: '04', x, z }` in the settings the start gives way: the
 * course is moved so that this section begins at that world point, and whatever is changed before it leaves everything after it where it stands.
 */
export function survey(modules, settings = {}) {
  const { anchor, start } = settings; if (!anchor) return lay(modules, settings);
  const first = lay(modules, settings), { from } = first.sections.find(s => s.key.startsWith(anchor.section)), p = first.line.plan.at(from);
  return lay(modules, { ...settings, start: { ...start, x: (start?.x ?? 0) + anchor.x - p.x, z: (start?.z ?? 0) + anchor.z - p.z } });
}
function lay(modules, settings) {
  const line = new Line(settings.start), sections = [];
  modules.forEach(({ key, module }, i) => {
    const from = line.origin = line.length; line.scope = `${key}/`; module.lay?.(line);
    sections.push({ id: i + 1, key, title: module.title ?? key.replace(/^\d+-/, '').replaceAll('-', ' '), from, to: line.length, module });
  });
  return { line, sections, pulse: new Pulse(settings.bar, settings.beats), colours: { ...COLOURS, ...settings.colours } };
}

/** The whole level as data. `only` draws part of it, on the same ground: the rest of the line is left empty. */
export function assemble(modules, settings = {}, { only } = {}) {
  const plan = survey(modules, settings), { line, sections, pulse, colours } = plan, course = new Course(line.plan, line.relief), extra = {};
  const drawn = sections.filter(s => !only || only.some(k => s.key.startsWith(k)));
  if (!drawn.length) throw Error(`No section matches ${only}`);
  for (const section of drawn) {
    const site = new Site({ line, course, id: section.id, name: section.key, from: section.from, pulse, colours, extra });
    (section.module.draw ?? section.module.default)?.(site, plan);
  }
  course.finish();
  const parts = course.out.map(slim), end = drawn.at(-1), put = (s, u, up) => { const [x, y, z] = line.world(clamp(s, 0, line.length), u); return [n2(x), n2(y + up), n2(z)]; };
  // The lane that the camera and the stick follow: a point every 8 m, every 3 on a bend, on both lips of a riser. None
  // where a kite leads him (`lane.skip`), but for 15 m at either end: so the picture already looks down the way he will fly, and at the end down the way he goes on.
  const node = settings.lane ?? {}, lane = [], led = sections.filter(q => (node.skip ?? []).some(k => q.key.startsWith(k))).reduce((list, q) => { if (list.at(-1)?.[1] === q.from) list.at(-1)[1] = q.to; else list.push([q.from, q.to]); return list; }, []), free = s => led.some(([a, b]) => s > a + 15.01 && s < b - 15.01);
  for (let s = 0; s <= line.length;) { lane.push(s); const h = line.plan.at(s).h, turning = Math.abs(line.plan.at(Math.min(line.length, s + 4)).h - h) > .5; s += turning ? node.bend ?? 3 : node.straight ?? 8; }
  if (line.length - lane.at(-1) > 1) lane.push(line.length); else lane[lane.length - 1] = line.length;
  const at = s => sections.findLast(k => s >= k.from)?.id ?? 1;
  parts.push(...lane.filter(s => !free(s)).map(s => ({ t: 'camnode', nm: 'Travel line', p: put(s, 0, node.lift ?? 0), radius: 0, grp: at(s) })));
  if (!parts.some(k => k.t === 'gate')) parts.push({ t: 'gate', nm: 'Stand-in gate', p: put(end.to - 4, 0, 0), yaw: n2(-line.plan.at(end.to - 4).h), grp: end.id });
  const low = Math.min(...range(0, line.length, 2).map(s => line.h(s)), ...parts.filter(k => ['platform', 'mesh', 'mover', 'phasepad'].includes(k.t) && k.solid !== false).map(k => k.p[1]));
  // Numbered as the guide and the map number them, so that whoever opens the editor finds them.
  parts.filter(k => k.t === 'checkpoint').forEach((k, i) => { const own = k.nm.replace(/^Checkpoint · /, ''), home = sections.find(s => s.key === own); k.nm = `Checkpoint ${i + 1} · ${home ? home.title : own.replace(/^./, a => a.toUpperCase())}`; });
  const level = { v: 1, crateLayoutRevision: 1, name: 'Trial course', spawn: put(settings.spawn ?? 3, 0, .15), startWarpPad: false, killY: Math.floor(low - 30), ...settings.head, ...extra,
    groups: sections.map(s => ({ id: s.id, nm: `${String(s.id).padStart(2, '0')} · ${s.title}`, editorOnly: true })), components: parts };
  if (only) level.spawn = put(drawn[0].from + (settings.spawn ?? 3), 0, .15);
  return { ...plan, level };
}

/** One component to a line. */
export function print(level) {
  const { components, ...head } = level;
  return `${JSON.stringify(head).slice(0, -1)},"components":[\n${components.map(c => JSON.stringify(c)).join(',\n')}\n]}\n`;
}
