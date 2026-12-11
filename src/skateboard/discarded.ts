import * as THREE from 'three';
import {solidContact,type SolidQuery,type SolidSurface,type WorldSolids}from'../worldSolids';
import { RenderInterpolator } from '../renderInterpolation';
import { BoardFractures } from './fracture';
export interface BoardDebrisWorld {
    raycastGround?:(ray:THREE.Raycaster)=>THREE.Intersection[];
    worldSolids?:WorldSolids;
    groundMeshes: THREE.Mesh[];
    killY: number;
    walls?: THREE.Box3[];
    crumbles: {
        state: string;
    }[];
}
interface BoardContact {
    mesh: THREE.Mesh;
    x: number;
    y: number;
    z: number;
}

export interface DiscardedBoard {
    root: THREE.Group;
    velocity: THREE.Vector3;
    angular: THREE.Vector3;
    remaining: number;
    rest: boolean;
    /** Latest player-held discard advances on that player's existing step. */
    external: boolean;
    stepped: boolean;
    breakStyle: 'none' | 'snap' | 'fold';
    bounds: THREE.Box3;
    broken: boolean;
    lastSpin: object | null;
    slots: BatchSlot[];
    /** Linear/angular velocity is measured at the centre of mass. */
    center: THREE.Vector3;
    halfSize: THREE.Vector3;
    inverseInertia: THREE.Vector3;
    supported: boolean;
    /** While supported, velocity is relative to this surface. */
    support: THREE.Mesh | null;
    supportMatrix: THREE.Matrix4;
    supportVelocity: THREE.Vector3;
    quietTime: number;
    contactTime: number;
    airTime: number;
    impactCooldown: number;
    /** Solids this body cannot fit beside any more (see `pinchedBy`). */
    pinched: Set<SolidSurface> | null;
    /** Which throw this body came from. The halves of a snapped board share it: they are one board. */
    litter: number;
    /** Set once the level has too many boards and this one is on its way out (see `purge`). */
    fade: BoardFade | null;
}
/** One purged board fading away: every piece of it, drawn in see-through copies of its own materials. */
type BoardFade = {
    age: number;
    boards: DiscardedBoard[];
    materials: Map<THREE.Material, { material: THREE.Material; opacity: number }>;
    shadows: boolean;
};
type Batch = {
    mesh: THREE.InstancedMesh;
    capacity: number;
    key: string;
    slots: BatchSlot[];
};
type BatchSlot = { batch: Batch; index: number; name: string };
type SleepingSupport = { matrix: THREE.Matrix4; boards: Set<DiscardedBoard>; moving: boolean };
const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);
const GRAVITY = 24;
const CONTACT_SKIN = .006;
// Nothing a rider throws falls faster than this; it also bounds what a deck
// can gather while a contact is holding it up.
const TERMINAL_SPEED = 60;
/** A level keeps this many thrown boards lying about, and no more. */
export const MAX_LITTERED_BOARDS = 2;
/** How long the oldest takes to fade away once a newer throw puts the level over that. */
const PURGE_FADE_SECONDS = .7;
const brake = (speed: number, amount: number) => Math.sign(speed) * Math.max(0, Math.abs(speed) - amount);
/**
 * Take out of a copy of the rider's board whatever belongs to the live board alone (`userData.riderOnly`: the
 * goo coat on its wheels, which follows the live wheels' spin and wears off with them). A copy is a thing of its
 * own, thrown or parked; it does not carry the rider's presentation with it.
 */
export function stripRiderOnlyParts(root: THREE.Object3D): void {
    const parts: THREE.Object3D[] = [];
    root.traverse(object => { if (object !== root && object.userData.riderOnly) parts.push(object); });
    for (const part of parts) part.removeFromParent();
}
const INSTANCE_MATRIX = new THREE.Matrix4();
/** Each instance's world matrix of an instanced mesh, or the mesh's own for a plain one. */
function eachPiece(mesh: THREE.Mesh, visit: (world: THREE.Matrix4) => void): void {
    const instanced = mesh as THREE.InstancedMesh;
    if (!instanced.isInstancedMesh) { visit(mesh.matrixWorld); return; }
    for (let i = 0; i < instanced.count; i++) {
        instanced.getMatrixAt(i, INSTANCE_MATRIX);
        visit(INSTANCE_MATRIX.premultiply(mesh.matrixWorld));
    }
}
type SurfaceBounds = { mesh: THREE.Mesh; geometry: THREE.BufferGeometry; matrix: THREE.Matrix4; bounds: THREE.Box3; epoch: number };
/** Level-owned decorative debris. Remounting releases the current discard;
 * it never recalls it. A level keeps the newest `MAX_LITTERED_BOARDS` throws:
 * one more and the oldest fades out and is gone. Sleeping pieces are spatially
 * batched, so resting boards cost no per-frame physics or draw calls of their own. */
