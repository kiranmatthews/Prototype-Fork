import { CAMPAIGN_LEVELS, campaignLevelById } from './campaign';
import { greyboxMenuEntry } from './greyboxLevels';
import type { LevelEntry } from './level';
import { BONUS_LEVEL_ENTRIES, authoredBonusLevel } from './levels/themed-bonuses';

// Use the authored bonus associations, including parents whose map/save keys
// have changed. Saved editor copies need not share the source data object.
const bonusIdByData = new Map(BONUS_LEVEL_ENTRIES.map(entry => [entry.data, entry.id]));
const bonusIds = new Set(BONUS_LEVEL_ENTRIES.map(entry => entry.id));

export interface DebugLevelMenuEntry extends LevelEntry {
  number?: number;
  parentId?: string;
}

/** Display names/order only: keep registry IDs, editor data and saves intact. */
export function debugLevelMenu(entries: readonly LevelEntry[]): DebugLevelMenuEntry[] {
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  const shown = new Set<string>();
  const rows: DebugLevelMenuEntry[] = [];
  let nextNumber = 1;
  const append = (entry: LevelEntry, name = campaignLevelById(entry.id)?.name ?? entry.name, number?: number): void => {
    if (shown.has(entry.id)) return;
    shown.add(entry.id);
    rows.push({ ...entry, name, number });
    const room = authoredBonusLevel(entry.id);
    const bonusId = room && bonusIdByData.get(room);
    const bonus = bonusId ? byId.get(bonusId) : undefined;
    if (bonus && !shown.has(bonus.id)) {
      shown.add(bonus.id);
      rows.push({ ...bonus, name: `${name} Bonus`, number, parentId: entry.id });
    }
  };

  for (const course of CAMPAIGN_LEVELS) {
    if (course.placeholder) continue;
    const entry = byId.get(course.levelId)
      ?? (course.fallbackLevelId ? byId.get(course.fallbackLevelId) : undefined);
    if (entry && !shown.has(entry.id)) append(entry, course.name, nextNumber++);
    // A course's grey box copy follows it, listed before its data is downloaded (main.ts
    // downloads it when it is picked).
    const greybox = greyboxMenuEntry(course.progressKey);
    if (greybox && !shown.has(greybox.id)) append(byId.get(greybox.id) ?? greybox, greybox.name);
    // A copy whose bonus room is a level of its own lists that room under it.
    if (greybox?.bonus && !shown.has(greybox.bonus.id)) {
      shown.add(greybox.bonus.id);
      rows.push({ ...(byId.get(greybox.bonus.id) ?? greybox.bonus), name: `${greybox.name} Bonus`, parentId: greybox.id });
    }
  }
  // Unmapped tools and custom courses follow the map in registry order, with
  // their authored bonuses beside them too. These unassigned rows have no number.
  for (const entry of entries) {
    if (!bonusIds.has(entry.id)) append(entry);
  }
  for (const entry of entries) {
    if (!shown.has(entry.id)) append(entry);
  }
  return rows;
}
