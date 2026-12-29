import * as THREE from 'three';
import { Dice } from './model';
import { GLINT, lampLit, type GroveLight } from './lamplight';

/** The earth of the grove, painted by the shader: no picture is read for it, and none is drawn but one small tile of marks.
 *
 * A mesh with `tex: 'grove-earth'` says at each corner what lies there, in its `uvs`: how much is grown over (0..1), and what
 * is under it (UNDERFOOT). The shader finds the edge between them, so it is as sharp as a tuft of grass however far apart
 * the corners are. It is lit by the grove's own lamps (lamplight.ts), and where it is wet they stand in it as streaks.
 *
 * There is no print on it, no sign and no line: it is earth, water and road. What tells the way hangs beside it. */
export const GROVE_EARTH = 'grove-earth';
/** A mesh of the level's own that is lit as the grove is: its colours are in its corners. */
export const GROVE_PAINTED = 'grove-painted';
/** The old road, trodden mud, fresh red earth, the soil of a bank, the floor of the jungle, a flooded paddy. In this order: from
 * corner to corner the number runs through what lies between, and what lies side by side on the ground does so here. */
export const UNDERFOOT = { street: 0, path: 1, dug: 2, soil: 3, jungle: 4, water: 6 } as const;

/** Metres that one tile of marks covers, and its size. */
const TILE = 4, SIZE = 512;

/** Marks in three layers, 128 where there are none. Red: grit, crumbs with a lit and a shaded side, scratches. Green: blades of
 * grass. Blue: slow blotches. The tile has no edge in either direction. */
