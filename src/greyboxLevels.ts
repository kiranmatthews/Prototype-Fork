// The campaign uses the hand-edited layouts and their own rooms. Keep the
// existing source IDs for the editor and deep links. The volcano is a separate
// archive. A standalone bonus link only needs to download the room.
import { COURSE_VERSIONS } from './courseVersions';
import type { CustomLevelData, LevelEntry } from './level';

interface GreyboxData { level: CustomLevelData; bonus?: CustomLevelData }

interface GreyboxLevel {
  /** Level id, as used by ?level= and the level list. */
  id: string;
  /** The title shown in the picker before the geometry is downloaded. */
  name: string;
  /** Progress key of the campaign course this copy is opened from. */
  parentKey: string;
  /** The title of its bonus room, if present. */
  bonusName?: string;
  /** Additional read-only layout at the end of the debug picker. */
  archive?: true;
  roomOnly?: true;
  /** For a slot whose layout has been replaced since: whether an edit kept in a browser is of the layout
   *  it held before. Such an edit would hide the new one (downloadGreyboxLevel in main.ts). */
  outdated?: (edit: CustomLevelData) => boolean;
  load: () => Promise<GreyboxData>;
}

export interface LoadedGreyboxLevel {
  entry: LevelEntry;
  /** The copy's own bonus room, where it has one. */
  bonus: CustomLevelData | null;
  /** That room as a level of its own (its id is greyboxBonusId of the copy's). */
  bonusEntry: LevelEntry | null;
  /** Whether this edit of the copy is of a layout it no longer holds. */
  outdated: (edit: CustomLevelData) => boolean;
}

