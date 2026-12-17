import * as THREE from 'three';
import { acquireStageNoise, releaseStageNoise, STAGE_FRAGMENT_COMMON, STAGE_VERTEX_COMMON,
  type StageUniforms } from './calderaLava';
import { RockForge } from './rockForge';

// HIGH CHIEF UGA HA KU. A mountain that stood up: basalt boulders with molten
// joints, a crown and mantle of organ-pipe columns, a carved mask of a face,
// and two furnace eyes that are the only soft thing about him.
//
// He is posed from the outside by very little: where the point between his
// eyes is and which way it faces, and where his two palms are. The spine, the
// shoulders and both arms follow from those. The same solve serves the fight
// (where exactly is an eye this step?) and the picture.

export interface HandPose {
  /** Palm centre in the world. */
  readonly position: THREE.Vector3;
  /** Palm orientation in the world: -Y is the palm, +Z the fingers. */
  readonly quaternion: THREE.Quaternion;
  /** 0 open hand .. 1 fist. */
  curl: number;
}

export interface EyePose {
  /** 0 shut .. 1 wide: a squint is 0.3. */
  open: number;
  /** 0 dull .. 1 blazing. */
  glow: number;
  /** 0 whole .. 1 put out. */
  broken: number;
}

export interface ColossusPose {
  /** How far he has risen: 0 under the lake, 1 standing to his waist. */
  rise: number;
  /** World point between his eyes. */
  readonly face: THREE.Vector3;
  /** World direction the face points (unit). */
  readonly gaze: THREE.Vector3;
  /** World direction of his crown (unit), for the roll of the head. */
  readonly up: THREE.Vector3;
  /** Turn of the chest about the spine, radians. */
  twist: number;
  jaw: number;
  readonly eyes: [EyePose, EyePose];
  /** World point his pupils follow. */
  readonly pupil: THREE.Vector3;
  /** 0 calm .. 1 breaking apart: more of him glows. */
  rage: number;
  /** 0..1 white-hot flash of a blow that told. */
  flash: number;
  readonly hands: [HandPose, HandPose];
}

const createHand = (): HandPose => ({ position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), curl: 0 });
const createEye = (): EyePose => ({ open: 0.3, glow: 0.4, broken: 0 });

export function createPose(): ColossusPose {
  return {
    rise: 0, face: new THREE.Vector3(0, 40, -40), gaze: new THREE.Vector3(0, 0, 1), up: new THREE.Vector3(0, 1, 0),
    twist: 0, jaw: 0, eyes: [createEye(), createEye()], pupil: new THREE.Vector3(), rage: 0, flash: 0,
    hands: [createHand(), createHand()],
  };
}

export function copyPose(target: ColossusPose, source: ColossusPose): void {
  target.rise = source.rise; target.face.copy(source.face); target.gaze.copy(source.gaze); target.up.copy(source.up);
  target.twist = source.twist; target.jaw = source.jaw; target.pupil.copy(source.pupil);
  target.rage = source.rage; target.flash = source.flash;
  for (let i = 0; i < 2; i++) {
    target.eyes[i].open = source.eyes[i].open; target.eyes[i].glow = source.eyes[i].glow; target.eyes[i].broken = source.eyes[i].broken;
    target.hands[i].position.copy(source.hands[i].position);
    target.hands[i].quaternion.copy(source.hands[i].quaternion);
    target.hands[i].curl = source.hands[i].curl;
  }
}

function blendPose(out: ColossusPose, a: ColossusPose, b: ColossusPose, k: number): void {
  const mix = THREE.MathUtils.lerp;
  out.rise = mix(a.rise, b.rise, k);
  out.face.lerpVectors(a.face, b.face, k);
  out.gaze.lerpVectors(a.gaze, b.gaze, k).normalize();
  out.up.lerpVectors(a.up, b.up, k).normalize();
  out.twist = mix(a.twist, b.twist, k); out.jaw = mix(a.jaw, b.jaw, k);
  out.pupil.lerpVectors(a.pupil, b.pupil, k);
  out.rage = mix(a.rage, b.rage, k); out.flash = mix(a.flash, b.flash, k);
  for (let i = 0; i < 2; i++) {
    out.eyes[i].open = mix(a.eyes[i].open, b.eyes[i].open, k);
    out.eyes[i].glow = mix(a.eyes[i].glow, b.eyes[i].glow, k);
    out.eyes[i].broken = mix(a.eyes[i].broken, b.eyes[i].broken, k);
    out.hands[i].position.lerpVectors(a.hands[i].position, b.hands[i].position, k);
    out.hands[i].quaternion.slerpQuaternions(a.hands[i].quaternion, b.hands[i].quaternion, k);
    out.hands[i].curl = mix(a.hands[i].curl, b.hands[i].curl, k);
  }
}

