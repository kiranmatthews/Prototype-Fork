import * as THREE from 'three';
import type { TrashcanCue } from './trashcanSounds';
import { CAN_HEIGHT, LID_RADIUS, makeTrashcanMesh } from './trashcanMesh';
import { TrashcanHull, type CanContact, type CanDeck } from './trashcanHull';

type Sound = (cue: TrashcanCue, gain: number, rate: number) => (() => void) | undefined;
type World = { raycastGround(ray: THREE.Raycaster): THREE.Intersection[]; killY: number };
type Move = { spin?: object; slam?: object; riding?: boolean; reach?: number; player?: boolean; deckLength?: number; deckWidth?: number };
type Hit = 'side' | 'top' | 'slam' | 'spin' | 'trip' | 'support' | 'block' | 'lid';
const clamp = THREE.MathUtils.clamp, down = new THREE.Vector3(0,-1,0), ray = new THREE.Raycaster();
const start = new THREE.Vector3(), end = new THREE.Vector3(), travel = new THREE.Vector3();
const direction = new THREE.Vector3(), point = new THREE.Vector3(), centre = new THREE.Vector3();
const offset = new THREE.Vector3(), inverse = new THREE.Quaternion();

export class Trashcan {
  readonly root = new THREE.Group();
  readonly parts = makeTrashcanMesh();
  readonly bodyHull = new TrashcanHull();
  private readonly lidHull = new TrashcanHull();
  private readonly original = new Float32Array(this.parts.body.geometry.getAttribute('position').array);
  private readonly axis = new THREE.Vector3(1,0,0);
  private readonly drift = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private readonly stops = new Map<TrashcanCue, () => void>();
  damage = 0;
  flattened = false;
  private touching = false;
  private lidTouching = false;
  private lastSpin?: object;
  private lastSlam?: object;
  private lidSpin?: object;
  private rider?: THREE.Vector3;
  private caughtFeet?: THREE.Box3;
  private riderRadius = 0;
  private riderHalfHeight = 0;
  private readonly deck: CanDeck = { forward:new THREE.Vector3(), length:0, width:0, centreY:0, halfY:0 };
  private ridingDeck?: CanDeck;
  private cooldown = 0;
  private angle = 0;
  private restAngle = 1.49;
  private flatAngle = 0;
  private angularSpeed = 0;
  private launched = false;
  private clang = false;
  private bodyRest = true;
  private loose = false;
  private lidRest = true;
  private lidHit = false;
  private lidWobble = 0;
  private lidAge = 0;
  private landingTilt = 0;
  private lidRate = 1;
  private twist = 1;

  constructor(p: [number, number, number], size: number, yaw: number, private sound: Sound) {
    this.root.name = 'Crushable trashcan';
    this.root.position.set(...p);
    this.root.rotation.y = THREE.MathUtils.degToRad(yaw);
    this.root.scale.setScalar(1.6 * clamp(size, .25, 4));
    this.parts.lid.rotation.order = 'YXZ';
    this.root.add(this.parts.body, this.parts.lid);
    this.reset();
  }

  get moving(): boolean { return !this.bodyRest || !this.lidRest; }

  // The existing trip solver retains this box while the ragdoll rolls over it.
  get tripBounds(): THREE.Box3 {
    this.caughtFeet ??= new THREE.Box3();
    this.updateTripBounds();
    return this.caughtFeet;
  }

  private shape(): void {
    const geometry = this.parts.body.geometry;
    geometry.getAttribute('position').needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    this.bodyHull.fit(this.parts.body);
    if (!this.loose) this.bodyHull.fit(this.parts.lid, true);
  }

  private updateTripBounds(): void {
    if (!this.caughtFeet) return;
    if (!this.parts.body.visible) { this.caughtFeet.makeEmpty(); return; }
    this.parts.body.updateWorldMatrix(true,false);
    this.caughtFeet.setFromObject(this.parts.body,true);
  }

