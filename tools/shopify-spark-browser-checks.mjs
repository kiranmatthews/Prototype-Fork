import assert from 'node:assert/strict';

/** A straight, level rail on the Beach, long enough for every grind he can
 * switch into. Straight, so a spark Shopify lays between two far-apart frames
 * still lies on it at any frame rate. */
const SPARK_RAIL = 'grind_server_unit.001';

/** Runs `body` with the page's clock moving one sixtieth of a second a drawn
 * frame, however slowly this browser draws, so a grind or a roll lasts the
 * frames it would at 60 fps. The clock starts a second ahead of the browser's,
 * so no frame already asked for sees time run backwards. */
async function steadily(page, body) {
  await page.evaluate(() => {
    const realNow = performance.now, realFrame = window.requestAnimationFrame;
    let clock = realNow.call(performance) + 1000, drawn = null;
    performance.now = () => clock;
    window.requestAnimationFrame = callback => realFrame.call(window, stamp => {
      if (stamp !== drawn) { drawn = stamp; clock += 1000 / 60; }
      callback(clock);
    });
    window.__sparkClockRestore = () => { performance.now = realNow; window.requestAnimationFrame = realFrame; };
  });
  try {
    return await body();
  } finally {
    await page.evaluate(() => { window.__sparkClockRestore?.(); delete window.__sparkClockRestore; });
  }
}

/** Shopify's grind sparks come off BoneMan's board where it meets the rail, as
 * they come off its own skater's. Its emitter reads the board from the rig's
 * two axle bones, the contact its grind loads and the rail under it; while he
 * rides, the park hands it his board (`BoardSparks`) in place of the hidden
 * skater's. Run on a BoneMan page on the Beach, through the page's own frames:
 * he grinds a straight, level rail, and every spark Shopify makes is measured
 * from the line his board rides, 9 cm (his metres) above the rail's own line.
 * Then each grind he can switch into names the contact it loads, and the axles
 * it hands over are his own, as drawn. */