/** His build, in metres. He stands in the lake at `x, z` and faces +Z. */
export const COLOSSUS = {
  x: 0, z: -48,
  /** Hip to the bend of the waist; the waist to the middle of the head. */
  belly: 19, torso: 33,
  /** Height of the shoulder line above the waist bend, and half the distance between shoulders. */
  shoulderLift: 19, shoulderSpan: 25,
  upperArm: 33, forearm: 33,
  palm: { width: 14, length: 13, thick: 4.6 },
  /** Each eye sits this far to the side of, above and in front of the middle of the head. */
  eyeSpread: 8, eyeLift: 1.2, faceDepth: 8.8, eyeRadius: 3.3,
  /** The throat, from the middle of the head: down and forward. */
  mouthDrop: 9, mouthDepth: 6.5,
} as const;

const HIP_SUNK = -82, HIP_STOOD = -2.5;
const JAW_HINGE = new THREE.Vector3(0, -6.8, -1.5);
const JAW_SWING = 0.62;

/** The solved skeleton, in the world. */
export interface ColossusFrame {
  readonly hip: THREE.Vector3;
  readonly waist: THREE.Vector3;
  readonly belly: THREE.Quaternion;
  readonly chest: THREE.Quaternion;
  readonly head: THREE.Vector3;
  readonly skull: THREE.Quaternion;
  readonly shoulders: [THREE.Vector3, THREE.Vector3];
  readonly eyes: [THREE.Vector3, THREE.Vector3];
  readonly mouth: THREE.Vector3;
}

export function createFrame(): ColossusFrame {
  return {
    hip: new THREE.Vector3(), waist: new THREE.Vector3(), belly: new THREE.Quaternion(), chest: new THREE.Quaternion(),
    head: new THREE.Vector3(), skull: new THREE.Quaternion(),
    shoulders: [new THREE.Vector3(), new THREE.Vector3()], eyes: [new THREE.Vector3(), new THREE.Vector3()],
    mouth: new THREE.Vector3(),
  };
}

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
const BASIS = new THREE.Matrix4();
const smooth = (t: number): number => { const k = THREE.MathUtils.clamp(t, 0, 1); return k * k * (3 - 2 * k); };

/** Orientation whose +Y is `y` and whose +Z leans toward `zHint`. */
function frameFromY(y: THREE.Vector3, zHint: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  Y.copy(y).normalize();
  X.crossVectors(Y, zHint);
  if (X.lengthSq() < 1e-8) X.set(1, 0, 0); else X.normalize();
  Z.crossVectors(X, Y);
  return out.setFromRotationMatrix(BASIS.makeBasis(X, Y, Z));
}

/** Two bones from `root` to `tip`: where the joint between them sits, bulging toward `pole`. */
function solveJoint(root: THREE.Vector3, tip: THREE.Vector3, a: number, b: number, pole: THREE.Vector3, out: THREE.Vector3): number {
  A.subVectors(tip, root);
  const reach = A.length();
  const distance = THREE.MathUtils.clamp(reach, Math.abs(a - b) + 0.5, a + b - 0.02);
  if (reach > 1e-6) A.multiplyScalar(1 / reach); else A.set(0, 1, 0);
  const along = (a * a - b * b + distance * distance) / (2 * distance);
  const bulge = Math.sqrt(Math.max(0, a * a - along * along));
  B.copy(pole).addScaledVector(A, -pole.dot(A));
  if (B.lengthSq() < 1e-8) B.set(0, 0, -1).addScaledVector(A, A.z);
  B.normalize();
  out.copy(root).addScaledVector(A, along).addScaledVector(B, bulge);
  // How much longer than the bones the reach is: the arm stretches rather than let go of its hand.
  return Math.max(1, reach / (a + b - 0.02));
}

/** Everything about his body that follows from a pose. Pure: the fight and the picture both use it. */
export function solveColossus(pose: ColossusPose, out: ColossusFrame): ColossusFrame {
  // The skull first: it is where the pose says it is.
  Z.copy(pose.gaze).normalize();
  X.crossVectors(pose.up, Z);
  if (X.lengthSq() < 1e-8) X.set(1, 0, 0); else X.normalize();
  Y.crossVectors(Z, X);
  out.skull.setFromRotationMatrix(BASIS.makeBasis(X, Y, Z));
  out.head.copy(pose.face).addScaledVector(Y, -COLOSSUS.eyeLift).addScaledVector(Z, -COLOSSUS.faceDepth);
  out.hip.set(COLOSSUS.x, THREE.MathUtils.lerp(HIP_SUNK, HIP_STOOD, smooth(pose.rise)), COLOSSUS.z);
  // A head asked for beyond his reach comes back to it: he is only so tall.
  A.subVectors(out.head, out.hip);
  const reach = A.length(), most = COLOSSUS.belly + COLOSSUS.torso - 0.05;
  if (reach > most) out.head.copy(out.hip).addScaledVector(A, most / reach);
  for (let i = 0; i < 2; i++) {
    out.eyes[i].copy(out.head).addScaledVector(X, (i ? 1 : -1) * COLOSSUS.eyeSpread)
      .addScaledVector(Y, COLOSSUS.eyeLift).addScaledVector(Z, COLOSSUS.faceDepth);
  }
  out.mouth.copy(out.head).addScaledVector(Y, -COLOSSUS.mouthDrop).addScaledVector(Z, COLOSSUS.mouthDepth);
  // The spine: two bones, the back humping away from where he faces as he bows.
  solveJoint(out.hip, out.head, COLOSSUS.belly, COLOSSUS.torso, C.set(0, 0.25, -1), out.waist);
  const facing = C.set(Math.sin(pose.twist), 0, Math.cos(pose.twist));
  frameFromY(A.subVectors(out.head, out.waist), facing, out.chest);
  // (X, Y, Z now hold the chest's axes)
  for (let i = 0; i < 2; i++) {
    out.shoulders[i].copy(out.waist).addScaledVector(Y, COLOSSUS.shoulderLift)
      .addScaledVector(X, (i ? 1 : -1) * COLOSSUS.shoulderSpan);
  }
  facing.set(Math.sin(pose.twist * 0.4), 0, Math.cos(pose.twist * 0.4));
  frameFromY(A.subVectors(out.waist, out.hip), facing, out.belly);
  return out;
}

