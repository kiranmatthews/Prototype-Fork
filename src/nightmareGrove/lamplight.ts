import * as THREE from 'three';

/** THE LIGHT OF THE GROVE. The course is black, and what is seen of it is what fires, lanterns and neon show. There are some
 * hundreds of them over nine hundred metres, and every one lights the leaves, the walls and the ground about it.
 *
 * The scene's own point lights could not do that: six of them follow the player, and beyond the nearest fires it is night. So
 * the light of all that burns in one place is worked out once, when the level is first looked at, into a field over the
 * course: for each metre along it and across it, and for six heights over its floor, how much light comes there, of what
 * colour, and from where. A picture then asks the field once for each point it draws, however many lamps there are.
 *
 * What moves is added to that: a soft lamp that goes with the player, the lamp over the sheet of the field he is at, and the
 * flash of whatever has just gone off. The engine's own lights still serve what is not the grove's (the player, the boxes);
 * both reckon alike, so a box and the ground it stands on are equally bright. */
export interface Lamp {
  at: THREE.Vector3; colour: THREE.Color;
  /** As a THREE.PointLight of that intensity with the decay below. A torch of the Fire Lab has 7. */
  power: number;
  /** Metres to where nothing is left of it. */
  reach: number;
  /** One sees where it comes from: the damp air shines round it, and wet ground gives it back. */
  seen: boolean;
}
export const LAMP_DECAY = 1.6, LAMP_REACH = 21;

/** The field: a metre to a cell across, from LEFT of the middle of the road, wherever that lies, and as many layers as this, each `lift`
 * metres over the floor. */
const LEFT = -30, COLUMNS = 68, LAYERS = 6;
const lift = (layer: number): number => .35 * layer * layer + 1.05 * layer;
/** No nearer than this to a flame: a cell is a metre wide. */
const NEAREST = .9;
/** Lights that move, or go out: the player's own, the one over a sheet, the fire on the lost load, two big lamps over a yard, and three flashes. */
const MOVING = 8, FLASHES = 3;
/** Lamps that can be seen again in something wet. */
const GLINTS = 8;

/** How much of a lamp comes over `r` metres, as three.js reckons it. */
const comes = (r: number, reach: number): number => r >= reach ? 0 : (1 - (r / reach) ** 4) ** 2 / Math.max(r, NEAREST) ** LAMP_DECAY;
const brightness = (c: THREE.Color): number => .2126 * c.r + .7152 * c.g + .0722 * c.b;

export class GroveLight {
  readonly lamps: Lamp[] = [];
  readonly uniforms = {
    uGroveLight: { value: blank() as THREE.Texture }, uGroveWay: { value: blank() as THREE.Texture },
    /** Where the field begins (metres from the middle of the road, s) and its cells across and along. */
    uGrovePlan: { value: new THREE.Vector4(LEFT, 0, COLUMNS, 1) },
    uGroveTime: { value: 0 },
    /** Light from nowhere, for whoever looks the course over in the editor. */
    uGroveDay: { value: 0 },
    /** Place and power, colour and reach of what moves. */
    uGroveMoving: { value: Array.from({ length: MOVING }, () => new THREE.Vector4()) },
    uGroveMovingTint: { value: Array.from({ length: MOVING }, () => new THREE.Vector4(1, .8, .55, 14)) },
    /** Where his feet are, and how dark it is under them. */
    uGroveFeet: { value: new THREE.Vector4(0, -999, 0, 0) },
    uGroveGlint: { value: Array.from({ length: GLINTS }, () => new THREE.Vector4()) },
    uGroveGlintTint: { value: Array.from({ length: GLINTS }, () => new THREE.Color()) },
  };
  /** Along the middle of the course: station, height of the floor, and how far to the right of x = 0 that middle lies. */
  private readonly floor: [number, number, number][] = [];
  private readonly flashes: { age: number; long: number; power: number }[] = Array.from({ length: FLASHES }, () => ({ age: 9, long: 1, power: 0 }));
  private then = 0;
  private baked = 0;
  /** The last field that was worked out, and for what: the editor builds the level anew at every change, and few of them move a lamp. */
  static keep = false;
  private static last: { of: string; light: THREE.DataTexture; way: THREE.DataTexture; plan: THREE.Vector4 } | null = null;
  private readonly best: Lamp[] = []; private readonly much = new Float64Array(GLINTS);

