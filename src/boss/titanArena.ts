import * as THREE from 'three';
import { LukeStage } from './lukeStage';
import { LukeIsland } from './lukeIsland';
import type { TitanRig } from './titanRig';
import { TITAN_END_X, TITAN_DECK_Y, TITAN_STAGE } from '../levels/caldera-vert';

// The pillar, landing and island live in the world frame. The stone halfpipe rides with
// the stage, along with the original front-facing marks. Only the level data and the
// encounter's solids provide actual support.
/** The shelf of rock under the stage that the beaten titan drops it onto (world): its flat top, and how far its top
 * runs either side of the middle. Deep enough to be out of a landscape shot until the stage falls to it, but a tall
 * (portrait) frame sees that far down, so it is shown only from his defeat on, in the flash of the rock that ends
 * him (showShelf). It is never shown with the first round's pillar, which stands and falls where it lies. */
export const TITAN_SHELF = { top: -24, half: 22 } as const;
const BAND_STEPS = 64;
// Measure along the coping, so a warning crossing a lip doesn't make a
// chord through the pipe or extend past the end of the stone.
const FLAT = TITAN_STAGE.flatHalf, WALL = TITAN_STAGE.wall;
const QUARTER = Math.PI/2;
function along(x: number): number {
  const d = Math.abs(x) - FLAT;
  if (d <= 0) return x;
  const arc = d < WALL ? WALL*Math.asin(d/WALL) : WALL*QUARTER+d-WALL;
  return Math.sign(x)*(FLAT+arc);
}

const FRONT_Z = 3.04; // the stage's front face (the pipe and its slab are 6 m deep)
const TARGET_Z = -1.42; // keep airborne warnings behind the rider and the board
// The four corners close as he commits to one spot. Keep the middle
// empty, especially when Bone Man and the pipe are visible through it.
function warningRing() {
  return new THREE.Mesh(new THREE.PlaneGeometry(3.24,3.24),new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { pulse: { value: 0 }, heat: { value: 0 }, lock: { value: -1 } },
    vertexShader: `
      varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform float pulse, heat, lock;
      varying vec2 p;
      void main() {
        float seat = smoothstep(-.037,.084,lock);
        float ping = seat*(1.-smoothstep(.087,.216,lock));
        float d = length(p);
        float edge = abs(d-.912)-.058;
        // Cut the corner teeth on the diagonal, keeping the one below
        // the mark off the coping even on the shallow side of the bowl.
        vec2 q = abs(p);
        q = .707107*vec2(q.x+q.y,abs(q.x-q.y));
        float along = q.x - (1.213-.338*seat-.067*ping+.036*pulse);
        float tooth = max((q.y-.775*along)*.791,along-.289+.38*q.y);
        float shape = min(edge,tooth);
        float aa = max(.003,.58*fwidth(shape));
        float opacity = 1.-smoothstep(.041-aa,.041+aa,shape);
        float face = 1.-smoothstep(-aa,aa,shape);
        float glint = 1.-smoothstep(-.044-aa,-.044+aa,shape);
        vec3 red = vec3(.87+.13*heat,.002+.009*heat,.012+.019*heat);
        vec3 color = mix(vec3(.151,.001,.011),red,face);
        float key = .19+.55*ping+.21*heat+.074*pulse+.11*p.y;
        color = mix(color,vec3(1.,.37,.164),key*glint);
        gl_FragColor = vec4(color,opacity*(.861+.139*heat));
        #include <colorspace_fragment>
      }
    `,
  }));
}

export type MarkKind = 'strike' | 'beam' | 'sweep' | 'ring';

/** One telegraph: a glowing band on the stage's front face and a beam (or a ring) facing the lens. */
export class TitanMark {
  readonly group = new THREE.Group();
  private readonly band: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly beam: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly ring = warningRing();
  private lock = -1;
  private priorLock = -1;
  /** 0 hidden .. 1 about to land. */
  heat = 0;
  /** Drawn by a move this step (a mark no move draws goes out). */
  touched = false;
  private pulse = 0;
  private previousPulse = 0;
  private left = NaN;
  private right = NaN;