  /** Stamp the already buckled metal. A slam always compresses along gravity,
   * so a sideways can ends up lying flat just like an upright one. */
  private deform(hit: 'side' | 'top' | 'slam' | 'spin', strength: number, normal: THREE.Vector3): void {
    if (this.flattened || (this.damage === 5 && hit !== 'slam')) return;
    const body = this.parts.body, pos = body.geometry.getAttribute('position');
    const bottom = this.bodyHull.bottom, height = this.bodyHull.top - bottom;
    const squeeze = hit === 'slam' ? Math.min(1, .105 / Math.max(.11, height)) :
      hit === 'top' ? .66 : .94;
    inverse.copy(body.quaternion).invert();
    offset.copy(normal).applyQuaternion(inverse);
    const impactHeight = clamp(point.copy(start).lerp(end, .5).sub(body.position).applyQuaternion(inverse).y, .16, .92);
    for (let i = 0; i < pos.count; i++) {
      const x = this.original[i*3], y = this.original[i*3+1], z = this.original[i*3+2];
      const r = Math.hypot(x,z), nx = x / (r || 1), nz = z / (r || 1);
      const facing = Math.max(0,nx*offset.x + nz*offset.z);
      const band = Math.sin(Math.PI * clamp(y / 1.06,0,1));
      const crease = Math.exp(-((y - impactHeight + .05 * nz) ** 2) / .065);
      const buckle = band * ((1 - squeeze) * .17 * Math.cos(y*19 + nx - nz)
        - (hit === 'side' || hit === 'spin' ? .076 + .064*strength : .027) * facing ** 3 * crease);
      point.fromBufferAttribute(pos,i);
      point.x += nx * buckle; point.z += nz * buckle;
      point.applyQuaternion(body.quaternion);
      const h = point.y + body.position.y - bottom;
      point.y -= h * (1 - squeeze);
      if (hit === 'slam') {
        point.y = bottom - body.position.y + .092 * clamp(h / height,0,1);
        point.x *= 1.17; point.z *= 1.17;
      }
      point.applyQuaternion(inverse);
      pos.setXYZ(i,point.x,point.y,point.z);
    }
    this.damage = hit === 'slam' ? 5 : Math.min(5,this.damage + (hit === 'top' ? 2 : 1));
    this.flattened = hit === 'slam';
    this.shape();
  }

  private play(cue: TrashcanCue, gain: number, rate: number): void {
    this.stops.get(cue)?.();
    const stop = this.sound(cue,gain,rate);
    if (stop) this.stops.set(cue,stop);
  }

  private ejectLid(spin: boolean, strength: number): void {
    this.loose = true;
    this.lidRest = this.lidHit = false;
    this.lidAge = this.lidWobble = 0;
    this.lidRate = 1.05 - .10 * strength;
    this.twist = direction.x + direction.z >= 0 ? 1 : -1;
    this.velocity.copy(direction).multiplyScalar(spin ? 5.5 : 1.5 + strength);
    this.velocity.x += direction.z * this.twist * 1.9;
    this.velocity.z -= direction.x * this.twist * 1.9;
    this.velocity.y = spin ? 4.9 : 2.5 + strength;
    this.lidHull.fit(this.parts.lid);
    this.lidHull.capture();
  }

  private strike(kind: 'side' | 'top' | 'spin' | 'slam', strength: number, normal: THREE.Vector3): void {
    const first = !this.loose, scale = this.root.scale.x;
    if (first) {
      this.ejectLid(kind === 'spin',strength);
      this.axis.set(direction.z,0,-direction.x);
      this.bodyHull.fit(this.parts.body);
    }
    this.deform(kind,strength,normal);
    this.bodyRest = false;
    this.cooldown = .14;
    this.clang = true;
    if (kind === 'slam') {
      this.flatAngle = this.restAngle = this.angle;
      this.angularSpeed = 0; this.launched = false;
      this.drift.multiplyScalar(.16); this.drift.y = Math.min(0,this.drift.y);
    } else if (kind === 'spin') {
      this.drift.copy(direction).multiplyScalar((13 + 3 * strength) / scale);
      this.drift.y = 7.6 / scale;
      this.angularSpeed = 8.5 + 2 * strength;
      this.launched = true;
    } else {
      this.drift.addScaledVector(direction,(1.8 + strength * 4.5) / scale);
      if (!this.launched) this.angularSpeed += first ? 3 + 2 * strength : -1.7;
    }
    this.play('trashcanCrush',.70 + .27 * strength,kind === 'slam' ? .73 : .94 - .08 * strength);
  }

