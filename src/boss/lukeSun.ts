import * as THREE from 'three';

const SIZE = 2048;

/** Depth from the sun, in island coordinates. The whole set moves together below
 * the deck, so a single exposure covers every camera, including the water mirror.
 * Plants cast at rest. Use their rest positions to receive the shade as they sway. */
export class LukeSun {
  private readonly camera = new THREE.OrthographicCamera(-151,151,136,-136,1,490);
  private readonly map = new THREE.WebGLRenderTarget(SIZE,SIZE, {
    depthTexture: new THREE.DepthTexture(SIZE,SIZE,THREE.UnsignedIntType),
    format: THREE.RedFormat,
  });
  private readonly transform = new THREE.Matrix4();
  readonly uniforms = {
    sunDepth: { value: this.map.depthTexture },
    sunVP: { value: this.transform },
  };
  private readonly restore = () => { this.exposed = false; };
  private exposed = false;
  private canvas?: HTMLCanvasElement;

  constructor() {
    const centre = new THREE.Vector3(0,0,-116);
    this.camera.position.set(-.686,.774,.498).normalize().multiplyScalar(250).add(centre);
    this.camera.lookAt(centre);
    this.camera.updateMatrixWorld();
    this.transform.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
      .multiply(this.camera.projectionMatrix).multiply(this.camera.matrixWorldInverse);
    const texture = this.map.depthTexture!;
    texture.compareFunction = THREE.LessEqualCompare;
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
  }

  expose(renderer: THREE.WebGLRenderer, islands: THREE.Group): void {
    if (this.exposed) return;
    this.exposed = true;
    this.canvas = renderer.domElement;
    this.canvas.addEventListener('webglcontextrestored',this.restore);
    const scene = new THREE.Scene();
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
    const rocks: THREE.InstancedMesh[] = [];
    for (const mesh of islands.children) {
      if (!(mesh instanceof THREE.InstancedMesh)) continue;
      const copy = new THREE.InstancedMesh(mesh.geometry,material,mesh.count);
      copy.instanceMatrix.copy(mesh.instanceMatrix);
      scene.add(copy);
      rocks.push(copy);
    }
    const previous = renderer.getRenderTarget();
    const xr = renderer.xr.enabled, shadows = renderer.shadowMap.autoUpdate;
    try {
      renderer.xr.enabled = renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(this.map);
      renderer.state.buffers.depth.setMask(true);
      if (!renderer.autoClear) renderer.clearDepth();
      renderer.render(scene,this.camera);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.xr.enabled = xr;
      renderer.shadowMap.autoUpdate = shadows;
      for (const rock of rocks) rock.dispose();
      material.dispose();
    }
  }

  dispose(): void {
    this.canvas?.removeEventListener('webglcontextrestored',this.restore);
    this.map.dispose();
  }
}

export const sunlight = /* glsl */`
  uniform highp sampler2DShadow sunDepth;
  uniform mat4 sunVP;
  float sunAt(vec3 p, vec3 n) {
    vec3 q = (sunVP * vec4(p + n*.128,1.)).xyz;
    q.z -= .000188;
    float edge = max(abs(q.x-.5),abs(q.y-.5));
    if (edge>.499 || q.z<0. || q.z>1.) return 1.;
    vec3 s = vec3(.71,.41,0.) / ${SIZE.toFixed(1)};
    float light = texture(sunDepth,q+s) + texture(sunDepth,q-s);
    s.xy = vec2(-s.y,s.x);
    light += texture(sunDepth,q+s) + texture(sunDepth,q-s);
    return mix(.25*light,1.,smoothstep(.473,.499,edge));
  }
`;
