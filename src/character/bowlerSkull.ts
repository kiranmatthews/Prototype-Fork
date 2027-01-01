import * as THREE from 'three';
import { createMeshyHead } from './meshyHead';
import { DEFAULT_CHARACTER_PROPORTIONS } from './settings';

type HeadMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

// The moon catches the edges of the distant limbs, especially during the
// second, dimmer stroke. This is surface lighting, with normal depth testing.
// Only the bowler's private material instances receive this treatment.
export function lightBowler(material: THREE.Material, light: THREE.Uniform<number>, silhouette = false): void {
  if (!(material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshLambertMaterial ||
      material instanceof THREE.MeshPhongMaterial)) return;
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.bowlerLight = light;
    shader.fragmentShader = 'uniform float bowlerLight;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
        float edge = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.7);
        float rim = edge * saturate(.55 + dot(normal, vec3(-.42,.61,0.)));
        outgoingLight += (vec3(.18, .31, .64) * rim + .092 * diffuseColor.rgb)
                       * bowlerLight * ${silhouette ? '.18' : '1.'};
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => key + (silhouette ? ':bowler-night' : ':bowler-moon');
}

/** Boneman's crowned skull, centred on the rolling axis. The source is one
 * rigid surface including both rows of teeth. Rotate the lower teeth about
 * the hinge behind the cheekbones, leaving the nose, brow and crown rigid.
 * Never add morphs or shader hooks to the player's shared resources. */
export class BowlerSkull {
  private readonly face = new THREE.Vector3();
  private readonly releaseFace = new THREE.Vector3();
  private readonly releaseRotation = new THREE.Quaternion();
  readonly mesh: HeadMesh;
  readonly impact = new THREE.Uniform(0);

