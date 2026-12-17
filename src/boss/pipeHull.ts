import * as THREE from 'three';
import { LAVA_HEIGHT_GLSL, acquireStageNoise, releaseStageNoise,
  type LavaField, type StageUniforms } from './calderaLava';

// THE HULL. What the rider sees of the halfpipe: the chief's feast trough, hewn
// from one block of basalt and thick enough to float, with horned prows at its
// open ends. Its riding face is polished by a long age of boards and inlaid in
// bone the way bark cloth is printed: a runner down the flat with his sun seal
// at its middle, a toothed band up each wall, a vert line under each coping.
// The analytic pipe underneath is invisible and owns every contact; this mesh
// is picture only.
//
// It is drawn with the game's ordinary lit material, so it takes the rider's
// shadow, and it paints three things on top that the fight needs read at a
// glance: where the lava line is on the stone, where a blow is about to land,
// and the shadow of the hand that is coming.

export const MAX_HULL_ZONES = 4;
export const MAX_HULL_SHADOWS = 3;

export interface PipeDimensions { readonly length: number; readonly flatHalf: number; readonly radius: number; }

export interface HullZone {
  /** Extent along the pipe. */
  x0: number; x1: number;
  /** Extent across it; the whole section when both are 0. */
  z0: number; z1: number;
  /** 0..1 how loud. */
  strength: number;
  /** 0..1 progress to impact: the stripes close in as it fills. */
  charge: number;
  /** A gift, not a threat: this stretch of the hull is about to throw its rider. Drawn in the cold fire of his eyes. */
  boon: boolean;
}

export interface PipeHull {
  readonly group: THREE.Group;
  readonly zones: HullZone[];
  /** Pipe-space x, z, radius and darkness of each blob shadow. */
  readonly shadows: THREE.Vector4[];
  /** Call once a frame after editing zones. */
  publish(): void;
  dispose(): void;
}

const DECK = 1.3;        // the gunwale beside each coping
const KEEL = 2.7;        // stone under the flat
const TRANSITION_STEPS = 18;
/** The kerb across each open end: what turns a board back when the hull lies level. */
const SILL_HEIGHT = 0.3, SILL_DEPTH = 0.6;

/** The riding section, -Z lip to +Z lip, as [z, y, normalZ, normalY]. */
function innerProfile(pipe: PipeDimensions): [number, number, number, number][] {
  const { flatHalf: F, radius: R } = pipe, points: [number, number, number, number][] = [];
  for (let i = TRANSITION_STEPS; i >= 0; i--) {
    const a = (i / TRANSITION_STEPS) * Math.PI / 2;
    points.push([-F - R * Math.sin(a), R - R * Math.cos(a), Math.sin(a), Math.cos(a)]);
  }
  for (let i = 0; i <= TRANSITION_STEPS; i++) {
    const a = (i / TRANSITION_STEPS) * Math.PI / 2;
    points.push([F + R * Math.sin(a), R - R * Math.cos(a), -Math.sin(a), Math.cos(a)]);
  }
  return points;
}

/** The outside of the hull, +Z lip round under the keel to the -Z lip. */
function outerProfile(pipe: PipeDimensions): [number, number][] {
  const lip = pipe.flatHalf + pipe.radius, R = pipe.radius;
  const half: [number, number][] = [
    [lip + DECK, R], [lip + DECK + 0.35, R - 0.55], [lip + DECK + 0.1, R - 2.1],
    [lip + DECK - 1.5, R - 4.3], [lip - 1.7, -KEEL + 1.1], [lip - 4.6, -KEEL + 0.2], [0, -KEEL - 0.25],
  ];
  const mirrored = half.slice(0, -1).reverse().map(([z, y]) => [-z, y] as [number, number]);
  return [...half, ...mirrored];
}

