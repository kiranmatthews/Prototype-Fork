// An edit of a grey box kept in a browser wins over the level's own data. Where a slot's layout has been replaced, an edit of
// the one before has to move aside (`outdated` in src/greyboxLevels.ts), and an edit of the present one must never do so.
// The game asks about what comes back out of the browser's store, so that is what is asked about here.
import { createServer } from 'vite';
const store = new Map();
globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => { store.set(key, String(value)); }, removeItem: key => { store.delete(key); }, key: i => [...store.keys()][i] ?? null, get length() { return store.size; } };
globalThis.window = { location: { search: '?lite' }, addEventListener() {} };
const server = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error' });
let wrong = 0; const check = (ok, what) => { if (!ok) wrong++; console.log(ok ? 'PASS' : 'FAIL', what); };
try {
  const { loadGreyboxLevel } = await server.ssrLoadModule('/src/greyboxLevels.ts');
  // Reload the registry without retaining two copies of the level module for every save.
  const page = async () => {
    const url = '/src/level.ts?greybox-edits';
    const previous = await server.moduleGraph.getModuleByUrl(url, true);
    if (previous) server.moduleGraph.invalidateModule(previous);
    return server.ssrLoadModule(url);
  };
  /** `data` as an edit of this level, saved, and read by the page when it is opened again. */
  const kept = async (entry, data) => {
    store.clear();
    const writer = await page();
    writer.saveUserLevel({ id: entry.id, name: entry.name, data });
    const reader = await page();
    if (reader === writer) throw Error('The registry was not reloaded');
    const back = reader.getUserLevels().find(level => level.id === entry.id)?.data;
    if (!back) throw Error(`${entry.name}: the edit was not kept`);
    return back;
  };
  const plain = { v: 1, name: 'An edit', spawn: [0, .1, 0], killY: -9, components: [{ t: 'platform', p: [0, -.5, 0], s: [6, 1, 6] }] };
  for (const id of ['treehouse-trail-greybox', 'banana-bay-greybox', 'jungle-ruins-greybox', 'ripcord-river-greybox', 'rolling-bones-greybox', 'sunset-safari-greybox', 'merchant-wreck-greybox', 'haunted-hassle-greybox', 'motu-beach-invitational-greybox', 'waterfall-climb-greybox', 'tribal-run-greybox', 'tunnelbore-tracks-greybox', 'deadwater-park-greybox', 'hogsworth-harbour-greybox', 'cinder-sanctum-greybox', 'carlisle-coast-greybox', 'powderkeg-peak-greybox', 'guptus-eruptus-greybox']) {
    const { entry, outdated } = await loadGreyboxLevel(id), data = entry.data, half = { ...data, components: data.components.slice(data.components.length >> 1) };
    check(outdated(await kept(entry, plain)), `${entry.name}: an edit of the layout before it moves aside`);
    check(!outdated(await kept(entry, data)) && !outdated(await kept(entry, half)), `${entry.name}: an edit of the present layout stays, even with half of it deleted`);
  }
  const edge = await loadGreyboxLevel('powderkeg-peak-greybox');
  const former = { ...edge.entry.data };
  delete former.downhill;
  check(edge.outdated(await kept(edge.entry, former)), 'Jungle’s Edge keeps edits of the earlier free-board slopes separately');
  const harbour = await loadGreyboxLevel('hogsworth-harbour-greybox');
  const regatta = nm => kept(harbour.entry, { ...plain, greyboxColours: true, groups: [{ id: 302, nm, editorOnly: true }] });
  check(harbour.outdated(await regatta('03 · Regatta Row · Follow the roof around the hook')), 'Hogsworth Harbour keeps the first coloured skyline as a separate level');
  check(!harbour.outdated(await regatta('My rigging')), 'Hogsworth Harbour keeps a renamed district in place');
  const safari = await loadGreyboxLevel('sunset-safari-greybox');
  const banks = { ...safari.entry.data, groups: safari.entry.data.groups.map(group =>
    group.id === 1 ? { ...group, nm: '01 · The watering hole' } : group) };
  check(safari.outdated(await kept(safari.entry, banks)), 'Sunset Safari keeps old riverbank edits separately');
  const renamed = { ...safari.entry.data, groups: safari.entry.data.groups.map(group =>
    group.id === 1 ? { ...group, nm: 'Ford' } : group) };
  check(!safari.outdated(await kept(safari.entry, renamed)), 'Sunset Safari allows renaming the opening group');
  const motu = await loadGreyboxLevel('motu-beach-invitational-greybox'), before = { ...motu.entry.data, groups: motu.entry.data.groups.filter(group => group.nm !== 'Coast') };
  check(motu.outdated(await kept(motu.entry, before)), `${motu.entry.name}: an edit of the park from before the town stood round it moves aside`);
  // Both Drumlines use colour and the same named side zone. Check the saved
  // dimensions so an edited copy of the new pipes can still open in place.
  const tribal = await loadGreyboxLevel('tribal-run-greybox');
  const gallery = { t: 'zone', p: [345.03, 0, -669.67], s: [652, 1, 12], dir: 'E', sideOn: true, nm: 'Across the gorge' };
  const withGallery = zone => kept(tribal.entry, { ...plain, greyboxColours: true, components: [...plain.components, zone] });
  check(tribal.outdated(await withGallery(gallery)), 'Tribal Run: preserve the old 652 m gallery as a separate level');
  check(!tribal.outdated(await withGallery({ ...gallery, s: [265, 1, 14] })), 'Tribal Run: keep a resized set of pipes in place');
  const volcano = await loadGreyboxLevel('guptus-eruptus-greybox');
  const scenes = nm => kept(volcano.entry, { ...plain, greyboxColours: true, groups: [{ id: 1, nm, editorOnly: true }] });
  check(volcano.outdated(await scenes('01 · Five stones')), 'Guptus Eruptus keeps edits of the first coloured climb as a separate level');
  check(!volcano.outdated(await scenes('My floors')), 'Guptus Eruptus keeps a renamed group in place');
  const { entry, outdated } = await loadGreyboxLevel('beach-street-greybox');
  check(!outdated(await kept(entry, plain)) && !outdated(await kept(entry, entry.data)), `${entry.name}: its layout was never replaced, so every edit stays`);
} finally { await server.close(); }
process.exit(wrong ? 1 : 0);
