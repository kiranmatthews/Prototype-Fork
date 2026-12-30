import * as THREE from 'three';
import type { Template } from './jungleAssets';
import { GROVE_GROWTH } from './nightmareGrove/undergrowth';
import type { Rail } from './rails';
import { BraidedRope } from './ropeGeometry';

// Two close turns at each take-off, two long loops between them. Preserve
// the metre marks on the original moving bars in both directions of travel.
function vine() {
  const wrap = new BraidedRope(48, .158, false);
  wrap.update((d, out) => {
    const t = d / wrap.len, angle = Math.PI * (12*t + 1);
    const x = t < 1/3 ? -3.46 + 2.85*t : t > 2/3 ? 3.46 - 2.85*(1-t) : (t-.5)*15.06;
    // The log flares at each cut. Lift the end coils clear of the bark.
    const flare = THREE.MathUtils.smoothstep(Math.abs(x), 1.6, 3.5);
    return out.set(x, -.5 + (.544 + .096*flare) * Math.cos(angle), (.659 + .04*flare) * Math.sin(angle));
  });
  const { geometry } = wrap.mesh;
  const p = geometry.getAttribute('position'), colour = new THREE.Color();
  const gold = new THREE.Color(0xffc126), green = new THREE.Color(0x59fe3c);
  const tint = new THREE.BufferAttribute(new Float32Array(p.count*3), 3);
  for (let i = 0; i < p.count; i++) {
    colour.copy(green).lerp(gold, THREE.MathUtils.smoothstep(Math.abs(p.getX(i)), 2.21, 2.67));
    tint.setXYZ(i, colour.r, colour.g, colour.b);
  }
  geometry.setAttribute('color', tint);
  const m = wrap.mesh.material as THREE.MeshLambertMaterial;
  m.vertexColors = true;
  m.color.setScalar(1.64);
  m.emissive.setHex(0x231e03);
  wrap.mesh.name = 'Limewire · climbing vine';
  return wrap.mesh;
}

function wake(clock: { value: number }) {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.name = 'Limewire · bow wave';
  m.onBeforeCompile = shader => {
    shader.uniforms.lakeTime = clock;
    shader.vertexShader = 'varying vec2 vWake;\n' + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vWake = position.xy;
    `);
    shader.fragmentShader = 'varying vec2 vWake; uniform float lakeTime;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float x = vWake.x, y = vWake.y;
      float foam = sin(x * 8. + sin(y * 13.) + lakeTime * 4.5);
      float r = length(vec2(max(abs(x)-3.14,0.), y)) + .065*foam;
      float edge = 1. - smoothstep(.76,1.16,r);
      float curl = smoothstep(.49,.66,r) * (.75+.25*sin(x*16. + 2.4*lakeTime));
      diffuseColor = vec4(mix(vec3(.013,.092,.053),vec3(.91,1.,.55),curl),.84*edge);
    `);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 2.5), m);
  mesh.rotation.x = -Math.PI/2;
  mesh.position.y = -.924;
  return mesh;
}

/** The existing log is normalised along X. The trunk crown meets the grind
 * at local y=0. Rail motion (including recycling) carries the entire group. */
export function driftwood(rails: Rail[], template: Template, clock: { value: number }) {
  const body = new THREE.Group();
  body.name = 'Limewire · vine-wrapped log';
  const bark = new THREE.MeshLambertMaterial({ map: template.map, color: 0xffc589, emissive: 0x291008 });
  const trunk = new THREE.Mesh(template.geometry, bark);
  trunk.scale.set(7.5, 1.38, 2.44);
  trunk.position.set(0,-1.125,.045);
  body.add(trunk, vine(), wake(clock));

  const leaf = GROVE_GROWTH.grovecreeper.build(2).leaf!;
  const ivy = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x025524, side: THREE.DoubleSide });
  ivy.color.setRGB(1.1, 2.75, .92);
  for (const side of [-1,1]) {
    const tuft = new THREE.Mesh(leaf, ivy);
    // Keep the highest leaf level with the vine so that the 5.5 cm bob
    // still clears the underside of the outlet, 36 cm above the grind.
    tuft.position.set(1.84*side, -.54, .53*side);
    tuft.rotation.set(.88*side, 0, .14*side, 'YZX');
    tuft.scale.set(.72,1.4,1.2);
    body.add(tuft);
  }
  body.traverse(o => {
    o.userData.visualOnly = true;
    o.userData.solidSurface = 'none';
    o.userData.edgeGrinding = false;
    if (o instanceof THREE.Mesh && o.material === bark) o.castShadow = o.receiveShadow = true;
    else o.userData.castShadow = false;
  });

  for (const rail of rails) {
    const log = body.clone(), [a,b] = rail.points;
    // The asset can finish loading after the current has already started.
    log.position.lerpVectors(a,b,.5).sub(rail.object.position);
    log.rotation.y = Math.atan2(a.z-b.z, b.x-a.x);
    log.scale.x = rail.totalLength / 7.5;
    rail.replaceFloatBody(log, 0xf7ffb3);
  }
}
