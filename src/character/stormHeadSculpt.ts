import * as THREE from 'three';

/**
 * A parametric redesign layer for the rigged Storm head.
 *
 * The head ships as one glTF whose 48 morph targets are the facial rig. A new
 * character design that keeps that rig is expressed here as a smooth flow of
 * the rest pose: skin, hair, brows, eyes, upper teeth, gums and tongue are
 * carried by the same field, so parts that touch keep touching, and because
 * the field is followed in small steps the surface can be pushed a long way
 * without ever folding through itself. The lower teeth and their gum ride the
 * field as one hard piece. Each morph delta is scaled by the handles its
 * vertex passed through, exactly as skinning would, so a blink still closes
 * the bigger eye and a viseme still seals the bigger mouth; whatever the jaw
 * carries takes the jaw's own scale, so the mouth opens as one piece. Every
 * authored performance plays on the new design without re-rigging.
 *
 * One `amount` runs the whole design: 0 is the supplied head, 1 is the extreme
 * design, and anything between is the same flow followed part of the way.
 *
 * This is a second study of the brief `stormFaceSculpt.ts` answers, so its
 * designs carry a `-b` beside that module's `middle` and `extreme`.
 */

/** The designs this sculpt makes, and how far along the one flow each sits. */
export const STORM_HEAD_SCULPT_AMOUNTS = { 'middle-b': 0.5, 'extreme-b': 1 } as const;

export type StormHeadSculptDesign = keyof typeof STORM_HEAD_SCULPT_AMOUNTS;

type Vec3 = readonly [number, number, number];

/** The head is fitted to Bone Man's skull a few millimetres off the origin. */
const CENTRE_X = 0.0029;

/**
 * A soft sculpt handle: a region of space that scales and shifts whatever is
 * inside it. Inside `inner` (in ellipsoid radii) it acts at full strength and
 * eases to nothing at `outer`. The region stays where it is while the surface
 * flows through it, so size it for the finished feature. Positions are
 * rest-pose head units (roughly metres on Bone Man).
 */
export interface StormSculptHandle {
  readonly name: string;
  readonly centre: Vec3;
  readonly radii: Vec3;
  readonly inner: number;
  readonly outer: number;
  readonly pivot: Vec3;
  /** Per-axis scale about `pivot` at amount 1. A handle with no scale and no offset holds its region still. */
  readonly scale: Vec3;
  /** Translation at amount 1. */
  readonly offset: Vec3;
  /** Also apply the mirror image across the face's centre line. */
  readonly mirror?: boolean;
  /** Fade the handle along an axis: no influence at `zero`, complete at `one`. */
  readonly gates?: ReadonlyArray<{ readonly axis: 0 | 1 | 2; readonly zero: number; readonly one: number }>;
}

export interface StormEyeStyle {
  /** Linear vertex colours. */
  readonly pupil: Vec3;
  readonly sclera: Vec3;
  /** Black disc radius relative to the authored iris disc. */
  readonly pupilScale: number;
  /** Catch-light size relative to the authored dot; 0 removes it. */
  readonly highlightScale: number;
  /** Catch-light position from the pupil centre, in pupil radii (+x is the character's left, +y up). */
  readonly highlightOffset: readonly [number, number];
  /** Surface roughness of the eye. The supplied eye is glossy, and a highlight across a black pupil turns it grey. */
  readonly roughness: number;
}

export interface StormHeadSculptRecipe {
  readonly amount: number;
  /**
   * Handles as authored for amount 1. Handles in one layer share influence;
   * each layer then works on the result of the layers before it.
   */
  readonly layers: ReadonlyArray<ReadonlyArray<StormSculptHandle>>;
  readonly eyes: StormEyeStyle | null;
  /**
   * Hard parts. Each set takes the flow at its anchor as one scale and shift,
   * so it grows with the face around it without bending.
   */
  readonly rigid: ReadonlyArray<{ readonly parts: readonly string[]; readonly anchor: Vec3 }>;
  /**
   * The jaw is one bone. `morph` on the rigid part `bone` is its swing, and the
   * rig gives every vertex a share of that swing: all of it for the lower gums,
   * tongue and chin, fading out up the cheeks. A vertex takes the same share of
   * the bone's morph scale in place of its own, so nothing the jaw carries can
   * slide against the rest of it when the mouth opens.
   */
  readonly jaw: { readonly bone: string; readonly morph: string } | null;
  /** Facial channels held partly on in the rest pose, by channel name. */
  readonly restPose: Readonly<Record<string, number>>;
}

/** Geometry of one head part. `sculptStormHead` rewrites these arrays in place. */
export interface StormSculptMesh {
  readonly name: string;
  readonly position: Float32Array;
  readonly normal: Float32Array | null;
  readonly color: Float32Array | null;
  readonly colorItemSize: number;
  readonly morphNames: readonly string[];
  /** Relative (delta) morph positions, one array per morph. */
  readonly morphPosition: ReadonlyArray<Float32Array>;
  readonly morphNormal: ReadonlyArray<Float32Array | null>;
}

export interface StormSculptReport {
  /** Smallest and largest local volume change. A value at or below zero would mean the surface folded. */
  readonly minDeterminant: number;
  readonly maxDeterminant: number;
  readonly vertices: number;
}

// ---------------------------------------------------------------------------
// The extreme design. Every number is authored at amount 1.
// ---------------------------------------------------------------------------

/** Holds the ears where they are while the jaw beside them grows. */
const EAR_HOLD: StormSculptHandle = {
  name: 'ear',
  centre: [0.176, 0.12, -0.05],
  radii: [0.03, 0.055, 0.035],
  inner: 1,
  outer: 1.8,
  pivot: [0.176, 0.12, -0.05],
  scale: [1, 1, 1],
  offset: [0, 0, 0],
  mirror: true,
};

