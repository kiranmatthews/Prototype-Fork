import { getLanguage, label } from '../i18n';
import '../stormDialogue/style.css';
import * as THREE from 'three';
import type { AnimationClip, RigBinding } from '../animation';
import { INPUT_BINDINGS, actionButtonDown, type InputAction } from '../inputBindings';
import { inputPrompts } from '../inputPrompts';
import { createInputGlyph } from '../inputPromptUI';
import type { Player } from '../player';
import { silverSecondaryLabel } from '../secondaryText';
import { DialoguePerformance } from '../stormDialogue/performance';
import { faceComparisonControls } from '../stormDialogue/faceComparison';
import { CutsceneActorInstance, sampleTransformKeys } from './actorRig';
import type { CoconutJoeActor } from './coconutJoeActor';
import {
  evaluateCutsceneCamera,
  type EvaluatedCameraPose,
  type StageFrame,
} from './cameraEvaluator';
import {
  validateCutsceneSequence,
  type CutsceneLightSpec,
  type CutsceneSequence,
  type SubtitleCue,
} from './schema';
import {
  buildUnrealLevelSequenceManifest,
  generateUnrealSequencerPython,
  sampleLightKey,
  type UnrealLevelSequenceManifest,
} from './unrealExport';

export interface CutsceneTakeOption {
  readonly id: string;
  readonly label: string;
  readonly file: string;
}

export interface CutsceneDiagnostics {
  readonly sequenceId: string;
  readonly title: string;
  readonly ready: boolean;
  readonly time: number;
  readonly duration: number;
  readonly cameraMode: string;
  readonly activeCameraId: string;
  readonly activeShotLabel: string;
  readonly activeCutIndex: number;
  readonly fovDeg: number;
  readonly focalLengthMm: number;
  readonly actors: Array<{ id: string; displayName: string; role: string; head: string }>;
  readonly cameras: Array<{ id: string; label: string }>;
  readonly lightCount: number;
}

export interface CutsceneHandle {
  update(): void;
  close(restart?: boolean): void;
  setCameraMode(mode: 'auto' | string): void;
  getDiagnostics(): CutsceneDiagnostics;
  exportUnrealManifest(): UnrealLevelSequenceManifest | null;
  exportUnrealPython(): string | null;
}

export interface StartCutsceneSequenceOptions {
  readonly assetBase: string;
  readonly sequenceFile: string;
  readonly cacheQuery?: string;
  readonly player: Player;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly binding: RigBinding;
  readonly idleClip?: AnimationClip;
  readonly sampleGroundY?: (x: number, z: number, fallbackY: number) => number;
  /** Fixed origin for staged root motion. Unset scenes follow the hero. */
  readonly stageMark?: { position: THREE.Vector3; yaw: number };
  readonly volume: number;
  readonly compare?: boolean;
  readonly useGameLanguage?: boolean;
  readonly takes?: readonly CutsceneTakeOption[];
  readonly initialTakeId?: string;
  readonly framingTakeId?: string;
  readonly initialCameraMode?: 'auto' | string;
  readonly onTake?: (takeId: string) => void;
  readonly onFinish: (restart: boolean) => void;
}

interface LightInstance {
  readonly spec: CutsceneLightSpec;
  readonly light: THREE.PointLight | THREE.DirectionalLight;
  readonly target?: THREE.Object3D;
}

