import { Body, C, n2 } from './dockyard.mjs';
import { wayRail } from './works.mjs';

// West/east radii describe different sides of a sawn hull. No pair shares a
// floor height. Each pair *does* share one actual line in space, the coping.
export function ribs(d) {
  const { point, put, body, block, fruit } = d;
  const cradles = new Body('Keel blocks · beach the four hulls');
  const bands = new Body('Keelson · three pairs of lashings');
  const guides = new Body('Three leaps · over each broken back');
  let x = 169, lip = 7.5;
  const ribs = [
    ['Jolly boat', 3.6, 3.5, 3.5, C.plank],
    ['Longboat', 5.3, 5, 4.55, C.cargo],
    ['Tender', 3.4, 4, 5.1, C.plank],
    ['Cutter', 3.05, 3.45, 0, C.cargo],
  ];
  for (const [i, [nm, west, flat, east, color]] of ribs.entries()) {
    const deck = i === 0 ? 3.4 : 0;
    const y = n2(lip - west), centre = n2(x + west + flat/2), end = n2(centre + flat/2 + east);
    const a = x - deck;
    put('platform', nm + ' · bed', point((a + end)/2, 0, y - .68),
      { s: [end - a, 1.24, 5.4], color: C.hull, tex: 'solid', edgeGrinding: false });
    put('vertramp', nm + ' · hull', point(centre, 0, y), {
      vkind: 'half', sideOn: true, yaw: 0, w: flat/2, len: 5.4,
      rise: Math.max(west, east), wallRise: [west, east], wallDeck: [deck, 0], tex: 'solid', color,
    });
    // Show the radii and the opposing faces, even side-on. The black strip
    // sits below the playing surface on the cut end. It owns no contacts.
    const rim = [[a, lip], [x, lip]];
    for (const e of [-1, 1]) {
      const r = e === -1 ? west : east;
      const count = r ? 10 : 1;
      for (let j = 0; j <= count; j++) {
        const theta = Math.PI / 2 * (e === -1 ? 1 - j / count : j / count);
        rim.push([centre + e * (flat/2 + Math.sin(theta) * r), y + r * (1 - Math.cos(theta))]);
      }
    }
    for (let j = 1; j < rim.length; j++) {
      const [u, h] = rim[j-1], [v, k] = rim[j];
      if (v - u < .001) continue;
      const p = (a, b) => point(a, 2.71, b);
      bands.quad(p(u,h-.4), p(v,k-.4), p(v,k), p(u,h), C.oak);
      bands.quad(p(u,h-.12), p(v,k-.12), p(v,k), p(u,h), C.sole);
    }
    for (const q of [a + .83, end - .83]) block(cradles,q-.46,q+.46,0,5.23,-6,y-.78,C.oak);
    block(cradles,a,end,0,5.47,y-.63,y-.38,C.brass);
    fruit(centre - .4,0,y+.96);
    x = end;
    lip = n2(y + east);
    if (!east) continue;
    // The wheels reach the near binding before the rider is upright.
    // Cut this post below the last two metres of transition. Mark the
    // coping on the far side, where the board passes in front of it.
    const base = Math.min(y-.9,lip-6.5);
    block(bands, x-.36,x+.36,-2.72,.18,base,lip-.04,C.iron);
    block(bands, x-.44,x+.44,-2.73,.22,lip-.56,lip,C.cue);
    block(bands, x-.12,x+.12,2.72,.18,base,lip-2.25,C.iron);
    block(bands, x-.2,x+.2,2.73,.22,lip-2.55,lip-2.15,C.brass);
    for (const [offset, lift] of [[-.58,1.12],[-.08,2.75],[.86,4.16]])
      fruit(x + offset,0,lip + lift);
    // Offset the chevrons from the actual air. On the last one put it
    // above the catch so the backstay reads all the way to the first band.
    for (const e of [-1,1]) {
      const corner = (q,h) => point(x+q+1.68,-4.65,lip+(i===2 ? 6.17 : 3.89)+e*h);
      guides.quad(corner(1.15,1.42),corner(1.78,1.42),corner(3.18,0),corner(2.55,0),C.lift);
    }
  }
  body(cradles);
  body(bands, { doubleSided: true });
  body(guides, { doubleSided: true });
  // Momentum coming out of the open cutter smashes a cross-section of the
  // old hatch's cargo. The strip of wet sand then leaves time to step off.
  if (Math.abs(lip - 5.3) > 1e-6) throw Error('Cutter misses the pump room');
  d.floor('Pump room · smash through', x, 217.4, lip, 5.4, 0, { piers:false });
  d.load('Under the winch', 215.1, 0, lip, ['ww','w']);
  d.floor('Pump room · wet sand', 217.4, 237, lip, 5.4, 0,
    { color:C.sole, piers:false, groundSpeedLimit:9, feetOnly:true });
  // At the top of the LAST transfer only, a fresh grind trades height for
  // speed. The red ferrule and the arc lead into a second, much longer
  // catch. Leave the whole pump room below it for a late take-off or a miss.
  wayRail(d, 'Running backstay', [
    [207.52,0,13.35], [210.52,0,10.55], [215.52,0,9.48], [222.1,0,9.02],
  ]);
  const cleats = new Body('Backstay · two blocks');
  for (const [x,h] of [[207.52,13.35],[222.1,9.02]]) {
    block(cleats,x-.35,x+.35,-3.82,.77,-6,h+.68,C.oak);
    block(cleats,x-.21,x+.21,-2,4.12,h-.52,h-.22,C.iron);
    block(cleats,x-.42,x+.42,-3.82,.86,h-.61,h-.08,C.brass);
  }
  for (const q of [217.7,219.06,220.42])
    block(cleats,q-.17,q+.17,0,.55,8.93,9.41-.069*(q-217.7),C.cue);
  body(cleats);
  for (const [x,h] of [[222.13,11.81],[225.55,12.22],[228.73,11.63],[230.81,10.4]]) fruit(x,0,h);
  // Two gold strokes show the other way up after the smash on the cutter.
  for (const x of [225.95,227.66]) d.arrow(x,0,5.3,0,1.12,C.brass);
  // The belaying line is above an ordinary running hop. Jumping for it
  // from the rollout puts a rider on a continuous grind across the wreckage.
  put('rope', 'Bilge · flying jib', point(250, 0, 8.61), { yaw:90, len:39, amp:.68, shake:5.2 });
  const spars = new Body('Jib · two sheaves');
  for (const x of [230.5,269.5]) {
    block(spars,x-.42,x+.42,-3.95,.9,-6,12,C.oak);
    block(spars,x-.26,x+.26,-2.1,4.6,8.34,8.58,C.brass);
    block(spars,x-.27,x+.27,0,.43,8.35,8.75,C.lift);
  }
  body(spars);
  for (const x of [233,238,245,253,261,267]) fruit(x,0,9.45);
}