  add(at: THREE.Vector3, colour: THREE.ColorRepresentation, power: number, reach = LAMP_REACH, seen = true): Lamp {
    const lamp = { at: at.clone(), colour: new THREE.Color(colour), power, reach, seen };
    this.lamps.push(lamp);
    return lamp;
  }
  /** The middle of the course and the height of its floor, from the corners of its ground: that is laid in rows across, and the corner
   * in the middle of a row lies in the middle of the road. */
  ground(vertices: ArrayLike<number>, x: number, y: number, z: number): void {
    for (let from = 0, i = 3; i <= vertices.length; i += 3) if (i === vertices.length || Math.abs(vertices[i + 2] - vertices[from + 2]) > 1e-4) {
      const m = from + 3 * ((i - from) / 3 - 1 >> 1); this.floor.push([-(vertices[m + 2] + z), vertices[m + 1] + y, vertices[m] + x]); from = i;
    }
    this.floor.sort((a, b) => a[0] - b[0]);
  }
  private along(s: number, what: 1 | 2): number {
    const { floor } = this; if (!floor.length) return 0;
    let low = 0, high = floor.length - 1; while (high - low > 1) { const mid = low + high >> 1; if (floor[mid][0] <= s) low = mid; else high = mid; }
    const [a, b] = [floor[low], floor[high]], k = b[0] > a[0] ? THREE.MathUtils.clamp((s - a[0]) / (b[0] - a[0]), 0, 1) : 0;
    return a[what] + (b[what] - a[what]) * k;
  }
  floorAt(s: number): number { return this.along(s, 1); }
  middleAt(s: number): number { return this.along(s, 2); }
  /** The light that falls on a flat piece of the ground at a place, all lamps together, moving ones left out: what a test asks. */
  falling(p: THREE.Vector3, normal = UP): number {
    let sum = 0;
    for (const { at, colour, power, reach } of this.lamps) { const r = at.distanceTo(p); if (r < reach && r > 1e-3) sum += brightness(colour) * power * comes(r, reach) * Math.max(0, _way.subVectors(at, p).multiplyScalar(1 / r).dot(normal)); }
    return sum;
  }

  /** Works the field out. Cheap enough to do again whenever a lamp was added (the editor builds the level anew at each change). */
  bake(): void {
    this.baked = this.lamps.length;
    if (!this.lamps.length) return;
    let from = Infinity, to = -Infinity; for (const { at, reach } of this.lamps) { from = Math.min(from, -at.z - reach); to = Math.max(to, -at.z + reach); }
    const start = Math.floor(from), rows = Math.min(4096, Math.ceil(to - start) + 1);
    // A side-on mine has no road to follow. Fit its lamps across X instead of
    // repeating the light from the last column down the rest of the tunnel.
    // Keep within the road's existing texture budget even for editor placements.
    let left = LEFT, columns = COLUMNS;
    if (!this.floor.length && rows <= 512) {
      let right = LEFT + COLUMNS - 1;
      for (const { at, reach } of this.lamps) {
        left = Math.min(left, Math.floor(at.x - reach));
        right = Math.max(right, Math.ceil(at.x + reach));
      }
      columns = Math.min(COLUMNS * 8, right - left + 1);
    }
    const wide = columns * LAYERS, light = new Float32Array(wide * rows * 4), way = new Float32Array(wide * rows * 4);
    const floors = Float32Array.from({ length: rows }, (_, row) => this.floorAt(start + row)), middles = Float32Array.from({ length: rows }, (_, row) => this.middleAt(start + row));
    const of = `${start} ${rows} ${left} ${columns} ${this.lamps.map(({ at, colour, power, reach }) => [at.x, at.y, at.z, colour.r, colour.g, colour.b, power, reach].map(v => v.toFixed(3)).join()).join(' ')} ${floors.join()} ${middles.join()}`, last = GroveLight.last;
    if (last?.of === of) { this.free(); this.uniforms.uGroveLight.value = last.light.clone(); this.uniforms.uGroveWay.value = last.way.clone(); this.uniforms.uGrovePlan.value.copy(last.plan); return; }
    for (const { at, colour, power, reach } of this.lamps) {
      const s0 = Math.max(0, Math.ceil(-at.z - reach - start)), s1 = Math.min(rows - 1, Math.floor(-at.z + reach - start)), bright = brightness(colour);
      for (let row = s0; row <= s1; row++) for (let layer = 0, edge = middles[row] + left, x0 = Math.max(0, Math.ceil(at.x - reach - edge)), x1 = Math.min(columns - 1, Math.floor(at.x + reach - edge)); layer < LAYERS; layer++) {
        const dy = at.y - floors[row] - lift(layer), dz = at.z + start + row, flat = dy * dy + dz * dz;
        if (flat >= reach * reach) continue;
        for (let column = x0; column <= x1; column++) {
          const dx = at.x - edge - column, r = Math.sqrt(flat + dx * dx); if (r >= reach) continue;
          const much = power * comes(r, reach), i = (row * wide + layer * columns + column) * 4, k = much * bright / Math.max(r, .2);
          light[i] += much * colour.r; light[i + 1] += much * colour.g; light[i + 2] += much * colour.b;
          way[i] += k * dx; way[i + 1] += k * dy; way[i + 2] += k * dz; way[i + 3] += much * bright;
        }
      }
    }
    for (let i = 0; i < way.length; i += 4) { const all = way[i + 3] || 1; way[i] /= all; way[i + 1] /= all; way[i + 2] /= all; }
    // (what is left over of the two textures holds the height of the floor, and where the middle of the road lies)
    for (let row = 0; row < rows; row++) for (let i = 0; i < wide; i++) { light[(row * wide + i) * 4 + 3] = floors[row]; way[(row * wide + i) * 4 + 3] = middles[row]; }
    this.free();
    this.uniforms.uGroveLight.value = half(light, wide, rows, 'Light over the course'); this.uniforms.uGroveWay.value = half(way, wide, rows, 'Where it comes from');
    this.uniforms.uGrovePlan.value.set(left, start, columns, rows);
    if (GroveLight.keep) GroveLight.last = { of, light: (this.uniforms.uGroveLight.value as THREE.DataTexture).clone(), way: (this.uniforms.uGroveWay.value as THREE.DataTexture).clone(), plan: this.uniforms.uGrovePlan.value.clone() };
  }