const GREYBOX_LEVELS: readonly GreyboxLevel[] = [
  // Its layout was drawn again in December 2026. Its parts are named for their sections ('S07 · Ramp').
  { ...COURSE_VERSIONS['treehouse-trail'], parentKey: 'treehouse-trail',
    outdated: edit => !edit.components.some(part => /^(S\d\d|WORLD) · /.test(part.nm ?? '')),
    load: () => import('./levels/treehouse-trail-greybox').then(module => (
      { level: module.TREEHOUSE_TRAIL_GREYBOX_LEVEL, bonus: module.TREEHOUSE_TRAIL_GREYBOX_BONUS })) },
  // Banana Bay's campaign entry keeps the progress key of its earlier name, Beachside Run. Its layout was drawn
  // again in December 2026, and only that one is a coloured grey box.
  { ...COURSE_VERSIONS['beachside-run'], parentKey: 'beachside-run',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/banana-bay-greybox').then(module => (
      { level: module.BANANA_BAY_GREYBOX_LEVEL, bonus: module.BANANA_BAY_GREYBOX_BONUS })) },
  // Ripcord River's campaign entry keeps the progress key of its earlier name, Rumblewater Run. Its layout was drawn
  // again in December 2026, and only that one has a camera path of its own for the chase.
  { ...COURSE_VERSIONS['rumblewater-run'], parentKey: 'rumblewater-run',
    outdated: edit => !edit.boulderChase?.shots?.length,
    load: () => import('./levels/ripcord-river-greybox').then(module => (
      { level: module.RIPCORD_RIVER_GREYBOX_LEVEL, bonus: module.RIPCORD_RIVER_GREYBOX_BONUS })) },
  // Motu Beach Invitational's campaign entry keeps the progress key of its earlier name, Jungle Cup.
  { ...COURSE_VERSIONS['jungle-cup'], parentKey: 'jungle-cup',
    // (its first layouts had no town round them, and so no group named Coast)
    outdated: edit => !edit.toonPark || !edit.groups?.some(group => group.nm === 'Coast'),
    load: () => import('./levels/motu-beach-invitational-greybox').then(module => (
      { level: module.MOTU_BEACH_INVITATIONAL_GREYBOX_LEVEL })) },
  // The same park as it was first published, a painted volcano: kept until what is wanted of it has been picked out.
  { id: 'motu-beach-volcano-greybox', name: 'Motu Beach Invitational (Volcano)-old version', parentKey: 'jungle-cup', archive: true,
    load: () => import('./levels/motu-beach-volcano').then(module => ({ level: module.MOTU_BEACH_VOLCANO_LEVEL })) },
  // Deadwater Cup's campaign entry has the progress key 'waterpark-cup'. (Deadwater Park below is the run, not the cup.)
  { ...COURSE_VERSIONS['waterpark-cup'], parentKey: 'waterpark-cup',
    load: () => import('./levels/deadwater-cup-greybox').then(module => (
      { level: module.DEADWATER_CUP_GREYBOX_LEVEL })) },
  // Its layout was drawn again in December 2026. Its parts are named for their places ('Great Temple: ...').
  { ...COURSE_VERSIONS['jungle'], parentKey: 'jungle',
    outdated: edit => !edit.components.some(part => /^(Tide Gate|Pillar Ravine|Gate Shrine|Ruined Streets|Net Wall|Rampart|Great Temple|High Causeway|Sea Wall and Home Gate): /.test(part.nm ?? '')),
    load: () => import('./levels/jungle-ruins-greybox').then(module => (
      { level: module.JUNGLE_RUINS_GREYBOX_LEVEL, bonus: module.JUNGLE_RUINS_GREYBOX_BONUS })) },
  // Keep edits of both the monochrome port and the straight riverbanks
  // separately. The crossing over the ford starts with The first print.
  { ...COURSE_VERSIONS['custard-creek'], parentKey: 'custard-creek',
    outdated: edit => !edit.greyboxColours || !!edit.groups?.some(group => group.nm === '01 · The watering hole'),
    load: () => import('./levels/sunset-safari-greybox').then(module => (
      { level: module.SUNSET_SAFARI_GREYBOX_LEVEL, bonus: module.SUNSET_SAFARI_GREYBOX_BONUS })) },
  { ...COURSE_VERSIONS['waterfall-climb'], parentKey: 'waterfall-climb',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/waterfall-climb-greybox').then(module => (
      { level: module.WATERFALL_CLIMB_GREYBOX_LEVEL, bonus: module.WATERFALL_CLIMB_GREYBOX_BONUS })) },
  { ...COURSE_VERSIONS['tribal-run'], parentKey: 'tribal-run',
    // Keep saves of the monochrome river and the original long side gallery as separate levels.
    outdated: edit => !edit.greyboxColours || edit.components.some(part =>
      part.t === 'zone' && part.nm === 'Across the gorge' && part.s?.[0] === 652),
    load: () => import('./levels/tribal-run-greybox').then(module => (
      { level: module.TRIBAL_RUN_GREYBOX_LEVEL, bonus: module.TRIBAL_RUN_GREYBOX_BONUS })) },
  // Uga Ambush's campaign entry keeps the progress key of its first form, the test course.
  { ...COURSE_VERSIONS['test-course'], parentKey: 'test-course',
    // The active Uga course already owns the rebuilt room. The December
    // copy uses the old Quayside room from themed-bonuses.
    load: () => import('./levels/uga-ambush-greybox.json?raw').then(module => ({ level: JSON.parse(module.default) })) },
  // The Merchant Wreck keeps the progress key of The Drowned Crown.
  // The quay and the cutaway hold replaced the plain copy in December 2026.
  { ...COURSE_VERSIONS['drowned-crown'], parentKey: 'drowned-crown',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/merchant-wreck-greybox').then(module => (
      { level: module.MERCHANT_WRECK_GREYBOX_LEVEL, bonus: module.MERCHANT_WRECK_GREYBOX_BONUS })) },
  // Beach Street's campaign entry has the progress key 'coastal'.
  { ...COURSE_VERSIONS['coastal'], parentKey: 'coastal',
    load: () => import('./levels/beach-street-greybox').then(module => (
      { level: module.BEACH_STREET_GREYBOX_LEVEL, bonus: module.BEACH_STREET_GREYBOX_BONUS })) },
  // Deadwater Park's campaign entry has the progress key 'waterpark'.
  { ...COURSE_VERSIONS['waterpark'], parentKey: 'waterpark',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/deadwater-park-greybox').then(module => (
      { level: module.DEADWATER_PARK_GREYBOX_LEVEL, bonus: module.DEADWATER_PARK_GREYBOX_BONUS })) },
  // Haunted Hassle's campaign entry keeps the progress key of its first form, the Codex switchback.
  { ...COURSE_VERSIONS['codex-switchback'], parentKey: 'codex-switchback',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/haunted-hassle-greybox').then(module => (
      { level: module.HAUNTED_HASSLE_GREYBOX_LEVEL, bonus: module.HAUNTED_HASSLE_GREYBOX_BONUS })) },
  // Tunnelbore Tracks' campaign entry keeps the progress key of its data name, Hollowwake Descent.
  // The published course has no room of its own (its pad opens Willowmill Cache); the copy has its own.
  { ...COURSE_VERSIONS['hollowwake-descent'], parentKey: 'hollowwake-descent',
    // Keep local edits of the original monochrome bores as separate levels.
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/tunnelbore-tracks-greybox').then(module => (
      { level: module.TUNNELBORE_TRACKS_GREYBOX_LEVEL, bonus: module.TUNNELBORE_TRACKS_GREYBOX_BONUS })) },
  // Its layout was drawn again in December 2026, and only that one is a coloured grey box.
  { ...COURSE_VERSIONS['carlisle-coast'], parentKey: 'carlisle-coast',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/carlisle-coast-greybox').then(module => (
      { level: module.CARLISLE_COAST_GREYBOX_LEVEL, bonus: module.CARLISLE_COAST_GREYBOX_BONUS })) },
  // Hogsworth Harbour's campaign entry keeps the progress key of its data name, Rooftop Relay.
  { ...COURSE_VERSIONS['rooftop-relay'], parentKey: 'rooftop-relay',
    // Preserve edits of the monochrome course and the first coloured rooftops
    // separately. A renamed district or deleted encounter stays an in-place edit.
    outdated: edit => !edit.greyboxColours || !!edit.groups?.some(group =>
      group.id === 302 && group.nm === '03 · Regatta Row · Follow the roof around the hook'),
    load: () => import('./levels/hogsworth-harbour-greybox').then(module => (
      { level: module.HOGSWORTH_HARBOUR_GREYBOX_LEVEL, bonus: module.HOGSWORTH_HARBOUR_GREYBOX_BONUS })) },
  // Cinder Sanctum's campaign entry has the progress key of its Maynard Quay slot, 'maynard-course-5'.
  { ...COURSE_VERSIONS['maynard-course-5'], parentKey: 'maynard-course-5',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/cinder-sanctum-greybox').then(module => (
      { level: module.CINDER_SANCTUM_GREYBOX_LEVEL, bonus: module.CINDER_SANCTUM_GREYBOX_BONUS })) },
  // Jungle's Edge keeps the editor ID and slot of its earlier layout.
  { ...COURSE_VERSIONS['maynard-boss'], parentKey: 'maynard-boss',
    // Keep edits of the former free-board layout as separate levels.
    outdated: edit => !edit.greyboxColours || !edit.downhill,
    load: () => import('./levels/powderkeg-peak-greybox').then(module => (
      { level: module.POWDERKEG_PEAK_GREYBOX_LEVEL, bonus: module.POWDERKEG_PEAK_GREYBOX_BONUS })) },
  // Guptus Eruptus's campaign entry keeps the progress key of its data name, Nightworks After Hours.
  { ...COURSE_VERSIONS['nightworks-after-hours'], parentKey: 'nightworks-after-hours',
    // Two courses stood here before: the grey freight climb, and for one day of December 2026 a coloured one that wound
    // round the mountain. Edits of either stay as levels of their own.
    outdated: edit => !edit.greyboxColours || !!edit.groups?.some(group => group.nm === '01 · Five stones'),
    load: () => import('./levels/guptus-eruptus-greybox').then(module => (
      { level: module.GUPTUS_ERUPTUS_GREYBOX_LEVEL, bonus: module.GUPTUS_ERUPTUS_GREYBOX_BONUS })) },
  // Rolling Bones's campaign entry is the secret slot 'secret-4'. Its layout was drawn again in December 2026: only that
  // one is a night whose light is written along the road.
  { ...COURSE_VERSIONS['secret-4'], parentKey: 'secret-4',
    outdated: edit => !edit.boulderChase?.light?.length,
    load: () => import('./levels/rolling-bones-greybox').then(module => (
      { level: module.ROLLING_BONES_GREYBOX_LEVEL, bonus: module.ROLLING_BONES_GREYBOX_BONUS })) },
];

