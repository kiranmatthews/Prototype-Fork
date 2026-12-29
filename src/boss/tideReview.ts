import * as THREE from 'three';
import { KING, KING_TIDE_LEVEL } from '../levels/king-tide';
import { CONST } from '../tuning';
import { BoneSet } from './tideBones';
import { rigPlan, type RigSpec } from './tideProxy';
import { GROM_SHEETS, KING_SHEETS, ReviewFight, type ReviewShot } from './tideReviewScenes';
import { SkinSlot } from './tideSkin';
import type { TidePart } from './tideTypes';

// THE REVIEW PAGE (tools/king-tide/rig-review.html): any part of the fight, in any act, seen from the game's own lens or
// from close by, with a made-up scene and none of the game. It is worked from its bar, from its address, and from
// tools/king-tide/shoot.mjs by way of `window.__tide`.

/** The parts there are. Each is asked for when it is wanted, so the page works while one of them does not. */
const PARTS = { king: ['./tideKing.ts', 'TideKing'], grom: ['./tideGromView.ts', 'TideGromView'], props: ['./tideProps.ts', 'TideProps'], sea: ['./tideSea.ts', 'TideSea'], marks: ['./tideMarks.ts', 'TideMarks'], fx: ['./tideFx.ts', 'TideFx'] } as const;
type PartName = keyof typeof PARTS;
const files = import.meta.glob<Record<string, unknown>>(['./tideKing.ts', './tideGromView.ts', './tideProps.ts', './tideSea.ts', './tideMarks.ts', './tideFx.ts', './tideMood.ts']);

export type View = 'game' | 'front' | 'side' | 'back' | 'top' | 'close';
/** (The game's lens looks down more or less steeply in each part of the fight: the scene says so.) Round about (degrees, 0 in front of him), down (degrees), how wide the lens, and how far away: metres, or so many times the size of what is looked at. */
const VIEWS: Readonly<Record<View, { round: number; down: number; fov: number; far?: number; times?: number }>> = {
  game: { round: 0, down: 38, fov: 38, far: 24 }, front: { round: 0, down: 6, fov: 30, times: 2.5 }, side: { round: 90, down: 5, fov: 30, times: 2.5 }, back: { round: 180, down: 12, fov: 30, times: 2.5 }, top: { round: 0, down: 89, fov: 30, times: 2.5 }, close: { round: 34, down: 16, fov: 34, times: 1.7 },
};
export interface PageShot extends ReviewShot {
  view?: View;
  /** The lens, where it is to be another than the view's. */
  turn?: number; down?: number; far?: number; fov?: number; focus?: readonly [number, number, number];
  /** The rigs of these parts as they are bound, side by side; `rig` picks one. And their bones drawn over whatever is shown. */
  bind?: boolean; bones?: boolean; rig?: string;
}

const canvas = document.getElementById('view-canvas') as HTMLCanvasElement, note = document.getElementById('note')!, clock = document.getElementById('clock')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const world = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .1, 900), dt = CONST.fixedStep;

// ---- the level's light, and the round's own where that is known

const air = KING_TIDE_LEVEL.atmosphere!, sky = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(), fill = new THREE.DirectionalLight(), fog = new THREE.Fog(0, 95, 430), back = new THREE.Color();
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0002; sun.shadow.normalBias = .02; sun.shadow.intensity = air.shadowStrength ?? 1; Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 20, far: 180 });
world.add(sky, sun, sun.target, fill); world.fog = fog; world.background = back;
interface Mood { cut(round: number, ending?: number): void; readonly mood: { sky: THREE.Color; ground: THREE.Color; key: THREE.Color; fill: THREE.Color; fog: THREE.Color; ambient: number; keyed: number; filled: number; near: number; far: number; keyFrom: THREE.Vector3; fillFrom: THREE.Vector3 } }
let mood: Mood | null = null;
function light(round: number, at: THREE.Vector3): void {
  const from = new THREE.Vector3(...(air.sunDirection ?? [.3, .8, .5]) as [number, number, number]);
  sky.color.set(air.ambientSky as string); sky.groundColor.set(air.ambientGround as string); sky.intensity = air.ambientIntensity ?? 1; sun.color.set(air.sunColor as string); sun.intensity = air.sunIntensity ?? 1; fill.color.set(air.fillColor as string); fill.intensity = air.fillIntensity ?? 0; fill.position.set(-30, 25, -20); fog.color.set(air.fogColor as string); fog.near = air.fogNear ?? 95; fog.far = air.fogFar ?? 430;
  if (mood) { mood.cut(round); const m = mood.mood; sky.color.copy(m.sky); sky.groundColor.copy(m.ground); sky.intensity = m.ambient; sun.color.copy(m.key); sun.intensity = m.keyed; fill.color.copy(m.fill); fill.intensity = m.filled; fill.position.copy(m.fillFrom).multiplyScalar(40); fog.color.copy(m.fog); fog.near = m.near; fog.far = m.far; from.copy(m.keyFrom); }
  back.copy(fog.color); sun.target.position.copy(at); sun.position.copy(from).normalize().multiplyScalar(90).add(at);
}