  /** Something went off here: for `long` seconds it lights what is about it. */
  flash(at: THREE.Vector3, power: number, long = .55, colour: THREE.ColorRepresentation = '#ffb066', reach = 26): void {
    // The slot that has least left to show.
    let slot = 0; for (let i = 1; i < FLASHES; i++) if (this.left(i) < this.left(slot)) slot = i;
    if (this.left(slot) > power) return;
    Object.assign(this.flashes[slot], { age: 0, long, power });
    this.uniforms.uGroveMoving.value[MOVING - FLASHES + slot].set(at.x, at.y + 1.2, at.z, power);
    const c = _colour.set(colour); this.uniforms.uGroveMovingTint.value[MOVING - FLASHES + slot].set(c.r, c.g, c.b, reach);
  }
  private left(slot: number): number { const { age, long, power } = this.flashes[slot]; return age >= long ? 0 : power * (1 - age / long) ** 2; }
  /** One of the lights that move: 0 is the player's, 1 hangs over the sheet he reads, 2 burns on the lost load, 3 and 4 are the big lamps. */
  moving(slot: number, at: THREE.Vector3, power: number, colour: THREE.ColorRepresentation, reach: number): void {
    this.uniforms.uGroveMoving.value[slot].set(at.x, at.y, at.z, power); const c = _colour.set(colour); this.uniforms.uGroveMovingTint.value[slot].set(c.r, c.g, c.b, reach);
  }

