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

type GreyboxMenuEntry = NonNullable<ReturnType<typeof greyboxMenuEntry>>;

/** Display names/order only: keep registry IDs, editor data and saves intact. */
export function debugLevelMenu(entries: readonly LevelEntry[]): DebugLevelMenuEntry[] {
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  const shown = new Set<string>();
  const rows: DebugLevelMenuEntry[] = [];
  let nextNumber = 1;
  // A grey box copy and its own bonus room are listed before their data is downloaded (main.ts
  // downloads the copy when either is picked).
  const appendCopy = (copy: GreyboxMenuEntry): void => {
    for (const { id, name } of [copy, ...copy.archives]) {
      if (shown.has(id)) continue;
      shown.add(id);
      rows.push({ ...(byId.get(id) ?? { id }), name });
    }
  };
  const appendCopyRoom = (copy: GreyboxMenuEntry): void => {
    const room = copy.bonus;
    if (!room || shown.has(room.id)) return;
    shown.add(room.id);
    rows.push({ ...(byId.get(room.id) ?? { id: room.id }), name: `${copy.name} Bonus`, parentId: copy.id });
  };
  // Each grey box row sits right below its original: the course, its copy (and what that slot held
  // before), the course's bonus room, then the copy's bonus room.
  const append = (entry: LevelEntry, name = campaignLevelById(entry.id)?.name ?? entry.name, number?: number,
    copy: GreyboxMenuEntry | null = null): void => {
    if (shown.has(entry.id)) return;
    shown.add(entry.id);
    rows.push({ ...entry, name, number });
    if (copy) appendCopy(copy);
    const room = authoredBonusLevel(entry.id);
    const bonusId = room && bonusIdByData.get(room);
    const bonus = bonusId ? byId.get(bonusId) : undefined;
    if (bonus && !shown.has(bonus.id)) {
      shown.add(bonus.id);
      rows.push({ ...bonus, name: `${name} Bonus`, number, parentId: entry.id });
    }
    if (copy) appendCopyRoom(copy);
  };

  for (const course of CAMPAIGN_LEVELS) {
    if (course.placeholder) continue;
    const entry = byId.get(course.levelId)
      ?? (course.fallbackLevelId ? byId.get(course.fallbackLevelId) : undefined);
    const copy = greyboxMenuEntry(course.progressKey);
    if (entry && !shown.has(entry.id)) append(entry, course.name, nextNumber++, copy);
    else if (copy) {
      appendCopy(copy);
      appendCopyRoom(copy);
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