function createStoneMaterial(stage: StageUniforms, noise: THREE.Texture, shared: { uRage: { value: number }; uFlash: { value: number } }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...stage, ...shared, uNoise: { value: noise } },
    vertexColors: true,
    vertexShader: /* glsl */ `
${STAGE_VERTEX_COMMON}
attribute float aSeam;
varying vec3 vColor;
varying float vSeam;
varying vec3 vLocal;
varying vec3 vLocalNormal;
void main() {
  vec4 local = vec4(position, 1.0);
  vec3 localNormal = normal;
  // Fingers and stretched bones are scaled along one axis: a normal is carried through such a
  // matrix (a rotation times an axis scale) divided by the squared scale, or it leans toward the
  // stretch and the stone is lit as if it were flat.
#ifdef USE_INSTANCING
  local = instanceMatrix * local;
  mat3 im = mat3(instanceMatrix);
  localNormal = normalize(im * (normal / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]))));
#endif
  mat3 mm = mat3(modelMatrix);
  vWorld = stageWorld(local.xyz);
  vWorldNormal = stageNormal(localNormal / vec3(dot(mm[0], mm[0]), dot(mm[1], mm[1]), dot(mm[2], mm[2])));
  vColor = color;
  vSeam = aSeam;
  vLocal = position;
  vLocalNormal = normal;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * local;
}`,
    fragmentShader: /* glsl */ `
${STAGE_FRAGMENT_COMMON}
uniform sampler2D uNoise;
uniform float uRage;
uniform float uFlash;
varying vec3 vColor;
varying float vSeam;
varying vec3 vLocal;
varying vec3 vLocalNormal;
// The same grain on every face of a stone, whichever way it is turned: projected along its own axes.
vec3 grain(vec3 p, vec3 n, float scale) {
  vec3 w = abs(n); w = w * w; w /= (w.x + w.y + w.z);
  return texture2D(uNoise, p.yz * scale).rgb * w.x + texture2D(uNoise, p.xz * scale).rgb * w.y + texture2D(uNoise, p.xy * scale).rgb * w.z;
}
void main() {
  vec3 n = normalize(vWorldNormal);
  vec3 view = normalize(uEye - vWorld);
  vec3 coarse = grain(vLocal, vLocalNormal, 0.045);
  vec3 fine = grain(vLocal, vLocalNormal, 0.17);
  vec3 albedo = vColor * (0.7 + 0.5 * coarse.r + 0.32 * fine.r);
  // A smothered sun over the lens's shoulder, the lake from below (fiercest near it), a bruised sky above.
  float key = max(dot(n, normalize(vec3(-0.42, 0.55, 0.72))), 0.0);
  float low = clamp(1.0 - vWorld.y / 80.0, 0.2, 1.0);
  float under = max(-n.y * 0.75 + 0.4, 0.0) * low;
  float sky = 0.5 + 0.5 * n.y;
  vec3 light = vec3(1.0, 0.8, 0.62) * key * 1.3
    + vec3(1.0, 0.36, 0.08) * under * (1.0 + 0.8 * uHeat)
    + vec3(0.30, 0.22, 0.30) * sky * 0.6;
  vec3 color = albedo * light;
  // Molten joints. The authored seam says where; the grain breaks its edge into cracks, and
  // fury opens cracks of its own across the whole stone.
  float cracks = 1.0 - smoothstep(0.0, 0.16, coarse.g);
  float fury = cracks * smoothstep(0.25, 1.0, uRage) * (0.4 + 0.6 * fine.r);
  float joint = vSeam + (fine.r - 0.5) * 0.42 + cracks * 0.2 * vSeam;
  float seam = smoothstep(0.58, 0.97, joint);
  float molten = max(seam, fury);
  float pulse = 0.78 + 0.22 * sin(uTime * 1.9 + vWorld.y * 0.19 + vWorld.x * 0.11);
  // Deep red at the lip of a crack, orange within, yellow only in its throat.
  vec3 lava = mix(vec3(0.72, 0.06, 0.0), vec3(1.0, 0.36, 0.04), smoothstep(0.0, 0.55, molten));
  lava = mix(lava, vec3(1.0, 0.8, 0.36), smoothstep(0.55, 0.92, molten * (0.3 + 0.8 * coarse.r)));
  // The stone round a joint is sooted, then lit by it.
  float spill = smoothstep(0.12, 0.7, joint) * (1.0 - seam);
  color *= 1.0 - 0.4 * smoothstep(0.3, 0.8, joint);
  color += vec3(0.95, 0.24, 0.03) * spill * 0.3 * pulse * (0.8 + 0.6 * uHeat);
  color = mix(color, lava * pulse * (0.92 + 0.5 * uHeat + 0.9 * uRage), molten);
  float rim = pow(1.0 - clamp(dot(view, n), 0.0, 1.0), 3.0);
  color += vec3(1.0, 0.34, 0.08) * rim * (0.42 + 0.3 * uHeat) * low;
  color = mix(color, vec3(1.25, 1.08, 0.86), uFlash * (0.14 + 0.36 * max(molten, rim)));
  gl_FragColor = vec4(stageFog(color, vWorld), 1.0);
}`,
  });
}