export function startCutsceneSequence(options: StartCutsceneSequenceOptions): CutsceneHandle {
  const {
    assetBase,
    sequenceFile,
    cacheQuery = '',
    player,
    scene,
    camera,
    binding,
    idleClip,
    sampleGroundY,
    volume,
    compare = false,
    useGameLanguage = true,
    takes = [],
    onTake,
    onFinish,
  } = options;

  const readJson = async (path: string) => {
    const response = await fetch(assetBase + path + cacheQuery);
    if (!response.ok) throw new Error(`Could not load ${path} (${response.status})`);
    return response.json();
  };

  const initialCamera = {
    position: camera.position.clone(),
    rotation: camera.quaternion.clone(),
    fov: camera.fov,
    near: camera.near,
    far: camera.far,
  };

  let activeTakeId = options.initialTakeId ?? takes[0]?.id ?? 'default';
  let cameraMode: 'auto' | string = options.initialCameraMode || 'auto';

  const root = document.createElement('section');
  root.className = 'storm-dialogue-ui';
  if (!useGameLanguage) { root.lang = 'en'; root.translate = false; }
  root.setAttribute('aria-label', 'Cutscene');
  root.dataset.take = activeTakeId;
  root.dataset.cameraMode = cameraMode;

  const caption = document.createElement('div');
  caption.className = 'world-map-action storm-subtitle';
  caption.setAttribute('role', 'status');

  const buttons = document.createElement('div');
  buttons.className = 'storm-cutscene-buttons';

  function makeButton(action: InputAction, source: string, onclick: () => void) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'world-map-action';
    b.append(createInputGlyph(action), silverSecondaryLabel(useGameLanguage ? label(source) : source));
    b.onclick = onclick;
    buttons.append(b);
    return b;
  }

  const play = makeButton('confirm', 'Play dialogue', () => void playVoice());
  const skip = makeButton('cutsceneSkip', 'Skip', () => close());
  play.hidden = true;
  root.append(caption, buttons);

  const takeName = document.createElement('div');
  const camButtonLabel = document.createElement('span');
  const reviewActions: Array<[InputAction, () => void]> = [
    ['left', () => changeTake(-1)],
    ['right', () => changeTake(1)],
    ['restart', replay],
    ['up', cycleCameraMode],
  ];

  let sequence: CutsceneSequence | null = null;
  let stage: StageFrame | null = null;
  let lastCamPose: EvaluatedCameraPose | null = null;

  function cameraModeDisplayLabel(): string {
    if (cameraMode === 'auto') return 'Multi-cam';
    const found = sequence?.cameras.find(c => c.id === cameraMode);
    return found ? found.label : cameraMode;
  }

  function updateCamButtonLabel(): void {
    root.dataset.cameraMode = cameraMode;
    camButtonLabel.replaceChildren(silverSecondaryLabel(cameraModeDisplayLabel()));
  }

  function cycleCameraMode(): void {
    if (!sequence || !ready || closed) return;
    const modes: Array<'auto' | string> = ['auto', ...sequence.cameras.map(c => c.id)];
    const cur = modes.indexOf(cameraMode);
    setCameraMode(modes[(cur + 1) % modes.length]);
  }

  if (compare && takes.length > 0) {
    const picker = document.createElement('div');
    picker.className = 'storm-take-picker';
    picker.setAttribute('role', 'group');
    picker.setAttribute('aria-label', 'Compare dialogue performances');
    takeName.className = 'world-map-action';
    takeName.setAttribute('aria-live', 'polite');
    for (const [action, run] of reviewActions) {
      const control = document.createElement('button');
      control.type = 'button';
      control.className = action === 'up' ? 'world-map-action storm-cam-toggle' : 'world-map-action';
      control.setAttribute(
        'aria-label',
        action === 'left' ? 'Previous take'
          : action === 'right' ? 'Next take'
            : action === 'restart' ? 'Replay take'
              : 'Switch camera angle',
      );
      control.append(
        createInputGlyph(
          action,
          action === 'left' ? '‹' : action === 'right' ? '›' : action === 'up' ? 'Cam' : undefined,
        ),
      );
      if (action === 'restart') control.append(silverSecondaryLabel('Replay'));
      if (action === 'up') control.append(camButtonLabel);
      control.onclick = run;
      picker.append(control);
      if (action === 'left') picker.append(takeName);
    }
    root.append(picker);
    labelTake();
    updateCamButtonLabel();
  }

  document.body.append(root);
  document.body.classList.add('storm-dialogue-active');

  const voice = new Audio();
  voice.preload = 'auto';
  voice.volume = volume;
  voice.dataset.stormDialogue = '';
  root.append(voice);

  const cast: Array<CutsceneActorInstance | CoconutJoeActor> = [];
  const lights: LightInstance[] = [];
  const anchors = new Map<string, THREE.Vector3>();
  let subtitles: readonly SubtitleCue[] = [];

  let closed = false;
  let ready = false;
  let lastText = '';
  let timePainted = -1;
  let playhead = 0;
  let lastVoiceTime = 0;
  let lastClockMs = 0;
  let skipDown = actionButtonDown(inputPrompts.gamepad, 'cutsceneSkip');
  let confirmDown = actionButtonDown(inputPrompts.gamepad, 'confirm');
  const reviewHeld = reviewActions.map(([action]) => actionButtonDown(inputPrompts.gamepad, action));
  let sampleAt: ((t: number) => void) | undefined;
  let faceControls: ReturnType<typeof faceComparisonControls> | undefined;
  const initialActorRotation = player.group.quaternion.clone();

  function labelTake(): void {
    const selected = takes.find(entry => entry.id === activeTakeId) ?? takes[0];
    if (!selected) return;
    takeName.replaceChildren(silverSecondaryLabel(selected.label));
    root.dataset.take = activeTakeId;
  }

  function changeTake(direction: number): void {
    if (!ready || closed || takes.length < 2) return;
    const index = takes.findIndex(entry => entry.id === activeTakeId);
    activeTakeId = takes[(index + direction + takes.length) % takes.length].id;
    for (const actor of cast) if (actor instanceof CutsceneActorInstance) actor.setActiveTake(activeTakeId);
    labelTake();
    onTake?.(activeTakeId);
    const t = voice.paused ? voice.currentTime : playhead;
    timePainted = t;
    sampleAt?.(t);
  }

  function setCameraMode(mode: 'auto' | string): void {
    cameraMode = mode || 'auto';
    updateCamButtonLabel();
    if (!ready || closed) return;
    const t = voice.paused ? voice.currentTime : playhead;
    timePainted = t;
    sampleAt?.(t);
  }

  function replay(): void {
    if (!ready || closed) return;
    voice.currentTime = 0;
    playhead = 0;
    lastVoiceTime = 0;
    lastClockMs = 0;
    timePainted = 0;
    sampleAt?.(0);
    void playVoice();
  }

  function setCaptionText(value: string): void {
    if (lastText === value) return;
    lastText = value;
    caption.replaceChildren(...(value ? [silverSecondaryLabel(value)] : []));
  }

  async function playVoice(): Promise<void> {
    if (!ready || closed) return;
    try {
      await voice.play();
      if (!closed) {
        play.hidden = true;
        lastClockMs = 0;
      }
    } catch {
      if (!closed) play.hidden = false;
    }
  }

  function keyDown(event: KeyboardEvent): void {
    if (faceControls && event.target instanceof HTMLElement && event.target.closest('.storm-face-transport')) return;
    if (compare && event.code === 'KeyC') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) cycleCameraMode();
      return;
    }
    const reviewAction = compare && takes.length > 0
      ? reviewActions.find(([action]) => event.code === INPUT_BINDINGS[action].key)
      : undefined;
    if (reviewAction) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) reviewAction[1]();
      return;
    }
    if (compare && event.code === 'Enter' && document.activeElement?.closest('.storm-take-picker')) return;
    if (event.code !== INPUT_BINDINGS.cutsceneSkip.key && event.code !== INPUT_BINDINGS.confirm.key) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (event.code === INPUT_BINDINGS.cutsceneSkip.key || document.activeElement === skip) close();
    else void playVoice();
  }

  function visibility(): void {
    if (document.hidden && !voice.paused) {
      voice.pause();
      lastClockMs = 0;
      play.hidden = false;
    }
  }

  function close(restart = true): void {
    if (closed) return;
    closed = true;
    voice.onended = voice.onerror = null;
    voice.pause();
    voice.removeAttribute('src');
    voice.load();
    window.removeEventListener('keydown', keyDown, true);
    document.removeEventListener('visibilitychange', visibility);
    if (faceControls) {
      faceControls.dispose();
      player.group.quaternion.copy(initialActorRotation);
    }

    for (const actor of cast) actor.dispose();
    cast.length = 0;

    for (const entry of lights) {
      entry.light.removeFromParent();
      entry.light.dispose();
      entry.target?.removeFromParent();
    }
    lights.length = 0;

    root.remove();
    document.body.classList.remove('storm-dialogue-active');
    camera.position.copy(initialCamera.position);
    camera.quaternion.copy(initialCamera.rotation);
    camera.fov = initialCamera.fov;
    camera.near = initialCamera.near;
    camera.far = initialCamera.far;
    camera.updateProjectionMatrix();
    onFinish(restart);
  }

  window.addEventListener('keydown', keyDown, true);
  document.addEventListener('visibilitychange', visibility);
  voice.onended = () => { if (!faceControls) close(); };
  voice.onerror = () => {
    play.hidden = true;
    setCaptionText(useGameLanguage ? label('Dialogue audio unavailable') : 'Dialogue audio unavailable');
  };
  setCaptionText(useGameLanguage ? label('Loading dialogue…') : 'Loading dialogue…');

  const _lightPos = new THREE.Vector3();
  const _groupCenter = new THREE.Vector3();

  function updateLights(time: number, stageFrame: StageFrame): void {
    for (const entry of lights) {
      const sampled = sampleLightKey(entry.spec, time);
      entry.light.color.copy(sampled.color);
      entry.light.intensity = sampled.intensity;
      _lightPos.set(sampled.offset[0], sampled.offset[1], sampled.offset[2]);
      if (entry.spec.space === 'camera') {
        _lightPos.applyQuaternion(camera.quaternion).add(camera.position);
      } else if (entry.spec.space === 'hero-head') {
        _lightPos.applyQuaternion(stageFrame.quaternion).add(stageFrame.heroHeadCenter);
      } else {
        _lightPos.applyQuaternion(stageFrame.quaternion).add(stageFrame.origin);
      }
      entry.light.position.copy(_lightPos);
      if (entry.target) {
        entry.target.position.copy(stageFrame.heroHeadCenter);
        entry.target.updateMatrixWorld(true);
      }
    }
  }

  async function prepare(): Promise<void> {
    const loadedSeq = (await readJson(sequenceFile)) as CutsceneSequence;
    if (closed) return;
    const seqErrors = validateCutsceneSequence(loadedSeq);
    if (seqErrors.length) throw new Error(`Invalid cutscene sequence: ${seqErrors.join('; ')}`);
    sequence = loadedSeq;
    root.setAttribute('aria-label', loadedSeq.metadata.title);
    updateCamButtonLabel();

    const masterAudio = loadedSeq.audio.find(a => a.masterClock) ?? loadedSeq.audio[0];
    if (masterAudio) {
      voice.src = assetBase + masterAudio.src + cacheQuery;
      voice.volume = volume * (masterAudio.volume ?? 1);
    }

    // Spawn / bind every actor in the cast (primary hero first so secondary actors can look at them).
    const orderedSpecs = [
      ...loadedSeq.actors.filter(a => a.role === 'primary-player'),
      ...loadedSeq.actors.filter(a => a.role !== 'primary-player'),
    ];
    const skaters: CutsceneActorInstance[] = [];
    for (const spec of orderedSpecs) {
      if (spec.appearance.head === 'coconut-joe') {
        const { CoconutJoeActor } = await import('./coconutJoeActor');
        if (closed) return;
        const joe = await CoconutJoeActor.spawn(spec, scene);
        if (closed) { joe.dispose(); return; }
        cast.push(joe);
        continue;
      }
      const skater = new CutsceneActorInstance({
        spec,
        scene,
        primaryPlayer: player,
        primaryBinding: binding,
        idleClip,
        sampleGroundY,
      });
      cast.push(skater);
      skaters.push(skater);
    }
    const primaryActor = skaters[0];

    // Load heads, speech cues, and performance tracks in parallel.
    const takeChoices = takes.length > 0
      ? takes.filter(entry => compare || entry.id === activeTakeId || entry.id === (options.framingTakeId ?? 'audio'))
      : [];

    const primarySpeechFile = primaryActor.spec.speechFile;
    const [heads, speechData, takeTracks] = await Promise.all([
      Promise.all(skaters.map(actor => actor.prepareHead())),
      primarySpeechFile ? readJson(primarySpeechFile) : Promise.resolve(null),
      takeChoices.length > 0
        ? Promise.all(takeChoices.map(entry => readJson(entry.file)))
        : primaryActor.spec.performanceFile
          ? Promise.all([readJson(primaryActor.spec.performanceFile)])
          : Promise.resolve([]),
    ]);
    if (closed) return;

    subtitles = loadedSeq.subtitles?.length
      ? loadedSeq.subtitles
      : (speechData?.subtitles ?? []);

    for (const actor of skaters) actor.captureRestEarPivot();

    // Bind performances to primary hero (and any supporting actors that define their own performanceFile).
    if (speechData && takeTracks.length > 0) {
      for (const actor of skaters) {
        if (actor !== primaryActor && !actor.spec.sharePrimaryPerformance) continue;
        const perfMap = new Map<string, DialoguePerformance>();
        takeTracks.forEach((track, i) => {
          perfMap.set(takeChoices[i]?.id ?? activeTakeId, new DialoguePerformance(track, speechData));
        });
        actor.setPerformances(perfMap, activeTakeId);
      }
    }

    for (const actor of skaters) {
      if (actor === primaryActor || actor.spec.sharePrimaryPerformance || !actor.spec.performanceFile) continue;
      const [trackData, actorSpeech] = await Promise.all([
        readJson(actor.spec.performanceFile),
        actor.spec.speechFile ? readJson(actor.spec.speechFile) : Promise.resolve(speechData),
      ]);
      if (closed) return;
      if (actorSpeech) {
        actor.setPerformances(new Map([['default', new DialoguePerformance(trackData, actorSpeech)]]), 'default');
      }
    }

    // Instantiate the authored 3-point lighting rig.
    for (const lightSpec of loadedSeq.lights) {
      const k0 = lightSpec.keys[0];
      if (lightSpec.type === 'directional') {
        const dirLight = new THREE.DirectionalLight(k0.color, k0.intensity);
        const target = new THREE.Object3D();
        scene.add(dirLight, target);
        dirLight.target = target;
        lights.push({ spec: lightSpec, light: dirLight, target });
      } else {
        const pt = new THREE.PointLight(k0.color, k0.intensity, lightSpec.distance ?? 6, lightSpec.decay ?? 2);
        scene.add(pt);
        lights.push({ spec: lightSpec, light: pt });
      }
    }

    // Measure the canonical stage frame from the hero's opening pose (using the framing baseline take
    // when available so every take shares the exact same stage origin and framing bounds).
    const framingTake = options.framingTakeId && takeChoices.some(e => e.id === options.framingTakeId)
      ? options.framingTakeId
      : activeTakeId;
    const primaryFace = heads[0];
    // A replay can start from anywhere on the warp pad, facing either
    // direction. Frame the same bit of beach every time. Only actors
    // with root keys capture and restore their original transform.
    if (options.stageMark && primaryActor.spec.transformKeys?.length) {
      const group = primaryActor.player.group;
      group.position.copy(options.stageMark.position);
      group.rotation.set(0, options.stageMark.yaw, 0);
    }
    const tmpStage: StageFrame = {
      origin: primaryActor.player.group.position.clone(),
      quaternion: new THREE.Quaternion(),
      heroHeadCenter: new THREE.Vector3(),
      heroHeadHeight: 0.65,
    };
    primaryActor.sample(0, tmpStage, anchors, framingTake);

    // Derive a clean Y-up stage frame aligned with the primary actor's spawn facing (+Z = hero forward).
    primaryActor.player.group.updateMatrixWorld(true);
    const heroForward = new THREE.Vector3(0, 0, 1).transformDirection(primaryActor.player.group.matrixWorld);
    heroForward.y = 0;
    if (heroForward.lengthSq() < 1e-6) heroForward.set(0, 0, 1);
    else heroForward.normalize();
    const stageYaw = Math.atan2(heroForward.x, heroForward.z);
    const stageQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), stageYaw);

    let heroHeadHeight = 0.656;
    const heroHeadCenter = new THREE.Vector3();
    if (primaryFace) {
      const bounds = primaryFace.bounds.clone().applyMatrix4(primaryFace.root.matrixWorld);
      heroHeadHeight = bounds.max.y - bounds.min.y;
      bounds.getCenter(heroHeadCenter);
    } else {
      primaryActor.writeAnchors(anchors);
      heroHeadCenter.copy(anchors.get(`actor:${primaryActor.id}:head`) ?? primaryActor.player.group.position);
    }

    const origin = primaryActor.player.group.position.clone();
    const heroSpec = primaryActor.spec;
    // A blocked primary can start away from the player's mark. Establish
    // the floor there once, for the cameras and the whole cast. Sampling
    // terrain again during a jump would pull the trajectory off its keys.
    if (heroSpec.snapToGround && heroSpec.transformKeys?.length && sampleGroundY) {
      const first = sampleTransformKeys(heroSpec.offset,heroSpec.yawDeg,heroSpec.transformKeys,0);
      const mark = new THREE.Vector3().fromArray(first.offset).applyQuaternion(stageQuat).add(origin);
      const height = sampleGroundY(mark.x,mark.z,origin.y);
      heroHeadCenter.y += height-origin.y;
      origin.y = height;
      primaryActor.plantDeck(mark.setY(height),first.yawDeg);
    }
    stage = {
      origin,
      quaternion: stageQuat,
      heroHeadCenter,
      heroHeadHeight,
    };
    if (loadedSeq.faceComparison) {
      faceControls = faceComparisonControls(root, loadedSeq.actors, voice, loadedSeq.metadata.duration,
        () => void playVoice(), replay, () => { timePainted = -1; }, () => close(),
        loadedSeq.cameras.length > 1 ? {label: cameraModeDisplayLabel, next: cycleCameraMode} : undefined);
    }
    const turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const turnForComparison = (actor: CutsceneActorInstance) => {
      if (!faceControls || !stage) return;
      turn.setFromAxisAngle(up, faceControls.yaw);
      actor.player.group.quaternion.copy(stage.quaternion).multiply(turn);
      actor.player.group.updateWorldMatrix(true, true);
    };

    const evaluateFrame = (time: number) => {
      if (!sequence || !stage) return;

      // 1. Pose primary actor first and publish its live anchors so supporting cast can look at them.
      primaryActor.sample(time, stage, anchors);
      turnForComparison(primaryActor);
      primaryActor.writeAnchors(anchors);

      // 2. Pose all supporting actors in stage space.
      for (let i = 1; i < cast.length; i++) {
        const actor = cast[i];
        actor.sample(time, stage, anchors);
        if (actor instanceof CutsceneActorInstance) turnForComparison(actor);
        actor.writeAnchors(anchors);
      }

      // 3. Compute cast group-center anchor for wide multi-character shots.
      _groupCenter.set(0, 0, 0);
      let anchorCount = 0;
      for (const actor of cast) {
        const chest = anchors.get(`actor:${actor.id}:chest`);
        if (chest) {
          _groupCenter.add(chest);
          anchorCount++;
        }
      }
      if (anchorCount > 0) {
        _groupCenter.divideScalar(anchorCount);
        _groupCenter.y += 0.14;
      } else {
        _groupCenter.copy(stage.heroHeadCenter);
      }
      anchors.set('group-center', _groupCenter.clone());

      // 4. Evaluate active CineCamera / CameraCut track.
      const camPose = evaluateCutsceneCamera(
        sequence,
        time,
        stage,
        anchors,
        camera.aspect,
        { lockedCameraId: cameraMode === 'auto' ? null : cameraMode },
      );
      lastCamPose = camPose;
      camera.position.copy(camPose.position);
      camera.quaternion.copy(camPose.quaternion);
      camera.fov = camPose.fovDeg;
      camera.near = camPose.near;
      camera.far = camPose.far;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      faceControls?.update(time, anchors, camera, stage.heroHeadHeight);

      root.dataset.camera = camPose.activeCameraId;
      root.dataset.shot = camPose.activeShotLabel;
      root.dataset.actors = cast.map(a => a.id).join(',');

      // 5. Update 3-point lighting rig.
      updateLights(time, stage);

      // 6. Update subtitles.
      const line = subtitles.find(item => time >= item.start && time < item.end);
      setCaptionText((useGameLanguage && line?.translations?.[getLanguage()]) || line?.text || '');
    };

    sampleAt = evaluateFrame;
    evaluateFrame(0);
    timePainted = 0;
    if (loadedSeq.actors.some(a => a.appearance.head === 'coconut-joe')) {
      // Let the first portrait render and compile Joe's ink before the
      // audio clock starts. Otherwise a cold shader can eat the first word.
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (closed) return;
    }
    ready = true;
    void playVoice();
  }

  void prepare().catch(error => {
    if (closed) return;
    setCaptionText(useGameLanguage ? label('Dialogue unavailable') : 'Dialogue unavailable');
    skip.title = error instanceof Error ? error.message : String(error);
    console.error('Cutscene sequencer', error);
  });

  return {
    close,
    setCameraMode,
    getDiagnostics(): CutsceneDiagnostics {
      return {
        sequenceId: sequence?.metadata.id ?? '',
        title: sequence?.metadata.title ?? '',
        ready,
        time: timePainted < 0 ? 0 : timePainted,
        duration: sequence?.metadata.duration ?? 0,
        cameraMode,
        activeCameraId: lastCamPose?.activeCameraId ?? '',
        activeShotLabel: lastCamPose?.activeShotLabel ?? '',
        activeCutIndex: lastCamPose?.activeCutIndex ?? -1,
        fovDeg: lastCamPose?.fovDeg ?? camera.fov,
        focalLengthMm: lastCamPose?.focalLengthMm ?? 50,
        actors: cast.map(a => ({
          id: a.id,
          displayName: a.spec.displayName,
          role: a.spec.role,
          head: a.spec.appearance.head,
        })),
        cameras: sequence?.cameras.map(c => ({ id: c.id, label: c.label })) ?? [],
        lightCount: lights.length,
      };
    },
    exportUnrealManifest(): UnrealLevelSequenceManifest | null {
      if (!sequence || !stage) return null;
      return buildUnrealLevelSequenceManifest({ ...sequence, subtitles }, stage, anchors, { aspect: camera.aspect });
    },
    exportUnrealPython(): string | null {
      const manifest = this.exportUnrealManifest();
      return manifest ? generateUnrealSequencerPython(manifest) : null;
    },
    update(): void {
      const pad = inputPrompts.gamepad;
      const north = actionButtonDown(pad, 'cutsceneSkip');
      const south = actionButtonDown(pad, 'confirm');
      if (north && !skipDown) { close(); return; }
      if (south && !confirmDown && !play.hidden) void playVoice();
      skipDown = north;
      confirmDown = south;
      if (compare && takes.length > 0) {
        reviewActions.forEach(([action, run], i) => {
          const down = actionButtonDown(pad, action);
          if (down && !reviewHeld[i]) run();
          reviewHeld[i] = down;
        });
      }
      if (!sampleAt) return;
      // A touch browser can delay media metadata until the first Play gesture.
      // The review slider still poses all three actors at its exact frame.
      const audioTime = voice.paused && faceControls ? faceControls.pausedTime : voice.currentTime;
      if (voice.paused || voice.ended) {
        // Paused or scrubbed playback samples exact voice.currentTime deterministically.
        playhead = audioTime;
        lastVoiceTime = audioTime;
        lastClockMs = 0;
      } else {
        // Advance smoothly at display refresh rate and phase-lock to the audio clock.
        const now = performance.now();
        const jumped = audioTime < lastVoiceTime - 0.02 || Math.abs(audioTime - lastVoiceTime) > 0.15;
        if (lastClockMs === 0 || jumped) {
          playhead = audioTime;
        } else {
          const dt = Math.min(0.05, Math.max(0, (now - lastClockMs) / 1000));
          playhead += dt;
          const drift = audioTime - playhead;
          if (Math.abs(drift) > 0.045) playhead = audioTime;
          else playhead += drift * Math.min(1, dt * 12);
        }
        if (Number.isFinite(voice.duration)) playhead = Math.min(voice.duration, playhead);
        playhead = Math.max(0, playhead);
        lastVoiceTime = audioTime;
        lastClockMs = now;
      }
      if (timePainted !== playhead) {
        timePainted = playhead;
        sampleAt(timePainted);
      }
    },
  };
}
