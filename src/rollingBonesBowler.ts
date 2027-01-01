import * as THREE from 'three';
import type { BoulderChase } from './boulderChase';
import { bowlerClip, type InsertArm, type Point } from './character/bowlerClips';
import { BowlerFragments } from './character/bowlerFragments';
import { BowlerMotion } from './character/bowlerMotion';
import { BowlerEyes, BowlerSkull } from './character/bowlerSkull';
import { paintedStone } from './hazardVisuals';
import type { CustomComponent } from './level';
import { BOWLER_SHOTS } from './levels/rolling-bones-bowler';
import type { SetPieceBody } from './setPieces';
import type { StormBolt } from './storm';

const { degToRad: rad, smoothstep: ease } = THREE.MathUtils;
const V = THREE.Vector3;
const HAND = 'The hand that puts him down', FIST = 'His fist', WALL = 'His hand: wrist';
const RACK = 'The hand in the roof', SOLE = 'A sole passes over';
const TABLE = 'His hand over the table', FLIP = 'Two fingers that flip the boards';
const ROOM = 'His hand under the room';
const LID = 'The lid in his hand', BOARDS = 'His hand full of planks';
const SPARE = 'The other stone', HEAP = 'A hill of bones';
const INSERTS = new Set([HAND, FIST, WALL, SOLE, 'Slap 2']);
const GRIPS = new Set([RACK, TABLE, FLIP, 'Slap 1', 'Slap 3']);
const EYES = new Map([
  ['His eyes catch fire', 'rim'], ['His eyes over the tower', 'two stones'],
  ['His eyes over the hill', 'cheers'], ['His eyes, wide open', 'spare'],
  ['His eyes', 'puzzled'], ['His eyes, on his palm', 'offer'], ['His eyes, behind his shoulder', 'his arm'],
]);
const DETAILS = new Set(['His forefinger', 'His thumb', 'His ring', 'The ring on it', 'Drumming finger']);

/** The greybox's editable bodies mark the blocking of each lightning shot.
 * Share a single live actor between them. Nothing here owns a trigger, a
 * collision surface, the chase camera, or the trajectory of a throw. */