  constructor(gradient: THREE.Texture, warning: THREE.Texture) {
    const material = (color: number, map: THREE.Texture | null): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({
      color, map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    });
    this.band = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, BAND_STEPS), material(0xffffff,warning));
    this.band.material.forceSinglePass = true;
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), material(0xff001c, gradient));
    for (const mesh of [this.band, this.beam, this.ring]) { mesh.renderOrder = 6; mesh.frustumCulled = false; this.group.add(mesh); }
    this.group.visible = false;
  }

  /** A mark over level x from x0 to x1, on a surface at `floor`, its beam `height` tall. */
  strike(x0: number, x1: number, floor: number, height: number, closing = 0): void {
    x0 = THREE.MathUtils.clamp(x0, -TITAN_END_X, TITAN_END_X);
    x1 = THREE.MathUtils.clamp(x1, -TITAN_END_X, TITAN_END_X);
    const w = Math.max(.4, x1 - x0), cx = (x0 + x1) / 2;
    // Keep a crisp footprint on the front coping, including the curved
    // section where most of the airborne light is behind the bottom slab.
    this.band.visible = true;
    this.band.position.set(0, 0, FRONT_Z);
    this.band.scale.set(1, 1, 1);
    if (this.left !== x0 || this.right !== x1) {
      this.left = x0; this.right = x1;
      const p = this.band.geometry.attributes.position;
      const uv = this.band.geometry.attributes.uv;
      const start = along(x0), span = along(x1) - start;
      for (let i=0; i<=BAND_STEPS; ++i) {
        const s = start + span*i/BAND_STEPS, d = Math.abs(s)-FLAT;
        const angle = THREE.MathUtils.clamp(d/WALL,0,QUARTER);
        const deck = Math.max(0,d-WALL*QUARTER);
        const nx = Math.sign(s)*Math.sin(angle), ny = Math.cos(angle);
        const x = d < 0 ? s : Math.sign(s)*(FLAT+deck)+WALL*nx;
        const y = WALL*(1-ny);
        // Cut the outside edge short as it meets the flat deck.
        const dx = nx*Math.max(0,.43-deck);
        const dy = Math.max(ny*.43,THREE.MathUtils.smoothstep(d-WALL*QUARTER,-.68,0)*.55);
        p.setXYZ(i,x,y,0);
        p.setXYZ(i+BAND_STEPS+1,x+dx,y-dy,0);
        const u = span*i/(BAND_STEPS*.974);
        uv.setXY(i,u,1); uv.setXY(i+BAND_STEPS+1,u,0);
      }
      uv.needsUpdate = p.needsUpdate = true;
    }
    this.beam.visible = true; this.ring.visible = false;
    // Collapse the light ahead of a descending hand. Keep the red edge
    // and its reflection live until contact without slicing through the pads.
    const clear = 1 - THREE.MathUtils.smoothstep(closing, 0, .88);
    this.beam.position.set(cx, floor, TARGET_Z); this.beam.scale.set(w, Math.max(.001, height * clear), 1);
    this.group.visible = true; this.touched = true;
  }

  /** A streak along the stage from x0 to x1, between heights y0 and y1 (a sweep's path). */
  sweep(x0: number, x1: number, y0: number, y1: number): void {
    const w = Math.abs(x1 - x0), cx = (x0 + x1) / 2;
    this.band.visible = true; this.beam.visible = false; this.ring.visible = false;
    if (Number.isFinite(this.left)) {
      this.left = this.right = NaN;
      const {position:p, uv} = this.band.geometry.attributes;
      for (let i=0; i<=BAND_STEPS; ++i) {
        const x = i/BAND_STEPS-.5;
        p.setXYZ(i,x,.5,0); p.setXYZ(i+BAND_STEPS+1,x,-.5,0);
        uv.setXY(i,.07,.56); uv.setXY(i+BAND_STEPS+1,.07,.56);
      }
      uv.needsUpdate = p.needsUpdate = true;
    }
    this.band.position.set(cx, (y0 + y1) / 2, TARGET_Z); this.band.scale.set(w, Math.max(.1, y1 - y0), 1);
    this.group.visible = true; this.touched = true;
  }

  /** A ring facing the lens round level (x, y). */
  circle(x: number, y: number, radius: number, lockedFor: number): void {
    this.priorLock = this.group.visible && this.ring.visible ? this.lock : lockedFor;
    this.lock = lockedFor;
    this.band.visible = false; this.beam.visible = false; this.ring.visible = true;
    this.ring.position.set(x, y, TARGET_Z + .02); this.ring.scale.setScalar(radius);
    this.group.visible = true; this.touched = true;
  }

  hide(): void { this.previousPulse = this.pulse = this.heat = 0; this.group.visible = false; }

  reflect(zone: THREE.Vector3): boolean {
    if (!this.group.visible || !this.beam.visible) return false;
    zone.set(this.left, this.right, this.beam.material.opacity);
    return true;
  }

  advance(dt: number): void {
    this.previousPulse = this.pulse;
    if (this.group.visible) this.pulse += dt*(6+14*this.heat);
  }

  present(alpha: number): void {
    if (!this.group.visible) return;
    const phase = THREE.MathUtils.lerp(this.previousPulse,this.pulse,alpha);
    const flicker = .856+.144*Math.sin(phase);
    const k = THREE.MathUtils.clamp(this.heat, 0, 1);
    this.band.material.opacity = (.78+.22*k)*(.41+.59*flicker);
    this.beam.material.opacity = (.27 + .342 * k) * flicker;
    const u = this.ring.material.uniforms;
    u.heat.value = k;
    u.pulse.value = Math.sin(phase);
    u.lock.value = THREE.MathUtils.lerp(this.priorLock,this.lock,alpha);
    this.band.material.color.setScalar(.844+.383*k*k);
  }

  dispose(): void {
    for (const mesh of [this.band, this.beam, this.ring]) { mesh.geometry.dispose(); mesh.material.dispose(); }
  }
}

