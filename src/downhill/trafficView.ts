import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../audio';
import type { CartDriver } from '../golf-cart/model';
import { clamp, mix } from './course';
import type { DownhillRoad } from './road';
import { ROAD_TRAFFIC, RoadTraffic, type RoadCart, type RoadEvent, type RoadMeeting, type RoadObstacle, type RoadRider } from './traffic';

/** The height of the ground under a place, looking down from a little above `y`. Null where there is none. */
type Ground = (x: number, y: number, z: number) => number | null;

const GRAVITY = 21;
const UP = new THREE.Vector3(0, 1, 0), AT = new THREE.Vector3(), SPIN = new THREE.Quaternion(), TURN = new THREE.Euler(0, 0, 0, 'YXZ');
const MATRIX = new THREE.Matrix4(), SIZE = new THREE.Vector3(), HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** One place and turn, now and a step ago: drawn somewhere between the two. */
class Pose {
  readonly at = new THREE.Vector3();
  readonly turn = new THREE.Quaternion();
  private readonly was = new THREE.Vector3();
  private readonly turned = new THREE.Quaternion();
  keep(): void { this.was.copy(this.at); this.turned.copy(this.turn); }
  /** Set down here, with nothing in between. */
  drop(): void { this.keep(); }
  between(alpha: number, at: THREE.Vector3, turn: THREE.Quaternion): void {
    at.lerpVectors(this.was, this.at, alpha);
    turn.slerpQuaternions(this.turned, this.turn, alpha);
  }
}

/** Something sent flying: it falls, bounces down whatever is under it and comes to rest. */
class Tumble {
  readonly v = new THREE.Vector3();
  readonly spin = new THREE.Vector3();
  resting = false;
  constructor(readonly pose: Pose, private readonly radius: number) {}
  copy(old: Tumble): void {
    this.pose.at.copy(old.pose.at);
    this.pose.turn.copy(old.pose.turn);
    this.pose.drop();
    this.v.copy(old.v);
    this.spin.copy(old.spin);
    this.resting=old.resting;
  }
  step(dt: number, ground: Ground): void {
    if (this.resting) return;
    const { at, turn } = this.pose;
    this.v.y -= GRAVITY * dt;
    at.addScaledVector(this.v, dt);
    const rate = this.spin.length();
    if (rate > 1e-3) turn.premultiply(SPIN.setFromAxisAngle(AT.copy(this.spin).divideScalar(rate), rate * dt)).normalize();
    const floor = this.v.y < 0 ? ground(at.x, at.y + 2.5, at.z) : null;
    if (floor === null || at.y > floor + this.radius) return;
    at.y = floor + this.radius;
    const slow = this.v.length() < 2.4;
    this.v.set(this.v.x * .62, -this.v.y * .38, this.v.z * .62);
    this.spin.multiplyScalar(.66);
    if (slow) this.resting = true;
  }
}

interface CartModel {
  readonly group: THREE.Group;
  readonly shade: THREE.Object3D;
  readonly wheels: THREE.InstancedMesh;
  readonly driver: CartDriver;
  readonly pose: Pose;
  readonly tumble: Tumble;
  /** Metres the ground under it lies above the road as it was laid out. */
  lift: number;
  placed: boolean;
}

/** A road cone: a squat base, an orange body and one pale band. */
function coneGeometry(): THREE.BufferGeometry {
  const paint = (g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry => {
    const c = new THREE.Color(hex), flat = g.index ? g.toNonIndexed() : g, n = flat.getAttribute('position').count;
    const colours = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colours, i * 3);
    flat.setAttribute('color', new THREE.BufferAttribute(colours, 3)); flat.deleteAttribute('uv');
    return flat;
  };
  const ring = (y0: number, y1: number, r0: number, r1: number, hex: string) =>
    paint(new THREE.CylinderGeometry(r1, r0, y1 - y0, 14, 1, false).translate(0, (y0 + y1) / 2, 0), hex);
  const parts = [paint(new THREE.BoxGeometry(.46, .06, .46).translate(0, .03, 0), '#31303a'),
    ring(.06, .3, .19, .145, '#ef6a2c'), ring(.3, .47, .145, .108, '#fff0d8'), ring(.47, .76, .108, .042, '#ef6a2c')];
  const whole = mergeGeometries(parts, false)!;
  parts.forEach(part => part.dispose());
  whole.computeVertexNormals(); whole.computeBoundingSphere();
  return whole;
}

