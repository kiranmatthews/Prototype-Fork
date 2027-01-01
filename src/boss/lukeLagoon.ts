import * as THREE from 'three';
import type { TitanRig } from './titanRig';
import { type LukeSun, sunlight } from './lukeSun';

export const SEA = -28;
/** Time into the original defeat when the first sheet of water rises. */
export const SPLASH_AT = 4.167;
/** Visible on tall displays, and when the camera comes down to the water. */
export type Waterline = {
  root: THREE.Object3D;
  rig: TitanRig;
  pillar: THREE.Group;
  shelf: THREE.Group;
  shelfHalf: number;
};
export type Cascade = { x: number; y: number; z: number; width: number };

/** Periodic, mipmapped noise shared between the falling sheets, spray and open water.
 * Each channel has its own wavelength, including a very broad colour wash. */
export function islandNoise(): THREE.DataTexture {
  let seed = 7813;
  const size = 256;
  const data = new Uint8Array(size*size*4);
  for (const [channel, n] of [12,36,99,173].entries()) {
    const knots = Float32Array.from({length:n*n}, () => {
      seed = Math.imul(1664525,seed)+1013904223 >>> 0;
      return seed/4294967296;
    });
    for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
      const u=x*n/size, v=y*n/size, l=Math.floor(u), t=Math.floor(v);
      const k=THREE.MathUtils.smoothstep(u-l,0,1), h=THREE.MathUtils.smoothstep(v-t,0,1);
      const r=(l+1)%n, b=(t+1)%n;
      data[(y*size+x)*4+channel] = 255*((1-h)*((1-k)*knots[l+t*n]+k*knots[r+t*n]) +
        h*((1-k)*knots[l+b*n]+k*knots[r+b*n]));
    }
  }
  const texture = new THREE.DataTexture(data,size,size);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Trace intersections of the placed rocks with the water plane at load time. A mipmapped
 * distance field gives the shallows, contact shadow and wash the same shore, including
 * undercuts and the insides of the rock arches, without a per-frame depth prepass. */
