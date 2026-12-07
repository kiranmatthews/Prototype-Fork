import * as THREE from 'three';
import { Trashcan } from './trashcan';
import { TRASHCAN_FILES, TRASHCAN_SOUNDS, type TrashcanCue } from './trashcanSounds';

const canvas = document.querySelector('canvas')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xefeee6);
scene.fog = new THREE.FogExp2(0xefeee6, .074);
const camera = new THREE.PerspectiveCamera(37, 1, .1, 70);
scene.add(new THREE.HemisphereLight(0xf5fbff, 0xc1b49a, 1.75));
const sun = new THREE.DirectionalLight(0xfff0cf, 2.7);
sun.position.set(-4, 7, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
sun.shadow.normalBias = .009;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xc3e6ff, 1.05);
fill.position.set(4, 2, -3);
scene.add(fill);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0xc8c9bc, roughness: .96 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Load just these three field recordings. Unlock output on the first real button press on iOS.
let context: AudioContext | undefined;
let loading: Promise<void> | undefined;
const samples = new Map<TrashcanCue, AudioBuffer>();
async function unlockAudio(): Promise<void> {
  const ctx = context ??= new AudioContext();
  const resume = ctx.resume();
  loading ??= Promise.all(TRASHCAN_SOUNDS.map(async cue => {
    if (samples.has(cue)) return;
    const response = await fetch(`${import.meta.env.BASE_URL}sfx/${TRASHCAN_FILES[cue]}`);
    if (!response.ok) throw Error(`Sound request returned ${response.status}`);
    samples.set(cue, await ctx.decodeAudioData(await response.arrayBuffer()));
  })).then(() => {}).catch(error => { loading = undefined; throw error; });
  await Promise.all([resume, loading]);
}

const can = new Trashcan([0, 0, 0], 1, -15, (cue, volume, rate) => {
  const buffer = samples.get(cue);
  if (!context || !buffer) return;
  const source = context.createBufferSource(), gain = context.createGain();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  gain.gain.value = volume * .86;
  source.connect(gain).connect(context.destination);
  source.start();
  let done = false;
  source.onended = () => { done = true; source.disconnect(); gain.disconnect(); };
  return () => { if (!done) source.stop(); };
});
scene.add(can.root);
const world = { killY: -12, raycastGround: (ray: THREE.Raycaster) => ray.intersectObject(floor) };
const target = new THREE.Vector3(0, .9, 0), centre = new THREE.Vector3(), lid = new THREE.Vector3();
const heading = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3();
const half = { x: .5, y: .46, z: .5 };
let azimuth = .7, elevation = .36, distance = 4.6;
let playing = false, previous = 0, frame = 0;

function draw(time: number): void {
  const dt = THREE.MathUtils.clamp((time - previous) / 1000, 0, .15);
  previous = time;
  if (playing) {
    can.update(dt, world);
    can.root.localToWorld(can.bodyHull.center(centre));
    can.parts.lid.getWorldPosition(lid);
    target.copy(centre).add(lid.sub(centre).clampLength(0,1.4).multiplyScalar(.28));
    target.y = Math.max(.34, target.y);
    const fit = 4.6 + lid.length() * .5;
    distance += (fit - distance) * (1 - Math.exp(-3 * dt));
    playing = can.moving;
  }
  const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  const range = distance * (aspect < .8 ? 1.15 : 1);
  camera.position.set(target.x + range * Math.cos(elevation) * Math.sin(azimuth),
    target.y + range * Math.sin(elevation), target.z + range * Math.cos(elevation) * Math.cos(azimuth));
  camera.lookAt(target);
  renderer.render(scene, camera);
  frame = playing ? requestAnimationFrame(draw) : 0;
}

function redraw(): void { if (!frame) frame = requestAnimationFrame(draw); }

let action = 0;
for (const button of document.querySelectorAll<HTMLButtonElement>('#controls button')) {
  button.onclick = async () => {
    const mode = button.dataset.mode, token = ++action;
    if (mode === 'reset') {
      can.reset(); target.set(0,.9,0); distance = 4.6; playing = false; redraw();
      return;
    }
    const hint = document.getElementById('hint')!;
    try { await unlockAudio(); hint.textContent = 'Drag to rotate. Tap a hit to hear it.'; }
    catch { hint.textContent = 'Sound unavailable. Tap again to retry.'; }
    if (token !== action) return;
    // Every press approaches the current piece of metal, wherever the last hit left it.
    can.root.localToWorld(can.bodyHull.center(centre));
    heading.set(-Math.sin(azimuth),0,-Math.cos(azimuth));
    from.copy(centre).addScaledVector(heading,-3.5);
    to.copy(centre);
    if (mode === 'side' || mode === 'spin') {
      to.y = from.y = can.root.position.y + can.bodyHull.bottom * can.root.scale.y + .02;
    } else {
      from.copy(centre); from.y = can.root.position.y + can.bodyHull.top * can.root.scale.y + .8;
      to.copy(from); to.y -= 1.2;
    }
    can.touch(from,from.clone(),half,heading,1/60);
    can.touch(from,to,half,heading,mode === 'side' ? .36 : .09,
      { spin: mode === 'spin' ? {} : undefined, slam: mode === 'slam' ? {} : undefined });
    previous = performance.now();
    playing = true;
    redraw();
  };
}

function rotate(dx: number, dy: number): void {
  azimuth -= dx;
  elevation = THREE.MathUtils.clamp(elevation + dy, .08, 1.04);
  redraw();
}
let pointerX = 0, pointerY = 0;
canvas.onpointerdown = event => {
  pointerX = event.clientX;
  pointerY = event.clientY;
  canvas.setPointerCapture(event.pointerId);
};
canvas.onpointermove = event => {
  if (!canvas.hasPointerCapture(event.pointerId)) return;
  rotate((event.clientX - pointerX) * .01, (event.clientY - pointerY) * .008);
  pointerX = event.clientX;
  pointerY = event.clientY;
};
canvas.onkeydown = event => {
  if (!event.key.startsWith('Arrow')) return;
  event.preventDefault();
  rotate(event.key === 'ArrowLeft' ? -.15 : event.key === 'ArrowRight' ? .15 : 0,
    event.key === 'ArrowUp' ? .12 : event.key === 'ArrowDown' ? -.12 : 0);
};
new ResizeObserver(() => {
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  redraw();
}).observe(canvas);
redraw();
