import * as THREE from 'three';
import type { CustomComponent } from './level';

/** The poison is drawn on the original pool and curtain meshes. Only the pit
 * beneath a pool owns a hit. Fixed vertices keep the surface on that plane,
 * even at the rims of the moving leaves. */
export function limeWaterMaterial(clock: { value: number }, c: CustomComponent): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({
    color: c.color ?? '#4aca29', vertexColors: !!c.colors,
    side: c.doubleSided === false ? THREE.FrontSide : THREE.DoubleSide,
    fog: c.fog !== false, opacity: c.opacity ?? 1, transparent: (c.opacity ?? 1) < 1,
  });
  material.userData.limeWater = true;
  material.name = 'Limewire · sulphur springs';
  material.customProgramCacheKey = () => 'lime-water-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.lakeTime = clock;
    const common = 'varying vec4 vLake; varying vec3 vLakeWorld;\n';
    shader.vertexShader = common + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vLakeWorld = (modelMatrix * vec4(position, 1.)).xyz;
      vLake = vec4(uv, abs(normal.y), position.y);
    `);
    shader.fragmentShader = common + `
      uniform float lakeTime;
      float lakeSeed(vec2 p) {
        vec3 a = fract(p.xyx * vec3(.1031, .103, .0973));
        a += dot(a, a.yzx + 33.33);
        return fract((a.x + a.y) * a.z);
      }
      // A bubble swells, shows a crescent of reflected light and bursts.
      // The outer ring expands after the cap has gone.
      float blister(vec2 p, float time) {
        vec2 cell = floor(p);
        float seed = lakeSeed(cell);
        vec2 d = fract(p) - .5 + .33 * (vec2(seed, fract(seed * 13.)) - .5);
        float age = fract(time * (.37 + .3 * seed) + seed * 7.);
        float radius = (.06 + .12 * seed) * smoothstep(.0, .64, age);
        radius += .15 * smoothstep(.64, 1., age);
        float r = length(d), aa = max(fwidth(r), .007);
        float rim = 1. - smoothstep(.012, .012 + aa, abs(r - radius));
        float glint = 1. - smoothstep(.0, radius * .42 + aa, length(d + radius * vec2(.35, .43)));
        float cap = 1. - smoothstep(radius - aa, radius + aa, r);
        return (rim * .68 + (.14 * cap + glint) * (1. - smoothstep(.55, .65, age))) *
          smoothstep(.08, .29, age) * (1. - smoothstep(.65, 1., age)) * smoothstep(.3, .54, seed);
      }

      vec3 limePool(vec3 tint, float t) {
        // The first coordinate follows the surveyed current through the bends.
        // The second is -1 at one bank and +1 at the other.
        vec2 p = vLakeWorld.xz;
        vec2 flow = vec2(vLake.x + t * 1.6, vLake.y * 11.);
        float curl = sin(flow.x * .48 + sin(flow.y * .63 - t * .44)) + sin(flow.y * 1.26 + t * .61);
        float band = sin(flow.y * 3.4 + curl * 1.62 + sin(flow.x * .86 - t * .35));
        float pool = sin(p.x * .52 + p.y * .32 + curl) * .5 + .5;
        float edge = smoothstep(.80, 1., abs(vLake.y) + .013 * curl);
        vec3 acid = mix(tint * vec3(.46,.56,.92), tint * vec3(1.9,1.17,.57),
                        .23 + .44 * pool + .19 * band + .14 * edge);
        float scum = smoothstep(.79,.89,band) * smoothstep(.54,.78,pool);
        float bubbles = blister(p * .6 + vec2(t * .1, .055 * curl), t);
        float film = smoothstep(.95,.99,edge + .045 * band);
        vec3 gleam = vec3(.81,1.,.13);
        return mix(acid, gleam, clamp(.33*scum + .80*bubbles + .7*film, 0., 1.));
      }

      vec3 limeFall(vec3 tint, float t) {
        // The exposed cut below a side-on pool darkens with depth.
        float y = vLakeWorld.y, u = vLake.x;
        if (vLake.w < -.01) {
          float lip = exp(vLake.w * .56);
          float motes = blister(vec2(u * .43, y * .39 - .24*t), t * .36);
          return mix(vec3(.011,.038,.053), tint, lip) +
            vec3(.035,.25,.008) * (motes * .42 + lip * lip * (.63 + .23*sin(2.6*u + t)));
        }
        // Two descending layers keep the strokes coherent on a long run.
        float flow = y + t * 6.25;
        float lane = u + .087*sin(flow * .61 + u * 1.86) + .15*cos(flow*.17 + u*.41);
        float ribbon = sin(lane * 2.65 + .6*sin(lane*3.62));
        float run = flow + 2.8*sin(lane*.79 + .45*t);
        float glint = smoothstep(.65,.94,sin(run*.79 + 3.*sin(lane))) * smoothstep(.24,.81,ribbon);
        float streak = smoothstep(.88,.99,sin(lane*8.6 + sin(run*.7))) * smoothstep(.26,.72,sin(y*.41+t*3.7));
        // Taper the painted strands into the body of the fall. The white
        // water collects at the foot of the full curtain.
        float taper = smoothstep(.0, .13, min(vLake.y,1.-vLake.y) + .022*ribbon);
        vec3 body = mix(vec3(.033,.36,.122), tint, taper);
        float froth = 1. - smoothstep(.0, 4., vLake.w + .39*sin(lane*3. + t*3.));
        vec3 spray = vec3(.62,1.,.24);
        return mix(body * (.81 + .18*ribbon + .18*glint), spray, .64*froth + .12*glint + .11*streak);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      if (vLake.z < .5) diffuseColor.rgb = limeFall(diffuseColor.rgb, lakeTime);
      else if (vLake.w < .015) diffuseColor.rgb = limePool(diffuseColor.rgb, lakeTime);
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * (vLake.z > .5 ? .27 : .16);
    `);
  };
  return material;
}
