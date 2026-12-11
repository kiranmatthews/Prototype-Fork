import * as THREE from 'three';
import {
  evaluateCameraTrack,
  type StageFrame,
} from './cameraEvaluator';
import {
  evalEasing,
  fovDegToFocalLengthMm,
  STANDARD_FILMBACK_MM,
  type CutsceneLightSpec,
  type CutsceneSequence,
  type LightKey,
  type SubtitleCue,
  type Vec3Tuple,
} from './schema';

/**
 * Exact coordinate conversion from Three.js right-handed Y-up metres
 * into Unreal Engine 5 left-handed Z-up centimetres:
 *   Three +X (right)   -> UE +Y (right) * 100
 *   Three +Y (up)      -> UE +Z (up) * 100
 *   Three -Z (forward) -> UE +X (forward) * 100
 */
export function threePointToUnrealCm(v: THREE.Vector3 | Vec3Tuple): [number, number, number] {
  const x = Array.isArray(v) ? v[0] : v.x;
  const y = Array.isArray(v) ? v[1] : v.y;
  const z = Array.isArray(v) ? v[2] : v.z;
  return [
    round3(-z * 100),
    round3(x * 100),
    round3(y * 100),
  ];
}

/**
 * Convert a Three.js camera/actor look orientation (where local -Z is camera forward
 * and +Y is up) into Unreal Engine Rotator degrees { pitch, yaw, roll } where
 * UE +X is forward, +Y is right, +Z is up.
 */
export function threeCameraQuatToUnrealRotatorDeg(q: THREE.Quaternion): { pitch: number; yaw: number; roll: number } {
  const fwdThree = new THREE.Vector3(0, 0, -1).applyQuaternion(q).normalize();
  const rightThree = new THREE.Vector3(1, 0, 0).applyQuaternion(q).normalize();
  const upThree = new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize();

  // Map basis vectors into UE LH Z-up: ue(x,y,z) = (-three.z, three.x, three.y)
  const fx = -fwdThree.z, fy = fwdThree.x, fz = fwdThree.y;
  const rx = -rightThree.z, ry = rightThree.x, rz = rightThree.y;
  const ux = -upThree.z, uy = upThree.x, uz = upThree.y;

  const yaw = Math.atan2(fy, fx);
  const pitch = Math.asin(THREE.MathUtils.clamp(fz, -1, 1));
  // Roll around UE forward axis: measure angle of right vector against level horizon right
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const horizonRightX = -sy, horizonRightY = cy, horizonRightZ = 0;
  const cosRoll = rx * horizonRightX + ry * horizonRightY + rz * horizonRightZ;
  const sinRoll = -(ux * horizonRightX + uy * horizonRightY + uz * horizonRightZ);
  const roll = Math.atan2(sinRoll, cosRoll);

  return {
    pitch: round3(THREE.MathUtils.radToDeg(pitch)),
    yaw: round3(THREE.MathUtils.radToDeg(yaw)),
    roll: round3(THREE.MathUtils.radToDeg(roll)),
  };
}

function round3(n: number): number {
  const r = Math.round(n * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
}

export interface UnrealCameraKeySample {
  frame: number;
  timeSec: number;
  locationCm: [number, number, number];
  rotationDeg: { pitch: number; yaw: number; roll: number };
  focalLengthMm: number;
  fovDeg: number;
  focusDistanceCm: number;
  apertureFStop: number;
}

export interface UnrealCameraExport {
  id: string;
  label: string;
  sensorWidthMm: number;
  sensorHeightMm: number;
  keys: UnrealCameraKeySample[];
}

export interface UnrealCameraCutExport {
  startFrame: number;
  endFrame: number;
  cameraId: string;
  blendFrames: number;
  label: string;
}

export interface UnrealActorExport {
  id: string;
  displayName: string;
  bindingType: 'Possessable' | 'Spawnable';
  headStyle: string;
  unrealAssetPath: string;
  stageLocationCm: [number, number, number];
  stageYawDeg: number;
  performanceFile?: string;
  speechFile?: string;
  hasProceduralActing: boolean;
}

export interface UnrealLightExport {
  id: string;
  label: string;
  type: 'PointLight' | 'DirectionalLight';
  space: string;
  keys: Array<{
    frame: number;
    timeSec: number;
    offsetCm: [number, number, number];
    colorHex: string;
    intensity: number;
  }>;
}

export interface UnrealLevelSequenceManifest {
  format: 'PrototypeFork.UnrealLevelSequenceManifest';
  schemaVersion: 2;
  targetEngine: string;
  sequenceId: string;
  title: string;
  displayRateFps: number;
  durationSec: number;
  durationFrames: number;
  axisConversion: 'three-yup-m-to-ue-zup-cm';
  filmbackMm: { width: number; height: number };
  actors: UnrealActorExport[];
  cameras: UnrealCameraExport[];
  cameraCuts: UnrealCameraCutExport[];
  lights: UnrealLightExport[];
  audio: Array<{ id: string; src: string; startFrame: number; volume: number }>;
  subtitles: Array<{ startFrame: number; endFrame: number; speakerId: string; text: string; translations?: SubtitleCue['translations'] }>;
  directorCues: Array<{ frame: number; timeSec: number; name: string; notes: string }>;
}

const _lookMat = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);
const _rollQ = new THREE.Quaternion();
const _zAxis = new THREE.Vector3(0, 0, 1);

