import { Box3, BoxGeometry, MathUtils, Matrix4, Mesh, Object3D, Raycaster, Vector3 } from 'three';

// The low camera exposes the ends of straps that run straight through
// the shoes. Fit the two bars and the side piping against the actual
// upper and tongue. All copies belong to the take, never the player.
export function fitTrims(ankle:Object3D, side:string) {
  const root = ankle.getObjectByName('procedural-footwear-'+side);
  const shoe = root?.getObjectByName('shoe-'+side);
  if (!root || !(shoe instanceof Mesh)) return;
  const tongue = root.getObjectByName('shoe-tongue-'+side);
  // Cast in shoe space. A world-space ray exactly on the instep seam
  // can miss both sides after large translations or a mirrored stance.
  function proxy(piece:Mesh) {
    piece.updateMatrix();
    const surface = new Mesh(piece.geometry,piece.material);
    surface.matrixWorld.copy(piece.matrix);
    return surface;
  }
  const base = [proxy(shoe)];
  const upper = tongue instanceof Mesh ? [...base,proxy(tongue)] : base;
  const restore:(()=>void)[] = [];
  const ray = new Raycaster(), point = new Vector3(), approach = new Vector3();
  for (const mesh of root.children) {
    if (!(mesh instanceof Mesh)) continue;
    const part = mesh.userData.characterPart;
    const lace = part === 'procedural-footwear-lace';
    const stripe = part === 'procedural-footwear-side-stripe';
    const rubber = part === 'procedural-footwear-outsole';
    if (!lace && !stripe && !rubber) continue;
    const original = mesh.geometry;
    const front = mesh.name.endsWith('front');
    const sign = mesh.name.endsWith('negative') ? -1 : 1;
    // Extra cross sections let the block follow the instep.
    const skin = lace ? new BoxGeometry(front ? .091 : .094,.0065,.0165,10,1,3) : original.clone();
    skin.userData = { ...skin.userData, sharedImmutable:false };
    const pos = skin.getAttribute('position');
    mesh.updateMatrix();
    const inward = mesh.matrix.clone().invert();
    const surfaces = stripe ? base : upper;
    approach.set(stripe ? sign : 0, lace ? 1 : 0, 0);
    ray.ray.direction.copy(approach).negate();
    let fitted = true;
    for (let i=0; i<pos.count; i++) {
      point.fromBufferAttribute(pos,i);
      if (rubber) {
        // Spread the rounded tread under load, retaining the original
        // sole envelope and vertex order for the heel and ball of foot.
        const radius = original.parameters.radius;
        const t = Math.min(1,Math.abs(point.y)/radius);
        point.y = Math.sign(point.y)*radius*(1-(1-t)**1.76);
        point.x *= 1.025;
      } else {
        // Keep the thickness of the bar or pipe across the projection.
        // Bury the open ends of the piping just inside the black upper.
        const lift = lace
          ? point.y - .002*(point.x/.047)**4
          : sign*point.x-.069 - .006*MathUtils.smoothstep(Math.abs(point.z-.09),.045,.055);
        if (lace) point.set(point.x,.125,point.z+(front ? .124 : .091));
        else point.set(.124*sign,point.y+.0185,point.z);
        ray.ray.origin.copy(point);
        let hit = ray.intersectObjects(surfaces,false)[0];
        if (!hit && lace) {
          ray.ray.origin.x += .000001;
          hit = ray.intersectObjects(surfaces,false)[0];
        }
        if (!hit) { fitted = false; break; }
        point.copy(hit.point).addScaledVector(approach,lift+.00085).applyMatrix4(inward);
      }
      pos.setXYZ(i,point.x,point.y,point.z);
    }
    if (!fitted) { skin.dispose(); continue; }
    skin.computeVertexNormals();
    skin.computeBoundingBox();
    skin.computeBoundingSphere();
    mesh.geometry = skin;
    restore.push(()=>{ mesh.geometry = original; skin.dispose(); });
  }
  return () => { for (const reset of restore) reset(); };
}

