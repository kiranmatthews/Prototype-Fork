// Greybox copies of campaign courses.
//
// A greybox copy is a development course: a one-time copy of a published course, stripped to plain
// shapes (flat grey in most copies; Uga Ambush's keeps its textures), that is then edited by hand
// to rework the layout and serves as the reference for the Unreal port. Each is a standalone data
// file under src/levels/ with no link back to its parent. A copy can bring a greybox copy of its
// bonus room, which its own bonus pad then opens. A copy that names its room (`bonus` below) also
// lists that room as a level of its own: it has its own id, its own row in the level picker after
// the copy, and downloads with the copy.
//
// - It is opened from the Island Map with the GREY BOX action beside PLAY on its parent course, or
//   by address with ?playtest&level=<id>.
// - Its data is downloaded only when it is opened, so it adds nothing to the launch download. Until
//   then it is absent from the level list; the M menu's level picker still lists it after its parent
//   course (by the id and name below) and downloads it when it is picked or edited.
// - It is not a campaign course. It has no entry in src/campaign.ts, so finishing it commits no
//   clear, crystal, gem or medal, it adds nothing to the totals and it never appears in Level Stats.
//   Its time-trial times are shown and then dropped (see main.ts).
//
// Only types come from level.ts, so the Island Map can ask which courses have a copy without
// loading the level builder.
import type { CustomLevelData, LevelEntry } from './level';

interface GreyboxData { level: CustomLevelData; bonus?: CustomLevelData }

interface GreyboxLevel {
  /** Level id, as used by ?level= and the level list. */
  id: string;
  /** The name in its data, for the level picker before the data is downloaded. */
  name: string;
  /** Progress key of the campaign course this copy is opened from. */
  parentKey: string;
  /** The copy's bonus room as a level of its own: its level id and its name in the level picker.
   * Without it, the room opens only from the copy's bonus pad. */
  bonus?: { id: string; name: string };
  load: () => Promise<GreyboxData>;
}

export interface LoadedGreyboxLevel {
  entry: LevelEntry;
  /** The copy's own bonus room, where it has one. */
  bonus: CustomLevelData | null;
  /** That room as a level of its own, where the copy names it. */
  bonusEntry: LevelEntry | null;
}

const GREYBOX_LEVELS: readonly GreyboxLevel[] = [
  { id: 'treehouse-trail-greybox', name: 'Treehouse Trail (Grey Box)', parentKey: 'treehouse-trail',
    load: () => import('./levels/treehouse-trail-greybox').then(module => (
      { level: module.TREEHOUSE_TRAIL_GREYBOX_LEVEL, bonus: module.TREEHOUSE_TRAIL_GREYBOX_BONUS })) },
  // Banana Bay's campaign entry keeps the progress key of its earlier name, Beachside Run.
  { id: 'banana-bay-greybox', name: 'Banana Bay (Grey Box)', parentKey: 'beachside-run',
    load: () => import('./levels/banana-bay-greybox').then(module => (
      { level: module.BANANA_BAY_GREYBOX_LEVEL, bonus: module.BANANA_BAY_GREYBOX_BONUS })) },
  // Ripcord River's campaign entry keeps the progress key of its earlier name, Rumblewater Run.
  { id: 'ripcord-river-greybox', name: 'Ripcord River (Grey Box)', parentKey: 'rumblewater-run',
    load: () => import('./levels/ripcord-river-greybox').then(module => (
      { level: module.RIPCORD_RIVER_GREYBOX_LEVEL, bonus: module.RIPCORD_RIVER_GREYBOX_BONUS })) },
  // Motu Beach Invitational's campaign entry keeps the progress key of its earlier name, Jungle Cup.
  { id: 'motu-beach-invitational-greybox', name: 'Motu Beach Invitational (Grey Box)', parentKey: 'jungle-cup',
    load: () => import('./levels/motu-beach-invitational-greybox').then(module => (
      { level: module.MOTU_BEACH_INVITATIONAL_GREYBOX_LEVEL })) },
  { id: 'jungle-ruins-greybox', name: 'Jungle Ruins (Grey Box)', parentKey: 'jungle',
    load: () => import('./levels/jungle-ruins-greybox').then(module => (
      { level: module.JUNGLE_RUINS_GREYBOX_LEVEL, bonus: module.JUNGLE_RUINS_GREYBOX_BONUS })) },
  // Uga Ambush's campaign entry keeps the progress key of its first form, the test course.
  { id: 'uga-ambush-greybox', name: 'Uga Ambush (Grey Box)', parentKey: 'test-course',
    bonus: { id: 'uga-ambush-greybox-bonus', name: 'Uga Ambush Bonus (Grey Box)' },
    load: () => import('./levels/uga-ambush-greybox').then(module => (
      { level: module.UGA_AMBUSH_GREYBOX_LEVEL, bonus: module.UGA_AMBUSH_GREYBOX_BONUS })) },
];

/** The copy a level id belongs to: the copy itself, or its bonus room where that is a level. */
function copyOf(id: string): GreyboxLevel | undefined {
  return GREYBOX_LEVELS.find(level => level.id === id || level.bonus?.id === id);
}

const loading = new Map<string, Promise<LoadedGreyboxLevel>>();

/** The id of the greybox copy opened from this campaign course, if it has one. */
export function greyboxLevelFor(parentKey: string): string | null {
  return GREYBOX_LEVELS.find(level => level.parentKey === parentKey)?.id ?? null;
}

/** The copy opened from this campaign course, as the level picker lists it, with its bonus room
 * where the copy lists that as a level of its own. */
export function greyboxMenuEntry(parentKey: string):
  { id: string; name: string; bonus?: { id: string; name: string } } | null {
  const level = GREYBOX_LEVELS.find(candidate => candidate.parentKey === parentKey);
  return level ? { id: level.id, name: level.name, bonus: level.bonus } : null;
}

/** True for a greybox copy and for a copy's bonus room listed as a level of its own. */
export function isGreyboxLevel(id: string): boolean {
  return copyOf(id) !== undefined;
}

/** The campaign course a greybox copy (or its listed bonus room) is opened from: where the Island
 * Map returns to. */
export function greyboxParentKey(id: string): string | null {
  return copyOf(id)?.parentKey ?? null;
}

/** Downloads a greybox copy once, given its id or its listed bonus room's id. The caller adds the
 * copy (and that room) to the level list and links its bonus room (registerLevelSource in level.ts,
 * registerBonusLevel in levels/themed-bonuses.ts). */
export function loadGreyboxLevel(id: string): Promise<LoadedGreyboxLevel> {
  const level = copyOf(id);
  if (!level) return Promise.reject(new Error(`No greybox level ${id}`));
  let pending = loading.get(level.id);
  if (!pending) {
    pending = level.load().then((data): LoadedGreyboxLevel => ({
      entry: { id: level.id, name: data.level.name, data: data.level },
      bonus: data.bonus ?? null,
      bonusEntry: level.bonus && data.bonus ? { id: level.bonus.id, name: data.bonus.name, data: data.bonus } : null,
    }));
    // A failed download can be tried again.
    pending.catch(() => loading.delete(level.id));
    loading.set(level.id, pending);
  }
  return pending;
}