  /** Called for every picture. `feet`: where the player is. */
  view(time: number, camera: THREE.Camera, feet?: THREE.Vector3, inspect = false): void {
    if (this.baked !== this.lamps.length) this.bake();
    const dt = THREE.MathUtils.clamp(time - this.then, 0, .1), { uGroveTime, uGroveDay, uGroveFeet, uGroveMoving, uGroveGlint, uGroveGlintTint } = this.uniforms; this.then = time;
    uGroveTime.value = time; uGroveDay.value = inspect ? 1 : 0;
    this.flashes.forEach((flash, i) => { flash.age += dt; uGroveMoving.value[MOVING - FLASHES + i].w = this.left(i); });
    if (feet) uGroveFeet.value.set(feet.x, feet.y, feet.z, 1);
    // The lamps that wet ground gives back: the strongest of those that are near, and in the picture.
    camera.getWorldPosition(_eye); camera.getWorldDirection(_way);
    const best = this.best, much = this.much; let n = 0;
    for (const lamp of this.lamps) {
      const r = lamp.at.distanceTo(_eye); if (!lamp.seen || r > 70 || _p.subVectors(lamp.at, _eye).dot(_way) < -2) continue;
      const m = brightness(lamp.colour) * lamp.power / (1 + (r / 14) ** 2); if (n === GLINTS && m <= much[n - 1]) continue;
      let i = n < GLINTS ? n++ : n - 1; while (i > 0 && much[i - 1] < m) { much[i] = much[i - 1]; best[i] = best[i - 1]; i--; }
      much[i] = m; best[i] = lamp;
    }
    for (let i = 0; i < GLINTS; i++) { const lamp = best[i]; if (i < n) { uGroveGlint.value[i].set(lamp.at.x, lamp.at.y, lamp.at.z, lamp.power); uGroveGlintTint.value[i].copy(lamp.colour); } else uGroveGlint.value[i].w = 0; }
  }
  /** The lamps that light a place most: those the engine's own lights should stand in for. */
  strongest(p: THREE.Vector3, count: number, out: Lamp[]): Lamp[] {
    out.length = 0;
    const much = (lamp: Lamp): number => brightness(lamp.colour) * lamp.power * comes(lamp.at.distanceTo(p), 34);
    for (const lamp of this.lamps) {
      const m = much(lamp); if (m <= 0 || out.length === count && m <= much(out[count - 1])) continue;
      let i = out.length; while (i > 0 && much(out[i - 1]) < m) i--;
      out.splice(i, 0, lamp); if (out.length > count) out.length = count;
    }
    return out;
  }
  private free(): void { this.uniforms.uGroveLight.value.dispose(); this.uniforms.uGroveWay.value.dispose(); }
  dispose(): void { this.free(); this.lamps.length = this.floor.length = 0; }
}
const UP = new THREE.Vector3(0, 1, 0), _way = new THREE.Vector3(), _p = new THREE.Vector3(), _eye = new THREE.Vector3(), _colour = new THREE.Color();

