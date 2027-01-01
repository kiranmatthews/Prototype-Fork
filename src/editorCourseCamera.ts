import type { CustomLevelData } from "./level";
import type { EditorValues } from "./editorPlaytest";
import { TUNING } from "./tuning";

// Keep course overrides independent of the player's camera tuner. Turning an
// override off removes the saved value so future tuning still takes effect.
export const cameraNumbers = {
  camDist: ["follow distance (m)", 2, 18, .1],
  camHeight: ["camera height (m)", .5, 12, .1],
  camPitch: ["tilt down °", -10, 45, .5],
  camFov: ["field of view °", 35, 75, 1],
  cameraLookAhead: ["look ahead (m)", 0, 30, .5],
  cameraAirLift: ["follow jump 0–1", 0, 1, .05],
  trampolineWeight: ["minimum view 0–1", 0, 1, .05],
  trampolineSideTilt: ["side tilt °", 0, 60, 1],
} as const;
type NumericKey = keyof typeof cameraNumbers;
const switches = ["cameraRig", "holdJumpHeight", "airLiftOverride", "trampolineCamera"] as const;
export const cameraSettingKeys = new Set([...Object.keys(cameraNumbers), ...switches]);

export function clampCamera(key: NumericKey, value: number): number {
  const [, min, max] = cameraNumbers[key];
  return Math.min(max, Math.max(min, value));
}

export function courseCameraSettings(d: CustomLevelData) {
  return {
    cameraRig: !!d.cameraRig,
    camDist: d.cameraRig?.camDist ?? clampCamera("camDist", TUNING.camDist),
    camHeight: d.cameraRig?.camHeight ?? clampCamera("camHeight", TUNING.camHeight),
    camPitch: d.cameraRig?.camPitch ?? clampCamera("camPitch", TUNING.camPitch),
    camFov: d.cameraRig?.camFov ?? clampCamera("camFov", TUNING.camFov),
    holdJumpHeight: !!d.cameraRig?.holdJumpHeight,
    cameraLookAhead: d.cameraLookAhead ?? 0,
    airLiftOverride: d.cameraAirLift !== undefined,
    cameraAirLift: d.cameraAirLift ?? TUNING.camAirLift,
    trampolineCamera: !!d.trampolineCamera,
    trampolineWeight: d.trampolineCamera?.weight ?? 0,
    trampolineSideTilt: d.trampolineCamera?.sideTilt ?? 0,
  };
}

/** An edit may set any subset of a shot. Build a fresh nested object only
 * after checking the whole patch. The editor's draft shares the originals. */
export function editCourseCamera(d: CustomLevelData, patch: EditorValues,
    read: (v: string | number, current: number) => number = Number) {
  const keys = Object.keys(patch).filter(k => cameraSettingKeys.has(k));
  if (!keys.length) return false;
  const old = courseCameraSettings(d), next = { ...old };
  for (const key of switches) {
    if (!keys.includes(key)) continue;
    const value = patch[key];
    if (typeof value !== "boolean") throw new Error("Expected true or false for " + key);
    next[key] = value;
  }
  for (const key of Object.keys(cameraNumbers) as NumericKey[]) {
    if (!keys.includes(key)) continue;
    const value = patch[key];
    const n = typeof value === "boolean" ? NaN : read(value, old[key]);
    if (!Number.isFinite(n) || n !== clampCamera(key, n)) throw new Error("Invalid value for " + key);
    next[key] = n;
  }
  const group = (toggle: "cameraRig" | "airLiftOverride" | "trampolineCamera",
      children: (keyof typeof next)[]) => {
    if (children.some(key => keys.includes(key))) {
      if (patch[toggle] === false) throw new Error("Cannot configure and disable " + toggle + " together");
      next[toggle] = true;
    }
    return next[toggle] !== old[toggle] || children.some(key => next[key] !== old[key]);
  };
  const rig = group("cameraRig", ["camDist","camHeight","camPitch","camFov","holdJumpHeight"]);
  const air = group("airLiftOverride", ["cameraAirLift"]);
  const launch = group("trampolineCamera", ["trampolineWeight","trampolineSideTilt"]);
  const look = old.cameraLookAhead !== next.cameraLookAhead;
  if (rig) {
    const { camDist, camHeight, camPitch, camFov, holdJumpHeight } = next;
    if (next.cameraRig) d.cameraRig = { camDist, camHeight, camPitch, camFov, holdJumpHeight };
    else delete d.cameraRig;
  }
  if (air) {
    if (next.airLiftOverride) d.cameraAirLift = next.cameraAirLift;
    else delete d.cameraAirLift;
  }
  if (look) {
    if (next.cameraLookAhead) d.cameraLookAhead = next.cameraLookAhead;
    else delete d.cameraLookAhead;
  }
  if (launch) {
    if (next.trampolineCamera) d.trampolineCamera = { weight: next.trampolineWeight, sideTilt: next.trampolineSideTilt };
    else delete d.trampolineCamera;
  }
  return rig || air || launch || look;
}
