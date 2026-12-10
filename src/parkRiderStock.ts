import type {AnimationClip, Object3D} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Shopify's own rider and its motion clips, as the Shopify page hands them
 * to BoneMan's park footwork (`ParkRiderPose`): the skeleton the clips are
 * written for, and the clips. Only the standing board's footwork reads them
 * (slow stop, stand, pivot, step off, jump on, wall kick); nothing of the
 * rider is drawn. The files are the Shopify page's own, already published
 * with it. */
export interface ParkRiderStock { root: Object3D; clips: AnimationClip[] }

const ASSETS = 'skate/assets/';
const RIDER = 'rider-8hLA3rnq.glb', CLIPS = 'clips-Cp8eKOfk.glb';

let pending: Promise<ParkRiderStock> | null = null;

export function loadParkRiderStock(): Promise<ParkRiderStock> {
  return pending ??= (async () => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const base = import.meta.env.BASE_URL + ASSETS;
    const [rider, clips] = await Promise.all([loader.loadAsync(base + RIDER), loader.loadAsync(base + CLIPS)]);
    return {root: rider.scene, clips: clips.animations};
  })();
}
