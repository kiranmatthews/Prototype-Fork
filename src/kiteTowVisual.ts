import * as THREE from 'three';
import { solveTwoBoneIk } from './animation/ik';
import { KITE_ATTACHMENT_SITES, kiteCanopyPoint, loadKiteArt } from './kiteArt';
import { KiteFlight, KITE_FLIGHT } from './kiteFlight';
import type { WorldSolids } from './worldSolids';

/** Where a fight flies the canopy, for the picture alone (world space). See `EncounterKite.sail`. */
export interface KiteSail {
  at: THREE.Vector3; turn: THREE.Quaternion; scale: number;
  /** False when there is no canopy on the lines, and something else is. */
  shown: boolean;
  /** What the four lines run to, in the order they are strung (left and right steering, left and right load); null: the canopy's own mounts. */
  ends: readonly THREE.Vector3[] | null;
  /** How many times their own thickness the lines are drawn: a fight is watched from further off than a street. At 0 they are not (the lens is among them). */
  line: number;
}
type Arm = {root: THREE.Object3D; mid: THREE.Object3D; end: THREE.Object3D; grip?: THREE.Object3D};
const UP = new THREE.Vector3(0, 1, 0);

/** Weathered flame canopy, wooden bar and a four-line SLE-style bridle layout.
 * Kept outside the character hierarchy so the sail never enlarges its hitbox. */
export class KiteTowVisual {
  readonly root = new THREE.Group();
  readonly sail = new THREE.Group();
  readonly bar = new THREE.Group();
  private readonly lines: THREE.Mesh[] = [];
  private readonly leaders: THREE.Mesh[] = [];
  private readonly origins: THREE.Vector3[] = [];
  private readonly endpoints: THREE.Vector3[] = [];
  private loading?: Promise<void>;
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly delta = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();
  readonly gripErrors = [0, 0];
  hangingHand: number | null = null;
  private hangingSide = -1;
  private leftHand = 0;
  private readonly handBase = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  private readonly headBounds = new THREE.Box3();
  flyingAway = false;
  /** Hanging where it waits for him. */
  moored = false;
  /** Back at its mooring: neither on its way off nor on its way back. */
  get home(): boolean { return !this.flyingAway && this.returning === 0; }
  deathAge = 0;
  readonly flight = new KiteFlight();
  /** Way the tow is going; -Z except along a kite route. */
  private readonly ahead = new THREE.Vector3(0, 0, -1);
  private yaw = 0;
  private readonly mooring = new THREE.Vector3();
  /** Seconds it has hung there: the canopy goes on from that beat when he takes it. */
  private waited = 0;
  /** Seconds since he took it from its mooring, and how far the canopy and the bar were from him then: they come over to him. */
  private taken = Infinity;
  private readonly sailFrom = new THREE.Vector3();
  private readonly barFrom = new THREE.Vector3();
  /** Seconds a kite that flew off still needs to be back at its mooring. */
  private returning = 0;
  private strung: KiteSail | null = null; private thick = 1;

  /** Destination loading waits for both parts before revealing Beach Street. */
  prepare(): Promise<void> {
    return this.loading ??= loadKiteArt().then(({canopy, bar}) => {
      this.flight.canopyBounds.setFromObject(canopy);
      this.sail.add(canopy); this.bar.add(bar);
      this.root.userData.kiteArtReady = true;
    }).catch(error => {this.loading = undefined; throw error;});
  }

  reset(): void { this.flyingAway = this.moored = false; this.deathAge = this.returning = this.waited = 0; this.taken = Infinity; this.root.visible = false; this.hangingHand = null; this.flight.reset(); }
  beginFlyaway(): void { this.flyingAway = true; this.moored = false; this.deathAge = 0; this.root.visible = true; }
  stepFlyaway(dt:number): void {
    if (!this.flyingAway) return;
    this.deathAge += dt;
    if (this.deathAge >= 5) { this.flyingAway = false; this.root.visible = false; this.returning = 5; this.flight.reset(); return; }
    this.root.position.addScaledVector(this.ahead, (8 + this.deathAge * 18) * dt);
    this.root.position.y += (2 + this.deathAge * 4) * dt;
    this.root.position.x += Math.sin(this.deathAge * 2) * dt;
    // (all three: read back out of a quaternion beside an east or west heading, the other two are anyone's guess)
    this.root.rotation.set(0, this.yaw, Math.sin(this.deathAge * 2.3) * .08);
    this.root.updateMatrixWorld(true);
  }