export class DiscardedBoards {
    readonly root = new THREE.Group();
    onImpact: ((broken: boolean, speed: number, floor?: BoardContact) => void) | null = null;
    onSpinHit: ((position: THREE.Vector3, removed: boolean) => void) | null = null;
    private active = new Set<DiscardedBoard>();
    private bodies = new Set<DiscardedBoard>();
    private batches = new Map<string, Batch>();
    private sleepingSupports = new Map<THREE.Mesh, SleepingSupport>();
    private fractures = new BoardFractures();
    private interpolation = new RenderInterpolator();
    private ray = new THREE.Raycaster();
    private point = new THREE.Vector3();
    private normal = new THREE.Vector3();
    private normalMatrix = new THREE.Matrix3();
    private hardContact=solidContact();
    private pinchContact=solidContact();
    private hardQuery:SolidQuery={low:0,high:0,radius:0,ignoreGround:true,groundStep:0};
    private hardResolved=new THREE.Vector3();
    private hardSurfaceVelocity=new THREE.Vector3();
    private frameBodies: DiscardedBoard[] = [];
    private frameRoots: THREE.Object3D[] = [];
    private hits: THREE.Intersection[] = [];
    private surfaceBounds = new WeakMap<THREE.Mesh, SurfaceBounds>();
    private epoch = 0;
    private preparedEpoch = -1;
    private candidates: SurfaceBounds[] = [];
    private wallCandidates: THREE.Box3[] = [];
    private region = new THREE.Box3();
    private soundCooldown = 0;
    private dirtyBatches = new Set<Batch>();
    private center = new THREE.Vector3();
    private previous = new THREE.Vector3();
    private previousExtent = new THREE.Vector3();
    private extent = new THREE.Vector3();
    private lever = new THREE.Vector3();
    private contactVelocity = new THREE.Vector3();
    private direction = new THREE.Vector3();
    private impulse = new THREE.Vector3();
    private torque = new THREE.Vector3();
    private axis = new THREE.Vector3();
    private forward = new THREE.Vector3();
    private sideways = new THREE.Vector3();
    private up = new THREE.Vector3();
    private rotation = new THREE.Quaternion();
    private inverseRotation = new THREE.Quaternion();
    private matrix = new THREE.Matrix4();
    private carryMatrix = new THREE.Matrix4();
    private carryRotation = new THREE.Quaternion();
    private carryPoint = new THREE.Vector3();
    private floorMesh: THREE.Mesh | null = null;
    private seed = 0x61c88647;
    private disposed = false;
    private thrown = 0;
    private snapped = 0;
    private folded = 0;
    private poofed = 0;
    private settled = 0;
    private lost = 0;
    private purged = 0;
    private throws = 0;
    private fades = new Set<BoardFade>();
    /** See-through copies of board materials not in use by a fade, by the material each is a copy of. */
    private fadeCopies = new Map<THREE.Material, THREE.Material[]>();
    private littered = new Set<number>();
    /** `limit` is how many thrown boards may lie about at once (the game's is `MAX_LITTERED_BOARDS`). */
    constructor(private readonly random?: () => number, private readonly limit = MAX_LITTERED_BOARDS) {
        this.root.name = 'discarded-board-pile';
        this.root.userData.editorGhost = true;
    }
    private roll(): number {
        if (this.random)
            return this.random();
        // Cosmetic stream only. Never consume the Player's deterministic RNG.
        this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
        return this.seed / 0x100000000;
    }
    spawn(source: THREE.Group): DiscardedBoard | null {
        if (this.disposed)
            return null;
        const root = source.clone(true);
        stripRiderOnlyParts(root);
        root.name = 'discarded-board';
        root.visible = true;
        source.getWorldPosition(root.position);
        source.getWorldQuaternion(root.quaternion);
        source.getWorldScale(root.scale);
        root.scale.y = root.scale.x;
        this.root.add(root);
        const chance = this.roll();
        const board = this.addBody(root, true, chance < 0.16 ? 'snap' : chance < 0.25 ? 'fold' : 'none', ++this.throws);
        this.thrown++;
        this.enforceLimit();
        return board;
    }
    private addBody(root: THREE.Group, external: boolean, breakStyle: DiscardedBoard['breakStyle'], litter: number, broken = false, lastSpin: object | null = null): DiscardedBoard {
        const board: DiscardedBoard = { root, external, stepped: false, breakStyle, velocity: new THREE.Vector3(), angular: new THREE.Vector3(), remaining: 30, rest: false, bounds: this.localBounds(root), broken, lastSpin, slots: [],
            center: new THREE.Vector3(), halfSize: new THREE.Vector3(), inverseInertia: new THREE.Vector3(),
            supported: false, support: null, supportMatrix: new THREE.Matrix4(), supportVelocity: new THREE.Vector3(),
            quietTime: 0, contactTime: 0, airTime: 1, impactCooldown: 0, pinched: null, litter, fade: null };
        this.measureBody(board);
        this.active.add(board);
        this.bodies.add(board);
        this.preparedEpoch = -1;
        return board;
    }

    /**
     * LITTER LIMIT: a level keeps the newest `limit` thrown boards. One throw
     * more and the oldest goes, every piece of it, wherever it lies. A board
     * already fading is on its way out and is no longer counted, and one that
     * fell out of the level or was cleared by a spin left its place free.
     */
    private enforceLimit(): void {
        for (;;) {
            let oldest = Infinity;
            this.littered.clear();
            for (const body of this.bodies) {
                if (body.fade) continue;
                this.littered.add(body.litter);
                oldest = Math.min(oldest, body.litter);
            }
            if (this.littered.size <= this.limit) return;
            this.purge(oldest);
        }
    }
    /**
     * Fade a throw out and then remove it. Its pieces keep their physics
     * meanwhile (a board still tumbling goes on tumbling, one on a moving
     * platform rides it), but can no longer break or go back to sleep: a
     * resting batch is shared with the boards that stay, and draws solid.
     */
    private purge(litter: number): void {
        const fade: BoardFade = { age: 0, boards: [], materials: new Map(), shadows: true };
        for (const board of this.bodies) {
            if (board.litter !== litter || board.fade) continue;
            // A resting board is drawn by its batch; fading needs meshes of its own back.
            const rested = board.rest;
            if (rested) this.wake(board);
            board.fade = fade;
            board.breakStyle = 'none';
            fade.boards.push(board);
            board.root.traverse(object => {
                const mesh = object as THREE.Mesh;
                if (!mesh.isMesh || !mesh.material) return;
                // The materials (and a deck's array of them) are borrowed from the rider's
                // live board and from every other discard: replace, never change in place.
                mesh.material = Array.isArray(mesh.material)
                    ? mesh.material.map(material => this.fadeMaterial(fade, material))
                    : this.fadeMaterial(fade, mesh.material);
                // (the batch it was resting in cast a shadow; the recovered meshes carry on doing so)
                if (rested) mesh.castShadow = mesh.receiveShadow = true;
            });
        }
        this.fades.add(fade);
        this.purged++;
    }
    private fadeMaterial(fade: BoardFade, source: THREE.Material): THREE.Material {
        let entry = fade.materials.get(source);
        if (!entry) {
            // Reuse the copy an earlier fade handed back. A see-through material is a shader
            // program of its own; kept, it compiles once for the level and not once a purge.
            const material = this.fadeCopies.get(source)?.pop() ?? source.clone();
            material.copy(source); // as the source looks now (a kept copy may be an old likeness)
            // A copy leaves the shader hooks behind, and the deck's artwork crop and wear live in them.
            material.onBeforeCompile = source.onBeforeCompile;
            material.customProgramCacheKey = source.customProgramCacheKey;
            material.transparent = true;
            material.needsUpdate = true;
            entry = { material, opacity: source.opacity };
            fade.materials.set(source, entry);
        }
        return entry.material;
    }
    private advanceFades(dt: number): void {
        for (const fade of this.fades) {
            fade.age += dt;
            const left = 1 - fade.age / PURGE_FADE_SECONDS;
            if (left > 0) {
                for (const entry of fade.materials.values()) entry.material.opacity = entry.opacity * left;
                // A shadow has no opacity to fade with; drop it at the halfway point rather than at the very end.
                if (left < .5 && fade.shadows) {
                    fade.shadows = false;
                    for (const board of fade.boards) board.root.traverse(object => { object.castShadow = false; });
                }
                continue;
            }
            for (const board of fade.boards) {
                if (!this.bodies.has(board)) continue; // lost to a pit or a spin meanwhile
                this.retire(board);
                // A rider still holding this board as their loose deck lets go of it on their next step.
                board.remaining = Math.min(board.remaining, 0);
            }
            this.endFade(fade);
        }
    }
    private endFade(fade: BoardFade): void {
        for (const [source, { material }] of fade.materials) {
            const spare = this.fadeCopies.get(source);
            if (spare) spare.push(material); else this.fadeCopies.set(source, [material]);
        }
        fade.materials.clear();
        fade.boards.length = 0;
        this.fades.delete(fade);
    }

