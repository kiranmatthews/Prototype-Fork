// A light, still view of a level file: the game's own level builder and scenery models, without the game around them.
// look.mjs drives it; nothing in the game loads it.
import * as THREE from 'three';
import '../../src/builtinLevels';
import { Level, type CustomLevelData } from '../../src/level';
import { configureJungleAssetRenderer } from '../../src/jungleAssets';
import { resolveLevelAtmosphere, atmosphereColor } from '../../src/levelAtmosphere';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping;
document.body.append(renderer.domElement);
configureJungleAssetRenderer(renderer);
const scene = new THREE.Scene(), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(), fill = new THREE.DirectionalLight();
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 320 });
scene.add(hemi, sun, sun.target, fill);
const body = new THREE.Mesh(new THREE.CapsuleGeometry(.36, .95, 4, 10), new THREE.MeshLambertMaterial({ color: '#8c1d24' })); body.castShadow = true; scene.add(body);
const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
let sightTarget: THREE.WebGLRenderTarget | null = null;
let level: Level | null = null, sunDir = new THREE.Vector3(.42, .52, -.74), fog: THREE.Fog | null = null;

const api = {
  THREE, scene, renderer, get level() { return level; },
  async load(data: CustomLevelData, id = 'preview') {
    level?.dispose(); level = new Level(scene, { id, name: data.name, data } as never);
    const a = resolveLevelAtmosphere(level as never) as Record<string, never>;
    fog = new THREE.Fog(atmosphereColor(a.fogColor), a.fogNear, a.fogFar); scene.fog = fog; scene.background = atmosphereColor(a.fogColor).clone();
    hemi.color.copy(atmosphereColor(a.ambientSky)); hemi.groundColor.copy(atmosphereColor(a.ambientGround)); hemi.intensity = a.ambientIntensity;
    sun.color.copy(atmosphereColor(a.sunColor)); sun.intensity = a.sunIntensity; sun.shadow.intensity = a.shadowStrength; sunDir = new THREE.Vector3(...(a.sunDirection as unknown as [number, number, number])).normalize();
    fill.color.copy(atmosphereColor(a.fillColor)); fill.intensity = a.fillIntensity; fill.position.set(-30, 25, -20);
    scene.updateMatrixWorld(true);
  },
  /** Everything in reach of the view has loaded. */
  async settle(camera: THREE.Camera) { level!.updateSceneryView(camera as never); await level!.prepareJungleAssets(); level!.updateSceneryView(camera as never); },
  async shoot(q: { eye: number[]; look: number[]; fov?: number; w: number; h: number; at?: number[]; ortho?: number; up?: number[]; far?: number; noFog?: boolean; noShadow?: boolean; type?: string }) {
    renderer.setPixelRatio(1); renderer.setSize(q.w, q.h, false);
    const camera = q.ortho ? new THREE.OrthographicCamera(-q.ortho * q.w / q.h / 2, q.ortho * q.w / q.h / 2, q.ortho / 2, -q.ortho / 2, .1, q.far ?? 900) : new THREE.PerspectiveCamera(q.fov ?? 59, q.w / q.h, .1, q.far ?? 720);
    camera.up.fromArray(q.up ?? [0, 1, 0]); camera.position.fromArray(q.eye); camera.lookAt(...(q.look as [number, number, number])); camera.updateMatrixWorld(true);
    scene.fog = q.noFog ? null : fog; const focus = new THREE.Vector3(...((q.at ?? q.look) as [number, number, number]));
    body.visible = !!q.at; if (q.at) body.position.set(q.at[0], q.at[1] + .84, q.at[2]);
    sun.castShadow = !q.noShadow; sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(sunDir, 150); sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
    await api.settle(camera); renderer.render(scene, camera);
    return renderer.domElement.toDataURL(q.type ?? 'image/jpeg', .86);
  },
  /**
   * What the lens really sees of the course: for each query, which of `marks` (points on the road ahead) are in the picture
   * with nothing solid before them. One small depth picture per place, so sculpted scenery counts as well as primitives.
   */
  async sight(q: { eye: number[]; look: number[]; fov: number; marks: number[][] }, w = 384, h = 216) {
    const target = (sightTarget ??= new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })), camera = new THREE.PerspectiveCamera(q.fov, w / h, .5, 720);
    camera.position.fromArray(q.eye); camera.lookAt(...(q.look as [number, number, number])); camera.updateMatrixWorld(true);
    await api.settle(camera); body.visible = false;
    const shut: THREE.Object3D[] = []; scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.visible) { const k = m.material as THREE.Material; if (!Array.isArray(k) && (k.colorWrite === false || (k.transparent && (k as THREE.MeshBasicMaterial).opacity < .95)) || (o as THREE.Sprite).isSprite) { m.visible = false; shut.push(m); } } });
    const own = scene.overrideMaterial, back = scene.background, shadows = renderer.shadowMap.enabled; scene.overrideMaterial = depthMaterial; scene.background = null; renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(target); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(scene, camera);
    const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(target, 0, 0, w, h, px);
    renderer.setRenderTarget(null); scene.overrideMaterial = own; scene.background = back; renderer.shadowMap.enabled = shadows; for (const o of shut) o.visible = true;
    const v = new THREE.Vector3(), near = camera.near, far = camera.far, metres = (z: number) => near * far / (far - z * (far - near));
    return q.marks.map(m => {
      v.fromArray(m).project(camera); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return false;
      const x = Math.min(w - 1, Math.floor((v.x + 1) / 2 * w)), y = Math.min(h - 1, Math.floor((v.y + 1) / 2 * h)), i = (y * w + x) * 4;
      const z = (px[i + 3] + px[i + 2] / 256 + px[i + 1] / 65536 + px[i] / 16777216) / 256; // (three packs depth with alpha as the coarse part)
      return metres((v.z + 1) / 2) <= metres(Math.min(1, z)) * 1.02 + .6;
    });
  },
};
(window as unknown as { bb: typeof api }).bb = api;
