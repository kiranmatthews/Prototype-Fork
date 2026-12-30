import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { acceleratedRaycast, computeBoundsTree, type MeshBVH } from 'three-mesh-bvh';
import { sfx } from './audio';
import type { CustomComponent, Level } from './level';
import { standing } from './parkKit/copies';
import { isParkGround, isParkLine, lineOf, packPark } from './parkKit/ride';
import { tube, turned, type Surface } from './parkKit/surfaces';
import type { WreckBeat, WreckKind, WreckPose, WreckRule } from './parkKit/wreck';
import { puffs } from './puffs';
import { Rail } from './rails';
import { PARK_SCALE } from './shopifySkate/riderScale';
import { bodyNormals } from './toonNormals';
import { ToonBatch, type SurfaceId, type ToonPaints, type ToonPart } from './toonPaint';

// WHAT GIVES WAY, MOVES OR HURTS IN A TOON PARK (parkKit/wreck.ts says what there is, and how a level writes it down).
//
// Each thing has a body the board feels, lines it is ground on, and a picture. The body is ground and wall like any of the park's, but it can
// be taken out of the world and put back; one that moves is one of the level's moving platforms, so whoever stands on it is carried. The
// picture is drawn in the park's own paints, and what is painted by where it lies keeps its boards and its soot when it moves.
//
// All of it runs on the level's fixed steps and by nothing else: no chance, no clock of the screen's. A replay breaks the same boards.
// The player tells or asks it four things as he goes: what he stands on (`stood`), what he grinds (`ground`), what he runs into (`meets`), and, at rest,
// whether something slides in under him (`comesUnder`).

/** What meets him: he is knocked off his board and pushed (metres a second), or thrown up. */
export type WreckMeeting = { kind: 'hurt'; push: THREE.Vector3 } | { kind: 'thrown'; up: number; aside: THREE.Vector3 | null };
export type WreckState = 'whole' | 'creaking' | 'falling' | 'gone' | 'rising' | 'lying';

const V = THREE.Vector3, UP = new V(0, 1, 0), RAD = Math.PI / 180;
const GRAVITY = 27;
/** How long boards lie or fall before they are cleared away, and how long the dead take to bring a thing back (seconds). */
const CLEARED = 4.6, RAISED = 1.15, STOOD_UP = 2.4;
/** How far off he must be before anything is brought back beside him (metres from its box); and before anything large that has fallen stands up again: so far that he is not there before it stands. */
const AWAY = 11, WELL_AWAY = STOOD_UP * 20;
/** How high his head is over his wheels; how long what has knocked him down lets him be (seconds); from how far off the eyes follow him (metres). */
const TALL = 2.4, SPARED = 3.2, WATCHED = 90;
/** For how long what slams stirs before it is lifted again (seconds; less if it lies there only briefly). */
const STIRS = .8;
/** From how far off loose boards begin to drop out ahead of him; how soon he must be there, or they are put back (seconds); how near he is when a thing that is just rising stands there at once. */
const SHEDS = 14, FORGOTTEN = 5, CAUGHT = 9;
/** A steady scatter: the same piece always falls the same way. */
const scatter = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const ease = (t: number): number => { const s = THREE.MathUtils.clamp(t, 0, 1); return s * s * (3 - 2 * s); };

interface Piece {
  /** Its corners in the picture: from which one, and how many. */
  first: number; count: number; rest: Float32Array; normal: Float32Array;
  home: THREE.Vector3; size: number;
  at: THREE.Vector3; velocity: THREE.Vector3; turned: THREE.Quaternion; spin: THREE.Vector3;
  wait: number; floor: number | null; still: boolean; gone: boolean;
  /** It has dropped out ahead of him, while the others still hold. */
  shed: boolean;
}
interface Solid { mesh: THREE.Mesh; on: boolean }
type MoverEntry = Level['movers'][number] & { turned: THREE.Quaternion };
interface Line { rail: Rail; rest: THREE.Vector3[] }

export interface WreckThing {
  readonly index: number; readonly name: string; readonly rule: WreckRule;
  readonly pivot: THREE.Vector3; readonly turn: THREE.Quaternion;
  /** Its picture; its body where it was drawn, and, for one that topples, where it stands before. */
  mesh: THREE.Mesh | null; solid: Solid | null; upright: Solid | null; lines: Line[]; pieces: Piece[];
  mover: MoverEntry | null;
  /** All of it where it was drawn, in the world; and, about its pivot, as it lies when it is not turned. */
  readonly box: THREE.Box3; readonly own: THREE.Box3;
  /** Where it is just now: 0 as it was drawn, 1 as its `from` says; where it was a step ago; how much of a ghost it is. */
  amount: number; before: number; ghost: number;
  state: WreckState; t: number;
  /** For a blowhole: its hole's triangles, and its spout. */
  bed: Float32Array; spout: THREE.Mesh | null;
  /** When it last met him: it does so once, then lets him be for a while. */
  met: number;
  /** (a raft gives under his weight: how far it has tipped, and how fast it is tipping) */
  tip: [number, number, number, number]; pressed: THREE.Vector3 | null;
  /** (eyes that watch him: how far they look aside and up just now, of all they can: -1 to 1) */
  gaze: [number, number];
}

interface Gathered { name: string; rule: WreckRule; pivot: THREE.Vector3; turn: THREE.Quaternion; drawn: { c: CustomComponent; part: ToonPart }[]; solid: CustomComponent[]; lines: CustomComponent[] }
/** The rule of a copy of another size: whatever it says in metres is as much larger (the zone that sets it off, the middle it circles about, how far it is moved). */
const sized = (rule: WreckRule, size: readonly number[]): WreckRule => {
  if (size.every(n => n === 1)) return rule; const by = (v: readonly number[]): number[] => v.map((n, i) => i < 6 ? n * size[i % 3] : n), more: Record<string, unknown> = { ...rule };
  if ('zone' in rule) more.zone = by(rule.zone as readonly number[]); if ('hub' in rule) more.hub = by(rule.hub); if ('from' in rule && rule.from.move) more.from = { ...rule.from, move: by(rule.from.move) }; return more as unknown as WreckRule;
};
/** The things of a level, each with its parts where they stand. `placed` gives a part's surface in the world. */
export function gatherWrecks(components: readonly CustomComponent[], placed: (c: CustomComponent) => ToonPart): Gathered[] {
  const things = new Map<string, Gathered>(), rules = new Map<string, { rule: WreckRule; carrier: CustomComponent }>();
  for (const c of components) if (c.wreck?.rule) rules.set(`${c.grp ?? 0}|${c.wreck.of}`, { rule: c.wreck.rule, carrier: c });
  const thing = (c: CustomComponent, copy: number): Gathered | null => {
    const key = `${c.grp ?? 0}|${c.wreck!.of}`, known = things.get(`${key}|${copy}`); if (known) return known;
    const ruled = rules.get(key); if (!ruled) return null;
    // (it stands where the part that carries its rule does: a copy of that part is a thing of its own)
    const carrier = standing(ruled.carrier)[copy] ?? ruled.carrier, turn = new THREE.Quaternion().setFromAxisAngle(UP, (carrier.yaw ?? 0) * RAD), pivot = ruled.rule.pivot, size = carrier.s ?? [1, 1, 1];
    const made: Gathered = { name: copy ? `${c.wreck!.of} ${copy + 1}` : c.wreck!.of, rule: sized(ruled.rule, size), turn, pivot: new V(NaN, 0, 0), drawn: [], solid: [], lines: [] };
    if (pivot) made.pivot.set(pivot[0] * size[0], pivot[1] * size[1], pivot[2] * size[2]).applyQuaternion(turn).add(new V(...carrier.p));
    things.set(`${key}|${copy}`, made); return made;
  };
  for (const c of components) {
    if (!c.wreck) continue;
    if (isParkLine(c)) { const to = thing(c, c.wreck.copy ?? 0); to?.lines.push(c); if (!c.invisible) to?.drawn.push({ c: { ...c, paint: 'rail' }, part: wreckPipe(c) }); continue; }
    if (c.t !== 'mesh') continue;
    standing(c).forEach((one, copy) => { const to = thing(c, copy); if (!to) return; if (!c.invisible && c.paint !== undefined) to.drawn.push({ c: one, part: placed(one) }); if (isParkGround(c)) to.solid.push(one); });
  }
  return [...things.values()];
}

