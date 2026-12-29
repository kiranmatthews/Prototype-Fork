import { Body, C } from './dockyard.mjs';

// The first swing lives in the slot between the moving loads. When the
// yellow floor goes out of reach, the knot comes down on the opposite
// stroke. Aim at the net for a quick release or climb and clear it.
export function soundingLine(d, stroke) {
  const { point, put, block, body, fruit } = d;
  put('ropeswing', 'Sounding line · on the down weight', point(157.53, -2.71, 12.22), {
    len: 10.69, yaw: 90, amp: .172, speed: 1.65, phase: 3.9,
    axis: stroke.axis, range: stroke.amp, cycle: stroke.speed, travelPhase: stroke.phase,
  });
  put('rigging', 'Weigh net · low release', point(166.94, -2.76, 6.05),
    { w: 4.57, len: 6.71, amp: 0 });
  const derrick = new Body('Sounding line · pulley and lashings');
  block(derrick, 157, 160.34, -3.15, 1.05, 14.86, 15.35, C.oak);
  block(derrick, 157.18, 157.91, -3.15, 1.16, 14.78, 15.37, C.brass);
  // Hang both guides on the port cheek. The other side is the sightline
  // through the block to the landing when the knot comes back down.
  for (const u of [-3.44, -3.2]) block(derrick, 157.42, 157.65, u, .11, 10.13, 15.21, C.iron);
  // A high release can be behind the ratlines while the feet are still
  // above the rock. Let the projecting head timber carry that last stride.
  // The rock stays recessed so it cannot hide the face of the net.
  block(derrick, 166.85, 167.29, -2.76, 4.62, 5.48, 5.81, C.oak);
  put('platform', 'Weigh net · top timber', point(166.98,-2.76,5.93), {
    s:[4.62,.24,.62], color:C.oak, tex:'solid',
  });
  for (const u of [-4.86, -.63]) block(derrick, 166.74, 167.35, u, .34, 5.32, 6, C.brass);
  body(derrick);
  d.lip(153.5, 1.32, 2.46, -3.02);
  for (const [s,u,y] of [[148.35,.06,2.25], [150.18,-1.86,2.25], [152.34,-2.75,2.26],
    [155.45,-2.77,4.55], [158.59,-2.72,5.71], [162.09,-2.71,7.54], [164.65,-2.73,7.77],
    [166.98,-2.76,7.09]]) fruit(s,u,y);
}

// Before the chain locker two opposed tackles lift the path up through a
// sail loft. A miss costs time, not the preceding bridge. The loose sail
// catches the fall and a net lashed to the landing reaches the same deck.
export function tackles(d) {
  const { point, put, block, body, fruit } = d;
  const purchase = new Body('Tackles · twin purchases');
  block(purchase,60.1,82,-2.4,1.4,17.38,18.42,C.hull);
  for (const [i,x] of [65.4,72.88].entries()) {
    const top = 16.8 + i*.39;
    put('ropeswing',i ? 'Luff tackle · catch' : 'Luff tackle · offer',point(x,0,top),
      { yaw:0, len:7.5, amp:i?.37:.27, speed:1.93, phase:i?Math.PI:0 });
    block(purchase,x-.42,x+.42,-1.27,4.05,top,top+.78,C.oak);
    block(purchase,x-.52,x+.52,0,.67,top-.13,top+.83,C.brass);
  }
  body(purchase);
  for (const [x,h] of [[61,10.25],[63,11.25],[65,11.35],[67.5,11.75],[70,12.65],
    [72.36,12.04],[75,12.05],[77.4,12.72],[79.7,11.57]]) fruit(x,0,h);
  d.floor('Torn sail · lower catch',62,80,4.9,5.4,0,{ color:C.cargo, h:.44, piers:false });
  put('rigging','Torn sail · rescue',point(77.58,-.5,10.4),{yaw:0,w:4.8,len:5.5,amp:0});
  for (const x of [70,74,78]) fruit(x,0,5.82);
  const ties = new Body('Clewlines · lower catch');
  for (const x of [62.4,68.2,73.8,79.6]) for (const e of [-1,1]) {
    block(ties,x-.11,x+.11,e*2.69,.16,4.2,4.95,C.oak);
    block(ties,x-.19,x+.19,e*2.69,.21,4.45,4.76,C.brass);
    if(e<0 && (x<63||x>79)) block(ties,x-.068,x+.068,-2.68,.15,4.2,17.49,C.iron);
  }
  body(ties);
}

