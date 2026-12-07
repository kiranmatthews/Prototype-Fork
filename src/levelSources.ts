// The built-in level sources, attached on demand.
//
// The toolkit (level.ts) and the presentation of individual built-ins read the
// main game's level sources through this slot instead of importing them, so a
// page that only needs the toolkit, such as the Shopify fork's BoneMan runtime,
// never downloads or builds every level. builtinLevels.ts attaches the sources
// as it evaluates:
//  - the main game imports it before anything reads the registry;
//  - any other page can load it when it wants the levels, with
//    `await import('./builtinLevels')`;
//  - in Node, the `#level-sources` import that every reader carries resolves
//    to builtinLevels.ts (see "imports" in package.json), so tools that load
//    the toolkit through Vite's SSR loader keep the complete registry. In a
//    browser or a browser bundle the same import resolves back to this module
//    and does nothing.
import type { LevelSources } from './builtinLevels';
export type { LevelSources } from './builtinLevels';

let attached: LevelSources | null = null;
const waiting: ((sources: LevelSources) => void)[] = [];

/** Run once by builtinLevels.ts; readers waiting for the sources run now. */
export function attachLevelSources(sources: LevelSources): void {
  if (attached) {
    if (attached !== sources) throw new Error('The built-in level sources were attached twice.');
    return;
  }
  attached = sources;
  for (const callback of waiting.splice(0)) callback(sources);
}

/** True once this page has the built-in level sources. */
export function levelSourcesLoaded(): boolean {
  return attached !== null;
}

/** The built-in level sources. A page that only imports the toolkit has none. */
export function levelSources(): LevelSources {
  if (!attached)
    throw new Error('This page has not loaded the built-in level sources: import src/builtinLevels.ts, or await import() it, before reading built-in levels.');
  return attached;
}

/** Calls back once the sources are attached, at once if they already are. */
export function onLevelSources(callback: (sources: LevelSources) => void): void {
  if (attached) callback(attached);
  else waiting.push(callback);
}
