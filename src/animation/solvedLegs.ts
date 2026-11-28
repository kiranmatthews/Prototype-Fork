import * as THREE from 'three';
import type { AnimationClip, AnimationTrack, QuaternionTuple, Vec3Tuple } from './types';

/**
 * LEGS THAT ARE SOLVED, NOT POSED. A clip that has to keep a sole on the floor
 * (a slide, a glide, a foot that will not come unstuck) gives each sole a path
 * and has the hip, knee and ankle that put it there worked out when the clip is
 * built. The results are stored as ordinary keys, which the Studio can edit.
 * Hand-set joint angles cannot hold two feet at one height through a stride.
 */

/** The procedural rider's leg, in the pelvis's own units: hip to knee, knee to ankle, each hip joint's distance
 * out from the middle of the pelvis, and his shoe as it is drawn at the default proportions (the ankle joint
 * carries a scale of 1.53: big shoes): the ankle's height over the sole's underside, and how far ahead of the
 * ankle the shoe turns on its toe when the heel comes up, and behind it on its heel when the toe does.
 * A flat shoe does not depend on these (the seat stands him on whichever sole is lowest); a turned one does. */
export const LEG = { thigh: 0.335, shin: 0.3528, out: 0.107, sole: 0.0765, toe: 0.29, heel: 0.095 };
export const STRAIGHT = LEG.thigh + LEG.shin;

export interface Pelvis { x: number; drop: number; pitch: number; yaw: number; roll: number;
  /** How far forward of its place the pelvis is carried (the rig's units). */
  fore?: number }
export interface Foot { side: number; fore: number; lift: number; toeOut: number; heel: number }

/**
 * The hip, knee and ankle turns that put one sole where it is asked for. `side` is 1 for the left leg, -1 for
 * the right. A foot is given by how far out from under its hip (`side`, in the rig's units), how far forward
 * (`fore`), how far up off the floor (`lift`), how far its toes are turned out (`toeOut`, radians) and how far
 * its heel is raised (`heel`, radians). The pelvis is `drop` lower than a straight-legged stand.
 */
export function solveLeg(sign: number, pelvis: Pelvis, foot: Foot, shin = 1, thigh = 1): { hip: QuaternionTuple; knee: QuaternionTuple; ankle: QuaternionTuple } {
  // (`shin` and `thigh` are the two bones' lengths just then, as shares of their own: a clip that stretches a leg solves for the stretched one)
  const lower = LEG.shin * shin, upper = LEG.thigh * thigh, straight = upper + lower;
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(pelvis.pitch, pelvis.yaw, pelvis.roll, 'XYZ'));
  // Everything below is measured from the floor under the middle of a level, unshifted pelvis.
  const socket = new THREE.Vector3(sign * LEG.out, 0, 0).applyQuaternion(turn).add(new THREE.Vector3(pelvis.x, STRAIGHT + LEG.sole - pelvis.drop, pelvis.fore ?? 0));
  const ankle = new THREE.Vector3(sign * (LEG.out + foot.side), LEG.sole + foot.lift, foot.fore);
  // A raised heel turns the shoe about its toe, and a raised toe about its heel: whichever is down stays where
  // the sole was asked to be, and the ankle goes where that puts it.
  const pivot = foot.heel >= 0 ? LEG.toe : -LEG.heel;
  ankle.y += LEG.sole * Math.cos(foot.heel) + pivot * Math.sin(foot.heel) - LEG.sole;
  ankle.z += LEG.sole * Math.sin(foot.heel) - pivot * Math.cos(foot.heel) + pivot;
  const reach = ankle.sub(socket).applyQuaternion(turn.clone().invert());
  const most = straight * 0.9985;
  if (reach.length() > most) reach.setLength(most); // never asked to lock a knee out
  const r2 = reach.lengthSq();
  const bend = Math.acos(THREE.MathUtils.clamp((r2 - upper ** 2 - lower ** 2) / (2 * upper * lower), -1, 1));
  const m = upper + lower * Math.cos(bend), n = lower * Math.sin(bend);
  const spread = Math.asin(THREE.MathUtils.clamp(reach.x / m, -1, 1));
  const flex = Math.atan2(reach.z, reach.y) - Math.atan2(-n, -m * Math.cos(spread));
  const hip = new THREE.Quaternion().setFromEuler(new THREE.Euler(flex, 0, spread, 'XYZ'));
  const knee = new THREE.Quaternion().setFromEuler(new THREE.Euler(bend, 0, 0, 'XYZ'));
  // The shoe is flat on the floor and turned out, whatever the leg above it is doing.
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(foot.heel, sign * foot.toeOut, 0, 'YXZ'));
  const shoe = turn.clone().multiply(hip).multiply(knee).invert().multiply(flat);
  return { hip: hip.toArray() as QuaternionTuple, knee: knee.toArray() as QuaternionTuple, ankle: shoe.toArray() as QuaternionTuple };
}