/** Keeps the nose its own size and shape between the growing eyes and mouth. */
const NOSE_HOLD: StormSculptHandle = {
  name: 'nose',
  centre: [CENTRE_X, 0.12, 0.092],
  radii: [0.024, 0.02, 0.022],
  inner: 1,
  outer: 1.8,
  pivot: [CENTRE_X, 0.12, 0.092],
  scale: [1, 1, 1],
  offset: [0, 0, 0],
};

const EXTREME_LAYERS: ReadonlyArray<ReadonlyArray<StormSculptHandle>> = [
  // Features: each eye grows in place; the mouth grows down and out from under the nose.
  [
    {
      name: 'eye',
      centre: [0.074, 0.168, 0.045],
      radii: [0.062, 0.04, 0.06],
      inner: 1,
      outer: 2.2,
      pivot: [0.05, 0.16, 0.055],
      scale: [1.32, 1.5, 1.3],
      offset: [0, 0.003, 0],
      mirror: true,
      // Each eye owns its own side; the two hand over across the bridge of the nose.
      gates: [{ axis: 0, zero: CENTRE_X - 0.022, one: CENTRE_X + 0.022 }],
    },
    {
      name: 'mouth',
      centre: [CENTRE_X, 0.066, 0.072],
      radii: [0.074, 0.04, 0.055],
      inner: 1,
      outer: 2,
      // The top of the upper lip: the lip stays tucked under the nose.
      pivot: [CENTRE_X, 0.0896, 0.085],
      scale: [1.55, 1.6, 1.25],
      offset: [0, 0, 0],
      gates: [{ axis: 1, zero: 0.118, one: 0.092 }],
    },
    NOSE_HOLD,
  ],
  // The lower half of the face broadens, easing in from the cheekbones down.
  [
    {
      name: 'lower face',
      centre: [CENTRE_X, 0, 0.045],
      radii: [0.2, 0.125, 0.085],
      inner: 1,
      outer: 1.7,
      pivot: [CENTRE_X, 0.105, 0.05],
      scale: [1.12, 1, 1.12],
      offset: [0, 0, 0.004],
      gates: [{ axis: 1, zero: 0.15, one: 0.095 }],
    },
    EAR_HOLD,
    NOSE_HOLD,
  ],
  // The jaw lengthens below the lower lip, so the extra length is all chin.
  [
    {
      name: 'jaw',
      centre: [CENTRE_X, 0, 0.045],
      radii: [0.2, 0.11, 0.09],
      inner: 1,
      outer: 1.6,
      pivot: [CENTRE_X, 0.064, 0.05],
      scale: [1, 1.35, 1],
      offset: [0, 0, 0],
      gates: [{ axis: 1, zero: 0.068, one: 0.048 }],
    },
    EAR_HOLD,
  ],
  // Jaw character: a hard corner under each ear and a broad, square chin.
  [
    {
      name: 'jaw corner',
      centre: [0.095, 0.042, 0.005],
      radii: [0.06, 0.05, 0.07],
      inner: 0.3,
      outer: 1.9,
      pivot: [0.095, 0.042, 0.005],
      scale: [1, 1, 1],
      offset: [0.015, -0.026, -0.004],
      mirror: true,
      gates: [
        { axis: 0, zero: CENTRE_X + 0.015, one: CENTRE_X + 0.065 },
        // The corner is the back of the jaw: it eases out before the teeth, so it never drags the mouth with it.
        { axis: 2, zero: 0.055, one: 0.015 },
      ],
    },
    {
      name: 'chin',
      centre: [CENTRE_X, 0.025, 0.065],
      radii: [0.09, 0.045, 0.06],
      inner: 0.6,
      outer: 2,
      pivot: [CENTRE_X, 0.05, 0.06],
      scale: [1.25, 1.2, 1.2],
      offset: [0, 0, 0.016],
      gates: [{ axis: 1, zero: 0.066, one: 0.046 }],
    },
  ],
];

const REDESIGN_EYES: StormEyeStyle = {
  pupil: [0.004, 0.004, 0.005],
  sclera: [0.86, 0.85, 0.82],
  pupilScale: 0.9,
  highlightScale: 0,
  highlightOffset: [0, 0],
  // Fully matte: the pupil stays black from every angle and under every light.
  roughness: 1,
};

/**
 * The supplied eyeballs sit toward the nose inside their openings. A blue iris
 * hides that; a plain black pupil reads as cross-eyed, so each eye rests turned
 * part of the way out.
 */
const REDESIGN_REST_POSE: Readonly<Record<string, number>> = {
  eyeLookOutLeft: 0.5,
  eyeLookOutRight: 0.5,
};

/**
 * The jaw bone: the lower teeth and the gum they stand in scale as one hard
 * piece about the point where the front teeth meet, so no tooth bends as the
 * chin below it is reshaped. The upper teeth and gum stay soft: their crowns
 * sit in the even middle of the mouth handle, where the flow is the same plain
 * scale, and their roots stay tucked behind the lip under the nose, which does
 * not grow.
 */
const REDESIGN_RIGID: StormHeadSculptRecipe['rigid'] = [
  { parts: ['Storm-teeth_bottom', 'Storm-gums_bottom'], anchor: [CENTRE_X, 0.072, 0.078] },
];

const REDESIGN_JAW: StormHeadSculptRecipe['jaw'] = { bone: 'Storm-teeth_bottom', morph: 'jawOpen' };

export function stormHeadSculptRecipe(amount: number): StormHeadSculptRecipe | null {
  if (!(amount > 0)) return null;
  return {
    amount,
    layers: EXTREME_LAYERS,
    // The plain black pupil is the design, not a quantity: every redesign has it.
    eyes: REDESIGN_EYES,
    rigid: REDESIGN_RIGID,
    jaw: REDESIGN_JAW,
    restPose: REDESIGN_REST_POSE,
  };
}