export async function checkShopifyGrindSparks(page) {
  const run = await steadily(page, () => page.evaluate(async railName => {
    const {native: n, host, controls} = shopifyBoneMan, p = n.player, R = n.diagnostics.riderScale, K = 1 / R;
    const rail = n.level.rails.find(r => r.object?.name === railName);
    if (!rail) return null;
    const meshes = []; host.scene().traverse(o => { if (o.name === 'grind-sparks') meshes.push(o); });
    const seen = meshes.map(m => Float32Array.from(m.geometry.attributes.sparkSpawn.array));
    // The sparks born since the last call: the slots whose spawn point changed.
    const born = () => {
      const out = [];
      meshes.forEach((mesh, k) => {
        const a = mesh.geometry.attributes.sparkSpawn.array, s = seen[k];
        for (let i = 0; i < a.length; i += 4) if (a[i] !== s[i] || a[i + 1] !== s[i + 1] || a[i + 2] !== s[i + 2]) out.push([a[i], a[i + 1], a[i + 2]]);
        s.set(a);
      });
      return out;
    };
    const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false,
      grabHeld: false, grabPressed: false, grindHeld: false, grindPressed: false, transferPressed: false, transferHeld: false, lookX: 0, lookY: 0});
    // The page's own loop steps and draws him, on this input.
    n.step = () => Object.getPrototypeOf(n).step.call(n, input);
    n.frame = (_, alpha) => Object.getPrototypeOf(n).frame.call(n, input, alpha);
    const V = p.pos.constructor, Y = new V(0, 1, 0);
    const offRail = [];
    let sparks = 0, grindFrames = 0, high = -Infinity, low = Infinity, across = 0, spread = 0, wide = -Infinity;
    try {
      const L = rail.totalLength, at = rail.pointAt(L * .1), dir = rail.tangentAt(L * .1);
      sim.teleported({x: at.x * R, y: (at.y + .18) * R + host.bodyOffset, z: at.z * R, yawDeg: Math.atan2(-dir.x, -dir.z) * 180 / Math.PI});
      n.frame(input, 0); p.mountBoardFromFoot(); p.pos.copy(at); p.pos.y += .18; p.axisF.copy(dir).setY(0).normalize(); p.speed = 6 * K;
      p.grounded = false; p.state = 'air'; p.airFromSkate = true; p.airGrav = 'board'; p.vVel = -1;
      Object.assign(input, {grindHeld: true, grindPressed: true});
      await new Promise(requestAnimationFrame); born();
      for (let i = 0; i < 600 && (i < 10 || p.state === 'grind') && grindFrames < 60; i++) {
        await new Promise(requestAnimationFrame);
        const fresh = born();
        if (p.state !== 'grind') continue;
        grindFrames++;
        for (const spark of fresh) {
          // The point his board rides over this spark: the rail's line, 9 cm up off it.
          const q = new V(spark[0], spark[1], spark[2]).multiplyScalar(K), on = rail.closest(q);
          const right = new V().crossVectors(Y, on.tangent).normalize(), up = new V().crossVectors(on.tangent, right).normalize();
          const off = q.sub(on.point.addScaledVector(up, .09));
          const h = off.dot(up) * R, a = off.dot(right) * R;
          // Shopify scatters a spark up to 2 cm along the world's x and along its z,
          // so across a rail at an angle it can land up to 2√2 cm out.
          const reach = .02 * (Math.abs(right.x) + Math.abs(right.z));
          sparks++; high = Math.max(high, h); low = Math.min(low, h); across = Math.max(across, Math.abs(a));
          spread = Math.max(spread, reach); wide = Math.max(wide, Math.abs(a) - reach);
          if (offRail.length < 5 && (h < -.005 || h > .025 || Math.abs(a) > reach + .005)) offRail.push([+h.toFixed(3), +a.toFixed(3)]);
        }
      }
    } finally {
      delete n.step; delete n.frame;
    }
    const measured = {sparks, grindFrames, high: +high.toFixed(3), low: +low.toFixed(3), across: +across.toFixed(3), spread: +spread.toFixed(3),
      wide: +wide.toFixed(3), offRail};
    // A park that hands Shopify's effects nothing of his board has no more to show.
    if (typeof sim.boneManBoard !== 'function') return {...measured, styles: null, off: null};
    // Each grind he can switch into, and the contact Shopify's sparks are handed for it.
    const tick = () => { n.step(input); n.frame(input, 0); input.grindPressed = false; };
    const L = rail.totalLength, at = rail.pointAt(L * .3), dir = rail.tangentAt(L * .3);
    sim.teleported({x: at.x * R, y: (at.y + .18) * R + host.bodyOffset, z: at.z * R, yawDeg: Math.atan2(-dir.x, -dir.z) * 180 / Math.PI});
    n.frame(input, 0); p.mountBoardFromFoot(); p.pos.copy(at); p.pos.y += .18; p.axisF.copy(dir).setY(0).normalize(); p.speed = 4 * K;
    p.grounded = false; p.state = 'air'; p.airFromSkate = true; p.airGrav = 'board'; p.vVel = -1;
    Object.assign(input, {grindHeld: true, grindPressed: true, moveX: 0, moveY: 0}); for (let i = 0; i < 4; i++) tick();
    const board = n.presentation.skate.retarget.board, source = {rig: null, contact: 'center', position: null, quaternion: null, grinding: true, surfaceY: 0, railPoint: null, railDir: null, copingEntryLeft: 1};
    const styles = {};
    for (const [name, x, y] of [['normal', 0, 0], ['five0', 0, -1], ['nose', 0, 1], ['board', 1, 0], ['crook', 1, 1], ['smith', -1, -1]]) {
      if (name !== 'normal') { Object.assign(input, {moveX: x, moveY: y, grindPressed: true}); tick(); Object.assign(input, {moveX: 0, moveY: 0}); }
      for (let i = 0; i < 8; i++) tick();
      if (p.state !== 'grind') break;
      const view = sim.boneManBoard(source), drawn = n.renderProxy.drawn(board), wheels = {};
      drawn.traverse(o => { if (/^Wheel_/.test(o.name) && o.geometry) { o.geometry.computeBoundingBox(); wheels[o.name] = o.geometry.boundingBox.getCenter(new o.position.constructor()).applyMatrix4(o.matrixWorld); } });
      const axle = name => { const v = new V(); view.rig.getObjectByName(name).getWorldPosition(v); return v; };
      const front = axle('Front_Axle'), back = axle('Back_Axle');
      const pair = (a, b) => new V(a.x + b.x, a.y + b.y, a.z + b.z).multiplyScalar(.5);
      const nose = new V().setFromMatrixColumn(drawn.matrixWorld, 2).dot(rail.tangentAt(p.grindT).multiplyScalar(p.grindDir)) >= 0;
      styles[name] = {style: p.grindStyle, support: board.userData.skateContact?.support, contact: view.contact, nose,
        front: +front.distanceTo(pair(wheels.Wheel_Front_Left, wheels.Wheel_Front_Right)).toFixed(4),
        back: +back.distanceTo(pair(wheels.Wheel_Rear_Left, wheels.Wheel_Rear_Right)).toFixed(4),
        rail: [view.railPoint.x, view.railPoint.y, view.railPoint.z].map(v => +v.toFixed(3)), surfaceY: +view.surfaceY.toFixed(3),
        line: +(rail.closest(new V(view.railPoint.x, view.railPoint.y, view.railPoint.z).multiplyScalar(K)).distance * R).toFixed(4), coping: view.copingEntryLeft};
    }
    Object.assign(input, {grindHeld: false});
    const off = (() => { shopifyBoneMan.native.active = false; try { return sim.boneManBoard(source); } finally { shopifyBoneMan.native.active = true; } })();
    return {...measured, styles, off};
  }, SPARK_RAIL));
  const text = JSON.stringify(run);
  assert.ok(run, 'the Beach has its ' + SPARK_RAIL);
  assert.ok(run.grindFrames >= 30 && run.sparks >= 30, 'Shopify\'s grind sparks fly while he grinds: ' + text);
  // Within the scatter Shopify gives every spark, and 5 mm more.
  assert.ok(!run.offRail.length && run.low >= -.005 && run.high <= .025 && run.wide <= .005,
    'each spark is born where his board rides the rail, within the 2 cm Shopify scatters them: ' + text);
  assert.ok(run.styles, 'the park hands Shopify\'s effects his board: ' + text);
  const expect = {normal: null, five0: 'backTruck', nose: 'frontTruck', board: 'center', crook: 'frontTruck', smith: 'backTruck'};
  for (const [name, contact] of Object.entries(expect)) {
    const style = run.styles[name];
    assert.ok(style && style.style === name, `he grinds a ${name}: ` + text);
    assert.equal(style.contact, contact ?? (style.nose ? 'backTruck' : 'frontTruck'), `a ${name} sparks from the contact it loads: ` + text);
    assert.ok(style.front < .002 && style.back < .002, `the axles handed over are between his own wheels, as drawn, in a ${name}: ` + text);
    // The rail is level: the line his board rides is its own, 9 cm up.
    assert.ok(Math.abs(style.line - .09 * .625) < .002 && style.coping === 0, `the rail handed over is the one his board rides, in a ${name}: ` + text);
  }
  assert.equal(run.off, null, 'Shopify\'s own skater keeps its own board: ' + text);
  return {sparks: run.sparks, frames: run.grindFrames, height: [run.low, run.high], across: run.across,
    contacts: Object.fromEntries(Object.entries(run.styles).map(([k, v]) => [k, v.contact]))};
}

