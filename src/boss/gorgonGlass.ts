import * as THREE from 'three';
import { NIGHT_GLSL, SEA_Y, type NightUniforms } from './gorgonWorld';

// HER MIRROR, once there is something to see in it. For the last act she is behind the rider, and the only
// place he can see her is here: so what it shows has to be true. It is not a second picture of the stage. What
// is behind him is drawn once more, turned about the plane of the glass, where a mirror says it is; the sky and
// the sea are asked what they look like that way; and all of it is kept to the pane. That is laid down before
// anything else in the frame, and the pane's own depth put over it, so whatever stands before the mirror stands
// before what is in it.
//
// Three thousand years of tarnish lie on the glass. Each bulb that comes on burns its own slice of it off.

const BULBS = 18;

export interface GlassUniforms {
  /** The middle of the pane, in the level, and its radius. */
  uGlass: { value: THREE.Vector4 };
  /** The way it faces. */
  uFace: { value: THREE.Vector3 };
  /** Bulbs lit, and so slices clean. */
  uLit: { value: number };
  /** A gleam over all of it, 0..1. */
  uGleam: { value: number };
}

const PANE_GLSL = `
  uniform vec4 uGlass; uniform vec3 uFace; uniform float uLit, uGleam;
  float paneHash(vec2 p){ p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
  float paneNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(paneHash(i), paneHash(i + vec2(1.0, 0.0)), f.x), mix(paneHash(i + vec2(0.0, 1.0)), paneHash(i + vec2(1.0, 1.0)), f.x), f.y); }
  // How clean it is at q, metres from its middle: slice by slice, clockwise from the top, each from its bulb inward.
  float paneClear(vec2 q){
    float n = paneNoise(q * 1.1) * 0.6 + paneNoise(q * 3.7) * 0.4;
    float k = fract(atan(q.x, q.y) / 6.2831853 + (n - 0.5) * ${(1.5 / BULBS).toFixed(4)}) * ${BULBS}.0, f = clamp(uLit - k, 0.0, 1.0), front = 1.3 - f * 1.6;
    float c = smoothstep(front - 0.07, front + 0.07, length(q) / uGlass.w + (n - 0.5) * 0.4) * step(0.001, f) * smoothstep(0.0, 0.4, k) * step(0.001, uLit);
    return max(max(c, smoothstep(${BULBS}.0 - 0.7, ${BULBS}.0, uLit)), 0.05 + 0.13 * smoothstep(0.62, 0.3, n));
  }
  vec3 paneGrime(vec2 q){
    float n = paneNoise(q * 0.7 + 3.0) * 0.6 + paneNoise(q * 2.6) * 0.4, wipe = paneNoise(vec2(q.x * 0.5 + q.y * 1.9, q.y * 0.4 - q.x * 1.3));
    vec3 c = mix(vec3(0.010, 0.017, 0.021), vec3(0.036, 0.056, 0.050), n);
    return c + vec3(0.018, 0.028, 0.026) * smoothstep(0.5, 0.86, wipe);
  }
  // Silver, a little old: colder than what it shows, darker to the rim, and never quite still.
  vec3 paneSilver(vec3 c, vec2 q){
    float r = length(q) / uGlass.w, bar = q.x * 0.8 + q.y * 0.6 - (uGleam * 2.6 - 1.3) * uGlass.w;
    c = c * vec3(0.94, 1.02, 1.0) * mix(1.0, 0.55, smoothstep(0.82, 1.0, r)) + vec3(0.010, 0.016, 0.018);
    return c + vec3(1.0, 0.96, 0.85) * exp(-bar * bar * 0.55) * 0.8 * step(0.001, uGleam) * step(uGleam, 0.999);
  }`;

const _v = new THREE.Vector3();
/** Before everything: the far picture, then what is in it, then the pane's own depth. */
const FAR = -100, THERE = -99, LIGHT = -98.5, PANE = -98;

