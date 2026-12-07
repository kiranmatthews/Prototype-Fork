import './style.css';
import * as THREE from 'three';
import type { Player } from '../player';
import { createProceduralMotionContext, sampleComposedClip, clipTimeAt, type AnimationClip, type RigBinding } from '../animation';
import { INPUT_BINDINGS, actionButtonDown, type InputAction } from '../inputBindings';
import { inputPrompts } from '../inputPrompts';
import { createInputGlyph } from '../inputPromptUI';
import { silverSecondaryLabel } from '../secondaryText';
import { DialoguePerformance } from './performance';

const base = import.meta.env.BASE_URL + 'characters/storm-head/';
const takeRevision = '?take=rusty-rails-v1';

async function readJson(name: string) {
  const response = await fetch(base + name + takeRevision);
  if (!response.ok) throw new Error(`Could not load ${name} (${response.status})`);
  return response.json();
}

export interface StormCutscene {
  update(): void;
  close(restart?: boolean): void;
}

interface CutsceneContext {
  player: Player;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  binding: RigBinding;
  idle?: AnimationClip;
  volume: number;
  onFinish(restart: boolean): void;
}

export function startStormCutscene({player, scene, camera, binding, idle, volume, onFinish}: CutsceneContext): StormCutscene {
  const initial = {position: camera.position.clone(), rotation: camera.quaternion.clone(), fov: camera.fov, near: camera.near};
  const root = document.createElement('section');
  root.className = 'storm-dialogue-ui';
  root.setAttribute('aria-label', 'Storm dialogue');
  const caption = document.createElement('div');
  caption.className = 'world-map-action storm-subtitle';
  caption.setAttribute('role', 'status');
  const buttons = document.createElement('div');
  buttons.className = 'storm-cutscene-buttons';

  function button(action: InputAction, text: string, onclick: () => void) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'world-map-action';
    b.append(createInputGlyph(action), silverSecondaryLabel(text, false));
    b.onclick = onclick;
    buttons.append(b);
    return b;
  }
  const play = button('confirm', 'Play dialogue', () => void playVoice());
  const skip = button('cutsceneSkip', 'Skip', () => close());
  play.hidden = true;
  root.append(caption, buttons);
  document.body.append(root);
  document.body.classList.add('storm-dialogue-active');

  player.setCharacterHeadStyle('storm', false);
  const rig = player.enterAnimationPreview();
  const headBone = rig.root.getObjectByName('head')!;
  const neck = headBone.parent!;
  const chest = rig.root.getObjectByName('chest')!;
  const board = rig.root.getObjectByName('board');
  const boardVisible = board?.visible;
  if (board) board.visible = false;
  const voice = new Audio();
  voice.preload = 'auto';
  voice.volume = volume;
  voice.dataset.stormDialogue = '';
  root.append(voice);
  const key = new THREE.PointLight(0xffead5, 2.2, 4);
  scene.add(key);
  let closed = false, ready = false, lastText = '', timePainted = -1;
  let skipDown = actionButtonDown(inputPrompts.gamepad, 'cutsceneSkip');
  let confirmDown = actionButtonDown(inputPrompts.gamepad, 'confirm');
  let sample: ((t: number) => void) | undefined;
  let cleanupFace: (() => void) | undefined;
  function text(value: string) {
    if (lastText === value) return;
    lastText = value;
    caption.replaceChildren(...(value ? [silverSecondaryLabel(value, false)] : []));
  }
  async function playVoice() {
    if (!ready || closed) return;
    try {
      await voice.play();
      if (!closed) play.hidden = true;
    } catch {
      if (!closed) play.hidden = false;
    }
  }
  function keyDown(event: KeyboardEvent) {
    if (event.code !== INPUT_BINDINGS.cutsceneSkip.key && event.code !== INPUT_BINDINGS.confirm.key) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (event.repeat) return;
    if (event.code === INPUT_BINDINGS.cutsceneSkip.key || document.activeElement === skip) close();
    else void playVoice();
  }
  function visibility() {
    if (document.hidden && !voice.paused) {
      voice.pause();
      play.hidden = false;
    }
  }
  function close(restart = true) {
    if (closed) return;
    closed = true;
    voice.onended = voice.onerror = null;
    voice.pause(); voice.removeAttribute('src'); voice.load();
    window.removeEventListener('keydown', keyDown, true);
    document.removeEventListener('visibilitychange', visibility);
    cleanupFace?.();
    key.removeFromParent(); key.dispose();
    root.remove(); document.body.classList.remove('storm-dialogue-active');
    if (board && boardVisible !== undefined) board.visible = boardVisible;
    camera.position.copy(initial.position); camera.quaternion.copy(initial.rotation);
    camera.fov = initial.fov; camera.near = initial.near; camera.updateProjectionMatrix();
    player.exitAnimationPreview();
    onFinish(restart);
  }
  window.addEventListener('keydown', keyDown, true);
  document.addEventListener('visibilitychange', visibility);
  voice.onended = () => close();
  voice.onerror = () => { play.hidden = true; text('Dialogue audio unavailable'); };
  voice.src = base + 'dialogue.wav' + takeRevision;
  text('Loading dialogue…');

  async function prepare() {
    const [face, acting, cues] = await Promise.all([player.loadStormHead(), readJson('performance.json'), readJson('dialogue.json')]);
    if (closed) return;
    const performance = new DialoguePerformance(acting, cues);
    const subtitles: Array<{start: number; end: number; text: string}> = cues.subtitles;
    const motion = createProceduralMotionContext();
    const restEar = new THREE.Vector3();
    const currentEar = new THREE.Vector3();
    const earOffset = new THREE.Vector3();
    const readEar = (target: THREE.Vector3) => neck.worldToLocal(face.root.localToWorld(target.copy(face.earMidpoint)));
    const poseBody = (time: number) => {
      if (idle) {
        const pose = sampleComposedClip(idle, clipTimeAt(idle, time), motion);
        binding.applyPose(pose, {resetUnspecified: true, strict: false});
        player.applyAnimationDeformations(pose.scalars);
      } else {
        binding.resetPose();
      }
    };
    // The two ear bases define the pivot in the fitted, resting head. Store
    // it in neck space so the whole performance still follows the rider.
    poseBody(0);
    player.syncCharacterAppearance();
    readEar(restEar);
    sample = time => {
      poseBody(time);
      performance.sample(time);
      chest.quaternion.multiply(performance.chestRotation);
      headBone.quaternion.multiply(performance.rotation);
      face.apply(performance.weights);
      player.syncCharacterAppearance();
      readEar(currentEar);
      headBone.position.add(earOffset.subVectors(restEar, currentEar));
      headBone.updateWorldMatrix(true, true);
      text(subtitles.find(line => time >= line.start && time < line.end)?.text ?? '');
    };
    cleanupFace = () => face.apply({});
    sample(0);
    // Keep the opening composition while Storm turns through the line.
    const bounds = face.bounds.clone().applyMatrix4(face.root.matrixWorld);
    const height = bounds.max.y - bounds.min.y;
    const center = bounds.getCenter(new THREE.Vector3());
    center.y -= height * .19;
    const direction = new THREE.Vector3(.17, .04, 1).transformDirection(face.root.matrixWorld);
    camera.fov = 34; camera.near = .025;
    const fit = height * Math.max(1.78, 1.24 / camera.aspect);
    camera.position.copy(center).addScaledVector(direction, fit / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))));
    camera.lookAt(center); camera.updateProjectionMatrix();
    key.position.copy(camera.position).add(new THREE.Vector3(-.6, 1, 0));
    ready = true;
    void playVoice();
  }
  void prepare().catch(error => {
    if (closed) return;
    text('Dialogue unavailable');
    skip.title = error instanceof Error ? error.message : String(error);
    console.error('Storm cutscene', error);
  });
  return {
    close,
    update() {
      const pad = inputPrompts.gamepad;
      const north = actionButtonDown(pad, 'cutsceneSkip'), south = actionButtonDown(pad, 'confirm');
      if (north && !skipDown) { close(); return; }
      if (south && !confirmDown && !play.hidden) void playVoice();
      skipDown = north; confirmDown = south;
      if (sample && timePainted !== voice.currentTime) {
        timePainted = voice.currentTime;
        sample(timePainted);
      }
    },
  };
}