const loading = new Map<string, Promise<LoadedGreyboxLevel>>();

/** The level id of a copy's bonus room. */
export function greyboxBonusId(id: string): string {
  return `bonus-${id}`;
}

/** The copy behind a level id: the copy itself or its bonus room. */
function copyFor(id: string): GreyboxLevel | undefined {
  return GREYBOX_LEVELS.find(level => level.id === id || (level.bonusName && greyboxBonusId(level.id) === id));
}

/** The current on-demand layout for this campaign key, if any. */
export function greyboxLevelFor(parentKey: string): string | null {
  return GREYBOX_LEVELS.find(level => level.parentKey === parentKey && !level.archive && !level.roomOnly)?.id ?? null;
}

/** Menu metadata for the current layout, its own room and any additional archives. */
export function greyboxMenuEntry(parentKey: string):
  { id: string; name: string; bonus: { id: string; name: string } | null; archives: { id: string; name: string }[] } | null {
  const level = GREYBOX_LEVELS.find(candidate => candidate.parentKey === parentKey && !candidate.archive);
  if (!level) return null;
  const bonus = level.bonusName ? { id: greyboxBonusId(level.id), name: level.bonusName } : null;
  const archives = GREYBOX_LEVELS.filter(candidate => candidate.parentKey === parentKey && candidate.archive).map(({ id, name }) => ({ id, name }));
  return { id: level.id, name: level.name, bonus, archives };
}

