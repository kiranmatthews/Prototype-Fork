import { Box3, Line3, Ray, Vector3 } from 'three';
import type { Crate, Enemy, Level } from '../level';
import { solidContact } from '../worldSolids';
import { guardsFront } from './tactics';

type World = Pick<Level, 'enemies' | 'killEnemy' | 'projectilePathBlocked'> &
  Partial<Pick<Level, 'worldSolids' | 'walls' | 'crates' | 'isLaneGuide'>>;
type FlightWorld = World & Pick<Level, 'crates' | 'breakCrate' | 'detonate'>;

const CORE = .35, REACH = .38, CRATE_REACH = 1.5, EPS = 1e-8;
const body = { low: 0, high: 0, radius: .28 };
const sight = { low: 0, high: 0, radius: .001 };
const contact = solidContact(), ray = new Ray(), hit = new Vector3();
const path = new Box3(), bounds = new Box3();

function hard(c: Crate) {
  return c.metal || c.metalBounce || c.bouncy || c.bang || c.nitroBang;
}

function entry(box: Box3, radius: number) {
  if (!path.intersectsBox(box)) return Infinity;
  bounds.copy(box).expandByScalar(radius);
  if (bounds.containsPoint(ray.origin)) return 0;
  return ray.intersectBox(bounds, hit) ? ray.origin.distanceTo(hit) : Infinity;
}

/** Sweep against the indexed scenery and the current barrier boxes. A
 * freshly placed wall needn't have a mesh yet. Breakable wood is permeable. */
function obstruction(world: World, from: Vector3, to: Vector3, query: typeof body): number {
  ray.origin.copy(from);
  const length = ray.direction.subVectors(to, from).length();
  if (length < EPS) return Infinity;
  if (!world.worldSolids?.enabled) return world.projectilePathBlocked(from, to) ? 0 : Infinity;
  ray.direction.multiplyScalar(1 / length);
  path.makeEmpty().expandByPoint(from).expandByPoint(to).expandByScalar(query.radius);
  let distance = Infinity;
  if (world.walls) for (const wall of world.walls) {
    if (path.intersectsBox(wall) && !world.isLaneGuide?.(wall))
      distance = Math.min(distance, entry(wall, query.radius));
  }
  if (world.crates) for (const c of world.crates)
    if (c.alive && !c.pending && hard(c)) distance = Math.min(distance, entry(c.box, query.radius));
  if (query === sight && distance <= length) return 0;
  const fraction = distance <= length ? distance / length : Infinity;
  // Side-view guide boxes are already handled above, including their
  // deliberate exception. Ignore their duplicate indexed meshes too.
  const blocked = world.worldSolids.cast(from, to, { ...query, ignore: s =>
    s.owner instanceof Box3 && !!world.isLaneGuide?.(s.owner),
  }, contact, false);
  // The scratch contact outlives this level. Do not keep the hit mesh
  // and its world binding alive after the flight has ended.
  contact.surface = null;
  return blocked ? Math.min(fraction, contact.fraction) : fraction;
}

const launch = new Vector3(), finish = new Vector3(), target = new Vector3();
const aim = new Ray(), impact = new Vector3(), swept = new Box3();

/** At 42 m/s the first 12 ticks give 8.4 metres of follow-up reach.
 * A padded overlap starts a test. It can't reach through cover to the
 * target's core, even if the body hasn't reached the barrier this tick. */
function strike(world: World, source: Enemy, dt: number, stop: number): boolean {
  const t = source.flungT!, v = source.flungVel;
  const limit = v ? Math.min(.2, 8.4 / Math.hypot(v.x, v.z)) : .2;
  if (t >= limit - EPS) source.mind.bowling = false;
  if (t - dt > limit + EPS) return false;
  const reach = t <= limit + EPS ? 1 : (limit - t + dt) / dt;
  aim.origin.copy(launch);
  const length = aim.direction.subVectors(finish, launch).length();
  if (length < EPS || reach <= EPS) return false;
  aim.direction.multiplyScalar(1 / length);
  let nearest = length * reach + EPS;
  let first: Enemy | undefined;
  for (const e of world.enemies) {
    if (e === source || !e.alive || e.asleep || e.mind.targetBox.isEmpty()) continue;
    swept.copy(e.mind.targetBox).expandByScalar(REACH);
    if (swept.containsPoint(launch)) impact.copy(launch);
    else if (!aim.intersectBox(swept, impact)) continue;
    const d = launch.distanceTo(impact);
    if (d > nearest || d >= length * stop) continue;
    if (obstruction(world, impact, e.mind.targetBox.getCenter(target), sight) <= 1) continue;
    first = e;
    nearest = d;
  }
  if (!first) return false;
  source.mind.bowling = false;
  const vulnerable = first.kind === 'guard' ? !guardsFront(first, launch) : first.spinKill;
  return vulnerable && world.killEnemy(first);
}

function retire(source: Enemy) {
  source.mind.bowling = false;
  source.flungT = source.flungVel = undefined;
  source.group.visible = false;
}

/** Spending the one enemy hit leaves ordinary debris in flight. Its
 * movement still ends at the first hard surface, including on descent. */
export function bowlEnemy(world: World, source: Enemy, previous: Vector3, dt = 0): boolean {
  if (source.flungT === undefined) {
    source.mind.bowling = false;
    return false;
  }
  launch.copy(previous).y += CORE;
  finish.copy(source.group.position).y += CORE;
  const stop = obstruction(world, launch, finish, body);
  const scored = source.mind.bowling && strike(world, source, dt, stop);
  if (stop <= 1) {
    source.group.position.lerpVectors(previous, source.group.position, stop);
    retire(source);
  }
  return scored;
}

const flight = new Line3(), closest = new Vector3();

/** Preserve the crate break radius and reward path. Only boxes within
 * reach of the clipped segment need the short test to their centre. */
export function stepFlungEnemy(world: FlightWorld, source: Enemy, dt: number, broken: Crate[]): boolean {
  if (dt <= 0 || source.flungT === undefined || !source.flungVel) return false;
  const p = source.group.position;
  flight.start.copy(p);
  source.flungT += dt;
  source.flungVel.y -= 30 * dt;
  p.addScaledVector(source.flungVel, dt);
  const scored = bowlEnemy(world, source, flight.start, dt);
  flight.end.copy(p);
  if (flight.distanceSq() > EPS) {
    swept.makeEmpty().expandByPoint(flight.start).expandByPoint(p).expandByScalar(CRATE_REACH);
    for (const c of world.crates) {
      if (!c.alive || c.pending || hard(c) || !swept.containsPoint(c.mesh.position)) continue;
      const at = c.mesh.position;
      flight.closestPointToPoint(at, true, closest);
      if (closest.distanceToSquared(at) >= CRATE_REACH ** 2) continue;
      closest.y += CORE;
      if (obstruction(world, closest, at, sight) <= 1) continue;
      if (c.nitro || c.tnt) world.detonate(c);
      else {
        world.breakCrate(c);
        if (!c.alive) broken.push(c);
      }
    }
  }
  if (source.flungT !== undefined && source.flungT > 1.4) retire(source);
  return scored;
}