// A fan across the breach. Left lands on the spreader, with a free choice
// of the loose rope ladder or the second web. Right is one uninterrupted
// climb. The outer pair absorb the full spread of landings off the causeway.
export function breach(d) {
  const { put, point, floor, body, block, fruit, arrow } = d;
  const net=(nm,s,x,y,w,len,amp,phase=0) => put('rigging',nm,point(s,x,y),
    { w,len,amp,...(amp?{speed:1.43,phase}:{}) });
  net('Fore chains · board from the reef',538.24,-2.54,9.38,7.4,3.03,0);
  net('Stay cable · high side',538.24,3.74,12.5,5,6.15,.079,1.72);
  const top = { color:C.cargo,base:-7 };
  floor('Lower spreader',538.52,543.1,9.38,7.65,-2.67,top);
  floor('From the long shrouds',538.52,543.1,12.5,5.35,3.83,top);
  put('ropeladder','Pilot ladder · weather rail',point(542.78,.22,12.5),
    {len:3.12,amp:.16,speed:1.64,phase:2.38});
  net('Fore chains · port yard',542.78,-3.41,12.5,5.7,3.12,.117,4.8);
  floor('Bowsprit',543.1,548.25,12.5,13,0,top);
  for(const x of [-4.1,.22]) {
    for(const y of [7.37,8.78])fruit(537.7,x,y);
    for(const y of [10.26,11.73])fruit(542.26,x,y);
    arrow(540.5,x,9.38,0,.61,C.brass);
  }
  for (const y of [7.37,8.85,10.25,11.74]) fruit(537.68,4.21,y);
  for (const s of [540.75,542.5,544.25]) fruit(s,4.21,13.45);
  const beam = new Body('The breach · hanging yards');
  for(const [s,x,h,w] of [[538.52,-2.54,9.38,7.4],[538.52,3.74,12.5,5],[543.1,-2.54,12.5,7.4]]) {
    block(beam,s-.41,s+.31,x,w+.22,h-.64,h-.22,C.oak);
    for (const e of [-1,1])block(beam,s-.46,s+.32,x+e*(w/2-.23),.43,h-.77,h-.17,C.brass);
  }
  body(beam);
}


// One suspended yard, two completely different ways through it.
// Mantle straight over the low web to the loose sail and the two barges.
// Leap across the moving pilot ladder to the high net for a run at the stay.
export function ratlines(d) {
  const { point, put, body, block, floor, fruit, arc, lip, arrow } = d;
  lip(114,16.4,8.7);
  arc(112.45,118,16.4,17,-.9,-.72,1.69,4);
  put('rigging','Gaff · catch',point(118.54,-.93,19.94),{w:6.79,len:6.44,amp:0});
  put('ropeladder','Gaff · cross in the air',point(118.54,4.28,22.55),{len:7.82,amp:.072,speed:1.63,phase:1.69});
  put('rigging','Gaff · over the stay',point(118.54,9.06,24.24),{w:4.56,len:9.07,amp:.034,speed:1.15,phase:3.84});
  for (const [x,y] of [[-.7,19.12],[1.77,20.73],[4.28,21.61],[6.54,22.73],[8.86,23.16],[9.14,24.79]])
    fruit(117.93,x,y);
  const way = new Body('Gaff · two ways up');
  for(const [x,h,w] of [[-.93,19.94,6.79],[4.28,22.55,1.48],[9.06,24.24,4.56]]){
    block(way,118.4,119.22,x,w+.42,h-.65,h-.18,C.oak);
    for(const e of [-1,1]) block(way,118.31,119.29,x+e*(w/2-.12),.44,h-.72,h-.12,C.brass);
  }
  for (const u of [-5.25,12.13]) {
    block(way,119.18,120.2,u,.92,-6,39,C.oak);
    for(const h of [14.6,19.18,23.7,31,35.4])block(way,119.03,120.32,u,1.17,h,h+.56,C.brass);
  }
  block(way,119.16,120.14,3.4,20.6,35.6,36.65,C.oak);
  // Hang the centre ladder from the gaff and bolt each net to its
  // outboard mast. An inboard stay would sweep across the rider's
  // face as the camera crests that web and looks down the next deck.
  for (const [u,top] of [[-4.16,19.62],[4.28,21.99],[11.24,23.85]]) {
    block(way,118.66,118.86,u,.18,top,35.83,C.iron);
    if (u === 4.28) continue;
    const side = Math.sign(u);
    block(way,118.56,119.91,u+side*.55,1.24,top-.6,top-.07,C.oak);
    block(way,118.48,120.03,u+side*.32,.19,top-.64,top,C.brass);
  }
  // The middle ladder has no platform at its back. Read the lateral
  // jump before leaving the first web and again while hanging at the top.
  for (const [u,h] of [[2.89,21.61],[5.89,23.06]]) for (const e of [-1,1]) {
    const p=(x,y)=>point(118.82,u+x,h+e*y);
    way.quad(p(-.55,.87),p(-.14,.87),p(.72,0),p(.31,0),C.lift);
  }
  body(way,{doubleSided:true});
  floor('Main gaff',118.87,125.15,19.94,6.86,-.93,{color:C.cargo,h:.6,piers:false});
  lip(125.15,19.94,6.5,-.93);
  arc(123.65,130.9,19.94,22,-.75,-.66,1.52);
  put('rigging','Slack canvas · save the short jump',point(128.22,-1.12,22),
    { w:7.68,len:5.3,amp:.12,speed:1.75,phase:1.21 });
  const length = 128.55-118.87;
  put('ramp','Taut staysail',point(118.87+length/2,9.06,22),{
    w:4.92,len:length,rise:2.24,tex:'solid',color:C.sole,yaw:180 });
  floor('Taut staysail · run in',128.55,140.6,22,6.54,8.27,{color:C.sole,h:.66});
  arrow(129.87,7.57,22,-54,1.42,C.brass);
  for(const [s,u,h] of [[121,9.1,24.73],[125,8.44,23.78],[128.9,7.36,22.96],[131.5,5.41,22.96],[134,3.69,22.96]])
    fruit(s,u,h);
}