export class LookingGlass {
  readonly uniforms: GlassUniforms = { uGlass: { value: new THREE.Vector4(0, 0, -1e6, 1) }, uFace: { value: new THREE.Vector3(0, 0, 1) }, uLit: { value: 0 }, uGleam: { value: 0 } };
  /** What is put in here, where it is in the level, is seen in the mirror and nowhere else. */
  readonly world = new THREE.Group();
  private readonly on = { value: 0 };
  private readonly always = { value: 1 };
  private readonly pane: THREE.ShaderMaterial;
  private readonly depth: THREE.Mesh;

  constructor(private readonly disc: THREE.Mesh, private readonly radius: number, parent: THREE.Object3D, night: NightUniforms) {
    this.world.name = 'In the mirror'; this.world.matrixAutoUpdate = false; this.world.visible = false; parent.add(this.world);
    this.pane = new THREE.ShaderMaterial({ fog: false, uniforms: { ...night, ...this.uniforms, uOn: this.on },
      vertexShader: 'varying vec3 vAt; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${NIGHT_GLSL}${PANE_GLSL}
        varying vec3 vAt; uniform float uOn;
        void main(){
          vec2 q = vAt.xy - uGlass.xy; vec3 c = paneGrime(q);
          if (uOn > 0.5) {
            float off = distance(vAt, cameraPosition); vec3 v = (vAt - cameraPosition) / off, d = reflect(v, uFace), seen;
            if (d.y > -0.004) seen = nightSky(d);
            else { float t = (${SEA_Y.toFixed(1)} - vAt.y) / d.y; seen = nightSea((vAt + d * t).xz, d, t + off); }
            c = mix(c, paneSilver(seen, q), paneClear(q));
          }
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }` });
    (disc.material as THREE.Material).dispose(); disc.material = this.pane;
    this.depth = new THREE.Mesh(disc.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthFunc: THREE.AlwaysDepth }));
    this.depth.renderOrder = PANE; this.depth.visible = false; this.depth.name = 'Pane'; this.depth.position.copy(disc.position); disc.parent!.add(this.depth);
  }

  /** The mirror works, or is a black disc. */
  get working(): boolean { return this.on.value > .5; }
  set working(on: boolean) {
    this.on.value = on ? 1 : 0; this.world.visible = this.depth.visible = on;
    this.disc.renderOrder = on ? FAR : 0; this.pane.depthTest = this.pane.depthWrite = !on;
  }

  /** Let a material be drawn in the mirror: always, or while `when` is 1 (one that is used on both sides of it). */
  seen<T extends THREE.Material>(material: T, when: { value: number } = this.always): T {
    const before = material.onBeforeCompile, key = material.customProgramCacheKey.call(material), uniforms = { ...this.uniforms, uSeen: when };
    material.onBeforeCompile = function (this: THREE.Material, shader, renderer) {
      before?.call(this, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeenAt;\nuniform float uSeen;\nuniform vec3 uFace;')
        // (lit as it is where it stands, not as its image would be: the moon does not come round with it)
        .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
          if (uSeen > 0.5) { vec3 sn = reflect(inverseTransformDirection(transformedNormal, viewMatrix), uFace); transformedNormal = (viewMatrix * vec4(sn, 0.0)).xyz; }`)
        .replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 sp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            sp = instanceMatrix * sp;
          #endif
          vSeenAt = (modelMatrix * sp).xyz; }`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSeenAt;\nuniform float uSeen;\n${PANE_GLSL}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          // Where on the pane this is seen: nowhere, if it is before the glass or past its edge.
          vec2 seenQ = vec2(0.0);
          if (uSeen > 0.5) {
            float st = dot(uGlass.xyz - cameraPosition, uFace) / dot(vSeenAt - cameraPosition, uFace);
            if (st <= 0.0 || st >= 1.0) discard;
            seenQ = mix(cameraPosition, vSeenAt, st).xy - uGlass.xy;
            if (dot(seenQ, seenQ) > uGlass.w * uGlass.w) discard;
          }`)
        .replace('#include <fog_fragment>', `#include <fog_fragment>
          if (uSeen > 0.5) gl_FragColor.rgb = mix(linearToOutputTexel(vec4(paneGrime(seenQ), 1.0)).rgb, paneSilver(gl_FragColor.rgb, seenQ), paneClear(seenQ));`);
    };
    material.customProgramCacheKey = () => `${key}|in-the-glass`;
    return material;
  }

  /** Put something in the mirror (its place in the level is its place in here), or take its drawing order back off it. */
  hold(object: THREE.Object3D): void { this.world.add(object); object.traverse(part => { if ((part as THREE.Mesh).isMesh) part.renderOrder = THERE; }); }
  static release(object: THREE.Object3D): void { object.traverse(part => { if ((part as THREE.Mesh).isMesh) part.renderOrder = 0; }); }

  /** The same instances again, on this side of the glass. */
  twin(mesh: THREE.InstancedMesh, material: THREE.Material): THREE.InstancedMesh {
    const twin = new THREE.InstancedMesh(mesh.geometry, material, mesh.count);
    twin.instanceMatrix = mesh.instanceMatrix; twin.instanceColor = mesh.instanceColor; twin.frustumCulled = false; twin.name = `${mesh.name} (in the mirror)`;
    this.hold(twin); return twin;
  }

  /** A light seen in it, that comes through the tarnish a little: `power` is its strength. */
  glow(size: number, color: THREE.ColorRepresentation): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: false, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
      uniforms: { ...this.uniforms, uPower: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(color) } },
      vertexShader: `varying vec2 vOn; varying vec3 vAt; void main(){ vOn = uv * 2.0 - 1.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * length(modelMatrix[0].xyz);
        vAt = (inverse(viewMatrix) * c).xyz; gl_Position = projectionMatrix * c; }`,
      fragmentShader: `${PANE_GLSL}
        varying vec2 vOn; varying vec3 vAt; uniform float uPower, uTime; uniform vec3 uColor;
        void main(){
          float st = dot(uGlass.xyz - cameraPosition, uFace) / dot(vAt - cameraPosition, uFace); if (st <= 0.0 || st >= 1.0) discard;
          vec2 q = mix(cameraPosition, vAt, st).xy - uGlass.xy; if (dot(q, q) > uGlass.w * uGlass.w) discard;
          float r = length(vOn), a = atan(vOn.y, vOn.x);
          float core = exp(-r * r * 24.0), halo = exp(-r * 5.0) * 0.6, ray = pow(0.5 + 0.5 * cos(a * 6.0 + uTime * 0.7), 24.0) * exp(-r * 3.4) * 0.7, streak = exp(-abs(vOn.y) * 40.0) * exp(-abs(vOn.x) * 2.8) * 0.8;
          vec3 c = vec3(1.0, 0.95, 0.96) * core * 1.7 + uColor * (halo + ray + streak);
          gl_FragColor = vec4(c * uPower * smoothstep(1.0, 0.75, r) * mix(0.4, 1.0, paneClear(q)), 1.0);
        }` }));
    mesh.scale.setScalar(size); mesh.frustumCulled = false; mesh.name = 'Light in the mirror'; this.world.add(mesh); mesh.renderOrder = LIGHT; return mesh;
  }

  /** Where something in the level is seen to be, in it. */
  image(at: THREE.Vector3): THREE.Vector3 { return at.applyMatrix4(this.world.matrix); }

  /** Call once the wagon is where it will be drawn. */
  present(): void {
    this.disc.updateWorldMatrix(true, false); this.disc.getWorldPosition(_v);
    const n = this.uniforms.uFace.value.set(0, 0, 1).transformDirection(this.disc.matrixWorld), k = 2 * n.dot(_v);
    this.uniforms.uGlass.value.set(_v.x, _v.y, _v.z, this.radius);
    this.world.matrix.set(1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, k * n.x, -2 * n.x * n.y, 1 - 2 * n.y * n.y, -2 * n.y * n.z, k * n.y, -2 * n.x * n.z, -2 * n.y * n.z, 1 - 2 * n.z * n.z, k * n.z, 0, 0, 0, 1);
    this.world.matrixWorldNeedsUpdate = true;
  }
}
