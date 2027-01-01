import { CAMPAIGN_LEVELS } from './campaign';
import { greyboxMenuEntry } from './greyboxLevels';
import type { LevelEntry } from './level';
import { BONUS_LEVEL_ENTRIES, authoredBonusLevel } from './levels/themed-bonuses';

const bonusIdByData = new Map(BONUS_LEVEL_ENTRIES.map(entry => [entry.data, entry.id]));
const bonusIds = new Set(BONUS_LEVEL_ENTRIES.map(entry => entry.id));

export interface DebugLevelMenuEntry extends LevelEntry {
  number?: number;
  parentId?: string;
}

/** Current courses and rooms in map order, then tools and custom courses,
 * then the previous layouts. Downloading a source never changes this order. */
export function debugLevelMenu(entries: readonly LevelEntry[]): DebugLevelMenuEntry[] {
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  const shown = new Set<string>();
  const rows: DebugLevelMenuEntry[] = [];
  const originals: DebugLevelMenuEntry[] = [];
  let nextNumber = 1;

  function append(list: DebugLevelMenuEntry[], id: string, name: string, number?: number, parentId?: string) {
    if (shown.has(id)) return;
    shown.add(id);
    list.push({ ...byId.get(id), id, name, number, parentId });
  }
  function roomId(id: string) {
    const data = authoredBonusLevel(id);
    return data && bonusIdByData.get(data);
  }

  for (const course of CAMPAIGN_LEVELS) {
    if (course.placeholder) continue;
    const source = greyboxMenuEntry(course.progressKey);
    const id = course.levelId;
    const number = nextNumber++;
    append(rows, id, course.name, number);
    const room = source?.bonus?.id ?? roomId(id);
    if (room) append(rows, room, `${course.name} Bonus`, number, id);

    const original = course.original;
    if (original) {
      append(originals, original.levelId, `${original.name}-old version`);
      const oldRoom = roomId(original.levelId);
      if (oldRoom) append(originals, oldRoom, `${original.name} Bonus-old version`, undefined, original.levelId);
    }
    for (const archive of source?.archives ?? []) append(originals, archive.id, archive.name);
  }
  for (const entry of entries) {
    if (shown.has(entry.id) || bonusIds.has(entry.id)) continue;
    append(rows, entry.id, entry.name);
    const room = roomId(entry.id);
    if (room) append(rows, room, `${entry.name} Bonus`, undefined, entry.id);
  }
  for (const entry of entries) append(rows, entry.id, entry.name);
  return rows.concat(originals);
}