function buildHullGeometry(pipe: PipeDimensions): THREE.BufferGeometry {
  const inner = innerProfile(pipe), outer = outerProfile(pipe);
  const half = pipe.length / 2, slices = Math.round(pipe.length / 2);
  const positions: number[] = [], normals: number[] = [], colors: number[] = [], surface: number[] = [];
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number, shade: number, kind: number): void => {
    positions.push(x, y, z); normals.push(nx, ny, nz); colors.push(shade, shade, shade); surface.push(kind);
  };
  let seed = 0x7f4a7c15;
  const random = (): number => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) % 10000) / 10000; };
  // Riding surface: smooth, analytic normals, one quad strip per slice so each slab can carry its own tone.
  for (let s = 0; s < slices; s++) {
    const x0 = -half + (s / slices) * pipe.length, x1 = -half + ((s + 1) / slices) * pipe.length;
    const tone = 0.9 + random() * 0.1;
    for (let i = 0; i < inner.length - 1; i++) {
      const [za, ya, nza, nya] = inner[i], [zb, yb, nzb, nyb] = inner[i + 1];
      push(x0, ya, za, 0, nya, nza, tone, 1); push(x1, yb, zb, 0, nyb, nzb, tone, 1); push(x1, ya, za, 0, nya, nza, tone, 1);
      push(x0, ya, za, 0, nya, nza, tone, 1); push(x0, yb, zb, 0, nyb, nzb, tone, 1); push(x1, yb, zb, 0, nyb, nzb, tone, 1);
    }
  }
  // A sill across each end, standing proud of the ride from coping to coping.
  const quad = (a: number[], b: number[], c: number[], d: number[], nx: number, ny: number, nz: number, shade: number): void => {
    // (wound to face its normal, whichever way the corners were listed)
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const facing = (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz;
    for (const corner of facing >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) push(corner[0], corner[1], corner[2], nx, ny, nz, shade, 3);
  };
  for (const end of [-1, 1]) {
    const xi = end * (half - SILL_DEPTH), xo = end * half;
    for (let i = 0; i < inner.length - 1; i++) {
      const [za, ya, nza, nya] = inner[i], [zb, yb, nzb, nyb] = inner[i + 1];
      const zat = za + nza * SILL_HEIGHT, yat = ya + nya * SILL_HEIGHT, zbt = zb + nzb * SILL_HEIGHT, ybt = yb + nyb * SILL_HEIGHT;
      const ny = (nya + nyb) / 2, nz = (nza + nzb) / 2, shade = 0.5 + random() * 0.14;
      quad([xi, yat, zat], [xo, yat, zat], [xo, ybt, zbt], [xi, ybt, zbt], 0, ny, nz, shade + 0.12);
      quad([xi, ya, za], [xi, yat, zat], [xi, ybt, zbt], [xi, yb, zb], -end, 0, 0, shade);
      quad([xo, ya, za], [xo, yat, zat], [xo, ybt, zbt], [xo, yb, zb], end, 0, 0, shade - 0.1);
    }
  }
  // Decks and outer hull: faceted, each face its own normal and a rougher, darker tone.
  const lip = pipe.flatHalf + pipe.radius, R = pipe.radius;
  const shell: [number, number][] = [[lip, R], ...outer, [-lip, R]];
  const hullSlices = Math.round(pipe.length / 6);
  for (let s = 0; s < hullSlices; s++) {
    const x0 = -half + (s / hullSlices) * pipe.length, x1 = -half + ((s + 1) / hullSlices) * pipe.length;
    for (let i = 0; i < shell.length - 1; i++) {
      const [za, ya] = shell[i], [zb, yb] = shell[i + 1];
      // Outward normal of the section edge (the profile runs clockwise seen from +X).
      const ez = zb - za, ey = yb - ya, length = Math.hypot(ez, ey) || 1;
      const ny = ez / length, nz = -ey / length;
      const deck = i === 0 || i === shell.length - 2;
      const tone = deck ? 0.62 + random() * 0.1 : 0.38 + random() * 0.2;
      const kind = deck ? 2 : 3;
      push(x0, ya, za, 0, ny, nz, tone, kind); push(x1, yb, zb, 0, ny, nz, tone, kind); push(x1, ya, za, 0, ny, nz, tone, kind);
      push(x0, ya, za, 0, ny, nz, tone, kind); push(x0, yb, zb, 0, ny, nz, tone, kind); push(x1, yb, zb, 0, ny, nz, tone, kind);
    }
  }
  // End faces: the U of solid stone between the riding section and the shell.
  const section = new THREE.Shape();
  inner.forEach(([z, y], i) => (i ? section.lineTo(z, y) : section.moveTo(z, y)));
  for (const [z, y] of outer) section.lineTo(z, y);
  section.closePath();
  const cap = new THREE.ShapeGeometry(section);
  const capPosition = cap.getAttribute('position'), capIndex = cap.getIndex()!;
  // Shape space is (z, y): its counter-clockwise triangles face -X once stood on end, so +X takes the flip.
  for (const end of [-1, 1]) for (let i = 0; i < capIndex.count; i += 3) {
    for (const k of end < 0 ? [0, 1, 2] : [0, 2, 1]) {
      const v = capIndex.getX(i + k);
      push(end * half, capPosition.getY(v), capPosition.getX(v), end, 0, 0, 0.5, 3);
    }
  }
  cap.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aSurface', new THREE.Float32BufferAttribute(surface, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** Horned prows at the four corners: they mark the open ends and give the hull a silhouette. */
function buildProwGeometry(pipe: PipeDimensions): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lip = pipe.flatHalf + pipe.radius;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const horn = new THREE.CylinderGeometry(0.16, 0.95, 5.6, 6, 5, false);
    const position = horn.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const t = (position.getY(i) + 2.8) / 5.6;
      // Sweep outward and up like a canoe's stem post.
      position.setXYZ(i,
        position.getX(i) + sx * t * t * 2.6,
        position.getY(i) + 2.8,
        position.getZ(i) + sz * t * t * 0.9);
    }
    horn.translate(sx * (pipe.length / 2 - 0.9), pipe.radius - 0.3, sz * (lip + 0.65));
    parts.push(horn.toNonIndexed());
    horn.dispose();
  }
  let count = 0;
  for (const part of parts) count += part.getAttribute('position').count;
  const positions = new Float32Array(count * 3);
  let offset = 0;
  for (const part of parts) { positions.set(part.getAttribute('position').array as Float32Array, offset); offset += part.getAttribute('position').count * 3; part.dispose(); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const tones = new Float32Array(count * 3).fill(0.46), kinds = new Float32Array(count).fill(3);
  geometry.setAttribute('color', new THREE.BufferAttribute(tones, 3));
  geometry.setAttribute('aSurface', new THREE.BufferAttribute(kinds, 1));
  return geometry;
}

