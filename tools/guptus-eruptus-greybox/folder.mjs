// Finds a course's modules on disk: `sections` (the real course) or any other folder, by path or by its name in here.
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
export const HERE = fileURLToPath(new URL('./', import.meta.url));

export async function openCourse(name = 'sections') {
  const folder = [path.join(HERE, name), path.resolve(name)].find(p => existsSync(p)); if (!folder) throw Error(`No course folder "${name}"`);
  const files = readdirSync(folder).filter(f => /^\d\d-[\w-]+\.mjs$/.test(f)).sort(), load = file => import(pathToFileURL(path.join(folder, file)).href);
  const modules = await Promise.all(files.map(async file => { const key = file.slice(0, -4), beside = `${key}.pilot.mjs`; return { key, module: await load(file), legs: existsSync(path.join(folder, beside)) ? (await load(beside)).legs : undefined }; }));
  return { folder, files, modules, settings: existsSync(path.join(folder, 'settings.mjs')) ? (await load('settings.mjs')).default : {} };
}

export const flags = (args = process.argv.slice(2)) => ({
  file: args.find(a => !a.startsWith('--')), has: name => args.includes(`--${name}`),
  text: (name, d) => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? d,
  num: (name, d) => { const v = args.find(a => a.startsWith(`--${name}=`)); return v === undefined ? d : Number(v.slice(name.length + 3)); },
});