/** A greybox copy or a copy's bonus room. */
export function isGreyboxLevel(id: string): boolean {
  return copyFor(id) !== undefined;
}

/** A layout kept as it was: the editor changes nothing in it. */
export function isArchivedLevel(id: string): boolean {
  return GREYBOX_LEVELS.some(level => level.id === id && level.archive === true);
}

/** The hub to return to after playing the level or its room. */
export function greyboxParentKey(id: string): string | null {
  return copyFor(id)?.parentKey ?? null;
}

// Direct bonus links need only the room. Use the same raw JSON module as the
// course wrapper so opening the course later can reuse the download.
async function loadRoom(courseId: string): Promise<GreyboxData> {
  const rooms = import.meta.glob<string>('./levels/*-greybox-bonus.json', { query: '?raw', import: 'default' });
  const json = await rooms[`./levels/${courseId}-bonus.json`]();
  return { level: JSON.parse(json) };
}

/** Downloads the requested level once. A course also brings its bonus room
 * for its pad and crate count. A standalone room has no dependents. */
export function loadGreyboxLevel(id: string): Promise<LoadedGreyboxLevel> {
  const level = copyFor(id);
  if (!level) return Promise.reject(new Error(`No greybox level ${id}`));
  let pending = loading.get(id);
  if (!pending) {
    const course = id === level.id;
    const source = course ? level.load() : loadRoom(level.id);
    pending = source.then((data): LoadedGreyboxLevel => {
      // Keep the authored files untouched. In game, the layout's source
      // suffix is not part of either title, including a direct room link.
      const name = course ? level.roomOnly ? `${level.name}-old version` : level.name : level.bonusName!;
      const bonus = data.bonus && level.bonusName ? { ...data.bonus, name: level.bonusName } : null;
      return {
        entry: { id, name, data: { ...data.level, name } },
        bonus,
        bonusEntry: bonus ? { id: greyboxBonusId(level.id), name: bonus.name, data: bonus } : null,
        outdated: edit => course && (level.outdated?.(edit) ?? false),
      };
    });
    // A failed download can be tried again.
    pending.catch(() => loading.delete(id));
    loading.set(id, pending);
  }
  return pending;
}
