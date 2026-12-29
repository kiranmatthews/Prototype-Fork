// Low tide outside, salt spray inside. These are sightlines around the
// playable contours, independent of the collision and the tide plane.
import { Body, C, range, shade } from './dockyard.mjs';
import { port, stern } from './chart.mjs';
import { tide, wet, stone, sand, chalk } from './shoal.mjs';
import { hash, pick } from '../ripcord-river-greybox/kit.mjs';

const leaf=['#215e58','#3f875f','#73ad64','#498766','#497d51'];
const ochre='#ccac76';

// A pale surf fringe and a far darker waterline under the cliffs.
function wash(b,x,z,r,k) {
  const spin=hash(x,k)*2;
  for (const [i,scale] of [1.54,1.29,1.11].entries())
    b.drum([x,tide+.16+.024*i,z],r*scale,r*scale,.015,9,
      ['#218ead','#39b9b6','#79d9c1'][i],{turn:spin});
  for(let j=0;j<8;j++) {
    const angle=spin+Math.PI*j/4,t=r*(1.05+hash(k,j)*.24);
    b.box([x+t*Math.sin(angle),tide+.25,z+t*Math.cos(angle)],
      [r*(.17+.42*hash(j,x)),.066,.13+r*.018],angle*180/Math.PI,'#cbf7de');
  }
}

// A rock shelf cut back at the base, with a broken cap. Reuse the
// existing palms and broad leaves for recognisable silhouettes.
function cay(d,[x,z],r,h,key,{beach=false,growth=true,distant=false}={}) {
  const b=new Body(beach?'Sand cay':'Sea stack');
  const turn=hash(x,key)*1.73,dx=(hash(key,2)-.5)*r*.34,dz=(hash(key,3)-.5)*r*.41;
  const strata=(y,u,v,high,ink,shift=0)=>b.drum([x,y,z],r*u,r*v,high,7,ink,
    {turn,dx:dx*shift,dz:dz*shift});
  if(!distant)wash(b,x,z,r,key);
  const height=h-tide;
  if(beach) {
    strata(-6,1.27,1.04,2.24,ochre);
    strata(-3.78,1.05,.91,.77,'#f8ecd1');
    strata(-3.03,.915,.72,h+3.04,sand,1);
    for(let i=0;i<4;i++){
      const q=turn+i*1.52;
      b.blob([x+r*.73*Math.sin(q),h*.44-1.2,z+r*.73*Math.cos(q)],
        [r*.27,1.21+hash(key,i),r*.21],pick([stone,chalk,wet],i,key),i*31,.17);
    }
  } else {
    const band=tide+height*.43;
    strata(-11,.98,.97,band+11,distant?'#4d6974':wet);
    strata(band-.05,.98,1.04,height*.082,'#778e8b');
    strata(band+height*.078,1.043,.82,height*.48,pick(['#547777','#526d76','#658083'],key),1);
    b.drum([x+dx,h-height*.017,z+dz],r*.86,r*.741,.79,7,growth?'#709a61':stone,{turn});
    for(let i=0;i<4;i++) {
      const a=turn+1.63*i,t=r*(.68+.31*hash(i,key)),w=r*(.19+.25*hash(i+6,key));
      b.drum([x+t*Math.sin(a),-8,z+t*Math.cos(a)],w,w*.65,5.7+height*(.41+.48*hash(i,key)),6,
        shade('#416471',hash(key,i)*.18),{turn:a,dx:dx*.96});
    }
  }
  if(growth){
    for(let i=0;i<7;i++){
      const a=turn+i*.92,t=r*(.41+.19*hash(i,key)),size=r*(.17+hash(key,i)*.28);
      b.blob([x+dx+Math.cos(a)*t,h+.33,z+dz+Math.sin(a)*t],
        [size,size*.88,size],pick(leaf,key,i),key+i,.15,true);
    }
    if(!distant){
      const units=r>7?[0,1,2]:[0,1];
      for(const j of units){
        const a=turn+j*2.64,f=r*(j?.39:.13);
        const p=[x+dx+Math.sin(a)*f,h+(beach?-.17:.37),z+dz+Math.cos(a)*f];
        const rise=(beach?8.7:6.27)+(j?-.95:2.05)+hash(key,j,8)*3;
        d.put('decor','Windblown palm',p,{dkind:'palm',rise,amp:j?.4:-.14,yaw:35+hash(j,key)*210});
      }
      d.put('decor','Sheltered fan',[x+dx-.2*r,h+(beach?-.24:.5),z+dz+.12*r],
        {dkind:'fanpalm',yaw:key*71%360,w:1.42});
      d.put('decor','Understory',[x+dx+.22*r,h+(beach?-.2:.46),z+dz-.23*r],
        {dkind:key%3?'broadleaf':'monstera',w:2.15,yaw:key*34%360});
    }
  }
  d.body(b,{castShadow:!distant});
}

