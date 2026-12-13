import * as THREE from 'three';

// Reconstruct the point on the view ray at the rider's depth. gl_FragCoord.w
// is reciprocal eye depth for a perspective camera. This works after skinning,
// instancing and custom vertex motion, including a whole park in one mesh.
const aperture = /* glsl */ `
uniform vec3 uRiderView, uRiderSpan;
uniform vec4 uViewRay, uRidePlane;
void clearRiderView() {
  if (uRiderView.z >= 0.) return;
  float depth = 1. / gl_FragCoord.w;
  float ahead = -uRiderView.z - depth;
  if (ahead <= .45) return;
  vec2 ray = gl_FragCoord.xy * uViewRay.xy + uViewRay.zw;
  // Follow the projected body from feet to head, even while leaning into
  // a bank. Leave more space around him when a wall fills the frame.
  vec2 delta = -uRiderView.z * ray - uRiderView.xy;
  float along = dot(delta, uRiderSpan.xy) * uRiderSpan.z;
  delta -= uRiderSpan.xy * clamp(along, -1., 1.);
  // Near his shoes keep the lip of a step he has just rolled off.
  // A wall farther in front still opens across the whole board.
  float width = mix(.78, .4, smoothstep(.65, 1.25, along));
  float radius = mix(width, 2.1, smoothstep(.37, .8, ahead / -uRiderView.z));
  float r2 = dot(delta, delta) / (radius * radius);
  if (r2 >= 1.25) return;
  // A steep surface can pass between the eye and the lower edge of
  // the window. Keep the ground under the wheels intact.
  float height = dot(uRidePlane, vec4(ray * depth, -depth, 1.));
  float fade = smoothstep(.45, .9, ahead) * smoothstep(.12, .32, abs(height)) * (1. - smoothstep(.7, 1.25, r2));
  float threshold = fract(dot(floor(gl_FragCoord.xy), vec2(.25, .5625)));
  if (fade > threshold) discard;
}
`;

/** A single, shared foreground window in the regular scenery draws. Only
 * level meshes in the player's view participate. Preserve the previous
 * shader hooks and bind on first draw so streamed assets work as well. */
export class CameraForeground {
  private readonly bound = new WeakSet<THREE.Material>();
  private readonly centre = new THREE.Vector3();
  private readonly base = new THREE.Vector3();
  private readonly span = new THREE.Vector3();
  private readonly off = new THREE.Vector3();
  private readonly rider = {value: this.off};
  private readonly plane = new THREE.Vector4();
  private readonly normal = new THREE.Vector3();
  private readonly ray = new THREE.Vector4();
  private readonly viewport = new THREE.Vector4();
  private camera: THREE.PerspectiveCamera | null = null;
  private root: THREE.Object3D | null = null;
  private target: THREE.WebGLRenderTarget | null | undefined;

  constructor(renderer: THREE.WebGLRenderer) {
    const draw = renderer.renderBufferDirect;
    renderer.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
      if (this.camera) {
        if (camera === this.camera) {
          this.rider.value = this.centre;
          // A post or water pass can use a different viewport on the same lens.
          const target = renderer.getRenderTarget();
          if (target !== this.target) {
            this.target = target;
            const v = renderer.getCurrentViewport(this.viewport), p = camera.projectionMatrix.elements;
            this.ray.set(2 / (v.z * p[0]), 2 / (v.w * p[5]),
              (p[8] - 1 - 2 * v.x / v.z) / p[0], (p[9] - 1 - 2 * v.y / v.w) / p[5]);
          }
          if (!this.bound.has(material) && (object as THREE.Mesh).isMesh && material.depthTest) {
            let parent = object.parent;
            while (parent && parent !== this.root) parent = parent.parent;
            if (parent) this.bind(material);
          }
        } else this.rider.value = this.off;
      }
      draw.call(renderer, camera, scene, geometry, material, object, group);
    };
  }

  /** Include the window when the level precompiles its scene. */
  prepare(root: THREE.Object3D): void {
    root.traverse(object => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (material.depthTest && !this.bound.has(material)) this.bind(material);
      }
    });
  }

  begin(camera: THREE.PerspectiveCamera, root: THREE.Object3D, feet: THREE.Vector3,
    support: Readonly<THREE.Vector3> | null, head?: Readonly<THREE.Vector3> | null): void {
    camera.updateMatrixWorld();
    const base = this.base.copy(feet).applyMatrix4(camera.matrixWorldInverse);
    if (support) {
      const n = this.normal.copy(support).transformDirection(camera.matrixWorldInverse);
      this.plane.set(n.x, n.y, n.z, -n.dot(base));
    } else this.plane.set(0, 0, 0, 1);

    const centre = this.centre.copy(feet);
    if (head) centre.lerp(head, .5);
    else centre.y += 1.4;
    centre.applyMatrix4(camera.matrixWorldInverse);
    if (centre.z >= -.1 || base.z >= -.1) return;
    // Project the feet onto the mid-body plane. Inset the two endpoints
    // to account for the rounded ends of the window.
    const scale = centre.z / base.z;
    const x = .77 * (base.x * scale - centre.x), y = .77 * (base.y * scale - centre.y);
    this.span.set(x, y, 1 / Math.max(.001, x * x + y * y));
    this.root = root;
    this.camera = camera;
  }

  end(): void {
    this.rider.value = this.off;
    this.camera = this.root = null;
    this.target = undefined;
  }

  private bind(material: THREE.Material): void {
    this.bound.add(material);
    // A material cloned for another lighting pass may inherit the hook.
    if (material.customProgramCacheKey().includes('|rider-window-v1')) return;
    const prior = material.onBeforeCompile, key = material.customProgramCacheKey;
    const rider = this.rider, span = this.span, ray = this.ray, plane = this.plane;
    material.onBeforeCompile = function(shader, renderer) {
      prior.call(this, shader, renderer);
      shader.uniforms.uRiderView = rider;
      shader.uniforms.uRiderSpan = {value: span};
      shader.uniforms.uViewRay = {value: ray};
      shader.uniforms.uRidePlane = {value: plane};
      if (shader.fragmentShader.includes('void clearRiderView(')) return;
      shader.fragmentShader = shader.fragmentShader.replace(/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/,
        aperture + '\n$&\n  clearRiderView();\n');
    };
    material.customProgramCacheKey = function() {
      const original = key === THREE.Material.prototype.customProgramCacheKey ? prior.toString() : key.call(this);
      return original + '|rider-window-v1';
    };
    material.needsUpdate = true;
  }
}