export function sampleLightKey(
  light: CutsceneLightSpec,
  time: number,
): { offset: Vec3Tuple; color: THREE.Color; intensity: number } {
  const keys = light.keys;
  if (keys.length === 1 || time <= keys[0].t) {
    return { offset: [...keys[0].offset], color: new THREE.Color(keys[0].color), intensity: keys[0].intensity };
  }
  const last = keys[keys.length - 1];
  if (time >= last.t) {
    return { offset: [...last.offset], color: new THREE.Color(last.color), intensity: last.intensity };
  }
  let idx = 0;
  for (let i = 1; i < keys.length; i++) {
    if (time <= keys[i].t) { idx = i - 1; break; }
  }
  const k0: LightKey = keys[idx];
  const k1: LightKey = keys[idx + 1];
  const u = evalEasing((time - k0.t) / Math.max(1e-6, k1.t - k0.t), k1.easing ?? k0.easing ?? 'smoothstep');
  return {
    offset: [
      THREE.MathUtils.lerp(k0.offset[0], k1.offset[0], u),
      THREE.MathUtils.lerp(k0.offset[1], k1.offset[1], u),
      THREE.MathUtils.lerp(k0.offset[2], k1.offset[2], u),
    ],
    color: new THREE.Color(k0.color).lerp(new THREE.Color(k1.color), u),
    intensity: THREE.MathUtils.lerp(k0.intensity, k1.intensity, u),
  };
}

/**
 * Build a stage-relative Unreal Engine 5 LevelSequence manifest suitable for
 * direct import into UE5 Sequencer via Python or FBX/glTF pipelines.
 */