export class TitanArena {
  readonly ready: Promise<void>;
  private readonly stone: LukeStage;
  private readonly island: LukeIsland;
  private clock = 0;
  private step = 0;
  readonly world = new THREE.Group();
  readonly stage = new THREE.Group();
  /** The first round's pillar and the fulcrum it rocks the stage on (world). */
  readonly pillar = new THREE.Group();
  readonly marks: TitanMark[] = [];
  private readonly flingBands: THREE.Mesh[] = [];
  private slick = false;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private pillarStart = -1;
  private readonly pillarHome = new THREE.Vector3();
  /** The rock shelf the stage is dropped onto at the end (world). */
  private readonly shelf = new THREE.Group();

  constructor(root: THREE.Object3D, rig: TitanRig) {
    this.world.name = 'Titan arena (world)';
    this.stage.name = 'Titan arena (stage marks)';
    this.shelf.visible = false;
    this.world.add(this.pillar, this.shelf);
    this.stone = new LukeStage(this.stage, this.pillar, this.shelf, TITAN_SHELF, rig.palmShadows);
    this.island = new LukeIsland(this.world, this.stage, {
      root, rig, pillar: this.pillar, shelf: this.shelf, shelfHalf: TITAN_SHELF.half,
    });
    this.ready = Promise.all([this.stone.ready,this.island.ready]).then(() => undefined);
    // Telegraph marks, pooled.
    const beam = verticalFade(), warning = warningTexture();
    this.textures.push(beam,warning);
    for (let i = 0; i < 6; i++) {
      const mark = new TitanMark(beam,warning);
      this.marks.push(mark);
      this.stage.add(mark.group);
    }
    // The first round's fling zones: hazard stripes on the front face of each deck's outer end.
    const stripes = stripeTexture();
    this.textures.push(stripes);
    const flingMaterial = new THREE.MeshBasicMaterial({ map: stripes, transparent: true, opacity: .92, depthWrite: false });
    this.materials.push(flingMaterial);
    const flingGeometry = new THREE.PlaneGeometry(4, .55);
    this.geometries.push(flingGeometry);
    for (const side of [-1, 1]) {
      const band = new THREE.Mesh(flingGeometry, flingMaterial);
      band.scale.x = side;
      band.position.set(side * (TITAN_END_X - 2), TITAN_DECK_Y - .3, FRONT_Z - .01);
      band.renderOrder = 5;
      this.stage.add(band);
      this.flingBands.push(band);
    }
    this.pillarHome.copy(this.pillar.position);
  }

  /** The opening has launch stripes. The later rounds have a slick moss runway. */
  setRound(round: number): void {
    for (const band of this.flingBands) band.visible = round === 1;
    this.slick = round > 1;
    this.island.leaves?.clear();
    this.pillarStart = -1;
    this.pillar.visible = round === 1;
    this.shelf.visible = false;
    this.pillar.position.copy(this.pillarHome);
    this.pillar.rotation.set(0, 0, 0);
  }