function bridge(d,station,h,span,high) {
  const b=new Body('Eroded arch');
  const point=(s,u,y)=>{const [x,z]=port.world(s,u);return [x,y,z]};
  const crown=h+high;
  const cliff=(s,u,size,y,w,f=1)=>b.box(point(s,u,y),[w,size,12],-port.at(s).h,stone,{taper:f});
  for(const e of [-1,1]) {
    const t=station+e*3;
    cliff(t,e*span,crown+13,(crown-13)/2,12.44,1.19);
    cliff(t,e*(span-3.8),9.52,h+3.8,10.89,1.45);
    b.drum(point(t,e*(span-2),-10),5.23,4.5,h+14.1,7,wet,{dx:e*.86});
    for(let j=0;j<3;j++) d.put('decor','Hanging liana',point(t-6,e*(span-4+j*1.75),h+5),
      {dkind:'vines',rise:6.1+hash(e,j)*6.85,n:3});
  }
  for(const [u,k,t,w] of [[-.55,-1.6,.7,.76],[-.095,.1,1.12,.57],[.49,.41,1,.77]]){
    const width=span*w,y=h+high*t*.5;
    b.box(point(station+k,u*span,y),[width,high*t,13],-port.at(station).h,stone,{roll:-9*u,taper:1.24});
    b.blob(point(station+k,u*span,y+high*t*.5),[width*.61,4.86,8],leaf[3],station+k,.1);
  }
  for(const j of range(-7,7,2.7))
    b.drum(point(station,j,h-1.45-hash(j)*1.54),.24,2.37,6.5,5,wet);
  d.body(b);
}