/** Shopify's board trail streams from the four wheels of its skater's board,
 * and a fire, rainbow, laser or ice trail throws sparks from them. While BoneMan
 * rides, the trail is handed his board (`BoardSparks`), so its sparks come off
 * his wheels as they are drawn. Run on a BoneMan page on the Beach with the fire
 * trail chosen: he rolls across the plaza, through the page's own frames, and
 * every trail spark is measured from the path his nearest wheel took over the
 * frame it was born in. */
export async function checkShopifyBoardTrail(page) {
  const run = await steadily(page, () => page.evaluate(async () => {
    const {native: n, host} = shopifyBoneMan, p = n.player, K = 1 / n.diagnostics.riderScale;
    const meshes = []; host.scene().traverse(o => { if (o.name === 'board-trail-sparks') meshes.push(o); });
    if (!meshes.length) return null;
    const seen = meshes.map(m => Float32Array.from(m.geometry.attributes.sparkSpawn.array));
    const born = () => {
      const out = [];
      meshes.forEach((mesh, k) => {
        const a = mesh.geometry.attributes.sparkSpawn.array, s = seen[k];
        for (let i = 0; i < a.length; i += 4) if (a[i] !== s[i] || a[i + 1] !== s[i + 1] || a[i + 2] !== s[i + 2]) out.push([a[i], a[i + 1], a[i + 2]]);
        s.set(a);
      });
      return out;
    };
    const V = p.pos.constructor, board = n.presentation.skate.retarget.board;
    const names = ['Wheel_Front_Left', 'Wheel_Front_Right', 'Wheel_Rear_Left', 'Wheel_Rear_Right'];
    // His wheel hubs, as the park draws them.
    const hubs = () => { const drawn = n.renderProxy.drawn(board); return names.map(name => new V().setFromMatrixPosition(drawn.getObjectByName(name).matrixWorld)); };
    const toPath = (q, a, b) => {
      const ab = new V().subVectors(b, a), l = ab.lengthSq(), t = l > 1e-12 ? Math.min(1, Math.max(0, new V().subVectors(q, a).dot(ab) / l)) : 0;
      return q.distanceTo(a.clone().addScaledVector(ab, t));
    };
    // Rolling straight across the plaza, as the rolling check starts him.
    const forward = new V(0, 0, 1), plaza = new V(65, 7, -10);
    sim.teleported({x: plaza.x, y: plaza.y + host.bodyOffset, z: plaza.z, yawDeg: 0});
    p.mountBoardFromFoot();
    p.axisF.copy(forward); p.axisL.set(forward.z, 0, -forward.x);
    p.state = 'ride'; p.grounded = p.freeSkate = true; p.speed = 12;
    p.groundHit = p.queryGround(n.level, 0, 0, plaza.y * K + .5);
    p.pos.y = p.groundHit.y; p.rideNormal.copy(p.groundHit.normal); p.prevPos.copy(p.pos);
    p.resetRenderInterpolation(); p.commitRenderStep(n.level);
    await new Promise(requestAnimationFrame); born();
    let last = hubs(), sparks = 0, frames = 0, far = 0;
    const off = [];
    for (let i = 0; i < 240 && sparks < 60 && p.state === 'ride'; i++) {
      await new Promise(requestAnimationFrame);
      const now = hubs(), fresh = born();
      frames++;
      for (const [x, y, z] of fresh) {
        const q = new V(x, y, z), d = Math.min(...now.map((w, k) => toPath(q, last[k], w)));
        sparks++; far = Math.max(far, d);
        if (off.length < 5 && d > .025) off.push(+d.toFixed(3));
      }
      last = now;
    }
    return {sparks, frames, far: +far.toFixed(4), off, state: p.state};
  }));
  const text = JSON.stringify(run);
  assert.ok(run, 'Shopify\'s board trail has its sparks: ' + text);
  assert.ok(run.sparks >= 10, 'the fire trail throws sparks while he rolls: ' + text);
  // Shopify scatters each trail spark up to 1.2 cm each way from its wheel.
  assert.ok(run.far <= .025 && !run.off.length, 'every trail spark comes off one of his wheels, as drawn: ' + text);
  return {sparks: run.sparks, frames: run.frames, far: run.far};
}