    /** One gesture can break a whole board OR clear fragments, never both. */
    spinAttack(box: THREE.Box3, token: object): number {
        if (this.disposed) return 0;
        let hits = 0;
        const worldBounds = new THREE.Box3();
        for (const board of [...this.bodies]) {
            if (board.lastSpin === token) continue;
            // A sleeping batch is a child of its platform. Refresh the retained
            // hit-test pose too, including motion since the last debris tick.
            if (board.rest) this.carrySupport(board, 0);
            board.root.updateWorldMatrix(true, false);
            worldBounds.copy(board.bounds).applyMatrix4(board.root.matrixWorld);
            if (!box.intersectsBox(worldBounds)) continue;
            board.lastSpin = token;
            const position = worldBounds.getCenter(new THREE.Vector3());
            // (a board already fading out has nothing left to break: it just goes)
            if (board.broken || board.fade) {
                this.retire(board);
                this.poofed++;
                this.onSpinHit?.(position, true);
            } else {
                if (board.rest) this.wake(board);
                board.breakStyle = 'snap';
                this.breakBoard(board, 5);
                this.onSpinHit?.(position, false);
            }
            hits++;
        }
        return hits;
    }

    private removeSlots(board: DiscardedBoard): void {
        if (board.support) {
            const sleeping = this.sleepingSupports.get(board.support);
            sleeping?.boards.delete(board);
            if (sleeping?.boards.size === 0) this.sleepingSupports.delete(board.support);
        }
        const matrix = new THREE.Matrix4();
        for (const slot of board.slots) {
            const batch = slot.batch;
            const last = batch.slots.pop()!;
            batch.mesh.count--;
            if (last !== slot) {
                batch.mesh.getMatrixAt(last.index, matrix);
                batch.mesh.setMatrixAt(slot.index, matrix);
                last.index = slot.index;
                batch.slots[slot.index] = last;
            }
            batch.mesh.instanceMatrix.needsUpdate = true;
            if (batch.mesh.count === 0) {
                batch.mesh.removeFromParent();
                batch.mesh.dispose();
                this.batches.delete(batch.key);
            } else batch.mesh.computeBoundingSphere();
        }
        board.slots = [];
        this.settled--;
    }

    private wake(board: DiscardedBoard): void {
        // A disappearing/falling support can move after the last pile tick.
        // Recover the instance hierarchy at its latest rendered world pose.
        this.carrySupport(board, 0);
        this.root.add(board.root);
        board.root.updateWorldMatrix(true, false);
        const inverse = board.root.matrixWorld.clone().invert();
        const matrix = new THREE.Matrix4();
        // Recover only this board's small transform hierarchy from its batches.
        // Sleeping piles still retain no per-mesh scene graph or physics work.
        for (const slot of board.slots) {
            slot.batch.mesh.updateWorldMatrix(true, false);
            slot.batch.mesh.getMatrixAt(slot.index, matrix);
            matrix.premultiply(slot.batch.mesh.matrixWorld).premultiply(inverse);
            const mesh = new THREE.Mesh(slot.batch.mesh.geometry, slot.batch.mesh.material);
            mesh.name = slot.name;
            matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
            board.root.add(mesh);
        }
        this.removeSlots(board);
        board.rest = false;
        board.supported = false; board.quietTime = board.contactTime = 0; board.airTime = 1;
        board.external = false;
        board.remaining = 30;
        this.active.add(board);
    }

    private retire(board: DiscardedBoard): void {
        if (board.slots.length) this.removeSlots(board);
        this.leaveSupport(board);
        board.root.visible = false;
        board.velocity.set(0, 0, 0); board.angular.set(0, 0, 0);
        board.root.clear();
        board.root.removeFromParent();
        board.rest = true;
        this.active.delete(board);
        this.bodies.delete(board);
    }
    release(board: DiscardedBoard | null): void {
        if (board)
            board.external = false;
    }
    /** Continue released boards even if their original player dies or leaves P2. */
    update(dt: number, world: BoardDebrisWorld): void {
        // One transform/membership check per occupied surface, not per board.
        // Static piles retain zero raycasts or integration. Moving batches ride
        // the platform's own render interpolation without extra draw calls.
        for (const [mesh, sleeping] of this.sleepingSupports) {
            if (!this.supportAvailable(mesh, world)) {
                for (const board of [...sleeping.boards]) {
                    this.wake(board);
                    this.leaveSupport(board);
                }
            } else {
                const moved = !sleeping.matrix.equals(mesh.matrixWorld);
                if (moved || sleeping.moving) for (const board of sleeping.boards) this.carrySupport(board, dt);
                sleeping.matrix.copy(mesh.matrixWorld);
                sleeping.moving = moved;
            }
        }
        if (this.fades.size) this.advanceFades(dt);
        // A reusable snapshot keeps new fragments out of the current iteration.
        // Once asleep, a pile incurs no queries, integration or pose allocations.
        this.frameBodies.length = 0;
        for (const board of this.active) this.frameBodies.push(board);
        for (const board of this.frameBodies) {
            if (!board.stepped) this.step(board, dt, world);
            board.stepped = false;
        }
        this.frameBodies.length = this.frameRoots.length = 0;
        for (const board of this.active) this.frameRoots.push(board.root);
        this.interpolation.capture(this.frameRoots);
        for (const batch of this.dirtyBatches) if (batch.mesh.parent) batch.mesh.computeBoundingSphere();
        this.dirtyBatches.clear();
        this.soundCooldown = Math.max(0, this.soundCooldown - dt);
        this.epoch++;
    }
    step(board: DiscardedBoard, dt: number, world: BoardDebrisWorld): void {
        if (this.disposed || !board.root.visible) return;
        board.stepped = true;
        board.remaining -= dt;
        if (board.rest || dt <= 0) return;
        if (board.support && !this.supportAvailable(board.support, world)) this.leaveSupport(board);
        // Apply the full support transform once per caller step, before the
        // bounded physics substeps. This also handles orbiting/rotating decks.
        this.carrySupport(board, dt);
        // The game uses 60 Hz. Bound the same solver for larger caller steps,
        // rather than allowing a slow frame to tunnel through a thin platform.
        const steps = Math.min(8, Math.ceil(dt * 60));
        const h = Math.min(dt, 8 / 60) / steps;
        for (let i = 0; i < steps && !board.rest; i++) this.integrate(board, h, world);
    }