type Patch = { a:Vector3; b:Vector3; c:Vector3; bounds:Box3 };

// Work in board space. Keep the upper surface of the deck (including
// the rolled rails) and the underside of the tread.
function faces(mesh:Mesh, inverse:Matrix4, sign:1|-1) {
  const matrix = inverse.clone().multiply(mesh.matrixWorld);
  const {index,attributes:{position}} = mesh.geometry;
  const points = Array.from({length:position.count}, (_,i) =>
    new Vector3().fromBufferAttribute(position,i).applyMatrix4(matrix));
  const at = (i:number) => points[index ? index.getX(i) : i];
  const result:Patch[] = [];
  for (let i=0; i<(index?.count ?? position.count); i+=3) {
    const a = at(i), b = at(i+1), c = at(i+2);
    const ny = (b.z-a.z)*(c.x-a.x) - (b.x-a.x)*(c.z-a.z);
    if (sign*ny > 1e-12) result.push({a,b,c,bounds:new Box3().setFromPoints([a,b,c])});
  }
  return result;
}

// The vertical gap is linear on the intersection of two projected
// triangles. Its minimum lies at a vertex of either triangle inside
// the other, or at the intersection of two projected edges.
function clearance(sole:Patch, deck:Patch) {
  const shoe = [sole.a,sole.b,sole.c];
  const grip = [deck.a,deck.b,deck.c];
  let gap = Infinity;
  function vertex(p:Vector3,{a,b,c}:Patch,sign:number) {
    const x=b.x-a.x, z=b.z-a.z, dx=c.x-a.x, dz=c.z-a.z;
    const det = x*dz-z*dx;
    const s = ((p.x-a.x)*dz-(p.z-a.z)*dx)/det;
    const t = ((p.z-a.z)*x-(p.x-a.x)*z)/det;
    if (s>=0 && t>=0 && s+t<=1) {
      gap = Math.min(gap,sign*(p.y-a.y-s*(b.y-a.y)-t*(c.y-a.y)));
    }
  }
  for (let i=0; i<3; i++) {
    vertex(shoe[i],deck,1);
    vertex(grip[i],sole,-1);
    const a = shoe[i], b = shoe[(i+1)%3];
    for (let j=0; j<3; j++) {
      const c = grip[j], d = grip[(j+1)%3];
      const x=b.x-a.x, z=b.z-a.z, dx=d.x-c.x, dz=d.z-c.z;
      const det = x*dz-z*dx;
      if (Math.abs(det)<1e-12) continue;
      const s = ((c.x-a.x)*dz-(c.z-a.z)*dx)/det;
      const t = ((c.x-a.x)*z-(c.z-a.z)*x)/det;
      if (s>=0 && s<=1 && t>=0 && t<=1) {
        gap = Math.min(gap,a.y+s*(b.y-a.y)-c.y-t*(d.y-c.y));
      }
    }
  }
  return gap;
}

/** Fit once in the framing pose. The lowest point of a rounded sole
 * can be over the middle of the concave while it rests on both rails. */
export function seatOnGrip(board:Object3D) {
  const deck = board.getObjectByName('Deck_ContinuousRoundedKick');
  const inverse = board.matrixWorld.clone().invert();
  const grip = deck instanceof Mesh ? faces(deck,inverse,1) : [];
  return (sole:Object3D | undefined) => {
    if (!(sole instanceof Mesh)) return;
    sole.updateWorldMatrix(true,false);
    let lowest = Infinity, gap = Infinity;
    for (const tread of faces(sole,inverse,-1)) {
      const {min,max} = tread.bounds;
      lowest = Math.min(lowest,min.y);
      for (const face of grip) {
        const box = face.bounds;
        if (min.x>box.max.x || max.x<box.min.x || min.z>box.max.z || max.z<box.min.z) continue;
        gap = Math.min(gap,clearance(tread,face));
      }
    }
    return Number.isFinite(gap) ? lowest-gap : undefined;
  };
}
