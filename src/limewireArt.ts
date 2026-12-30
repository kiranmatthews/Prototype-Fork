import * as THREE from 'three';
import { createJungleAssetScope } from './jungleAssets';
import type { CustomComponent } from './level';
import { GROVE_GEAR } from './nightmareGrove/gear';
import { GROVE_GROWTH } from './nightmareGrove/undergrowth';
import type { Rail } from './rails';
import { driftwood } from './limewireLogs';

type Clock = { value: number };
const colours: Record<string, number[]> = {
  grovetaro: [0x261045, 0x8924bc, 0xff7699],
  grovebanana: [0x1e1543, 0x4636ae, 0xd173fb],
  grovefern: [0x21164b, 0x026a88, 0x50ffd0],
  groveshoot: [0x071535, 0x027c92, 0xc4fff2],
  grovereed: [0x16133f, 0xce2553, 0xffb933],
  grovelotus: [0x301342, 0x7c186f, 0xffad24],
  groverock: [0x152337, 0x314356, 0x506384],
};

export function hasWetlandTint(kind: string, variant = 0): boolean {
  return (kind === 'grovedrum' && variant === 0) || Object.hasOwnProperty.call(colours, kind);
}

// Retain the Grove kit's painted veins and facets. The species have distinct
// colours even at a distance, with the warmest paint on the flower tips.
function stain(geometry: THREE.BufferGeometry, kind: string, height: number): void {
  const p = geometry.getAttribute('position'), c = geometry.getAttribute('color');
  const [base, heart, tip] = colours[kind].map(n => new THREE.Color(n));
  const ink = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const h = THREE.MathUtils.clamp(p.getY(i) / height, 0, 1);
    const vein = Math.min(1, c.getY(i) * 2.2 + c.getX(i) * .7);
    const bloom = kind === 'grovelotus' && c.getX(i) > .38;
    ink.copy(base).lerp(heart, THREE.MathUtils.smoothstep(h + vein * .25, 0, .77));
    ink.lerp(tip, bloom ? 1 : THREE.MathUtils.smoothstep(h + vein * .18, .67, 1.09));
    ink.multiplyScalar(.63 + .82 * vein);
    c.setXYZ(i, ink.r, ink.g, ink.b);
  }
}

function spottedLeaves(clock: Clock) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.name = 'Limewire · spotted leaves';
  m.onBeforeCompile = shader => {
    shader.uniforms.lakeTime = clock;
    shader.vertexShader = 'varying vec3 vLeaf; attribute float aSway; uniform float lakeTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vLeaf = position;
      float phase = lakeTime * 1.45 + position.y * 1.1;
      #ifdef USE_BATCHING
        phase += batchingMatrix[3].x * .3 + batchingMatrix[3].z;
      #else
        phase += modelMatrix[3].x * .3 + modelMatrix[3].z;
      #endif
      transformed.xz += .53 * aSway * vec2(sin(phase), cos(.81 * phase));
    `);
    shader.fragmentShader = 'varying vec3 vLeaf;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      vec2 q = vec2(vLeaf.x * 1.3 + vLeaf.z, vLeaf.y - vLeaf.z * .68) * 4.4;
      q.x += .5 * q.y;
      float r = length(fract(q) - .5);
      float size = .12 + .068 * sin(floor(q.x)*13. + floor(q.y)*23.);
      float spots = (1. - smoothstep(size - .03, size + .03, r)) * smoothstep(.28,.8,vLeaf.y);
      spots *= 1. - smoothstep(.16,.57,length(fwidth(q)));
      vec3 c = diffuseColor.rgb;
      totalEmissiveRadiance += .17 * c + spots * smoothstep(.07,.18,c.b) * vec3(.31,.67,.26);
    `);
  };
  return m;
}

// Cylindrical screen print. The trefoil repeats around the rolled steel,
// including on the back, so it stays legible through the turns.
function wasteDrum() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.name = 'Limewire · hazardous waste';
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vTin;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vTin = position;
    `);
    shader.fragmentShader = 'varying vec3 vTin;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float a = atan(vTin.x, vTin.z), h = vTin.y;
      vec3 ink = vec3(.009,.006,.027), paint = vec3(1.,.54,.018);
      float end = abs(h - .525);
      float band = 1. - smoothstep(.046,.059,abs(end - .33));
      float hazard = smoothstep(-.18,.18,sin(a*16.+h*49.));
      paint = mix(paint, ink, max(band * hazard, smoothstep(.4,.425,end)));
      // Recessed caps, rolled lips and two ridges across the label.
      if (h > .998 && length(vTin.xz) < .321) paint = vec3(.14,.092,.095);
      if (h > 1.01 && length(vTin.xz) < .27) paint = ink;
      paint *= 1. - .27 * smoothstep(.32,.355,length(vTin.xz));
      vec2 b = vec2((fract(a*.477465+.5)-.5)*.704, h-.525);
      float r = length(b), aa = clamp(fwidth(r)*.55,.002,.022);
      float fan = smoothstep(-.11,.11,cos(3.*atan(b.x,b.y))) * smoothstep(.066-aa,.066+aa,r);
      float symbol = max(1.-smoothstep(.043-aa,.043+aa,r), fan * (1.-smoothstep(.172-aa,.172+aa,r)));
      symbol = max(symbol,1.-smoothstep(.009,.009+aa,abs(r-.206)));
      paint = mix(paint, ink, symbol);
      float spill = pow(max(0.,cos(a*5.+.28*sin(12.*a))), 19.) * (.24+.17*sin(a*3.-1.));
      float leak = smoothstep(.96,.98,h + spill + .021*sin(17.*a)) * smoothstep(.29,.32,length(vTin.xz));
      if (h > .998 && length(vTin.xz-vec2(.2,.06)) < .082) leak = 1.;
      diffuseColor.rgb = mix(paint, vec3(.37,1.,.005), leak);
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      totalEmissiveRadiance += (.22+.44*leak) * diffuseColor.rgb;
    `);
  };
  return m;
}

