import assert from 'node:assert/strict';
import { courses, sources } from './ancient-gates-sources.mjs';

for (const level of courses) {
  const { components, shopifySet } = level;
  const scenery = components.filter(c => c.t === 'decor');
  const supports = components.filter(c => c.t === 'platform' || c.t === 'mover');
  const floors = components.filter(c => c.t === 'vertramp' || c.t === 'platform' || c.loopSide);
  assert.equal(shopifySet.park, 'beach');
  assert.ok(shopifySet.banners.length && shopifySet.columns.length && shopifySet.beams.length);
  assert.ok(floors.every(c => c.paint), 'Every deck, bowl and loop must use the Shopify materials');
  assert.ok(scenery.some(c => c.dkind === 'ancienttikigate'));
  for (const prop of scenery) {
    assert.ok(prop.solid === false && prop.scenerySolid === false, prop.nm + ' affected collision');
    assert.ok(prop.s.every(n => Number.isFinite(n) && n > 0));
    const native = sources.ANCIENT_NATIVE_SIZE[prop.dkind];
    const scale = prop.s[1] / native[1];
    assert.ok(native.every((n, i) => Math.abs(n * scale - prop.s[i]) < 1e-5), prop.nm + ' lost native proportions');
    // Rotated horizontal bounding box. The carved pieces are upright and
    // registered by their foot. Check the play plane, including the lifts.
    const cos = Math.abs(Math.cos(prop.yaw * Math.PI / 180)), sin = Math.abs(Math.sin(prop.yaw * Math.PI / 180));
    const [x, y, z] = prop.p, [w, h, d] = prop.s;
    if (Math.abs(z) > (w * sin + d * cos) / 2 + .5) continue;
    for (const c of supports) {
      if (Math.abs(x - c.p[0]) > (w * cos + d * sin + c.s[0]) / 2 - .1) continue;
      const top = c.p[1] + (c.t === 'platform' ? c.s[1] / 2 : 0);
      assert.ok(y > top + (c.amp ?? 0) + 3 || y + h < top - (c.amp ?? 0) + .1, prop.nm + ' overlaps ' + c.nm);
    }
  }
  console.log(level.name, { painted: floors.length, nativeMeshes: scenery.length, banners: shopifySet.banners.length });
}
