import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// Real Beach freestanding rails (same rails verified by shopify-rail-hop-browser-checks.mjs).
const LOW = {name: 'grind_Skate Rail.011', length: 26.5};
const TALL = {name: 'grind_Skate Rail.011', length: 25.9};

/** Verifies BoneMan's synced movement mechanics in the live Shopify Skate park:
 *  - Skinny-rail tightrope walk (forward + backward, 1–3 s wobble -> slip wipeout,
 *    jump-off into Triangle grind, jump-off and re-land on foot -> hilarious rail wreck)
 *  - On-foot mid-air Spin Glide (including after Abandon Ship, with 360° steering)
 *  - Under-Rail Hang (Circle/Q) while grinding a high freestanding rail */
export async function checkShopifyTightrope(page) {
  await page.evaluate(installShopifyCameraFixture);
  const result = await page.evaluate(([LOW, TALL]) => {
    const {native: n, host, controls} = shopifyBoneMan;
    const p = n.player, R = n.diagnostics.riderScale, K = 1 / R, draw = sim.boneManCamera, level = n.level;
    const V = p.pos.constructor;
    const input = Object.assign(Object.create(controls.input), {
      moveX: 0, moveY: 0,
      jumpHeld: false, jumpPressed: false, jumpReleased: false, jumpCancelled: false,
      grabHeld: false, grabPressed: false,
      spinHeld: false, spinPressed: false,
      grindHeld: false, grindPressed: false,
      transferPressed: false, transferHeld: false,
      lookX: 0, lookY: 0,
    });
    const resetInput = () => Object.assign(input, {
      moveX: 0, moveY: 0,
      jumpHeld: false, jumpPressed: false, jumpReleased: false, jumpCancelled: false,
      grabHeld: false, grabPressed: false,
      spinHeld: false, spinPressed: false,
      grindHeld: false, grindPressed: false,
      transferPressed: false, transferHeld: false,
    });
    const tick = () => {
      n.step(input);
      n.frame(input, 0);
      window.__presentShopifyCamera(draw, host.fixedStep);
      input.jumpPressed = input.jumpReleased = input.jumpCancelled = false;
      input.grabPressed = input.spinPressed = input.grindPressed = input.transferPressed = false;
    };
    const pick = (S) => {
      const rail = level.rails
        .filter((r) => r.object.name === S.name)
        .sort((a, b) => Math.abs(a.totalLength * R - S.length) - Math.abs(b.totalLength * R - S.length))[0];
      if (!rail || Math.abs(rail.totalLength * R - S.length) > 0.35) return null;
      const midT = rail.totalLength * 0.5;
      const mid = rail.pointAt(midT), tan = rail.tangentAt(midT);
      const len = Math.hypot(tan.x, tan.z) || 1;
      return {rail, mid, fx: tan.x / len, fz: tan.z / len};
    };

    const placeAboveRail = (pickInfo, frac = 0.5) => {
      resetInput();
      const t = pickInfo.rail.totalLength * frac;
      const pt = pickInfo.rail.pointAt(t), tan = pickInfo.rail.tangentAt(t);
      const len = Math.hypot(tan.x, tan.z) || 1;
      const fx = tan.x / len, fz = tan.z / len;
      const heading = new V(fx, 0, fz);
      // Place camera looking along the rail first so walkFrame/camDir align cleanly.
      const ground = p.queryGround(level, pt.x - p.pos.x, pt.z - p.pos.z, pt.y + 1);
      const baseY = ground ? ground.y : pt.y - 1.2;
      sim.teleported({
        x: pt.x * R,
        y: baseY * R + host.bodyOffset,
        z: pt.z * R,
        yawDeg: Math.atan2(-fx, -fz) * 180 / Math.PI,
      });
      n.frame(input, 0);
      window.__presentShopifyCamera(draw, host.fixedStep);
      for (let i = 0; i < 6; i++) tick();

      // Now drop BoneMan on foot straight onto the rail top from 0.55 m above it.
      const topY = pt.y + 0.09;
      p.respawn(level, true, true, {position: new V(pt.x, topY + 0.55, pt.z), heading});
      p.pos.set(pt.x, topY + 0.55, pt.z);
      p.prevPos.copy(p.pos);
      p.axisF.copy(heading);
      p.axisL.set(-heading.z, 0, heading.x);
      p.state = 'air';
      p.grounded = false;
      p.freeSkate = false;
      p.airFromSkate = false;
      p.airGrav = 'foot';
      p.airRose = true;
      p.vVel = -1.5;
      p.speed = 0;
      p.walkVelocity.set(0, 0, 0);
      p.resetRenderInterpolation();
      for (let i = 0; i < 45; i++) {
        tick();
        if (p.tightropeWalking || p.tightropeWreckActive || (p.grounded && p.state === 'ride')) break;
      }
      return {fx, fz, topY};
    };

    const low = pick(LOW);
    const tall = pick(TALL);
    if (!low || !tall) return {missing: {low: Boolean(low), tall: Boolean(tall)}};

    // 1. Tightrope walk forward + backward on real Beach freestanding rail.
    const {fx, fz} = placeAboveRail(low, 0.5);
    const walkStart = p.pos.clone();
    const enteredTightrope = p.tightropeWalking && p.tightropeState === 'steady' && n.diagnostics.tightrope;
    const clearCamera = n.armFraming.clear;
    resetInput();
    input.moveY = 1;
    for (let i = 0; i < 20 && p.tightropeWalking; i++) tick();
    const afterFwd = p.pos.clone();
    const fwdDist = ((afterFwd.x - walkStart.x) * fx + (afterFwd.z - walkStart.z) * fz) * R;
    const stillWalkingAfterFwd = p.tightropeWalking;
    input.moveY = -1;
    for (let i = 0; i < 20 && p.tightropeWalking; i++) tick();
    const afterBack = p.pos.clone();
    const backDist = ((afterFwd.x - afterBack.x) * fx + (afterFwd.z - afterBack.z) * fz) * R;
    const stillWalkingAfterBack = p.tightropeWalking;

    // 2. Wait out balance -> wild flailing wobble -> same-direction slip wipeout.
    placeAboveRail(low, 0.5);
    resetInput();
    const headNode = p.animationRig?.root?.getObjectByName('head') ?? p.headM;
    const armLNode = p.animationRig?.root?.getObjectByName('shoulder-left');
    let sawWobble = false, slippedBail = false;
    let wobbleLeanSum = 0, wobbleLeanSamples = 0;
    let minArmSwing = Infinity, maxArmSwing = -Infinity;
    let slipPerpX = 0, slipPerpZ = 0, slipStartX = 0, slipStartZ = 0;
    const headWorld = new V();
    for (let i = 0; i < 260; i++) {
      tick();
      if (p.tightropeLosingBalance && n.diagnostics.tightropeState === 'wobble') {
        sawWobble = true;
        const side = p.tightropeSlipSide < 0 ? -1 : 1;
        slipPerpX = -p.axisF.z * side;
        slipPerpZ = p.axisF.x * side;
        if (p.tightropeWobble > 0.5 && headNode) {
          p.group.updateMatrixWorld(true);
          headNode.getWorldPosition(headWorld);
          wobbleLeanSum += (headWorld.x - p.pos.x) * slipPerpX + (headWorld.z - p.pos.z) * slipPerpZ;
          wobbleLeanSamples++;
        }
        if (armLNode) {
          minArmSwing = Math.min(minArmSwing, armLNode.rotation.x);
          maxArmSwing = Math.max(maxArmSwing, armLNode.rotation.x);
        }
      }
      if (p.isBailing && !p.tightropeWalking) {
        slippedBail = true;
        slipStartX = p.pos.x;
        slipStartZ = p.pos.z;
        break;
      }
    }
    for (let i = 0; i < 12 && slippedBail; i++) tick();
    const wobbleLean = wobbleLeanSamples > 0 ? wobbleLeanSum / wobbleLeanSamples : 0;
    const slipDisp = slippedBail ? (p.pos.x - slipStartX) * slipPerpX + (p.pos.z - slipStartZ) * slipPerpZ : 0;
    const flailArmSpan = Number.isFinite(minArmSwing) ? maxArmSwing - minArmSwing : 0;
    const slipSameSide = wobbleLean > 0.05 && slipDisp > 0.08;

    // 2b. Walk cleanly off both ends of a Beach freestanding rail (forward and backward).
    let walkOffFwdOk = false, walkOffBackOk = false;
    const endFrac = Math.min(0.15, 0.5 / Math.max(2, low.rail.totalLength));
    for (const [isFwd, frac, moveY] of [[true, 1 - endFrac, 1], [false, endFrac, -1]]) {
      placeAboveRail(low, frac);
      resetInput();
      input.moveY = moveY;
      let stepped = false;
      for (let i = 0; i < 70; i++) {
        tick();
        if (!p.tightropeWalking) {
          stepped = p.state === 'air' && !p.isBailing && p.animationClipHint === 'player.fall';
          for (let k = 0; k < 6 && stepped; k++) {
            tick();
            if (p.tightropeWalking || p.isBailing) stepped = false;
          }
          break;
        }
      }
      if (isFwd) walkOffFwdOk = stepped;
      else walkOffBackOk = stepped;
    }

    // 3. Jump off tightrope + press/hold Triangle -> lands in a grind without wrecking.
    placeAboveRail(low, 0.5);
    resetInput();
    for (let i = 0; i < 6; i++) tick();
    input.jumpPressed = true; input.jumpHeld = true; tick();
    for (let i = 0; i < 5; i++) tick();
    input.jumpHeld = false; input.jumpReleased = true; tick();
    let landedGrind = false, grindWrecked = false;
    for (let i = 0; i < 80; i++) {
      if (i === 8) input.grindPressed = true;
      input.grindHeld = i >= 8;
      tick();
      if (p.tightropeWreckActive || p.isBailing) grindWrecked = true;
      if (p.state === 'grind') { landedGrind = true; break; }
    }

    // 4. Jump off tightrope + try to land back on foot -> zero-bounce physical ragdoll nutshot!
    placeAboveRail(low, 0.5);
    resetInput();
    for (let i = 0; i < 6; i++) tick();
    input.jumpPressed = true; input.jumpHeld = true; tick();
    for (let i = 0; i < 5; i++) tick();
    input.jumpHeld = false; input.jumpReleased = true; tick();
    let sawNutshot = false, nutshotRagdoll = false, nutshotPeakVy = -Infinity;
    for (let i = 0; i < 120; i++) {
      tick();
      if (!sawNutshot && p.isBailing && p.tightropeWreckActive && n.diagnostics.tightropeWreck && n.diagnostics.railBailType === 'nutshot') {
        sawNutshot = true;
        nutshotRagdoll = Boolean(p.articulated?.active && p.articulated.rail === low.rail);
      }
      if (sawNutshot) nutshotPeakVy = Math.max(nutshotPeakVy, p.vVel);
    }

    // 4b. First-jump Body Slam directly onto Beach freestanding rail -> heavy ragdoll rail slam!
    resetInput();
    const slamPt = low.rail.pointAt(low.rail.totalLength * 0.5);
    const slamTan = low.rail.tangentAt(low.rail.totalLength * 0.5);
    const slamLen = Math.hypot(slamTan.x, slamTan.z) || 1;
    const slamHeading = new V(slamTan.x / slamLen, 0, slamTan.z / slamLen);
    p.respawn(level, true, true, {position: new V(slamPt.x, slamPt.y + 2.7, slamPt.z), heading: slamHeading});
    p.pos.set(slamPt.x, slamPt.y + 2.7, slamPt.z);
    p.prevPos.copy(p.pos);
    p.axisF.copy(slamHeading);
    p.axisL.set(-slamHeading.z, 0, slamHeading.x);
    p.state = 'air';
    p.grounded = false;
    p.freeSkate = false;
    p.airFromSkate = false;
    p.airGrav = 'foot';
    p.airRose = true;
    p.vVel = 0.2;
    p.speed = 0;
    p.walkVelocity.set(0, 0, 0);
    p.resetRenderInterpolation();
    let sawRailSlam = false, railSlamSeverity = 0;
    for (let i = 0; i < 90; i++) {
      if (i === 1) { input.grabPressed = true; input.grabHeld = true; }
      else { input.grabHeld = false; }
      tick();
      if (p.isBailing && n.diagnostics.railBailType === 'slam') {
        sawRailSlam = Boolean(p.articulated?.active && p.articulated.rail === low.rail);
        railSlamSeverity = p.bailSeverity;
        break;
      }
    }

    // 5. Under-Rail Hang (press Circle/Q) on a real high-clearance Beach rail!
    resetInput();
    let highSpot = null;
    for (const rail of level.rails) {
      if (rail.coping || rail.trip || rail.totalLength < 4) continue;
      for (const frac of [0.25, 0.5, 0.75]) {
        const prevT = p.grindT;
        p.grindT = rail.totalLength * frac;
        const ok = p.underClearance(rail, level);
        p.grindT = prevT;
        if (ok) { highSpot = {rail, frac, pt: rail.pointAt(rail.totalLength * frac)}; break; }
      }
      if (highSpot) break;
    }
    let grindingTall = false, sawUnderRail = false;
    if (highSpot) {
      const t = highSpot.rail.totalLength * highSpot.frac;
      const tallMid = highSpot.rail.pointAt(t);
      const tallTan = highSpot.rail.tangentAt(t);
      const tLen = Math.hypot(tallTan.x, tallTan.z) || 1;
      const tHeading = new V(tallTan.x / tLen, 0, tallTan.z / tLen);
      sim.teleported({
        x: tallMid.x * R,
        y: (tallMid.y + 0.4) * R + host.bodyOffset,
        z: tallMid.z * R,
        yawDeg: Math.atan2(-tHeading.x, -tHeading.z) * 180 / Math.PI,
      });
      n.frame(input, 0);
      window.__presentShopifyCamera(draw, host.fixedStep);
      p.respawn(level, true, true, {position: new V(tallMid.x, tallMid.y + 0.65, tallMid.z), heading: tHeading});
      p.pos.set(tallMid.x, tallMid.y + 0.65, tallMid.z);
      p.prevPos.copy(p.pos);
      p.axisF.copy(tHeading);
      p.axisL.set(-tHeading.z, 0, tHeading.x);
      p.state = 'air';
      p.grounded = false;
      p.freeSkate = true;
      p.airFromSkate = true;
      p.speed = 9;
      p.vVel = -1;
      p.resetRenderInterpolation();
      let underTapped = false;
      for (let i = 0; i < 80; i++) {
        if (!grindingTall) {
          input.grindPressed = i === 0;
          input.grindHeld = true;
        } else {
          input.grindHeld = false;
          input.grabPressed = !underTapped;
          input.grabHeld = true;
          underTapped = true;
        }
        tick();
        if (p.state === 'grind') grindingTall = true;
        if (p.railUnder && n.diagnostics.railUnder) { sawUnderRail = true; break; }
      }
    }

    // 6. Mid-Air Spin Glide on open plaza (normal foot jump + after Abandon Ship).
    resetInput();
    sim.teleported({x: 65, y: 7.58, z: -10, yawDeg: 90});
    n.frame(input, 0);
    window.__presentShopifyCamera(draw, host.fixedStep);
    for (let i = 0; i < 20; i++) tick();
    input.jumpPressed = true; input.jumpHeld = true; tick();
    for (let i = 0; i < 12; i++) tick();
    input.jumpHeld = false; input.jumpReleased = true; tick();
    let sawSpinGlide = false, minGlideVy = Infinity;
    const glideStart = p.pos.clone();
    for (let i = 0; i < 90 && !p.grounded; i++) {
      if (!sawSpinGlide && p.vVel <= 0.4) { input.spinPressed = true; input.spinHeld = true; }
      if (input.spinHeld) input.moveX = 1;
      tick();
      if (p.airSpinGliding && n.diagnostics.spinGliding) {
        sawSpinGlide = true;
        minGlideVy = Math.min(minGlideVy, p.vVel);
      }
    }
    const glideDrift = Math.hypot(p.pos.x - glideStart.x, p.pos.z - glideStart.z) * R;

    // Abandon Ship -> Mid-Air Spin Glide
    resetInput();
    sim.teleported({x: 65, y: 7.58, z: -10, yawDeg: 90});
    n.frame(input, 0);
    window.__presentShopifyCamera(draw, host.fixedStep);
    for (let i = 0; i < 12; i++) tick();
    input.moveY = 1; input.jumpPressed = true; input.jumpHeld = true; tick();
    for (let i = 0; i < 36; i++) tick();
    input.jumpHeld = false; input.jumpReleased = true; tick(); // ollie
    input.moveY = 0;
    for (let i = 0; i < 4; i++) tick();
    // A rapid double tap of Cross: a tap, then the press whose release throws the board.
    input.jumpPressed = true; input.jumpHeld = true; tick();
    input.jumpHeld = false; input.jumpReleased = true; tick();
    input.jumpPressed = true; input.jumpHeld = true; tick();
    tick();
    input.jumpHeld = false; input.jumpReleased = true; tick(); // Abandon Ship!
    const abandoned = p.emergencyEjectLandingPending && !p.boardRolling;
    let sawAbandonGlide = false;
    for (let i = 0; i < 80 && !p.grounded; i++) {
      if (i === 4) { input.spinPressed = true; input.spinHeld = true; input.moveX = -1; }
      tick();
      if (p.airSpinGliding) { sawAbandonGlide = true; break; }
    }

    return {
      enteredTightrope,
      clearCamera,
      fwdDist: +fwdDist.toFixed(2),
      stillWalkingAfterFwd,
      backDist: +backDist.toFixed(2),
      stillWalkingAfterBack,
      sawWobble,
      slippedBail,
      wobbleLean: +wobbleLean.toFixed(3),
      slipDisp: +slipDisp.toFixed(3),
      flailArmSpan: +flailArmSpan.toFixed(2),
      slipSameSide,
      walkOffFwdOk,
      walkOffBackOk,
      landedGrind,
      grindWrecked,
      sawNutshot,
      nutshotRagdoll,
      nutshotPeakVy: Number.isFinite(nutshotPeakVy) ? +nutshotPeakVy.toFixed(2) : null,
      sawRailSlam,
      railSlamSeverity: +railSlamSeverity.toFixed(2),
      grindingTall,
      sawUnderRail,
      sawSpinGlide,
      minGlideVy: +minGlideVy.toFixed(2),
      glideDrift: +glideDrift.toFixed(2),
      abandoned,
      sawAbandonGlide,
    };
  }, [LOW, TALL]);

  const text = JSON.stringify(result);
  assert.ok(!result.missing, `Beach freestanding rails missing: ${text}`);
  assert.ok(result.enteredTightrope && result.clearCamera, `failed to enter tightrope walk on Beach rail: ${text}`);
  assert.ok(result.stillWalkingAfterFwd && result.fwdDist > 0.3, `forward tightrope walk failed: ${text}`);
  assert.ok(result.stillWalkingAfterBack && result.backDist > 0.2, `backward tightrope walk failed: ${text}`);
  assert.ok(result.sawWobble && result.slippedBail && result.slipSameSide && result.flailArmSpan > 0.8,
    `expected frantic flailing wobble then same-direction slip wipeout: ${text}`);
  assert.ok(result.walkOffFwdOk && result.walkOffBackOk,
    `expected clean forward & backward end-of-rail walk-off on Beach rail: ${text}`);
  assert.ok(result.landedGrind && !result.grindWrecked, `expected clean jump-to-grind recovery off tightrope: ${text}`);
  assert.ok(result.sawNutshot && result.nutshotRagdoll && result.nutshotPeakVy !== null && result.nutshotPeakVy <= 0.7,
    `expected zero-bounce physical ragdoll nutshot on foot re-land: ${text}`);
  assert.ok(result.sawRailSlam && result.railSlamSeverity >= 20,
    `expected impactful rail Body Slam ragdoll bail on Beach rail: ${text}`);
  assert.ok(result.grindingTall && result.sawUnderRail, `expected under-rail hang on tall Beach freestanding rail: ${text}`);
  assert.ok(result.sawSpinGlide && result.minGlideVy > -6 && result.glideDrift > 1.2, `expected on-foot mid-air Spin Glide with steering in Shopify Skate: ${text}`);
  assert.ok(result.abandoned && result.sawAbandonGlide, `expected Abandon Ship -> Spin Glide in Shopify Skate: ${text}`);
  return result;
}