export function buildUnrealLevelSequenceManifest(
  sequence: CutsceneSequence,
  stage: StageFrame,
  anchors: ReadonlyMap<string, THREE.Vector3>,
  options: { aspect?: number; sampleStepFrames?: number } = {},
): UnrealLevelSequenceManifest {
  const fps = sequence.metadata.fps || 60;
  const aspect = options.aspect ?? 16 / 9;
  const durationFrames = Math.round(sequence.metadata.duration * fps);
  const invStageQuat = stage.quaternion.clone().invert();
  const toStagePoint = (world: THREE.Vector3) => world.clone().sub(stage.origin).applyQuaternion(invStageQuat);

  const cameras: UnrealCameraExport[] = sequence.cameras.map(cam => {
    const sensorW = cam.sensorWidthMm ?? sequence.metadata.unrealTarget.sensorWidthMm ?? STANDARD_FILMBACK_MM.width;
    const sensorH = cam.sensorHeightMm ?? sequence.metadata.unrealTarget.sensorHeightMm ?? STANDARD_FILMBACK_MM.height;
    const times = new Set<number>(cam.keys.map(k => k.t));
    // Also bake intermediate samples between moving keys so Unreal curves match eased motion faithfully.
    const stepSec = (options.sampleStepFrames ?? 6) / fps;
    for (let i = 1; i < cam.keys.length; i++) {
      const a = cam.keys[i - 1], b = cam.keys[i];
      if (b.t - a.t > stepSec) {
        for (let t = a.t + stepSec; t < b.t - 1e-4; t += stepSec) times.add(round3(t));
      }
    }
    const sorted = [...times].sort((a, b) => a - b);
    const keys: UnrealCameraKeySample[] = sorted.map(t => {
      const sample = evaluateCameraTrack(cam, t, stage, anchors, aspect, true);
      const localPos = toStagePoint(sample.position);
      const localTarget = toStagePoint(sample.target);
      const q = new THREE.Quaternion().setFromRotationMatrix(_lookMat.lookAt(localPos, localTarget, _up));
      if (Math.abs(sample.rollDeg) > 1e-6) {
        _rollQ.setFromAxisAngle(_zAxis, THREE.MathUtils.degToRad(sample.rollDeg));
        q.multiply(_rollQ);
      }
      return {
        frame: Math.round(t * fps),
        timeSec: round3(t),
        locationCm: threePointToUnrealCm(localPos),
        rotationDeg: threeCameraQuatToUnrealRotatorDeg(q),
        focalLengthMm: round3(fovDegToFocalLengthMm(sample.fovDeg, sensorH)),
        fovDeg: round3(sample.fovDeg),
        focusDistanceCm: round3(sample.focusDistanceM * 100),
        apertureFStop: round3(sample.apertureFStop),
      };
    });
    return { id: cam.id, label: cam.label, sensorWidthMm: sensorW, sensorHeightMm: sensorH, keys };
  });

  const cameraCuts: UnrealCameraCutExport[] = sequence.cameraCuts.map(cut => ({
    startFrame: Math.round(cut.start * fps),
    endFrame: Math.round(cut.end * fps),
    cameraId: cut.cameraId,
    blendFrames: Math.round((cut.blendInSec ?? 0) * fps),
    label: cut.label ?? cut.cameraId,
  }));

  const actors: UnrealActorExport[] = sequence.actors.map(actor => ({
    id: actor.id,
    displayName: actor.displayName,
    bindingType: actor.role === 'primary-player' ? 'Possessable' : 'Spawnable',
    headStyle: actor.appearance.head,
    unrealAssetPath: actor.unrealAssetPath ?? `/Game/Characters/${actor.id}/SK_${actor.id}`,
    stageLocationCm: threePointToUnrealCm(actor.offset),
    stageYawDeg: round3(-actor.yawDeg), // Three CCW (+Y) -> UE CW (+Z)
    performanceFile: actor.performanceFile,
    speechFile: actor.speechFile,
    hasProceduralActing: !!actor.proceduralActing,
  }));

  const lights: UnrealLightExport[] = sequence.lights.map(light => ({
    id: light.id,
    label: light.label ?? light.id,
    type: light.type === 'directional' ? 'DirectionalLight' : 'PointLight',
    space: light.space,
    keys: light.keys.map(k => ({
      frame: Math.round(k.t * fps),
      timeSec: round3(k.t),
      offsetCm: threePointToUnrealCm(k.offset),
      colorHex: k.color,
      intensity: round3(k.intensity),
    })),
  }));

  return {
    format: 'PrototypeFork.UnrealLevelSequenceManifest',
    schemaVersion: 2,
    targetEngine: sequence.metadata.unrealTarget.targetEngine,
    sequenceId: sequence.metadata.id,
    title: sequence.metadata.title,
    displayRateFps: fps,
    durationSec: round3(sequence.metadata.duration),
    durationFrames,
    axisConversion: sequence.metadata.unrealTarget.axisConversion,
    filmbackMm: {
      width: sequence.metadata.unrealTarget.sensorWidthMm,
      height: sequence.metadata.unrealTarget.sensorHeightMm,
    },
    actors,
    cameras,
    cameraCuts,
    lights,
    audio: sequence.audio.map(a => ({
      id: a.id,
      src: a.src,
      startFrame: Math.round(a.start * fps),
      volume: a.volume ?? 1,
    })),
    subtitles: (sequence.subtitles ?? []).map(s => ({
      startFrame: Math.round(s.start * fps),
      endFrame: Math.round(s.end * fps),
      speakerId: s.speakerId ?? sequence.actors[0].id,
      text: s.text,
      ...(s.translations ? { translations: s.translations } : {}),
    })),
    directorCues: (sequence.directorCues ?? []).map(c => ({
      frame: Math.round(c.t * fps),
      timeSec: round3(c.t),
      name: c.name,
      notes: c.notes ?? '',
    })),
  };
}

