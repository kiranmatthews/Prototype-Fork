import * as THREE from 'three';
import type { GameFlowUI } from '../gameFlowUI';
import { getRooAppearance } from '../roo-type/settings';
import type { TitleIsland } from '../worldMap';
import { IslandShot } from './island';
import { TITLE, titleCamera, titleLighting } from './sequence';
import composite from './composite.frag.glsl?raw';
import coast from './coast.glsl?raw';
import mark from './mark.glsl?raw';
import markUrl from './boneman.png?url';

function waveNoise() {
  const pixels = new Uint8Array(128 * 128);
  let seed = 9277;
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  const texture = new THREE.DataTexture(pixels, 128, 128, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** One native scene capture and one unlit composite under the menu/CRT.
 * The home stack owns this stage only until its first loading transition. */
export class TitleScreen {
  private readonly view: IslandShot;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly noise = waveNoise();
  private readonly mark = new THREE.TextureLoader().load(markUrl);
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly size = new THREE.Vector2();
  private readonly uniforms = {
    uLand: { value: null as THREE.Texture | null }, uDepth: { value: null as THREE.Texture | null },
    uSky: { value: null as THREE.Texture | null }, uNoise: { value: this.noise },
    uClip: { value: new THREE.Vector2() }, uEye: { value: new THREE.Vector3() },
    uRayMatrix: { value: new THREE.Matrix3() }, uLens: { value: 1 }, uAspect: { value: 1 },
    uSeconds: { value: 0 }, uWorld: { value: 0 }, uMark: { value: this.mark },
    uExtent: { value: new THREE.Vector2() }, uLogo: { value: new THREE.Vector3() },
    uActions: { value: new THREE.Vector4() },
    uGlints: { value: TITLE.logo.glints.map(([x, y]) => new THREE.Vector2(x, y)) },
    uFace: { value: 0 }, uBeam: { value: 0 }, uShine: { value: 0 }, uStrength: { value: 0 },
  };
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    name: 'Title.CoastAndLogo', uniforms: this.uniforms, depthWrite: false, depthTest: false, toneMapped: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vRay;
      uniform mat3 uRayMatrix;
      uniform float uLens, uAspect;
      void main() {
        vUv = uv;
        vRay = uRayMatrix * vec3(position.xy * vec2(uAspect,1.) * uLens, -1.);
        gl_Position = vec4(position.xy,0.,1.);
      }
    `,
    fragmentShader: composite.replace('#include <coast>', coast).replace('#include <mark>', mark),
  }));
  private seconds = 0;
  private flight = 0;
  private skipApproach = false;
  private resumeAt = 0;
  private elapsed = 0;

  constructor(private readonly island: TitleIsland, playIntro: boolean) {
    if (!playIntro) this.finishIntro();
    this.view = new IslandShot(island);
    this.mark.colorSpace = THREE.SRGBColorSpace;
    this.mark.name = 'Title.PaintedMark';
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  get diagnostics() {
    return { seconds: this.seconds, flight: this.flight, reducedMotion: this.motion.matches,
      artwork: !!this.mark.image, island: this.view.ready, meshes: this.view.meshes, frames: this.view.frames,
      camera: this.view.camera.position.toArray(), fov: this.view.camera.fov,
      face: this.uniforms.uFace.value, beam: this.uniforms.uBeam.value, world: this.uniforms.uWorld.value,
      menu: titleLighting(this.seconds, this.motion.matches).menu,
      size: this.size.toArray() };
  }

  invalidate() { this.view.invalidate(); }

  private finishIntro() {
    this.seconds = Math.max(this.seconds, TITLE.logo.shineStart + TITLE.logo.shineSeconds);
    this.skipApproach = true;
  }

  /** On an overloaded device, back-to-back fullscreen draws can starve the
   * browser's image decoders. Leave a few paint slots free while streaming.
   * Input is polled every frame. Covered warmups and the orbit never wait. */
  deferWhileStreaming(dt: number, nowMs: number) {
    if (this.view.ready || dt === 0) return false;
    if (!this.resumeAt && dt > .05) this.resumeAt = nowMs + dt * 1000;
    if (nowMs < this.resumeAt) {
      this.elapsed += dt;
      return true;
    }
    this.resumeAt = 0;
    return false;
  }

  render(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null, flow: GameFlowUI,
    sky: THREE.Texture | null, dt: number) {
    const still = this.motion.matches;
    const delta = still || flow.isLoading ? 0 : Math.min(.1, dt + this.elapsed);
    this.elapsed = 0;
    const before = this.seconds;
    this.seconds += delta;
    // Keep the entire coast black until the mark has caught the light AND
    // Motu is present. Slow streaming never holds the menu or skips the flight.
    if (this.view.ready) this.flight += Math.max(0, this.seconds - Math.max(before, TITLE.camera.revealStart));
    if (flow.consumeTitleSkip() || (still && !this.skipApproach)) {
      this.finishIntro();
      this.view.invalidate();
    }
    const size = renderer.getDrawingBufferSize(this.size);
    const aspect = size.x / size.y;
    const pose = titleCamera(this.flight, aspect, this.skipApproach ? undefined : this.flight);
    const appearance = getRooAppearance();
    const light = titleLighting(this.seconds, still);
    const previous = renderer.getRenderTarget(), autoClear = renderer.autoClear;
    try {
      // Warm the first capture under black, then hold it until the dissolve.
      this.view.render(renderer, size, pose, pose.visibility > 0 ? delta : 0);
      const { camera, ready } = this.view;
      const u = this.uniforms;
      u.uClip.value.set(camera.near, camera.far);
      u.uAspect.value = aspect;
      u.uLens.value = Math.tan(camera.fov * Math.PI / 360);
      u.uRayMatrix.value.setFromMatrix4(camera.matrixWorld);
      u.uEye.value.copy(camera.position);
      u.uEye.value.y -= this.island.seaLevel;
      u.uSky.value = sky;
      u.uLand.value = ready ? this.view.target.texture : null;
      u.uDepth.value = ready ? this.view.target.depthTexture : null;
      u.uWorld.value = ready ? pose.visibility : 0;
      u.uSeconds.value = this.seconds;
      const layout = flow.titleLayout(!!this.mark.image, light.menu);
      u.uLogo.value.z = 0;
      u.uBeam.value = 0;
      if (layout) {
        const { logo, actions } = layout;
        u.uActions.value.set(actions.x, actions.y, Math.min(.56,.34 / aspect), actions.height * .81);
        if (this.mark.image) {
          const extent = u.uExtent.value.set(this.mark.image.width / this.mark.image.height, 1);
          const height = Math.min(logo.height, logo.width * aspect / extent.x);
          u.uLogo.value.set(logo.x, .5 + (logo.y - .5) * light.rise, height * light.scale);
          u.uBeam.value = light.beam;
          u.uFace.value = light.face;
          u.uShine.value = light.shine;
          u.uStrength.value = appearance.shimmer ? appearance.lightStrength * light.strength : 0;
        }
      }
      renderer.setRenderTarget(target);
      renderer.autoClear = true;
      renderer.render(this.scene, this.camera);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.autoClear = autoClear;
    }
  }

  dispose() {
    this.view.dispose();
    this.noise.dispose();
    this.mark.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
    this.scene.clear();
  }
}