/** The separate pieces of some parts: triangles that share a place (to the millimetre), in whatever part and paint, hold together. */
function split(parts: readonly ToonPart[]): { part: number; triangles: number[] }[][] {
  const ids = new Map<string, number>(), root: number[] = [], own = parts.map(({ vertices: v }) => Array.from({ length: v.length / 3 }, (_, i) => {
    const key = `${Math.round(v[i * 3] * 1e3)},${Math.round(v[i * 3 + 1] * 1e3)},${Math.round(v[i * 3 + 2] * 1e3)}`; let id = ids.get(key); if (id === undefined) { ids.set(key, id = root.length); root.push(id); } return id;
  }));
  const find = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  parts.forEach(({ indices: f }, n) => { for (let t = 0; t + 2 < f.length; t += 3) { const a = find(own[n][f[t]]); root[find(own[n][f[t + 1]])] = a; root[find(own[n][f[t + 2]])] = a; } });
  const pieces = new Map<number, Map<number, number[]>>();
  parts.forEach(({ indices: f }, n) => { for (let t = 0; t + 2 < f.length; t += 3) { const key = find(own[n][f[t]]); let piece = pieces.get(key); if (!piece) pieces.set(key, piece = new Map()); const list = piece.get(n); if (list) list.push(f[t], f[t + 1], f[t + 2]); else piece.set(n, [f[t], f[t + 1], f[t + 2]]); } });
  return [...pieces.values()].map(piece => [...piece].map(([part, triangles]) => ({ part, triangles })));
}
/** Some triangles of a part as a part of their own. */
function some({ vertices: v, normals: n, uvs }: ToonPart, triangles: readonly number[]): ToonPart {
  const ids = new Map<number, number>(), out = { vertices: [] as number[], normals: [] as number[], uvs: [] as number[], indices: [] as number[] };
  for (const i of triangles) { let id = ids.get(i); if (id === undefined) { ids.set(i, id = ids.size); for (let k = 0; k < 3; k++) { out.vertices.push(v[i * 3 + k]); out.normals.push(n![i * 3 + k]); } out.uvs.push(uvs?.[i * 2] ?? 0, uvs?.[i * 2 + 1] ?? 0); } out.indices.push(id); }
  return out;
}

const FALLS: ReadonlySet<WreckKind> = new Set(['gives', 'smashes']), MOVES: ReadonlySet<WreckKind> = new Set(['turns', 'circles', 'swings', 'slams', 'floats']);
const GHOST = '#8dffba';
/** Two places nearer than this are one (metres). */
const TOUCH = 2e-3;
const push = new V(), spot = new V(), local = new V(), toward = new V(), turn = new THREE.Quaternion(), lean = new THREE.Quaternion(), about = new V(), box = new THREE.Box3(), face = new THREE.Triangle();

export class ToonWrecks {
  readonly things: WreckThing[] = [];
  private readonly rails = new Map<Rail, WreckThing>();
  private readonly ray = new THREE.Raycaster();
  private readonly owned: { dispose(): void }[] = [];
  private readonly sea: number | null;
  /** The level's time, as this counts it; and how much the ground shakes just now (0 to 1). */
  time = 0; shake = 0;

  constructor(private readonly level: Level, private readonly root: THREE.Object3D, private readonly paints: ToonPaints, components: readonly CustomComponent[], placed: (c: CustomComponent) => ToonPart,
    options: { made: (paint: string) => string; /** How high the sea stands, if there is one. */ sea: number | null }) {
    this.sea = options.sea; this.ray.ray.direction.set(0, -1, 0);
    const solids: THREE.Mesh[] = [], rails: Rail[] = [];
    for (const from of gatherWrecks(components, placed)) {
      const thing = this.build(from, options); this.things.push(thing);
      for (const solid of [thing.solid, thing.upright]) if (solid) solids.push(solid.mesh);
      for (const { rail } of thing.lines) { rails.push(rail); this.rails.set(rail, thing); }
    }
    if (solids.length || rails.length) level.addCollisionSurfaces(solids, rails);
    for (const mesh of solids) level.parkSurfaces?.add(mesh);
    for (const { mover } of this.things) if (mover) level.movers.push(mover);
    this.reset(true);
    if (this.things.length) void sfx.prepare(['bridgeStepLeft', 'bridgeStepRight']); // (its creaks: the game loads them only for whoever asks)
  }

  // ---- how a thing is made ------------------------------------------------------------------------------------------
  private build(from: Gathered, { made }: { made: (paint: string) => string }): WreckThing {
    const index = this.things.length, { rule, turn: yaw } = from, all = new THREE.Box3(), bed: number[] = [];
    for (const { part } of from.drawn) for (let i = 0; i < part.vertices.length; i += 3) all.expandByPoint(spot.set(part.vertices[i], part.vertices[i + 1], part.vertices[i + 2]));
    const pivot = Number.isNaN(from.pivot.x) ? all.getCenter(new V()) : from.pivot;
    if (rule.does === 'blows') for (const { part } of from.drawn) for (let t = 0; t + 2 < part.indices.length; t += 3) for (let k = 0; k < 3; k++) { const i = part.indices[t + k] * 3; bed.push(part.vertices[i], part.vertices[i + 1], part.vertices[i + 2]); }
    const seen = from.drawn, thing: WreckThing = { index, name: from.name, rule, pivot, turn: yaw, mesh: null, solid: null, upright: null, lines: [], pieces: [], mover: null,
      box: all, own: new THREE.Box3(), amount: 0, before: 0, ghost: 0, state: 'whole', t: 0, bed: Float32Array.from(bed), spout: null, met: -Infinity, tip: [0, 0, 0, 0], pressed: null, gaze: [0, 0] };
    if (rule.does === 'blows') this.fountain(thing, rule.high ?? 5);
    if (seen.length) this.picture(thing, seen);
    if (from.solid.length) {
      thing.solid = this.solid(thing, from.solid, made, MOVES.has(rule.does));
      if (rule.does === 'topples') { thing.amount = 1; this.pose(thing); thing.upright = this.solid(thing, from.solid, made, false, thing.mesh ?? this.frame(thing)); thing.amount = 0; }
    }
    const body = thing.solid?.mesh.geometry ?? thing.mesh?.geometry; if (body) { body.computeBoundingBox(); thing.own.copy(body.boundingBox!); if (thing.solid && !MOVES.has(rule.does)) thing.own.translate(pivot.clone().negate()); }
    for (const c of from.lines) { const points = lineOf(c).map(p => new V(...p)), rail = new Rail(points, false, c.closed === true); rail.object.name = c.nm ?? thing.name; rail.letsGo = true; thing.lines.push({ rail, rest: rail.points.map(p => p.clone()) }); if (!c.invisible) all.expandByPoint(points[0]); }
    if (thing.solid && MOVES.has(rule.does)) {
      thing.solid.mesh.userData.moverId = this.level.movers.length + this.things.filter(t => t.mover).length; thing.solid.mesh.userData.conveyorBelt = rule.does === 'turns' || rule.does === 'swings'; // (whoever rolls off it keeps the way it gave him)
      thing.mover = { mesh: thing.solid.mesh, base: pivot.clone(), axisV: UP.clone(), amp: 0, speed: 0, phase: 0, lastDelta: new V(), carry: new THREE.Matrix4(), turned: new THREE.Quaternion() };
    }
    return thing;
  }