type Part = { geometry: THREE.BufferGeometry; material: THREE.Material };
function mark(m: THREE.Object3D) {
  m.userData.visualOnly = true;
  m.userData.solidSurface = 'none';
}

/** Store each full Grove shape once. In play, draw one batch per material
 * and cull each plant independently. Each editor placement stays pickable. */
export class LimewireArt {
  private readonly scope = createJungleAssetScope();
  private readonly shapes = new Map<string, Part[]>();
  private readonly batches = new Map<THREE.Material, Map<THREE.BufferGeometry, THREE.Matrix4[]>>();
  private readonly drawn: THREE.BatchedMesh[] = [];
  private readonly logs: Rail[] = [];
  private readonly leaves: THREE.MeshLambertMaterial;
  private readonly stems = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private readonly drum = wasteDrum();
  private disposed = false;
  ready: Promise<void> = Promise.resolve();

  constructor(private root: THREE.Group, private clock: Clock, private batch: boolean) {
    this.leaves = spottedLeaves(clock);
    this.stems.name = 'Limewire · stems and rocks';
  }

  plant(c: CustomComponent): void {
    const kind = c.dkind!, spec = GROVE_GROWTH[kind] ?? GROVE_GEAR[kind];
    const variant = (c.vr ?? 0) % spec.variants, key = kind + variant;
    let parts = this.shapes.get(key);
    if (!parts) {
      const { geometry, leaf } = spec.build(variant);
      parts = [];
      if (kind === 'grovedrum') parts.push({ geometry: geometry!, material: this.drum });
      else {
        if (geometry) {
          stain(geometry, kind, spec.size[1]);
          parts.push({ geometry, material: this.stems });
        }
        if (leaf) {
          stain(leaf, kind, spec.size[1]);
          parts.push({ geometry: leaf, material: this.leaves });
        }
      }
      this.shapes.set(key, parts);
    }
    const piece = new THREE.Group();
    piece.position.set(...c.p);
    piece.rotation.set(0, THREE.MathUtils.degToRad(c.yaw ?? 0), THREE.MathUtils.degToRad(c.amp ?? 0), 'YXZ');
    piece.scale.set(...(c.s ?? [1, 1, 1])).multiplyScalar(c.w ?? 1);
    if (this.batch) {
      piece.updateMatrix();
      for (const { geometry, material } of parts) {
        let shapes = this.batches.get(material);
        if (!shapes) this.batches.set(material, shapes = new Map());
        if (!shapes.has(geometry)) shapes.set(geometry, []);
        shapes.get(geometry)!.push(piece.matrix);
      }
    } else {
      piece.name = c.nm ?? spec.label;
      mark(piece);
      for (const { geometry, material } of parts) {
        const m = new THREE.Mesh(geometry, material);
        mark(m); piece.add(m);
      }
      this.root.add(piece);
    }
  }

  log(rail: Rail): void {
    rail.object.userData.driftwood = true;
    this.logs.push(rail);
  }

  flush(): void {
    for (const [material, shapes] of this.batches) {
      let instances = 0, vertices = 0;
      for (const [geometry, places] of shapes) {
        instances += places.length;
        vertices += geometry.getAttribute('position').count;
      }
      // Grove's join() has already expanded the triangle indices.
      const m = new THREE.BatchedMesh(instances, vertices, 0, material);
      for (const [geometry, places] of shapes) {
        const id = m.addGeometry(geometry);
        for (const matrix of places) m.setMatrixAt(m.addInstance(id), matrix);
        geometry.dispose();
      }
      m.name = material.name;
      m.sortObjects = false;
      m.perObjectFrustumCulled = true;
      mark(m);
      this.root.add(m);
      this.drawn.push(m);
    }
    this.batches.clear();
    this.shapes.clear();
    if (this.logs.length) {
      this.ready = this.scope.load('carvedlog').then(template => {
        if (!this.disposed) driftwood(this.logs, template, this.clock);
      }).catch(error => {
        // A failed fetch must leave the moving grind and its markers visible.
        if (!this.disposed && typeof window !== 'undefined') console.warn('Limewire log art unavailable', error);
      });
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const m of this.drawn) {
      m.removeFromParent();
      m.dispose();
      m.material.dispose();
    }
    this.scope.dispose();
    // Level releases the remaining geometry/materials in its normal traversal.
  }
}