  constructor() {
    this.root.name = 'Beach Street towing kite';
    this.sail.scale.setScalar(KITE_FLIGHT.canopyScale);
    this.root.add(this.sail, this.bar);
    const rope = new THREE.MeshStandardMaterial({color: '#bda47b', roughness: .98});
    const webbing = new THREE.MeshStandardMaterial({color: '#66503a', roughness: .97});
    const brass = new THREE.MeshStandardMaterial({color: '#aa8951', metalness: .5, roughness: .64});
    const lineMaterial = new THREE.MeshBasicMaterial({color: '#e7d9b8'});
    const front = new THREE.Vector3(0, 0, 1);
    const ringGeometry = new THREE.TorusGeometry(.065, .018, 5, 12);
    const lineGeometry = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
    const segment = (name: string, a: THREE.Vector3, b: THREE.Vector3, radius: number, parent: THREE.Group, material: THREE.Material = rope) => {
      const mesh = new THREE.Mesh(lineGeometry, material); mesh.name = name;
      mesh.position.copy(a).add(b).multiplyScalar(.5);
      const delta = b.clone().sub(a);
      mesh.scale.set(radius, delta.length(), radius);
      mesh.quaternion.setFromUnitVectors(UP, delta.normalize()); parent.add(mesh);
      return mesh;
    };
    const attachments = KITE_ATTACHMENT_SITES.map(site => {
      const point = kiteCanopyPoint(site.point), normal = new THREE.Vector3(...site.normal);
      const mount = new THREE.Group(); mount.name = site.name + ' reinforced attachment';
      mount.position.copy(point); mount.quaternion.setFromUnitVectors(front, normal);
      // The base intersects the measured cloth/tube face; the loop projects
      // towards the rider, rather than leaving a line stuck into empty air.
      const patch = new THREE.Mesh(new THREE.BoxGeometry(.20, .26, .025), webbing);
      patch.position.z = .005; mount.add(patch);
      const loop = new THREE.Mesh(ringGeometry, rope); loop.scale.y = 1.3;
      loop.rotation.x = Math.PI / 2;
      loop.position.set(0, -.035, .07); mount.add(loop); this.sail.add(mount);
      const knot = new THREE.Vector3(0, -.035, .1545).applyQuaternion(mount.quaternion).add(point);
      return knot;
    });
    const junctions = [new THREE.Vector3(-1.95, -.35, 4.6), new THREE.Vector3(1.9, -.35, 4.6)];
    for (let side = 0; side < 2; side++) {
      const junction = junctions[side];
      for (const index of side === 0 ? [1, 2] : [3, 4])
        segment(`front bridle ${side}:${index}`, attachments[index], junction, .016, this.sail);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(.042, 7, 5), rope);
      knot.name = `front bridle junction ${side}`; knot.position.copy(junction); this.sail.add(knot);
    }
    // Bar ends steer the wingtips. The central load lines feed the two short
    // leading-edge bridles, through a distinct depower guide and lower loop.
    const guide = new THREE.Mesh(new THREE.TorusGeometry(.064, .017, 6, 14), brass);
    guide.name = 'center depower guide'; guide.position.set(0, .02, -.13); this.bar.add(guide);
    const guideFoot = new THREE.Mesh(new THREE.BoxGeometry(.08, .04, .10), brass);
    guideFoot.name = 'guide mounting foot'; guideFoot.position.set(0, -.045, -.09); this.bar.add(guideFoot);
    const split = new THREE.Vector3(0, .17, -.72);
    segment('central depower line', new THREE.Vector3(0, .02, -.13), split, .022, this.bar);
    const swivel = new THREE.Mesh(new THREE.SphereGeometry(.043, 7, 5), brass);
    swivel.name = 'front-line split swivel'; swivel.position.copy(split); this.bar.add(swivel);
    const loopPoints = [[0,.02,-.13],[0,-.14,-.14],[0,-.29,.16],[0,-.38,.31],[0,-.36,.39],[0,-.25,.38],[0,-.14,-.14]]
      .map(p => new THREE.Vector3(...p));
    const lowerLoop = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loopPoints), 16, .019, 5, false), rope);
    lowerLoop.name = 'depower retention loop'; this.bar.add(lowerLoop);
    const release = new THREE.Mesh(new THREE.CylinderGeometry(.04, .045, .12, 7), new THREE.MeshStandardMaterial({color: '#c25a35', roughness: .8}));
    release.position.set(0, -.14, -.14); release.name = 'worn release collar'; this.bar.add(release);
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(ringGeometry, rope); loop.scale.setScalar(.65);
      loop.rotation.x = Math.PI / 2;
      loop.position.set(side * .61, 0, -.115); loop.name = side < 0 ? 'left bar leader loop' : 'right bar leader loop'; this.bar.add(loop);
    }
    const origins = [new THREE.Vector3(-.61, 0, -.15), new THREE.Vector3(.61, 0, -.15),
      new THREE.Vector3(-.024, .17, -.72), new THREE.Vector3(.024, .17, -.72)];
    const endpoints = [attachments[0], attachments[5], ...junctions];
    const names = ['left steering line', 'right steering line', 'left front load line', 'right front load line'];
    for (let i = 0; i < 4; i++) {
      this.origins.push(origins[i]); this.endpoints.push(endpoints[i]);
      const line = new THREE.Mesh(lineGeometry, lineMaterial); line.name = names[i];
      line.scale.set(.010, 1, .010); line.frustumCulled = false;
      this.root.add(line); this.lines.push(line);
      const leader = new THREE.Mesh(lineGeometry, rope); leader.name = names[i] + ' leader';
      leader.scale.set(.022, 1, .022); leader.frustumCulled = false;
      this.root.add(leader); this.leaders.push(leader);
    }
    this.root.visible = false;
  }

  /** Waiting for him: the canopy flies where it would over a rider standing there, and the bar hangs at the height of his
   * hands. One that has flown off from him comes back to it the way it went. */
  moor(at: {x: number; y: number; z: number}, yaw: number, aspect: number, dt: number): void {
    this.waited += dt;
    this.pose(this.mooring.set(at.x, at.y, at.z), 0, 0, 0, 0, null, null, aspect, 0, 0, undefined, dt, undefined, {yaw, aloft: 0});
    if (this.returning > 0) {
      this.returning = Math.max(0, this.returning - dt);
      const far = (this.returning / 5) ** 2;
      this.sail.position.y += 60 * far; this.sail.position.z -= 265 * far;
      this.root.updateMatrixWorld(true); this.stringLines(this.mooring);
    }
    this.sail.getWorldPosition(this.sailFrom); this.bar.getWorldPosition(this.barFrom);
    this.moored = this.root.visible = true;
  }

  /** Just taken, nothing of it is anywhere else than it was: the bar is in his hands a sixth of a second later, and the
   * canopy over his line in one. */
  private comeOver(dt: number): void {
    if (this.moored) {
      this.moored = false; this.taken = 0;
      this.sailFrom.sub(this.sail.getWorldPosition(this.a)); this.barFrom.sub(this.bar.getWorldPosition(this.a));
    } else this.taken += dt;
    if (this.taken >= 1) return;
    this.sail.position.addScaledVector(this.a.copy(this.sailFrom).applyAxisAngle(UP, -this.yaw), 1 - THREE.MathUtils.smoothstep(this.taken, 0, 1));
    this.bar.position.addScaledVector(this.a.copy(this.barFrom).applyAxisAngle(UP, -this.yaw), 1 - THREE.MathUtils.smoothstep(this.taken, 0, .16));
    this.root.updateMatrixWorld(true);
  }

  pose(pos: THREE.Vector3, time: number, steer: number, lift: number, wind: number, left: Arm | null, right: Arm | null, aspect = 1.6, hang = 0, barHand = 0, head?: THREE.Object3D, dt = 1/60, solids?: WorldSolids, route?: {yaw: number; aloft: number; canopy?: readonly [number, number]; sail?: KiteSail | null}): void {
    this.root.position.copy(pos);
    this.yaw = route?.yaw ?? 0;
    this.root.rotation.set(0, this.yaw, 0);
    this.ahead.set(0, 0, -1).applyAxisAngle(UP, this.yaw);
    if (route) this.flight.stepRoute(route.yaw,time+this.waited,steer,wind,route.aloft,aspect,dt,route.canopy);
    else this.flight.step(pos,time,steer,lift,wind,aspect,dt,solids);
    this.sail.position.copy(this.flight.position);
    this.sail.rotation.copy(this.flight.rotation);
    this.fly(pos, route?.sail ?? null);
    // Shoulder-relative bar placement works for the editable character's size.
    const arms = [left, right];
    this.bar.position.set(0, 1.3, -.55);
    let leftIndex = 0;
    if (left && right) {
      left.root.getWorldPosition(this.a); right.root.getWorldPosition(this.b);
      this.a.sub(pos).applyAxisAngle(UP, -this.yaw); this.b.sub(pos).applyAxisAngle(UP, -this.yaw);
      this.leftHand = leftIndex = this.a.x < this.b.x ? 0 : 1;
      this.bar.position.copy(this.a).add(this.b).multiplyScalar(.5);
      this.bar.position.y -= .12; this.bar.position.z -= .48;
    }
    if(hang>0){
      if(this.hangingHand===null)this.hangingSide=barHand===leftIndex?-1:1;
      this.hangingHand=barHand;
      // The held grip sits above the body, allowing the rider to turn under
      // it without orbiting the bar or swapping hands halfway through a spin.
      this.bar.position.x-=this.hangingSide*.34*hang;
      let hangingY=this.bar.position.y+.75;
      if(head){this.headBounds.setFromObject(head);hangingY=Math.max(hangingY,this.headBounds.max.y-pos.y+.18);}
      this.bar.position.y=THREE.MathUtils.lerp(this.bar.position.y,hangingY,hang);
      this.bar.position.z+=.40*hang;
    }else this.hangingHand=null;
    this.bar.rotation.set(0, 0, -.07 * steer - wind * .04);
    this.root.updateMatrixWorld(true);
    if (left && right) this.comeOver(dt);
    for (let i = 0; i < 2; i++) {
      const arm = arms[i]; if (!arm) continue;
      const joints=[arm.root,arm.mid,arm.end];
      for(let j=0;j<3;j++)this.handBase[j].copy(joints[j].quaternion);
      // The two shoulders define the two sides. Comparing each with the
      // player's origin could assign BOTH hands to the same end while leaning.
      arm.root.getWorldPosition(this.a);
      const side = hang>0?(i===barHand?this.hangingSide:-this.hangingSide):(i === leftIndex ? -1 : 1);
      this.target.set(side * .34, 0, 0); this.bar.localToWorld(this.target);
      this.pole.copy(this.a).add(this.delta.set(side*.5, -.45, .05).applyAxisAngle(UP, this.yaw));
      for (let pass = 0; pass < 3; pass++) solveTwoBoneIk({root: arm.root, mid: arm.mid, end: arm.end,
        effector: arm.grip, target: this.target, pole: this.pole, accountForParentScale: true, tolerance: .002});
      // SkateAnimation owns the trailing-hand Indy contact. Release that
      // hand from the bar smoothly, then re-grip only as the unwind settles.
      if(hang>0&&i!==barHand)for(let j=0;j<3;j++)joints[j].quaternion.slerp(this.handBase[j],hang);
      arm.root.updateWorldMatrix(true,true);
      (arm.grip ?? arm.end).getWorldPosition(this.a);
      this.gripErrors[i] = this.a.distanceTo(this.target);
    }
    this.stringLines(pos);
  }

  /** The grip hand `i` (0 his right, 1 his left) has on the bar, in the world. */
  gripPoint(i: number, out: THREE.Vector3): THREE.Vector3 {
    this.bar.updateWorldMatrix(true, false);
    return this.bar.localToWorld(out.set((i === this.leftHand ? -1 : 1) * .34, 0, 0));
  }

  /** Move the bar for this picture only, his hands and the lines with it (the sail stays where it flies). `open`
   * lets a hand go by that much, to `away`. A hand let go on purpose has no grip error. */
  hold(at: THREE.Vector3, turn: THREE.Quaternion, arms: readonly [Arm, Arm], open: readonly [number, number], away: readonly [THREE.Vector3, THREE.Vector3]): void {
    this.placeBar(at, turn);
    for (let i = 0; i < 2; i++) {
      const arm = arms[i], side = i === this.leftHand ? -1 : 1;
      this.gripPoint(i, this.target).lerp(away[i], open[i]);
      arm.root.getWorldPosition(this.a);
      this.pole.copy(this.a).add(this.delta.set(side * .5, -.45, .05).applyAxisAngle(UP, this.yaw));
      for (let pass = 0; pass < 3; pass++) solveTwoBoneIk({root: arm.root, mid: arm.mid, end: arm.end,
        effector: arm.grip, target: this.target, pole: this.pole, tolerance: .002});
      arm.root.updateWorldMatrix(true, true);
      (arm.grip ?? arm.end).getWorldPosition(this.a);
      this.gripErrors[i] = open[i] > .01 ? 0 : this.a.distanceTo(this.target);
    }
  }
  placeBar(at: THREE.Vector3, turn: THREE.Quaternion): void {
    this.root.updateWorldMatrix(true, false);
    this.bar.position.copy(at); this.root.worldToLocal(this.bar.position);
    this.bar.quaternion.copy(this.root.quaternion).invert().multiply(turn);
    this.root.updateMatrixWorld(true);
    this.stringLines(this.root.position);
  }

  /** How far the bar is from what its lines run to, in the middle of them. */
  reach(at: THREE.Vector3): number { return this.b.copy(at).sub(this.middle()).length(); }
  /** Let go of, with something at the other end that has stayed: it hangs from that as far down as its lines are long, and swings till it has done.
   * Where it is, how it is turned and how it moves (world) are carried on. */
  dangle(at: THREE.Vector3, turn: THREE.Quaternion, v: THREE.Vector3, long: number, dt: number): void {
    v.y -= 22 * dt; v.multiplyScalar(Math.exp(-1.1 * dt)); at.addScaledVector(v, dt);
    const from = this.middle(), out = this.delta.copy(at).sub(from), far = out.length() || 1; out.divideScalar(far);
    if (far > long) { at.copy(from).addScaledVector(out, long); v.addScaledVector(out, -Math.max(0, v.dot(out))); }
    turn.slerp(this.hung.setFromUnitVectors(this.b.copy(UP).applyQuaternion(turn), out.negate()).multiply(turn), 1 - Math.exp(-14 * dt));
    this.placeBar(at, turn);
  }
  private readonly hung = new THREE.Quaternion();
  private middle(): THREE.Vector3 {
    const ends = this.strung?.ends; this.a.set(0, 0, 0);
    if (ends) for (const end of ends) this.a.addScaledVector(end, 1 / ends.length); else this.sail.getWorldPosition(this.a);
    return this.a;
  }

  /** Under a fight's own kite the canopy is where the fight has it, and at its size; let go of, it is the course's again. */
  private fly(pos: THREE.Vector3, sail: KiteSail | null): void {
    if (!sail && !this.strung) return;
    const line = sail?.line ?? 1;
    if (line !== this.thick) { this.thick = line; for (const mesh of this.lines) mesh.scale.set(.010 * Math.max(line, .1), mesh.scale.y, .010 * Math.max(line, .1)); for (const mesh of [...this.lines, ...this.leaders]) mesh.visible = line > 0; }
    this.strung = sail; this.sail.visible = sail?.shown ?? true; this.sail.scale.setScalar(sail?.scale ?? KITE_FLIGHT.canopyScale);
    if (!sail) return;
    this.sail.position.copy(sail.at).sub(pos).applyAxisAngle(UP, -this.yaw);
    this.sail.quaternion.setFromAxisAngle(UP, -this.yaw).multiply(sail.turn);
  }

  private stringLines(pos: THREE.Vector3): void {
    const ends = this.strung?.ends;
    for (let i = 0; i < this.lines.length; i++) {
      this.a.copy(this.origins[i]); this.bar.localToWorld(this.a); this.a.sub(pos).applyAxisAngle(UP, -this.yaw);
      if (ends) this.b.copy(ends[i]);
      else { this.b.copy(this.endpoints[i]); this.sail.localToWorld(this.b); }
      this.b.sub(pos).applyAxisAngle(UP, -this.yaw);
      const line = this.lines[i]; line.position.copy(this.a).add(this.b).multiplyScalar(.5);
      this.delta.copy(this.b).sub(this.a); line.scale.y = this.delta.length();
      line.quaternion.setFromUnitVectors(UP, this.delta.normalize());
      const leader = this.leaders[i]; leader.scale.y = .42;
      leader.position.copy(this.a).addScaledVector(this.delta, .21);
      leader.quaternion.copy(line.quaternion);
    }
  }
}