// ---- what stands round it: the sand, the water and the logs, plain, unless the parts that draw them are being looked at

class Ground {
  readonly root = new THREE.Group();
  private readonly grey = (color: string, more: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ color, ...more });
  private readonly sand = new THREE.Mesh(new THREE.BoxGeometry(KING.bar.x * 2, 2, KING.bar.z * 2).translate(0, -1, 0), this.grey('#c3b18c'));
  private readonly sea = new THREE.Mesh(new THREE.CircleGeometry(600, 40).rotateX(-Math.PI / 2), this.grey('#5f8f98', { transparent: true, opacity: .86 }));
  private readonly rock = new THREE.Mesh(new THREE.CylinderGeometry(KING.rock.r, KING.rock.r * 1.1, KING.rock.top + 6, 16).translate(KING.rock.x, KING.rock.top / 2 - 3, KING.rock.z), this.grey('#77777f'));
  private readonly log = new THREE.CylinderGeometry(1, 1, 1, 28).translate(0, -.5, 0); private readonly wood = this.grey('#a99a84'); private readonly logs: THREE.Mesh[] = [];
  private readonly rider = new THREE.Mesh(new THREE.CapsuleGeometry(.42, 1.71, 6, 16).translate(0, 1.275, 0), this.grey('#efe9dc'));
  constructor() { this.root.add(this.sand, this.sea, this.rock, this.rider); for (const m of [this.sand, this.rock, this.rider]) m.castShadow = m.receiveShadow = true; this.sea.receiveShadow = true; }
  show(fight: ReviewFight, has: ReadonlySet<string>, bare: boolean): void {
    const s = fight.scene, wet = !has.has('sea') && !bare; this.sand.visible = this.sea.visible = wet; this.rock.visible = !bare && !has.has('props'); this.sea.position.y = s.water.level;
    this.rider.visible = !bare; this.rider.position.copy(s.rider.at);
    s.stools.forEach((o, i) => {
      const mesh = this.logs[i] ??= new THREE.Mesh(this.log, this.wood); if (!mesh.parent) { this.root.add(mesh); mesh.castShadow = mesh.receiveShadow = true; }
      mesh.visible = !has.has('props') && !bare && o.state !== 'away' && o.state !== 'broken'; mesh.position.copy(o.at); mesh.scale.set(o.r, o.tall, o.r); mesh.rotation.set(o.tiltX, o.turn, o.tiltZ);
    });
  }
}

// ---- the parts

interface Module { part: TidePart | null; rigs: readonly RigSpec[]; missing: string }
const modules = new Map<PartName, Promise<Module>>();
/** A part, made once; or why there is none. */
function load(name: PartName): Promise<Module> {
  let m = modules.get(name); if (!m) modules.set(name, m = (async (): Promise<Module> => {
    const [file, className] = PARTS[name], bring = files[file]; if (!bring) return { part: null, rigs: [], missing: `${name}: ${file} is not there yet` };
    try {
      const code = await bring(), Made = code[className] as (new () => TidePart) | undefined, rigs = (code.RIGS ?? []) as readonly RigSpec[];
      if (!Made) return { part: null, rigs, missing: `${name}: ${file} has no ${className} yet` };
      const part = new Made(); await part.ready; return { part, rigs, missing: '' };
    } catch (error) { console.error(error); return { part: null, rigs: [], missing: `${name}: ${error instanceof Error ? error.message : error}` }; }
  })()); return m;
}

const ground = new Ground(); world.add(ground.root);
let shot: PageShot = { part: 'king' }, fight = new ReviewFight(shot), shown: TidePart[] = [], bound: { set: BoneSet; slot: SkinSlot }[] = [], skeletons: THREE.SkeletonHelper[] = [], playing = false, calls = 0, drawn: ReadonlySet<string> = new Set();