  /** The shelf below, for the stage he drops onto it. */
  showShelf(): void { this.shelf.visible = true; }

  /** The pillar breaks under the stage as he tears it away, and drops into the abyss. */
  dropPillar(): void { if (this.pillar.visible && this.pillarStart < 0) this.pillarStart = this.clock; }

  scatterLeaves(height: number, speed: number, gravity: number): void {
    this.island.leaves?.release(this.clock,height,speed,gravity);
  }

  update(dt: number): void {
    this.clock += dt;
    this.step = dt;
    for (const mark of this.marks) mark.advance(dt);
  }

  lightRider(head: THREE.Vector3, small: number): void {
    this.stone.lightRider(head,small);
  }

  /** Sample the same instant as the stage and the rider. Multiple draws
   * at one time (including pause and hit-stop) must not advance a pulse,
   * a sheet of spray, or a leaf falling past the lip. */
  present(alpha: number, defeat: number, rider?: THREE.Vector3, head?: THREE.Vector3, feet?: readonly THREE.Vector3[], closeUp = 0): void {
    const time = this.clock-(1-alpha)*this.step;
    if (this.pillarStart >= 0) {
      const t = Math.max(0,time-this.pillarStart);
      this.pillar.position.set(this.pillarHome.x+1.6*t,this.pillarHome.y-9*t*t,this.pillarHome.z-2*t);
      this.pillar.rotation.z = -.18*t*t;
      this.pillar.visible = t <= 4;
    }
    this.island.update(time,defeat);
    this.stone.wet(this.slick,time);
    this.stone.contact(rider, head, feet, closeUp);
    let i = 0;
    const zones = this.stone.warnings;
    for (const mark of this.marks) {
      mark.present(alpha);
      if (i < zones.length && mark.reflect(zones[i])) ++i;
    }
    while (i < zones.length) zones[i++].z = 0;
  }

  dispose(): void {
    this.world.removeFromParent(); this.stage.removeFromParent();
    this.island.dispose();
    this.stone.dispose();
    for (const mark of this.marks) mark.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}

/** Warning light just above a threatened deck. */
function verticalFade(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  if (c) {
    const g = c.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, '#fff');
    g.addColorStop(.31, 'rgba(255,255,255,.67)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0,0,128,128);
    const sides = c.createLinearGradient(0,0,128,0);
    sides.addColorStop(0,'rgba(255,255,255,0)'); sides.addColorStop(.085,'#fff');
    sides.addColorStop(.915,'#fff'); sides.addColorStop(1,'rgba(255,255,255,0)');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = sides; c.fillRect(0,0,128,128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A bevel and broad slashes distinguish a danger strip from the golden
// launch arrows even when the reds and greens are hard to tell apart.
function warningTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 64;
  const c = canvas.getContext('2d');
  if (c) {
    const g = c.createLinearGradient(0,0,0,64);
    g.addColorStop(0,'#760620'); g.addColorStop(.11,'#ff8374');
    g.addColorStop(.22,'#ff2934'); g.addColorStop(.76,'#f60021');
    g.addColorStop(.89,'#bd0013'); g.addColorStop(1,'#54051b');
    c.fillStyle = g; c.fillRect(0,0,128,64);
    c.fillStyle = '#900320';
    c.beginPath(); c.moveTo(58,12); c.lineTo(108,12);
    c.lineTo(70,53); c.lineTo(20,53); c.closePath(); c.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Gold in black jade. The chevrons point outwards on each end, over exactly the
// same launch zones and behind the same timed strike warning as the old stripes.
function stripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 72;
  const c = canvas.getContext('2d');
  if (c) {
    const g = c.createLinearGradient(0, 0, 0, 72);
    g.addColorStop(0, '#ed8b18'); g.addColorStop(.25, '#fff59b');
    g.addColorStop(.59, '#ffcd38'); g.addColorStop(1, '#cf6909');
    c.fillStyle = g; c.fillRect(0,0,512,72);
    c.fillStyle = '#062425'; c.fillRect(4,5,504,62);
    c.fillStyle = g;
    for (let x = 10; x < 480; x += 70) {
      c.beginPath(); c.moveTo(x,10); c.lineTo(x+35,10); c.lineTo(x+61,36);
      c.lineTo(x+35,62); c.lineTo(x,62); c.lineTo(x+24,36); c.closePath(); c.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