function createEyeMaterial(stage: StageUniforms, side: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...stage,
      uOpen: { value: 0.3 }, uGlow: { value: 0.4 }, uBroken: { value: 0 }, uPupil: { value: new THREE.Vector2() },
      uSide: { value: side },
    },
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    vertexShader: /* glsl */ `
${STAGE_VERTEX_COMMON}
varying vec2 vDisc;
void main() {
  vDisc = position.xy;
  vWorld = stageWorld(position);
  vWorldNormal = stageNormal(normal);
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
${STAGE_FRAGMENT_COMMON}
uniform float uOpen;
uniform float uGlow;
uniform float uBroken;
uniform float uSide;
uniform vec2 uPupil;
varying vec2 vDisc;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  // The disc is authored 2.4 radii wide: r = 1 is the rim of the eye, the rest is its halo.
  float r = length(vDisc);
  float angle = atan(vDisc.y, vDisc.x);
  float whole = 1.0 - uBroken;
  // Lids of stone close from above and below toward a slit, and the upper one is a scowl:
  // lowest toward his nose, and never quite level even when the eye is wide.
  float inner = -vDisc.x * uSide;
  float lid = mix(0.1, 1.12, uOpen);
  float top = lid - (0.34 * inner + 0.1) * (1.0 - 0.72 * uOpen) - 0.12 * vDisc.x * vDisc.x;
  float bottom = -lid * 0.86 + 0.1 * inner * (1.0 - uOpen) + 0.14 * vDisc.x * vDisc.x;
  float seen = smoothstep(top + 0.03, top - 0.03, vDisc.y) * smoothstep(bottom - 0.03, bottom + 0.03, vDisc.y);
  float inside = smoothstep(1.0, 0.96, r);
  // The furnace: white at the heart, cyan fire, a deep rim. Nothing else in the crater is this colour.
  vec2 toPupil = vDisc - uPupil * 0.3;
  float pr = length(toPupil);
  float rays = 0.55 + 0.45 * sin(angle * 23.0 + sin(angle * 7.0 + uTime * 1.3) * 1.6 + r * 9.0 - uTime * 2.6);
  float flicker = 0.9 + 0.1 * sin(uTime * 17.0 + r * 31.0);
  vec3 iris = mix(vec3(0.02, 0.45, 0.52), vec3(0.25, 1.0, 0.95), rays * (1.0 - r * 0.55));
  iris = mix(iris, vec3(0.9, 1.0, 1.0), smoothstep(0.62, 0.0, pr) * 0.85);
  float pupil = smoothstep(0.2, 0.26, pr * (1.0 + 0.5 * uOpen));
  iris *= mix(0.04, 1.0, pupil);
  iris += vec3(0.3, 1.0, 0.95) * smoothstep(0.34, 0.25, pr * (1.0 + 0.5 * uOpen)) * pupil * 0.9;
  iris *= (0.35 + 1.25 * uGlow) * flicker;
  // Put out: cold slag, a few last sparks in the cracks.
  float crack = step(0.93, hash(floor(vDisc * 9.0 + vec2(angle * 3.0))));
  vec3 dead = vec3(0.035, 0.03, 0.04) + vec3(0.9, 0.3, 0.05) * crack * (0.3 + 0.2 * sin(uTime * 3.0 + r * 20.0));
  vec3 lidStone = vec3(0.05, 0.04, 0.045) * (0.7 + 0.3 * hash(floor(vDisc * 14.0)));
  // (a hot line where the lid's edge meets the fire)
  float edge = smoothstep(0.1, 0.0, min(abs(vDisc.y - top), abs(vDisc.y - bottom))) * inside * whole;
  vec3 body = mix(lidStone, mix(dead, iris, whole), seen) + vec3(0.2, 0.95, 0.9) * edge * (0.3 + 0.7 * uGlow);
  body = stageFog(body, vWorld);
  float halo = exp(-max(r - 0.92, 0.0) * 3.1) * (1.0 - inside) * uGlow * uGlow * whole * smoothstep(0.1, 0.9, uOpen);
  vec3 glow = vec3(0.16, 0.9, 0.86) * halo * 1.15;
  gl_FragColor = vec4(body * inside + glow, inside);
}`,
  });
}