// ---------------------------------------------------------------------------
// Space warp
// ---------------------------------------------------------------------------

/** Steps each layer's flow takes to reach amount 1. More steps only cost load time. */
const FLOW_STEPS = 10;

type Gate = { axis: 0 | 1 | 2; zero: number; one: number };

interface ResolvedHandle {
  cx: number; cy: number; cz: number;
  ix: number; iy: number; iz: number;
  inner: number; span: number;
  px: number; py: number; pz: number;
  /** Scale − 1 and translation for one step of the flow. */
  sx: number; sy: number; sz: number;
  ox: number; oy: number; oz: number;
  /** Takes no part in the flow itself; it stills the other handles of its layer instead. */
  hold: boolean;
  gates: Gate[];
}

function resolveLayers(layers: StormHeadSculptRecipe['layers'], step: number): ResolvedHandle[][] {
  return layers.map(layer => layer.flatMap(handle => {
    const one = (sign: 1 | -1): ResolvedHandle => {
      const flip = (x: number) => (sign === 1 ? x : 2 * CENTRE_X - x);
      return {
        cx: flip(handle.centre[0]), cy: handle.centre[1], cz: handle.centre[2],
        ix: 1 / handle.radii[0], iy: 1 / handle.radii[1], iz: 1 / handle.radii[2],
        inner: handle.inner, span: Math.max(1e-6, handle.outer - handle.inner),
        px: flip(handle.pivot[0]), py: handle.pivot[1], pz: handle.pivot[2],
        sx: Math.pow(handle.scale[0], step) - 1,
        sy: Math.pow(handle.scale[1], step) - 1,
        sz: Math.pow(handle.scale[2], step) - 1,
        ox: handle.offset[0] * sign * step, oy: handle.offset[1] * step, oz: handle.offset[2] * step,
        hold: handle.scale.every(value => value === 1) && handle.offset.every(value => value === 0),
        gates: (handle.gates ?? []).map(gate => gate.axis === 0
          ? { axis: gate.axis, zero: flip(gate.zero), one: flip(gate.one) }
          : { ...gate }),
      };
    };
    return handle.mirror ? [one(1), one(-1)] : [one(1)];
  }));
}

function smooth(u: number): number {
  return u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
}

function influence(handle: ResolvedHandle, x: number, y: number, z: number): number {
  const dx = (x - handle.cx) * handle.ix;
  const dy = (y - handle.cy) * handle.iy;
  const dz = (z - handle.cz) * handle.iz;
  let weight = 1 - smooth((Math.sqrt(dx * dx + dy * dy + dz * dz) - handle.inner) / handle.span);
  if (weight <= 0) return 0;
  for (const gate of handle.gates) {
    const value = gate.axis === 0 ? x : gate.axis === 1 ? y : z;
    weight *= smooth((value - gate.zero) / (gate.one - gate.zero));
    if (weight <= 0) return 0;
  }
  return weight;
}

class Warp {
  private readonly layers: ResolvedHandle[][] = [];
  private readonly steps: number;
  private readonly weights: Float64Array;
  readonly point = new Float64Array(3);
  /** Row-major Jacobian of the warp at the last `differentiate` point. */
  readonly jacobian = new Float64Array(9);
  /** Cofactor matrix: carries normals (it is det·J⁻ᵀ). */
  readonly cofactor = new Float64Array(9);
  determinant = 1;
  /**
   * Handle scale gathered along the path of the last `move` point, per axis.
   * This is what a vertex bound to the handles would apply to a pose offset, so
   * morph deltas use it: unlike the Jacobian it ignores how fast influence
   * changes nearby, and a large jaw swing stays as smooth as it was authored.
   */
  readonly gain = new Float64Array(3);
  private readonly plus = new Float64Array(3);
  private readonly minus = new Float64Array(3);

  constructor(recipe: StormHeadSculptRecipe) {
    this.steps = Math.max(1, Math.ceil(FLOW_STEPS * recipe.amount));
    const layers = resolveLayers(recipe.layers, recipe.amount / this.steps);
    this.weights = new Float64Array(Math.max(1, ...layers.map(layer => layer.length)));
    const carry = (x: number, y: number, z: number): Float64Array => {
      this.move(x, y, z, this.point);
      return this.point;
    };
    // Handles are placed on the rest head. A later layer works on what the
    // earlier layers made, so carry its handles through those layers first.
    for (const layer of layers) {
      for (const handle of layer) {
        const { cx, cy, cz } = handle;
        for (const gate of handle.gates) {
          const at = (value: number) => carry(
            gate.axis === 0 ? value : cx, gate.axis === 1 ? value : cy, gate.axis === 2 ? value : cz,
          )[gate.axis];
          gate.zero = at(gate.zero);
          gate.one = at(gate.one);
        }
        const pivot = carry(handle.px, handle.py, handle.pz);
        handle.px = pivot[0]; handle.py = pivot[1]; handle.pz = pivot[2];
        const centre = carry(cx, cy, cz);
        handle.cx = centre[0]; handle.cy = centre[1]; handle.cz = centre[2];
      }
      this.layers.push(layer);
    }
  }

