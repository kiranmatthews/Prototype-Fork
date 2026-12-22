import * as THREE from 'three';

const { smoothstep, clamp, lerp } = THREE.MathUtils;

/** At a solid-bottomed lift the rider can already be standing in the
 * pocket as the deck comes down. Slide the two marked edges aside, then
 * bring them together under the shoes. Only the full plate is queried for
 * support. The panels follow the drawn step, including fractional frames. */
export class PickupLift {
  private readonly feet = new THREE.Vector3();
  private readonly leaves: THREE.Mesh[] = [];
  private readonly edges: THREE.Group[] = [];
  private readonly width: number;
  private readonly height: number;
  private readonly depth: number;
  private risingClearance = 0;
  private previousClearance = 0;

  constructor(readonly deck: THREE.Mesh) {
    const { width, height, depth } = (deck.geometry as THREE.BoxGeometry).parameters;
    this.width = width; this.height = height; this.depth = depth;
    const plate = deck.material;
    deck.material = new THREE.MeshBasicMaterial({ visible: false });
    const rubber = new THREE.MeshLambertMaterial({ color: 0x203654 });
    const safety = new THREE.MeshLambertMaterial({ color: 0xffbb38, emissive: 0x512607 });
    const unit = new THREE.BoxGeometry();
    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(unit, plate);
      leaf.name = 'Pickup lift panel';
      leaf.castShadow = deck.castShadow;
      leaf.receiveShadow = deck.receiveShadow;
      const edge = new THREE.Group();
      edge.name = 'Sliding edge';
      edge.scale.x = side;
      const cap = new THREE.Mesh(unit, rubber);
      cap.scale.set(.14, height + .01, depth + .014);
      cap.position.x = .073;
      const strip = new THREE.Mesh(unit, safety);
      strip.scale.set(.065, height + .02, depth + .025);
      strip.position.x = .087;
      edge.add(cap, strip);
      deck.add(leaf, edge);
      this.leaves.push(leaf); this.edges.push(edge);
    }
    this.pose(null);
  }

  private local(position: THREE.Vector3): THREE.Vector3 {
    const p = this.feet.copy(position).sub(this.deck.position);
    if (this.deck.rotation.y) p.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -this.deck.rotation.y);
    return p;
  }

  /** Broad phase for a board at a complete stop. The normal ground
   * query still decides which surface actually carries it. */
  ready(position: THREE.Vector3, rise: number): boolean {
    const p = this.local(position);
    const gap = this.height * .5 - p.y;
    return gap > 0 && gap <= rise + .001 && Math.abs(p.x) <= this.width / 2 + .01 && Math.abs(p.z) <= this.depth / 2 + .01;
  }

  /** A jump from inside the opening leads with the toes. Let the trailing
   * heel clear the plate before closing. A jump from on top stays clear. */
  step(position: THREE.Vector3, upSpeed: number): void {
    const p = this.local(position);
    const gap = this.height * .5 - p.y;
    this.previousClearance = this.risingClearance;
    if (Math.abs(p.x) > this.width / 2 + 1.4 || Math.abs(p.z) > this.depth / 2 + 1.4)
      this.risingClearance = this.previousClearance = 0;
    else if (upSpeed > 0 && gap > .32 && gap < 3.8)
      this.risingClearance = Math.min(1, this.risingClearance + .4);
    else if (upSpeed <= 0 || gap < -1 || gap > 4)
      this.risingClearance = Math.max(0, this.risingClearance - .19);
  }

  pose(position: THREE.Vector3 | null, alpha = 1): void {
    const p = this.feet;
    let open = 0;
    const half = this.width / 2;
    if (position) {
      this.local(position);
      const gap = this.height * .5 - p.y;
      const high = lerp(this.previousClearance, this.risingClearance, alpha);
      open = smoothstep(gap, .035 - .985 * high, .45 - .55 * high) *
        (1 - smoothstep(gap, 2.74 + this.height, 3.70 + this.height)) *
        (1 - smoothstep(Math.abs(p.x) - half, .18, 1.32)) *
        (1 - smoothstep(Math.abs(p.z) - this.depth * .5, .18, 1.32));
    }
    for (let i = 0; i < 2; i++) {
      const leaf = this.leaves[i], edge = this.edges[i], side = i ? 1 : -1;
      const limit = lerp(0, clamp(side * p.x + 1.38, 0, half), open);
      const span = half - limit;
      leaf.scale.set(span, this.height, this.depth);
      leaf.position.x = side * (half + limit) / 2;
      edge.position.x = side * limit;
      edge.scale.x = side * Math.min(1, span / .15);
      leaf.visible = edge.visible = span > .0001;
    }
  }
}