// Repeat the move head-on under the stay. The first boat teaches the head-on
// sightline. Lengthen the second trough, then throw above the exit deck. Carving left in either hang lines up a crate run on the rollout.
export function drydock(d) {
  const { put, point, block, body, fruit } = d;
  const centre = -1.46, span = 10.14, base = new Body('Dry dock · keel blocks');
  const color = new Body('Dry dock · copper bands');
  // Read the profile from the platform above it. A narrow strake follows
  // the actual curve of the hull down both sides and across the flat.
  const paint = new Body('Dry dock · waterlines');
  let s = 146, lip = 22;
  for (const [i,[name,near,flat,far]] of [
    ['Powder barge',2.6,5.86,2.84], ['Treasure barge',2.9,8.44,3.65], ['Quarter boat',1.99,4.74,0],
  ].entries()) {
    const deck = i ? 0 : 3.2;
    const y = n2(lip - near), mid = n2(s + near + flat/2), end = n2(mid + flat/2 + far);
    put('platform',name+' · bed',point((s-deck+end)/2,centre,y-.68),
      {s:[span,1.24,n2(end-s+deck)],color:C.hull,tex:'solid'});
    put('vertramp',name+' · hull',point(mid,centre,y),{
      vkind:'half',sideOn:true,yaw:90,w:flat/2,len:span,
      rise:Math.max(near,far), wallRise:[far,near], wallDeck:[0,deck],
      tex:'solid',color:i===1?C.pier:C.cargo,
    });
    block(base,s,end,centre,span-.28,-7,y-.52,C.hull);
    for (const e of [-1,1]) {
      const x = centre+e*(span/2-.2);
      block(base,s+.1,end-.1,x,.52,y-1.05,y-.22,C.brass);
      if(far) {
        block(color,end-.42,end+.42,x,.64,y-2, y+far+.04,C.iron);
        block(color,end-.45,end+.45,x,.78,y+far-.63,y+far+.06,C.cue);
      }
    }
    const marks = [];
    for (const e of [-1,1]) {
      const r = e < 0 ? near : far;
      const n = r ? 12 : 1;
      for (let j=0; j<=n; j++) {
        const a = Math.PI/2 * (e<0 ? 1-j/n : j/n);
        marks.push([mid+e*(flat/2+r*Math.sin(a)), y+r*(1-Math.cos(a))]);
      }
    }
    for (const e of [-1,1]) {
      const u = centre + e*(span/2-.61);
      const at = ([x,h],v) => point(x,u+v,h+.037);
      for (let j=1; j<marks.length; j++) {
        const a = marks[j-1], b = marks[j];
        if (b[0]-a[0] < .001) continue;
        const ink = j < 5 ? C.iron : j > marks.length-6 && far ? C.cue : C.oak;
        paint.quad(at(a,-.17),at(a,.17),at(b,.17),at(b,-.17),ink);
      }
    }
    if (deck) {
      d.lip(s,lip,span,centre,{drop:true});
      d.arrow(s-2.05,centre,lip,0,.92,C.oak);
    }
    d.arrow(mid-.25,centre,y,0,1.23,i===1?C.oak:C.hull);
    fruit(mid,-1.4-i*.98,y+.95);
    s = end;
    lip = n2(y+far);
    if (!far) continue;
    for (const [j,h] of [1.2,2.86,4.41].entries())fruit(s-.52+.51*j,-1.9-i*.98-.22*j,lip+h);
  }
  if (s!==179.02 || lip!==21) throw Error('Dry dock must meet the launch');
  body(base);
  body(color);
  body(paint,{doubleSided:true,castShadow:false});
}