  /**
   * Follow the flow from a rest position. Each layer runs to completion in
   * small steps, reading influence where the point is now; a step is close to
   * the identity, so no number of them can fold the surface.
   */
  move(x0: number, y0: number, z0: number, out: Float64Array): void {
    let x = x0, y = y0, z = z0;
    let gx = 1, gy = 1, gz = 1;
    const weights = this.weights;
    for (const layer of this.layers) {
      for (let step = 0; step < this.steps; step++) {
        let total = 0, held = 0;
        for (let i = 0; i < layer.length; i++) {
          const handle = layer[i], weight = influence(handle, x, y, z);
          if (handle.hold) {
            weights[i] = 0;
            if (weight > held) held = weight;
          } else {
            weights[i] = weight;
            total += weight;
          }
        }
        // Nothing moves here, so the remaining steps would leave it here too.
        if (total <= 0 || held >= 1) break;
        // Overlapping handles share the point instead of stacking on it.
        const share = (total > 1 ? 1 / total : 1) * (1 - held);
        let dx = 0, dy = 0, dz = 0, lx = 0, ly = 0, lz = 0;
        for (let i = 0; i < layer.length; i++) {
          const weight = weights[i];
          if (weight === 0) continue;
          const handle = layer[i], k = weight * share;
          dx += k * (handle.sx * (x - handle.px) + handle.ox);
          dy += k * (handle.sy * (y - handle.py) + handle.oy);
          dz += k * (handle.sz * (z - handle.pz) + handle.oz);
          lx += k * handle.sx; ly += k * handle.sy; lz += k * handle.sz;
        }
        x += dx; y += dy; z += dz;
        gx *= 1 + lx; gy *= 1 + ly; gz *= 1 + lz;
      }
    }
    out[0] = x; out[1] = y; out[2] = z;
    this.gain[0] = gx; this.gain[1] = gy; this.gain[2] = gz;
  }

  differentiate(x: number, y: number, z: number): void {
    const h = 1e-4, J = this.jacobian, C = this.cofactor;
    for (let axis = 0; axis < 3; axis++) {
      this.move(x + (axis === 0 ? h : 0), y + (axis === 1 ? h : 0), z + (axis === 2 ? h : 0), this.plus);
      this.move(x - (axis === 0 ? h : 0), y - (axis === 1 ? h : 0), z - (axis === 2 ? h : 0), this.minus);
      for (let row = 0; row < 3; row++) J[row * 3 + axis] = (this.plus[row] - this.minus[row]) / (2 * h);
    }
    // Last, so `point` and `gain` describe this exact position.
    this.move(x, y, z, this.point);
    C[0] = J[4] * J[8] - J[5] * J[7]; C[1] = J[5] * J[6] - J[3] * J[8]; C[2] = J[3] * J[7] - J[4] * J[6];
    C[3] = J[2] * J[7] - J[1] * J[8]; C[4] = J[0] * J[8] - J[2] * J[6]; C[5] = J[1] * J[6] - J[0] * J[7];
    C[6] = J[1] * J[5] - J[2] * J[4]; C[7] = J[2] * J[3] - J[0] * J[5]; C[8] = J[0] * J[4] - J[1] * J[3];
    this.determinant = J[0] * C[0] + J[1] * C[1] + J[2] * C[2];
  }
}

interface JawCarry {
  /** Each vertex's share of the jaw's swing. */
  readonly share: Float32Array;
  /** The jaw bone's morph scale. */
  readonly gain: Float64Array;
}

function warpMesh(mesh: StormSculptMesh, warp: Warp, range: { min: number; max: number }, jaw: JawCarry | null): void {
  const { position, normal, morphPosition, morphNormal } = mesh;
  const C = warp.cofactor;
  const count = position.length / 3;
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    warp.differentiate(position[o], position[o + 1], position[o + 2]);
    range.min = Math.min(range.min, warp.determinant);
    range.max = Math.max(range.max, warp.determinant);
    position[o] = warp.point[0]; position[o + 1] = warp.point[1]; position[o + 2] = warp.point[2];
    let gx = warp.gain[0], gy = warp.gain[1], gz = warp.gain[2];
    const share = jaw ? jaw.share[i] : 0;
    if (jaw && share > 0) {
      gx += share * (jaw.gain[0] - gx); gy += share * (jaw.gain[1] - gy); gz += share * (jaw.gain[2] - gz);
    }

    let nx = 0, ny = 0, nz = 0, bx = 0, by = 0, bz = 0;
    if (normal) {
      nx = normal[o]; ny = normal[o + 1]; nz = normal[o + 2];
      bx = C[0] * nx + C[1] * ny + C[2] * nz;
      by = C[3] * nx + C[4] * ny + C[5] * nz;
      bz = C[6] * nx + C[7] * ny + C[8] * nz;
      const length = Math.hypot(bx, by, bz) || 1;
      bx /= length; by /= length; bz /= length;
      normal[o] = bx; normal[o + 1] = by; normal[o + 2] = bz;
    }
    for (let m = 0; m < morphPosition.length; m++) {
      const delta = morphPosition[m];
      const dx = delta[o], dy = delta[o + 1], dz = delta[o + 2];
      if (dx !== 0 || dy !== 0 || dz !== 0) {
        delta[o] = gx * dx; delta[o + 1] = gy * dy; delta[o + 2] = gz * dz;
      }
      const turn = morphNormal[m];
      if (!turn || !normal) continue;
      const tx = turn[o], ty = turn[o + 1], tz = turn[o + 2];
      if (tx === 0 && ty === 0 && tz === 0) continue;
      // A morph normal is (target normal − rest normal); carry the target normal itself.
      const ax = nx + tx, ay = ny + ty, az = nz + tz;
      let cx = C[0] * ax + C[1] * ay + C[2] * az;
      let cy = C[3] * ax + C[4] * ay + C[5] * az;
      let cz = C[6] * ax + C[7] * ay + C[8] * az;
      const length = Math.hypot(cx, cy, cz) || 1;
      cx /= length; cy /= length; cz /= length;
      turn[o] = cx - bx; turn[o + 1] = cy - by; turn[o + 2] = cz - bz;
    }
  }
}

