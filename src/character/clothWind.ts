import * as THREE from 'three';
import {RIDER_SCALE} from '../shopifySkate/riderScale';
import {VertexColours} from '../shopifySkate/vertexColours';

/** The wind in BoneMan's clothes, as Shopify's skate park blows it.
 *
 * The park's outfit shader moves each cloth vertex after the skeleton has
 * placed it: out along its normal on a travelling ripple, and back along the
 * garment's own Z as drag, by the weight painted at the vertex and by how fast
 * the rider travels. On the Shopify page BoneMan's tank top and shorts are
 * handed to that shader. Here the same numbers are written into his own
 * materials, so the clothes move the same way in every level.
 *
 * What is the park's: the ripple (0.3 m long, 9 and 3 turns a second, each
 * with a slower second wave at 0.61 and 0.73 of it), the billow of 5 cm (half
 * on the windward side), the 2 cm of drag, and the wind's cap of 1.5.
 * What was tuned for BoneMan on the Shopify page: the wind is his travel over
 * 16 m/s, eased in at four a second, and blows from behind while he rolls
 * switch; ripples 1.4 times as long; the tank at 0.85 of the amount, pinned at
 * the straps and free below them, and only where the cloth is (its red), not
 * the ribs it shows; heavy shorts that only stir at the hem, at 0.12. */

/** Metres of travel a second for a wind of one. */
const WIND_SPEED = 16;
const WIND_EASE = 4;
/** (further in one step than he can travel: he was placed, and no wind blows from that) */
const PLACED = 4;
const RIPPLE = 1 / 1.4;
const TANK_AMOUNT = .85;
const TURN = Math.PI * 2;
const QUICK = 9 * TURN, LAZY = 3 * TURN;

const PARS = /* glsl */`
attribute float clothWeight;
attribute vec3 clothNormal;
uniform float clothWind;
uniform float clothMetres;
uniform vec4 clothPhase;
`;

/** Runs after the skeleton has placed the vertex, in the mesh's own frame. */
const BLOW = /* glsl */`
{
  float clothAmount = clothWeight * min(abs(clothWind), 1.5);
  if (clothAmount > 0.) {
    float clothSide = sign(clothWind);
    #ifdef USE_SKINNING
      vec3 clothOut = normalize((skinMatrix * vec4(clothNormal, 0.)).xyz);
    #else
      vec3 clothOut = normalize(clothNormal);
    #endif
    float clothTurn = ${(TURN / .3 * RIPPLE).toFixed(6)};
    float clothAlong = (transformed.z * clothSide + transformed.y * .5) * clothTurn, clothAcross = transformed.x * clothTurn;
    float clothQuick = sin(clothPhase.x + clothAlong) * .65 + sin(clothPhase.y + clothAlong * 1.7 + clothAcross) * .35;
    float clothLazy = sin(clothPhase.z + clothAlong * .5) * .7 + sin(clothPhase.w + clothAcross * .6 + 1.3) * .3;
    float clothWave = mix(clothLazy, clothQuick, clamp(abs(clothWind), 0., 1.)) * .5 + .5;
    float clothLee = clamp(-clothOut.z * clothSide * .5 + .5, 0., 1.);
    vec3 clothBillow = clothOut * (clothWave * .05 * mix(.5, 1., clothLee));
    vec3 clothDrag = vec3(0., 0., -clothSide) * .02;
    clothDrag -= clothOut * min(dot(clothDrag, clothOut), 0.);
    transformed += (clothBillow + clothDrag) * clothAmount * clothMetres;
  }
}
`;

const MARK = '|cloth-wind';

type Garment = THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>;
interface Worn {
  mesh: Garment;
  tank: boolean;
  wind: {value: number};
  metres: {value: number};
}

/** The painted weights and the normals the wind pushes along, once for each garment's geometry. */
const weighed = new WeakMap<THREE.BufferGeometry, {ready: boolean}>();
const colours = new VertexColours();
const scale = new THREE.Vector3();

function smooth(value: number, from: number, to: number): number {
  return THREE.MathUtils.smoothstep(value, from, to);
}

