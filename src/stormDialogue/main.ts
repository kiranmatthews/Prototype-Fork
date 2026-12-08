import './style.css';
import * as THREE from 'three';
import type { Player } from '../player';
import { createProceduralMotionContext, sampleComposedClip, clipTimeAt, type AnimationClip, type RigBinding } from '../animation';
import { INPUT_BINDINGS, actionButtonDown, type InputAction } from '../inputBindings';
import { inputPrompts } from '../inputPrompts';
import { createInputGlyph } from '../inputPromptUI';
import { silverSecondaryLabel } from '../secondaryText';
import { DialoguePerformance } from './performance';
import { STORM_TAKES, type StormTake } from './takes';

const base = import.meta.env.BASE_URL + 'characters/storm-head/';
const takeRevision = '?take=rusty-rails-v3';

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
  take: StormTake;
  compare: boolean;
  onTake(take: StormTake): void;
  onFinish(restart: boolean): void;
}

export function startStormCutscene({player, scene, camera, binding, idle, volume, take, compare, onTake, onFinish}: CutsceneContext): StormCutscene {
  const initial = {position: camera.position.clone(), rotation: camera.quaternion.clone(), fov: camera.fov, near: camera.near};
  const root = document.createElement('section');
  root.className = 'storm-dialogue-ui';
  root.setAttribute('aria-label', 'Storm dialogue');
  root.dataset.take = take;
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
  const takeName = document.createElement('div');
  const reviewActions: Array<[InputAction, () => void]> = [
    ['left', () => changeTake(-1)], ['right', () => changeTake(1)], ['restart', replay],
  ];
  if (compare) {
    const picker = document.createElement('div');
    picker.className = 'storm-take-picker';
    picker.setAttribute('role', 'group');
    picker.setAttribute('aria-label', 'Compare dialogue performances');
    takeName.className = 'world-map-action';
    takeName.setAttribute('aria-live', 'polite');
    for (const [action, run] of reviewActions) {
      const control = document.createElement('button');
      control.type = 'button'; control.className = 'world-map-action';
      control.setAttribute('aria-label', action === 'left' ? 'Previous take' : action === 'right' ? 'Next take' : 'Replay take');
      control.append(createInputGlyph(action, action === 'left' ? '‹' : action === 'right' ? '›' : undefined));
      if (action === 'restart') control.append(silverSecondaryLabel('Replay', false));
      control.onclick = run;
      picker.append(control);
      if (action === 'left') picker.append(takeName);
    }
    root.append(picker);
    labelTake();
  }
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
  let playhead = 0, lastVoiceTime = 0, lastClockMs = 0;
  let skipDown = actionButtonDown(inputPrompts.gamepad, 'cutsceneSkip');
  let confirmDown = actionButtonDown(inputPrompts.gamepad, 'confirm');
  const reviewHeld = reviewActions.map(([action]) => actionButtonDown(inputPrompts.gamepad, action));
  let sample: ((t: number) => void) | undefined;
  let cleanupFace: (() => void) | undefined;
  function labelTake() {
    const selected = STORM_TAKES.find(entry => entry.id === take)!;
    takeName.replaceChildren(silverSecondaryLabel(selected.label, false));
    root.dataset.take = take;
  }
  function changeTake(direction: number) {
    if (!ready || closed) return;
    const index = STORM_TAKES.findIndex(entry => entry.id === take);
    take = STORM_TAKES[(index + direction + STORM_TAKES.length) % STORM_TAKES.length].id;
    labelTake(); onTake(take);
    const t = voice.paused ? voice.currentTime : playhead;
    timePainted = t;
    sample?.(t);
  }
  function replay() {
    if (!ready || closed) return;
    voice.currentTime = 0;
    playhead = 0; lastVoiceTime = 0; lastClockMs = 0; timePainted = 0;
    sample?.(0);
    void playVoice();
  }
  function text(value: string) {
    if (lastText === value) return;
    lastText = value;
    caption.replaceChildren(...(value ? [silverSecondaryLabel(value, false)] : []));
  }
  async function playVoice() {
    if (!ready || closed) return;
    try {
      await voice.play();
      if (!closed) { play.hidden = true; lastClockMs = 0; }
    } catch {
      if (!closed) play.hidden = false;
    }
  }
  function keyDown(event: KeyboardEvent) {
    const reviewAction = compare && reviewActions.find(([action]) => event.code === INPUT_BINDINGS[action].key);
    if (reviewAction) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (!event.repeat) reviewAction[1]();
      return;
    }
    if (compare && event.code === 'Enter' && document.activeElement?.closest('.storm-take-picker')) return;
    if (event.code !== INPUT_BINDINGS.cutsceneSkip.key && event.code !== INPUT_BINDINGS.confirm.key) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (event.repeat) return;
    if (event.code === INPUT_BINDINGS.cutsceneSkip.key || document.activeElement === skip) close();
    else void playVoice();
  }
  function visibility() {
    if (document.hidden && !voice.paused) {
      voice.pause();
      lastClockMs = 0;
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
    const choices = STORM_TAKES.filter(entry => compare || entry.id === take || entry.id === 'audio');
    const [face, tracks, cues] = await Promise.all([player.loadStormHead(),
      Promise.all(choices.map(entry => readJson(entry.file))), readJson('dialogue.json')]);
    if (closed) return;
    const performances = new Map(choices.map((entry, i) => [entry.id, new DialoguePerformance(tracks[i], cues)]));
    const subtitles: Array<{start: number; end: number; text: string}> = cues.subtitles;
    const motion = createProceduralMotionContext();
    const restEar = new THREE.Vector3();
    const currentEar = new THREE.Vector3();
    const earOffset = new THREE.Vector3();
    const readEar = (target: THREE.Vector3) => neck.worldToLocal(face.root.localToWorld(target.copy(face.earMidpoint)));
    const poseBody = (time: number, performance?: DialoguePerformance) => {
      if (idle) {
        const pose = sampleComposedClip(idle, clipTimeAt(idle, time), motion);
        binding.applyPose(pose, {resetUnspecified: true, strict: false});
        player.applyAnimationDeformations(performance?.bodyDeformations(time, pose.scalars) ?? pose.scalars);
      } else {
        binding.resetPose();
        player.applyAnimationDeformations(performance?.bodyDeformations(time, {}) ?? {});
      }
    };
    // The two ear bases define the pivot in the fitted, resting head. Store
    // it in neck space so the whole performance still follows the rider.
    poseBody(0);
    player.syncCharacterAppearance();
    readEar(restEar);
    for (const performance of performances.values()) performance.bindBody(binding);
    const poseTake = (time: number, id: StormTake = take) => {
      const performance = performances.get(id)!;
      poseBody(time, performance);
      performance.sample(time);
      chest.quaternion.multiply(performance.chestRotation);
      headBone.quaternion.multiply(performance.rotation);
      face.apply(performance.weights);
      player.syncCharacterAppearance(performance.hasBodyMotion ? {upperArmRestAngleWeight: 0} : undefined);
      readEar(currentEar);
      headBone.position.add(earOffset.subVectors(restEar, currentEar));
      headBone.updateWorldMatrix(true, true);
      text(subtitles.find(line => time >= line.start && time < line.end)?.text ?? '');
    };
    cleanupFace = () => face.apply({});
    sample = poseTake;
    // Frame every take from the original performance's opening pose.
    poseTake(0, 'audio');
    const bounds = face.bounds.clone().applyMatrix4(face.root.matrixWorld);
    const height = bounds.max.y - bounds.min.y;
    const center = bounds.getCenter(new THREE.Vector3());
    center.y -= height * .19;
    const direction = new THREE.Vector3(.17, .04, 1).transformDirection(face.root.matrixWorld);
    camera.fov = 34; camera.near = .025;
    const fit = height * Math.max(1.78, 1.24 / camera.aspect);
    camera.position.copy(center).addScaledVector(direction, fit / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))));
    camera.lookAt(center); camera.updateProjectionMatrix();
    key.position.copy(camera.position).add(new THREE.Vector3(-.6, 1, 0).applyQuaternion(camera.quaternion));
    if (take !== 'audio') poseTake(0);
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
      if (compare) reviewActions.forEach(([action, run], i) => {
        const down = actionButtonDown(pad, action);
        if (down && !reviewHeld[i]) run();
        reviewHeld[i] = down;
      });
      if (!sample) return;
      const audioTime = voice.currentTime;
      if (voice.paused || voice.ended) {
        // Paused or scrubbed playback samples exact voice.currentTime deterministically.
        playhead = audioTime;
        lastVoiceTime = audioTime;
        lastClockMs = 0;
      } else {
        // Advance smoothly at display refresh rate and phase-lock to the audio
        // clock so coarse browser audio callbacks never stairstep 60 Hz motion.
        const now = performance.now();
        const jumped = audioTime < lastVoiceTime - .02 || Math.abs(audioTime - lastVoiceTime) > .15;
        if (lastClockMs === 0 || jumped) {
          playhead = audioTime;
        } else {
          const dt = Math.min(.05, Math.max(0, (now - lastClockMs) / 1000));
          playhead += dt;
          const drift = audioTime - playhead;
          if (Math.abs(drift) > .045) playhead = audioTime;
          else playhead += drift * Math.min(1, dt * 12);
        }
        if (Number.isFinite(voice.duration)) playhead = Math.min(voice.duration, playhead);
        playhead = Math.max(0, playhead);
        lastVoiceTime = audioTime;
        lastClockMs = now;
      }
      if (timePainted !== playhead) {
        timePainted = playhead;
        sample(timePainted);
      }
    },
  };
}