const tag = <T extends THREE.Object3D>(object: T, name: string): T => {
  object.name = name;
  object.userData.solidSurface = 'none'; object.userData.visualOnly = true; object.userData.noShadow = true;
  object.matrixAutoUpdate = false;
  object.frustumCulled = false;
  return object;
};

const STONE = { base: '#6a5855', dark: '#2a2027', seam: 1 } as const;
const BASALT = 1.18, SOOT = 0.72;
const euler = (x: number, y: number, z: number): THREE.Euler => new THREE.Euler(x, y, z);

function forgeBelly(): THREE.BufferGeometry {
  const f = new RockForge(11), L = COLOSSUS.belly;
  f.boulder(0, -16, 0, 23, 14, 17, { cuts: 9 });
  f.boulder(0, -3, 1, 22, 9.5, 16, { cuts: 9 });
  f.boulder(-9.5, L * 0.36, 2, 12, 9, 12.5).boulder(9.5, L * 0.36, 2, 12, 9, 12.5);
  f.boulder(0, L * 0.7, 3.5, 13.5, 8, 12);
  f.boulder(-16, 0.5, -2, 8.5, 9.5, 10.5).boulder(16, 0.5, -2, 8.5, 9.5, 10.5);
  f.boulder(0, L * 0.34, -9.5, 15, 12, 8);
  // A belt of broken columns where his waist meets the lake.
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, r = 21.5 + f.range(-1, 1.5);
    f.column(Math.sin(a) * r, -9, Math.cos(a) * r * 0.76, f.range(2, 3), f.range(7, 12.5),
      { rotation: euler(Math.cos(a) * 0.16, 0, -Math.sin(a) * 0.16), tint: BASALT });
  }
  return f.build(STONE);
}

function forgeChest(): THREE.BufferGeometry {
  const f = new RockForge(23), S = COLOSSUS.shoulderLift, W = COLOSSUS.shoulderSpan;
  f.boulder(0, S * 0.38, 0, 22.5, 11, 14.5, { cuts: 9 });
  f.boulder(-11.5, S * 0.8, 5, 12.5, 9, 9.8).boulder(11.5, S * 0.8, 5, 12.5, 9, 9.8);
  f.boulder(0, S * 0.92, -8.5, 19.5, 12, 9.8, { cuts: 9 });
  f.boulder(-15, S * 1.15, -2, 10.8, 8, 9.8).boulder(15, S * 1.15, -2, 10.8, 8, 9.8);
  f.boulder(-W, S, 0, 10, 9.4, 10.3).boulder(W, S, 0, 10, 9.4, 10.3);
  f.boulder(0, S * 1.4, 0.5, 8.2, 7, 8.2);
  // The furnace under his breastbone, barred by three ribs.
  f.boulder(0, S * 0.56, 10.8, 6.4, 6.8, 4.6, { core: 1, cuts: 3, tint: 0.5 });
  for (let i = 0; i < 3; i++) f.slab(0, S * 0.32 + i * 4.4, 14.6, 15.5 - i * 1.6, 2.2, 3.3, { rotation: euler(0.12, 0, (i - 1) * 0.05), tint: SOOT });
  // A mantle of columns on each shoulder, fanning up and out, and a ridge of them down his back.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const k = i / 14, lean = (0.2 + k * 0.85) * side;
      f.column(side * (W - 7.5 + k * 13) + f.range(-0.8, 0.8), S + 4 + Math.sin(k * Math.PI) * 3.6, -2.5 + f.range(-4.5, 4.5),
        f.range(1.5, 2.5), f.range(6.5, 14) * (0.65 + 0.55 * Math.sin(k * Math.PI)),
        { rotation: euler(f.range(-0.22, 0.08), 0, -lean), tint: BASALT });
    }
  }
  for (let i = 0; i < 10; i++) {
    f.column(f.range(-2.2, 2.2), S * 1.4 - i * 2.6, -16 + i * 0.3, f.range(1.7, 2.6), f.range(5, 9.5),
      { rotation: euler(-1.05 - i * 0.05, 0, f.range(-0.14, 0.14)), tint: BASALT });
  }
  return f.build(STONE);
}

