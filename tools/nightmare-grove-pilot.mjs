// The pilot of Nightmare Grove's tests: the real Level and Player, stick and buttons only, and the few moves the tests are made of.
// (The road winds. In the level and in every test x is measured from its middle, and only the lines here know where that lies.)
import { normalizeGameInput, withBlockworksRuntime } from './blockworks-runner.mjs';

/** Which parts are asked for on the command line; all of them without any. */
export const asker = args => { const wanted = args.filter(Boolean); return part => !wanted.length || wanted.includes(String(part)); };

export async function withGrove(run) {
  await withBlockworksRuntime(async r => {
    const { p, l, THREE, sourceModule: m } = r, fields = await r.server.ssrLoadModule('/src/levels/nightmare-grove/fields.ts'), land = await r.server.ssrLoadModule('/src/levels/nightmare-grove/land.ts');
    const bend = m.bendAt, data = m.JUNGLE_MINEFIELD_LEVEL, buried = l.minefields.buried, idle = { moveX: 0, moveY: 0 }; let last = {};
    const px = () => p.pos.x - bend(-p.pos.z), at = () => -p.pos.z, cx = c => c.pos.x - bend(-c.pos.z), across = c => c.p[0] - bend(-c.p[2]);
    const near = (x, s) => Math.hypot(p.pos.x - x - bend(s), p.pos.z + s), dead = () => p.state === 'dead' || p.state === 'gameover';
    // (the runner's own step keeps a full trace; these runs are long and need none)
    const step = (sample = idle) => { const input = normalizeGameInput(sample, last); last = { ...input }; p.beginFixedStep(); p.step(1 / 60, input, l); l.update(1 / 60); p.flushLevelCrateRewards(l); p.commitRenderStep(l); };
    const start = (x, s, y = m.floorAt(s)) => { p.endlessDeaths = true; p.respawn(l, true, false, { position: new THREE.Vector3(x + bend(s), y + .1, -s), heading: new THREE.Vector3(0, 0, -1) }); for (let i = 0; i < 12; i++) step(idle); };
    /** The course as it is at the beginning of a try, boxes and all. */
    const anew = (x, s, y) => { l.reset(true); last = {}; start(x, s, y); };
    const toward = (x, s, pace = 1) => { const dx = x + bend(s) - p.pos.x, dz = -s - p.pos.z, n = Math.hypot(dx, dz) || 1; return { moveX: dx / n * pace, moveY: -dz / n * pace }; };
    /** Runs to a point (stops there if `stay`); false if he dies or does not get there. */
    const go = (x, s, { stay = false, max = 900, pace = 1 } = {}) => { for (let i = 0; i < max; i++) { if (dead()) return false; const d = near(x, s); if (d < (stay ? .25 : .45)) return true; step(toward(x, s, stay ? Math.min(1, Math.max(.3, d / 2.2)) : pace)); } return false; };
    /** Along the middle of the road, wherever it winds. */
    const along = (from, to, x = 0) => { for (let s = from; s < to; s += 3) if (!go(x, s)) return false; return go(x, to); };
    const hop = (x, s, hold = 3) => { for (let i = 0; i < hold; i++) step({ ...toward(x, s), jumpHeld: true }); for (let i = 0; i < 200; i++) { step(near(x, s) > .3 ? toward(x, s, Math.min(1, near(x, s) / .5)) : idle); if (i > 4 && p.grounded || dead()) break; } return !dead() && near(x, s) < 1; };
    /** The needle: a touch against it whenever it leans. */
    const balance = () => Math.abs(p.balance) > .2 ? -Math.sign(p.balance) * .8 : 0;
    /** Off the pipe he is on and on to the one beside it: Jump and the stick, and Grind pressed anew in the air. `hold`: steps that Jump is held. */
    const across_ = (side, hold = 3, after = 8) => { for (let i = 0; i < hold; i++) step({ moveX: side || balance(), moveY: 0, jumpHeld: true }); for (let i = 0; i < 60 && !dead(); i++) { step({ moveX: side, moveY: 0, grindHeld: i >= after }); if (i > after && (p.grindRail || p.grounded)) break; } return !!p.grindRail; };
    const spent = (field, of = () => true) => buried.list.filter(c => c.field === field && c.state !== 'set' && !c.dud && of(c));
    await run({ ...r, p, l, THREE, m, data, buried, fields, land, FIELDS: fields.FIELDS, bend, px, at, cx, across, near, dead, idle, step, start, anew, toward, go, along, hop, balance, hopAside: across_, spent });
  }, { modulePath: '/src/levels/jungle-minefield.ts', source: m => m.JUNGLE_MINEFIELD_LEVEL, levelId: 'jungle-minefield', maxFrames: 1e8 });
}