export function strand(d) {
  d.scene(22,'Castaway strand · palms');
  // Leave the ocean edge open. The rocky island is on the right of
  // the first bend. From the high walk the player sees over it.
  const local=(s,u)=>port.world(s,u);
  const coves=[[1,-12.5,6.1,-.12],[9.5,13.6,7.87,.18],[20.1,18.62,8,-.86],
    [38,-16,7.81,-.82],[48,13.5,6.6,1.31],[69,17.64,8.9,-.16],[82,-20.45,9.74,2.31],
    [107,16.61,8.74,1.29],[117,-17.21,7.49,.1],[150,-18.1,6.34,.5],[174,27.88,10.51,1.5],
    [201,-17.75,7.66,1.32],[248,19.06,7.8,1.09]];
  for(const [i,[s,u,r,h]] of coves.entries()) cay(d,local(s,u),r,h,i,{beach:true});
  // A broken string of outlying limestone stacks. No buildings on the horizon.
  for(const [i,[x,z,r,h]] of [[-172,-216,27,38],[-192,-249,19,27],[-177,-270,22,62],
    [-183,-319,30,66],[-210,-325,14,27],[-195,-367,23,81],[-202,-402,15,36],
    [-192,-432,24,73],[-191,-477,21,54],[-240,-556,25,87],[-271,-501,22,54],
    [-313,-483,19,46],[-363,-480,28,59],[-395,-422,38,80],[-349,-383,23,61],
    [-332,-361,11,26],[-408,-314,37,76],[-376,-285,16,46],[-370,-255,8,20]].entries())
    cay(d,[x,z],r,h,100+i,{distant:true});
  d.scene(23,'The fractured headland');
  for(const [i,[s,u,r,h]] of [[39,27,11.3,17.6],[80,28,15,27],[98,27,9,13],[123,25.6,11,19],
    [148,23.9,10.9,23.1],[158,-27,10,29],[176,-24,9.4,20.4],
    [225,21.55,8.83,26],[233,-22.4,10.3,18],[255,-29.66,14.22,31.2],
    [267,28,13,27.3],[289,-22.6,10.44,34],[313,21.4,11.15,39]].entries())
    cay(d,local(s,u),r,h,50+i);
  bridge(d,95,21.34,18.68,11);
  bridge(d,213,23.82,19.54,8.64);
  bridge(d,312,25.46,20.1,17.86);
  // Frame the wet line between the crowns. The camera rises through
  // the fronds on the two beach jumps and the high rope if they lean in.
  for(const [s,u,h,rise,lean] of [[1.4,6.1,0,9.3,.07],[3.3,-6.32,0,11.7,-.18],[14.4,-6.49,0,11.26,.22],
    [51.71,6.13,.9,10.34,-.1],[75.89,4.24,.55,13.11,-.3],[104,-5.35,.55,12.74,.35],
    [147,5.99,1.32,11.37,-.04],[196,-5.9,5.1,11.24,-.18],[215,5.9,5.1,11.72,.04],[270,6.9,5.55,12.8,-.31]]){
    const p=(a,b)=>{const [x,z]=local(a,b);return [x,h-.13,z]};
    d.put('decor','Palm on the lip',p(s,u),{dkind:'palm',rise,amp:lean});
    d.put('decor','Salt fern',p(s+1.12,u*.973),{dkind:'fern',w:1.61,yaw:154*hash(u)});
  }
  for (const [s,u,h,w=1.48] of [[10,-5.88,0],[31,-4.94,.25,.92],[44,5.74,.9],[80,-5.16,.55],
    [106,-4.95,.55],[172,4.62,6.05],[186,-4.75,6.05,1],[213,-5.69,5.1],[269,-7.24,5.55],[319,5.82,6.6]]) {
    const [x,z]=local(s,u);
    d.put('decor','Strand leaves',[x,h-.12,z],{dkind:'broadleaf',w,yaw:s*9%360});
  }
}

// Two broken pieces of the island catch the daylight at the base of
// the shafts. Keep the lane between their palms open to the black sail.
export function lagoon(d) {
  cay(d,[-28,-352],7.8,2.36,371,{beach:true});
  cay(d,[-36,-356],5.3,6.2,372,{growth:false});
  cay(d,[29,-379],9.62,5.58,373);
  cay(d,[22,-368],4.56,.76,374,{beach:true,growth:false});
  cay(d,[-36,-442],11.25,1.5,375,{beach:true});
  cay(d,[48,-454],10.8,7.26,376,{growth:false});
}

export function islands(d) {
  d.scene(24,'Last light on the reef');
  for(const [i,[s,u,w,h]] of [[51,48,21,54],[85,-45,21,48],[127,54,25,68],[203,-49,22,70],[226,55,29,66],
    [313,-47,23,39],[369,31,14,36],[453,32,16,38],[501,-42,15,22],[570,32,15,23],[602,-37,15,33],
    [619,-51,18,43],[628,37,16,38],[665,-43,21,44],[676,46,26,38],[738,18,34,51],[755,-34,32,46]].entries())
    cay(d,stern.world(s,u),w,h,150+i,{distant:true});
  // Low islands catch the light behind the spars. Keep the water
  // exposed under both transfers and leave the right stay in silhouette.
  for (const [i,[s,u,r,h]] of [[116,-28,9.7,11],[135,26,7,6],[155,-23,7.75,9.5],
    [190,27,7.3,12.5],[217,-25,9,10.4],[266,26,8.7,6.8]].entries())
    cay(d,stern.world(s,u),r,h,210+i);
  for(const [i,[s,u,r]] of [[306,24,9],[354,-23,8],[402,27,9],[463,-24,8],[531,20,7],[551,-23,9],
    [594,22,7],[605,-21,9],[636,19,7],[647,-21,8],[669,22,8]].entries())
    cay(d,stern.world(s,u),r,1.12+i%3,180+i,{beach:true});
}