function forgeHead(): THREE.BufferGeometry {
  const f = new RockForge(37);
  const { eyeSpread: ex, eyeLift: ey, faceDepth: ez } = COLOSSUS;
  f.slab(0, 1.2, -0.4, 26, 17.5, 15.5, { bevel: 0.2, rough: 0.05 });
  f.boulder(0, 3, -5.5, 12.5, 10.5, 7.5);
  f.boulder(-11.4, -3.4, 2.6, 5, 6.8, 7.2).boulder(11.4, -3.4, 2.6, 5, 6.8, 7.2);
  f.boulder(-13.4, -0.5, -1.5, 3.6, 5.6, 5).boulder(13.4, -0.5, -1.5, 3.6, 5.6, 5);
  // A brow like a lintel, drawn down toward the middle: he is never not angry.
  f.slab(-7.4, ey + 5.5, ez - 0.2, 13.6, 3.9, 6.4, { rotation: euler(0.2, 0, -0.2), tint: SOOT });
  f.slab(7.4, ey + 5.5, ez - 0.2, 13.6, 3.9, 6.4, { rotation: euler(0.2, 0, 0.2), tint: SOOT });
  f.boulder(0, ey + 3.9, ez + 0.3, 3.4, 2.9, 3, { tint: SOOT });
  // Each eye sits in a carved ring.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      f.slab(side * ex + Math.cos(a) * 4.35, ey + Math.sin(a) * 4.35, ez - 0.75, 2.75, 1.7, 2.5,
        { rotation: euler(0, 0, a + Math.PI / 2), tint: i % 2 ? 0.9 : 1.1, rough: 0.05, inert: true });
    }
    // (the socket behind the eye is dark, so a lid never shows the skull through it)
    f.slab(side * ex, ey, ez - 2.4, 8.2, 8.2, 2, { tint: 0.3, inert: true });
  }
  f.slab(0, -1.9, ez + 1.1, 4.6, 9.2, 4.8, { rotation: euler(-0.16, 0, 0), bevel: 0.24 });
  f.slab(0, -6.9, ez - 1, 18, 2.4, 4.6, { tint: SOOT });
  for (let i = 0; i < 7; i++) f.slab((i - 3) * 2.42, -9, ez - 0.3, 2.05, 2.9, 2, { tint: 1.5, bevel: 0.3, inert: true });
  // Inside the mouth: the throat, always alight.
  f.slab(0, -10.2, 1.5, 13.5, 6.5, 9, { core: 1, tint: 0.4 });
  // The crown: organ pipes of basalt in two fanned rows.
  for (let row = 0; row < 2; row++) {
    const n = row ? 13 : 17;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1) * 2 - 1, a = k * 1.2;
      const height = (row ? 9.5 : 7) + (row ? 9.5 : 7.5) * Math.cos(k * 1.25) ** 2 * f.range(0.82, 1.12);
      f.column(Math.sin(a) * 12.2, 7.6 + Math.cos(a) * 2.6, (row ? -5.4 : -1.4) + f.range(-0.5, 0.5), f.range(1.45, 2.05), height,
        { rotation: euler(row ? -0.3 : -0.1, 0, -a * 0.86), tint: row ? 1.05 : BASALT });
    }
  }
  return f.build(STONE);
}

function forgeJaw(): THREE.BufferGeometry {
  // Hinge at the origin; the jaw runs forward (+Z) and hangs below it.
  const f = new RockForge(41);
  f.slab(0, -3.9, 6, 19, 4.8, 12.5, { bevel: 0.22 });
  f.boulder(0, -4.9, 10.6, 6.4, 3.8, 3.6);
  f.boulder(-9.6, -2.2, 1.2, 3.4, 4.4, 4.4).boulder(9.6, -2.2, 1.2, 3.4, 4.4, 4.4);
  for (let i = 0; i < 6; i++) f.slab((i - 2.5) * 2.5, -0.7, 10.6, 2.05, 2.7, 1.9, { tint: 1.5, bevel: 0.3, inert: true });
  for (const side of [-1, 1]) f.column(side * 8.3, -1.6, 9.9, 1.25, 5.4, { rotation: euler(0.12, 0, -side * 0.1), tint: 1.5, taper: 0.4, inert: true });
  return f.build(STONE);
}

function forgeUpperArm(): THREE.BufferGeometry {
  const f = new RockForge(53), L = COLOSSUS.upperArm;
  f.boulder(0, L * 0.12, 0, 7.8, 7.4, 7.8).boulder(0, L * 0.42, 0, 6.6, 8.2, 6.6).boulder(0, L * 0.72, 0, 5.9, 7.8, 5.9);
  f.boulder(0, L, 0, 5.7, 5.3, 5.7, { cuts: 9 });
  return f.build(STONE);
}

function forgeForearm(): THREE.BufferGeometry {
  const f = new RockForge(59), L = COLOSSUS.forearm;
  f.boulder(0, L * 0.2, 0, 5.4, 7.4, 5.4).boulder(0, L * 0.5, 0, 6.3, 8.2, 6.3).boulder(0, L * 0.8, 0, 7.1, 7.4, 7.1);
  // A bracer of columns round the wrist.
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    f.column(Math.cos(a) * 7, L * 0.62, Math.sin(a) * 7, 1.45, f.range(7.5, 10.5), { tint: BASALT });
  }
  return f.build(STONE);
}

function forgePalm(): THREE.BufferGeometry {
  const f = new RockForge(67), { width: w, length: l, thick: t } = COLOSSUS.palm;
  f.slab(0, 0.3, -0.3, w, t, l, { bevel: 0.2 });
  f.boulder(0, 0.2, -l * 0.5 - 1.2, 5.6, 3.7, 3.6);
  for (let i = 0; i < 4; i++) f.boulder((i - 1.5) * 3.45, 1, l * 0.5 - 0.3, 1.95, 1.9, 1.95, { detail: 1 });
  for (let i = 0; i < 3; i++) f.slab((i - 1) * 4.3, t * 0.5 + 0.5, -0.6 + (i - 1) * 0.3, 3.9, 1.1, 9.2 - Math.abs(i - 1) * 1.3, { tint: SOOT });
  f.boulder(-3.6, -t * 0.5, -2.2, 3.5, 1.5, 4.4, { detail: 1 }).boulder(3.6, -t * 0.5, -2.2, 3.5, 1.5, 4.4, { detail: 1 });
  return f.build(STONE);
}

