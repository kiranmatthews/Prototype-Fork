import './style.css';
import * as THREE from 'three';
import { Player } from '../player';
import { Input } from '../input';
import { Level } from '../level';
import { CONST } from '../tuning';
import { RigBinding, createPlayerStarterAnimationSuite } from '../animation';
import { createCharacterAnimationRuntime } from '../characterAnimationRuntime';
import {
  GameplayAnimationPresentation,
  gameplayAnimationDocument,
  prepareGameplayAnimationAssets,
} from '../gameplayAnimationScheme';
import { BailTrial, trials, yard, type Trial } from './trials';
import { CorridorCamera } from '../corridorCamera';
import { CameraHeroFraming } from '../cameraHeroFraming';
import type { BailPhysics } from '../character/skaterRagdoll';

function element<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}
const canvas = element<HTMLCanvasElement>('view'),
  incident = element<HTMLSelectElement>('incident');
const phase = element('phase'),
  contact = element('contact'),
  timing = element('time');
const replay = element<HTMLButtonElement>('replay'),
  pause = element<HTMLButtonElement>('pause'),
  step = element<HTMLButtonElement>('step');
for (const [id, label] of Object.entries(trials)) incident.add(new Option(label, id));
const requested = new URLSearchParams(location.search);
const entry = requested.get('incident') ?? 'rolling';
incident.value = Object.prototype.hasOwnProperty.call(trials, entry) ? entry : 'rolling';

