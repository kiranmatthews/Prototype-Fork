// Exercise the first edit of a hand-built course through the public API.
// Compare against the running source so authored changes remain legitimate.
import assert from 'node:assert/strict';
import { withPlatformCourse } from './editor-platform-browser.mjs';

for (const source of ['jungle','beachfront']) {
  await withPlatformCourse(null, {visible:true,source}, async ({page,api,panel,frame,id}) => {
    await panel.waitFor();
    assert.match(await page.locator('.hud-build').textContent(), /Codex\/sol fork/);
    const state = await api('context');
    assert.equal(state.level,id);
    const snapshot = () => page.evaluate(() => {
      const level = __game.getLevel();
      const coords = values => values.map(v=>Math.round(v*1e5)).join(',');
      return {
        ladders: level.ladders.length,
        walls: level.walls.map(b=>coords([...b.min.toArray(),...b.max.toArray(),
          +level.wallPlantSurface(b),+level.wallRideSurface(b),+level.isInvisibleWall(b)])).sort(),
        rails: level.rails.map(r=>coords(r.points.flatMap(p=>p.toArray()))).sort(),
      };
    });
    const original = await snapshot();
    assert.ok(original.walls.length && original.rails.length);
    const compare = async (phase,extra) => {
      await frame();
      const result = await snapshot();
      assert.equal(result.ladders,original.ladders+extra,phase);
      for (const key of ['walls','rails']) {
        assert.equal(result[key].length,original[key].length,phase+' '+key+' count');
        const changed = result[key].findIndex((s,i)=>s!==original[key][i]);
        assert.equal(changed,-1,phase+' '+key+' changed at '+changed);
      }
    };
    const [x,y,z] = state.rider.position;
    console.log('Opened',id,original.walls.length,'walls and',original.rails.length,'grind lines');
    const created = await api('create',{type:'ropeladder',x:x+20,y:y+5,z:z+6},id);
    assert.notEqual(created.level,id);
    assert.equal(created.preset,'ropeladder');
    assert.ok(created.bounds);
    await assert.rejects(api('edit',{length:7},created.index,id),/Course changed/);
    const saved = await api('save');
    assert.ok(saved.saved && saved.storageHealthy);
    await compare('first edit of '+id,1);
    if (process.env.EDITOR_SCREENSHOT) await page.screenshot({
      path:process.env.EDITOR_SCREENSHOT.replace(/\.png$/,'-'+source+'.png'),
    });
    const undone = await api('undo');
    assert.equal(undone.level,id);
    await compare('undo on '+id,0);
    console.log('PASS',id,'editable copy, storage, stale source protection, wall and rail parity, undo');
  });
}