export function groveEarthMarks(): THREE.DataTexture {
  const n = SIZE * SIZE, grit = new Float32Array(n), grass = new Float32Array(n), dice = new Dice(20261229);
  const wrap = (v: number): number => ((v % SIZE) + SIZE) % SIZE;
  /** Paints within `reach` of a point: `mark` gives what is added there, or what is laid over it if `over` says how much. */
  const stamp = (layer: Float32Array, x: number, y: number, reach: number, mark: (dx: number, dy: number) => number, over?: (dx: number, dy: number) => number): void => {
    const r = Math.ceil(reach);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const at = wrap(Math.floor(y) + j) * SIZE + wrap(Math.floor(x) + i), k = over ? over(i, j) : 1;
      if (k > 0) layer[at] = over ? layer[at] * (1 - k) + mark(i, j) * k : layer[at] + mark(i, j);
    }
  };
  const step = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Trodden and rained on: broad dabs, lighter and darker, with an edge to them.
  for (let i = 0; i < 230; i++) {
    const r = dice.range(9, 36), flat = dice.range(.45, .9), turn = dice.range(0, 3.14), c = Math.cos(turn), s = Math.sin(turn), by = dice.range(-.2, .2);
    stamp(grit, dice.range(0, SIZE), dice.range(0, SIZE), r, (dx, dy) => by * step(1, .72, Math.hypot(dx * c + dy * s, (dy * c - dx * s) / flat) / r));
  }
  for (let i = 0; i < 90; i++) { // a heel, a wheel, a dragged box
    const long = dice.range(14, 46), turn = dice.range(-.5, .5) + 1.57, c = Math.cos(turn), s = Math.sin(turn), x = dice.range(0, SIZE), y = dice.range(0, SIZE), by = -dice.range(.12, .26);
    for (let k = 0; k < long; k++) stamp(grit, x + c * k, y + s * k, 1.5, (dx, dy) => by * .5 * step(1.7, .4, Math.hypot(dx, dy)) * Math.sin(k / long * Math.PI));
  }
  for (let i = 0; i < 620; i++) { // crumbs, and now and then a stone: pale to the moon, dark on the other side
    const stone = i % 14 === 0, r = stone ? dice.range(5, 9.5) : dice.range(1.6, 4), tone = stone ? dice.range(.12, .3) : dice.range(-.12, .2), flat = dice.range(.7, 1);
    stamp(grit, dice.range(0, SIZE), dice.range(0, SIZE), r + 3, (dx, dy) => { const d = Math.hypot(dx, dy / flat) / r; return d < 1 ? tone - (dx + dy) / r * .3 : -.4; }, (dx, dy) => { const d = Math.hypot(dx, dy / flat) / r, under = Math.hypot(dx - r * .3, dy / flat - r * .35) / r; return Math.max(step(1.08, .9, d), .55 * step(1.2, .6, under)); });
  }
  // Grass: short strokes, dark at the root and pale at the tip, most of them leaning one way.
  for (let i = 0; i < 2300; i++) {
    const long = dice.range(11, 27), lean = dice.range(-.75, .75), x = dice.range(0, SIZE), y = dice.range(0, SIZE), wide = dice.range(1.3, 2.7), tone = dice.range(-.25, .3);
    for (let k = 0; k <= long; k += .8) {
      const t = k / long, w = wide * (1 - t * .8), px = x + Math.sin(lean) * k + lean * t * t * 6, py = y - Math.cos(lean) * k;
      stamp(grass, px, py, w + 1, () => tone - .42 + .85 * t, (dx, dy) => step(w + .8, w - .4, Math.hypot(dx, dy)));
    }
  }
  const data = new Uint8Array(n * 4), byte = (v: number): number => Math.max(0, Math.min(255, Math.round(128 + v * 127)));
  // Blotches: noise on three lattices that close on themselves.
  const lattices = [[5, .5], [11, .3], [23, .2]].map(([cells, loud]) => ({ cells, loud, at: Float32Array.from({ length: cells * cells }, () => dice.range(-1, 1)) }));
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    let blotch = 0;
    for (const { cells, loud, at } of lattices) {
      const u = x / SIZE * cells, v = y / SIZE * cells, i = Math.floor(u), j = Math.floor(v), s = step(0, 1, u - i), t = step(0, 1, v - j), i1 = (i + 1) % cells, j1 = (j + 1) % cells;
      blotch += loud * ((at[j * cells + i] * (1 - s) + at[j * cells + i1] * s) * (1 - t) + (at[j1 * cells + i] * (1 - s) + at[j1 * cells + i1] * s) * t);
    }
    const at = y * SIZE + x; data[at * 4] = byte(grit[at]); data[at * 4 + 1] = byte(grass[at]); data[at * 4 + 2] = byte(blotch); data[at * 4 + 3] = 255;
  }
  const marks = new THREE.DataTexture(data, SIZE, SIZE);
  marks.name = 'Marks in the earth'; marks.wrapS = marks.wrapT = THREE.RepeatWrapping;
  marks.magFilter = THREE.LinearFilter; marks.minFilter = THREE.LinearMipmapLinearFilter; marks.generateMipmaps = true; marks.anisotropy = 8; marks.needsUpdate = true;
  return marks;
}

const glsl = (hex: string): string => `vec3(${new THREE.Color(hex).toArray().map(v => v.toFixed(4)).join(',')})`;