/** Carry a hard part as one piece: the flow's shift and per-axis scale at `anchor`, applied to every vertex. */
function warpRigid(mesh: StormSculptMesh, warp: Warp, anchor: Vec3, range: { min: number; max: number }): void {
  const { position, normal, morphPosition, morphNormal } = mesh;
  warp.move(anchor[0], anchor[1], anchor[2], warp.point);
  const bx = warp.point[0], by = warp.point[1], bz = warp.point[2];
  const gx = warp.gain[0], gy = warp.gain[1], gz = warp.gain[2];
  const determinant = gx * gy * gz;
  range.min = Math.min(range.min, determinant);
  range.max = Math.max(range.max, determinant);
  for (let o = 0; o < position.length; o += 3) {
    position[o] = bx + gx * (position[o] - anchor[0]);
    position[o + 1] = by + gy * (position[o + 1] - anchor[1]);
    position[o + 2] = bz + gz * (position[o + 2] - anchor[2]);
    let nx = 0, ny = 0, nz = 0, rx = 0, ry = 0, rz = 0;
    if (normal) {
      nx = normal[o]; ny = normal[o + 1]; nz = normal[o + 2];
      // Normals take the inverse scale.
      rx = nx / gx; ry = ny / gy; rz = nz / gz;
      const length = Math.hypot(rx, ry, rz) || 1;
      rx /= length; ry /= length; rz /= length;
      normal[o] = rx; normal[o + 1] = ry; normal[o + 2] = rz;
    }
    for (let m = 0; m < morphPosition.length; m++) {
      const delta = morphPosition[m];
      delta[o] *= gx; delta[o + 1] *= gy; delta[o + 2] *= gz;
      const turn = morphNormal[m];
      if (!turn || !normal) continue;
      const tx = turn[o], ty = turn[o + 1], tz = turn[o + 2];
      if (tx === 0 && ty === 0 && tz === 0) continue;
      let cx = (nx + tx) / gx, cy = (ny + ty) / gy, cz = (nz + tz) / gz;
      const length = Math.hypot(cx, cy, cz) || 1;
      cx /= length; cy /= length; cz /= length;
      turn[o] = cx - rx; turn[o + 1] = cy - ry; turn[o + 2] = cz - rz;
    }
  }
}

/**
 * Each vertex's share of the jaw's swing, read from the rig itself: 1 where the
 * `morph` moves the vertex exactly as it moves the jaw bone, 0 where the vertex
 * stays with the skull. Null for a part the jaw does not move.
 */
function jawShare(mesh: StormSculptMesh, morph: string, swing: { M: Float64Array; t: Float64Array }): Float32Array | null {
  const index = mesh.morphNames.indexOf(morph);
  if (index < 0) return null;
  const { position } = mesh, delta = mesh.morphPosition[index], { M, t } = swing;
  const share = new Float32Array(position.length / 3);
  for (let i = 0; i < share.length; i++) {
    const o = i * 3, x = position[o], y = position[o + 1], z = position[o + 2];
    const rx = M[0] * x + M[1] * y + M[2] * z + t[0];
    const ry = M[3] * x + M[4] * y + M[5] * z + t[1];
    const rz = M[6] * x + M[7] * y + M[8] * z + t[2];
    const reach = rx * rx + ry * ry + rz * rz;
    // Within a millimetre of the hinge the swing is too small to read a share from.
    if (reach < 1e-6) continue;
    share[i] = Math.min(1, Math.max(0, (delta[o] * rx + delta[o + 1] * ry + delta[o + 2] * rz) / reach));
  }
  return share;
}

// ---------------------------------------------------------------------------
// Eyes: plain black pupil, clean white, optional catch-light
// ---------------------------------------------------------------------------

/** Authored rest layout of one eye (head units). The iris disc ends between these two rings. */
const IRIS_EDGE = 0.0177;
const FIRST_WHITE_RING = 0.0183;
/** Rings inside this radius slide to make room for the pupil; the rest of the eye is untouched. */
const SLIDE_LIMIT = 0.034;
const RING_GAP = 0.0004;

/** Least-squares affine fit of a rigid-rotation morph: delta = M·p + t. */
function fitAffine(position: Float32Array, delta: Float32Array): { M: Float64Array; t: Float64Array } {
  const A = new Float64Array(16), B = new Float64Array(12), row = [0, 0, 0, 1];
  for (let i = 0; i < position.length; i += 3) {
    row[0] = position[i]; row[1] = position[i + 1]; row[2] = position[i + 2];
    for (let a = 0; a < 4; a++) {
      for (let b = 0; b < 4; b++) A[a * 4 + b] += row[a] * row[b];
      for (let c = 0; c < 3; c++) B[a * 3 + c] += row[a] * delta[i + c];
    }
  }
  // Gauss–Jordan on the 4×4 normal equations with three right-hand sides.
  for (let col = 0; col < 4; col++) {
    let best = col;
    for (let r = col + 1; r < 4; r++) if (Math.abs(A[r * 4 + col]) > Math.abs(A[best * 4 + col])) best = r;
    if (Math.abs(A[best * 4 + col]) < 1e-18) throw new Error('Storm rigid morph is degenerate.');
    if (best !== col) {
      for (let k = 0; k < 4; k++) [A[col * 4 + k], A[best * 4 + k]] = [A[best * 4 + k], A[col * 4 + k]];
      for (let k = 0; k < 3; k++) [B[col * 3 + k], B[best * 3 + k]] = [B[best * 3 + k], B[col * 3 + k]];
    }
    const pivot = A[col * 4 + col];
    for (let k = 0; k < 4; k++) A[col * 4 + k] /= pivot;
    for (let k = 0; k < 3; k++) B[col * 3 + k] /= pivot;
    for (let r = 0; r < 4; r++) {
      if (r === col) continue;
      const f = A[r * 4 + col];
      if (f === 0) continue;
      for (let k = 0; k < 4; k++) A[r * 4 + k] -= f * A[col * 4 + k];
      for (let k = 0; k < 3; k++) B[r * 3 + k] -= f * B[col * 3 + k];
    }
  }
  // B rows are the coefficients of x, y, z and 1 for each output component.
  const M = new Float64Array(9), t = new Float64Array(3);
  for (let c = 0; c < 3; c++) {
    M[c * 3] = B[c]; M[c * 3 + 1] = B[3 + c]; M[c * 3 + 2] = B[6 + c];
    t[c] = B[9 + c];
  }
  return { M, t };
}

