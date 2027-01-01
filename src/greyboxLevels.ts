// Greybox copies of campaign courses.
//
// A greybox copy is a development course: a one-time copy of a published course, stripped to flat
// grey shapes (Uga Ambush's copy keeps its textures), that is then edited by hand to rework the
// layout and serves as the reference for the Unreal port. Each is a standalone data file under
// src/levels/ with no link back to its parent. A copy can bring a greybox copy of its bonus room,
// which its own bonus pad then opens. That room is a level of its own too (bonus-<copy id>),
// playable straight from the picker.
// Motu Beach Invitational's slot and Deadwater Cup's hold no copy: each is a park of its own, drawn by code in the
// toon look (docs/MOTU_BEACH_PARK.md, docs/DEADWATER_CUP_PARK.md). What Motu Beach's held first is kept beside it (`archive`). Jungle Ruins' course
// has since been laid out anew, in flat colours (docs/JUNGLE_RUINS_GREYBOX.md); its bonus room is still
// the copy.
//
// - It is opened from the Island Map with the GREY BOX action beside PLAY on its parent course, or
//   by address with ?playtest&level=<id>.
// - Its data is downloaded only when it is opened, so it adds nothing to the launch download (but for
//   the toon look that those two parks wear, src/toonPark.ts: about 52 KB compressed). Until
//   then it is absent from the level list; the M menu's level picker still lists it (by the id and
//   name below) right below its parent course, and its bonus room right below the course's bonus
//   room. Picking or editing the room alone downloads only the room.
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
  /** The name in its bonus room's data, for the level picker; only a copy with a room has one. */
  bonusName?: string;
  /** A layout this course's slot held before, kept to be looked at. The level picker lists it below the slot's own; the
   *  Island Map does not open it, and the editor changes nothing in it: things are copied out of it. */
  archive?: true;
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
  { id: 'treehouse-trail-greybox', name: 'Treehouse Trail (Grey Box)', parentKey: 'treehouse-trail',
    bonusName: 'Bonus: Canopy Cache (Grey Box)',
    outdated: edit => !edit.components.some(part => /^(S\d\d|WORLD) · /.test(part.nm ?? '')),
    load: () => import('./levels/treehouse-trail-greybox').then(module => (
      { level: module.TREEHOUSE_TRAIL_GREYBOX_LEVEL, bonus: module.TREEHOUSE_TRAIL_GREYBOX_BONUS })) },
  // Banana Bay's campaign entry keeps the progress key of its earlier name, Beachside Run. Its layout was drawn
  // again in December 2026, and only that one is a coloured grey box.
  { id: 'banana-bay-greybox', name: 'Banana Bay (Grey Box)', parentKey: 'beachside-run',
    bonusName: 'Bonus: Lifeguard Lockup (Grey Box)',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/banana-bay-greybox').then(module => (
      { level: module.BANANA_BAY_GREYBOX_LEVEL, bonus: module.BANANA_BAY_GREYBOX_BONUS })) },
  // Ripcord River's campaign entry keeps the progress key of its earlier name, Rumblewater Run. Its layout was drawn
  // again in December 2026, and only that one has a camera path of its own for the chase.
  { id: 'ripcord-river-greybox', name: 'Ripcord River (Grey Box)', parentKey: 'rumblewater-run',
    bonusName: 'Bonus: Sluicekeeper’s Cache (Grey Box)',
    outdated: edit => !edit.boulderChase?.shots?.length,
    load: () => import('./levels/ripcord-river-greybox').then(module => (
      { level: module.RIPCORD_RIVER_GREYBOX_LEVEL, bonus: module.RIPCORD_RIVER_GREYBOX_BONUS })) },
  // Motu Beach Invitational's campaign entry keeps the progress key of its earlier name, Jungle Cup.
  { id: 'motu-beach-invitational-greybox', name: 'Motu Beach Invitational (Grey Box)', parentKey: 'jungle-cup',
    // (its first layouts had no town round them, and so no group named Coast)
    outdated: edit => !edit.toonPark || !edit.groups?.some(group => group.nm === 'Coast'),
    load: () => import('./levels/motu-beach-invitational-greybox').then(module => (
      { level: module.MOTU_BEACH_INVITATIONAL_GREYBOX_LEVEL })) },
  // The same park as it was first published, a painted volcano: kept until what is wanted of it has been picked out.
  { id: 'motu-beach-volcano-greybox', name: 'Motu Beach Invitational (Volcano, archived)', parentKey: 'jungle-cup', archive: true,
    load: () => import('./levels/motu-beach-volcano').then(module => ({ level: module.MOTU_BEACH_VOLCANO_LEVEL })) },
  // Deadwater Cup's campaign entry has the progress key 'waterpark-cup'. (Deadwater Park below is the run, not the cup.)
  { id: 'deadwater-cup-greybox', name: 'Deadwater Cup (Grey Box)', parentKey: 'waterpark-cup',
    load: () => import('./levels/deadwater-cup-greybox').then(module => (
      { level: module.DEADWATER_CUP_GREYBOX_LEVEL })) },
  // Its layout was drawn again in December 2026. Its parts are named for their places ('Great Temple: ...').
  { id: 'jungle-ruins-greybox', name: 'Jungle Ruins (Grey Box)', parentKey: 'jungle',
    bonusName: 'Bonus: Fern Reliquary (Grey Box)',
    outdated: edit => !edit.components.some(part => /^(Tide Gate|Pillar Ravine|Gate Shrine|Ruined Streets|Net Wall|Rampart|Great Temple|High Causeway|Sea Wall and Home Gate): /.test(part.nm ?? '')),
    load: () => import('./levels/jungle-ruins-greybox').then(module => (
      { level: module.JUNGLE_RUINS_GREYBOX_LEVEL, bonus: module.JUNGLE_RUINS_GREYBOX_BONUS })) },
  // Keep edits of both the monochrome port and the straight riverbanks
  // separately. The crossing over the ford starts with The first print.
  { id: 'sunset-safari-greybox', name: 'Sunset Safari (Grey Box)', parentKey: 'custard-creek',
    bonusName: 'Bonus: Willowmill Cache (Grey Box)',
    outdated: edit => !edit.greyboxColours || !!edit.groups?.some(group => group.nm === '01 · The watering hole'),
    load: () => import('./levels/sunset-safari-greybox').then(module => (
      { level: module.SUNSET_SAFARI_GREYBOX_LEVEL, bonus: module.SUNSET_SAFARI_GREYBOX_BONUS })) },
  { id: 'waterfall-climb-greybox', name: 'Limewire Lakes (Grey Box)', parentKey: 'waterfall-climb',
    bonusName: 'Bonus: The Hidden Spillway (Grey Box)',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/waterfall-climb-greybox').then(module => (
      { level: module.WATERFALL_CLIMB_GREYBOX_LEVEL, bonus: module.WATERFALL_CLIMB_GREYBOX_BONUS })) },
  { id: 'tribal-run-greybox', name: 'Tribal Run (Grey Box)', parentKey: 'tribal-run',
    bonusName: 'Bonus: The Resonance Vault (Grey Box)',
    // Keep saves of the monochrome river and the original long side gallery as separate levels.
    outdated: edit => !edit.greyboxColours || edit.components.some(part =>
      part.t === 'zone' && part.nm === 'Across the gorge' && part.s?.[0] === 652),
    load: () => import('./levels/tribal-run-greybox').then(module => (
      { level: module.TRIBAL_RUN_GREYBOX_LEVEL, bonus: module.TRIBAL_RUN_GREYBOX_BONUS })) },
  // Uga Ambush's campaign entry keeps the progress key of its first form, the test course.
  { id: 'uga-ambush-greybox', name: 'Uga Ambush (Grey Box)', parentKey: 'test-course',
    bonusName: 'Bonus: Quayside Cargo (Grey Box)',
    load: () => import('./levels/uga-ambush-greybox').then(module => (
      { level: module.UGA_AMBUSH_GREYBOX_LEVEL, bonus: module.UGA_AMBUSH_GREYBOX_BONUS })) },
  // The Merchant Wreck's campaign entry keeps the level id and progress key of its earlier name, The
  // Drowned Crown.
  // The quay and the cutaway hold replaced the plain copy in December 2026.
  { id: 'merchant-wreck-greybox', name: 'The Merchant Wreck (Grey Box)', parentKey: 'drowned-crown',
    bonusName: 'Bonus: The Captain’s Last Ledger (Grey Box)',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/merchant-wreck-greybox').then(module => (
      { level: module.MERCHANT_WRECK_GREYBOX_LEVEL, bonus: module.MERCHANT_WRECK_GREYBOX_BONUS })) },
  // Beach Street's campaign entry has the progress key 'coastal'.
  { id: 'beach-street-greybox', name: 'Beach Street (Grey Box)', parentKey: 'coastal',
    bonusName: 'Bonus: Rooftop Deliveries (Grey Box)',
    load: () => import('./levels/beach-street-greybox').then(module => (
      { level: module.BEACH_STREET_GREYBOX_LEVEL, bonus: module.BEACH_STREET_GREYBOX_BONUS })) },
  // Deadwater Park's campaign entry has the progress key 'waterpark'.
  { id: 'deadwater-park-greybox', name: 'Deadwater Park (Grey Box)', parentKey: 'waterpark',
    bonusName: 'Bonus: Deadwater Valve House (Grey Box)',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/deadwater-park-greybox').then(module => (
      { level: module.DEADWATER_PARK_GREYBOX_LEVEL, bonus: module.DEADWATER_PARK_GREYBOX_BONUS })) },
  // Haunted Hassle's campaign entry keeps the progress key of its first form, the Codex switchback.
  { id: 'haunted-hassle-greybox', name: 'Haunted Hassle (Grey Box)', parentKey: 'codex-switchback',
    bonusName: 'Bonus: Haunted Hassle (Grey Box)',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/haunted-hassle-greybox').then(module => (
      { level: module.HAUNTED_HASSLE_GREYBOX_LEVEL, bonus: module.HAUNTED_HASSLE_GREYBOX_BONUS })) },
  // Tunnelbore Tracks' campaign entry keeps the progress key of its data name, Hollowwake Descent.
  // The published course has no room of its own (its pad opens Willowmill Cache); the copy has its own.
  { id: 'tunnelbore-tracks-greybox', name: 'Tunnelbore Tracks (Grey Box)', parentKey: 'hollowwake-descent',
    bonusName: 'Bonus: Willowmill Cache (Tunnelbore Grey Box)',
    // Keep local edits of the original monochrome bores as separate levels.
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/tunnelbore-tracks-greybox').then(module => (
      { level: module.TUNNELBORE_TRACKS_GREYBOX_LEVEL, bonus: module.TUNNELBORE_TRACKS_GREYBOX_BONUS })) },
  // Its layout was drawn again in December 2026, and only that one is a coloured grey box.
  { id: 'carlisle-coast-greybox', name: 'Carlisle Coast (Grey Box)', parentKey: 'carlisle-coast',
    bonusName: 'Bonus: Springtide Skippers (Grey Box)',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/carlisle-coast-greybox').then(module => (
      { level: module.CARLISLE_COAST_GREYBOX_LEVEL, bonus: module.CARLISLE_COAST_GREYBOX_BONUS })) },
  // Hogsworth Harbour's campaign entry keeps the progress key of its data name, Rooftop Relay.
  { id: 'hogsworth-harbour-greybox', name: 'Hogsworth Harbour (Grey Box)', parentKey: 'rooftop-relay',
    bonusName: 'Bonus: The Storm Parlour (Grey Box)',
    // Preserve edits of the monochrome course and the first coloured rooftops
    // separately. A renamed district or deleted encounter stays an in-place edit.
    outdated: edit => !edit.greyboxColours || !!edit.groups?.some(group =>
      group.id === 302 && group.nm === '03 · Regatta Row · Follow the roof around the hook'),
    load: () => import('./levels/hogsworth-harbour-greybox').then(module => (
      { level: module.HOGSWORTH_HARBOUR_GREYBOX_LEVEL, bonus: module.HOGSWORTH_HARBOUR_GREYBOX_BONUS })) },
  // Cinder Sanctum's campaign entry has the progress key of its Maynard Quay slot, 'maynard-course-5'.
  { id: 'cinder-sanctum-greybox', name: 'Cinder Sanctum (Grey Box)', parentKey: 'maynard-course-5',
    bonusName: 'Bonus: Cinder Vault (Grey Box)',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/cinder-sanctum-greybox').then(module => (
      { level: module.CINDER_SANCTUM_GREYBOX_LEVEL, bonus: module.CINDER_SANCTUM_GREYBOX_BONUS })) },
  // Powderkeg Peak's campaign entry has the progress key of its Maynard Quay slot, 'maynard-boss'.
  { id: 'powderkeg-peak-greybox', name: 'Powderkeg Peak (Grey Box)', parentKey: 'maynard-boss',
    bonusName: 'Bonus: Cold Storage (Grey Box)',
    outdated: edit => !edit.greyboxColours,
    load: () => import('./levels/powderkeg-peak-greybox').then(module => (
      { level: module.POWDERKEG_PEAK_GREYBOX_LEVEL, bonus: module.POWDERKEG_PEAK_GREYBOX_BONUS })) },
  // Nightmare Grove's campaign entry keeps the progress key of its data name, Jungle Minefield. The
  // published course has no room of its own (its pad opens Willowmill Cache); the copy has its own.
  { id: 'nightmare-grove-greybox', name: 'Nightmare Grove (Grey Box)', parentKey: 'jungle-minefield',
    bonusName: 'Bonus: Tripwire Crossing (Nightmare Grove Grey Box)',
    load: () => import('./levels/nightmare-grove-greybox').then(module => (
      { level: module.NIGHTMARE_GROVE_GREYBOX_LEVEL, bonus: module.NIGHTMARE_GROVE_GREYBOX_BONUS })) },
  // Guptus Eruptus's campaign entry keeps the progress key of its data name, Nightworks After Hours.
  { id: 'guptus-eruptus-greybox', name: 'Guptus Eruptus (Grey Box)', parentKey: 'nightworks-after-hours',
    bonusName: 'Bonus: Caldera Counterweights (Grey Box)',
    // Two courses stood here before: the grey freight climb, and for one day of December 2026 a coloured one that wound
    // round the mountain. Edits of either stay as levels of their own.
    outdated: edit => !edit.greyboxColours || !!edit.groups?.some(group => group.nm === '01 · Five stones'),
    load: () => import('./levels/guptus-eruptus-greybox').then(module => (
      { level: module.GUPTUS_ERUPTUS_GREYBOX_LEVEL, bonus: module.GUPTUS_ERUPTUS_GREYBOX_BONUS })) },
  // Rolling Bones's campaign entry is the secret slot 'secret-4'. Its layout was drawn again in December 2026: only that
  // one is a night whose light is written along the road.
  { id: 'rolling-bones-greybox', name: 'Rolling Bones (Grey Box)', parentKey: 'secret-4',
    bonusName: 'Bonus: Moonbone Vault (Grey Box)',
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

/** The id of the greybox copy opened from this campaign course, if it has one. */
export function greyboxLevelFor(parentKey: string): string | null {
  return GREYBOX_LEVELS.find(level => level.parentKey === parentKey && !level.archive)?.id ?? null;
}

/** The copy opened from this campaign course, its bonus room, and what the slot held before, as the level picker lists them. */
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

/** The campaign course a greybox copy (or its room) is opened from: where the Island Map returns to. */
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
    pending = source.then((data): LoadedGreyboxLevel => ({
      entry: { id, name: data.level.name, data: data.level },
      bonus: data.bonus ?? null,
      bonusEntry: data.bonus && level.bonusName
        ? { id: greyboxBonusId(level.id), name: data.bonus.name, data: data.bonus } : null,
      outdated: edit => course && (level.outdated?.(edit) ?? false),
    }));
    // A failed download can be tried again.
    pending.catch(() => loading.delete(id));
    loading.set(id, pending);
  }
  return pending;
}