    private supportAvailable(mesh: THREE.Mesh, world: BoardDebrisWorld): boolean {
        const crumble = world.crumbles[mesh.userData.crumbleId];
        return world.groundMeshes.includes(mesh) && crumble?.state !== 'fall' && crumble?.state !== 'gone';
    }
    private carrySupport(board: DiscardedBoard, dt: number): void {
        const support = board.support;
        if (!support) return;
        if (board.supportMatrix.equals(support.matrixWorld)) {
            if (dt > 0) board.supportVelocity.set(0, 0, 0);
            return;
        }
        this.carryMatrix.copy(board.supportMatrix).invert().premultiply(support.matrixWorld);
        this.carryPoint.copy(board.center).multiply(board.root.scale).applyQuaternion(board.root.quaternion).add(board.root.position);
        if (dt > 0) board.supportVelocity.copy(this.carryPoint).applyMatrix4(this.carryMatrix).sub(this.carryPoint).multiplyScalar(1 / dt);
        board.root.position.applyMatrix4(this.carryMatrix);
        this.carryRotation.setFromRotationMatrix(this.matrix.extractRotation(this.carryMatrix));
        board.root.quaternion.premultiply(this.carryRotation).normalize();
        board.velocity.applyQuaternion(this.carryRotation);
        board.angular.applyQuaternion(this.carryRotation);
        board.supportMatrix.copy(support.matrixWorld);
        // The broadphase may have been prepared by another player's discard
        // before this board was transported into its new region.
        this.preparedEpoch = -1;
    }
    private leaveSupport(board: DiscardedBoard): void {
        board.velocity.add(board.supportVelocity);
        board.supportVelocity.set(0, 0, 0);
        board.support = null;
        board.supported = false;
    }

