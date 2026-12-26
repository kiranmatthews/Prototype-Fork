import * as THREE from 'three';
import type { EnemyKind } from './types';

/** Two inks per role. Retain the painted light, dark, wear, pattern and neutral
 * areas of the provider texture. The primary ink follows the source hue and the
 * trim picks up the other painted areas. Values stay linear through lighting. */
type Ink = readonly [source: number, primary: number, trim: number];
const inks: Partial<Record<EnemyKind, Ink>> = {
  snapper:  [0xe21c28, 0x0095b6, 0xffb348],
  ironback: [0x18753b, 0x4365b4, 0xffab32],
  burrower: [0x8126bf, 0xff8c28, 0x6b284a],
  hunter:   [0xfba820, 0xe32943, 0x303da8],
  mortar:   [0xb6261b, 0x8bbc36, 0x8055bc],
  diver:    [0x9b54cc, 0xff9c19, 0x087997],
  sweeper:  [0xc58923, 0xec2568, 0x44e6ff],
  pouncer:  [0x71c020, 0xffc020, 0x1ac8d1],
};

export function paintEnemy(material: THREE.Material, kind: EnemyKind): void {
  const ink = inks[kind];
  if (!ink) return;
  const [key, primary, trim] = ink.map(hex => new THREE.Color(hex));
  const original = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.enemyCloth = { value: kind === 'hunter' };
    shader.uniforms.enemyKey = { value: key };
    shader.uniforms.enemyPrimary = { value: primary };
    shader.uniforms.enemyTrim = { value: trim };
    shader.fragmentShader = `uniform bool enemyCloth;
uniform vec3 enemyKey, enemyPrimary, enemyTrim;
${shader.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 pigment = diffuseColor.rgb;
      float peak = max(max(pigment.r, pigment.g), pigment.b);
      float base = min(min(pigment.r, pigment.g), pigment.b);
      float chroma = peak - base;
      vec3 hue = (pigment - base) / max(chroma, 0.0001);
      vec3 key = enemyKey - min(min(enemyKey.r, enemyKey.g), enemyKey.b);
      float mask = smoothstep(0.94, 0.999, dot(hue, normalize(key)) / max(length(hue), 0.01));
      vec3 dye = mix(enemyTrim, enemyPrimary, mask);
      float strength = smoothstep(0.08, 0.64, chroma / max(peak, 0.001));
      if (enemyCloth) {
        // Preserve the face, hair and skin. Pick out the woven sash, hem,
        // skirt and turquoise edging in their original painted channels.
        float sash = smoothstep(0.237, 0.315, hue.g) * smoothstep(0.77, 0.98, hue.r);
        float skirt = (1.0 - smoothstep(0.077, 0.145, hue.g)) *
          smoothstep(0.045, 0.11, peak) * smoothstep(0.93, 1.0, hue.r);
        float edging = smoothstep(0.63, 0.88, hue.b) * smoothstep(0.25, 0.49, hue.g);
        strength *= max(sash, max(skirt, edging));
        dye = mix(mix(enemyTrim, enemyPrimary, sash), vec3(1.0, 0.74, 0.09), edging);
      }
      float value = max(max(dye.r, dye.g), dye.b);
      vec3 painted = vec3(base) + dye * (chroma / sqrt(value));
      diffuseColor.rgb = mix(pigment, painted, strength);
    `);
  };
  // All eight treatments share one shader. Keep the imported maps immutable.
  material.customProgramCacheKey = () => cacheKey + '|enemy-ink-1';
}