function shoreline(terrain: THREE.Mesh[]): THREE.DataTexture {
  const size = 1024, span = 384;
  const dist = new Float32Array(size * size).fill(1e3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const first = new THREE.Vector3(), last = new THREE.Vector3();
  let edges = 0;
  function cross(p: THREE.Vector3, q: THREE.Vector3): void {
    if ((p.y > SEA) === (q.y > SEA)) return;
    const sample = edges++ ? last : first;
    sample.lerpVectors(p, q, (SEA-p.y)/(q.y-p.y));
    sample.x = (sample.x + span*.5) * size/span;
    sample.z = (sample.z + span - 32) * size/span;
  }
  for (const rock of terrain) {
    const { index, attributes } = rock.geometry, p = attributes.position;
    const count = index?.count ?? p.count;
    const read = (v: THREE.Vector3, i: number) => v.fromBufferAttribute(p,index?.getX(i) ?? i).applyMatrix4(rock.matrixWorld);
    for (let i=0; i<count; i+=3) {
      read(a,i); read(b,i+1); read(c,i+2);
      edges = 0;
      cross(a,b); cross(b,c); cross(c,a);
      if (edges !== 2) continue;
      const steps = Math.ceil(Math.max(1, first.distanceTo(last) * 1.51));
      for (let j=0; j<=steps; j++) {
        const x = Math.floor(THREE.MathUtils.lerp(first.x,last.x,j/steps));
        const z = Math.floor(THREE.MathUtils.lerp(first.z,last.z,j/steps));
        if (x >= 0 && x < size && z >= 0 && z < size) dist[z*size+x] = 0;
      }
    }
  }
  // Two passes of the 8-neighbour distance transform. Border samples stay deep blue.
  for (const k of [1,-1]) {
    for (let i = k>0 ? size+1 : dist.length-size-2; i>=size+1 && i<dist.length-size-1; i+=k) {
      if (i % size < 1 || i % size === size-1) continue;
      const j = i - k*size;
      dist[i] = Math.min(dist[i], 1+Math.min(dist[i-k],dist[j]), Math.SQRT2+Math.min(dist[j-1],dist[j+1]));
    }
  }
  const bytes = Uint8Array.from(dist, v => Math.min(255,Math.round(v*(span/size)*255/18)));
  const map = new THREE.DataTexture(bytes,size,size,THREE.RedFormat);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// Wind-driven waves in a repeating patch. Whole wave numbers make the
// gradients continuous across the seam. Compute the two slopes, height
// and crest curvature from the same 49 waves so light follows the water.
function lagoonRipples(): THREE.DataTexture {
  const size = 256, mask = size - 1;
  const sum = new Float32Array(size*size*4);
  const sine = Float32Array.from({ length:size }, (_,i) => Math.sin(2*Math.PI*i/size));
  let seed = 495;
  const rand = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296;
  for (let i=0; i<49; i++) {
    const phase = Math.floor(rand()*size);
    const v = 5 + Math.round(22*rand()), u = Math.round((rand()+rand()-1)*v*.864);
    const k = Math.hypot(u,v);
    const slope = .041*14/(k+4);
    const height = slope*13/k, curvature = slope*k/16;
    const dx = 2.37*slope*u/k, dz = slope*v/k;
    for (let y=0, j=0; y<size; y++) {
      let at = phase + v*y;
      for (let x=0; x<size; x++, at+=u) {
        const s = sine[at & mask], c = sine[(at+size/4) & mask];
        sum[j++] += c*dx;
        sum[j++] += c*dz;
        sum[j++] += s*height;
        sum[j++] += s*curvature;
      }
    }
  }
  const data = Uint8Array.from(sum, val => THREE.MathUtils.clamp(Math.round(127.5+255*val),0,255));
  const map = new THREE.DataTexture(data,size,size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

export class LukeLagoon {
  private readonly mirror = new THREE.PerspectiveCamera();
  private readonly mirrorView = new THREE.Frustum();
  private readonly localView = new THREE.Matrix4();
  // In choppy water adjacent pixels can reflect points many texels apart.
  // Filter the full-size reflection over that footprint so the fine bands of
  // gold on the pipe and cuffs don't blink in and out between frames.
  private readonly reflection = new THREE.WebGLRenderTarget(1,1, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  private readonly projection = new THREE.Matrix4();
  private readonly plane = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private readonly surface: THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;
  private readonly wash: THREE.InstancedMesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;
  private readonly water: THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>[] = [];
  private readonly ripples = lagoonRipples();
  private readonly shore: THREE.DataTexture;
  private readonly foundation = { value: new THREE.Vector4() };
  private readonly stance = { value: new THREE.Vector3() };
  private readonly clip = new THREE.Vector4();
  private readonly farCorner = new THREE.Vector4();
  // A conservative bound on the fight above the water, including the
  // falling stage, outstretched arms and the retreat during the finale.
  private readonly fight = new THREE.Box3(new THREE.Vector3(-70,SEA,-74), new THREE.Vector3(70,110,42));
  private readonly splash = new THREE.Group();
  private readonly impact = { value: -1 };

  constructor(world: THREE.Group, private readonly islands: THREE.Group, falls: Cascade[], clock: { value: number },
    terrain: THREE.Mesh[], sun: LukeSun, private readonly noise: THREE.DataTexture,
    private readonly waterline: Waterline) {
    this.shore = shoreline(terrain);
    for (const f of falls) this.cascade(f, clock);
    const plume = new THREE.Mesh(new THREE.PlaneGeometry(1,1,208,18), new THREE.ShaderMaterial({
      uniforms: { impact: this.impact, noiseMap: { value: this.noise } },
      vertexShader: plumeVertex, fragmentShader: plumeFragment,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }));
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(1,1,112,6),new THREE.ShaderMaterial({
      uniforms: { impact: this.impact, noiseMap: { value:this.noise } },
      vertexShader: wakeVertex, fragmentShader: wakeFragment,
      transparent: true, depthWrite:false, side:THREE.DoubleSide,
    }));
    wake.frustumCulled = false;
    wake.material.forceSinglePass = true;
    wake.renderOrder = 3;
    const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.ShaderMaterial({
      uniforms: { impact: this.impact }, vertexShader: dropVertex, fragmentShader: dropFragment,
    }), 350);
    plume.frustumCulled = drops.frustumCulled = false;
    plume.renderOrder = 4;
    this.splash.name = 'Luke · splashdown';
    this.splash.visible = false;
    this.splash.add(drops,plume,wake);
    this.islands.add(this.splash);
    this.water.push(drops,plume,wake);
    const mouths = falls.map(f => new THREE.Vector3(f.x,f.z+11,f.width));
    // Keep the far shore fixed. On tall displays the camera backs well out
    // over the lagoon and can see the water in front of the landing dock.
    const sea = this.surface = new THREE.Mesh(new THREE.PlaneGeometry(2800,1390).rotateX(-Math.PI/2).translate(0,0,128),
      new THREE.ShaderMaterial({
        name: 'Luke · lagoon', uniforms: { ...sun.uniforms, clock, noiseMap: { value:this.noise },
          shore: { value:this.shore }, ripples: { value:this.ripples }, impact: this.impact,
          foundation: this.foundation, stance: this.stance, stride: { value:waterline.rig.stride },
          lake: { value:this.reflection.texture }, reflectVP: { value:this.projection }, mouths: { value:mouths } },
        defines: { FALL_COUNT:mouths.length },
        vertexShader: seaVertex, fragmentShader: seaFragment,
      }));
    sea.name = 'Lagoon';
    sea.renderOrder = 12;
    sea.userData.noShadow = true;
    sea.position.set(0,SEA,-473);
    sea.onBeforeRender = (renderer,_scene,camera) => {
      sun.expose(renderer,islands);
      this.contacts();
      this.reflect(renderer,camera);
    };
    world.add(sea);
    const wash = this.wash = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1,128,10),
      new THREE.ShaderMaterial({
        uniforms: { clock, noiseMap:{ value:this.noise }, stance:this.stance, stride:{ value:waterline.rig.stride } },
        vertexShader: shoreBreakVertex, fragmentShader: shoreBreakFragment,
        transparent:true, depthWrite:false, side:THREE.DoubleSide,
      }),2);
    wash.name = 'Luke · bow waves';
    wash.userData.noShadow = true;
    wash.position.set(0,SEA,-17);
    wash.material.forceSinglePass = true;
    wash.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,0,-5),24);
    wash.renderOrder = 2;
    this.water.push(wash);
    world.add(wash);
  }

  private contacts(): void {
    const { pillar, shelf, shelfHalf, rig } = this.waterline;
    const foot = this.foundation.value;
    if (shelf.visible) foot.set(0,0,shelfHalf,10.14);
    else if (pillar.visible && pillar.position.y > SEA + 3) {
      const angle = pillar.rotation.z;
      foot.set(pillar.position.x + (pillar.position.y-SEA)*Math.tan(angle),
        pillar.position.z,2.79/Math.cos(angle),2.31);
    } else foot.set(0,0,0,0);
    // The legs share the original pelvis. Follow the interpolated pose,
    // independent of the stage's rotation or the rate of presentation.
    this.stance.value.addVectors(rig.object.position,rig.root.position);
  }

  /** Render the actual instanced island with a camera mirrored in the water plane. It
   * follows the orientation of the world under the stage, even when the pipe is in flight.
   * Draw the same meshes for the reflection, excluding the lagoon itself. */
  private reflect(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    if (!(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return;
    const main = camera as THREE.PerspectiveCamera, mirror = this.mirror;
    const matrix = this.surface.matrixWorld;
    this.normal.set(0,1,0).transformDirection(matrix);
    this.plane.setFromMatrixPosition(matrix);
    mirror.position.setFromMatrixPosition(camera.matrixWorld);
    const height = mirror.position.dot(this.normal) - this.plane.dot(this.normal);
    if (height <= 0) return;
    mirror.position.addScaledVector(this.normal,-2*height);
    this.aim.set(0,0,-1).transformDirection(camera.matrixWorld).reflect(this.normal).add(mirror.position);
    mirror.up.set(0,1,0).transformDirection(camera.matrixWorld).reflect(this.normal).negate();
    mirror.lookAt(this.aim);
    mirror.fov = main.fov*1.075;
    mirror.aspect = main.aspect;
    mirror.near = main.near;
    mirror.far = main.far;
    // Portrait play offsets the composition above the controls. The
    // bottom of that off-centre view reflects the TOP of the mirror.
    // Keep its centre in the guard band as we crop unused rows below.
    const imageWidth = main.aspect;
    const offsetX = .5*imageWidth*main.projectionMatrix.elements[8];
    const offsetY = .5*main.projectionMatrix.elements[9];
    mirror.setViewOffset(imageWidth,1,offsetX,offsetY,imageWidth,1);
    mirror.updateMatrixWorld();
    this.projection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const original = renderer.getRenderTarget();
    const width = original?.width || renderer.domElement.width;
    const heightPx = original?.height || renderer.domElement.height;
    this.reflection.setSize(width,heightPx);
    // The mirror is below the sea. A ray below its horizon cannot reach
    // the surface. Crop those rows, allowing for a tilted stage and the
    // largest wave refraction. One reflected pixel still covers one pixel.
    const up = this.normal.transformDirection(mirror.matrixWorldInverse);
    const projection = mirror.projectionMatrix.elements;
    const slope = up.y / projection[5];
    const horizon = slope > .001 ? (height/mirror.far + up.z -
      Math.abs(up.x / projection[0])*(1.05+Math.abs(projection[8])))/slope - projection[9] : -1;
    const skip = Math.max(0,Math.floor(heightPx*(.411+.5*horizon))-2);
    if (skip >= heightPx) return;
    const rows = heightPx-skip;
    if (skip > 0) {
      mirror.setViewOffset(imageWidth,1,offsetX,offsetY,imageWidth,rows/heightPx);
    }
    this.reflection.viewport.set(0,skip,width,rows);
    this.reflection.scissor.set(0,skip,width,rows);
    this.reflection.scissorTest = skip > 0;
    // The camera under the water often can't see the nearest islands or
    // anything above the low shoreline. Only include the fight if it
    // reaches the cropped view.
    this.localView.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse).multiply(this.islands.matrixWorld);
    this.mirrorView.setFromProjectionMatrix(this.localView);
    const nearShore = this.mirrorView.intersectsBox(this.fight);
    if (nearShore) {
      // Move the virtual camera's near plane to the water. Only the dry
      // portion of the ape, pillar and landing should be reflected. Use
      // the cropped projection, whose frustum may be off-centre.
      const q = this.farCorner.set(Math.sign(up.x),Math.sign(up.y),1,1)
        .applyMatrix4(mirror.projectionMatrixInverse);
      const cut = this.clip.set(up.x,up.y,up.z,-height);
      const span = cut.dot(q);
      if (span > .00001) {
        cut.multiplyScalar(2/span);
        projection[2] = cut.x;
        projection[6] = cut.y;
        projection[10] = cut.z + 1;
        projection[14] = cut.w;
        mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
      }
    }
    const xr = renderer.xr.enabled, shadows = renderer.shadowMap.autoUpdate;
    try {
      renderer.xr.enabled = renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(this.reflection);
      renderer.state.buffers.depth.setMask(true);
      if (!renderer.autoClear) renderer.clear();
      this.surface.visible = this.wash.visible = false;
      renderer.render(nearShore ? this.waterline.root : this.islands,mirror);
    } finally {
      this.surface.visible = this.wash.visible = true;
      renderer.setRenderTarget(original);
      renderer.xr.enabled=xr;
      renderer.shadowMap.autoUpdate=shadows;
    }
  }

  private cascade(f: Cascade, clock: { value:number }): void {
    const { x, y, z, width:w } = f;
    for (let layer=0; layer<3; layer++) {
      const sheet = new THREE.PlaneGeometry(1,1,44,48);
      const pos = sheet.getAttribute('position'), uv = sheet.getAttribute('uv');
      for (let i=0; i<pos.count; i++) {
        const u = uv.getX(i)-.5, t = 1-uv.getY(i), fall = Math.max(0,(t-.144)/.856);
        const spread = .981+.123*layer+(.265+.213*layer)*fall*fall;
        const k = Math.sin(u*24+layer*1.46)+.41*Math.sin(u*47+2.64*layer);
        // The narrower channel breaks around the outcrop, separating as
        // it falls. The upstream edges still meet across the stone lip.
        const split = w < 4 ? -fall*(1.15+.864*layer) : .31*fall;
        const jet = Math.sin(17.9*u-.8*layer+fall*1.69);
        const upstream = Math.max(0,.144-t);
        // Keep the sheets monotone across their width. A fold in the
        // translucent surface draws twice, making bright bars in narrow jets.
        const ridge = .51*k+.79*jet+.25*Math.sin(55*u+.43*layer);
        const stream = u + (.0041*k+.0086*jet)*fall;
        pos.setXYZ(i, x+stream*w*spread+split+.312*fall*Math.sin(layer+fall*4.4)+upstream*14.1,
          y+1.34-(y-SEA+3.29)*fall*fall+ridge*(.117+.061*fall)+upstream*2.39,
          z-3.98+15.17*fall-upstream*84.7+w*(.008*k+.034*jet)+layer*.446);
      }
      this.add(sheet, clock, fallsFragment, layer);
    }
    // Several drifting layers at the foot. Stagger their centres and lift
    // smaller plumes at the foot of the broken, leeward stream.
    const spread = Math.max(w,5.7), centre = x - (w<4 ? 2.7 : 0);
    for (let layer=0; layer<3; layer++) {
      const wide = spread*(2.44+.66*layer);
      const high = spread*(1.97-.269*layer);
      const spray = new THREE.PlaneGeometry(wide,high)
        .translate(centre-.37*spread*layer,SEA+.413*high,z+14+layer*2.38);
      this.add(spray,clock,sprayFragment,3+layer);
    }
  }

  private add(g: THREE.BufferGeometry, clock: { value:number }, fragmentShader: string, layer: number): void {
    const mesh = new THREE.Mesh(g,new THREE.ShaderMaterial({
      uniforms: { clock, noiseMap: {value:this.noise}, layer:{value:layer} },
      vertexShader: fallVertex, fragmentShader, transparent:true, depthWrite:false, side:THREE.DoubleSide,
    }));
    mesh.name = 'Cascade';
    mesh.renderOrder = layer+1;
    mesh.material.forceSinglePass = true;
    this.islands.add(mesh);
    this.water.push(mesh);
  }

  splashdown(time: number): void {
    this.impact.value = time - SPLASH_AT;
    this.splash.visible = this.impact.value > -.336 && this.impact.value < 2.32;
  }

  dispose(): void {
    this.reflection.dispose();
    this.shore.dispose();
    this.ripples.dispose();
    for(const mesh of [this.surface,...this.water]) {
      mesh.removeFromParent();
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}

const seaVertex = /* glsl */`
  uniform mat4 reflectVP;
  varying vec4 reflected;
  varying vec3 lakePos, toEye;
  void main() {
    lakePos = position;
    vec4 world = modelMatrix * vec4(position,1.);
    toEye = cameraPosition - world.xyz;
    reflected = reflectVP * world;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Both legs belong to the existing pelvis joint. The coat and the
// advancing edge of the foam must agree on where each calf enters.
export const legShader = /* glsl */`
  uniform vec4 stride;
  vec3 legOffset(float t, float side) {
    float planted = smoothstep(.143,.829,t);
    float bend = smoothstep(.132,.451,t)*(1.-smoothstep(.497,.858,t));
    float load = (stride.w-.236*side*stride.x)*bend;
    vec2 shift = planted*stride.xz+vec2(.416*side,1.)*load;
    return vec3(shift.x, -stride.y*max(t-.16,0.), shift.y);
  }
`;

// Short cross-waves run up the coat, then break into the same
// eddies on the water. Coordinates and time are in island space.
export const washShader = /* glsl */`
  float washHeight(vec2 xz, float t) {
    float surge = sin(dot(xz,vec2(.746,.983))-t*2.63);
    float crossWave = sin(dot(xz,vec2(-1.497,1.21))-t*3.71+.66*surge);
    return .264 + .27*surge + .156*crossWave
      + .103*sin(3.32*xz.x+2.08*xz.y+t*4.56-.83*crossWave);
  }
`;


// Surface contact follows the same bent, tapering leg as the fur shader.
// Invert the longitudinal stretch, then follow the haunch below the hem.
const wade = /* glsl */`
  uniform vec3 stance;
  ${legShader}
  float submerged() {
    return clamp((stance.y+25.565+.16*stride.y)/(25.85+stride.y),0.,1.);
  }
  vec2 ankle(float t, float side) {
    float bend = exp(-pow(abs(t-.471)/.194,2.));
    vec2 pad = vec2((1.591+1.277*t+.297*bend)*side,.819*bend-.539*t)*2.5;
    return stance.xz+legOffset(t,side).xz+pad;
  }
  float girth(float t) {
    return 3.994-1.181*smoothstep(.32,.656,t)+.071*smoothstep(.676,.78,t)
      -.671*smoothstep(.795,.934,t);
  }
`;

// The surface is planar, but a wave banking up the leading edge of
// the calf has a silhouette. Curl a narrow sheet around each shin.
// Pass the crest height to the fragment so spray breaks at its peak.
const shoreBreakVertex = /* glsl */`
  uniform float clock;
  ${wade}
  ${washShader}
  varying vec2 inlet;
  varying vec4 wave;
  void main() {
    float t = submerged(), side = gl_InstanceID == 0 ? 1. : -1.;
    float angle = uv.x*6.28318531;
    vec2 n = vec2(cos(angle),sin(angle));
    vec2 centre = ankle(t,side);
    float r = girth(t);
    vec2 foot = centre+n*r;
    float crest = washHeight(foot,clock);
    float wind = dot(n,vec2(.818,.575));
    float breakers = .5+.5*sin(.793*foot.x-1.197*foot.y+2.36*clock);
    float run = clamp(.125+.717*crest+.19*wind-.118*breakers,.036,.92);
    float lift = smoothstep(.335,.529,t);
    float d = -.61+uv.y*(2.391+.658*run+.264*wind);
    float fall = 1.-smoothstep(-.189,1.32+.883*run,d);
    float peak = .5+.5*cos(4.24*d-clock*3.72+.58*sin(angle*4.)+.73*crest);
    float ridge = smoothstep(.052,.686,d)*peak*peak;
    float height = (.012+fall*(.068+run*fall+.246*ridge))*lift;
    // The lower shins rake outward, so follow their slope as the water rises.
    float along = t-height/(25.85+stride.y);
    inlet = ankle(along,side)+n*(girth(along)+d);
    wave = vec4(d,run,ridge,lift);
    gl_Position = projectionMatrix*modelViewMatrix*vec4(inlet.x,height,inlet.y+17.,1.);
  }
`;

const shoreBreakFragment = /* glsl */`
  uniform sampler2D noiseMap;
  uniform float clock;
  varying vec2 inlet;
  varying vec4 wave;
  void main() {
    float travel = clock*.71-wave.x;
    vec2 drift = vec2(.31,.052)*travel;
    vec4 whorl = texture2D(noiseMap,.043*(inlet-drift));
    vec4 bubble = texture2D(noiseMap,.142*(inlet+drift*.764)+whorl.gr*.038);
    float crest = wave.x+.453*(whorl.g-.5)+.316*(bubble.r-.5);
    float swell = smoothstep(.051,.688,wave.y);
    float over = 1.-smoothstep(.18,.598+.41*swell,crest);
    float streak = smoothstep(.286,.747,whorl.b+.275*(bubble.g-.5));
    float spit = smoothstep(.427,.798,bubble.g+.269*whorl.b);
    float fleck = .329*wave.z+.52*whorl.g+.259*streak+.173*spit;
    float lace = smoothstep(.49,.87,fleck+.153*over+.261*swell-.134*wave.x);
    float spray = smoothstep(.668,.83,bubble.b+.23*(whorl.a-.5));
    float weight = 1.-smoothstep(.45,1.74+.586*wave.y,crest);
    vec3 pool = mix(vec3(.018,.185,.249),vec3(.119,.729,.697),.426*whorl.g+.39*wave.z+.18*spit);
    vec3 froth = mix(vec3(.276,.724,.762),vec3(.854,1.,.985),.278+.53*streak+.18*spit);
    vec3 colour = mix(pool,froth,lace);
    colour += vec3(.33,.453,.421)*(spray+.28*wave.z);
    float alpha = wave.w*weight*clamp((.073+.276*swell+.259*over+.479*lace+.325*spray)*(.74+.33*swell),.0,.975);
    gl_FragColor = vec4(colour,alpha);
    #include <colorspace_fragment>
  }
`;

const seaFragment = /* glsl */`
  varying vec4 reflected;
  varying vec3 lakePos, toEye;
  ${sunlight}
  uniform sampler2D noiseMap, lake, shore, ripples;
  uniform float clock, impact;
  uniform vec3 mouths[FALL_COUNT];
  ${wade}
  ${washShader}
  uniform vec4 foundation;

  // A static island shadow cannot follow a moving leg. The lower
  // coat blocks sky near the waterline. Project its shadow along
  // the sun vector and soften the edge with distance from the foot.
  float wetShade(vec2 p, float radius, float reach) {
    float run = clamp(dot(p,vec2(.809,-.587)),0.,reach);
    float edge = length(p-vec2(.809,-.587)*run) - radius;
    return (1.-smoothstep(-1.2,.78+run*.17,edge))*(1.-.64*run/reach);
  }

  void main() {
    vec2 p = lakePos.xz - vec2(0.,473.);
    float range = length(toEye);
    float t = clock;
    vec4 drift = texture2D(noiseMap,p*.00154+vec2(.003,.001)*t);
    vec2 chop = .019 * drift.bg;
    vec2 inlet = mat2(.958,-.288,.288,.958)*p;
    vec2 backwash = mat2(.843,.538,-.538,.843)*p;
    vec4 a = texture2D(noiseMap,inlet*vec2(.009,.016)+chop+vec2(t*.011,t*.016));
    vec4 b = texture2D(noiseMap,backwash*vec2(.016,.021)-chop+vec2(-t*.009,t*.023));
    vec4 c0 = texture2D(noiseMap,inlet*vec2(.024,.039)+chop+vec2(t*.013,t*.018));
    // A narrow cross-current cuts the long reflected bands into scales.
    // These crests run down the channel and stay legible at grazing angles.
    vec4 windrows = texture2D(noiseMap,p*vec2(.0124,.0047)+drift.gr*.043+vec2(.0038,.0063)*t);
    vec4 runnels = texture2D(noiseMap,inlet*vec2(.0251,.0069)-.012*windrows.rg+vec2(-.0074,.008)*t);
    float shallow = dot(drift.rg,vec2(.416,.189))+.157*a.r+.1*b.r+.138*windrows.r;
    float wave = dot(a.gb,vec2(.39,.26)) + .23*b.g + .12*c0.g - .5;
    // The prevailing breeze crosses the mouth of the channel obliquely.
    // Two broader sets of waves remain visible beyond the short wind chop.
    vec2 wind = vec2(.91*p.x+.34*p.y,p.y-.066*p.x);
    vec4 roll = texture2D(noiseMap,wind*vec2(.0037,.0092)-drift.gb*.013+vec2(.0026,.0074)*t);
    vec4 crossSea = texture2D(noiseMap,(wind+vec2(-.58*p.y,.133*p.x))*vec2(.0021,.0058)
      +.023*roll.rg+vec2(-.0011,.0048)*t);
    float swellTilt = .48*roll.g+.17*roll.b+.35*crossSea.g-.5;
    vec2 uv = .5+.5*reflected.xy/reflected.w;
    float through = .54*windrows.g+.254*runnels.g+.206*windrows.b-.5;
    float fetch = smoothstep(85.,249.,range);
    vec2 distort = vec2(a.g-b.g, wave*4.72+.29*(a.r-b.r));
    distort += vec2(.73*(windrows.g-runnels.r),1.79*through)*(.57+.43*fetch);
    float depth = texture2D(shore, (p+vec2(192.,352.))/384.).r * 18.;
    float still = 0., contact = 0., shade = 0.;
    float stepRing = 0., eddy = 0.;
    if (p.y > -76.) {
      vec2 footing = max(vec2(0.),abs(p-foundation.xy)-foundation.zw);
      float pier = foundation.z > 0. ? length(footing) : 50.;
      float leg = submerged();
      vec2 at = p-stance.xz;
      vec2 nearL = p-ankle(leg,1.), nearR = p-ankle(leg,-1.);
      float radius = girth(leg);
      float calf = min(length(nearL),length(nearR)) - radius;
      float body = length(at*vec2(.77,1.)) - mix(5.7,8.61,smoothstep(0.,12.,-stance.y-28.));
      float rising = smoothstep(.09,.33,leg);
      float feet = max(0.,mix(body,calf,rising));
      vec2 wash = .98*(a.rg-.5)+.56*(b.rg-.5)+.43*(roll.rg-.5);
      float lee = max(wetShade(nearL+wash,radius,21.),wetShade(nearR+wash,radius,21.));
      shade = mix(wetShade(at+wash,7.42,13.),lee,rising);
      contact = 1.-smoothstep(.0,12.48,feet+.79*wave);
      eddy = smoothstep(.29,.516,leg)*(1.-smoothstep(.16,5.268,feet));
      float lap = min(pier,feet);
      float swash = washHeight(p,t);
      float fold = .52*swash + .28*(roll.g-.5);
      depth = min(depth,min(pier,feet-fold));
      still = 1.-smoothstep(2.1,11.,lap);
      float ripple = .5+.5*cos(3.51*lap+.82*a.g+2.*b.g-3.91*t+2.*fold);
      stepRing = ripple*ripple*(1.-smoothstep(1.34,6.12,lap))*(.37+1.12*b.b);
    }
    float beach = 1. - smoothstep(.0,16.,depth);
    float fringe = 1. - smoothstep(.2,1.7,depth);
    vec2 breakUp = (distort * vec2(.018,.015) + .012*vec2(roll.g-crossSea.g,2.3*swellTilt))
        * mix(.41,1.,smoothstep(0.,8.,depth));
    // Cross two swells moving at different speeds. Transition from
    // individual crests to broader patches of light further out.
    float focus = 1.-smoothstep(159.,371.,range);
    vec4 sheet = texture2D(ripples,(wind+vec2(.164,-1.948)*t)/35.13+.023*roll.gr)-.5;
    vec4 shortWave = texture2D(ripples,(backwash+vec2(-.399,-1.366)*t)/18.09-.023*drift.br)-.5;
    vec2 facet = sheet.rg+vec2(.61,.737)*shortWave.rg;
    float facetY = facet.y+.24*facet.x;
    float spray = .654*sheet.a+.346*shortWave.a;
    // A capillary train breaks each sunlit face into two or three
    // tight glints. Its gradients filter down before the far whitecaps.
    vec4 fleck = texture2D(ripples,(p+vec2(.32,-.748)*t)/7.34+.069*roll.gr+.017*sheet.rb)-.5;
    float rippleLight = -.882*facetY + .327*spray - .592*fleck.g;
    vec2 wrinkle = facet*vec2(.017,.043);
    breakUp = mix(breakUp,breakUp*.601+wrinkle*mix(.29,1.,smoothstep(0.,5.,depth)),focus);
    // Average over the reflected footprint plus the fine roughness between
    // resolved waves. Bound the footprint inside the mirror's guard band.
    breakUp *= 1.-.58*contact;
    vec2 footprint = fwidth(breakUp)*vec2(textureSize(lake,0));
    float spread = min(4.43,.5*log2(14.+dot(footprint,footprint)));
    vec3 reflectedLight = textureLod(lake,clamp(uv+breakUp,.001,.999),spread).rgb;
    vec3 blue = mix(vec3(.004,.216,.356), vec3(.017,.749,.622), smoothstep(.219,.896,shallow));
    blue = mix(blue,vec3(.068,.894,.643),beach*.57);
    float fresnel = .258+.412*smoothstep(97.,536.,range);
    float mirror = min(.836,fresnel+.094*wave+.332*still+.232*contact);
    vec3 c = mix(blue,reflectedLight*vec3(.799,.95,.99),mirror);
    c += vec3(.051,.189,.167)*smoothstep(.089,.313,wave);
    float lightChop = .561*a.g+.214*b.b+.225*c0.b;
    c += vec3(.048,.131,.118)*(lightChop-.483);
    float swell = .561*drift.r+.439*drift.g;
    c *= mix(vec3(.467,.724,.856),vec3(1.129,1.148,1.028),smoothstep(.145,.793,swell));
    // Ripples break a hard, distant cliff shadow into fine scallops.
    // The penumbra widens away from the rocks in the shallows.
    vec2 reach = p+(drift.rg-.5)*2.62+(a.rg-.5)*1.64+(b.rg-.5)*.67;
    vec3 here = vec3(reach.x,${SEA.toFixed(1)},reach.y);
    vec3 up = vec3(0.,1.,0.);
    float sun = sunAt(here,up);
    float distant = smoothstep(90.,340.,range);
    float radius = (.54+1.13*distant)*(1.-beach);
    vec3 pick = (sunVP*vec4(here+up*.18,1.)).xyz;
    if (max(abs(pick.x-.5),abs(pick.y-.5))<.474) {
      vec3 du = sunVP[0].xyz*radius, dv = sunVP[2].xyz*radius;
      float nearby = texture(sunDepth,pick+du)+texture(sunDepth,pick-du)+
                     texture(sunDepth,pick+dv)+texture(sunDepth,pick-dv);
      sun = mix(sun,.25*nearby,.63);
    }
    sun = mix(sun,1.,.41*distant)*(1.-.87*shade);
    c *= 1.-.356*contact;
    c *= mix(vec3(.228,.477,.699),vec3(1.),sun)*(1.-fringe*.44);
    // A sharp line pulls up the beach. Loose broken foam lingers behind it.
    float run = depth-.92*a.r-.38*b.r+.48*sin(p.x*.73+p.y*.35+clock*2.68);
    float edge = (1.-smoothstep(-.21,.73,run))*(.33+.67*smoothstep(.19,.74,b.r));
    float foam = smoothstep(.373,.817,c0.g)*exp(-.51*max(0.,run));
    float lace = .218*stepRing + .52*edge + .751*foam;
    // Keep the darker reflection visible behind the rising crest.
    c = mix(c,vec3(.742,1.,.938),clamp(lace*(1.-.74*eddy),0.,1.));
    float farLight = sun*(1.-.938*focus);
    float glint = smoothstep(.62,.793,.397*a.b+.214*b.g+.389*c0.g);
    float cap = smoothstep(.167,.32,wave) * smoothstep(.463,.724,a.r);
    c += vec3(.447,.781,.813)*cap*farLight;
    float path = smoothstep(.316,.732,b.r) * smoothstep(-26.,86.,-p.x);
    c += mix(vec3(.348,.592,.612),vec3(3.45,2.94,1.85),path)*glint*farLight;
    // Break up the long reflected bands with isolated sunlit crests.
    // Texture filtering widens and fades them towards the far shore.
    float ridge = .58*roll.g+.28*crossSea.g+.14*roll.b;
    float beyond = smoothstep(106.,289.,range);
    float crest = smoothstep(.672,.836,ridge)*smoothstep(.315,.714,crossSea.r);
    float ridges = .41*runnels.g+.277*windrows.g+.172*windrows.b+.141*ridge;
    float scales = smoothstep(.622,.771,ridges)*smoothstep(.23,.647,roll.r);
    float broken = .37+.63*fetch;
    c *= 1.+(.243+.22*beyond)*swellTilt+.503*broken*through;
    c += vec3(.056,.189,.184)*through*broken;
    c += mix(vec3(.262,.534,.445),vec3(1.417,1.274,.674),path)*scales*farLight*broken;
    c += vec3(.236,.545,.454)*max(0.,swellTilt-.086)*(.43+.57*sun);
    c += mix(vec3(.271,.447,.496),vec3(1.61,1.53,.879),path)*crest*farLight*(.31+.69*beyond);
    float faceTilt = facetY+.399*fleck.g;
    float brokenLight = .989+.194*sheet.b-.877*faceTilt+.413*spray;
    c *= mix(1.,brokenLight,focus);
    c += vec3(.037,.153,.156)*focus*spray;
    float sunTrack = .39+.61*smoothstep(.103,.716,path);
    float slit = sheet.r-.12*shortWave.r+.537*fleck.r-.083;
    float wink = smoothstep(.312,.413,rippleLight)*(.398+.602*smoothstep(.31,.72,b.g));
    wink *= 1.-smoothstep(.046,.204,abs(slit));
    float cusp = smoothstep(.157,.297,spray)*smoothstep(-.126,.214,-faceTilt);
    // Let sun glitter break off in patches. The lee of the island
    // and the smoother water by the feet catch fewer bright pinpoints.
    float glitter = sun*focus*(1.-.76*contact);
    wink *= .268+.732*smoothstep(.245,.681,roll.g-.38*(crossSea.g-.5));
    c += mix(vec3(.374,.81,.77),vec3(3.732,3.134,2.211),sunTrack)*wink*glitter;
    c += vec3(.267,.483,.511)*cusp*glitter;
    for (int i=0; i<FALL_COUNT; i++) {
      vec2 offset = (p-mouths[i].xy)/mouths[i].z;
      float d = length(offset*vec2(1.,1.51))+.21*(a.r-.5)+.06*(a.g-.5);
      float ripple = .5+.5*sin(37.*d-clock*4.7);
      float wake = (1.-smoothstep(.57,2.39,d))*(.63+.254*ripple+.41*wave);
      float froth = (1.-smoothstep(.19,2.02,d))*smoothstep(.361,.727,b.r+.31*a.g+.15*ripple);
      c = mix(c,vec3(.289,.881,.944),wake);
      c = mix(c,vec3(.931,1.,.963),froth);
    }
    if (impact > -.34) {
      // Wash around his chest follows the seven-metre-per-second retreat.
      vec2 centre = vec2(.0,-33.1-7.*impact);
      float rim = length((p-centre)*vec2(1.,1.476))+1.324*(a.g-.5)+.934*(b.r-.5);
      float collar = smoothstep(-.34,.17,impact)*(1.-smoothstep(9.04,15.81,rim));
      c = mix(c,vec3(.247,.856,.973),.764*collar);
      c = mix(c,vec3(.811,1.,1.),collar*smoothstep(.274,.631,c0.g+.123*sin(rim*5.-t*8.)));
    }
    if (impact > 0.) {
      // A bow wave crosses the foreground on tall screens. Carry the
      // crest forward faster than the islands of foam left behind it.
      vec2 radial = (p-vec2(0.,-34.))*vec2(.93,1.34);
      float d = length(radial);
      float life = smoothstep(.0,.24,impact)*(1.-.31*smoothstep(.827,3.139,impact));
      float front = d-22.*impact-5.+1.79*(a.g-.5)+2.38*(b.r-.5)+1.28*(roll.g-.5);
      vec2 driftOut = radial*(impact*6.71/((1.+.21*impact)*max(3.,d)));
      vec4 swirl = texture2D(noiseMap,(inlet-driftOut)*vec2(.029,.037)+.031*windrows.rg);
      vec4 grain = texture2D(noiseMap,(inlet-driftOut*.57)*vec2(.143,.178)+.05*swirl.gr+.027*facet);
      float veins = .417*swirl.g+.309*c0.g+.274*swirl.b+.186*shortWave.r;
      float froth = smoothstep(.435,.682,veins+.239*(grain.r-.5));
      float filaments = 1.-smoothstep(.023,.096,abs(veins+.132*(grain.g-.5)-.563));
      float broken = front+1.327*(veins-.5)+.761*facetY;
      float lip = 1.-smoothstep(.024,1.865,abs(broken));
      float curl = 1.-smoothstep(.04,1.114,abs(broken+3.29));
      float tail = smoothstep(-13.,-2.,front)*(1.-smoothstep(-2.,1.3,front));
      float lee = 1.-smoothstep(.641,4.35,abs(front-1.8));
      c *= 1.-.218*life*lee;
      c = mix(c,vec3(.182,.832,.923),life*(.107+.243*swirl.r)*(lip+tail));
      float scum = lip*(.31+.65*froth)+tail*froth*(.27+.48*curl);
      float frothEdge = max(lip,tail)*filaments*(.136+.437*grain.g);
      float bubbles = smoothstep(.56,.85,grain.b+.178*(grain.g-.5));
      float fill = lightChop*.27 + grain.g*.53 + grain.b*.2;
      vec3 sprayTint = mix(vec3(.371,.816,.839),vec3(1.03,1.076,.995),fill+.351*bubbles);
      c = mix(c,sprayTint,clamp(life*(scum+frothEdge)*(.693+.472*fill+.51*bubbles),0.,1.));
    }
    c += vec3(.036,.096,.056)*smoothstep(209.,480.,range)*drift.g;
    // The far end of the water meets the painted shore at the same height.
    // Retain its broken reflections and the little islands of reflected gold
    // until the last ribbon of haze, even in the high throw.
    float distanceWash = smoothstep(337.,1040.,-p.y);
    vec3 salt = vec3(.264,.763,.86);
    c = mix(c,vec3(.037,.529,.613)+vec3(.106,.206,.132)*drift.g,
            distanceWash*.55);
    c += vec3(.124,.138,.124)*distanceWash*(a.r-.376);
    c = mix(c,salt,smoothstep(792.,1044.,-p.y));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }
`;

const fallVertex = /* glsl */`
  varying vec2 st;
  varying float height;
  uniform float clock, layer;
  void main() {
    st=uv;
    vec3 p = position;
    if(layer < 3.) {
      float t=1.-uv.y;
      float fall = smoothstep(.23,1.,t);
      float phase = 14.2*t-4.77*clock+layer*2.35;
      float jet = sin(phase+uv.x*18.16)+.494*sin(phase*1.93+uv.x*8.56);
      p.x += jet*.014+.286*fall*sin(phase*.76);
      p.z += (.024+.052*fall)*cos(phase*1.41+uv.x*16.);
      p.y += jet*.063;
    }
    height=p.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
  }
`;
const fallsFragment = /* glsl */`
  uniform sampler2D noiseMap;
  uniform float clock, layer;
  varying vec2 st;
  varying float height;
  void main() {
    float t=1.-st.y, drop=max(0.,t-.14);
    // Downstream velocity increases along the parabolic sheet. Bright
    // scallops separate into strands and veils of spray towards the foot.
    float time=clock*(.327+.015*layer);
    vec2 p=vec2(st.x+.008*sin(t*8.+layer*7.-time*3.9),t-time);
    vec4 a=texture2D(noiseMap,p*vec2(1.15,.91)+layer*.147);
    vec4 n=texture2D(noiseMap,vec2(st.x*.623,t*.052)+layer*.223);
    vec4 b=texture2D(noiseMap,p*vec2(.539,.236)+layer*.261+a.r*.015);
    vec4 jet=texture2D(noiseMap,p*vec2(1.411,.106)+layer*.338+n.g*.012);
    float edge=abs(st.x-.5)*2.;
    float comb=.21*b.g+.318*b.r+.249*n.g+.221*jet.r;
    float seam=.201*a.g+.261*a.r+.214*b.g+.324*n.g;
    float lip=1.-smoothstep(.007,.128,abs(.173-t)+.078*(a.r-.5)+.051*(a.g-.5));
    float mist=smoothstep(.712,1.11,drop+.208*a.g+.036*b.r);
    float limb=.54+.146*n.r+.128*n.g;
    float alpha=1.-smoothstep(limb,1.,edge+(a.r-.5)*(.31+drop*.74)+.337*(n.g-.5));
    alpha*=1.-smoothstep(.942,1.,edge);
    alpha*=smoothstep(.0,.052,t)*smoothstep(-28.12,-26.8,height);
    float split = smoothstep(.316,.699,comb+.07*jet.g+.06*a.g);
    float strands = smoothstep(.315,.741,seam+.063*jet.r);
    // A pair of dense, light-catching channels with a blue, translucent
    // trough between them. Break them into finer streaks as they accelerate.
    float channel=st.x+.079*(jet.r-.5)+.12*(n.g-.5)+drop*.11*(a.r-.5);
    float solid=max(1.-smoothstep(.093,.22,abs(channel-.288)),
                    1.-smoothstep(.104,.296,abs(channel-.693)));
    float ribbon = solid*(.47+.53*strands)+.184*jet.r;
    float broken = smoothstep(.264,.913,drop)*(.497*a.r+.323*b.r+.18*a.g);
    alpha*=layer<.5 ? .357+.282*split+.321*solid-.36*broken :
                     (.031+.714*split)*(.211+.613*strands+.278*solid);
    // The same cuts in the sill interrupt all three sheets. Let light
    // through between them, then draw out the narrow jets at the edges.
    float x = st.x+.022*sin(5.9*t-2.7*clock)+.043*drop*(a.r-.5);
    float sill = max(1.-smoothstep(.011,.065,abs(x-.382)),
                 max(1.-smoothstep(.014,.059,abs(x-.762)),1.-smoothstep(.011,.033,abs(x-.162))));
    float recess = sill*smoothstep(.162,.283,t)*(1.-.68*mist);
    vec4 current = texture2D(noiseMap,vec2(p.x*1.687,p.y*.416)+.037*b.r+.043*n.gr);
    float spindrift = smoothstep(.531,.773,.521*current.g+.316*jet.g+.163*a.g);
    float silk = smoothstep(.338,.786,.69*current.r+.31*jet.r);
    float cloud=.204*smoothstep(.634,.844,a.r+.16*b.g+.064*a.g);
    float white=clamp(.15*strands+.068*split+.143*jet.g+.291*mist+lip*.41+cloud+.304*ribbon
                      +.30*spindrift+.162*silk-.247*recess,0.,1.);
    alpha*=clamp(.694+.446*silk+.487*spindrift-.442*recess,.206,1.);
    alpha=max(alpha,lip*.938*(1.-smoothstep(.574,1.,edge))*(1.-.426*sill));
    vec3 c=mix(vec3(.004,.173,.257),vec3(.991,1.088,1.041),white);
    c*= mix(vec3(.658,.879,.998),vec3(1.081,1.091,.967),jet.r*.614+n.r*.386);
    c+=vec3(.053,.043,.007)*smoothstep(.1,.52,.61-st.x);
    c*=mix(vec3(.081,.336,.389),vec3(1.),smoothstep(.006,.174,t));
    c+=vec3(.314,.316,.26)*lip*smoothstep(.34,.682,a.g*.576+n.g*.424);
    // The volume behind the streaks is densest below the broad parts
    // of the sill. Holes open up where the flow divides on the stones.
    float body = (1.-smoothstep(.44,.878,edge+.142*(jet.g-.5)+.144*drop*(a.r-.5)))
               * (1.-.734*recess) * smoothstep(.051,.178,t)*smoothstep(-28.12,-26.8,height);
    float heft = clamp(body*(.928+.114*solid+.11*silk),0.,1.);
    if (layer<.5) {
      alpha=max(alpha,heft);
      c=mix(c,c*vec3(.52,.74,.878)+vec3(.041,.124,.166),.814*heft);
    } else {
      alpha=mix(alpha,1.,.226*body*silk);
    }
    float sprayLine = smoothstep(.439,.721,.511*a.g+.372*current.g+.117*b.b);
    float aeration = (.061+.134*drop)*body*sprayLine;
    c += vec3(aeration);
    gl_FragColor=vec4(c,clamp(alpha,0.,1.));
    #include <colorspace_fragment>
  }
`;
const sprayFragment = /* glsl */`
  uniform sampler2D noiseMap;
  uniform float clock,layer;
  varying vec2 st;
  varying float height;
  void main(){
    float pass=layer-3.;
    vec2 uv=vec2(st.x+(.074+.019*pass)*clock,st.y-(.227+.05*pass)*clock);
    vec4 n=texture2D(noiseMap,uv*vec2(.746,.412)+layer*.17);
    vec4 m=texture2D(noiseMap,(uv-n.g*.031)*vec2(1.12,.79)+clock*.041);
    float d=length((st-vec2(.5,.217))*vec2(2.324,1.352))+.456*(n.r-.5)+.191*(n.g-.5)+.102*(m.g-.5);
    float high=1.-smoothstep(.426,.881,st.y);
    float rim=(1.-smoothstep(.113,.966,d))*high;
    float edge=(1.-smoothstep(.294,.562,d))*(.132+.274*n.g);
    float crest=smoothstep(.317,.684,n.g+.174*m.g-.114*pass);
    float a=clamp(rim*(.266+.103*pass+.247*crest)+edge,.0,.842)*smoothstep(-28.33,-27.51,height);
    a*=smoothstep(.0,.081,min(st.x,1.-st.x));
    vec3 c=mix(vec3(.289,.693,.806),vec3(1.04,1.04,.986),.193+.32*n.r+.218*rim+.213*crest);
    gl_FragColor=vec4(c,a);
    #include <colorspace_fragment>
  }
`;

// The final splash uses the time of the existing defeat, so the water, the recoil and
// the sound stay together in slow motion, through hit-stop and on a checkpoint restart.
// Each column rises ballistically. Beyond the broken lip, separate droplets keep flying.
const plumeVertex = /* glsl */`
  uniform float impact;
  varying vec2 st;
  varying float spray;
  void main(){
    float a=uv.x*6.2831853, h=uv.y;
    vec2 side=vec2(cos(a),sin(a));
    float v=.59*sin(7.*a)+.311*cos(13.*a)+.099*sin(19.*a);
    float fringe=.55*cos(17.*a+.71*sin(4.*a))+.28*sin(33.*a)+.17*cos(47.*a);
    float crest=.5+.5*sin(8.*a+.86*sin(3.*a)+.237);
    // One shoulder hits first. The splash rises high behind it while
    // the opposite side spreads out over the lagoon a beat later.
    float back=smoothstep(.24,.97,dot(side,vec2(-.793,-.61)));
    float right=smoothstep(.114,.914,dot(side,vec2(.961,-.278)));
    float roll=side.x*.5+.5;
    float t=max(0.,impact-.105*roll-.036*v);
    float curl=h*h*h*smoothstep(.119,.616,t);
    float angle=a+curl*(.044*sin(5.*a+.271)+.038*sin(9.*a)+.117*side.y);
    vec2 radial=vec2(cos(angle),sin(angle));
    float speed=42.6-9.6*side.y+14.62*back+9.58*right+6.79*v+5.2*crest+1.26*fringe
               -2.61*sin(4.*a+.41)-6.31*smoothstep(.719,.991,dot(side,vec2(-.989,.148)));
    float lift=max(0.,speed*t-48.7*t*t);
    float tear=smoothstep(.159,.742,t)*smoothstep(.31,1.,h);
    // Roll the crest outward and over. Keep the foot continuous as
    // the upper sheet stretches and breaks into separate jets.
    float r=9.46+t*(9.+v*2.78)+h*h*t*(2.7+right*3.6+v*.89)
           +curl*(5.16+2.03*crest)+tear*fringe*1.1;
    float y=h*lift*(1.-.362*curl*curl+tear*(.096*fringe-.055*right));
    vec3 p=vec3(r*radial.x,${SEA.toFixed(1)}-.64+y,-34.+r*radial.y*.714-5.*t);
    st=vec2(uv.x*5.,h);
    spray=smoothstep(.02,.139,t)*(1.-smoothstep(.679,1.37,t))*smoothstep(.22,2.,lift);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;
const plumeFragment = /* glsl */`
  uniform float impact;
  uniform sampler2D noiseMap;
  varying vec2 st;
  varying float spray;
  void main(){
    vec2 flow = vec2(st.x,st.y-impact*.894);
    vec4 n = texture2D(noiseMap, flow*vec2(.8,1.061));
    vec4 b = texture2D(noiseMap, flow*vec2(1.,.36)+n.rg*.021);
    float edge = st.y+.197*(b.r-.5)+.186*(n.g-.5);
    float strand = .47*n.r+.32*b.g+.21*b.b;
    float froth = smoothstep(.34,.807,edge+.61*(strand-.5));
    float bead = smoothstep(.673,.804,.512*n.g+.296*n.b+.192*b.r);
    float veil = 1.-smoothstep(.791,1.034,edge-.186*bead);
    // The thinning sheet tears between the denser streams. Sweep the
    // openings up the crown with the foam, leave a continuous foot.
    vec4 m=texture2D(noiseMap,flow*vec2(2.,.916)+b.r*.053+n.b*.016);
    float split=smoothstep(.428,.902,st.y+.094*m.r)*smoothstep(.11,.534,impact);
    float lace=smoothstep(.317,.535,.37*b.g+.419*m.g+.211*n.r);
    float blur=smoothstep(.254,.892,st.y);
    float wisps=smoothstep(.354,.721,.244*n.g+.44*m.r+.316*m.g);
    float density = mix(1.,lace,split)*mix(1.,.32+.76*wisps,blur)*veil
                  * (1.-smoothstep(.904,1.,st.y))*(.538+.43*strand+.23*froth);
    vec3 c = mix(vec3(.018,.419,.642),vec3(.877,1.102,1.157),froth+.172*b.b+m.b*.089);
    c += vec3(.383,.426,.316)*(bead+.557*smoothstep(.529,.771,strand));
    gl_FragColor = vec4(c,density*spray);
    #include <colorspace_fragment>
  }
`;
const dropVertex = /* glsl */`
  uniform float impact;
  varying vec3 normalEye;
  float sequence(float id) { return fract(sin(id*141.441+17.2)*3017.6); }
  void main(){
    float id = float(gl_InstanceID);
    // Break each jet into a leading bead and four progressively finer
    // drops. Each keeps its launch direction, then turns with its velocity.
    float jet=floor(id*.2), tail=mod(id,5.)*.25;
    float a = jet*2.39996+tail*(sequence(id+.14)-.5)*.24;
    float u=sequence(jet), v=sequence(jet+.34);
    float t=max(.0,impact-.137*u-.066-.079*tail-.046*cos(a)+.049*sequence(jet+1.));
    vec2 radial = vec2(cos(a),sin(a));
    float speed = 32.6+22.7*v+8.81*abs(radial.x)-12.*radial.y-3.6*radial.x - tail*(2.+8.*sequence(id+3.3));
    float lift = speed*t-44.*t*t;
    float outflow=9.+17.*sequence(jet+.77)-tail*3.8;
    float r=8.+2.*u+t*outflow;
    vec3 p = vec3(radial.x*r,${SEA.toFixed(1)}+lift,-34.+radial.y*r*.75-5.*t);
    vec3 velocity=vec3(radial.x*outflow,speed-88.*t,radial.y*outflow*.75-5.);
    vec3 axis=normalize(velocity);
    float elongation=1.31+.031*length(velocity);
    float along=dot(position,axis);
    vec3 shape=(position-axis*along)*(1.+.411*along)+axis*along*elongation;
    float size = (.083+.147*u)*smoothstep(.12,1.5,lift)*(1.-tail*.758);
    normalEye = normalMatrix*(normal+axis*(1./elongation-1.)*dot(normal,axis));
    gl_Position = projectionMatrix*modelViewMatrix*vec4(p+shape*size,1.);
  }
`;
const dropFragment = /* glsl */`
  varying vec3 normalEye;
  void main(){
    vec3 n=normalize(normalEye);
    vec3 c=mix(vec3(.057,.449,.664),vec3(.738,.952,1.),smoothstep(-.82,.76,n.y));
    float glint=pow(max(0.,dot(n,normalize(vec3(-.53,.66,.53)))),6.);
    c += glint*vec3(.994,.89,.753)+.37*(1.-abs(n.z));
    gl_FragColor = vec4(c,1.);
    #include <colorspace_fragment>
  }
`;

// Lower breaking wave which stays behind when the individual drops have landed.
const wakeVertex = /* glsl */`
  uniform float impact;
  varying vec2 st;
  varying float froth;
  void main(){
    float a=uv.x*6.2831853, h=uv.y;
    float t=impact;
    float r=3.84+9.64*h+1.148*smoothstep(-.18,.13,t);
    float swell=sin(a*7.+t*5.)*.283 + cos(a*13.-t*7.)*.238 + sin(a*21.+t*5.)*.213;
    float crest=sin(h*3.14159);
    float surge=smoothstep(-.336,.086,t)*(1.-smoothstep(1.67,2.28,t));
    float y=crest*(1.42+swell+.36*cos(h*9.-t*8.+a*4.))*surge;
    vec3 p=vec3(r*cos(a),${SEA.toFixed(1)}-.24+y,-33.1-t*7.+r*.717*sin(a));
    st=vec2(uv.x*6.,h);
    froth=surge*crest;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;
const wakeFragment = /* glsl */`
  uniform float impact;
  uniform sampler2D noiseMap;
  varying vec2 st;
  varying float froth;
  void main(){
    vec4 n=texture2D(noiseMap,st*vec2(.667,.376)-vec2(.025,.196)*impact);
    float bubbles=smoothstep(.24,.77,n.g*.486+n.r*.347+n.b*.275);
    vec3 c=mix(vec3(.051,.725,.836),vec3(1.,1.112,1.092),bubbles+.25*froth);
    gl_FragColor=vec4(c,froth*(.713+.468*bubbles));
    #include <colorspace_fragment>
  }
`;
