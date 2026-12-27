// Authoring pass for the medallion and level selector. Runs only in a local
// browser on the build machine. Use the live rig, view and water shaders.
import * as T from 'three';
import { configureJungleAssetRenderer } from '../../src/jungleAssets';
import { TitanRig } from '../../src/boss/titanRig';
import { TitanEncounter } from '../../src/boss/titanEncounter';
import { CALDERA_VERT_LEVEL } from '../../src/levels/caldera-vert';

function canvas(width, height) {
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  return out.getContext('2d');
}

async function exportImage(name, source, width, height, quality) {
  const ctx = canvas(width, height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  const type = name.endsWith('.jpg') ? 'image/jpeg' : 'image/webp';
  const blob = await new Promise(resolve => ctx.canvas.toBlob(resolve, type, quality));
  if (!blob || blob.type !== type || blob.size < 1024) throw Error('Empty render for ' + name);
  const response = await fetch('/' + location.hash.slice(1) + '/' + name, { method: 'POST', body: blob });
  if (!response.ok) throw Error('Could not save ' + name);
}

async function portrait(renderer) {
  const rig = new TitanRig();
  await rig.ready;
  const scene = new T.Scene();
  scene.add(rig.object);
  for (const mesh of rig.skin.meshes) mesh.visible = ['face', 'mane', 'crown'].includes(mesh.name);
  const camera = new T.PerspectiveCamera(24, 1, .1, 150);
  rig.body.jaw = .061;
  rig.snap();
  rig.update(0);
  rig.present(1);
  const point = rig.bone('head').getWorldPosition(new T.Vector3());
  point.y += 1.995;
  point.z += .69;
  camera.position.copy(point).add(new T.Vector3(-4.56, 1.54, 20.41).multiplyScalar(1.054));
  camera.lookAt(point);
  rig.skin.expression(.8, new T.Vector3(7, 10.51, 51), .63, 0, 0);
  renderer.setClearColor(0, 0);
  renderer.setSize(1024, 1024);
  renderer.render(scene, camera);
  await exportImage('portrait.webp', renderer.domElement, 384, 384, .97);
  rig.dispose();
}

async function cover(renderer) {
  const scene = new T.Scene();
  const a = CALDERA_VERT_LEVEL.atmosphere;
  scene.background = new T.Color(a.fogColor);
  scene.fog = new T.Fog(a.fogColor, a.fogNear, a.fogFar);
  const sun = new T.DirectionalLight(a.sunColor, a.sunIntensity);
  sun.position.set(...a.sunDirection);
  const fill = new T.DirectionalLight(a.fillColor, a.fillIntensity);
  fill.position.set(.8, .6, -.6);
  scene.add(sun, fill, new T.HemisphereLight(a.ambientSky, a.ambientGround, a.ambientIntensity));

  // The card shows the boss alone. Use an empty collision list and no checkpoints.
  const root = new T.Group();
  scene.add(root);
  const boss = new TitanEncounter({ checkpoints: [], groundMeshes: [], addCollisionSurfaces() {} }, root, null);
  await boss.ready;
  const target = new T.Vector3(), eye = new T.Vector3();
  const camera = new T.PerspectiveCamera(24, 16 / 9, 4.25, a.drawDistance);
  renderer.setSize(1920, 1080);
  for (let step = 0; step < 159; ++step) boss.update(1 / 60);
  boss.present(1);
  boss.shot(new T.Vector3(), eye, target, camera.aspect);
  camera.position.copy(eye);
  camera.lookAt(target);
  renderer.render(scene, camera);
  if (renderer.getContext().getError() !== 0 || renderer.info.render.triangles < 100000)
    throw Error('Incomplete island preview');
  await exportImage('caldera-vert.jpg', renderer.domElement, 960, 540, .95);
  boss.dispose();
}

export async function render() {
  // Encode the three painted texture masters once, without shipping the PNGs.
  for (const [id, quality] of [['masonry', .94], ['reliefs', .92], ['horizon', .96]]) {
    const image = new Image();
    image.src = '/tools/monkey-luke/textures/' + id + '.png';
    await image.decode();
    await exportImage(id + '.webp', image, image.naturalWidth, image.naturalHeight, quality);
  }
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = T.SRGBColorSpace;
  configureJungleAssetRenderer(renderer);
  await portrait(renderer);
  await cover(renderer);
  renderer.dispose();
}
