import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { KING, KING_TIDE_LEVEL } from '../levels/king-tide';
import { CONST } from '../tuning';
import { BoneSet } from './tideBones';
import { rigPlan, type RigSpec } from './tideProxy';
import type { TideProps } from './tideProps';
import { ReviewFight, type ReviewShot } from './tideReviewScenes';
import type { SetSlot } from './tideSet';
import type { TideShot } from './tideShot';
import { handoff } from './tideRigNotes';
import { SkinSlot } from './tideSkin';
import type { TidePart } from './tideTypes';

// THE REVIEW PAGE'S STAGE: any part of the fight in a made-up scene (tideReviewScenes.ts), or a rig as it is bound, in the level's own light, seen
// through the game's own lens or from close by. What is on the page round it, and what goes in and out of it, is in tideReview.ts.

/** The parts there are. Each is asked for when it is wanted, so the page works while one of them does not. */
export const PARTS = { king: ['./tideKing.ts', 'TideKing'], grom: ['./tideGromView.ts', 'TideGromView'], props: ['./tideProps.ts', 'TideProps'], sea: ['./tideSea.ts', 'TideSea'],
  marks: ['./tideMarks.ts', 'TideMarks'], fx: ['./tideFx.ts', 'TideFx'] } as const;
export type PartName = keyof typeof PARTS;
const files = import.meta.glob<Record<string, unknown>>(['./tideKing.ts', './tideGromView.ts', './tideProps.ts', './tideSea.ts', './tideMarks.ts', './tideFx.ts', './tideMood.ts', './tideShot.ts']);

export type View = 'game' | 'close' | 'front' | 'side' | 'back' | 'top';
/** Round about (degrees, 0 in front of him), down (degrees), how wide the lens, and how far away: so many times the size of what is looked at. */
export const VIEWS: Readonly<Record<Exclude<View, 'game'>, { round: number; down: number; fov: number; times: number }>> = {
  close: { round: 34, down: 16, fov: 34, times: 1.7 }, front: { round: 0, down: 6, fov: 30, times: 2.5 }, side: { round: 90, down: 5, fov: 30, times: 2.5 }, back: { round: 180, down: 12, fov: 30, times: 2.5 },
    top: { round: 0, down: 89, fov: 30, times: 2.5 },
};
export interface PageShot extends ReviewShot {
  view?: View;
  /** The lens, where it is to be another than the view's. */
  turn?: number; down?: number; far?: number; fov?: number; focus?: readonly [number, number, number];
  /** The rigs of these parts as they are bound, side by side; `rig` picks one. And their bones drawn over whatever is shown. */
  bind?: boolean; bones?: boolean; rig?: string;
  /** From close by it is this rig that is looked at, wherever it goes. */
  on?: string;
  /** With nothing round it, not even what it stands on: whatever is under water, or behind a log, is to be seen. */
  alone?: boolean;
  /** It is this piece of the beach (tideSet.ts) that is looked at, where it stands; alone, it stands on a grid. */
  piece?: string;
}
/** What is drawn over a rig, or in place of its colours. */
export type Overlay = 'none' | 'bones' | 'leaves' | 'sockets' | 'weights';

interface Module { part: TidePart | null; rigs: readonly RigSpec[]; missing: string }
interface Mood { cut(round: number, ending?: number): void;
  readonly mood: { sky: THREE.Color; ground: THREE.Color; key: THREE.Color; fill: THREE.Color; fog: THREE.Color; ambient: number; keyed: number; filled: number; near: number; far: number;
    keyFrom: THREE.Vector3; fillFrom: THREE.Vector3 } }

const dt = CONST.fixedStep, air = KING_TIDE_LEVEL.atmosphere!, rad = THREE.MathUtils.degToRad;

