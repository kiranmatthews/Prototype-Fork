import assert from 'node:assert/strict';

/** BoneMan's balance meters in the park: the engine reports one for a grind
 * and for a manual, and the park's HUD draws the main game's painted meter for
 * each, from art fetched off the site and not from beside the park's page. */
export async function checkShopifyBalanceMeters(page, asked) {
  // The engine's own meters, stepped as the rider checks step him.
  const engine = await page.evaluate(() => {
    const {native: n, host, controls} = shopifyBoneMan, p = n.player, R = n.diagnostics.riderScale;
    const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, grabHeld: false, grindHeld: false, grindPressed: false});
    const tick = count => { for (let i = 0; i < count; i++) { n.step(input); n.frame(input, 0); } };
    const flat = host.level() === 'atlantis' ? [-1952.7404, 5.10, 9.4296] : [125.324, 7.05, 14.6];
    sim.teleported({x: flat[0], y: flat[1] + host.bodyOffset, z: flat[2], yawDeg: 180}); n.frame(input, 0); tick(20);
    const none = p.balanceMeter;
    p.mountBoardFromFoot(); p.speed = 5; tick(4); p.enterManual(1); tick(3);
    const manual = p.balanceMeter && {...p.balanceMeter};
    tick(1); p.endManual(); tick(2);
    const rail = [...n.level.rails].sort((a, b) => b.totalLength - a.totalLength)[0], at = rail.pointAt(rail.totalLength * .2), dir = rail.tangentAt(rail.totalLength * .2);
    sim.teleported({x: at.x * R, y: (at.y + .18) * R + host.bodyOffset, z: at.z * R, yawDeg: Math.atan2(-dir.x, -dir.z) * 180 / Math.PI});
    n.frame(input, 0); p.mountBoardFromFoot(); p.pos.copy(at); p.pos.y += .18; p.axisF.copy(dir); p.speed = 8;
    p.grounded = false; p.state = 'air'; p.airFromSkate = true; p.airGrav = 'board'; p.vVel = -1;
    Object.assign(input, {grindHeld: true, grindPressed: true}); tick(6);
    const grind = p.state === 'grind' && p.balanceMeter && {...p.balanceMeter};
    Object.assign(input, {grindHeld: false, grindPressed: false});
    sim.teleported({x: flat[0], y: flat[1] + host.bodyOffset, z: flat[2], yawDeg: 180}); n.frame(input, 0); tick(20);
    return {none, manual, grind, after: p.balanceMeter};
  });
  assert.equal(engine.none, null, 'no meter while he stands');
  assert.equal(engine.manual?.mode, 'manual', 'a manual has its meter: ' + JSON.stringify(engine));
  assert.equal(engine.grind?.mode, 'grind', 'a grind has its meter: ' + JSON.stringify(engine));
  assert.equal(engine.after, null, 'no meter once he is off the rail');

  // The HUD's drawing of a given reading, through the page's own frames. The
  // reading is held still so the painted pointer can be measured.
  const draw = (mode, value) => page.evaluate(async ({mode, value}) => {
    const p = shopifyBoneMan.native.player, hud = document.querySelector('#boneman-hud'), canvas = hud.querySelector('canvas');
    const anchors = {grind: hud.querySelector('.bm-hud-balance'), manual: hud.querySelector('.bm-hud-vbalance')};
    if (!anchors.grind || !anchors.manual) return null;
    if (mode) Object.defineProperty(p, 'balanceMeter', {configurable: true, get: () => ({mode, bal: value, crit: false})});
    else delete p.balanceMeter;
    const wanted = () => mode ? anchors[mode].dataset.artFrame !== undefined : !anchors.grind.dataset.artFrame && !anchors.manual.dataset.artFrame;
    for (let i = 0; i < 600 && !(i > 3 && wanted()); i++) await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const copy = document.createElement('canvas'); copy.width = canvas.width; copy.height = canvas.height;
    const ctx = copy.getContext('2d', {willReadFrequently: true}); ctx.drawImage(canvas, 0, 0);
    const scale = canvas.width / hud.clientWidth, origin = hud.getBoundingClientRect(), out = {art: {grind: anchors.grind.dataset.artFrame ?? null, manual: anchors.manual.dataset.artFrame ?? null}};
    for (const [name, anchor] of Object.entries(anchors)) {
      const box = anchor.getBoundingClientRect(), x = Math.round((box.left - origin.left) * scale), y = Math.round((box.top - origin.top) * scale);
      const w = Math.round(box.width * scale), h = Math.round(box.height * scale), data = ctx.getImageData(x, y, w, h).data;
      // The arc is painted yellow through red; the pointer is a white glove.
      let arc = 0, glove = 0, gx = 0, gy = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3]; if (a < 200) continue;
        if (r > 200 && g > 215 && b > 200) { glove++; gx += (i / 4) % w; gy += Math.floor(i / 4 / w); }
        else if (r > 190 && g > 40 && g < 235 && b < 90) arc++;
      }
      out[name] = {box: [x, y, w, h], arc, glove, x: glove ? gx / glove / w : null, y: glove ? gy / glove / h : null};
    }
    if (mode) delete p.balanceMeter;
    return out;
  }, {mode, value});
  assert.ok(await draw(null, 0), 'the park HUD has a place for each balance meter');
  const grindLow = await draw('grind', -.5), grindHigh = await draw('grind', .5);
  const manualLow = await draw('manual', -.5), manualHigh = await draw('manual', .5), none = await draw(null, 0);
  const text = JSON.stringify({grindLow, grindHigh, manualLow, manualHigh, none});
  for (const [name, shot, own, other] of [['grind', grindLow, 'grind', 'manual'], ['grind', grindHigh, 'grind', 'manual'], ['manual', manualLow, 'manual', 'grind'], ['manual', manualHigh, 'manual', 'grind']]) {
    assert.ok(shot.art[own] !== null && shot.art[other] === null, `the ${name} meter alone is drawn from its art: ${text}`);
    assert.ok(shot[own].arc > 600 && shot[own].glove > 150, `the ${name} meter shows its painted arc and gloved pointer: ${text}`);
  }
  // A grind's needle runs across and a manual's sinks toward the tail, as in the main game.
  assert.ok(grindHigh.grind.x - grindLow.grind.x > .2, 'the grind pointer follows the balance across: ' + text);
  assert.ok(manualHigh.manual.y - manualLow.manual.y > .2, 'the manual pointer follows the balance down: ' + text);
  assert.ok(none.grind.arc + none.grind.glove + none.manual.arc + none.manual.glove < 40, 'no meter is drawn without a reading: ' + text);
  const art = asked.filter(path => /(^|\/)hud\/balance-/.test(path));
  assert.ok(art.length === 5 && art.every(path => path.startsWith('hud/balance-')), 'the meter art is fetched once, from the site: ' + JSON.stringify(art));
  return {manual: engine.manual.mode, grind: engine.grind.mode, art: art.length, across: +(grindHigh.grind.x - grindLow.grind.x).toFixed(2), down: +(manualHigh.manual.y - manualLow.manual.y).toFixed(2)};
}
