// An edit of a grey box kept in a browser wins over the level's own data. Where a slot's layout has been replaced, an edit of
// the one before has to move aside (`outdated` in src/greyboxLevels.ts), and an edit of the present one must never do so.
import { createServer } from 'vite';
const server = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error' });
let wrong = 0; const check = (ok, what) => { if (!ok) wrong++; console.log(ok ? 'PASS' : 'FAIL', what); };
try {
  const { loadGreyboxLevel } = await server.ssrLoadModule('/src/greyboxLevels.ts');
  const plain = { v: 1, name: 'An edit', spawn: [0, .1, 0], killY: -9, components: [{ t: 'platform', p: [0, -.5, 0], s: [6, 1, 6] }] };
  for (const id of ['treehouse-trail-greybox', 'banana-bay-greybox', 'ripcord-river-greybox', 'motu-beach-invitational-greybox']) {
    const { entry, outdated } = await loadGreyboxLevel(id), data = entry.data, half = { ...data, components: data.components.slice(data.components.length >> 1) };
    check(outdated(plain), `${entry.name}: an edit of the layout before it moves aside`);
    check(!outdated(data) && !outdated(half), `${entry.name}: an edit of the present layout stays, even with half of it deleted`);
  }
  const motu = await loadGreyboxLevel('motu-beach-invitational-greybox'), before = { ...motu.entry.data, groups: motu.entry.data.groups.filter(group => group.nm !== 'Coast') };
  check(motu.outdated(before), `${motu.entry.name}: an edit of the park from before the town stood round it moves aside`);
  const { entry, outdated } = await loadGreyboxLevel('waterfall-climb-greybox');
  check(!outdated(plain) && !outdated(entry.data), `${entry.name}: its layout was never replaced, so every edit stays`);
} finally { await server.close(); }
process.exit(wrong ? 1 : 0);
