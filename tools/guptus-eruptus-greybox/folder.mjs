// The course's folder, and the flags of the command line.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
export const HERE = path.dirname(fileURLToPath(import.meta.url));
/** What is in a verse's file, in eight letters: fruit.json keeps it beside the fruit, to tell when that has grown old. */
const mark = file => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 8);
/**
 * Every verse of a folder (verses/, or a copy of it beside it), in the order of their names, each with its fruit. That hangs on the way he took:
 * play.mjs --fruit writes it into fruit.json from a clean ride. `stale`: the verse has been changed since.
 */
export async function openVerses(folder = path.join(HERE, 'verses')) {
  const dir = path.resolve(folder), files = readdirSync(dir).filter(f => /^\d\d-.*\.mjs$/.test(f)).sort(), list = path.join(dir, 'fruit.json'), fruit = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : {};
  return Promise.all(files.map(async f => { const key = f.slice(0, -4), file = path.join(dir, f), own = fruit[key]; return { key, file, fruit: own?.at, stale: own !== undefined && own.of !== mark(file), module: await import(pathToFileURL(file).href) }; }));
}
/** Puts the fruit of the verses in `hung` ({ key: [[x, y, z] ...] }) into fruit.json and leaves that of the others as it is. */
export function hangFruit(verses, hung, folder = path.join(HERE, 'verses')) {
  const to = path.join(path.resolve(folder), 'fruit.json'), old = existsSync(to) ? JSON.parse(readFileSync(to, 'utf8')) : {}, lines = verses.map(k => [k.key, hung[k.key] ? { of: mark(k.file), at: hung[k.key] } : old[k.key]]).filter(([, v]) => v);
  writeFileSync(to, `{\n${lines.map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`); return to;
}
export function flags(args = process.argv.slice(2)) {
  const text = (name, d) => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? d;
  return { args, file: args.find(a => !a.startsWith('--')), has: name => args.includes(`--${name}`), text, num: (name, d) => { const v = text(name); return v === undefined ? d : Number(v); } };
}
/** The verse a flag names by the beginning of its file: 03, or 03-the-short. */
export function sceneOf(plan, name, d) { if (name === undefined) return d; const i = plan.scenes.findIndex(k => k.key.startsWith(name)); if (i < 0) throw Error(`No scene ${name}`); return i; }