  /** What is drawn of it: one mesh. One that comes apart keeps the place of each of its pieces in it, and each has a line of ink of its own. */
  private picture(thing: WreckThing, seen: readonly { c: CustomComponent; part: ToonPart }[]): void {
    const { paints } = this, batch = new ToonBatch(paints), ids = new Map<string, SurfaceId>(), id = (key: string): SurfaceId => { let own = ids.get(key); if (!own) ids.set(key, own = paints.nextId()); return own; };
    const normals = bodyNormals(seen.map(({ part }) => part)), parts = seen.map(({ part }, i): ToonPart => ({ ...part, normals: normals[i] }));
    const from: { first: number; count: number }[] = [];
    if (FALLS.has(thing.rule.does)) split(parts).forEach((piece, n) => { const first = batch.corners; for (const { part, triangles } of piece) batch.add(some(parts[part], triangles), seen[part].c.paint!, id(`${n}|${seen[part].c.paint}`)); from.push({ first, count: batch.corners - first }); });
    else parts.forEach((part, i) => batch.add(part, seen[i].c.paint!, id(`${seen[i].c.nm}|${seen[i].c.paint}`)));
    const mesh = batch.mesh(`Wreck ${thing.name}`, seen.some(({ c }) => c.castShadow !== false)); if (!mesh) return;
    const { geometry } = mesh, position = geometry.getAttribute('position') as THREE.BufferAttribute, normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
    geometry.setAttribute('_rest', position.clone()); geometry.setAttribute('_restN', normal.clone());
    for (const { first, count } of from) {
      const home = new V(); for (let i = 0; i < count; i++) home.add(spot.fromBufferAttribute(position, first + i)); home.divideScalar(count);
      const rest = new Float32Array(count * 3), out = new Float32Array(count * 3); let size = 0;
      for (let i = 0; i < count; i++) { spot.fromBufferAttribute(position, first + i).sub(home).toArray(rest, i * 3); size = Math.max(size, spot.length()); spot.fromBufferAttribute(normal, first + i).toArray(out, i * 3); }
      thing.pieces.push({ first, count, rest, normal: out, home, size, at: home.clone(), velocity: new V(), turned: new THREE.Quaternion(), spin: new V(), wait: 0, floor: null, still: false, gone: false, shed: false });
    }
    if (from.length) { position.setUsage(THREE.DynamicDrawUsage); normal.setUsage(THREE.DynamicDrawUsage); } // (its pieces are moved one by one, in the world)
    else { position.applyMatrix4(new THREE.Matrix4().makeTranslation(thing.pivot.clone().negate())); geometry.computeBoundingBox(); geometry.computeBoundingSphere(); mesh.position.copy(thing.pivot); }
    const material = mesh.material = paints.material('what may move', { defines: { TOON_REST: '' }, uniforms: { uGhost: { value: 0 }, uGhostColour: { value: new THREE.Color(GHOST) } } });
    mesh.onBeforeRender = () => { if (material.uniforms.uGhost.value === thing.ghost) return; material.uniforms.uGhost.value = thing.ghost; material.uniformsNeedUpdate = true; };
    thing.mesh = mesh; this.root.add(mesh);
  }

  /** The spout of a blowhole: a column of water that swells into a head of foam. It stands at its full height here, and is let up and down. */
  private fountain(thing: WreckThing, high: number): void {
    const { paints } = this, size = thing.box.getSize(new V()), r = Math.max(.35, Math.min(size.x, size.z) / 2), column = turned(0, 0, [[r * .74, 0], [r * .6, high * .24], [r * .58, high * .5], [r * .72, high * .72], [r * 1.06, high * .84]], { sides: 12 }), batch = new ToonBatch(paints);
    const head = turned(0, 0, [[r * .7, high * .74], [r * 1.24, high * .8], [r * 1.36, high * .88], [r * 1.12, high * .96], [r * .62, high * 1.02], [0, high * 1.04]], { sides: 12 }), foot = turned(0, 0, [[r * 1.18, 0], [r * 1.02, high * .06], [r * .6, high * .1]], { sides: 12 });
    const part = ({ positions, normals, uvs, indices }: Surface): ToonPart => ({ vertices: positions, normals, uvs, indices });
    const white = paints.fresh('#eef5ea'), foam = paints.nextId(); batch.add(part(column), paints.fresh('#8fc4bb'), paints.nextId()); batch.add(part(head), white, foam); batch.add(part(foot), white, foam);
    for (let i = 0; i < 7; i++) { const a = i * 2.4, out = r * (1.2 + .5 * scatter(i)), drop = turned(Math.cos(a) * out, Math.sin(a) * out, [[0, -.5], [.7, -.25], [1, .1], [.6, .5], [0, .62]].map(([w, y]): [number, number] => [w * r * (.16 + .12 * scatter(i + 5)), high * (.62 + .4 * scatter(i + 9)) + y * r * .4]), { sides: 6 }); batch.add(part(drop), white, foam); }
    const mesh = batch.mesh(`Spout ${thing.name}`, true); if (!mesh) return; mesh.position.copy(thing.pivot).y = thing.box.max.y; mesh.visible = false; thing.spout = mesh; this.root.add(mesh);
  }