/**
 * How far it is from a hip to where a sole's ankle has to be, for a pelvis and a foot as `solveLeg` takes them:
 * what a leg would have to be long to reach it with a straight knee. A clip that lets a leg stretch asks this first.
 */
export function legReach(sign: number, pelvis: Pelvis, foot: Foot): number {
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(pelvis.pitch, pelvis.yaw, pelvis.roll, 'XYZ'));
  const socket = new THREE.Vector3(sign * LEG.out, 0, 0).applyQuaternion(turn).add(new THREE.Vector3(pelvis.x, STRAIGHT + LEG.sole - pelvis.drop, pelvis.fore ?? 0));
  const pivot = foot.heel >= 0 ? LEG.toe : -LEG.heel;
  return new THREE.Vector3(sign * (LEG.out + foot.side),
    LEG.sole + foot.lift + LEG.sole * Math.cos(foot.heel) + pivot * Math.sin(foot.heel) - LEG.sole,
    foot.fore + LEG.sole * Math.sin(foot.heel) - pivot * Math.cos(foot.heel) + pivot).distanceTo(socket);
}

export const ease = (t: number): number => { const c = THREE.MathUtils.clamp(t, 0, 1); return c * c * (3 - 2 * c); };
export const wave = (phase: number): number => Math.sin(phase * Math.PI * 2);

export interface SolvedTracks {
  clip: AnimationClip;
  times: number[];
  euler(joint: string, at: (phase: number) => Vec3Tuple): void;
  turns(joint: string, values: QuaternionTuple[]): void;
  offset(joint: string, at: (phase: number) => Vec3Tuple): void;
  /** A scalar control (a bone's length, say), keyed at every beat. */
  scalar(target: string, at: (phase: number) => number): void;
}

/**
 * Keys at `beats` even steps through a clip, the last a copy of the first. With `seamless`, position and scalar
 * keys are given the tangents of a curve that goes round (the sampler's own tangents at a clip's two ends look
 * one way only, which is a change of speed at the join once a cycle); turns have no tangents to give, and are
 * made seamless by being keyed densely.
 */
export function solvedTracks(clip: AnimationClip, beats: number, seamless = false): SolvedTracks {
  const phases = Array.from({ length: beats + 1 }, (_, i) => i / beats), times = phases.map(phase => phase * clip.duration);
  const span = 2 * clip.duration / beats;
  /** The slope at key `i` of values that repeat every `beats` keys (the last key is the first again). */
  const round = (values: number[], i: number): number => (values[(i + 1) % beats] - values[(i - 1 + beats) % beats]) / span;
  const turns = (joint: string, values: QuaternionTuple[]): void => {
    const id = `${clip.id}:${joint}:quaternion`;
    // (neighbouring keys are kept on the same side of the double cover, so the cubic between them is the short way)
    const keys = values.map(value => new THREE.Quaternion(...value));
    for (let i = 1; i < keys.length; i++) if (keys[i].dot(keys[i - 1]) < 0) keys[i].set(-keys[i].x, -keys[i].y, -keys[i].z, -keys[i].w);
    clip.tracks.push({ id, target: joint, kind: 'quaternion', keys: keys.map((value, i) => ({
      id: `${id}:${i}`, time: times[i], value: value.toArray() as QuaternionTuple, interpolation: 'cubic' })) });
  };
  return {
    clip, times, turns,
    euler: (joint, at) => turns(joint, phases.map(phase => new THREE.Quaternion().setFromEuler(new THREE.Euler(...at(phase % 1), 'XYZ')).toArray() as QuaternionTuple)),
    offset: (joint, at) => {
      const id = `${clip.id}:${joint}:position`, values = phases.map(phase => [...at(phase % 1)] as Vec3Tuple);
      clip.tracks.push({ id, target: joint, kind: 'position', keys: phases.map((_, i) => {
        const key = { id: `${id}:${i}`, time: times[i], value: values[i], interpolation: 'cubic' as const };
        if (!seamless) return key;
        const slope = [0, 1, 2].map(axis => round(values.map(v => v[axis]), i)) as Vec3Tuple;
        return { ...key, inTangent: slope, outTangent: slope };
      }) } as AnimationTrack);
    },
    scalar: (target, at) => {
      const id = `${clip.id}:${target}`, values = phases.map(phase => at(phase % 1));
      clip.tracks.push({ id, kind: 'scalar', target, keys: phases.map((_, i) => {
        const key = { id: `${id}:${i}`, time: times[i], value: values[i], interpolation: 'cubic' as const };
        return seamless ? { ...key, inTangent: round(values, i), outTangent: round(values, i) } : key;
      }) } as AnimationTrack);
    },
  };
}

