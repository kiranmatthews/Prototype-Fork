import type {LevelEntry} from './level';
import {edgeGrindingFingerprint} from './edgeGrindingMigration';
import archive from './stockLevelArchive.json';

const levels=archive.levels as Record<string,Record<string,string[]>>;

/** Complete, exact historical releases only. IDs, both titles, every coordinate
 * and every current authoring field participate.
 * A deliberate editor save can pin a version with the existing author marker. */
export function isPublishedStockLevel(entry:LevelEntry):boolean {
  const data = entry.data;
  if (!data || data.edgeGrindingRevision === 1) return false;
  const signatures=levels[entry.id]?.[entry.name];
  if (!signatures) return false;
  if (signatures.includes(edgeGrindingFingerprint(data))) return true;
  const { components } = data;
  if (!Array.isArray(components) || !components.some(c => c?.t === 'mesh' && c.loopRadius !== undefined) ||
      components.some(c => c && typeof c === 'object' && 'loopRequired' in c)) return false;
  // Older stock courses wrote the same boolean on each riding loop. A cleaned
  // archive must still resolve to its current built-in after saving/reloading.
  return [false, true].some(loopRequired => {
    const historical = components.map(c => c?.t === 'mesh' && c.loopRadius !== undefined ? {...c, loopRequired} : c);
    return signatures.includes(edgeGrindingFingerprint({...data, components: historical}));
  });
}