/** Normal transform of the map p → (I + M)·p: the cofactor of (I + M). */
function normalCarrier(M: Float64Array): Float64Array {
  const a = [1 + M[0], M[1], M[2], M[3], 1 + M[4], M[5], M[6], M[7], 1 + M[8]];
  return Float64Array.of(
    a[4] * a[8] - a[5] * a[7], a[5] * a[6] - a[3] * a[8], a[3] * a[7] - a[4] * a[6],
    a[2] * a[7] - a[1] * a[8], a[0] * a[8] - a[2] * a[6], a[1] * a[6] - a[0] * a[7],
    a[1] * a[5] - a[2] * a[4], a[2] * a[3] - a[0] * a[5], a[0] * a[4] - a[1] * a[3],
  );
}

function restyleEye(eye: StormSculptMesh, dots: StormSculptMesh | undefined, style: StormEyeStyle): void {
  const { position, normal, color, colorItemSize } = eye;
  if (!color) throw new Error('Storm eye has no vertex colours.');
  const count = position.length / 3;

  // Frame: the authored pupil is the near-black disc at the front of the eye.
  let px = 0, py = 0, pz = 0, pupilVertices = 0, mx = 0, my = 0, mz = 0;
  for (let i = 0; i < count; i++) {
    const o = i * 3, c = i * colorItemSize;
    mx += position[o]; my += position[o + 1]; mz += position[o + 2];
    if (color[c] < 0.02 && color[c + 1] < 0.02 && color[c + 2] < 0.02) {
      px += position[o]; py += position[o + 1]; pz += position[o + 2];
      pupilVertices++;
    }
  }
  if (pupilVertices < 16) throw new Error('Storm eye layout changed: no authored pupil.');
  px /= pupilVertices; py /= pupilVertices; pz /= pupilVertices;
  let ax = px - mx / count, ay = py - my / count, az = pz - mz / count;
  const axisLength = Math.hypot(ax, ay, az);
  ax /= axisLength; ay /= axisLength; az /= axisLength;
  // u points to the character's left (+X), v up; both lie in the pupil plane.
  let ux = 1 - ax * ax, uy = -ax * ay, uz = -ax * az;
  const uLength = Math.hypot(ux, uy, uz);
  ux /= uLength; uy /= uLength; uz /= uLength;
  const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux;

  const radius = new Float64Array(count), along = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    const rx = position[o] - px, ry = position[o + 1] - py, rz = position[o + 2] - pz;
    along[i] = rx * ax + ry * ay + rz * az;
    radius[i] = Math.hypot(rx * ux + ry * uy + rz * uz, rx * vx + ry * vy + rz * vz);
  }

  // Dome profile of the front of the eye: depth and shading tilt against radius.
  const front: number[] = [];
  for (let i = 0; i < count; i++) if (along[i] > -0.03) front.push(i);
  front.sort((a, b) => radius[a] - radius[b]);
  const rings: Array<{ r: number; depth: number; tilt: number; lift: number; n: number }> = [];
  for (const i of front) {
    const o = i * 3;
    let tilt = 0, lift = 1;
    if (normal && radius[i] > 1e-5) {
      const rx = position[o] - px, ry = position[o + 1] - py, rz = position[o + 2] - pz;
      const ru = rx * ux + ry * uy + rz * uz, rv = rx * vx + ry * vy + rz * vz;
      const ox = (ru * ux + rv * vx) / radius[i], oy = (ru * uy + rv * vy) / radius[i], oz = (ru * uz + rv * vz) / radius[i];
      tilt = normal[o] * ox + normal[o + 1] * oy + normal[o + 2] * oz;
      lift = normal[o] * ax + normal[o + 1] * ay + normal[o + 2] * az;
    }
    const last = rings[rings.length - 1];
    if (last && radius[i] - last.r / last.n < 0.0005) {
      last.r += radius[i]; last.depth += along[i]; last.tilt += tilt; last.lift += lift; last.n++;
    } else rings.push({ r: radius[i], depth: along[i], tilt, lift, n: 1 });
  }
  for (const ring of rings) { ring.r /= ring.n; ring.depth /= ring.n; ring.tilt /= ring.n; ring.lift /= ring.n; }
  const profile = (r: number, key: 'depth' | 'tilt' | 'lift'): number => {
    if (r <= rings[0].r) return rings[0][key];
    for (let k = 1; k < rings.length; k++) {
      if (r <= rings[k].r) {
        const a = rings[k - 1], b = rings[k];
        return a[key] + (b[key] - a[key]) * ((r - a.r) / (b.r - a.r));
      }
    }
    return rings[rings.length - 1][key];
  };

  const pupilRadius = Math.min(IRIS_EDGE * style.pupilScale, SLIDE_LIMIT - 4 * RING_GAP);
  const grow = pupilRadius / IRIS_EDGE;
  const slide = (r: number): number => {
    if (r <= IRIS_EDGE) return r * grow;
    if (r >= SLIDE_LIMIT) return r;
    const start = pupilRadius + RING_GAP;
    if (r <= FIRST_WHITE_RING) return start;
    return start + (SLIDE_LIMIT - start) * ((r - FIRST_WHITE_RING) / (SLIDE_LIMIT - FIRST_WHITE_RING));
  };

  const fits = eye.morphPosition.map(delta => fitAffine(position, delta));
  const carriers = fits.map(fit => normalCarrier(fit.M));

  for (let i = 0; i < count; i++) {
    const o = i * 3, c = i * colorItemSize;
    const isFront = along[i] > -0.03;
    const dark = isFront && radius[i] <= IRIS_EDGE;
    const tone = dark ? style.pupil : style.sclera;
    color[c] = tone[0]; color[c + 1] = tone[1]; color[c + 2] = tone[2];
    if (!isFront || radius[i] >= SLIDE_LIMIT || radius[i] < 1e-5) continue;
    const r0 = radius[i], r1 = slide(r0);
    if (Math.abs(r1 - r0) < 1e-7) continue;
    const rx = position[o] - px, ry = position[o + 1] - py, rz = position[o + 2] - pz;
    const ru = rx * ux + ry * uy + rz * uz, rv = rx * vx + ry * vy + rz * vz;
    // Unit outward direction in the pupil plane.
    const ox = (ru * ux + rv * vx) / r0, oy = (ru * uy + rv * vy) / r0, oz = (ru * uz + rv * vz) / r0;
    const depth = along[i] + profile(r1, 'depth') - profile(r0, 'depth');
    const x = px + ox * r1 + ax * depth, y = py + oy * r1 + ay * depth, z = pz + oz * r1 + az * depth;
    position[o] = x; position[o + 1] = y; position[o + 2] = z;
    let nx = 0, ny = 0, nz = 0;
    if (normal) {
      const tilt = profile(r1, 'tilt'), lift = profile(r1, 'lift');
      nx = ox * tilt + ax * lift; ny = oy * tilt + ay * lift; nz = oz * tilt + az * lift;
      const length = Math.hypot(nx, ny, nz) || 1;
      nx /= length; ny /= length; nz /= length;
      normal[o] = nx; normal[o + 1] = ny; normal[o + 2] = nz;
    }
    // Gaze morphs turn the whole eye, so the moved vertex takes the rotation at its new place.
    for (let m = 0; m < fits.length; m++) {
      const { M, t } = fits[m], delta = eye.morphPosition[m];
      delta[o] = M[0] * x + M[1] * y + M[2] * z + t[0];
      delta[o + 1] = M[3] * x + M[4] * y + M[5] * z + t[1];
      delta[o + 2] = M[6] * x + M[7] * y + M[8] * z + t[2];
      const turn = eye.morphNormal[m];
      if (!turn || !normal) continue;
      const C = carriers[m];
      let cx = C[0] * nx + C[1] * ny + C[2] * nz;
      let cy = C[3] * nx + C[4] * ny + C[5] * nz;
      let cz = C[6] * nx + C[7] * ny + C[8] * nz;
      const length = Math.hypot(cx, cy, cz) || 1;
      cx /= length; cy /= length; cz /= length;
      turn[o] = cx - nx; turn[o + 1] = cy - ny; turn[o + 2] = cz - nz;
    }
  }

  if (!dots) return;
  // Catch-light: a small disc floating just in front of the pupil.
  const dotCount = dots.position.length / 3;
  let dx = 0, dy = 0, dz = 0;
  for (let i = 0; i < dotCount; i++) { dx += dots.position[i * 3]; dy += dots.position[i * 3 + 1]; dz += dots.position[i * 3 + 2]; }
  dx /= dotCount; dy /= dotCount; dz /= dotCount;
  const dotFits = dots.morphPosition.map(delta => fitAffine(dots.position, delta));
  const shiftU = style.highlightOffset[0] * pupilRadius, shiftV = style.highlightOffset[1] * pupilRadius;
  for (let i = 0; i < dotCount; i++) {
    const o = i * 3;
    const x = dx + shiftU * ux + shiftV * vx + (dots.position[o] - dx) * style.highlightScale;
    const y = dy + shiftU * uy + shiftV * vy + (dots.position[o + 1] - dy) * style.highlightScale;
    const z = dz + shiftU * uz + shiftV * vz + (dots.position[o + 2] - dz) * style.highlightScale;
    dots.position[o] = x; dots.position[o + 1] = y; dots.position[o + 2] = z;
    for (let m = 0; m < dotFits.length; m++) {
      const { M, t } = dotFits[m], delta = dots.morphPosition[m];
      delta[o] = M[0] * x + M[1] * y + M[2] * z + t[0];
      delta[o + 1] = M[3] * x + M[4] * y + M[5] * z + t[1];
      delta[o + 2] = M[6] * x + M[7] * y + M[8] * z + t[2];
    }
  }
}