function forgeFinger(): THREE.BufferGeometry {
  // One unit long along +Z from its knuckle at the origin; scaled to length per instance.
  const f = new RockForge(71);
  f.slab(0, 0, 0.5, 3.05, 2.85, 1, { bevel: 0.3, rough: 0.05 });
  f.boulder(0, 0.15, 0.02, 1.75, 1.7, 0.2, { detail: 1 });
  return f.build({ ...STONE, seam: 0.45 });
}

const FINGERS = [
  { x: -5.2, length: 5.6 }, { x: -1.75, length: 6.5 }, { x: 1.75, length: 6.9 }, { x: 5.2, length: 6.1 },
] as const;
const SEGMENTS_PER_HAND = 10;

export class ColossusRig {
  readonly group = new THREE.Group();
  /** The skeleton as last drawn, in the world. */
  readonly frame = createFrame();
  private readonly stone: THREE.ShaderMaterial;
  private readonly shared = { uRage: { value: 0 }, uFlash: { value: 0 } };
  private readonly eyeMaterials: THREE.ShaderMaterial[];
  private readonly noise: THREE.Texture;
  private readonly belly: THREE.Mesh;
  private readonly chest: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly jaw: THREE.Mesh;
  private readonly upperArms: THREE.Mesh[];
  private readonly forearms: THREE.Mesh[];
  private readonly palms: THREE.Mesh[];
  private readonly fingers: THREE.InstancedMesh;
  private readonly eyes: THREE.Mesh[];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly blended = createPose();
  private readonly elbow = new THREE.Vector3();
  private readonly wrist = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();
  private readonly hint = new THREE.Vector3();
  private readonly quaternion = new THREE.Quaternion();
  private readonly quaternionB = new THREE.Quaternion();
  private readonly scale = new THREE.Vector3();
  private readonly point = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private readonly matrixB = new THREE.Matrix4();
  private readonly palmMatrix = new THREE.Matrix4();
  private readonly chestX = new THREE.Vector3();
  private readonly chestY = new THREE.Vector3();
  private readonly chestZ = new THREE.Vector3();
  private readonly toPupil = new THREE.Vector3();