export function createPipeHull(pipe: PipeDimensions, field: LavaField, stage: StageUniforms): PipeHull {
  const zones: HullZone[] = Array.from({ length: MAX_HULL_ZONES }, () => ({ x0: 0, x1: 0, z0: 0, z1: 0, strength: 0, charge: 0, boon: false }));
  const zoneA = Array.from({ length: MAX_HULL_ZONES }, () => new THREE.Vector4());
  const zoneB = Array.from({ length: MAX_HULL_ZONES }, () => new THREE.Vector4());
  const shadows = Array.from({ length: MAX_HULL_SHADOWS }, () => new THREE.Vector4(0, 0, 1, 0));
  const noise = acquireStageNoise();
  const uniforms = {
    uRaft: stage.uRaft, uTime: stage.uTime, uHeat: stage.uHeat,
    uSwell: field.swellScale, uLavaTime: { value: 0 }, uRings: { value: field.ringUniform }, uShelter: { value: field.shelter }, uShelterAxis: { value: field.shelterAxis },
    uZoneA: { value: zoneA }, uZoneB: { value: zoneB }, uShadow: { value: shadows },
    uNoise: { value: noise }, uPipe: { value: new THREE.Vector3(pipe.length / 2, pipe.flatHalf, pipe.radius) },
  };
  const material = new THREE.MeshStandardMaterial({ color: '#8d8a96', roughness: 0.62, metalness: 0.08, vertexColors: true });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aSurface;\nvarying vec3 vHull;\nvarying float vSurface;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvHull = position;\nvSurface = aSurface;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
uniform mat4 uRaft;
uniform float uTime;
uniform float uHeat;
uniform sampler2D uNoise;
uniform vec3 uPipe;
uniform vec4 uZoneA[${MAX_HULL_ZONES}];
uniform vec4 uZoneB[${MAX_HULL_ZONES}];
uniform vec4 uShadow[${MAX_HULL_SHADOWS}];
varying vec3 vHull;
varying float vSurface;
#define HULL_BAND(d, w, aa) (1.0 - smoothstep((w) - (aa), (w) + (aa), abs(d)))
${LAVA_HEIGHT_GLSL}
`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
  float ride = step(0.5, vSurface) * step(vSurface, 1.5);
  float deckFace = step(1.5, vSurface) * step(vSurface, 2.5);
  float tone = vColor.r;
  vec3 grain = texture2D(uNoise, vHull.xz * 0.045 + vHull.y * 0.031).rgb;
  // Arc length across the section from the centre seam: the inlay is laid on the stone, not projected onto it.
  float az = abs(vHull.z);
  float arc = az <= uPipe.y ? az : uPipe.y + uPipe.z * asin(clamp((az - uPipe.y) / uPipe.z, 0.0, 1.0));
  float lipArc = uPipe.y + uPipe.z * 1.5708;
  float aa = fwidth(arc) * 1.4 + 1e-4;
  // Boards have crossed it for a long age: it is polished in streaks from wall to wall.
  float streak = texture2D(uNoise, vec2(vHull.x * 0.31, arc * 0.013)).g;
  float polish = ride * clamp(0.3 + 0.7 * streak, 0.0, 1.0);
  vec3 stone = mix(vec3(0.075, 0.062, 0.068), vec3(0.185, 0.150, 0.148), grain.r * 0.5 + streak * 0.5) * tone;
  vec3 bone = vec3(0.60, 0.50, 0.35) * (0.78 + 0.22 * grain.g);
  vec3 soot = vec3(0.024, 0.019, 0.023);
  float inlay = 0.0, dark = 0.0;
  // His sun seal where the board is set down: a ring of rays round an eye.
  float sealR = length(vHull.xz), sealA = atan(vHull.z, vHull.x);
  float seal = HULL_BAND(sealR, 2.5, aa);
  dark += HULL_BAND(sealR, 2.42, aa) * 0.85;
  inlay += HULL_BAND(sealR - 2.42, 0.08, aa) + HULL_BAND(sealR - 2.0, 0.035, aa) + HULL_BAND(sealR - 0.95, 0.06, aa) + HULL_BAND(sealR, 0.36, aa);
  float ray = abs(fract(sealA * 1.90986) - 0.5) * 2.0;
  float taper = clamp((1.86 - sealR) / 0.78, 0.0, 1.0) * step(1.08, sealR);
  inlay += (1.0 - smoothstep(taper * 0.62 - 0.06, taper * 0.62 + 0.06, ray)) * step(0.02, taper);
  // The runner down the flat, either side of the seal: diamonds between two lines, one to a slab.
  float runner = HULL_BAND(az, 0.92, aa) * (1.0 - seal);
  dark += runner * 0.8;
  inlay += (HULL_BAND(az - 0.92, 0.055, aa) + HULL_BAND(az - 1.16, 0.028, aa)) * (1.0 - seal);
  float slab = abs(fract(vHull.x / 4.0) - 0.5) * 4.0;
  float diamond = slab / 1.3 + az / 0.6;
  float diamondAA = fwidth(diamond) * 1.4 + 1e-4;
  inlay += runner * (1.0 - smoothstep(1.0 - diamondAA, 1.0 + diamondAA, diamond)) * smoothstep(0.42 - diamondAA, 0.42 + diamondAA, diamond);
  // Where the flat turns up into a wall.
  dark += HULL_BAND(az - uPipe.y, 0.04, aa) * 0.55;
  // The toothed band up each wall, printed like bark cloth.
  float bandAt = arc - (uPipe.y + uPipe.z * 1.0);
  float cloth = HULL_BAND(bandAt, 0.66, aa);
  dark += cloth * 0.85;
  inlay += HULL_BAND(abs(bandAt) - 0.66, 0.05, aa) + HULL_BAND(abs(bandAt) - 0.86, 0.022, aa);
  float tooth = abs(fract(vHull.x / 2.0) - 0.5) * 4.0 - 1.0;
  float zig = bandAt - tooth * 0.34;
  float zigAA = fwidth(zig) * 1.4 + 1e-4;
  inlay += cloth * HULL_BAND(zig, 0.085, zigAA);
  inlay += cloth * HULL_BAND(length(vec2((fract(vHull.x / 2.0 + 0.25) - 0.5) * 2.0, bandAt + 0.34 * sign(fract(vHull.x / 4.0 + 0.125) - 0.5))), 0.09, zigAA);
  // The vert line: a board that has reached it is on the last of the wall.
  inlay += HULL_BAND(arc - (lipArc - 0.58), 0.11, aa) + HULL_BAND(arc - (lipArc - 0.86), 0.03, aa);
  inlay = clamp(inlay, 0.0, 1.0) * (0.82 + 0.18 * streak);
  vec3 rideColor = mix(mix(stone, soot, clamp(dark, 0.0, 1.0)), bone, inlay);
  // Slab joints every four metres: speed and place read off the floor.
  float joint = smoothstep(0.055, 0.0, abs(fract(vHull.x / 4.0 + 0.5) - 0.5) * 4.0);
  rideColor *= 1.0 - joint * 0.4 * (1.0 - inlay);
  vec3 rawColor = mix(vec3(0.16, 0.12, 0.13), vec3(0.34, 0.26, 0.25), grain.r) * (0.6 + diffuseColor.rgb);
  // The gunwales carry a row of bone teeth, their roots on the coping.
  float gunwale = (az - uPipe.y - uPipe.z) / ${DECK.toFixed(2)};
  float fang = abs(fract(vHull.x / 1.0) - 0.5) * 2.0;
  rawColor = mix(rawColor, bone * 0.8, deckFace * step(fang, 0.92 - gunwale * 1.15) * step(0.08, gunwale));
  diffuseColor.rgb = mix(rawColor, rideColor, ride);
  // Blob shadows of whatever hangs over the pipe.
  float shade = 0.0;
  for (int i = 0; i < ${MAX_HULL_SHADOWS}; i++) {
    vec4 s = uShadow[i];
    float d = length((vHull.xz - s.xy) / max(s.z, 0.01));
    shade = max(shade, s.w * smoothstep(1.0, 0.55, d));
  }
  diffuseColor.rgb *= 1.0 - shade * 0.72;
  float hullShade = shade;
`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.3, polish * 0.85);
`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
  vec3 hullWorld = (uRaft * vec4(vHull, 1.0)).xyz;
  float lava = lavaHeight(hullWorld.xz);
  float above = hullWorld.y - lava;
  // The stone glows where the lake licks it and stays dark red where it has just drained.
  float lick = smoothstep(1.5, 0.0, above) * step(-0.4, above);
  totalEmissiveRadiance += mix(vec3(0.9, 0.16, 0.02), vec3(1.0, 0.55, 0.12), lick * lick) * lick * lick * (0.85 + 0.5 * uHeat);
  // Carved band under each gunwale and a hot line along both copings.
  float band = smoothstep(0.30, 0.0, abs(vHull.y - (uPipe.z - 1.15))) * step(2.5, vSurface);
  float glyph = step(0.5, texture2D(uNoise, vec2(vHull.x * 0.11, 0.37)).g) * step(0.35, fract(vHull.x * 0.55));
  totalEmissiveRadiance += vec3(1.0, 0.38, 0.06) * band * glyph * (0.55 + 0.45 * sin(uTime * 2.0 + vHull.x * 0.4)) * (0.6 + uHeat);
  float coping = smoothstep(0.22, 0.0, uPipe.z - vHull.y) * ride;
  totalEmissiveRadiance += vec3(1.0, 0.55, 0.16) * coping * 0.55;
  // Polished stone under a burning sky: it takes the lake's colour where the eye grazes it.
  float graze = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
  totalEmissiveRadiance += vec3(1.0, 0.34, 0.07) * graze * (0.07 + 0.16 * uHeat) * (0.25 + 0.75 * polish);
  // Open ends: hazard chevrons on the last metres of the flat.
  float endDistance = uPipe.x - abs(vHull.x);
  float chevron = step(0.5, fract((endDistance + abs(vHull.z) * 0.6) * 0.45 - uTime * 0.6));
  totalEmissiveRadiance += vec3(1.0, 0.25, 0.03) * ride * chevron * smoothstep(5.0, 0.5, endDistance) * 0.38;
  // Telegraphs: a blow is coming here. Stripes close toward the middle as the charge fills.
  for (int i = 0; i < ${MAX_HULL_ZONES}; i++) {
    vec4 a = uZoneA[i]; vec4 b = uZoneB[i];
    if (b.z <= 0.0) continue;
    float insideX = step(a.x, vHull.x) * step(vHull.x, a.y);
    float wholeSection = step(abs(a.w - a.z), 0.001);
    float insideZ = max(wholeSection, step(a.z, vHull.z) * step(vHull.z, a.w));
    float edge = min(vHull.x - a.x, a.y - vHull.x);
    float stripes = step(0.5, fract(edge * 0.4 + uTime * (1.5 + 4.0 * b.w)));
    float border = smoothstep(0.9, 0.0, edge);
    float fill = mix(0.1, 0.4, b.w) + stripes * 0.2 + border * 0.5;
    vec3 threat = mix(vec3(1.0, 0.5, 0.05), vec3(1.0, 0.1, 0.03), b.w) * fill;
    // (a boon is its walls: bands run up them, this way and now; the floor between only catches their light)
    float wall = smoothstep(0.15, 1.3, vHull.y);
    float climb = step(0.5, fract(vHull.y * 0.42 - uTime * 3.2)) * wall;
    vec3 boon = vec3(0.1, 0.9, 0.86) * (0.05 + wall * 0.1 + climb * 0.5 + border * 0.25 * wall);
    totalEmissiveRadiance += mix(threat, boon, b.x) * insideX * insideZ * b.z * (ride + deckFace * 0.6);
  }
  totalEmissiveRadiance *= 1.0 - hullShade * 0.35;
`);
  };
  material.customProgramCacheKey = () => 'caldera-hull-v6';
  const hull = new THREE.Mesh(buildHullGeometry(pipe), material);
  hull.name = 'Basalt halfpipe hull';
  const prows = new THREE.Mesh(buildProwGeometry(pipe), material);
  prows.name = 'Halfpipe prow horns';
  const copingMaterial = new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: 0.3, metalness: 0.85,
    emissive: new THREE.Color('#ff6a1a'), emissiveIntensity: 0.35 });
  const copingGeometry = new THREE.CylinderGeometry(0.13, 0.13, pipe.length, 8, 1, false);
  copingGeometry.rotateZ(Math.PI / 2);
  const copings = [-1, 1].map(side => {
    const coping = new THREE.Mesh(copingGeometry, copingMaterial);
    coping.position.set(0, pipe.radius + 0.03, side * (pipe.flatHalf + pipe.radius + 0.02));
    coping.name = 'Halfpipe coping';
    return coping;
  });
  const group = new THREE.Group();
  group.name = 'Halfpipe hull';
  for (const mesh of [hull, prows, ...copings]) {
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.userData.solidSurface = 'none'; mesh.userData.visualOnly = true;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    group.add(mesh);
  }
  return {
    group, zones, shadows,
    publish(): void {
      uniforms.uLavaTime.value = field.time;
      zones.forEach((zone, i) => {
        zoneA[i].set(zone.x0, zone.x1, zone.z0, zone.z1);
        zoneB[i].set(zone.boon ? 1 : 0, 0, zone.strength, zone.charge);
      });
    },
    dispose(): void {
      hull.geometry.dispose(); prows.geometry.dispose(); copingGeometry.dispose();
      material.dispose(); copingMaterial.dispose(); releaseStageNoise();
    },
  };
}