/** Shopify paints its wind from 0 at a seam to 127 at a free edge, in a byte. */
function weigh(mesh: Garment, tank: boolean): boolean {
  const geometry = mesh.geometry;
  let state = weighed.get(geometry);
  if (state?.ready) return true;
  const position = geometry.getAttribute('position');
  if (!state) {
    weighed.set(geometry, state = {ready: false});
    // The outfit shader pushes along the normal. These garments carry none of their own (they are lit by the
    // face): the ones the park's renderer makes for them are the vertices' own, from the faces round each.
    let normal = geometry.getAttribute('normal') as THREE.BufferAttribute | undefined;
    if (!normal) {
      const faces = new THREE.BufferGeometry();
      faces.setAttribute('position', position); faces.setIndex(geometry.getIndex());
      faces.computeVertexNormals();
      normal = faces.getAttribute('normal') as THREE.BufferAttribute;
    }
    geometry.setAttribute('clothNormal', normal);
  }
  // The tank and the ribs it shows are one textured skin: where the cloth is can only be read once its picture
  // has arrived. Until then nothing of it moves.
  let paint: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | null = null;
  if (tank) {
    const painted = colours.get(geometry, mesh.material);
    if (!painted.ready) return false;
    paint = painted.geometry.getAttribute('color');
  }
  let bottom = Infinity, top = -Infinity;
  for (let i = 0; i < position.count; i++) { const y = position.getY(i); bottom = Math.min(bottom, y); top = Math.max(top, y); }
  const weights = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const down = (top - position.getY(i)) / (top - bottom || 1);
    const loose = tank ? smooth(down, .22, .94) : smooth(down, .68, .98) * .12;
    let fabric = 1;
    if (paint) {
      const red = paint.getX(i), other = Math.max(paint.getY(i), paint.getZ(i));
      fabric = smooth((red - other) / Math.max(.003, red), .30, .72);
    }
    weights[i] = Math.round(127 * loose * fabric) / 127;
  }
  geometry.setAttribute('clothWeight', new THREE.BufferAttribute(weights, 1));
  state.ready = true;
  return true;
}

export class ClothWind {
  /** His travel over 16 m/s, eased: below zero while he rolls switch. */
  wind = 0;
  private readonly worn: Worn[] = [];
  private readonly phase = {value: new THREE.Vector4()};
  private clock = 0;
  private clockBefore = 0;
  private readonly origin = new THREE.Vector3();
  private placed = false;

  /** Each garment takes a material of this rider's own, so two riders' clothes blow by their own travel. */
  constructor(garments: {tank?: Garment | null; shorts?: Garment | null}) {
    for (const [mesh, tank] of [[garments.tank, true], [garments.shorts, false]] as const) {
      if (!mesh) continue;
      const shared = mesh.material, material = shared.clone();
      material.name = shared.name;
      const wind = {value: 0}, metres = {value: 1}, phase = this.phase;
      const compile = shared.onBeforeCompile, key = shared.customProgramCacheKey;
      material.onBeforeCompile = function (this: THREE.Material, shader, renderer) {
        compile.call(this, shader, renderer);
        shader.uniforms.clothWind = wind; shader.uniforms.clothMetres = metres; shader.uniforms.clothPhase = phase;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\n' + PARS)
          .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + BLOW);
      };
      material.customProgramCacheKey = function (this: THREE.Material): string {
        return (key === THREE.Material.prototype.customProgramCacheKey ? compile.toString() : key.call(this)) + MARK;
      };
      mesh.material = material;
      this.worn.push({mesh, tank, wind, metres});
    }
  }

  /** He was put somewhere: no wind blows from the move. */
  reset(): void { this.wind = 0; this.placed = false; this.send(this.clock); }

  /** One step of the simulation: where he is now, and whether he rolls switch. */
  step(position: THREE.Vector3, switchStance: boolean, dt: number, exposure = 1): void {
    let travel = this.placed ? Math.hypot(position.x - this.origin.x, position.z - this.origin.z) : 0;
    if (travel > PLACED) { travel = 0; this.wind = 0; }
    this.origin.copy(position); this.placed = true;
    this.wind = THREE.MathUtils.damp(this.wind, (switchStance ? -1 : 1) * travel * exposure / dt / WIND_SPEED, WIND_EASE, dt);
    this.clockBefore = this.clock; this.clock += dt;
    this.send(this.clock);
  }

  /** The ripple between two steps, for the frame drawn there. */
  present(alpha: number): void {
    this.send(this.clockBefore + (this.clock - this.clockBefore) * alpha);
  }

  private send(time: number): void {
    this.phase.value.set(time * QUICK % TURN, time * QUICK * .61 % TURN, time * LAZY % TURN, time * LAZY * .73 % TURN);
    for (const worn of this.worn) {
      const {mesh, tank} = worn;
      worn.wind.value = this.wind !== 0 && weigh(mesh, tank) ? this.wind : 0;
      // The shader moves the vertex in the mesh's own units; the amounts are metres of the park, in which he
      // stands 1.70 m.
      const e = mesh.matrixWorld.elements;
      worn.metres.value = (tank ? TANK_AMOUNT : 1) / (RIDER_SCALE * (scale.set(e[0], e[1], e[2]).length() || 1));
    }
  }

  get diagnostics(): {wind: number; garments: {name: string; ready: boolean; weighted: number; metres: number}[]} {
    return {
      wind: this.wind,
      garments: this.worn.map(worn => {
        const weights = worn.mesh.geometry.getAttribute('clothWeight');
        let weighted = 0;
        if (weights) for (let i = 0; i < weights.count; i++) if (weights.getX(i) > 0) weighted++;
        return {name: worn.mesh.name, ready: weighed.get(worn.mesh.geometry)?.ready === true, weighted, metres: worn.metres.value};
      }),
    };
  }
}