// ---------------------------------------------------------------------------

/** Move the rest pose part of the way into the given channels. Morphs are offsets, so they still add on top. */
function holdRestPose(mesh: StormSculptMesh, pose: Readonly<Record<string, number>>): void {
  const { position, normal } = mesh;
  for (let m = 0; m < mesh.morphNames.length; m++) {
    const weight = pose[mesh.morphNames[m]];
    if (!weight) continue;
    const delta = mesh.morphPosition[m], turn = mesh.morphNormal[m];
    for (let i = 0; i < position.length; i++) position[i] += weight * delta[i];
    if (!turn || !normal) continue;
    for (let o = 0; o < normal.length; o += 3) {
      const nx = normal[o] + weight * turn[o], ny = normal[o + 1] + weight * turn[o + 1], nz = normal[o + 2] + weight * turn[o + 2];
      const length = Math.hypot(nx, ny, nz) || 1;
      normal[o] = nx / length; normal[o + 1] = ny / length; normal[o + 2] = nz / length;
    }
  }
}

/**
 * Rewrite every part of the head for one design. The arrays must be private
 * copies. The ear sockets are not parts: they mark where the skull pivots on
 * the neck, and a redesign of the face leaves the skull where it is.
 */
export function sculptStormHead(meshes: ReadonlyArray<StormSculptMesh>, recipe: StormHeadSculptRecipe): StormSculptReport {
  // The glTF loader drops the dots and dashes from part names ("Storm-eye_anim.L"); match either spelling.
  const plain = (name: string) => name.replace(/[^A-Za-z0-9]/g, '');
  const part = (name: string) => meshes.find(mesh => plain(mesh.name) === plain(name));
  if (recipe.eyes) {
    for (const side of ['L', 'R']) {
      const eye = part('Storm-eye_anim.' + side);
      if (!eye) throw new Error('Storm head is missing eye ' + side + '.');
      restyleEye(eye, part('Storm-eye_dots.' + side), recipe.eyes);
    }
  }
  const rigid = new Map<StormSculptMesh, Vec3>();
  for (const set of recipe.rigid) {
    for (const name of set.parts) {
      const mesh = part(name);
      if (!mesh) throw new Error('Storm head is missing ' + name + '.');
      rigid.set(mesh, set.anchor);
    }
  }
  const warp = new Warp(recipe);
  // Read the jaw's swing and its scale before any part is rewritten.
  let swing: { M: Float64Array; t: Float64Array } | null = null;
  const jawGain = new Float64Array(3);
  if (recipe.jaw) {
    const bone = part(recipe.jaw.bone), anchor = bone && rigid.get(bone);
    const index = bone ? bone.morphNames.indexOf(recipe.jaw.morph) : -1;
    if (!bone || !anchor || index < 0) throw new Error('Storm head has no rigid jaw part with a ' + recipe.jaw.morph + ' morph.');
    swing = fitAffine(bone.position, bone.morphPosition[index]);
    warp.move(anchor[0], anchor[1], anchor[2], warp.point);
    jawGain.set(warp.gain);
  }
  const range = { min: Infinity, max: -Infinity };
  let vertices = 0;
  for (const mesh of meshes) {
    holdRestPose(mesh, recipe.restPose);
    const anchor = rigid.get(mesh);
    if (anchor) warpRigid(mesh, warp, anchor, range);
    else {
      const share = swing && recipe.jaw ? jawShare(mesh, recipe.jaw.morph, swing) : null;
      warpMesh(mesh, warp, range, share ? { share, gain: jawGain } : null);
    }
    vertices += mesh.position.length / 3;
  }
  return { minDeterminant: range.min, maxDeterminant: range.max, vertices };
}

