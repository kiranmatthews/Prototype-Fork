import * as THREE from 'three';
import { Dice } from './model';

/** The earth of the grove, painted by the shader: no picture is read for it, and none is drawn but one small tile of marks.
 *
 * A mesh with `tex: 'grove-earth'` says at each corner what lies there, in its `uvs`: how much turf (0..1), and what is
 * under it (0 trodden path, 1 dug earth, 2 the soil of a bank, 3 the floor of the far wood). The shader finds the edge
 * between them, so it is as sharp as a tuft of grass however far apart the corners are. That matters here: pale ground is
 * safe and dark ground is mined, and the line between the two has to be a line. */
export const GROVE_EARTH = 'grove-earth';
export const UNDERFOOT = { path: 0, dug: 1, soil: 2, wood: 3 } as const;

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

/** What the ground is drawn with. It is lit, shadowed and fogged as everything else is. */
export function groveEarthMaterial(marks: THREE.Texture): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = shader => {
    shader.uniforms.uMarks = { value: marks };
    shader.vertexShader = `varying vec2 vGroveGround;\nvarying vec2 vGrovePlace;\n${shader.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\n  vGroveGround = uv;\n  vGrovePlace = (modelMatrix * vec4(transformed, 1.)).xz;');
    shader.fragmentShader = `uniform sampler2D uMarks;\nvarying vec2 vGroveGround;\nvarying vec2 vGrovePlace;\n${shader.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 close = texture2D(uMarks, vGrovePlace / ${TILE.toFixed(1)}).rgb * 2. - 1.;
      vec3 wide = texture2D(uMarks, vGrovePlace.yx / ${(TILE * 4.7).toFixed(1)} + .31).rgb * 2. - 1.;
      float under = clamp(vGroveGround.y, 0., 2.), turf = vGroveGround.x + close.g * .2 + close.b * .24;
      vec3 path = mix(${glsl('#d2b680')}, ${glsl('#a1865a')}, clamp(.36 + .55 * wide.b - .62 * close.r, 0., 1.));
      vec3 dug = mix(${glsl('#74523b')}, ${glsl('#42291d')}, clamp(.46 + .5 * wide.b - .8 * close.r, 0., 1.));
      vec3 soil = mix(${glsl('#5e4c3f')}, ${glsl('#322928')}, clamp(.5 + .4 * wide.b - .55 * close.r, 0., 1.));
      vec3 ground = under < 1. ? mix(path, dug, smoothstep(.3, .7, under)) : mix(dug, soil, under - 1.);
      vec3 green = mix(${glsl('#34503a')}, ${glsl('#6d8a50')}, clamp(.46 + .6 * wide.b + .42 * close.g, 0., 1.));
      ground *= 1. - .34 * smoothstep(.12, .46, turf);
      ground = mix(ground, green, smoothstep(.42, .54, turf));
      diffuseColor.rgb *= mix(ground, ${glsl('#2c3a34')}, clamp(vGroveGround.y - 2., 0., 1.));`);
  };
  material.customProgramCacheKey = () => 'grove-earth-v1';
  return material;
}