async function openLab(): Promise<void> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(devicePixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd5e5dc);
  scene.fog = new THREE.Fog(0xd5e5dc, 37, 95);
  scene.add(new THREE.HemisphereLight(0xfff6da, 0x83aaa4, 2));
  const sun = new THREE.DirectionalLight(0xffebc1, 2.5);
  scene.add(sun, sun.target);
  const boardwalk = incident.value === 'boardwalk';
  // Beachside is a built-in level: attach the built-in level sources before
  // the toolkit reads one (src/levelSources.ts). The yard carries its own
  // data, so its incidents never download them.
  if (boardwalk) await import('../builtinLevels');
  const level = new Level(scene, boardwalk
    ? { id: 'beachfront', name: 'Beachside Run' }
    : { id: 'bail-yard', name: yard.name, data: yard });
  level.setRunModesEnabled(false);
  if (!boardwalk) {
    const marks = new THREE.GridHelper(64, 64, 0x668881, 0x89aba1);
    marks.position.set(0, 0.006, -6);
    marks.material.transparent = true;
    marks.material.opacity = 0.48;
    marks.material.depthWrite = false;
    scene.add(marks);
  }
  const player = new Player(scene);
  player.setCharacterHeadStyle('skull');
  // A single contact decal keeps the rider grounded on the yard’s unlit floor.
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 64;
  const ctx = shadowCanvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  gradient.addColorStop(0, 'rgba(20,38,35,.44)');
  gradient.addColorStop(1, 'rgba(20,38,35,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.75),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shadowCanvas),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  const assets = await prepareGameplayAnimationAssets();
  const binding = RigBinding.fromSculptRuntime(player.animationRig.root, { strict: false });
  const runtime = createCharacterAnimationRuntime(
    player,
    gameplayAnimationDocument(
      createPlayerStarterAnimationSuite(binding.definition),
      binding.definition,
      assets.jak,
    ),
  );
  const presentation = new GameplayAnimationPresentation(player, scene, assets);
  if (requested.get('physics') === 'classic') {
    player.bailPhysics = 'classic';
    document.querySelector<HTMLInputElement>('input[value=classic]')!.checked = true;
  }
  const trial = new BailTrial(player, level, incident.value as Trial),
    live = new Input(false),
    approach = new Input(true);
  // The lab's own views look at him from a set place with a long lens. The game camera is the game's.
  const LAB_LENS = 37;
  const camera = new THREE.PerspectiveCamera(LAB_LENS, 1, 0.04, 160);
  const gameCamera = new CorridorCamera();
  const railFraming = new CameraHeroFraming();
  const target = new THREE.Vector3(),
    look = new THREE.Vector3(),
    offset = new THREE.Vector3();
  const cameraMenu = element<HTMLSelectElement>('camera'),
    rateMenu = element<HTMLSelectElement>('rate');
  const view = requested.get('camera');
  if (view && Array.from(cameraMenu.options).some((option) => option.value === view)) cameraMenu.value = view;
  const bones = [
    'wrist-right',
    'wrist-left',
    'knee-right',
    'knee-left',
    'hip-right',
    'hip-left',
    'shoulder-right',
    'shoulder-left',
    'head',
    'ankle-right',
    'ankle-left',
  ];
  const nodes = bones.map((name) => player.animationRig.root.getObjectByName(name));
  const heights = [0.12, 0.12, 0.13, 0.13, 0.15, 0.15, 0.15, 0.15, 0.2, 0.12, 0.12];
  const point = new THREE.Vector3(),
    seen = new Set<string>();
  const descriptions: Record<string, string> = Object.fromEntries(
    bones.map((name) => {
      const [part, side] = name.split('-');
      return [
        name,
        side ? side + ' ' + (part === 'wrist' ? 'hand' : part === 'ankle' ? 'foot' : part) : part,
      ];
    }),
  );
  let elapsed = 0,
    began = -1,
    returned = -1,
    paused = false,
    acc = 0,
    last = 0,
    stepped = 0,
    initialized = false;
  function restore(): void {
    player.restoreRenderPose();
    level.discardedBoards.restoreRenderPose();
  }
  function reset(): void {
    restore();
    runtime.restart();
    presentation.skate.reset(true);
    trial.reset(incident.value as Trial);
    elapsed = 0;
    began = -1;
    returned = -1;
    seen.clear();
    initialized = false;
    paused = false;
    acc = 0;
    last = 0;
    stepped = 0;
    pause.textContent = 'Pause';
    canvas.focus();
    refresh();
  }
  function refresh(): void {
    const regions = new Set<string>();
    const labels = Array.from(seen)
      .filter((part) => {
        const region = part.replace(/^(left|right) /, '');
        if (regions.has(region)) return false;
        regions.add(region);
        return true;
      })
      .slice(0, 5)
      .join(' → ');
    contact.title = Array.from(seen).join(' → ');
    const seconds = returned < 0 ? '' : ((returned - began) * CONST.fixedStep).toFixed(2) + ' s';
    const description =
      trial.name === 'free' && began < 0
        ? 'Free skate'
        : returned >= 0
          ? 'Control returned'
          : began < 0
            ? 'Approach'
            : player.bailRecoveryK > 0
              ? 'Getting up'
              : (player.bailMotorState ?? 'Bailing');
    if (phase.textContent !== description) phase.textContent = description;
    const contactLabel =
      player.bailPhysics === 'classic' && trial.name !== 'runout' ? 'Estimated contact' : 'Contact';
    const chain = labels ? contactLabel + ' · ' + labels : '';
    if (contact.textContent !== chain) contact.textContent = chain;
    const time = seconds
      ? seconds + ' to control'
      : began >= 0
        ? ((elapsed - began) * CONST.fixedStep).toFixed(2) + ' s'
        : '';
    if (timing.textContent !== time) timing.textContent = time;
    canvas.dataset.phase = description;
    canvas.dataset.seconds = seconds;
    canvas.dataset.grounded = String(player.grounded);
  }
  function tick(): void {
    elapsed++;
    const automatic = trial.name !== 'free' && began < 0;
    const input = automatic ? approach : live;
    approach.moveY = trial.name === 'drop' ? 1 : 0;
    approach.inventoryHeld = true;
    player.camDir.set(0, 0, -1);
    trial.tick(CONST.fixedStep, input);
    if (player.bailTimeLeft > 0 && (began < 0 || returned >= 0)) {
      began = elapsed;
      returned = -1;
      seen.clear();
    }
    if (began >= 0 && returned < 0 && player.bailTimeLeft <= 0) returned = elapsed;
    if (began >= 0 && returned < 0) {
      // The new rig records actual contact events. Classic supplies a sparse
      // impact region and visible bone heights above the floor.

      const foot = player.bailPlantedFoot;
      if (foot) seen.add(foot);
      const physical = player.bailPhysics === 'active' && trial.name !== 'runout';
      if (physical) {
        for (const label of player.bailContactOrder) seen.add(label);
      } else {
        const floor = boardwalk ? player.groundBelowY : 0;
        for (let i = 0; i < nodes.length; i++) {
          const node = nodes[i];
          if (
            !node ||
            seen.has(descriptions[bones[i]]) ||
            (i >= 9 && trial.name !== 'drop' && trial.name !== 'fling' && trial.name !== 'grind')
          )
            continue;
          node.getWorldPosition(point);
          const n = node.getWorldScale(offset).length() / Math.sqrt(3);
          if (floor !== null && point.y < floor + heights[i] * n + 0.065) seen.add(descriptions[bones[i]]);
        }
      }
    }
    if (
      player.bailPhysics === 'classic' &&
      began >= 0 &&
      !seen.size &&
      player.ragdollImpactCount &&
      player.bailRecoveryK > 0
    ) {
      const key = player.classicBailContact;
      if (key) seen.add(key);
    }
    live.consumeEdges();
    player.commitRenderStep(level);
  }
  const resize = () => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  for (const button of [replay, pause, step]) button.disabled = false;
  document.querySelectorAll<HTMLInputElement>('input[name=physics]').forEach(
    (radio) =>
      (radio.onchange = () => {
        player.bailPhysics = radio.value as BailPhysics;
        reset();
      }),
  );
  incident.onchange = () => {
    if ((incident.value === 'boardwalk') === boardwalk) {
      reset();
      return;
    }
    // Only load the full Beachside course when its incident is selected.
    const url = new URL(location.href);
    url.searchParams.set('incident', incident.value);
    url.searchParams.set('physics', player.bailPhysics);
    url.searchParams.set('camera', cameraMenu.value);
    location.assign(url);
  };
  replay.onclick = reset;
  pause.onclick = () => {
    paused = !paused;
    pause.textContent = paused ? 'Resume' : 'Pause';
    acc = 0;
    canvas.focus();
  };
  step.onclick = () => {
    paused = true;
    pause.textContent = 'Resume';
    acc = 0;
    restore();
    tick();
    stepped++;
    refresh();
    canvas.focus();
  };
  cameraMenu.onchange = () => {
    initialized = false;
    canvas.focus();
  };
  rateMenu.onchange = () => canvas.focus();
  reset();
  function render(now: number): void {
    const dt = Math.min(4 * CONST.fixedStep, (now - (last || now)) / 1000);
    last = now;
    live.update();
    if (!paused) acc += dt * Number(rateMenu.value);
    if (acc >= CONST.fixedStep) restore();
    let advanced = false;
    while (acc >= CONST.fixedStep) {
      advanced = true;
      tick();
      acc -= CONST.fixedStep;
    }
    if (advanced) refresh();
    const alpha = paused ? 1 : acc / CONST.fixedStep;
    player.applyRenderInterpolation(alpha);
    level.discardedBoards.applyRenderInterpolation(alpha);
    target.copy(player.renderPosition);
    target.y += player.bailTimeLeft > 0 ? 1.05 : 1.43;
    const top = player.groundBelowY;
    shadow.visible = top !== null;
    if (top !== null) {
      shadow.position.set(target.x, top + 0.016, target.z);
      shadow.material.opacity = 1 / (1 + Math.max(0, player.pos.y - top) * 0.65);
    }
    // Over the boardwalk rope the hips can be well above the controller on
    // the planks. Keep the whole rider and the contact beneath him in view.
    const railBounds = boardwalk && cameraMenu.value !== 'game' ? player.cameraPoseBounds : null;
    if (railBounds) {
      railBounds.getCenter(target);
      if (top !== null) target.y -= THREE.MathUtils.clamp((railBounds.min.y - top) * .5, 0, 1);
    }
    const placed = initialized;
    if (!initialized) {
      look.copy(target);
      initialized = true;
    } else look.lerp(target, 1 - Math.exp(-14 * dt));
    // The game camera moves in play time, as it does in the game: at the speed the fall is shown at, not at
    // all while paused, and one step's worth for each single step.
    const played = (paused ? 0 : dt * Number(rateMenu.value)) + stepped * CONST.fixedStep;
    stepped = 0;
    if (cameraMenu.value === 'game') gameCamera.update(camera, player, level, played, live.lookX, live.lookY, !placed);
    else {
      if (camera.fov !== LAB_LENS) {
        camera.fov = LAB_LENS;
        camera.updateProjectionMatrix();
      }
      if (cameraMenu.value === 'side') offset.set(5.45, 1.75, 3.1);
      else if (cameraMenu.value === 'front') offset.set(2.9, 1.65, -5.6);
      else offset.set(0, 2.8, 6.3);
      if (boardwalk) offset.multiplyScalar(1.35);
      camera.position.copy(look).add(offset);
      camera.up.set(0, 1, 0);
      camera.lookAt(look);
      if (railBounds) railFraming.apply(camera, railBounds, played, !placed);
    }
    sun.position.copy(look);
    sun.position.x -= 3;
    sun.position.y += 7;
    sun.position.z += 4;
    sun.target.position.copy(look);
    camera.updateMatrixWorld();
    presentation.prepareRender(camera);
    renderer.render(scene, camera);
    restore();
    requestAnimationFrame(render);
  }
  // Smoke-test / console-poking hook, as the game has.
  (window as unknown as Record<string, unknown>).__bailLab = { player, level, camera, trial };
  requestAnimationFrame(render);
}
openLab().catch((error) => {
  phase.textContent = 'Could not load the bail yard';
  timing.textContent = String(error);
  console.error(error);
});