/**
 * Build one design from the supplied head as a new scene. The rig is the morph
 * targets, so the design keeps every one of them, in the same order, on the
 * same vertices; only where those vertices rest (and how far each morph carries
 * them) changes. The supplied scene is left untouched.
 */
export function sculptStormHeadTemplate(source: THREE.Group, design: StormHeadSculptDesign): THREE.Group {
  const recipe = stormHeadSculptRecipe(STORM_HEAD_SCULPT_AMOUNTS[design]);
  if (!recipe) throw new Error(`Unknown Storm head design "${design}".`);
  const scene = source.clone(true);
  scene.updateMatrixWorld(true);
  const parts: StormSculptMesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const identity = new THREE.Matrix4();
  const array = (attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined): Float32Array | null =>
    attribute instanceof THREE.BufferAttribute && attribute.array instanceof Float32Array ? attribute.array : null;
  scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    // The sculpt is authored in head space, which is every part's own space in the supplied model.
    if (!node.matrixWorld.equals(identity)) throw new Error(`Storm head part ${node.name} is not in head space.`);
    const geometry = (node.geometry as THREE.BufferGeometry).clone();
    node.geometry = geometry;
    const position = array(geometry.attributes.position);
    if (!position) throw new Error(`Storm head part ${node.name} has no plain position data.`);
    const morphPosition = (geometry.morphAttributes.position ?? []).map(attribute => {
      const values = array(attribute);
      if (!values || !geometry.morphTargetsRelative) throw new Error(`Storm head part ${node.name} has an unsupported morph layout.`);
      return values;
    });
    const morphNormal = geometry.morphAttributes.normal ?? [];
    parts.push({
      name: node.name,
      position,
      normal: array(geometry.attributes.normal),
      color: array(geometry.attributes.color),
      colorItemSize: geometry.attributes.color?.itemSize ?? 3,
      morphNames: Object.entries(node.morphTargetDictionary ?? {}).sort((a, b) => a[1] - b[1]).map(entry => entry[0]),
      morphPosition,
      morphNormal: morphPosition.map((_, index) => array(morphNormal[index])),
    });
    geometries.push(geometry);
  });
  const report = sculptStormHead(parts, recipe);
  if (!(report.minDeterminant > 0)) throw new Error(`Storm head design "${design}" folds the surface.`);
  for (const geometry of geometries) {
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }
  if (recipe.eyes) {
    // Clones of a head share its materials, so the restyled eyes need one of their own.
    const { roughness } = recipe.eyes;
    let eyes: THREE.MeshStandardMaterial | undefined;
    scene.traverse(node => {
      if (!(node instanceof THREE.Mesh) || !node.name.startsWith('Storm-eye_')) return;
      if (!(node.material instanceof THREE.MeshStandardMaterial)) throw new Error(`Storm head part ${node.name} has an unsupported material.`);
      if (!eyes) {
        eyes = node.material.clone();
        eyes.name = 'Storm flat eye';
        eyes.roughness = roughness;
      }
      node.material = eyes;
    });
    if (!eyes) throw new Error('Storm head has no eye parts to restyle.');
  }
  return scene;
}