  private frame(thing: WreckThing): THREE.Object3D { const o = new THREE.Object3D(); this.poseOf(thing, o.position, o.quaternion); return o; }
  /** Its body: ground and wall like the park's own (parkKit/ride.ts hands them over the same way). Where it moves its corners lie about its pivot; where `at` is given it stands as that does. */
  private solid(thing: WreckThing, parts: readonly CustomComponent[], made: (paint: string) => string, moves: boolean, at?: THREE.Object3D): Solid {
    const { header, floats, indices } = packPark(parts.map(c => ({ ...c, copies: undefined })), [], [], made), positions: number[] = [], index: number[] = [], areas = new Map<string, number>();
    for (const c of header.colliders) {
      const first = positions.length / 3; for (const v of floats.subarray(c.vertices![0], c.vertices![0] + c.vertices![1])) positions.push(v * PARK_SCALE);
      for (const i of indices.subarray(c.indices![0], c.indices![0] + c.indices![1])) index.push(first + i);
      if (c.surface) areas.set(c.surface, (areas.get(c.surface) ?? 0) + c.indices![1]);
    }
    if (at) at.updateMatrixWorld(true);
    if (at || moves) for (let i = 0; i < positions.length; i += 3) { spot.set(positions[i], positions[i + 1], positions[i + 2]).sub(thing.pivot); if (at) spot.applyMatrix4(at.matrixWorld); spot.toArray(positions, i); }
    const corners = new THREE.BufferGeometry(); corners.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); corners.setIndex(index);
    // (smooth along a slope, sharp round an edge: the board lies by these)
    const geometry = toCreasedNormals(corners, 30 * RAD); corners.dispose(); geometry.computeBoundingBox(); geometry.computeBoundingSphere(); computeBoundsTree.call(geometry);
    // (the walls of a tub stop nobody from behind: so whoever stands in the way of one comes in through its side, and stays in)
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: thing.rule.does === 'circles' ? THREE.FrontSide : THREE.DoubleSide, visible: false })); mesh.raycast = acceleratedRaycast; mesh.name = `${thing.name}${at ? ' (standing)' : ''}`;
    if (moves) { mesh.position.copy(thing.pivot); mesh.updateMatrixWorld(true); }
    // (`unsafe`: nobody is ever put back on it. Whoever fell with it would fall again. `bursts`: the camera does not count on it when it looks ahead)
    mesh.userData = { authoredGround: true, bursts: thing.rule.does === 'smashes', solidSides: true, smoothCollision: true, vert: false, edgeGrinding: false, solidDynamic: moves, wreck: thing.index, unsafe: true, sweptLanding: !moves, surfaceName: [...areas].reduce((a, b) => b[1] > a[1] ? b : a, ['', 0])[0] || undefined };
    this.owned.push(geometry, mesh.material as THREE.Material); return { mesh, on: true };
  }

  // ---- how it is moved ----------------------------------------------------------------------------------------------
  /** Where its pivot is and how it is turned, `amount` of the way to where its rule says it comes from. */
  private poseOf({ rule, pivot, turn: yaw, amount }: WreckThing, at: THREE.Vector3, turned: THREE.Quaternion): void {
    at.copy(pivot); turned.identity(); const from: WreckPose | undefined = rule.does === 'topples' || rule.does === 'slams' ? rule.from : undefined; if (!from || amount === 0) return;
    if (from.turn) turned.setFromAxisAngle(about.set(...(from.axis ?? [1, 0, 0]) as [number, number, number]).normalize().applyQuaternion(yaw), from.turn * RAD * amount);
    if (from.move) at.addScaledVector(about.set(...from.move as [number, number, number]).applyQuaternion(yaw), amount);
  }
  private pose(thing: WreckThing, tremble = 0): void {
    const { mesh } = thing; if (!mesh) return; this.poseOf(thing, mesh.position, mesh.quaternion);
    if (tremble) { const s = this.time; mesh.position.x += Math.sin(s * 71) * tremble; mesh.position.z += Math.cos(s * 57) * tremble; mesh.position.y += Math.abs(Math.sin(s * 63)) * tremble * .5; }
  }
  /** A thing that moves: its body and its picture go together; the level's moving platforms carry whoever is on it (Level.update runs them right after this). */
  private set(thing: WreckThing, at: THREE.Vector3, turned: THREE.Quaternion): void {
    if (thing.mover) { thing.mover.base.copy(at); thing.mover.turned.copy(turned); }
    if (thing.mesh) { thing.mesh.position.copy(at); thing.mesh.quaternion.copy(turned); }
    this.lines(thing, at, turned);
  }
  private lines(thing: WreckThing, at: THREE.Vector3, turned: THREE.Quaternion): void {
    for (const { rail, rest } of thing.lines) { rest.forEach((p, i) => rail.points[i].copy(p).sub(thing.pivot).applyQuaternion(turned).add(at)); rail.rebake(); }
  }
  private put(solid: Solid | null, on: boolean): void {
    if (!solid || solid.on === on) return; solid.on = solid.mesh.userData.standing = on; const { groundMeshes, parkSurfaces } = this.level, at = groundMeshes.indexOf(solid.mesh);
    if (on) { if (at < 0) groundMeshes.push(solid.mesh); parkSurfaces?.add(solid.mesh); } else { if (at >= 0) groundMeshes.splice(at, 1); parkSurfaces?.remove(solid.mesh); }
  }
  private hold(thing: WreckThing, on: boolean): void { for (const { rail } of thing.lines) rail.grindable = on; }

  // ---- what the player tells it, and asks ---------------------------------------------------------------------------
  /** He stands or rolls on this body (every step he does). */
  stood(mesh: THREE.Object3D, at: THREE.Vector3): void { const thing = this.things[mesh.userData.wreck as number]; if (thing) this.touched(thing, at); }
  /** Does the floor of something that moves come in under one who stands still here, no higher than `step`? (A board at rest does not look what is under it by itself: player.ts.) */
  comesUnder(at: THREE.Vector3, step: number): boolean {
    return this.things.some(({ mover, own }) => mover && own.distanceToPoint(spot.copy(at).sub(mover.mesh.position).applyQuaternion(turn.copy(mover.mesh.quaternion).invert())) < step);
  }
  /** He grinds this line. */
  ground(rail: Rail, at: THREE.Vector3): void { const thing = this.rails.get(rail); if (thing) this.touched(thing, at); }
  private touched(thing: WreckThing, at: THREE.Vector3): void {
    thing.pressed = (thing.pressed ?? new V()).copy(at);
    if (thing.rule.does !== 'gives' || thing.state !== 'whole') return;
    thing.state = 'creaking'; thing.t = 0; this.sound('bridgeStepLeft', at, .9, .62 + .3 * scatter(thing.index)); this.dust(at, 1, 3);
  }

  /** What he runs into on this step, from `before` to `at`. `body` is what walls stop of him (it ends at his hips). He is `open` to being hurt unless he is down already, or has only just got up. Asked before walls stop him, so that what he bursts through never does. */
  meets(body: THREE.Box3, before: THREE.Vector3, at: THREE.Vector3, dt: number, open: boolean): WreckMeeting | null {
    const fast = Math.hypot(at.x - before.x, at.z - before.z) / Math.max(dt, 1e-4); let met: WreckMeeting | null = null;
    for (const thing of this.things) {
      const { rule } = thing;
      // (what has knocked him down goes through him until he has had time to get away: it neither lifts one who lies in its way nor shoves one who gets up)
      if (rule.does === 'swings' && rule.knocks) this.put(thing.solid, open && this.time - thing.met >= SPARED);
      if (rule.does === 'smashes') {
        if (thing.state !== 'whole' || fast < (rule.speed ?? 7) || fast > 90) continue;
        // (a step ahead of him as well: he never feels it)
        box.copy(body); box.max.y = Math.max(box.max.y, at.y + TALL); box.union(toward.subVectors(at, before).setY(0).multiplyScalar(1.4) && box.clone().translate(toward)).expandByScalar(.08);
        if (box.intersectsBox(thing.box)) this.burst(thing, at, toward.subVectors(at, before).divideScalar(Math.max(dt, 1e-4)));
        continue;
      }
      if (met || !open) continue;
      if (rule.does === 'blows') {
        if (thing.amount < .5 || this.time - thing.met < rule.beat.on + .6 || !this.over(thing, at, rule.high ?? 5, .3)) continue;
        thing.met = this.time; met = { kind: 'thrown', up: rule.up, aside: rule.aside ? new V(rule.aside[0], 0, rule.aside[1]).applyQuaternion(thing.turn) : null }; this.sound('woosh3', at, 1, .7); puffs.burst('steam', at.x, at.y + .6, at.z, { count: 6, strength: 1.6 }); continue;
      }
      const strikes = rule.does === 'topples' ? thing.state === 'falling' : rule.does === 'slams' ? thing.state === 'falling' : rule.does === 'swings' && rule.knocks === true; if (!strikes || !thing.solid || this.time - thing.met < SPARED) continue; // (what is only seen strikes nobody)
      // does any of him touch it, as it is turned just now? (He may as well stand where it has a hole.)
      const frame = thing.mover?.mesh ?? thing.mesh; if (!frame) continue; turn.copy(frame.quaternion).invert();
      if (![.3, 1.2, 2.2].some(h => this.within3(thing, local.set(at.x, at.y + h, at.z).sub(frame.position).applyQuaternion(turn)))) continue;
      const v = this.velocity(thing, spot.set(at.x, at.y + 1, at.z), dt); if (rule.does === 'swings' && v.length() < 2.2) continue;
      push.copy(v).setY(0); if (push.length() > 13) push.setLength(13); if (push.length() < 4) { toward.subVectors(at, frame.position).setY(0); if (toward.lengthSq() < .01) toward.set(1, 0, 0); push.add(toward.setLength(5)); }
      thing.met = this.time; met = { kind: 'hurt', push: push.clone().setY(5) }; this.sound('crunch', at, .9, .8);
    }
    return met;
  }
  /** Is this place, given about its pivot as it lies when it is not turned, in its body or less than a shoulder's breadth from it? */
  private within3(thing: WreckThing, at: THREE.Vector3): boolean {
    if (thing.own.distanceToPoint(at) > .42) return false; const body = thing.solid?.mesh.geometry; if (!body?.boundsTree) return true;
    const p = thing.solid!.mesh.userData.solidDynamic ? at : spot.copy(at).add(thing.pivot), near = (body.boundsTree as MeshBVH).closestPointToPoint(p, this.closest, 0, 1e3); if (!near) return false; if (near.distance < .42) return true;
    // Further from its skin than that he is in it only if the skin there shows him its back. Where the nearest place is an edge or a corner no one face can say so:
    // all that meet there do, each by the angle it fills (one that is turned away from him says nothing about a bar he passes a metre off).
    const skin = near.point.clone(), looks = new V(), corner = [face.a, face.b, face.c], side = (k: number): THREE.Vector3 => toward.subVectors(corner[(k + 1) % 3], corner[k]);
    (body.boundsTree as MeshBVH).shapecast({ intersectsBounds: b => b.distanceToPoint(skin) < TOUCH, intersectsTriangle: tri => {
      face.copy(tri); if (face.closestPointToPoint(skin, about).distanceTo(skin) > TOUCH) return false;
      const end = corner.findIndex(c => c.distanceTo(skin) < TOUCH), edge = corner.some((c, k) => side(k).cross(about.subVectors(skin, c)).length() < TOUCH * corner[(k + 1) % 3].distanceTo(c));
      looks.addScaledVector(face.getNormal(push), end >= 0 ? side(end).angleTo(about.subVectors(corner[(end + 2) % 3], corner[end])) : edge ? Math.PI : 2 * Math.PI); return false;
    } });
    return looks.dot(about.subVectors(p, skin)) < 0;
  }
  private readonly closest = { point: new V(), distance: 0, faceIndex: 0 };
  /** Is he over one of its parts, no higher than `high`? */
  private over({ bed, box: all }: WreckThing, p: THREE.Vector3, high: number, reach: number): boolean {
    if (p.x < all.min.x - reach || p.x > all.max.x + reach || p.z < all.min.z - reach || p.z > all.max.z + reach || p.y < all.min.y - .4 || p.y > all.max.y + high) return false;
    for (let t = 0; t + 8 < bed.length; t += 9) {
      let sign = 0, out = false; for (let k = 0; k < 3 && !out; k++) { const a = t + k * 3, b = t + (k + 1) % 3 * 3, dx = bed[b] - bed[a], dz = bed[b + 2] - bed[a + 2], l = Math.hypot(dx, dz) || 1, d = (dx * (p.z - bed[a + 2]) - dz * (p.x - bed[a])) / l; if (Math.abs(d) <= reach) continue; if (sign === 0) sign = Math.sign(d); else if (Math.sign(d) !== sign) out = true; }
      if (!out && p.y < Math.max(bed[t + 1], bed[t + 4], bed[t + 7]) + high) return true;
    }
    return false;
  }
  /** How fast this place of a moving thing goes. */
  private velocity(thing: WreckThing, at: THREE.Vector3, dt: number): THREE.Vector3 {
    const frame = thing.mover?.mesh ?? thing.mesh!, now = new V().copy(at).sub(frame.position).applyQuaternion(turn.copy(frame.quaternion).invert()), keep = thing.amount, time = this.time;
    // (where it was a step ago, by its own rule)
    this.time -= dt; const was = new THREE.Object3D(); if (thing.rule.does === 'swings') this.swing(thing, was.position, was.quaternion); else { thing.amount = thing.before; this.poseOf(thing, was.position, was.quaternion); }
    this.time = time; thing.amount = keep; now.applyQuaternion(was.quaternion).add(was.position); return new V().subVectors(at, now).divideScalar(Math.max(dt, 1e-4));
  }
  private swing({ rule, pivot, turn: yaw }: WreckThing, at: THREE.Vector3, turned: THREE.Quaternion): void {
    if (rule.does !== 'swings') return; at.copy(pivot); turned.setFromAxisAngle(about.set(...(rule.axis ?? [1, 0, 0]) as [number, number, number]).normalize().applyQuaternion(yaw), rule.angle * RAD * Math.sin((this.time - (rule.late ?? 0)) / rule.every * Math.PI * 2));
  }

  // ---- the level's steps --------------------------------------------------------------------------------------------
  /** One of the level's fixed steps, after the rider's own and before its moving platforms are moved. */
  update(dt: number): void {
    if (dt <= 0) return; this.time += dt; this.shake = Math.max(0, this.shake - dt * 1.7); const rider = this.level.playerPos;
    for (const thing of this.things) { this.step(thing, dt, rider); thing.pressed = null; }
  }
  private away(thing: WreckThing, rider: THREE.Vector3, far = AWAY): boolean { return thing.box.distanceToPoint(rider) > far; }
  /** (how far into its round a beat is, and whether it is on) */
  private round({ every, late = 0 }: WreckBeat): number { const p = (this.time - late) % every; return p < 0 ? p + every : p; }

  private step(thing: WreckThing, dt: number, rider: THREE.Vector3): void {
    const { rule } = thing; thing.t += dt; thing.before = thing.amount;
    switch (rule.does) {
      case 'gives': case 'smashes': return this.stepLoose(thing, dt, rider);
      case 'topples': return this.stepTower(thing, dt, rider);
      case 'slams': return this.stepSlam(thing, dt);
      case 'turns': { spot.copy(thing.pivot); turn.setFromAxisAngle(about.set(...(rule.axis ?? [0, 1, 0]) as [number, number, number]).normalize().applyQuaternion(thing.turn), rule.speed * RAD * this.time % (Math.PI * 2)); return this.set(thing, spot, turn); }
      case 'circles': { about.set(...rule.hub as [number, number, number]).applyQuaternion(thing.turn); spot.copy(thing.pivot).add(about); turn.setFromAxisAngle(toward.set(...(rule.axis ?? [0, 0, 1]) as [number, number, number]).normalize().applyQuaternion(thing.turn), (this.time - (rule.late ?? 0)) / rule.every * Math.PI * 2); spot.sub(about.applyQuaternion(turn)); return this.set(thing, spot, turn.identity()); }
      case 'swings': { this.swing(thing, spot, turn); return this.set(thing, spot, turn); }
      case 'floats': return this.stepRaft(thing, dt);
      case 'watches': return this.stepEye(thing, dt, rider);
      case 'blows': {
        // (`amount` is how strong it is: it bubbles a little before it comes, comes at once, and sinks back slowly)
        const { beat, high = 5 } = rule, p = this.round(beat), left = beat.every - p, was = thing.amount; let strong = p < beat.on ? Math.min(1, p / .14) : Math.max(0, 1 - (p - beat.on) / .55);
        if (left < .9) strong = Math.max(strong, .13 * ease((.9 - left) / .25));
        thing.amount = strong; if (was < .5 && strong >= .5) { this.sound('woosh3', thing.pivot, .8, .5); if (thing.pivot.distanceToSquared(this.level.playerPos) < 1600) sfx.waterPlop(); }
        const { spout } = thing; if (!spout) return; spout.visible = strong > .02;
        if (spout.visible) { const live = this.time * 17; spout.scale.set(1 + .05 * Math.sin(live), strong * (1 + .05 * Math.sin(live * .73)), 1 + .05 * Math.cos(live * .9)); spout.rotation.y = this.time * 2.1; if (strong > .9 && Math.floor(this.time * 9) !== Math.floor((this.time - dt) * 9)) puffs.burst('steam', thing.pivot.x, thing.pivot.y + high * .96, thing.pivot.z, { count: 1, strength: 1.1, ambient: true }); }
      }
    }
  }

  // boards that fall, and what he bursts through
  private stepLoose(thing: WreckThing, dt: number, rider: THREE.Vector3): void {
    const { rule } = thing; if (rule.does !== 'gives' && rule.does !== 'smashes') return;
    if (thing.state === 'whole') { if (rule.does === 'gives' && rule.sheds !== false) this.shed(thing, dt, rider); return; }
    if (thing.state === 'creaking') {
      const hold = rule.does === 'gives' ? rule.hold ?? .45 : 0, k = Math.min(1, thing.t / Math.max(hold, .01));
      // (each board trembles by itself, and they sag towards him)
      this.fly(thing, dt, false);
      for (const [i, p] of thing.pieces.entries()) { if (p.shed) continue; p.at.copy(p.home); p.at.y -= k * (.03 + .05 * scatter(i)) + Math.abs(Math.sin(thing.t * (47 + 9 * scatter(i + 9)))) * .035 * k; p.turned.setFromAxisAngle(about.set(scatter(i + 3) - .5, 0, scatter(i + 5) - .5).normalize(), Math.sin(thing.t * (39 + 14 * scatter(i))) * .02 * k); }
      this.write(thing); if (thing.t < hold) return;
      this.fall(thing, rider, null); return;
    }
    if (thing.state === 'falling') {
      this.fly(thing, dt, true); this.write(thing); if (thing.t < CLEARED) return;
      thing.state = 'gone'; thing.t = 0; if (thing.mesh) thing.mesh.visible = false; return;
    }
    if (thing.state === 'gone') { if (thing.t < Math.max(0, (rule.back ?? (rule.does === 'gives' ? 9 : 14)) - CLEARED) || !this.away(thing, rider)) return; this.raise(thing, true); }
    if (thing.state === 'rising') {
      // (he is all but there: then it is there at once. A ghost carries nobody)
      const near = thing.box.distanceToPoint(rider); if (near < CAUGHT && near > 1.2) { this.whole(thing); return; }
      const all = RAISED + .5; thing.ghost = thing.t < all - .3 ? .82 : .82 * Math.max(0, (all - thing.t) / .3);
      for (const [i, p] of thing.pieces.entries()) { if (!p.shed) continue; const k = 1 - ease((thing.t - .5 * scatter(i + 2)) / RAISED); p.at.copy(p.home).add(about.set((scatter(i + 4) - .5) * 3.4, -5.5, (scatter(i + 6) - .5) * 3.4).multiplyScalar(k)); p.turned.setFromAxisAngle(about.set(scatter(i) - .5, scatter(i + 1) - .5, scatter(i + 7) - .5).normalize(), k * 2.6); }
      this.write(thing); if (thing.t < all) return;
      if (near < 1.2) return; // (never into him)
      this.whole(thing);
    }
  }
  /** The dead bring it back: all of it, or the boards that dropped out. */
  private raise(thing: WreckThing, all: boolean): void {
    thing.state = 'rising'; thing.t = 0; if (all) for (const p of thing.pieces) p.shed = true; for (const p of thing.pieces) p.gone = false; if (thing.mesh) { thing.mesh.visible = true; thing.mesh.frustumCulled = false; } this.sound('woosh', thing.pivot, .35, .6);
  }
  /** He comes, at its height: every third of its boards drops out ahead of him, one after another. All of it still holds him, for its body is one piece. If he turns away they are put back. */
  private shed(thing: WreckThing, dt: number, rider: THREE.Vector3): void {
    const { pieces, box: all } = thing, far = all.distanceToPoint(rider), out = pieces.length > 1 && pieces[1].shed;
    if (!out) {
      if (far > SHEDS || pieces.length < 6 || rider.y < all.min.y - 1 - far * .15 || rider.y > all.max.y + 3) return; /* (he may come from below, uphill) */ thing.t = 0; if (thing.mesh) thing.mesh.frustumCulled = false;
      for (let i = 1; i < pieces.length; i += 3) { const p = pieces[i]; p.shed = true; this.drop(p, i, .3 * scatter(i + thing.index), 7); }
      this.sound('crateBreak2', all.clampPoint(rider, spot), .6, .8); return;
    }
    if (thing.t > FORGOTTEN && far > SHEDS + 2) { this.raise(thing, false); return; } // (farther off than they dropped, or they would do both in turn)
    if (thing.t < CLEARED) { this.fly(thing, dt, false); this.write(thing); }
  }
  private fall(thing: WreckThing, rider: THREE.Vector3, blast: THREE.Vector3 | null): void {
    thing.state = 'falling'; thing.t = 0; this.put(thing.solid, false); this.hold(thing, false); if (thing.mesh) thing.mesh.frustumCulled = false;
    for (const [i, p] of thing.pieces.entries()) {
      if (p.shed) continue; this.drop(p, i, blast ? 0 : p.home.distanceTo(rider) / 17 + .1 * scatter(i + 8), blast ? 15 : 7);
      if (blast) { about.subVectors(p.home, rider).setY(0).normalize(); p.velocity.copy(blast).multiplyScalar(.42 + .4 * scatter(i + 11)).addScaledVector(about, 2 + 3 * scatter(i + 12)); p.velocity.y = 2.5 + 5 * scatter(i + 13); }
    }
    this.sound(blast ? 'crateBreak1' : 'crunch', thing.pivot, blast ? .95 : .8, blast ? .9 : .78); if (!blast) this.sound('crateBreak2', thing.pivot, .55, .7); this.dust(thing.pivot, 4, blast ? 9 : 7); if (!blast) this.quake(.35, thing.pivot);
  }
  /** A piece lets go, after so many seconds. */
  private drop(p: Piece, i: number, wait: number, turns: number): void {
    p.wait = wait; p.still = p.gone = false; p.velocity.set((scatter(i + 14) - .5) * 1.6, -.6 * scatter(i + 15), (scatter(i + 16) - .5) * 1.6);
    p.spin.set(scatter(i + 17) - .5, (scatter(i + 18) - .5) * .5, scatter(i + 19) - .5).multiplyScalar(turns); p.floor = this.under(p.home);
  }
  private burst(thing: WreckThing, at: THREE.Vector3, v: THREE.Vector3): void { this.fall(thing, at, v.clone().setY(0)); }
  /** What a piece falls onto: the park, or nothing (then the sea has it). */
  private under(p: THREE.Vector3): number | null {
    this.ray.ray.origin.copy(p).y -= .05; this.ray.far = 60; const hit = this.level.raycastGround(this.ray).find(h => !h.object.userData.outOfBounds && !h.object.userData.unsafe && h.face); return hit && (this.sea === null || hit.point.y > this.sea) ? hit.point.y : null;
  }
  /** (`all`: or only what has dropped out ahead of him) */
  private fly(thing: WreckThing, dt: number, all: boolean): void {
    let splashes = 0;
    for (const p of thing.pieces) {
      if (!all && !p.shed) continue; if (p.wait > 0) { p.wait -= dt; continue; } if (p.still || p.gone) continue;
      p.velocity.y -= GRAVITY * dt; p.at.addScaledVector(p.velocity, dt); const w = p.spin.length(); if (w > 1e-4) p.turned.premultiply(lean.setFromAxisAngle(about.copy(p.spin).divideScalar(w), w * dt));
      const low = p.size * .22;
      if (p.floor !== null && p.velocity.y < 0 && p.at.y - low < p.floor) { p.at.y = p.floor + low; if (p.velocity.y < -5) { p.velocity.y *= -.26; p.velocity.x *= .5; p.velocity.z *= .5; p.spin.multiplyScalar(.45); } else p.still = true; }
      else if (p.floor === null && this.sea !== null && p.at.y < this.sea - .2) { p.gone = true; if (splashes++ < 2) puffs.burst('steam', p.at.x, this.sea + .2, p.at.z, { count: 3, strength: 1.2 }); if (splashes === 1 && p.at.distanceToSquared(this.level.playerPos) < 1600) sfx.waterPlop(); }
    }
  }
  private write(thing: WreckThing): void {
    const { mesh } = thing; if (!mesh) return; const position = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, normal = mesh.geometry.getAttribute('normal') as THREE.BufferAttribute;
    // (over their last half second they shrink away)
    const small = thing.state === 'falling' ? THREE.MathUtils.clamp((CLEARED - thing.t) / .5, 0, 1) : 1;
    for (const p of thing.pieces) { const size = p.gone ? 0 : small; for (let i = 0; i < p.count; i++) { spot.fromArray(p.rest, i * 3).multiplyScalar(size).applyQuaternion(p.turned).add(p.at); position.setXYZ(p.first + i, spot.x, spot.y, spot.z); spot.fromArray(p.normal, i * 3).applyQuaternion(p.turned); normal.setXYZ(p.first + i, spot.x, spot.y, spot.z); } }
    position.needsUpdate = normal.needsUpdate = true;
  }
  private whole(thing: WreckThing): void {
    thing.state = 'whole'; thing.t = 0; thing.ghost = 0; for (const p of thing.pieces) { p.at.copy(p.home); p.turned.identity(); p.velocity.set(0, 0, 0); p.wait = 0; p.still = p.gone = p.shed = false; }
    if (thing.mesh) { thing.mesh.visible = true; thing.mesh.frustumCulled = true; } this.write(thing); this.put(thing.solid, true); this.hold(thing, true);
  }

  // what comes down and stays down
  private stepTower(thing: WreckThing, dt: number, rider: THREE.Vector3): void {
    const { rule } = thing; if (rule.does !== 'topples') return; const { hold = .6, seconds = 1.1, back = 40 } = rule;
    // (a sheet of wood claps, a wall thunders; and it is heard from where it will lie, not from its hinge, which may be far off)
    const big = THREE.MathUtils.clamp((thing.box.min.distanceTo(thing.box.max) - 2) / 8, 0, 1), near = (): THREE.Vector3 => thing.box.clampPoint(rider, spot);
    if (thing.state === 'whole') { if (!this.within(thing, rider)) return; thing.state = 'creaking'; thing.t = 0; this.sound('crunch', near(), .3 + .4 * big, .8 - .3 * big); this.dust(thing.pivot, 2, 5); return; }
    if (thing.state === 'creaking') { this.pose(thing, .04 + .07 * Math.min(1, thing.t / Math.max(.01, hold))); if (thing.t < hold) return; thing.state = 'falling'; thing.t = 0; this.put(thing.upright, false); this.sound('woosh', near(), .4 + .5 * big, .8 - .3 * big); }
    if (thing.state === 'falling') {
      const k = Math.min(1, thing.t / seconds); thing.amount = 1 - k ** 2.3; this.pose(thing); if (k < 1) return;
      thing.state = 'lying'; thing.t = 0; thing.amount = 0; this.pose(thing); this.put(thing.solid, true); this.hold(thing, true); this.quake(big, near()); this.sound('tntBoom', near(), .5 * big, .6); this.sound('crunch', near(), .4 + .6 * big, .8 - .35 * big);
      const size = thing.box.getSize(new V()); thing.box.getCenter(spot); for (let i = 0; i < 3 + 6 * big; i++) this.dust(about.set(spot.x + (scatter(i) - .5) * size.x, thing.box.min.y + .3, spot.z + (scatter(i + 20) - .5) * size.z), 5, 6); return;
    }
    if (thing.state === 'lying') {
      if (thing.t < .4) thing.amount = .012 * Math.sin(Math.PI * thing.t / .4) * (1 - thing.t / .4); else thing.amount = 0; this.pose(thing);
      if (thing.t < back || !this.away(thing, rider, thing.solid ? WELL_AWAY : AWAY + 5) || /* (he is on his way to it) */ this.within(thing, rider)) return; thing.state = 'rising'; thing.t = 0; this.put(thing.solid, false); this.hold(thing, false); this.sound('woosh', near(), .5 * big, .5);
    }
    if (thing.state === 'rising') {
      // (he comes while it is on its way up: it comes down again, from where it is)
      if (this.within(thing, rider)) { thing.state = 'falling'; thing.ghost = 0; thing.t = seconds * Math.max(0, 1 - thing.amount) ** (1 / 2.3); return; }
      const k = thing.t / STOOD_UP; thing.ghost = k < .85 ? .82 : .82 * Math.max(0, (1 - k) / .15); thing.amount = ease(k); this.pose(thing); if (k >= 1) this.stand(thing); }
    void dt;
  }
  private stand(thing: WreckThing): void { thing.state = 'whole'; thing.t = 0; thing.ghost = 0; thing.amount = 1; this.pose(thing); this.put(thing.solid, false); this.put(thing.upright, true); this.hold(thing, false); }
  /** Is he in the box that sets it off? */
  private within({ rule, pivot, turn: yaw }: WreckThing, p: THREE.Vector3): boolean {
    if (rule.does !== 'topples') return false; const [x, y, z, w, h, d, turned = 0] = rule.zone; local.copy(p).sub(pivot).applyQuaternion(turn.copy(yaw).invert()).sub(about.set(x, y, z)).applyAxisAngle(UP, -turned * RAD);
    return Math.abs(local.x) < w / 2 && Math.abs(local.y) < h / 2 + .5 && /* (a zone that stands on the ground has his feet in it) */ Math.abs(local.z) < d / 2;
  }

  // what comes down on a beat, and is drawn up again
  private stepSlam(thing: WreckThing, dt: number): void {
    const { rule } = thing; if (rule.does !== 'slams') return; const { beat, warn: WIND = .75, fall: DROP = .2 } = rule, p = this.round(beat), left = beat.every - p, UPWARD = Math.min(rule.lift ?? 1.5, (beat.every - beat.on) * .45);
    let amount = 1, state: WreckState = 'whole';
    if (p < beat.on) { amount = 0; state = 'lying'; if (p < .3) amount = .02 * Math.sin(Math.PI * p / .3); }
    else if (p < beat.on + UPWARD) { amount = ease((p - beat.on) / UPWARD); state = 'rising'; }
    else if (left < DROP) { amount = 1.07 * (1 - (1 - left / DROP) ** 1.8); state = 'falling'; }
    else if (left < DROP + WIND) { const k = 1 - (left - DROP) / WIND; amount = 1 + .07 * ease(k) + Math.sin(this.time * 60) * .006 * k; state = 'creaking'; } // (it is drawn up a little further first)
    if (state === 'lying' && thing.state === 'falling') { const size = thing.box.getSize(new V()), big = Math.min(1, Math.max(size.x, size.z) / 24); this.quake(.55 + .45 * big, thing.box.clampPoint(this.level.playerPos, spot)); this.sound('crunch', spot, .9, .5 - .1 * big); if (big > .8) this.sound('tntBoom', spot, .4, .6); thing.box.getCenter(spot); for (let i = 0; i < 5 + 6 * big; i++) this.dust(about.set(spot.x + (scatter(i) - .5) * size.x * .8, thing.box.min.y + .2, spot.z + (scatter(i + 20) - .5) * size.z * .8), 4, 5); }
    if (state === 'creaking' && thing.state !== 'creaking') this.sound('bridgeStepRight', thing.pivot, .8, .5);
    thing.state = state; thing.amount = amount; this.poseOf(thing, spot, turn); this.set(thing, spot.clone(), turn.clone());
    // (it stirs before it is lifted: whoever is on it feels that it is about to go. Only the picture does: nobody is shaken off)
    const rest = beat.on - p, stirs = Math.min(STIRS, beat.on * .3); if (state !== 'lying' || rest > stirs || !thing.mesh) return;
    if (rest + dt > stirs) this.sound('bridgeStepLeft', thing.box.clampPoint(this.level.playerPos, spot), .8, .45);
    thing.mesh.position.y += Math.abs(Math.sin(this.time * 41)) * .05 * (1 - rest / stirs);
  }

  // what looks at him
  private stepEye(thing: WreckThing, dt: number, rider: THREE.Vector3): void {
    const { rule, gaze, mesh } = thing; if (rule.does !== 'watches' || !mesh) return;
    // (what is ahead of it, to its side and over it; for one that looks straight up these are the east and the south)
    const ahead = spot.set(...rule.looks as [number, number, number]).normalize().applyQuaternion(thing.turn), side = local.set(1, 0, 0).applyQuaternion(thing.turn); if (Math.abs(ahead.y) < .9) side.crossVectors(ahead, UP).normalize();
    const over = about.crossVectors(side, ahead), to = toward.copy(rider).sub(thing.pivot); to.y += 1.4; const far = to.length(), k = 1 - Math.exp(-dt * 7), near = far < WATCHED && far > .01 ? 1 / far : 0;
    gaze[0] += (to.dot(side) * near - gaze[0]) * k; gaze[1] += (to.dot(over) * near - gaze[1]) * k; mesh.position.copy(thing.pivot); mesh.quaternion.identity();
    if (rule.slide) { mesh.position.addScaledVector(side, gaze[0] * rule.slide[0]).addScaledVector(over, gaze[1] * rule.slide[1]); return; }
    const a = gaze[0] * rule.turn[0] * RAD, b = gaze[1] * rule.turn[1] * RAD, much = Math.hypot(a, b); if (much > 1e-5) mesh.quaternion.setFromAxisAngle(push.copy(side).multiplyScalar(a).addScaledVector(over, b).crossVectors(ahead, push).divideScalar(much), much);
  }

  // what lies on water
  private stepRaft(thing: WreckThing, dt: number): void {
    const { rule, tip, pressed } = thing; if (rule.does !== 'floats') return; const { heave = .16, tilt = 1.6, every = 5.2, late = 0 } = rule, s = (this.time - late) / every * Math.PI * 2, size = thing.own.getSize(about), reach = Math.max(2, Math.max(size.x, size.z) / 2);
    // (his weight tips it towards where he stands, on a slow spring)
    const wantX = pressed ? THREE.MathUtils.clamp((pressed.z - thing.pivot.z) / reach, -1, 1) * tilt * 1.6 : 0, wantZ = pressed ? THREE.MathUtils.clamp(-(pressed.x - thing.pivot.x) / reach, -1, 1) * tilt * 1.6 : 0;
    tip[2] += ((wantX - tip[0]) * 14 - tip[2] * 3.2) * dt; tip[0] += tip[2] * dt; tip[3] += ((wantZ - tip[1]) * 14 - tip[3] * 3.2) * dt; tip[1] += tip[3] * dt;
    spot.copy(thing.pivot); spot.y += Math.sin(s) * heave - (pressed ? .08 : 0) * Math.min(1, reach / 6);
    turn.setFromAxisAngle(about.set(1, 0, 0), (tip[0] + Math.sin(s * .83 + .7) * tilt) * RAD).multiply(lean.setFromAxisAngle(about.set(0, 0, 1), (tip[1] + Math.sin(s * .61 + 2.1) * tilt) * RAD)); this.set(thing, spot.clone(), turn.clone());
  }

  // ---- sounds, dust ------------------------------------------------------------------------------------------------
  /** (the ground shakes, and the picture with it: main.ts) */
  private quake(hard: number, at: THREE.Vector3): void { this.shake = Math.max(this.shake, hard * THREE.MathUtils.clamp(1.15 - at.distanceTo(this.level.playerPos) / 70, 0, 1)); }
  private sound(name: string, at: THREE.Vector3, loud: number, rate: number): void { const near = THREE.MathUtils.clamp(1.1 - at.distanceTo(this.level.playerPos) / 62, 0, 1) * loud; if (near > .03) sfx.play(name, near, rate); }
  /** (grey, as from stone: the yellow dust of fresh wood would glow over what is charred) */
  private dust(at: THREE.Vector3, strength: number, count: number): void { if (at.distanceToSquared(this.level.playerPos) < 90 * 90) puffs.burst('dustLandHeavy', at.x, at.y, at.z, { strength, count, groundY: at.y - .4, surface: 'stone', ambient: true }); }

  /** Everything as it was when the level began. */
  reset(hard: boolean): void {
    if (hard) this.time = 0; this.shake = 0;
    for (const thing of this.things) {
      thing.t = 0; thing.ghost = 0; thing.met = -Infinity; thing.before = thing.amount; thing.pressed = null; thing.tip = [0, 0, 0, 0]; thing.gaze = [0, 0];
      if (FALLS.has(thing.rule.does)) this.whole(thing);
      else if (thing.rule.does === 'topples') this.stand(thing);
      else if (thing.rule.does === 'blows' || thing.rule.does === 'watches') this.step(thing, 0, this.level.playerPos);
      else if (MOVES.has(thing.rule.does)) { thing.state = 'whole'; this.step(thing, 0, this.level.playerPos); if (thing.mover) { thing.mover.mesh.position.copy(thing.mover.base); thing.mover.mesh.quaternion.copy(thing.mover.turned); thing.mover.mesh.updateMatrixWorld(true); thing.mover.carry?.identity(); /* (or the first step moves him by the last ride's last one) */ } }
    }
  }
  get diagnostics(): { name: string; does: WreckKind; state: WreckState; amount: number }[] { return this.things.map(({ name, rule, state, amount }) => ({ name, does: rule.does, state, amount })); }

  dispose(): void {
    for (const { mesh, spout, solid, upright } of this.things) { mesh?.removeFromParent(); spout?.removeFromParent(); solid?.mesh.removeFromParent(); upright?.mesh.removeFromParent(); }
    for (const thing of this.owned) thing.dispose(); this.things.length = 0; this.rails.clear();
  }
}
/** (a line of a thing that no kit laid: it is shown as a pipe) */
export const wreckPipe = (c: CustomComponent): ToonPart => { const bar = tube({ points: lineOf(c), closed: c.closed === true }, .055, 6); return { vertices: bar.positions, normals: bar.normals, uvs: bar.uvs, indices: bar.indices }; };