function clear(): void {
  for (const p of shown) p.root.removeFromParent(); shown = [];
  for (const b of bound) { b.slot.dispose(); b.set.dispose(); } bound = [];
  for (const s of skeletons) { s.removeFromParent(); s.dispose(); } skeletons = [];
}
function bones(root: THREE.Object3D): void { const s = new THREE.SkeletonHelper(root); (s.material as THREE.LineBasicMaterial).fog = false; s.renderOrder = 99; skeletons.push(s); world.add(s); }

/** Show this. Resolves when it stands there, `t` seconds into its act; says what is missing, if anything is. */
async function set(want: Partial<PageShot> & { part: string }): Promise<string> {
  const mine = ++calls; playing = false;
  const names = (want.part === 'all' ? Object.keys(PARTS) : want.part.split(',')) as PartName[], wrong = names.filter(n => !(n in PARTS)); if (wrong.length) throw new Error(`there is no part ${wrong.join(', ')}: ${Object.keys(PARTS).join(' ')}`);
  const next = new ReviewFight({ ...want, part: names.join() }), found = await Promise.all(names.map(load)); if (mine !== calls) return 'overtaken';
  clear(); shot = { ...want }; fight = next;
  const missing = found.map(m => m.missing).filter(Boolean);
  if (shot.bind) {
    const rigs = found.flatMap(m => m.rigs).filter(r => !shot.rig || shot.rig === r.id); if (!rigs.length) missing.push(`no rigs: a part lists its own in RIGS`);
    let x = 0; const wide: number[] = [];
    for (const spec of rigs) { const set = new BoneSet(rigPlan(spec)), slot = new SkinSlot(spec, set), box = slot.meshes[0].geometry.boundingBox!, w = box.max.x - box.min.x; await slot.ready; set.object.position.x = x + (wide.length ? w / 2 + .4 : 0); x = set.object.position.x + w / 2; wide.push(w); world.add(set.object); if (shot.bones) bones(set.object); bound.push({ set, slot }); }
    drawn = new Set(['props', 'sea']);
    const box = new THREE.Box3(); for (const b of bound) { b.set.object.updateMatrixWorld(true); box.union(b.slot.meshes[0].geometry.boundingBox!.clone().translate(b.set.object.position)); }
    if (bound.length) { const size = box.getCenter(fight.focus) && box.getSize(new THREE.Vector3()); fight.size = Math.max(.3, Math.max(size.y, size.x / camera.aspect) * .85 * Math.min(1, camera.aspect / 1.15) + size.z * .2); }
  } else {
    drawn = new Set(names.filter((_n, i) => found[i].part)); shown = found.flatMap(m => m.part ? [m.part] : []); for (const p of shown) { world.add(p.root); p.cut(fight.scene); if (shot.bones) bones(p.root); }
    step((shot.t ?? 0) - fight.t);
  }
  light(fight.scene.round, shot.bind ? fight.focus : new THREE.Vector3(0, 0, fight.focus.z < -8 ? fight.focus.z : 0)); look(); told(missing.join(' · ')); draw();
  return missing.join(' · ');
}

function step(seconds: number): void { for (let n = Math.round(seconds / dt); n > 0; n--) { fight.step(dt); for (const p of shown) p.update(dt, fight.scene); } }

function look(): void {
  const game = (shot.view ?? 'game') === 'game' && !shot.bind, v = game ? { ...VIEWS.game, down: fight.lens.down, far: fight.lens.far } : VIEWS[shot.view ?? 'front'];
  const about = THREE.MathUtils.degToRad(shot.turn ?? v.round), down = THREE.MathUtils.degToRad(shot.down ?? v.down), focus = shot.focus ? new THREE.Vector3(...shot.focus) : game ? fight.lens.at : fight.focus;
  camera.fov = shot.fov ?? v.fov; const narrow = Math.min(1, camera.aspect / 1.15), far = shot.far ?? v.far ?? fight.size * v.times! / narrow;
  camera.position.set(Math.sin(about) * Math.cos(down), Math.sin(down), Math.cos(about) * Math.cos(down)).multiplyScalar(far).add(focus); camera.lookAt(focus); camera.updateProjectionMatrix();
}

