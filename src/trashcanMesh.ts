import * as THREE from 'three';

export const CAN_HEIGHT = 1.08;
export const CAN_RADIUS = .41;
export const FOOT_RADIUS = .325;
export const LID_RADIUS = .428;
const steel = '#839ba0', light = '#c4d2ce', seam = '#536b70', dark = '#394e53';
const inside = '#586b6b', brass = '#d1a35b';

// Rows follow the metal from the underside, up the outside, then down the inside.
// The small fourth coordinate presses eighteen vertical flutes into the sheet.
type Row = [height: number, radius: number, colour: string, flute?: number];
class TinMesh {
  private positions: number[] = [];
  private colours: number[] = [];
  private indices: number[] = [];
  private tint = new THREE.Color();

  private vertex(x: number, y: number, z: number, colour: string, value = 1): void {
    this.positions.push(x, y, z);
    this.tint.set(colour).multiplyScalar(value);
    this.colours.push(this.tint.r, this.tint.g, this.tint.b);
  }

  turn(rows: Row[], sides: number): void {
    const starts: number[] = [];
    for (const [y, radius, colour, flute = 0] of rows) {
      starts.push(this.positions.length / 3);
      if (!radius) { this.vertex(0, y, 0, colour); continue; }
      for (let i = 0; i < sides; i++) {
        const a = i * 2 * Math.PI / sides;
        const groove = .5 + .5 * Math.cos(18 * a);
        const r = radius - flute * groove;
        const patina = .98 + .025 * Math.sin(5 * a + y * 21) + .018 * Math.sin(11 * a - y * 9);
        this.vertex(r * Math.cos(a), y, r * Math.sin(a), colour, patina - 4.5 * flute * groove);
      }
    }
    for (let row = 0; row < rows.length - 1; row++) {
      for (let i = 0; i < sides; i++) {
        const next = (i + 1) % sides;
        const lower = starts[row], upper = starts[row + 1];
        if (!rows[row][1]) this.indices.push(lower, upper + i, upper + next);
        else if (!rows[row + 1][1]) this.indices.push(lower + i, upper, lower + next);
        else this.indices.push(lower + i, upper + i, lower + next, lower + next, upper + i, upper + next);
      }
    }
  }

  wire(path: number[][], radius: number, colour: string): void {
    const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)));
    const tube = new THREE.TubeGeometry(curve, (path.length - 1) * 2, radius, 6, false);
    const p = tube.getAttribute('position'), offset = this.positions.length / 3;
    for (let i = 0; i < p.count; i++) this.vertex(p.getX(i), p.getY(i), p.getZ(i), colour);
    for (const i of tube.index!.array) this.indices.push(offset + i);
    tube.dispose();
  }

  mesh(name: string, material: THREE.Material): THREE.Mesh<THREE.BufferGeometry> {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

export function makeTrashcanMesh() {
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .37, roughness: .46 });
  const body = new TinMesh();
  body.turn([
    [.018, 0, dark], [.018, .305, dark], [0, FOOT_RADIUS, seam], [.016, .338, light],
    [.043, .336, light], [.057, .322, seam], [.12, .329, steel], [.145, .339, light, .004],
    [.19, .343, steel, .023], [.36, .354, steel, .025], [.56, .37, steel, .026],
    [.71, .38, steel, .025], [.795, .385, steel, .019], [.822, .389, light],
    [.835, .398, seam], [.855, .398, light], [.869, .39, steel],
    [.93, .395, steel], [1.015, .401, steel], [1.024, .414, seam],
    [1.047, .418, light], [1.06, .407, light], [1.055, .386, seam],
    [1.025, .381, inside], [.82, .366, inside, .011], [.53, .35, inside, .014],
    [.18, .319, inside, .011], [.07, .304, dark], [.07, 0, inside],
  ], 54);
  for (const side of [-1, 1]) {
    const at = (x: number, y: number, z: number) => [side * x, y, z];
    body.wire([at(.376,.946,-.092),at(.405,.95,-.099),at(.407,.922,-.099)], .018, brass);
    body.wire([at(.376,.946,.092),at(.405,.95,.099),at(.407,.922,.099)], .018, brass);
    body.wire([at(.40,.937,-.102),at(.442,.91,-.113),at(.452,.833,-.097),
      at(.455,.813,0),at(.452,.833,.097),at(.442,.91,.113),at(.40,.937,.102)], .013, light);
  }

  const lid = new TinMesh();
  lid.turn([
    [-.024, 0, dark], [-.024, .392, inside], [-.049, .402, dark], [-.048, .423, seam],
    [-.036, LID_RADIUS, light], [-.011, .427, light], [.006, .403, steel],
    [.023, .377, light], [.025, .362, seam], [.017, .345, steel], [.044, .281, steel],
    [.053, .263, light], [.046, .246, seam], [.052, .225, steel], [.069, .15, light],
    [.072, .132, seam], [.068, .117, steel], [.071, 0, light],
  ], 36);
  lid.wire([[-.108,.061,0],[-.098,.095,0],[-.081,.152,0],[-.05,.162,0],
    [.055,.162,0],[.081,.152,0],[.098,.095,0],[.108,.061,0]], .017, seam);
  return { body: body.mesh('Fluted galvanized can', metal), lid: lid.mesh('Stamped steel lid', metal) };
}