export class RollingBonesBowler {
  readonly root = new THREE.Group();
  private readonly stage = new THREE.Group();
  private readonly motion = new BowlerMotion();
  readonly ready = this.motion.ready;
  readonly rollingSkull = new BowlerSkull();
  private readonly markers = new Map<string, CustomComponent>();
  private readonly inserts = new Map<string, SetPieceBody>();
  private readonly grips: SetPieceBody[] = [];
  private readonly taps: SetPieceBody[] = [];
  private readonly embers: THREE.Mesh[] = [];
  private readonly eyes = new Map<string, { body: SetPieceBody; pair: BowlerEyes }>();
  private chase?: BoulderChase;
  private beam?: SetPieceBody;
  private fragments?: BowlerFragments;
  private replaceHeapHand = false;
  private strike?: SetPieceBody;
  private lid?: THREE.Mesh;
  private boards?: THREE.Mesh;
  private readonly stone = paintedStone({ color: '#4a4660', band: '#e9dfc8', face: 'holes' });
  private readonly ball = new THREE.Mesh(this.stone,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, fog: false }));
  private readonly spare = new THREE.Group();
  private readonly reserves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2),
    new THREE.MeshStandardMaterial({ color: '#4a4660', roughness: .8, metalness: .12, fog: false }), 4);

  constructor() {
    this.root.name = 'The bowler';
    this.root.userData.visualOnly = this.root.userData.noShadow = true;
    this.root.visible = false;
    this.root.add(this.stage);
    this.stage.add(this.motion.rig.riderG, this.ball, this.spare);
    // The rack empties as the storm progresses. Fit it inside the real
    // ribcage and inherit the chest's bend and twist on every frame.
    const { chest, riderG } = this.motion.rig;
    const seats = [[-4, -3, .35, 3.25], [4, -3, .35, 3.25], [3.85, 3.74, -1.55, 3.05], [-3.85, 3.74, -1.55, 3.05]];
    seats.forEach(([x, y, z, r], i) => {
      const s = r / riderG.scale.x;
      this.reserves.setMatrixAt(i, new THREE.Matrix4().makeScale(s, s, s)
        .setPosition(new V(x, y, z).divideScalar(riderG.scale.x)));
    });
    this.reserves.computeBoundingSphere();
    chest.add(this.reserves);
    for (const stone of [this.ball, this.spare, this.reserves]) {
      stone.name = 'The bowler’s stone';
      stone.userData.visualOnly = true;
      stone.raycast = () => {};
      stone.visible = false;
    }
  }

  /** Return the remaining scenery, if any. The source meshes stay intact
   * for editing, saving and export. No solid component is ever reskinned. */
  bind(c: CustomComponent): CustomComponent | null {
    if (c.solid !== false) return c;
    // Keep the pile and exposed ribs. The last twelve shafts and wrist
    // belong to the open hand, which settles on top after the collapse.
    if (c.nm === HEAP && c.cue && c.indices?.length === 2400) {
      this.replaceHeapHand = true;
      return { ...c, indices: c.indices.slice(0, 1884) };
    }
    if (!c.seen || !Object.prototype.hasOwnProperty.call(BOWLER_SHOTS, c.seen)) return c;
    const key = BOWLER_SHOTS[c.seen];
    const marker = key.name ?? 'The bowler: ' + c.seen;
    if (c.nm === marker) {
      this.markers.set(c.seen, c);
      // The window's hills and trees precede its leg in the same body.
      if (c.seen === 'window 2' && c.indices?.length === 837) return { ...c, indices: c.indices.slice(0, 189) };
      return null;
    }
    // The thirteen boards at the end of the mesh are set dressing.
    if (c.nm === BOARDS && c.indices?.length === 2628)
      return { ...c, indices: c.indices.slice(-13 * 36) };
    if (c.nm === 'His stone' || c.nm === 'His stone: marks' || c.nm === 'The stone over his head' ||
        c.nm === 'A stone in each hand' || c.nm === 'His hand over the roof' || c.nm === marker + ', hollows' ||
        c.nm === 'His ring' || c.nm === 'The shut eye') return null;
    return c;
  }

  /** Both are non-solid, painted set dressing. Keep the source mesh's
   * coordinates and pair its local grip point with the animated wrist. */
  scenery(mesh: THREE.Mesh): void {
    if (mesh.name === LID) this.lid = mesh;
    if (mesh.name === BOARDS) this.boards = mesh;
  }

  connect(bodies: readonly SetPieceBody[], chase: BoulderChase, room?: THREE.Mesh): void {
    if (room?.name === ROOM) {
      // This authored mover has a real support mesh. Preserve its visibility,
      // layers and triangles for ground queries, replace only the drawing.
      const materials = Array.isArray(room.material) ? room.material : [room.material];
      for (const material of materials) material.visible = false;
      this.motion.grip(room, 'left', {
        wrist: [.6, -1.20, -6.6], pole: [21, -15, -13], shoulder: [9, -12, -44], fingers: [0, .02, 1],
        palm: [0, 1, -.02], curl: .11, size: 1.42,
      });
    }
    this.chase = chase;
    for (const body of bodies) {
      if (body.mesh.name === 'Beam over the pier') this.beam = body;
      if (body.physical) continue;
      const { mesh } = body, { name } = mesh;
      if (name === SPARE || name === SPARE + ': the fire in it') {
        // Borrow both halves of the flaming stone. SetPieces takes over
        // with the very same surfaces when it leaves his hand.
        const held = new THREE.Mesh(mesh.geometry, mesh.material);
        held.raycast = () => {};
        held.userData.visualOnly = held.userData.noShadow = true;
        this.spare.add(held);
      }
      if (name === 'His head, in pieces' && body.cue.burst && this.rollingSkull.mesh.parent) {
        this.fragments = new BowlerFragments(body, this.rollingSkull);
        this.root.add(this.fragments.skin);
      }
      if (name === HEAP && this.replaceHeapHand) this.grips.push(body);
      if (name === 'White from within') {
        this.strike = body;
        mesh.layers.disableAll();
      }
      if (INSERTS.has(name)) this.inserts.set(name, body);
      if (GRIPS.has(name)) this.grips.push(body);
      if (name === 'Drumming finger') this.taps.push(body);
      const shot = EYES.get(name);
      if (shot && this.markers.has(shot)) this.eyes.set(shot, { body, pair: new BowlerEyes(mesh, body.home) });
      else if (name.startsWith('His eyes') || name.endsWith(' in the eye')) this.embers.push(mesh);
      // Leave visibility to SetPieces. In particular the opening pinch
      // holds movement exactly as long as the original body is visible.
      if (INSERTS.has(name) || GRIPS.has(name) || DETAILS.has(name) || name.startsWith('His hand: ')) mesh.layers.disableAll();
    }
    // A pair can light up before the first flash, including on a retry.
    for (const name of this.eyes.keys()) this.perform(name, 0, true);
    this.show(new Map());
  }

  show(shown: ReadonlyMap<string, StormBolt>, flash = 0): void {
    this.motion.light.value = .12 + .88 * Math.sqrt(flash);
    // These grips can overlap a flash, for example the fingers drumming
    // on the table while the other hand appears behind the next window.
    const grip = this.grips.find(body => body.mesh.visible && !body.idle);
    if (grip) this.grip(grip, shown.get('heap'));
    this.rollingSkull.impact.value = this.strike?.mesh.visible && !this.strike.idle ? 1 : 0;
    this.fragments?.update();
    let shot: StormBolt | undefined;
    for (const [name, bolt] of shown) {
      if (this.markers.has(name) && (!shot || bolt.time < shot.time)) shot = bolt;
    }
    // The detached coals are visible only between the flashes.
    for (const ember of this.embers) if (shot) ember.layers.disableAll(); else ember.layers.enable(0);
    const thrown = this.chase?.actors[BOWLER_SHOTS['his arm'].release!];
    for (const [name, { body, pair }] of this.eyes) {
      const airborne = thrown && thrown.phase !== 'waiting' && name === 'his arm';
      pair.glow.visible = !shot && !airborne;
      if (body.phase === 'ready' && body.mesh.visible) pair.reset();
    }
    this.root.visible = false;
    this.ball.visible = this.spare.visible = this.reserves.visible = false;
    if (shot) {
      const name = shot.data.shows!;
      // Without a second pulse the key light has gone by 48% of the
      // bolt. Fit the action into that light, except for timed contacts.
      const single = shot.echo === false && ['finish', 'upside down', 'stride 3', 'offer', 'fours', 'apart'].includes(name);
      this.perform(name, Math.min(1, shot.time / shot.seconds * (single ? 2.1 : 1)));
      return;
    }
    for (const [name, body] of this.inserts) {
      if (!body.mesh.visible || body.idle) continue;
      if (name === HAND || name === FIST) {
        const key = name === HAND ? 'setter' : 'fist';
        if (!this.markers.has(key)) continue;
        this.perform(key, 1);
        this.motion.cropToHand();
        this.reserves.visible = false;
        // The arm leaves on the set piece's pivot, under its existing
        // easing and contact clock. The actor is never its own timer.
        const q = body.mesh.quaternion.clone().multiply(body.home.quaternion.clone().invert());
        this.root.position.sub(body.home.position).applyQuaternion(q).add(body.mesh.position);
        this.root.quaternion.premultiply(q);
      } else this.insert(name, body);
      return;
    }
  }

  private perform(name: string, t: number, opening = false): void {
    const marker = this.markers.get(name)!, key = BOWLER_SHOTS[name];
    this.root.visible = true;
    this.root.position.fromArray(marker.p);
    this.root.rotation.set(0, rad(marker.yaw ?? 0), 0);
    this.root.scale.fromArray(marker.s ?? [1, 1, 1]);
    this.stage.position.fromArray(key.offset);
    this.stage.rotation.set(0, rad(key.yaw), 0);
    this.stage.scale.setScalar(key.scale ?? 1);
    this.reserves.count = key.rack ?? 0;
    this.reserves.visible = this.reserves.count > 0;
    const throwing = key.release === undefined ? undefined : this.chase?.actors[key.release];
    const pose = bowlerClip(name, t, throwing?.aloft);
    const pinch = this.inserts.get(HAND);
    if (name === 'setter' && pinch) {
      const elapsed = pinch.phase === 'moving' ? pinch.time : pinch.time - (pinch.cue.delay ?? 0);
      // Set him down, loosen the pinch so the eyes are framed between
      // the fingertips, then lift off when the movement lock lets go.
      const hand = pose.body!.right;
      const loosen = ease(elapsed, -2.04, -1.28);
      hand.release = .39 * loosen + .61 * ease(elapsed, -.24, .12);
      hand.wrist[0] -= loosen;
      hand.wrist[1] += 5.65 * loosen;
      hand.fingers![1] -= .05 * loosen;
      hand.palm![2] -= .09 * loosen;
    }
    if (name === 'fist' && this.beam) {
      // Follow the beam as it pivots, including the last fraction of the
      // fall and the pause after the strike. The rider uses that same pivot.
      const hand = pose.body!.right;
      const { home, mesh } = this.beam;
      const twist = mesh.quaternion.clone().multiply(home.quaternion.clone().invert());
      const wrist = this.stage.localToWorld(new V(...hand.wrist));
      wrist.sub(home.position).applyQuaternion(twist).add(mesh.position);
      hand.wrist = this.stage.worldToLocal(wrist).toArray();
      const spin = this.stage.getWorldQuaternion(new THREE.Quaternion());
      twist.premultiply(spin.clone().invert()).multiply(spin);
      hand.fingers = new V(...hand.fingers!).applyQuaternion(twist).toArray();
      hand.palm = new V(...hand.palm!).applyQuaternion(twist).toArray();
    }
    const wall = this.inserts.get(WALL);
    if ((name === 'slap' || name === 'his hand') && wall && (wall.mesh.visible || wall.phase === 'waiting')) {
      // The same palm that comes down in silhouette becomes the ramp. Solve
      // it in the next shot's frame too, without moving the surface below it.
      const reach = this.wallHand(wall.mesh);
      const hand = pose.body!.left;
      // A hidden arriving cue already has the pose at the start of the
      // arc. Catch that pose during anticipation, before the cue moves.
      const take = wall.phase === 'waiting' ? ease(wall.time, 0, wall.cue.delay ?? 0) : 1;
      const blend = (a: Point, b: Point): Point => new V(...a).lerp(new V(...b), take).toArray();
      hand.wrist = blend(hand.wrist, reach.wrist);
      hand.fingers = blend(hand.fingers!, reach.fingers!);
      hand.palm = blend(hand.palm!, reach.palm!);
      hand.curl += (reach.curl - hand.curl) * take;
      hand.size = 1.1 + (reach.size! - 1.1) * take;
    }
    if (pose.ball || name === 'let go' || name === 'stride 1') {
      const actor = throwing ?? this.chase?.actors[0];
      const hand = actor?.hand;
      if ((!actor || actor.phase === 'waiting') && (pose.ball || hand)) {
        this.ball.visible = true;
        const visual = actor?.stone.mesh.children.find(c => c.userData.hazardVisual) as THREE.Mesh | undefined;
        this.ball.geometry = visual?.geometry ?? this.stone;
        this.ball.scale.setScalar(actor?.stone.r ?? (name === 'overhead' ? 8.2 : 8.5));
        if (pose.ball) this.ball.position.fromArray(pose.ball);
        else this.ball.position.copy(this.stage.worldToLocal(hand!.clone()));
        this.ball.rotation.set(-.65 + .42 * t, .42, -.38);
        if (actor && key.release !== undefined) {
          const q = this.stage.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(actor.stone.mesh.quaternion);
          this.ball.quaternion.slerp(q, !pose.ball ? 1 : name === 'overhead' ? ease(t, 0, .2) : ease(t, .31, .68));
        }
      }
    }
    if (pose.spare) {
      this.spare.visible = true;
      this.spare.position.fromArray(pose.spare);
      this.spare.rotation.set(-.4 * (1 - ease(t, .18, .65)), -.7 * (1 - ease(t, 0, .65)), 0);
    }
    this.motion.pose(pose, t);
    this.eyes.get(name)?.pair.follow(this.motion.skull.mesh, opening);
    if (opening) return;
    const rig = this.motion.rig;
    // If the echo overlaps the launch, his head is already in flight.
    if (name === 'his arm' || name === 'offer') {
      if (this.rollingSkull.mesh.parent?.visible) rig.head.visible = false;
      else if (name === 'his arm') this.rollingSkull.holdFrom(this.motion.skull);
    }
    switch (name) {
      case 'the break': {
        const stamp = 1 - ease(t, 0, .14), jolt = ease(t, .12, .22) - ease(t, .22, .46);
        this.motion.shoe([0, 4.2 + 10 * stamp, -3 * stamp], [-1, 32 - 5 * jolt, 4], [18 * stamp, 0, 0], true);
        break;
      }
      case 'towers':
        rig.upper.visible = false;
        rig.meshyShorts!.mesh.visible = rig.meshyTorso!.mesh.visible = false;
        for (const { thigh } of Object.values(rig.lower)) {
          thigh.root.position.y = 0;
          thigh.root.scale.y = 1;
        }
        break;
      case 'window 2':
        this.motion.shoe([0, 4.2 + 6.2 * (1 - ease(t, 0, .24)), 0],
          [2, 31, -5 + 9 * ease(t, 0, .54)], [12 * (1 - ease(t, 0, .24)), 0, 0]);
        break;
      case 'palm outside':
        this.motion.hand({ wrist: [0, 0, -2], pole: [-20, -5, -10], shoulder: [-9, -18, -36], curl: .09 + .26 * ease(t, .05, .64),
          fingers: [1, .05, 0], palm: [0, 0, -1], gesture: 'splay' }, 'left');
        break;
      case 'lid': {
        const rise = ease(t, .04, .41), bounce = ease(t, .31, .46) - ease(t, .46, .75);
        this.carry(this.lid, pose.body!.right.wrist, [1, 6.4, 6.6], [26, -12.4, -1.2], 17 - 19 * rise + 4 * bounce);
        break;
      }
      case 'palm': {
        const grip = ease(t, .02, .4), squeeze = ease(t, .33, .46) - ease(t, .46, .69);
        this.carry(this.boards, pose.body!.right.wrist, [-3, 7.5, 9], [-1.27, 11.47, 11.09], 12 * grip - 6 * squeeze);
        break;
      }
    }
  }

  private carry(mesh: THREE.Mesh | undefined, wrist: Point, hold: Point, pivot: Point, roll: number): void {
    if (!mesh) return;
    const at = this.stage.localToWorld(new V(...wrist).add(new V(...hold)));
    mesh.parent?.worldToLocal(at);
    mesh.rotation.z = rad(roll);
    mesh.position.copy(at).sub(new V(...pivot).multiply(mesh.scale).applyQuaternion(mesh.quaternion));
    mesh.updateMatrix();
  }

  // All coordinates below are local to moving, non-solid set pieces. Their
  // cue handles approach, shake, lift, return and checkpoint restoration.
  private insert(name: string, body: SetPieceBody): void {
    this.root.visible = true;
    this.root.position.copy(body.mesh.position);
    this.root.quaternion.copy(body.mesh.quaternion);
    this.root.scale.copy(body.mesh.scale);
    this.stage.position.setScalar(0);
    this.stage.rotation.set(0, 0, 0);
    this.stage.scale.setScalar(1);
    this.motion.pose({}, 0);
    switch (name) {
      case SOLE: {
        // The cue travels across the room at constant speed. Arrest the
        // foot over the opening while the knee keeps passing overhead.
        const t = body.time / (body.cue.seconds ?? 1);
        const land = 1 - ease(t, 0, .25), lift = ease(t, .47, .94);
        const plant = body.mesh.worldToLocal(body.home.position.clone()).add(new V(-1.1, 1.44, -29.5));
        const ankle = plant.lerp(new V(-1.1, 9, -6), land).lerp(new V(-3, 11, -5), lift);
        const knee = ankle.clone().add(new V(2, 28, -5 - 14 * land + 11 * lift));
        this.motion.shoe(ankle.toArray(), knee.toArray(), [22 * lift - 10 * land, 166, 0], true);
        break;
      }
      case 'Slap 2':
        this.motion.hand(this.roofSlap(body), 'left');
        break;
      case WALL:
        this.motion.hand(this.wallHand(body.mesh), 'left');
        break;
    }
  }

  private grip(body: SetPieceBody, heap?: StormBolt): void {
    const progress = ease(body.time, 0, body.cue.seconds ?? 1);
    const { mesh } = body;
    switch (mesh.name) {
      case HEAP: {
        const t = heap ? heap.time / heap.seconds * (heap.echo ? 1 : 1.72) : body.phase === 'moving' ? 0 : 1;
        const reach = ease(t, .02, .22) - ease(t, .22, .57);
        const fall = ease(t, .3, .65);
        this.motion.grip(mesh, 'right', {
          wrist: [-28 - 3 * fall, 39 + 4 * reach - 6 * fall, 12.5], pole: [-31, 19, 12], shoulder: [-17, 5, 8],
          fingers: [.23 - .7 * fall, 1, .2 - .46 * reach], palm: [-.2, -.25, 1],
          gesture: 'splay', curl: .31 - .27 * reach + .04 * fall, size: 1.23,
        });
        break;
      }
      case RACK:
        // Grip the 4.8 m stone on the camera side of the roof beam. The
        // thumb opposes the fingers, with the ring clear of the lintel.
        this.motion.grip(mesh, 'right', { wrist: [-3.415, -2.492, .608], pole: [3, 20, 12], shoulder: [9, 48, 1],
          fingers: [.385, -.573, -.723], palm: [-.19, -.816, .546],
          curl: body.phase === 'moving' ? .18 + .14 * progress : .32, size: .937 });
        break;
      case TABLE:
        this.motion.grip(mesh, 'right', { wrist: [1, -1.46, 1.26], pole: [5, 24, -16], shoulder: [23, 45, -27], curl: .2,
          fingers: [0, -.21, 1], palm: [0, -1, -.21], taps: [this.tap(0), this.tap(1), this.tap(2), this.tap(3)], size: 1.16 });
        break;
      case FLIP:
        this.motion.grip(mesh, 'right', { wrist: [2, 0, -1], pole: [-5, 7, -25], shoulder: [3, 29, -50], fingers: [.05, .22, 1],
          palm: [0, 1, -.22], curl: .04 + .19 * Math.sin(progress * Math.PI), size: .83 });
        break;
      default:
        this.motion.grip(mesh, 'right', this.roofSlap(body));
    }
  }

  private roofSlap(body: SetPieceBody): InsertArm {
    // The knuckles lead the fall. Fingers flatten on the last frame of the
    // strike, drag for the bounce and curl around the roof on the way out.
    const hit = body.phase === 'moving' ? ease(body.time, .08, body.cue.seconds ?? .34) : 1;
    const lift = body.phase === 'leaving' ? ease(body.time, 0, body.cue.back ?? .6) : 0;
    const second = body.mesh.name === 'Slap 2';
    const x = second ? -.6 : body.mesh.name === 'Slap 1' ? 2.9 : 2;
    return { wrist: [x, .13 - .65 * hit, second ? -1 : 0], pole: [x + (second ? -6 : 7), 16, -21],
      shoulder: [x + (second ? -3 : 2), 48, -40],
      fingers: [second ? .05 : -.04, .52 - .68 * hit, 1], palm: [0, -1, -.07],
      curl: .27 - .25 * hit + .42 * lift, support: hit * (1 - lift), gesture: 'splay', size: 1.31 };
  }

  private tap(index: number): number {
    let curl = 0;
    // Three rolls, each driven by the impact of the corresponding cue.
    for (let i = index * 3; i < index * 3 + 3; i++) {
      const finger = this.taps[i];
      if (!finger?.mesh.visible) continue;
      curl = finger.phase === 'moving' ? ease(finger.time, 0, finger.cue.seconds ?? .13)
        : finger.phase === 'leaving' ? 1 - ease(finger.time, 0, finger.cue.back ?? .5) : 1;
    }
    return curl;
  }

  private wallHand(mesh: THREE.Mesh): InsertArm {
    this.stage.updateWorldMatrix(true, false);
    mesh.updateWorldMatrix(true, false);
    const transform = this.stage.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    const direction = (p: Point): Point => new V(...p).transformDirection(transform).toArray();
    return {
      wrist: new V(.6, -2.8, .6).applyMatrix4(transform).toArray(),
      pole: new V(4, -10, -19).applyMatrix4(transform).toArray(),
      shoulder: new V(9, -25, -41).applyMatrix4(transform).toArray(),
      curl: .38, size: 1.28, fingers: direction([0, 0, 1]), palm: direction([.23, -1, 0]),
    };
  }

  dispose(): void {
    this.root.removeFromParent();
    this.stone.dispose();
    this.ball.material.dispose();
    this.reserves.geometry.dispose();
    this.reserves.material.dispose();
    this.reserves.dispose();
    this.fragments?.dispose();
    this.rollingSkull.dispose();
    this.motion.dispose();
  }
}