export class ReviewStage {
  readonly renderer: THREE.WebGLRenderer; readonly world = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(38, 1, .1, 900); readonly controls: OrbitControls;
  shot: PageShot = { part: 'king' }; fight = new ReviewFight(this.shot);
  /** Whoever looks may turn the picture about; otherwise it is where the shot says. */
  free = false;
  /** And has done so: the same thing in another act is looked at from the same side. */
  private turned = false;
  /** Shown beside the bound rigs, or in their place: a model that is being fitted. */
  private trial: THREE.Object3D | null = null;
  private overlay: Overlay = 'none'; private showing: Overlay = 'none'; private readonly labels: HTMLElement;
  private readonly sky = new THREE.HemisphereLight(); private readonly sun = new THREE.DirectionalLight(); private readonly fill = new THREE.DirectionalLight();
  private readonly fog = new THREE.Fog(0, 95, 430); private mood: Mood | null = null; private lens: TideShot | null = null;
  private readonly ground = new Ground(); private readonly modules = new Map<PartName, Promise<Module>>();
  private shown: TidePart[] = []; private bound: { spec: RigSpec; set: BoneSet; slot: SkinSlot }[] = []; private drawn: ReadonlySet<string> = new Set(); private calls = 0;
  private skeletons: THREE.SkeletonHelper[] = [];
  private readonly dots = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 9, sizeAttenuation: false, depthTest: false, transparent: true }));
  private painted: { mesh: THREE.SkinnedMesh; geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[] }[] = [];
  /** What is looked at, as it was in the last picture. */
  private readonly at = new THREE.Vector3(); private readonly eye = new THREE.Vector3(); private readonly target = new THREE.Vector3();

  constructor(readonly canvas: HTMLCanvasElement, labels: HTMLElement) {
    this.labels = labels; const { world, sun } = this, renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0002; sun.shadow.normalBias = .02; sun.shadow.intensity = air.shadowStrength ?? 1;
    Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 20, far: 180 });
    world.add(this.sky, sun, sun.target, this.fill, this.ground.root, this.dots); world.fog = this.fog; world.background = new THREE.Color(); this.dots.renderOrder = 99; this.dots.frustumCulled = false; this.dots.visible = false;
    this.controls = new OrbitControls(this.camera, canvas); this.controls.enableDamping = false; this.controls.minDistance = .4; this.controls.maxDistance = 80;
    this.controls.addEventListener('change', () => { if (this.free) this.draw(); }); this.controls.addEventListener('start', () => { this.turned = true; });
  }

  /** The light of the rounds and the lens of the fight, if they are there. */
  async begin(): Promise<void> {
    const bring = async <T>(file: string, name: string): Promise<T | null> => {
      try { const code = await files[file]?.(); return code?.[name] ? new (code[name] as new () => T)() : null; } catch (error) { console.warn(`King Tide review: ${file}: ${error}`); return null; }
    };
    this.mood = await bring<Mood>('./tideMood.ts', 'TideMood'); this.lens = await bring<TideShot>('./tideShot.ts', 'TideShot');
  }

  // ---- the parts, and the rigs in them

  /** A part, made once; or why there is none. */
  load(name: PartName): Promise<Module> {
    let m = this.modules.get(name); if (!m) this.modules.set(name, m = (async (): Promise<Module> => {
      const [file, className] = PARTS[name], bring = files[file]; if (!bring) return { part: null, rigs: [], missing: `${name}: ${file} is not there yet` };
      try {
        const code = await bring(), Made = code[className] as (new () => TidePart) | undefined, rigs = (code.RIGS ?? []) as readonly RigSpec[]; if (!Made) return { part: null, rigs, missing: `${name}: ${file} has no ${className} yet` };
        const part = new Made(); await part.ready; return { part, rigs, missing: '' };
      } catch (error) { console.error(error); return { part: null, rigs: [], missing: `${name}: ${error instanceof Error ? error.message : error}` }; }
    })()); return m;
  }
  /** Every rig, and the part it is seen in. */
  async rigs(): Promise<{ spec: RigSpec; part: PartName }[]> {
    const out: { spec: RigSpec; part: PartName }[] = []; for (const part of ['king', 'grom', 'props'] as const) for (const spec of (await this.load(part)).rigs) out.push({ spec, part }); return out;
  }
  /** Made anew when it is next wanted: its rigs wear something else now. */
  async remake(names: readonly PartName[]): Promise<void> {
    for (const n of names) {
      const m = this.modules.get(n); if (!m) continue; this.modules.delete(n); const { part } = await m; if (!part) continue; if (this.shown.includes(part)) this.clear(); part.dispose();
    }
  }

  /** The piece of the beach that is looked at, if it is one; and where it hangs, while it is taken out of there to be seen alone. */
  private slot: SetSlot | null = null; private home: THREE.Object3D | null = null;
  private take(): void {
    const { shot, trial } = this, slot = this.slot = shot.piece ? this.shown.flatMap(p => (p as Partial<TideProps>).set?.slots ?? []).find(o => o.piece.id === shot.piece) ?? null : null; if (!slot) return;
    if (shot.alone) { this.home = slot.object.parent; for (const p of this.shown) p.root.removeFromParent(); this.world.add(slot.object); const { min, max } = this.room(slot, _box); this.ground.floor(min.y, (min.x + max.x) / 2, (min.z + max.z) / 2); }
    if (trial) this.try(trial, this.beside);
  }
  /** The room it takes up where it stands now. */
  private room(slot: SetSlot, out: THREE.Box3): THREE.Box3 { slot.object.updateWorldMatrix(true, false); return out.copy(slot.box).applyMatrix4(slot.object.matrixWorld); }

  private clear(): void {
    if (this.slot) { this.trial?.removeFromParent(); for (const m of this.slot.meshes) m.visible = true; if (this.home) this.home.add(this.slot.object); } this.slot = this.home = null;
    this.unpaint(); for (const p of this.shown) p.root.removeFromParent(); this.shown = []; for (const b of this.bound) { b.slot.dispose(); b.set.dispose(); } this.bound = [];
    for (const s of this.skeletons) { s.removeFromParent(); s.dispose(); } this.skeletons = []; this.trial?.removeFromParent();
  }

  // ---- what is shown

  /** Show this. Resolves when it stands there, `t` seconds into its act; says what is missing, if anything is. */
  async set(want: PageShot): Promise<string> {
    const mine = ++this.calls, names = (want.part === 'all' ? Object.keys(PARTS) : want.part.split(',')) as PartName[], wrong = names.filter(n => !(n in PARTS));
    if (wrong.length) throw new Error(`there is no part ${wrong.join(', ')}: ${Object.keys(PARTS).join(' ')}`);
    const next = new ReviewFight({ ...want, part: names.join() }), found = await Promise.all(names.map(n => this.load(n))); if (mine !== this.calls) return 'overtaken';
    this.clear(); this.watched = null; const same = this.turned && this.free && want.view === this.shot.view && want.on === this.shot.on && want.piece === this.shot.piece && want.rig === this.shot.rig && !want.bind === !this.shot.bind;
    this.shot = { ...want }; this.fight = next; const missing = found.map(m => m.missing).filter(Boolean);
    if (want.bind) { if (!await this.stand(found.flatMap(m => m.rigs).filter(r => !want.rig || want.rig === r.id), mine)) return 'overtaken'; if (!this.bound.length && !this.trial) missing.push('no rigs: a part lists its own in RIGS'); }
    else {
      this.drawn = new Set(names.filter((_n, i) => found[i].part)); this.shown = found.flatMap(m => m.part ? [m.part] : []); for (const p of this.shown) this.world.add(p.root); this.tell(p => { p.cut(next.scene); p.present(1, next.scene); }); this.take();
      if (this.slot) { this.room(this.slot, _box).getCenter(next.focus); const { x, y, z } = _box.getSize(_v); next.size = Math.max(1.6, y, x * .8, z * .8); }
      if (this.lens) { this.lens.opening = 1; this.lens.ending = want.act === 'marooned' ? 1 : 0; this.lens.cut(next.scene); } this.step((want.t ?? 0) - next.t);
    }
    this.light(want.bind ? next.focus : this.slot ? next.focus.clone().setY(0) : new THREE.Vector3(0, 0, next.focus.z < -8 ? next.focus.z : 0)); this.over(want.bones ? 'bones' : this.free ? this.overlay : 'none');
    if (same) this.follow(); else this.look(); this.draw(); return missing.join(' · ');
  }
  /** The rigs as they are bound, side by side. */
  private async stand(rigs: readonly RigSpec[], mine: number): Promise<boolean> {
    let x = 0; const box = new THREE.Box3(), size = new THREE.Vector3(), { fight } = this; this.drawn = new Set(['props', 'sea']);
    for (const spec of rigs) {
      const set = new BoneSet(rigPlan(spec)), slot = new SkinSlot(spec, set); await slot.ready; if (mine !== this.calls) { slot.dispose(); set.dispose(); return false; } const own = new THREE.Box3();
      for (const m of slot.meshes) own.union(bounds(m, _box));
      // (what is raw inside of it lies along its seams, and would show there as a dotted line: the game does not draw it before it cracks either)
      if (handoff(spec.id).apart?.length) for (const m of slot.meshes) if (slot.dressed) m.visible = [m.material].flat()[0].name !== `${spec.id}_ours`; else if (m.geometry.groups.length > 1) m.material = [m.material as THREE.Material, HIDDEN];
      const w = own.max.x - own.min.x; set.object.position.x = x + (this.bound.length ? w / 2 + .4 : 0); x = set.object.position.x + w / 2;
      this.world.add(set.object); this.bound.push({ spec, set, slot }); set.object.updateMatrixWorld(true); box.union(own.translate(set.object.position));
    }
    if (this.trial) { this.world.add(this.trial); for (const b of this.bound) b.set.object.visible = false; } if (box.isEmpty()) return true;
    this.ground.floor(box.min.y); box.getCenter(fight.focus); box.getSize(size); fight.size = Math.max(.3, Math.max(size.y, size.x / this.camera.aspect) * .85 * Math.min(1, this.camera.aspect / 1.15) + size.z * .2); return true;
  }
  private beside = false;
  /** In place of the bound rig, or of the piece that is looked at: a model on its way on to it. `over`: what stands there is seen as well. */
  try(object: THREE.Object3D | null, over = false): void {
    this.trial?.removeFromParent(); this.trial = object; this.beside = over; const { slot } = this; if (slot) { if (object) slot.object.add(object); for (const m of slot.meshes) m.visible = !object || over; return; }
    if (!this.shot.bind) return; if (object) this.world.add(object); for (const b of this.bound) b.set.object.visible = !object; }

  step(seconds: number): void {
    for (let n = Math.round(seconds / dt); n > 0; n--) {
      const { fight, lens } = this; fight.step(dt);
      if (fight.cut) {
        this.tell(p => { p.cut(fight.scene); }); lens?.cut(fight.scene); this.light(new THREE.Vector3(0, 0, fight.scene.king.at.z < -8 ? fight.scene.king.at.z : 0));
      } else this.tell(p => { p.update(dt, fight.scene); });
      lens?.update(dt, fight.scene);
    }
  }
  /** Every part reads the scene. (The king lets one see the rider through him. Where the rider is not drawn that would be a hole in him for nobody: there he is told that there is none.) */
  private tell(how: (part: TidePart) => void): void {
    const { shot, fight: { scene: { rider } } } = this, was = rider.alive; if (shot.on || shot.alone) rider.alive = false; for (const p of this.shown) how(p); rider.alive = was;
  }
  /** All of it from the beginning. */
  again(): void { const { shot } = this; this.fight = new ReviewFight({ ...shot, part: shot.part === 'all' ? Object.keys(PARTS).join() : shot.part }); this.tell(p => { p.cut(this.fight.scene); }); this.lens?.cut(this.fight.scene); }

  private light(at: THREE.Vector3): void {
    const { sky, sun, fill, fog, mood } = this, from = new THREE.Vector3(...(air.sunDirection ?? [.3, .8, .5]) as [number, number, number]);
    sky.color.set(air.ambientSky as string); sky.groundColor.set(air.ambientGround as string); sky.intensity = air.ambientIntensity ?? 1; sun.color.set(air.sunColor as string);
    sun.intensity = air.sunIntensity ?? 1; fill.color.set(air.fillColor as string); fill.intensity = air.fillIntensity ?? 0; fill.position.set(-30, 25, -20); fog.color.set(air.fogColor as string);
    fog.near = air.fogNear ?? 95; fog.far = air.fogFar ?? 430;
    if (mood) {
      mood.cut(this.shot.bind ? 1 : this.fight.scene.round, this.shot.act === 'marooned' ? 1 : 0); const m = mood.mood; sky.color.copy(m.sky); sky.groundColor.copy(m.ground); sky.intensity = m.ambient;
      sun.color.copy(m.key); sun.intensity = m.keyed; fill.color.copy(m.fill); fill.intensity = m.filled; fill.position.copy(m.fillFrom).multiplyScalar(40); fog.color.copy(m.fog); fog.near = m.near;
      fog.far = m.far; from.copy(m.keyFrom);
    }
    (this.world.background as THREE.Color).copy(fog.color); sun.target.position.copy(at); sun.position.copy(from).normalize().multiplyScalar(90).add(at);
  }

  // ---- how it is seen

  /** The meshes of a rig that are to be seen now, bound or acting. */
  meshes(id: string): THREE.SkinnedMesh[] {
    const out: THREE.SkinnedMesh[] = [], take = (o: THREE.Object3D): void => { if ((o as THREE.SkinnedMesh).isSkinnedMesh && o.visible && (o.name === `${id}_proxy` || o.name === `${id}_skin`)) out.push(o as THREE.SkinnedMesh); };
    if (this.shot.bind) for (const b of this.bound) b.set.object.children.forEach(take); else for (const p of this.shown) p.root.traverseVisible(take); return out;
  }
  /** The one that is looked at, for as long as it is there: of a dozen logs always the same. */
  private watched: THREE.SkinnedMesh | null = null;
  /** The middle of it, by its bones (of what goes to pieces, where it was whole); false if it is not to be seen. */
  private middle(id: string, out: THREE.Vector3): boolean {
    let o: THREE.Object3D | null = this.watched; while (o && o !== this.world && o.visible) o = o.parent; if (o !== this.world) { if (this.watched) return false; this.watched = this.meshes(id)[0] ?? null; }
    const mesh = this.watched; if (!mesh) return false;
    mesh.parent!.updateWorldMatrix(true, true); const { bones } = mesh.skeleton; if (handoff(id).apart) { bounds(mesh, _box).getCenter(out).applyMatrix4(bones[0].matrixWorld); return true; } _box.makeEmpty();
    for (const b of bones) _box.expandByPoint(_v.setFromMatrixPosition(b.matrixWorld)); _box.getCenter(out); return true;
  }

  get byLens(): boolean { return (this.shot.view ?? 'game') === 'game' && !this.shot.bind; }
  look(): void {
    this.turned = false; const { shot, fight, camera, controls } = this, own = shot.turn !== undefined || shot.down !== undefined || shot.far !== undefined || shot.focus !== undefined; controls.enabled = !this.byLens && this.free;
    if (this.byLens && this.lens && !own) return;
    const game = this.byLens, v = game ? { round: 0, down: fight.lens.down, fov: 38, times: 0 } : VIEWS[shot.view === undefined || shot.view === 'game' ? 'front' : shot.view];
    if (shot.on && !shot.bind && !shot.focus) { if (!this.middle(shot.on, this.at)) this.at.copy(fight.focus); } else this.at.copy(shot.focus ? _v.set(...shot.focus) : game ? fight.lens.at : fight.focus);
    // (whoever may turn it about wants all of it in the picture first)
    const about = rad(shot.turn ?? v.round), down = rad(shot.down ?? v.down), narrow = Math.min(1, camera.aspect / 1.15),
      size = (shot.on && !shot.bind ? this.size(shot.on) : fight.size) * (!this.free ? 1 : shot.view !== 'close' ? 1.2 : shot.bind || !handoff(shot.on ?? '').apart ? 1.4 : 2);
    camera.fov = shot.fov ?? v.fov;
    _d.set(Math.sin(about) * Math.cos(down), Math.sin(down), Math.cos(about) * Math.cos(down)); let far = shot.far ?? (game ? fight.lens.far : size * v.times / narrow);
    // (the rock is not to stand between: before it the lens is as much wider as it is nearer)
    if (this.free && !shot.bind && !game) {
      const { x, z, r } = KING.rock, dx = this.at.x - x, dz = this.at.z - z, a = _d.x * _d.x + _d.z * _d.z, b = dx * _d.x + dz * _d.z, c = dx * dx + dz * dz - (r * 1.25) ** 2,
        s = c > 0 && b * b > a * c ? (-b - Math.sqrt(b * b - a * c)) / a : 0;
      if (s > 0 && s < far) { camera.fov = Math.min(100, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(rad(camera.fov / 2)) * far / s))); far = s; }
    }
    camera.position.copy(_d).multiplyScalar(far).add(this.at); camera.lookAt(this.at); camera.updateProjectionMatrix(); controls.target.copy(this.at); if (this.free) controls.update();
  }
  private size(id: string): number { const mesh = this.meshes(id)[0]; if (!mesh) return this.fight.size; const s = bounds(mesh, _box).getSize(_v); return Math.max(.6, s.y, s.x * .75, s.z * .75) * 1.08; }
  /** It goes on looking at what it looks at. */
  private follow(): void {
    const { shot, camera, controls, at } = this; if (!shot.on || shot.bind || shot.focus || this.byLens || !this.middle(shot.on, _w)) return; _d.subVectors(_w, at); at.copy(_w); camera.position.add(_d);
    controls.target.add(_d);
  }

  draw(alpha = 1): void {
    const { camera, fight, shot, lens } = this; this.ground.show(fight, this.drawn, !!shot.bind || !!shot.alone && !!this.slot, !!shot.alone, !shot.on); for (const p of this.shown) p.present(alpha, fight.scene);
    if (this.byLens && lens && shot.turn === undefined && shot.down === undefined && shot.far === undefined && shot.focus === undefined) {
      lens.alpha = alpha; const { fov } = lens.solve(fight.scene, fight.scene.rider.at, this.eye, this.target, camera.aspect); camera.fov = shot.fov ?? fov ?? 38; camera.position.copy(this.eye);
      camera.lookAt(this.target); camera.updateProjectionMatrix();
    } else this.follow();
    this.note(); this.renderer.render(this.world, camera);
  }
  resize(w = this.canvas.clientWidth, h = this.canvas.clientHeight): void { this.renderer.setSize(w, h, false); this.camera.aspect = w / Math.max(1, h); if (this.free) this.camera.updateProjectionMatrix(); else this.look(); }

  // ---- what is drawn over it

  /** Bones as lines; leaves and sockets as dots with their names; or whose each point is, as colours. */
  mark(what: Overlay): void { this.overlay = what; this.over(what); }
  private over(what: Overlay): void {
    this.showing = what; this.unpaint(); for (const s of this.skeletons) { s.removeFromParent(); s.dispose(); } this.skeletons = []; this.dots.visible = false; this.labels.replaceChildren();
    const ids = this.shot.rig ? [this.shot.rig] : this.shot.on ? [this.shot.on] : null;
    if (what === 'bones') for (const root of this.shot.bind ? this.bound.map(b => b.set.object as THREE.Object3D) : this.shown.map(p => p.root)) {
      const s = new THREE.SkeletonHelper(root); (s.material as THREE.LineBasicMaterial).fog = false; s.renderOrder = 99; this.skeletons.push(s); this.world.add(s);
    }
    if (what === 'weights') for (const id of ids ?? this.bound.map(b => b.spec.id)) for (const mesh of this.meshes(id)) {
      this.painted.push({ mesh, geometry: mesh.geometry, material: mesh.material }); mesh.geometry = whose(mesh.geometry); mesh.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    }
  }
  private unpaint(): void { for (const { mesh, geometry, material } of this.painted) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.geometry = geometry; mesh.material = material; } this.painted = []; }
  private note(): void {
    const { showing: overlay, dots, labels, shot, camera } = this, id = shot.rig ?? shot.on;
    if ((overlay !== 'leaves' && overlay !== 'sockets') || !id) { dots.visible = false; if (labels.childElementCount) labels.replaceChildren(); return; }
    const mesh = this.meshes(id)[0]; dots.visible = !!mesh; if (!mesh) { labels.replaceChildren(); return; } mesh.parent!.updateWorldMatrix(true, true); camera.updateMatrixWorld();
    const want = overlay === 'leaves' ? /_vol$|_twist_|^elbow_|^knee_|^shoulder_|^wrist_|^cheek_|^toe_|^chunk_|^shell_|^hump_|^lump_/ : /^socket_|^grip_|^palm_|^sole_/, list = mesh.skeleton.bones.filter(b => want.test(b.name)),
      P = new Float32Array(list.length * 3);
    list.forEach((b, i) => {
      _v.setFromMatrixPosition(b.matrixWorld).toArray(P, i * 3); let tag = labels.children[i] as HTMLElement | undefined; if (!tag) labels.append(tag = document.createElement('span'));
      if (tag.textContent !== b.name) tag.textContent = b.name; _v.project(camera);
      tag.style.transform = `translate(${((_v.x + 1) / 2 * this.canvas.clientWidth + 7).toFixed(1)}px,${((1 - _v.y) / 2 * this.canvas.clientHeight - 7).toFixed(1)}px)`; tag.hidden = _v.z > 1;
    });
    while (labels.childElementCount > list.length) labels.lastElementChild!.remove(); const held = dots.geometry.getAttribute('position');
    if (held?.count === list.length) { (held.array as Float32Array).set(P); held.needsUpdate = true; } else {
      dots.geometry.dispose(); dots.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3));
    }
    (dots.material as THREE.PointsMaterial).color.set(overlay === 'leaves' ? '#77edcf' : '#ffd36b');
  }
}