  constructor(mesh: HeadMesh = createMeshyHead().mesh, light = new THREE.Uniform(.68)) {
    this.mesh = mesh;
    const geometry = mesh.geometry = mesh.geometry.clone();
    const p = geometry.getAttribute('position');
    const open = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
    const angle = Math.PI / 6, c = Math.cos(angle), s = Math.sin(angle);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const seam = .204 - .95 * x * x;
      const weight = (1 - THREE.MathUtils.smoothstep(y - seam, -.012, .009))
        * THREE.MathUtils.smoothstep(z, -.03, .16);
      const dy = y - .22, dz = z - .035;
      open.setXYZ(i, 0, (dy * (c - 1) - dz * s) * weight, (dy * s + dz * (c - 1)) * weight);
    }
    open.name = 'jaw';
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = [open];
    geometry.translate(0, -.5, 0);
    geometry.computeBoundingSphere();
    mesh.updateMorphTargets();
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.userData.visualOnly = true;
    const material = mesh.material = mesh.material.clone();
    material.fog = false;
    // The hinge stretches a narrow row of triangles between the teeth.
    // Their back faces form the inside of the mouth when the jaw opens.
    material.side = THREE.DoubleSide;
    material.name = 'Bowler • crowned skull';
    // Use the displaced lip line to shade the opening, including triangles
    // that bridge the hinge. The original amber pixels mask the two coals.
    material.onBeforeCompile = shader => {
      shader.uniforms.bowlerFace = { value: this.face };
      shader.uniforms.bowlerImpact = this.impact;
      shader.vertexShader = 'varying vec4 vSkull;\n' + shader.vertexShader.replace(
        '#include <morphtarget_vertex>', '#include <morphtarget_vertex>\n vSkull = vec4(position, transformed.y);');
      shader.fragmentShader = 'varying vec4 vSkull; uniform vec3 bowlerFace; uniform float bowlerImpact;\n' + shader.fragmentShader.replace(
        '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float curve = .95 * vSkull.x * vSkull.x;
        float lip = vSkull.w + .296 + curve;
        float gap = bowlerFace.x * (.5 * (vSkull.z - .035) - .134 * (.016 + curve));
        float bite = smoothstep(-.006, .006, min(-lip, lip + gap)) * smoothstep(.12, .205, vSkull.z);
        diffuseColor.rgb *= 1. - .998 * bite * smoothstep(.01, .17, bowlerFace.x);

        float eye = smoothstep(.33, .64, diffuseColor.r - 1.6 * diffuseColor.b)
                  * step(.09, vSkull.z) * (1. - step(.23, abs(vSkull.y)));
        float close = step(0., vSkull.x) * bowlerFace.y;
        float crease = abs(vSkull.y + .064 - .18 * (vSkull.x - .12));
        float lid = eye * smoothstep(.0, .12, close)
                  * smoothstep(-.008, .007, crease - .116 * (1. - close) + .008);
        totalEmissiveRadiance += diffuseColor.rgb * bowlerFace.z * (eye - lid);
        vec3 shell = vec3(.41,.316,.247) * (.055 + .945 * smoothstep(.004, .018, crease));
        diffuseColor.rgb = mix(diffuseColor.rgb, shell, lid);

        // The stroke at the door shines through the real eye sockets,
        // nose and teeth. Keep the crack of light on the surface as it turns.
        float flash = bowlerImpact * smoothstep(.02, .18, vSkull.z);
        float recess = 1. - smoothstep(.014, .11, dot(diffuseColor.rgb, vec3(.3, .59, .11)));
        float cavity = max(eye, recess * (1. - smoothstep(-.13, .08, vSkull.y)));
        totalEmissiveRadiance += flash * vec3(.52, .77, 1.) * (.29 + 6. * cavity);`).replace(
        '#include <tonemapping_fragment>', `
        float inside = gl_FrontFacing ? bite * smoothstep(.01, .17, bowlerFace.x) : 1.;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.004, .002, .006) + flash * vec3(1.5, 2.6, 3.), inside);
        #include <tonemapping_fragment>`);
    };
    material.customProgramCacheKey = () => 'bowler-skull-v3';
    lightBowler(material, light);
  }

  fit(radius: number): void {
    const { headWidth, headDepth } = DEFAULT_CHARACTER_PROPORTIONS;
    this.mesh.scale.set(headWidth, 1, headDepth).multiplyScalar(2 * radius);
  }

  /** Remember the last lit pose relative to the ball. The physics angle
   * is chosen to make the eyes face the road at specific stations. */
  holdFrom(held: BowlerSkull): void {
    const ball = this.mesh.parent;
    if (!ball) return;
    this.releaseRotation.copy(ball.getWorldQuaternion(new THREE.Quaternion())).invert()
      .multiply(held.mesh.getWorldQuaternion(new THREE.Quaternion()));
    this.releaseFace.copy(held.face);
  }

  // Spin out of the grip during flight. Rejoin the authored roll before
  // landing so the light on the road, the leap and the jam stay in sync.
  roll(flight: number): number {
    const free = THREE.MathUtils.smoothstep(flight, 0, .66);
    this.mesh.quaternion.identity().slerp(this.releaseRotation, 1 - free);
    return free;
  }

  pose(degrees: number, shutEye: number, heat: number, free = 1): void {
    this.face.set(THREE.MathUtils.clamp(degrees / 30, 0, 1), shutEye, heat);
    if (free < 1) this.face.lerp(this.releaseFace, 1 - free);
    this.mesh.morphTargetInfluences![0] = this.face.x;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** The level draws pairs of coals in the dark. Keep their cue, colours
 * and motion, but register the two equal halves about the centres of the
 * amber patches in the Meshy head. The next flash replaces them. */
export class BowlerEyes {
  readonly glow: THREE.Mesh;
  private readonly sockets = new THREE.Matrix4();
  private readonly rest: THREE.Matrix4;
  private readonly start = new THREE.Matrix4();
  private readonly inverse = new THREE.Matrix4();

  constructor(private readonly source: THREE.Mesh, home: { position: THREE.Vector3; quaternion: THREE.Quaternion }) {
    const attribute = source.geometry.getAttribute('position'), half = attribute.count / 2;
    const mean = (offset: number) => {
      const sum = new THREE.Vector3(), point = new THREE.Vector3();
      for (let i = offset; i < offset + half; ++i) sum.add(point.fromBufferAttribute(attribute, i));
      return sum.divideScalar(half);
    };
    const a = mean(0), b = mean(half), mid = a.clone().lerp(b, .5);
    const axis = b.sub(a), span = axis.length();
    this.sockets.compose(new THREE.Vector3(0, -.051, .18),
      new THREE.Quaternion().setFromUnitVectors(axis.normalize(), new THREE.Vector3(1, 0, 0)),
      new THREE.Vector3().setScalar(.311 / Math.max(span, .001)));
    this.sockets.multiply(new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z));
    this.rest = new THREE.Matrix4().compose(home.position, home.quaternion, source.scale).invert();
    const glow = this.glow = new THREE.Mesh(source.geometry, source.material);
    glow.name = source.name + ' (sockets)';
    glow.matrixAutoUpdate = false;
    glow.userData.visualOnly = glow.userData.noShadow = true;
    glow.raycast = () => {};
    source.layers.disableAll();
    source.add(glow);
  }

  follow(head: THREE.Mesh, opening = false): void {
    head.updateWorldMatrix(true, false);
    const { matrix } = this.glow;
    matrix.copy(head.matrixWorld);
    if (this.source.parent) {
      this.source.parent.updateWorldMatrix(true, false);
      matrix.premultiply(this.inverse.copy(this.source.parent.matrixWorld).invert());
    }
    matrix.premultiply(this.rest).multiply(this.sockets);
    if (opening) this.start.copy(matrix);
    this.glow.matrixWorldNeedsUpdate = true;
  }

  reset(): void {
    this.glow.matrix.copy(this.start);
    this.glow.matrixWorldNeedsUpdate = true;
  }
}