function stoneGeometry(): THREE.BufferGeometry {
  const stone = new THREE.IcosahedronGeometry(1, 1), at = stone.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    AT.fromBufferAttribute(at, i);
    const lump = 1 + .16 * Math.sin(AT.x * 5.1 + AT.y * 2.3) + .12 * Math.sin(AT.z * 6.3 - AT.y * 3.7);
    at.setXYZ(i, AT.x * lump * 1.08, AT.y * lump * .86, AT.z * lump);
  }
  stone.computeVertexNormals();
  return stone;
}

/** What a cart keeps from the light of the sky under it. In the shade of a hill nothing else says that it stands on the
 * road. Dark in the middle, and gone at the edge. */
function shadeGeometry(): THREE.BufferGeometry {
  const at: number[] = [], tone: number[] = [], index: number[] = [], round = 28;
  for (const [ring, [size, dark]] of ([[.5, .62], [.82, .5], [1.16, 0]] as const).entries()) for (let i = 0; i < round; i++) {
    const w = i / round * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), box = (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** -.2;
    at.push(c * box * size * 1.02, 0, s * box * size * 1.62); tone.push(0, 0, 0, dark);
    const k = ring * round + i, m = ring * round + (i + 1) % round;
    if (ring) index.push(k - round, m - round, k, m - round, m, k); else if (i > 1) index.push(0, i, i - 1);
  }
  const card = new THREE.BufferGeometry();
  card.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); card.setAttribute('color', new THREE.Float32BufferAttribute(tone, 4)); card.setIndex(index);
  return card;
}

/** Two short notes, the second bending down as he goes by. */
function honk(ctx: AudioContext, out: GainNode, now: number): number {
  const soft = ctx.createBiquadFilter(), level = ctx.createGain();
  soft.type = 'lowpass'; soft.frequency.value = 1900; level.gain.value = 0;
  soft.connect(level); level.connect(out);
  for (const [from, to] of [[0, .1], [.17, .52]]) {
    level.gain.setValueAtTime(0, now + from);
    level.gain.linearRampToValueAtTime(.16, now + from + .012);
    level.gain.setValueAtTime(.16, now + to - .03);
    level.gain.linearRampToValueAtTime(0, now + to);
  }
  for (const pitch of [392, 494]) {
    const note = ctx.createOscillator();
    note.type = 'sawtooth';
    note.frequency.setValueAtTime(pitch * 1.06, now);
    note.frequency.setValueAtTime(pitch * 1.06, now + .28);
    note.frequency.exponentialRampToValueAtTime(pitch * .9, now + .52);
    note.connect(soft); note.start(now); note.stop(now + .56);
  }
  return .6;
}

/** The carts, the stones and the cones of one road: its rules, and everything drawn for them. */
export class RoadTrafficView {
  readonly group = new THREE.Group();
  readonly rules: RoadTraffic;
  /** The carts are in the scene. They have a file of their own, asked for only by a road that has some. */
  readonly ready: Promise<void>;
  private readonly carts: CartModel[] = [];
  private readonly stones: { mesh: THREE.InstancedMesh; poses: Pose[] } | null = null;
  private readonly cones: { mesh: THREE.InstancedMesh; poses: Pose[]; tumbles: Tumble[] } | null = null;
  private readonly made: { dispose(): void }[] = [];
  private time = 0;
  private near = -1;
  private disposed = false;