  /** Positions are rider feet in world space. Correct the proposed position
   * even during uninterrupted pushing, after the body sleeps, and in flight. */
  touch(from: THREE.Vector3, to: THREE.Vector3, half: {x:number;y:number;z:number}, heading: THREE.Vector3,
    dt: number, move: Move = {}): Hit | undefined {
    if (dt <= 0) return;
    const scale = this.root.scale.x, radius = Math.min(half.x,half.z) / scale, height = half.y / scale;
    this.root.worldToLocal(start.copy(from)).y += height;
    this.root.worldToLocal(end.copy(to)).y += height;
    this.ridingDeck = move.deckLength ? this.deck : undefined;
    if (this.ridingDeck) {
      this.deck.forward.copy(heading).applyAxisAngle(down,this.root.rotation.y).setY(0).normalize();
      this.deck.length = move.deckLength! / scale;
      this.deck.width = (move.deckWidth ?? .24) / scale;
      this.deck.centreY = .12 / scale - height; this.deck.halfY = .10 / scale;
    }
    travel.subVectors(end,start).multiplyScalar(scale / dt);
    direction.copy(travel).setY(0);
    if (direction.lengthSq() < .09) direction.copy(heading).applyAxisAngle(down,this.root.rotation.y).setY(0);
    if (direction.lengthSq() < .001) direction.set(0,0,-1);
    direction.normalize();
    const wasLoose = this.loose;
    let result: Hit | undefined;
    if (this.parts.body.visible) {
      const spin = move.spin && move.spin !== this.lastSpin &&
        this.bodyHull.sweep(start,end,radius + (move.reach ?? .8) / scale,height);
      if (spin) {
        this.lastSpin = move.spin;
        point.copy(this.bodyHull.center(centre)).sub(start).setY(0);
        if (point.lengthSq() > .001) direction.lerp(point.normalize(),.73).normalize();
        this.strike('spin',1,spin.normal);
        result = 'spin';
      }
      const hit = this.bodyHull.sweep(start,end,radius,height,this.ridingDeck);
      if (hit) {
        const normal = hit.normal, speed = Math.hypot(travel.x,travel.z);
        const top = normal.y > .55 && (travel.y < -.25 || start.y - height >= this.bodyHull.top - .15);
        const closing = Math.max(0,-travel.dot(normal));
        const slam = top && move.slam && move.slam !== this.lastSlam;
        const fresh = !this.touching && this.cooldown <= 0;
        if (!result && (slam || (fresh && closing > .45))) {
          const low = (this.bodyHull.top - this.bodyHull.bottom) * scale < 1.27;
          const kind = slam ? 'slam' : top ? 'top' : 'side';
          if (slam) this.lastSlam = move.slam;
          if (!top && speed > .35) direction.addScaledVector(normal,-.38).setY(0).normalize();
          this.strike(kind,clamp(closing / 13,.14,1),normal);
          result = !top && move.riding && closing >= (low ? 5.5 : 12) ? 'trip' : kind;
        } else if (!result && !top && closing > .05) {
          // Sustained pressure pushes the can. It pays no new dent or speed tax.
          const into = -this.drift.dot(normal), wanted = Math.min(5.5,closing) / scale;
          if (into < wanted) { this.drift.x -= normal.x * (wanted - into); this.drift.z -= normal.z * (wanted - into); }
          this.bodyRest = false;
        }
        const surface = this.bodyHull.sweep(start,end,radius,height,this.ridingDeck);
        if (result === 'slam') end.y = this.bodyHull.top + height;
        else if (surface) this.separate(surface,top);
        else if (top && result === 'top') end.y = Math.min(end.y, this.bodyHull.top + height);
        result ??= top ? 'support' : 'block';
      }
      this.touching = !!hit;
    }
    if (wasLoose && this.parts.lid.visible) {
      const spin = move.spin && move.spin !== this.lidSpin &&
        this.lidHull.sweep(start,end,radius + (move.reach ?? .8) / scale,height);
      const hit = this.lidHull.sweep(start,end,radius,height,this.ridingDeck);
      if (spin || (hit && !this.lidTouching && -travel.dot(hit.normal) > .8)) {
        if (spin) this.lidSpin = move.spin;
        this.ejectLid(!!spin,spin ? 1 : .38);
      }
      if (hit) {
        const top = hit.normal.y > .6 && travel.y <= 0 && start.y - height >= this.lidHull.top - .12;
        this.separate(hit,top);
        result ??= top ? 'support' : 'lid';
      }
      this.lidTouching = !!hit;
    }
    if (result) {
      end.y -= height;
      to.copy(this.root.localToWorld(end));
    }
    // The level advances props after the player. Keep that same rider solid
    // during rotation and flight before the new pose is rendered.
    if (move.player && this.moving) {
      this.rider = to; this.riderRadius = radius; this.riderHalfHeight = height;
    }
    return result;
  }

