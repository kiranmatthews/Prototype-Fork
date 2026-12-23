// Writes the course. node tools/ripcord-river-greybox/build.mjs [out.json] [--sections=throat,stair]
import { writeFileSync } from 'node:fs';
import { buildCourse, SECTIONS } from './course.mjs';
const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--')), only = args.find(a => a.startsWith('--sections='))?.slice(11).split(',');
const { level, S, plan } = buildCourse(only ? SECTIONS.filter(s => only.includes(s.key)) : SECTIONS);
const { components, ...head } = level, text = `${JSON.stringify(head).slice(0, -1)},"components":[\n${components.map(c => JSON.stringify(c)).join(',\n')}\n]}\n`;
JSON.parse(text); writeFileSync(file, text);
const kinds = {}; let vertices = 0; for (const c of components) { kinds[c.t] = (kinds[c.t] ?? 0) + 1; vertices += (c.vertices?.length ?? 0) / 3; }
console.log(`${file}: ${components.length} components, ${vertices} vertices, ${(text.length / 1e6).toFixed(2)} MB, ${plan.length} m`, JSON.stringify(S), JSON.stringify(kinds));
