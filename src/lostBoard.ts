import * as THREE from 'three';
import { createSkateboardPresentation } from './skateboard/model';
import { skateboardSettings } from './skateboard/settings';

// HIS BOARD, LOST AND FOUND. A course can start him with nothing to ride: the board lies somewhere down the path
// (CustomLevelData.lostBoard) in a shaft of light, and until he comes through that holding Jump mounts nothing, and
// neither a rail nor a pipe's lip hands him one. Part of the simulation, so a replay finds it where the run did.

const HEIGHT = 5.4, REACH = 1.15, TAKE_SECONDS = .55;

export class LostBoard {
  /** Still lying where he lost it. */
  waiting = true;
  readonly position: THREE.Vector3;
  private readonly root = new THREE.Group();
  private readonly board: THREE.Group;
  private readonly light: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  private readonly pool: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private clock = 0;
  /** Seconds since he took it; the board is still on its way into his hands. */
  private taken = -1;
  private readonly to = new THREE.Vector3();

  constructor(parent: THREE.Object3D, at: readonly [number, number, number]) {
    this.position = new THREE.Vector3(...at);
    this.root.name = 'lost-board'; this.root.position.copy(this.position);
    this.board = createSkateboardPresentation(skateboardSettings.value);
    this.board.scale.setScalar(1.25);
    const glow = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: .4,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, toneMapped: false, fog: false });
    // Additive, and black at the top: the shaft fades out into nothing instead of ending.
    const shaft = new THREE.CylinderGeometry(.5, .95, HEIGHT, 28, 6, true), at0 = shaft.getAttribute('position'), tint = new Float32Array(at0.count * 3);
    for (let i = 0; i < at0.count; i++) tint.fill(Math.pow(.5 - at0.getY(i) / HEIGHT, 1.6), i * 3, i * 3 + 3);
    shaft.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    this.light = new THREE.Mesh(shaft, glow()); this.light.position.y = HEIGHT / 2;
    const disc = new THREE.CircleGeometry(1.35, 36), at1 = disc.getAttribute('position'), rim = new Float32Array(at1.count * 3);
    for (let i = 0; i < at1.count; i++) rim.fill(Math.hypot(at1.getX(i), at1.getY(i)) < .1 ? 1 : 0, i * 3, i * 3 + 3);
    disc.setAttribute('color', new THREE.BufferAttribute(rim, 3));
    this.pool = new THREE.Mesh(disc, glow()); this.pool.rotation.x = -Math.PI / 2; this.pool.position.y = .03;
    this.light.renderOrder = this.pool.renderOrder = 4;
    this.root.add(this.board, this.light, this.pool);
    parent.add(this.root);
    this.pose();
  }

  /** Whether his body has come into its light, on the ground or in the middle of a jump: hopping along must not carry him over it. */
  reached(body: THREE.Box3): boolean {
    const { x, y, z } = this.position;
    return this.waiting && body.max.y > y && body.min.y < y + HEIGHT &&
      Math.hypot(Math.max(body.min.x - x, 0, x - body.max.x), Math.max(body.min.z - z, 0, z - body.max.z)) < REACH;
  }

  take(): void { if (this.waiting) { this.waiting = false; this.taken = 0; } }
  /** It is simply his again (a debug skip past it): no fanfare. */
  give(): void { this.waiting = false; this.taken = TAKE_SECONDS; this.pose(); }
  /** A whole new run: it is lost again. */
  reset(): void { this.waiting = true; this.taken = -1; this.root.position.copy(this.position); this.pose(); }

  update(dt: number, him: THREE.Vector3): void {
    this.clock += dt;
    if (this.taken >= 0 && this.taken < TAKE_SECONDS) {
      this.taken += dt;
      // It leaps up and into his hands.
      const k = Math.min(1, this.taken / TAKE_SECONDS), hop = Math.sin(k * Math.PI) * 1.1;
      this.root.position.lerpVectors(this.position, this.to.copy(him).setY(him.y + .7), k * k);
      this.root.position.y += hop;
    }
    this.pose();
  }

  private pose(): void {
    const t = this.clock, k = this.taken < 0 ? 0 : Math.min(1, this.taken / TAKE_SECONDS);
    this.root.visible = k < 1;
    this.board.position.y = .95 + Math.sin(t * 2.1) * .09;
    this.board.rotation.set(-.42, t * 1.1 + k * 12, .12, 'YXZ');
    this.board.scale.setScalar(1.25 * (1 - k * k * .8));
    this.light.material.opacity = (.36 + Math.sin(t * 2.6) * .05) * (1 - k); this.pool.material.opacity = .55 * (1 - k);
  }
}