function half(data: Float32Array, wide: number, high: number, name: string): THREE.DataTexture {
  const out = new Uint16Array(data.length); for (let i = 0; i < data.length; i++) out[i] = THREE.DataUtils.toHalfFloat(THREE.MathUtils.clamp(data[i], -65000, 65000));
  const texture = new THREE.DataTexture(out, wide, high, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.name = name; texture.magFilter = texture.minFilter = THREE.LinearFilter; texture.generateMipmaps = false; texture.needsUpdate = true;
  return texture;
}
function blank(): THREE.DataTexture { return half(new Float32Array(4), 1, 1, 'No light yet'); }

// ------------------------------------------------------------------------------------------------------ in the shader
/** `groveLight(place, normal)`: all the light that falls there. With GROVE_LEAF a thing is thin, and shines from behind as well. */
const LIGHT = `
uniform sampler2D uGroveLight; uniform sampler2D uGroveWay; uniform vec4 uGrovePlan; uniform float uGroveTime; uniform float uGroveDay;
uniform vec4 uGroveMoving[${MOVING}]; uniform vec4 uGroveMovingTint[${MOVING}]; uniform vec4 uGroveFeet;
varying vec3 vGroveWorld;
#ifdef GROVE_LEAF
vec3 groveTurned(float facing) { return facing > 0. ? vec3(facing) : -facing * vec3(.62, .60, .22); }
#else
vec3 groveTurned(float facing) { return vec3(max(0., facing)); }
#endif
vec3 groveLight(vec3 p, vec3 n) {
  float along = (-p.z - uGrovePlan.y + .5) / uGrovePlan.w, across = clamp(p.x - texture2D(uGroveWay, vec2(.5, along)).a - uGrovePlan.x + .5, .5, uGrovePlan.z - .5), wide = uGrovePlan.z * ${LAYERS.toFixed(1)};
  float over = max(0., p.y - texture2D(uGroveLight, vec2(across / wide, along)).a);
  float layer = min((sqrt(1.1025 + 1.4 * over) - 1.05) / .7, ${(LAYERS - 1.001).toFixed(3)}), low = floor(layer), k = layer - low;
  vec2 a = vec2((across + low * uGrovePlan.z) / wide, along), b = vec2((across + (low + 1.) * uGrovePlan.z) / wide, along);
  vec3 light = mix(texture2D(uGroveLight, a).rgb, texture2D(uGroveLight, b).rgb, k), way = mix(texture2D(uGroveWay, a).xyz, texture2D(uGroveWay, b).xyz, k);
  // One lamp: as it stands to it. Many, from all sides: a quarter of them, whichever way it is turned.
  float sure = min(1., length(way));
  light *= .25 * (1. - sure) + groveTurned(.86 * dot(n, way) + .14 * sure);
  light *= 1. + .045 * sin(uGroveTime * 9.1 + p.z * .31) + .03 * sin(uGroveTime * 14.3 - p.z * .17 + p.x * .4);
  for (int i = 0; i < ${MOVING}; i++) if (uGroveMoving[i].w > .001) {
    vec3 d = uGroveMoving[i].xyz - p; float r = length(d), left = clamp(1. - pow(r / uGroveMovingTint[i].w, 4.), 0., 1.);
    light += uGroveMovingTint[i].rgb * uGroveMoving[i].w * left * left / pow(max(r, ${NEAREST}), ${LAMP_DECAY.toFixed(1)}) * groveTurned(dot(n, d / max(r, .01)));
  }
  // The night closes behind him: what lies nearest to the lens is nothing he needs, and the foot of the picture stays black.
  light *= 1. - .76 * smoothstep(1.1, 6.2, p.z - uGroveFeet.z) * uGroveFeet.w;
  // The dark under him, on whatever is there to come down on.
  float under = smoothstep(.66, .2, length(p.xz - uGroveFeet.xz)) * step(p.y, uGroveFeet.y + .35) * step(uGroveFeet.y - 14., p.y) * smoothstep(.35, .75, n.y) * uGroveFeet.w;
  return light * (1. - .72 * under) + uGroveDay * vec3(1.5, 1.6, 1.7) * (.62 + .38 * n.y);
}
`;
/** Wet ground: each lamp stands in it as a long streak toward the eye. `rough` is how far it runs, 0 a mirror. */
export const GLINT = `
uniform vec4 uGroveGlint[${GLINTS}]; uniform vec3 uGroveGlintTint[${GLINTS}];
vec3 groveGlint(vec3 p, vec3 n, float rough) {
  vec3 v = normalize(cameraPosition - p), out3 = vec3(0.), away = normalize(vec3(-v.x, 0., -v.z) + 1e-5), side = vec3(-away.z, 0., away.x);
  float longer = mix(.05, .42, rough), thin = mix(.016, .075, rough);
  for (int i = 0; i < ${GLINTS}; i++) if (uGroveGlint[i].w > .001) {
    vec3 d = uGroveGlint[i].xyz - p; float r = length(d); vec3 h = normalize(d / r + v); float up = max(.05, dot(h, n)), a = dot(h, away) / longer, b = dot(h, side) / thin;
    out3 += uGroveGlintTint[i] * uGroveGlint[i].w * exp(-(a * a + b * b) / (up * up)) * clamp(1. - r / 46., 0., 1.) / (1. + r * .22);
  }
  return out3 * (.05 + .95 * pow(1. - max(0., dot(v, n)), 3.));
}
`;

const POINTS = ((): string => {
  const chunk = THREE.ShaderChunk.lights_fragment_begin, from = chunk.indexOf('#if ( NUM_POINT_LIGHTS > 0 )'), to = chunk.indexOf('#if ( NUM_SPOT_LIGHTS > 0 )');
  if (from < 0 || to < from) throw new Error('The lights of three.js are written otherwise than the grove expects: see lamplight.ts');
  return chunk.slice(0, from) + chunk.slice(to);
})();
/** Hangs the light into a Lambert material's shader, in place of the scene's own point lights. */
export function lampLit(shader: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }, light: GroveLight): void {
  Object.assign(shader.uniforms, light.uniforms);
  shader.vertexShader = `varying vec3 vGroveWorld;\n${shader.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
    {
      vec4 groveAt = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
      groveAt = instanceMatrix * groveAt;
      #endif
      vGroveWorld = (modelMatrix * groveAt).xyz;
    }`);
  shader.fragmentShader = `${LIGHT}\n${shader.fragmentShader}`.replace('#include <lights_fragment_begin>', POINTS).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    vec3 groveNormal = inverseTransformDirection(normal, viewMatrix);
    reflectedLight.directDiffuse += groveLight(vGroveWorld, groveNormal) * BRDF_Lambert(diffuseColor.rgb);`);
}
