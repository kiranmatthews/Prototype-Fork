import type * as THREE from 'three';
import type { AnimationClip, RigBinding } from '../animation';
import {
  startCutsceneSequence,
  type CutsceneHandle,
  type StartCutsceneSequenceOptions,
} from '../cutscene';
import type { Player } from '../player';
import { STORM_TAKES, type StormTake } from './takes';

const base = import.meta.env.BASE_URL + 'characters/storm-head/';
const takeRevision = '?take=rusty-rails-v5';

export type StormSequenceId = 'rusty-rails' | 'storm-trio' | 'storm-face-study' | 'storm-heads' | 'coconut-joe' | 'bumba-man';

export const STORM_SEQUENCES: Record<StormSequenceId, string> = {
  'rusty-rails': 'sequence-rusty-rails.json',
  'storm-trio': 'sequence-storm-trio.json',
  'storm-face-study': 'sequence-face-study.json',
  'storm-heads': 'sequence-storm-heads.json',
  'coconut-joe': 'one-little-pop.json',
  'bumba-man': 'bumba-man.json',
};

export type StormCutscene = CutsceneHandle;

interface CutsceneContext {
  player: Player;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  binding: RigBinding;
  idle?: AnimationClip;
  sampleGroundY?: (x: number, z: number, fallbackY: number) => number;
  stageMark?: StartCutsceneSequenceOptions['stageMark'];
  volume: number;
  take: StormTake;
  compare: boolean;
  sequence?: StormSequenceId;
  cameraMode?: 'auto' | string;
  onTake(take: StormTake): void;
  onFinish(restart: boolean): void;
}

export function startStormCutscene({
  player,
  scene,
  camera,
  binding,
  idle,
  sampleGroundY,
  stageMark,
  volume,
  take,
  compare,
  sequence = 'rusty-rails',
  cameraMode = 'auto',
  onTake,
  onFinish,
}: CutsceneContext): StormCutscene {
  const joe = sequence === 'coconut-joe' || sequence === 'bumba-man';
  const joeId = sequence === 'bumba-man' ? sequence : 'one-little-pop';
  return startCutsceneSequence({
    assetBase: joe ? import.meta.env.BASE_URL + 'characters/coconut-joe/' : base,
    sequenceFile: STORM_SEQUENCES[sequence] ?? STORM_SEQUENCES['rusty-rails'],
    cacheQuery: joe ? `?take=${joeId}-v1` : takeRevision,
    player,
    scene,
    camera,
    binding,
    idleClip: idle,
    sampleGroundY,
    stageMark,
    volume,
    compare: compare && !joe,
    useGameLanguage: sequence === 'rusty-rails' && !compare,
    takes: joe ? [] : STORM_TAKES,
    initialTakeId: joe ? joeId : take,
    framingTakeId: 'audio',
    initialCameraMode: cameraMode,
    onTake: selected => onTake(selected as StormTake),
    onFinish,
  });
}