/** What the ground is drawn with. */
export function groveEarthMaterial(marks: THREE.Texture, light: GroveLight): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = shader => {
    lampLit(shader, light);
    shader.uniforms.uMarks = { value: marks };
    shader.vertexShader = `varying vec2 vGroveGround;\n${shader.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\n  vGroveGround = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `uniform sampler2D uMarks; varying vec2 vGroveGround;
      ${GLINT}
      void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
      vec2 place = vGroveWorld.xz;
      vec3 close = texture2D(uMarks, place / ${TILE.toFixed(1)}).rgb * 2. - 1.;
      vec3 wide = texture2D(uMarks, place.yx / ${(TILE * 4.7).toFixed(1)} + .31).rgb * 2. - 1.;
      float under = clamp(vGroveGround.y, 0., 6.);
      // (where one gives way to the other on a line, nothing lies between them: no thread of red earth along the edge of a lane)
      if (under > 1. && under < 3. && fwidth(vGroveGround.y) > 7. * (fwidth(vGroveWorld.x) + fwidth(vGroveWorld.z))) under = under < 2. ? 1. : 3.;
      float green = vGroveGround.x + close.g * .2 + close.b * .24;
      float water = smoothstep(5.05, 5.35, under), ragged = .5 + .62 * wide.b + .3 * close.b + .16 * close.r, street = under > 1.02 ? 0. : 1. - smoothstep(ragged - .05, ragged + .05, under), mud = 1. - smoothstep(1.3, 1.7, under);
      // Mud, trodden hard, with water standing where it dips; earth just dug, red; the soil of a bank; the floor of the jungle.
      vec3 path = mix(${glsl('#5c4a33')}, ${glsl('#2d2218')}, clamp(.42 + .5 * wide.b - .62 * close.r, 0., 1.));
      vec3 dug = mix(${glsl('#74432a')}, ${glsl('#341d12')}, clamp(.44 + .4 * wide.b - .8 * close.r, 0., 1.));
      vec3 soil = mix(${glsl('#5b4531')}, ${glsl('#2a1f16')}, clamp(.5 + .4 * wide.b - .55 * close.r, 0., 1.));
      vec3 jungle = mix(${glsl('#4a4222')}, ${glsl('#1f2413')}, clamp(.5 + .5 * wide.b - .5 * close.g, 0., 1.));
      vec3 ground = under < 2. ? mix(path, dug, 1. - mud) : under < 3. ? mix(dug, soil, under - 2.) : mix(soil, jungle, clamp(under - 3., 0., 1.));
      float puddle = smoothstep(.2, .34, wide.b + .22 * close.b - .1 * close.r) * mud * (1. - smoothstep(.2, .5, vGroveGround.x));
      ground = mix(ground, ${glsl('#19140e')}, .8 * puddle);
      // A flooded paddy: black water, and the green dust that floats on it.
      float weed = smoothstep(.28, .5, wide.b + .5 * close.g);
      ground = mix(ground, mix(${glsl('#0c1310')}, ${glsl('#46632a')}, .75 * weed), water);
      // The road: patched, cracked, oily.
      float seam = smoothstep(.05, .0, abs(wide.r + .3 * close.b)) * .5;
      ground = mix(ground, mix(${glsl('#3d3e40')}, ${glsl('#1f2021')}, clamp(.5 + .6 * wide.b - .3 * close.r + seam, 0., 1.)), street);
      ground *= 1. - .34 * smoothstep(.12, .46, green);
      ground = mix(ground, mix(${glsl('#1b2a12')}, ${glsl('#3d5a22')}, clamp(.34 + .6 * wide.b + .5 * close.g, 0., 1.)), smoothstep(.42, .54, green));
      diffuseColor.rgb *= ground;`).replace('#include <opaque_fragment>', `
      {
        float wet = max(max(water * (1. - .75 * weed), street * (.16 + .5 * smoothstep(-.12, .3, wide.b + .3 * close.b))), max(.7 * puddle, .05 * mud)) * (1. - smoothstep(.3, .5, green));
        if (wet > .01) {
          vec2 stir = water * .035 * vec2(sin(place.x * 2.1 + uGroveTime * .9 + 1.7 * sin(place.y * .7)), sin(place.y * 2.6 - uGroveTime * .7)) + (.05 + .13 * street) * vec2(close.r + .4 * wide.r, close.b) * (1. - .7 * water);
          // (the ground right before the lens stays dark: the bottom of the picture is its darkest part)
          outgoingLight += .7 * wet * smoothstep(5., 19., distance(cameraPosition, vGroveWorld)) * groveGlint(vGroveWorld, normalize(vec3(groveNormal.x + stir.x, groveNormal.y, groveNormal.z + stir.y)), water > .5 ? .22 : street > .5 ? .55 : puddle > .3 ? .35 : 1.);
        }
      }
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'grove-earth-v5';
  return material;
}