function draw(alpha = 1): void {
  ground.show(fight, drawn, !!shot.bind);
  for (const p of shown) p.present(alpha, fight.scene);
  renderer.render(world, camera); clock.textContent = shot.bind ? 'bind pose' : `${fight.t.toFixed(2)} s`;
}
const told = (what: string): void => { note.textContent = what; note.hidden = !what; };

function fit(w = canvas.clientWidth, h = canvas.clientHeight): void { renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); look(); }

// ---- from outside

const tide = {
  set, step: (seconds: number): void => { step(seconds); draw(); },
  /** The picture as it stands (a PNG's address). */
  frame: (): string => { draw(); return canvas.toDataURL('image/png'); },
  /** Pixels; the page's own size again without them. */
  size: (w?: number, h?: number): void => { if (w && h) { renderer.setPixelRatio(1); fit(w, h); } else { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); fit(); } },
  get now() { return { t: fight.t, scene: fight.scene, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
};
declare global { interface Window { __tide?: typeof tide } }

// ---- its bar, and its address

const pick = (id: string): HTMLSelectElement => document.getElementById(id) as HTMLSelectElement, tick = (id: string): HTMLInputElement => document.getElementById(id) as HTMLInputElement, play = document.getElementById('play') as HTMLButtonElement;
const query = new URLSearchParams(location.search), num = (k: string): number | undefined => query.has(k) && Number.isFinite(Number(query.get(k))) ? Number(query.get(k)) : undefined;
for (const n of [...Object.keys(PARTS), 'all']) pick('part').add(new Option(n)); for (const n of Object.keys(VIEWS)) pick('view').add(new Option(n));
const first = query.get('part') ?? 'king'; if (![...pick('part').options].some(o => o.value === first)) pick('part').add(new Option(first)); pick('part').value = first; pick('view').value = query.get('view') ?? 'game'; tick('bind').checked = query.get('bind') === '1'; tick('bones').checked = query.get('bones') === '1';
function acts(want?: string | null): void {
  const list = Object.keys(pick('part').value === 'grom' ? GROM_SHEETS : KING_SHEETS), was = want ?? pick('act').value; pick('act').replaceChildren(...list.map(n => new Option(n))); pick('act').value = list.includes(was) ? was : 'idle';
}
/** What the bar says; and from the address whatever the bar has not. */
const asked = (): PageShot => ({ part: pick('part').value, act: pick('act').value, view: pick('view').value as View, bind: tick('bind').checked, bones: tick('bones').checked, rig: query.get('rig') ?? undefined, span: num('span'), count: num('count'), yaw: num('yaw'), round: num('round'), crown: num('crown'), side: num('side') === -1 ? -1 : 1, down: num('down'), far: num('far'), fov: num('fov') });
async function go(t?: number, run = false): Promise<void> { try { await set({ ...asked(), t }); playing = run && !shot.bind; } catch (error) { told(String(error instanceof Error ? error.message : error)); } play.textContent = playing ? 'Pause' : 'Play'; }
for (const id of ['part', 'act', 'view', 'bind', 'bones']) document.getElementById(id)!.addEventListener('change', () => { if (id === 'part') acts(); void go(playing ? undefined : num('t') ?? 0, playing || num('t') === undefined); });
play.addEventListener('click', () => { if (playing) { playing = false; play.textContent = 'Play'; } else void go(Math.min(0, fight.t), true); });
document.getElementById('step')!.addEventListener('click', () => { playing = false; play.textContent = 'Play'; tide.step(dt); });
addEventListener('resize', () => { fit(); draw(); });

let last = 0, left = 0;
function frame(now: number): void {
  requestAnimationFrame(frame); const passed = Math.min(.1, (now - last) / 1000); last = now; if (!playing) return;
  for (left += passed; left >= dt; left -= dt) step(dt);
  // Round again, a breath after the act is over.
  if (fight.t > fight.scene.king.span + .8 && fight.t > fight.scene.groms[0].span + .8) { const again = new ReviewFight(shot.part === 'all' ? { ...shot, part: Object.keys(PARTS).join() } : shot); fight = again; for (const p of shown) p.cut(fight.scene); }
  draw(left / dt);
}

acts(query.get('act')); fit();
const ownLight = files['./tideMood.ts']; if (ownLight) try { mood = new ((await ownLight()).TideMood as new () => Mood)(); } catch (error) { console.warn(`the rounds' own light: ${error}`); }
await go(num('t'), num('t') === undefined);
window.__tide = tide; requestAnimationFrame(frame);