  private separate(hit: CanContact, top: boolean): void {
    const n = hit.normal;
    if (top) end.y += hit.depth / Math.max(.5,n.y);
    else {
      const horizontal = n.x*n.x + n.z*n.z;
      if (horizontal > .05) {
        end.x += n.x * hit.depth / horizontal;
        end.z += n.z * hit.depth / horizontal;
      } else end.y += n.y * hit.depth;
    }
  }

  private floor(world: World, x: number, z: number, ceiling: number): number {
    const p = this.root.position, s = this.root.scale.x, a = this.root.rotation.y;
    ray.ray.origin.set(p.x+s*(x*Math.cos(a)+z*Math.sin(a)),p.y+s*(ceiling+.12),p.z+s*(z*Math.cos(a)-x*Math.sin(a)));
    ray.ray.direction.copy(down);
    ray.far = Math.max(0,ray.ray.origin.y-world.killY);
    const hit = world.raycastGround(ray)[0];
    return hit ? (hit.point.y-p.y)/s : -Infinity;
  }

  update(dt: number, world: World): void {
    this.bodyHull.capture(); this.lidHull.capture();
    if (dt <= 0) return;
    this.cooldown = Math.max(0,this.cooldown-dt);
    if (!this.moving) { this.rider = undefined; return; }
    const steps = Math.ceil(Math.min(dt,.15)*60), h = Math.min(dt,.15)/steps;
    for (let i=0;i<steps;i++) {
      if (!this.bodyRest) this.moveBody(h,world);
      if (!this.lidRest) this.moveLid(h,world);
      if (this.rider) {
        if (this.parts.body.visible) this.guardRider(this.parts.body,this.bodyHull,this.drift);
        if (this.loose && this.parts.lid.visible) this.guardRider(this.parts.lid,this.lidHull,this.velocity);
      }
    }
    this.rider = undefined;
    this.updateTripBounds();
  }

  private guardRider(mesh: THREE.Mesh, hull: TrashcanHull, velocity: THREE.Vector3): void {
    const rider = this.rider!;
    this.root.worldToLocal(point.copy(rider)).y += this.riderHalfHeight;
    const hit = hull.sweep(point,point,this.riderRadius,this.riderHalfHeight,this.ridingDeck);
    if (!hit || hit.depth < .0001) return;
    const n = hit.normal, horizontal = n.x*n.x + n.z*n.z;
    if (n.y > .6 && point.y - this.riderHalfHeight > hull.bottom + .002) {
      rider.y += hit.depth * this.root.scale.y / n.y;
    } else if (horizontal > .05) {
      const x = -n.x*hit.depth/horizontal, z = -n.z*hit.depth/horizontal;
      mesh.position.x += x; mesh.position.z += z; hull.translate(x,0,z);
      const inward = Math.max(0,velocity.x*n.x + velocity.z*n.z) / horizontal;
      velocity.x -= inward*n.x; velocity.z -= inward*n.z;
    } else if (n.y < 0) {
      mesh.position.y += hit.depth; hull.translate(0,hit.depth,0);
      velocity.y = Math.max(0,velocity.y);
    }
  }

