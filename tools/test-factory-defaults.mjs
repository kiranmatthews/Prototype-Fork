import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';

const expected = JSON.parse(await readFile(
  new URL('./fixtures/chrome-factory-defaults.json', import.meta.url), 'utf8',
));
const server = await createServer({
  appType: 'custom', logLevel: 'silent', server: { middlewareMode: true },
});
try {
  const { TUNING } = await server.ssrLoadModule('/src/tuning.ts');
  // Camera v18 expresses this same captured shot as actual distance + angle.
  // Milk attraction became tunable after this browser capture.
  const expectedTuning = { ...expected.tuning,
    crawlSpeed: 1.1, // Stride-paced crawl introduced after the browser capture.
    parkCamHeight: 5.1,
    parkCamDist: 5.05,
    // The park camera's rows at Shopify's values (its old tilt, FOV and speed FOV rows are retired).
    parkCamLens: 66.67, parkCamElevation: 28, parkCamAim: 1.6, parkCamTilt: -3, parkCamFollow: .25,
    parkCamTurn: 14, parkCamSwing: 1, parkCamLookSpeed: 180, parkCamLookReturn: .9, parkCamRollingLook: 1,
    parkCamWallIn: 16, parkCamWallOut: 7, parkCamWallDist: 12 * 0.3048 * 1.25, parkCamWallHeight: 1.6383,
    parkCamWallTilt: 10.313240312354818, parkCamStrafeHold: 0, parkCamPhoneLens: 0,
    // The board rules' rows from the owner's answers: the held climb, the side-on turn-round
    // and the slow catch that slides back down a rail.
    climbHoldSpeed: 3, boardTurnRound: .45, grindSlideBackEntry: 2.5,
    // Additional authored controls introduced after the historical browser capture.
    grindTransferSpeed:4.8,grindTrickBoost:3,pipeTurnRate:104,teeterEdgeDistance:.35,
    launchBackLean:.15,launchSomersault:1,launchSomersaultDeadline:55,launchSomersaultEase:1,
    launchSomersaultEnd:100,launchSomersaultMinSpeed:7.2,launchSomersaultStart:22,
    trampolineAirJumpMax:15,trampolineAirJumpMin:10.5,
    trickLandBoost:1.25,trickLandBoostHold:4,trickLandBoostMax:5,
    camDist: 5.05, camPitch: 25.35, milkMagnetRange: 1.75,
    doubleJumpHorizontalScale: 1, // v26: the second jump retains directional travel
    jumpFlipMinSpeed: 8.85, // D chooses the roll from the authored takeoff-speed threshold
    boardAbandonSteering: 25, // v28: gentler steering after the deliberate board jump-off
    // v33 (c1876094): a neutral coast breaks wood from 8.5 m/s. TNT keeps the captured 12.5 m/s under its own key.
    smashSpeed: 8.5, tntSmashSpeed: 12.5,
    // 91fe4413, the designated movement/animation baseline: the crawl is paced
    // by its 0.9 m stride (was 3.5 m/s) so a planted hand no longer slides.
    crawlSpeed: 1.1,
    // Wall plant (timed wall kick on foot, wallplant on the board).
    wallPlantWindow:.2,wallPlantBuffer:.2,wallPlantMinSpeed:3,wallPlantStick:.08,wallPlantUp:12.5,wallPlantOut:9.5,
    wallPlantSteer:22,wallPlantBoardUp:12.5,wallPlantBoardKeep:.9,wallPlantBoardOutMin:9.5,wallPlantLedgeYield:1,
    // The board's double jump (one tap of X in an ollie's air) and Abandon Ship's rapid double tap.
    boardDoubleJumpVelocity:8.5,boardEjectDoubleTap:.3,
    // Mid-air spin glide (on foot only, off the skateboard).
    spinGlide:1,spinGlideDuration:.75,spinGlideLift:1.8,spinGlideGravity:15,spinGlideMaxFall:3.2,spinGlideControl:1.05,spinGlideEase:.14,
    hugeDropDistance: 24, // v25: retain the historical capture while promoting forgiving drop judgement
    grindCalm:.5,balanceSpeedEffect:.75,balanceGrace:1,balanceRamp:.18,balanceRampMax:2.5,bailGrace:0,
    balanceInertia:.7,balanceGravity:4.5,balanceEdgePower:3,balanceSafePeriod:.25,
    balanceControl:3.4,balanceDrift:.7,balanceEntryLean:.1,manualControl:4,manualDrift:.5,manualCalm:.35,manualArmWindow:.35,lipControl:2.2,balanceReentryRelief:.1 };
  delete expectedTuning.camTilt;
  delete expectedTuning.camOffset;
  delete expectedTuning.underRailCooldown;
  assert.deepEqual(TUNING, expectedTuning);
  const { CrtGuestSettings } = await server.ssrLoadModule('/src/crt-guest/settings.ts');
  const crt = new CrtGuestSettings({ storage: null });
  assert.deepEqual(crt.exportPreset(), expected.crt);
  crt.setEnabled(true);
  crt.resetAllDefaults();
  assert.deepEqual(crt.exportPreset(), expected.crt);
  const { VisualTreatmentSettings, VISUAL_TREATMENT_PRESETS } =
    await server.ssrLoadModule('/src/visual-treatment/settings.ts');
  const look = new VisualTreatmentSettings(null);
  assert.deepEqual(look.value, expected.look);
  look.applyPreset(VISUAL_TREATMENT_PRESETS.neutral);
  assert.equal(look.value.bloom.intensity, 0);
  look.reset();
  assert.deepEqual(look.value, expected.look);
  const character = await server.ssrLoadModule('/src/character/settings.ts');
  assert.equal(character.DEFAULT_CHARACTER_HEAD_STYLE, 'skull');
  assert.equal(character.DEFAULT_CHARACTER_TAIL_VISIBLE, expected.tail);
  // (the capture was taken with the BoolieRoo head on; that head is removed, so the fixture
  //  carries the Skull profile the same capture recorded beside it)
  assert.equal(expected.headStyle, character.DEFAULT_CHARACTER_HEAD_STYLE);
  const proportions = new character.CharacterProportionSettings(null);
  assert.equal(proportions.activeHeadProfile, 'skull');
  assert.deepEqual(proportions.value, expected.character);
  // Storm became the second head (5f5fd3d3) after the browser capture, with its own authored profile.
  assert.deepEqual(proportions.headProfiles, { ...expected.headProfiles,
    storm: { headSize: 1.64, headWidth: 1.04, headDepth: 1.06, neckLength: .01, headForwardOffset: -.045, headRestPitch: 0 },
  });
  const { characterCollisionHeight, characterDesignHeight } =
    await server.ssrLoadModule('/src/character/collisionDimensions.ts');
  const historicalCalibration = {
    ...expected.character, headSize: 1.55, neckLength: 0,
  };
  assert.equal(characterCollisionHeight(expected.character, 'skull'),
    0.92 * (characterDesignHeight(expected.character, 'skull') /
      characterDesignHeight(historicalCalibration, 'skull')),
    'promoting appearance defaults must not recalibrate the captured hitbox');
  proportions.patch({ headSize: 1, shoulderWidth: 1 });
  proportions.reset();
  assert.deepEqual(proportions.value, expected.character);
  assert.deepEqual(proportions.getHeadProfile('skull'), expected.headProfiles.skull);
  const { createPlayerStarterClips } = await server.ssrLoadModule('/src/animation/playerCatalog.ts');
  assert.equal(createPlayerStarterClips().find(c => c.id === 'player.run').playbackSpeed,
    expected.runPlaybackSpeed);
  console.log('Validated captured Chrome factory defaults and Reset paths.');
} finally {
  await server.close();
}