  constructor(stage: StageUniforms) {
    this.group.name = 'High Chief Uga Ha ku';
    this.group.matrixAutoUpdate = false;
    this.noise = acquireStageNoise();
    this.stone = createStoneMaterial(stage, this.noise, this.shared);
    const bone = (geometry: THREE.BufferGeometry, name: string): THREE.Mesh => {
      this.geometries.push(geometry);
      const mesh = tag(new THREE.Mesh(geometry, this.stone), name);
      this.group.add(mesh);
      return mesh;
    };
    this.belly = bone(forgeBelly(), 'Colossus belly');
    this.chest = bone(forgeChest(), 'Colossus chest');
    this.head = bone(forgeHead(), 'Colossus head');
    this.jaw = bone(forgeJaw(), 'Colossus jaw');
    const upper = forgeUpperArm(), fore = forgeForearm(), palm = forgePalm();
    this.geometries.push(upper, fore, palm);
    const limb = (geometry: THREE.BufferGeometry, name: string): THREE.Mesh => {
      const mesh = tag(new THREE.Mesh(geometry, this.stone), name);
      this.group.add(mesh);
      return mesh;
    };
    this.upperArms = [limb(upper, 'Colossus right upper arm'), limb(upper, 'Colossus left upper arm')];
    this.forearms = [limb(fore, 'Colossus right forearm'), limb(fore, 'Colossus left forearm')];
    this.palms = [limb(palm, 'Colossus right palm'), limb(palm, 'Colossus left palm')];
    const finger = forgeFinger();
    this.geometries.push(finger);
    this.fingers = tag(new THREE.InstancedMesh(finger, this.stone, SEGMENTS_PER_HAND * 2), 'Colossus fingers');
    this.fingers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.fingers);
    const disc = new THREE.PlaneGeometry(4.8, 4.8);
    this.geometries.push(disc);
    this.eyeMaterials = [createEyeMaterial(stage, -1), createEyeMaterial(stage, 1)];
    this.eyes = this.eyeMaterials.map((material, i) => {
      const eye = tag(new THREE.Mesh(disc, material), i ? 'Colossus left eye' : 'Colossus right eye');
      eye.renderOrder = 4;
      this.group.add(eye);
      return eye;
    });
  }

  /** Blend two fixed-step poses and place every part. */
  update(previous: ColossusPose, current: ColossusPose, alpha: number): void {
    const pose = this.blended, frame = this.frame;
    blendPose(pose, previous, current, alpha);
    solveColossus(pose, frame);
    this.shared.uRage.value = pose.rage; this.shared.uFlash.value = pose.flash;
    this.belly.matrix.compose(frame.hip, frame.belly, ONE);
    this.chest.matrix.compose(frame.waist, frame.chest, ONE);
    this.head.matrix.compose(frame.head, frame.skull, ONE);
    this.matrix.makeRotationX(pose.jaw * JAW_SWING).setPosition(JAW_HINGE);
    this.jaw.matrix.multiplyMatrices(this.head.matrix, this.matrix);
    this.chestX.set(1, 0, 0).applyQuaternion(frame.chest);
    this.chestY.set(0, 1, 0).applyQuaternion(frame.chest);
    this.chestZ.set(0, 0, 1).applyQuaternion(frame.chest);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, hand = pose.hands[i], shoulder = frame.shoulders[i];
      this.palmMatrix.compose(hand.position, hand.quaternion, ONE);
      this.palms[i].matrix.copy(this.palmMatrix);
      this.wrist.set(0, 0.3, -COLOSSUS.palm.length * 0.5 - 2).applyMatrix4(this.palmMatrix);
      // Elbows flare out to his sides and back, never through his chest.
      this.pole.copy(this.chestX).multiplyScalar(side * 0.9).addScaledVector(this.chestZ, -0.55).addScaledVector(this.chestY, -0.3);
      const stretch = solveJoint(shoulder, this.wrist, COLOSSUS.upperArm, COLOSSUS.forearm, this.pole, this.elbow);
      this.placeBone(this.upperArms[i], shoulder, this.elbow, COLOSSUS.upperArm, stretch);
      this.placeBone(this.forearms[i], this.elbow, this.wrist, COLOSSUS.forearm, stretch);
      this.placeFingers(i, -side, hand.curl);
      // Eyes: the disc faces out of the skull; its pupil leans toward what he watches.
      const eye = this.eyes[i], material = this.eyeMaterials[i], look = pose.eyes[i];
      this.scale.setScalar(COLOSSUS.eyeRadius);
      this.point.copy(frame.eyes[i]).addScaledVector(Z.set(0, 0, 1).applyQuaternion(frame.skull), 0.25);
      eye.matrix.compose(this.point, frame.skull, this.scale);
      material.uniforms.uOpen.value = look.open; material.uniforms.uGlow.value = look.glow; material.uniforms.uBroken.value = look.broken;
      this.toPupil.subVectors(pose.pupil, frame.eyes[i]).normalize().applyQuaternion(this.quaternion.copy(frame.skull).invert());
      (material.uniforms.uPupil.value as THREE.Vector2).set(
        THREE.MathUtils.clamp(this.toPupil.x * 1.6, -1, 1), THREE.MathUtils.clamp(this.toPupil.y * 1.6, -1, 1));
    }
    this.fingers.instanceMatrix.needsUpdate = true;
  }

  private placeBone(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, length: number, stretch: number): void {
    this.point.subVectors(to, from);
    const span = this.point.length();
    frameFromY(this.point, this.hint.copy(this.chestZ), this.quaternion);
    this.scale.set(1, Math.max(0.4, stretch > 1 ? span / length : 1), 1);
    mesh.matrix.compose(from, this.quaternion, this.scale);
  }

  private placeFingers(hand: number, thumbSide: number, curl: number): void {
    let index = hand * SEGMENTS_PER_HAND;
    const segment = (x: number, y: number, z: number, yaw: number, bend: number, bend2: number, length: number, girth: number): void => {
      // First joint from the palm, second from the end of the first.
      this.quaternion.setFromEuler(EULER.set(bend, yaw, 0, 'YXZ'));
      this.matrixB.compose(this.point.set(x, y, z), this.quaternion, this.scale.set(girth, girth, length));
      this.matrix.multiplyMatrices(this.palmMatrix, this.matrixB);
      this.fingers.setMatrixAt(index++, this.matrix);
      this.point.set(0, 0, length).applyQuaternion(this.quaternion).add(POINT.set(x, y, z));
      this.quaternionB.setFromEuler(EULER.set(bend + bend2, yaw, 0, 'YXZ'));
      this.matrixB.compose(this.point, this.quaternionB, this.scale.set(girth * 0.9, girth * 0.9, length * 0.82));
      this.matrix.multiplyMatrices(this.palmMatrix, this.matrixB);
      this.fingers.setMatrixAt(index++, this.matrix);
    };
    const open = 1 - curl;
    for (const finger of FINGERS) {
      segment(finger.x, 0.25, COLOSSUS.palm.length * 0.5 - 0.2, finger.x * 0.028 * open, 0.07 + curl * 1.22, 0.1 + curl * 1.42, finger.length, 1);
    }
    // An open hand spreads its thumb from the palm's edge; a fist folds it in under the palm, so
    // a blow ends where the palm does and no thumb is left lying in the trough beyond it.
    segment(thumbSide * (COLOSSUS.palm.width * 0.5 - 0.6 - curl * 2.6), -0.2, -1.6, thumbSide * 1.15 * (1 - curl), 0.12 + curl * 0.8, 0.1 + curl * 1.15, 5.1, 1.08);
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    this.stone.dispose();
    for (const material of this.eyeMaterials) material.dispose();
    this.fingers.dispose();
    releaseStageNoise();
  }
}

const ONE = new THREE.Vector3(1, 1, 1);
const EULER = new THREE.Euler();
const POINT = new THREE.Vector3();