  private moveBody(dt: number, world: World): void {
    const body = this.parts.body, scale = this.root.scale.x, oldBottom = this.bodyHull.bottom;
    body.geometry.boundingBox!.getCenter(centre);
    offset.copy(centre).applyQuaternion(body.quaternion);
    if (!this.launched) this.angularSpeed += ((this.restAngle-this.angle)*41 - this.angularSpeed*5.8)*dt;
    this.angle += this.angularSpeed*dt;
    body.quaternion.setFromAxisAngle(this.axis,this.angle);
    body.position.add(offset.sub(centre.applyQuaternion(body.quaternion)));
    this.drift.y -= 17*dt/scale;
    body.position.addScaledVector(this.drift,dt);
    this.bodyHull.fit(body);
    this.bodyHull.center(centre);
    const floor = this.floor(world,centre.x,centre.z,Math.max(oldBottom,this.bodyHull.bottom));
    if (this.bodyHull.bottom <= floor + .001) {
      const lift = floor-this.bodyHull.bottom;
      body.position.y += lift; this.bodyHull.translate(0,lift,0);
      if (this.clang && (this.launched || this.flattened || Math.abs(this.angle-this.restAngle)<.14)) {
        this.play('trashcanFall',this.launched ? .90 : .66,this.flattened ? .82 : .94);
        this.clang = false;
      }
      if (this.launched && this.drift.y < 0) {
        this.launched = false;
        const flat = this.flattened ? this.flatAngle : Math.PI/2;
        this.restAngle = flat + Math.round((this.angle-flat)/Math.PI)*Math.PI;
        this.drift.y *= -.19;
        this.angularSpeed *= .36;
      } else this.drift.y = Math.max(0,this.drift.y);
      const drag = Math.exp(-4.6*dt);
      this.drift.x *= drag; this.drift.z *= drag;
      this.bodyRest = this.drift.lengthSq()<.0006 && Math.abs(this.angularSpeed)<.025 && Math.abs(this.angle-this.restAngle)<.008;
    }
    if (this.root.position.y+this.bodyHull.top*scale < world.killY) { body.visible=false; this.bodyRest=true; }
  }

  private moveLid(dt: number, world: World): void {
    const lid = this.parts.lid, previousY = lid.position.y;
    this.lidAge += dt;
    lid.position.addScaledVector(this.velocity, dt);
    this.velocity.y -= 14 * dt;
    const tilt = this.lidWobble > 0 ? this.landingTilt * Math.max(0, 1 - this.lidWobble / 2.7) ** .8 :
      Math.min(1.18, this.lidAge * 3.4);
    const clearance = LID_RADIUS * Math.sin(tilt) + .049 * Math.cos(tilt);
    const floor = this.floor(world, lid.position.x, lid.position.z, previousY);
    if (this.velocity.y <= 0 && lid.position.y - clearance <= floor + (this.lidHit ? .025 : 0)) {
      if (!this.lidHit) {
        this.play('trashcanLid', .43, this.lidRate);
        this.lidHit = true;
        this.landingTilt = tilt;
      }
      this.lidWobble += dt * this.lidRate;
      lid.position.y = floor + clearance;
      this.velocity.multiplyScalar(Math.exp(-3.7 * dt));
      this.velocity.y = 0;
      this.lidRest = this.lidWobble >= 2.7;
      if (this.lidRest) { lid.position.y = floor + .049; lid.rotation.x = 0; }
    }
    if (!this.lidRest) {
      lid.rotation.x = tilt;
      lid.rotation.y += this.twist * (8 + this.lidWobble * 5) * dt;
    }
    this.lidHull.fit(lid);
    if (this.root.position.y + lid.position.y * this.root.scale.y < world.killY) {
      lid.visible = false; this.lidRest = true;
    }
  }

  stopSounds(): void {
    for (const stop of this.stops.values()) stop();
    this.stops.clear();
  }

  reset(): void {
    this.stopSounds();
    this.damage = this.angle = this.angularSpeed = this.cooldown = 0;
    this.restAngle = 1.49; this.flatAngle = 0;
    this.flattened = this.loose = this.launched = this.clang = this.touching = this.lidTouching = false;
    this.bodyRest = this.lidRest = true;
    this.lastSpin = this.lastSlam = this.lidSpin = undefined;
    this.rider = undefined;
    this.drift.set(0,0,0);
    const { body,lid } = this.parts;
    body.geometry.getAttribute('position').array.set(this.original);
    body.position.set(0,0,0); body.quaternion.identity();
    lid.position.set(0,CAN_HEIGHT,0); lid.rotation.set(0,0,0);
    body.visible = lid.visible = true;
    this.caughtFeet = undefined;
    this.shape(); this.bodyHull.capture();
    this.lidHull.fit(lid); this.lidHull.capture();
  }
}