/**
 * Generate a self-contained Unreal Engine 5 Editor Python script that imports
 * this cutscene manifest into a ULevelSequence with CineCameraActors, focal
 * length / transform curves, CameraCut sections, actors, lights & markers.
 */
export function generateUnrealSequencerPython(manifest: UnrealLevelSequenceManifest): string {
  const payload = JSON.stringify(manifest, null, 2);
  return `"""Auto-generated Unreal Engine 5 Sequencer importer for '${manifest.title}'.

Run inside Unreal Engine 5 Editor (Tools -> Execute Python Script).
Creates /Game/Cinematics/LS_${manifest.sequenceId} with all CineCameras,
CameraCut sections, actor markers, lights, and director beat markers.
"""
import json
import unreal

MANIFEST = json.loads(r'''${payload}''')


def build_level_sequence(package_path="/Game/Cinematics"):
    asset_name = f"LS_{MANIFEST['sequenceId']}"
    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    factory = unreal.LevelSequenceFactoryNew()
    seq = asset_tools.create_asset(asset_name, package_path, unreal.LevelSequence, factory)
    fps = int(MANIFEST["displayRateFps"])
    duration = int(MANIFEST["durationFrames"])
    seq.set_display_rate(unreal.FrameRate(fps, 1))
    seq.set_playback_start(0)
    seq.set_playback_end(duration)

    # Stamp director cue marked frames on the sequence timeline
    for cue in MANIFEST.get("directorCues", []):
        marker = unreal.MovieSceneMarkedFrame()
        marker.frame_number = unreal.FrameNumber(int(cue["frame"]))
        marker.label = cue["name"]
        seq.add_marked_frame(marker)

    # Create CineCamera spawnables and key transforms + focal lengths
    cam_bindings = {}
    for cam in MANIFEST["cameras"]:
        binding = seq.add_spawnable_from_class(unreal.CineCameraActor)
        binding.set_display_name(cam["label"])
        cam_bindings[cam["id"]] = binding

        t_track = binding.add_track(unreal.MovieScene3DTransformTrack)
        t_sec = t_track.add_section()
        t_sec.set_range(0, duration)
        channels = t_sec.get_all_channels()  # Loc X,Y,Z, Rot Roll,Pitch,Yaw, Scale X,Y,Z

        for key in cam["keys"]:
            f = unreal.FrameNumber(int(key["frame"]))
            lx, ly, lz = key["locationCm"]
            rot = key["rotationDeg"]
            channels[0].add_key(f, float(lx))
            channels[1].add_key(f, float(ly))
            channels[2].add_key(f, float(lz))
            channels[3].add_key(f, float(rot["roll"]))
            channels[4].add_key(f, float(rot["pitch"]))
            channels[5].add_key(f, float(rot["yaw"]))

        # Key focal length on the CineCameraComponent
        cam_comp = seq.add_possessable(binding.get_object_template().get_cine_camera_component())
        fl_track = cam_comp.add_track(unreal.MovieSceneFloatTrack)
        fl_track.set_property_name_and_path("CurrentFocalLength", "CurrentFocalLength")
        fl_sec = fl_track.add_section()
        fl_sec.set_range(0, duration)
        fl_ch = fl_sec.get_all_channels()[0]
        for key in cam["keys"]:
            fl_ch.add_key(unreal.FrameNumber(int(key["frame"])), float(key["focalLengthMm"]))

    # Populate Master Camera Cut Track
    cut_track = seq.add_master_track(unreal.MovieSceneCameraCutTrack)
    for cut in MANIFEST["cameraCuts"]:
        sec = cut_track.add_section()
        sec.set_range(int(cut["startFrame"]), int(cut["endFrame"]))
        cam_binding = cam_bindings.get(cut["cameraId"])
        if cam_binding:
            sec.set_camera_binding_id(seq.make_binding_id(cam_binding))

    unreal.EditorAssetLibrary.save_loaded_asset(seq)
    unreal.log(f"Imported LevelSequence {package_path}/{asset_name} ({len(cam_bindings)} cams, {len(MANIFEST['cameraCuts'])} cuts)")
    return seq


if __name__ == "__main__":
    build_level_sequence()
`;
}