  constructor(private readonly road: DownhillRoad, meetings: readonly RoadMeeting[], obstacles: readonly RoadObstacle[], private readonly ground: Ground) {
    this.group.name = 'Road traffic';
    this.rules = new RoadTraffic(meetings, road.length, road.halfWidth, obstacles);
    const stones = this.rules.stones.flatMap(fall => fall.stones), { cones } = this.rules;
    const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number, name: string) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.made.push(geometry, material, mesh); this.group.add(mesh);
      return mesh;
    };
    if (stones.length) {
      const mesh = instanced(stoneGeometry(), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .95, flatShading: true }), stones.length, 'Fallen stones');
      const tint = new THREE.Color();
      stones.forEach((_, i) => mesh.setColorAt(i, tint.set(road.earth).multiplyScalar([.96, .72, 1.2][i % 3])));
      this.stones = { mesh, poses: stones.map(() => new Pose()) };
    }
    if (cones.length) {
      const mesh = instanced(coneGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), cones.length, 'Road cones');
      const poses = cones.map(() => new Pose());
      this.cones = { mesh, poses, tumbles: poses.map(pose => new Tumble(pose, .16)) };
    }
    this.ready = this.rules.carts.length ? this.build().catch(error => { console.warn('The road\'s carts could not be made', error); }) : Promise.resolve();
    this.reset(-1);
  }

  private async build(): Promise<void> {
    const [{ GolfCartKit, CART_PALETTES }, { GolfDriverKit, DRIVER_STYLES }, { coloured }] = await Promise.all([
      import('../golf-cart/model'), import('../golf-cart/driver'), import('../golf-cart/geometry')]);
    if (this.disposed) return;
    const kit = new GolfCartKit(), drivers = new GolfDriverKit();
    const keep = <T extends { dispose(): void }>(thing: T): T => { this.made.push(thing); return thing; };
    keep(kit); keep(drivers);
    const body = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, flatShading: true }));
    const lamps = keep(new THREE.MeshBasicMaterial({ color: '#ffe9ae' }));
    const wheel = keep(new THREE.MeshStandardMaterial({ map: kit.textures.wheel, roughness: .85 }));
    const canopies = CART_PALETTES.map(look => keep(new THREE.MeshStandardMaterial({ map: kit.textures.canopy, color: look.cream, roughness: .85 })));
    const bags = CART_PALETTES.map(look => keep(new THREE.MeshStandardMaterial({ map: kit.textures.bagPaint, color: look.cargo, roughness: .85 })));
    const straps = keep(new THREE.MeshStandardMaterial({ map: kit.textures.bag, roughness: .85 }));
    const card = keep(shadeGeometry()), dim = keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    const painted = new Map<number, THREE.BufferGeometry>();
    // Everything of one flat colour becomes one mesh: at forty metres a second nobody counts the bumpers.
    const paint = (which: number): THREE.BufferGeometry => {
      const made = painted.get(which); if (made) return made;
      const look = CART_PALETTES[which], colour: Record<string, string> = { ...look, metal: '#cfd6d8', red: '#d8402f' };
      const parts = kit.parts.filter(part => colour[part.material]).map(part => coloured(part.geometry.clone(), colour[part.material]));
      parts.push(coloured(kit.steering.clone().translate(kit.steeringPosition.x, kit.steeringPosition.y, kit.steeringPosition.z), look.trim));
      for (const part of parts) for (const name of Object.keys(part.attributes)) if (!['position', 'normal', 'color'].includes(name)) part.deleteAttribute(name);
      const whole = keep(mergeGeometries(parts, false)!);
      parts.forEach(part => part.dispose()); whole.computeBoundingSphere();
      painted.set(which, whole);
      return whole;
    };
    for (const cart of this.rules.carts) {
      const which = (cart.look * 2 + 1) % CART_PALETTES.length, group = new THREE.Group();
      group.name = `Cart ${cart.look + 1}`; group.scale.setScalar(ROAD_TRAFFIC.cart.scale); group.visible = false;
      const put = (geometry: THREE.BufferGeometry, material: THREE.Material, shadow: boolean) => {
        const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh);
      };
      put(paint(which), body, true);
      for (const part of kit.parts) {
        if (part.material === 'lamp') put(part.geometry, lamps, false);
        else if (part.material === 'canopyArt') put(part.geometry, canopies[which], true);
        else if (part.material === 'bagArt' && cart.meeting.way === 'down') put(part.geometry, bags[which], false);
        else if (part.material === 'bagDetail' && cart.meeting.way === 'down') put(part.geometry, straps, false);
      }
      const wheels = keep(new THREE.InstancedMesh(kit.wheel, wheel, 4));
      wheels.castShadow = true; wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage); wheels.frustumCulled = false; group.add(wheels);
      const driver = keep(drivers.create(DRIVER_STYLES[cart.look % DRIVER_STYLES.length]));
      driver.root.position.set(-.33, 1.035, .32); group.add(driver.root);
      const shade = new THREE.Mesh(card, dim); shade.position.y = .03; group.add(shade);
      const pose = new Pose();
      this.carts.push({ group, shade, wheels, driver, pose, tumble: new Tumble(pose, 1.05 * ROAD_TRAFFIC.cart.scale), lift: 0, placed: false });
      this.group.add(group);
    }
  }

  /** Match individual encounters, including duplicates, when an edit
   * renumbers the scene. Keep the new road's blockers and art. */
  inheritPlaytestState(old: RoadTrafficView): void {
    if (!this.road.samePath(old.road) || this.road.halfWidth !== old.road.halfWidth) return;
    this.time=old.time;
    this.near=old.near;
    const match = <T>(prior: T[], current: T[], key: (item:T) => string) => {
      const map = new Map<string,number[]>();
      prior.forEach((item,i) => {
        const name=key(item);
        const list=map.get(name);
        if (list) list.push(i);
        else map.set(name,[i]);
      });
      return current.map(item => map.get(key(item))?.shift() ?? -1);
    };
    const carts=match(old.rules.carts,this.rules.carts,c => JSON.stringify(c.meeting));
    const models=carts.map(i => old.carts[i]);
    this.rules.carts.forEach((cart,i) => {
      const previous=old.rules.carts[carts[i]];
      if (previous) Object.assign(cart,previous,{meeting:cart.meeting,look:cart.look});
    });
    // Model creation is asynchronous and the old group is disposed at
    // the end of this transaction. Keep just the pose for that first draw.
    if (models.length) void this.ready.then(() => {
      if (this.disposed) return;
      this.carts.forEach((cart,i) => {
        const previous=models[i];
        if (!previous) return;
        cart.tumble.copy(previous.tumble);
        cart.lift=previous.lift;
        cart.placed=previous.placed;
        this.move(cart,this.rules.carts[i],0);
      });
    });
    const falls=match(old.rules.stones,this.rules.stones,f => f.at+"/"+f.stones[0]?.from);
    this.rules.stones.forEach((fall,i) => {
      const previous=old.rules.stones[falls[i]];
      if (!previous) return;
      fall.rolling=previous.rolling;
      fall.stones.forEach((stone,j) => Object.assign(stone,previous.stones[j]));
    });
    this.placeStones(true);
    const cones=match(old.rules.cones,this.rules.cones,c => c.s0+"/"+c.u0);
    this.rules.cones.forEach((cone,i) => {
      const previous=old.rules.cones[cones[i]];
      if (!previous || previous.flung<0) return;
      Object.assign(cone,previous);
      this.cones!.tumbles[i].copy(old.cones!.tumbles[cones[i]]);
    });
  }

  /** Before he sets off, or again from `s` after a fall. */
  reset(s: number): void {
    this.rules.reset(s);
    this.near = s;
    for (const cart of this.carts) { cart.placed = false; cart.tumble.resting = false; cart.group.visible = false; }
    this.cones?.tumbles.forEach((tumble, i) => {
      const cone = this.rules.cones[i];
      tumble.resting = false; tumble.v.set(0, 0, 0); tumble.spin.set(0, 0, 0);
      this.stand(tumble.pose, cone.s0, cone.u0, i * 1.7);
      tumble.pose.drop();
    });
    this.placeStones(true);
  }

  step(dt: number, rider: RoadRider): readonly RoadEvent[] {
    const events = this.rules.step(dt, rider);
    this.near = rider.s;
    for (const event of events) {
      if (event.kind === 'horn') sfx.synth('cartHorn', honk, .5);
      else if (event.kind === 'swung') this.fling(event.cart, rider);
      else if (event.kind === 'cone') {
        const tumble = this.cones!.tumbles[this.rules.cones.indexOf(event.cone)], { vs, vu, vy } = event.cone;
        this.send(tumble, event.cone.s0, vs, vu, vy, 11);
      }
    }
    return events;
  }

  /** Velocity along, across and up, turned to the world, and a tumble to go with it. */
  private send(tumble: Tumble, s: number, along: number, across: number, up: number, turn: number): void {
    const h = this.road.heading(s), fall = this.road.fall(s);
    tumble.v.set(Math.sin(h) * along + Math.cos(h) * across, up - along * fall, -Math.cos(h) * along + Math.sin(h) * across);
    tumble.spin.set(tumble.v.z, along * .12, -tumble.v.x).normalize().multiplyScalar(turn);
    tumble.resting = false;
  }

  private fling(cart: RoadCart, rider: RoadRider): void {
    const model = this.carts[this.rules.carts.indexOf(cart)]; if (!model) return;
    const side = Math.sign(cart.u - rider.u) || Math.sign(cart.u) || 1;
    model.pose.at.y += .9;
    this.send(model.tumble, cart.s, Math.max(6, rider.v * .55), side * 13, 9.5, 6.5);
  }

  private stand(pose: Pose, s: number, u: number, turned: number): void {
    this.road.place(s, u, pose.at);
    pose.at.y = this.ground(pose.at.x, pose.at.y + 2, pose.at.z) ?? pose.at.y;
    pose.turn.setFromAxisAngle(UP, -this.road.heading(s) + turned * .1);
  }

  private placeStones(still: boolean): void {
    if (!this.stones) return;
    let i = 0;
    for (const fall of this.rules.stones) for (const stone of fall.stones) {
      const pose = this.stones.poses[i++];
      if (!still && (fall.rolling < 0 || stone.rolled >= 1 && stone.hop === 0 && pose.at.y !== 0 && fall.rolling > ROAD_TRAFFIC.roll + .05)) { pose.keep(); continue; }
      pose.keep();
      this.road.place(stone.s, stone.u, pose.at);
      pose.at.y = (this.ground(pose.at.x, pose.at.y + 14, pose.at.z) ?? pose.at.y) + stone.hop + stone.r * .62;
      // (it turns as far as it has rolled)
      const gone = Math.hypot(stone.s - stone.s0, stone.u - stone.from), h = this.road.heading(stone.s), across = Math.sign(stone.to - stone.from);
      pose.turn.setFromAxisAngle(AT.set(Math.sin(h) * across, 0, -Math.cos(h) * across), gone / stone.r * .7).multiply(SPIN.setFromAxisAngle(UP, i * 2.4));
      if (still) pose.drop();
    }
  }

  /** Once a fixed step, after the rider's. */
  update(dt: number): void {
    this.time += dt;
    this.placeStones(false);
    if (this.cones) this.rules.cones.forEach((cone, i) => {
      const tumble = this.cones!.tumbles[i]; tumble.pose.keep();
      if (cone.flung >= 0 && cone.flung < 8) tumble.step(dt, this.ground);
    });
    this.carts.forEach((model, i) => this.move(model, this.rules.carts[i], dt));
  }

  private move(model: CartModel, cart: RoadCart, dt: number): void {
    const { pose, group } = model, shown = cart.phase === 'driving' || cart.phase === 'hit' || cart.phase === 'flung' || cart.phase === 'gone' && model.placed && cart.passed && this.near - cart.s < ROAD_TRAFFIC.behind;
    if (!shown) { group.visible = false; model.placed = false; return; }
    pose.keep();
    if (cart.phase === 'flung') model.tumble.step(dt, this.ground);
    else {
      const { road } = this, up = cart.meeting.way === 'up', close = Math.abs(cart.s - this.near) < 130;
      road.place(cart.s, cart.u, pose.at);
      const floor = close ? this.ground(pose.at.x, pose.at.y + 2.5, pose.at.z) : null;
      // (only what the ground differs by is eased: easing the height itself, it would trail behind on every slope)
      if (floor !== null) model.lift = mix(model.lift, floor - pose.at.y, model.placed ? 1 - Math.exp(-30 * dt) : 1);
      pose.at.y += model.lift;
      const rattle = cart.shaken * cart.shaken, bounce = .012 * Math.sin(cart.driven * 2.3) * clamp(Math.abs(cart.v) / 6);
      pose.at.y += bounce + rattle * .1 * Math.abs(Math.sin(this.time * 15));
      const slope = Math.atan(road.fall(cart.s)) * (up ? 1 : -1);
      TURN.set(slope + rattle * .14 * Math.sin(this.time * 19), (up ? Math.PI : 0) - road.heading(cart.s) - cart.turn, cart.steer * .05 + rattle * .06 * Math.sin(this.time * 13));
      pose.turn.setFromEuler(TURN);
    }
    if (!model.placed) { model.placed = true; pose.drop(); }
    group.visible = true;
    model.shade.visible = cart.phase !== 'flung';
    const { wheels, driver } = model;
    for (let i = 0; i < 4; i++) {
      TURN.set(-cart.driven / .41, i < 2 ? -cart.steer * .5 : 0, 0);
      wheels.setMatrixAt(i, MATRIX.compose(AT.set(i % 2 ? .74 : -.74, .41, i < 2 ? -.86 : .86), SPIN.setFromEuler(TURN), SIZE.set(1, 1, 1)));
    }
    wheels.instanceMatrix.needsUpdate = true;
    driver.update({ time: this.time, steer: cart.steer, roll: cart.steer * .2, pitch: 0, speed: cart.v,
      impact: cart.phase === 'flung' && !model.tumble.resting ? .8 : cart.shaken });
  }

  /** Once a drawn frame, part `alpha` of the way from the last fixed step to this one. */
  draw(alpha: number): void {
    for (const { group, pose } of this.carts) if (group.visible) pose.between(alpha, group.position, group.quaternion);
    const spread = (mesh: THREE.InstancedMesh, poses: readonly Pose[], size: (i: number) => number, from: (i: number) => number) => {
      for (let i = 0; i < poses.length; i++) {
        // (what is far off or long past is not worth the drawing)
        const away = from(i) - this.near;
        if (away > 420 || away < -60) { mesh.setMatrixAt(i, HIDDEN); continue; }
        poses[i].between(alpha, AT, SPIN);
        mesh.setMatrixAt(i, MATRIX.compose(AT, SPIN, SIZE.setScalar(size(i))));
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    if (this.cones) spread(this.cones.mesh, this.cones.poses, () => 1.12, i => this.rules.cones[i].s0);
    if (this.stones) spread(this.stones.mesh, this.stones.poses, i => this.stoneAt(i).r, i => this.stoneAt(i).s1);
  }

  private stoneAt(i: number) {
    for (const fall of this.rules.stones) { if (i < fall.stones.length) return fall.stones[i]; i -= fall.stones.length; }
    return this.rules.stones[0].stones[0];
  }

  dispose(): void {
    this.disposed = true;
    this.group.removeFromParent();
    this.made.splice(0).forEach(thing => thing.dispose());
    this.carts.length = 0;
  }
}