const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });
/** A box round it in the bind pose, whatever its file measures in. */
function bounds(mesh: THREE.SkinnedMesh, out: THREE.Box3): THREE.Box3 { const { geometry: g } = mesh; if (!g.boundingBox) g.computeBoundingBox(); return out.copy(g.boundingBox!).applyMatrix4(mesh.bindMatrix); }
/** The same body, each point in the colours of the joints it belongs to. */
export function whose(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry(), J = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight'), C = new Float32Array(J.count * 3), c = new THREE.Color();
  for (const [n, a] of Object.entries(g.attributes)) if (n !== 'color') out.setAttribute(n, a); out.setIndex(g.index);
  for (let i = 0; i < J.count; i++) for (let k = 0; k < 4; k++) {
    const w = W.getComponent(i, k); if (!w) continue; c.setHSL(J.getComponent(i, k) * .381966 % 1, .62, .56); C[i * 3] += c.r * w; C[i * 3 + 1] += c.g * w; C[i * 3 + 2] += c.b * w;
  }
  return out.setAttribute('color', new THREE.BufferAttribute(C, 3));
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
  /** A metre to a square, where a rig stands by itself. */
  private readonly grid = new THREE.GridHelper(24, 24, 0x7f9a9d, 0xa9bcbd);
  constructor() { this.root.add(this.sand, this.sea, this.rock, this.rider, this.grid); for (const m of [this.sand, this.rock, this.rider]) m.castShadow = m.receiveShadow = true; this.sea.receiveShadow = true; }
  /** How high it lies under what stands on it. */
  floor(y: number, x = 0, z = 0): void { this.grid.position.set(x, y - .004, z); }
  /** `bare`: a rig by itself, on a grid; `alone`: not even that. `rider`: he stands there too. (Not where one rig is looked at from close by: he would be in front of it.) */
  show(fight: ReviewFight, has: ReadonlySet<string>, bare: boolean, alone: boolean, rider: boolean): void {
    const s = fight.scene, round = !bare && !alone; this.sand.visible = this.sea.visible = !has.has('sea') && round; this.rock.visible = round && !has.has('props'); this.sea.position.y = s.water.level; this.grid.visible = bare;
    this.rider.visible = round && rider; this.rider.position.copy(s.rider.at);
    s.stools.forEach((o, i) => {
      const mesh = this.logs[i] ??= new THREE.Mesh(this.log, this.wood); if (!mesh.parent) { this.root.add(mesh); mesh.castShadow = mesh.receiveShadow = true; }
      mesh.visible = !has.has('props') && round && o.state !== 'away' && o.state !== 'broken'; mesh.position.copy(o.at); mesh.scale.set(o.r, o.tall, o.r); mesh.rotation.set(o.tiltX, o.turn, o.tiltZ);
    });
  }
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _d = new THREE.Vector3(), _box = new THREE.Box3();