    private measureBody(board: DiscardedBoard): void {
        board.bounds.getCenter(board.center);
        board.bounds.getSize(board.halfSize).multiply(board.root.scale).multiplyScalar(.5);
        const h = board.halfSize;
        // Unit mass box inertia, measured once from the actual deck/pieces.
        board.inverseInertia.set(3 / Math.max(.002, h.y*h.y + h.z*h.z),
            3 / Math.max(.002, h.x*h.x + h.z*h.z), 3 / Math.max(.002, h.x*h.x + h.y*h.y));
    }
    private placeRoot(board: DiscardedBoard): void {
        this.point.copy(board.center).multiply(board.root.scale).applyQuaternion(board.root.quaternion);
        board.root.position.copy(this.center).sub(this.point);
    }
    private supportRadius(board: DiscardedBoard, normal: THREE.Vector3): number {
        this.inverseRotation.copy(board.root.quaternion).invert();
        this.extent.copy(normal).applyQuaternion(this.inverseRotation);
        const h = board.halfSize, e = this.extent;
        return Math.abs(e.x)*h.x + Math.abs(e.y)*h.y + Math.abs(e.z)*h.z;
    }
    private inverseInertia(board: DiscardedBoard, vector: THREE.Vector3): THREE.Vector3 {
        return vector.applyQuaternion(this.inverseRotation).multiply(board.inverseInertia).applyQuaternion(board.root.quaternion);
    }
    private contactLever(board: DiscardedBoard): void {
        const e = this.extent, h = board.halfSize;
        // A face contact uses its centre; an edge/corner uses its actual lever.
        // This avoids choosing a random corner on an already flat board.
        this.lever.set(Math.abs(e.x) < .025 ? 0 : -Math.sign(e.x)*h.x,
            Math.abs(e.y) < .025 ? 0 : -Math.sign(e.y)*h.y,
            Math.abs(e.z) < .025 ? 0 : -Math.sign(e.z)*h.z).applyQuaternion(board.root.quaternion);
    }
    private applyImpulse(board: DiscardedBoard, direction: THREE.Vector3, magnitude: number): void {
        this.impulse.copy(direction).multiplyScalar(magnitude);
        board.velocity.add(this.impulse);
        this.torque.crossVectors(this.lever, this.impulse);
        board.angular.add(this.inverseInertia(board, this.torque));
    }
    private effectiveMass(board: DiscardedBoard, direction: THREE.Vector3): number {
        this.torque.crossVectors(this.lever, direction);
        this.inverseInertia(board, this.torque).cross(this.lever);
        return 1 + Math.max(0, this.torque.dot(direction));
    }
    private impact(board: DiscardedBoard, speed: number, broken = false, floorY?: number): void {
        // Only energetic contact edges make sound. Static support and tiny
        // rebounds are silent; a pile of fragments cannot stack many voices.
        if (speed < 1.8 || board.impactCooldown > 0 || this.soundCooldown > 0) return;
        board.impactCooldown = .12;
        this.soundCooldown = .055;
        // Keep the deck's own hit. The rider can already be on another material.
        const contact = floorY !== undefined && this.floorMesh
            ? { mesh: this.floorMesh, x: this.center.x, y: floorY, z: this.center.z } : undefined;
        this.onImpact?.(broken, speed, contact);
    }
    private integrate(board: DiscardedBoard, dt: number, world: BoardDebrisWorld): void {
        const root = board.root, velocity = board.velocity, angular = board.angular;
        board.impactCooldown = Math.max(0, board.impactCooldown - dt);
        this.prepareSurfaces(world);
        this.previous.copy(board.center).multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
        this.center.copy(this.previous);
        if (this.wallCandidates.length) {
            this.previousExtent.set(this.supportRadius(board, this.axis.set(1, 0, 0)),
                this.supportRadius(board, UP), this.supportRadius(board, this.axis.set(0, 0, 1)));
        }
        velocity.y -= GRAVITY * dt;
        velocity.clampLength(0, TERMINAL_SPEED);
        this.center.addScaledVector(velocity, dt);
        // World angular velocity + quaternion integration, about the centre of
        // mass rather than the old wheel/root pivot and ordered Euler angles.
        angular.multiplyScalar(Math.exp(-.12 * dt));
        const spin = angular.length();
        if (spin > .0001) {
            this.axis.copy(angular).multiplyScalar(1 / spin);
            this.rotation.setFromAxisAngle(this.axis, spin * dt);
            root.quaternion.premultiply(this.rotation).normalize();
        }
        this.placeRoot(board);
        if (root.position.y < world.killY - 8 || board.remaining < -15) {
            this.retire(board); this.lost++; return;
        }
        if (world.worldSolids?.enabled) {
            // The floor ray owns support. Skip upward faces before their
            // triangle edges can masquerade as sideways hard contacts.
            const query = this.hardQuery;
            query.radius = board.halfSize.length();
            query.supportRadius = normal => this.supportRadius(board, normal);
            query.ignore = board.pinched ? surface => board.pinched!.has(surface) : undefined;
            let contact = false;
            for (let attempt = 0; attempt < 3; attempt++) {
                this.hardResolved.copy(this.center);
                contact = world.worldSolids.resolve(this.previous, this.hardResolved, query, this.hardContact);
                if (!contact) break;
                const wedge = this.pinchedBy(world.worldSolids, query);
                if (!wedge) break;
                // Never negotiate with that face again: resolve against the
                // rest of the world and let the deck lie where it will.
                (board.pinched ??= new Set()).add(wedge);
                query.ignore = surface => board.pinched!.has(surface);
            }
            if (contact) {
                this.center.copy(this.hardResolved);
                this.placeRoot(board);
                this.hardSurfaceVelocity.copy(this.hardContact.surfaceDelta).multiplyScalar(1 / Math.max(dt, 1e-6));
                this.hardSurfaceVelocity.sub(board.supportVelocity);
                velocity.sub(this.hardSurfaceVelocity);
                const inward = velocity.dot(this.hardContact.normal);
                if (inward < 0) velocity.addScaledVector(this.hardContact.normal, -inward * 1.35);
                velocity.add(this.hardSurfaceVelocity);
                angular.multiplyScalar(.72);
                this.impact(board, -inward, board.broken);
            }
        } else if (this.collideWalls(board)) return;
        const floor = this.findFloor(board, world);
        if (floor === null) {
            this.leaveSupport(board); board.quietTime = board.contactTime = 0;
            board.airTime += dt; return;
        }
        const radius = this.supportRadius(board, this.normal);
        const distance = (this.center.y - floor) * this.normal.y;
        if (distance > radius + CONTACT_SKIN + (board.supported ? .025 : 0)) {
            this.leaveSupport(board); board.quietTime = board.contactTime = 0;
            board.airTime += dt; return;
        }
        // Resolve along the real surface normal, including ramps. The ray's
        // plane is evaluated at the current XZ, so this is a signed distance.
        this.center.addScaledVector(this.normal, radius + CONTACT_SKIN - distance);
        this.contactLever(board);
        this.contactVelocity.crossVectors(angular, this.lever).add(velocity);
        const closing = Math.max(0, -this.contactVelocity.dot(this.normal));
        const landing = !board.supported && board.airTime >= .045;
        if (landing && closing > 3.5 && board.breakStyle !== 'none') {
            this.placeRoot(board); this.impact(board, closing, true, floor); this.breakBoard(board, closing); return;
        }
        if (landing) this.impact(board, closing, false, floor);
        board.contactTime += dt;
        this.up.copy(UP).applyQuaternion(root.quaternion);
        const alignment = Math.abs(this.up.dot(this.normal));
        board.supported ||= alignment > .95 && Math.abs(velocity.dot(this.normal)) < 1.5 && angular.lengthSq() < 9;
        if (!board.supported) {
            const restitution = landing && closing > 2 ? .38 : 0;
            const impulse = closing * (1 + restitution) / this.effectiveMass(board, this.normal);
            this.applyImpulse(board, this.normal, impulse);
            this.contactVelocity.crossVectors(angular, this.lever).add(velocity);
            this.direction.copy(this.contactVelocity).addScaledVector(this.normal, -this.contactVelocity.dot(this.normal));
            const slip = this.direction.length();
            if (slip > .001) {
                this.direction.multiplyScalar(1 / slip);
                const friction = Math.min(slip / this.effectiveMass(board, this.direction), impulse * .48);
                this.applyImpulse(board, this.direction, -friction);
            }
            angular.multiplyScalar(Math.exp(-3.5 * dt));
            angular.clampLength(0, 32);
            board.supported = velocity.dot(this.normal) < 1.25 &&
                (alignment > .86 && angular.lengthSq() < 25 || board.contactTime > .16);
        }
        board.airTime = 0;
        if (board.supported) this.slide(board, dt, radius);
        this.placeRoot(board);
        if (board.support !== this.floorMesh) {
            const supported = board.supported;
            this.leaveSupport(board);
            board.supported = supported;
            if (supported && this.floorMesh) {
                board.support = this.floorMesh;
                board.supportMatrix.copy(this.floorMesh.matrixWorld);
            }
        } else if (!board.supported) this.leaveSupport(board);
        if (board.quietTime >= .2) {
            velocity.set(0, 0, 0); angular.set(0, 0, 0);
            // (a board fading out stays awake to the end: see `purge`)
            if (!board.fade) { board.rest = true; this.sleep(board); }
        }
    }

    /**
     * PINCHED: a deck that no longer fits where it is — two metres of board
     * turning across a side-scrolling corridor one metre wide — is met at
     * fraction zero by each face in turn, so the resolver can only hand back
     * the place it started from. Left alone that repeats every step for good:
     * the deck hangs in the air while gravity piles onto a velocity that never
     * moves it (and shivers a few millimetres from face to face meanwhile).
     * The sign is a resolved position that is STILL inside a solid facing the
     * other way; that solid is the one to stop arguing with. A corner, or a
     * wall the deck merely slides along, resolves clear and is not a pinch.
     */
    private pinchedBy(solids: WorldSolids, query: SolidQuery): SolidSurface | null {
        if (this.hardContact.fraction > 1e-6) return null; // it was not touching when the step began
        if (!solids.cast(this.hardResolved, this.hardResolved, query, this.pinchContact, false)) return null;
        return this.pinchContact.depth > .002 && this.pinchContact.normal.dot(this.hardContact.normal) < -.5
            ? this.pinchContact.surface : null;
    }

    private slide(board: DiscardedBoard, dt: number, previousRadius: number): void {
        const q = board.root.quaternion, v = board.velocity, n = this.normal;
        // Keep a brief rocking settle. Alignment never snaps, and the actual
        // oriented bounds keep either the wheels or upside-down deck grounded.
        this.up.copy(UP).applyQuaternion(q);
        const facingUp = this.up.dot(n) >= 0;
        this.axis.copy(n).multiplyScalar(facingUp ? 1 : -1);
        this.rotation.setFromUnitVectors(this.up, this.axis).multiply(q);
        q.slerp(this.rotation, 1 - Math.exp(-14 * dt));
        const yaw = board.angular.dot(n);
        board.angular.copy(n).multiplyScalar(yaw * Math.exp(-6 * dt));
        v.addScaledVector(n, -v.dot(n));
        this.forward.set(0, 0, 1).applyQuaternion(q);
        this.forward.addScaledVector(n, -this.forward.dot(n)).normalize();
        this.sideways.crossVectors(n, this.forward).normalize();
        const along = v.dot(this.forward), across = v.dot(this.sideways);
        const rolling = facingUp && !board.broken && this.up.dot(n) > .92;
        // Coulomb friction reaches an exact stop, unlike exponential drag's
        // endless tail. Wheels coast along the deck but resist sideways skid.
        v.copy(this.forward).multiplyScalar(brake(along, (rolling ? 1.8 + Math.abs(along) * .04 : 9) * dt));
        v.addScaledVector(this.sideways, brake(across, (rolling ? 11 : 9) * dt));
        const radius = this.supportRadius(board, n);
        // Rotation changed the support distance; preserve this same plane.
        this.center.addScaledVector(n, radius - previousRadius);
        this.up.copy(UP).applyQuaternion(q);
        if (v.lengthSq() < .012 && board.angular.lengthSq() < .035 && Math.abs(this.up.dot(n)) > .999)
            board.quietTime += dt;
        else board.quietTime = 0;
    }
    private findFloor(board: DiscardedBoard, world: BoardDebrisWorld): number | null {
        this.floorMesh = null;
        this.point.copy(this.center);
        // Do not see through ceilings. A floor must be below the previous
        // centre of mass, not anywhere in a 2.5 m column above the board.
        this.point.y = Math.max(this.previous.y, this.center.y) + .05;
        const radius = board.halfSize.length();
        this.ray.set(this.point, DOWN);
        this.ray.far = Math.max(0, this.point.y - this.center.y) + radius + .1;
        this.hits.length = 0;
        this.prepareSurfaces(world);
        for (const cached of this.candidates) {
            const mesh = cached.mesh;
            const crumble = world.crumbles[mesh.userData.crumbleId];
            if (crumble && (crumble.state === 'fall' || crumble.state === 'gone')) continue;
            const b = cached.bounds, p = this.point;
            if (p.x < b.min.x || p.x > b.max.x || p.z < b.min.z || p.z > b.max.z || p.y < b.min.y || p.y - this.ray.far > b.max.y) continue;
            this.ray.intersectObject(mesh, false, this.hits);
        }
        this.hits.sort((a, b) => a.distance - b.distance);
        let floor: number | null = null;
        for (const hit of this.hits) {
            this.normal.copy(hit.face?.normal ?? UP).applyNormalMatrix(this.normalMatrix.getNormalMatrix(hit.object.matrixWorld));
            // A halfpipe's ribbon is double-sided with no promised winding (its
            // rider is carried by the analytic curve, never by this mesh), so
            // the face normal may point into the wall. The riding side always
            // faces up: without this a deck dropped in a pipe fell straight
            // through the transition.
            if (hit.object.userData.halfpipe && this.normal.y < 0) this.normal.negate();
            if (this.normal.y < .15) continue;
            // Also reject the back/underside of double-sided ramp meshes.
            if (this.direction.copy(this.previous).sub(hit.point).dot(this.normal) < -.06) continue;
            floor = hit.point.y;
            this.floorMesh = hit.object as THREE.Mesh;
            break;
        }
        // Some authored barriers have a solid box without a ground-ray mesh.
        // Their tops must also catch boards, while overhead boxes stay ignored.
        for (const wall of this.wallCandidates) {
            const p = this.point, top = wall.max.y;
            if (p.x < wall.min.x || p.x > wall.max.x || p.z < wall.min.z || p.z > wall.max.z ||
                top > Math.min(p.y, this.previous.y + .05) || top < p.y - this.ray.far || floor !== null && top <= floor) continue;
            floor = top; this.floorMesh = null; this.normal.copy(UP);
        }
        return floor;
    }
    private prepareSurfaces(world: BoardDebrisWorld): void {
        if (this.preparedEpoch === this.epoch) return;
        this.preparedEpoch = this.epoch;
        this.region.makeEmpty(); this.candidates.length = this.wallCandidates.length = 0;
        for (const body of this.active) {
            const p = body.root.position;
            const margin = body.halfSize.length()*2 + body.velocity.length() * (8 / 60) + .5;
            this.region.min.x = Math.min(this.region.min.x, p.x - margin);
            this.region.max.x = Math.max(this.region.max.x, p.x + margin);
            this.region.min.z = Math.min(this.region.min.z, p.z - margin);
            this.region.max.z = Math.max(this.region.max.z, p.z + margin);
        }
        // One bounds pass per pile step, shared by all boards and fragments.
        // Moving matrices refresh here; no per-board whole-level raycasts.
        for (const mesh of world.groundMeshes) {
            let cached = this.surfaceBounds.get(mesh);
            if (!cached) {
                cached = { mesh, geometry: mesh.geometry, matrix: new THREE.Matrix4(), bounds: new THREE.Box3(), epoch: -1 };
                this.surfaceBounds.set(mesh, cached);
            }
            if (cached.epoch !== this.epoch) {
                if (cached.bounds.isEmpty() || cached.geometry !== mesh.geometry || !cached.matrix.equals(mesh.matrixWorld)) {
                    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
                    cached.bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
                    cached.matrix.copy(mesh.matrixWorld); cached.geometry = mesh.geometry;
                }
                cached.epoch = this.epoch;
            }
            const b = cached.bounds, r = this.region;
            if (b.max.x >= r.min.x && b.min.x <= r.max.x && b.max.z >= r.min.z && b.min.z <= r.max.z)
                this.candidates.push(cached);
        }
        if (world.walls) for (const wall of world.walls) {
            const r = this.region;
            if (wall.max.x >= r.min.x && wall.min.x <= r.max.x && wall.max.z >= r.min.z && wall.min.z <= r.max.z)
                this.wallCandidates.push(wall);
        }
    }
    private collideWalls(board: DiscardedBoard): boolean {
        if (!this.wallCandidates.length) return false;
        // Swept slab entry against existing solid barriers, with the oriented
        // board footprint. Only side entries count; a supported top is ground.
        const rx = this.supportRadius(board, this.axis.set(1, 0, 0));
        const ry = this.supportRadius(board, UP);
        const rz = this.supportRadius(board, this.axis.set(0, 0, 1));
        const dx = this.center.x - this.previous.x, dz = this.center.z - this.previous.z;
        let fraction = 2, nx = 0, nz = 0, plane = 0;
        for (const wall of this.wallCandidates) {
            for (let axis = 0; axis < 2; axis++) {
                const from = axis === 0 ? this.previous.x : this.previous.z;
                const to = axis === 0 ? this.center.x : this.center.z;
                const extent = axis === 0 ? rx : rz;
                const previousExtent = axis === 0 ? this.previousExtent.x : this.previousExtent.z;
                const low = axis === 0 ? wall.min.x : wall.min.z;
                const high = axis === 0 ? wall.max.x : wall.max.z;
                const sign = from < low ? -1 : from > high ? 1 : 0;
                if (!sign) continue;
                const boundary = sign < 0 ? low : high;
                const before = (from - boundary)*sign - previousExtent;
                const after = (to - boundary)*sign - extent;
                // Include swept rotation: an expanding nose can hit the wall
                // before the centre crosses the old expanded slab boundary.
                if (after > CONTACT_SKIN || before <= after) continue;
                const t = Math.max(0, before / (before - after));
                if (t > 1 || t >= fraction) continue;
                const cross = axis === 0 ? this.previous.z + dz*t : this.previous.x + dx*t;
                const crossExtent = axis === 0 ? rz : rx;
                if (cross < (axis === 0 ? wall.min.z : wall.min.x) - crossExtent ||
                    cross > (axis === 0 ? wall.max.z : wall.max.x) + crossExtent) continue;
                const y = this.previous.y + (this.center.y - this.previous.y)*t;
                if (y - ry >= wall.max.y - .025 || y + ry <= wall.min.y) continue;
                fraction = t; nx = axis === 0 ? sign : 0; nz = axis === 1 ? sign : 0; plane = boundary;
            }
        }
        if (fraction > 1) return false;
        this.normal.set(nx, 0, nz);
        this.center.lerpVectors(this.previous, this.center, fraction);
        if (nx) this.center.x = plane + nx*(rx + CONTACT_SKIN);
        else this.center.z = plane + nz*(rz + CONTACT_SKIN);
        const speed = Math.max(0, -board.velocity.dot(this.normal));
        board.velocity.addScaledVector(this.normal, speed * 1.4).multiplyScalar(.88);
        board.angular.multiplyScalar(.8); board.supported = false; board.contactTime = 0;
        this.placeRoot(board);
        if (speed > 3.5 && board.breakStyle !== 'none') {
            this.impact(board, speed, true); this.breakBoard(board, speed); return true;
        }
        this.impact(board, speed);
        return false;
    }
    private breakBoard(board: DiscardedBoard, impact: number): void {
        this.leaveSupport(board);
        const style = board.breakStyle;
        board.breakStyle = 'none';
        board.broken = true;
        const halves = this.fractures.split(board.root);
        if (style === 'snap') {
            this.snapped++;
            for (let i = 0; i < 2; i++) {
                const half = halves[i];
                half.position.copy(board.root.position);
                half.quaternion.copy(board.root.quaternion);
                half.scale.copy(board.root.scale);
                const kick = new THREE.Vector3((this.roll() - 0.5) * 1.4, 0, i === 0 ? 1.4 : -1.4).applyQuaternion(board.root.quaternion);
                half.position.addScaledVector(kick, 0.045);
                this.root.add(half);
                const piece = this.addBody(half, false, 'none', board.litter, true, board.lastSpin);
                piece.velocity.copy(board.velocity).multiplyScalar(0.45).add(kick);
                piece.velocity.y = Math.min(4, 1.5 + impact * 0.16);
                piece.angular.set((i === 0 ? 1 : -1) * 7, 3 + this.roll() * 4, (this.roll() - 0.5) * 8);
            }
            this.retire(board);
        }
        else {
            this.folded++;
            const oldRadius = this.supportRadius(board, this.normal);
            const pivot = Number(board.root.userData.gripTop ?? 0.2);
            board.root.clear();
            for (let i = 0; i < 2; i++) {
                const hinge = new THREE.Group();
                hinge.position.y = pivot;
                hinge.rotation.x = (i === 0 ? -1 : 1) * 0.95;
                halves[i].position.y = -pivot;
                hinge.add(halves[i]);
                board.root.add(hinge);
            }
            board.root.name = 'taco-board';
            board.bounds = this.localBounds(board.root);
            this.measureBody(board);
            // Folding turns the flat deck into a tall V-shape and shifts its
            // centre of mass: keep the folded hull on the outward side of the
            // impact normal so an inverted fold never pokes through a thin wall.
            const newRadius = this.supportRadius(board, this.normal);
            if (newRadius > oldRadius) this.center.addScaledVector(this.normal, newRadius - oldRadius);
            this.placeRoot(board);
            board.supported = false; board.contactTime = 0; board.airTime = 1;
            board.velocity.multiplyScalar(0.4);
            const intoSurface = board.velocity.dot(this.normal);
            if (intoSurface < 0) board.velocity.addScaledVector(this.normal, -intoSurface);
            board.velocity.addScaledVector(this.normal, Math.min(2.5, 0.8 + impact * 0.10));
            board.velocity.y = Math.max(board.velocity.y, Math.min(3, 1 + impact * 0.12));
            board.angular.multiplyScalar(0.4);
        }
    }
    private localBounds(root: THREE.Group): THREE.Box3 {
        root.updateWorldMatrix(true, true);
        const inverse = root.matrixWorld.clone().invert(), matrix = new THREE.Matrix4();
        const bounds = new THREE.Box3();
        root.traverseVisible(object => {
            const mesh = object as THREE.Mesh;
            if (!mesh.isMesh || !mesh.geometry)
                return;
            if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
            // (an instanced mesh is as big as its instances, not as its one shape at its own origin)
            eachPiece(mesh, world => { matrix.multiplyMatrices(inverse, world); bounds.union(mesh.geometry.boundingBox!.clone().applyMatrix4(matrix)); });
        });
        return bounds;
    }
    private sleep(board: DiscardedBoard): void {
        board.root.updateWorldMatrix(true, true);
        const parent = board.support ?? this.root;
        parent.updateWorldMatrix(true, false);
        const inverse = parent.matrixWorld.clone().invert();
        if (board.support) {
            let sleeping = this.sleepingSupports.get(board.support);
            if (!sleeping) {
                sleeping = { matrix: board.support.matrixWorld.clone(), boards: new Set(), moving: false };
                this.sleepingSupports.set(board.support, sleeping);
            }
            sleeping.boards.add(board);
        }
        const cell = `${Math.floor(board.root.position.x / 32)},${Math.floor(board.root.position.z / 32)}`;
        board.root.traverseVisible(object => {
            const source = object as THREE.Mesh;
            if (!source.isMesh || !source.geometry)
                return;
            const materials = Array.isArray(source.material) ? source.material : [source.material];
            const key = `${parent.id}:${cell}:${source.geometry.id}:${materials.map(m => m.id).join(',')}`;
            // (an instanced part is batched one instance at a time: drawn as its own shape at its own origin it
            // would be its bare unit geometry, a ball as big as the board)
            eachPiece(source, world => {
            let batch = this.batches.get(key);
            if (!batch || batch.mesh.count >= batch.capacity) {
                const capacity = batch ? batch.capacity * 2 : 16;
                const mesh = new THREE.InstancedMesh(source.geometry, source.material, capacity);
                mesh.name = 'resting-board-pieces';
                // Batches may now live under a physical platform component;
                // they must not inherit its scenery-collider classification.
                mesh.userData.editorGhost = true;
                mesh.userData.solidSurface = 'none';
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                mesh.raycast = () => { };
                mesh.count = batch?.mesh.count ?? 0;
                if (batch) {
                    mesh.instanceMatrix.array.set(batch.mesh.instanceMatrix.array);
                    batch.mesh.removeFromParent();
                    batch.mesh.dispose();
                }
                if (batch) { batch.mesh = mesh; batch.capacity = capacity; }
                else batch = { mesh, capacity, key, slots: [] };
                this.batches.set(key, batch);
                parent.add(mesh);
            }
            const slot: BatchSlot = { batch, index: batch.mesh.count, name: source.name };
            batch.slots.push(slot);
            board.slots.push(slot);
            batch.mesh.setMatrixAt(batch.mesh.count++, this.matrix.multiplyMatrices(inverse, world));
            batch.mesh.instanceMatrix.needsUpdate = true;
            this.dirtyBatches.add(batch);
            });
        });
        // All GPU geometry/materials are borrowed by the batches; the transform
        // hierarchy can now go away. Never dispose a live skateboard's resources.
        board.root.clear();
        board.root.removeFromParent();
        this.active.delete(board);
        this.settled++;
    }
    applyRenderInterpolation(alpha: number): void { this.interpolation.apply(alpha); }
    restoreRenderPose(): void { this.interpolation.restore(); }
    get diagnostics(): {
        thrown: number;
        snapped: number;
        folded: number;
        active: number;
        settledPieces: number;
        batches: number;
        lost: number;
        poofed: number;
        /** Boards the litter limit has sent away, and how many are fading out right now. */
        purged: number;
        fading: number;
    } {
        return { thrown: this.thrown, snapped: this.snapped, folded: this.folded, active: this.active.size, settledPieces: this.settled, batches: this.batches.size, lost: this.lost, poofed: this.poofed,
            purged: this.purged, fading: this.fades.size };
    }
    /** Clear the current life without retiring the Level's reusable owner. */
    clear(): void {
        if (this.disposed)
            return;
        this.interpolation.snap();
        for (const body of this.bodies) {
            body.root.visible = false;
            body.root.clear();
            body.slots = [];
            body.rest = true;
            body.external = false;
            body.support = null;
            body.supportVelocity.set(0, 0, 0);
            body.fade = null;
        }
        for (const fade of [...this.fades]) this.endFade(fade);
        this.active.clear();
        this.bodies.clear();
        this.sleepingSupports.clear();
        this.frameBodies.length = this.frameRoots.length = this.hits.length = 0;
        this.dirtyBatches.clear(); this.soundCooldown = 0;
        this.surfaceBounds = new WeakMap(); this.candidates.length = this.wallCandidates.length = 0; this.preparedEpoch = -1;
        this.settled = 0;
        for (const { mesh } of this.batches.values()) {
            mesh.removeFromParent();
            mesh.dispose();
        }
        this.batches.clear();
        this.root.clear();
        this.thrown = this.snapped = this.folded = this.poofed = this.lost = this.purged = 0;
    }
    dispose(): void {
        if (this.disposed)
            return;
        this.clear();
        this.disposed = true;
        this.root.removeFromParent();
        this.fractures.dispose();
        // Copies of our own making: their textures stay with the boards they were borrowed from.
        for (const copies of this.fadeCopies.values()) for (const material of copies) material.dispose();
        this.fadeCopies.clear();
    }
}
